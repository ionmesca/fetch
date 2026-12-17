// CHANGES. The owner's changes to a to-do, each by name, and a fresh read taken into the sitting. Plain functions over
// the page's to-dos (shape.mjs, toPage), so main.js, the save checks (test/save-checks.mjs) and the harness
// (test/harness.mjs) make every change and every merge the same way. main.js keeps what is the screen's: the toast,
// Undo, the walk moving on, the pup's answer.
//
// A change takes the to-do `x` and alters it in place; record/shape.mjs (toWrites) turns the difference into writes.
//   remember(x)                what the to-do was before the change that gives it its line, for that line's Undo
//   movedOn(x)                 a read showed its line's to-do changed in Notion since: its Undo takes nothing back
//   done(x), notMine(x)        closed: Done, Not mine
//   rename(x, title)           the owner's own words for it; a run never rewrites the title of a to-do it finds
//   remove(x)                  one the owner typed, taken away again: Not mine in the record, and off every list here
//   sent(x)                    its drafted message was sent: it waits on whom the message went to
//   sentHere(x, { url })       the page sent it (docs/adr/0020): the same, with no Undo, and its activity line links `url`
//   started(x)                 started by the owner, in an agent or by hand: In flight
//   setState(x, state)         a state chosen from the menu: 'todo', 'flight' or 'waiting'
//   mine(x), replied(x)        a Maybe is the owner's after all; the one it waited on answered
//   snooze(x, when), wake(x)   hidden until { day, min }; back now
//   plan(x, slot, today)       a time on a day, { day, s, e }: from the plan sheet, a drop on Plan ahead, a kept suggestion
//   stretch(x, slot)           its plan made longer or shorter on the day it is on
//   unplan(x)                  back to No time yet: no time and no day, held through the sitting's reads
//   blocked(x, slot, ev, today) its time put in the owner's Google Calendar (Block this time): the time is the owner's,
//                              and the event stays linked through plan changes.
//   putBack(x)                 a closed to-do open again; an open one with a line as it was before the line, in the
//                              fields the line's changes made, only while Notion still holds them (merge)
// Taking a read in:
//   merge(held, read, first)   the page's to-dos after a read: `read` is the page's data, `held` what the page holds
//   letGo(id, items, read)     whether the to-do in focus is gone from the record altogether

/* ---------- the owner's changes ---------- */
/** Kept before the change that gives the to-do its line (sent, started, snoozed), for that line's Undo, and held
 * while the line is. A to-do with no line has nothing of the kind to undo: what an earlier change kept is let go, so
 * an Undo never reaches back past the line it is on (a message sent and since answered stays sent). A read keeps only
 * the fields the line's changes made (merge), so a newer day, plan or state from Notion is never taken back. */
export function remember(x) {
  if (x.was && (x.acted || x.snz || x.done || x.gone)) return;
  delete x.moved;
  x.was = { state: x.state, waitingOn: x.waitingOn, waitingSince: x.waitingSince, start: x.start, ready: x.ready, day: x.day, slot: x.slot, flightBy: x.flightBy ?? null, startedIn: x.startedIn ?? null, snz: x.snz ?? null };
}
/** A read showed the to-do of a line changed in Notion since (merge): Undo on the line it still has takes nothing back. */
export const movedOn = (x) => !!x.moved && !x.done && !x.gone;
export function done(x, at = Date.now()) { x.done = 'Done'; x.doneAt = at; }
export function notMine(x) { x.gone = true; }
export function rename(x, title) { x.title = title; }
export function remove(x) { x.gone = true; x.removed = true; }
/** `acted` is the line the to-do keeps in a walk for the rest of the sitting. */
export function sent(x, at = new Date().toISOString()) {
  const s = x.start;
  x.state = 'waiting'; x.waitingOn = s.to; x.waitingSince = at; x.acted = `Sent · waiting on ${s.to}`; x.start = { kind: 'do', label: 'Waiting for', text: `${s.to} to answer`, act: 'They replied' };
}
/** Sent from the page: a sent message has no Undo, so nothing is kept to put back (Put back never brings the draft
 * back). `sentHere` tells the writes (shape.mjs, toWrites) to mark its draft Used from Sending and link the message. */
