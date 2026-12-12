// What counts as fetched since the last look (app/fetched.mjs). Made-up to-dos and times only.
//   node --test test/fetched.test.mjs
import './berlin.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchedOf, isOpeningDay, lookOf, toolsOf } from '../app/fetched.mjs';

// The record: its first run wrote on Tuesday 1 December at 17:00, its second on Wednesday at 08:00.
const RUN1 = '2026-12-01T17:05:00+01:00', RUN2 = '2026-12-02T08:05:00+01:00';
const todo = (id, came, over = {}) => ({ id, title: `To-do ${id}`, state: 'todo', fx: { came, news: null, entry: 'slack', tool: null }, ...over });
/** The first run's batch: twelve to-dos written in the five minutes before its heartbeat. */
const batch = () => Array.from({ length: 12 }, (_, i) => todo(`a${i}`, `2026-12-01T17:0${i % 5}:00+01:00`));
const run1 = { day: '2026-12-01', prev: null }, run2 = { day: '2026-12-02', prev: RUN1 };
const count = (f) => [f.new.length, f.news.length, f.done.length, f.n, f.ball];
const ask = (over) => fetchedOf({ items: batch(), closed: [], run: run1, today: '2026-12-01', start: () => '2026-12-01', looked: undefined, since: undefined, took: undefined, fromKept: undefined, ...over });

test('the count starts from the last look; before any look, from the run before the newest, or the first open when that is later', () => {
  assert.equal(lookOf({ looked: '2026-12-03T09:00:00Z', since: '2026-12-01T09:00:00Z', prev: RUN1 }), '2026-12-03T09:00:00Z');
  assert.equal(lookOf({ looked: undefined, since: '2026-11-30T09:00:00+01:00', prev: RUN1 }), RUN1, 'the run before the newest is later than the first open');
  assert.equal(lookOf({ looked: undefined, since: '2026-12-02T07:00:00+01:00', prev: RUN1 }), '2026-12-02T07:00:00+01:00', 'the first open is later');
  assert.equal(lookOf({ looked: undefined, since: '2026-11-30T09:00:00+01:00', prev: null }), '2026-11-30T09:00:00+01:00', 'one run: the first open alone');
  assert.equal(lookOf({ looked: undefined, since: undefined, prev: RUN1 }), null, 'before the page knows its first open, nothing is counted');
});

test('first open ever, on the day of the first run: nothing is fetched and the pup holds no ball', () => {
  // opened at 17:30 for the first time: `since` is a day back, so all twelve came after it
  const f = ask({ since: '2026-11-30T17:30:00+01:00' });
  assert.deepEqual(count(f), [0, 0, 0, 0, false]);
  assert.deepEqual(count(ask({ since: undefined })), [0, 0, 0, 0, false], 'and nothing before the page knows its first open');
});

test('the first run’s own day: a batch that carries earlier source days is still no delivery', () => {
  // the record began earlier by its source dates (start), but every row was written today by the one run
  const given = { start: '2026-11-27', today: '2026-12-01', run: run1, items: batch(), closed: [] };
  assert.equal(isOpeningDay(given), true);
  assert.equal(isOpeningDay({ ...given, start: '2026-12-01', run: null, items: [] }), true, 'the record began today');
  assert.equal(isOpeningDay({ ...given, items: [...batch(), todo('old', '2026-11-30T10:00:00+01:00')] }), false, 'a row written before today');
  assert.equal(isOpeningDay({ ...given, closed: [{ id: 'gone-from-the-page' }] }), false, 'a closed to-do the page does not hold');
  assert.equal(isOpeningDay({ ...given, run: run2, today: '2026-12-02' }), false, 'a second run');
  assert.equal(isOpeningDay({ ...given, today: '2026-12-02' }), false, 'the day after the run');
  assert.deepEqual(count(ask({ start: () => '2026-11-27', since: '2026-11-30T17:30:00+01:00' })), [0, 0, 0, 0, false]);
});

