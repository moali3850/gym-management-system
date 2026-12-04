const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../config/permissions');
const { parsePagination, sortClause, Where, pageMeta, escapeLike } = require('../utils/sql');
const { todayStr, toSqlDateTime, dayStartUtc, dayEndUtc } = require('../utils/dates');
const { assertMemberAccess, isStaff, requireMember } = require('./access');
const subs = require('./subscriptionsService');
const notifications = require('./notificationService');
const activity = require('./activityService');

const nullable = (v) => (v === '' || v === undefined ? null : v);
const SEATS = '(SELECT COUNT(*) FROM class_bookings b WHERE b.session_id = cs.id AND b.active_flag = 1)';

// ---------- classes ----------
async function list(q) {
  const { page, limit, offset } = parsePagination(q);
  const w = new Where();
  if (q.active !== undefined) w.add('c.is_active = ?', q.active ? 1 : 0);
  if (q.trainer_id) w.add('c.trainer_id = ?', q.trainer_id);
  if (q.search) w.add('c.name LIKE ?', `%${escapeLike(q.search)}%`);
  const order = sortClause(q, { name: 'c.name', capacity: 'c.capacity' }, 'c.id DESC');
  const rows = await query(`SELECT c.*, t.full_name AS trainer_name FROM classes c LEFT JOIN trainers t ON t.id = c.trainer_id ${w.sql} ORDER BY ${order} LIMIT ? OFFSET ?`, [...w.params, limit, offset]);
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM classes c ${w.sql}`, w.params);
  return { rows, meta: pageMeta(page, limit, total) };
}
async function get(id) {
  const rows = await query('SELECT c.*, t.full_name AS trainer_name FROM classes c LEFT JOIN trainers t ON t.id = c.trainer_id WHERE c.id = ?', [id]);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Class not found');
  return rows[0];
}
async function create(body) {
  const r = await query('INSERT INTO classes (name, description, trainer_id, capacity, duration_minutes, location, is_active) VALUES (?,?,?,?,?,?,?)',
    [body.name, nullable(body.description), nullable(body.trainer_id), body.capacity, body.duration_minutes || 60, nullable(body.location), body.is_active === undefined ? 1 : body.is_active ? 1 : 0]);
  return get(r.insertId);
}
async function update(id, body) {
  await get(id);
  const sets = []; const params = [];
  for (const k of ['name', 'description', 'trainer_id', 'capacity', 'duration_minutes', 'location']) if (body[k] !== undefined) { sets.push(`${k} = ?`); params.push(nullable(body[k])); }
  if (body.is_active !== undefined) { sets.push('is_active = ?'); params.push(body.is_active ? 1 : 0); }
  if (sets.length) await query(`UPDATE classes SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
  return get(id);
}
async function remove(id) {
  await get(id);
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM class_sessions WHERE class_id = ?', [id]);
  if (n > 0) { await query('UPDATE classes SET is_active = 0 WHERE id = ?', [id]); return { deactivated: true }; }
  await query('DELETE FROM classes WHERE id = ?', [id]);
  return { deleted: true };
}

// ---------- sessions ----------
async function createSessions(actor, classId, body, req) {
  const cls = await get(classId);
  if (!cls.is_active) throw new ApiError(409, 'CLASS_INACTIVE', 'This class is not active');
  const duration = body.duration_minutes || cls.duration_minutes;
  const capacity = body.capacity || cls.capacity;
  const first = new Date(body.start_at);
  if (first.getTime() < Date.now()) throw new ApiError(400, 'VALIDATION_ERROR', 'Session start must be in the future');
  const rows = [];
  for (let i = 0; i <= (body.repeat_weeks || 0); i += 1) {
    const s = new Date(first.getTime() + i * 7 * 86400000);
    rows.push([classId, toSqlDateTime(s), toSqlDateTime(new Date(s.getTime() + duration * 60000)), capacity]);
  }
  await query('INSERT INTO class_sessions (class_id, start_at, end_at, capacity) VALUES ?', [rows]);
  await activity.log(actor, 'class.sessions_create', 'class', classId, { count: rows.length }, req);
  return { created: rows.length };
}

const SESSION_SELECT = `SELECT cs.id, cs.class_id, c.name AS class_name, c.location, c.trainer_id, t.full_name AS trainer_name, cs.start_at, cs.end_at, cs.capacity, cs.status,
  ${SEATS} AS booked, cs.capacity - ${SEATS} AS seats_left
  FROM class_sessions cs JOIN classes c ON c.id = cs.class_id LEFT JOIN trainers t ON t.id = c.trainer_id`;

