const crypto = require('crypto');
const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../config/permissions');
const { parsePagination, sortClause, Where, pageMeta, escapeLike } = require('../utils/sql');
const { todayStr } = require('../utils/dates');
const { assertMemberAccess, scopeMemberColumn } = require('./access');
const { removeUpload } = require('../middleware/upload');
const { hash } = require('./authService');
const notifications = require('./notificationService');

const FIELDS = ['full_name', 'email', 'phone', 'gender', 'date_of_birth', 'address', 'emergency_contact_name', 'emergency_contact_phone', 'status', 'join_date', 'notes'];
const nullable = (v) => (v === '' ? null : v);

/** Derived table: one row per member that currently has a usable (active in date range, or frozen) subscription. */
function currentSubJoin(today) {
  return {
    sql: `LEFT JOIN (SELECT member_id, MAX(end_date) AS end_date, MAX(status = 'frozen') AS is_frozen
                       FROM subscriptions
                      WHERE status = 'frozen' OR (status = 'active' AND start_date <= ? AND end_date >= ?)
                      GROUP BY member_id) cs ON cs.member_id = m.id`,
    params: [today, today],
  };
}
const MEMBERSHIP_SQL = `CASE WHEN cs.member_id IS NOT NULL THEN IF(cs.is_frozen = 1, 'frozen', 'active')
                             WHEN (SELECT COUNT(*) FROM subscriptions s0 WHERE s0.member_id = m.id) > 0 THEN 'expired' ELSE 'none' END`;

async function list(user, q) {
  const { page, limit, offset } = parsePagination(q);
  const today = todayStr();
  const join = currentSubJoin(today);
  const w = new Where();
  scopeMemberColumn(user, w, 'm.id');
  if (q.search) { const s = `%${escapeLike(q.search)}%`; w.add('(m.full_name LIKE ? OR m.email LIKE ? OR m.phone LIKE ? OR m.member_code LIKE ?)', s, s, s, s); }
  if (q.status) w.add('m.status = ?', q.status);
  if (q.gender) w.add('m.gender = ?', q.gender);
  if (q.trainer_id) w.add('m.id IN (SELECT member_id FROM trainer_members WHERE trainer_id = ?)', q.trainer_id);
  if (q.membership) w.add(`${MEMBERSHIP_SQL} = ?`, q.membership);
  const order = sortClause(q, { name: 'm.full_name', joined: 'm.join_date', code: 'm.member_code', status: 'm.status' }, 'm.id DESC');
  const base = `FROM members m ${join.sql} ${w.sql}`;
  const rows = await query(
    `SELECT m.id, m.member_code, m.full_name, m.email, m.phone, m.gender, m.status, m.join_date, m.photo_path, cs.end_date AS membership_end, ${MEMBERSHIP_SQL} AS membership_status ${base} ORDER BY ${order} LIMIT ? OFFSET ?`,
    [...join.params, ...w.params, limit, offset]);
  const [{ total }] = await query(`SELECT COUNT(*) AS total ${base}`, [...join.params, ...w.params]);
  return { rows, meta: pageMeta(page, limit, total) };
}

async function get(user, id) {
  await assertMemberAccess(user, id);
  const today = todayStr();
  const join = currentSubJoin(today);
  const rows = await query(
    `SELECT m.*, cs.end_date AS membership_end, ${MEMBERSHIP_SQL} AS membership_status,
            (SELECT COUNT(*) FROM attendance a WHERE a.member_id = m.id) AS total_visits,
            (SELECT COALESCE(SUM(CASE WHEN p.type = 'payment' AND p.status IN ('paid','partially_refunded','refunded') THEN p.amount WHEN p.type = 'refund' THEN -p.amount ELSE 0 END), 0) FROM payments p WHERE p.member_id = m.id) AS total_paid
       FROM members m ${join.sql} WHERE m.id = ?`, [...join.params, id]);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Member not found');
  const member = rows[0];
  member.current_subscription = (await query(
    `SELECT s.id, s.start_date, s.end_date, s.status, p.name AS plan_name FROM subscriptions s JOIN subscription_plans p ON p.id = s.plan_id
      WHERE s.member_id = ? AND (s.status = 'frozen' OR (s.status = 'active' AND s.start_date <= ? AND s.end_date >= ?)) ORDER BY s.end_date DESC LIMIT 1`, [id, today, today]))[0] || null;
  member.trainers = await query('SELECT t.id, t.full_name FROM trainer_members tm JOIN trainers t ON t.id = tm.trainer_id WHERE tm.member_id = ?', [id]);
  return member;
}

