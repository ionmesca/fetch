import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bundled, closedIn, marksOf, movedOf, progressOf, rangeOf, spotlightOf, startOf, unitFor } from '../app/progress.mjs';

const TODAY = '2026-12-04'; // a Friday
const LINE = 'Moved: Nora updated 3 sites after your reply. | Nora Reed | 2026-12-02 | "Your reply settled it. Shipped on all 3 sites." | https://example.slack.com/archives/C0/p1';
const done = (key, day, o = {}) => ({ key, title: `Done ${key}`, day, seen: day, area: 'Kit', type: 'Design', impact: 'medium', origin: 'asked', entry: 'slack', people: [], prs: [], closedIn: null, moved: null, ...o });
const todo = (id, seen, o = {}) => ({ id, title: `Open ${id}`, seen, state: 'todo', area: 'Kit', type: 'Design', origin: 'asked', entry: 'slack', people: [], ...o });
const page = (o, r = '7') => progressOf({ today: TODAY, ...rangeOf(r, TODAY), open: [], aside: [], record: [], met: [], ...o });

test('a range ends today: this week from Monday, 7 and 14 days a column a day, 5 weeks a column a week', () => {
  assert.deepEqual(rangeOf('week', TODAY).days, ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']);
  const seven = rangeOf('7', TODAY);
  assert.equal(seven.days[0], '2026-11-28'); assert.equal(seven.cols.length, 7);
  assert.deepEqual(seven.cols.map((c) => c.label), ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Today']);
  assert.equal(rangeOf('14', TODAY).cols.length, 14);
  const weeks = rangeOf('weeks', TODAY);
  assert.equal(weeks.days.length, 33); assert.equal(weeks.days[0], '2026-11-02');
  assert.deepEqual(weeks.cols.map((c) => c.days.length), [7, 7, 7, 7, 5]);
  assert.ok(weeks.cols[4].now && weeks.cols.every((c) => c.week));
});

test('the evidence line is read whole: a sentence, a person of the to-do, a real day, their words, an https link', () => {
  assert.deepEqual(movedOf(`Impact: High, others acted on it.\n${LINE}`, ['Nora Reed', 'Theo Lind']), { headline: 'Nora updated 3 sites after your reply.', person: 'Nora Reed', date: '2026-12-02', quote: 'Your reply settled it. Shipped on all 3 sites.', url: 'https://example.slack.com/archives/C0/p1' });
  assert.equal(movedOf('Moved: Nora did it. | Nora Reed | 2026-12-02 | “A | B” | https://example.com/m').quote, 'A | B', 'their words may hold a bar, and curly quotes');
});

test('anything missing or malformed is no evidence, and nothing is read from a record without the property', () => {
  const part = (i, v) => { const p = LINE.replace(/^Moved:\s*/, '').split(' | '); p[i] = v; return `Moved: ${p.join(' | ')}`; };
  for (const [why, text] of [
    ['no line', 'Impact: High because the client replied.'], ['empty', ''], ['no property', undefined], ['four parts', 'Moved: Nora did it. | Nora Reed | 2026-12-02 | "Thanks"'],
    ['a headline that is no sentence', part(0, 'Sites updated')], ['one word', part(0, 'Done.')], ['no person', part(1, '')], ['a person the to-do does not name', part(1, 'Sam Ito')],
    ['a first name only', part(1, 'Nora')], ['a day that does not exist', part(2, '2026-02-30')], ['a day in words', part(2, 'last Tuesday')], ['words without quotes', part(3, 'Your reply settled it.')],
    ['empty quotes', part(3, '""')], ['a link that is not https', part(4, 'http://example.com/m')], ['a script for a link', part(4, 'javascript:alert(1)')], ['a link with a login', part(4, 'https://me:pw@example.com/m')], ['a link with markup', part(4, 'https://example.com/"><b>')],
  ]) assert.equal(movedOf(text, ['Nora Reed']), null, why);
});

test('the spotlight is the latest high-impact done to-do with evidence; without one there is none', () => {
  const moved = { headline: 'A did B.', person: 'A', date: '2026-12-02', quote: 'x', url: 'https://example.com/a' };
  const list = [done('a', '2026-12-04', { impact: 'high' }), done('b', '2026-12-03', { impact: 'medium', moved }), done('c', '2026-12-02', { impact: 'high', moved }), done('d', '2026-12-01', { impact: 'high', moved })];
  assert.equal(spotlightOf(list, TODAY).key, 'c');
  assert.equal(spotlightOf(list.slice(0, 2), TODAY), null, 'high without evidence, evidence without high');
  assert.equal(spotlightOf([done('e', '2026-12-04', { impact: 'high', moved: { ...moved, date: '2026-12-09' } })], TODAY), null, 'evidence dated after today');
  assert.equal(page({ record: list }).spot.key, 'c');
  assert.equal(page({ record: [done('old', '2026-11-20', { impact: 'high', moved })] }).spot, null, 'finished outside the range');
});

test('the record begins on the first day anything was seen or done; many become few in round units', () => {
  assert.equal(startOf([todo('a', '2026-12-01'), todo('b', null)], [done('c', '2026-11-30', { seen: '2026-11-28' })]), '2026-11-28');
  assert.equal(startOf([]), null);
  const few = bundled([1, 2, 3], 12), many = bundled(Array.from({ length: 1300 }, (_, i) => i), 48);
  assert.equal(few.u, 1); assert.equal(few.groups.length, 3);
  assert.equal(many.u, 50); assert.equal(many.groups.length, 26); assert.equal(many.groups.flat().length, 1300);
  assert.deepEqual(bundled([1, 2, 3, 4, 5], 2), { u: 5, groups: [[1, 2, 3, 4, 5]] });
});

test('a picture to scale never rounds a count up: whole marks, and the fraction of one more', () => {
  assert.equal(unitFor(12, 12), 1); assert.equal(unitFor(64, 60), 2); assert.equal(unitFor(1300, 12), 200);
  assert.deepEqual(marksOf(4), { whole: 4, part: 0 }, 'unscaled, a mark each');
  assert.deepEqual(marksOf(5, 50), { whole: 0, part: 0.1 }, 'five at fifty to a mark is a tenth of one, not a mark');
  assert.deepEqual(marksOf(11, 2), { whole: 5, part: 0.5 });
  assert.deepEqual(marksOf(1300, 200), { whole: 6, part: 0.5 });
  assert.deepEqual(marksOf(0, 200), { whole: 0, part: 0 });
  // four done and one done are not the same picture under one key, and neither is a whole mark
  const four = marksOf(4, 200), one = marksOf(1, 200);
  assert.ok(four.part > one.part && four.whole === 0 && one.whole === 0);
  for (const [n, u] of [[1298, 50], [3, 50], [53, 2], [7, 5]]) { const m = marksOf(n, u); assert.ok(Math.abs((m.whole + m.part) * u - n) < 1e-9); }
});

test('people per area: everyone on its done to-dos once, the areas most done first, with what is still open there', () => {
  const P = page({ record: [done('a', '2026-12-03', { area: 'Web', people: ['Lea', 'Sam'] }), done('b', '2026-12-02', { area: 'Web', people: ['Sam'] }), done('c', '2026-12-02', { area: '', people: [] }), done('z', '2026-11-01', { area: 'Old' })], open: [todo('o', '2026-12-01', { area: 'Web' })] });
  assert.deepEqual(P.areas.map((a) => [a.area, a.done.length, a.open, a.people]), [['Web', 2, 1, ['Lea', 'Sam']], ['', 1, 0, []]]);
  assert.equal(P.done.length, 3);
});

test('the shelf: a column a day by impact, unrated apart from medium, and days before the record began marked so', () => {
  const P = page({ record: [done('a', '2026-12-03', { impact: 'high' }), done('b', '2026-12-03', { impact: null }), done('c', '2026-12-02')] });
  assert.deepEqual(P.shelf.tiers.map((t) => [t.key, t.max]), [['high', 1], ['medium', 1], ['none', 1]]);
  const thu = P.shelf.cols[5];
  assert.deepEqual([thu.by.high.length, thu.by.medium.length, thu.by.none.length, thu.items.length], [1, 0, 1, 2]);
  assert.deepEqual(P.shelf.cols.map((c) => c.before), [true, true, true, true, false, false, false], 'the record began on Wednesday');
  assert.equal(P.shelf.high.length, 1);
});

test('a done to-do is closed in GitHub when it merged a pull request, else where the automation closed it, else nowhere known', () => {
  assert.equal(closedIn(done('a', TODAY, { prs: [{ url: 'https://github.com/e/a/pull/1' }], closedIn: 'linear' })), 'github');
  assert.equal(closedIn(done('b', TODAY, { closedIn: 'linear' })), 'linear');
  assert.equal(closedIn(done('c', TODAY, { entry: 'slack' })), null, 'the tool it came in through is not where it was closed');
  const P = page({ record: [done('a', TODAY, { prs: [{ url: 'u' }] }), done('b', TODAY, { prs: [{ url: 'u' }] }), done('c', TODAY, { closedIn: 'linear' }), done('d', TODAY)] });
  assert.deepEqual(P.shelf.tools.map(([t, l]) => [t, l.length]), [['github', 2], ['linear', 1]]);
});

test('focused days: only working days the record holds meetings for, counted from the areas done in order', () => {
  const met = [{ day: '2026-12-02', n: 1, free: 300 }, { day: '2026-12-03', n: 5, free: 60 }, { day: '2026-11-20', n: 0, free: 540 }];
  const P = page({ met, record: [done('a', '2026-12-02'), done('b', '2026-12-03')] });
  assert.deepEqual(P.shelf.focus.known.map((f) => [f.day, f.focused]), [['2026-12-02', true], ['2026-12-03', false]]);
  assert.equal(P.shelf.focus.focused, 1);
  assert.equal(P.shelf.cols[6].focus.length, 0, 'today has no meetings read: no verdict');
  const weeks = page({ met, record: [done('a', '2026-11-20'), done('b', '2026-12-03')] }, 'weeks');
  assert.deepEqual(weeks.shelf.cols.map((c) => c.focus.length), [0, 0, 1, 0, 2]);
});

test('the level: the count over 7 days, the weekly pace over a longer range, and each badge with the to-dos it counts', () => {
  const week = Array.from({ length: 10 }, (_, i) => done(`w${i}`, i < 5 ? '2026-12-03' : '2026-12-02', { seen: i === 0 ? '2026-11-20' : i < 3 ? '2026-12-03' : '2026-12-01' }));
  const P = page({ record: week, open: [todo('o', '2026-12-01', { area: 'Web' })] });
  assert.equal(P.win.lv.at.name, 'Silver'); assert.equal(P.win.pace, null);
  assert.deepEqual(P.win.badges.map((b) => [b.key, b.items.length]), [['streak', 10], ['best', 5], ['quick', 2], ['clear', 10], ['rescue', 1]]);
  assert.deepEqual(P.win.badges.find((b) => b.key === 'clear').areas, ['Kit']);
  const long = page({ record: [...week, ...Array.from({ length: 4 }, (_, i) => done(`e${i}`, '2026-11-23'))] }, '14');
  assert.equal(long.win.pace, 7); assert.equal(long.win.lv.at.name, 'Bronze');
  assert.deepEqual(page({ record: [done('a', TODAY)] }).win.badges.map((b) => b.key), ['quick', 'clear'], 'one day done: no streak, no best day');
});

test('closing times: a row for each number of days, the unknown apart and never the same day; wide spreads in spans', () => {
  const P = page({ record: [done('a', '2026-12-03'), done('b', '2026-12-03', { seen: '2026-12-01' }), done('c', '2026-12-02', { seen: '2026-11-30' }), done('d', '2026-12-02', { seen: null })] });
  assert.deepEqual(P.speed.rows.map((r) => [r.from, r.to, r.items.map((x) => x.key)]), [[0, 0, ['a']], [2, 2, ['b', 'c']]]);
  assert.deepEqual(P.speed.unknown.map((x) => x.key), ['d']);
  assert.equal(P.speed.mid, 2); assert.equal(P.speed.slow, 2);
  const wide = page({ record: [0, 1, 2, 3, 5, 9, 20].map((n, i) => done(`k${i}`, '2026-12-03', { seen: `2026-11-${String(33 - n).padStart(2, '0')}`.replace('2026-11-33', '2026-12-03').replace('2026-11-32', '2026-12-02').replace('2026-11-31', '2026-12-01') })) });
  assert.deepEqual(wide.speed.rows.map((r) => [r.from, r.to, r.items.length]), [[0, 0, 1], [1, 1, 1], [2, 3, 2], [4, 7, 1], [8, 14, 1], [15, Infinity, 1]]);
  assert.equal(page({}).speed.mid, null);
});

test('done and open by area and by type: member lists, what has no label in its own row, open ones by state', () => {
  const P = page({ record: [done('a', '2026-12-03', { area: 'Web' }), done('b', '2026-12-03', { area: 'Web', type: '' })], open: [todo('o1', '2026-12-01', { area: 'Web', state: 'waiting' }), todo('o2', '2026-12-01', { area: '', state: 'flight' }), todo('o3', '2026-12-01', { area: '' })] });
  assert.deepEqual(P.mix.area.map((r) => [r.label, r.done.length, r.open.length, r.parts]), [['Web', 2, 1, { waiting: 1 }], ['', 0, 2, { flight: 1, todo: 1 }]]);
  assert.deepEqual(P.mix.type.map((r) => [r.label, r.done.length, r.open.length]), [['Design', 1, 3], ['', 1, 0]]);
});

test('what came in: everything first seen in the range, by the tool it came through and by who started it, the unknown apart', () => {
  const P = page({ open: [todo('a', '2026-12-01'), todo('b', '2026-12-02', { entry: 'linear', origin: 'self-started' }), todo('c', '2026-11-01')], aside: [todo('s', '2026-12-03', { entry: null, origin: null })], record: [done('d', '2026-12-03', { seen: '2026-12-02' }), done('e', '2026-12-03', { seen: '2026-11-10' })] });
  assert.equal(P.came.all.length, 4, 'a snoozed one still came in; an old one done this week did not');
  assert.deepEqual(P.came.tools.map(([t, l]) => [t, l.length]), [['slack', 2], ['linear', 1], [null, 1]]);
  assert.deepEqual([P.came.origins.asked.length, P.came.origins.own.length, P.came.origins.unknown.length], [2, 1, 1]);
  // a record that began inside the range: what it held that first day is where the count starts, not what came in
  const young = page({ open: [todo('a', '2026-12-02'), todo('b', '2026-12-02'), todo('c', '2026-12-03')] });
  assert.equal(young.start, '2026-12-02');
  assert.deepEqual([young.came.all.map((x) => x.id), young.pile.came.map((x) => x.id)], [['c'], ['c']], 'the same count as the pile\'s');
});

test('the pile at each day\'s end, and what moved it beyond what came in and what was done, with no cause given', () => {
  const P = page({ open: [todo('a', '2026-11-20'), todo('b', '2026-12-02')], aside: [todo('s', '2026-11-25')], record: [done('d', '2026-12-03', { seen: '2026-11-22' })] });
  assert.deepEqual(P.pile.points.map((p) => p.level), [3, 3, 3, 3, 3, 4, 3, 2], 'the day before the range, then each of its seven days');
  assert.deepEqual(P.pile.points.map((p) => p.other), [0, 0, 0, 0, 0, 0, 0, -1], 'the snoozed one left today, by neither door');
  assert.deepEqual([P.pile.then, P.pile.now, P.pile.net, P.pile.came.length, P.pile.done.length, P.pile.other], [3, 2, -1, 1, 1, -1]);
  assert.equal(P.pile.net, P.pile.came.length - P.pile.done.length + P.pile.other);
});

test('the pile never claims a count before the record began: it is compared from the first point it knows', () => {
  const P = page({ open: [todo('a', '2026-12-02'), todo('b', '2026-12-03')], record: [done('d', '2026-12-03', { seen: '2026-12-02' })] });
  assert.equal(P.start, '2026-12-02'); assert.equal(P.pile.from, 5);
  assert.deepEqual(P.pile.points.map((p) => p.known), [false, false, false, false, false, true, true, true]);
  assert.deepEqual([P.pile.then, P.pile.now, P.pile.net, P.pile.came.length, P.pile.done.length], [2, 2, 0, 1, 1]);
});

test('open by state, oldest first by days actually open, an unknown age last; over a week means eight days or more', () => {
  const P = page({ open: [todo('n', TODAY), todo('w', '2026-11-27'), todo('e', '2026-11-26'), todo('x', '2026-10-01', { state: 'waiting' }), todo('u', null), todo('m', '2026-11-20', { state: 'maybe' })] });
  assert.deepEqual(P.states.map((s) => [s.state, s.items.map((x) => [x.t.id, x.age])]), [['todo', [['e', 8], ['w', 7], ['n', 0], ['u', null]]], ['waiting', [['x', 64]]], ['maybe', [['m', 14]]]]);
  assert.deepEqual(P.old.map((x) => [x.t.id, x.age]), [['x', 64], ['m', 14], ['e', 8]]);
});

test('nothing done, one to-do, nothing at all: every part is still there, empty', () => {
  const none = page({});
  assert.deepEqual([none.done.length, none.areas.length, none.spot, none.shelf.tiers.length, none.win.lv.at, none.win.badges.length, none.speed.rows.length, none.mix.area.length, none.came.all.length, none.states.length, none.old.length, none.pile.net], [0, 0, null, 0, null, 0, 0, 0, 0, 0, 0, 0]);
  const one = page({ open: [todo('a', TODAY)] });
  assert.deepEqual([one.states.length, one.pile.now, one.came.all.length, one.mix.area[0].open.length], [1, 1, 0, 1]);
});
