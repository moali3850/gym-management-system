const { toCents, fromCents } = require('./money');

/** Amount (string, 2dp) taken off `price` by `discount` ({type:'percentage'|'fixed', value}). Never exceeds the price. */
function calcDiscountAmount(price, discount) {
  const cents = toCents(price);
  if (!discount) return fromCents(0);
  let off = discount.type === 'percentage' ? Math.round((cents * Number(discount.value)) / 100) : toCents(discount.value);
  off = Math.min(Math.max(off, 0), cents);
  return fromCents(off);
}

/**
 * Validate a discount for a plan on a given day (YYYY-MM-DD strings compare lexicographically).
 * Returns { ok: true } or { ok: false, code, message }.
 */
function checkDiscountEligibility(discount, { planId, today }) {
  if (!discount) return { ok: false, code: 'DISCOUNT_NOT_FOUND', message: 'Discount not found' };
  if (!discount.is_active) return { ok: false, code: 'DISCOUNT_INACTIVE', message: 'This discount is not active' };
  if (discount.start_date && today < discount.start_date) return { ok: false, code: 'DISCOUNT_NOT_STARTED', message: 'This discount is not valid yet' };
  if (discount.end_date && today > discount.end_date) return { ok: false, code: 'DISCOUNT_EXPIRED', message: 'This discount has expired' };
  if (discount.max_uses !== null && discount.max_uses !== undefined && discount.used_count >= discount.max_uses) {
    return { ok: false, code: 'DISCOUNT_EXHAUSTED', message: 'This discount has reached its usage limit' };
  }
  if (discount.plan_id && Number(discount.plan_id) !== Number(planId)) {
    return { ok: false, code: 'DISCOUNT_NOT_ELIGIBLE', message: 'This discount does not apply to the selected plan' };
  }
  return { ok: true };
}

module.exports = { calcDiscountAmount, checkDiscountEligibility };
