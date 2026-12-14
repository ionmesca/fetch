// ALL THE BROWSER CHECKS, side by side. Each run is its own browser and runs its cases side by side under one shared
// page budget derived from CPU count and memory (`--jobs=N` or `FETCH_JOBS` overrides it), so concurrent Chromium pages
// stay at most about the core count. No check sits through the stand-in's lag in real time (settle.mjs).
//   node checks/all.mjs [--jobs=N] [--only=words] [--shots] [--verbose]
// By default runs pass `--quiet --no-shots` for fast, short output (passing `ok` lines suppressed; failures print with
// a single-case rerun command and save a failure screenshot in `shots/fail/`). Pass `--shots` (or `FETCH_SHOTS=1`) to
// write the full `shots/polish/` set, and `--verbose` (or `FETCH_VERBOSE=1`) to print every passing `ok` line.
// Standalone runs of `checks/look.mjs` and `checks/writes.mjs` remain full and verbose for external callers.
import { spawn } from 'node:child_process';
import { arg, askedJobs, hasFlag, pageBudget, scheduleRuns } from './cases.mjs';

const budget = pageBudget(askedJobs(), 12);
const only = arg('only') || '';
const verbose = hasFlag('verbose') || process.env.FETCH_VERBOSE === '1';
const keepShots = hasFlag('shots') || process.env.FETCH_SHOTS === '1';

// Weighted slot allocation across the 9 runs so concurrent Chromium pages never exceed `budget`:
// on a 10-core Mac (budget 10): writes (2) + desktop (2) + dark (2) + 390 (1) + 390 dark (1) + 320 (1) + split (1) = 10;
// those 7 start at t=0 and the short ones (settings, capture) take the first free slots; on a 2-core runner (budget 2): 1 slot per run, 2 runs side by side.
const bigSlots = Math.min(budget, budget >= 10 ? 2 : 1);
const smallSlots = 1;

// Longest first, so the slowest run never starts last.
// Desktop light, desktop dark, phone 390 light, phone 390 dark and phone 320 all run the full `look.mjs` suite;
// only the split-page build runs `--mode=split` (its bundled JS/CSS is identical to the single-file runs).
const ALL_RUNS = [
  { label: 'writes', args: ['writes.mjs'], slots: bigSlots, isLook: false },
  { label: 'look desktop', args: ['look.mjs'], slots: bigSlots, isLook: true },
  { label: 'look dark', args: ['look.mjs', '--dark'], slots: bigSlots, isLook: true },
  { label: 'look phone 390', args: ['look.mjs', '--width=390'], slots: smallSlots, isLook: true },
  { label: 'look phone 390 dark', args: ['look.mjs', '--width=390', '--dark'], slots: smallSlots, isLook: true },
  { label: 'look phone 320', args: ['look.mjs', '--width=320'], slots: smallSlots, isLook: true },
  { label: 'look split', args: ['look.mjs', '--file=../dist/fetch-stand-in/index.html', '--mode=split'], slots: 1, isLook: true },
  { label: 'settings', args: ['settings.mjs'], slots: smallSlots, isLook: false },
  { label: 'capture', args: ['capture.mjs'], slots: smallSlots, isLook: false },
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
      console.log(`ok   ${label.padEnd(20)} ${secs(t).padStart(6)}  ${summary || 'passed'}`);
    }
    done({ name: cmd, label, ok, slots });
  });
});

const results = await scheduleRuns(RUNS, budget, run);
const failed = results.filter((r) => !r.ok);
console.log(`${results.length - failed.length}/${results.length} browser runs passed in ${secs(t0)} (${budget} pages at once)${failed.length ? `; failed: ${failed.map((r) => r.name).join(', ')}` : ' · no errors logged'}`);
process.exit(failed.length ? 1 : 0);
