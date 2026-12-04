const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../config/permissions');
const { parsePagination, sortClause, Where, pageMeta, escapeLike } = require('../utils/sql');

const parseRow = (r) => { if (r && typeof r.features === 'string') { try { r.features = JSON.parse(r.features); } catch (_) { r.features = []; } } return r; };

async function list(user, q) {
  const { page, limit, offset } = parsePagination(q, { defaultLimit: 50 });
  const w = new Where();
  if (user.role === ROLES.MEMBER || user.role === ROLES.TRAINER) w.add('p.is_active = 1');
  else if (q.active !== undefined) w.add('p.is_active = ?', q.active ? 1 : 0);
  if (q.search) w.add('p.name LIKE ?', `%${escapeLike(q.search)}%`);
  const order = sortClause(q, { name: 'p.name', price: 'p.price', duration: 'p.duration_days' }, 'p.price ASC, p.id ASC');
  const rows = await query(`SELECT p.*, (SELECT COUNT(*) FROM subscriptions s WHERE s.plan_id = p.id AND s.status IN ('active','frozen')) AS active_subscriptions FROM subscription_plans p ${w.sql} ORDER BY ${order} LIMIT ? OFFSET ?`, [...w.params, limit, offset]);
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM subscription_plans p ${w.sql}`, w.params);
  return { rows: rows.map(parseRow), meta: pageMeta(page, limit, total) };
}
async function get(id) {
  const rows = await query('SELECT * FROM subscription_plans WHERE id = ?', [id]);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Plan not found');
  return parseRow(rows[0]);
}
async function create(body) {
  const r = await query('INSERT INTO subscription_plans (name, description, duration_days, price, features, is_active) VALUES (?,?,?,?,?,?)',
    [body.name, body.description || null, body.duration_days, body.price, JSON.stringify(body.features || []), body.is_active === undefined ? 1 : body.is_active ? 1 : 0]);
  return get(r.insertId);
}
async function update(id, body) {
  await get(id);
  const sets = []; const params = [];
  for (const k of ['name', 'description', 'duration_days', 'price']) if (body[k] !== undefined) { sets.push(`${k} = ?`); params.push(body[k] === '' ? null : body[k]); }
  if (body.features !== undefined) { sets.push('features = ?'); params.push(JSON.stringify(body.features)); }
  if (body.is_active !== undefined) { sets.push('is_active = ?'); params.push(body.is_active ? 1 : 0); }
  // Changing price/duration only affects future subscriptions: existing ones keep their own price and dates.
  if (sets.length) await query(`UPDATE subscription_plans SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
  return get(id);
}
async function remove(id) {
  await get(id);
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM subscriptions WHERE plan_id = ?', [id]);
  if (n > 0) { await query('UPDATE subscription_plans SET is_active = 0 WHERE id = ?', [id]); return { deactivated: true }; }
  await query('DELETE FROM subscription_plans WHERE id = ?', [id]);
  return { deleted: true };
}
module.exports = { list, get, create, update, remove };
