// FETCH CHECK RUNNER. One entry point for both the fast agent loop (`pnpm check:quick`) and the full pre-merge gate
// (`pnpm check`), with concise output on pass and actionable failure lines + rerun commands on fail.
//   node scripts/check.mjs           full gate: check:open, build, test, build:stand-in, check:browser (9 runs), validate
//   node scripts/check.mjs --quick   fast loop: check:open + unit tests (~4 s), plus targeted browser smoke
//                                    (desktop Work list/rail/split, calendar panel keyboard, dark Teams cut,
//                                    320 px impact help + Work/snooze/search, and split build) when any file under
//                                    app/, pup/, brand/, vendor/kit/, build/, host/ or checks/ changed (~11 s).
// Flags: --ci (verify the release in a clean checkout), --quick, --ui / --browser, --verbose, --shots, --jobs=N, --only=<words>
import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { arg, askedJobs, hasFlag, pageBudget, scheduleRuns } from '../checks/cases.mjs';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const ci = hasFlag('ci');
const quick = hasFlag('quick') && !ci;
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

const tryGit = (args) => {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); }
  catch { return ''; }
};

/** Files modified in working tree (staged, unstaged, untracked, renames with both paths, unquoted with spaces)
 * plus files changed in commits ahead of the merge base with origin/main (or main). */
function changedFiles() {
  const files = new Set();
  const status = tryGit(['status', '--porcelain', '-z', '-uall']);
  if (status) {
    const tokens = status.split('\0');
    for (let i = 0; i < tokens.length; i++) {
      const entry = tokens[i];
      if (!entry) continue;
      const xy = entry.slice(0, 2), path = entry.slice(3);
      if (path) files.add(path);
      if ((xy[0] === 'R' || xy[0] === 'C' || xy[1] === 'R' || xy[1] === 'C') && tokens[i + 1]) {
        files.add(tokens[++i]);
      }
    }
  }
  const base = (tryGit(['merge-base', 'HEAD', 'origin/main']) || tryGit(['merge-base', 'HEAD', 'main'])).trim();
  if (base) {
    const diff = tryGit(['diff', '--name-status', '-z', base, 'HEAD']);
    const parts = diff.split('\0');
    for (let i = 0; i < parts.length; i++) {
      const st = parts[i];
      if (!st) continue;
      if (/^[RC]/.test(st)) {
        if (parts[i + 1]) files.add(parts[++i]);
        if (parts[i + 1]) files.add(parts[++i]);
      } else if (parts[i + 1]) {
        files.add(parts[++i]);
      }
    }
  }
  return [...files];
}

// Every file bundled into the page, plus build/host/checks.
const UI_PATH = /^(app\/|pup\/|brand\/|vendor\/kit\/|build\/|host\/|checks\/)/;

/** Targeted browser smoke for `pnpm check:quick`: reuses real `look.mjs` cases (no duplicated checks) plus
 * `--mode=split`, covering desktop Work list/rail/split, calendar panel keyboard focus, dark Teams cut,
 * 320 px impact help + phone Work/snooze/search, and the split build. */
async function runQuickBrowser(files) {
  const build = await runCmd(process.execPath, ['build/page.mjs', '--stub'], { label: 'build:stand-in' });
  if (!build.ok) return false;
  const budget = pageBudget(jobs, 8);
  const runs = [
    { label: 'quick desktop', slots: 1, args: ['checks/look.mjs', '--no-shots', '--quiet', '--only=main: work list, rail and split', '--jobs=1'] },
    { label: 'quick calendar', slots: 1, args: ['checks/look.mjs', '--no-shots', '--quiet', '--only=every calendar entry', '--jobs=1'] },
    { label: 'quick dark', slots: 1, args: ['checks/look.mjs', '--dark', '--no-shots', '--quiet', '--only=teams: brought', '--jobs=1'] },
    { label: 'quick 320 work', slots: 1, args: ['checks/look.mjs', '--width=320', '--no-shots', '--quiet', '--only=main: phone work', '--jobs=1'] },
    { label: 'quick 320 impact', slots: 1, args: ['checks/look.mjs', '--width=320', '--no-shots', '--quiet', '--only=how impact is estimated', '--jobs=1'] },
    { label: 'quick split', slots: 1, args: ['checks/look.mjs', '--file=../dist/fetch-stand-in/index.html', '--mode=split', '--no-shots', '--quiet', '--jobs=1'] },
  ];
  if (files.some((f) => f === 'checks/writes.mjs')) {
    const ws = Math.min(budget, 4);
    runs.push({ label: 'quick writes', slots: ws, args: ['checks/writes.mjs', '--quiet', `--jobs=${ws}`] });
  }
  if (files.some((f) => f === 'checks/send.mjs')) {
    const ss = Math.min(budget, 4);
    runs.push({ label: 'quick send', slots: ss, args: ['checks/send.mjs', '--quiet', `--jobs=${ss}`] });
  }
  const filtered = only ? runs.filter((r) => `${r.label} ${r.args.join(' ')}`.toLowerCase().includes(only.toLowerCase())) : runs;
  if (only && !filtered.length) {
    console.error(`FAIL --only=${only}: no quick browser run matches (available: ${runs.map((r) => r.label).join(', ')})`);
    return false;
  }
  const t0 = Date.now();
  const results = await scheduleRuns(filtered, budget, (r) => runCmd(process.execPath, r.args, {
    label: r.label,
    onPass: (out) => out.trim().split('\n').filter((l) => /^ok\s+|no errors logged/.test(l)).join(' · '),
  }));
  const failed = results.filter((r) => !r.ok);
  if (!failed.length) {
    console.log(`ok   ${'quick browser'.padEnd(18)} ${fmt(Date.now() - t0).padStart(6)}  ${filtered.length}/${filtered.length} runs passed · no errors logged`);
  }
  return !failed.length;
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
    const ranWrites = files.includes('checks/writes.mjs') && (!only || 'quick writes'.includes(only.toLowerCase()));
    const ranSend = files.includes('checks/send.mjs') && (!only || 'quick send'.includes(only.toLowerCase()));
    const skipped = ['390', 'dark phone', 'full desktop/dark/320 walks', ...(ranWrites ? [] : ['writes']), ...(ranSend ? [] : ['send'])].join(', ');
    console.log(`done check:quick in ${fmt(Date.now() - tAll)} (not run: ${skipped}; run pnpm check before committing)`);
  } else {
    console.log(`skip ${'quick browser'.padEnd(18)}         no app/build/check files changed (pass -- --ui or run pnpm check)`);
    console.log(`done check:quick in ${fmt(Date.now() - tAll)} (browser checks skipped; run pnpm check before committing)`);
  }
  process.exit(0);
}

/* ---------- Full gate (`pnpm check`) ---------- */
const buildPlugin = await runCmd(process.execPath, ['build/plugin.mjs'], {
  label: 'build',
  onPass: () => 'plugin page files + SHA256SUMS',
});
if (!buildPlugin.ok) process.exit(1);

// Check the single rebuild before the test suites. Local builds can still leave files to stage.
if (ci) {
  const changes = execFileSync('git', ['status', '--porcelain'], { cwd, encoding: 'utf8' });
  if (changes) {
    console.error('CI requires a clean checkout after pnpm build. Review these changes and commit any generated files.\n' + changes);
    process.exit(1);
  }
  const release = await runCmd(process.execPath, ['scripts/check-release.mjs'], { label: 'check:release' });
  if (!release.ok) process.exit(1);
}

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