export function sentHere(x, { url = null } = {}, at = new Date().toISOString()) {
  const s = x.start;
  x.sentHere = { url, word: s.word || 'message', to: s.to, via: s.route?.via || null };
  sent(x, at);
  delete x.was;
}
const STARTED = 'Started · in flight';
/** `where`: the tool it was started in, when the page knows (it opened it, or the brief names it). */
export function started(x, where = null) {
  // as it was just before, for a start taken back alone: a message sent earlier stays sent
  x.from = { state: x.state, waitingOn: x.waitingOn, waitingSince: x.waitingSince, start: x.start, startedIn: x.startedIn ?? null, flightBy: x.flightBy ?? null, acted: x.acted ?? null };
  x.state = 'flight'; x.flightBy = 'you'; x.startedIn = where; x.acted = STARTED;
}
/** A state from the menu wakes the to-do and drops its line; only Waiting keeps whom it waits on, from now. */
export function setState(x, state, at = new Date().toISOString()) {
  if (x.start.ask) mine(x); // choosing an open state answers “Is this yours?” too
  x.state = state; x.snz = null; x.acted = null; x.waitingSince = x.state === 'waiting' ? at : null; if (x.state !== 'waiting') x.waitingOn = null;
}
export function mine(x) {
  x.state = 'todo'; x.start = { ...x.start, ask: false, kind: x.start.copy ? 'agent' : 'do', label: 'Next step', act: x.start.copy ? 'Copy brief' : 'Mark done' };
}
export function replied(x) { x.state = 'todo'; x.waitingOn = null; x.waitingSince = null; x.acted = null; }
export function snooze(x, when) { x.snz = when; }
export function wake(x) { x.snz = null; }
/** A plan is the owner's time on a day, and the day is the to-do's Do on. Planned on another day, it is no longer on
 * today for being prepared (`ready`). */
export function plan(x, { day, s, e }, today) {
  x.slot = { day, s, e, set: true }; x.day = day; x.cleared = false;
  if (day !== today) x.ready = false;
}
export function stretch(x, { day, s, e }) { x.slot = { day, s, e, set: true }; x.day = day; }
/** `cleared`: the owner took it off its day. The record has nowhere to say so of a to-do with no day (a reply drafted
 * is read as prepared for today every time), so the page holds it for the sitting (merge). */
export function unplan(x) { x.slot = null; x.ready = false; x.day = null; x.cleared = true; }
/** The time made a busy event in the owner's calendar, and the event kept on the to-do. */
export function blocked(x, slot, ev, today) { plan(x, slot, today); x.block = { id: ev.id || null, url: ev.url || null }; }

/** A closed to-do is open again, and awake: only the close is undone. What was done to it before (a message sent, a
 * session started, taken as the owner's) stays, and so does its line, whose own Undo takes that back. A to-do closed
 * elsewhere (`ended`) is put back to Not started. An open to-do with a line is as it was before the change that gave
 * it the line, the session it started too (a to-do started here had none). */
export function putBack(x) {
  if (x.done || x.gone) Object.assign(x, { done: null, doneAt: null, gone: false, removed: false, snz: null, ended: false });
  else if (movedOn(x)) return;
  else if (x.acted === STARTED && x.from && !x.from.flightBy) unstart(x);
  else Object.assign(x, x.was || { snz: null }, { acted: null, was: undefined });
}
/** A start taken back: only what starting changed. A plan or a day given since stays. What it started from comes back
 * too (the record reads a used brief as none), unless something newer is ready. */
function unstart(x) {
  const { state, waitingOn, waitingSince, start, flightBy, startedIn, acted } = x.from;
  Object.assign(x, { state, waitingOn, waitingSince, flightBy, startedIn, start: x.start?.prep ? x.start : start, snz: null, acted, from: undefined, ...(acted ? {} : { was: undefined }) });
}

/* ---------- a read taken into the sitting ---------- */
/** The fields a read gives back as the page wrote them, each with its own sameness: by these a read tells that a line's
 * to-do changed in Notion since. (When it began waiting, its next step and whether it is ready come back as Notion
 * words them, so they say nothing of that.) */
