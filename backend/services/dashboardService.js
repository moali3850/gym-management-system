const env = require('../config/env');
const { query } = require('../config/db');
const { todayStr, addDays, monthStart } = require('../utils/dates');
const { currentSubJoin } = require('./membersService');
const subs = require('./subscriptionsService');
const { NET_AMOUNT } = require('./fragments');

function lastMonths(today, n) {
  const out = []; let [y, m] = today.split('-').map(Number);
  for (let i = 0; i < n; i += 1) { out.unshift(`${y}-${String(m).padStart(2, '0')}`); m -= 1; if (m === 0) { m = 12; y -= 1; } }
  return out;
}

async function stats() {
  const today = todayStr();
  const join = currentSubJoin(today);
  const monthFrom = `${monthStart(today)} 00:00:00`;
  const firstMonth = `${lastMonths(today, 12)[0]}-01 00:00:00`;

  const [[totals], [active], [expired], [newMembers], [revenue], [att], expiring, recentPayments, recentMembers, plans, revRows, attRows] = await Promise.all([
    query("SELECT COUNT(*) AS total, SUM(status = 'active') AS active_accounts FROM members"),
    query(`SELECT COUNT(*) AS n FROM members m ${join.sql} WHERE m.status = 'active' AND cs.member_id IS NOT NULL`, join.params),
    query(`SELECT COUNT(*) AS n FROM members m ${join.sql} WHERE m.status = 'active' AND cs.member_id IS NULL AND EXISTS (SELECT 1 FROM subscriptions s WHERE s.member_id = m.id)`, join.params),
    query('SELECT COUNT(*) AS n FROM members WHERE join_date >= ?', [addDays(today, -30)]),
    query(`SELECT COALESCE(SUM(${NET_AMOUNT}), 0) AS total, COALESCE(SUM(CASE WHEN p.paid_at >= ? THEN ${NET_AMOUNT} ELSE 0 END), 0) AS month FROM payments p`, [monthFrom]),
    query('SELECT COUNT(*) AS visits, COUNT(DISTINCT member_id) AS members, COALESCE(SUM(is_open = 1), 0) AS inside FROM attendance WHERE check_in_date = ?', [today]),
    subs.expiring(env.expiryNoticeDays),
    query(`SELECT p.id, p.amount, p.type, p.method, p.status, p.paid_at, m.full_name AS member_name FROM payments p JOIN members m ON m.id = p.member_id ORDER BY p.id DESC LIMIT 6`),
    query('SELECT id, member_code, full_name, join_date, photo_path FROM members ORDER BY id DESC LIMIT 6'),
    query(`SELECT p.name, COUNT(*) AS members FROM subscriptions s JOIN subscription_plans p ON p.id = s.plan_id WHERE (s.status = 'frozen' OR (s.status = 'active' AND s.start_date <= ? AND s.end_date >= ?)) GROUP BY p.id, p.name ORDER BY members DESC`, [today, today]),
    query(`SELECT DATE_FORMAT(p.paid_at, '%Y-%m') AS month, COALESCE(SUM(${NET_AMOUNT}), 0) AS revenue FROM payments p WHERE p.paid_at >= ? GROUP BY month`, [firstMonth]),
    query('SELECT check_in_date AS date, COUNT(*) AS visits FROM attendance WHERE check_in_date BETWEEN ? AND ? GROUP BY check_in_date', [addDays(today, -13), today]),
  ]);

  const revMap = new Map(revRows.map((r) => [r.month, Number(r.revenue)]));
  const attMap = new Map(attRows.map((r) => [r.date, Number(r.visits)]));
  return {
    totalMembers: totals.total, activeMembers: active.n, expiredMembers: expired.n, newMembers: newMembers.n,
    totalRevenue: Number(revenue.total), monthlyRevenue: Number(revenue.month),
    todayAttendance: att.visits, todayUniqueMembers: att.members, currentlyInside: Number(att.inside),
    upcomingExpirations: expiring.slice(0, 8), upcomingExpirationsCount: expiring.length,
    recentPayments, recentRegistrations: recentMembers, membershipStats: plans,
    revenueChart: lastMonths(today, 12).map((m) => ({ month: m, revenue: revMap.get(m) || 0 })),
    attendanceChart: Array.from({ length: 14 }, (_, i) => addDays(today, i - 13)).map((d) => ({ date: d, visits: attMap.get(d) || 0 })),
  };
}

async function myOverview(user) {
  const today = todayStr();
  if (user.memberId) {
    const id = user.memberId;
    const [current, attendance, bookings, payments, [unread]] = await Promise.all([
      query(`SELECT s.id, s.start_date, s.end_date, s.status, p.name AS plan_name, DATEDIFF(s.end_date, ?) AS days_left FROM subscriptions s JOIN subscription_plans p ON p.id = s.plan_id
              WHERE s.member_id = ? AND (s.status = 'frozen' OR (s.status = 'active' AND s.start_date <= ? AND s.end_date >= ?)) ORDER BY s.end_date DESC LIMIT 1`, [today, id, today, today]),
      query('SELECT id, check_in_date, check_in_at, check_out_at FROM attendance WHERE member_id = ? ORDER BY id DESC LIMIT 5', [id]),
      query(`SELECT b.id, b.status, cs.start_at, c.name AS class_name FROM class_bookings b JOIN class_sessions cs ON cs.id = b.session_id JOIN classes c ON c.id = cs.class_id WHERE b.member_id = ? AND b.status = 'booked' AND cs.start_at >= UTC_TIMESTAMP() ORDER BY cs.start_at LIMIT 5`, [id]),
      query('SELECT id, type, amount, method, status, paid_at FROM payments WHERE member_id = ? ORDER BY id DESC LIMIT 5', [id]),
      query('SELECT COUNT(*) AS n FROM attendance WHERE member_id = ? AND check_in_date >= ?', [id, addDays(today, -30)]),
    ]);
    return { kind: 'member', currentSubscription: current[0] || null, recentAttendance: attendance, upcomingBookings: bookings, recentPayments: payments, visitsLast30Days: unread.n };
  }
  if (user.trainerId) {
    const id = user.trainerId;
    const [members, sessions, [classes]] = await Promise.all([
      query('SELECT m.id, m.full_name, m.member_code, m.photo_path FROM trainer_members tm JOIN members m ON m.id = tm.member_id WHERE tm.trainer_id = ? ORDER BY m.full_name LIMIT 8', [id]),
      query(`SELECT cs.id, cs.start_at, c.name AS class_name, cs.capacity, (SELECT COUNT(*) FROM class_bookings b WHERE b.session_id = cs.id AND b.active_flag = 1) AS booked FROM class_sessions cs JOIN classes c ON c.id = cs.class_id WHERE c.trainer_id = ? AND cs.status = 'scheduled' AND cs.start_at >= UTC_TIMESTAMP() ORDER BY cs.start_at LIMIT 6`, [id]),
      query('SELECT (SELECT COUNT(*) FROM trainer_members WHERE trainer_id = ?) AS members, (SELECT COUNT(*) FROM classes WHERE trainer_id = ? AND is_active = 1) AS classes', [id, id]),
    ]);
    return { kind: 'trainer', assignedMembers: members, assignedCount: classes.members, classesCount: classes.classes, upcomingSessions: sessions };
  }
  return { kind: 'none' };
}

module.exports = { stats, myOverview };
