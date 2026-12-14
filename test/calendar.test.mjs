// Blocking time (app/record/calendar.mjs): a planned slot as the one Google Calendar call that makes a busy focus-time
// event, and the event's id and link from the connector's answer. Nothing here calls a connector.   node --test test/*.test.mjs
import './berlin.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { blockCall, eventOf, zoneOf } from '../app/record/calendar.mjs';
test('Block this time: a busy focus-time event in the owner\'s calendar, at the slot\'s wall time in the config\'s zone', () => {
  // the reader's clock is Berlin (the checks run in it): 10:00–10:45 there
  const c = blockCall({ day: '2026-12-07', s: 600, e: 645 }, { title: 'Write the hiring post', link: 'https://www.notion.so/0123', timeZone: 'Europe/Berlin' });
  assert.deepEqual(c, { via: 'calendar', tool: 'create_event', input: { summary: 'Write the hiring post', startTime: '2026-12-07T10:00:00', endTime: '2026-12-07T10:45:00', timeZone: 'Europe/Berlin', eventType: 'FOCUS_TIME', availability: 'AVAILABILITY_BUSY', description: 'From Fetch', calendarId: 'primary', visibility: 'private', focusTimeProperties: { autoDeclineMode: 'declineOnlyNewConflictingInvitations' }, notificationLevel: 'NONE' } });
  assert.ok(!('attendees' in c.input), 'nobody is invited');
  // the same instant, written in another zone the config names
  const ny = blockCall({ day: '2026-12-07', s: 600, e: 645 }, { title: 'X', timeZone: 'America/New_York' }).input;
  assert.deepEqual([ny.startTime, ny.endTime, ny.timeZone], ['2026-12-07T04:00:00', '2026-12-07T04:45:00', 'America/New_York']);
  // a slot to the end of the day ends at midnight, the next day
  assert.equal(blockCall({ day: '2026-12-07', s: 1410, e: 1440 }, { title: 'X', timeZone: 'Europe/Berlin' }).input.endTime, '2026-12-08T00:00:00');
  // a config not filled in, or not a zone: the reader's own
  assert.equal(zoneOf('__TIMEZONE__'), Intl.DateTimeFormat().resolvedOptions().timeZone);
  assert.equal(zoneOf('Not/AZone'), null);
});

test('the event made: its id and its link, wherever the connector puts them', () => {
  assert.deepEqual(eventOf({ id: 'abc123', htmlLink: 'https://calendar.google.com/calendar/event?eid=abc' }), { id: 'abc123', url: 'https://calendar.google.com/calendar/event?eid=abc' });
  assert.deepEqual(eventOf({ event: { id: 'abc123', htmlLink: 'https://calendar.google.com/calendar/event?eid=x' } }), { id: 'abc123', url: 'https://calendar.google.com/calendar/event?eid=x' });
  assert.deepEqual(eventOf({ ok: true }), { id: null, url: null });
  assert.deepEqual(eventOf({ id: 'a', htmlLink: 'javascript:alert(1)' }), { id: 'a', url: null });
});

test('no off-site or non-event links', () => {
  for (const htmlLink of ['https://calendar.google.com.evil.example/calendar/event?eid=a', 'https://calendar.google.com/', 'https://google.com@example.com/']) assert.equal(eventOf({ id: 'a', htmlLink }).url, null);
});
