import { timingSafeEqual } from 'crypto';
import { Router } from 'express';
import { prisma } from '../db.js';
import { log } from '../logger.js';

const router = Router();

function secretMatches(provided: string, expected: string): boolean {
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  if (left.length === 0 || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function readField(req: { query: Record<string, unknown>; body?: Record<string, unknown> }, key: string): string {
  const fromQuery = req.query[key];
  const fromBody = req.body?.[key];
  const value = fromQuery ?? fromBody ?? '';
  return String(value).trim();
}

async function acceptPocketPostback(req: { query: Record<string, unknown>; body?: Record<string, unknown> }, res: { status: (n: number) => { json: (b: unknown) => void }; json: (b: unknown) => void }) {
  const expected = process.env.POSTBACK_SECRET ?? '';
  const provided = readField(req, 'secret');
  if (!expected || !secretMatches(provided, expected)) {
    return res.status(401).json({ error: 'Invalid postback secret' });
  }

  const traderId = readField(req, 'trader_id') || readField(req, 'traderId');
  if (!/^\d{4,16}$/.test(traderId)) {
    return res.status(400).json({ error: 'Invalid trader_id' });
  }

  const sumRaw = readField(req, 'sumdep') || readField(req, 'amount');
  const hasSum = sumRaw !== '';
  const amount = hasSum ? Number(sumRaw) : null;
  if (hasSum && !Number.isFinite(amount)) {
    return res.status(400).json({ error: 'Invalid sumdep' });
  }

  const eventType = hasSum ? 'deposit' : 'registration';
  const clickId = readField(req, 'click_id') || null;

  await prisma.affiliateEvent.create({
    data: {
      platformAccountId: traderId,
      eventType,
      amount,
      clickId,
    },
  });

  const holders = await prisma.user.findMany({ where: { platformAccountId: traderId } });
  let usersActivated = 0;
  if (eventType === 'deposit' && amount && amount > 0) {
    for (const user of holders) {
      if (user.isBanned) continue;
      if (user.status === 'deposited' || user.status === 'vip') continue;
      await prisma.user.update({
        where: { id: user.id },
        data: { depositAmount: amount, status: user.status === 'guest' ? 'registered' : user.status },
      });
      usersActivated += 1;
    }
  }

  log.info('Affiliate postback stored', {
    platformAccountId: traderId,
    eventType,
    amount: amount ?? undefined,
    depositEvent: eventType === 'deposit',
    registrationEvent: eventType === 'registration',
    usersActivated,
  });
  res.json({ ok: true });
}

router.get('/pocket', (req, res) => {
  acceptPocketPostback(req, res).catch((error) => {
    log.error('postback failed', error instanceof Error ? error.message : error);
    res.status(500).json({ error: 'Postback failed' });
  });
});

router.post('/pocket', (req, res) => {
  acceptPocketPostback(req, res).catch((error) => {
    log.error('postback failed', error instanceof Error ? error.message : error);
    res.status(500).json({ error: 'Postback failed' });
  });
});

export default router;
