const { query } = require('../config/db');
const { parsePagination, pageMeta } = require('../utils/sql');
const ApiError = require('../utils/ApiError');

/**
 * Notification text is stored in English; `data` carries the parameters so the
 * frontend can render a localised (Arabic/English) message for each `type`.
 */
async function notifyUsers(userIds, { type, title, message, data, relatedType, relatedId }, conn = null) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return 0;
  const values = ids.map((uid) => [uid, type, title.slice(0, 150), message.slice(0, 500), data ? JSON.stringify(data) : null, relatedType || null, relatedId || null]);
  await query('INSERT INTO notifications (user_id, type, title, message, data, related_type, related_id) VALUES ?', [values], conn);
  return ids.length;
}
async function notifyRoles(roles, payload, conn = null) {
  const rows = await query('SELECT id FROM users WHERE is_active = 1 AND role IN (?)', [roles], conn);
  return notifyUsers(rows.map((r) => r.id), payload, conn);
}
async function notifyMember(memberId, payload, conn = null) {
  const rows = await query('SELECT user_id FROM members WHERE id = ?', [memberId], conn);
  return rows[0] && rows[0].user_id ? notifyUsers([rows[0].user_id], payload, conn) : 0;
}
async function alreadyNotified(type, relatedType, relatedId, userId = null) {
  const rows = await query(`SELECT 1 FROM notifications WHERE type = ? AND related_type = ? AND related_id = ? ${userId ? 'AND user_id = ?' : ''} LIMIT 1`, userId ? [type, relatedType, relatedId, userId] : [type, relatedType, relatedId]);
  return rows.length > 0;
}

async function listForUser(userId, q) {
  const { page, limit, offset } = parsePagination(q);
  const unreadOnly = q.unread ? 'AND is_read = 0' : '';
  const rows = await query(`SELECT id, type, title, message, data, related_type, related_id, is_read, created_at FROM notifications WHERE user_id = ? ${unreadOnly} ORDER BY id DESC LIMIT ? OFFSET ?`, [userId, limit, offset]);
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM notifications WHERE user_id = ? ${unreadOnly}`, [userId]);
  const [{ unread }] = await query('SELECT COUNT(*) AS unread FROM notifications WHERE user_id = ? AND is_read = 0', [userId]);
  return { rows, meta: { ...pageMeta(page, limit, total), unread } };
}
async function unreadCount(userId) {
  const [{ unread }] = await query('SELECT COUNT(*) AS unread FROM notifications WHERE user_id = ? AND is_read = 0', [userId]);
  return unread;
}
async function markRead(userId, id) {
  const r = await query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [id, userId]);
  if (!r.affectedRows) throw new ApiError(404, 'NOT_FOUND', 'Notification not found');
}
async function markAllRead(userId) { await query('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [userId]); }
async function remove(userId, id) {
  const r = await query('DELETE FROM notifications WHERE id = ? AND user_id = ?', [id, userId]);
  if (!r.affectedRows) throw new ApiError(404, 'NOT_FOUND', 'Notification not found');
}
async function broadcast({ title, message, roles }) {
  return notifyRoles(roles, { type: 'system', title, message, data: { title, message } });
}

module.exports = { notifyUsers, notifyRoles, notifyMember, alreadyNotified, listForUser, unreadCount, markRead, markAllRead, remove, broadcast };
