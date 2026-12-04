// Development seed data. Creates demo users for every role plus plans, members, trainers,
// subscriptions, payments, attendance, classes, bookings and equipment.
//   SEED_PASSWORD must be set in .env (never commit a real value).
//   npm run seed            -> refuses to run if data already exists
//   npm run seed -- --force -> allowed in production only with --force AND ALLOW_PROD_SEED=1
const bcrypt = require('bcrypt');
const env = require('../config/env');
const { pool, query, withTransaction } = require('../config/db');
const { addDays, todayStr, computeEndDate, toSqlDateTime } = require('../utils/dates');

const pw = process.env.SEED_PASSWORD || '';
if (pw.length < 10 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) {
  console.error('Set SEED_PASSWORD in backend/.env (min 10 characters, letters and digits) before seeding.');
  process.exit(1);
}
if (env.isProd && !(process.env.ALLOW_PROD_SEED === '1' && process.argv.includes('--force'))) {
  console.error('Refusing to seed a production database.');
  process.exit(1);
}

const pick = (arr, i) => arr[i % arr.length];

async function main() {
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM users');
  if (n > 0 && !process.argv.includes('--force')) throw new Error('Database already contains users. Use --force to seed anyway (may fail on duplicates).');
  const hash = await bcrypt.hash(pw, env.bcryptRounds);
  const today = todayStr();

  await withTransaction(async (conn) => {
    const user = async (email, name, role, phone) => (await query('INSERT INTO users (email, password_hash, full_name, phone, role) VALUES (?,?,?,?,?)', [email, hash, name, phone, role], conn)).insertId;
    await user('superadmin@gym.test', 'Sara Mansour', 'super_admin', '+201000000001');
    await user('admin@gym.test', 'Omar Khaled', 'admin', '+201000000002');
    await user('reception@gym.test', 'Laila Hassan', 'receptionist', '+201000000003');

    // ---- plans ----
    const plans = [
      ['Monthly', 'Full gym access for 30 days', 30, 450, ['Gym floor access', 'Locker room']],
      ['Quarterly', 'Three months, best for new routines', 90, 1200, ['Gym floor access', 'Locker room', '1 free assessment']],
      ['Half-year', 'Six months of training', 180, 2200, ['Gym floor access', 'Group classes', '2 free assessments']],
      ['Annual', 'A full year with all benefits', 365, 4000, ['Gym floor access', 'Group classes', 'Monthly assessment', 'Guest passes']],
    ];
    const planIds = [];
    for (const p of plans) planIds.push((await query('INSERT INTO subscription_plans (name, description, duration_days, price, features) VALUES (?,?,?,?,?)', [p[0], p[1], p[2], p[3], JSON.stringify(p[4])], conn)).insertId);
    await query("INSERT INTO discounts (code, name, type, value, start_date, end_date, max_uses) VALUES ('WELCOME10','Welcome offer','percentage',10,?,?,100)", [addDays(today, -30), addDays(today, 90)], conn);
    await query("INSERT INTO discounts (code, name, type, value, plan_id) VALUES ('ANNUAL200','Annual plan saving','fixed',200,?)", [planIds[3]], conn);

    // ---- trainers ----
    const trainerData = [['Karim Adel', 'Strength & conditioning'], ['Nour Samir', 'Yoga & mobility'], ['Youssef Ramy', 'HIIT & cardio']];
    const trainerIds = [];
    for (let i = 0; i < trainerData.length; i += 1) {
      const email = `trainer${i + 1}@gym.test`;
      const uid = await user(email, trainerData[i][0], 'trainer', `+20101000000${i}`);
      trainerIds.push((await query('INSERT INTO trainers (user_id, full_name, email, phone, specialization, salary, hire_date) VALUES (?,?,?,?,?,?,?)', [uid, trainerData[i][0], email, `+20101000000${i}`, trainerData[i][1], 8000 + i * 1000, addDays(today, -400 - i * 30)], conn)).insertId);
      for (const dow of [0, 2, 4]) await query('INSERT INTO trainer_availability (trainer_id, day_of_week, start_time, end_time) VALUES (?,?,?,?)', [trainerIds[i], dow, '09:00:00', '17:00:00'], conn);
    }

    // ---- members ----
    const names = ['Ahmed Fathy', 'Mona Ibrahim', 'Hassan Tarek', 'Dina Magdy', 'Mostafa Eid', 'Rana Saeed', 'Khaled Nabil', 'Heba Anwar', 'Tamer Gaber', 'Salma Wael', 'Adel Hosny', 'Yasmin Farouk'];
    const memberIds = [];
    for (let i = 0; i < names.length; i += 1) {
      const email = i === 0 ? 'member@gym.test' : `member${i}@gym.test`;
      const uid = await user(email, names[i], 'member', `+20102000000${String(i).padStart(2, '0')}`);
      const r = await query('INSERT INTO members (user_id, member_code, full_name, email, phone, gender, join_date, status) VALUES (?,?,?,?,?,?,?,?)',
        [uid, `TMP${i}`, names[i], email, `+20102000000${String(i).padStart(2, '0')}`, i % 2 ? 'female' : 'male', addDays(today, -(i * 17 + 5)), 'active'], conn);
      await query('UPDATE members SET member_code = ? WHERE id = ?', [`GYM${String(r.insertId).padStart(6, '0')}`, r.insertId], conn);
      memberIds.push(r.insertId);
      await query('INSERT INTO trainer_members (trainer_id, member_id) VALUES (?,?)', [pick(trainerIds, i), r.insertId], conn);
    }

    // ---- subscriptions + payments (mix of active, expiring, expired) ----
    const offsets = [-10, -25, -5, -80, -200, -3, -28, -1, -100, -20, -60, -2]; // start day relative to today
    const planIdx = [0, 0, 1, 1, 2, 3, 0, 0, 1, 0, 2, 3];
    const subIds = [];
    for (let i = 0; i < memberIds.length; i += 1) {
      const plan = plans[planIdx[i]]; const start = addDays(today, offsets[i]);
      const end = computeEndDate(start, plan[2]);
      const status = end < today ? 'expired' : 'active';
      const r = await query('INSERT INTO subscriptions (member_id, plan_id, start_date, end_date, status, price, discount_amount, total_amount) VALUES (?,?,?,?,?,?,0,?)', [memberIds[i], planIds[planIdx[i]], start, end, status, plan[3], plan[3]], conn);
      subIds.push(r.insertId);
      const paidAt = toSqlDateTime(new Date(`${start}T10:00:00Z`));
      if (i === 9) await query("INSERT INTO payments (member_id, subscription_id, type, amount, method, status, paid_at) VALUES (?,?, 'payment', ?, 'cash', 'paid', ?)", [memberIds[i], r.insertId, plan[3] / 2, paidAt], conn); // partially paid
      else await query("INSERT INTO payments (member_id, subscription_id, type, amount, method, status, paid_at) VALUES (?,?, 'payment', ?,?, 'paid', ?)", [memberIds[i], r.insertId, plan[3], pick(['cash', 'card', 'bank_transfer'], i), paidAt], conn);
    }

    // ---- attendance (last 14 days for members with a valid subscription) ----
    for (let d = 13; d >= 0; d -= 1) {
      const day = addDays(today, -d);
      for (let i = 0; i < memberIds.length; i += 1) {
        const start = addDays(today, offsets[i]); const end = computeEndDate(start, plans[planIdx[i]][2]);
        if (day < start || day > end || (i + d) % 3 === 0) continue;
        const inAt = `${day} 0${6 + (i % 4)}:30:00`; const outAt = `${day} 0${8 + (i % 4)}:15:00`;
        await query('INSERT INTO attendance (member_id, subscription_id, check_in_date, check_in_at, check_out_at, is_open) VALUES (?,?,?,?,?, NULL)', [memberIds[i], subIds[i], day, inAt, outAt], conn);
      }
    }

    // ---- classes, sessions, bookings ----
    const classData = [['Morning Yoga', 'Gentle flow to start the day', 0, 12], ['Power HIIT', '45 minutes of intervals', 2, 15], ['Strength Basics', 'Learn the main lifts', 0, 8]];
    for (let i = 0; i < classData.length; i += 1) {
      const c = await query('INSERT INTO classes (name, description, trainer_id, capacity, duration_minutes, location) VALUES (?,?,?,?,?,?)', [classData[i][0], classData[i][1], trainerIds[classData[i][2] % trainerIds.length], classData[i][3], 60, 'Studio A'], conn);
      for (let w = 1; w <= 4; w += 1) {
        const startAt = new Date(`${addDays(today, w * 2 + i)}T0${7 + i}:00:00Z`);
        const s = await query('INSERT INTO class_sessions (class_id, start_at, end_at, capacity) VALUES (?,?,?,?)', [c.insertId, toSqlDateTime(startAt), toSqlDateTime(new Date(startAt.getTime() + 3600000)), classData[i][3]], conn);
        if (w <= 2) for (const mi of [0, 1, 2, 3].slice(0, 2 + i)) await query("INSERT INTO class_bookings (session_id, member_id, status, active_flag) VALUES (?,?, 'booked', 1)", [s.insertId, memberIds[mi]], conn);
      }
    }

    // ---- equipment ----
    const cats = {};
    for (const name of ['Cardio', 'Strength', 'Free weights', 'Accessories']) cats[name] = (await query('INSERT INTO equipment_categories (name) VALUES (?)', [name], conn)).insertId;
    const equip = [['Treadmill T900', 'Cardio', 'good', 'operational', 25], ['Rowing Machine R2', 'Cardio', 'excellent', 'operational', 60], ['Leg Press LP-10', 'Strength', 'fair', 'maintenance', 2], ['Cable Crossover', 'Strength', 'good', 'operational', 14], ['Dumbbell Set 2-40kg', 'Free weights', 'good', 'operational', 90], ['Spin Bike S5', 'Cardio', 'poor', 'out_of_order', -5]];
    for (let i = 0; i < equip.length; i += 1) {
      const e = await query('INSERT INTO equipment (category_id, name, serial_number, location, purchase_date, purchase_price, `condition`, status, next_maintenance_date) VALUES (?,?,?,?,?,?,?,?,?)',
        [cats[equip[i][1]], equip[i][0], `SN-${1000 + i}`, 'Main floor', addDays(today, -300 - i * 40), 1500 + i * 700, equip[i][2], equip[i][3], addDays(today, equip[i][4])], conn);
      await query("INSERT INTO equipment_maintenance (equipment_id, type, status, description, performed_at, cost, performed_by) VALUES (?, 'inspection', 'completed', 'Routine inspection', ?, 150, 'Service Co.')", [e.insertId, addDays(today, -60)], conn);
    }
  });
  console.log('Seed complete. Demo accounts (all use SEED_PASSWORD):');
  console.log('  superadmin@gym.test, admin@gym.test, reception@gym.test, trainer1@gym.test, member@gym.test');
}

main()
  .catch((err) => { console.error('Seed failed:', err.message); process.exitCode = 1; })
  .finally(() => pool.end());
