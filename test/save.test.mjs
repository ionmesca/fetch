// The save checks (save-checks.mjs) under node --test: they need Node's module VM, so they run in child processes with
// it turned on, sharded across CPU cores, and each line they print is one test here.   node --test test/*.test.mjs
// The run passes only when every shard exits with status 0 and printed its last line, "all ok": a child that printed
// some "ok" lines and then failed or stopped is a failure, whatever it printed before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';

/** Whether a run of the checks completed: exit status 0, no error, and "all ok" as its last line. */
export const completed = (run) => !run.error && run.status === 0 && /(^|\n)all ok\n?$/.test(run.stdout || '');

test('a run that printed "ok" and then failed, or stopped short, is not taken as passed', () => {
  assert.equal(completed({ status: 1, stdout: 'ok   one\n' }), false);
  assert.equal(completed({ status: 0, stdout: 'ok   one\n' }), false, 'no closing line: it stopped short');
  assert.equal(completed({ status: null, signal: 'SIGKILL', stdout: 'ok   one\nall ok\n' }), false);
  assert.equal(completed({ status: 0, stdout: 'ok   one\nall ok\n' }), true);
});

const script = new URL('./save-checks.mjs', import.meta.url).pathname;
const asked = Number(process.env.FETCH_JOBS || 0);
const shards = Math.max(1, Math.min(asked > 0 ? Math.floor(asked) : availableParallelism(), 6));

const runShard = (i) => new Promise((done) => {
  const out = [], err = [];
  const p = spawn(process.execPath, ['--experimental-vm-modules', '--no-warnings', script, `--shard=${i}/${shards}`], {
    env: { ...process.env, TZ: 'Europe/Berlin' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  p.stdout.on('data', (d) => out.push(d));
  p.stderr.on('data', (d) => err.push(d));
  p.on('error', (error) => done({ status: null, signal: null, error, stdout: Buffer.concat(out).toString(), stderr: Buffer.concat(err).toString() }));
  p.on('close', (status, signal) => done({ status, signal, error: null, stdout: Buffer.concat(out).toString(), stderr: Buffer.concat(err).toString() }));
});

const runs = await Promise.all(Array.from({ length: shards }, (_, i) => runShard(i)));
const lines = runs.flatMap((r) => r.stdout.split('\n').filter((l) => /^(ok|FAIL) /.test(l)));
test('the save checks ran to the end and passed', () => {
  for (const [i, r] of runs.entries()) {
    assert.ok(completed(r), `shard ${i}/${shards} status ${r.status}: ${`${r.stdout.slice(-400)}\n${r.stderr}`.slice(-2000)}`);
  }
  assert.ok(lines.length > 0, 'no save checks ran');
});
for (const l of lines) test(l.replace(/^(ok  |FAIL) /, ''), () => assert.ok(l.startsWith('ok'), l));
