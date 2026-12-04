const env = require('../config/env');
const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { parsePagination, sortClause, Where, pageMeta, escapeLike } = require('../utils/sql');
const { todayStr, addDays, diffDays, computeEndDate } = require('../utils/dates');
const { toCents, fromCents } = require('../utils/money');
const { calcDiscountAmount, checkDiscountEligibility } = require('../utils/pricing');
const { assertMemberAccess, scopeMemberColumn, requireMember } = require('./access');
const payments = require('./paymentsService');
const notifications = require('./notificationService');
const activity = require('./activityService');
const { NET_AMOUNT } = require('./fragments');

/** Status as the member experiences it today (no need to wait for the background job). */
const effectiveStatus = () => ({ sql: "CASE WHEN s.status = 'active' AND s.end_date < ? THEN 'expired' WHEN s.status = 'active' AND s.start_date > ? THEN 'pending' ELSE s.status END", params: (t) => [t, t] });

const SELECT_BASE = (eff) => `SELECT s.id, s.member_id, m.full_name AS member_name, m.member_code, s.plan_id, p.name AS plan_name, s.start_date, s.end_date, ${eff.sql} AS status, s.status AS stored_status,
    s.price, s.discount_amount, s.total_amount, s.freeze_days_used, s.renewed_from_id, s.notes, s.created_at,
    (SELECT COALESCE(SUM(${NET_AMOUNT}), 0) FROM payments p WHERE p.subscription_id = s.id) AS paid_amount
  FROM subscriptions s JOIN members m ON m.id = s.member_id JOIN subscription_plans p ON p.id = s.plan_id`;

const withBalance = (r) => ({ ...r, balance_due: fromCents(Math.max(toCents(r.total_amount) - toCents(r.paid_amount), 0)) });

