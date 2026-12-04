const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../config/permissions');
const { parsePagination, sortClause, Where, pageMeta, escapeLike } = require('../utils/sql');
const { dayStartUtc, dayEndUtc } = require('../utils/dates');
const { toCents, fromCents } = require('../utils/money');
const { assertMemberAccess, scopeMemberColumn } = require('./access');
const notifications = require('./notificationService');
const activity = require('./activityService');
const { NET_AMOUNT, GROSS_AMOUNT, REFUND_AMOUNT } = require('./fragments');

/** Net amount received so far for a subscription (payments minus refunds). */
async function netPaidForSubscription(subscriptionId, conn) {
  const [r] = await query(`SELECT COALESCE(SUM(${NET_AMOUNT}), 0) AS net FROM payments p WHERE p.subscription_id = ?`, [subscriptionId], conn);
  return toCents(r.net);
}

/** Records a payment inside an existing transaction. Used by the payments API and by subscription creation. */
async function recordPayment(conn, actor, d) {
  const member = (await query('SELECT id FROM members WHERE id = ?', [d.member_id], conn))[0];
  if (!member) throw new ApiError(404, 'NOT_FOUND', 'Member not found');
  const status = d.status || 'paid';
  if (d.subscription_id) {
    const sub = (await query('SELECT id, member_id, total_amount, status FROM subscriptions WHERE id = ? FOR UPDATE', [d.subscription_id], conn))[0];
    if (!sub || Number(sub.member_id) !== Number(d.member_id)) throw new ApiError(400, 'INVALID_REFERENCE', 'The subscription does not belong to this member');
    if (status === 'paid') {
      const due = toCents(sub.total_amount) - (await netPaidForSubscription(sub.id, conn));
      if (toCents(d.amount) > due) throw new ApiError(409, 'OVERPAYMENT', `Payment exceeds the remaining balance (${fromCents(Math.max(due, 0))})`, { remaining: fromCents(Math.max(due, 0)) });
    }
  }
  const r = await query(
    "INSERT INTO payments (member_id, subscription_id, type, amount, method, status, reference, notes, paid_at, created_by) VALUES (?,?, 'payment', ?,?,?,?,?, UTC_TIMESTAMP(), ?)",
    [d.member_id, d.subscription_id || null, d.amount, d.method || 'cash', status, d.reference || null, d.notes || null, actor ? actor.id : null], conn);
  if (status === 'paid') {
    await notifications.notifyMember(d.member_id, { type: 'payment_received', title: 'Payment received', message: `We received your payment of ${fromCents(toCents(d.amount))}.`, data: { amount: fromCents(toCents(d.amount)) }, relatedType: 'payment', relatedId: r.insertId }, conn);
  }
  return r.insertId;
}

const SELECT = `SELECT p.id, p.member_id, m.full_name AS member_name, m.member_code, p.subscription_id, pl.name AS plan_name, p.refund_of_payment_id, p.type, p.amount, p.method, p.status, p.reference, p.notes, p.paid_at, u.full_name AS recorded_by
  FROM payments p JOIN members m ON m.id = p.member_id LEFT JOIN subscriptions s ON s.id = p.subscription_id LEFT JOIN subscription_plans pl ON pl.id = s.plan_id LEFT JOIN users u ON u.id = p.created_by`;

