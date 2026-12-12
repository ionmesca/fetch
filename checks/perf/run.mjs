// RUN. Unified entrypoint for Fetch's performance harness.
//   node checks/perf/run.mjs [--only=bundle,opening,interactions,background,profile] [--runs=5] [--throttle=4] [--out=<dir>]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, argNum, argStr } from './lib.mjs';

const ALL = ['bundle', 'opening', 'interactions', 'background', 'profile'];
const only = (argStr('only') || ALL.join(',')).split(',').filter((x) => ALL.includes(x));
const runs = argNum('runs', 5);
const throttle = argNum('throttle', 4);
const outDir = argStr('out');
if (outDir) mkdirSync(outDir, { recursive: true });

for (const step of only) {
  const script = join(ROOT, `checks/perf/${step}.mjs`);
  const args = [script];
  if (step !== 'bundle' && step !== 'profile') args.push(`--runs=${runs}`);
  if (step !== 'bundle') args.push(`--throttle=${throttle}`);
  if (outDir) {
    args.push(`--out=${join(outDir, `${step}.json`)}`);
    if (step === 'opening' || step === 'interactions') args.push(`--trace-dir=${outDir}`);
  }
  console.log(`\n>>> Running: node checks/perf/${step}.mjs ${args.slice(1).join(' ')}`);
  execFileSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit' });
}

if (outDir) {
  writeFileSync(join(outDir, 'meta.json'), JSON.stringify({ ranAt: new Date().toISOString(), runs, throttle, steps: only }, null, 2));
  console.log(`\nAll requested perf suites complete. Results written to ${outDir}`);
}
