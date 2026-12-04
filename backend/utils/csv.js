const NUMERIC = /^-?\d+(\.\d+)?$/;
function escapeCell(v) {
  if (v === null || v === undefined) return '';
  let s = v instanceof Date ? v.toISOString() : String(v);
  // Neutralise spreadsheet formula injection (but keep real numbers such as -12.50 intact)
  if (typeof v !== 'number' && !NUMERIC.test(s) && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}
/** columns: [{ key, label }] */
function toCsv(rows, columns) {
  const head = columns.map((c) => escapeCell(c.label)).join(',');
  const body = rows.map((r) => columns.map((c) => escapeCell(r[c.key])).join(','));
  return `\uFEFF${[head, ...body].join('\r\n')}\r\n`; // BOM so Excel reads Arabic correctly
}
module.exports = { toCsv, escapeCell };
