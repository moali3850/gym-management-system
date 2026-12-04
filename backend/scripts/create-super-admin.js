// Creates (or promotes) the first Super Admin account.
// Interactive:      npm run create-super-admin
// Non-interactive:  SUPERADMIN_EMAIL=... SUPERADMIN_NAME="..." SUPERADMIN_PASSWORD=... npm run create-super-admin
const readline = require('readline');
const bcrypt = require('bcrypt');
const env = require('../config/env');
const { pool, query } = require('../config/db');

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => { if (s.includes(question)) process.stdout.write(s); };
    }
    rl.question(question, (answer) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer.trim()); });
  });
}

async function main() {
  const email = (process.env.SUPERADMIN_EMAIL || (await ask('Email: '))).toLowerCase();
  const name = process.env.SUPERADMIN_NAME || (await ask('Full name: '));
  const password = process.env.SUPERADMIN_PASSWORD || (await ask('Password (min 10 chars, letters + digits): ', { hidden: true }));

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Invalid email');
  if (!name) throw new Error('Name is required');
  if (password.length < 10 || password.length > 72 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new Error('Password must be 10-72 characters and contain letters and digits');
  }
  const hash = await bcrypt.hash(password, env.bcryptRounds);
  const existing = await query('SELECT id FROM users WHERE email = ?', [email]);
  if (existing.length) {
    await query("UPDATE users SET role='super_admin', is_active=1, password_hash=?, token_version=token_version+1 WHERE id=?", [hash, existing[0].id]);
    console.log(`Existing user ${email} promoted to Super Admin and password updated.`);
  } else {
    await query("INSERT INTO users (email, password_hash, full_name, role) VALUES (?,?,?, 'super_admin')", [email, hash, name]);
    console.log(`Super Admin ${email} created.`);
  }
}
main()
  .catch((err) => { console.error('Failed:', err.message); process.exitCode = 1; })
  .finally(() => pool.end());
