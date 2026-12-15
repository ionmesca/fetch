// ALL THE BROWSER CHECKS, side by side. Each run is its own browser and runs its cases side by side under one shared
// page budget derived from CPU count and memory (`--jobs=N` or `FETCH_JOBS` overrides it), so concurrent Chromium pages
// stay at most about the core count. No check sits through the stand-in's lag in real time (settle.mjs).
//   node checks/all.mjs [--jobs=N] [--only=words] [--shots] [--verbose]
// By default runs pass `--quiet --no-shots` for fast, short output (passing `ok` lines suppressed; failures print with
// a single-case rerun command and save a failure screenshot in `shots/fail/`). Pass `--shots` (or `FETCH_SHOTS=1`) to
// write the full `shots/polish/` set, and `--verbose` (or `FETCH_VERBOSE=1`) to print every passing `ok` line.
// Standalone runs of `checks/look.mjs` and `checks/writes.mjs` remain full and verbose for external callers.
import { spawn } from 'node:child_process';
import { arg, askedJobs, hasFlag, pageBudget } from './cases.mjs';

const budget = pageBudget(askedJobs(), 12);
const only = arg('only') || '';
const verbose = hasFlag('verbose') || process.env.FETCH_VERBOSE === '1';
const keepShots = hasFlag('shots') || process.env.FETCH_SHOTS === '1';

// Weighted slot allocation across the 6 runs so concurrent Chromium pages never exceed `budget`:
// on a 10-core Mac (budget 10): writes (4) + look desktop (3) + look 390 (2) + dark/fit/split (1 each) = 10 at once;
// on a 2-core runner (budget 2): 1 slot per run, 2 runs side by side.
const writeSlots = Math.min(budget, budget >= 8 ? 4 : budget >= 4 ? 2 : 1);
const desktopSlots = Math.min(budget, budget >= 8 ? 3 : budget >= 4 ? 2 : 1);
const phoneSlots = Math.min(budget, budget >= 6 ? 2 : 1);
const smallSlots = Math.min(budget, budget >= 12 ? 2 : 1);

// Longest first, so the slowest run never starts last.
// Dark, 320 px and split run focused surface modes (`--mode=dark|fit|split`) rather than repeating every logic check
// already proven by desktop light, 390 px phone and writes; standalone `look.mjs` without `--mode` still runs full.
const ALL_RUNS = [
  { label: 'writes', args: ['writes.mjs'], slots: writeSlots, isLook: false },
  { label: 'look desktop', args: ['look.mjs'], slots: desktopSlots, isLook: true },
  { label: 'look phone 390', args: ['look.mjs', '--width=390'], slots: phoneSlots, isLook: true },
  { label: 'look dark', args: ['look.mjs', '--dark', '--mode=dark'], slots: smallSlots, isLook: true },
  { label: 'look phone 320', args: ['look.mjs', '--width=320', '--mode=fit'], slots: smallSlots, isLook: true },
  { label: 'look split', args: ['look.mjs', '--file=../dist/fetch-stand-in/index.html', '--mode=split'], slots: 1, isLook: true },
];

const RUNS = ALL_RUNS.filter((r) => !only || `${r.label} ${r.args.join(' ')}`.toLowerCase().includes(only.toLowerCase()));
if (only && !RUNS.length) {
  console.log(`FAIL --only=${only}: no browser run matches`);
  process.exit(1);
}

const here = (p) => new URL(p, import.meta.url).pathname;
const t0 = Date.now(), secs = (t) => `${((Date.now() - t) / 1000).toFixed(1)} s`;

const run = ({ label, args, slots, isLook }) => new Promise((done) => {
  const t = Date.now(), out = [];
  const childArgs = [
    here(args[0]),
    ...args.slice(1),
    `--jobs=${slots}`,
    ...(!verbose ? ['--quiet'] : []),
    ...(isLook && !keepShots ? ['--no-shots'] : []),
  ];
  const p = spawn(process.execPath, childArgs, { cwd: here('..'), stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => out.push(d));
  p.on('close', (code, signal) => {
    const cmd = `node checks/${args.join(' ')}`;
    const text = Buffer.concat(out).toString().trim();
    const ok = code === 0;
    if (verbose || !ok) {
      console.log(`\n=== ${cmd} (${secs(t)}): ${ok ? 'passed' : `FAILED (${signal || `exit ${code}`})`}`);
      if (text) console.log(text);
    } else {
      const summary = text.split('\n').filter((l) => /^ok\s+|no errors logged/.test(l)).join(' · ');
      console.log(`ok   ${label.padEnd(15)} ${secs(t).padStart(6)}  ${summary || 'passed'}`);
    }
    done({ name: cmd, label, ok, slots });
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
console.log(`${results.length - failed.length}/${results.length} browser runs passed in ${secs(t0)} (${budget} pages at once)${failed.length ? `; failed: ${failed.map((r) => r.name).join(', ')}` : ' · no errors logged'}`);
process.exit(failed.length ? 1 : 0);
