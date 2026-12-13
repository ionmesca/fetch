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
//   focusKey(t, today)       the Focus group that takes a to-do: the first that matches
//   byDay(today, slotOf)     the order of a day, as a comparator
//   groupsOf(list, { which, by, order, today, slotOf })  the list as groups, each { id, key, by, label, names, items,
//                            missing }, in the grouping's order
//   scopeOf(items, f, fetched, area)  the to-dos Work lists: what was fetched, or the open ones (of one area)
//   LISTS, listControls(which, saved)  the list controls as stored, made whole
//   oldFolds(stored, items)  the folds a page of template version 7 stored, as the groups they meant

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
export const GROUPS = { focus: 'Focus', person: 'Person', area: 'Area', priority: 'Priority', type: 'Work type', state: 'Status' };
export const FOCUS = { due: 'Late or due today', ready: 'Ready or planned today', flight: 'In flight', todo: 'Up next', waiting: 'Waiting on others', maybe: 'Maybe' };
/** In a band, the order of a day: Late, then Due today, then on today, then the rest. Inside each, what has a time in
 * Calendar comes by that time, ahead of what has none; then high priority; then as they came. `slotOf(t)` is the
 * to-do's time, the owner's or a suggested one, or null. */
export function byDay(today, slotOf) {
  const rank = (t) => (overdue(t) ? 0 : t.due?.late ? 1 : onToday(t, today) ? 2 : 3);
  // a day and a start as text sort as times do; no time is said outright, never left to how a stand-in for it collates
  const timeOf = (t) => { const sl = slotOf(t); return sl ? `${sl.day} ${String(sl.s).padStart(4, '0')}` : ''; };
  return (a, b) => { const x = timeOf(a), y = timeOf(b); return rank(a) - rank(b) || !x - !y || (x < y ? -1 : x > y ? 1 : 0) || (a.pri === 'high' ? 0 : 1) - (b.pri === 'high' ? 0 : 1); };
}
const priorityRank = t => ({ high: 0, medium: 1, low: 2 }[t.pri] ?? 3);
/** The order inside a group: the day's ('smart'), or by priority first. */
const sortFor = (order, today, slotOf) => { const day = byDay(today, slotOf); return order === 'priority' ? (a,b) => priorityRank(a) - priorityRank(b) || day(a,b) : day; };
/** Focus: the first matching group takes the to-do. A suggested time alone is no plan. */
export function focusKey(t, today) {
  if (t.due?.late) return 'due';
  if (readyOf(t) || (t.slot?.set && t.slot.day === today)) return 'ready';
  return partOf(t);
}
/**
 * A list as groups, by the grouping `by` (a key of GROUPS): the live to-dos of `list`, each in one group. Person
 * groups a shared to-do once, under the names together. `which` ('work' or 'pool', No time yet) goes into each group's
 * key, under which its fold is remembered; `order` is the list controls' order inside a group. Focus, Status and
 * Priority keep their own order of groups; the others put the largest first and what has no value last.
 */
export function groupsOf(list, { which = 'work', by, order = 'smart', today, slotOf }) {
  const sequence = { focus: Object.keys(FOCUS), state: ['todo','flight','waiting','maybe'], priority: ['high','medium','low',''] }[by];
  const groups = new Map();
  for (const t of list) {
    if (!live(t)) continue;
    const names = by === 'person' ? [...new Set(t.people)].sort() : [];
    const id = by === 'focus' ? focusKey(t, today) : by === 'state' ? partOf(t) : by === 'priority' ? t.pri || '' :
      by === 'person' ? JSON.stringify(names) : t[by] || '';
    if (!groups.has(id)) {
      const label = by === 'focus' ? FOCUS[id] : by === 'state' ? NAME[id] : by === 'priority' ? PRI[id] || 'No priority' :
        by === 'person' ? names.join(' + ') || 'Just me' : id || 'No ' + by;
      groups.set(id, { id, key: `${which}:${by}:${id}`, by, label, names, items: [], missing: !id || id === '[]' });
    }
    groups.get(id).items.push(t);
  }
  const bands = [...groups.values()];
  for (const b of bands) b.items.sort(sortFor(order, today, slotOf));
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
 * every choice once in the sequence, the order inside a group, and whether Work shows the latest activity. */
export function listControls(which, stored) {
  const initial = LISTS[which], saved = stored || {};
  const choices = which === 'work' ? Object.keys(GROUPS) : initial;
  const kept = Array.isArray(saved.pills) ? [...new Set(saved.pills.filter(k => choices.includes(k)))] : [];
  const pills = kept.length ? kept : [...initial];
  const first = pills.includes(saved.first) ? saved.first : pills[0];
  const savedOrder = Array.isArray(saved.sequence) ? saved.sequence : pills;
  const sequence = [...new Set([...savedOrder.filter(k => choices.includes(k)), ...choices])];
  return { pills, sequence, first, order: saved.order === 'priority' ? 'priority' : 'smart', activity: !!saved.activity };
}

/* ---------- the folds ---------- */
/**
 * The folds a page of template version 7 stored, as the groups they meant. That page kept Work's folded groups under
 * their names alone: a state's key (its one grouping by state, now Status), or an area's, a work type's or a person's
 * name; and No time yet's by their headings. `stored` is the folds as stored (page preferences, `shut`: a group's key →
 * folded); the answer is what to add to them, each folded old name as today's key of the same group, when the name
 * can mean only one grouping among `items` and that group has no fold of its own yet. The old names stay as stored
 * (a page put back to that version reads them); Done and Snoozed never changed their keys.
 */
export function oldFolds(stored, items) {
  const names = { area: new Set(items.map((t) => t.area).filter(Boolean)), type: new Set(items.map((t) => t.type).filter(Boolean)), person: new Set(items.flatMap((t) => t.people || [])) };
  const NONE = { 'No area': 'work:area:', 'No type': 'work:type:', 'No one else': 'work:person:[]', 'pool:area:No area': 'pool:area:', 'pool:type:No type': 'pool:type:' };
  const state = (k) => Object.keys(NAME).find((s) => NAME[s] === k);
  const add = {};
  for (const [k, folded] of Object.entries(stored || {})) {
    if (folded !== true || ['done', 'snz', 'delivered'].includes(k)) continue;
    const as = NONE[k] ? [NONE[k]] : /^pool:state:/.test(k) ? [state(k.slice(11)) && `pool:state:${state(k.slice(11))}`] : /^(work|pool):/.test(k) ? [] :
      ['todo', 'flight', 'waiting', 'maybe'].includes(k) ? [`work:state:${k}`] :
      [names.area.has(k) && `work:area:${k}`, names.type.has(k) && `work:type:${k}`, names.person.has(k) && `work:person:${JSON.stringify([k])}`];
    const keys = as.filter(Boolean);
    if (keys.length === 1 && !(keys[0] in stored)) add[keys[0]] = true;
  }
  return add;
}
