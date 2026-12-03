import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isDailyLimitedId,
  pragueDayKey,
  presetUsed,
  reserveSlot,
  serverQuotaBlocks,
} from './src/services/daily-limit.ts';

describe('daily signal cap', () => {
  it('limits only the two given accounts', () => {
    assert.equal(isDailyLimitedId('5961113758'), true);
    assert.equal(isDailyLimitedId('1923484533'), true);
    assert.equal(isDailyLimitedId('847291036'), false);
  });

  it('starts 5961113758 exhausted on 3 Dec 2026 and open the next day', () => {
    assert.equal(presetUsed('5961113758', '2026-12-03'), 10);
    assert.equal(presetUsed('5961113758', '2026-12-04'), 0);
    assert.equal(reserveSlot('5961113758', '2026-12-03', null).allowed, false);
    assert.equal(reserveSlot('5961113758', '2026-12-04', null).allowed, true);
    assert.equal(reserveSlot('5961113758', '2026-12-04', null).used, 1);
  });

  it('lets 1923484533 take 10 and blocks the 11th', () => {
    let stored: number | null = null;
    for (let n = 1; n <= 10; n += 1) {
      const slot = reserveSlot('1923484533', '2026-12-03', stored);
      assert.equal(slot.allowed, true);
      assert.equal(slot.used, n);
      stored = slot.used;
    }
    const blocked = reserveSlot('1923484533', '2026-12-03', stored);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.used, 10);
  });

  it('does not let a cleared counter undo the preset', () => {
    assert.equal(reserveSlot('5961113758', '2026-12-03', 0).allowed, false);
  });

  it('formats the Prague day as YYYY-MM-DD', () => {
    assert.equal(pragueDayKey(new Date('2026-12-03T15:31:00Z')), '2026-12-03');
    assert.equal(pragueDayKey(new Date('2026-12-03T23:30:00Z')), '2026-12-04');
  });

  it('trusts a blocking server quota and ignores an unlimited one', () => {
    assert.equal(serverQuotaBlocks({ limited: true, allowed: false, blocked: true, remaining: 0 }), true);
    assert.equal(serverQuotaBlocks({ limited: true, allowed: true, blocked: false, remaining: 3 }), false);
    assert.equal(serverQuotaBlocks({ limited: false, allowed: true, blocked: false, remaining: null }), false);
    assert.equal(serverQuotaBlocks(null), false);
  });
});
