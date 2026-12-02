import type { User } from '@prisma/client';
import { prisma } from '../db.js';

export type DepositTier = 'none' | 'basic' | 'vip';

export function minDepositAmount(): number {
  const value = Number(process.env.MIN_DEPOSIT_AMOUNT);
  return Number.isFinite(value) && value > 0 ? value : 10;
}

export function vipDepositAmount(): number {
  const value = Number(process.env.VIP_DEPOSIT_AMOUNT);
  return Number.isFinite(value) && value > 0 ? value : 888;
}

export function depositTier(amount: number, min = minDepositAmount(), vip = vipDepositAmount()): DepositTier {
  if (!Number.isFinite(amount) || amount < min) return 'none';
  if (amount >= vip) return 'vip';
  return 'basic';
}

export function sumDepositAmounts(amounts: Array<number | null | undefined>): number {
  return amounts.reduce<number>((sum, amount) => sum + (typeof amount === 'number' && amount > 0 ? amount : 0), 0);
}

export async function depositTotal(platformAccountId: string): Promise<number> {
  const events = await prisma.affiliateEvent.findMany({
    where: { platformAccountId, eventType: 'deposit' },
    select: { amount: true },
  });
  return sumDepositAmounts(events.map((event) => event.amount));
}

/** Stores the credited sum. Opens the terminal once the minimum is reached, and VIP at the VIP sum. */
export async function recordDepositTotal(user: User, total: number): Promise<{ user: User; opened: boolean }> {
  if (user.isBanned) return { user, opened: false };
  const safeTotal = Number.isFinite(total) && total > 0 ? total : 0;
  const tier = depositTier(safeTotal);
  if (tier === 'none') {
    if (safeTotal > user.depositAmount) {
      const saved = await prisma.user.update({
        where: { id: user.id },
        data: { depositAmount: safeTotal },
      });
      return { user: saved, opened: false };
    }
    return { user, opened: false };
  }

  const hadAccess = user.status === 'deposited' || user.status === 'vip' || user.isDepositConfirmed;
  const vipOn = tier === 'vip';
  const saved = await prisma.user.update({
    where: { id: user.id },
    data: {
      depositAmount: Math.max(safeTotal, user.depositAmount),
      isDepositConfirmed: true,
      isVip: vipOn,
      accessLevel: vipOn ? 'vip' : 'basic',
      status: vipOn ? 'vip' : 'deposited',
    },
  });
  return { user: saved, opened: !hadAccess };
}
