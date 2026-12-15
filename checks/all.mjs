// ALL THE BROWSER CHECKS, side by side. Each run is its own browser and writes its own screenshots (their names carry
// the run's tag), so they run in parallel, longest first. Runs and the cases inside them (cases.mjs) share one total
// page budget derived from CPU count and memory (`--jobs=N` or `FETCH_JOBS` overrides it), so concurrent Chromium
// pages stay at most about the core count. No check sits through the stand-in's lag in real time (settle.mjs).
//   node checks/all.mjs [--jobs=N]
// Each run's output prints whole when it ends, under its name and time. Fails when any run fails.
import { spawn } from 'node:child_process';
import { askedJobs, pageBudget } from './cases.mjs';

const budget = pageBudget(askedJobs(), 12);
// Split the shared page budget across runs so active Chromium pages across all child processes never exceed `budget`.
// Give writes.mjs extra case slots first (it has 22 cases), and give look.mjs extra slots once all 8 runs fit.
const writeSlots = Math.min(budget, budget >= 10 ? 3 : budget >= 4 ? 2 : 1);
const lookSlots = Math.min(budget, budget >= 12 ? 2 : 1);

// longest first, so the slowest run never starts last
const RUNS = [
  { args: ['writes.mjs'], slots: writeSlots, passJobs: true },
  { args: ['look.mjs'], slots: lookSlots, passJobs: true },
  { args: ['settings.mjs'], slots: 1, passJobs: true },
  { args: ['look.mjs', '--dark'], slots: lookSlots, passJobs: true },
  { args: ['look.mjs', '--file=../dist/fetch-stand-in/index.html'], slots: lookSlots, passJobs: true },
  { args: ['look.mjs', '--width=390'], slots: lookSlots, passJobs: true },
  { args: ['look.mjs', '--width=320'], slots: lookSlots, passJobs: true },
  { args: ['capture.mjs'], slots: 1, passJobs: true },
  { args: ['phone-shots.mjs'], slots: 1, passJobs: false },
  { args: ['phone-shots.mjs', '--dark'], slots: 1, passJobs: false },
];
const here = (p) => new URL(p, import.meta.url).pathname;
const t0 = Date.now(), secs = (t) => `${Math.round((Date.now() - t) / 1000)} s`;

const run = ({ args, slots, passJobs }) => new Promise((done) => {
  const t = Date.now(), out = [];
  const childArgs = [here(args[0]), ...args.slice(1), ...(passJobs ? [`--jobs=${slots}`] : [])];
  const p = spawn(process.execPath, childArgs, { cwd: here('..'), stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => out.push(d));
  p.on('close', (code, signal) => {
    const name = `node checks/${args.join(' ')}`;
    console.log(`\n=== ${name} (${secs(t)}): ${code === 0 ? 'passed' : `FAILED (${signal || `exit ${code}`})`}`);
    process.stdout.write(Buffer.concat(out).toString());
    done({ name, ok: code === 0, slots });
  });
});

// Weighted slot scheduler: never exceeds `budget` concurrent Chromium pages across all child processes.
const queue = [...RUNS], results = [], active = new Set();
let inUse = 0;
while (queue.length || active.size) {
  let started = true;
  while (started) {
    started = false;
    const i = queue.findIndex((r) => inUse + r.slots <= budget);
    if (i === -1) break;
    const next = queue.splice(i, 1)[0];
    inUse += next.slots;
    const p = run(next).then((res) => { inUse -= res.slots; results.push(res); active.delete(p); });
    active.add(p);
    started = true;
  }
  if (active.size) await Promise.race(active);
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} browser runs passed in ${secs(t0)} (${budget} pages at once)${failed.length ? `; failed: ${failed.map((r) => r.name).join(', ')}` : ''}`);
process.exit(failed.length ? 1 : 0);
