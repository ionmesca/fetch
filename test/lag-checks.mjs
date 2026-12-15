// Proves in Node (~0.2 s) that the stand-in lags like Notion (15-20 s properties, ~60 s new rows) and that
// bare markdown edited near the end of a minute (:52 -> :64, past the minute while lists still lag) stays Checking
// instead of accepting stale list words. Run by test/lag.test.mjs with --experimental-vm-modules.
import { harness } from './harness.mjs';
import { pageId } from '../app/record/shape.mjs';

const h = await harness();

// 1. Property lag (15-20 s): a property edit must not show in a list read at 5 s, and must show after 22 s.
const todo = h.tables().todos[0];
const orig = todo.Priority;
const next = orig === 'High' ? 'Low' : 'High';
todo.Priority = next;
await h.tick(5e3);
await h.refresh();
if (h.current.items.find((x) => x.id === pageId(todo.url))?.pri === next.toLowerCase()) {
  throw new Error('stand-in property lag missing: property change showed at 5 s');
}
await h.tick(17e3);
await h.refresh();
if (h.current.items.find((x) => x.id === pageId(todo.url))?.pri !== next.toLowerCase()) {
  throw new Error('stand-in property change never appeared after 22 s');
}

// 2. New-row lag (~60 s): a newly added to-do must not appear in a list read at 10 s, and must appear after 65 s.
const title = 'Fresh lagging todo';
h.tables().todos.push({
  ...h.tables().todos[0],
  url: 'https://www.notion.so/' + 'ab'.repeat(16),
  Title: title,
  Status: 'Not started',
});
await h.tick(10e3);
await h.refresh();
if (h.current.items.some((x) => x.title === title)) {
  throw new Error('stand-in new-row lag missing: new row visible in list read at 10 s');
}
await h.tick(55e3);
await h.refresh();
if (!h.current.items.some((x) => x.title === title)) {
  throw new Error('stand-in new row never appeared in list read after 65 s');
}

// 3. Lag-window guard (LAG = 30 s): bare markdown edited at :52 and checked at :64 (minute ended, lists still lag).
const h2 = await harness();
h2.win.__notionMarkdown = 'bare';
const item = h2.current.items.find((x) => x.start.kind === 'message' && x.start.prep && !x.done);
const prep = item.start.prep, base = item.start.text, priced = base + ' About $5 or $10?';
await h2.tick((52e3 - (h2.now % 60e3) + 60e3) % 60e3);
const r1 = h2.src.edit(prep, priced, base); await h2.tick(3e3);
const res1 = await r1;
if (res1?.why !== 'checking') throw new Error('expected checking on bare $ at :52, got ' + JSON.stringify(res1));
await h2.tick(64e3 - (h2.now % 60e3));
const r2 = h2.src.edit(prep, priced, base); await h2.tick(3e3);
const res2 = await r2;
if (res2?.why !== 'checking') throw new Error('LAG guard broken: accepted stale list at :64: ' + JSON.stringify(res2));

console.log('lag ok');