const same = (a, b) => (a ?? null) === (b ?? null);
const SAID = {
  state: same, waitingOn: same, day: same,
  slot: (a, b) => (!a?.set && !b?.set) || (!!a?.set && !!b?.set && a.day === b.day && a.s === b.s && a.e === b.e),
  snz: (a, b) => (!a && !b) || (!!a && !!b && a.day === b.day && a.min === b.min),
};
const alike = (k, a, b) => (SAID[k] || ((p, q) => JSON.stringify(p ?? null) === JSON.stringify(q ?? null)))(a, b);
/** What a line's changes made, from `was` (kept before them) and `o` (the page's to-do, as they left it): the read `t`
 * still holds each field the page wrote, or the to-do has moved on (null). Only the fields they changed are kept, so
 * Undo takes back no more than that; a draft taken back is ready again with it. */
function lineAfter(o, t) {
  const made = Object.keys(o.was).filter((k) => !alike(k, o.was[k], o[k]));
  if (made.some((k) => SAID[k] && !SAID[k](t[k], o[k]))) return null;
  if (made.includes('start') && !made.includes('ready')) made.push('ready');
  return Object.fromEntries(made.map((k) => [k, o.was[k]]));
}
/**
 * The to-dos the page holds after a read. `read` is the page's data: `items` (open), `ended` (closed in the window) and
 * `closed` (the done list); `held` is what the page holds now; `first` is the first read, or the first after the data
 * was taken down. What was acted on in this sitting keeps its line and what it was (`acted`, `was`); a slot kept in the
 * data is one the owner set, any other is the page's to suggest; a to-do the owner took off its day (`cleared`) stays
 * off today until the record gives it a day or a time of the owner's; a to-do closed in the record shows as it was closed in
 * this sitting while its line is shown, else as the record has it; one closed in this sitting and gone from the read
 * stays as it was, so its line does not vanish under the owner.
 */
export function merge(held, read, first) {
  const old = new Map(held.map((t) => [t.id, t])), closed = new Set(read.closed.map((x) => x.id).filter(Boolean));
  const items = read.items.map((t) => {
    const o = old.get(t.id), was = o?.was && !o.done && !o.gone ? lineAfter(o, t) : o?.was;
    // a line whose to-do moved on in Notion goes, and nothing on it is taken back (movedOn)
    const lined = !!(o?.acted || o?.snz);
    const line = lined && o.was && !was ? { moved: true } : o?.acted ? { acted: o.acted, was, from: o.from } : lined && was ? { was } : o?.moved ? { moved: true } : {};
    return { ...t, slot: t.slot?.set ? t.slot : null, ...line, ...(o?.cleared && !t.slot?.set && !t.day ? { ready: false, cleared: true } : {}) };
  });
  const ids = new Set(items.map((t) => t.id));
  // closed in the record: as it was closed in this sitting while its line is shown, else as the record has it
  const ended = (read.ended || []).filter((t) => !ids.has(t.id)).map((t) => { const o = old.get(t.id); return o?.acted && (o.done || o.gone) ? o : { ...t, slot: null }; });
  const was = new Set([...ids, ...ended.map((t) => t.id)]);
  const kept = first ? [] : held.filter((t) => !was.has(t.id) && (t.done || t.gone) && !t.ended && !closed.has(t.id));
  return [...items, ...ended, ...kept];
}
/** The to-do in focus is gone from the record: not among the page's to-dos after the read, nor in its done list (an
 * earlier week of Plan ahead shows those). */
export const letGo = (id, items, read) => !items.some((t) => t.id === id) && !read.closed.some((x) => x.id === id);

/** Copy-on-write snapshot for an edit touching only `ids`: shallow-copies `db.items` and deep-clones only the touched
 * to-dos, leaving untouched to-dos by reference so save() skips them in O(1). Without `ids`, deep-clones `db`. */
export function copyOnWrite(db, ids, mutate, indexMap = null) {
  if (!ids) {
    const draft = structuredClone(db);
    mutate(draft);
    return draft;
  }
  const items = db.items.slice();
  const seen = new Set();
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const idx = indexMap ? indexMap.get(id) : items.findIndex((x) => x.id === id);
    if (idx != null && idx >= 0) items[idx] = structuredClone(items[idx]);
  }
  const draft = { ...db, items };
  mutate(draft);
  return draft;
}
