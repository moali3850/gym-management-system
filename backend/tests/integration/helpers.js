
// Integration test helpers. Requires backend/.env.test pointing at a DISPOSABLE database
// (name must contain "test") on which `npm run migrate` has been executed.

require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env.test') });

const request = require('supertest');
const bcrypt = require('bcrypt');
const env = require('../../config/env');
const { pool, query } = require('../../config/db');
const app = require('../../app');
const { todayStr, addDays } = require('../../utils/dates');


const PASSWORD = 'Test-Passw0rd-123';
const enabled = process.env.RUN_INTEGRATION === '1';
if (enabled && !/test/i.test(env.db.database)) throw new Error(`Refusing to run integration tests on database "${env.db.database}": the name must contain "test"`);

const TABLES = ['activity_logs', 'notifications', 'class_bookings', 'class_sessions', 'classes', 'attendance', 'payments', 'subscription_freezes', 'subscriptions', 'discounts', 'subscription_plans',
  'trainer_availability', 'trainer_members', 'trainers', 'members', 'equipment_maintenance', 'equipment', 'equipment_categories', 'password_resets', 'users'];

async function resetDb() {
  await query('SET FOREIGN_KEY_CHECKS = 0');
  for (const t of TABLES) await query(`DELETE FROM ${t}`);
  await query('SET FOREIGN_KEY_CHECKS = 1');
}

async function createUser(role, email) {
  const hash = await bcrypt.hash(PASSWORD, 10);
  const r = await query('INSERT INTO users (email, password_hash, full_name, role) VALUES (?,?,?,?)', [email, hash, `Test ${role}`, role]);
  return r.insertId;
}
async function login(email, password = PASSWORD) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.data ? res.body.data.token : null;
}
const api = (token) => ({
  get: (u) => request(app).get(`/api${u}`).set('Authorization', `Bearer ${token}`),
  post: (u, b) => request(app).post(`/api${u}`).set('Authorization', `Bearer ${token}`).send(b),
  put: (u, b) => request(app).put(`/api${u}`).set('Authorization', `Bearer ${token}`).send(b),
  del: (u) => request(app).delete(`/api${u}`).set('Authorization', `Bearer ${token}`),
});

/** Creates one user per role + a trainer and a member profile, returns ready-to-use API clients. */
async function bootstrap() {
  await resetDb();
  await createUser('super_admin', 'sa@test.dev');
  await createUser('admin', 'admin@test.dev');
  await createUser('receptionist', 'rec@test.dev');
  const clients = {};
  for (const [k, e] of [['sa', 'sa@test.dev'], ['admin', 'admin@test.dev'], ['rec', 'rec@test.dev']]) clients[k] = api(await login(e));
  const t = await clients.admin.post('/trainers', { full_name: 'Trainer One', email: 'trainer@test.dev', password: PASSWORD, salary: 5000 });
  clients.trainer = api(await login('trainer@test.dev'));
  clients.trainerId = t.body.data.id;
  const m = await clients.rec.post('/members', { full_name: 'Member One', email: 'member1@test.dev', password: PASSWORD, phone: '0100000001' });
  clients.member = api(await login('member1@test.dev'));
  clients.memberId = m.body.data.id;
  const m2 = await clients.rec.post('/members', { full_name: 'Member Two', email: 'member2@test.dev', password: PASSWORD });
  clients.member2 = api(await login('member2@test.dev'));
  clients.member2Id = m2.body.data.id;
  const plan = await clients.admin.post('/plans', { name: 'Monthly', duration_days: 30, price: 450, features: ['Gym'] });
  clients.planId = plan.body.data.id;
  return clients;
}

module.exports = { request, app, pool, query, api, login, bootstrap, resetDb, createUser, PASSWORD, enabled, todayStr, addDays };
