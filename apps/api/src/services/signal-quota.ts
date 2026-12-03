import { prisma } from '../db.js';
import { log } from '../logger.js';
import {
  DAILY_SIGNAL_LIMIT,
  isDailyLimited,
  managerUrl,
  pragueDayKey,
  presetUsed,
} from './signal-quota-policy.js';

export {
  DAILY_SIGNAL_LIMIT,
  QUOTA_TIMEZONE,
  isDailyLimited,
  managerUrl,
  pragueDayKey,
  presetUsed,
} from './signal-quota-policy.js';

export interface SignalQuota {
  limited: boolean;
  allowed: boolean;
  blocked: boolean;
  limit: number | null;
  used: number;
  remaining: number | null;
  managerUrl: string;
}

let tableReady: Promise<void> | null = null;

export function unlimitedQuota(): SignalQuota {
  return {
    limited: false,
    allowed: true,
    blocked: false,
    limit: null,
    used: 0,
    remaining: null,
    managerUrl: managerUrl(),
  };
}

function snapshot(used: number, allowed: boolean): SignalQuota {
  return {
    limited: true,
    allowed,
    blocked: !allowed,
    limit: DAILY_SIGNAL_LIMIT,
    used,
    remaining: Math.max(0, DAILY_SIGNAL_LIMIT - used),
    managerUrl: managerUrl(),
  };
}

/** Create the counter table on the live SQLite file. Railway keeps the old DB across deploys. */
export function ensureDailySignalTable(): Promise<void> {
  if (!tableReady) {
    tableReady = (async () => {
      await prisma.$executeRawUnsafe(`
        CREATE TABLE IF NOT EXISTS "DailySignalUsage" (
          "id" TEXT NOT NULL PRIMARY KEY,
          "telegramId" TEXT NOT NULL,
          "dayKey" TEXT NOT NULL,
          "used" INTEGER NOT NULL DEFAULT 0,
          "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await prisma.$executeRawUnsafe(`
        CREATE UNIQUE INDEX IF NOT EXISTS "DailySignalUsage_telegramId_dayKey_key"
        ON "DailySignalUsage"("telegramId", "dayKey")
      `);
    })().catch((err) => {
      tableReady = null;
      throw err;
    });
  }
  return tableReady;
}

async function ensureRow(telegramId: string, dayKey: string) {
  const used = presetUsed(telegramId, dayKey);
  return prisma.dailySignalUsage.upsert({
    where: { telegramId_dayKey: { telegramId, dayKey } },
    create: { telegramId, dayKey, used },
    update: {},
  });
}

export async function readSignalQuota(telegramId: string, now = new Date()): Promise<SignalQuota> {
  if (!isDailyLimited(telegramId)) return unlimitedQuota();
  await ensureDailySignalTable();
  const dayKey = pragueDayKey(now);
  const row = await ensureRow(telegramId, dayKey);
  const used = row.used;
  return snapshot(used, used < DAILY_SIGNAL_LIMIT);
}

export async function consumeSignalSlot(telegramId: string, now = new Date()): Promise<SignalQuota> {
  if (!isDailyLimited(telegramId)) return unlimitedQuota();
  await ensureDailySignalTable();
  const dayKey = pragueDayKey(now);
  await ensureRow(telegramId, dayKey);
  const updated = await prisma.dailySignalUsage.updateMany({
    where: { telegramId, dayKey, used: { lt: DAILY_SIGNAL_LIMIT } },
    data: { used: { increment: 1 } },
  });
  const row = await prisma.dailySignalUsage.findUnique({
    where: { telegramId_dayKey: { telegramId, dayKey } },
  });
  const used = row?.used ?? DAILY_SIGNAL_LIMIT;
  const allowed = updated.count === 1 && used <= DAILY_SIGNAL_LIMIT;
  if (!allowed) {
    log.info('Daily signal limit reached', { telegramId, dayKey, used });
  }
  return snapshot(used, allowed);
}
