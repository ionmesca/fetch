// The send checks (send-checks.mjs) under node --test: they need Node's module VM, so they run in a child process with
// it turned on, and each line they print is one test here.   node --test test/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

/** Whether the run completed: exit status 0, no error, and "all ok" as its last line. */
const completed = (r) => !r.error && r.status === 0 && /(^|\n)all ok\n?$/.test(r.stdout || '');

const run = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', new URL('./send-checks.mjs', import.meta.url).pathname], {
  encoding: 'utf8', env: { ...process.env, TZ: 'Europe/Berlin' }, maxBuffer: 16 << 20,
});
const lines = (run.stdout || '').split('\n').filter((l) => /^(ok|FAIL) /.test(l));
test('the send checks ran to the end and passed', () => {
  assert.ok(completed(run), `status ${run.status}: ${`${(run.stdout || '').slice(-600)}\n${run.stderr}`.slice(-3000)}`);
  assert.ok(lines.length > 0, 'no send checks ran');
});
for (const l of lines) test(l.replace(/^(ok  |FAIL) /, ''), () => assert.ok(l.startsWith('ok'), l));
