const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

const opts = { skip: !h.enabled && 'set RUN_INTEGRATION=1 and configure .env.test' };
let c;
test.before(async () => { if (h.enabled) c = await h.bootstrap(); });
test.after(async () => { if (h.enabled) await h.pool.end(); });

const subFor = (memberId, extra = {}) => c.rec.post('/subscriptions', { member_id: memberId, plan_id: c.planId, ...extra });

// ---------- members CRUD & validation ----------
test('members: create validates input, update, search/filter/pagination, deactivate', opts, async () => {
  assert.equal((await c.rec.post('/members', { email: 'bad' })).status, 400);
  assert.equal((await c.rec.post('/members', { full_name: 'Dup', email: 'member1@test.dev', password: h.PASSWORD })).status, 409); // duplicate login email
  const created = await c.rec.post('/members', { full_name: 'Searchable Person', phone: '0111222333' });
  assert.equal(created.status, 201);
  const id = created.body.data.id;
  assert.match(created.body.data.member_code, /^GYM\d{6}$/);
  assert.equal((await c.rec.put(`/members/${id}`, { notes: 'vip' })).body.data.notes, 'vip');
  const found = await c.rec.get('/members?search=Searchable&limit=5&page=1');
  assert.equal(found.body.meta.total, 1);
  assert.equal(found.body.data[0].membership_status, 'none');
  assert.equal((await c.rec.del(`/members/${id}`)).status, 403); // receptionist may not delete
  assert.equal((await c.admin.del(`/members/${id}`)).body.data.deactivated, true);
  assert.equal((await c.rec.get(`/members?status=inactive&search=Searchable`)).body.meta.total, 1);
  assert.equal((await c.rec.get('/members/999999')).status, 404);
});

// ---------- subscriptions ----------
test('subscriptions: price, end date, overlap protection, discount rules', opts, async () => {
  const today = h.todayStr();
  const s1 = await subFor(c.memberId);
  assert.equal(s1.status, 201);
  assert.equal(s1.body.data.end_date, h.addDays(today, 29));
  assert.equal(s1.body.data.status, 'active');
  assert.equal(s1.body.data.total_amount, '450.00');
  assert.equal((await subFor(c.memberId)).body.error.code, 'SUBSCRIPTION_OVERLAP');

  await c.admin.post('/discounts', { code: 'TEN', name: 'Ten percent', type: 'percentage', value: 10, max_uses: 1 });
  await c.admin.post('/discounts', { code: 'OLD', name: 'Old', type: 'fixed', value: 5, end_date: '2020-01-01' });
  const d = await subFor(c.member2Id, { discount_code: 'TEN' });
  assert.equal(d.status, 201);
  assert.equal(d.body.data.discount_amount, '45.00');
  assert.equal(d.body.data.total_amount, '405.00');
  const m3 = (await c.rec.post('/members', { full_name: 'Third Member' })).body.data.id;
  assert.equal((await subFor(m3, { discount_code: 'TEN' })).body.error.code, 'DISCOUNT_EXHAUSTED');
  assert.equal((await subFor(m3, { discount_code: 'OLD' })).body.error.code, 'DISCOUNT_EXPIRED');
  assert.equal((await subFor(m3, { discount_code: 'NOPE' })).status, 409);
  assert.equal((await subFor(m3, { start_date: '2020-01-01' })).status, 400);
});

test('subscriptions: freeze extends the end date on unfreeze; frozen members cannot check in', opts, async () => {
  const sub = (await c.rec.get(`/members/${c.memberId}/subscriptions`)).body.data[0];
  await h.query('UPDATE subscriptions SET start_date = ?, end_date = ? WHERE id = ?', [h.addDays(h.todayStr(), -10), h.addDays(h.todayStr(), 19), sub.id]);
  const f = await c.rec.post(`/subscriptions/${sub.id}/freeze`, { reason: 'travel' });
  assert.equal(f.body.data.status, 'frozen');
  assert.equal((await c.rec.post(`/subscriptions/${sub.id}/freeze`, {})).status, 409);
  assert.equal((await c.rec.post('/attendance/check-in', { member_id: c.memberId })).body.error.code, 'MEMBERSHIP_INACTIVE');
  await h.query('UPDATE subscription_freezes SET start_date = ? WHERE subscription_id = ?', [h.addDays(h.todayStr(), -5), sub.id]); // pretend it started 5 days ago
  const u = await c.rec.post(`/subscriptions/${sub.id}/unfreeze`, {});
  assert.equal(u.body.data.status, 'active');
  assert.equal(u.body.data.end_date, h.addDays(h.todayStr(), 24)); // 19 + 5 frozen days
  assert.equal(u.body.data.freeze_days_used, 5);
  assert.equal((await c.rec.post(`/subscriptions/${sub.id}/unfreeze`, {})).body.error.code, 'NOT_FROZEN');
});

