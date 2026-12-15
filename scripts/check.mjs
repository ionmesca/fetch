// FETCH CHECK RUNNER. One entry point for both the fast agent loop (`pnpm check:quick`) and the full pre-merge gate
// (`pnpm check`), with concise output on pass and actionable failure lines + rerun commands on fail.
//   node scripts/check.mjs           full gate: check:open, build, test, build:stand-in, check:browser, validate
//   node scripts/check.mjs --quick   fast loop: check:open + unit tests (~4 s), plus targeted browser smoke when UI/build
//                                    files are modified (or when `--ui` / `--browser` is passed) (~9 s total)
// Flags: --quick, --ui / --browser, --verbose, --shots, --jobs=N, --only=<words>
import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { arg, askedJobs, hasFlag, pageBudget } from '../checks/cases.mjs';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const quick = hasFlag('quick');
const forceUi = hasFlag('ui') || hasFlag('browser');
const verbose = hasFlag('verbose') || process.env.FETCH_VERBOSE === '1';
const keepShots = hasFlag('shots') || process.env.FETCH_SHOTS === '1';
const jobs = askedJobs();
const only = arg('only') || '';
const tAll = Date.now();
const fmt = (ms) => `${(ms / 1000).toFixed(1)} s`;

/** Run a command, buffering output unless --verbose or failure. */
function runCmd(cmd, args, { label, onPass } = {}) {
  return new Promise((resolve) => {
    const t0 = Date.now(), chunks = [];
    const child = spawn(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (d) => chunks.push(d));
    child.stderr.on('data', (d) => chunks.push(d));
    child.on('close', (code) => {
      const out = Buffer.concat(chunks).toString();
      const elapsed = Date.now() - t0;
      const ok = code === 0;
      if (ok) {
        if (verbose) {
          console.log(`\n=== ${label} (${fmt(elapsed)})`);
          process.stdout.write(out);
        } else {
          const note = onPass ? onPass(out) : '';
          console.log(`ok   ${label.padEnd(18)} ${fmt(elapsed).padStart(6)}${note ? `  ${note}` : ''}`);
        }
      } else {
        console.error(`\nFAIL ${label} (${fmt(elapsed)})`);
        process.stderr.write(out);
      }
      resolve({ ok, code, out, elapsed });
    });
  });
}

/** Run `node --test "test/*.test.mjs"` with concise pass output and clean failing-test extraction. */
async function runUnitTests() {
  const t0 = Date.now();
  const res = await new Promise((resolve) => {
    const chunks = [];
    const env = { ...process.env, ...(jobs ? { FETCH_JOBS: String(jobs) } : {}) };
    const child = spawn(process.execPath, ['--test', 'test/*.test.mjs'], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (d) => chunks.push(d));
    child.stderr.on('data', (d) => chunks.push(d));
    child.on('close', (code) => resolve({ ok: code === 0, out: Buffer.concat(chunks).toString() }));
  });
  const elapsed = Date.now() - t0;
  if (res.ok) {
    if (verbose) {
      console.log(`\n=== unit tests (${fmt(elapsed)})`);
      process.stdout.write(res.out);
    } else {
      const passed = res.out.match(/ℹ pass (\d+)/)?.[1] || '';
      console.log(`ok   ${'unit tests'.padEnd(18)} ${fmt(elapsed).padStart(6)}  ${passed ? `${passed} passed` : 'passed'}`);
    }
    return true;
  }
  console.error(`\nFAIL unit tests (${fmt(elapsed)})`);
  const lines = res.out.split('\n');
  const failing = [];
  let inDetails = false;
  for (const line of lines) {
    if (/^ℹ failing tests:/.test(line)) { inDetails = true; failing.push(line); continue; }
    if (inDetails) failing.push(line);
    else if (/^\s*✖|FAIL\s/.test(line)) failing.push(line);
  }
  console.error((failing.length ? failing.join('\n') : res.out).trim());
  console.error('  rerun: pnpm test  (or single file: node --test test/<file>.test.mjs)');
  return false;
}

/** Files modified in working tree (staged, unstaged, or untracked) or committed ahead of HEAD. */
function changedFiles() {
  try {
    const out = execFileSync('git', ['status', '--porcelain', '-uall'], { cwd, encoding: 'utf8' });
    return out.split('\n').filter(Boolean).map((line) => line.slice(3).replace(/^.* -> /, ''));
  } catch {
    return [];
  }
}

const UI_PATH = /^(app\/(main\.js|page\.css|body\.html|entry\.mjs|start\.mjs|ui\.mjs|views\/|folders\.gen\.mjs)|pup\/|brand\/|vendor\/kit\/|build\/|host\/|checks\/)/;

/** Targeted browser smoke for `pnpm check:quick`: covers desktop layout, focus/keyboard, dark mode, 320/390 narrow
 * layout and the split page in parallel (~5 s on 10 cores). */
