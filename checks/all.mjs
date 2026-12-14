// ALL THE BROWSER CHECKS, side by side. Each run is its own browser and writes its own screenshots (their names carry
// the run's tag), so they run in parallel: the longest first, as many at once as the machine has cores (at most 4).
//   node checks/all.mjs [--jobs=N]
// Each run's output prints whole when it ends, under its name and time. Fails when any run fails.
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';

// longest first, so the slowest run never starts last
const RUNS = [
  ['writes.mjs'],
  ['look.mjs'],
  ['look.mjs', '--dark'],
  ['look.mjs', '--file=../dist/fetch-stand-in/index.html'],
  ['look.mjs', '--width=390'],
  ['look.mjs', '--width=320'],
  ['capture.mjs'],
  ['phone-shots.mjs'],
  ['phone-shots.mjs', '--dark'],
];
const asked = Number(process.argv.find((a) => a.startsWith('--jobs='))?.slice(7) || process.env.FETCH_JOBS);
const jobs = Math.max(1, asked || Math.min(4, availableParallelism()));
const here = (p) => new URL(p, import.meta.url).pathname;
const t0 = Date.now(), secs = (t) => `${Math.round((Date.now() - t) / 1000)} s`;

const run = (args) => new Promise((done) => {
  const t = Date.now(), out = [];
  const p = spawn(process.execPath, [here(args[0]), ...args.slice(1)], { cwd: here('..'), stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => out.push(d));
  p.on('close', (code, signal) => {
    const name = `node checks/${args.join(' ')}`;
    console.log(`\n=== ${name} (${secs(t)}): ${code === 0 ? 'passed' : `FAILED (${signal || `exit ${code}`})`}`);
    process.stdout.write(Buffer.concat(out).toString());
    done({ name, ok: code === 0 });
  });
});

const queue = [...RUNS], results = [];
await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async () => {
  while (queue.length) results.push(await run(queue.shift()));
}));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} browser runs passed in ${secs(t0)} (${jobs} at once)${failed.length ? `; failed: ${failed.map((r) => r.name).join(', ')}` : ''}`);
process.exit(failed.length ? 1 : 0);
