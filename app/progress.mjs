// PROGRESS. What Track progress shows, counted from plain lists so every number on the page can be tested without one
// (test/progress.test.mjs). main.js binds the page's data to it and draws the answer; the game's rules (the ladder, a
// streak, a focused day, the pile at a day's end) are signals.mjs's, used here.
//
// The lists: `open` the to-dos that are open and awake, `aside` those the page knows that are neither open nor done
// (snoozed, set aside in this sitting), `record` every done to-do the page holds, newest first. A to-do is
// { title, area, type, seen, origin, people, entry } (`seen` the day it first showed, `entry` the tool it came in
// through); an open one also { id, state, waitingOn }; a done one { key, day, impact, prs, closedIn, moved }.
//   RANGES, rangeOf(r, today)        the ranges' words; a range's days and its columns (a day each, a week each)
//   movedOf(text, people)            the one line of evidence a finished to-do's Field reasons may hold, read whole
//                                    or not at all: { headline, person, date, quote, url }
//   spotlightOf(done, today)         the finished to-do the page opens on: the latest high-impact one with evidence
//   startOf(lists)                   the day the record began: the first day anything in it was seen or done
//   bundled(items, cap)              many as few: at most `cap` marks, each standing for 1, 2, 5, 10… of the list
//   unitFor(peak, cap), marksOf(n, u) a picture to scale: the unit at which `peak` fits in `cap` marks, and a count as
//                                    whole marks and the fraction of one more, so a picture never rounds a count up
//   closedIn(x)                      the tool a done to-do is known to have been closed in, or null
//   progressOf({ today, days, cols, open, aside, record, met })
//                                    everything the nine moments and their cards show, each number with its to-dos
// Nothing here guesses: a to-do with no first day has no age and no closing time, one with no rating is "Not rated",
// a day before the record began is `before`, and what the pile moved by beyond what came in and what was done is
// `other`, with no cause given.
import { addDays, dayShort, daysApart } from './days.mjs';
import { IMPACT, UNITS, bestDay, cleared, focusOf, levelOf, median, pile, streak, waited } from './signals.mjs';
import { partOf } from './groups.mjs';

/* ---------- the range ---------- */
export const RANGES = {
  week: { label: 'This week', done: 'done this week', in: 'this week', ago: 'as the week began' },
  7: { label: '7 days', done: 'done in 7 days', in: 'in these 7 days', ago: 'a week ago' },
  14: { label: '14 days', done: 'done in 14 days', in: 'in these 14 days', ago: '14 days ago' },
  weeks: { label: '5 weeks', done: 'done in 5 weeks', in: 'in these 5 weeks', ago: '5 weeks ago' },
};
const dm = (k) => dayShort(k).split(' ').slice(1).join(' ');
const mondayOf = (k) => addDays(k, -((new Date(`${k}T12:00:00Z`).getUTCDay() + 6) % 7));
const listDays = (a, b) => { const out = []; for (let k = a; k <= b; k = addDays(k, 1)) out.push(k); return out; };
/** A range's days, first to today, and its columns: a day each, or a week each over five weeks (the four before this
 * one, and this one so far). Every range ends today. */
export function rangeOf(r, t) {
  const days = listDays(r === 'week' ? mondayOf(t) : r === 'weeks' ? addDays(mondayOf(t), -28) : addDays(t, r === '14' ? -13 : -6), t);
  if (r === 'weeks') return { days, cols: [0, 1, 2, 3, 4].map((i) => { const a = addDays(days[0], i * 7), now = i === 4; return { key: a, days: listDays(a, now ? t : addDays(a, 6)), label: now ? 'This week' : dm(a), name: now ? 'this week' : `in the week of ${dm(a)}`, title: now ? 'This week' : `Week of ${dm(a)}`, date: dm(a), now, week: true }; }) };
  return { days, cols: days.map((k) => ({ key: k, days: [k], label: k === t ? 'Today' : dayShort(k).split(' ')[0], name: k === t ? 'today' : `on ${dayShort(k)}`, title: dayShort(k), date: dm(k), now: k === t })) };
}

