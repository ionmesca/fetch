// The owner's primary calendar only. No guests, conference or invitation updates.
import { at } from '../days.mjs';

export function zoneOf(tz) {
  if (tz && !/^__/.test(tz)) { try { new Intl.DateTimeFormat('en-GB', { timeZone: tz }); return tz; } catch { return null; } }
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}
/** A minute of a day on the reader's clock (the page's slots are), as the wall time in `tz` the connector takes:
 * "2026-12-07T10:30:00", no offset (the event's timeZone says where). */
function wall(day, min, tz) {
  const d = at(day, Math.floor(min / 60), min % 60);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00`;
}
export function blockCall(slot, { title, timeZone }) {
  const tz = zoneOf(timeZone);
  if (!tz) throw new RangeError('Invalid calendar time zone');
  return { via: 'calendar', tool: 'create_event', input: { summary: String(title || 'Focus time'), startTime: wall(slot.day, slot.s, tz), endTime: wall(slot.day, slot.e, tz), timeZone: tz, eventType: 'FOCUS_TIME', availability: 'AVAILABILITY_BUSY', description: 'From Fetch', calendarId: 'primary', visibility: 'private', focusTimeProperties: { autoDeclineMode: 'declineOnlyNewConflictingInvitations' }, notificationLevel: 'NONE' } };
}
/** The event the connector made, from its answer: its id and its link (either can be missing). */
export function eventOf(p) {
  const e = p?.event && typeof p.event === 'object' ? p.event : p || {};
  const id = typeof e.id === 'string' && e.id ? e.id : typeof e.eventId === 'string' && e.eventId ? e.eventId : null;
  const url = [e.htmlLink, e.url, e.link].find(calendarLink) || null;
  return { id: id?.trim() || null, url };
}
export function calendarLink(url) {
  return typeof url === 'string' && /^https:\/\/(?:calendar|www)\.google\.com\/calendar\/(?:u\/\d+\/)?(?:event\?[^#]*\beid=[^&#]+|r\/event\/[^/?#]+)/i.test(url);
}
