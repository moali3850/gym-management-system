// Applies every migrations/*.sql file that has not been applied yet, in filename order.
// Usage: npm run migrate            (apply pending migrations)
//        npm run migrate -- --reset (DROP ALL TABLES first - development only!)
const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const { pool, query } = require('../config/db');

function splitStatements(sql) {
  // Remove "-- comment" lines, then split on semicolons that end a line.
  const clean = sql.split(/\r?\n/).filter((l) => !l.trim().startsWith('--')).join('\n');
  return clean.split(/;\s*(?:\r?\n|$)/).map((s) => s.trim()).filter(Boolean);
}

async function main() {
  const reset = process.argv.includes('--reset');
  if (reset) {
    if (env.isProd) throw new Error('Refusing to --reset in production');
    console.log('Dropping all tables...');
    await query('SET FOREIGN_KEY_CHECKS = 0');
    const tables = await query('SHOW TABLES');
    for (const row of tables) await query(`DROP TABLE IF EXISTS \`${Object.values(row)[0]}\``);
    await query('SET FOREIGN_KEY_CHECKS = 1');
  }

  await query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name VARCHAR(190) NOT NULL PRIMARY KEY,
    applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  const applied = new Set((await query('SELECT name FROM schema_migrations')).map((r) => r.name));

  const dir = path.join(__dirname, '..', 'migrations');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  let count = 0;
  for (const file of files) {
    if (applied.has(file)) { console.log(`skip   ${file}`); continue; }
    console.log(`apply  ${file}`);
    for (const stmt of splitStatements(fs.readFileSync(path.join(dir, file), 'utf8'))) await query(stmt);
    await query('INSERT INTO schema_migrations (name) VALUES (?)', [file]);
    count += 1;
  }
  console.log(count ? `Done. ${count} migration(s) applied.` : 'Database is up to date.');
}

main()
  .catch((err) => { console.error('Migration failed:', err.message); process.exitCode = 1; })
  .finally(() => pool.end());