async function runQuickBrowser(files) {
  const build = await runCmd(process.execPath, ['build/page.mjs', '--stub'], { label: 'build:stand-in' });
  if (!build.ok) return false;
  const budget = pageBudget(jobs, 8);
  const runs = [
    { label: 'quick desktop', args: ['checks/look.mjs', '--no-shots', '--quiet', '--only=main: work list, rail and split'] },
    { label: 'quick keyboard', args: ['checks/look.mjs', '--no-shots', '--quiet', '--only=every calendar entry'] },
    { label: 'quick dark', args: ['checks/look.mjs', '--dark', '--mode=dark', '--no-shots', '--quiet'] },
    { label: 'quick fit 320', args: ['checks/look.mjs', '--width=320', '--mode=fit', '--no-shots', '--quiet'] },
    { label: 'quick split', args: ['checks/look.mjs', '--file=../dist/fetch-stand-in/index.html', '--mode=split', '--no-shots', '--quiet'] },
  ];
  // If checks/writes.mjs itself was edited, include a fast writes smoke too.
  if (files.some((f) => f === 'checks/writes.mjs')) {
    runs.push({ label: 'quick writes', args: ['checks/writes.mjs', '--quiet', `--jobs=${Math.min(budget, 4)}`] });
  }
  const filtered = only ? runs.filter((r) => `${r.label} ${r.args.join(' ')}`.toLowerCase().includes(only.toLowerCase())) : runs;
  const t0 = Date.now();
  let next = 0, failed = false;
  await Promise.all(Array.from({ length: Math.min(budget, filtered.length) }, async () => {
    while (next < filtered.length) {
      const r = filtered[next++];
      const childArgs = r.args.some((a) => a.startsWith('--jobs=')) ? r.args : [...r.args, '--jobs=1'];
      const res = await runCmd(process.execPath, childArgs, {
        label: r.label,
        onPass: (out) => out.trim().split('\n').filter((l) => /^ok\s+|no errors logged/.test(l)).join(' · '),
      });
      if (!res.ok) failed = true;
    }
  }));
  if (!failed) console.log(`ok   ${'quick browser'.padEnd(18)} ${fmt(Date.now() - t0).padStart(6)}  ${filtered.length}/${filtered.length} runs passed · no errors logged`);
  return !failed;
}

function hasClaudeCli() {
  try {
    execFileSync('sh', ['-c', 'command -v claude >/dev/null 2>&1'], { cwd });
    return true;
  } catch {
    return false;
  }
}

/* ---------- Execute ---------- */
const open = await runCmd(process.execPath, ['scripts/check-open.mjs'], {
  label: 'check:open',
  onPass: (out) => out.match(/(\d+ tracked files read)/)?.[1] || '',
});
if (!open.ok) process.exit(1);

const kit = await runCmd(process.execPath, ['scripts/vendor-kit.mjs', '--verify'], {
  label: 'vendor:kit',
  onPass: (out) => out.trim().replace(/^ok\s+/, ''),
});
if (!kit.ok) process.exit(1);

if (quick) {
  if (!await runUnitTests()) process.exit(1);
  const files = changedFiles();
  const uiChanged = files.filter((f) => UI_PATH.test(f));
  if (forceUi || uiChanged.length > 0 || only) {
    if (!await runQuickBrowser(files)) process.exit(1);
  } else {
    console.log(`skip ${'quick browser'.padEnd(18)}         no UI/build files changed (pass --ui or run pnpm check)`);
  }
  console.log(`done check:quick in ${fmt(Date.now() - tAll)}`);
  process.exit(0);
}

/* ---------- Full gate (`pnpm check`) ---------- */
const buildPlugin = await runCmd(process.execPath, ['build/plugin.mjs'], {
  label: 'build',
  onPass: () => 'plugin page files + SHA256SUMS',
});
if (!buildPlugin.ok) process.exit(1);

if (!await runUnitTests()) process.exit(1);

const buildStub = await runCmd(process.execPath, ['build/page.mjs', '--stub'], {
  label: 'build:stand-in',
  onPass: () => 'single + split stand-in',
});
if (!buildStub.ok) process.exit(1);

const browserArgs = [
  'checks/all.mjs',
  ...(jobs ? [`--jobs=${jobs}`] : []),
  ...(only ? [`--only=${only}`] : []),
  ...(verbose ? ['--verbose'] : []),
  ...(keepShots ? ['--shots'] : []),
];
const browserOk = await new Promise((resolve) => {
  const child = spawn(process.execPath, browserArgs, { cwd, stdio: 'inherit' });
  child.on('close', (code) => resolve(code === 0));
});
if (!browserOk) process.exit(1);

if (hasClaudeCli() && existsSync(`${cwd}/plugins/fetch`)) {
  const v1 = await runCmd('claude', ['plugin', 'validate', '.', '--strict'], { label: 'validate (market)' });
  if (!v1.ok) process.exit(1);
  const v2 = await runCmd('claude', ['plugin', 'validate', './plugins/fetch', '--strict'], { label: 'validate (plugin)' });
  if (!v2.ok) process.exit(1);
} else {
  console.log('skip validate                   no claude CLI on PATH');
}

console.log(`done check in ${fmt(Date.now() - tAll)}`);
