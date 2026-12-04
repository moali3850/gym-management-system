// Date helpers. "Business dates" (subscription start/end, attendance day) are plain
// YYYY-MM-DD strings in the gym's time zone. Timestamps are stored in UTC.
const TZ = process.env.APP_TIMEZONE || 'Africa/Cairo';
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function todayStr(date = new Date(), tz = TZ) {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
function isValidDay(s) {
  if (typeof s !== 'string' || !DAY_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
function parseDay(s) {
  if (!isValidDay(s)) throw new Error(`Invalid date: ${s}`);
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
function addDays(s, n) {
  const d = new Date(parseDay(s));
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** Whole days from a to b (b - a). */
function diffDays(a, b) {
  return Math.round((parseDay(b) - parseDay(a)) / 86400000);
}
/** A plan of N days that starts on `start` is valid through start + N - 1 (inclusive). */
function computeEndDate(start, durationDays) {
  if (!Number.isInteger(durationDays) || durationDays < 1) throw new Error('durationDays must be a positive integer');
  return addDays(start, durationDays - 1);
}
function monthStart(s) {
  return `${s.slice(0, 7)}-01`;
}
function toSqlDateTime(d = new Date()) {
  return new Date(d).toISOString().slice(0, 19).replace('T', ' ');
}
const dayStartUtc = (s) => `${s} 00:00:00`;
const dayEndUtc = (s) => `${s} 23:59:59`;

module.exports = { todayStr, isValidDay, parseDay, addDays, diffDays, computeEndDate, monthStart, toSqlDateTime, dayStartUtc, dayEndUtc };