/* ---------- the evidence behind the spotlight ---------- */
const realDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T12:00:00Z`)) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d;
const safeUrl = (u) => { if (!/^https:\/\/[^\s<>"'`]+$/i.test(u)) return false; try { const x = new URL(u); return x.protocol === 'https:' && x.hostname.includes('.') && !x.username && !x.password; } catch { return false; } };
/** The line the automation may leave in a finished to-do's Field reasons:
 *   Moved: <headline> | <person> | <YYYY-MM-DD> | "<their words>" | <link>
 * All five parts or nothing: the headline a whole sentence, the person one of the to-do's People by their exact name
 * (`people`; left out, any name passes), a real day, their own words in quotes, an https link to the message. */
export function movedOf(text, people = null) {
  const line = String(text ?? '').split(/\r?\n/).map((l) => l.trim()).find((l) => /^Moved:/i.test(l));
  if (!line) return null;
  const p = line.replace(/^Moved:/i, '').split('|').map((x) => x.trim());
  if (p.length < 5) return null;
  const [headline, person, date] = p, url = p[p.length - 1], said = /^["“]([\s\S]+)["”]$/.exec(p.slice(3, -1).join(' | '));
  const quote = said ? said[1].trim() : '';
  const named = !people || people.some((n) => String(n).trim().toLowerCase() === person.toLowerCase());
  if (!/\S\s+\S/.test(headline) || !/[.!?]$/.test(headline) || !person || !named || !realDay(date) || !quote || !safeUrl(url)) return null;
  return { headline, person, date, quote, url };
}
/** The page opens on the latest finished to-do in the range that mattered (Impact High) and has its evidence; `done`
 * is newest first. Evidence dated after today is no evidence. */
export const spotlightOf = (done, today) => done.filter((x) => x.impact === 'high' && x.moved && x.moved.date <= today).sort((a, b) => b.day.localeCompare(a.day))[0] || null;

/* ---------- small rules ---------- */
export function startOf(...lists) {
  let first = null;
  for (const x of lists.flat()) for (const k of [x.seen, x.day]) if (k && typeof k === 'string' && (!first || k < first)) first = k;
  return first;
}
/** At most `cap` marks for a list, each standing for `u` of it (the shelf's units: 1, 2, 5, 10…), in the list's order;
 * the last holds what is left over. */
export function bundled(items, cap) {
  const u = UNITS.find((v) => Math.ceil(items.length / v) <= cap) || UNITS[UNITS.length - 1], groups = [];
  for (let i = 0; i < items.length; i += u) groups.push(items.slice(i, i + u));
  return { u, groups };
}
/** The unit (1, 2, 5, 10…) at which a count of `peak` is drawn in at most `cap` marks. */
export const unitFor = (peak, cap) => UNITS.find((v) => Math.ceil(peak / v) <= cap) || UNITS[UNITS.length - 1];
/** A count drawn to scale at `u` to a mark: so many whole marks, and the fraction of one more for what is left over.
 * whole + part is exactly n / u: five at fifty to a mark is a tenth of one mark, never a whole one. */
export function marksOf(n, u = 1) {
  const whole = Math.floor(n / u);
  return { whole, part: (n - whole * u) / u };
}
/** Where a done to-do is known to have been closed: GitHub when it merged a pull request, else the tool of the
 * automation's own closing. The tool a to-do came in through is not where it was closed, so it is never used here. */
