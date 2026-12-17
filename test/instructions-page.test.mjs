// Adapted from @bbinoy's PR #35. Simulate fetch wrappers, never use a real record.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const skills = new URL('../plugins/fetch/skills/', import.meta.url);
const read = path => readFileSync(new URL(path, skills), 'utf8');
const SCRIPT = fileURLToPath(new URL('setup/scripts/instructions-page.py', skills));
const TEMPLATE = fileURLToPath(new URL('setup/references/automation-work-template.md', skills));
const template = readFileSync(TEMPLATE, 'utf8');
const version = template.match(/^  template_version: "(\d+)"/m)[1];

const MOVE = fileURLToPath(new URL('setup/scripts/move-settings.py', skills));
const dir = mkdtempSync(join(tmpdir(), 'instructions-'));
test.after(() => rmSync(dir, { recursive: true, force: true }));
const file = (name, text) => { const path = join(dir, name); writeFileSync(path, text); return path; };
const run = (...args) => spawnSync('python3', [SCRIPT, ...args], { encoding: 'utf8' });
/** The page as a `fetch` returns it: its body inside the tool's page markup. */
const fetched = body => `<page url="https://www.notion.so/0123456789abcdef0123456789abcdef">\n<content>\n${body}\n</content>\n</page>\n`;
const blocks = body => [...body.matchAll(/^```(\w+)\n([\s\S]*?)\n```$/gm)].map(m => ({ lang: m[1], text: m[2] }));
const ok = result => {
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
};
const linked = template.includes('settings_page_url:') || Number(version) >= 11 ||
  existsSync(new URL('setup/references/settings-page.md', skills));
const pending = { skip: linked ? false : 'awaiting the Version 11 template and guides' };

test('the shipped task is under 54,000 bytes empty and 55,000 filled', pending, () => {
  const filled = template.replace(/^```yaml\n([\s\S]*?)^```/m, block => {
    for (const key of ['settings_page_url', 'replies', 'briefs', 'decisions', 'prep', 'impact', 'reading', 'drafts']) {
      assert.match(block, new RegExp('^ +' + key + ':', 'm'));
    }
    const settings = block.replace(/^( +)(\w+): ".*"$/gm, (line, indent, key) => {
      let value;
      if (key.endsWith('_ds_id')) value = 'collection://00000000-0000-4000-8000-000000000000';
      else if (['hub_page_url', 'settings_page_url', 'replies', 'briefs', 'decisions', 'prep', 'impact', 'reading', 'drafts'].includes(key))
        value = 'https://www.notion.so/' + 'a'.repeat(60) + '-0123456789abcdef0123456789abcdef';
      else value = ({
        page_url: 'https://example.com/artifact/' + 'a'.repeat(36), task_id: 'task-' + 'b'.repeat(32),
        name: 'Robin Example', timezone: 'Europe/Berlin', email: 'robin@example.com', slack_handle: '@robin',
        schedule: 'Weekdays at 07:40 and 17:40, Europe/Berlin', assignee: 'robin@example.com',
        calendar_id: 'robin@example.com', user_id: 'U1234567', username: 'robin',
        location_url: 'https://example.com/notes', sheet_url: 'https://example.com/personal-tasks'
      })[key];
      return value ? indent + key + ': ' + JSON.stringify(value) : line;
    }).replace('repos: []', 'repos: ["example/project"]').replace('team_keys: []', 'team_keys: ["APP"]');
    assert.doesNotMatch(settings, /<[^>]+>/);
    return settings;
  });
  assert.ok(filled.includes('robin@example.com'));
  const emptyBytes = Buffer.byteLength(template), filledBytes = Buffer.byteLength(filled);
  assert.ok(emptyBytes < 54000 && filledBytes < 55000, emptyBytes + ' bytes empty, ' + filledBytes + ' filled');
});

test('the exact UTF-8 bytes include final lines, even for an oversized personal value', () => {
  const full = '🐕'.repeat(15000);
  assert.match(ok(run('size', file('exact', full))), /60000 bytes/);
  const over = run('size', file('over', full + '\r\n'));
  assert.equal(over.status, 1);
  assert.match(over.stdout, /60002 bytes/);
  assert.match(over.stderr, /Largest section starts on line/);
});