async function listSessions(user, q, classId) {
  const { page, limit, offset } = parsePagination(q, { defaultLimit: 50 });
  const w = new Where();
  if (classId || q.class_id) w.add('cs.class_id = ?', classId || q.class_id);
  if (q.status) w.add('cs.status = ?', q.status);
  if (q.upcoming) w.add('cs.start_at >= UTC_TIMESTAMP()');
  if (q.from) w.add('cs.start_at >= ?', dayStartUtc(q.from));
  if (q.to) w.add('cs.start_at <= ?', dayEndUtc(q.to));
  if (user.role === ROLES.TRAINER) w.add('c.trainer_id = ?', user.trainerId || 0);
  const rows = await query(`${SESSION_SELECT} ${w.sql} ORDER BY cs.start_at ${q.upcoming ? 'ASC' : 'DESC'} LIMIT ? OFFSET ?`, [...w.params, limit, offset]);
  if (user.role === ROLES.MEMBER && user.memberId && rows.length) {
    const mine = await query("SELECT session_id, id FROM class_bookings WHERE member_id = ? AND active_flag = 1 AND session_id IN (?)", [user.memberId, rows.map((r) => r.id)]);
    const map = new Map(mine.map((b) => [b.session_id, b.id]));
    rows.forEach((r) => { r.my_booking_id = map.get(r.id) || null; });
  }
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM class_sessions cs JOIN classes c ON c.id = cs.class_id ${w.sql}`, w.params);
  return { rows, meta: pageMeta(page, limit, total) };
}

async function getSession(id, conn = null, lock = false) {
  const rows = await query(`SELECT cs.*, c.name AS class_name, c.trainer_id FROM class_sessions cs JOIN classes c ON c.id = cs.class_id WHERE cs.id = ? ${lock ? 'FOR UPDATE' : ''}`, [id], conn);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Session not found');
  return rows[0];
}

async function updateSession(actor, id, body, req) {
  await withTransaction(async (conn) => {
    const s = await getSession(id, conn, true);
    if (s.status !== 'scheduled') throw new ApiError(409, 'SESSION_CLOSED', 'Only scheduled sessions can be edited');
    const sets = []; const params = [];
    if (body.capacity !== undefined) {
      const [{ n }] = await query('SELECT COUNT(*) AS n FROM class_bookings WHERE session_id = ? AND active_flag = 1', [id], conn);
      if (body.capacity < n) throw new ApiError(409, 'CAPACITY_TOO_LOW', `${n} seats are already booked`);
      sets.push('capacity = ?'); params.push(body.capacity);
    }
    if (body.start_at) {
      const start = new Date(body.start_at);
      const dur = body.duration_minutes || Math.round((new Date(`${s.end_at.replace(' ', 'T')}Z`) - new Date(`${s.start_at.replace(' ', 'T')}Z`)) / 60000);
      sets.push('start_at = ?', 'end_at = ?'); params.push(toSqlDateTime(start), toSqlDateTime(new Date(start.getTime() + dur * 60000)));
    }
    if (sets.length) await query(`UPDATE class_sessions SET ${sets.join(', ')} WHERE id = ?`, [...params, id], conn);
  });
  await activity.log(actor, 'session.update', 'session', id, null, req);
  return (await query(`${SESSION_SELECT} WHERE cs.id = ?`, [id]))[0];
}

async function cancelSession(actor, id, req) {
  await withTransaction(async (conn) => {
    const s = await getSession(id, conn, true);
    if (s.status !== 'scheduled') throw new ApiError(409, 'SESSION_CLOSED', 'This session is not scheduled');
    const booked = await query("SELECT b.member_id FROM class_bookings b WHERE b.session_id = ? AND b.active_flag = 1", [id], conn);
    await query("UPDATE class_sessions SET status = 'cancelled' WHERE id = ?", [id], conn);
    await query("UPDATE class_bookings SET status = 'cancelled', active_flag = NULL, cancelled_at = UTC_TIMESTAMP() WHERE session_id = ? AND active_flag = 1", [id], conn);
    for (const b of booked) {
      await notifications.notifyMember(b.member_id, { type: 'class_cancelled', title: 'Class cancelled', message: `${s.class_name} on ${s.start_at} UTC was cancelled.`, data: { class: s.class_name, start_at: s.start_at }, relatedType: 'session', relatedId: id }, conn);
    }
  });
  await activity.log(actor, 'session.cancel', 'session', id, null, req);
  return (await query(`${SESSION_SELECT} WHERE cs.id = ?`, [id]))[0];
}

// ---------- bookings ----------
async function book(actor, sessionId, body, req) {
  const memberId = actor.role === ROLES.MEMBER ? actor.memberId : body.member_id;
  if (!memberId) throw new ApiError(400, 'VALIDATION_ERROR', 'member_id is required');
  const bookingId = await withTransaction(async (conn) => {
    const s = await getSession(sessionId, conn, true); // lock the session row: concurrent bookings queue here, so capacity can never be exceeded
    if (s.status !== 'scheduled') throw new ApiError(409, 'SESSION_CLOSED', 'This session is not open for booking');
    if (new Date(`${s.start_at.replace(' ', 'T')}Z`).getTime() <= Date.now()) throw new ApiError(409, 'SESSION_STARTED', 'This session has already started');
    const member = await requireMember(memberId, conn);
    if (member.status !== 'active') throw new ApiError(403, 'MEMBER_NOT_ACTIVE', 'This member account is not active');
    const sub = await subs.findValidSubscription(memberId, conn);
    if (!sub) throw new ApiError(403, 'MEMBERSHIP_INACTIVE', 'An active membership is required to book classes');
    const dup = await query('SELECT id FROM class_bookings WHERE session_id = ? AND member_id = ? AND active_flag = 1', [sessionId, memberId], conn);
    if (dup.length) throw new ApiError(409, 'ALREADY_BOOKED', 'This member has already booked this session');
    const [{ n }] = await query('SELECT COUNT(*) AS n FROM class_bookings WHERE session_id = ? AND active_flag = 1', [sessionId], conn);
    if (n >= s.capacity) throw new ApiError(409, 'CLASS_FULL', 'This session is full');
    const r = await query("INSERT INTO class_bookings (session_id, member_id, status, active_flag) VALUES (?,?, 'booked', 1)", [sessionId, memberId], conn);
    await notifications.notifyMember(memberId, { type: 'booking_confirmed', title: 'Booking confirmed', message: `You are booked into ${s.class_name} on ${s.start_at} UTC.`, data: { class: s.class_name, start_at: s.start_at }, relatedType: 'booking', relatedId: r.insertId }, conn);
    return r.insertId;
  });
  await activity.log(actor, 'booking.create', 'booking', bookingId, { session_id: sessionId, member_id: memberId }, req);
  return (await query('SELECT id, session_id, member_id, status, booked_at FROM class_bookings WHERE id = ?', [bookingId]))[0];
}

async function cancelBooking(actor, bookingId, req) {
  await withTransaction(async (conn) => {
    const b = (await query('SELECT b.*, cs.start_at, c.name AS class_name FROM class_bookings b JOIN class_sessions cs ON cs.id = b.session_id JOIN classes c ON c.id = cs.class_id WHERE b.id = ? FOR UPDATE', [bookingId], conn))[0];
    if (!b) throw new ApiError(404, 'NOT_FOUND', 'Booking not found');
    await assertMemberAccess(actor, b.member_id);
    if (actor.role === ROLES.TRAINER) throw new ApiError(403, 'FORBIDDEN', 'Trainers cannot cancel bookings');
    if (b.status !== 'booked') throw new ApiError(409, 'NOT_CANCELLABLE', 'Only upcoming bookings can be cancelled');
    if (new Date(`${b.start_at.replace(' ', 'T')}Z`).getTime() <= Date.now()) throw new ApiError(409, 'SESSION_STARTED', 'This session has already started');
    await query("UPDATE class_bookings SET status = 'cancelled', active_flag = NULL, cancelled_at = UTC_TIMESTAMP() WHERE id = ?", [bookingId], conn);
    if (isStaff(actor)) await notifications.notifyMember(b.member_id, { type: 'booking_cancelled', title: 'Booking cancelled', message: `Your booking for ${b.class_name} was cancelled.`, data: { class: b.class_name }, relatedType: 'booking', relatedId: bookingId }, conn);
  });
  await activity.log(actor, 'booking.cancel', 'booking', bookingId, null, req);
}

async function listBookings(user, sessionId) {
  const s = await getSession(sessionId);
  if (user.role === ROLES.TRAINER && Number(s.trainer_id) !== Number(user.trainerId)) throw new ApiError(403, 'FORBIDDEN', 'This is not your class');
  const w = new Where().add('b.session_id = ?', sessionId);
  if (user.role === ROLES.MEMBER) w.add('b.member_id = ?', user.memberId || 0);
  return query(`SELECT b.id, b.member_id, m.full_name AS member_name, m.member_code, m.photo_path, b.status, b.booked_at FROM class_bookings b JOIN members m ON m.id = b.member_id ${w.sql} ORDER BY b.booked_at`, w.params);
}

async function markBooking(actor, bookingId, { status }, req) {
  const b = (await query('SELECT b.id, b.status, c.trainer_id, cs.start_at FROM class_bookings b JOIN class_sessions cs ON cs.id = b.session_id JOIN classes c ON c.id = cs.class_id WHERE b.id = ?', [bookingId]))[0];
  if (!b) throw new ApiError(404, 'NOT_FOUND', 'Booking not found');
  if (actor.role === ROLES.TRAINER && Number(b.trainer_id) !== Number(actor.trainerId)) throw new ApiError(403, 'FORBIDDEN', 'This is not your class');
  if (!['booked', 'attended', 'no_show'].includes(b.status)) throw new ApiError(409, 'NOT_MARKABLE', 'Cancelled bookings cannot be marked');
  if (new Date(`${b.start_at.replace(' ', 'T')}Z`).getTime() > Date.now()) throw new ApiError(409, 'SESSION_NOT_STARTED', 'Attendance can be marked once the session has started');
  // 'attended' keeps the seat flag; 'no_show' also keeps it so the unique key still blocks re-booking the same session.
  await query('UPDATE class_bookings SET status = ? WHERE id = ?', [status, bookingId]);
  await activity.log(actor, 'booking.mark', 'booking', bookingId, { status }, req);
  return (await query('SELECT id, session_id, member_id, status FROM class_bookings WHERE id = ?', [bookingId]))[0];
}

module.exports = { list, get, create, update, remove, createSessions, listSessions, updateSession, cancelSession, book, cancelBooking, listBookings, markBooking, todayStr };
