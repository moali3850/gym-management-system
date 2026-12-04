const env = require('./config/env');
const { pool } = require('./config/db');
const app = require('./app');
const jobs = require('./services/jobs');

async function main() {
  await pool.query('SELECT 1'); // fail fast when the database is unreachable
  const server = app.listen(env.port, () => {
    console.log(`Gym Management API listening on port ${env.port} (${env.nodeEnv})`);
  });
  jobs.start();

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => { await pool.end().catch(() => {}); process.exit(0); });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
