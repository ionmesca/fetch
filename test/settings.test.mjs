// The Settings block (app/record/settings.mjs): read from the hub's markdown, each edit the Settings view makes worked
// out as text that keeps the block's comments and layout, and the exact old → new text written to the hub.
//   node --test test/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { apply, blockOf, editsOf, holds, hoursOf, hoursText, inverse, read } from '../app/record/settings.mjs';
import { notesFrom, readsOf, settingsHTML } from '../app/settings-view.mjs';
import { hubOf } from '../host/fixtures.mjs';

const TEMPLATE = readFileSync(new URL('../plugins/fetch/skills/setup/references/automation-work-template.md', import.meta.url), 'utf8');
const HUB = hubOf();
const block = (md) => blockOf(md).text;
/** Applies `op` to the hub's markdown the way the hub save does: the edit's text replaced once in the page. */
function written(md, op) {
  const before = block(md), out = apply(before, op);
  assert.ok(out.text, `apply gave ${JSON.stringify(out)}`);
  let page = md;
  for (const e of editsOf(md, before, out.text)) {
    assert.equal(page.split(e.old_str).length - 1, 1, `old_str once: ${e.old_str}`);
    page = page.replace(e.old_str, () => e.new_str);
  }
  return page;
}
const lines = (s) => s.split('\n');
/** The lines of `a` missing from `b` and the lines of `b` missing from `a`. */
const diff = (a, b) => [lines(a).filter((l) => !lines(b).includes(l)), lines(b).filter((l) => !lines(a).includes(l))];

test('the template’s Settings block reads', () => {
  const d = read(block(TEMPLATE));
  assert.ok(d.person && d.notion && d.sources && d.options, Object.keys(d).join());
  assert.equal(typeof d.options.prepare_drafts, 'boolean');
  assert.ok(Array.isArray(d.areas));
});

test('the made-up hub reads', () => {
  const d = read(block(HUB.md));
  assert.equal(d.person.name, 'Robin Example');
  assert.equal(d.person.working_hours, '09:00-18:00');
  assert.equal(d.sources.slack.enabled, true);
  assert.deepEqual(d.sources.slack.channels, ['#kit-crew (C0123ABCD)', '#site-relaunch (C0456EFGH)', '#charts-squad (C0789IJKL)']);
  assert.deepEqual(d.sources.slack.maybe_channels, ['#faq-crew (C0000MNOP)']);
  assert.deepEqual(d.sources.slack.review_channels, []);
  assert.equal(d.options.nudge_after_working_days, 2);
  assert.deepEqual(d.options.own_rules, ['Asks in #faq-crew start as Maybe unless they name Robin.']);
  assert.equal(d.areas[0].name, 'Design system');
  assert.equal(d.types.at(-1), 'Automation');
  assert.equal(d.projects[0].kind, 'Epic');
  assert.equal(d.sources.other[0].read, 'Read comments since `since`.');
});

test('blockOf: the block under the Settings heading, else the YAML block with person and notion', () => {
  assert.equal(blockOf('# Hi\nno block'), null);
  assert.equal(block('## Settings\n```yaml\na: 1\n```\n'), 'a: 1\n');
  assert.equal(block('## Notes\n```\nx: 1\n```\n```yaml\nperson:\n  name: "A"\nnotion:\n  x: 1\n```\n'), 'person:\n  name: "A"\nnotion:\n  x: 1\n');
  // a block under a later heading is not the Settings heading's
  assert.equal(blockOf('## Settings\nSoon.\n## Other\n```yaml\na: 1\n```\n'), null);
});

test('a block that does not parse says where', () => {
  assert.throws(() => read('person:\n  name: "open\n'), /Settings/);
  assert.throws(() => read('person:\n   name: "A"\n  role: "B"\n'), /Settings/);
});

