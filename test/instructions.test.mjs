// Exercise the instructions we ship against the code that consumes their output.
// Judgement calls and the actual installed commands are covered in docs/instruction-checks.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { movedOf } from '../app/progress.mjs';
import { draftNames, routeOf } from '../app/record/send.mjs';
import { forTests } from '../app/record/shape.mjs';

const skills = new URL('../plugins/fetch/skills/', import.meta.url);
const read = path => readFileSync(new URL(path, skills), 'utf8');
const withoutCode = text => text.replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, '');
const template = read('setup/references/automation-work-template.md');
const snippetsOf = text => [...text.matchAll(/`([^`\n]+)`/g)].map(m => m[1]);
const snippets = snippetsOf(template);

test('both skills declare their commands and link to guides in the plugin', () => {
  const seen = new Set();
  function visit(file) {
    if (seen.has(file.href)) return;
    seen.add(file.href);
    const text = withoutCode(readFileSync(file, 'utf8'));
    for (const [, path] of text.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
      if (!path.endsWith('.md') || /^[a-z]+:/i.test(path)) continue;
      const link = new URL(path, file);
      assert.ok(link.href.startsWith(skills.href) && statSync(link, { throwIfNoEntry: false })?.isFile(),
        `Check the packaged link from ${file.pathname.split('/skills/').at(-1)} to ${path}`);
      visit(link);
    }
  }
  for (const name of ['setup', 'update']) {
    const file = new URL(name + '/SKILL.md', skills);
    const header = read(file).match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] || '';
    assert.match(header, /^description:[ \t]+\S/m);
    assert.match(header, new RegExp('^name: ' + name + '$', 'm'));
    assert.doesNotMatch(header, /^disable-model-invocation:\s*true\b/m);
    visit(file);
  }
});

test('the task keeps the settings that locate an existing copy and resume updates', () => {
  const settings = template.match(/^```yaml\n([\s\S]*?)^```/m)?.[1];
  assert.ok(settings, 'Missing the Settings block');
  for (const [group, keys] of Object.entries({
    person: ['name', 'timezone'],
    notion: ['hub_page_url', 'todos_ds_id', 'prepared_ds_id', 'sessions_ds_id', 'events_ds_id', 'meetings_ds_id', 'rollup_ds_id'],
    setup: ['task_id', 'task_name', 'template_version', 'skipped', 'page_url']
  })) {
    const block = settings.split(new RegExp('^' + group + ':.*$', 'm'))[1]?.split(/^\w/m)[0] || '';
    for (const key of keys) assert.match(block, new RegExp('^  ' + key + ':', 'm'), 'Missing ' + group + '.' + key);
  }
});

test('the task reads every state a prepared message can be in', () => {
  const prepared = read('setup/references/notion-schema.md').split(/^## \d+\. Prepared$/m)[1]?.split(/^## /m)[0];
  const states = [...(prepared?.match(/^\| `State` \| Select \| ([^|]+)\|/m)?.[1] || '').split('. ')[0].matchAll(/`([^`]+)`/g)].map(m => m[1]);
  assert.ok(states.includes('Ready') && states.includes('Sending'), 'Check the Prepared.State options in the schema');
  const line = template.match(/^3\. From `Prepared`, read .*$/m)?.[0] || '';
  for (const state of states.filter(s => s !== 'Expired')) assert.match(line, new RegExp('`(?:State = )?' + state + '`'), 'Step 1 never reads ' + state);
});

