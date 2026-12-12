// SIGNALS. What Progress draws, worked out from plain lists so it can be tested without a page. A "thing" is any to-do,
// open or done, as { seen, day, area, type, origin, source }: `seen` the day it first showed in the record, `day` the
// day it was done (done ones only). Days are 'YYYY-MM-DD' keys.
//   flow(days, done, all)        for each day, how many were done and how many came in
//   pile(days, things)           how many were open at the end of each day; a thing is { seen, left }, `left` the day
//                                it left the pile (done, or set aside) or null while it is open
//   breakdown(done, open, key, part)  done and open counted under each key (an area, a type), most done first; with
//                                `part`, each row also counts its open ones by part (a state): { parts: { flight: 2 } }
//   ageColumns(open, today)      { cols, unknown }: open to-dos in a column for each day of age, 0 (today) to the
//                                oldest; those with no first day apart
//   median(numbers)              the middle value, or null for none
// The game on Track progress, each rule a plain count of to-dos done, so every score can show which ones it counts:
//   streak(days, today)          the days in a row, back from today, with something done; a weekend day with nothing
//                                done never breaks it, and today counts once something is done today
//   bestDay(done)                the day with the most done, or null until the record has two days with something done
//   LEVELS, levelOf(n)           a ladder of round counts for the week; where n stands on it and what the next step is
//   waited(x)                    the days between a done to-do's first day and the day it was done, or null
//   cleared(done, open, key)     the keys (areas) with something done and nothing open now
//   IMPACT, weightOf(x)          how much a done to-do weighs by its Impact (high 3, medium 2, low 1; none rated: 2)
//   focusOf(met, areas)          one working day, focused or scattered: from its meetings (how many, the longest free
//                                stretch) and the areas its done to-dos went through, in the order they were done
//   SHELF, shelfFit(top, colW)   how the shelf of done stickers holds a lot: the unit, how many abreast, the rows, the
//                                sticker's size and the shelf's height, for the tallest column and a column's width
import { addDays, daysApart, isWorkday } from './days.mjs';

export const flow = (days, done, all) => days.map((k) => ({ day: k, done: done.filter((x) => x.day === k).length, came: all.filter((x) => x.seen === k).length }));

/** A thing with no first day was there before the record began: it counts from the first day. */
export const pile = (days, things) => days.map((k) => things.filter((x) => (x.seen || '') <= k && !(x.left && x.left <= k)).length);

export function breakdown(done, open, key, part) {
  const m = new Map(), at = (k) => m.get(k) || m.set(k, { label: k, done: 0, open: 0, ...(part ? { parts: {} } : {}) }).get(k);
  for (const x of done) at(key(x)).done++;
  for (const x of open) { const r = at(key(x)); r.open++; if (part) r.parts[part(x)] = (r.parts[part(x)] || 0) + 1; }
  return [...m.values()].sort((a, b) => b.done - a.done || b.open - a.open || a.label.localeCompare(b.label));
}

/** At least a week of columns, so a young pile still reads as young, and at most `cap` days of them: anything older
 * sits in the last column, marked `more`. A to-do with no first day is of unknown age: kept apart, never shown as new. */
export function ageColumns(open, today, cap = 14) {
  const aged = open.filter((t) => t.seen).map((t) => ({ t, age: Math.max(0, daysApart(t.seen, today)) }));
  const top = Math.min(cap, Math.max(7, ...aged.map((x) => x.age)));
  return { cols: Array.from({ length: top + 1 }, (_, age) => ({ age, more: age === cap && aged.some((x) => x.age > cap), items: aged.filter((x) => (age === top ? x.age >= age : x.age === age)).map((x) => x.t) })), unknown: open.filter((t) => !t.seen) };
}

export function median(list) {
  if (!list.length) return null;
  const s = [...list].sort((a, b) => a - b), mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function streak(days, today) {
  const on = new Set(days), first = [...on].sort()[0], out = [];
  if (!first) return { n: 0, days: out, today: false };
  if (on.has(today)) out.push(today);
  for (let d = addDays(today, -1); d >= first; d = addDays(d, -1)) {
    if (on.has(d)) out.push(d);
    else if (isWorkday(d)) break;
  }
  return { n: out.length, days: out, today: on.has(today) };
}

export function bestDay(done) {
  const m = new Map(); for (const x of done) m.set(x.day, (m.get(x.day) || 0) + 1);
  if (m.size < 2) return null;
  const [day, n] = [...m].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0];
  return { day, n };
}

