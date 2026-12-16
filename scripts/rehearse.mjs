// REHEARSE THE INSTRUCTIONS. Runs evals/ with a real model on two copies of the plugin, the released one and this
// checkout, and prints them side by side. Exits 1 when a case fails here or scores below the released copy.
//   pnpm rehearse [--only=<words>] [--runs=<n>] [--model=<id>] [--base=<ref>|none]
// It spends tokens: run it when an instruction change is ready for review and again before a merge or a release.
// Every connector is played by evals/mocks/, so no real account is read or written. Nothing in evals/ ships.
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { arg } from '../checks/cases.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'dist/rehearse');
const base = arg('base') || 'main', only = (arg('only') || '').toLowerCase();
const model = arg('model') || 'claude-sonnet-5-5', runs = arg('runs') || '1';
const read = (...path) => readFileSync(join(...path), 'utf8');
const cases = readdirSync(join(root, 'evals'), { withFileTypes: true })
  .filter((d) => existsSync(join(root, 'evals', d.name, 'prompt.md')) && d.name.includes(only)).map((d) => d.name);
if (!cases.length) { console.error(`No case matches "${only}".`); process.exit(1); }

/** The plugin as `ref` has it, or as it is in this checkout. */
function copyPlugin(name, ref) {
  const dir = join(out, name);
  if (ref) {
    mkdirSync(dir, { recursive: true });
    const tar = execFileSync('git', ['archive', `${ref}:plugins/fetch`], { cwd: root, maxBuffer: 1 << 28 });
    execFileSync('tar', ['-x', '-C', dir], { input: tar });
  } else cpSync(join(root, 'plugins/fetch'), dir, { recursive: true });
  return dir;
}

