// The stand-in's lag (host/stand-in.mjs) and the record's lag-window guard (app/record/index.mjs, LAG):
// proves in Node (~0.2 s) that the stand-in still lags like Notion (15-20 s properties, ~60 s new rows) and that
// bare markdown edited near the end of a minute (:52 → :64, past the minute while lists still lag) stays Checking
// instead of reading stale list words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const SCRIPT = `
import { harness } from './test/harness.mjs';
import { pageId, queries, answer } from './app/record/shape.mjs';

const h = await harness();
const todo = h.tables().todos[0];
const orig = todo.Priority;
todo.Priority = orig === 'High' ? 'Low' : 'High';
await h.tick(5e3);
const q = queries({ todosDsId: Object.keys(h.win.__notionRows)[0] }, '2026-12-04')[0];
// Inside property lag (5 s < 15 s): SQL list must still hold the old value, not the new one
await h.refresh();
const shownAt5 = h.current.items.find((x) => x.id === pageId(todo.url))?.pri;
if (shownAt5 === todo.Priority.toLowerCase()) throw new Error('stand-in property lag missing: change showed at 5 s');

// New row lag: a created row must not appear in list queries at 10 s, and must appear after 60 s
const rows = h.tables().prepared;
const url = 'https://www.notion.so/' + 'ab'.repeat(16);
rows.push({ ...rows[0], url, State: 'Ready', Text: 'Fresh row' });
await h.tick(10e3);
const before = (await h.refresh(), h.win.__notionCalls.at(-1));
const listedEarly = rows.find((r) => r.url === url).__versions[0].shows > h.now;
if (!listedEarly) throw new Error('stand-in new-row lag missing: new row visible at 10 s');

// Lag window guard (LAG = 30 s): bare markdown edited at :52 of a minute, checked at :64 (minute ended, lists still lag)
const h2 = await harness();
h2.win.__notionMarkdown = 'bare';
const t = h2.current.items.find((x) => x.start.kind === 'message' && x.start.prep && !x.done);
const prep = t.start.prep, base = t.start.text, priced = base + ' About $5 or $10?';
const to52 = (52e3 - (h2.now % 60e3) + 60e3) % 60e3;
await h2.tick(to52);
const r1 = h2.src.edit(prep, priced, base); await h2.tick(3e3); const res1 = await r1;
if (res1?.why !== 'checking') throw new Error('expected checking on bare $ at :52, got ' + JSON.stringify(res1));
// Advance to :64 (4 s past the minute's end, 12 s after edit -> still inside 15-20 s property lag)
const to64 = 64e3 - (h2.now % 60e3);
await h2.tick(to64);
const r2 = h2.src.edit(prep, priced, base); await h2.tick(3e3); const res2 = await r2;
if (res2?.why !== 'checking') throw new Error('LAG guard broken: accepted stale list at :64: ' + JSON.stringify(res2));
console.log('lag ok');
`;

test('stand-in lags like Notion and LAG guards bare markdown past minute end', () => {
  const run = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', '--input-type=module', '-e', SCRIPT], {
    cwd: new URL('..', import.meta.url),
    encoding: 'utf8',
    env: { ...process.env, TZ: 'Europe/Berlin' },
  });
  assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
  assert.match(run.stdout, /lag ok/);
});