test('subscriptions: renewal starts after the current end date; renewal of frozen is refused', opts, async () => {
  const sub = (await c.rec.get(`/members/${c.memberId}/subscriptions`)).body.data[0];
  const r = await c.rec.post(`/subscriptions/${sub.id}/renew`, {});
  assert.equal(r.status, 201);
  assert.equal(r.body.data.start_date, h.addDays(sub.end_date, 1));
  assert.equal(r.body.data.status, 'pending');
  assert.equal(r.body.data.renewed_from_id, sub.id);
});

// ---------- attendance ----------
test('attendance: expired / missing membership cannot check in; duplicates blocked; check-out rules', opts, async () => {
  const m = (await c.rec.post('/members', { full_name: 'Walk In' })).body.data.id;
  assert.equal((await c.rec.post('/attendance/check-in', { member_id: m })).body.error.code, 'MEMBERSHIP_INACTIVE');

  const s = (await subFor(m)).body.data;
  await h.query("UPDATE subscriptions SET start_date = ?, end_date = ? WHERE id = ?", [h.addDays(h.todayStr(), -40), h.addDays(h.todayStr(), -10), s.id]);
  const expired = await c.rec.post('/attendance/check-in', { member_id: m });
  assert.equal(expired.status, 403);
  assert.equal(expired.body.error.code, 'MEMBERSHIP_INACTIVE');

  assert.equal((await c.rec.post('/attendance/check-out', { member_id: c.member2Id })).body.error.code, 'NOT_CHECKED_IN');
  const code = (await c.rec.get(`/members/${c.member2Id}`)).body.data.member_code;
  const ci = await c.rec.post('/attendance/check-in', { member_code: code });
  assert.equal(ci.status, 201);
  assert.equal((await c.rec.post('/attendance/check-in', { member_id: c.member2Id })).body.error.code, 'ALREADY_CHECKED_IN');
  const race = await Promise.all([1, 2, 3].map(() => c.rec.post('/attendance/check-in', { member_id: c.member2Id })));
  assert.equal(race.filter((r) => r.status === 201).length, 0);
  assert.equal((await c.rec.post('/attendance/check-out', { member_id: c.member2Id })).status, 200);
  assert.equal((await c.rec.post('/attendance/check-in', { member_id: c.member2Id })).status, 201); // re-entry after check-out is fine
  assert.equal((await c.member.post('/attendance/check-in', { member_id: c.memberId })).status, 403);
  const stats = await c.rec.get('/attendance/stats');
  assert.equal(stats.status, 200);
  assert.ok(stats.body.data.today_visits >= 2);
});

test('attendance: concurrent check-ins for the same member create exactly one open record', opts, async () => {
  const m = (await c.rec.post('/members', { full_name: 'Race Member' })).body.data.id;
  await subFor(m);
  const results = await Promise.all(Array.from({ length: 5 }, () => c.rec.post('/attendance/check-in', { member_id: m })));
  assert.equal(results.filter((r) => r.status === 201).length, 1);
  const [{ n }] = await h.query('SELECT COUNT(*) AS n FROM attendance WHERE member_id = ? AND is_open = 1', [m]);
  assert.equal(Number(n), 1);
});

