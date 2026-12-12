// The save checks (save-checks.mjs) under node --test: they need Node's module VM, so they run in a child process with
// it turned on, and each line they print is one test here.   node --test test/*.test.mjs
// The run passes only when the child exits with status 0 and printed its last line, "all ok": a child that printed
// some "ok" lines and then failed or stopped is a failure, whatever it printed before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

/** Whether a run of the checks completed: exit status 0, no error, and "all ok" as its last line. */
export const completed = (run) => !run.error && run.status === 0 && /(^|\n)all ok\n?$/.test(run.stdout || '');

test('a run that printed "ok" and then failed, or stopped short, is not taken as passed', () => {
  assert.equal(completed({ status: 1, stdout: 'ok   one\n' }), false);
  assert.equal(completed({ status: 0, stdout: 'ok   one\n' }), false, 'no closing line: it stopped short');
  assert.equal(completed({ status: null, signal: 'SIGKILL', stdout: 'ok   one\nall ok\n' }), false);
  assert.equal(completed({ status: 0, stdout: 'ok   one\nall ok\n' }), true);
});

const run = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', new URL('./save-checks.mjs', import.meta.url).pathname], { encoding: 'utf8', env: { ...process.env, TZ: 'Europe/Berlin' }, maxBuffer: 64 << 20 });
const lines = run.stdout.split('\n').filter((l) => /^(ok|FAIL) /.test(l));
test('the save checks ran to the end and passed', () => assert.ok(completed(run) && lines.length > 0, `status ${run.status}: ${`${run.stdout.slice(-400)}\n${run.stderr}`.slice(-2000)}`));
for (const l of lines) test(l.replace(/^(ok  |FAIL) /, ''), () => assert.ok(l.startsWith('ok'), l));
