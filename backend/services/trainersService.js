const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES, hasPermission } = require('../config/permissions');
const { parsePagination, sortClause, Where, pageMeta, escapeLike } = require('../utils/sql');
const { removeUpload } = require('../middleware/upload');
const { hash } = require('./authService');
const { todayStr } = require('../utils/dates');

const FIELDS = ['full_name', 'email', 'phone', 'specialization', 'bio', 'salary', 'hire_date', 'status'];
const nullable = (v) => (v === '' ? null : v);
const clean = (user, t) => { if (t && !hasPermission(user.role, 'trainers:salary')) delete t.salary; return t; };

async function list(user, q) {
  const { page, limit, offset } = parsePagination(q);
  const w = new Where();
  if (user.role === ROLES.TRAINER) w.add('t.id = ?', user.trainerId || 0); // trainers only see themselves
  if (q.search) { const s = `%${escapeLike(q.search)}%`; w.add('(t.full_name LIKE ? OR t.email LIKE ? OR t.specialization LIKE ?)', s, s, s); }
  if (q.status) w.add('t.status = ?', q.status);
  const order = sortClause(q, { name: 't.full_name', hired: 't.hire_date' }, 't.id DESC');
  const rows = await query(
    `SELECT t.id, t.full_name, t.email, t.phone, t.specialization, t.photo_path, t.salary, t.hire_date, t.status,
            (SELECT COUNT(*) FROM trainer_members tm WHERE tm.trainer_id = t.id) AS members_count,
            (SELECT COUNT(*) FROM classes c WHERE c.trainer_id = t.id AND c.is_active = 1) AS classes_count
       FROM trainers t ${w.sql} ORDER BY ${order} LIMIT ? OFFSET ?`, [...w.params, limit, offset]);
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM trainers t ${w.sql}`, w.params);
  return { rows: rows.map((r) => clean(user, r)), meta: pageMeta(page, limit, total) };
}

async function get(user, id) {
  if (user.role === ROLES.TRAINER && Number(id) !== Number(user.trainerId)) throw new ApiError(403, 'FORBIDDEN', 'You can only view your own profile');
  const rows = await query('SELECT * FROM trainers WHERE id = ?', [id]);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Trainer not found');
  return clean(user, rows[0]);
}

async function create(actor, body, file) {
  try {
    const id = await withTransaction(async (conn) => {
      const u = await query("INSERT INTO users (email, password_hash, full_name, phone, role) VALUES (?,?,?,?, 'trainer')", [body.email, await hash(body.password), body.full_name, nullable(body.phone) || null], conn);
      const r = await query('INSERT INTO trainers (user_id, full_name, email, phone, specialization, bio, photo_path, salary, hire_date, status) VALUES (?,?,?,?,?,?,?,?,?,?)',
        [u.insertId, body.full_name, body.email, nullable(body.phone) || null, nullable(body.specialization) || null, nullable(body.bio) || null, file ? file.publicPath : null, nullable(body.salary) ?? null, nullable(body.hire_date) || todayStr(), body.status || 'active'], conn);
      return r.insertId;
    });
    return get(actor, id);
  } catch (e) { if (file) removeUpload(file.publicPath); throw e; }
}

async function update(actor, id, body, file) {
  const existing = (await query('SELECT * FROM trainers WHERE id = ?', [id]))[0];
  if (!existing) { if (file) removeUpload(file.publicPath); throw new ApiError(404, 'NOT_FOUND', 'Trainer not found'); }
  try {
    await withTransaction(async (conn) => {
      const sets = []; const params = [];
      for (const k of FIELDS) if (body[k] !== undefined) { sets.push(`${k} = ?`); params.push(nullable(body[k])); }
      if (file) { sets.push('photo_path = ?'); params.push(file.publicPath); }
      if (sets.length) await query(`UPDATE trainers SET ${sets.join(', ')} WHERE id = ?`, [...params, id], conn);
      if (existing.user_id) {
        const us = []; const up = [];
        if (body.full_name) { us.push('full_name = ?'); up.push(body.full_name); }
        if (body.phone !== undefined) { us.push('phone = ?'); up.push(nullable(body.phone)); }
        if (body.email) { us.push('email = ?'); up.push(body.email); }
        if (body.status) { us.push('is_active = ?'); up.push(body.status === 'active' ? 1 : 0); if (body.status === 'inactive') us.push('token_version = token_version + 1'); }
        if (body.password) { us.push('password_hash = ?', 'token_version = token_version + 1'); up.push(await hash(body.password)); }
        if (us.length) await query(`UPDATE users SET ${us.join(', ')} WHERE id = ?`, [...up, existing.user_id], conn);
      }
    });
  } catch (e) { if (file) removeUpload(file.publicPath); throw e; }
  if (file && existing.photo_path) removeUpload(existing.photo_path);
  return get(actor, id);
}

async function remove(actor, id, permanent) {
  const t = (await query('SELECT * FROM trainers WHERE id = ?', [id]))[0];
  if (!t) throw new ApiError(404, 'NOT_FOUND', 'Trainer not found');
  if (!permanent) {
    await withTransaction(async (conn) => {
      await query("UPDATE trainers SET status = 'inactive' WHERE id = ?", [id], conn);
      if (t.user_id) await query('UPDATE users SET is_active = 0, token_version = token_version + 1 WHERE id = ?', [t.user_id], conn);
    });
    return { deactivated: true };
  }
  if (actor.role !== ROLES.SUPER_ADMIN) throw new ApiError(403, 'FORBIDDEN', 'Only a Super Admin can permanently delete trainers');
  await withTransaction(async (conn) => {
    await query('DELETE FROM trainers WHERE id = ?', [id], conn); // classes.trainer_id -> SET NULL
    if (t.user_id) await query('DELETE FROM users WHERE id = ?', [t.user_id], conn);
  });
  if (t.photo_path) removeUpload(t.photo_path);
  return { deleted: true };
}

async function listMembers(user, trainerId) {
  await get(user, trainerId);
  return query(
    `SELECT m.id, m.member_code, m.full_name, m.phone, m.photo_path, m.status, tm.assigned_at FROM trainer_members tm JOIN members m ON m.id = tm.member_id WHERE tm.trainer_id = ? ORDER BY m.full_name`, [trainerId]);
}
async function assignMembers(user, trainerId, memberIds) {
  await get(user, trainerId);
  const found = await query('SELECT id FROM members WHERE id IN (?)', [memberIds]);
  if (found.length !== new Set(memberIds).size) throw new ApiError(400, 'INVALID_REFERENCE', 'One or more members do not exist');
  await query('INSERT IGNORE INTO trainer_members (trainer_id, member_id) VALUES ?', [[...new Set(memberIds)].map((m) => [trainerId, m])]);
  return listMembers(user, trainerId);
}
async function unassignMember(user, trainerId, memberId) {
  await get(user, trainerId);
  await query('DELETE FROM trainer_members WHERE trainer_id = ? AND member_id = ?', [trainerId, memberId]);
}

async function getAvailability(user, trainerId) {
  await get(user, trainerId);
  return query('SELECT id, day_of_week, start_time, end_time FROM trainer_availability WHERE trainer_id = ? ORDER BY day_of_week, start_time', [trainerId]);
}
async function setAvailability(user, trainerId, slots) {
  await get(user, trainerId);
  for (const s of slots) if (s.end_time <= s.start_time) throw new ApiError(400, 'VALIDATION_ERROR', 'End time must be after start time');
  await withTransaction(async (conn) => {
    await query('DELETE FROM trainer_availability WHERE trainer_id = ?', [trainerId], conn);
    if (slots.length) await query('INSERT INTO trainer_availability (trainer_id, day_of_week, start_time, end_time) VALUES ?', [slots.map((s) => [trainerId, s.day_of_week, s.start_time, s.end_time])], conn);
  });
  return getAvailability(user, trainerId);
}
async function schedule(user, trainerId) {
  await get(user, trainerId);
  return query(
    `SELECT cs.id, cs.start_at, cs.end_at, cs.status, cs.capacity, c.id AS class_id, c.name AS class_name,
            (SELECT COUNT(*) FROM class_bookings b WHERE b.session_id = cs.id AND b.active_flag = 1) AS booked
       FROM class_sessions cs JOIN classes c ON c.id = cs.class_id WHERE c.trainer_id = ? AND cs.start_at >= UTC_TIMESTAMP() - INTERVAL 1 DAY ORDER BY cs.start_at LIMIT 100`, [trainerId]);
}

module.exports = { list, get, create, update, remove, listMembers, assignMembers, unassignMember, getAvailability, setAvailability, schedule };
