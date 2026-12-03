import { timingSafeEqual } from 'crypto';
import { Router } from 'express';
import { prisma } from '../db.js';
import { log } from '../logger.js';
import { depositTotal, recordDepositTotal } from '../services/deposit-access.js';
import { notifyDepositOpened } from '../services/notify.js';

const router = Router();

function secretMatches(provided: string, expected: string): boolean {
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  if (left.length === 0 || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function readTraderId(req: { query: Record<string, unknown>; body?: Record<string, unknown> }): string {
  const values = collectFields(req, ['trader_id', 'traderid', 'trader']);
  return values.find((value) => /^\d{4,16}$/.test(value)) ?? values[0] ?? '';
}

function readSum(req: { query: Record<string, unknown>; body?: Record<string, unknown> }): string {
  const values = collectFields(req, ['sumdep', 'sum_dep', 'amount', 'deposit']);
  return values.find((value) => Number.isFinite(Number(value))) ?? values[0] ?? '';
}

function collectFields(
  req: { query: Record<string, unknown>; body?: Record<string, unknown> },
  keys: string[],
): string[] {
  const wanted = new Set(keys.map((key) => key.toLowerCase()));
  const values: string[] = [];
  for (const source of [req.query, req.body ?? {}]) {
    for (const [key, value] of Object.entries(source)) {
      if (!wanted.has(key.toLowerCase())) continue;
      const text = String(value ?? '').trim();
      if (text) values.push(text);
    }
  }
  return values;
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

  const traderId = readTraderId(req);
  if (!/^\d{4,16}$/.test(traderId)) {
    return res.status(400).json({ error: 'Invalid trader_id' });
  }

  const sumRaw = readSum(req);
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
    const total = await depositTotal(traderId);
    for (const user of holders) {
      const result = await recordDepositTotal(user, total);
      if (!result.opened) continue;
      usersActivated += 1;
      await notifyDepositOpened(user.telegramId.toString(), user.language);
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
