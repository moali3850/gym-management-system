const fs = require('fs');
const mysql = require('mysql2/promise');
const env = require('./env');

const ssl = env.db.ssl
  ? {
      minVersion: 'TLSv1.2',
      rejectUnauthorized: true,
      ...(env.db.sslCa ? { ca: fs.readFileSync(env.db.sslCa) } : {}),
    }
  : undefined;

const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  ssl,
  waitForConnections: true,
  connectionLimit: env.db.poolSize,
  queueLimit: 0,
  charset: 'utf8mb4',
  timezone: 'Z',
  dateStrings: true, // DATE/DATETIME come back as plain strings (no JS timezone shifting)
  decimalNumbers: false, // DECIMAL stays a string -> no float rounding of money
  enableKeepAlive: true,
  multipleStatements: false,
});

// All DATETIME values are stored in UTC.
pool.pool.on('connection', (conn) => {
  conn.query("SET time_zone = '+00:00'");
});

/** Run a parameterised query and return rows (or the ResultSetHeader for writes). */
async function query(sql, params = [], conn = null) {
  const [rows] = await (conn || pool).query(sql, params);
  return rows;
}

const RETRYABLE = new Set([1213, 9007, 8022, 8028]); // deadlock / TiDB write-conflict / schema change

/** Run fn inside a transaction; retries on deadlocks and TiDB write conflicts. */
async function withTransaction(fn, attempts = 3) {
  for (let i = 1; ; i += 1) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await fn(conn);
      await conn.commit();
      return result;
    } catch (err) {
      try { await conn.rollback(); } catch (_) { /* ignore */ }
      if (RETRYABLE.has(err.errno) && i < attempts) continue;
      throw err;
    } finally {
      conn.release();
    }
  }
}

module.exports = { pool, query, withTransaction };
