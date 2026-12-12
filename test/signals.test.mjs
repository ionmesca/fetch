import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, SHELF, ageColumns, bestDay, breakdown, cleared, flow, focusOf, levelOf, median, pile, shelfFit, streak, waited, weightOf } from '../app/signals.mjs';
import { daysApart, longestFree } from '../app/days.mjs';

test('daysApart counts whole days, across a month end', () => {
  assert.equal(daysApart('2026-11-27', '2026-12-04'), 7);
  assert.equal(daysApart('2026-12-04', '2026-12-04'), 0);
});

test('flow counts what was done and what came in on each day, and nothing outside the days', () => {
  const done = [{ day: '2026-12-01', seen: '2026-11-20' }, { day: '2026-12-01', seen: '2026-12-01' }, { day: '2026-11-01', seen: '2026-11-01' }];
  const open = [{ seen: '2026-12-02' }, { seen: null }];
  assert.deepEqual(flow(['2026-12-01', '2026-12-02'], done, [...open, ...done]), [{ day: '2026-12-01', done: 2, came: 1 }, { day: '2026-12-02', done: 0, came: 1 }]);
});

test('breakdown puts the most done first and keeps a key that only has open work', () => {
  const got = breakdown([{ a: 'Web' }, { a: 'Web' }, { a: 'Kit' }], [{ a: 'Kit' }, { a: 'Help' }, { a: 'Help' }], (x) => x.a);
  assert.deepEqual(got, [{ label: 'Web', done: 2, open: 0 }, { label: 'Kit', done: 1, open: 1 }, { label: 'Help', done: 0, open: 2 }]);
});

test('pile counts what had come in by each day and had not yet left, with no first day counting from the start', () => {
  const things = [{ seen: '2026-11-20', left: '2026-12-02' }, { seen: '2026-12-01', left: null }, { seen: null, left: null }, { seen: '2026-12-02', left: '2026-12-02' }];
  assert.deepEqual(pile(['2026-11-30', '2026-12-01', '2026-12-02'], things), [2, 3, 2]);
});

test('breakdown with a part counts each key\'s open ones by that part, and leaves done ones out of it', () => {
  const got = breakdown([{ a: 'Web', s: 'todo' }], [{ a: 'Web', s: 'flight' }, { a: 'Web', s: 'waiting' }, { a: 'Web', s: 'flight' }], (x) => x.a, (x) => x.s);
  assert.deepEqual(got, [{ label: 'Web', done: 1, open: 3, parts: { flight: 2, waiting: 1 } }]);
});

test('ageColumns has a column for every day up to the oldest, at least a week of them, and keeps unknown ages apart', () => {
  const young = ageColumns([{ id: 'a', seen: '2026-12-03' }, { id: 'b', seen: null }], '2026-12-04');
  assert.equal(young.cols.length, 8);
  assert.deepEqual(young.cols.map((c) => c.items.map((t) => t.id)).slice(0, 2), [[], ['a']]);
  assert.deepEqual(young.unknown.map((t) => t.id), ['b']);
  const old = ageColumns([{ id: 'c', seen: '2026-11-24' }], '2026-12-04');
  assert.equal(old.cols.length, 11);
  assert.equal(old.cols[10].items[0].id, 'c');
});

test('median is the middle value, the mean of the two middles, or null for none', () => {
  assert.equal(median([5, 1, 3]), 3);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([]), null);
});

test('ageColumns stops at a cap: older to-dos share the last column, which says there is more', () => {
  const { cols } = ageColumns([{ id: 'a', seen: '2026-10-01' }, { id: 'b', seen: '2026-11-20' }, { id: 'c', seen: '2026-12-03' }], '2026-12-04');
  assert.equal(cols.length, 15);
  assert.deepEqual(cols[14].items.map((t) => t.id), ['a', 'b']);
  assert.equal(cols[14].more, true);
  assert.equal(cols[1].more, false);
});

// 4 Dec 2026 is a Friday; 28 and 29 Nov are a weekend.
test('a streak counts back from today, a weekend with nothing done does not break it, a working day does', () => {
  const got = streak(['2026-12-03', '2026-12-02', '2026-11-30', '2026-11-29', '2026-11-27', '2026-11-25'], '2026-12-04');
  assert.deepEqual(got, { n: 2, days: ['2026-12-03', '2026-12-02'], today: false }); // Tue 1 Dec had nothing: it ends there
});