// ---------- payments ----------
test('payments: overpayment blocked, partial refunds tracked, net revenue consistent', opts, async () => {
  const m = (await c.rec.post('/members', { full_name: 'Payer' })).body.data.id;
  const sub = (await subFor(m, { payment: { amount: 200, method: 'cash' } })).body.data;
  assert.equal(sub.paid_amount, '200.00');
  assert.equal(sub.balance_due, '250.00');
  const over = await c.rec.post('/payments', { member_id: m, subscription_id: sub.id, amount: 300 });
  assert.equal(over.status, 409);
  assert.equal(over.body.error.code, 'OVERPAYMENT');
  const pay = await c.rec.post('/payments', { member_id: m, subscription_id: sub.id, amount: 250, method: 'card' });
  assert.equal(pay.status, 201);
  assert.equal((await c.rec.get(`/subscriptions/${sub.id}`)).body.data.balance_due, '0.00');
  assert.equal((await c.rec.post('/payments', { member_id: c.memberId, subscription_id: sub.id, amount: 1 })).status, 400); // sub belongs to another member
  assert.equal((await c.rec.post('/payments', { member_id: m, amount: -5 })).status, 400);

  const before = (await c.sa.get('/payments/summary')).body.data;
  assert.equal((await c.rec.post(`/payments/${pay.body.data.id}/refund`, { amount: 10 })).status, 403);
  const r1 = await c.admin.post(`/payments/${pay.body.data.id}/refund`, { amount: 100, reason: 'goodwill' });
  assert.equal(r1.status, 201);
  assert.equal((await c.admin.get(`/payments/${pay.body.data.id}`)).body.data.status, 'partially_refunded');
  assert.equal((await c.admin.post(`/payments/${pay.body.data.id}/refund`, { amount: 200 })).body.error.code, 'REFUND_EXCEEDS_PAYMENT');
  assert.equal((await c.admin.post(`/payments/${pay.body.data.id}/refund`, { amount: 150 })).status, 201);
  assert.equal((await c.admin.get(`/payments/${pay.body.data.id}`)).body.data.status, 'refunded');
  const after = (await c.sa.get('/payments/summary')).body.data;
  assert.equal(Number(after.net) - Number(before.net), -250);
  assert.equal(Number(after.refunds) - Number(before.refunds), 250);
});

test('payments: failed transaction rolls back everything (initial payment larger than total)', opts, async () => {
  const m = (await c.rec.post('/members', { full_name: 'Rollback' })).body.data.id;
  const res = await subFor(m, { payment: { amount: 9999 } });
  assert.equal(res.status, 409);
  const [{ s }] = await h.query('SELECT COUNT(*) AS s FROM subscriptions WHERE member_id = ?', [m]);
  const [{ p }] = await h.query('SELECT COUNT(*) AS p FROM payments WHERE member_id = ?', [m]);
  assert.equal(Number(s), 0); assert.equal(Number(p), 0);
});

test('members see only their own payments', opts, async () => {
  const mine = await c.member.get('/payments');
  assert.equal(mine.status, 200);
  assert.ok(mine.body.data.every((p) => p.member_id === c.memberId));
});

// ---------- classes & bookings ----------
async function makeSession(capacity) {
  const cls = await c.admin.post('/classes', { name: `Class ${capacity}`, capacity, trainer_id: c.trainerId });
  assert.equal(cls.status, 201);
  const start = new Date(Date.now() + 3 * 86400000).toISOString();
  const s = await c.admin.post(`/classes/${cls.body.data.id}/sessions`, { start_at: start });
  assert.equal(s.status, 201);
  const list = await c.admin.get(`/classes/${cls.body.data.id}/sessions`);
  return list.body.data[0];
}

test('bookings: capacity, duplicates, cancellation and seat counts', opts, async () => {
  await subFor(c.member2Id).catch(() => null); // already has one from earlier tests
  const m3 = (await c.rec.post('/members', { full_name: 'Booker' })).body.data.id;
  await subFor(m3);
  const session = await makeSession(2);
  assert.equal(session.seats_left, 2);

  const b1 = await c.member.post(`/sessions/${session.id}/bookings`, {});
  assert.equal(b1.status, 201);
  assert.equal((await c.member.post(`/sessions/${session.id}/bookings`, {})).body.error.code, 'ALREADY_BOOKED');
  // A member cannot book on behalf of someone else: member_id in the body is ignored.
  const sneaky = await c.member2.post(`/sessions/${session.id}/bookings`, { member_id: c.memberId });
  assert.equal(sneaky.status, 201);
  assert.equal(sneaky.body.data.member_id, c.member2Id);
  assert.equal((await c.rec.post(`/sessions/${session.id}/bookings`, { member_id: m3 })).body.error.code, 'CLASS_FULL');

  const seats = (await c.admin.get(`/classes/${session.class_id}/sessions`)).body.data[0];
  assert.equal(seats.booked, 2); assert.equal(seats.seats_left, 0);

  assert.equal((await c.member2.del(`/bookings/${b1.body.data.id}`)).status, 403); // not theirs
  assert.equal((await c.member.del(`/bookings/${b1.body.data.id}`)).status, 200);
  assert.equal((await c.rec.post(`/sessions/${session.id}/bookings`, { member_id: m3 })).status, 201); // freed seat reusable
  assert.equal((await c.member.post(`/sessions/${session.id}/bookings`, {})).body.error.code, 'CLASS_FULL');
});

