const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../config/permissions');
const { parsePagination, sortClause, Where, pageMeta, escapeLike } = require('../utils/sql');
const { hash } = require('./authService');

const COLS = 'u.id, u.email, u.full_name, u.phone, u.role, u.language, u.is_active, u.last_login_at, u.created_at';

// Admins may only manage receptionist / trainer / member accounts. Only a super admin touches admin & super admin accounts.
function assertCanManageRole(actor, role) {
  if (actor.role === ROLES.SUPER_ADMIN) return;
  if ([ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(role)) throw new ApiError(403, 'FORBIDDEN', 'Only a Super Admin can manage Admin and Super Admin accounts');
}

async function list(q) {
  const { page, limit, offset } = parsePagination(q);
  const w = new Where();
  if (q.search) { const s = `%${escapeLike(q.search)}%`; w.add('(u.full_name LIKE ? OR u.email LIKE ?)', s, s); }
  if (q.role) w.add('u.role = ?', q.role);
  if (q.active !== undefined) w.add('u.is_active = ?', q.active ? 1 : 0);
  const order = sortClause(q, { name: 'u.full_name', role: 'u.role', created: 'u.created_at' }, 'u.id DESC');
  const rows = await query(`SELECT ${COLS} FROM users u ${w.sql} ORDER BY ${order} LIMIT ? OFFSET ?`, [...w.params, limit, offset]);
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM users u ${w.sql}`, w.params);
  return { rows, meta: pageMeta(page, limit, total) };
}

async function get(id) {
  const rows = await query(`SELECT ${COLS} FROM users u WHERE u.id = ?`, [id]);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'User not found');
  return rows[0];
}

async function create(actor, body) {
  assertCanManageRole(actor, body.role);
  const r = await query('INSERT INTO users (email, password_hash, full_name, phone, role, language) VALUES (?,?,?,?,?,?)',
    [body.email, await hash(body.password), body.full_name, body.phone || null, body.role, body.language || 'en']);
  return get(r.insertId);
}

async function update(actor, id, body) {
  const target = await get(id);
  assertCanManageRole(actor, target.role);
  if (['trainer', 'member'].includes(target.role) && body.role) throw new ApiError(400, 'ROLE_LOCKED', 'Trainer and member roles are managed from their own pages');
  if (body.role) assertCanManageRole(actor, body.role);
  if (Number(id) === actor.id && (body.is_active === false || (body.role && body.role !== actor.role))) throw new ApiError(400, 'SELF_LOCKOUT', 'You cannot deactivate or change the role of your own account');
  const sets = []; const params = [];
  for (const k of ['email', 'full_name', 'phone', 'role', 'language']) if (body[k] !== undefined) { sets.push(`${k} = ?`); params.push(body[k] === '' ? null : body[k]); }
  if (body.is_active !== undefined) { sets.push('is_active = ?'); params.push(body.is_active ? 1 : 0); }
  if (body.password) { sets.push('password_hash = ?'); params.push(await hash(body.password)); }
  // Role change, deactivation or password reset invalidates existing sessions.
  if (body.role || body.is_active === false || body.password) sets.push('token_version = token_version + 1');
  if (sets.length) await query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
  return get(id);
}

async function deactivate(actor, id) { return update(actor, id, { is_active: false }); }

module.exports = { list, get, create, update, deactivate };
