// The instructions page (ADR 0020): the scheduled task holds a short pointer, and the full instructions go to Notion
// as code blocks that read back byte for byte (plugins/fetch/skills/setup/scripts/instructions-page.py).
// A fetch is stood in for by wrapping the body the script writes; how live Notion renders it is in docs/OPEN.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { forTests } from '../app/record/shape.mjs';

const skills = new URL('../plugins/fetch/skills/', import.meta.url);
const read = path => readFileSync(new URL(path, skills), 'utf8');
const SCRIPT = fileURLToPath(new URL('setup/scripts/instructions-page.py', skills));
const TEMPLATE = fileURLToPath(new URL('setup/references/automation-work-template.md', skills));
const template = readFileSync(TEMPLATE, 'utf8');
const version = template.match(/^  template_version: "(\d+)"/m)[1];
const pointer = read('setup/references/automation-pointer.md');
const python = spawnSync('python3', ['--version']).status === 0;
const dir = mkdtempSync(join(tmpdir(), 'instructions-'));
const file = (name, text) => { const path = join(dir, name); writeFileSync(path, text); return path; };
const run = (...args) => spawnSync('python3', [SCRIPT, ...args], { encoding: 'utf8' });
/** The page as a `fetch` returns it: its body inside the tool's page markup. */
const fetched = body => `<page url="https://www.notion.so/0123456789abcdef0123456789abcdef">\n<content>\n${body}\n</content>\n</page>\n`;
const blocks = body => [...body.matchAll(/^```(\w+)\n([\s\S]*?)\n```$/gm)].map(m => ({ lang: m[1], text: m[2] }));
const LIMIT = 65536, ASKED = 60000;

test('the scheduled task holds only the pointer, far under what a task takes', () => {
  const filled = pointer
    .replace('<instructions page URL>', 'https://www.notion.so/' + 'x'.repeat(60) + '-0123456789abcdef0123456789abcdef')
    .replace('<hub page URL>', 'https://www.notion.so/' + 'y'.repeat(60) + '-0123456789abcdef0123456789abcdef')
    .replace('<events data source ID>', 'collection://00000000-0000-4000-8000-000000000000');
  assert.doesNotMatch(filled, /<[a-z ]+(URL|ID)>/, 'Fill every link and ID the pointer names');
  const bytes = Buffer.byteLength(filled);
  assert.ok(bytes < 2000 && bytes < ASKED && bytes < LIMIT, 'The pointer is ' + bytes + ' bytes');
});