async function list(user, q) {
  const { page, limit, offset } = parsePagination(q);
  const w = new Where();
  scopeMemberColumn(user, w, 'p.member_id');
  if (q.member_id) w.add('p.member_id = ?', q.member_id);
  if (q.subscription_id) w.add('p.subscription_id = ?', q.subscription_id);
  if (q.status) w.add('p.status = ?', q.status);
  if (q.type) w.add('p.type = ?', q.type);
  if (q.method) w.add('p.method = ?', q.method);
  if (q.from) w.add('p.paid_at >= ?', dayStartUtc(q.from));
  if (q.to) w.add('p.paid_at <= ?', dayEndUtc(q.to));
  if (q.search) { const s = `%${escapeLike(q.search)}%`; w.add('(m.full_name LIKE ? OR m.member_code LIKE ? OR p.reference LIKE ?)', s, s, s); }
  const order = sortClause(q, { date: 'p.paid_at', amount: 'p.amount', member: 'm.full_name' }, 'p.id DESC');
  const rows = await query(`${SELECT} ${w.sql} ORDER BY ${order} LIMIT ? OFFSET ?`, [...w.params, limit, offset]);
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM payments p JOIN members m ON m.id = p.member_id ${w.sql}`, w.params);
  return { rows, meta: pageMeta(page, limit, total) };
}

async function get(user, id) {
  const rows = await query(`${SELECT} WHERE p.id = ?`, [id]);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Payment not found');
  if (user.role === ROLES.MEMBER) await assertMemberAccess(user, rows[0].member_id);
  return rows[0];
}

async function create(actor, body, req) {
  const id = await withTransaction((conn) => recordPayment(conn, actor, body));
  await activity.log(actor, 'payment.create', 'payment', id, { member_id: body.member_id, amount: body.amount, method: body.method }, req);
  return get(actor, id);
}

async function refund(actor, paymentId, { amount, reason }, req) {
  const id = await withTransaction(async (conn) => {
    const p = (await query('SELECT * FROM payments WHERE id = ? FOR UPDATE', [paymentId], conn))[0];
    if (!p) throw new ApiError(404, 'NOT_FOUND', 'Payment not found');
    if (p.type !== 'payment' || !['paid', 'partially_refunded'].includes(p.status)) throw new ApiError(409, 'NOT_REFUNDABLE', 'Only received payments can be refunded');
    const [r] = await query("SELECT COALESCE(SUM(amount), 0) AS refunded FROM payments WHERE refund_of_payment_id = ? AND type = 'refund'", [paymentId], conn);
    const refunded = toCents(r.refunded);
    const remaining = toCents(p.amount) - refunded;
    if (toCents(amount) > remaining) throw new ApiError(409, 'REFUND_EXCEEDS_PAYMENT', `Refund exceeds the refundable amount (${fromCents(remaining)})`, { refundable: fromCents(remaining) });
    const ins = await query(
      "INSERT INTO payments (member_id, subscription_id, refund_of_payment_id, type, amount, method, status, reference, notes, paid_at, created_by) VALUES (?,?,?, 'refund', ?,?, 'paid', ?,?, UTC_TIMESTAMP(), ?)",
      [p.member_id, p.subscription_id, p.id, amount, p.method, p.reference, reason || null, actor.id], conn);
    await query('UPDATE payments SET status = ? WHERE id = ?', [refunded + toCents(amount) >= toCents(p.amount) ? 'refunded' : 'partially_refunded', p.id], conn);
    await notifications.notifyMember(p.member_id, { type: 'payment_refunded', title: 'Refund issued', message: `A refund of ${fromCents(toCents(amount))} was issued.`, data: { amount: fromCents(toCents(amount)) }, relatedType: 'payment', relatedId: ins.insertId }, conn);
    return ins.insertId;
  });
  await activity.log(actor, 'payment.refund', 'payment', paymentId, { refund_id: id, amount }, req);
  return get(actor, id);
}

async function summary(q) {
  const w = new Where();
  if (q.from) w.add('p.paid_at >= ?', dayStartUtc(q.from));
  if (q.to) w.add('p.paid_at <= ?', dayEndUtc(q.to));
  const [t] = await query(
    `SELECT COALESCE(SUM(${GROSS_AMOUNT}),0) AS gross, COALESCE(SUM(${REFUND_AMOUNT}),0) AS refunds, COALESCE(SUM(${NET_AMOUNT}),0) AS net,
            COALESCE(SUM(CASE WHEN p.type='payment' AND p.status='pending' THEN p.amount ELSE 0 END),0) AS pending, COUNT(*) AS transactions FROM payments p ${w.sql}`, w.params);
  const byMethod = await query(`SELECT p.method, COALESCE(SUM(${NET_AMOUNT}),0) AS net FROM payments p ${w.sql} GROUP BY p.method ORDER BY net DESC`, w.params);
  return { ...t, by_method: byMethod };
}

module.exports = { recordPayment, netPaidForSubscription, list, get, create, refund, summary };
