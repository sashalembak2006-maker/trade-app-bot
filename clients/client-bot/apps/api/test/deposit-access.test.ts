import assert from 'node:assert/strict';
import { depositTier, sumDepositAmounts } from '../src/services/deposit-access.ts';

assert.equal(depositTier(0, 10, 888), 'none');
assert.equal(depositTier(9.99, 10, 888), 'none');
assert.equal(depositTier(10, 10, 888), 'basic');
assert.equal(depositTier(300, 10, 888), 'basic');
assert.equal(depositTier(887.99, 10, 888), 'basic');
assert.equal(depositTier(888, 10, 888), 'vip');
assert.equal(depositTier(1200, 10, 888), 'vip');
assert.equal(sumDepositAmounts([10, null, 0, -5, 20]), 30);
assert.equal(sumDepositAmounts([]), 0);

console.log('deposit-access ok');
