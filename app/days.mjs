// DAYS. Every date on the page, in one module: day keys ('YYYY-MM-DD'), the reader's clock, and the page's own
// reckoning. Every date is local to the reader; a time is an ISO string.
//
// The clock: now() and todayKey() read it, and so does what counts from today (dIdx, stamp, workdays). The page runs
// on the real clock; setNow() pins it for a test or a check. The record module (app/record/) and the page's text use
// this part.
//
// The reckoning has no clock of its own: every function takes the day (a key) and the minute of the day it should
// treat as now, so the page can be shown at any moment and tested without waiting for one. main.js and signals.mjs
// use this part.
//   fit(todos, meetings, from)        the first free stretch for each to-do, in order: the suggested slots
//   momentOf(now, meetings)           which of the four moments it is: morning, meeting, gap, close
//   parseSnooze(words, { today, now }) words a person types ("Friday", "4 pm", "2 days") as { day, min }, or null
//   whenText(when, today)             { day, min } said back: "today, 18:00", "Mon 7 Dec, 9:00"
//   busyMinutes(blocks, from, to)     how much of a stretch meetings take, overlaps counted once
//   earlierPages(today, first)        the Calendar's pages before today, back to the record's first day
//
// (Two modules until now: the clock came from the earlier today-redesign trial, the reckoning was the page's own. Their
// two addDays gave the same day for every key; the one kept counts in UTC. hm is the reckoning's "9:05".)

/* ---------- the clock ---------- */
const pad = (n) => String(n).padStart(2, '0');
let fixed = null;
export const setNow = (d) => { fixed = d ? new Date(d) : null; };
export const now = () => (fixed ? new Date(fixed) : new Date());

/** The local day of a time, or a key as it is; null for nothing or an unreadable value. */
export const keyOf = (v) => {
  if (!v) return null;
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = new Date(v); if (isNaN(d)) return null;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const todayKey = () => keyOf(now());
/** A local time on a day: `h`:`mi` on `key`. */
export const at = (key, h, mi = 0) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, h, mi); };
const utc = (k) => { const [y, m, d] = keyOf(k).split('-').map(Number); return Date.UTC(y, m - 1, d); };
const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
/** Days from today to a day: 0 today, 1 tomorrow, -1 yesterday; null when it is no day. */
export const dIdx = (v) => (keyOf(v) ? daysBetween(todayKey(), v) : null);
export const hasTime = (v) => typeof v === 'string' && /T\d{2}:\d{2}/.test(v);
export const minOfDay = (v) => { const d = new Date(v); return d.getHours() * 60 + d.getMinutes(); };
const isWeekend = (key) => { const w = at(key, 12).getDay(); return w === 0 || w === 6; };
/** The next working day after `key` (n of them on). */
const workday = (key, n = 1) => { let k = key, left = n; while (left > 0) { k = addDays(k, 1); if (!isWeekend(k)) left -= 1; } return k; };
/** Today (or the next working day on a weekend) and the working days after it. */
export function workdays(count) { let k = todayKey(); if (isWeekend(k)) k = workday(k); const out = [k]; while (out.length < count) out.push(workday(out[out.length - 1])); return out; }