/** What the mocks say about the person's copy is always the released one, whichever plugin looks at it. */
function released(dir) {
  const id = (kind, n) => `https://app.notion.com/p/${kind}000000000004000800000000000000${n}`;
  let guide = 2, db = 1;
  const [before, after] = read(dir, 'skills/setup/references/automation-work-template.md').split(/^---$/m, 2);
  const settings = before.replace('"<Full Name>"', '"Robin Example"').replace('"<you@company.com>"', '"robin@example.com"')
    .replace('"<hub page URL>"', `"${id('a', 0)}"`).replace('"<Settings page URL>"', `"${id('c', 1)}"`)
    .replace(/"<guide URL>"/g, () => `"${id('c', guide++)}"`)
    .replace(/"<collection:[^"]*"/g, () => `"collection://00000000-0000-4000-8000-00000000000${db++}"`)
    .replace('task_id: ""', 'task_id: "fetch-work-sync"').replace('page_url: ""', 'page_url: "https://claude.ai/artifact/ExampleFetchPage"');
  const files = read(dir, 'skills/setup/assets/fetch-page/SHA256SUMS').trim().split('\n').map((l) => l.split(/\s+\*?/));
  // The whole task is longer than a run may read from one answer, so the mock says what the rest is.
  const tables = [...read(dir, 'skills/setup/references/notion-setup.md').matchAll(/^### 2\w\. [\s\S]*?^```$/gm)].map((m) => m[0]);
  return { 'released tables': tables.join('\n\n').replace(/^/gm, '  '), 'released task': `${settings}\n[The other ${Buffer.byteLength(after)} bytes were compared by script: the released text of this version, unchanged.]`,
    'released files': JSON.stringify(files.map(([sha256, path]) => ({ path, sha256 }))) };
}

/** Put the cases into a copy: the scheduled task's get its own task and guides, the rest run the installed skills. */
function addCases(dir, facts) {
  const refs = join(dir, 'skills/setup/references'), guides = join(refs, 'guides');
  const fill = (text, values) => text.replace(/\{\{([\w ]+)\}\}/g, (whole, key) => values[key] ?? whole);
  const task = { task: read(refs, 'automation-work-template.md'),
    guides: existsSync(guides) ? readdirSync(guides).map((f) => read(guides, f)).join('\n\n---\n\n') : '' };
  for (const name of cases) {
    const to = join(dir, 'evals', name);
    cpSync(join(root, 'evals', name), to, { recursive: true });
    const prompt = read(to, 'prompt.md');
    if (!/^tags: \[run\]$/m.test(prompt)) continue;
    const input = prompt.replace(/^---\n[\s\S]*?\n---\n/, '').trim();
    writeFileSync(join(to, 'prompt.md'), '---\ntags: [run]\nmax_turns: 2\ndisallowed_tools: [Read, Glob, Grep, Skill]\n---\n'
      + fill(read(root, 'evals/task.md'), { ...task, input }));
    for (const f of readdirSync(join(to, 'graders')))
      writeFileSync(join(to, 'graders', f), `${read(to, 'graders', f).trim()}\n\nJudge only that. Other rows, fields and remarks in the answer are fine. For reference, this is what the run had read:\n\n${input}\n`);
  }
  cpSync(join(root, 'evals/mocks'), join(dir, 'evals/mocks'), { recursive: true });
  for (const f of readdirSync(join(dir, 'evals'), { recursive: true }))
    if (/(^|\/)mocks\/.*\.md$/.test(f)) writeFileSync(join(dir, 'evals', f), fill(read(dir, 'evals', f), facts));
  const servers = Object.fromEntries(readdirSync(join(root, 'evals/mocks')).map((name) => [name, { command: 'false' }]));
  writeFileSync(join(dir, '.mcp.json'), JSON.stringify({ mcpServers: servers }));
}

const run = (dir) => new Promise((resolve) => {
  const json = `${dir}.json`;
  const child = spawn('claude', ['plugin', 'eval', dir, '--trust-plugin', '--ablation', 'none', '--no-publish', '--model', model,
    '--judge-model', 'claude-sonnet-5-5', '--runs', runs, '-j', '4', '--max-cost-usd', '15', '--json', json, '--report', `${dir}.html`,
    '--allow-tools', 'Bash'], { cwd: out, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  child.stdout.on('data', (d) => { log += d; });
  child.stderr.on('data', (d) => { log += d; });
  child.on('close', () => {
    if (!existsSync(json) || log.includes('✗')) { console.error(log); process.exit(1); } // a case that cannot load is never skipped
    resolve(JSON.parse(read(json)));
  });
});

rmSync(out, { recursive: true, force: true });
const copies = { released: copyPlugin('released', base === 'none' ? 'main' : base), here: copyPlugin('here') };
const facts = released(copies.released);
if (base === 'none') delete copies.released;
for (const dir of Object.values(copies)) addCases(dir, facts);
console.log(`Rehearsing ${cases.length} case${cases.length > 1 ? 's' : ''} with ${model}${base === 'none' ? '' : `, ${base} beside this checkout`}…`);
const [here, before] = await Promise.all([run(copies.here), copies.released && run(copies.released)]);

/** A run passes when every check in it does. A case passes when most of its runs do. */
const outcome = (result, name) => {
  const all = result?.cases.find((c) => c.name === name)?.arms.with || [];
  const passed = all.filter((r) => r.passed).length;
  return { ok: passed > all.length / 2, rate: all.length ? passed / all.length : 0, text: all.length ? `${passed}/${all.length}` : 'not run',
    why: [...new Set(all.flatMap((r) => [r.error, ...(r.graders || []).filter((g) => !g.passed).map((g) => g.name)]).filter(Boolean))] };
};
let bad = 0;
console.log(`\n${'case'.padEnd(20)}${before ? 'released  ' : ''}here`);
for (const name of cases) {
  const now = outcome(here, name), was = before && outcome(before, name);
  const ok = now.ok && !(was && now.rate < was.rate);
  if (!ok) bad++;
  const note = ok ? '' : `${now.ok ? 'WORSE' : 'FAILS'}  ${now.why.join(', ')}`;
  console.log(`${name.padEnd(20)}${was ? was.text.padEnd(10) : ''}${now.text.padEnd(10)}${note}${was?.why.length ? `  (released missed: ${was.why.join(', ')})` : ''}`);
}
console.log(`\n$${((here.costUsd || 0) + (before?.costUsd || 0)).toFixed(2)}. Answers in full: ${copies.here}.html${before ? ` and ${copies.released}.html` : ''}`);
if (bad && runs === '1') console.log('One run can be bad luck: repeat a case that fails with --only=<case> --runs=3 before changing a word.');
process.exit(bad ? 1 : 0);