test('first open ever on a record with two runs: only what the newest run brought', () => {
  const items = [...batch(), todo('b0', '2026-12-02T08:01:00+01:00'), todo('a-news', '2026-12-01T17:01:00+01:00', { fx: { came: '2026-12-01T17:01:00+01:00', news: '2026-12-02T08:02:00+01:00', entry: 'slack', tool: 'linear' } })];
  const f = ask({ items, run: run2, today: '2026-12-02', since: '2026-12-01T09:00:00+01:00' });
  assert.deepEqual(count(f), [1, 1, 0, 2, true]);
  assert.deepEqual([f.new[0].id, f.news[0].id], ['b0', 'a-news']);
});

test('after a look: only what is newer than the look, and a to-do that is new is not also news', () => {
  const looked = '2026-12-02T09:00:00+01:00';
  const items = [...batch(), todo('b0', '2026-12-02T08:01:00+01:00'), todo('c0', '2026-12-02T12:01:00+01:00', { fx: { came: '2026-12-02T12:01:00+01:00', news: '2026-12-02T12:02:00+01:00', entry: 'github', tool: 'github' } }), todo('asleep', '2026-12-02T12:01:00+01:00', { snz: { day: '2026-12-04', min: 540 } })];
  const f = ask({ items, run: { day: '2026-12-02', prev: RUN2 }, today: '2026-12-02', looked, since: '2026-11-30T17:30:00+01:00' });
  assert.deepEqual(count(f), [1, 0, 0, 1, true], 'the snoozed one is not counted');
  assert.equal(f.new[0].id, 'c0');
  assert.deepEqual(count(ask({ items: batch(), run: { day: '2026-12-02', prev: RUN2 }, today: '2026-12-02', looked })), [0, 0, 0, 0, false], 'nothing since the look');
});

test('a run landing in the middle of a sitting: the count stays what the look found, then starts again from that look', () => {
  // the ball was taken at 09:00 (took), over a count that began at the look before it (fromKept)
  const fromKept = '2026-12-01T18:00:00+01:00', looked = '2026-12-02T09:00:00+01:00';
  const morning = [...batch(), todo('b0', '2026-12-02T08:01:00+01:00'), todo('b1', '2026-12-02T08:02:00+01:00')];
  const sitting = { run: { day: '2026-12-02', prev: RUN1 }, today: '2026-12-02', looked, since: '2026-11-30T17:30:00+01:00' };
  assert.deepEqual(count(ask({ ...sitting, items: morning, took: true, fromKept })), [2, 0, 0, 2, false], 'still the two that look found; the ball is gone');
  // a run at 12:00 brings one more: it is newer than the look, so the ball is back, while `took` still counts all three
  const noon = [...morning, todo('c0', '2026-12-02T12:01:00+01:00')];
  assert.deepEqual(count(ask({ ...sitting, items: noon, took: true, fromKept })), [3, 0, 0, 3, true]);
  // the page then counts from the look again (main.js, adopt, clears `took` when the ball is back)
  assert.deepEqual(count(ask({ ...sitting, items: noon, took: false, fromKept })), [1, 0, 0, 1, true]);
});

test('news on a to-do still counted as new: the ball is back, and the count then starts again from the look', () => {
  // the ball was taken at 09:00 over a count from the look before it: b0, which came at 08:01, is one of the new
  const fromKept = '2026-12-01T18:00:00+01:00', looked = '2026-12-02T09:00:00+01:00', b0 = todo('b0', '2026-12-02T08:01:00+01:00');
  const sitting = { run: { day: '2026-12-02', prev: RUN1 }, today: '2026-12-02', looked, since: '2026-11-30T17:30:00+01:00', took: true, fromKept };
  assert.deepEqual(count(ask({ ...sitting, items: [...batch(), b0] })), [1, 0, 0, 1, false]);
  // a run at 12:00 writes new activity on it: it came before the look, its news after
  const again = { ...b0, fx: { ...b0.fx, news: '2026-12-02T12:02:00+01:00', tool: 'slack' } };
  assert.deepEqual(count(ask({ ...sitting, items: [...batch(), again] })), [1, 0, 0, 1, true], 'still one of the new, and the ball is held again');
  assert.deepEqual(count(ask({ ...sitting, items: [...batch(), again], took: false })), [0, 1, 0, 1, true], 'counted from the look again, it is a to-do with news');
});