test('an option set: one line changes, its comment stays where it was', () => {
  const md = written(HUB.md, { kind: 'set', path: ['options', 'nudge_after_working_days'], value: 3 });
  const [gone, came] = diff(HUB.md, md);
  assert.deepEqual(gone, ['  nudge_after_working_days: 2']);
  assert.deepEqual(came, ['  nudge_after_working_days: 3']);
  const tone = written(HUB.md, { kind: 'set', path: ['options', 'draft_tone'], value: 'warm "and" plain' });
  const line = lines(tone).find((l) => l.includes('draft_tone'));
  assert.equal(line.indexOf('#'), lines(HUB.md).find((l) => l.includes('draft_tone')).indexOf('#'));
  assert.equal(read(block(tone)).options.draft_tone, 'warm "and" plain');
  // a value too long for the comment's column pushes the comment along by one space, never into it
  const long = written(HUB.md, { kind: 'set', path: ['options', 'draft_tone'], value: 'warm, plain and short, with a greeting' });
  assert.match(lines(long).find((l) => l.includes('draft_tone')), /greeting" # Optional/);
});

test('a switch: sources.<tool>.enabled and a boolean option', () => {
  const md = written(HUB.md, { kind: 'set', path: ['sources', 'github', 'enabled'], value: true });
  assert.equal(read(block(md)).sources.github.enabled, true);
  assert.equal(read(block(md)).sources.work_gmail.enabled, false);
  assert.match(md, /github:\n {4}enabled: true\n/);
  const off = written(HUB.md, { kind: 'set', path: ['options', 'prepare_drafts'], value: false });
  assert.match(off, /prepare_drafts: false {17}# Set false only/);
});

test('working hours: written as Settings writes them', () => {
  assert.deepEqual(hoursOf('09:00-18:00'), { start: 540, end: 1080 });
  assert.deepEqual(hoursOf('7:30 – 16:00'), { start: 450, end: 960 });
  assert.equal(hoursOf('18:00-09:00'), null);
  assert.equal(hoursOf('soon'), null);
  assert.equal(hoursText({ start: 450, end: 960 }), '07:30-16:00');
  const md = written(HUB.md, { kind: 'set', path: ['person', 'working_hours'], value: '07:30-16:00' });
  assert.match(md, /working_hours: "07:30-16:00" {10}# Monday to Friday/);
});

test('own rules: added, changed and removed, each keeping the rest', () => {
  const path = ['options', 'own_rules'];
  const added = written(HUB.md, { kind: 'item', path, match: null, to: 'Reviews from the brand team are High impact.' });
  assert.deepEqual(read(block(added)).options.own_rules, ['Asks in #faq-crew start as Maybe unless they name Robin.', 'Reviews from the brand team are High impact.']);
  assert.deepEqual(diff(HUB.md, added)[0], []);
  const changed = written(added, { kind: 'item', path, match: 'Reviews from the brand team are High impact.', to: 'Brand reviews are High impact.' });
  assert.deepEqual(read(block(changed)).options.own_rules.at(-1), 'Brand reviews are High impact.');
  const one = written(changed, { kind: 'item', path, match: 'Asks in #faq-crew start as Maybe unless they name Robin.', to: null });
  assert.deepEqual(read(block(one)).options.own_rules, ['Brand reviews are High impact.']);
  const none = written(one, { kind: 'item', path, match: 'Brand reviews are High impact.', to: null });
  assert.deepEqual(read(block(none)).options.own_rules ?? [], []);
  // the comment on own_rules and the next group stay as they were
  assert.match(none, /own_rules:.*# Optional: standing rules/);
  assert.match(none, /\n\nsetup: /);
  // and back from nothing
  const again = written(none, { kind: 'item', path, match: null, to: 'A rule.' });
  assert.deepEqual(read(block(again)).options.own_rules, ['A rule.']);
});

test('a list written flow-style ([]) takes an item and goes back', () => {
  const md = '## Settings\n```yaml\noptions:\n  own_rules: []   # Optional\n  x: 1\n```\n';
  const one = written(md, { kind: 'item', path: ['options', 'own_rules'], match: null, to: 'R' });
  assert.deepEqual(read(block(one)).options, { own_rules: ['R'], x: 1 });
  assert.match(one, /# Optional/);
  const back = written(one, { kind: 'item', path: ['options', 'own_rules'], match: 'R', to: null });
  assert.deepEqual(read(block(back)).options.own_rules ?? [], []);
  assert.equal(read(block(back)).options.x, 1);
});

test('a key the block lacks is added in its group', () => {
  const md = '## Settings\n```yaml\noptions:\n  prepare_drafts: true\nsetup:\n  model: "M"\n```\n';
  const out = written(md, { kind: 'set', path: ['options', 'open_todo_target'], value: 20 });
  assert.deepEqual(read(block(out)), { options: { prepare_drafts: true, open_todo_target: 20 }, setup: { model: 'M' } });
});

test('holds, moot and inverse: a value to hold, never a step to repeat', () => {
  const t = block(HUB.md), op = { kind: 'set', path: ['options', 'nudge_after_working_days'], value: 3 };
  assert.equal(holds(t, op), false);
  const after = apply(t, op).text;
  assert.equal(holds(after, op), true);
  assert.equal(apply(after, op).text, after);
  assert.equal(apply(after, inverse(t, op)).text, t);
  const path = ['options', 'own_rules'], add = { kind: 'item', path, match: null, to: 'New rule.' };
  const added = apply(t, add).text;
  assert.equal(holds(added, add), true, 'a rule already there is held, not added twice');
  assert.equal(apply(added, inverse(t, add)).text, t);
  const gone = { kind: 'item', path, match: 'Not a rule here.', to: 'X' };
  assert.ok(apply(t, gone).moot, 'changing a rule that is gone is moot');
});

test('editsOf: the old text is found once, even where a line repeats', () => {
  const md = '## Settings\n```yaml\nsources:\n  a:\n    enabled: false\n  b:\n    enabled: false\n```\n';
  const before = block(md), after = apply(before, { kind: 'set', path: ['sources', 'b', 'enabled'], value: true }).text;
  const [e] = editsOf(md, before, after);
  assert.equal(md.split(e.old_str).length - 1, 1);
  assert.match(e.old_str, /b:/);
  assert.deepEqual(read(blockOf(md.replace(e.old_str, e.new_str)).text).sources, { a: { enabled: false }, b: { enabled: true } });
});

test('every editable field round-trips on the template’s own block', () => {
  const md = `## Settings\n\`\`\`yaml\n${block(TEMPLATE)}\`\`\`\n`;
  const ops = [
    { kind: 'set', path: ['person', 'working_hours'], value: '08:00-17:00' },
    { kind: 'set', path: ['options', 'prepare_drafts'], value: false },
    { kind: 'set', path: ['options', 'draft_tone'], value: 'brief' },
    { kind: 'set', path: ['options', 'nudge_after_working_days'], value: 4 },
    { kind: 'set', path: ['options', 'prep_lookahead_working_days'], value: 1 },
    { kind: 'set', path: ['options', 'log_own_work'], value: false },
    { kind: 'set', path: ['options', 'open_todo_target'], value: 30 },
    { kind: 'set', path: ['sources', 'slack', 'enabled'], value: true },
    { kind: 'set', path: ['sources', 'ashby', 'enabled'], value: true },
    { kind: 'set', path: ['sources', 'hibob', 'enabled'], value: true },
    { kind: 'set', path: ['sources', 'hubspot', 'enabled'], value: true },
    { kind: 'item', path: ['options', 'own_rules'], match: null, to: 'One more rule.' },
  ];
  for (const op of ops) {
    const out = written(md, op), [gone, came] = diff(md, out);
    assert.ok(gone.length <= 1 && came.length <= 2, `${op.path.join('.')}: ${JSON.stringify({ gone, came })}`);
    assert.ok(holds(block(out), op), op.path.join('.'));
    assert.equal(written(out, inverse(block(md), op)), md, `${op.path.join('.')} undone`);
  }
});

test('another connected tool switched off and on: only its own enabled line, Undo puts back every byte', () => {
  const path = ['sources', 'other'], t = block(HUB.md);
  // an entry written before it could be switched off has no `enabled`: it is on, and switching it off adds one line
  assert.equal(read(t).sources.other[0].enabled, undefined);
  const off = { kind: 'item', path, match: 'Figma', patch: { enabled: false } };
  const md = written(HUB.md, off), [gone, came] = diff(HUB.md, md);
  assert.deepEqual([gone, came], [[], ['      enabled: false']]);
  assert.match(md, /- name: "Figma"\n {6}enabled: false\n {6}kind: "notes"\n/);
  assert.equal(read(block(md)).sources.other[1].enabled, true, 'the other entry is untouched');
  assert.ok(holds(block(md), off));
  assert.equal(written(md, inverse(t, off)), HUB.md, 'Undo takes the line away again');
  // an entry set up with `enabled: true`: that line alone changes, its comment kept in its column
  const off2 = { kind: 'item', path, match: 'Hiring board', patch: { enabled: false } };
  const md2 = written(HUB.md, off2), [gone2, came2] = diff(HUB.md, md2);
  assert.deepEqual(gone2, ['      enabled: true                     # Written by set-up; false switches it off']);
  assert.deepEqual(came2, ['      enabled: false                    # Written by set-up; false switches it off']);
  assert.equal(written(md2, inverse(t, off2)), HUB.md);
  // the long scope and read text are never rewritten
  for (const x of read(t).sources.other) { assert.ok(md.includes(x.scope) && md2.includes(x.scope)); assert.ok(md.includes(x.read)); }
  // a tool that is gone, or renamed in Notion meanwhile, is moot, never added
  assert.ok(apply(t, { kind: 'item', path, match: 'Gone', patch: { enabled: false } }).moot);
});

test('the Sources group draws every tool alike: a name, one short line, a switch', () => {
  const data = read(block(HUB.md)), icon = () => '';
  const html = settingsHTML({ phase: 'ready', hub: { url: 'https://example.com', data }, saves: {}, open: {}, edit: null }, { icon, folder: icon, typeMark: icon });
  const sources = /<section[^>]*set-h-sources[\s\S]*?<\/section>/.exec(html)[0];
  const rowOf = (id) => new RegExp(`<div class="sg-r" data-row="${id}">[\\s\\S]*?</ui-switch></div></div>`).exec(sources)?.[0] || '';
  const figma = rowOf('other-Figma'), board = rowOf('other-Hiring board');
  assert.ok(figma && board, 'each other tool is a row with a switch');
  const words = sources.replace(/<[^>]*>/g, ' '), otherWords = (figma + board).replace(/<[^>]*>/g, ' ');
  assert.doesNotMatch(words, /Always read/);
  assert.doesNotMatch(otherWords, /\bother\b|tickets|·/, 'no kind is shown');
  assert.match(figma, /data-set-switch="sources\.other\.enabled" data-set-match="Figma"[^>]*default-checked/, 'no enabled means on');
  for (const r of [figma, board]) assert.doesNotMatch(r, /sg-what/, 'another tool shows no line of its own');
  const off = structuredClone(data); off.sources.other[1].enabled = false;
  const html2 = settingsHTML({ phase: 'ready', hub: { url: 'https://example.com', data: off }, saves: {}, open: {}, edit: null }, { icon, folder: icon, typeMark: icon });
  assert.doesNotMatch(/data-set-match="Hiring board"[^>]*>/.exec(html2)[0], /default-checked/);
  assert.match(sources, /data-row="src-transcripts"[\s\S]*?title="Notion AI meeting notes"/);
});

test('meeting notes say where they come from in words', () => {
  assert.equal(notesFrom('notion_ai_meeting_notes'), 'Notion AI meeting notes');
  assert.equal(notesFrom('notion_database'), 'A Notion database');
  assert.equal(notesFrom('google_drive'), 'Google Drive');
  assert.equal(notesFrom('a_new_kind'), 'a new kind');
  assert.equal(notesFrom('none'), '');
});

test('Ashby, HiBob and HubSpot: the template writes each off, with its parts on', () => {
  const src = read(block(TEMPLATE)).sources;
  assert.deepEqual(src.ashby, { enabled: false });
  assert.deepEqual(src.hibob, { enabled: false, tasks: true, leadership: true, leadership_titles: ['CEO', 'CTO', 'VP of'] });
  assert.deepEqual(src.hubspot, { enabled: false, deals: true });
});

test('Ashby, HiBob and HubSpot each say in a few words what is read, by the parts that are on', () => {
  assert.equal(readsOf('ashby', { enabled: true }), 'Your pending tasks');
  assert.equal(readsOf('hibob', { enabled: true, tasks: true, leadership: true }), 'Your tasks · leadership names');
  assert.equal(readsOf('hibob', { enabled: true, tasks: true, leadership: false }), 'Your tasks');
  assert.equal(readsOf('hibob', { enabled: true, tasks: false, leadership: true }), 'Leadership names');
  assert.equal(readsOf('hibob', { enabled: true }), 'Your tasks · leadership names', 'a part with no value is on');
  assert.equal(readsOf('hubspot', { enabled: true, deals: true }), 'Your tasks · deals you own');
  assert.equal(readsOf('hubspot', { enabled: true, deals: false }), 'Your tasks');
  assert.equal(readsOf('linear', { team_keys: ['PUP'] }), 'PUP', 'the other built-ins read as before');
});

test('Ashby, HiBob and HubSpot rows: a switch once set-up wrote the group, else Set it up first', () => {
  const icon = () => '', html = (data) => settingsHTML({ phase: 'ready', hub: { url: 'https://example.com', data }, saves: {}, open: { people: true }, edit: null }, { icon, folder: icon, typeMark: icon });
  const rowOf = (h, id) => new RegExp(`<div class="sg-r" data-row="${id}">[\\s\\S]*?</ui-switch></div></div>`).exec(h)?.[0] || '';
  const data = read(block(HUB.md)), page = html(data);
  const ashby = rowOf(page, 'src-ashby'), hibob = rowOf(page, 'src-hibob'), hubspot = rowOf(page, 'src-hubspot');
  assert.match(ashby, /title="Your pending tasks"/);
  assert.match(ashby, /data-set-switch="sources\.ashby\.enabled"[^>]*default-checked/, 'on, as the hub says');
  assert.doesNotMatch(ashby, /disabled|Set it up first/);
  assert.match(hibob, /title="Your tasks · leadership names"/);
  // the hub has no hubspot group: shown all the same, and it cannot be turned on before set-up writes it
  assert.match(hubspot, /title="Your tasks · deals you own"/);
  assert.match(hubspot, /Set it up first with <code>\/fetch:setup<\/code>/);
  assert.match(hubspot, /data-set-switch="sources\.hubspot\.enabled"[^>]*disabled/);
  assert.doesNotMatch(hubspot, /default-checked/);
  // written but off: it can be turned on; HiBob with both parts off has nothing to read
  const off = structuredClone(data); off.sources.ashby.enabled = false; off.sources.hibob = { enabled: false, tasks: false, leadership: false };
  const page2 = html(off);
  assert.doesNotMatch(rowOf(page2, 'src-ashby'), /disabled|default-checked/);
  assert.match(rowOf(page2, 'src-hibob'), /Set it up first[\s\S]*disabled/);
  // Key people says HiBob's leadership counts too, while it is read
  assert.match(page, /Plus HiBob’s leadership \(CEO, CTO, VP of\), read on every run\./);
  assert.doesNotMatch(page2, /Plus HiBob/);
});

test('Ashby switched on and back: one line in the hub, Undo puts back every byte; a group the hub lacks is moot', () => {
  const t = block(HUB.md), off = { kind: 'set', path: ['sources', 'ashby', 'enabled'], value: false };
  const md = written(HUB.md, off), [gone, came] = diff(HUB.md, md);
  assert.deepEqual([gone, came], [['    enabled: true                       # Robin\'s own pending Ashby tasks'], ['    enabled: false                      # Robin\'s own pending Ashby tasks']]);
  assert.equal(written(md, inverse(t, off)), HUB.md);
  assert.ok(apply(t, { kind: 'set', path: ['sources', 'hubspot', 'enabled'], value: true }).moot, 'never written before set-up');
});
