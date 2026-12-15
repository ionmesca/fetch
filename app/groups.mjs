// GROUPS. A to-do's standing, and Work's grouping: which to-dos a list holds, the group each falls in, the groups'
// order and the order inside one. Plain functions over the page's to-dos (shape.mjs, toPage), tested without a page
// (test/groups.test.mjs). main.js binds the day, the grouping chosen and the suggested slots to them, and draws the
// groups: a group here is plain data, and its heading's mark (a face, a folder, a state's box) is main.js's to draw.
//
// A to-do's standing:
//   live(t), inWalk(t)       open and awake; and not yet acted on in this sitting
//   stateOf(t), NAME         where it stands, closed and snoozed included, and each standing's name
//   partOf(t)                the part of the pile an open to-do is in: todo, flight, waiting, maybe
//   onToday(t, today)        prepared for today, or planned into it by the owner
//   dayOf(t, today)          the day it is on, where Plan ahead shows it: from a day off, the next working day
//   overdue(t)               past its due day, not merely due today
//   readyOf(t), RS           what is ready for it, from its draft's kind, and each kind's words
// Grouping:
//   GROUPS, FOCUS, PRI       the groupings' names, Focus's groups in their order, the priorities' names
//   focusKey(t, today, picked)  the Focus group that takes a to-do: on today by hand (`picked`, a Set of ids), else the first that matches
//   personKey(t, known)      the Person group that takes a to-do: whom it waits on, else the first of its people
//   groupId(t, by, today, picked, people)  the group a live to-do belongs to
//   byDay(today, slotOf)     the order of a day, as a comparator
//   groupsOf(list, { which, by, order, today, slotOf, people })  the list as groups, each { id, key, by, label, items,
//                            missing }, in the grouping's order; by Person a group's id is its person's name, by Team
//                            its team's
//   scopeOf(items, f, fetched, area)  the to-dos Work lists: what was fetched, or the open ones (of one area)
//   LISTS, listControls(which, saved, { team })  the list controls as stored, made whole; `team`: whether Team is
//                            a choice (only where the edition brings teams)
//   oldFolds(stored, items)  the folds an earlier page stored, as the groups they meant

import { workdayFrom } from './days.mjs';

/* ---------- a to-do's standing ---------- */
export const live = (t) => !t.done && !t.gone && !t.snz;
/** Still to be met in a walk: live, and not yet acted on in this sitting (sent, started). */
export const inWalk = (t) => live(t) && !t.acted;
export const stateOf = (t) => (t.done ? 'done' : t.gone ? 'gone' : t.snz ? 'snz' : t.state);
export const NAME = { maybe: 'Maybe', todo: 'Not started', flight: 'In flight', waiting: 'Waiting', snz: 'Snoozed', done: 'Done', gone: 'Not mine' };
/** Prepared for today, or planned into it by the owner. The owner's plan comes first: planned for a later day, a to-do
 * is not on today for being prepared (a reply drafted is prepared at every read, wherever it was planned). */
export const onToday = (t, today) => (t.slot?.set && t.slot.day >= today ? t.slot.day === today : !!t.ready);
/** The day a to-do is on, where Plan ahead shows it: the owner's own day when they planned it (a day off included);
 * else today when it is prepared for today, else the coming day it was put on, else none. Plan ahead shows working
 * days only, so what falls on a day off is done on the next working day: on a Saturday or a Sunday what is prepared
 * for today is still today's work in Work (onToday), and is planned into Monday. */
export const dayOf = (t, today) => {
  if (t.slot?.set && t.slot.day >= today) return t.slot.day;
  const day = t.ready ? today : t.day && t.day > today ? t.day : null;
  return day && workdayFrom(day);
};
/** Past its day, not merely due today: the only lateness that is red. */
export const overdue = (t) => !!t.due?.late && !/today/i.test(t.due.text);
/** The part of the pile an open to-do is in, by the names Work's bar uses. */
export const partOf = (t) => (['flight', 'waiting', 'maybe'].includes(t.state) ? t.state : 'todo');
/** What is ready for a to-do, from its Prepared row's kind, as the one sticker its row carries after the title: a
 * reply, nudge or email drafted, a brief for an agent, a prep sheet (on a review, the review's), a decision sheet. */