async function create(actor, body, file) {
  if (body.password && !body.email) throw new ApiError(400, 'VALIDATION_ERROR', 'Email is required to create a login for the member');
  const pwHash = body.password ? await hash(body.password) : null;
  try {
    const id = await withTransaction(async (conn) => {
      let userId = null;
      if (pwHash) {
        const u = await query("INSERT INTO users (email, password_hash, full_name, phone, role) VALUES (?,?,?,?, 'member')", [body.email, pwHash, body.full_name, nullable(body.phone) || null], conn);
        userId = u.insertId;
      }
      const r = await query(
        `INSERT INTO members (user_id, member_code, full_name, email, phone, gender, date_of_birth, address, emergency_contact_name, emergency_contact_phone, photo_path, status, join_date, notes)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [userId, crypto.randomBytes(8).toString('hex'), body.full_name, nullable(body.email) || null, nullable(body.phone) || null, nullable(body.gender) || null, nullable(body.date_of_birth) || null,
          nullable(body.address) || null, nullable(body.emergency_contact_name) || null, nullable(body.emergency_contact_phone) || null, file ? file.publicPath : null, body.status || 'active', body.join_date || todayStr(), nullable(body.notes) || null], conn);
      await query('UPDATE members SET member_code = ? WHERE id = ?', [`GYM${String(r.insertId).padStart(6, '0')}`, r.insertId], conn);
      if (userId) await notifications.notifyUsers([userId], { type: 'welcome', title: 'Welcome', message: 'Your gym account is ready.', data: {} }, conn);
      return r.insertId;
    });
    return get(actor, id);
  } catch (e) { if (file) removeUpload(file.publicPath); throw e; }
}

async function update(actor, id, body, file) {
  const existing = (await query('SELECT * FROM members WHERE id = ?', [id]))[0];
  if (!existing) { if (file) removeUpload(file.publicPath); throw new ApiError(404, 'NOT_FOUND', 'Member not found'); }
  try {
    await withTransaction(async (conn) => {
      const sets = []; const params = [];
      for (const k of FIELDS) if (body[k] !== undefined) { sets.push(`${k} = ?`); params.push(nullable(body[k])); }
      if (file) { sets.push('photo_path = ?'); params.push(file.publicPath); }
      if (sets.length) await query(`UPDATE members SET ${sets.join(', ')} WHERE id = ?`, [...params, id], conn);

      const email = body.email !== undefined ? nullable(body.email) : existing.email;
      if (existing.user_id) {
        const us = []; const up = [];
        if (body.full_name) { us.push('full_name = ?'); up.push(body.full_name); }
        if (body.phone !== undefined) { us.push('phone = ?'); up.push(nullable(body.phone)); }
        if (body.email) { us.push('email = ?'); up.push(body.email); }
        if (body.status) { us.push('is_active = ?'); up.push(body.status === 'active' ? 1 : 0); if (body.status !== 'active') us.push('token_version = token_version + 1'); }
        if (body.password) { us.push('password_hash = ?', 'token_version = token_version + 1'); up.push(await hash(body.password)); }
        if (us.length) await query(`UPDATE users SET ${us.join(', ')} WHERE id = ?`, [...up, existing.user_id], conn);
      } else if (body.password) {
        if (!email) throw new ApiError(400, 'VALIDATION_ERROR', 'Email is required to create a login for the member');
        const u = await query("INSERT INTO users (email, password_hash, full_name, phone, role) VALUES (?,?,?,?, 'member')", [email, await hash(body.password), body.full_name || existing.full_name, existing.phone], conn);
        await query('UPDATE members SET user_id = ? WHERE id = ?', [u.insertId, id], conn);
      }
    });
  } catch (e) { if (file) removeUpload(file.publicPath); throw e; }
  if (file && existing.photo_path) removeUpload(existing.photo_path);
  return get(actor, id);
}

/** Default: deactivate (keeps history). permanent=true (super admin) only works when the member has no financial records. */
async function remove(actor, id, permanent) {
  const m = (await query('SELECT * FROM members WHERE id = ?', [id]))[0];
  if (!m) throw new ApiError(404, 'NOT_FOUND', 'Member not found');
  if (!permanent) {
    await withTransaction(async (conn) => {
      await query("UPDATE members SET status = 'inactive' WHERE id = ?", [id], conn);
      if (m.user_id) await query('UPDATE users SET is_active = 0, token_version = token_version + 1 WHERE id = ?', [m.user_id], conn);
    });
    return { deactivated: true };
  }
  if (actor.role !== ROLES.SUPER_ADMIN) throw new ApiError(403, 'FORBIDDEN', 'Only a Super Admin can permanently delete members');
  await withTransaction(async (conn) => {
    await query('DELETE FROM members WHERE id = ?', [id], conn); // FK RESTRICT blocks this when subscriptions/payments exist
    if (m.user_id) await query('DELETE FROM users WHERE id = ?', [m.user_id], conn);
  });
  if (m.photo_path) removeUpload(m.photo_path);
  return { deleted: true };
}

async function history(user, id, table, q) {
  await assertMemberAccess(user, id);
  const { page, limit, offset } = parsePagination(q);
  const defs = {
    attendance: { select: 'a.id, a.check_in_date, a.check_in_at, a.check_out_at, a.auto_closed', from: 'attendance a', where: 'a.member_id = ?', order: 'a.id DESC' },
    subscriptions: {
      select: `s.id, s.member_id, s.plan_id, s.start_date, s.end_date, CASE WHEN s.status = 'active' AND s.end_date < ? THEN 'expired' ELSE s.status END AS status, s.price, s.discount_amount, s.total_amount, p.name AS plan_name,
        (SELECT COALESCE(SUM(CASE WHEN py.type = 'payment' AND py.status IN ('paid','partially_refunded','refunded') THEN py.amount WHEN py.type = 'refund' THEN -py.amount ELSE 0 END), 0) FROM payments py WHERE py.subscription_id = s.id) AS paid_amount`,
      selectParams: [todayStr()], from: 'subscriptions s JOIN subscription_plans p ON p.id = s.plan_id', where: 's.member_id = ?', order: 's.id DESC',
    },
    payments: { select: 'p.id, p.type, p.amount, p.method, p.status, p.reference, p.paid_at, p.subscription_id', from: 'payments p', where: 'p.member_id = ?', order: 'p.id DESC' },
  };
  const d = defs[table];
  let rows = await query(`SELECT ${d.select} FROM ${d.from} WHERE ${d.where} ORDER BY ${d.order} LIMIT ? OFFSET ?`, [...(d.selectParams || []), id, limit, offset]);
  if (table === 'subscriptions') rows = rows.map((r) => ({ ...r, balance_due: Math.max(Math.round(Number(r.total_amount) * 100) - Math.round(Number(r.paid_amount) * 100), 0) / 100 }));
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM ${d.from} WHERE ${d.where}`, [id]);
  return { rows, meta: pageMeta(page, limit, total) };
}

module.exports = { list, get, create, update, remove, history, currentSubJoin, MEMBERSHIP_SQL };
