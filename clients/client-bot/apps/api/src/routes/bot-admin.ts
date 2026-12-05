import { Router } from 'express';
import { prisma } from '../db.js';
import { log } from '../logger.js';
import { serializeUser } from '../middleware/access.js';
import { getMarketStatus } from '../market.js';
import { getCollectorStatus } from '../services/collector-status.js';
import { depositTotal, recordDepositTotal } from '../services/deposit-access.js';

const router = Router();

function requireInternalSecret(req: { headers: Record<string, unknown> }, res: { status: (n: number) => { json: (b: unknown) => void } }, next: () => void) {
  const secret = process.env.INTERNAL_API_SECRET;
  if (!secret || req.headers['x-internal-secret'] !== secret) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  next();
}

router.use(requireInternalSecret);

router.get('/health', (_req, res) => {
  res.json({ status: 'ok', market: getMarketStatus(), collector: getCollectorStatus() });
});

router.get('/users', async (req, res) => {
  const { status, search, limit, invited } = req.query;
  const take = Math.min(Number(limit) || 20, 50);
  const invitedFilter = invited === 'true';
  const users = await prisma.user.findMany({
    where: {
      ...(status ? { status: String(status) } : {}),
      ...(invitedFilter
        ? {
            isInvited: true,
            isBanned: false,
            NOT: {
              OR: [
                { status: { in: ['deposited', 'vip'] } },
                { accessLevel: { in: ['basic', 'vip'] } },
                { isVip: true },
              ],
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { username: { contains: String(search) } },
              { firstName: { contains: String(search) } },
              { platformAccountId: { contains: String(search) } },
              ...( /^\d+$/.test(String(search)) ? [{ telegramId: BigInt(String(search)) }] : []),
            ],
          }
        : {}),
    },
    orderBy: { createdAt: 'desc' },
    take,
    include: { _count: { select: { signals: true } } },
  });
  res.json(users.map((u) => ({ ...serializeUser(u), signalCount: u._count.signals })));
});

router.get('/deposit-requests', async (req, res) => {
  const status = String(req.query.status ?? 'pending');
  const requests = await prisma.depositRequest.findMany({
    where: { status },
    include: { user: true },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });
  res.json(requests.map((r) => ({ ...r, user: serializeUser(r.user) })));
});

router.get('/analytics', async (_req, res) => {
  const [totalUsers, withAccess, vip, pendingDeposits, pendingDepositUsers, signals, giveawayEntries, invited, pendingInvite] =
    await Promise.all([
      prisma.user.count(),
      prisma.user.count({
        where: {
          isBanned: false,
          OR: [
            { status: { in: ['deposited', 'vip'] } },
            { accessLevel: { in: ['basic', 'vip'] } },
            { isVip: true },
          ],
        },
      }),
      prisma.user.count({ where: { isVip: true } }),
      prisma.depositRequest.count({ where: { status: 'pending' } }),
      prisma.user.count({ where: { status: 'pending_deposit' } }),
      prisma.signalHistory.count(),
      prisma.giveawayEntry.count(),
      prisma.user.count({ where: { isInvited: true, isBanned: false } }),
      prisma.user.count({
        where: {
          isInvited: true,
          isBanned: false,
          NOT: {
            OR: [
              { status: { in: ['deposited', 'vip'] } },
              { accessLevel: { in: ['basic', 'vip'] } },
              { isVip: true },
            ],
          },
        },
      }),
    ]);
  res.json({
    totalUsers,
    withAccess,
    vip,
    pendingDeposits,
    pendingDepositUsers,
    totalSignals: signals,
    giveawayEntries,
    invited,
    pendingInvite,
  });
});

async function findUserByTelegramId(telegramId: string) {
  if (!/^\d+$/.test(telegramId)) return null;
  return prisma.user.findUnique({ where: { telegramId: BigInt(telegramId) } });
}

async function findOrCreateUser(telegramId: string) {
  const existing = await findUserByTelegramId(telegramId);
  if (existing) return existing;
  if (!/^\d+$/.test(telegramId)) return null;
  return prisma.user.create({
    data: { telegramId: BigInt(telegramId), firstName: 'User', status: 'guest' },
  });
}

