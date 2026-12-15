// Runs test/lag-checks.mjs under Node's module VM so stand-in lag and the LAG = 30 s guard are proven in ~0.2 s.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const script = new URL('./lag-checks.mjs', import.meta.url).pathname;

test('stand-in lags like Notion and LAG guards bare markdown past minute end', () => {
  const run = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', script], {
    cwd: new URL('..', import.meta.url),
    encoding: 'utf8',
    env: { ...process.env, TZ: 'Europe/Berlin' },
  });
  assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
  assert.match(run.stdout, /(^|\n)lag ok\n?$/);
});
