const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { parsePagination, sortClause, Where, pageMeta, escapeLike } = require('../utils/sql');
const { todayStr } = require('../utils/dates');
const { removeUpload } = require('../middleware/upload');

const nullable = (v) => (v === '' || v === undefined ? null : v);
const FIELDS = ['name', 'category_id', 'serial_number', 'location', 'purchase_date', 'purchase_price', 'condition', 'status', 'next_maintenance_date', 'notes'];
const col = (k) => (k === 'condition' ? '`condition`' : k);

async function list(q) {
  const { page, limit, offset } = parsePagination(q);
  const w = new Where();
  if (q.status) w.add('e.status = ?', q.status);
  if (q.category_id) w.add('e.category_id = ?', q.category_id);
  if (q.condition) w.add('e.`condition` = ?', q.condition);
  if (q.search) { const s = `%${escapeLike(q.search)}%`; w.add('(e.name LIKE ? OR e.serial_number LIKE ?)', s, s); }
  const order = sortClause(q, { name: 'e.name', purchased: 'e.purchase_date', next: 'e.next_maintenance_date', status: 'e.status' }, 'e.id DESC');
  const rows = await query(`SELECT e.*, c.name AS category_name FROM equipment e LEFT JOIN equipment_categories c ON c.id = e.category_id ${w.sql} ORDER BY ${order} LIMIT ? OFFSET ?`, [...w.params, limit, offset]);
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM equipment e ${w.sql}`, w.params);
  return { rows, meta: pageMeta(page, limit, total) };
}
async function get(id) {
  const rows = await query('SELECT e.*, c.name AS category_name FROM equipment e LEFT JOIN equipment_categories c ON c.id = e.category_id WHERE e.id = ?', [id]);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Equipment not found');
  return rows[0];
}
async function create(body, file) {
  try {
    const r = await query('INSERT INTO equipment (name, category_id, serial_number, location, purchase_date, purchase_price, `condition`, status, image_path, next_maintenance_date, notes) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      [body.name, nullable(body.category_id), nullable(body.serial_number), nullable(body.location), nullable(body.purchase_date), nullable(body.purchase_price), body.condition || 'good', body.status || 'operational', file ? file.publicPath : null, nullable(body.next_maintenance_date), nullable(body.notes)]);
    return get(r.insertId);
  } catch (e) { if (file) removeUpload(file.publicPath); throw e; }
}
async function update(id, body, file) {
  const cur = await get(id).catch((e) => { if (file) removeUpload(file.publicPath); throw e; });
  const sets = []; const params = [];
  for (const k of FIELDS) if (body[k] !== undefined) { sets.push(`${col(k)} = ?`); params.push(nullable(body[k])); }
  if (file) { sets.push('image_path = ?'); params.push(file.publicPath); }
  try { if (sets.length) await query(`UPDATE equipment SET ${sets.join(', ')} WHERE id = ?`, [...params, id]); } catch (e) { if (file) removeUpload(file.publicPath); throw e; }
  if (file && cur.image_path) removeUpload(cur.image_path);
  return get(id);
}
async function remove(id) {
  const cur = await get(id);
  await query('DELETE FROM equipment WHERE id = ?', [id]); // maintenance rows cascade
  if (cur.image_path) removeUpload(cur.image_path);
}

async function categories() { return query('SELECT c.id, c.name, (SELECT COUNT(*) FROM equipment e WHERE e.category_id = c.id) AS items FROM equipment_categories c ORDER BY c.name'); }
async function createCategory({ name }) { const r = await query('INSERT INTO equipment_categories (name) VALUES (?)', [name]); return { id: r.insertId, name }; }

// ---------- maintenance ----------
async function listMaintenance(q, equipmentId) {
  const { page, limit, offset } = parsePagination(q);
  const w = new Where();
  if (equipmentId || q.equipment_id) w.add('mt.equipment_id = ?', equipmentId || q.equipment_id);
  if (q.status) w.add('mt.status = ?', q.status);
  const rows = await query(`SELECT mt.*, e.name AS equipment_name FROM equipment_maintenance mt JOIN equipment e ON e.id = mt.equipment_id ${w.sql} ORDER BY COALESCE(mt.scheduled_for, mt.performed_at) DESC, mt.id DESC LIMIT ? OFFSET ?`, [...w.params, limit, offset]);
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM equipment_maintenance mt ${w.sql}`, w.params);
  return { rows, meta: pageMeta(page, limit, total) };
}

async function applyCompletion(conn, equipmentId, performedAt, nextDue) {
  await query("UPDATE equipment SET last_maintenance_date = ?, next_maintenance_date = ?, status = IF(status = 'maintenance', 'operational', status) WHERE id = ?", [performedAt, nextDue || null, equipmentId], conn);
}

async function createMaintenance(actor, equipmentId, body) {
  await get(equipmentId);
  if (body.status === 'completed' && !body.performed_at) body.performed_at = todayStr();
  if (body.status === 'scheduled' && !body.scheduled_for) throw new ApiError(400, 'VALIDATION_ERROR', 'scheduled_for is required for a scheduled maintenance');
  const id = await withTransaction(async (conn) => {
    const r = await query('INSERT INTO equipment_maintenance (equipment_id, type, status, description, scheduled_for, performed_at, cost, performed_by, next_due_date, created_by) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [equipmentId, body.type, body.status, nullable(body.description), nullable(body.scheduled_for), nullable(body.performed_at), nullable(body.cost), nullable(body.performed_by), nullable(body.next_due_date), actor.id], conn);
    if (body.status === 'completed') await applyCompletion(conn, equipmentId, body.performed_at, nullable(body.next_due_date));
    else await query('UPDATE equipment SET next_maintenance_date = ? WHERE id = ? AND (next_maintenance_date IS NULL OR next_maintenance_date > ?)', [body.scheduled_for, equipmentId, body.scheduled_for], conn);
    return r.insertId;
  });
  return (await query('SELECT * FROM equipment_maintenance WHERE id = ?', [id]))[0];
}

async function completeMaintenance(actor, id, body) {
  await withTransaction(async (conn) => {
    const m = (await query('SELECT * FROM equipment_maintenance WHERE id = ? FOR UPDATE', [id], conn))[0];
    if (!m) throw new ApiError(404, 'NOT_FOUND', 'Maintenance record not found');
    if (m.status !== 'scheduled') throw new ApiError(409, 'NOT_SCHEDULED', 'Only scheduled maintenance can be completed');
    const performed = body.performed_at || todayStr();
    await query("UPDATE equipment_maintenance SET status = 'completed', performed_at = ?, cost = COALESCE(?, cost), performed_by = COALESCE(?, performed_by), next_due_date = ?, description = COALESCE(?, description) WHERE id = ?",
      [performed, nullable(body.cost), nullable(body.performed_by), nullable(body.next_due_date), nullable(body.description), id], conn);
    await applyCompletion(conn, m.equipment_id, performed, nullable(body.next_due_date));
  });
  return (await query('SELECT * FROM equipment_maintenance WHERE id = ?', [id]))[0];
}

async function cancelMaintenance(id) {
  const r = await query("UPDATE equipment_maintenance SET status = 'cancelled' WHERE id = ? AND status = 'scheduled'", [id]);
  if (!r.affectedRows) throw new ApiError(409, 'NOT_SCHEDULED', 'Only scheduled maintenance can be cancelled');
}

module.exports = { list, get, create, update, remove, categories, createCategory, listMaintenance, createMaintenance, completeMaintenance, cancelMaintenance };
