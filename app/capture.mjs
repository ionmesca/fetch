// CAPTURE. A to-do typed in one line ("Send Juno the deck by Friday"), read as its title and its days. Pure: no DOM, no
// clock but the day it is handed, so it is tested without waiting for one. main.js offers the line as a to-do in
// Quick action and says the days back on that row as they are typed; the record (app/record/index.mjs, add) saves it.
//
// Interface:
//   parseCapture(text, { today })  → { title, due, doOn, marks }: `due` and `doOn` are day keys or null, `title` the words
//                                    left once the day phrases are taken out, `marks` each phrase taken ({ field, text,
//                                    day }) in the order it stands in the text
//   saidOf(parsed, today)          the days said back, as Quick action's add row shows them before saving: "Due Fri 18 Dec · Do on today"
//   todayIn(zone, at)              the day it is at `at` in the IANA time zone `zone` (the page config's `timezone`);
//                                  the reader's own day when the zone is missing or unknown
//
// The rules, so the page never guesses where it cannot tell:
//   - "by", "before", or "due" (alone, or as "due by" or "due on") and a day set Due; "on" alone and a day sets Do on.
//   - A day with no word before it sets Do on only at the start or the end of the line ("tomorrow call Sam", "Call Sam
//     Mon"): in the middle it is part of the title ("Prepare Friday demo").
//   - The days: today, tonight, tomorrow, next week (its Monday), a weekday (the next one after today: "Friday" said on
//     a Friday is next week's), "next <weekday>" (that day of next week), "this <weekday>" (this week's, else the next),
//     "in 3 days", "in 2 weeks", a date ("3 Jan", "3rd of January", "Jan 3", with or without a year: without one, the
//     next such date from today), and a day key (2026-12-20).
//   - Of two phrases for one field, the last stands; the others stay in the title.
import { addDays, dayShort } from './days.mjs';

const WEEKDAYS = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, weds: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6 };
const MONTHS = { jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12 };
const alt = (o) => Object.keys(o).sort((a, b) => b.length - a.length).join('|');
const WD = alt(WEEKDAYS), MO = alt(MONTHS), ORD = '(?:st|nd|rd|th)?';
/** One day phrase. Groups: named (today, tomorrow…), (next|this) weekday, in N unit, a day key, day month [year], month day [year]. */
const DAY = `(today|tonight|tomorrow|tmrw|tmr|next week)|(?:(next|this)\\s+)?(${WD})|in\\s+(\\d{1,2})\\s+(days?|weeks?)|(\\d{4}-\\d{2}-\\d{2})|(\\d{1,2})${ORD}\\s+(?:of\\s+)?(${MO})(?:\\s+(\\d{4}))?|(${MO})\\s+(\\d{1,2})${ORD}(?:,?\\s+(\\d{4}))?`;
const EDGE_L = '(?<![\\p{L}\\p{N}])', EDGE_R = '(?![\\p{L}\\p{N}])';
const WORD = '(due\\s+by|due\\s+on|due|by|before|on)';
const KEYED = new RegExp(`${EDGE_L}${WORD}\\s+(?:${DAY})${EDGE_R}`, 'giu');
const AT_START = new RegExp(`^(?:${DAY})${EDGE_R}`, 'iu');
// a day at the end that a word of its own stands before ("by Tue" left over from two) is no bare day
const AT_END = new RegExp(`${EDGE_L}(?<!(?:^|[^\\p{L}\\p{N}])(?:by|due|before|on)\\s+)(?:${DAY})$`, 'iu');