async function list(user, q) {
  const { page, limit, offset } = parsePagination(q);
  const today = todayStr();
  const eff = effectiveStatus();
  const w = new Where();
  scopeMemberColumn(user, w, 's.member_id');
  if (q.member_id) w.add('s.member_id = ?', q.member_id);
  if (q.plan_id) w.add('s.plan_id = ?', q.plan_id);
  if (q.status) w.add(`${eff.sql} = ?`, ...eff.params(today), q.status);
  if (q.search) { const s = `%${escapeLike(q.search)}%`; w.add('(m.full_name LIKE ? OR m.member_code LIKE ?)', s, s); }
  const order = sortClause(q, { start: 's.start_date', end: 's.end_date', member: 'm.full_name', total: 's.total_amount' }, 's.id DESC');
  const rows = await query(`${SELECT_BASE(eff)} ${w.sql} ORDER BY ${order} LIMIT ? OFFSET ?`, [...eff.params(today), ...w.params, limit, offset]);
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM subscriptions s JOIN members m ON m.id = s.member_id ${w.sql}`, w.params);
  return { rows: rows.map(withBalance), meta: pageMeta(page, limit, total) };
}

async function get(user, id) {
  const eff = effectiveStatus();
  const rows = await query(`${SELECT_BASE(eff)} WHERE s.id = ?`, [...eff.params(todayStr()), id]);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Subscription not found');
  await assertMemberAccess(user, rows[0].member_id);
  const sub = withBalance(rows[0]);
  sub.freezes = await query('SELECT id, start_date, end_date, days_applied, reason FROM subscription_freezes WHERE subscription_id = ? ORDER BY id DESC', [id]);
  return sub;
}

async function expiring(days) {
  const today = todayStr();
  return query(
    `SELECT s.id, s.member_id, m.full_name AS member_name, m.phone, m.member_code, p.name AS plan_name, s.end_date, DATEDIFF(s.end_date, ?) AS days_left
       FROM subscriptions s JOIN members m ON m.id = s.member_id JOIN subscription_plans p ON p.id = s.plan_id
      WHERE s.status = 'active' AND s.end_date >= ? AND s.end_date <= ? ORDER BY s.end_date ASC LIMIT 200`, [today, today, addDays(today, days)]);
}

/** Creates a subscription inside a transaction (also used by renew). */
async function createInTx(conn, actor, d) {
  const today = todayStr();
  const member = await requireMember(d.member_id, conn, true); // row lock serialises concurrent subscriptions for the same member
  if (member.status !== 'active') throw new ApiError(409, 'MEMBER_NOT_ACTIVE', 'Only active members can be given a subscription');
  const plan = (await query('SELECT * FROM subscription_plans WHERE id = ?', [d.plan_id], conn))[0];
  if (!plan) throw new ApiError(404, 'NOT_FOUND', 'Plan not found');
  if (!plan.is_active) throw new ApiError(409, 'PLAN_INACTIVE', 'This plan is no longer available');
  const start = d.start_date || today;
  if (start < today) throw new ApiError(400, 'VALIDATION_ERROR', 'Start date cannot be in the past');
  const end = computeEndDate(start, plan.duration_days);

  const overlap = await query("SELECT id FROM subscriptions WHERE member_id = ? AND status IN ('pending','active','frozen') AND start_date <= ? AND end_date >= ? LIMIT 1", [d.member_id, end, start], conn);
  if (overlap.length) throw new ApiError(409, 'SUBSCRIPTION_OVERLAP', 'The member already has a subscription covering these dates. Renew it instead or choose a later start date.');

  let discount = null; let discountAmount = '0.00';
  if (d.discount_code) {
    discount = (await query('SELECT * FROM discounts WHERE code = ? FOR UPDATE', [d.discount_code], conn))[0];
    const check = checkDiscountEligibility(discount, { planId: plan.id, today });
    if (!check.ok) throw new ApiError(409, check.code, check.message);
    discountAmount = calcDiscountAmount(plan.price, discount);
  }
  const total = fromCents(toCents(plan.price) - toCents(discountAmount));
  const r = await query(
    'INSERT INTO subscriptions (member_id, plan_id, discount_id, renewed_from_id, start_date, end_date, status, price, discount_amount, total_amount, notes, created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
    [d.member_id, plan.id, discount ? discount.id : null, d.renewed_from_id || null, start, end, start > today ? 'pending' : 'active', plan.price, discountAmount, total, d.notes || null, actor.id], conn);
  if (discount) await query('UPDATE discounts SET used_count = used_count + 1 WHERE id = ?', [discount.id], conn);

  if (d.payment) {
    if (toCents(d.payment.amount) > toCents(total)) throw new ApiError(409, 'OVERPAYMENT', `Payment exceeds the subscription total (${total})`, { remaining: total });
    await payments.recordPayment(conn, actor, { member_id: d.member_id, subscription_id: r.insertId, ...d.payment, status: 'paid' });
  }
  await notifications.notifyMember(d.member_id, { type: 'subscription_created', title: 'Subscription activated', message: `Your ${plan.name} subscription is valid until ${end}.`, data: { plan: plan.name, end_date: end }, relatedType: 'subscription', relatedId: r.insertId }, conn);
  return r.insertId;
}

async function create(actor, body, req) {
  const id = await withTransaction((conn) => createInTx(conn, actor, body));
  await activity.log(actor, 'subscription.create', 'subscription', id, { member_id: body.member_id, plan_id: body.plan_id }, req);
  return get(actor, id);
}

async function renew(actor, id, body, req) {
  const newId = await withTransaction(async (conn) => {
    const old = (await query('SELECT * FROM subscriptions WHERE id = ? FOR UPDATE', [id], conn))[0];
    if (!old) throw new ApiError(404, 'NOT_FOUND', 'Subscription not found');
    if (old.status === 'frozen') throw new ApiError(409, 'SUBSCRIPTION_FROZEN', 'Unfreeze the subscription before renewing it');
    if (old.status === 'pending') throw new ApiError(409, 'SUBSCRIPTION_PENDING', 'A pending subscription cannot be renewed');
    const today = todayStr();
    const stillRunning = old.status === 'active' && old.end_date >= today;
    return createInTx(conn, actor, {
      member_id: old.member_id, plan_id: body.plan_id || old.plan_id, start_date: stillRunning ? addDays(old.end_date, 1) : today,
      discount_code: body.discount_code, payment: body.payment, renewed_from_id: old.id,
    });
  });
  await activity.log(actor, 'subscription.renew', 'subscription', newId, { renewed_from: Number(id) }, req);
  return get(actor, newId);
}

/** Ends a freeze: the end date is pushed out by the days actually frozen (capped by MAX_FREEZE_DAYS in total). */
async function unfreezeInTx(conn, sub, userId) {
  const today = todayStr();
  const fr = (await query('SELECT * FROM subscription_freezes WHERE subscription_id = ? AND end_date IS NULL ORDER BY id DESC LIMIT 1 FOR UPDATE', [sub.id], conn))[0];
  const frozenDays = fr ? Math.max(diffDays(fr.start_date, today), 0) : 0;
  const applied = Math.min(frozenDays, Math.max(env.maxFreezeDays - sub.freeze_days_used, 0));
  const newEnd = addDays(sub.end_date, applied);
  await query("UPDATE subscriptions SET status = 'active', end_date = ?, freeze_days_used = freeze_days_used + ? WHERE id = ?", [newEnd, applied, sub.id], conn);
  if (fr) await query('UPDATE subscription_freezes SET end_date = ?, days_applied = ? WHERE id = ?', [today, applied, fr.id], conn);
  await notifications.notifyMember(sub.member_id, { type: 'subscription_unfrozen', title: 'Subscription resumed', message: `Your subscription is active again and now ends on ${newEnd}.`, data: { end_date: newEnd }, relatedType: 'subscription', relatedId: sub.id }, conn);
  return { applied, newEnd };
}

async function freeze(actor, id, { reason }, req) {
  await withTransaction(async (conn) => {
    const sub = (await query('SELECT * FROM subscriptions WHERE id = ? FOR UPDATE', [id], conn))[0];
    if (!sub) throw new ApiError(404, 'NOT_FOUND', 'Subscription not found');
    const today = todayStr();
    if (sub.status !== 'active' || sub.start_date > today || sub.end_date < today) throw new ApiError(409, 'NOT_FREEZABLE', 'Only a currently active subscription can be frozen');
    if (env.maxFreezeDays - sub.freeze_days_used <= 0) throw new ApiError(409, 'FREEZE_LIMIT_REACHED', `This subscription has used all ${env.maxFreezeDays} freeze days`);
    await query('INSERT INTO subscription_freezes (subscription_id, start_date, reason, created_by) VALUES (?,?,?,?)', [id, today, reason || null, actor.id], conn);
    await query("UPDATE subscriptions SET status = 'frozen' WHERE id = ?", [id], conn);
    await notifications.notifyMember(sub.member_id, { type: 'subscription_frozen', title: 'Subscription frozen', message: 'Your subscription has been frozen.', data: {}, relatedType: 'subscription', relatedId: id }, conn);
  });
  await activity.log(actor, 'subscription.freeze', 'subscription', id, { reason }, req);
  return get(actor, id);
}

async function unfreeze(actor, id, req) {
  const result = await withTransaction(async (conn) => {
    const sub = (await query('SELECT * FROM subscriptions WHERE id = ? FOR UPDATE', [id], conn))[0];
    if (!sub) throw new ApiError(404, 'NOT_FOUND', 'Subscription not found');
    if (sub.status !== 'frozen') throw new ApiError(409, 'NOT_FROZEN', 'This subscription is not frozen');
    return unfreezeInTx(conn, sub, actor.id);
  });
  await activity.log(actor, 'subscription.unfreeze', 'subscription', id, result, req);
  return get(actor, id);
}

async function cancel(actor, id, req) {
  await withTransaction(async (conn) => {
    const sub = (await query('SELECT * FROM subscriptions WHERE id = ? FOR UPDATE', [id], conn))[0];
    if (!sub) throw new ApiError(404, 'NOT_FOUND', 'Subscription not found');
    if (['cancelled', 'expired'].includes(sub.status) || sub.end_date < todayStr()) throw new ApiError(409, 'NOT_CANCELLABLE', 'This subscription has already ended');
    if (sub.status === 'frozen') await query('UPDATE subscription_freezes SET end_date = ?, days_applied = 0 WHERE subscription_id = ? AND end_date IS NULL', [todayStr(), id], conn);
    await query("UPDATE subscriptions SET status = 'cancelled' WHERE id = ?", [id], conn);
  });
  await activity.log(actor, 'subscription.cancel', 'subscription', id, null, req);
  return get(actor, id);
}

/** The subscription that lets a member through the door today, or null. */
async function findValidSubscription(memberId, conn = null) {
  const today = todayStr();
  const rows = await query("SELECT id, end_date FROM subscriptions WHERE member_id = ? AND status = 'active' AND start_date <= ? AND end_date >= ? ORDER BY end_date DESC LIMIT 1", [memberId, today, today], conn);
  return rows[0] || null;
}

module.exports = { list, get, expiring, create, renew, freeze, unfreeze, unfreezeInTx, cancel, findValidSubscription };
