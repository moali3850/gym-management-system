const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { parsePagination, sortClause, Where, pageMeta, escapeLike } = require('../utils/sql');
const { todayStr } = require('../utils/dates');
const { calcDiscountAmount, checkDiscountEligibility } = require('../utils/pricing');
const { fromCents, toCents } = require('../utils/money');

const nullable = (v) => (v === '' || v === undefined ? null : v);

async function list(q) {
  const { page, limit, offset } = parsePagination(q);
  const w = new Where();
  if (q.active !== undefined) w.add('d.is_active = ?', q.active ? 1 : 0);
  if (q.search) { const s = `%${escapeLike(q.search)}%`; w.add('(d.code LIKE ? OR d.name LIKE ?)', s, s); }
  const order = sortClause(q, { code: 'd.code', value: 'd.value', end: 'd.end_date' }, 'd.id DESC');
  const rows = await query(`SELECT d.*, p.name AS plan_name FROM discounts d LEFT JOIN subscription_plans p ON p.id = d.plan_id ${w.sql} ORDER BY ${order} LIMIT ? OFFSET ?`, [...w.params, limit, offset]);
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM discounts d ${w.sql}`, w.params);
  return { rows, meta: pageMeta(page, limit, total) };
}
async function get(id) {
  const rows = await query('SELECT d.*, p.name AS plan_name FROM discounts d LEFT JOIN subscription_plans p ON p.id = d.plan_id WHERE d.id = ?', [id]);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Discount not found');
  return rows[0];
}
function assertRules(d) {
  if (d.type === 'percentage' && Number(d.value) > 100) throw new ApiError(400, 'VALIDATION_ERROR', 'A percentage discount cannot exceed 100');
  if (d.start_date && d.end_date && d.end_date < d.start_date) throw new ApiError(400, 'VALIDATION_ERROR', 'End date must be on or after the start date');
}
async function create(body) {
  assertRules(body);
  const r = await query('INSERT INTO discounts (code, name, description, type, value, plan_id, start_date, end_date, max_uses, is_active) VALUES (?,?,?,?,?,?,?,?,?,?)',
    [body.code, body.name, nullable(body.description), body.type, body.value, nullable(body.plan_id), nullable(body.start_date), nullable(body.end_date), nullable(body.max_uses), body.is_active === undefined ? 1 : body.is_active ? 1 : 0]);
  return get(r.insertId);
}
async function update(id, body) {
  const cur = await get(id);
  assertRules({ ...cur, ...body });
  const sets = []; const params = [];
  for (const k of ['code', 'name', 'description', 'type', 'value', 'plan_id', 'start_date', 'end_date', 'max_uses']) if (body[k] !== undefined) { sets.push(`${k} = ?`); params.push(nullable(body[k])); }
  if (body.is_active !== undefined) { sets.push('is_active = ?'); params.push(body.is_active ? 1 : 0); }
  if (sets.length) await query(`UPDATE discounts SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
  return get(id);
}
async function remove(id) {
  const d = await get(id);
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM subscriptions WHERE discount_id = ?', [id]);
  if (n > 0 || d.used_count > 0) { await query('UPDATE discounts SET is_active = 0 WHERE id = ?', [id]); return { deactivated: true }; }
  await query('DELETE FROM discounts WHERE id = ?', [id]);
  return { deleted: true };
}

/** Server-side validation used both by the "check code" endpoint and when a subscription is created. */
async function validateCode(code, planId, conn = null, lock = false) {
  const rows = await query(`SELECT * FROM discounts WHERE code = ? ${lock ? 'FOR UPDATE' : ''}`, [code], conn);
  const plan = (await query('SELECT id, price FROM subscription_plans WHERE id = ?', [planId], conn))[0];
  if (!plan) throw new ApiError(404, 'NOT_FOUND', 'Plan not found');
  const check = checkDiscountEligibility(rows[0], { planId, today: todayStr() });
  if (!check.ok) throw new ApiError(409, check.code, check.message);
  const discount_amount = calcDiscountAmount(plan.price, rows[0]);
  return { discount: rows[0], price: plan.price, discount_amount, final_price: fromCents(toCents(plan.price) - toCents(discount_amount)) };
}

module.exports = { list, get, create, update, remove, validateCode };