const LOC = 'en-GB';
const fT = new Intl.DateTimeFormat(LOC, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const fWd = new Intl.DateTimeFormat(LOC, { weekday: 'short' });
const fWdl = new Intl.DateTimeFormat(LOC, { weekday: 'long' });
const fDM = new Intl.DateTimeFormat(LOC, { day: 'numeric', month: 'short' });
/** A time as the reader's clock shows it: "09:35". */
export const tm = (v) => fT.format(new Date(v));
export const weekday = (key, long = false) => (long ? fWdl : fWd).format(at(keyOf(key), 12));
const dayMonth = (key) => fDM.format(at(keyOf(key), 12));
/** "Thu 3 Dec". */
export const dayLabel = (key) => `${weekday(key)} ${dayMonth(key)}`;
/** A trail line's stamp: "09:35" today, "Yesterday 19:04", "Mon 30 Nov 12:00". */
export function stamp(v) { if (!v) return ''; const i = dIdx(v), t = hasTime(v) ? ` ${tm(v)}` : ''; return i === 0 ? (t.trim() || 'Today') : `${i === -1 ? 'Yesterday' : dayLabel(keyOf(v))}${t}`; }

/* ---------- the reckoning ---------- */
export const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
/** A length of time in words: 45 min, 1 h, 1 h 35. */
export const span = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`);

const DAY = 864e5;
/** A day's noon in UTC: the reckoning counts days with no time zone in the way. */
const noon = (key) => new Date(`${key}T12:00:00Z`);
const utcKey = (d) => d.toISOString().slice(0, 10);
/** The day `n` days after (or before) a day. */
export const addDays = (key, n) => utcKey(new Date(noon(key).getTime() + n * DAY));
/** Whole days from one day to a later one. */
export const daysApart = (a, b) => Math.round((noon(b) - noon(a)) / DAY);
export const isWorkday = (key) => ![0, 6].includes(noon(key).getUTCDay());
/** The first working day on or after a day, and the first one after it. */
export const workdayFrom = (key) => { let k = key; while (!isWorkday(k)) k = addDays(k, 1); return k; };
export const nextWorkday = (key) => workdayFrom(addDays(key, 1));
const fmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const dayShort = (key) => fmt.format(noon(key)).replace(/,/g, '');
export const dayLong = (key) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' }).format(noon(key));
export const whenText = (w, today) => `${w.day === today ? 'today' : dayShort(w.day)}, ${hm(w.min)}`;

/**
 * The Calendar's earlier pages, the latest first, as { from, to } day keys. Each holds five working days; together they
 * leave no day out between the record's `first` day and yesterday: a page runs up to the day before the next begins
 * (so a weekend goes with the week before it), and the earliest reaches back to `first`.
 */
export function earlierPages(today, first) {
  const wd = [], pages = [];
  if (!first || first >= today) return pages;
  for (let k = addDays(today, -1); k >= first || wd.length % 5 || !wd.length; k = addDays(k, -1)) if (isWorkday(k)) wd.unshift(k);
  for (let i = wd.length - 5; i >= 0; i -= 5) pages.push({ from: i === 0 && first < wd[0] ? first : wd[i], to: addDays(wd[i + 5] || today, -1) });
  return pages;
}

export const DAY_START = 9 * 60, DAY_END = 18 * 60;
/**
 * Suggested slots. `todos` are [{ id, len }] in the order they should happen; `meetings` and any slot already set are
 * [{ s, e }] in minutes. Each to-do takes the first free stretch from `from` on, on a quarter-hour grid, never over a
 * meeting and never past the working day's end. A to-do that does not fit is left out of the result.
 */
export function fit(todos, busyBlocks, from, end = DAY_END) {
  const busy = busyBlocks.map((b) => [b.s, b.e]), out = {};
  let cur = Math.ceil(from / 15) * 15;
  for (const t of todos) {
    let s = cur, moved = true;
    while (moved) { moved = false; for (const [a, b] of busy) if (s < b && s + t.len > a) { s = Math.ceil(b / 15) * 15; moved = true; } }
    if (s + t.len > end) continue;
    out[t.id] = { s, e: s + t.len }; busy.push([s, s + t.len]); cur = s + t.len;
  }
  return out;
}

/**
 * The moment the page is opened in, from the clock and today's meetings alone:
 *   meeting  a meeting starts within 15 minutes: lead with what is open with that person
 *   close    17:00 or later: lead with what slipped and what is still running
 *   morning  before the day's first meeting has begun: lead with the day
 *   gap      otherwise: lead with what fits before the next meeting
 * `gap` is the minutes until the next meeting, or until the working day ends.
 */
export function momentOf(now, meetings) {
  const next = meetings.filter((m) => m.s > now).sort((a, b) => a.s - b.s)[0] || null;
  const gap = Math.max(0, (next ? next.s : DAY_END) - now);
  if (next && gap <= 15) return { kind: 'meeting', next, gap };
  if (now >= 17 * 60) return { kind: 'close', next, gap };
  if (!meetings.some((m) => m.s <= now)) return { kind: 'morning', next, gap };
  return { kind: 'gap', next, gap };
}

/** Minutes of [from, to) that the blocks cover, an overlap counted once. */
export function busyMinutes(blocks, from, to) {
  let n = 0, end = from;
  for (const b of [...blocks].sort((x, y) => x.s - y.s)) { const s = Math.max(b.s, end), e = Math.min(b.e, to); if (e > s) { n += e - s; end = e; } }
  return n;
}

/** The longest stretch from `from` to `to` (minutes) that no block covers: a day's longest time free of meetings. */
export function longestFree(blocks, from, to) {
  let best = 0, end = from;
  for (const b of [...blocks].sort((x, y) => x.s - y.s)) { const s = Math.max(b.s, from), e = Math.min(b.e, to); if (e <= s) continue; if (s > end) best = Math.max(best, s - end); end = Math.max(end, e); }
  return Math.max(best, to - end);
}

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
/**
 * Words to a time, or null when they name none or name one that is not after now. A day without a time means 9:00; a
 * time without a day means today if it is still ahead, else the next working day. "Tomorrow" and a number of days
 * land on a working day, since this is a work page; a named weekday is taken as said.
 */
export function parseSnooze(words, { today, now }) {
  const w = String(words || '').toLowerCase().trim();
  if (!w) return null;
  let day = null, min = null, m;
  if ((m = w.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/)) || (m = w.match(/\b(\d{1,2})[:.](\d{2})\b/)) || (m = w.match(/\bat\s+(\d{1,2})\b/))) {
    let h = Number(m[1]); const mm = Number(m[2] && /^\d+$/.test(m[2]) ? m[2] : 0), ap = m[3] === 'am' || m[3] === 'pm' ? m[3] : m[2];
    if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
    if (h > 23 || mm > 59) return null;
    min = h * 60 + mm;
  }
  if ((m = w.match(/\b(\d{1,2})\s*(h|hr|hrs|hour|hours)\b/)) && min == null) { const t = now + Number(m[1]) * 60; day = addDays(today, Math.floor(t / 1440)); min = t % 1440; }
  else if ((m = w.match(/\b(\d{1,2})\s*(d|day|days)\b/))) day = workdayFrom(addDays(today, Number(m[1])));
  else if ((m = w.match(/\b(\d{1,2})\s*(w|wk|week|weeks)\b/))) day = workdayFrom(addDays(today, Number(m[1]) * 7));
  else if (/\btomorrow\b/.test(w)) day = nextWorkday(today);
  else if (/\bnext week\b/.test(w)) { day = addDays(today, 1); while (noon(day).getUTCDay() !== 1) day = addDays(day, 1); }
  else if (/\b(a |next |in a )?month\b/.test(w)) day = workdayFrom(addDays(today, 28));
  else if (/\b(tonight|evening|later)\b/.test(w)) { day = today; min ??= 18 * 60; }
  else if (/\btoday\b/.test(w)) day = today;
  else if ((m = w.match(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/))) { const want = WEEKDAYS.indexOf(m[1]); day = addDays(today, 1); while (noon(day).getUTCDay() !== want) day = addDays(day, 1); }
  if (day == null && min == null) return null;
  if (day == null) day = min > now ? today : nextWorkday(today);
  if (min == null) min = DAY_START;
  if (day < today || (day === today && min <= now)) return null;
  return { day, min };
}
