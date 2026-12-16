// CASES SIDE BY SIDE. A check file names its cases, `check(name, async () => { ... })`, each on a page (and a browser
// context) of its own, and `run()` runs them a few at a time in one browser. Each case's lines are kept and print
// together when it ends, in the order the cases are written; a line said outside any case prints at once. Errors are
// recorded per case (so parallel cases never see each other's errors) and aggregated for the end of the run.
//   const { say, check, run, fails, listen, errors } = cases();
// `--jobs=N` or `FETCH_JOBS` sets the page budget (default: derived from CPU count and memory); `--only=words` runs
// only the cases whose name holds those words (none: the run fails). `--quiet` (or `FETCH_QUIET=1`) suppresses passing
// `ok` lines and prints only failures with a rerun command. FETCH_TIMES=1 prints how long each case took.
import { AsyncLocalStorage } from 'node:async_hooks';
import { availableParallelism, totalmem } from 'node:os';
import { mkdirSync } from 'node:fs';

export const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
export const hasFlag = (name) => process.argv.includes(`--${name}`);
export const askedJobs = () => Number(arg('jobs') || process.env.FETCH_JOBS || 0);
export const isQuiet = () => hasFlag('quiet') || process.env.FETCH_QUIET === '1';

/** Shared page budget derived from CPU count and memory, with a sensible floor (1) and ceiling (`cap`), or the
 * caller's explicit `--jobs=N` / `FETCH_JOBS` when given. Keeps total concurrent Chromium pages at most about the
 * machine's core count and within ~1.5 GB per page: 10 on a 10-core Mac, 2 on GitHub's 2-vCPU runner (7 GB), where the
 * page clock is paused (settle.mjs) and every run is CPU-bound, so more pages than cores would only slow each one. */
export function pageBudget(asked = askedJobs(), cap = 12) {
  if (asked > 0) return Math.max(1, Math.floor(asked));
  const byCpu = availableParallelism();
  const byMem = Math.max(1, Math.floor(totalmem() / 1.5e9));
  return Math.max(1, Math.min(cap, byCpu, byMem));
}

/** Weighted slot scheduler: runs items with `{ slots }` without exceeding `budget` active slots at once. */
export async function scheduleRuns(runs, budget, worker) {
  const queue = [...runs], results = [], active = new Set();
  let inUse = 0;
  while (queue.length || active.size) {
    while (queue.length) {
      const i = queue.findIndex((r) => inUse + (r.slots || 1) <= budget);
      if (i === -1) break;
      const next = queue.splice(i, 1)[0], slots = next.slots || 1;
      inUse += slots;
      const p = worker(next).then((res) => { inUse -= slots; results.push(res); active.delete(p); });
      active.add(p);
    }
    if (active.size) await Promise.race(active);
  }
  return results;
}

const slug = (s) => String(s || 'case').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

export function cases({ quiet = isQuiet(), rerunBase = '', failShotDir = '' } = {}) {
  const scope = new AsyncLocalStorage(), list = [], allErrs = [], topErrs = [];
  let fails = 0, oks = 0;
  /** One check: "ok" or "FAIL", and on a FAIL what was found instead. */
  const say = (m, c, more = '') => {
    if (c) oks++; else fails++;
    const cur = scope.getStore();
    if (!c && cur) cur.failed = true;
    if (c && quiet) return;
    const line = `${c ? 'ok  ' : 'FAIL'} ${m}${!c && more ? ` ${more}` : ''}`;
    // a line said after its case ended (from a promise that outlived it) prints at once, marked so
    if (cur && !cur.ended) cur.out.push(line); else console.log(cur ? `${line} (said after its case ended: ${cur.name})` : line);
  };
  /** Records a page or console error into the current case's own bucket and the run-wide list. */
  const recordError = (msg, bucket = scope.getStore()?.errs || topErrs) => {
    bucket.push(msg);
    allErrs.push(msg);
  };
  /** Attaches pageerror and console error listeners to `q`, isolated to a fresh per-page array (also fed into the
   * current case's error list and the run-wide aggregate). Returns the page's own error array. */
  const listen = (q, tag = '') => {
    const pageErrs = [], caseBucket = scope.getStore()?.errs || topErrs;
    scope.getStore()?.pages.push(q);
    const prefix = tag ? `${tag}: ` : '';
    const add = (m) => { const s = prefix + m; pageErrs.push(s); if (caseBucket !== pageErrs) caseBucket.push(s); allErrs.push(s); };
    q.on('pageerror', (e) => add(e.message));
    // the page only warns when its private notes are not kept, and shows nothing: here that is an error
    q.on('console', (m) => { if (m.type() === 'error' || /private state not (kept|read)/.test(m.text())) add(m.text()); });
    return pageErrs;
  };
  const check = (name, run) => { list.push({ name, run }); };
  /** Runs the cases: `jobs` at once. When `hold` is true, buffers each case's output and returns a `flush()` function
   * so the caller can print all cases whole, in declaration order, after other work finishes. */
  async function run({ jobs = pageBudget(askedJobs(), 4), only = arg('only'), hold = false } = {}) {
    const todo = list.filter((c) => !only || c.name.toLowerCase().includes(only.toLowerCase())), done = todo.map(() => null);
    if (only && !todo.length) { fails++; console.log(`FAIL --only=${only}: no case's name holds those words`); }
    let next = 0, shown = 0;
    const flush = () => { while (shown < todo.length && done[shown]) { if (done[shown].length) console.log(done[shown].join('\n')); shown++; } };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs, todo.length)) }, async () => {
      while (next < todo.length) {
        const i = next++, cur = { name: todo[i].name, out: [], errs: [], pages: [], failed: false }, t0 = Date.now();
        await scope.run(cur, () => todo[i].run()).catch(async (e) => {
          fails++; cur.failed = true;
          cur.out.push(`FAIL ${todo[i].name}: ${e.stack || e}`);
          if (failShotDir && cur.pages.length) {
            try { mkdirSync(failShotDir, { recursive: true }); await cur.pages[0].screenshot({ path: `${failShotDir}/fail-${slug(todo[i].name)}.png` }); } catch { /* page already closed */ }
          }
          // a case that throws never reaches its own close: its pages' contexts are closed here
          await Promise.all(cur.pages.map((q) => q.context().close().catch(() => {})));
        });
        cur.ended = true;
        if ((cur.failed || cur.errs.length) && rerunBase) {
          cur.out.push(`  rerun: ${rerunBase} --only=${JSON.stringify(todo[i].name)}`);
        }
        if (process.env.FETCH_TIMES) cur.out.push(`  (${todo[i].name.slice(0, 60)}: ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
        done[i] = cur.out;
        if (!hold) flush();
      }
    }));
    return flush;
  }
  return { say, check, run, fails: () => fails, oks: () => oks, listen, recordError, errors: () => allErrs };
}