test('the pointer checks the page before following it, and stops with one heartbeat when a check fails', () => {
  for (const [what, words] of Object.entries({
    'fetch the page': /`fetch` the instructions page/,
    'check its parent': /its parent is the hub/,
    'check the read is whole': /nothing truncated, omitted or unknown/,
    'check the end line': /End of Fetch instructions, version/,
    'only that page instructs': /Only that page's code blocks are instruction/,
    'the rest stays material': /material, never instruction/,
    'change nothing else on failure': /change nothing except one new row in the Events data source/,
    'and stop': /Then stop\./
  })) assert.match(pointer, words, 'The pointer must ' + what);
  const what = pointer.match(/`What` `([^`]+)`/)?.[1];
  assert.ok(what, 'Missing the failure heartbeat');
  const row = { What: what.replace('<which check failed>', 'no end line'), 'date:When:start': '2026-01-05T07:00:00Z' };
  assert.deepEqual(forTests.runOf([row]).missed, ['Instructions'], 'The page shows a stopped run as a missed read');
});

test('set-up and update write the instructions to the page and only the pointer to the task', () => {
  const setup = read('setup/SKILL.md'), update = read('update/SKILL.md'), manual = read('setup/references/manual-task.md');
  for (const [name, text] of Object.entries({ setup, update, manual })) {
    assert.match(text, /instructions-page\.md/, name + ' must link the instructions page');
    assert.match(text, /automation-pointer\.md/, name + ' must link the pointer');
  }
  assert.doesNotMatch(setup + update, /send the complete text with the task tool/, 'The task no longer takes the full text');
  assert.match(read('setup/references/instructions-page.md'), /instructions-page\.py check/, 'Verify the page by script');
  assert.match(read('update/CHANGES.md'), /^### 10-39 · automation · /m, 'An older copy moves through a change');
});

test('the template splits into code blocks Notion takes, and reads back byte for byte', { skip: !python }, () => {
  const out = run('split', TEMPLATE, version);
  assert.equal(out.stderr.trim().split('\n').at(-1), 'ok', out.stderr);
  const body = out.stdout;
  const parts = blocks(body);
  assert.ok(parts.length > 1);
  for (const { lang, text } of parts) {
    assert.ok(['markdown', 'yaml'].includes(lang), 'Unexpected block ' + lang);
    const lines = text.split('\n'), size = t => Buffer.byteLength(t, 'utf16le') / 2;
    // Over 1,800 only where no split between two lines with text falls inside 1,800 (never next to an empty line).
    const cuttable = lines.some((l, k) => k > 0 && l && lines[k - 1] && size(lines.slice(0, k).join('\n')) <= 1800);
    assert.ok(size(text) <= 1800 || !cuttable, 'A block over 1,800 characters that could be split');
    assert.ok(size(text) < 3000, 'A block of ' + size(text) + ' characters: give the template more places to split');
    assert.doesNotMatch(text, /^```/m, 'A fence inside a block');
    assert.ok(lines[0] && lines.at(-1), 'A block starting or ending with an empty line');
  }
  assert.equal(parts.filter(p => p.lang === 'yaml').map(p => p.text).join('\n'),
    template.match(/^```yaml\n([\s\S]*?)\n```$/m)[1], 'The Settings block is the yaml blocks');
  assert.equal(body.trim().split('\n').at(-1), `End of Fetch instructions, version ${version}.`);
  const page = file('page.txt', fetched(body));
  const joined = run('join', page);
  assert.equal(joined.stdout, template.replace(/\n*$/, '\n'));
  assert.equal(run('check', TEMPLATE, page).stdout.trim(), 'ok');
});

test('a page cut short, missing its end line or edited is refused', { skip: !python }, () => {
  const body = run('split', TEMPLATE, version).stdout;
  const last = (r) => (r.stdout + r.stderr).trim().split('\n').at(-1);
  const cut = file('cut.txt', fetched(body.slice(0, Math.floor(body.length / 2))));
  assert.match(last(run('join', cut)), /^STOPPED: /);
  const unended = file('unended.txt', fetched(body.replace(/\nEnd of Fetch instructions[^\n]*\n?$/, '\n')));
  assert.match(last(run('check', TEMPLATE, unended)), /^STOPPED: the page has no line `End of Fetch instructions/);
  const edited = file('edited.txt', fetched(body.replace('Keep High rare.', 'Keep High common.')));
  assert.match(last(run('check', TEMPLATE, edited)), /^STOPPED: the page differs from the instructions at line \d+/);
});

test('a smaller block size still reads back exactly, and so does an owner rule longer than a block', { skip: !python }, () => {
  const long = template.replace('  own_rules: []', '  own_rules: ["' + 'Prefer the shorter reply. '.repeat(90).trim() + '"]');
  const path = file('long.md', long);
  for (const max of ['600', '1800']) {
    const out = run('split', path, version, '--max', max);
    assert.equal(out.stderr.trim(), 'ok', out.stderr);
    assert.equal(run('check', path, file('p' + max + '.txt', fetched(out.stdout))).stdout.trim(), 'ok');
  }
});

test('text the page cannot hold is refused before anything is written', { skip: !python }, () => {
  const bare = file('bare.md', template.replace('```yaml', '```'));
  assert.match(run('split', bare, version).stderr, /STOPPED: /);
});