test('a to-do closed elsewhere: done for you when the automation closed it since the look, never when the owner did', () => {
  const looked = '2026-12-02T09:00:00+01:00';
  const closed = [
    { id: 'a1', title: 'Closed by the automation', at: '2026-12-02T12:03:00+01:00', tool: 'github' },
    { id: 'a2', title: 'Closed by the owner in Notion', at: null, tool: 'slack' },
    { title: 'Closed before the look', at: '2026-12-02T08:03:00+01:00', tool: 'slack' },
    { title: 'No id, closed since', at: '2026-12-02T12:04:00+01:00', tool: '' },
  ];
  // a1 and a2 are also held closed on the page (ended): a closed to-do is never new or with news
  const items = batch().map((t) => (t.id === 'a1' || t.id === 'a2' ? { ...t, done: 'Done', ended: true, fx: { ...t.fx, news: '2026-12-02T12:03:00+01:00' } } : t));
  const f = ask({ items, closed, run: { day: '2026-12-02', prev: RUN2 }, today: '2026-12-02', looked });
  assert.deepEqual(count(f), [0, 0, 2, 2, true]);
  assert.deepEqual(f.done.map((x) => x.key), ['a1', 'c3'], 'each by its id, or by its place in the list when it has none');
  assert.deepEqual(toolsOf(f, 'done'), [['github', 1], ['', 1]], 'a tool with a name comes before none');
});

test('where the fetched came from: most first, new by its entry tool, news by the tool of its latest activity', () => {
  const f = { new: [todo('x', RUN1), todo('y', RUN1), todo('z', RUN1, { fx: { came: RUN1, entry: 'linear' } })], news: [todo('n', RUN1, { fx: { came: RUN1, news: RUN2, entry: 'slack', tool: null } })], done: [] };
  assert.deepEqual(toolsOf(f, 'new'), [['slack', 2], ['linear', 1]]);
  assert.deepEqual(toolsOf(f, 'news'), [['', 1]]);
});

// What the page does today, stated as it is and not as it should be (GLOSSARY.md, flagged ambiguity 3). The first run's
// batch is hidden only while the page is open on the run's own day. From the next day until a second run or a look,
// the whole batch counts as new: with one run there is no run before it, so the count starts at `since`, which is a
// day before the first open and never moves.
test('as it stands: the day after the first run, before a second run, the whole first batch counts as new', () => {
  // set up on Tuesday, the first run at 17:00 writes twelve to-dos; the page is first opened on Wednesday at 07:30
  const wednesday = { today: '2026-12-02', run: run1, start: () => '2026-12-01' };
  assert.deepEqual(count(ask({ ...wednesday, since: '2026-12-01T07:30:00+01:00' })), [12, 0, 0, 12, true], 'first opened on Wednesday: 12 new and the ball');
  // having opened the page on Tuesday too does not change it: `since` is then Monday 17:30, earlier still
  assert.deepEqual(count(ask({ ...wednesday, since: '2026-11-30T17:30:00+01:00' })), [12, 0, 0, 12, true], 'opened on Tuesday as well: the same 12');
  // only a first open more than a day after the batch was written leaves it out
  assert.deepEqual(count(ask({ today: '2026-12-03', run: run1, start: () => '2026-12-01', since: '2026-12-02T17:30:00+01:00' })), [0, 0, 0, 0, false], 'first opened on Thursday at 17:30: nothing');
  // it ends with the second run (the count then starts at the first run's heartbeat) or with a look
  assert.deepEqual(count(ask({ today: '2026-12-02', run: run2, start: () => '2026-12-01', since: '2026-11-30T17:30:00+01:00' })), [0, 0, 0, 0, false], 'after the second run');
  assert.deepEqual(count(ask({ ...wednesday, since: '2026-11-30T17:30:00+01:00', looked: '2026-12-02T07:31:00+01:00' })), [0, 0, 0, 0, false], 'after a look');
});
