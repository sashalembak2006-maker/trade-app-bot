import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DAILY_SIGNAL_LIMIT,
  isDailyLimited,
  pragueDayKey,
  presetUsed,
} from './signal-quota-policy.js';

describe('daily signal quota calendar', () => {
  it('uses the Prague calendar day, including the midnight boundary', () => {
    assert.equal(pragueDayKey(new Date('2026-12-03T22:30:00.000Z')), '2026-12-03');
    assert.equal(pragueDayKey(new Date('2026-12-03T23:30:00.000Z')), '2026-12-04');
  });

  it('limits only the two given accounts', () => {
    assert.equal(isDailyLimited('5961113758'), true);
    assert.equal(isDailyLimited('1923484533'), true);
    assert.equal(isDailyLimited('847291036'), false);
  });

  it('starts 5961113758 exhausted only on 3 Dec 2026 Prague', () => {
    assert.equal(presetUsed('5961113758', '2026-12-03'), DAILY_SIGNAL_LIMIT);
    assert.equal(presetUsed('5961113758', '2026-12-04'), 0);
    assert.equal(presetUsed('1923484533', '2026-12-03'), 0);
  });
});
