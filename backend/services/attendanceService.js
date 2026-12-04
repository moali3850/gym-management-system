const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { parsePagination, sortClause, Where, pageMeta, escapeLike } = require('../utils/sql');
const { todayStr, addDays } = require('../utils/dates');
const { scopeMemberColumn } = require('./access');
const subs = require('./subscriptionsService');
const activity = require('./activityService');

async function resolveMemberId({ member_id, member_code }, conn) {
  const rows = member_id
    ? await query('SELECT id FROM members WHERE id = ?', [member_id], conn)
    : await query('SELECT id FROM members WHERE member_code = ?', [String(member_code).toUpperCase()], conn);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Member not found');
  return rows[0].id;
}

const SELECT = `SELECT a.id, a.member_id, m.full_name AS member_name, m.member_code, m.photo_path, a.check_in_date, a.check_in_at, a.check_out_at, a.auto_closed,
  TIMESTAMPDIFF(MINUTE, a.check_in_at, COALESCE(a.check_out_at, UTC_TIMESTAMP())) AS duration_minutes
  FROM attendance a JOIN members m ON m.id = a.member_id`;

async function checkIn(actor, input, req) {
  const today = todayStr();
  const id = await withTransaction(async (conn) => {
    const memberId = await resolveMemberId(input, conn);
    const member = (await query('SELECT id, status, full_name FROM members WHERE id = ? FOR UPDATE', [memberId], conn))[0]; // serialises concurrent scans
    if (member.status !== 'active') throw new ApiError(403, 'MEMBER_NOT_ACTIVE', 'This member account is not active');
    // Forgotten check-outs from previous days are closed automatically so they never block today's visit.
    await query('UPDATE attendance SET is_open = NULL, check_out_at = check_in_at, auto_closed = 1 WHERE member_id = ? AND is_open = 1 AND check_in_date < ?', [memberId, today], conn);
    const open = await query('SELECT id FROM attendance WHERE member_id = ? AND is_open = 1', [memberId], conn);
    if (open.length) throw new ApiError(409, 'ALREADY_CHECKED_IN', 'This member is already checked in');
    const sub = await subs.findValidSubscription(memberId, conn);
    if (!sub) throw new ApiError(403, 'MEMBERSHIP_INACTIVE', 'No active membership. The subscription has expired, is frozen or has not started yet.');
    const r = await query('INSERT INTO attendance (member_id, subscription_id, check_in_date, check_in_at, is_open, recorded_by) VALUES (?,?,?, UTC_TIMESTAMP(), 1, ?)', [memberId, sub.id, today, actor.id], conn);
    return r.insertId;
  });
  await activity.log(actor, 'attendance.check_in', 'attendance', id, null, req);
  return (await query(`${SELECT} WHERE a.id = ?`, [id]))[0];
}

async function checkOut(actor, input, req) {
  const id = await withTransaction(async (conn) => {
    const memberId = await resolveMemberId(input, conn);
    await query('SELECT id FROM members WHERE id = ? FOR UPDATE', [memberId], conn);
    const open = (await query('SELECT id FROM attendance WHERE member_id = ? AND is_open = 1 FOR UPDATE', [memberId], conn))[0];
    if (!open) throw new ApiError(409, 'NOT_CHECKED_IN', 'This member is not checked in');
    await query('UPDATE attendance SET check_out_at = UTC_TIMESTAMP(), is_open = NULL WHERE id = ?', [open.id], conn);
    return open.id;
  });
  await activity.log(actor, 'attendance.check_out', 'attendance', id, null, req);
  return (await query(`${SELECT} WHERE a.id = ?`, [id]))[0];
}

async function list(user, q) {
  const { page, limit, offset } = parsePagination(q);
  const w = new Where();
  scopeMemberColumn(user, w, 'a.member_id');
  if (q.member_id) w.add('a.member_id = ?', q.member_id);
  if (q.from) w.add('a.check_in_date >= ?', q.from);
  if (q.to) w.add('a.check_in_date <= ?', q.to);
  if (q.open !== undefined) w.add(q.open ? 'a.is_open = 1' : 'a.is_open IS NULL');
  if (q.search) { const s = `%${escapeLike(q.search)}%`; w.add('(m.full_name LIKE ? OR m.member_code LIKE ?)', s, s); }
  const order = sortClause(q, { date: 'a.check_in_at', member: 'm.full_name' }, 'a.id DESC');
  const rows = await query(`${SELECT} ${w.sql} ORDER BY ${order} LIMIT ? OFFSET ?`, [...w.params, limit, offset]);
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM attendance a JOIN members m ON m.id = a.member_id ${w.sql}`, w.params);
  return { rows, meta: pageMeta(page, limit, total) };
}

async function stats(q) {
  const today = todayStr();
  const to = q.to || today;
  const from = q.from || addDays(to, -13);
  const daily = await query('SELECT check_in_date AS date, COUNT(*) AS visits, COUNT(DISTINCT member_id) AS unique_members FROM attendance WHERE check_in_date BETWEEN ? AND ? GROUP BY check_in_date ORDER BY check_in_date', [from, to]);
  const hourly = await query('SELECT HOUR(check_in_at) AS hour_utc, COUNT(*) AS visits FROM attendance WHERE check_in_date BETWEEN ? AND ? GROUP BY HOUR(check_in_at) ORDER BY hour_utc', [from, to]);
  const [t] = await query('SELECT COUNT(*) AS today_visits, SUM(is_open = 1) AS currently_inside FROM attendance WHERE check_in_date = ?', [today]);
  return { from, to, today_visits: t.today_visits, currently_inside: Number(t.currently_inside || 0), daily, hourly };
}

module.exports = { checkIn, checkOut, list, stats };