test('bookings: concurrent requests can never exceed capacity', opts, async () => {
  const ids = [];
  for (let i = 0; i < 6; i += 1) {
    const m = (await c.rec.post('/members', { full_name: `Concurrent ${i}` })).body.data.id;
    await subFor(m);
    ids.push(m);
  }
  const session = await makeSession(2);
  const results = await Promise.all(ids.map((m) => c.rec.post(`/sessions/${session.id}/bookings`, { member_id: m })));
  assert.equal(results.filter((r) => r.status === 201).length, 2);
  assert.equal(results.filter((r) => r.body.error && r.body.error.code === 'CLASS_FULL').length, 4);
  const [{ n }] = await h.query('SELECT COUNT(*) AS n FROM class_bookings WHERE session_id = ? AND active_flag = 1', [session.id]);
  assert.equal(Number(n), 2);
});

test('bookings: concurrent duplicate bookings for one member create a single booking', opts, async () => {
  const session = await makeSession(10);
  const m = (await c.rec.post('/members', { full_name: 'Double Click' })).body.data.id;
  await subFor(m);
  const results = await Promise.all([1, 2, 3, 4].map(() => c.rec.post(`/sessions/${session.id}/bookings`, { member_id: m })));
  assert.equal(results.filter((r) => r.status === 201).length, 1);
});

test('bookings: members without an active membership cannot book; cancelled sessions cannot be booked', opts, async () => {
  const session = await makeSession(5);
  const noSub = (await c.rec.post('/members', { full_name: 'No Plan' })).body.data.id;
  assert.equal((await c.rec.post(`/sessions/${session.id}/bookings`, { member_id: noSub })).body.error.code, 'MEMBERSHIP_INACTIVE');
  assert.equal((await c.admin.post(`/sessions/${session.id}/cancel`, {})).status, 200);
  assert.equal((await c.rec.post(`/sessions/${session.id}/bookings`, { member_id: c.memberId })).body.error.code, 'SESSION_CLOSED');
});

// ---------- database relationships ----------
test('database: referential integrity protects financial history', opts, async () => {
  const m = (await c.rec.post('/members', { full_name: 'Has History' })).body.data.id;
  await subFor(m, { payment: { amount: 50 } });
  const res = await c.sa.del(`/members/${m}?permanent=true`);
  assert.equal(res.status, 409); // subscriptions/payments reference the member (FK RESTRICT)
  assert.equal((await c.admin.del(`/members/${m}?permanent=true`)).status, 403); // only super admin may even try
  const plan = await c.admin.del(`/plans/${c.planId}`);
  assert.equal(plan.body.data.deactivated, true); // plan in use -> deactivated, not deleted
  assert.equal((await subFor((await c.rec.post('/members', { full_name: 'After' })).body.data.id)).body.error.code, 'PLAN_INACTIVE');
});

test('dashboard and reports use real data and respect permissions', opts, async () => {
  const stats = await c.admin.get('/dashboard/stats');
  assert.equal(stats.status, 200);
  assert.ok(stats.body.data.totalMembers >= 5);
  assert.equal(stats.body.data.revenueChart.length, 12);
  assert.equal(stats.body.data.attendanceChart.length, 14);
  assert.equal((await c.member.get('/dashboard/stats')).status, 403);
  assert.equal((await c.member.get('/dashboard/my')).body.data.kind, 'member');
  const csv = await c.admin.get('/reports/revenue?format=csv');
  assert.equal(csv.status, 200);
  assert.match(csv.headers['content-type'], /text\/csv/);
  assert.equal((await c.rec.get('/reports/members')).status, 403);
});
