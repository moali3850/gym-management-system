const test = require('node:test');
const assert = require('node:assert/strict');
const { calcDiscountAmount, checkDiscountEligibility } = require('../../utils/pricing');
const { toCents, fromCents } = require('../../utils/money');

test('money helpers avoid float drift', () => {
  assert.equal(toCents('19.99'), 1999);
  assert.equal(toCents(0.1 + 0.2), 30);
  assert.equal(fromCents(1999), '19.99');
});
test('percentage and fixed discounts', () => {
  assert.equal(calcDiscountAmount('450.00', { type: 'percentage', value: '10' }), '45.00');
  assert.equal(calcDiscountAmount('99.99', { type: 'percentage', value: '15' }), '15.00');
  assert.equal(calcDiscountAmount('450.00', { type: 'fixed', value: '200' }), '200.00');
});
test('discount can never exceed the price or go negative', () => {
  assert.equal(calcDiscountAmount('100.00', { type: 'fixed', value: '250' }), '100.00');
  assert.equal(calcDiscountAmount('100.00', { type: 'percentage', value: '100' }), '100.00');
  assert.equal(calcDiscountAmount('100.00', null), '0.00');
});
const base = { is_active: 1, start_date: '2026-01-01', end_date: '2026-12-31', max_uses: 5, used_count: 2, plan_id: null };
test('eligibility: valid discount', () => {
  assert.deepEqual(checkDiscountEligibility(base, { planId: 3, today: '2026-06-01' }), { ok: true });
});
test('eligibility: inactive, not started, expired, exhausted, wrong plan, missing', () => {
  const t = (d, ctx) => checkDiscountEligibility(d, { planId: 3, today: '2026-06-01', ...ctx }).code;
  assert.equal(t({ ...base, is_active: 0 }), 'DISCOUNT_INACTIVE');
  assert.equal(t(base, { today: '2025-12-31' }), 'DISCOUNT_NOT_STARTED');
  assert.equal(t(base, { today: '2027-01-01' }), 'DISCOUNT_EXPIRED');
  assert.equal(t({ ...base, used_count: 5 }), 'DISCOUNT_EXHAUSTED');
  assert.equal(t({ ...base, plan_id: 9 }), 'DISCOUNT_NOT_ELIGIBLE');
  assert.equal(t(undefined), 'DISCOUNT_NOT_FOUND');
});
test('eligibility: boundary days are inclusive and unlimited uses are allowed', () => {
  assert.equal(checkDiscountEligibility({ ...base, max_uses: null, used_count: 999 }, { planId: 1, today: '2026-12-31' }).ok, true);
  assert.equal(checkDiscountEligibility(base, { planId: 1, today: '2026-01-01' }).ok, true);
});