router.post('/users/:telegramId/language', async (req, res) => {
  const language = String(req.body?.language ?? '');
  if (!['uk', 'ru', 'en', 'hi'].includes(language)) {
    return res.status(400).json({ error: 'Unknown language' });
  }
  const user = await findUserByTelegramId(req.params.telegramId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const updated = await prisma.user.update({ where: { id: user.id }, data: { language } });
  res.json(serializeUser(updated));
});

router.post('/users/:telegramId/invite', async (req, res) => {
  const user = await findOrCreateUser(req.params.telegramId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const by = `bot:${req.body?.adminTelegramId ?? 'unknown'}`;
  const keepStatus = ['registered', 'pending_deposit', 'deposited', 'vip'].includes(user.status);
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { isInvited: true, ...(keepStatus ? {} : { status: 'guest' }), isBanned: false },
  });
  log.info('Bot invited user', { telegramId: req.params.telegramId, by });
  res.json(serializeUser(updated));
});

router.post('/users/:telegramId/grant', async (req, res) => {
  const user = await findOrCreateUser(req.params.telegramId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const level = req.body?.level as 'invite' | 'registered' | 'basic' | 'vip' | 'revoke';
  const by = `bot:${req.body?.adminTelegramId ?? 'unknown'}`;

  if (level === 'invite') {
    const keepStatus = ['registered', 'pending_deposit', 'deposited', 'vip'].includes(user.status);
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { isInvited: true, ...(keepStatus ? {} : { status: 'guest' }), isBanned: false },
    });
    log.info('Bot granted invite', { telegramId: req.params.telegramId, by });
    return res.json(serializeUser(updated));
  }

  if (level === 'registered') {
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { isInvited: true, status: 'registered', isBanned: false },
    });
    log.info('Bot granted registration', { telegramId: req.params.telegramId, by });
    return res.json(serializeUser(updated));
  }

  if (level === 'revoke') {
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        accessLevel: 'none',
        status: 'guest',
        isVip: false,
        isInvited: false,
        isDepositConfirmed: false,
        isBanned: false,
      },
    });
    log.info('Bot revoked access', { telegramId: req.params.telegramId, by });
    return res.json(serializeUser(updated));
  }
  if (level === 'vip') {
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { isVip: true, accessLevel: 'vip', status: 'vip', isDepositConfirmed: true, isBanned: false },
    });
    log.info('Bot granted VIP', { telegramId: req.params.telegramId, by });
    return res.json(serializeUser(updated));
  }
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { accessLevel: 'basic', status: 'deposited', isDepositConfirmed: true, isVip: false, isBanned: false },
  });
  log.info('Bot granted basic', { telegramId: req.params.telegramId, by });
  res.json(serializeUser(updated));
});

router.post('/users/:telegramId/ban', async (req, res) => {
  const user = await findOrCreateUser(req.params.telegramId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { isBanned: true, status: 'banned' },
  });
  log.info('Bot banned user', { telegramId: req.params.telegramId });
  res.json(serializeUser(updated));
});

router.post('/users/:telegramId/unban', async (req, res) => {
  const user = await findUserByTelegramId(req.params.telegramId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { isBanned: false, status: 'guest' },
  });
  res.json(serializeUser(updated));
});

async function approveRequest(requestId: string, vip: boolean, reviewedBy: string) {
  const request = await prisma.depositRequest.findUnique({ where: { id: requestId } });
  if (!request) return null;
  await prisma.depositRequest.update({
    where: { id: requestId },
    data: { status: 'approved', reviewedAt: new Date(), reviewedBy },
  });
  return prisma.user.update({
    where: { id: request.userId },
    data: {
      isDepositConfirmed: true,
      depositAmount: request.amount,
      accessLevel: vip ? 'vip' : 'basic',
      status: vip ? 'vip' : 'deposited',
      isVip: vip,
    },
  });
}

router.post('/deposit-requests/:id/approve', async (req, res) => {
  const user = await approveRequest(req.params.id, false, `bot:${req.body?.adminTelegramId ?? 'unknown'}`);
  if (!user) return res.status(404).json({ error: 'Not found' });
  res.json(serializeUser(user));
});

router.post('/deposit-requests/:id/approve-vip', async (req, res) => {
  const user = await approveRequest(req.params.id, true, `bot:${req.body?.adminTelegramId ?? 'unknown'}`);
  if (!user) return res.status(404).json({ error: 'Not found' });
  res.json(serializeUser(user));
});

