const { query } = require('../config/db');
const { todayStr, addDays, dayStartUtc, dayEndUtc } = require('../utils/dates');
const { currentSubJoin, MEMBERSHIP_SQL } = require('./membersService');
const { Where } = require('../utils/sql');
const { NET_AMOUNT, GROSS_AMOUNT, REFUND_AMOUNT } = require('./fragments');

const LIMIT = 5000;
const range = (q) => ({ from: q.from || addDays(todayStr(), -29), to: q.to || todayStr() });

const reports = {
  async members(q) {
    const { from, to } = range(q); const join = currentSubJoin(todayStr());
    const rows = await query(`SELECT m.member_code, m.full_name, m.email, m.phone, m.gender, m.status, m.join_date, ${MEMBERSHIP_SQL} AS membership_status, cs.end_date AS membership_end
      FROM members m ${join.sql} WHERE m.join_date BETWEEN ? AND ? ORDER BY m.join_date DESC LIMIT ${LIMIT}`, [...join.params, from, to]);
    return { from, to, summary: { total: rows.length }, rows, columns: ['member_code', 'full_name', 'email', 'phone', 'gender', 'status', 'join_date', 'membership_status', 'membership_end'] };
  },
  async attendance(q) {
    const { from, to } = range(q);
    const rows = await query(`SELECT a.check_in_date, m.member_code, m.full_name, a.check_in_at, a.check_out_at, TIMESTAMPDIFF(MINUTE, a.check_in_at, a.check_out_at) AS duration_minutes
      FROM attendance a JOIN members m ON m.id = a.member_id WHERE a.check_in_date BETWEEN ? AND ? ORDER BY a.id DESC LIMIT ${LIMIT}`, [from, to]);
    const [s] = await query('SELECT COUNT(*) AS visits, COUNT(DISTINCT member_id) AS unique_members FROM attendance WHERE check_in_date BETWEEN ? AND ?', [from, to]);
    return { from, to, summary: s, rows, columns: ['check_in_date', 'member_code', 'full_name', 'check_in_at', 'check_out_at', 'duration_minutes'] };
  },
  async revenue(q) {
    const { from, to } = range(q);
    const w = new Where().add('p.paid_at >= ?', dayStartUtc(from)).add('p.paid_at <= ?', dayEndUtc(to));
    const rows = await query(`SELECT p.paid_at, p.type, m.member_code, m.full_name, pl.name AS plan_name, p.method, p.status, p.amount, p.reference
      FROM payments p JOIN members m ON m.id = p.member_id LEFT JOIN subscriptions s ON s.id = p.subscription_id LEFT JOIN subscription_plans pl ON pl.id = s.plan_id ${w.sql} ORDER BY p.paid_at DESC LIMIT ${LIMIT}`, w.params);
    const [s] = await query(`SELECT COALESCE(SUM(${GROSS_AMOUNT}),0) AS gross, COALESCE(SUM(${REFUND_AMOUNT}),0) AS refunds, COALESCE(SUM(${NET_AMOUNT}),0) AS net FROM payments p ${w.sql}`, w.params);
    const byMonth = await query(`SELECT DATE_FORMAT(p.paid_at, '%Y-%m') AS month, COALESCE(SUM(${NET_AMOUNT}),0) AS net FROM payments p ${w.sql} GROUP BY month ORDER BY month`, w.params);
    return { from, to, summary: s, chart: byMonth, rows, columns: ['paid_at', 'type', 'member_code', 'full_name', 'plan_name', 'method', 'status', 'amount', 'reference'] };
  },
  async subscriptions(q) {
    const { from, to } = range(q); const today = todayStr();
    const rows = await query(`SELECT m.member_code, m.full_name, p.name AS plan_name, s.start_date, s.end_date,
        CASE WHEN s.status = 'active' AND s.end_date < ? THEN 'expired' ELSE s.status END AS status, s.price, s.discount_amount, s.total_amount,
        (SELECT COALESCE(SUM(${NET_AMOUNT}),0) FROM payments p WHERE p.subscription_id = s.id) AS paid
      FROM subscriptions s JOIN members m ON m.id = s.member_id JOIN subscription_plans p ON p.id = s.plan_id WHERE s.start_date BETWEEN ? AND ? ORDER BY s.start_date DESC LIMIT ${LIMIT}`, [today, from, to]);
    const [s] = await query("SELECT COUNT(*) AS total, COALESCE(SUM(total_amount),0) AS value, SUM(status = 'cancelled') AS cancelled FROM subscriptions WHERE start_date BETWEEN ? AND ?", [from, to]);
    return { from, to, summary: s, rows, columns: ['member_code', 'full_name', 'plan_name', 'start_date', 'end_date', 'status', 'price', 'discount_amount', 'total_amount', 'paid'] };
  },
  async trainers(q) {
    const { from, to } = range(q);
    const rows = await query(`SELECT t.id, t.full_name, t.specialization, t.status,
        (SELECT COUNT(*) FROM trainer_members tm WHERE tm.trainer_id = t.id) AS assigned_members,
        (SELECT COUNT(*) FROM classes c WHERE c.trainer_id = t.id AND c.is_active = 1) AS active_classes,
        (SELECT COUNT(*) FROM class_sessions cs JOIN classes c ON c.id = cs.class_id WHERE c.trainer_id = t.id AND cs.status <> 'cancelled' AND cs.start_at BETWEEN ? AND ?) AS sessions,
        (SELECT COUNT(*) FROM class_bookings b JOIN class_sessions cs ON cs.id = b.session_id JOIN classes c ON c.id = cs.class_id WHERE c.trainer_id = t.id AND b.status = 'attended' AND cs.start_at BETWEEN ? AND ?) AS attended
      FROM trainers t ORDER BY t.full_name`, [dayStartUtc(from), dayEndUtc(to), dayStartUtc(from), dayEndUtc(to)]);
    return { from, to, summary: { trainers: rows.length }, rows, columns: ['full_name', 'specialization', 'status', 'assigned_members', 'active_classes', 'sessions', 'attended'] };
  },
  async classes(q) {
    const { from, to } = range(q);
    const rows = await query(`SELECT cs.start_at, c.name AS class_name, t.full_name AS trainer_name, cs.status, cs.capacity,
        (SELECT COUNT(*) FROM class_bookings b WHERE b.session_id = cs.id AND b.status IN ('booked','attended','no_show')) AS booked,
        (SELECT COUNT(*) FROM class_bookings b WHERE b.session_id = cs.id AND b.status = 'attended') AS attended
      FROM class_sessions cs JOIN classes c ON c.id = cs.class_id LEFT JOIN trainers t ON t.id = c.trainer_id WHERE cs.start_at BETWEEN ? AND ? ORDER BY cs.start_at DESC LIMIT ${LIMIT}`, [dayStartUtc(from), dayEndUtc(to)]);
    return { from, to, summary: { sessions: rows.length, booked: rows.reduce((a, r) => a + Number(r.booked), 0), attended: rows.reduce((a, r) => a + Number(r.attended), 0) }, rows, columns: ['start_at', 'class_name', 'trainer_name', 'status', 'capacity', 'booked', 'attended'] };
  },
  async equipment(q) {
    const { from, to } = range(q);
    const rows = await query(`SELECT e.name AS equipment_name, mt.type, mt.status, mt.scheduled_for, mt.performed_at, mt.cost, mt.performed_by, mt.description
      FROM equipment_maintenance mt JOIN equipment e ON e.id = mt.equipment_id WHERE COALESCE(mt.performed_at, mt.scheduled_for) BETWEEN ? AND ? ORDER BY COALESCE(mt.performed_at, mt.scheduled_for) DESC LIMIT ${LIMIT}`, [from, to]);
    const [s] = await query("SELECT COUNT(*) AS total, COALESCE(SUM(cost),0) AS cost, SUM(status = 'scheduled') AS scheduled FROM equipment_maintenance WHERE COALESCE(performed_at, scheduled_for) BETWEEN ? AND ?", [from, to]);
    return { from, to, summary: s, rows, columns: ['equipment_name', 'type', 'status', 'scheduled_for', 'performed_at', 'cost', 'performed_by', 'description'] };
  },
};
module.exports = reports;