export const RS = { reply: 'Reply drafted', nudge: 'Nudge drafted', email: 'Email drafted', brief: 'Brief for an agent', review: 'To review', prep: 'Prep ready', decision: 'Decision ready' };
export function readyOf(t) {
  const s = t.start;
  if (!live(t) || t.acted || s.ask) return null;
  if (s.kind === 'message') return s.word || (s.nudge ? 'nudge' : 'reply');
  if (!s.copy) return null;
  return s.sheet === 'prep' && s.kind === 'review' ? 'review' : RS[s.sheet] ? s.sheet : null;
}

/* ---------- grouping ---------- */
export const PRI = { high: 'High', medium: 'Medium', low: 'Low' };
/** The groupings' names, in the order the list controls offer them. Team is a choice only where the edition brings
 * teams (listControls); a to-do's team is its area's, as the record names it (shape.mjs). */
export const GROUPS = { focus: 'Focus', person: 'Person', area: 'Area', priority: 'Priority', team: 'Team', type: 'Work type', state: 'Status' };
export const FOCUS = { due: 'Late or due today', ready: 'Ready or planned today', flight: 'In flight', todo: 'Up next', waiting: 'Waiting on others', maybe: 'Maybe' };
/** In a band, the order of a day: Late, then Due today, then on today, then the rest. Inside each, what has a time in
 * Calendar comes by that time, ahead of what has none; then high priority; then as they came. `slotOf(t)` is the
 * to-do's time, the owner's or a suggested one, or null. */
export function byDay(today, slotOf, picked) {
  const rank = (t) => (overdue(t) ? 0 : t.due?.late ? 1 : onToday(t, today) || (picked?.has(t.id) && !(t.slot?.set && t.slot.day > today)) ? 2 : 3);
  // a day and a start as text sort as times do; no time is said outright, never left to how a stand-in for it collates
  const timeOf = (t) => { const sl = slotOf(t); return sl ? `${sl.day} ${String(sl.s).padStart(4, '0')}` : ''; };
  return (a, b) => { const x = timeOf(a), y = timeOf(b); return rank(a) - rank(b) || !x - !y || (x < y ? -1 : x > y ? 1 : 0) || (a.pri === 'high' ? 0 : 1) - (b.pri === 'high' ? 0 : 1); };
}
const priorityRank = t => ({ high: 0, medium: 1, low: 2 }[t.pri] ?? 3);
/** The order inside a group: the day's ('smart'), or by priority first. */
const sortFor = (order, today, slotOf, picked) => { const day = byDay(today, slotOf, picked); return order === 'priority' ? (a,b) => priorityRank(a) - priorityRank(b) || day(a,b) : day; };
/** Focus: the first matching group takes the to-do. A suggested time alone is no plan. */
export function focusKey(t, today, picked) {
  // put on today by hand: there whatever else it is, its lateness still said on its row (the person's own plan for a
  // later day comes first: such a to-do is not put on today)
  if (picked?.has(t.id) && !(t.slot?.set && t.slot.day > today)) return 'ready';
  if (t.due?.late) return 'due';
  if (readyOf(t) || (t.slot?.set && t.slot.day === today)) return 'ready';
  return partOf(t);
}
/** A name's first word, case folded: how a person the record wrote in full ("Noor Haddad", "Noor (the wording)")
 * is told to be the one the page calls by a first name. */
