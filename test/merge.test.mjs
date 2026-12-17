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
const links = text => text.match(/^  guides:\n((?:    .*\n)+)/m)[1].split('\n').filter(Boolean).map(row => row.trim().split(':')[0]);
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
const guides = ['replies', 'briefs', 'decisions', 'prep', 'impact', 'reading', 'drafts'];

test('a Version 8 task nobody edited ends as the one Fetch ships, guides and all', () => {
  const { last, read, report } = merge({ task: old }, { from: 8 });
  assert.equal(last, 'ok');
  assert.equal(rules(read('task.md')), rules(shipped('automation-work-template.md')));
  assert.deepEqual(links(read('task.md')).sort(), links(shipped('automation-work-template.md')).sort(), 'each link where the run looks for it');
  for (const guide of guides) assert.equal(read(guide + '.md'), shipped(`guides/${guide}.md`));
  assert.deepEqual([report.missed, report.yours], [[], {}]);
  const again = merge(Object.fromEntries(['task', ...guides].map(name => [name, read(name + '.md')])), { from: 13 });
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

// A Version 12 copy: the task and the six guides it links.
const twelve = (() => {
  const { read } = merge({ task: old }, { from: 8, skip: ['13-1', '13-3'] });
  return Object.fromEntries(['task', ...guides.slice(0, 6)].map(name => [name, read(name + '.md')]));
})();

test('the Drafts guide gets its link beside the others, with the rules a person added to it', () => {
  const { last, read } = merge(twelve, { from: 12, skip: ['page-at-9'] });
  assert.equal(last, 'ok');
  assert.deepEqual(links(read('task.md')), [...links(twelve.task), 'drafts']);
  assert.equal(read('drafts.md'), shipped('guides/drafts.md'));
  const own = { ...twelve, task: edit(twelve.task, 'at least `nudge_after` working days (default `2`) ago', 'at least 3 working days ago') };
  const row = merge(own, { from: 12 });
  assert.equal(row.last, 'ok');
  assert.match(row.read('drafts.md'), /^\| `Nudge` \| .*at least 3 working days ago/m, 'a table that moves whole takes their whole row');
  assert.deepEqual(Object.values(row.report.yours).flat().length, 1, 'only their line is theirs');
});

test('a rule that stays in the task never leaves with a passage it was moved into', () => {
  const point = twelve.task.split('\n').find(line => line.startsWith('1. **Check freshness and retire stale drafts:**'));
  const moved = edit(twelve.task, point + '\n', '').replace('4. **Set required fields and log:**', () => point + '\n4. **Set required fields and log:**');
  const { last, read, report } = merge({ ...twelve, task: moved }, { from: 12 });
  assert.equal(last, 'DECIDE 1');
  assert.match(report.conflicts[0].why, /stays in the task/);
  assert.ok(read('task.md').includes(point));
  const marked = merge({ ...twelve, task: moved.replace('1. **Check freshness', '- **Check freshness') }, { from: 12 });
  assert.match(marked.report.conflicts[0].why, /stays in the task/, 'whatever mark it starts with');
});

test('notes in Settings and a row added to the drafts table stay where the person put them', () => {
  const row = '| `Reply` | Someone helped me | `guides.replies` |', last = /^\| `Email` \| `Personal Sheet`.*$/m.exec(twelve.task)[0];
  const noted = edit(edit(twelve.task, '    briefs: "', '  # my notes\n\n    briefs: "'), last, `${last}\n${row}`);
  const { last: end, read } = merge({ ...twelve, task: noted }, { from: 12 });
  assert.equal(end, 'ok');
  assert.match(read('task.md'), /  # my notes\n\n    briefs: /);
  assert.match(read('task.md'), /^    \w+: .*\n    drafts: "<drafts page URL>"\n(?!    )/m, 'the new link comes last');
  assert.ok(read('drafts.md').includes(`${last}\n${row}\n`) && !read('drafts.md').includes('Your rule from the task'));
  assert.ok(!read('task.md').includes(row));
});

test('a rule for drafts the person took out stays out of the guide it moves to', () => {
  for (const start of ['| `Email` |', '- **Prepare only what helps']) {
    const line = twelve.task.split('\n').find(l => l.startsWith(start));
    assert.ok(line, start);
    const { last, read, report } = merge({ ...twelve, task: edit(twelve.task, line + '\n', '') }, { from: 12 });
    assert.equal(last, 'ok', start);
    assert.equal(read('drafts.md'), edit(shipped('guides/drafts.md'), line + '\n', ''));
    assert.ok(!read('task.md').includes(line));
    assert.match(JSON.stringify(report.moved), /Left out of drafts\.md, as in this copy/, 'and it is told');
  }
});

test('a copy saved with other line ends, or a space after a fence, merges the same', () => {
  const plain = merge(twelve, { from: 12 }).read('task.md');
  assert.equal(merge({ ...twelve, task: twelve.task.replaceAll('\n', '\r\n') }, { from: 12 }).read('task.md'), plain);
  assert.equal(merge({ ...twelve, task: edit(twelve.task, '```yaml\n', '```yaml  \n') }, { from: 12 }).read('task.md'), plain);
});

test('a guide the task does not link yet stops the merge instead of losing its link', () => {
  assert.match(merge({ ...twelve, drafts: shipped('guides/drafts.md') }, { from: 12 }).stopped, /no link for drafts yet/);
  assert.match(merge({ ...twelve, drafts: shipped('guides/drafts.md') }, { from: 12, skip: ['13-1'] }).stopped, /no link for drafts yet/);
});

test('wrong input stops before anything is written', () => {
  assert.match(merge({ task: old }, {}).stopped, /^STOPPED: .*from/);
  assert.match(merge({ task: old }, { from: 8, skip: ['99-1'] }).stopped, /no such change/);
  assert.match(merge({ task: old }, { from: 8, text: { '10-14/1': 'words' } }).stopped, /no conflict left/);
  assert.match(merge({ task: old }, []).stopped, /^STOPPED: /);
  assert.match(merge({ replies: 'x' }, { from: 8 }).stopped, /no task\.md/);
});