test('the Drafts guide explains how to prepare each kind the Notion schema offers', () => {
  const schema = read('setup/references/notion-schema.md');
  const prepared = schema.split(/^## \d+\. Prepared$/m)[1]?.split(/^## /m)[0];
  const kinds = prepared?.match(/^\| `Kind` \| Select \| ([^|]+)\|/m)?.[1];
  assert.ok(kinds, 'Check the Prepared.Kind options in the schema');
  const options = [...kinds.matchAll(/`([^`]+)`/g)].map(m => m[1]);
  assert.ok(options.length, 'Expected draft kinds in the schema');
  const guides = read('setup/references/guides/drafts.md').split('\n').filter(line => line.startsWith('|'));
  for (const kind of options) {
    const row = guides.find(line => line.split('|')[1].trim() === '`' + kind + '`');
    assert.ok(row?.split('|')[3]?.trim(), 'Missing draft guidance for ' + kind);
  }
});

test('the page can read a failed run in the format the task is told to write', () => {
  const format = snippets.find(s => s.includes('<errors>') && s.includes('<coverage>'));
  assert.ok(format, 'Missing the run summary format');
  const what = format.replace('<errors>', '1').replace('<coverage>', 'slack 2/3 channels').replace(/<\w+>/g, '0');
  const missed = What => forTests.runOf([{ What, 'date:When:start': '2026-01-05T07:00:00Z' }]).missed;
  const healthy = snippets.find(s => s.startsWith('+') && /0 source errors · guides [\w, ]+ · read:/.test(s));
  assert.ok(healthy, 'Missing the successful run example');
  assert.deepEqual(missed(healthy), []);
  assert.deepEqual(forTests.runOf([{ What: healthy, 'date:When:start': '2026-01-05T07:00:00Z' }]).read, ['Slack', 'Calendar', 'Linear', 'Notes'], 'a guide is no source');
  assert.deepEqual(missed(what), ['A source'], 'A partial read would look complete');
  const suffix = snippets.find(s => s.trim() === '; errors:');
  assert.ok(suffix, 'Missing the separator before source failures');
  const failures = snippets.find(s => /^slack [^;]+; calendar \(/i.test(s));
  assert.ok(failures, 'Missing the example with two source failures');
  assert.deepEqual(missed(what + suffix + failures), ['Slack', 'Calendar']);
});

test('the page accepts the Slack and Gmail draft formats taught to the task', () => {
  const publish = read('setup/references/publish-page.md');
  const replySnippets = snippetsOf(read('setup/references/guides/replies.md'));
  for (const [via, values] of Object.entries({
    slack: { conversation: 'CEXAMPLE01', kind: 'public', mode: 'thread', root: '1700000000.000100' },
    gmail: { mode: 'reply', to: ['a@example.com'], cc: ['b@example.org'], subject: 'Review', message: '18c0ffee12345678', thread: '18c0ffee00000001' }
  })) {
    for (const tool of draftNames(via)) assert.ok(publish.includes('`' + tool + '`'), 'Missing draft tool ' + tool);
    const example = replySnippets.find(s => s.startsWith('{') && new RegExp('"via"\\s*:\\s*"' + via + '"').test(s));
    assert.ok(example, 'Missing Send to example for ' + via);
    const data = JSON.parse(example);
    for (const [key, value] of Object.entries(values)) {
      assert.ok(Object.hasOwn(data, key), 'Missing ' + via + '.' + key);
      assert.equal(Array.isArray(data[key]), Array.isArray(value), 'Wrong format for ' + via + '.' + key);
      if (key === 'kind' || key === 'mode') assert.ok(data[key].split('|').includes(value), 'Unsupported ' + via + '.' + key);
      data[key] = value;
    }
    const result = routeOf(JSON.stringify(data), 'Reply');
    assert.equal(result.route?.via, via, result.refused);
  }
});

test('the progress view can read the evidence format the task writes', () => {
  const impactSnippets = snippetsOf(read('setup/references/guides/impact.md'));
  const pattern = impactSnippets.find(s => s.startsWith('Moved: ') && s.includes('<headline>'));
  assert.ok(pattern, 'Missing the Moved line format');
  const line = pattern.replace('<headline>', 'Sam finished the report.').replace('<person>', 'Sam')
    .replace('<YYYY-MM-DD>', '2026-01-05').replace('<their words>', 'I finished it.')
    .replace('<link>', 'https://example.com/report');
  assert.equal(movedOf(line, ['Sam'])?.quote, 'I finished it.');
});

test('each update has a unique ID and depends only on existing earlier changes', () => {
  // Before/After blocks quote instructions, not release metadata. Versions can be drafted out of order.
  const history = withoutCode(read('update/CHANGES.md'));
  const entries = new Map();
  let version, current;
  for (const line of history.split('\n')) {
    const section = /^## Version (\d+)\b/.exec(line);
    if (section) { version = section[1]; current = null; }
    const entry = /^### ((\d+)-\d+)\s/.exec(line);
    if (entry) {
      current = entry[1];
      assert.equal(entry[2], version, 'Wrong version for ' + current);
      assert.ok(!entries.has(current), 'Duplicate update ' + current);
      entries.set(current, []);
    }
    if (line.startsWith('**Needs:**')) {
      assert.ok(current, 'Prerequisites without a change');
      entries.get(current).push(...line.slice('**Needs:**'.length).trim().split(/\s*,\s*/));
    }
  }
  assert.ok(entries.size, 'Missing update entries');
  for (const [id, needs] of entries) {
    const [v, n] = id.split('-').map(Number);
    for (const prerequisite of needs) {
      assert.ok(entries.has(prerequisite), id + ' needs missing update ' + prerequisite);
      const [pv, pn] = prerequisite.split('-').map(Number);
      assert.ok(pv < v || (pv === v && pn < n), id + ' needs a change that cannot have run yet: ' + prerequisite);
    }
  }
});
