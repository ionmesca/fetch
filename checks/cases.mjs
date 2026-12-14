// CASES SIDE BY SIDE. A check file names its cases, `check(name, async () => { ... })`, each on a page (and a browser
// context) of its own, and `run()` runs them a few at a time in one browser. Each case's lines are kept and print
// together when it ends, in the order the cases are written; a line said outside any case prints at once.
//   const { say, check, run } = cases();  ...  check('…', async () => { …; say('…', ok); });  ...  await run();
// `--jobs=N` sets how many run at once (default: the machine's cores, at most 4); `--only=words` runs the cases whose
// name holds those words. FETCH_TIMES=1 prints how long each case took.
import { AsyncLocalStorage } from 'node:async_hooks';
import { availableParallelism } from 'node:os';

export function cases() {
  const lines = new AsyncLocalStorage(), list = [];
  let fails = 0;
  /** One check: "ok" or "FAIL", and on a FAIL what was found instead. */
  const say = (m, c, more = '') => {
    if (!c) fails++;
    const line = `${c ? 'ok  ' : 'FAIL'} ${m}${!c && more ? ` ${more}` : ''}`, out = lines.getStore();
    if (out) out.push(line); else console.log(line);
  };
  const check = (name, run) => { list.push({ name, run }); };
  /** Runs the cases: `jobs` at once. A case that throws is a FAIL, with its error. */
  async function run({ jobs = Number(arg('jobs')) || Math.min(4, availableParallelism()), only = arg('only') } = {}) {
    const todo = list.filter((c) => !only || c.name.includes(only)), done = todo.map(() => null);
    let next = 0, shown = 0;
    await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs, todo.length)) }, async () => {
      while (next < todo.length) {
        const i = next++, out = [], t0 = Date.now();
        await lines.run(out, () => todo[i].run()).catch((e) => { fails++; out.push(`FAIL ${todo[i].name}: ${e.stack || e}`); });
        if (process.env.FETCH_TIMES) out.push(`  (${todo[i].name.slice(0, 60)}: ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
        done[i] = out;
        while (shown < todo.length && done[shown]) { if (done[shown].length) console.log(done[shown].join('\n')); shown++; }
      }
    }));
  }
  return { say, check, run, fails: () => fails };
}
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