router.post('/deposit-requests/:id/reject', async (req, res) => {
  const request = await prisma.depositRequest.update({
    where: { id: req.params.id },
    data: { status: 'rejected', reviewedAt: new Date(), reviewedBy: `bot:${req.body?.adminTelegramId ?? 'unknown'}` },
  });
  await prisma.user.update({ where: { id: request.userId }, data: { status: 'registered' } });
  res.json(request);
});

router.post('/users/:telegramId/verify-id', async (req, res) => {
  const platformAccountId = String(req.body?.platformAccountId ?? '').trim();
  if (!/^\d{4,16}$/.test(platformAccountId)) {
    return res.status(400).json({ error: 'BAD_ID' });
  }
  const user = await findUserByTelegramId(req.params.telegramId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (user.isBanned) return res.status(403).json({ error: 'Banned' });

  const events = await prisma.affiliateEvent.findMany({
    where: { platformAccountId },
    orderBy: { createdAt: 'desc' },
  });
  const strict = !['false', '0', 'no'].includes((process.env.POSTBACK_STRICT ?? 'true').trim().toLowerCase());
  if (strict && events.length === 0) {
    return res.status(404).json({ error: 'POSTBACK_MISS' });
  }

  const taken = await prisma.user.findFirst({
    where: { platformAccountId, NOT: { id: user.id } },
  });
  if (taken) return res.status(409).json({ error: 'ID_TAKEN' });

  const total = await depositTotal(platformAccountId);
  const linked = await prisma.user.update({
    where: { id: user.id },
    data: {
      platformAccountId,
      status: user.status === 'deposited' || user.status === 'vip' ? user.status : 'registered',
    },
  });
  const result = await recordDepositTotal(linked, total);
  log.info('Pocket Option ID verified', {
    userId: user.id,
    platformAccountId,
    events: events.length,
    deposit: result.user.depositAmount,
    status: result.user.status,
  });
  const deposited = result.user.status === 'deposited' || result.user.status === 'vip';
  res.json({ ...serializeUser(result.user), deposited, amount: result.user.depositAmount });
});

router.post('/users/:telegramId/check-deposit', async (req, res) => {
  const user = await findUserByTelegramId(req.params.telegramId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (user.isBanned) return res.status(403).json({ error: 'Banned' });
  if (!user.platformAccountId) return res.status(400).json({ error: 'NOT_REGISTERED' });

  const total = await depositTotal(user.platformAccountId);
  const result = await recordDepositTotal(user, total);
  const activated = result.user.status === 'deposited' || result.user.status === 'vip';
  log.info('Deposit check', {
    userId: user.id,
    platformAccountId: user.platformAccountId,
    amount: result.user.depositAmount,
    activated,
    opened: result.opened,
  });
  res.json({
    activated,
    opened: result.opened,
    amount: result.user.depositAmount,
    status: result.user.status,
    vip: result.user.isVip,
  });
});

router.post('/giveaway/join', async (req, res) => {
  const telegramId = String(req.body?.telegramId ?? '').trim();
  if (!/^\d+$/.test(telegramId)) return res.status(400).json({ error: 'telegramId required' });
  const id = BigInt(telegramId);
  const existing = await prisma.giveawayEntry.findUnique({ where: { telegramId: id } });
  if (!existing) {
    await prisma.giveawayEntry.create({ data: { telegramId: id } });
  }
  const total = await prisma.giveawayEntry.count();
  log.info('Giveaway join', { telegramId, joined: !existing, total });
  res.json({ joined: !existing, total });
});

/** Returns telegram IDs for broadcast (all non-banned users with access, or all users). */
router.get('/broadcast-targets', async (req, res) => {
  const mode = String(req.query.mode ?? 'active');
  const users = await prisma.user.findMany({
    where: mode === 'all'
      ? { isBanned: false }
      : {
          isBanned: false,
          OR: [
            { status: { in: ['deposited', 'vip'] } },
            { accessLevel: { in: ['basic', 'vip'] } },
          ],
        },
    select: { telegramId: true },
  });
  res.json({ count: users.length, telegramIds: users.map((u) => u.telegramId.toString()) });
});

export default router;
