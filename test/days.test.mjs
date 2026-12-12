// The page's reckoning (app/days.mjs): snooze words, suggested slots, the moment.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { busyMinutes, fit, momentOf, parseSnooze, whenText, earlierPages } from '../app/days.mjs';

const fri = { today: '2026-12-04', now: 9 * 60 + 40 };
const said = (words, ctx = fri) => { const w = parseSnooze(words, ctx); return w && whenText(w, ctx.today); };

test('snooze words become an exact time', () => {
  assert.equal(said('4 pm'), 'today, 16:00');
  assert.equal(said('16:30'), 'today, 16:30');
  assert.equal(said('later'), 'today, 18:00');
  assert.equal(said('tomorrow'), 'Mon 7 Dec, 9:00', 'tomorrow on a Friday is the next working day');
  assert.equal(said('Friday'), 'Fri 11 Dec, 9:00', 'a weekday named on that weekday is the next one');
  assert.equal(said('wed 2pm'), 'Wed 9 Dec, 14:00');
  assert.equal(said('2 days'), 'Mon 7 Dec, 9:00', 'a count of days lands on a working day');
  assert.equal(said('3 hours'), 'today, 12:40');
  assert.equal(said('next week'), 'Mon 7 Dec, 9:00');
});
test('a time that has passed today moves to the next working day', () => assert.equal(said('8 am'), 'Mon 7 Dec, 8:00'));
test('words that name no time are refused', () => { for (const w of ['', 'soon', 'whenever', '25:00']) assert.equal(parseSnooze(w, fri), null, w); });

test('suggested slots fill the gaps in order and leave out what does not fit', () => {
  const meetings = [{ s: 11 * 60 + 15, e: 12 * 60 }, { s: 12 * 60, e: 17 * 60 + 30 }];
  const got = fit([{ id: 'a', len: 45 }, { id: 'b', len: 60 }, { id: 'c', len: 30 }], meetings, 9 * 60 + 45);
  assert.deepEqual(got, { a: { s: 585, e: 630 }, c: { s: 630, e: 660 } }, 'b (an hour) has no room before 18:00; c takes the gap b left');
});

test('the moment follows the clock and the meetings', () => {
  const meetings = [{ s: 11 * 60 + 15, e: 12 * 60 }, { s: 12 * 60 + 30, e: 13 * 60 }, { s: 15 * 60, e: 15 * 60 + 30 }];
  assert.equal(momentOf(9 * 60 + 40, meetings).kind, 'morning');
  assert.deepEqual([momentOf(12 * 60 + 18, meetings).kind, momentOf(12 * 60 + 18, meetings).gap], ['meeting', 12]);
  assert.deepEqual([momentOf(14 * 60 + 5, meetings).kind, momentOf(14 * 60 + 5, meetings).gap], ['gap', 55]);
  assert.equal(momentOf(17 * 60 + 5, meetings).kind, 'close');
});

test('busy time counts an overlap once and stays inside the stretch', () => {
  const blocks = [{ s: 600, e: 660 }, { s: 630, e: 690 }, { s: 1020, e: 1140 }];
  assert.equal(busyMinutes(blocks, 580, 1080), 90 + 60, 'the two that overlap cover 90; the last is cut at the stretch\'s end');
  assert.equal(busyMinutes(blocks, 640, 700), 50);
  assert.equal(busyMinutes([], 540, 1080), 0);
});

test('earlierPages leaves no day out: a weekend goes with the week before it, the earliest page reaches the first day', () => {
  // a Friday, the record beginning the Thursday of the week before
  assert.deepEqual(earlierPages('2026-12-04', '2026-11-26'), [{ from: '2026-11-27', to: '2026-12-03' }, { from: '2026-11-20', to: '2026-11-26' }]);
  // a Monday, the only earlier day a Sunday: one page, and the Sunday is on it
  assert.deepEqual(earlierPages('2026-12-07', '2026-12-06'), [{ from: '2026-11-30', to: '2026-12-06' }]);
  // the record begins on a Saturday before its first working day: the earliest page starts there
  assert.deepEqual(earlierPages('2026-11-30', '2026-11-21'), [{ from: '2026-11-21', to: '2026-11-29' }]);
  assert.deepEqual(earlierPages('2026-12-04', null), []);
  assert.deepEqual(earlierPages('2026-12-04', '2026-12-04'), []);
});
