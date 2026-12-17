// The script that brings an old copy up to date (plugins/fetch/skills/update/scripts/merge.py). A real Version 8 task
// has to end as today's, with every sentence a person wrote still there, and anything in doubt has to be asked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const skills = fileURLToPath(new URL('../plugins/fetch/skills/', import.meta.url));
const refs = join(skills, 'setup/references');
const dir = mkdtempSync(join(tmpdir(), 'merge-'));
test.after(() => rmSync(dir, { recursive: true, force: true }));
const old = readFileSync(new URL('./fixtures/task-v8.md', import.meta.url), 'utf8');
const shipped = name => readFileSync(join(refs, name), 'utf8');
const rules = text => text.replace(/^```yaml\n[\s\S]*?^```$/m, '');

let n = 0;
function merge(texts, decisions) {
  const at = join(dir, String(n++)), read = name => readFileSync(join(at, 'out', name), 'utf8');
  mkdirSync(join(at, 'in'), { recursive: true });
  for (const [name, text] of Object.entries(texts)) writeFileSync(join(at, 'in', name + '.md'), text);
  writeFileSync(join(at, 'decisions.json'), JSON.stringify(decisions));
  const run = spawnSync('python3', [join(skills, 'update/scripts/merge.py'), join(at, 'in'), join(at, 'decisions.json'), join(at, 'out')], { encoding: 'utf8' });
  if (run.status) return { stopped: run.stderr };
  return { last: run.stdout.trim().split('\n').at(-1), read, report: JSON.parse(read('report.json')) };
}
/** A copy with one passage changed by its owner. */
const edit = (text, from, to) => { assert.equal(text.split(from).length, 2, from); return text.replace(from, () => to); };
const guides = ['replies', 'briefs', 'decisions', 'prep', 'impact', 'reading'];

test('a Version 8 task nobody edited ends as the one Fetch ships, guides and all', () => {
  const { last, read, report } = merge({ task: old }, { from: 8 });
  assert.equal(last, 'ok');
  assert.equal(rules(read('task.md')), rules(shipped('automation-work-template.md')));
  for (const guide of guides) assert.equal(read(guide + '.md'), shipped(`guides/${guide}.md`));
  assert.deepEqual([report.missed, report.yours], [[], {}]);
  const again = merge(Object.fromEntries(['task', ...guides].map(name => [name, read(name + '.md')])), { from: 12 });
  assert.deepEqual([again.last, again.read('task.md')], ['ok', read('task.md')], 'a second run changes nothing');
});

test('sentences a person added are proposed in the new wording, and kept once approved', () => {
  const mine = { task: edit(edit(old, 'or proposed slot; bare URLs only. |', 'or proposed slot; bare URLs only. Sign with my first name. |'),
    '(such as `only_my_channels`) counts toward no channel.', '(such as `only_my_channels`) counts toward no channel. Leave out the stand-up thread.')
    .replace('- **Keep slipped dates visible.**', '- **Name the customer.** Put the company first.\n- **Keep slipped dates visible.**') };
  const first = merge(mine, { from: 8 });
  assert.match(first.last, /^DECIDE \d/);
  assert.ok(first.report.conflicts.every(c => c.blend?.includes('Leave out the stand-up thread.') && c['skipping it also skips'].includes('11-1')));
  const text = Object.fromEntries(first.report.conflicts.map(c => [`${c.id}/${c.pair}`, c.blend]));
  const { last, read, report } = merge(mine, { from: 8, text });
  assert.equal(last, 'ok');
  assert.match(read('replies.md'), /## Your rule from the task\n\nReply: Sign with my first name\.\n$/);
  assert.equal(read('task.md').split('Leave out the stand-up thread.').length, 2);
  assert.deepEqual(report.yours.replies, ['Reply: Sign with my first name.']);
  assert.ok(report.yours.task.some(line => line.startsWith('- **Name the customer.**')), 'a rule that clashes with nothing is still named');
});

test('a rule that says something else is asked about with both wordings, never blended or dropped', () => {
  const { last, read, report } = merge({ task: edit(old, 'bare URLs only. | `now + 24h` |', 'bare URLs only. | `now + 72h` |') }, { from: 8 });
  const [c] = report.conflicts;
  assert.match(last, /^DECIDE 1$/);
  assert.match(c.theirs, /`now \+ 72h`/);
  assert.equal(c.blend, null);
  assert.match(read('task.md'), /`now \+ 72h`/, 'their copy keeps it until they decide');
});

test('a refused change takes along all that needs it, and nothing else', () => {
  const { last, report } = merge({ task: old }, { from: 8, skip: ['10-25'] });
  assert.equal(last, 'ok');
  assert.equal(report['left out']['10-25'], 'skipped');
  assert.match(report['left out']['11-1'], /^needs /);
  assert.equal(report['left out']['12-3'], 'needs 11-1');
  assert.equal(report.taken['10-14'], 'clean');
});

test('an earlier change that never reached a copy is named, not slipped in', () => {
  const { report, read } = merge({ task: old }, { from: 10 }); // it says Version 10, its text is still Version 8
  assert.ok(report.missed.includes('10-13') && report.missed.includes('10-14'));
  assert.doesNotMatch(read('task.md'), /settings_page_url/, 'what builds on it waits');
  assert.equal(merge({ task: old }, { from: 10, also: report.missed }).report.taken['10-14'], 'clean');
});

test('wrong input stops before anything is written', () => {
  assert.match(merge({ task: old }, {}).stopped, /^STOPPED: .*from/);
  assert.match(merge({ task: old }, { from: 8, skip: ['99-1'] }).stopped, /no such change/);
  assert.match(merge({ task: old }, { from: 8, text: { '10-14/1': 'words' } }).stopped, /no conflict left/);
  assert.match(merge({ replies: 'x' }, { from: 8 }).stopped, /no task\.md/);
});
