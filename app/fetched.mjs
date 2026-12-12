// FETCHED. What the automation brought since the owner's last look: to-dos that are new, to-dos with news, to-dos done
// for you. Worked out from plain lists and times, so the rule can be tested without a page (test/fetched.test.mjs).
// main.js binds the page's data to it (fetched, looked, openingDay) and draws the answer: the ball, the count, the filter.
//   lookOf({ looked, since, prev })  the moment the count starts from, an ISO time or null
//   isOpeningDay({ start, today, run, items, closed })  the record's first day: its first run's batch is no delivery
//   fetchedOf({ items, closed, run, today, start, looked, since, took, fromKept })
//                                    { new, news, done, ball, n }: the to-dos of each kind, whether the ball is held
//                                    (something is newer than the look), and how many in all
//   nothingFetched()                 the same answer, empty: before the first read
//   toolsOf(f, k)                    where one kind of what was fetched came from, by tool, most first
//
// The record's rows carry when they were written (shape.mjs, `fx` and a closed one's `at`): a to-do that came in, one
// with new activity, one the automation closed. They are counted from the last look (`looked`). Before any look it is
// what the last run brought: counted from the run before it (`run.prev`), or from the page's `since` (its first open, a
// day back) when that is later or the record has one run: `since` never moves, so alone it would count the whole record
// as new. Two clocks meet here (GLOSSARY.md, flagged ambiguity 3): the run's and the page's.
import { keyOf } from './days.mjs';
import { live } from './groups.mjs';

const later = (iso, ref) => !!iso && !!ref && Date.parse(iso) > Date.parse(ref);

/** The moment what was fetched is counted from: the last look, else the run before the newest when the page was first
 * opened before it, else the first open (a day back). */
export const lookOf = ({ looked, since, prev }) => looked || ((since || null) && later(prev, since) ? prev : since || null);

// A first run can import work done yesterday. Its source dates still belong on the shelf,
// but the batch itself is no measure of how much came in today.
/** `start`: the day the record began. `run`: the newest run ({ day, prev }) or null. */
export function isOpeningDay({ start, today, run, items, closed }) {
  if (start === today) return true;
  if (run?.day !== today || run.prev || !items.length) return false;
  return items.every((t) => t.fx?.came && keyOf(t.fx.came) === today) && closed.every((x) => items.some((t) => t.id === x.id));
}

export const nothingFetched = () => ({ new: [], news: [], done: [], ball: false, n: 0 });

/**
 * What was fetched since the look.
 *   items     the to-dos as they stand on the page; closed  the record's done list (each with `at`, when the
 *             automation closed it, and `tool`)
 *   run       the newest run, { day, prev }, or null; today  the day's key
 *   start()   the day the record began, asked for only when the opening day decides
 *   looked    when the ball was last taken; since  the page's first open, a day back (neither ever read as a run's)
 *   took, fromKept  the ball was taken in this sitting, and the look before that: the count stays what that look found
 */
export function fetchedOf({ items, closed, run, today, start, looked, since, took, fromKept }) {
  const at = lookOf({ looked, since, prev: run?.prev }), from = took ? fromKept : at, out = nothingFetched();
  if (!from) return out;
  // With only today's first run, there was no previous delivery to compare against.
  if (!run?.prev && !looked && isOpeningDay({ start: start(), today, run, items, closed })) return out;
  for (const t of items) {
    if (!live(t) || !t.fx) continue;
    const k = later(t.fx.came, from) ? 'new' : later(t.fx.news, from) ? 'news' : '';
    // the ball is held for what is newer than the look itself: a to-do still counted as new from the look before
    // (`took`) may have had news since, so its arrival and its latest activity are both asked
    if (k) { out[k].push(t); out.ball ||= later(t.fx.came, at) || later(t.fx.news, at); }
  }
  for (const [i, x] of closed.entries()) if (later(x.at, from)) { out.done.push({ key: x.id || `c${i}`, ...x }); out.ball ||= later(x.at, at); }
  out.n = out.new.length + out.news.length + out.done.length;
  return out;
}

/** Where each kind of what was fetched came from, by tool: a new to-do by the tool it came in from, news by the tool of
 * its latest activity, a closing by the tool the automation closed it in. Most first: [logo or '', count]. */
export function toolsOf(f, k) {
  const m = new Map();
  for (const x of f[k]) { const t = (k === 'new' ? x.fx?.entry : k === 'news' ? x.fx?.tool : x.tool) || ''; m.set(t, (m.get(t) || 0) + 1); }
  return [...m].sort((a, b) => b[1] - a[1] || (a[0] ? 0 : 1) - (b[0] ? 0 : 1));
}
