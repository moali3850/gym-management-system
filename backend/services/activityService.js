const { query } = require('../config/db');
const { parsePagination, Where, pageMeta, escapeLike } = require('../utils/sql');

/** Never pass passwords or tokens in `details`. Failures here must not break the request. */
async function log(user, action, entity, entityId, details, req, conn = null) {
  try {
    await query(
      'INSERT INTO activity_logs (user_id, action, entity, entity_id, details, ip_address) VALUES (?,?,?,?,?,?)',
      [user ? user.id : null, action, entity || null, entityId || null, details ? JSON.stringify(details) : null, req ? String(req.ip || '').slice(0, 64) : null],
      conn,
    );
  } catch (e) { console.error('[activity-log] failed:', e.code || e.message); }
}

async function list(q) {
  const { page, limit, offset } = parsePagination(q);
  const w = new Where();
  if (q.entity) w.add('l.entity = ?', q.entity);
  if (q.action) w.add('l.action LIKE ?', `%${escapeLike(q.action)}%`);
  if (q.user_id) w.add('l.user_id = ?', q.user_id);
  if (q.search) w.add('(u.full_name LIKE ? OR l.action LIKE ?)', `%${escapeLike(q.search)}%`, `%${escapeLike(q.search)}%`);
  const rows = await query(`SELECT l.id, l.action, l.entity, l.entity_id, l.details, l.ip_address, l.created_at, u.full_name AS user_name FROM activity_logs l LEFT JOIN users u ON u.id = l.user_id ${w.sql} ORDER BY l.id DESC LIMIT ? OFFSET ?`, [...w.params, limit, offset]);
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM activity_logs l LEFT JOIN users u ON u.id = l.user_id ${w.sql}`, w.params);
  return { rows, meta: pageMeta(page, limit, total) };
}
module.exports = { log, list };
