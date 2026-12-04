// Background maintenance: runs at start-up and then every hour (no cron dependency).
const env = require('../config/env');
const { query, withTransaction } = require('../config/db');
const { todayStr, addDays, diffDays } = require('../utils/dates');
const notifications = require('./notificationService');
const subs = require('./subscriptionsService');

async function promoteAndExpire(today) {
  await query("UPDATE subscriptions SET status = 'active' WHERE status = 'pending' AND start_date <= ? AND end_date >= ?", [today, today]);
  const ended = await query("SELECT s.id, s.member_id, p.name AS plan_name FROM subscriptions s JOIN subscription_plans p ON p.id = s.plan_id WHERE s.status = 'active' AND s.end_date < ?", [today]);
  for (const s of ended) {
    await query("UPDATE subscriptions SET status = 'expired' WHERE id = ? AND status = 'active'", [s.id]);
    await notifications.notifyMember(s.member_id, { type: 'subscription_expired', title: 'Subscription expired', message: `Your ${s.plan_name} subscription has expired. Renew to keep training.`, data: { plan: s.plan_name }, relatedType: 'subscription_expired', relatedId: s.id });
  }
  return ended.length;
}

async function expiryNotices(today) {
  const soon = await subs.expiring(env.expiryNoticeDays);
  for (const s of soon) {
    const m = (await query('SELECT user_id FROM members WHERE id = ?', [s.member_id]))[0];
    if (m && m.user_id && !(await notifications.alreadyNotified('subscription_expiring', 'subscription', s.id, m.user_id))) {
      await notifications.notifyUsers([m.user_id], { type: 'subscription_expiring', title: 'Subscription ending soon', message: `Your ${s.plan_name} subscription ends on ${s.end_date}.`, data: { plan: s.plan_name, end_date: s.end_date, days: s.days_left }, relatedType: 'subscription', relatedId: s.id });
    }
  }
  const key = Number(today.replace(/-/g, ''));
  if (soon.length && !(await notifications.alreadyNotified('expiry_summary', 'date', key))) {
    await notifications.notifyRoles(['super_admin', 'admin', 'receptionist'], { type: 'expiry_summary', title: 'Subscriptions expiring soon', message: `${soon.length} subscription(s) expire within ${env.expiryNoticeDays} days.`, data: { count: soon.length, days: env.expiryNoticeDays }, relatedType: 'date', relatedId: key });
  }
}

async function autoUnfreeze(today) {
  const frozen = await query("SELECT s.* , (SELECT f.start_date FROM subscription_freezes f WHERE f.subscription_id = s.id AND f.end_date IS NULL ORDER BY f.id DESC LIMIT 1) AS freeze_start FROM subscriptions s WHERE s.status = 'frozen'");
  for (const s of frozen) {
    if (s.freeze_start && diffDays(s.freeze_start, today) >= env.maxFreezeDays - s.freeze_days_used) {
      await withTransaction(async (conn) => {
        const fresh = (await query("SELECT * FROM subscriptions WHERE id = ? AND status = 'frozen' FOR UPDATE", [s.id], conn))[0];
        if (fresh) await subs.unfreezeInTx(conn, fresh, null);
      });
    }
  }
}

async function classReminders() {
  const rows = await query(
    `SELECT b.id AS booking_id, b.member_id, cs.id AS session_id, cs.start_at, c.name AS class_name, m.user_id
       FROM class_bookings b JOIN class_sessions cs ON cs.id = b.session_id JOIN classes c ON c.id = cs.class_id JOIN members m ON m.id = b.member_id
      WHERE b.status = 'booked' AND cs.status = 'scheduled' AND m.user_id IS NOT NULL AND cs.start_at BETWEEN UTC_TIMESTAMP() AND UTC_TIMESTAMP() + INTERVAL 24 HOUR`);
  for (const r of rows) {
    if (!(await notifications.alreadyNotified('class_reminder', 'booking', r.booking_id, r.user_id))) {
      await notifications.notifyUsers([r.user_id], { type: 'class_reminder', title: 'Class tomorrow', message: `${r.class_name} starts at ${r.start_at} UTC.`, data: { class: r.class_name, start_at: r.start_at }, relatedType: 'booking', relatedId: r.booking_id });
    }
  }
}

async function maintenanceDue(today) {
  const rows = await query("SELECT id, name, next_maintenance_date FROM equipment WHERE status <> 'retired' AND next_maintenance_date IS NOT NULL AND next_maintenance_date <= ?", [addDays(today, 3)]);
  for (const e of rows) {
    const rel = `equipment:${e.next_maintenance_date}`;
    if (!(await notifications.alreadyNotified('maintenance_due', rel, e.id))) {
      await notifications.notifyRoles(['super_admin', 'admin'], { type: 'maintenance_due', title: 'Equipment maintenance due', message: `${e.name} is due for maintenance on ${e.next_maintenance_date}.`, data: { name: e.name, date: e.next_maintenance_date }, relatedType: rel, relatedId: e.id });
    }
  }
}

async function closeStaleAttendance(today) {
  await query('UPDATE attendance SET is_open = NULL, check_out_at = check_in_at, auto_closed = 1 WHERE is_open = 1 AND check_in_date < ?', [today]);
}

async function runAll() {
  const today = todayStr();
  const steps = [['subscriptions', () => promoteAndExpire(today)], ['expiry-notices', () => expiryNotices(today)], ['auto-unfreeze', () => autoUnfreeze(today)], ['class-reminders', classReminders], ['maintenance', () => maintenanceDue(today)], ['attendance', () => closeStaleAttendance(today)]];
  for (const [name, fn] of steps) {
    try { await fn(); } catch (e) { console.error(`[jobs] ${name} failed:`, e.code || e.message); }
  }
}

function start() {
  if (env.isTest) return;
  setTimeout(runAll, 5000).unref();
  setInterval(runAll, 60 * 60 * 1000).unref();
}
module.exports = { runAll, start };