test('a streak skips an empty weekend, counts a weekend day with something done, and today once something is done', () => {
  const got = streak(['2026-12-04', '2026-12-03', '2026-12-01', '2026-12-02', '2026-11-30', '2026-11-29', '2026-11-27', '2026-11-26'], '2026-12-04');
  assert.equal(got.n, 8); assert.equal(got.today, true);
  assert.deepEqual(got.days.slice(-3), ['2026-11-29', '2026-11-27', '2026-11-26']);
});

test('today with nothing done yet leaves the streak standing, and an empty record has none', () => {
  assert.deepEqual(streak(['2026-12-03'], '2026-12-04'), { n: 1, days: ['2026-12-03'], today: false });
  assert.deepEqual(streak([], '2026-12-04'), { n: 0, days: [], today: false });
  assert.equal(streak(['2026-12-01'], '2026-12-04').n, 0); // Wed 2 and Thu 3 had nothing
});

test('the best day is the one with the most done, the later on a tie, and none until two days have something', () => {
  assert.deepEqual(bestDay([{ day: 'a' }, { day: 'b' }, { day: 'b' }, { day: 'c' }, { day: 'c' }]), { day: 'c', n: 2 });
  assert.equal(bestDay([{ day: 'a' }, { day: 'a' }]), null);
  assert.equal(bestDay([]), null);
});

test('the level is the last rung reached, with how many more reach the next', () => {
  assert.deepEqual(levelOf(0), { at: null, next: LEVELS[0], left: 1, share: 0 });
  const gold = levelOf(25);
  assert.equal(gold.at.name, 'Gold'); assert.equal(gold.next.name, 'Trophy'); assert.equal(gold.left, 10); assert.equal(gold.share, 5 / 15);
  assert.equal(levelOf(5).at.name, 'Bronze');
  assert.deepEqual(levelOf(400), { at: LEVELS[LEVELS.length - 1], next: null, left: 0, share: 1 });
});

test('waited counts the days from a to-do\'s first day to its done day, and nothing without a first day', () => {
  assert.equal(waited({ seen: '2026-11-23', day: '2026-12-02' }), 9);
  assert.equal(waited({ seen: '2026-12-02', day: '2026-12-02' }), 0);
  assert.equal(waited({ seen: null, day: '2026-12-02' }), null);
});

test('an area is cleared when something in it was done and nothing in it is open; "No area" never is', () => {
  const done = [{ a: 'Web' }, { a: 'Web' }, { a: 'Kit' }, { a: 'No area' }], open = [{ a: 'Kit' }];
  assert.deepEqual(cleared(done, open, (x) => x.a), [{ label: 'Web', done: 2 }]);
  assert.deepEqual(cleared([], [], (x) => x.a), []);
});

test('the shelf: a sticker never grows when one more is done, is never under 28 px where its column has room, and stands for 1, then two abreast, then 2, 5, 10', () => {
  for (const colW of [150, 86, 60, 43, 36]) for (let n = 1; n < 60; n++) {
    const a = shelfFit(n, colW), b = shelfFit(n + 1, colW);
    assert.ok(b.cell <= a.cell + 1e-9, `${n} to ${n + 1} at ${colW}`);
    assert.ok(Math.min(a.cell, b.cell) >= Math.min(SHELF.min, colW - SHELF.gap) - 1e-9, `${n} at ${colW}`);
  }
  assert.deepEqual([12, 13, 25, 120].map((n) => { const f = shelfFit(n, 150); return [f.u, f.k]; }), [[1, 1], [1, 2], [2, 2], [5, 2]]);
  assert.equal(shelfFit(5, 150).cap, SHELF.max);
  assert.equal(shelfFit(13, 150).hr, 8);
});

test('impact weighs a done to-do: high 3, medium 2, low 1, none rated as a medium one', () => {
  assert.deepEqual(['high', 'medium', 'low', null, undefined].map((impact) => weightOf({ impact })), [3, 2, 1, 2, 2]);
});

test('a day is focused with two free hours and at most two switches between areas; the longest free stretch counts overlaps once', () => {
  assert.equal(longestFree([], 540, 1080), 540);
  assert.equal(longestFree([{ s: 600, e: 660 }, { s: 630, e: 700 }, { s: 960, e: 1000 }], 540, 1080), 260);
  assert.equal(longestFree([{ s: 500, e: 1100 }], 540, 1080), 0);
  assert.deepEqual(focusOf({ n: 1, free: 240 }, ['Web', 'Web', 'Kit']), { meetings: 1, free: 240, switches: 1, focused: true });
  assert.equal(focusOf({ n: 1, free: 240 }, ['Web', 'Kit', 'Web', 'Kit']).focused, false);
  assert.equal(focusOf({ n: 5, free: 90 }, []).focused, false);
});
