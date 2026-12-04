const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query, withTransaction } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { permissionsForRole } = require('../config/permissions');
const { todayStr } = require('../utils/dates');
const mailer = require('./mailer');
const notifications = require('./notificationService');

const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10); // equalises timing for unknown emails

const hash = (pw) => bcrypt.hash(pw, env.bcryptRounds);
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const signToken = (u) => jwt.sign({ sub: u.id, role: u.role, tv: u.token_version }, env.jwtSecret, { algorithm: 'HS256', expiresIn: env.jwtExpiresIn });

async function profile(userId) {
  const rows = await query(
    `SELECT u.id, u.email, u.full_name, u.phone, u.role, u.language, u.created_at, u.last_login_at, m.id AS member_id, m.member_code, m.photo_path AS member_photo, t.id AS trainer_id, t.photo_path AS trainer_photo
       FROM users u LEFT JOIN members m ON m.user_id = u.id LEFT JOIN trainers t ON t.user_id = u.id WHERE u.id = ?`, [userId]);
  const u = rows[0];
  if (!u) throw new ApiError(404, 'NOT_FOUND', 'User not found');
  return { id: u.id, email: u.email, full_name: u.full_name, phone: u.phone, role: u.role, language: u.language, created_at: u.created_at, last_login_at: u.last_login_at,
    member_id: u.member_id, member_code: u.member_code, trainer_id: u.trainer_id, photo_path: u.member_photo || u.trainer_photo || null, permissions: permissionsForRole(u.role) };
}

async function login(email, password) {
  const rows = await query('SELECT id, password_hash, is_active, role, token_version FROM users WHERE email = ?', [email]);
  const u = rows[0];
  const valid = await bcrypt.compare(password, u ? u.password_hash : DUMMY_HASH);
  if (!u || !valid) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password');
  if (!u.is_active) throw new ApiError(403, 'ACCOUNT_DISABLED', 'This account has been deactivated. Contact the gym administrator.');
  await query('UPDATE users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?', [u.id]);
  return { token: signToken(u), user: await profile(u.id) };
}

async function refresh(userId) {
  const rows = await query('SELECT id, role, token_version FROM users WHERE id = ?', [userId]);
  return { token: signToken(rows[0]) };
}

async function register(body) {
  if (!env.allowPublicRegistration) throw new ApiError(403, 'REGISTRATION_DISABLED', 'Public registration is disabled. Please ask the front desk to create your account.');
  const pwHash = await hash(body.password);
  await withTransaction(async (conn) => {
    const r = await query("INSERT INTO users (email, password_hash, full_name, phone, role) VALUES (?,?,?,?, 'member')", [body.email, pwHash, body.full_name, body.phone || null], conn);
    const m = await query(
      "INSERT INTO members (user_id, member_code, full_name, email, phone, gender, date_of_birth, join_date, status) VALUES (?,?,?,?,?,?,?,?, 'active')",
      [r.insertId, crypto.randomBytes(8).toString('hex'), body.full_name, body.email, body.phone || null, body.gender || null, body.date_of_birth || null, todayStr()], conn);
    await query('UPDATE members SET member_code = ? WHERE id = ?', [`GYM${String(m.insertId).padStart(6, '0')}`, m.insertId], conn);
    await notifications.notifyRoles(['super_admin', 'admin', 'receptionist'], { type: 'member_registered', title: 'New member registered', message: `${body.full_name} registered online.`, data: { name: body.full_name }, relatedType: 'member', relatedId: m.insertId }, conn);
  });
  return { message: 'Account created. You can now sign in.' };
}

async function updateProfile(userId, body) {
  await withTransaction(async (conn) => {
    const sets = []; const params = [];
    for (const k of ['full_name', 'phone', 'language']) if (body[k] !== undefined) { sets.push(`${k} = ?`); params.push(body[k] === '' ? null : body[k]); }
    if (sets.length) await query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, [...params, userId], conn);
    for (const table of ['members', 'trainers']) {
      if (body.full_name !== undefined) await query(`UPDATE ${table} SET full_name = ? WHERE user_id = ?`, [body.full_name, userId], conn);
      if (body.phone !== undefined) await query(`UPDATE ${table} SET phone = ? WHERE user_id = ?`, [body.phone || null, userId], conn);
    }
  });
  return profile(userId);
}

async function changePassword(userId, current, next) {
  const rows = await query('SELECT password_hash FROM users WHERE id = ?', [userId]);
  if (!rows[0] || !(await bcrypt.compare(current, rows[0].password_hash))) throw new ApiError(400, 'WRONG_PASSWORD', 'Current password is incorrect');
  if (current === next) throw new ApiError(400, 'SAME_PASSWORD', 'The new password must be different from the current one');
  // Bumping token_version signs out every other device; a fresh token is returned for this one.
  await query('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', [await hash(next), userId]);
  return refresh(userId);
}

async function forgotPassword(email) {
  const rows = await query('SELECT id, is_active FROM users WHERE email = ?', [email]);
  const u = rows[0];
  if (u && u.is_active) {
    const token = crypto.randomBytes(32).toString('hex');
    await query('UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE user_id = ? AND used_at IS NULL', [u.id]);
    await query('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?,?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE))', [u.id, sha256(token)]);
    try { await mailer.sendPasswordReset(email, `${env.frontendUrl}/reset-password?token=${token}`); } catch (e) { console.error('[mail] failed to send reset email:', e.message); }
  }
  // Same answer whether or not the account exists (prevents account enumeration).
  return { message: 'If an account exists for that email, a reset link has been sent.' };
}

async function resetPassword(token, password) {
  const pwHash = await hash(password);
  await withTransaction(async (conn) => {
    const rows = await query('SELECT id, user_id FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP() FOR UPDATE', [sha256(token)], conn);
    if (!rows[0]) throw new ApiError(400, 'INVALID_RESET_TOKEN', 'This reset link is invalid or has expired');
    await query('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', [pwHash, rows[0].user_id], conn);
    await query('UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE user_id = ? AND used_at IS NULL', [rows[0].user_id], conn);
  });
  return { message: 'Password updated. You can now sign in.' };
}

module.exports = { login, refresh, register, profile, updateProfile, changePassword, forgotPassword, resetPassword, hash };