const firstWord = (name) => String(name || '').trim().split(/[\s(,:;/]+/)[0].toLowerCase();
/**
 * Person: the one person whose group takes a to-do (decided 13 Dec 2026: a person a group, never the people
 * together). While it waits, whom it waits on: the one of its people `waitingOn` names first; or, with none of
 * them named, `waitingOn` itself when it is a name on its own: one to three capitalised words (a note in brackets
 * aside), or an address. Such a name is the one of the record's people (`known`, their names) it names in full or
 * by first name; a name the record does not know stays whole, as written, so a team ("Customer Success") is never
 * cut to its first word. Otherwise the first of its people, in the record's order (the agent lists whoever asked,
 * or whom it is for, first). '' with nobody: Just me. The record has no field for who asked, and two colleagues
 * with one first name are one person here.
 */
export function personKey(t, known = []) {
  const people = t.people || [], on = t.state === 'waiting' ? String(t.waitingOn || '').trim() : '';
  const among = (names, name) => names.find((p) => p.toLowerCase() === name.toLowerCase()) || names.find((p) => firstWord(p) === firstWord(name));
  if (on) {
    const named = among(people, on);
    if (named) return named;
    const words = on.replace(/\s*\([^)]*\)/g, '').trim().split(/\s+/);
    if (words.length <= 3 && words.every((w) => /^\p{Lu}[\p{L}\p{M}'’.-]*$/u.test(w))) return among(known, words.join(' ')) || words.join(' ');
    if (words.length === 1 && /^[^@\s]+@[^@\s]+$/.test(words[0])) return words[0];
  }
  return people[0] || '';
}
/** Work and a walk through one of its groups use the same test for membership. */
export function groupId(t, by, today, picked, people) {
  return by === 'focus' ? focusKey(t, today, picked) : by === 'state' ? partOf(t) : by === 'priority' ? t.pri || '' :
    by === 'person' ? personKey(t, people) : t[by] || '';
}
/**
 * A list as groups, by the grouping `by` (a key of GROUPS): the live to-dos of `list`, each in one group. Person
 * groups a to-do under one person alone (personKey); who else is on it shows in the opened to-do. `which` ('work' or 'pool', No time yet) goes into each group's
 * key, under which its fold is remembered; `order` is the list controls' order inside a group. Focus, Status and
 * Priority keep their own order of groups; the others put the largest first and what has no value last (No area, No
 * team, Just me). In Focus,
 * `picked` (a Set of ids) is what the person put on today by hand, and `hand` (ids) their own order of today.
 */
export function groupsOf(list, { which = 'work', by, order = 'smart', today, slotOf, people = [], picked, hand = [] }) {
  const sequence = { focus: Object.keys(FOCUS), state: ['todo','flight','waiting','maybe'], priority: ['high','medium','low',''] }[by];
  const groups = new Map();
  for (const t of list) {
    if (!live(t)) continue;
    const id = groupId(t, by, today, picked, people);
    if (!groups.has(id)) {
      const label = by === 'focus' ? FOCUS[id] : by === 'state' ? NAME[id] : by === 'priority' ? PRI[id] || 'No priority' :
        by === 'person' ? id || 'Just me' : id || 'No ' + by;
      groups.set(id, { id, key: `${which}:${by}:${id}`, by, label, items: [], missing: !id });
    }
    groups.get(id).items.push(t);
  }
  const bands = [...groups.values()];
  for (const b of bands) b.items.sort(sortFor(order, today, slotOf, picked));
  // Today is the person's to order: what they placed by hand (`hand`, ids in their order) comes first, in that order;
  // what has come since follows in the day's order.
  const mine = by === 'focus' && hand.length ? groups.get('ready') : null;
  if (mine) { const at = new Map(hand.map((id, i) => [id, i])), place = (t) => at.get(t.id) ?? hand.length; mine.items.sort((a, b) => place(a) - place(b)); }
  return bands.sort((a,b) => sequence ? sequence.indexOf(a.id) - sequence.indexOf(b.id) :
    a.missing - b.missing || b.items.length - a.items.length || a.label.localeCompare(b.label));
}
/** The to-dos Work lists: with the fetched filter on (`fetched`: true, or one kind of `f`, fetched.mjs), what was
 * fetched and is still open; else every live to-do, of one area when one is chosen. */
export function scopeOf(items, f, fetched, area) {
  if (fetched) return fetched === true ? [...f.new, ...f.news] : fetched === 'done' ? [] : f[fetched];
  return items.filter(t => live(t) && (!area || t.area === area));
}

/* ---------- the list controls ---------- */
/** The pills each list shows when nothing is stored: Work's, and No time yet's (`pool`). */
export const LISTS = { work: ['focus', 'person', 'area', 'priority'], pool: ['area', 'state', 'type'] };
/** A list's controls from what is stored (page preferences, `workList` and `poolList`), made whole: unknown groupings
 * dropped, the pills in their stored order (the defaults when none is left), the grouping to open with among them,
 * every choice once in the sequence, the order inside a group, and whether Work shows the latest activity.
 * `team`: whether Work may group by Team, which only a page whose edition brings teams offers. Without it Team is no
 * choice: a stored pill for it is dropped, as an unknown grouping is. While the stored sequence has never held it
 * (until the person moves a pill or ticks one), Team is offered right after Priority, wherever the person moved
 * Priority, and is off until they tick it. */
export function listControls(which, stored, { team = false } = {}) {
  const initial = LISTS[which], saved = stored || {};
  const choices = which === 'work' ? Object.keys(GROUPS).filter(k => k !== 'team' || team) : initial;
  const kept = Array.isArray(saved.pills) ? [...new Set(saved.pills.filter(k => choices.includes(k)))] : [];
  const pills = kept.length ? kept : [...initial];
  const first = pills.includes(saved.first) ? saved.first : pills[0];
  const savedOrder = Array.isArray(saved.sequence) ? saved.sequence : pills;
  const sequence = [...new Set([...savedOrder.filter(k => choices.includes(k)), ...choices])];
  if (which === 'work' && team && !savedOrder.includes('team')) { sequence.splice(sequence.indexOf('team'), 1); sequence.splice(sequence.indexOf('priority') + 1, 0, 'team'); }
  return { pills, sequence, first, order: saved.order === 'priority' ? 'priority' : 'smart', activity: !!saved.activity };
}

/* ---------- the folds ---------- */
/**
 * The folds an earlier page stored, as the groups they meant. `stored` is the folds as stored (page preferences,
 * `shut`: a group's key → folded); the answer is what to add to them, each old key as today's key of the same group,
 * when that group has no fold of its own yet. The old keys stay as stored (a page put back to that version reads
 * them); Done and Snoozed never changed their keys.
 * - A page of template version 7 kept Work's folded groups under their names alone: a state's key (its one grouping
 *   by state, now Status), or an area's, a work type's or a person's name; and No time yet's by their headings. A
 *   folded name is taken over when it can mean only one grouping among `items`.
 * - A page of version 8 before 13 Dec 2026 grouped by Person under the people together, keyed by their names as a
 *   list (`work:person:["Lea","Mo"]`). One person's group, and Just me, keep their fold, open or folded, under
 *   today's key (`work:person:Mo`, `work:person:`); a group of several has no group today, so its fold is left.
 */
export function oldFolds(stored, items) {
  const names = { area: new Set(items.map((t) => t.area).filter(Boolean)), type: new Set(items.map((t) => t.type).filter(Boolean)), person: new Set(items.flatMap((t) => t.people || [])) };
  const NONE = { 'No area': 'work:area:', 'No type': 'work:type:', 'No one else': 'work:person:', 'pool:area:No area': 'pool:area:', 'pool:type:No type': 'pool:type:' };
  const state = (k) => Object.keys(NAME).find((s) => NAME[s] === k);
  const add = {};
  for (const [k, folded] of Object.entries(stored || {})) {
    if (!k.startsWith('work:person:[') || typeof folded !== 'boolean') continue;
    let together; try { together = JSON.parse(k.slice(12)); } catch { continue; }
    const key = Array.isArray(together) && together.length < 2 && `work:person:${together[0] ?? ''}`;
    if (key && !(key in stored)) add[key] = folded;
  }
  for (const [k, folded] of Object.entries(stored || {})) {
    if (folded !== true || ['done', 'snz', 'delivered'].includes(k)) continue;
    const as = NONE[k] ? [NONE[k]] : /^pool:state:/.test(k) ? [state(k.slice(11)) && `pool:state:${state(k.slice(11))}`] : /^(work|pool):/.test(k) ? [] :
      ['todo', 'flight', 'waiting', 'maybe'].includes(k) ? [`work:state:${k}`] :
      [names.area.has(k) && `work:area:${k}`, names.type.has(k) && `work:type:${k}`, names.person.has(k) && `work:person:${k}`];
    const keys = as.filter(Boolean);
    if (keys.length === 1 && !(keys[0] in stored) && !(keys[0] in add)) add[keys[0]] = true;
  }
  return add;
}
