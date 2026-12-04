// Cross-platform launcher for the integration tests (works on Windows, macOS, Linux).
const { spawnSync } = require('child_process');
const r = spawnSync(process.execPath, ['--test', '--test-concurrency=1', 'tests/integration/*.test.js'], {
  stdio: 'inherit', env: { ...process.env, NODE_ENV: 'test', RUN_INTEGRATION: '1' },
});
process.exit(r.status === null ? 1 : r.status);