export const closedIn = (x) => (x.prs?.length ? 'github' : x.closedIn || null);
const entryOf = (x) => x.entry ?? x.fx?.entry ?? null;
const areaOf = (x) => x.area || '', typeOf = (x) => x.type || '';
const most = (m) => [...m].sort((a, b) => b[1].length - a[1].length || String(a[0]).localeCompare(String(b[0])));
const groupBy = (list, key) => { const m = new Map(); for (const x of list) { const k = key(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };
/** Closing times as a few rows: one for each number of days while there are at most five, else these spans. */
const SPANS = [[0, 0], [1, 1], [2, 3], [4, 7], [8, 14], [15, Infinity]];
function closingTimes(done) {
  const timed = done.map((x) => ({ x, d: waited(x) })), known = timed.filter((y) => y.d != null), days = [...new Set(known.map((y) => y.d))].sort((a, b) => a - b);
  const rows = days.length <= 5 ? days.map((d) => ({ from: d, to: d, items: known.filter((y) => y.d === d).map((y) => y.x) }))
    : SPANS.map(([from, to]) => ({ from, to, items: known.filter((y) => y.d >= from && y.d <= to).map((y) => y.x) })).filter((r) => r.items.length);
  return { rows, unknown: timed.filter((y) => y.d == null).map((y) => y.x), mid: median(known.map((y) => y.d)), slow: known.length ? Math.max(...known.map((y) => y.d)) : null };
}
/** Done and open side by side under each key (an area, a type), most done first; what has no key keeps its own row. */
function sides(done, open, key) {
  const m = new Map(), at = (k) => m.get(k) || m.set(k, { label: k, done: [], open: [], parts: {} }).get(k);
  for (const x of done) at(key(x)).done.push(x);
  for (const t of open) { const r = at(key(t)); r.open.push(t); r.parts[partOf(t)] = (r.parts[partOf(t)] || 0) + 1; }
  return [...m.values()].sort((a, b) => b.done.length - a.done.length || b.open.length - a.open.length || a.label.localeCompare(b.label));
}

/* ---------- the page ---------- */
export const STATES = ['todo', 'flight', 'waiting', 'maybe'];
export function progressOf({ today, days, cols, open, aside = [], record, met = [] }) {
  const first = days[0], last = days[days.length - 1], inRange = (k) => !!k && k >= first && k <= last;
  const done = record.filter((x) => inRange(x.day)), all = [...open, ...aside, ...record], start = startOf(all);
  const ageOf = (t) => (t.seen ? Math.max(0, daysApart(t.seen, today)) : null);

  // 1. Who it was for: the areas of what was done, each with the people on its to-dos, once each.
  const openIn = groupBy(open, areaOf);
  // The efforts the done to-dos moved forward (a to-do names one or none): each with its kind, the area most of it sits in, and what is still open in it.
  const projectOf = (x) => x.project || '', openInProject = groupBy(open, projectOf);
  const projects = most(groupBy(done.filter((x) => x.project), projectOf)).map(([name, list]) => ({ name, kind: list.find((x) => x.projectKind)?.projectKind || '', area: most(groupBy(list, areaOf))[0][0], done: list, open: (openInProject.get(name) || []).length, people: [...new Set(list.flatMap((x) => x.people || []))] }));
  const areas = most(groupBy(done, areaOf)).map(([area, list]) => ({ area, done: list, open: (openIn.get(area) || []).length, people: [...new Set(list.flatMap((x) => x.people || []))] }));

  // 2. The shelf: a column a day (a week), its done to-dos by impact; under a working day the record holds meetings
  //    for, whether it was focused.
  const metByDay = new Map(met.map((x) => [x.day, x]));
  const recordByDay = groupBy(record, (x) => x.day);
  const doneByDay = groupBy(done, (x) => x.day);
  const allBySeen = groupBy(all, (x) => x.seen);
  const focusDay = (k) => { const m = metByDay.get(k); return m && (!start || k >= start) ? { day: k, ...focusOf(m, (recordByDay.get(k) || []).slice().reverse().map((x) => x.area || 'No area')) } : null; };
  const shelfCols = cols.map((c) => {
    const items = c.days.length === 1 ? (doneByDay.get(c.days[0]) || []) : done.filter((x) => c.days.includes(x.day));
    return { ...c, before: !!start && c.days[c.days.length - 1] < start, items, by: Object.fromEntries(IMPACT.map(([k]) => [k, items.filter((x) => (x.impact || 'none') === k)])), focus: c.days.map(focusDay).filter(Boolean) };
  });
  const tiers = IMPACT.map(([key, label]) => ({ key, label, max: Math.max(0, ...shelfCols.map((c) => c.by[key].length)) })).filter((t) => t.max);
  const known = shelfCols.flatMap((c) => c.focus);
  const byTool = groupBy(done.filter(closedIn), closedIn);

  // 3. The level and what was earned, each a plain count of the range's done to-dos.
  const covered = days.filter((k) => !start || k >= start).length, pace = days.length > 7 ? Math.round((done.length * 7) / Math.max(7, covered)) : null;
  const st = streak([...new Set(record.map((x) => x.day))], today), best = bestDay(done), lv = levelOf(pace == null ? done.length : Math.max(done.length ? 1 : 0, pace));
  const quick = done.filter((x) => waited(x) === 0), rescued = done.filter((x) => waited(x) > 7), clear = cleared(done.map((x) => ({ ...x, area: x.area || 'No area' })), open.map((t) => ({ area: t.area || 'No area' })), (x) => x.area), clearSet = new Set(clear.map((c) => c.label));
  const badges = [
    st.n >= 2 && { key: 'streak', items: done.filter((x) => st.days.includes(x.day)) },
    best && { key: 'best', items: done.filter((x) => x.day === best.day) },
    quick.length && { key: 'quick', items: quick },
    clear.length && { key: 'clear', items: done.filter((x) => clearSet.has(x.area)), areas: clear.map((c) => c.label) },
    rescued.length && { key: 'rescue', items: rescued },
  ].filter((b) => b && b.items.length);

  // 6. What came in: everything the page knows that first showed in the range, whatever became of it. What was there
  //    on the record's first day is where the count starts, as for the pile: when it came in is not known.
  const came = all.filter((x) => inRange(x.seen) && x.seen !== start);
  const origins = { asked: came.filter((x) => x.origin === 'asked'), own: came.filter((x) => x.origin === 'self-started'), unknown: came.filter((x) => x.origin !== 'asked' && x.origin !== 'self-started') };

  // 7. The pile at the end of each column, from the day before the range. A done to-do leaves it on its day; one set
  //    aside leaves it today, the only day the page knows it was aside. A point before the record began is unknown.
  const things = [...open.map((t) => ({ seen: t.seen, left: null })), ...aside.map((t) => ({ seen: t.seen, left: today })), ...record.map((x) => ({ seen: x.seen, left: x.day }))];
  const ends = [addDays(first, -1), ...cols.map((c) => c.days[c.days.length - 1])], level = pile(ends, things), from = Math.max(0, start ? ends.findIndex((k) => k >= start) : 0);
  const points = ends.map((end, i) => {
    const c = cols[i - 1] || null, counted = i > from;
    // a column of several days keeps the record's own order (a card names its first to-do, and ties keep their order)
    const inCol = c && c.days.length > 1 ? new Set(c.days) : null;
    const cameIn = !c ? [] : inCol ? all.filter((x) => inCol.has(x.seen)) : (allBySeen.get(c.days[0]) || []);
    const closed = !c ? [] : inCol ? record.filter((x) => inCol.has(x.day)) : (recordByDay.get(c.days[0]) || []);
    return { i, col: c, end, known: i >= from, level: level[i], came: counted ? cameIn : [], done: counted ? closed : [], other: counted ? level[i] - level[i - 1] - cameIn.length + closed.length : 0 };
  });
  const moved = points.slice(from + 1), net = level[level.length - 1] - level[from];
  const flow = { came: moved.flatMap((p) => p.came), done: moved.flatMap((p) => p.done) };

  // 8 and 9. What is open, by state, oldest first; and what has been open more than a week (eight days or more).
  const aged = open.map((t) => ({ t, age: ageOf(t) })), byAge = (a, b) => (b.age ?? -1) - (a.age ?? -1);
  return {
    today, start, done, open, record, areas, projects, spot: spotlightOf(done, today),
    shelf: { cols: shelfCols, tiers, high: done.filter((x) => x.impact === 'high'), tools: most(byTool), focus: { known, focused: known.filter((f) => f.focused).length } },
    win: { lv, pace, st, reach: st.n > 0 && st.days[st.days.length - 1] <= addDays(today, -34), best, badges },
    speed: closingTimes(done),
    mix: { area: sides(done, open, areaOf), type: sides(done, open, typeOf) },
    came: { all: came, tools: most(groupBy(came, entryOf)), origins },
    pile: { points, from, net, now: level[level.length - 1], then: level[from], ...flow, other: net - flow.came.length + flow.done.length },
    states: STATES.map((state) => ({ state, items: aged.filter((x) => partOf(x.t) === state).sort(byAge) })).filter((s) => s.items.length),
    old: aged.filter((x) => x.age != null && x.age > 7).sort(byAge),
  };
}
