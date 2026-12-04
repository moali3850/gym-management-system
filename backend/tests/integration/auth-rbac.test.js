const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

const opts = { skip: !h.enabled && 'set RUN_INTEGRATION=1 and configure .env.test' };
let c;
test.before(async () => { if (h.enabled) c = await h.bootstrap(); });
test.after(async () => { if (h.enabled) await h.pool.end(); });

test('login succeeds with correct credentials and never returns the password hash', opts, async () => {
  const res = await h.request(h.app).post('/api/auth/login').send({ email: 'sa@test.dev', password: h.PASSWORD });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.token);
  assert.equal(JSON.stringify(res.body).includes('password_hash'), false);
  assert.ok(res.body.data.user.permissions.includes('activity:read'));
});
test('login fails with the same message for wrong password and unknown email', opts, async () => {
  const a = await h.request(h.app).post('/api/auth/login').send({ email: 'sa@test.dev', password: 'wrong-password-1' });
  const b = await h.request(h.app).post('/api/auth/login').send({ email: 'nobody@test.dev', password: 'wrong-password-1' });
  assert.equal(a.status, 401); assert.equal(b.status, 401);
  assert.equal(a.body.error.message, b.body.error.message);
});
test('login validates input', opts, async () => {
  const res = await h.request(h.app).post('/api/auth/login').send({ email: 'not-an-email' });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
});
test('protected routes reject missing and tampered tokens', opts, async () => {
  assert.equal((await h.request(h.app).get('/api/members')).status, 401);
  assert.equal((await h.request(h.app).get('/api/members').set('Authorization', 'Bearer abc.def.ghi')).status, 401);
});
test('public registration is disabled by default', opts, async () => {
  const res = await h.request(h.app).post('/api/auth/register').send({ full_name: 'X Y', email: 'x@test.dev', password: h.PASSWORD });
  assert.equal(res.status, 403);
});
test('changing the password invalidates the old token and weak passwords are rejected', opts, async () => {
  await h.createUser('receptionist', 'pw@test.dev');
  const token = await h.login('pw@test.dev');
  const cl = h.api(token);
  assert.equal((await cl.post('/auth/change-password', { current_password: h.PASSWORD, new_password: 'short' })).status, 400);
  assert.equal((await cl.post('/auth/change-password', { current_password: 'incorrect-pass-1', new_password: 'Another-Passw0rd-9' })).status, 400);
  const ok = await cl.post('/auth/change-password', { current_password: h.PASSWORD, new_password: 'Another-Passw0rd-9' });
  assert.equal(ok.status, 200);
  assert.equal((await cl.get('/auth/me')).status, 401); // old token revoked
  assert.equal((await h.api(ok.body.data.token).get('/auth/me')).status, 200);
});
test('a deactivated user loses access immediately', opts, async () => {
  const id = await h.createUser('receptionist', 'gone@test.dev');
  const cl = h.api(await h.login('gone@test.dev'));
  assert.equal((await cl.get('/auth/me')).status, 200);
  assert.equal((await c.admin.del(`/users/${id}`)).status, 200);
  assert.equal((await cl.get('/auth/me')).status, 401);
  assert.equal(await h.login('gone@test.dev'), null);
});
test('forgot-password gives the same answer for unknown emails', opts, async () => {
  const res = await h.request(h.app).post('/api/auth/forgot-password').send({ email: 'ghost@test.dev' });
  assert.equal(res.status, 200);
});

// ---------- RBAC ----------
test('receptionist cannot manage users, plans, refunds, reports or activity logs', opts, async () => {
  for (const [method, url, body] of [['get', '/users'], ['post', '/plans', { name: 'X', duration_days: 5, price: 1 }], ['get', '/reports/revenue'], ['get', '/activity-logs'], ['post', '/payments/1/refund', { amount: 1 }]]) {
    const res = await c.rec[method](url, body);
    assert.equal(res.status, 403, `${method} ${url}`);
  }
});
test('admin cannot create super admins; super admin can', opts, async () => {
  const body = { full_name: 'New SA', email: 'newsa@test.dev', password: h.PASSWORD, role: 'super_admin' };
  assert.equal((await c.admin.post('/users', body)).status, 403);
  assert.equal((await c.sa.post('/users', body)).status, 201);
  assert.equal((await c.admin.get('/activity-logs')).status, 403);
  assert.equal((await c.sa.get('/activity-logs')).status, 200);
});
test('trainer only sees assigned members and never sees salaries', opts, async () => {
  assert.equal((await c.trainer.get(`/members/${c.memberId}`)).status, 403);
  assert.equal((await c.admin.post(`/trainers/${c.trainerId}/members`, { member_ids: [c.memberId] })).status, 200);
  assert.equal((await c.trainer.get(`/members/${c.memberId}`)).status, 200);
  assert.equal((await c.trainer.get(`/members/${c.member2Id}`)).status, 403);
  const list = await c.trainer.get('/members');
  assert.deepEqual(list.body.data.map((m) => m.id), [c.memberId]);
  const own = await c.trainer.get(`/trainers/${c.trainerId}`);
  assert.equal('salary' in own.body.data, false);
  assert.equal('salary' in (await c.admin.get(`/trainers/${c.trainerId}`)).body.data, true);
  assert.equal((await c.trainer.post('/members', { full_name: 'Nope' })).status, 403);
});
test('member can read own record only (object-level authorization)', opts, async () => {
  assert.equal((await c.member.get(`/members/${c.memberId}`)).status, 200);
  assert.equal((await c.member.get(`/members/${c.member2Id}`)).status, 403);
  assert.equal((await c.member.get(`/members/${c.member2Id}/payments`)).status, 403);
  const list = await c.member.get('/members');
  assert.deepEqual(list.body.data.map((m) => m.id), [c.memberId]);
  assert.equal((await c.member.get('/trainers')).status, 403);
  assert.equal((await c.member.post('/payments', { member_id: c.memberId, amount: 5 })).status, 403);
  assert.equal((await c.member.get('/equipment')).status, 403);
});
test('SQL injection attempts in search and sort do not break or leak', opts, async () => {
  const res = await c.rec.get('/members?search=' + encodeURIComponent("' OR 1=1 --") + '&sort=' + encodeURIComponent('name; DROP TABLE members'));
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 0);
  assert.equal((await c.rec.get('/members')).body.data.length >= 2, true);
});
