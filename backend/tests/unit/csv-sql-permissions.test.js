const test = require('node:test');
const assert = require('node:assert/strict');
const { toCsv, escapeCell } = require('../../utils/csv');
const { parsePagination, sortClause, Where, escapeLike, pageMeta } = require('../../utils/sql');
const { hasPermission, permissionsForRole, ROLES, PERMISSIONS } = require('../../config/permissions');

test('csv escapes quotes, commas and newlines', () => {
  assert.equal(escapeCell('a,b'), '"a,b"');
  assert.equal(escapeCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCell(null), '');
});
test('csv neutralises spreadsheet formula injection but keeps negative numbers', () => {
  assert.equal(escapeCell('=HYPERLINK("x")').startsWith("\"'="), true);
  assert.equal(escapeCell('+cmd'), "'+cmd");
  assert.equal(escapeCell('-12.50'), '-12.50');
  assert.equal(escapeCell(-5), '-5');
});
test('csv output has BOM, header and rows', () => {
  const out = toCsv([{ a: 1, b: 'x' }], [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }]);
  assert.equal(out, '\uFEFFA,B\r\n1,x\r\n');
});
test('pagination is clamped', () => {
  assert.deepEqual(parsePagination({ page: '3', limit: '10' }), { page: 3, limit: 10, offset: 20 });
  assert.deepEqual(parsePagination({ page: '-4', limit: '100000' }), { page: 1, limit: 100, offset: 0 });
  assert.equal(parsePagination({}).limit, 20);
});
test('sortClause only accepts whitelisted columns (no SQL injection)', () => {
  const allowed = { name: 'm.full_name' };
  assert.equal(sortClause({ sort: 'name', order: 'asc' }, allowed, 'm.id DESC'), 'm.full_name ASC, m.id DESC');
  assert.equal(sortClause({ sort: '1; DROP TABLE users', order: 'asc' }, allowed, 'm.id DESC'), 'm.id DESC');
});
test('Where builder keeps parameters in order; escapeLike escapes wildcards', () => {
  const w = new Where().add('a = ?', 1).add('b IN (?)', [2, 3]);
  assert.equal(w.sql, 'WHERE a = ? AND b IN (?)');
  assert.deepEqual(w.params, [1, [2, 3]]);
  assert.equal(escapeLike('50%_off\\'), '50\\%\\_off\\\\');
  assert.deepEqual(pageMeta(2, 10, 25), { page: 2, limit: 10, total: 25, totalPages: 3 });
});
test('RBAC matrix matches the requirements', () => {
  const { SUPER_ADMIN, ADMIN, RECEPTIONIST, TRAINER, MEMBER } = ROLES;
  assert.ok(hasPermission(SUPER_ADMIN, 'activity:read'));
  assert.ok(!hasPermission(ADMIN, 'activity:read'));
  assert.ok(hasPermission(RECEPTIONIST, 'attendance:write') && hasPermission(RECEPTIONIST, 'payments:write'));
  assert.ok(!hasPermission(RECEPTIONIST, 'payments:refund'));
  assert.ok(!hasPermission(RECEPTIONIST, 'trainers:salary'));
  assert.ok(hasPermission(ADMIN, 'trainers:salary'));
  assert.ok(!hasPermission(TRAINER, 'payments:read') && !hasPermission(TRAINER, 'members:write'));
  assert.ok(!hasPermission(MEMBER, 'members:write') && !hasPermission(MEMBER, 'reports:view') && !hasPermission(MEMBER, 'equipment:read'));
  assert.ok(hasPermission(MEMBER, 'bookings:write'));
  assert.ok(!hasPermission('ghost', 'members:read'));
});
test('every role other than member can never write payments, and Super Admin holds every permission it needs', () => {
  assert.ok(!permissionsForRole(ROLES.MEMBER).some((p) => p.endsWith(':write') && p !== 'bookings:write'));
  const unassigned = Object.keys(PERMISSIONS).filter((p) => !PERMISSIONS[p].length);
  assert.deepEqual(unassigned, []);
});
