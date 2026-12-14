// Blocking time (app/record/calendar.mjs): a planned slot as the one Google Calendar call that makes a private busy
// event, and the event's id and link from the connector's answer. Nothing here calls a connector.   node --test test/*.test.mjs
import './berlin.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { blockCall, eventOf, zoneOf, acceptsBlock, matchesBlock } from '../app/record/calendar.mjs';
test('Block this time: a private busy event in the owner\'s calendar, at the slot\'s wall time in the config\'s zone', () => {
  // the reader's clock is Berlin (the checks run in it): 10:00–10:45 there
  const c = blockCall({ day: '2026-12-07', s: 600, e: 645 }, { title: 'Write the hiring post', link: 'https://www.notion.so/0123', timeZone: 'Europe/Berlin' });
  assert.deepEqual(c, { via: 'calendar', tool: 'create_event', input: { summary: 'Write the hiring post', startTime: '2026-12-07T10:00:00', endTime: '2026-12-07T10:45:00', timeZone: 'Europe/Berlin', eventType: 'DEFAULT', availability: 'AVAILABILITY_BUSY', description: 'From Fetch', calendarId: 'primary', visibility: 'private', notificationLevel: 'NONE' } });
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

test('the declaration must accept every field and allow a solo event', () => {
  const input = blockCall({ day: '2026-12-07', s: 600, e: 630 }, { title: 'Review', timeZone: 'Europe/Berlin' }).input;
  const properties = Object.fromEntries(Object.keys(input).map(k => [k, { type: 'string' }]));
  assert.equal(acceptsBlock({ properties }, input), true);
  for (const key of Object.keys(input)) {
    const fields = { ...properties };
    delete fields[key];
    assert.equal(acceptsBlock({ properties: fields }, input), false);
  }
  assert.equal(acceptsBlock({ properties: { ...properties, visibility: { type: 'string', enum: ['public'] } } }, input), false);
  assert.equal(acceptsBlock({ properties, required: ['attendees'] }, input), false);
});

test('Calendar may echo the same instants with offsets, but never a different time or a guest', () => {
  const input = blockCall({ day: '2026-12-07', s: 600, e: 630 }, { title: 'Review', timeZone: 'Europe/Berlin' }).input;
  const start = Date.parse('2026-12-07T09:00:00Z'), end = start + 1800000;
  const event = { start: { dateTime: new Date(start).toISOString() }, end: { dateTime: new Date(end).toISOString() }, status: 'confirmed', visibility: 'private', transparency: 'opaque' };
  assert.ok(matchesBlock(event, input, start, end));
  for (const patch of [{ attendees: [{}] }, { conferenceData: {} }, { calendarId: 'other' }, { transparency: 'transparent' }, { start: event.end }])
    assert.equal(matchesBlock({ ...event, ...patch }, input, start, end), false);
});