const pad = (n) => String(n).padStart(2, '0');
const dow = (key) => new Date(`${key}T12:00:00Z`).getUTCDay();
const real = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
const keyOf = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
/** The next `want` weekday after `from` (never `from` itself). */
const nextDow = (from, want) => { let k = addDays(from, 1); while (dow(k) !== want) k = addDays(k, 1); return k; };
/** Monday of the week after the one `today` is in (weeks start on Monday). */
const nextMonday = (today) => nextDow(today, 1);
/** A date with no year: this year's when it is today or later, else next year's. Null when it is no date. */
function yearless(today, m, d) {
  const y = Number(today.slice(0, 4));
  for (const year of [y, y + 1]) if (real(year, m, d) && keyOf(year, m, d) >= today) return keyOf(year, m, d);
  return real(y + 1, m, d) ? keyOf(y + 1, m, d) : null;
}
/** The day a phrase's groups (from DAY, starting at `g`) name, or null. */
function dayOf(m, g, today) {
  const [named, which, wd, n, unit, iso, d1, mo1, y1, mo2, d2, y2] = m.slice(g, g + 12);
  if (named) {
    const w = named.toLowerCase();
    if (w === 'today' || w === 'tonight') return today;
    if (w === 'next week') return nextMonday(today);
    return addDays(today, 1);
  }
  if (wd) {
    const want = WEEKDAYS[wd.toLowerCase()], ahead = nextDow(today, want), mode = (which || '').toLowerCase();
    if (mode === 'next') { const mon = nextMonday(today); return addDays(mon, (want + 6) % 7); }
    if (mode === 'this') return dow(today) === want ? today : ahead;
    return ahead;
  }
  if (n) return addDays(today, Number(n) * (/^week/i.test(unit) ? 7 : 1));
  if (iso) { const [y, mm, dd] = iso.split('-').map(Number); return real(y, mm, dd) ? iso : null; }
  const day = Number(d1 || d2), month = MONTHS[(mo1 || mo2 || '').toLowerCase()], year = Number(y1 || y2) || null;
  if (!month || !day) return null;
  if (year) return real(year, month, day) ? keyOf(year, month, day) : null;
  return yearless(today, month, day);
}
/** The words left once phrases are cut out: spaces closed up, stray joiners at the ends dropped. */
const tidy = (s) => s.replace(/\s{2,}/g, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/^[\s,;:–—-]+|[\s,;:–—-]+$/g, '').trim();

/** A line as a to-do: its title, its Due and Do on, and the phrases they came from. */
export function parseCapture(text, { today }) {
  const line = String(text ?? '').replace(/\s+/g, ' ').trim();
  const found = [];
  for (const m of line.matchAll(KEYED)) {
    const day = dayOf(m, 2, today); if (!day) continue;
    found.push({ field: /^on$/i.test(m[1]) ? 'doOn' : 'due', text: m[0], day, at: m.index, end: m.index + m[0].length });
  }
  // the last phrase of each field stands; an earlier one stays in the title
  const last = (f) => found.filter((x) => x.field === f).pop();
  const keep = [last('due'), last('doOn')].filter(Boolean);
  if (!keep.some((x) => x.field === 'doOn')) {
    // a bare day at either end of what is left, the end first ("tomorrow call Sam Fri": Fri)
    const rest = cut(line, keep);
    for (const re of [AT_END, AT_START]) {
      const m = re.exec(rest.text); if (!m) continue;
      const day = dayOf(m, 1, today); if (!day) continue;
      const at = rest.map(m.index), end = rest.map(m.index + m[0].length - 1) + 1;
      keep.push({ field: 'doOn', text: line.slice(at, end), day, at, end });
      break;
    }
  }
  keep.sort((a, b) => a.at - b.at);
  const title = tidy(cut(line, keep).text);
  const of = (f) => keep.find((x) => x.field === f)?.day || null;
  return { title, due: of('due'), doOn: of('doOn'), marks: keep.map(({ field, text: t, day }) => ({ field, text: t, day })) };
}
/** `line` with the spans of `marks` taken out, and a map from a place in what is left back to its place in `line`. The
 * ends of what is left are trimmed, so a bare day can be found at either end. */
function cut(line, marks) {
  let text = '', places = [];
  for (let i = 0; i < line.length; i++) {
    if (marks.some((x) => i >= x.at && i < x.end)) { if (text && text.at(-1) !== ' ') { text += ' '; places.push(i); } continue; }
    text += line[i]; places.push(i);
  }
  const lead = text.length - text.trimStart().length;
  text = text.trim(); places = places.slice(lead, lead + text.length);
  return { text, map: (i) => places[i] };
}
/** A day as the add row says it: today, tomorrow, else "Fri 18 Dec". */
const dayWord = (day, today) => (day === today ? 'today' : day === addDays(today, 1) ? 'tomorrow' : dayShort(day));
/** The parsed days said back, for the add row to show before saving; '' when the line names none. */
export function saidOf(p, today) {
  return [p.due && `Due ${dayWord(p.due, today)}`, p.doOn && `Do on ${dayWord(p.doOn, today)}`].filter(Boolean).join(' · ');
}
/** The day it is in a time zone, as a day key. */
export function todayIn(zone, at = new Date()) {
  if (zone && typeof zone === 'string' && !zone.startsWith('__')) {
    try {
      const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(at).map((p) => [p.type, p.value]));
      if (parts.year && parts.month && parts.day) return `${parts.year}-${parts.month}-${parts.day}`;
    } catch { /* an unknown zone: the reader's own day */ }
  }
  return keyOf(at.getFullYear(), at.getMonth() + 1, at.getDate());
}