/** Round counts of to-dos done in seven days. A rung is reached at its count; there is nothing past the last. */
export const LEVELS = [{ n: 1, sticker: '🌱', name: 'Warm-up' }, { n: 5, sticker: '🥉', name: 'Bronze' }, { n: 10, sticker: '🥈', name: 'Silver' }, { n: 20, sticker: '🥇', name: 'Gold' }, { n: 35, sticker: '🏆', name: 'Trophy' }, { n: 50, sticker: '💎', name: 'Diamond' }];
export function levelOf(n) {
  const i = LEVELS.findLastIndex((l) => n >= l.n), at = LEVELS[i] || null, next = LEVELS[i + 1] || null, from = at ? at.n : 0;
  return { at, next, left: next ? next.n - n : 0, share: next ? (n - from) / (next.n - from) : 1 };
}

export const waited = (x) => (x.seen && x.day ? Math.max(0, daysApart(x.seen, x.day)) : null);

export function cleared(done, open, key) {
  const busy = new Set(open.map(key)), m = new Map();
  for (const x of done) { const k = key(x); if (!busy.has(k) && !/^No /.test(k)) m.set(k, (m.get(k) || 0) + 1); }
  return [...m].map(([label, n]) => ({ label, done: n })).sort((a, b) => b.done - a.done || a.label.localeCompare(b.label));
}

/** How the shelf holds a lot. A sticker is SHELF.max until the tallest column needs it smaller, never under SHELF.min,
 * and it never grows as the tallest column grows: past twelve rows it stays SHELF.min. Each row of a column holds
 * u × k to-dos (u a sticker's worth, k abreast): the least that fits the tallest column in SHELF.rows rows, so 1, then
 * two abreast, then a sticker for 2 (two abreast), 5, 10 and so on; a tie goes to the smaller unit. Two stand abreast
 * only where two fit at SHELF.min with SHELF.gap to spare. The shelf is as tall as its tallest column and a row of room,
 * in whole rows, from SHELF.floor to SHELF.rows, so it never stands empty over a day: at a step of the scale (the 13th
 * to-do of a day, two abreast) the column halves and the shelf closes round it, while a sticker keeps its size. colW is
 * a column's width in px; page.css draws the same rule from --cap and --hr (main.js, shelfHTML). */
export const SHELF = { min: 28, max: 44, rows: 12, floor: 5, gap: 8 };
export const UNITS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
export function shelfFit(top, colW = Infinity) {
  // a column's room for stickers: its width less a gutter, the gutter giving way down to half before a sticker goes
  // under SHELF.min
  const room = Math.max(0, colW - SHELF.gap, Math.min(SHELF.min, colW - SHELF.gap / 2)), two = (colW - SHELF.gap) / 2 >= SHELF.min;
  const ways = UNITS.flatMap((u) => (two ? [[u, 1], [u, 2]] : [[u, 1]])).sort((a, b) => a[0] * a[1] - b[0] * b[1] || a[0] - b[0]);
  const [u, k] = ways.find(([v, n]) => Math.ceil(top / v / n) <= SHELF.rows) || ways[ways.length - 1];
  const rows = Math.max(1, Math.ceil(top / u / k)), cap = u * k === 1 ? Math.min(SHELF.max, (SHELF.min * (SHELF.rows + 1)) / (rows + 1)) : SHELF.min;
  const cell = Math.min(cap, room / k), hr = Math.min(SHELF.rows, Math.max(SHELF.floor, rows)) + 1;
  return { u, k, rows, cap, cell, hr, h: hr * cell };
}

/** Impact as the To-dos property has it (the automation sets it by the person's rules), its name and its weight. A
 * to-do with none (done before the record had the property, or by a rule that left it) weighs as a medium one. */
export const IMPACT = [['high', 'High', 3], ['medium', 'Medium', 2], ['low', 'Low', 1], ['none', 'Not rated', 2]];
export const weightOf = (x) => (IMPACT.find(([k]) => k === (x.impact || 'none'))?.[2] ?? 2);

/** A focused day has a stretch of at least FOCUS.free minutes with no meeting, and its done to-dos change area at most
 * FOCUS.switches times; any other working day is scattered. `met` is { n, free } (shape.mjs, `met`), `areas` the areas of
 * the day's done to-dos in the order they were done. */
export const FOCUS = { free: 120, switches: 2 };
export function focusOf(met, areas) {
  const switches = areas.filter((a, i) => i && a !== areas[i - 1]).length;
  return { meetings: met.n, free: met.free, switches, focused: met.free >= FOCUS.free && switches <= FOCUS.switches };
}
