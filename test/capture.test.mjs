// How a to-do typed in Quick action is read (app/capture.mjs): the title, Due and Do on, and the days said back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCapture, saidOf, todayIn } from '../app/capture.mjs';

const MON = '2026-12-14', FRI = '2026-12-18';
const read = (text, today = MON) => { const p = parseCapture(text, { today }); return { title: p.title, due: p.due, doOn: p.doOn }; };

test('"by" and a day set Due, and the phrase leaves the title', () => {
  assert.deepEqual(read('Send Juno the deck by Friday'), { title: 'Send Juno the deck', due: FRI, doOn: null });
  assert.deepEqual(read('Send the deck by fri'), { title: 'Send the deck', due: FRI, doOn: null });
  assert.deepEqual(read('Renew the licence due Wed'), { title: 'Renew the licence', due: '2026-12-16', doOn: null });
  assert.deepEqual(read('File the report due by tomorrow'), { title: 'File the report', due: '2026-12-15', doOn: null });
  assert.deepEqual(read('Book the room before 3 Jan'), { title: 'Book the room', due: '2027-01-03', doOn: null });
});

test('"due on" a day is a deadline like "due" a day; "on" alone is the day to do it', () => {
  for (const w of ['due on Friday', 'due Friday', 'due by Friday', 'Due On fri', 'due  on 18 Dec']) assert.deepEqual(read(`Send the deck ${w}`), { title: 'Send the deck', due: FRI, doOn: null }, w);
  assert.deepEqual(read('Send the deck on Friday'), { title: 'Send the deck', due: null, doOn: FRI });
  assert.deepEqual(read('Due on Friday: send the deck'), { title: 'send the deck', due: FRI, doOn: null });
  assert.deepEqual(read('Send the deck on Wed, due on Friday'), { title: 'Send the deck', due: FRI, doOn: '2026-12-16' });
  assert.deepEqual(read('Send the deck due on Tue by Friday'), { title: 'Send the deck due on Tue', due: FRI, doOn: null }, 'two deadlines: the last stands');
  assert.deepEqual(read('Send the deck due on Friday', FRI), { title: 'Send the deck', due: '2026-12-25', doOn: null }, 'said on a Friday, the next one');
  assert.equal(saidOf(parseCapture('Send the deck due on Friday', { today: MON }), MON), 'Due Fri 18 Dec');
});

test('a bare day at either end, or "on" and a day, sets Do on', () => {
  assert.deepEqual(read('Call Sam tomorrow'), { title: 'Call Sam', due: null, doOn: '2026-12-15' });
  assert.deepEqual(read('tomorrow call Sam'), { title: 'call Sam', due: null, doOn: '2026-12-15' });
  assert.deepEqual(read('Review the copy today'), { title: 'Review the copy', due: null, doOn: MON });
  assert.deepEqual(read('Draft the agenda Mon'), { title: 'Draft the agenda', due: null, doOn: '2026-12-21' }, 'Monday said on a Monday is next week\'s');
  assert.deepEqual(read('Plan the offsite on 3 Jan'), { title: 'Plan the offsite', due: null, doOn: '2027-01-03' });
  assert.deepEqual(read('Plan the offsite next week'), { title: 'Plan the offsite', due: null, doOn: '2026-12-21' });
});

test('a day in the middle with no word before it stays in the title', () => {
  assert.deepEqual(read('Prepare Friday demo'), { title: 'Prepare Friday demo', due: null, doOn: null });
  assert.deepEqual(read('Prepare Friday demo by Thu'), { title: 'Prepare Friday demo', due: '2026-12-17', doOn: null });
});

test('both fields in one line, each from its own phrase', () => {
  assert.deepEqual(read('Draft the plan on Tue by Friday'), { title: 'Draft the plan', due: FRI, doOn: '2026-12-15' });
  assert.deepEqual(read('tomorrow: write the brief, by Thursday'), { title: 'write the brief', due: '2026-12-17', doOn: '2026-12-15' });
});

test('the days: weekdays, next and this, counts, dates and day keys', () => {
  const day = (w, today = FRI) => parseCapture(`Do it ${w}`, { today }).doOn;
  assert.equal(day('Friday'), '2026-12-25', 'Friday said on a Friday is the next one');
  assert.equal(day('this Friday'), FRI, 'this Friday on a Friday is today');
  assert.equal(day('this Mon'), '2026-12-21');
  assert.equal(day('next Tuesday'), '2026-12-22', 'next <weekday> is that day of next week');
  assert.equal(day('next week'), '2026-12-21');
  assert.equal(day('in 3 days'), '2026-12-21');
  assert.equal(day('in 2 weeks'), '2027-01-01');
  assert.equal(day('3rd of January'), '2027-01-03');
  assert.equal(day('Jan 3rd'), '2027-01-03');
  assert.equal(day('December 20'), '2026-12-20', 'a date ahead this year is this year\'s');
  assert.equal(day('18 Dec'), FRI, 'today\'s date is today');
  assert.equal(day('17 Dec'), '2027-12-17', 'a date already past is next year\'s');
  assert.equal(day('3 March 2027'), '2027-03-03');
  assert.equal(day('2027-02-01'), '2027-02-01');
  assert.equal(day('tonight'), FRI);
});

test('words that name no day are left alone', () => {
  for (const w of ['Fix the Monday-morning report', 'Order 30 Mayan pots', 'Ask about the sunday school', 'Call 31 Feb', 'Read the 2026-13-01 note', 'monkey business']) {
    const p = parseCapture(w, { today: MON });
    assert.equal(p.due, null, w); assert.equal(p.doOn, null, w); assert.equal(p.title, w, w);
  }
});

test('of two phrases for one field the last stands, the earlier stays in the title', () => {
  assert.deepEqual(read('Move the call by Tue by Friday'), { title: 'Move the call by Tue', due: FRI, doOn: null });
});

test('a line that is only a day has no title', () => {
  assert.deepEqual(read('tomorrow'), { title: '', due: null, doOn: '2026-12-15' });
  assert.deepEqual(read('   '), { title: '', due: null, doOn: null });
});

test('the marks say which words were read as which field, in order', () => {
  const p = parseCapture('Draft the plan on Tue by Friday', { today: MON });
  assert.deepEqual(p.marks, [{ field: 'doOn', text: 'on Tue', day: '2026-12-15' }, { field: 'due', text: 'by Friday', day: FRI }]);
});

test('the days are said back before saving', () => {
  assert.equal(saidOf(parseCapture('Send the deck by Friday', { today: MON }), MON), 'Due Fri 18 Dec');
  assert.equal(saidOf(parseCapture('Call Sam tomorrow by today', { today: MON }), MON), 'Due today · Do on tomorrow');
  assert.equal(saidOf(parseCapture('Call Sam', { today: MON }), MON), '');
});

test('today is the day in the person\'s time zone', () => {
  const at = new Date('2026-12-14T23:30:00Z'); // past midnight in Berlin, still the evening before in New York
  assert.equal(todayIn('Europe/Berlin', at), '2026-12-15');
  assert.equal(todayIn('America/New_York', at), '2026-12-14');
  const local = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
  assert.equal(todayIn('Not/A_zone', at), local, 'an unknown zone is the reader\'s own day');
  assert.equal(todayIn('__TIMEZONE__', at), local, 'a page whose zone was never filled in is the reader\'s own day');
  assert.equal(todayIn(null, at), local);
});