function roundTrip(text, kind, max = 1800) {
  const path = file('text', text);
  const body = ok(run('split', path, kind, '--max', String(max)));
  const parts = blocks(body);
  assert.ok(parts.length > 0);
  if (kind === 'settings') assert.equal(parts.length, 1);
  else assert.equal(body.trim().split('\n').at(-1), 'End of guide, version ' + (kind === 'drafts' ? 13 : 11) + '.');
  for (const { lang, text } of parts) {
    assert.equal(lang, kind === 'settings' ? 'yaml' : 'markdown');
    const lines = text.split('\n'), size = t => Buffer.byteLength(t, 'utf16le') / 2;
    const cuttable = lines.some((l, k) => k > 0 && l && lines[k - 1] && size(lines.slice(0, k).join('\n')) <= max);
    assert.ok(kind === 'settings' || size(text) <= max || !cuttable, 'Could split a long block');
    assert.doesNotMatch(text, /^```/m);
    assert.ok(lines[0] && lines.at(-1), 'Blank line at boundary');
  }
  const page = file('page.txt', fetched(body));
  assert.equal(ok(run('join', page, kind)), text.replace(/\n?$/, '\n'));
  assert.equal(ok(run('check', path, page, kind)).trim(), 'ok');
  return body;
}

test('the seven shipped guides and Settings round-trip exactly', pending, () => {
  for (const guide of ['briefs', 'decisions', 'prep', 'replies', 'impact', 'reading', 'drafts'])
    roundTrip(read('setup/references/guides/' + guide + '.md'), guide);
  const settings = read('setup/references/settings-page.md').match(/^```yaml\n([\s\S]*?)^```/m)[1];
  roundTrip(settings, 'settings');
});

test('long lines, quotes, blank lines and small blocks survive, malformed pages stop', () => {
  const words = 'Keep the facts.\n' + '🐕'.repeat(1000) + '\n\nLast paragraph.\nCheck links.';
  const body = roundTrip(words, 'replies', 600);
  assert.ok(blocks(body).length > 1);
  for (const damaged of [body.slice(0, 100), body.replace(/End of guide.*/, ''), body.replace('11.', '10.'),
    body + 'extra', body.replace('facts', 'words'), body.replace('markdown', 'yaml')]) {
    assert.match(run('check', file('want', words), file('cut', fetched(damaged)), 'replies').stderr, /^STOPPED:/);
  }
  assert.match(run('split', file('nested', 'a\n```\nb'), 'replies').stderr, /STOPPED:/);
  const settings = roundTrip('instructions: ' + JSON.stringify('Say "yes".\n' + words) + '\nunknown: true', 'settings');
  assert.match(run('join', file('two', settings + '```yaml\nrole: ""\n```'), 'settings').stderr, /STOPPED:/);
});

const id = n => String(n).padStart(32, '0');
const titles = ['Settings', 'Guide: Replies and nudges', 'Guide: Briefs', 'Guide: Decisions', 'Guide: Meeting prep',
  'Guide: Impact and projects', 'Guide: Reading', 'Guide: Drafts'];
// both addresses Notion gives a page: what its tools return today, and the older one
const children = titles.map((title, i) => ({ title, url: (i % 2 ? 'https://www.notion.so/' : 'https://app.notion.com/p/') + id(i + 1) + (i % 2 ? '' : '?pvs=204'), parent: id(0) }));
const plan = (children, linked) => run('plan', file('inventory', JSON.stringify({ hub: id(0), children, linked })));

test('resume creates only missing children and a second run reuses all eight', () => {
  for (const count of [0, 2, 5, 8]) {
    const found = JSON.parse(ok(plan(children.slice(0, count))));
    assert.deepEqual(found.missing, titles.slice(count));
    assert.deepEqual(Object.values(found.links), children.slice(0, count).map(p => p.url));
  }
  const { links } = JSON.parse(ok(plan(children)));
  assert.deepEqual(JSON.parse(ok(plan(children, links))), { links, missing: [] });
  assert.match(plan(children.slice(1), links).stderr, /do not match/);
  assert.match(plan([...children, children[0]]).stderr, /ambiguous/);
  assert.match(plan([{ ...children[0], parent: id(9) }]).stderr, /not a direct child/);
  assert.match(plan(children, { ...links, prep: children[1].url }).stderr, /do not match/);
});

const rows = ['Reply', 'Nudge', 'Email', 'Brief', 'Decision', 'Prep']
  .map(kind => '| `' + kind + '` | When due | Write it. | In a day |').join('\n') + '\n- **Meeting prep:** Read the notes.';
const rating = '- **Rate impact.** Read the evidence.\n- **File projects.** Check the project name.';
const tools = '- **Linear:** Read issues.\n- **GitHub:** Read reviews.\n- **Work Gmail:** Read mail.\n- **Personal Sheet:** Read rows.\n- **Other sources:** Read everything.';
const routing = '5. **Route each message (`Send to`):** Keep the destination.\n   - Slack: Use its thread.';
const pair = (keys, block) => '**Moves:** ' + keys + '\n**Before:**\n````\n' + block + '\n````\n**After:**\n````\nRead a guide.\n````\n';
const entry = file('entry', pair('impact', rating) + pair('reading', tools) +
  pair('replies replies replies briefs decisions prep prep', rows) + pair('replies', routing));
const old = v => [
  '# Task', '```yaml', 'person:', '  name: "Robin Example"', '  role: "Design #1"  # old comment',
  '  working_hours: "08:00-17:00"', '  email: "robin@example.com"', '  timezone: "Europe/Berlin"',
  'notion:', '  hub_page_url: "https://www.notion.so/' + id(0) + '"', 'sources:', '  slack:', '    enabled: true',
  '    user_id: "U1234567"', '    channels:', '      - "#design (C1234567)"',
  '    key_people: ["Sam Ito"]', '    review_channels: ["#review"]', '    maybe_channels: ["#ideas"]',
  '    name_keywords: ["Robin"]', '    user_groups: ["Team (S12345)"]', '  other:', '    - name: "Example"',
  '      read: "Read issues."', 'areas:', '  - { name: "UX", sticker: "🎨", team: "A", keep: true, covers: "Design" }',
  'types:', '  - "Review"', 'projects: []', 'options:', '  draft_tone: "Short, no jargon"',
  '  own_rules: ["Keep names.", "Use \\"OK\\""]', '  prepare_drafts: false', '  nudge_after_working_days: 4',
  '  prep_lookahead_working_days: 5', '  open_todo_target: 7', '  first_run_lookback_hours: 72',
  '  team_pulse_people: ["Sam Ito"]', '  log_own_work: false', 'setup:', '  template_version: "' + v + '"',
  '  skipped: ["5-2"]', '  task_name: "Today — Work Sync"', '```', rating, tools, '### Step 6', rows, routing, '### Step 7', 'Keep this.', ''
].join('\n');
function move(text, name) {
  for (const key of ['briefs', 'prep', 'replies', 'decisions', 'impact', 'reading']) file(key + '.md', 'Guide for ' + key + '.\n');
  return spawnSync('python3', [MOVE, file('task', text), entry, join(dir, name), dir], { encoding: 'utf8' });
}
const staged = name => readFileSync(join(dir, name), 'utf8');

test('Version 10 carries personal values and Step 6 into the right guides just once', () => {
  const own = old(10).replace('Write it.', 'Say hello.').replace('Read the notes.', 'Read last week too.');
  const report = ok(move(own, 'ten'));
  assert.match(report, /→ replies.md: .*Say hello/);
  assert.match(report, /→ prep.md: .*Read last week/);
  const task = staged('ten/task.md');
  assert.ok(task.includes(rows));
  assert.match(task, /task_name: "Today — Work Sync"/);
  assert.match(task, /skipped: \["5-2"\]/);
  assert.match(task, /user_id: "U1234567"/);
  assert.match(task, /Read issues\./);
  assert.doesNotMatch(task, /Design #1|options:|Say hello|old comment|#design/);
  assert.match(staged('ten/replies.md'), /Say hello\./);
  assert.match(staged('ten/prep.md'), /Read last week too/);
  assert.equal(staged('ten/briefs.md'), 'Guide for briefs.\n');
  const settings = staged('ten/settings.yaml');
  const values = Object.fromEntries([...settings.matchAll(/^(\w+): (.+)$/gm)].map(([, k, v]) => [k, JSON.parse(v)]));
  assert.deepEqual(values, {
    role: 'Design #1', hours: '08:00-17:00', draft_kinds: [], log_finished: 'off', one_to_one_prep: true,
    draft_length: 'normal', team_asks: 'maybe', instructions: 'Write drafts in this tone: Short, no jargon.\nKeep names.\nUse "OK".',
    slack_channels: ['#design (C1234567)'], review_channels: ['#review'], maybe_channels: ['#ideas'],
    name_keywords: ['Robin'], user_groups: ['Team (S12345)'], key_people: ['Sam Ito'], projects: [],
    nudge_after: 4, prep_lookahead: 5, team_pulse_people: ['Sam Ito'], first_run_lookback_hours: 72, open_todo_target: 7
  });
  assert.match(settings, /"team":"A","keep":true/);
  assert.match(settings, /"name":"Review","covers":""/);
  roundTrip(settings, 'settings');
  assert.match(move(task, 'again').stderr, /already linked/);
});

test('one move mechanism carries changes across subject areas and leaves task conditions for review', () => {
  const personal = old(10).replace('Read the evidence.', 'Require a quote.').replace('Check the project name.', 'Check aliases.')
    .replaceAll(/Read (issues|reviews|mail|rows|everything)\./g, 'Check $1 twice.')
    .replace('Use its thread.', 'Verify the thread.').replace('When due | Write it.', 'On Friday | Keep it short.');
  ok(move(personal, 'custom'));
  assert.match(staged('custom/impact.md'), /Require a quote\.[\s\S]*Check aliases/);
  assert.equal(staged('custom/reading.md').match(/twice\./g).length, 5);
  assert.match(staged('custom/replies.md'), /Keep it short\.[\s\S]*Verify the thread/);
  const task = staged('custom/task.md');
  assert.match(task, /On Friday \| Write it\./);
  assert.ok(task.includes(rating) && task.includes(tools) && task.includes(routing));
  ok(move(old(10).replace('Read mail.', 'Read mail.\n  Include archived replies.'), 'insert'));
  assert.match(staged('insert/reading.md'), /Include archived replies/);
  assert.ok(staged('insert/task.md').includes(tools));
  assert.match(move(personal + '\n' + rating, 'conflict').stderr, /ambiguous/);
});

test('a sentence added to a passage reaches the guide alone, beside the new wording, with what it is about', () => {
  ok(move(old(10).replace('When due | Write it.', 'When due | Write it. Sign Robin.').replace('Read mail.', 'Read mail. Skip receipts.')
    .replace('Read the evidence.', 'Ask Sam first. Read the evidence.').replace('Read rows.', 'Read new rows.'), 'added'));
  assert.equal(staged('added/replies.md'), 'Guide for replies.\n\n## Your rule from the task\n\nReply: Sign Robin.\n');
  assert.match(staged('added/reading.md'), /^- \*\*Work Gmail:\*\* Skip receipts\.$/m);
  assert.match(staged('added/reading.md'), /^- \*\*Personal Sheet:\*\* Read new rows\.$/m, 'a changed sentence is carried whole');
  assert.match(staged('added/impact.md'), /Ask Sam first\./);
});

test('Version 8 after earlier merges keeps its older choices and never sends an oversized intermediate task', () => {
  const huge = 'Use short words. '.repeat(4000);
  const working = old(8).replace('Short, no jargon', huge).replace('projects: []\n', '');
  assert.ok(Buffer.byteLength(working) > 65536);
  ok(move(working, 'eight'));
  assert.match(staged('eight/task.md'), /template_version: "11"/);
  assert.match(staged('eight/task.md'), /Keep this\.\n$/);
  assert.ok(staged('eight/settings.yaml').includes(huge));
  assert.match(staged('eight/settings.yaml'), /projects: \[\]/);
  const folder = join(dir, 'eight');
  const inventory = file('hub.json', JSON.stringify({ hub: id(0), children }));
  const finalize = () => run('link', inventory, folder);
  for (const key of ['settings', 'briefs', 'decisions', 'replies', 'prep', 'impact', 'reading']) {
    assert.equal(finalize().stdout, '', 'no task while a read-back is missing');
    const name = key === 'settings' ? 'settings.yaml' : key + '.md';
    file('eight/' + key + '.fetch', fetched(ok(run('split', join(folder, name), key))));
  }
  const linked = ok(finalize());
  for (const child of children.slice(0, 7)) assert.ok(linked.includes(child.url));
  ok(run('size', file('final', linked)));
  const task = staged('eight/task.md');
  file('eight/task.md', task + 'Read `guides.drafts`.\n');
  assert.match(finalize().stderr, /link slot for drafts/, 'a task that reads a guide needs its link');
  file('eight/task.md', task.replace(/^```$/m, '  other:\n    drafts: "<drafts page URL>"\n```') + 'Read `guides.drafts`.\n');
  assert.match(finalize().stderr, /link slot for drafts/, 'a link anywhere else does not count');
  file('eight/task.md', task.replace(/^(    briefs: .*)$/m, '  # my notes\n\n$1 # mine'));
  assert.match(ok(finalize()), /  # my notes\n\n    briefs: "https:.*" # mine\n/, 'notes between the links stay');
  file('eight/task.md', task);
  file('eight/prep.fetch', staged('eight/prep.fetch').replace('Guide for prep.', 'Later edit.'));
  assert.match(finalize().stderr, /differs/);
  assert.equal(finalize().stdout, '');
});

test('stop with the unmapped value, never silently default it', () => {
  assert.match(move(old(10).replace('days: 4', 'days: 6'), 'bad').stderr, /nudge_after = 6/);
  assert.match(move(old(10).replace('options:', 'options:\n  language: "French"'), 'extra').stderr, /language = "French"/);
  assert.match(move(old(10).replace('own_rules: [', 'own_rules: "wrong"\n  own_rules: ['), 'dup').stderr, /duplicate/);
});
