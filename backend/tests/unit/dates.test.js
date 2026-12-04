const test = require('node:test');
const assert = require('node:assert/strict');
const { addDays, diffDays, computeEndDate, isValidDay, todayStr, monthStart, toSqlDateTime } = require('../../utils/dates');

test('addDays crosses month and year boundaries', () => {
  assert.equal(addDays('2026-01-31', 1), '2026-02-01');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29'); // leap year
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});
test('diffDays is signed and whole-day', () => {
  assert.equal(diffDays('2026-01-01', '2026-01-31'), 30);
  assert.equal(diffDays('2026-02-01', '2026-01-01'), -31);
});
test('computeEndDate: a 30 day plan starting Jan 1 is valid through Jan 30 (inclusive)', () => {
  assert.equal(computeEndDate('2026-01-01', 30), '2026-01-30');
  assert.equal(computeEndDate('2026-01-01', 1), '2026-01-01');
  assert.throws(() => computeEndDate('2026-01-01', 0));
});
test('isValidDay rejects impossible dates', () => {
  assert.ok(isValidDay('2026-02-28'));
  assert.ok(!isValidDay('2026-02-30'));
  assert.ok(!isValidDay('26-02-01'));
  assert.ok(!isValidDay(null));
});
test('todayStr honours the time zone', () => {
  const instant = new Date('2026-06-30T22:30:00Z');
  assert.equal(todayStr(instant, 'UTC'), '2026-06-30');
  assert.equal(todayStr(instant, 'Asia/Tokyo'), '2026-07-01');
});
test('monthStart / toSqlDateTime', () => {
  assert.equal(monthStart('2026-12-02'), '2026-12-01');
  assert.equal(toSqlDateTime(new Date('2026-12-02T10:20:30.456Z')), '2026-12-02 10:20:30');
});
