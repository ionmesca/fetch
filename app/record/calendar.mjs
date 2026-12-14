// BLOCKING TIME. The one call that puts a planned time in the person's Google Calendar, and the event it made. The page
// blocks a time only when the person presses Block this time (and confirms); the scheduled agent never writes to a
// calendar (docs/adr/0017-the-page-blocks-time-on-the-owners-press.md). Its interface:
//   blockCall(slot, { title, link, timeZone })  → { via: 'calendar', tool, input }: a planned slot as a busy focus-time
//                                   event in the person's Google Calendar ("Block this time")
//   eventOf(payload)                → { id, url } of the event the connector made (either may be null)
//   zoneOf(tz)                      → the IANA zone the event is written in
//   CALENDAR                        the connector, by its default server name, and the words for it

import { at } from '../days.mjs';

export const CALENDAR = { server: 'Google_Calendar', name: 'Google Calendar', still: 'The time stays planned here.' };

/** A time zone the person's clock can be written in: the config's (`timezone`, an IANA name) when it is one, else the
 * reader's own. */
export function zoneOf(tz) {
  if (tz && !/^__/.test(tz)) { try { new Intl.DateTimeFormat('en-GB', { timeZone: tz }); return tz; } catch { /* not a zone */ } }
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}
/** A minute of a day on the reader's clock (the page's slots are), as the wall time in `tz` the connector takes:
 * "2026-12-07T10:30:00", no offset (the event's timeZone says where). */
function wall(day, min, tz) {
  const d = at(day, Math.floor(min / 60), min % 60);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00`;
}
/** The call that puts a planned slot ({ day, s, e }, minutes on the reader's clock) in the person's own Google
 * Calendar: a focus-time event, busy, titled after the to-do, with the way back to it in its description. Nobody is
 * invited and nobody is told. */
export function blockCall(slot, { title, link, timeZone }) {
  const tz = zoneOf(timeZone);
  const description = [`Planned in Fetch: ${title}`, link].filter(Boolean).join('\n');
  return { via: 'calendar', tool: 'create_event', input: { summary: String(title || 'Focus time'), startTime: wall(slot.day, slot.s, tz), endTime: wall(slot.day, slot.e, tz), timeZone: tz, eventType: 'FOCUS_TIME', availability: 'AVAILABILITY_BUSY', description, notificationLevel: 'NONE' } };
}
/** The event the connector made, from its answer: its id and its link (either can be missing). */
export function eventOf(p) {
  const e = p?.event && typeof p.event === 'object' ? p.event : p || {};
  const id = typeof e.id === 'string' && e.id ? e.id : typeof e.eventId === 'string' && e.eventId ? e.eventId : null;
  const url = [e.htmlLink, e.url, e.link].find((u) => typeof u === 'string' && /^https:\/\//.test(u)) || null;
  return { id, url };
}
