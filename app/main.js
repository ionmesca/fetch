// Fetch opens on Work. Each group owns its walk. Plan ahead and Track progress keep
// their internal view names so existing links and stored settings continue to work.
// State: DB is the to-dos, changed only through createChanges, so every change has Undo. S is what is on screen.
// Every pressable names what it does in data-do, with data-id and data-arg; one click handler runs them (run()).
// Where the data comes from and where changes go is the source's to say: startPage(source) is this module's one
// export, and the source is the record (app/record/index.mjs, openRecord), which reads Notion and saves each change
// behind. app/start.mjs hands it over.
import { createChanges, duration, easing, focusSoon, icon, logo, logoLabel } from '../vendor/kit/lib/page.mjs';
import { toast } from '../vendor/kit/components/toast/behaviour.js';
import { DAY_END, DAY_START, addDays, busyMinutes, dayLong, dayShort, daysApart, earlierPages, fit, hm, isWorkday, keyOf as dayKey, nextWorkday, parseSnooze, span, whenText, workdayFrom } from './days.mjs';
import { IMPACT, LEVELS, SHELF, UNITS, ageColumns, bestDay, breakdown, cleared, focusOf, levelOf, median, pile, shelfFit, streak, waited, weightOf } from './signals.mjs';
import { palette, DOODLES, MOTIF_NAMES, THEMES, doodle, doodleAt, folder, folderOf, hash } from './sets.mjs';
import { playPup } from './play.mjs';
import { PUP_ICON, MARK_DEFS, SCENE_DEFS } from '../pup/scene-defs.gen.mjs';

/** The page, started on `SRC`, the source (app/record/index.mjs). Called once. (The body is not indented: it holds
 * template literals that span lines, whose text indenting would change.) */
export function startPage(SRC) {
// The phone uses the medium weight only once rows arrive. Decode all embedded faces during the read.
for (const face of document.fonts) face.load().catch(() => {});
// D is the data as last read; DB the to-dos as they stand now, changed only through createChanges. Both are replaced
// when the source reads again (adopt, below). Until the first read, D is null and the page says it is reading.
let D = null, DB = { items: [] };
const VIEWS = [['work', 'Work'], ['calendar', 'Plan ahead'], ['progress', 'Track progress']];
const S = { navShut: SRC.pref('navShut') !== false, view: 'work', now: SRC.now(), page: 0, by: 'area', detail: false, chunk: null, cur: null, sel: null, area: null, group: 'focus', more: {}, open: {}, kids: {}, shut: { done: true, snz: true, ...(SRC.pref('shut') || {}) }, copied: {}, poolBy: 'area', doneBy: 'area', win: null, range: '7', calDay: 0, calPool: false, meeting: null,
  // set as the page runs: the screen (phone, listW), what was fetched and the look it is counted from (fetched, took,
  // fromKept, bounce, landed), the pup's mood, the source's status, where focus goes back to (origin), the walk's card
  // held through a read (keep), a grouping the person chose (groupChosen, poolByChosen), No time yet's order (poolOrder)
  phone: undefined, listW: undefined, fetched: undefined, took: undefined, fromKept: undefined, bounce: undefined, landed: undefined, mood: undefined, status: undefined, origin: undefined, keep: undefined, groupChosen: undefined, poolByChosen: undefined, poolOrder: undefined };
// The days ahead (the five the page opens on, then ten more for the Calendar's later weeks), the week behind, and the
// rest that follows from the data: set by adopt() whenever data arrives.
let DAYS = [], TODAY = null, H1 = 19, WEEK = [], COLS = [], EARLIER = [], PAGES_BACK = 0, PAGES_AHEAD = 0;
// Keyboard navigation changes the view in place, including the sheet and the command palette.
const root = document.documentElement;
const keyed = () => root.hasAttribute('data-keyboard');
document.addEventListener('keydown', () => root.setAttribute('data-keyboard', ''), true);
document.addEventListener('pointerdown', () => root.removeAttribute('data-keyboard'), true);
const PHONE = matchMedia('(max-width: 640px)');
const H0 = 8;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const item = (id) => DB.items.find((t) => t.id === id);
const NUM = new Intl.NumberFormat('en-GB');
const num = (n) => NUM.format(n);
const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
/** A sticker: an emoji that stands for a kind of thing. Never a state: the box is. */
const emo = (e) => (e ? `<span class="emo" aria-hidden="true">${esc(e)}</span>` : '');
/** An area's folder (sets.mjs): the motif its record sticker names, else a word in its name, else a stable pick from
 * its name. "No area" has none. */
const folderNo = (a) => folderOf(a, D.areas?.[a]);
const areaMark = (a) => (a && !/^No /.test(a) ? `<span class="area-m" aria-hidden="true">${folder(folderNo(a))}</span>` : '');
/** A kind of work as its icon; a kind the page does not know keeps the tag. Each name written out, so the build packs it. */
const TYPES = { 'deep work': () => icon('headphones'), review: () => icon('eye'), decision: () => icon('diamond'), communication: () => icon('chat-text'), 'meeting prep': () => icon('clipboard-text'), planning: () => icon('flag'), 'planning & team': () => icon('flag'), admin: () => icon('archive'), automation: () => icon('lightning'), design: () => icon('pen-nib'), 'brand & web': () => icon('globe') };
const TYPE_NAMES = ['Deep work', 'Review', 'Decision', 'Communication', 'Meeting prep', 'Planning', 'Admin', 'Automation', 'Design', 'Brand & Web'];
const typeIcon = (type) => (TYPES[String(type || '').trim().toLowerCase()] || (() => icon('tag')))();
const typeMark = (t) => (t && !/^No /.test(t) ? `<span class="type-m" aria-hidden="true">${typeIcon(t)}</span>` : '');

/* Fetch's pup, in the state that fits (pup.mjs: drawn once, in pup/marks.html; the build puts its parts
   ahead of the page). It shows where a place is empty or something has happened, never on a to-do, a draft or the
   calendar. It is decoration: the words beside it say the same. */
const PUP = { pup: 'm-pup', peek: 'm-peek', fetching: 'm-run', done: 'm-happy', party: 'm-party', asleep: 'm-sleep', puzzled: 'm-puzzled' };
const pup = (state) => `<svg class="pup" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><use href="#${PUP[state]}"/></svg>`;
/* The pup whole, doing something (pup.mjs; drawn in pup/scenes.html): the picture for loading and for a
   place that is empty. A state with a scene shows it large, over its words; `small` keeps the head beside them. */
const SCENE = { fetching: 's-fetch', done: 's-done', asleep: 's-asleep', puzzled: 's-puzzled', door: 's-door', sniff: 's-sniff', wait: 's-wait', watch: 's-watch' };
const scene = (state) => `<svg class="pup scene" viewBox="0 0 96 72" aria-hidden="true" focusable="false"><use href="#${SCENE[state]}"/></svg>`;
/* The big pup of an empty place, one size everywhere (page.css, .k-empty-scene). Where it is the empty place itself
   (no to-do open, nothing open, a walk done, nothing due, the first run, a search that finds nothing) it is Catch or
   another pose that can be pressed (play.mjs): Catch watches the pointer and plays; the others hop. Loading and what
   went wrong keep their picture still. `ball`: Catch holds the ball (something fetched and not yet seen). */
const play = playPup();
const POSE = { peek: 'watch', done: 'watch', asleep: 'asleep', wait: 'wait', sniff: 'sniff', watch: 'watch' };
const CHEER = '<svg class="pup cheer" viewBox="0 0 96 72" aria-hidden="true" focusable="false"><path class="fm-ball fm-fine" d="M14 15Q14 21 9 21Q14 21 14 27Q14 21 19 21Q14 21 14 15ZM80 22Q80 27 75 27Q80 27 80 32Q80 27 85 27Q80 27 80 22Z"/><path class="fm-fine" d="M71 9l2-3M84 15l4-1M9 39l-3-1M17 49l-2 2"/></svg>';
function bigPup(state, { ball = false } = {}) {
  const pose = POSE[state];
  if (!pose) return `<span class="k-empty-scene" aria-hidden="true">${scene(state)}</span>`;
  const label = pose === 'watch' ? 'Play with the pup' : pose === 'asleep' ? 'Wake the pup' : 'Pat the pup';
  return `<button type="button" class="k-empty-scene play" data-pose="${pose}" data-state="${state}"${ball ? ' data-ball' : ''} aria-label="${label}">${scene(pose)}${pose === 'watch' ? CHEER : ''}</button>`;
}
/* What is new since a page was set up arrives in the app's files, never in the page's own markup: a person's page
   keeps the markup it was given (it holds their settings), and an update copies the files only. Refresh the shared parts and symbols together before
   drawing the first pup. The same applies to search's way out on a phone and its empty picture. */
document.head.append(Object.assign(document.createElement('link'), { rel: 'icon', href: PUP_ICON }));
document.getElementById('pup-defs')?.remove();
document.getElementById('scene-defs')?.remove();
document.body.insertAdjacentHTML('afterbegin', MARK_DEFS + SCENE_DEFS);
{
  const field = document.querySelector('#cmdk .k-command-field'), none = document.querySelector('#cmdk ui-command-empty');
  if (field && !field.querySelector('.cmdk-x')) field.insertAdjacentHTML('beforeend', '<button type="button" class="k-button cmdk-x" data-variant="ghost" data-size="s" data-do="unsearch">Cancel</button>');
  if (none) none.innerHTML = `${bigPup('sniff')}<b>Nothing found</b><span>Try fewer words or a different name.</span>`;
  for (const [k, v] of [['autocapitalize', 'none'], ['autocorrect', 'off'], ['spellcheck', 'false'], ['enterkeyhint', 'go']]) field?.querySelector('input')?.setAttribute(k, v);
}
/** An empty state: the kit's Empty with the pup in place of its round mark. */
const empty = (state, title, text, { variant = '', actions = '', cls = '', small = false, ball = false, body = '' } = {}) => `<div class="k-empty${(SCENE[state] || POSE[state]) && !small ? ' k-empty-big' : ''}${cls ? ` ${cls}` : ''}"${variant ? ` data-variant="${variant}"` : ''} role="status">${(SCENE[state] || POSE[state]) && !small ? bigPup(state, { ball }) : `<span class="k-empty-mark k-empty-pup" aria-hidden="true">${pup(PUP[state] ? state : 'puzzled')}</span>`}${body || `<div class="k-empty-body">${title ? `<p class="k-empty-title">${title}</p>` : ''}${text ? `<p class="k-empty-text">${text}</p>` : ''}${actions ? `<div class="k-actions">${actions}</div>` : ''}</div>`}</div>`;

/* ---------- a to-do's standing ---------- */
const live = (t) => !t.done && !t.gone && !t.snz;
/** Still to be met in a walk: live, and not yet acted on in this sitting (sent, started). */
const inWalk = (t) => live(t) && !t.acted;
const stateOf = (t) => (t.done ? 'done' : t.gone ? 'gone' : t.snz ? 'snz' : t.state);
const NAME = { maybe: 'Maybe', todo: 'Not started', flight: 'In flight', waiting: 'Waiting', snz: 'Snoozed', done: 'Done', gone: 'Not mine' };
const onToday = (t) => t.ready || (t.slot?.set && t.slot.day === D.today);
const startable = (t) => !!t.start.copy && t.start.kind !== 'message' && (t.state === 'todo' || t.acted);
const quick = (t) => ['message', 'decision'].includes(t.start.kind) || (t.est && t.est <= 20);
const lenOf = (t) => (t.start.kind === 'message' ? 30 : Math.max(30, Math.min(t.est || 45, 120)));
const people = () => [...new Set(DB.items.filter((t) => !t.ended).flatMap((t) => t.people))];
/** The person a meeting is with, when its title says it is a one-to-one with someone the to-dos name. */
const personOf = (m) => (/<>|1[:/]1|\//.test(m.title) ? people().find((n) => new RegExp(`(?<![\\p{L}\\p{N}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u').test(m.title)) : null) || null;
const withPerson = (p) => DB.items.filter((t) => live(t) && t.people.includes(p));

/** The day a to-do is on: today when it is prepared for today, else the coming day it was put on, else none. */
const dayOf = (t) => (onToday(t) ? D.today : t.day && t.day > D.today ? t.day : null);
/** Suggested slots, id → { day, s, e }: on each day, what is on it and has no time of the person's own goes into the gaps,
 * messages first; today from now on. */
let SUG = {};
function plan() {
  SUG = {};
  for (const d of DAYS) {
    const set = DB.items.filter((t) => live(t) && t.slot?.set && t.slot.day === d.key).map((t) => t.slot);
    const todo = DB.items.filter((t) => inWalk(t) && !t.slot?.set && dayOf(t) === d.key).sort((x, y) => (x.start.kind === 'message' ? 0 : 1) - (y.start.kind === 'message' ? 0 : 1));
    const got = fit(todo.map((t) => ({ id: t.id, len: lenOf(t) })), [...d.meetings, ...set], d.key === D.today ? Math.max(S.now + 5, DAY_START) : DAY_START);
    for (const [id, sl] of Object.entries(got)) SUG[id] = { day: d.key, ...sl };
  }
}
const slotOf = (t) => (t.slot?.set ? t.slot : SUG[t.id] || null);
/** Everything done: what was done in this sitting, then what the record already had, each keyed by its to-do's id, so
 * the key stays put across sittings (Progress lights them by it, and remembers which it has shown). doneList is the part of it in Progress's range (WEEK, set by
 * setRange). */
const closedAll = () => [...DB.items.filter((t) => t.done && !t.ended).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0)).map((t) => ({ key: t.id, title: t.title, area: t.area, type: t.type, outcome: '', when: 'Today', day: D.today, seen: t.seen, origin: t.origin, source: t.source, impact: t.impact || null, prs: t.kids.filter((k) => k.kind === 'pr' && k.state === 'done' && k.url).map(({ label, url }) => ({ label, url })) })), ...D.closed.map((x, i) => ({ key: x.id || `c${i}`, ...x })).filter((x) => { const t = item(x.key); return !t || t.ended; })];
const doneList = () => closedAll().filter((x) => x.day >= WEEK[0]);

/* ---------- small pieces ---------- */
/** A state's mark: the kit Checkbox's box in the shapes the earlier Today used (open, high in red, waiting half filled,
 * maybe dashed, done green with its tick), plus in flight and snoozed. It is read, never ticked. */
const mark = (s) => `<i class="st" data-state="${s}" role="img" aria-label="${NAME[s]}">${s === 'done' ? icon('check') : s === 'snz' ? icon('moon') : s === 'maybe' ? QUESTION : ''}</i>`;
/** Maybe's small question mark, inside its dashed box. */
const QUESTION = '<svg class="maybe-q" viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 5.5a2.5 2.3 0 1 1 3.6 2.1L8 8.6v.6M8 11.6v.05" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** The same mark where words beside it already say the state: in a key, a chip, a menu item. */
const pic = (s) => `<span class="pic" aria-hidden="true">${mark(s)}</span>`;
/** A to-do's mark. At the start of a list row it is a checkbox (`press`): pressing it marks the to-do done. */
function markOf(t, { press = false } = {}) {
  const s = stateOf(t);
  return press && live(t) ? `<button type="button" class="st" data-state="${s}" role="checkbox" aria-checked="false" aria-label="Done: ${esc(t.title)}" data-do="done" data-id="${esc(t.id)}">${s === 'maybe' ? QUESTION : ''}${icon('check')}</button>` : mark(s);
}
/** Text that gives way in its middle: the start shortens with an ellipsis, the last words always show. Short text
 * is one piece. The full text is the title. */
const mid = (text) => { const t = String(text || ''), cut = t.length > 48 ? t.lastIndexOf(' ', t.length - 18) : -1; return cut < 12 ? `<span class="mid"><span class="mid-h">${esc(t)}</span></span>` : `<span class="mid" title="${esc(t)}"><span class="mid-h">${esc(t.slice(0, cut))}</span><span class="mid-t">${esc(t.slice(cut))}</span></span>`; };
/** A quiet button for what is not the main thing: Go through, Show more. Underlines are kept for links. */
const ghost = (label, verb, { arg = '', id = '', pressed = null, expanded = null } = {}) => `<button type="button" class="k-button" data-variant="ghost" data-size="s" data-do="${verb}" data-arg="${esc(arg)}" data-id="${esc(id)}"${pressed == null ? '' : ` aria-pressed="${pressed}"`}${expanded == null ? '' : ` aria-expanded="${expanded}"`}>${esc(label)}</button>`;
/** A tool's mark by name, or nothing when the kit has none for it. */
const tool = (name) => { try { return name ? logo(name) : ''; } catch { return ''; } };
/** A tool's mark as a chip's sticker; with no mark, no sticker and no slot. */
const toolMark = (name) => { const m = tool(name); return m ? `<span class="k-chip-sticker">${m}</span>` : ''; };
/** A chip: static, or pressable when it names what it does. Sticker form is the tilted one that hangs off the pill. */
function chip(sticker, words, { run: verb = '', tint = '', tilt = !sticker.startsWith('<'), pressed = null, arg = '' } = {}) {
  // emoji stickers tilt; a state's mark, a face or a tool's mark sits straight in the pill, in the sticker's box
  sticker = sticker.replace(/^<span class="pic"/, '<span class="pic k-chip-sticker"');
  const attrs = `class="k-chip"${tilt ? ' data-sticker' : ''}${tint ? ` data-variant="${tint}"` : ''}`, inner = `${sticker ? (sticker.startsWith('<') ? sticker : `<span class="k-chip-sticker" aria-hidden="true">${sticker}</span>`) : ''}${esc(words)}`;
  return verb ? `<button type="button" ${attrs} data-do="${verb}" data-arg="${esc(arg)}"${pressed == null ? '' : ` aria-pressed="${pressed}"`}>${inner}</button>` : `<span ${attrs}>${inner}</span>`;
}
/** What is ready for a to-do, from its Prepared row's kind, as the one sticker its row carries after the title: a
 * reply, nudge or email drafted, a brief for an agent, a prep sheet (on a review, the review's), a decision sheet. */
const RS = { reply: 'Reply drafted', nudge: 'Nudge drafted', email: 'Email drafted', brief: 'Brief for an agent', review: 'To review', prep: 'Prep ready', decision: 'Decision ready' };
function readyOf(t) {
  const s = t.start;
  if (!live(t) || t.acted || s.ask) return null;
  if (s.kind === 'message') return s.word || (s.nudge ? 'nudge' : 'reply');
  if (!s.copy) return null;
  return s.sheet === 'prep' && s.kind === 'review' ? 'review' : RS[s.sheet] ? s.sheet : null;
}
const readyArt = (k) => `<i class="art" data-art="ready-${k}" role="img" aria-label="${RS[k]}" title="${RS[k]}"></i>`;
/** A person: their picture when the colleague directory (today-people) has one; with none, or while it loads, or when
 * it fails, their doodle (sets.mjs), picked from their name, so the same person wears the same one everywhere. */
const face = (p) => { const who = D.people[p]; return `<ui-avatar class="k-avatar" data-size="s">${who?.img ? `<img src="${esc(who.img)}" alt="">` : ''}<ui-avatar-fallback>${doodle(who?.name || p)}</ui-avatar-fallback></ui-avatar>`; };
const whoIs = (p) => { const who = D.people[p]; return who ? `${who.name || p}${who.title ? ` (${who.title})` : ''}` : p; };
const avatars = (t) => (t.people.length ? `<span class="faces" title="${esc(t.people.map(whoIs).join(', '))}">${t.people.slice(0, 3).map(face).join('')}${t.people.length > 3 ? `<span class="faces-n">+${t.people.length - 3}</span>` : ''}</span>` : '');
const btn = (label, verb, id, { variant = '', size = '', arg = '', ico = '', lead = false } = {}) => `<button type="button" class="k-button"${variant ? ` data-variant="${variant}"` : ''}${size ? ` data-size="${size}"` : ''} data-do="${verb}" data-id="${esc(id ?? '')}" data-arg="${esc(arg)}"${lead ? ' data-lead' : ''}>${ico}${esc(label)}</button>`;
const iconBtn = (label, verb, id, glyph, { variant = 'ghost', arg = '', off = false } = {}) => `<button type="button" class="k-button" data-variant="${variant}" data-size="s" data-icon aria-label="${esc(label)}" title="${esc(label)}" data-do="${verb}" data-id="${esc(id ?? '')}" data-arg="${esc(arg)}"${off ? ' disabled' : ''}>${glyph}</button>`;
const out = (label, url, variant = 'secondary') => `<a class="k-button" data-variant="${variant}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}${icon('arrow-up-right')}</a>`;

/* ---------- one to-do in detail (the Briefing): where it stands, what happened, what is ready, the rest ----------
   Top to bottom: a bar with its state (a menu), where it is in the list and the way to the next, and Close; the title
   and its properties; Latest activity (who said what, where and when: the ask and the latest word, with Earlier
   activity folding open between them); the ready item (a draft, a sheet, an agent's session); related work and links.
   Its actions sit in a bar at its foot: Snooze, Start in agent, Mark done. The one thing a ready item asks for (copy
   it, then say it was sent or started) is inside the item. Everything shown is what the record holds. */
const PRI = { high: 'High', medium: 'Medium', low: 'Low' };
/** Past its day, not merely due today: the only lateness that is red. */
const overdue = (t) => !!t.due?.late && !/today/i.test(t.due.text);
/** A plan is one edit. Meetings and confirmed work occupy time. Focus blocks and suggestions can move. */
function planned(t) {
  const sl = slotOf(t);
  const label = sl ? `${sl.day === D.today ? 'Today' : dayShort(sl.day)} · ${hm(sl.s)} · ${span(sl.e - sl.s)}` : 'Plan';
  return `<button type="button" class="k-button" data-variant="ghost" data-size="s" aria-haspopup="dialog" data-do="plan" data-id="${esc(t.id)}">${icon('calendar')}${label}${icon('chevron-down')}</button>`;
}

const planner = document.createElement('dialog');
planner.className = 'planner k-material-float';
planner.setAttribute('aria-labelledby', 'plan-title');
document.body.append(planner);
let draft;
function occupied(day, id) {
  const kept = DB.items.filter(t => t.id !== id && live(t) && t.slot?.set && t.slot.day === day.key)
    .map(t => ({ ...t.slot, title: t.title }));
  return [...day.meetings, ...kept];
}
function planStarts(day, id, len) {
  const busy = occupied(day, id);
  const from = day.key === D.today ? Math.max(SRC.now() + 5, DAY_START) : DAY_START;
  const times = [];
  for (let s = Math.ceil(from / 15) * 15; s + len <= DAY_END; s += 15) {
    const taken = busy.find(b => b.s < s + len && b.e > s);
    // Keep each meeting once at its own time. Omit starts that would run into it.
    if (!taken) times.push({ s });
  }
  const takenAt = new Map();
  for (const block of busy) {
    if (block.e <= from || block.s >= DAY_END) continue;
    if (!takenAt.has(block.s)) takenAt.set(block.s, []);
    takenAt.get(block.s).push(block);
  }
  for (const [s, taken] of takenAt) times.push({ s, taken });
  return times.sort((a, b) => a.s - b.s);
}
function slotPill(name, value, text, label, suggested = false) {
  return choice('radio', `name="${name}" value="${value}" aria-label="${esc(label)}"`, draft[name] === value, text,
    { slot: true, suggested });
}
function showPlan(id) {
  const t = item(id), sl = slotOf(t);
  const day = DAYS.find(d => d.key === (sl?.day || dayOf(t))) || TODAY;
  draft = { id, day: day.key, start: sl?.s, length: sl ? sl.e - sl.s : t.est || lenOf(t) };
  planner.innerHTML = `<div class="plan-body">
    <div class="plan-head"><div><span class="soft">Plan</span><h2 id="plan-title">${esc(t.title)}</h2></div>
    <button class="k-button" data-variant="ghost" data-size="s" data-icon type="button" data-dismiss aria-label="Close plan">${icon('xmark')}</button></div>
    <div class="plan-days"></div><div class="plan-times"></div><div class="plan-length"></div>
    <div class="plan-result" role="status"></div></div>
    <div class="plan-actions"><button type="button" class="k-button" data-variant="ghost" data-unplan>No time yet</button>
    <button type="button" class="k-button" data-variant="accent" data-confirm></button></div>`;
  drawPlan();
  planner.showModal();
  placePlan();
  revealStart();
}
function placePlan() {
  if (!planner.open || S.phone) return;
  const row = document.querySelector('#card [data-do=plan]');
  if (!row) return planner.close();
  const r = row.getBoundingClientRect();
  planner.style.setProperty('--height', planner.offsetHeight + 'px');
  planner.style.setProperty('--anchor-x', r.left + 'px');
  planner.style.setProperty('--anchor-y', r.bottom + 'px');
}
window.addEventListener('resize', placePlan);
function revealStart() {
  const pill = planner.querySelector('[name=start]:checked')?.parentElement;
  if (pill) {
    const grid = pill.parentElement;
    const stride = pill.offsetHeight + parseFloat(getComputedStyle(grid).rowGap);
    grid.scrollTop = Math.max(0, pill.offsetTop - stride);
  }
}
function drawPlan(changed) {
  const { id, day, length } = draft, t = item(id), index = DAYS.findIndex(d => d.key === day);
  if (!t || !live(t) || index < 0) return planner.close();
  const d = DAYS[index], times = planStarts(d, id, length), free = times.filter(x => !x.taken);
  const suggestion = SUG[id]?.day === day ? SUG[id].s : null;
  if (!free.some(x => x.s === draft.start)) {
    // Prefer a gap that also preserves the other suggestions. Only confirmed plans reserve time.
    const suggested = Object.entries(SUG).filter(([key, sl]) => key !== id && sl.day === day);
    draft.start = (free.find(x => x.s === suggestion) ||
      free.find(x => !suggested.some(([, sl]) => x.s < sl.e && x.s + length > sl.s)) || free[0])?.s;
  }
  const first = index - index % 5;
  const days = DAYS.slice(first, first + 5).map(date => {
    const left = DAY_END - DAY_START - busyMinutes(occupied(date, id), DAY_START, DAY_END);
    const time = date.key > D.readTo ? 'Unread' : span(left);
    return slotPill('day', date.key, `<span>${date.key === D.today ? 'Today' : date.short.split(' ')[0]}</span><b>${+date.key.slice(-2)}</b><span>${time}</span>`,
      date.short + (date.key > D.readTo ? ', meetings not read yet' : ', ' + time + ' free'));
  }).join('');
  const head = `<div class="plan-caption"><b>Day</b><span class="soft">· free time</span><span class="grow"></span>
    <button type="button" class="k-button" data-icon data-size="s" data-variant="ghost" data-shift="-5" aria-label="Previous five days"${first ? '' : ' disabled'}>${icon('chevron-left')}</button>
    <button type="button" class="k-button" data-icon data-size="s" data-variant="ghost" data-shift="5" aria-label="Next five days"${first + 5 >= DAYS.length ? ' disabled' : ''}>${icon('chevron-right')}</button></div>`;
  const starts = times.map(({ s, taken }, i) => taken ?
    `<button type="button" class="slot-pill" data-taken="${s}" data-index="${i}" aria-label="${hm(s)}, taken by ${esc(taken.map(b => b.title).join(', '))}">${hm(s)}</button>` :
    slotPill('start', s, hm(s), hm(s) + (s === suggestion ? ', suggested' : ''), s === suggestion)).join('');
  const current = slotOf(t);
  const lengths = [...new Set([15, 30, 45, 60, 90, 120, 180, t.est, current && current.e - current.s, length].filter(n => n > 0))].sort((a, b) => a - b);
  const group = (name, html) => `<div class="slots" role="group" aria-label="${name}">${html}</div>`;
  planner.querySelector('.plan-days').innerHTML = head + group('Day', days);
  planner.querySelector('.plan-times').innerHTML = `<b>Start</b> <span class="soft">· ${span(length)}${d.key > D.readTo ? ' · Meetings not read yet' : ''}</span>` + group('Start', starts);
  planner.querySelector('.plan-length').innerHTML = '<b>Length</b>' + (t.est ? ` <span class="soft">· Estimate ${span(t.est)}</span>` : '') +
    group('Length', lengths.map(n => slotPill('length', n, span(n), span(n))).join(''));
  draft.times = times;
  planResult();
  if (changed) {
    planner.querySelector(`[name="${changed}"]:checked`)?.focus({ preventScroll: true });
    revealStart();
    placePlan();
  }
}
function planResult(taken) {
  const { day, start, length } = draft, button = planner.querySelector('[data-confirm]');
  const when = day === D.today ? 'Today' : dayShort(day);
  const summary = start == null ? 'No time fits. Pick another day or a shorter length.' : `${when}, ${hm(start)} to ${hm(start + length)}.`;
  const result = planner.querySelector('.plan-result');
  result.textContent = summary;
  if (taken) {
    const note = document.createElement('span');
    note.className = 'soft';
    note.textContent = ' ' + [...new Set(taken.map(b => `${b.title} · ${hm(b.s)} to ${hm(b.e)}.`))].join(' ');
    result.append(note);
    result.scrollIntoView({ block: 'nearest' });
  }
  placePlan();
  button.disabled = start == null;
  button.textContent = start == null ? 'Plan' : 'Plan for ' + hm(start);
}
planner.addEventListener('change', e => {
  const { name, value } = e.target;
  draft[name] = name === 'day' ? value : Number(value);
  if (name === 'day') draft.start = null;
  if (name === 'start') planResult();
  else drawPlan(name);
});
function clearPlan(id) {
  changes.change('Back to no time', db => {
    const x = db.items.find(t => t.id === id);
    x.slot = null; x.ready = false; x.day = null;
  });
}
planner.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (e.target === planner) {
    const r = planner.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) planner.close();
  }
  if (!b) {
    if (e.target.matches('[name=start]:checked') && draft.start === +e.target.value) planResult();
    return;
  }
  const { id, day, start, length } = draft, t = item(id);
  if (b.hasAttribute('data-dismiss') || !t || !live(t)) return planner.close();
  if (b.dataset.shift) {
    draft.day = DAYS[DAYS.findIndex(d => d.key === day) + Number(b.dataset.shift)].key;
    draft.start = null;
    return drawPlan('day');
  }
  if (b.dataset.taken) return planResult(draft.times[Number(b.dataset.index)].taken);
  if (b.hasAttribute('data-unplan')) {
    planner.close();
    if (t.slot || t.day || t.ready) clearPlan(id);
  } else if (b.hasAttribute('data-confirm')) {
    const date = DAYS.find(d => d.key === day);
    if (!date || !planStarts(date, id, length).some(x => x.s === start && !x.taken)) return drawPlan('start');
    planner.close();
    const end = start + length;
    if (t.slot?.set && t.slot.day === day && t.slot.s === start && t.slot.e === end) return;
    changes.change(`Planned ${day === D.today ? 'today' : dayShort(day)}, ${hm(start)}–${hm(end)}`, db => {
      const x = db.items.find(y => y.id === id);
      x.slot = { day, s: start, e: end, set: true }; x.day = day;
      if (day !== D.today) x.ready = false;
    });
  }
  focusSoon('#card [data-do=plan]');
});
const kidsHTML = (t) => `<ul class="kids" role="list">${t.kids.map((k) => `<li class="kid">${mark(k.state)}<span>${esc(k.label)}</span>${k.url ? `<a class="more" href="${esc(k.url)}" target="_blank" rel="noopener noreferrer">Open</a>` : ''}</li>`).join('')}</ul>`;
/* Folds: UI SDK's Collapsible around the page's own button (a band's grey heading) and what it folds. Whether each is
   open is the page's to keep (S.shut, S.open), so a redraw draws it the same: a press asks to open or close
   (openchange, below), the page records it and redraws, and the new button takes focus. A closed fold's panel is not
   drawn at all. `kind` says where it is kept: 'shut' in S.shut (bands, open unless shut), 'open' in S.open. */
const foldOf = (kind, key, open, inner) => `<ui-collapsible class="fold-c" data-fold="${kind}" data-key="${esc(key)}"${open ? ' default-open' : ''}>${inner}</ui-collapsible>`;
const foldBtn = (button) => `<ui-collapsible-trigger>${button}</ui-collapsible-trigger>`;
const foldPanel = (open, draw) => (open ? `<ui-collapsible-panel>${draw()}</ui-collapsible-panel>` : '');

/** A link out, as a quiet button: a tool's mark, its words, the arrow. `lead`: the card's one main thing. */
const outBtn = (label, url, { mark = '', lead = false } = {}) => `<a class="k-button" data-variant="ghost" data-size="s" href="${esc(url)}" target="_blank" rel="noopener noreferrer"${lead ? ' data-lead' : ''}>${mark}${esc(label)}${icon('arrow-up-right')}</a>`;
/** The tool a link opens in, by its host, for its mark. */
const HOSTS = [['slack.com', 'slack'], ['mail.google', 'gmail'], ['calendar.google', 'google-calendar'], ['github.com', 'github'], ['linear.app', 'linear'], ['notion.', 'notion'], ['figma.com', 'figma'], ['zoom.us', 'zoom'], ['meet.google', 'google-meet'], ['claude.ai', 'claude']];
const hostTool = (url) => { let h = ''; try { h = new URL(url).host; } catch { return ''; } return HOSTS.find(([k]) => h.includes(k))?.[1] || ''; };
/** A tool's mark by name, or the one mark for a tool that has none of its own (plan decision 3). */
const toolOr = (name) => tool(name) || icon('inbox');
/** Small print for a time a stamp gives (stamp, days.mjs): one with no day is today's. */
const onDay = (w) => (/^\d/.test(w || '') ? `Today ${w}` : w || '');
/** A to-do's state as words with its box, at the start of its top bar: the menu that sets it, while it is open. */
const statusPick = (t) => { const st = stateOf(t), face = `${pic(st)}<span>${NAME[st]}</span>`; return live(t) ? menu(t, `<button type="button" class="k-button st-pick" data-variant="ghost" data-size="s" aria-label="State: ${NAME[st]}. Change it">${face}${icon('chevron-down')}</button>`) : `<span class="st-pick">${face}</span>`; };
const snoozeChoices = () => {
  const next = nextWorkday(D.today), monday = (() => { let d = addDays(D.today, 1); while (new Date(`${d}T12:00:00Z`).getUTCDay() !== 1) d = addDays(d, 1); return d; })();
  const list = [];
  if (S.now < 17 * 60 + 30) list.push(['Later today', { day: D.today, min: 18 * 60 }]);
  list.push([next === addDays(D.today, 1) ? 'Tomorrow' : 'Next working day', { day: next, min: DAY_START }]);
  list.push(monday === next ? ['In a week', { day: workdayFrom(addDays(D.today, 7)), min: DAY_START }] : ['Next week', { day: monday, min: DAY_START }]);
  list.push(['In a month', { day: workdayFrom(addDays(D.today, 28)), min: DAY_START }]);
  return list;
};
function snooze(t) {
  const field = `<label class="k-field"><input type="text" placeholder="Friday, 4 pm, 2 days" aria-label="Snooze until" data-snooze-words="${esc(t.id)}" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done"></label><p class="snz-says" role="status" data-snooze-says></p>`;
  const list = `<div class="snz-list">${snoozeChoices().map(([label, w]) => `<button type="button" class="snz-pick" data-do="snooze" data-id="${esc(t.id)}" data-arg="${w.day}|${w.min}"><span>${label}</span><span class="soft">${esc(whenText(w, D.today))}</span></button>`).join('')}</div>`;
  return `<ui-popover><ui-popover-trigger><button type="button" class="k-button" data-variant="ghost" data-size="s" title="Snooze (S)" data-snooze-for="${esc(t.id)}">${icon('moon')}<span>Snooze</span></button></ui-popover-trigger><ui-popover-content class="k-popover snz" hidden><ui-popover-title class="k-popover-title">Snooze until</ui-popover-title>${S.phone ? list + field : field + list}</ui-popover-content></ui-popover>`;
}
/** A menu item's sign: every item of a menu starts with one, in a column of its own. */
const mi = (sign) => `<span class="mi" aria-hidden="true">${sign}</span>`;
/** A menu that chooses one of a few: the current choice carries a tick at its end. */
const choices = (list, cur) => list.map(([k, label, sign]) => `<ui-menu-item value="${k}"${k === cur ? ' aria-current="true"' : ''}>${mi(sign)}${label}${k === cur ? icon('check') : ''}</ui-menu-item>`).join('');
/** A to-do's menu, behind its state: the other states, Not mine, and the to-do in Notion. */
const menu = (t, trigger) => `<ui-menu data-for="${esc(t.id)}"><ui-menu-trigger>${trigger}</ui-menu-trigger><ui-menu-content class="k-menu" hidden>${['todo', 'flight', 'waiting'].filter((s) => s !== stateOf(t)).map((s) => `<ui-menu-item value="state:${s}">${mi(mark(s))}Set to ${NAME[s].toLowerCase()}</ui-menu-item>`).join('')}<ui-menu-item value="gone">${mi(icon('user-xmark'))}Not mine</ui-menu-item>${t.notion ? `<ui-menu-item value="notion">${mi(tool('notion') || icon('arrow-up-right'))}Open in Notion</ui-menu-item>` : ''}</ui-menu-content></ui-menu>`;

/* What a to-do's main button does: open its session, send its message, answer "is this yours", start its brief, copy
   its sheet, say they replied, or mark it done; a closed one, put back. */
function leadKind(t) {
  const s = t.start, st = stateOf(t);
  if (t.done || t.gone) return 'revert';
  if (st === 'flight') return (t.runs || []).some((r) => r.url && !['finished', 'failed'].includes(r.state)) || t.kids.some((k) => k.kind === 'agent' && k.url && k.state === 'flight') ? 'open' : 'done';
  return s.kind === 'message' ? 'message' : s.ask ? 'ask' : s.copy && s.sheet === 'brief' ? 'brief' : s.copy ? 'copy' : st === 'waiting' ? 'replied' : 'done';
}
/** What a press of Copy copied: the draft or sheet by its row and its words. A new draft for the same to-do (a refresh
 * brought a replacement) is not the one copied, so it asks to be copied again before it can be marked sent. */
const copyKey = (t) => `${t.start.prep || ''}\n${t.start.kind === 'message' ? t.start.text : t.start.copy}`;
/** A button whose label changes once pressed (Copy, then Mark): it is as wide as its longer label from the start, so
 * the press never resizes it or moves what is beside it. */
const swapBtn = (now, other, verb, id, { lead = true, cls = 'k-button lead-b' } = {}) => `<button type="button" class="${cls}" data-variant="ghost" data-size="s" data-do="${verb}" data-id="${esc(id)}"${lead ? ' data-lead' : ''}><span class="swap"><span>${esc(now)}</span><span aria-hidden="true">${esc(other)}</span></span></button>`;
const leadBtn = (label, verb, id, ico = '') => `<button type="button" class="k-button lead-b" data-variant="ghost" data-size="s" data-do="${verb}" data-id="${esc(id)}" data-lead>${ico}${esc(label)}</button>`;

/** The properties under the title: area (its folder), type (its icon), the people on it (their faces), estimate, high
 * priority; then, while it is open, when it is planned and when it is due. A row shows none of the first three: they
 * are here, and a list grouped by one shows it as the group's heading. */
function meta(t) {
  const bits = [t.area ? `<span>${areaMark(t.area)}${esc(t.area)}</span>` : '', t.type ? `<span>${typeIcon(t.type)}${esc(t.type)}</span>` : '', t.people.length ? `<span class="meta-who">${avatars(t)}${esc(t.people.map((p) => D.people[p]?.name || p).join(', '))}</span>` : '', t.pri === 'high' ? `<span>${priMark('high')}High</span>` : ''].filter(Boolean);
  const due = t.due ? `<span class="due"${overdue(t) && live(t) ? ' data-over' : ''}>${icon('flag')}${esc(t.due.text.replace(/^Was due/, 'Due'))}</span>` : '';
  const estimate = t.est ? `<span>${icon('clock')}${span(t.est)}</span>` : '';
  const time = live(t) ? `<div class="meta plan">${estimate}${planned(t)}${due}</div>` : '';
  if (!live(t) && estimate) bits.push(estimate);
  return `${bits.length ? `<p class="meta">${bits.join('')}</p>` : ''}${time || (due && !t.done && !t.gone ? `<p class="meta">${due}</p>` : '')}`;
}
/** Where it stands, said once, in its colour: snoozed until when, waiting on whom since when, back for a reason. */
function cue(t) {
  const out = [];
  if (t.snz && !t.done && !t.gone) out.push(`<div class="cue">${icon('moon')}<p>Snoozed until <b>${esc(whenText(t.snz, D.today))}</b></p></div>`);
  if (t.n?.wake && live(t)) out.push(`<div class="cue" data-tone="info">${icon('sun-bright')}<p>Back: ${esc(t.n.wake)}</p></div>`);
  if (t.state === 'waiting' && !t.done && !t.gone) {
    const k = t.waitingSince ? dayKey(t.waitingSince) : null, since = k ? ` since ${k === D.today ? 'today' : dayShort(k)}` : '';
    out.push(`<div class="cue" data-tone="waiting">${pic('waiting')}<p>Waiting${t.waitingOn ? ` on <b>${esc(t.waitingOn)}</b>` : ''}${since}.</p>${live(t) && leadKind(t) === 'replied' ? leadBtn('They replied', 'replied', t.id) : ''}</div>`);
  }
  return out.join('');
}
/** A face for who said it, by the name the page knows them by (the same face as on their group's heading): their
 * picture, else their doodle; the person's own words with theirs, the automation's with the pup. */
const speakerFace = (x) => (x.bot ? `<span class="ev-a">${pup('peek')}</span>` : face(x.mine ? D.me || 'You' : x.key || x.who || x.where));
/** One thing said: who, where (the tool's mark, and the way there), when, and the words. */
const said = (x) => `<li class="ev">${speakerFace(x)}<div class="ev-b"><p class="ev-h"><b>${esc(x.who || x.where)}</b>${x.url ? `<a class="ev-w" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" title="Open in ${esc(x.where)}">${toolOr(x.logo)}<span>${esc(x.where)}</span>${icon('arrow-up-right')}</a>` : `<span class="ev-w">${toolOr(x.logo)}<span>${esc(x.where)}</span></span>`}<span class="ev-t">${esc(x.when)}</span></p><p class="ev-x">${esc(x.text)}</p></div></li>`;
/** Latest activity: the ask that started it and the latest word; Earlier activity opens the rest between them, in
 * the order it happened. */
function activity(t) {
  const all = t.trail || []; if (!all.length) return '';
  const open = !!S.open[`e:${t.id}`], hidden = all.length - 2, shown = open || hidden < 1 ? all : [all[0], all[all.length - 1]];
  const toggle = hidden > 0 ? `<button type="button" class="k-button" data-variant="ghost" data-size="s" data-do="fold" data-arg="e:${esc(t.id)}" aria-expanded="${open}">${open ? 'Hide earlier activity' : `Earlier activity (${num(hidden)})`}${icon('chevron-down')}</button>` : '';
  return `<section class="sec"><div class="sec-h"><h3 class="sec-l">Latest activity</h3>${toggle}</div><ol class="feed" role="list">${shown.map(said).join('')}</ol></section>`;
}
/** Text the record holds, as paragraphs; a bare https URL in it is a link. A sheet's paragraph whose first line is a
 * short heading (Goal, Agenda) shows it as one. */
const linked = (s) => esc(s).replace(/https:\/\/[^\s<>"']+[^\s<>"'.,;:!?)]/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
const paras = (text, heads) => String(text || '').trim().split(/\n\s*\n/).map((p) => { const [h, ...rest] = p.split('\n'); return heads && rest.length && h.length <= 32 && !/[.?!:]$/.test(h) ? `<div class="part-p"><b>${esc(h)}</b><p>${rest.map(linked).join('<br>')}</p></div>` : `<p>${p.split('\n').map(linked).join('<br>')}</p>`; }).join('');
/** What is ready, by its kind: a reply, a nudge, an email, a brief for an agent, a prep sheet, a decision sheet. Each
 * says what it is, the words to copy, and its own copy button; a message and a brief then ask to be marked sent or
 * started. The way to where it goes sits beside the button. */
const READY = { reply: ['', 'Open thread'], nudge: ['', 'Open thread'], email: ['Email ready', 'Open email'], brief: ['Brief ready', ''], prep: ['Prep ready', 'Open'], decision: ['Decision ready', 'Open thread'] };
function destination(s) {
  const who = s.to && s.to !== 'them' ? chip(`<span class="k-chip-sticker">${face(s.to)}</span>`, s.to) : '';
  const source = hostTool(s.url) || (/Slack|^#|^DM /i.test(s.where) ? 'slack' : '');
  const where = /^#/.test(s.where) ? 'Thread in ' + s.where : s.where;
  const logo = toolMark(source);
  const label = source === 'slack' && !logo && !/slack/i.test(where) ? 'Slack · ' + where : where;
  return `<p class="k-sentence destination">${who ? 'To ' + who : ''}${where ? (who ? ' in ' : 'In ') + chip(logo, label) : ''}</p>`;
}
function ready(t) {
  const s = t.start, k = s.kind === 'message' ? s.word || (s.nudge ? 'nudge' : 'reply') : s.copy ? s.sheet : null;
  if (!k || !READY[k] || s.ask) return '';
  const [label, go] = READY[k], text = s.kind === 'message' ? s.text : s.copy, id = t.id, copied = S.copied[id] === copyKey(t);
  const long = text.length > 470 || text.split('\n').length > 12, whole = !!S.open[`p:${id}`];
  const message = k === 'reply' || k === 'nudge';
  const to = k === 'email' || k === 'brief' ? s.to : '', meet = k === 'prep' && t.meet;
  const prep = meet && s.prep && meetingPreps().find((p) => p.draft === s.prep);
  const button = s.then ? swapBtn(copied ? s.then : s.act, copied ? s.act : s.then, 'main', id, { lead: ['message', 'brief'].includes(leadKind(t)) }) : `<button type="button" class="k-button lead-b" data-variant="ghost" data-size="s" data-do="main" data-id="${esc(id)}"${leadKind(t) === 'copy' ? ' data-lead' : ''}>${icon('copy')}${esc(s.act)}</button>`;
  const where = meet?.url ? outBtn('Open meeting', meet.url, { mark: tool('google-calendar') }) : go && s.url && s.url !== t.trail?.[t.trail.length - 1]?.url ? outBtn(go, s.url, { mark: tool(hostTool(s.url)) }) : '';
  return `<div class="prep" data-ready="${k}">${message ? destination(s) : `<p class="prep-h">${readyArt(k === 'prep' && s.kind === 'review' ? 'review' : k)}<b>${label}</b>${to ? `<span class="soft">for ${esc(to)}</span>` : ''}</p>`}${meet ? `<p class="meet">${tool('google-calendar')}<b>${esc(meet.title)}</b><span class="soft">${meet.day === D.today ? 'Today' : dayShort(meet.day)}${meet.s != null ? ` · ${hm(meet.s)}${meet.e != null ? `–${hm(meet.e)}` : ''}` : ''}</span></p>` : ''}<div class="draft"${long && !whole ? ' data-short' : ''}>${meet ? prepText(text) : paras(text, k !== 'reply' && k !== 'nudge')}</div>${long ? `<button type="button" class="k-button" data-variant="ghost" data-size="s" data-do="fold" data-arg="p:${esc(id)}" aria-expanded="${whole}">${whole ? 'Show less' : 'Read full draft'}${icon('chevron-down')}</button>` : ''}<div class="f-acts">${button}${where}${prep ? readButton(prep) : ''}</div></div>`;
}
/** An agent's session, as the record has it now: its tool, its state and when it changed, what it was, its result,
 * the way in. One started on the page and not yet in the record is said as started by you. */
const RUNS = { started: ['info', 'clock', 'Started'], running: ['info', 'clock', 'Running'], 'needs you': ['waiting', 'exclamation', 'Needs you'], finished: ['success', 'check', 'Finished'], failed: ['danger', 'xmark', 'Failed'] };
function session(t) {
  const r = (t.runs || []).at(-1) || (t.state === 'flight' && t.flightBy ? { tool: 'Claude', logo: 'claude', state: 'started', by: 'you', label: t.title, when: '' } : null);
  if (!r || t.done || t.gone) return '';
  const [tone, sign, words] = RUNS[r.state] || RUNS.started;
  return `<div class="prep" data-tone="${tone}"><p class="prep-h">${toolOr(r.logo)}<b>${esc(r.tool)}</b><span class="soft end">${esc(onDay(r.when))}</span></p><p class="run-s">${icon(sign)}${r.by === 'you' && r.state === 'started' ? 'Started by you' : words}</p><p class="run-l">${esc(r.label)}</p>${r.result ? `<p>${linked(r.result)}</p>` : ''}${r.url ? `<div class="f-acts">${outBtn('Open session', r.url, { lead: leadKind(t) === 'open' })}</div>` : ''}</div>`;
}
/** How it ended: done (what was done and when, or done on your own), or not mine. */
function result(t) {
  if (!t.done && !t.gone) return '';
  const when = t.closedAt ? `<span class="soft end">${esc(onDay(t.closedAt))}</span>` : '';
  const head = t.gone ? 'Not mine' : t.origin === 'self-started' ? 'Done, on your own' : t.outcome ? 'What was done' : 'Marked done';
  return `<div class="prep"${t.gone ? '' : ' data-tone="success"'}><p class="prep-h">${pic(t.gone ? 'gone' : 'done')}<b>${head}</b>${when}</p>${t.outcome ? `<p>${linked(t.outcome)}</p>` : ''}</div>`;
}
/** Settled and still open, from the record: two short lines. */
const settled = (t) => (t.decided || t.openQ ? `<dl class="pair">${t.decided ? `<div><dt>Decided</dt><dd>${esc(t.decided)}</dd></div>` : ''}${t.openQ ? `<div><dt>Still open</dt><dd>${esc(t.openQ)}</dd></div>` : ''}</dl>` : '');
/** The rest of where it stands: is this yours (a maybe), or its next step when nothing is ready. */
function next(t) {
  const s = t.start;
  if (t.done || t.gone) return '';
  if (s.ask) return `<div class="prep"><p class="prep-h">${emo('🤔')}<b>Is this yours?</b></p>${s.text ? `<p>${esc(s.text)}</p>` : ''}</div>`;
  if (t.state === 'waiting' || !s.text || ready(t)) return '';
  return `<div class="prep"><p class="prep-h">${emo('👉')}<b>Next step</b></p><p>${linked(s.text)}</p></div>`;
}
/** Related work (its parts, the tickets and pull requests it waits on, earlier agent sessions) and links, each a row
 * with its mark and, for work, its state. */
function related(t) {
  const runs = t.kids.filter((k) => k.kind === 'agent'), work = [...t.kids.filter((k) => k.kind !== 'agent'), ...runs.slice(0, -1)], n = work.length + t.links.length;
  if (!n) return '';
  const row = (sign, label, state, url) => { const inner = `<span class="rel-m">${sign}</span><span class="rel-t">${esc(label)}</span>${state ? `<span class="rel-s">${pic(state)}${NAME[state]}</span>` : ''}${url ? icon('arrow-up-right') : ''}`; return `<li>${url ? `<a class="rel" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${inner}</a>` : `<span class="rel">${inner}</span>`}</li>`; };
  const head = work.length && t.links.length ? 'Related work &amp; links' : work.length ? 'Related work' : 'Links';
  return `<section class="sec"><h3 class="sec-l">${head} <span class="soft">${num(n)}</span></h3><ul class="rels" role="list">${work.map((k) => row(k.logo ? tool(k.logo) || mark(k.state) : mark(k.state), k.label, k.kind === 'part' || k.kind === 'follows' ? null : k.state, k.url)).join('')}${t.links.map((x) => row(toolOr(x.logo), x.label, null, x.url)).join('')}</ul></section>`;
}
/** The words to start an agent with, when no brief is ready: the to-do, its next step, what was said last, and where
 * its work is. Copy always takes the whole text, links and all. */
const handoff = (t) => [t.title, t.start.text && !t.start.ask ? `Next step: ${t.start.text}` : '', t.ctx || '', ...(t.trail || []).slice(-2).map((x) => `${x.who ? `${x.who}, ` : ''}${x.where}: ${x.text}${x.url ? `\n${x.url}` : ''}`), ...t.kids.filter((k) => k.url).map((k) => `${k.label}: ${k.url}`), ...t.links.map((x) => `${x.label}: ${x.url}`)].filter(Boolean).join('\n\n');
/** Whether the bar at the foot offers Start in agent: an open to-do with no brief of its own to start from and no
 * session under way. */
const agentable = (t) => live(t) && !t.start.ask && t.start.sheet !== 'brief' && !(t.runs || []).some((r) => !['finished', 'failed'].includes(r.state)) && !(t.state === 'flight' && t.flightBy);
/** The bar at a to-do's foot: Snooze (or Wake now), Start in agent, and Mark done at its end; on a maybe, Not mine and
 * It's mine; on a closed one, Put back. */
function foot(t) {
  const id = t.id;
  if (t.done || t.gone) return `<div class="f-bar"><span class="grow"></span>${btn('Put back', 'revert', id, { variant: 'secondary', size: 's', ico: icon('arrow-left'), lead: true })}</div>`;
  const first = t.snz ? btn('Wake now', 'wake', id, { variant: 'ghost', size: 's', ico: icon('sun-bright') }) : snooze(t);
  if (t.start.ask && !t.snz) return `<div class="f-bar">${first}${btn('Not mine', 'gone', id, { variant: 'ghost', size: 's', ico: icon('user-xmark') })}<span class="grow"></span>${btn('It’s mine', 'mine', id, { variant: 'accent', size: 's', ico: icon('check'), lead: true })}</div>`;
  const started = S.copied[id] === `agent:${handoff(t)}`;
  const agent = agentable(t) ? `<button type="button" class="k-button" data-variant="ghost" data-size="s" data-do="agent" data-id="${esc(id)}">${tool('claude')}<span class="swap"><span>${started ? 'Mark started' : 'Start in agent'}</span><span aria-hidden="true">${started ? 'Start in agent' : 'Mark started'}</span></span></button>` : '';
  return `<div class="f-bar">${first}${agent}<span class="grow"></span>${btn('Mark done', 'done', id, { variant: 'secondary', size: 's', ico: icon('check'), lead: live(t) && leadKind(t) === 'done' })}</div>`;
}
/** The card a walk puts in focus, and the same card as the panel Work and Calendar open (`panel`). On a phone the
 * panel is a sheet over the list (a handle to pull it down by, its bar pinned at its foot), and a walk is a row of
 * cards to swipe (`track`): each is this card without its bar, which is pinned under the row. */
function card(t, { panel = false, track = false, archive = false } = {}) {
  const calendar = panel && S.view === 'calendar';
  const state = archive ? `<span class="st-pick">${pic('done')}Done · ${dayShort(t.day)}</span>` : statusPick(t);
  const sheet = panel && S.phone, cur = !track || t.id === S.cur;
  const top = `<div class="f-top"${sheet ? ' data-grab' : ''}>${calendar ? '' : state}<span class="grow"></span>${panel ? `<span class="soft count" data-pos></span>${iconBtn('Previous to-do (K)', 'step', '', icon('chevron-up'), { arg: '-1' })}${iconBtn('Next to-do (J)', 'step', '', icon('chevron-down'), { arg: '1' })}<i class="f-sep" aria-hidden="true"></i>${iconBtn('Close', 'close', '', icon('xmark'))}` : ''}</div>`;
  const story = archive ? `${meta({ ...t, people: [], done: true })}${t.outcome ? `<p class="ctx">${linked(t.outcome)}</p>` : ''}` :
    `${meta(t)}${cue(t)}${activity(t)}${settled(t)}${result(t)}${session(t)}${ready(t)}${next(t)}${!(t.trail || []).length && t.ctx && !t.done && !t.gone ? `<p class="ctx">${linked(t.ctx)}</p>` : ''}${related(t)}`;
  const body = `${calendar ? `<div class="card-state">${state}</div>` : ''}<h2 class="f-title"${cur ? ' id="card-title"' : ''} tabindex="-1">${esc(t.title)}</h2>${story}`;
  if (panel) return `<article class="focus panel" id="card"${sheet ? ' role="dialog" aria-modal="true"' : ''} aria-labelledby="card-title">${sheet ? '<div class="grab" data-grab aria-hidden="true"><i></i></div>' : ''}${top}<div class="f-body" data-pane="card:${esc(t.id)}">${body}</div>${archive ? '' : `<div class="f-foot">${foot(t)}</div>`}</article>`;
  if (track) return `<article class="focus k-card"${cur ? ' id="card" aria-current="true"' : ''} data-card="${esc(t.id)}" aria-label="${esc(t.title)}">${top}<div class="f-body">${body}</div></article>`;
  return `<article class="focus" id="card" aria-labelledby="card-title">${top}<div class="f-body">${body}</div><div class="f-foot">${foot(t)}</div></article>`;
}
const actedLine = (t) => `<div class="acted">${markOf(t)}<span class="acted-t">${esc(t.title)}</span><span class="soft">${esc(t.acted || (t.snz ? `Back ${whenText(t.snz, D.today)}` : t.gone ? 'Not mine' : 'Done'))}</span><span class="grow"></span>${btn('Undo', 'revert', t.id, { variant: 'ghost', size: 's' })}</div>`;

/* ---------- the day by the hour ---------- */
const pos = (b) => `--s:${(b.s - H0 * 60) / 60};--l:${(Math.min(b.e, H1 * 60) - b.s) / 60};--lane:${b.lane};--of:${b.of}`;
// Meeting prep belongs to an occurrence. Reading it leaves the to-do and the draft available.
const meetingPreps = () => DAYS.flatMap((d) => d.meetings.filter((m) => m.prep).map((m) => m.prep));
const prepKey = (p) => p.id + '/' + p.day + '/' + hash(p.text);
const prepRead = (p) => !!SRC.pref('prepRead')?.[prepKey(p)];
function markPrep(key) {
  const before = SRC.pref('prepRead')?.[key], at = before ? null : new Date().toISOString();
  const set = (value) => {
    const reads = { ...SRC.pref('prepRead') };
    for (const k of Object.keys(reads)) if (daysApart(reads[k].slice(0, 10), D.today) > 14) delete reads[k];
    if (value) reads[key] = value; else delete reads[key];
    SRC.setPref('prepRead', reads);
    render();
  };
  set(at);
  toast(at ? 'Prep marked as read.' : 'Prep marked as unread.', { id: 'prep-read', action: { label: 'Undo', onAction: () => set(before) } });
}
function readButton(p) {
  const read = prepRead(p);
  return `<button type="button" class="k-button" data-variant="ghost" data-size="s" data-do="readprep" data-arg="${esc(prepKey(p))}" aria-pressed="${read}"${read ? ' title="Mark unread"' : ''}>${read ? icon('check') + 'Read' : 'Mark read'}</button>`;
}
// A named reference keeps its bare URL in the text copied from the draft.
function prepText(text) {
  return text.trim().split(/\n\s*\n/).map((part) => {
    const link = /^Read first\n([^|\n]+) \| (https:\/\/\S+)$/.exec(part);
    return link ? `<div class="part-p prep-link"><b>Read first</b>${outBtn(link[1], link[2], { mark: tool(hostTool(link[2])) })}</div>` : paras(part, true);
  }).join('');
}
function meetingBlock(b, today) {
  const p = personOf(b), n = p ? withPerson(p).length : 0, prep = b.prep;
  const title = `${b.at}–${hm(b.e)} ${b.title}`, active = prep && S.meeting === prep.id;
  const label = `<span class="blk-t"><b>${esc(b.at)}</b> <span class="blk-n">${esc(b.title)}</span></span>`;
  const count = n ? `<button type="button" class="with" data-do="person" data-arg="${esc(p)}" title="${n} open with ${esc(p)}. Go through them." aria-label="${n} open with ${esc(p)}. Go through them.">${n}</button>` : '';
  const open = prep ? `<button type="button" class="prep-open"${b.e - b.s >= 45 && b.of < 3 ? ' data-tall' : ''} data-do="meeting" data-arg="${esc(prep.id)}" aria-expanded="${!!active}" aria-label="${esc(title)}, prep${prepRead(prep) ? ', read' : ''}">${label}${readyArt('prep')}</button>` : label;
  return `<div class="blk" data-kind="meeting"${today && b.e <= S.now ? ' data-past' : ''}${b.of > 2 ? ' data-tight' : ''}${active ? ' aria-current="true"' : ''} style="${pos(b)}" title="${esc(title)}">${open}${count}</div>`;
}
function meetingPanel(m) {
  const p = m.prep, t = p.todo && item(p.todo);
  const when = `${p.day === D.today ? 'Today' : dayShort(p.day)} · ${m.at}–${hm(m.e)}`;
  const who = p.people.length ? `<span class="meta-who">${avatars(p)}${esc(p.people.slice(0, 3).join(', '))}${p.people.length > 3 ? ' +' + num(p.people.length - 3) : ''}</span>` : '';
  const where = p.url ? outBtn('Open meeting', p.url, { mark: tool(hostTool(p.url)) }) : '';
  const todo = t && live(t) ? `<button class="poolrow" type="button" data-do="show" data-id="${esc(t.id)}">${markOf(t)}<span>${esc(t.title)}</span>${icon('chevron-right')}</button>` : '';
  return `<article class="focus cal-prep${S.phone ? '' : ' panel'}" aria-labelledby="prep-title">
    <div class="f-top"><span class="prep-h">${readyArt('prep')}</span><h2 class="f-title" id="prep-title" tabindex="-1">${esc(m.title)}</h2><span class="grow"></span>${iconBtn('Close', 'meeting', '', icon('xmark'))}</div>
    <div class="f-body" data-pane="prep:${esc(p.id)}"><p class="meta"><span>${esc(when)}</span>${who}</p>
      <div class="draft">${prepText(p.text)}</div><div class="f-acts">${where}<span class="grow"></span>${readButton(p)}</div>${todo}
    </div></article>`;
}
function toggleMeeting(id) {
  const prev = S.meeting;
  S.meeting = id && prev !== id ? id : null;
  S.sel = S.cur = null;
  render();
  const trigger = `.prep-open[data-arg="${CSS.escape(S.meeting || prev)}"]`;
  document.querySelector(trigger)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  focusSoon(S.meeting ? '#prep-title' : trigger);
}

function dayCol(d) {
  const todos = DB.items.filter((t) => inWalk(t) && slotOf(t)?.day === d.key);
  const blocks = [...d.meetings.map((m) => ({ ...m, m: true })), ...todos.map((t) => ({ ...slotOf(t), t }))].sort((a, b) => a.s - b.s || (a.m ? 1 : -1));
  // a block is drawn at least one line tall, with room for the gap, about 30 minutes, so that is how long it holds its lane
  for (const b of blocks) b.end = Math.max(b.e, b.s + 30);
  const lanes = []; for (const b of blocks) { let i = lanes.findIndex((end) => end <= b.s); if (i < 0) i = lanes.length; lanes[i] = b.end; b.lane = i; }
  for (const b of blocks) b.of = Math.max(...blocks.filter((o) => o.s < b.end && o.end > b.s).map((o) => o.lane)) + 1;
  const today = d.key === D.today;
  // the person's focus blocks lie under the rest, the column's width: time kept for work, so a to-do may sit in one
  const focus = (d.focus || []).map((f) => `<div class="blk" data-kind="focus"${today && f.e <= S.now ? ' data-past' : ''} style="${pos({ ...f, lane: 0, of: 1 })}" title="${esc(f.at)}–${hm(f.e)} ${esc(f.title)}"><span class="blk-t"><b>${esc(f.at)}</b> <span class="blk-n">${esc(f.title)}</span></span></div>`).join('');
  return `<div class="col" data-drop="${d.key}" style="--lanes:${lanes.length}">${focus}${today ? `<i class="past" style="--l:${Math.min(H1 - H0, Math.max(0, (S.now - H0 * 60) / 60))}"></i>${S.now >= H0 * 60 && S.now <= H1 * 60 ? `<i class="nowl" style="--s:${(S.now - H0 * 60) / 60}"></i>` : ''}` : ''}${blocks.map((b) => {
    if (b.m) return meetingBlock(b, today);
    return `<button type="button" class="blk" data-kind="todo"${b.set ? '' : ' data-suggested'}${S.sel === b.t.id ? ' aria-current="true"' : ''} style="${pos(b)}"${S.phone ? '' : ` draggable="true" data-drag="${esc(b.t.id)}"`} data-do="show" data-id="${esc(b.t.id)}" title="${b.set ? '' : 'Suggested · '}${hm(b.s)}–${hm(b.e)}">${markOf(b.t)}<span class="blk-t">${esc(b.t.title)}</span>${S.phone ? '' : `<i class="grip" data-grip="${esc(b.t.id)}" aria-hidden="true"></i>`}</button>`;
  }).join('')}</div>`;
}
const hours = () => `<div class="hours" aria-hidden="true">${Array.from({ length: H1 - H0 + 1 }, (_, i) => `<span style="--s:${i}">${H0 + i}:00</span>`).join('')}</div>`;

/* ---------- Work shortcuts and the walk ---------- */
const todayLeft = () => D ? DB.items.filter(t => inWalk(t) && onToday(t)) : [];
const shortWalks = {
  quick: { label: 'Quick wins', matches: quick },
  agents: { label: 'For agents', matches: t => !quick(t) && startable(t) }
};
const walkList = () => (S.chunk ? S.chunk.ids.map(item).filter(Boolean) : []);
/** Under a walk's cards on a phone: the bar of the one in view, then where it is, with a way to step. */
const barHTML = t => `<div class="f-foot">${foot(t)}</div>`;
const pager = (i, count) => `<div class="pager">${iconBtn('Previous to-do', 'step', '', icon('chevron-left'), { arg: '-1', off: i <= 0 })}<span class="soft count">${num(i + 1)} of ${num(count)}</span>${iconBtn('Next to-do', 'step', '', icon('chevron-right'), { arg: '1', off: i >= count - 1 })}</div>`;
/** A walk: one to-do in focus, the walk's list beside it, what was acted on folded to lines under it. On a phone, a row
 * of cards to swipe, the one in view's button and the count pinned under the row. */
function renderWalk() {
  const all = walkList(), left = all.filter(inWalk);
  if (!left.some((t) => t.id === S.cur) && !(S.cur && S.cur === S.keep && item(S.cur))) S.cur = left[0]?.id || null;
  const t = S.cur && item(S.cur), i = left.indexOf(t), next = left[i + 1], acted = all.filter((x) => !inWalk(x));
  const head = `<header class="hello chunk"><button type="button" class="back" data-do="leave">${icon('arrow-left')}<span>${Object.fromEntries(VIEWS)[S.chunk.back] || 'Work'}</span></button><h1 class="k-display">${esc(S.chunk.label)}</h1></header>`;
  const side = S.phone ? '' : `<nav class="index" data-pane="index" aria-label="This walk">${all.map((x) => `<button type="button" class="ix"${x.id === S.cur ? ' aria-current="true"' : ''}${inWalk(x) ? '' : ' data-acted'} data-do="jump" data-id="${esc(x.id)}">${markOf(x)}<span>${esc(x.title)}</span></button>`).join('')}</nav>`;
  const flight = DB.items.filter((x) => live(x) && x.state === 'flight').length, waiting = DB.items.filter((x) => live(x) && x.state === 'waiting').length, nm = TODAY.meetings.find((x) => x.s > S.now);
  // Desktop steps also name the next to-do.
  const steps = `<span class="soft count">${i < 0 ? `${num(left.length)} to go` : `${num(i + 1)} of ${num(left.length)}`}</span>${next ? `<button type="button" class="upnext" data-do="jump" data-id="${esc(next.id)}"><span class="soft">Next</span>${markOf(next)}<span class="upnext-t">${esc(next.title)}</span></button>` : ''}<span class="grow"></span>${iconBtn('Previous to-do', 'step', '', icon('chevron-up'), { arg: '-1', off: i <= 0 })}${iconBtn('Next to-do', 'step', '', icon('chevron-down'), { arg: '1', off: !next })}`;
  // On a phone: every to-do of the walk as a card in a row to swipe, and under the row what does not move with it:
  // the focused card’s main button. The position and arrows live in the header.
  const cards = !t || left.includes(t) ? left : [t, ...left];
  // Every card gets its snap position, but a long walk builds only the nearby forms.
  const current = cards.indexOf(t);
  const draw = (x, j) => cards.length <= PAGE || Math.abs(current - j) <= 2 ? card(x, { track: true })
    : `<article class="focus k-card" data-card="${esc(x.id)}" aria-label="${esc(x.title)}"></article>`;
  const stage = t && S.phone ? `<div class="track" data-n="${cards.length}" role="group" aria-label="${esc(S.chunk.label)}, one at a time">${cards.map(draw).join('')}</div><div class="bar" data-bar>${barHTML(t)}</div>`
    : t ? `<div class="walkbar">${steps}</div>${card(t)}`
    // nothing left: the pup is glad
    : empty('done', 'This walk is done', `${[flight ? `${plural(flight, 'to-do')} in flight` : '', waiting ? `${num(waiting)} waiting on others` : ''].filter(Boolean).join(' and ') || 'Nothing is in flight or waiting'}${nm ? `. Next: ${esc(nm.title)} at ${hm(nm.s)}` : ''}.`, { variant: 'success', actions: `${btn('Back', 'leave', '', { variant: 'secondary', size: 's' })}` });
  if (S.phone) {
    const underneath = S.chunk.back === 'work' ? `<div inert class="behind">${renderWork()}</div>` : '';
    return `${underneath}<div class="scrim" data-do="leave"></div>
      <section class="sheet walk panel" role="dialog" aria-modal="true" aria-label="${esc(S.chunk.label)}">
      <header class="walk-head" data-grab><strong title="${esc(S.chunk.label)}">${esc(S.chunk.label)}</strong><span data-position>${t ? pager(current, cards.length) : ''}</span><button type="button" class="back k-button" data-variant="ghost" data-icon data-do="leave" aria-label="End walk">${icon('xmark')}</button></header>
      <section class="stage" data-pane="stage:${esc(S.cur || '')}" aria-label="In focus">${stage}${!t ? acted.map(actedLine).join('') : ''}</section></section>`;
  }
  return `${head}<div class="k-card sheet walk">${side}<section class="stage" data-pane="stage:${esc(S.cur || '')}" aria-label="In focus">${stage}${acted.length && !(S.phone && t) ? `<div class="acteds">${acted.map(actedLine).join('')}</div>` : ''}</section></div>`;
}

/* One row in every view. Choices live in the kit's popover so they take no space
   from the list, even when a period spans two months or a count grows. */
function viewHead(title, context = '', actions = '') {
  return `<header class="vh merged"><h1>${title}</h1>${context}<div class="vh-actions">${actions}</div></header>`;
}
const caret = icon('chevron-down');
function picker(id, label, trigger, body, cls = '') {
  return `<ui-popover class="picker"><ui-popover-trigger><button type="button" class="pick ${cls}${cls === 'impact-help' ? '' : ' k-button'}"${cls === 'impact-help' ? '' : ' data-variant="ghost" data-size="s"'}${['sliders','moment'].includes(cls) ? ' data-icon' : ''} data-menu="${id}" aria-label="${esc(label)}">${trigger}</button></ui-popover-trigger><ui-popover-content hidden aria-label="${esc(label)}" class="k-popover options" data-options="${id}">${body}</ui-popover-content></ui-popover>`;
}
// The same choice in both date pickers. The text carries the preview's meaning.
function dateOption(verb, arg, label, hint, preview, active) {
  return `<button type="button" class="option" data-do="${verb}" data-arg="${arg}" aria-pressed="${active}"${markAttrs(active)}>${preview}<span>${label}<small>${hint}</small></span>${active ? icon('check') : ''}</button>`;
}
const period = keys => rangeText(keys[0], keys.at(-1));
const dayCaption = k => k === D.today ? `Today ${dm(k)}` : dayShort(k);
const meetingMinutes = d => busyMinutes(d.meetings, DAY_START, DAY_END);
function weekChoices() {
  // Earlier weeks have a different measure. Use one scale across them all.
  const done = new Map();
  for (const { day } of closedAll()) if (day < D.today) done.set(day, (done.get(day) || 0) + 1);
  const peak = Math.max(1, ...done.values());
  const weeks = [];
  for (let i = -PAGES_BACK; i <= PAGES_AHEAD; i++) {
    const past = i < 0, days = past ? [] : DAYS.slice(i * 5, i * 5 + 5);
    const dates = past ? pastKeys(i) : days.map(d => d.key);
    const values = past ? dates.map(k => done.get(k) || 0) : days.map(d => d.key > D.readTo ? null : meetingMinutes(d));
    const total = values.reduce((sum, v) => sum + (v ?? 0), 0);
    const read = values.filter(v => v != null).length;
    const hint = past ? `${num(total)} done` : !read ? 'Not read yet' : read < days.length ? `${read} of ${days.length} days read` :
      total ? `${span(total)}${total > 60 && total % 60 ? ' min' : ''} in meetings` : 'No meetings';
    const bars = values.map(v => v == null ? '<i data-unread></i>' : `<i style="--v:${v / (past ? peak : DAY_END - DAY_START)}"></i>`).join('');
    const preview = `<span class="week-bars" aria-hidden="true"${past ? ' data-done' : ''}>${bars}</span>`;
    const today = dates.includes(D.today) ? ' · Today' : '';
    weeks.push(dateOption('week', i, period(dates) + today, hint, preview, i === S.page));
  }
  return `<div class="week-list" data-rove role="group" aria-label="Weeks">${weeks.join('')}</div>`;
}
function weekNav(keys) {
  const date = period(keys), single = S.phone && S.page >= 0 && !S.calPool;
  const days = keys.map((k, i) => `<button type="button" class="option cal-day" data-do="jumpday" data-arg="${i}" aria-label="${dayCaption(k)}" aria-current="${single && i === S.calDay}"${k === D.today ? ' data-today' : ''}><small>${dayShort(k).split(' ')[0]}</small><b>${Number(k.slice(8))}</b></button>`).join('');
  const label = `${single ? `<strong data-current-day>${dayCaption(keys[S.calDay])}</strong>` : ''}<span class="range">${date}</span>`;
  const menu = picker('dates', single ? `Choose dates, ${dayCaption(keys[S.calDay])}, ${date}` : `Choose dates, ${date}`, `<span>${label}</span>${caret}`, `<div class="day-strip" role="group" aria-label="${date}">${days}</div><hr>${weekChoices()}`, 'period');
  return `<div class="cal-strip">${iconBtn('Earlier', 'page', '', icon('chevron-left'), { arg: '-1', off: S.page <= -PAGES_BACK })}${menu}${iconBtn('Later', 'page', '', icon('chevron-right'), { arg: '1', off: S.page >= PAGES_AHEAD })}</div>`;
}
// UI SDK sets starting-style again on a mid-exit press. Start at the visible
// opacity and scale in that case, and let the kit supply both on a fresh open.
document.addEventListener('openchange', (event) => {
  if (!event.detail?.value || !event.target.matches?.('.picker')) return;
  const pop = event.target.querySelector('.options');
  if (pop.hasAttribute('data-ending-style')) {
    const { opacity, scale } = getComputedStyle(pop);
    pop.style.setProperty('--from-opacity', opacity);
    pop.style.setProperty('--from-scale', scale);
  } else {
    pop.style.removeProperty('--from-opacity');
    pop.style.removeProperty('--from-scale');
  }
  if (pop.dataset.options === 'moment') play.schedule();
  if (['dates', 'ranges'].includes(pop.dataset.options)) requestAnimationFrame(() => {
    const current = pop.querySelector('[aria-pressed=true]');
    if (!current || !current.offsetHeight) return;
    const list = current.parentElement;
    if (list.matches('.week-list')) list.scrollTop = current.offsetTop - list.offsetTop - current.offsetHeight;
    if (keyed()) current.focus({ preventScroll: true });
  });
}, true);
const backToday = () => `<button type="button" data-do="page" data-arg="0" class="k-button" data-variant="ghost" data-size="s"${S.page || S.calPool || (S.phone && S.calDay) ? '' : ' hidden'}>Today</button>`;

/* ---------- Calendar ---------- */
/* Only meetings fill the bar. Plans and focus time are separate. */
function dayLoad(d) {
  const busy = meetingMinutes(d);
  const planned = DB.items.filter((t) => inWalk(t) && slotOf(t)?.day === d.key).length;
  if (d.key > D.readTo) {
    const tip = `Meetings read through ${dayShort(D.readTo)} · ${plural(planned, 'planned to-do')}`;
    return `<span class="dayload soft" tabindex="0" title="${tip}">Not read yet${planned ? `<span>${num(planned)} planned</span>` : ''}</span>`;
  }
  const label = `${busy ? num(busy) + ' min in meetings' : 'No meetings'} · ${hm(DAY_START)}–${hm(DAY_END)} · ${plural(planned, 'planned to-do')}`;
  return `<span class="dayload" tabindex="0" role="img" aria-label="${label}" title="${label}"><span class="bar"><i style="--v:${busy / (DAY_END - DAY_START)}"></i></span><span class="soft dl-t">${num(planned)} planned</span></span>`;
}
/* Pages of five working days. Page 0 opens on today and later pages run to the end of DAYS. Earlier pages go back to
   the first day anything was recorded as done, and show what was done: the record keeps no meetings from before today. */
/** An earlier page's days: its working days, and any weekend day on which something was done. */
function pastKeys(page) {
  const { from, to } = EARLIER[-page - 1], out = [];
  for (let k = from; k <= to; k = addDays(k, 1)) if (isWorkday(k) || D.closed.some((x) => x.day === k)) out.push(k);
  return out;
}
const pageDays = () => DAYS.slice(S.page * 5, S.page * 5 + 5);
const dm = (k) => dayShort(k).split(' ').slice(1).join(' ');
const rangeText = (a, b) => (a === b ? dm(a) : a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8))}–${dm(b)}` : `${dm(a)} – ${dm(b)}`);
const poolItems = () => DB.items.filter(t => inWalk(t) && !slotOf(t));
function poolRows(pool) {
  const one = x => `<button type="button" class="poolrow"${S.phone ? '' : ` draggable="true" data-drag="${esc(x.id)}"`}${S.sel === x.id ? ' aria-current="true"' : ''} data-do="show" data-id="${esc(x.id)}">${markOf(x)}<span>${esc(x.title)}</span></button>`;
  const groups = bandsOf(pool, 'pool').map(({ key, label, sign, items }) => {
    const open = !S.shut[key];
    const toggle = foldBtn(`<button type="button" class="bh-fold" data-arg="${esc(key)}" aria-expanded="${open}">${caret}${sign}<span class="bh-n">${esc(label)}</span><span class="soft">${num(items.length)}</span></button>`);
    return `<section class="poolg">${foldOf('shut', key, open, toggle + foldPanel(open, () => items.map(one).join('')))}</section>`;
  }).join('');
  return groups ? pills(lists.pool.pills, S.poolBy, 'poolgroup') + groups : empty('done', 'Every open to-do has a time', S.phone ? 'Open one and choose No time yet to take it off its day.' : 'Drag one here to take it off its day.', { cls: 'pool-empty', small: true });
}
function poolHTML(pool) {
  return `<aside class="pool" data-drop="" aria-label="No time yet"><div class="pool-h"><h2>No time yet <span class="soft">${num(pool.length)}</span></h2>${pool.length ? controls('pool') : ''}</div><div class="pool-body" data-pane="pool">${poolRows(pool)}</div></aside>`;
}
/** An earlier week: what was done on each of its days, with no hours (the record keeps no meetings from before today). */
function agoHTML(keys) {
  const closed = closedAll(), days = keys.map((k) => closed.filter((x) => x.day === k));
  const top = Math.max(1, ...days.map((list) => list.length));
  const selected = days.flat().find((x) => x.key === S.sel);
  const panel = selected ? card(item(S.sel) || { ...selected, id: S.sel }, { panel: true, archive: !item(S.sel) }) : '';
  const row = (x) => `<li><button type="button" class="agob" data-do="show" data-id="${esc(x.key)}"${S.sel === x.key ? ' aria-current="true"' : ''}>${mark('done')}<span>${esc(x.title)}</span></button></li>`;
  return `<div class="k-card sheet history"><div class="agos" data-pane="ago:${S.page}"><div class="ago" style="--days:${keys.length}">${keys.map((k, i) => {
    const list = days[i], count = list.length ? `${num(list.length)} done` : 'Nothing recorded';
    return `<section class="agod" aria-label="${dayShort(k)}"><div class="calh"><span><b>${dayShort(k).split(' ')[0]}</b> <span class="soft">${dm(k)}</span></span><span class="dayload" data-done title="${dayShort(k)} · ${count}"><span class="bar" aria-hidden="true"><i style="--v:${list.length / top}"></i></span><span class="soft">${count}</span></span></div><ul class="agol" role="list">${list.map(row).join('')}</ul></section>`;
  }).join('')}</div></div>${panel && S.phone ? '<div class="scrim" data-do="close" aria-hidden="true"></div>' : ''}${panel}</div>`;
}
/* A phone's Calendar: one day at a time. A picker for the week's days on top says which is in view and jumps to one;
   under it the day's line (meeting load, what is planned, Keep for its suggestions); then the days, a row that
   swipes sideways and comes to rest on one, beside hours that stay put. No time yet is a list behind the toggle in the
   header, never over the days. Planning is by tap: a to-do opens as the same sheet as in Work, where its day,
   start and length share one plan card. Nothing drags. An earlier week is one list of what was done, day by day. */
const sugOn = (key) => DB.items.filter((x) => inWalk(x) && !x.slot?.set && slotOf(x)?.day === key).length;
function calLine(d) {
  if (!d) return '';
  const n = sugOn(d.key);
  return `${dayLoad(d)}${d.allDay.map((a) => `<span class="k-badge" data-variant="outline" title="${esc(a)}">${esc(a)}</span>`).join('')}<span class="grow"></span>${n ? `<button type="button" class="k-button" data-variant="ghost" data-size="s" data-do="keep" data-arg="${d.key}" title="Keep ${plural(n, 'suggested time')} on ${dayShort(d.key)}" aria-label="Keep ${plural(n, 'suggestion')} on ${dayLong(d.key)} ${dm(d.key)}">Keep ${num(n)}</button>` : ''}`;
}
function calPhone(keys, past, pool, t, meeting) {
  const toggle = past ? '' : `<button type="button" class="k-button cal-pool" data-variant="ghost" data-size="s" data-do="calpool" aria-label="No time yet, ${plural(pool.length, 'to-do')}" aria-pressed="${!!S.calPool}"><span class="pool-word">No time yet</span><span class="pool-icon">${icon("list")}</span><span class="soft">${num(pool.length)}</span></button>`;
  const head = () => viewHead('Plan ahead', weekNav(keys) + backToday(), toggle);
  if (past) return head() + agoHTML(keys);
  const sheet = t ? `<div class="scrim" data-do="close" aria-hidden="true"></div>${card(t, { panel: true })}` : '';
  if (S.calPool) return `${head()}<div class="k-card sheet calwrap" data-pool>${poolHTML(pool)}${sheet}</div>`;
  const days = pageDays(); S.calDay = Math.min(S.calDay, days.length - 1);
  return `${head()}<div class="cal-line" data-line>${calLine(days[S.calDay])}</div>
<div class="k-card sheet calwrap">${meeting ? meetingPanel(meeting) : ''}<div class="cal-y" data-pane="caly:${S.page}"><div class="cal-p" style="--hrs:${H1 - H0}">${hours()}<div class="cal-days" role="group" aria-label="One day at a time">${days.map((d) => dayCol(d)).join('')}</div></div><p class="legend" aria-hidden="true"><span><i data-kind="suggested"></i>Suggested</span><span><i data-kind="yours"></i>Yours</span><span><i data-kind="meeting"></i>Meeting</span></p></div>${sheet}</div>`;
}
/** The day in view on a phone, said by the date picker and the day's line; a swipe or a press on the date picker changes it in place. */
function markCalDay() {
  if (S.meeting) {
    S.meeting = null;
    document.querySelector('.cal-prep')?.remove();
    const open = document.querySelector('.prep-open[aria-expanded="true"]');
    open?.setAttribute('aria-expanded', 'false');
    open?.closest('.blk')?.removeAttribute('aria-current');
  }
  for (const b of document.querySelectorAll('.cal-day')) b.setAttribute('aria-current', String(Number(b.dataset.arg) === S.calDay));
  const day = pageDays()[S.calDay];
  const label = document.querySelector('[data-current-day]');
  if (label) {
    label.textContent = dayCaption(day.key);
    label.closest('button').setAttribute('aria-label', `Choose dates, ${label.textContent}, ${period(pageDays().map(d => d.key))}`);
  }
  const today = document.querySelector('.vh [data-do="page"][data-arg="0"]');
  if (today) today.hidden = !S.page && !S.calDay;
  const line = document.querySelector('[data-line]'); if (line) line.innerHTML = calLine(day);
}
function jumpDay(arg) {
  S.calDay = Number(arg);
  if (S.calPool || S.sel) { S.calPool = false; S.sel = null; render(); }
  if (S.phone && S.page >= 0) { RUN.calday(arg); return; }
  const day = document.querySelectorAll(S.page < 0 ? '.agod' : '.cal .col')[S.calDay];
  if (!day) return;
  const target = day.querySelector('.agob, .blk[data-kind="todo"]') || day;
  target.scrollIntoView({ block: target === day ? 'start' : 'center', inline: 'nearest' });
  if (keyed()) target.focus({ preventScroll: true });
}
function renderCal() {
  const past = S.page < 0, keys = past ? pastKeys(S.page) : pageDays().map((d) => d.key), on = new Set(keys);
  const pool = poolItems(), t = S.sel && item(S.sel), sug = DB.items.filter((x) => inWalk(x) && !x.slot?.set && on.has(slotOf(x)?.day)).length;
  const meeting = S.meeting && !t && !past && pageDays().flatMap((d) => d.meetings).find((m) => m.prep?.id === S.meeting);
  if (!meeting) S.meeting = null;
  if (S.phone) return calPhone(keys, past, pool, t, meeting);
  const keep = !past && sug ? `<button type="button" class="k-button" data-variant="ghost" data-size="s" data-do="keep" aria-label="Keep ${plural(sug, 'suggestion')}">Keep ${num(sug)}<span> suggestion${sug === 1 ? '' : 's'}</span></button>` : '';
  const head = viewHead('Plan ahead', weekNav(keys) + backToday(), keep);
  if (past) return `${head}${agoHTML(keys)}`;
  const days = pageDays();
  return `<div class="k-card sheet calwrap">${poolHTML(pool)}<div class="plan-column">${head}<div class="cal" data-pane="cal:${S.page}" style="--days:${days.length};--hrs:${H1 - H0}"><span></span>${days.map((d) => `<div class="calh"><span><b>${esc(d.label === d.short ? d.short.split(' ')[0] : d.label)}</b> <span class="soft">${esc(d.short.split(' ').slice(1).join(' '))}</span></span>${dayLoad(d)}${d.allDay.map((a) => `<span class="k-badge" data-variant="outline" title="${esc(a)}">${esc(a)}</span>`).join('')}</div>`).join('')}${hours()}${days.map((d) => dayCol(d)).join('')}<p class="legend" aria-hidden="true"><span><i data-kind="suggested"></i>Suggested</span><span><i data-kind="yours"></i>Yours</span><span><i data-kind="meeting"></i>Meeting</span></p></div></div>
${t ? card(t, { panel: true }) : meeting ? meetingPanel(meeting) : ''}</div>`;
}

/* ---------- Work ---------- */
/** In a band, the order of a day: Late, then Due today, then on today, then the rest. Inside each, what has a time in
 * Calendar comes by that time, ahead of what has none; then high priority; then as they came. */
const rank = (t) => (overdue(t) ? 0 : t.due?.late ? 1 : onToday(t) ? 2 : 3);
const timeOf = (t) => { const sl = slotOf(t); return sl ? `${sl.day} ${String(sl.s).padStart(4, '0')}` : '~'; };
const byDay = (a, b) => rank(a) - rank(b) || timeOf(a).localeCompare(timeOf(b)) || (a.pri === 'high' ? 0 : 1) - (b.pri === 'high' ? 0 : 1);
const GROUPS = { focus: 'Focus', person: 'Person', area: 'Area', priority: 'Priority', type: 'Work type', state: 'Status' };
const FOCUS = { due: 'Late or due today', ready: 'Ready or planned today', flight: 'In flight', todo: 'Up next', waiting: 'Waiting on others', maybe: 'Maybe' };
const defaults = { work: ['focus', 'person', 'area', 'priority'], pool: ['area', 'state', 'type'] };
const lists = {};
function readLists() {
  for (const [which, initial] of Object.entries(defaults)) {
    const saved = SRC.pref(which + 'List') || {};
    const choices = which === 'work' ? Object.keys(GROUPS) : initial;
    const kept = Array.isArray(saved.pills) ? [...new Set(saved.pills.filter(k => choices.includes(k)))] : [];
    const pills = kept.length ? kept : [...initial];
    const first = pills.includes(saved.first) ? saved.first : pills[0];
    const savedOrder = Array.isArray(saved.sequence) ? saved.sequence : pills;
    const sequence = [...new Set([...savedOrder.filter(k => choices.includes(k)), ...choices])];
    lists[which] = { pills, sequence, first, order: saved.order === 'priority' ? 'priority' : 'smart', activity: !!saved.activity };
    const field = which === 'work' ? 'group' : 'poolBy';
    if (!S[field + 'Chosen'] || !pills.includes(S[field])) S[field] = first;
  }
  S.detail = lists.work.activity;
}
readLists();
function pills(keys, active, verb) {
  return `<div class="pills" data-rove role="group" aria-label="Group by">${keys.map(k => `<button type="button" class="k-button" data-variant="ghost" data-size="s" data-do="${verb}" data-arg="${k}"${markAttrs(active === k)} aria-pressed="${active === k}">${GROUPS[k]}</button>`).join('')}</div>`;
}
// A native input keeps the label, disabled state, arrow keys and form semantics.
function choice(type, attributes, checked, text, { slot = false, suggested = false } = {}) {
  const input = `<input type="${type}" ${attributes}${checked ? ' checked' : ''}>`;
  // A time slot uses its whole surface as the radio indicator.
  const mark = slot ? '' : `<i aria-hidden="true">${type === 'checkbox' ? icon('check') : ''}</i>`;
  return `<label class="${slot ? 'slot-pill' : 'choice'}"${suggested ? ' data-suggested' : ''}>${input}${mark}${text}</label>`;
}
function segments(which, key, label, values, names) {
  const options = values.map(v => choice('radio', `name="${which}-${key}" data-setting="${key}" value="${v}"`,
    lists[which][key] === v, names[v])).join('');
  return `<fieldset class="segments" data-choice="${key}"><legend>${label}</legend><div data-count="${values.length}">${options}</div></fieldset>`;
}
function firstGroup(which) {
  return segments(which, 'first', 'Open with', lists[which].pills, GROUPS);
}
function settings(which) {
  const { pills, sequence, activity } = lists[which];
  const rows = sequence.map(k => {
    const on = pills.includes(k);
    const check = choice('checkbox', `data-pill="${k}"${on && pills.length === 1 ? ' disabled' : ''}`, on, `<span>${GROUPS[k]}</span>`);
    return `<div class="pref" data-key="${k}">${check}<button type="button" class="reorder" aria-label="Move ${GROUPS[k]}" aria-pressed="false" aria-keyshortcuts="ArrowUp ArrowDown" aria-description="Drag, use arrow keys or choose two positions">${icon('grip')}</button></div>`;
  }).join('');
  return `<div class="settings" data-list="${which}"><strong>Show as pills</strong>
    <div class="pill-rows">${rows}</div><span class="k-sr" role="status"></span>
    <hr>${firstGroup(which)}${segments(which,'order','Order',['smart','priority'],{smart:'Smart',priority:'Priority'})}
    ${which === 'work' ? choice('checkbox', 'data-setting="activity"', activity, 'Show latest activity') : ''}</div>`;
}
const controls = which => picker(which === 'work' ? 'controls' : 'pool-controls', which === 'work' ? 'List controls' : 'No time yet controls', icon('sliders'), settings(which), 'sliders');
function changeList(input) {
  const box = input.closest('.settings'), which = box.dataset.list, prefs = lists[which];
  const setting = input.dataset.setting;
  if (setting) prefs[setting] = setting === 'activity' ? input.checked : input.value;
  else {
    // Leave the actual checkbox mounted so rapid presses can reverse the transition.
    const all = [...box.querySelectorAll('[data-pill]')];
    prefs.sequence = all.map(c => c.dataset.pill);
    prefs.pills = all.filter(c => c.checked).map(c => c.dataset.pill);
    for (const c of all) c.disabled = c.checked && prefs.pills.length === 1;
    if (!prefs.pills.includes(prefs.first)) prefs.first = prefs.pills[0];
    box.querySelector('[data-choice=first]').outerHTML = firstGroup(which);
  }
  SRC.setPref(which + 'List', prefs);
  const field = which === 'work' ? 'group' : 'poolBy';
  if (!prefs.pills.includes(S[field])) S[field] = prefs.first;
  S.detail = lists.work.activity;
  if (which === 'work') {
    const pane = document.querySelector('.bands'), f = fetched();
    pane.dataset.pane = listPane();
    pane.innerHTML = workRows(f);
    const moment = document.querySelector('[data-options=moment]');
    if (moment) moment.innerHTML = sideMoment(f);
    const side = document.querySelector('.listwrap .nothing');
    if (side) updateSide(side, f);
    play.schedule();
  } else document.querySelector('.pool-body').innerHTML = poolRows(poolItems());
  revealPill(); placeCard(); nameCut();
}
document.addEventListener('change', e => { if (e.target.matches('.settings input')) changeList(e.target); });

// All input methods commit a single reorder. While dragging, neighbours yield their place.
function movePill(row, to) {
  const parent = row.parentElement, rows = [...parent.children], from = rows.indexOf(row);
  if (!rows[to] || from === to) return;
  parent.insertBefore(row, rows[to + (from < to ? 1 : 0)] || null);
  changeList(row);
  parent.nextElementSibling.textContent = `${GROUPS[row.dataset.key]}, ${to + 1} of ${rows.length}`;
  row.querySelector('button').focus({ preventScroll: !keyed() });
}
let moving;
function endMove(commit) {
  if (!moving) return;
  const { row, rows, to } = moving;
  moving = null;
  for (const el of rows) el.style.removeProperty('transform');
  row.removeAttribute('data-moving');
  if (commit && row.isConnected) movePill(row, to);
}
document.addEventListener('pointerdown', e => {
  const handle = e.target.closest('.reorder');
  if (!handle || moving || !e.isPrimary || e.button !== 0) return;
  const row = handle.parentElement, rows = [...row.parentElement.children], from = rows.indexOf(row);
  const step = rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().top;
  moving = { row, rows, from, to: from, step, y: e.clientY, id: e.pointerId };
  handle.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove', e => {
  if (moving?.id !== e.pointerId) return;
  const { row, rows, step, from, y } = moving;
  const dy = Math.min((rows.length - 1 - from) * step, Math.max(-from * step, e.clientY - y));
  if (Math.abs(dy) < 3 && !row.hasAttribute('data-moving')) return;
  row.setAttribute('data-moving','');
  row.parentElement.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
  const to = moving.to = from + Math.round(dy / step);
  rows.forEach((el,i) => {
    const shift = i === from ? dy : i > from && i <= to ? -step : i < from && i >= to ? step : 0;
    el.style.transform = `translateY(${shift}px)`;
  });
});
document.addEventListener('pointerup', e => {
  if (moving?.id !== e.pointerId) return;
  const { row } = moving;
  const dragged = row.hasAttribute('data-moving');
  endMove(dragged);
  if (!dragged && row.isConnected) selectPosition(row);
});
function selectPosition(row) {
  const parent = row.parentElement, picked = parent.querySelector('[aria-pressed=true]');
  if (!picked) return row.querySelector('button').setAttribute('aria-pressed','true');
  picked.setAttribute('aria-pressed','false');
  movePill(picked.parentElement, [...parent.children].indexOf(row));
}
document.addEventListener('click', e => {
  const handle = e.target.closest('.reorder');
  if (handle && !e.detail) selectPosition(handle.parentElement);
});
document.addEventListener('lostpointercapture', e => { if (moving?.id === e.pointerId) endMove(false); });
document.addEventListener('keydown', e => {
  if (moving && e.key === 'Escape') { e.stopPropagation(); endMove(false); return; }
  const handle = e.target.closest('.reorder');
  if (moving || !handle || !['ArrowUp','ArrowDown','Home','End'].includes(e.key)) return;
  e.preventDefault();
  handle.setAttribute('aria-pressed','false');
  const row = handle.parentElement, rows = [...row.parentElement.children], i = rows.indexOf(row);
  movePill(row, { ArrowUp:i-1, ArrowDown:i+1, Home:0, End:rows.length-1 }[e.key]);
}, true);

function revealPill() {
  for (const strip of document.querySelectorAll('.pills')) {
    const pill = strip.querySelector('[aria-pressed=true]');
    if (!pill) continue;
    const r = pill.getBoundingClientRect(), box = strip.getBoundingClientRect();
    if (r.right > box.right || r.left < box.left) strip.scrollLeft += r.left - box.left + (r.width - box.width) / 2;
  }
}
const priorityRank = t => ({ high: 0, medium: 1, low: 2 }[t.pri] ?? 3);
const sortFor = which => lists[which].order === 'priority' ? (a,b) => priorityRank(a) - priorityRank(b) || byDay(a,b) : byDay;
function focusKey(t) {
  if (t.due?.late) return 'due';
  if (readyOf(t) || (t.slot?.set && t.slot.day === D.today)) return 'ready';
  return partOf(t);
}
function bandsOf(list, which = 'work') {
  const by = which === 'work' ? S.group : S.poolBy;
  const order = { focus: Object.keys(FOCUS), state: ['todo','flight','waiting','maybe'], priority: ['high','medium','low',''] }[by];
  const groups = new Map();
  for (const t of list) {
    if (!live(t)) continue;
    const names = by === 'person' ? [...new Set(t.people)].sort() : [];
    const id = by === 'focus' ? focusKey(t) : by === 'state' ? partOf(t) : by === 'priority' ? t.pri || '' :
      by === 'person' ? JSON.stringify(names) : t[by] || '';
    if (!groups.has(id)) {
      const label = by === 'focus' ? FOCUS[id] : by === 'state' ? NAME[id] : by === 'priority' ? PRI[id] || 'No priority' :
        by === 'person' ? names.join(' + ') || 'Just me' : id || 'No ' + by;
      const sign = by === 'person' ? avatars({ people: names }) : by === 'state' ? pic(id) :
        by === 'area' ? areaMark(id) : by === 'type' ? typeMark(id) : '';
      groups.set(id, { id, key: `${which}:${by}:${id}`, label, sign, items: [], missing: !id || id === '[]' });
    }
    groups.get(id).items.push(t);
  }
  const bands = [...groups.values()];
  for (const b of bands) b.items.sort(sortFor(which));
  return bands.sort((a,b) => order ? order.indexOf(a.id) - order.indexOf(b.id) :
    a.missing - b.missing || b.items.length - a.items.length || a.label.localeCompare(b.label));
}
/** A to-do's priority as Linear draws it: three bars, as many filled as the level (the agent sets it; not every
 * to-do has one). */
const priMark = (level) => (PRI[level] ? `<span class="pri" data-pri="${level}" role="img" aria-label="${PRI[level]} priority" title="${PRI[level]} priority"><i></i><i></i><i></i></span>` : '');
/** The one thing a row says about time, in one place: late, due today, or on today. */
function whenMark(t) {
  if (!live(t)) return '<span class="row-due"></span>';
  if (overdue(t)) return `<span class="row-due" data-over title="${esc(t.due.text)}">${icon('flag')}Late</span>`;
  if (t.due?.late) return `<span class="row-due" title="${esc(t.due.text)}">${icon('flag')}Due today</span>`;
  if (onToday(t)) return `<span class="row-due" title="On today: prepared for today, or planned into it">${icon('sun-bright')}Today</span>`;
  return '<span class="row-due"></span>';
}
/** A row of Work: its state's box, the title, what is ready (its sticker), the time mark, high priority; "On <name>"
 * while it waits, "Back <when>" while it sleeps. No type, area, person or tool: grouping by one shows it as the
 * group's heading, and the opened to-do shows them all. With the latest activity on (S.detail), a line under the title
 * says who spoke (their face) and where (the tool's mark). */
function row(t) {
  const st = stateOf(t), k = readyOf(t);
  const act = S.detail && !t.snz && t.act;
  return `<li class="row"${act ? ' data-act' : ''}${t.unread && live(t) ? ' data-unread' : ''}${S.sel === t.id ? ' aria-current="true"' : ''}>${markOf(t, { press: true })}<button type="button" class="row-t" data-do="show" data-id="${esc(t.id)}">${esc(t.title)}</button>${S.group === 'focus' ? '' : `<span class="k-sr">${NAME[st]}</span>`}${t.unread && live(t) ? '<i class="unread" role="img" aria-label="New activity" title="New activity"></i>' : ''}${k ? `<span class="row-k">${readyArt(k)}</span>` : ''}${t.kids.length ? `<button type="button" class="kb" data-do="kids" data-id="${esc(t.id)}" aria-expanded="${!!S.kids[t.id]}" aria-label="${plural(t.kids.length, 'related item')}" title="Related work">${num(t.kids.length)}${icon('chevron-down')}</button>` : ''}<span class="row-a">${t.snz ? `Back ${esc(whenText(t.snz, D.today))}` : st === 'waiting' && t.waitingOn ? `On ${esc(t.waitingOn)}` : ''}</span>${whenMark(t)}<span class="row-m">${live(t) && t.pri === 'high' ? priMark('high') : ''}</span>${live(t) ? `<span class="row-acts"><button type="button" class="row-snz" data-do="snooze" data-id="${esc(t.id)}" data-arg="${nextWorkday(D.today)}|${DAY_START}" title="Snooze until ${dayShort(nextWorkday(D.today))}">${icon('moon')}<span>Snooze</span></button></span>` : ''}${act ? `<span class="row-act"><span class="row-who" title="${esc(t.act.who || t.act.where || '')}">${speakerFace(t.act)}</span>${t.act.logo ? `<span class="row-src">${tool(t.act.logo)}</span>` : ''}${mid(t.act.text)}<span class="row-w">${esc(t.act.ago || '')}</span></span>` : ''}</li>${t.kids.length && S.kids[t.id] ? `<li class="row-kids">${kidsHTML(t)}</li>` : ''}`;
}
const PAGE = 50;
const shown = (key) => S.more[key] || PAGE;
const more = (key, n) => (n > shown(key) ? `<p class="band-more">${ghost(`Show ${num(Math.min(PAGE, n - shown(key)))} more`, 'more', { arg: key })}<span class="soft">${num(n - shown(key))} not shown</span></p>` : '');
/** A done to-do's row: it opens like any other, when the page holds it (done in the window, or in this sitting). */
const doneRow = (x) => `<li class="row" data-done${S.sel && S.sel === x.key ? ' aria-current="true"' : ''}>${mark('done')}${item(x.key) ? `<button type="button" class="row-t" data-do="show" data-id="${esc(x.key)}">${esc(x.title)}</button>` : `<span class="row-t">${esc(x.title)}</span>`}<span class="row-a">${esc(x.outcome || '')}</span><span class="row-w">${esc(x.when)}</span></li>`;
function scope(f = fetched()) {
  if (S.fetched) return S.fetched === true ? [...f.new, ...f.news] : S.fetched === 'done' ? [] : f[S.fetched];
  return DB.items.filter(t => live(t) && (!S.area || t.area === S.area));
}
function sideMoment(f) {
  if (S.fetched) return empty('watch', '', '', { ball: true, body: fetchedSide(f), cls: 'catch' });
  const bands = bandsOf(scope(f)), first = bands.find(b => b.items.some(inWalk)) || bands[0];
  const note = (title, text = '', actions = '') => empty('watch', esc(title), esc(text), { actions, cls: 'suggest' });
  const next = bands.flatMap(b => b.items).find(inWalk);
  const titleOf = t => t.title.length > 78 ? t.title.slice(0, 76).trimEnd() + '…' : t.title;
  const why = t => overdue(t) ? 'It’s late.' : t.due?.late ? 'It’s due today.' : readyOf(t) ? RS[readyOf(t)] + '.' :
    t.slot?.set && t.slot.day === D.today ? `Planned for ${hm(t.slot.s)} today.` : NAME[t.state];
  if (S.group === 'area') {
    const done = closedAll().filter(x => x.day === D.today && (!S.area || x.area === S.area));
    const areas = [...new Set(done.map(byArea))];
    const tags = areas.slice(0, 4).map(a => `<span>${areaMark(a)}${esc(a)}</span>`).join('');
    if (done.length) return note(done.every(x => item(x.key)?.done && !item(x.key).ended) ? `You finished ${num(done.length)} today` : `${num(done.length)} done today`, '', `<div class="finished">${tags}${areas.length > 4 ? '+' + num(areas.length - 4) : ''}</div>`);
  }
  if (!first) return note('Nothing open');
  if (!next) return note('All caught up', `${num(scope(f).length)} still open.`);
  if (S.group === 'person') {
    const b = bands.find(b => !b.missing && b.items.some(t => inWalk(t) && t.state === 'waiting')) || bands.find(b => !b.missing && b.items.some(inWalk));
    if (b) {
      const tasks = b.items.filter(inWalk), waiting = tasks.filter(t => t.state === 'waiting'), ask = waiting.length ? waiting : tasks;
      if (ask.length) return note(`${plural(ask.length, 'thing')} to ask ${b.label}`, ask.slice(0, 2).map(titleOf).join(' · '));
    }
  }
  if (S.group === 'priority') return note(first.id ? `${num(first.items.length)} ${first.label.toLowerCase()} ${first.items.length === 1 ? 'priority' : 'priorities'}` : 'No priority set', `${titleOf(next)} · ${why(next)}`);
  if (S.group === 'type') {
    const b = bands.find(b => b.items.includes(next));
    const n = b.items.filter(inWalk).length;
    return note(b.label === 'Review' ? `${plural(n, 'review')} to do` : `${b.label} · ${plural(n, 'to-do')}`, `Start with “${titleOf(next)}”`);
  }
  if (S.group === 'state') {
    const b = bands.find(b => b.id === 'flight') || first;
    return note(`${num(b.items.length)} ${b.label.toLowerCase()}`, titleOf(b.items[0]));
  }
  return note(titleOf(next), 'Start here. ' + why(next));
}
// Each segment takes its folder’s paper colour and its share of the total.
function statsTrack(parts) {
  const bar = parts.map(({ n, paper }) => `<i style="flex:${n};background:${paper}"></i>`).join('');
  const key = parts.map(({ n, label, art }) => `<span>${art}<span>${esc(label)}</span><b>${num(n)}</b></span>`).join('');
  return `<div class="stats-track" aria-hidden="true">${bar}</div><div class="stats-key">${key}</div>`;
}
function workTitle() {
  const open = DB.items.filter(live);
  const title = (label, n) => `<span class="set-name">${esc(label)}</span> <span class="set-count">${num(n)} open</span>`;
  if (S.area) return `<h1>${areaMark(S.area)}${title(S.area, scope().length)}</h1>`;
  const areas = new Map();
  for (const t of open) areas.set(t.area || '', (areas.get(t.area || '') || 0) + 1);
  const parts = [...areas].sort((a,b) => b[1] - a[1]).map(([name,n]) => ({
    n, label: name || 'No area', art: areaMark(name) || icon('folder'),
    paper: name ? palette[folderNo(name) % palette.length][1] : 'var(--ls-neutral-6)'
  }));
  return `<h1><button type="button" class="glance-trigger" aria-expanded="false" aria-controls="glance" aria-describedby="glance">${title('Work', open.length)}</button></h1>
    <div popover="manual" id="glance" class="glance-card k-material-float"><strong>${num(open.length)} open${open.length ? ' by area' : ''}</strong>${open.length ? statsTrack(parts) : ''}</div>`;
}
// Reading a summary never moves focus off the title. Allow crossing the small gap to the card.
let glanceTimer;
function glance(show) {
  clearTimeout(glanceTimer);
  const card = $('glance'), trigger = document.querySelector('.glance-trigger');
  if (!card || !trigger || (!show && !card.matches(':popover-open'))) return;
  trigger.setAttribute('aria-expanded', String(show));
  if (!show) return card.hidePopover();
  const r = trigger.getBoundingClientRect();
  card.showPopover();
  card.style.left = Math.max(8, Math.min(r.left, innerWidth - card.offsetWidth - 8)) + 'px';
  card.style.top = r.bottom + 'px';
}
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse' || !HOVERS.matches) return;
  if (e.target.closest('.glance-trigger') && !document.querySelector('.picker[data-open]')) {
    clearTimeout(glanceTimer);
    if (!$('glance').matches(':popover-open')) glanceTimer = setTimeout(() => glance(true), 180);
  } else if (e.target.closest('#glance')) clearTimeout(glanceTimer);
});
document.addEventListener('pointerout', e => {
  if (!e.target.closest('.glance-trigger,#glance') || e.relatedTarget?.closest('.glance-trigger,#glance')) return;
  clearTimeout(glanceTimer);
  if (e.pointerType === 'mouse') glanceTimer = setTimeout(() => glance(false), 120);
});
document.addEventListener('focusin', e => {
  if (keyed() && e.target.matches('.glance-trigger')) glance(true);
  else if (!e.target.closest('#glance,.glance-trigger')) glance(false);
});
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('#glance,.glance-trigger')) glance(false);
});
document.addEventListener('click', e => {
  if (e.target.closest('.glance-trigger')) glance(!$('glance').matches(':popover-open'));
});
window.addEventListener('resize', () => glance(false));
function workHead(f) {
  const pupButton = !S.phone && innerWidth > 1100 ? '' : picker('moment', 'List summary', pup('pup'), sideMoment(f), 'moment');
  const filter = S.area ? iconBtn('Clear area', 'cleararea', '', icon('xmark')) : fetchedButton(f);
  return `<header class="vh merged work-head">${pupButton}${workTitle()}<div class="vh-actions">${filter}${scope(f).length ? controls('work') : ''}</div></header>`;
}
function workBand({ key, label, sign = '', items, closed = false }, folded) {
  const selected = S.sel && items.some(x => (x.id || x.key) === S.sel);
  const open = !(S.shut[key] ?? (folded && !selected));
  const walk = !closed && items.some(inWalk) ? `<button type="button" class="k-button" data-variant="ghost" data-size="s" data-do="walkband" data-arg="${esc(key)}" aria-label="Go through ${esc(label)}">${icon('play-fill')}Go through</button>` : '';
  const toggle = foldBtn(`<button type="button" class="bh-fold" data-arg="${esc(key)}" aria-expanded="${open}">${caret}${sign}<span class="bh-n">${esc(label)}</span><span class="soft">${num(items.length)}</span></button>`);
  const body = foldPanel(open, () => `<ul class="rows" role="list">${items.slice(0, shown(key)).map(closed ? doneRow : row).join('')}</ul>${more(key, items.length)}`);
  return `<section class="band">${foldOf('shut', key, open, `<div class="bh">${toggle}${walk}</div>${body}`)}</section>`;
}
function workRows(f) {
  const since = addDays(D.today, -6);
  const bands = bandsOf(scope(f)), got = S.fetched;
  const done = got ? (got === true || got === 'done' ? f.done : []) :
    closedAll().filter(x => x.day >= since && x.day <= D.today && (!S.area || x.area === S.area));
  const sleeping = got ? [] : DB.items.filter(t => stateOf(t) === 'snz' && (!S.area || t.area === S.area));
  const tail = (sleeping.length ? workBand({ key: 'snz', label: NAME.snz, items: sleeping }, true) : '') +
    (done.length ? workBand({ key: got ? 'delivered' : 'done', label: got ? 'Done for you' : 'Done in the last 7 days', items: done, closed: true }, !got) : '');
  const open = bands.map((b,i) => workBand(b, !got && !S.area && i >= (S.group === 'person' ? 3 : 2))).join('');
  return `${open ? pills(lists.work.pills, S.group, 'group') : ''}${open}${tail ? `<div class="archive">${tail}</div>` : ''}${open || tail ? '' : empty('done', S.area ? 'Nothing open in this area' : 'Nothing open', '')}${S.phone ? `<p class="list-foot">${stamp()}</p>` : ''}`;
}
const listPane = () => `list:${S.area || ''}:${S.fetched || ''}:${S.group}`;
// Keep Catch on screen through list redraws. Its gaze, paws and any wag stay in the same frame.
function updateSide(side, f) {
  const template = document.createElement('template');
  template.innerHTML = sideMoment(f);
  const next = template.content.firstElementChild, current = side.firstElementChild;
  const pup = current.querySelector('.k-empty-scene:not([inert])'), pose = next.firstElementChild;
  current.className = next.className;
  if (pose.dataset.pose && pup.dataset.pose === pose.dataset.pose) {
    pup.dataset.state = pose.dataset.state;
    pup.toggleAttribute('data-ball', pose.hasAttribute('data-ball'));
  } else if (!pup.isEqualNode(pose)) swap(pup, pose);
  const words = current.querySelector('.k-empty-body:not([inert])');
  if (!words.isEqualNode(next.lastElementChild)) swap(words, next.lastElementChild);

  // Both layers occupy the same grid cell. Only the incoming one can be read or pressed.
  function swap(old, fresh) {
    if (keyed() || !duration() || !side.clientWidth) { old.replaceWith(fresh); return; }
    // A quick reversal can bring back the outgoing words from their current opacity.
    const returning = [...current.querySelectorAll(':scope > [inert]')].find(el =>
      el.className === fresh.className && el.innerHTML === fresh.innerHTML);
    if (returning) returning.inert = false;
    else old.before(fresh);
    old.inert = true;
    Promise.allSettled(old.getAnimations().map(a => a.finished)).then(() => {
      if (old.inert) old.remove();
    });
  }
}
function renderWork(side) {
  const f = fetched();
  if (S.fetched && !(S.fetched === true ? f.n : f[S.fetched].length)) S.fetched = !!f.n;
  const t = S.sel && item(S.sel);
  const list = `${workHead(f)}<div class="bands" data-pane="${esc(listPane())}">${workRows(f)}</div>`;
  if (side && !t && !S.phone) {
    side.parentElement.querySelector('.work-column').innerHTML = list;
    updateSide(side, f);
    return;
  }
  const detail = t ? `${S.phone ? '<div class="scrim" data-do="close" aria-hidden="true"></div>' : ''}${card(t, { panel: true })}` :
    S.phone ? '' : `<div class="nothing">${sideMoment(f)}</div>`;
  return `<div class="k-card sheet listwrap"${t ? ' data-open' : ''}${S.listW ? ` style="--list:${S.listW}px"` : ''}>
    <div class="work-column">${list}</div>
    <div class="split-h" role="separator" aria-orientation="vertical" aria-label="Width of the list" aria-valuemin="30" aria-valuemax="64" aria-valuenow="55" tabindex="0" title="Drag to resize. Double-click to reset."></div>${detail}</div>`;
}

/* ---------- Progress: one long card below the range switch. It opens on
   a sentence that says the range in four facts, each a link to its section; then the sections, full width, one under
   the other, each opening the same way: its question, the answer in a sentence, the picture, the details as a list.
   What got done (the win: a level, a shelf of stickers, the badges, every one listed), is the pile shrinking, what is
   stuck, where the work went, then three signals. Every number counts over the range chosen in the header.
   Every picture on the page has the same two columns: a label column on the left (the level, a band's name, a row's
   name, a day's name) and the chart on the right, so the charts share one left edge and the charts that run over the
   range share one time axis: the same columns, the same width per day (per week over five weeks), weekends included.
   Days before the record began are drawn as such, hatched, never as zeros. Nothing is compared with anyone. ---------- */
const sum = (list) => list.reduce((a, b) => a + b, 0);
/* The range Progress counts over, chosen in its header and kept: this week so far, the last 7 or 14 days, or five
   weeks by the week (the four before this one, and this one so far). WEEK is its days, first to today; COLS its
   columns on every chart over time: a day each, or a week each over five weeks. */
const RANGES = {
  week: { label: 'This week', done: 'done this week', in: 'this week', ago: 'as the week began' },
  7: { label: '7 days', done: 'done in 7 days', in: 'in these 7 days', ago: 'a week ago' },
  14: { label: '14 days', done: 'done in 14 days', in: 'in these 14 days', ago: '14 days ago' },
  weeks: { label: '5 weeks', done: 'done in 5 weeks', in: 'in these 5 weeks', ago: '5 weeks ago' },
};
const rangeNow = () => RANGES[S.range];
const capFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const mondayOf = (k) => addDays(k, -((new Date(`${k}T12:00:00Z`).getUTCDay() + 6) % 7));
const listDays = (a, b) => { const out = []; for (let k = a; k <= b; k = addDays(k, 1)) out.push(k); return out; };
function colsOf(r, t = D.today) {
  const days = listDays(r === 'week' ? mondayOf(t) : r === 'weeks' ? addDays(mondayOf(t), -28) : addDays(t, r === '14' ? -13 : -6), t);
  if (r === 'weeks') return { days, cols: [0, 1, 2, 3, 4].map((i) => { const a = addDays(days[0], i * 7), now = i === 4; return { key: a, days: listDays(a, now ? t : addDays(a, 6)), label: now ? 'This week' : dm(a), name: now ? 'this week' : `in the week of ${dm(a)}`, title: now ? 'This week' : `Week of ${dm(a)}`, now, week: true }; }) };
  return { days, cols: days.map((k) => ({ key: k, days: [k], label: k === t && r !== '14' ? 'Today' : dayShort(k).split(' ').slice(0, r === '14' ? 2 : 1).join(' '), name: k === t ? 'today' : `on ${dayShort(k)}`, title: dayShort(k), now: k === t })) };
}
// Five Monday-to-Sunday rows. Every range ends at the same dot, today.
function rangeChoices() {
  const start = colsOf('weeks').days[0], grid = listDays(start, addDays(start, 34));
  return ['week', '7', '14', 'weeks'].map(k => {
    const { days } = colsOf(k);
    const cells = grid.map(day => `<i${day >= days[0] && day <= D.today ? ' data-in' : ''}${day === D.today ? ' data-today' : ''}></i>`).join('');
    return dateOption('range', k, RANGES[k].label, period(days), `<span class="range-grid" aria-hidden="true">${cells}</span>`, S.range === k);
  }).join('');
}
function setRange() { if (!RANGES[S.range]) S.range = '7'; ({ days: WEEK, cols: COLS } = colsOf(S.range)); }
const SOURCE = { slack: ['Slack', 'slack'], notion: ['Notion', 'notion'], linear: ['Linear', 'linear'], github: ['GitHub', 'github'], calendar: ['Calendar', 'google-calendar'] };
const byArea = (x) => x.area || 'No area', byType = (x) => x.type || 'No type';
/** The part of the pile an open to-do is in, by the names Work's bar uses. */
const partOf = (t) => (['flight', 'waiting', 'maybe'].includes(t.state) ? t.state : 'todo');
const PARTS = [['todo', 'Not started'], ['flight', 'In flight'], ['waiting', 'Waiting'], ['maybe', 'Maybe']];
/** Ages past four weeks share one "older" column on What is stuck, so every age always fits. */
const AGE_CAP = 28;
/** The day the record began: the first day anything in it was first seen or done. Before it, nothing is known. */
function recordStart() {
  let first = null;
  for (const k of [...DB.items.filter((t) => !t.ended).map((t) => t.seen), ...closedAll().flatMap((x) => [x.seen, x.day])]) if (k && (!first || k < first)) first = k;
  return first;
}
// A first run can import work done yesterday. Its source dates still belong on the shelf,
// but the batch itself is no measure of how much came in today.
function openingDay(start) {
  if (start === D.today) return true;
  if (D.run?.day !== D.today || D.run.prev || !DB.items.length) return false;
  return DB.items.every((t) => t.fx?.came && dayKey(t.fx.came) === D.today) && D.closed.every((x) => item(x.id));
}
function progress() {
  // `all` is everything the record has seen, whatever became of it, so what came in stays put when the person snoozes
  // a to-do or says it is not theirs. The pile is counted at the end of each column, from the day before the range: a done
  // to-do leaves it on its day, one snoozed or not his leaves it today. A column that ends before the record began is
  // `before`: its counts are unknown, not zero, and the pile's verdict counts from the first point the record knows.
  const done = doneList(), open = DB.items.filter(live), all = [...DB.items.filter((t) => !t.ended), ...D.closed.filter((x) => !item(x.id) || item(x.id).ended)], record = closedAll(), start = recordStart();
  const inRange = (k) => !!k && k >= WEEK[0] && k <= WEEK[WEEK.length - 1];
  const days = COLS.map((c) => ({ ...c, day: c.key, before: !!start && c.days[c.days.length - 1] < start, done: done.filter((x) => c.days.includes(x.day)).length, came: all.filter((x) => c.days.includes(x.seen)).length }));
  const came = sum(days.map((d) => d.came)), cameIn = all.filter((x) => inRange(x.seen)), { cols, unknown } = ageColumns(open, D.today, AGE_CAP);
  const things = [...open.map((t) => ({ seen: t.seen, left: null })), ...DB.items.filter((t) => !live(t) && !t.done && !t.ended).map((t) => ({ seen: t.seen, left: D.today })), ...record.map((x) => ({ seen: x.seen, left: x.day }))];
  const ends = [addDays(WEEK[0], -1), ...COLS.map((c) => c.days[c.days.length - 1])], level = pile(ends, things);
  const from = Math.max(0, start ? ends.findIndex((k) => k >= start) : 0), before = level[from];
  return { done, open, all, record, start, opening: openingDay(start), days, came, cameIn, level, from, before, net: open.length - before, cols, unknown, old: cols.filter((c) => c.age > 7).flatMap((c) => c.items).reverse(), win: winOf(done, record, open, days, start) };
}
/** A section of the page: its question, the answer in a sentence, then its picture and its list. Its id is where the
 * sentence at the top links to; its heading takes focus when one does. On a phone, on the move, the first two sections
 * show whole and each later one is its question and its answer, the question a fold that opens the rest (S.open). */
let regionsDrawn = 0;
const prOpen = (id) => !S.phone || !!S.open[`pr:${id}`];
const prFold = (id, h) => `<button type="button" class="pr-fold" data-do="fold" data-arg="pr:${id}" aria-expanded="${prOpen(id)}">${h}${icon('chevron-down')}</button>`;
const region = (id, h, side, ans, body) => {
  const fold = S.phone && ++regionsDrawn > 2, open = !fold || prOpen(id);
  return `<section class="pr" id="${id}" aria-labelledby="${id}-h"${fold ? ' data-fold' : ''}><div class="qh"><h2 id="${id}-h" tabindex="-1">${fold ? prFold(id, h) : h}</h2>${open ? side : ''}</div>${ans ? `<p class="ans">${ans}</p>` : ''}${open ? body : ''}</section>`;
};
const keyOf = (part, label, n) => `<span class="key">${NAME[part] ? pic(part) : `<i data-part="${part}"></i>`}${label}${n == null ? '' : ` <b>${n}</b>`}</span>`;
/** A chart a keyboard enters once: one tab stop, the arrow keys move between its marks (main.js, rove). */
const ROVE = 'data-rove';
const markAttrs = (first) => ` data-mark tabindex="${first ? 0 : -1}"`;

/* The win (kit gaps: a sticker shelf, a level ladder, a burst). The loud, fun part: every to-do done in the range is a
   sticker stuck on the day it was done, stacked up from one ledge so each day's pile is as tall as its
   count. Beside the shelf, the level as its medal and the whole ladder; under it the badges as small cards; then every
   one of them, listed by day. Pressing a sticker, a day, a tool or a badge lights its stickers and filters the list. */
/** A reward's picture (a level's, a badge's): the set's drawing for it (pup/stickers/, drawn into the page's styles by
 * pup.mjs); the life ring is the Rescued badge's alone. An area is its folder, as in every other view. */
const ART = { '🔥': 'flame', '⚡': 'lightning', '🛟': 'life-ring', '🧹': 'broom', '⭐': 'star', '🌱': 'seedling', '🥉': 'bronze', '🥈': 'silver', '🥇': 'gold', '🏆': 'trophy', '💎': 'diamond' };
const drawn = (slug) => `<span class="art" data-art="${slug}" aria-hidden="true"></span>`;
const stuck = (e) => `<span class="art-emo" aria-hidden="true"><span>${esc(e)}</span></span>`;
const art = (e) => (ART[e] ? drawn(ART[e]) : stuck(e));
/** A done to-do's sticker: its area's folder, else a paw for one with no area; by a key, so a sticker that stands for
 * several wears the one most of them do. */
const markKey = (x) => (x.area && !/^No /.test(x.area) ? `f${folderNo(x.area)}` : 'paw');
const sticker = (k) => (k === 'paw' ? drawn('paw') : `<span class="art-f" aria-hidden="true">${folder(Number(k.slice(1)))}</span>`);
const stickerOf = (x) => sticker(markKey(x));
/** An area's folder in a row or a bar's name; a row with no area keeps the slot empty, so the names line up. */
const areaArt = (a) => `<span class="slot">${a && !/^No /.test(a) ? sticker(`f${folderNo(a)}`) : ''}</span>`;
/** The pull requests a done to-do shipped (shape.mjs, shippedOf), and one's name: its repository and number, read from
 * its link, else the label the record gives it. */
const PR_CAP = 4; // a to-do's row links its first four pull requests and counts the rest
const prsOf = (x) => x.prs || [];
const prName = (p) => { const m = /github\.com\/[^/]+\/([^/]+)\/pull\/(\d+)/.exec(p.url || ''); return m ? `${m[1]} #${m[2]}` : p.label || 'Pull request'; };
/** Where a done to-do happened, told by the tool Fetch read it from: GitHub when it merged a pull request, else its
 * source (SOURCE). The record keeps where a to-do came from, not which tool closed it: this is the one place to switch
 * once shape.mjs carries the closing event's tool. Its mark is the tool's own logo (the brand seam), on a small tab,
 * never drawn into a sticker. */
const placeOf = (x) => (prsOf(x).length ? 'github' : SOURCE[x.source] ? x.source : null);
const placeMark = (t) => (t && SOURCE[t] ? `<span class="tm" aria-hidden="true">${tool(SOURCE[t][1])}</span>` : '');
const whereText = (x) => { const p = placeOf(x), n = prsOf(x).length; return n ? `${plural(n, 'pull request')} merged` : p ? `done in ${SOURCE[p][0]}` : ''; };
/** How long a done to-do took, in words. */
const tookText = (x) => { const w = waited(x); return w == null ? '' : w === 0 ? 'the day it came in' : `after ${plural(w, 'day')}`; };
/** The level, the streak and the badges, each a plain count of to-dos done in the range, so pressing one filters the
 * list to exactly the to-dos its card counts. A badge shows only once it is earned: there are no empty trophies. The
 * streak alone runs back past the range (it is the days in a row to today); its card counts days, and the to-dos it
 * lights are the range's. What shipped is told by GitHub in the tools' key and by the list's links, not by a badge. */
function winOf(done, record, open, cols, start = null) {
  // The ladder counts to-dos done in seven days: over a longer range the level is the pace, what a week of it holds,
  // over the days the record covers (a week before it began is not a week with nothing done).
  const known = WEEK.filter((k) => !start || k >= start).length, pace = WEEK.length > 7 ? Math.round((done.length * 7) / Math.max(7, known)) : null;
  const st = streak([...new Set(record.map((x) => x.day))], D.today), best = bestDay(done), lv = levelOf(pace == null ? done.length : Math.max(done.length ? 1 : 0, pace));
  // a streak that runs back to the first day the page reads may run on before it: said as "35+"
  const reach = st.n > 0 && st.days[st.days.length - 1] <= addDays(D.today, -34);
  const quick = done.filter((x) => waited(x) === 0), rescued = done.filter((x) => waited(x) > 7), clear = cleared(done, open, byArea), clearSet = new Set(clear.map((c) => c.label));
  const badges = [
    st.n >= 2 && { key: 'streak', sticker: '🔥', name: 'Streak', words: `${num(st.n)}${reach ? '+' : ''} days in a row`, title: `Days in a row with something done, to today. A weekend with nothing done never breaks it.${reach ? ' Fetch reads five weeks back, so it may be longer.' : ''}`, items: done.filter((x) => st.days.includes(x.day)) },
    best && { key: 'best', sticker: '⭐', name: 'Best day', words: `${num(best.n)} done on ${dayShort(best.day)}`, title: `The most done in one day ${rangeNow().in}`, items: done.filter((x) => x.day === best.day) },
    quick.length && { key: 'quick', sticker: '⚡', name: 'Same day', words: `${num(quick.length)} done the day ${quick.length === 1 ? 'it' : 'they'} came in`, title: 'Done on the day they first showed up', items: quick },
    clear.length && { key: 'clear', sticker: '🧹', name: 'Cleared', words: clear.length === 1 && clear[0].label.length <= 24 ? `${clear[0].label}: nothing left open` : `${plural(clear.length, 'area')} with nothing left open`, title: `Something done, nothing left open: ${clear.map((c) => c.label).join(', ')}`, items: done.filter((x) => clearSet.has(byArea(x))) },
    rescued.length && { key: 'rescue', sticker: '🛟', name: 'Rescued', words: `${num(rescued.length)} done after a week open`, title: 'Done after more than a week open', items: rescued },
  ].filter((b) => b && b.items.length);
  return { done, st, best, lv, badges, pace, cols };
}
/** The tools the range's done to-dos happened in, most first: [tool, its to-dos]. */
const placesOf = (w) => Object.keys(SOURCE).map((t) => [t, w.done.filter((x) => placeOf(x) === t)]).filter(([, l]) => l.length).sort((a, b) => b[1].length - a[1].length);
/** What is chosen on the win: a badge's to-dos, a day's, a tool's, or one sticker. */
function winPick(w) {
  const k = S.win || '';
  if (!k) return null;
  if (k.startsWith('a:')) {
    const area = k.slice(2), items = w.done.filter((x) => (x.area || '') === area);
    return items.length ? { label: area || 'No area', items } : null;
  }
  if (k.startsWith('d:')) { const c = (w.cols || COLS).find((y) => y.key === k.slice(2)); return c ? { label: `Done ${c.name}`, items: w.done.filter((x) => c.days.includes(x.day)) } : null; }
  if (k.startsWith('k:')) { const x = w.done.find((y) => y.key === k.slice(2)); return x ? { label: x.title, items: [x] } : null; }
  if (k.startsWith('g:')) { const [, key, j] = k.split(':'), c = (w.cols || COLS).find((y) => y.key === key), g = c && shelfStickers(w.done.filter((x) => c.days.includes(x.day)), shelfUnit)[Number(j)]; return g ? { label: `${plural(g.items.length, 'to-do')} done ${c.name}`, items: g.items } : null; }
  if (k.startsWith('t:')) { const t = k.slice(2), items = w.done.filter((x) => placeOf(x) === t); return items.length ? { label: `Done in ${SOURCE[t][0]}`, mark: t, items } : null; }
  const b = w.badges.find((y) => y.key === k); return b ? { label: b.name, sticker: b.sticker, items: b.items } : null;
}
const TILT = [-7, 5, -3, 8, -5, 3, -8, 6];
/** The gridline: the largest round count (1, 2, 5, 10, 20, 50…) at most the tallest column that falls on a whole row,
 * and never on the first row. None when nothing is that tall. */
const shelfGrid = (top, per) => { let best = 0; for (let p = 1; p <= 1e4; p *= 10) for (const m of [1, 2, 5]) { const v = m * p; if (v <= top && v % per === 0 && v / per >= 2 && v > best) best = v; } return best; };
/** The width of one of the shelf's columns: measured once it is on the page, guessed from the view before. */
let shelfColW = 0, shelfUnit = 1;
const guessColW = (n) => { const v = $('view')?.clientWidth || 1200, sheet = v - 48; return Math.max(0, (sheet - 64 - (sheet < 640 ? 0 : (v > 800 ? 240 : 192) + 32)) / n); };
/** A column's stickers: one a to-do, or past what fits, one for each `u` to-dos of the column in the order they were
 * done (so a week's column is its days, bottom up); a sticker wears the area most of its to-dos are in. */
function shelfStickers(list, u) {
  if (u === 1) return list.map((x) => ({ items: [x], f: 1 }));
  const sorted = list.slice().sort((a, b) => (a.day || '').localeCompare(b.day || '') || (a.key < b.key ? -1 : 1)), out = [];
  for (let i = 0; i < sorted.length; i += u) { const items = sorted.slice(i, i + u); out.push({ items, f: items.length / u }); }
  return out;
}
const mostOf = (items) => { const m = new Map(); for (const x of items) m.set(markKey(x), (m.get(markKey(x)) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1])[0][0]; };
/** A press's key for a sticker: k: and its to-do, or g: and its column and place when it stands for more than one. */
const stickerArg = (g, c, j) => (g.items.length === 1 && shelfUnit === 1 ? `k:${g.items[0].key}` : `g:${c.key}:${j}`);
/** A round step for a scale: the smallest of 1, 2, 5, 10, 20… that covers `top` in at most `n` steps. */
const stepFor = (top, n) => { for (let p = 1; ; p *= 10) for (const m of [1, 2, 5]) if (m * p * n >= top) return m * p; };
/** Before the record began: a hatched span over those columns, said once, in place. */
const beforeHTML = (cols) => { const n = cols.filter((c) => c.before).length; return n ? `<div class="before" style="--span:${n}" aria-hidden="true"><span>Before Fetch kept a record</span></div>` : ''; };
/** The shelf: a column for each day of the range (each week, over five weeks), its stickers stacked up from one ledge,
 * so a column is as tall as its count (SHELF: how it holds a lot). Under the ledge each day's name and count, pressable.
 * Today, before anything is done, holds an empty place for one. The mark of the tool a sticker happened in shows while
 * the shelf is pointed at or the sticker is lit. */
function shelfHTML(w, pick, colW = shelfColW) {
  const lit = pick ? new Set(pick.items.map((x) => x.key)) : null, cols = w.cols || COLS, per = cols.map((c) => w.done.filter((x) => c.days.includes(x.day)));
  const top = Math.max(1, ...per.map((l) => l.length)), { u, k, cap, hr } = shelfFit(top, colW || guessColW(cols.length)), grid = shelfGrid(top, u * k);
  shelfUnit = u;
  let first = true, t = 0;
  const one = (g, c, j) => {
    const x = g.items[0], solo = g.items.length === 1 && u === 1, on = lit && g.items.some((y) => lit.has(y.key)), p = solo ? placeOf(x) : null, where = solo ? whereText(x) : '', f = first, arg = stickerArg(g, c, j); first = false;
    const label = solo ? `${esc(x.title)}, done ${dayShort(x.day)}${where ? `, ${where}` : ''}` : `${plural(g.items.length, 'to-do')} done ${c.name}: ${esc(g.items.map((y) => y.title).join('; '))}`;
    const tip = solo ? `${esc(x.title)}${where ? ` · ${capFirst(where)}` : ''}` : `${plural(g.items.length, 'to-do')} done ${c.name}: ${esc(g.items.slice(0, 3).map((y) => y.title).join(', '))}${g.items.length > 3 ? ` and ${num(g.items.length - 3)} more` : ''}`;
    return `<button type="button" class="stk" data-key="${esc(x.key)}" data-keys="${esc(g.items.map((y) => y.key).join(' '))}" data-do="win" data-arg="${esc(arg)}" style="--r:${TILT[t++ % TILT.length]}deg${g.f < 1 ? `;--f:${g.f.toFixed(3)}` : ''}"${g.f < 1 ? ' data-rest' : ''}${on ? ' data-in' : ''}${markAttrs(f)} aria-pressed="${S.win === arg}" title="${tip}" aria-label="${label}">${solo ? stickerOf(x) : sticker(mostOf(g.items))}${p ? `<span class="stk-at" aria-hidden="true">${placeMark(p)}</span>` : ''}</button>`;
  };
  const col = (c, i) => {
    const list = per[i], today = !c.week && c.key === D.today, slot = today && !w.st.today && w.done.length ? `<button type="button" class="stk stk-slot" data-do="today" title="${w.st.n ? `Finish one today: the streak becomes ${num(w.st.n + 1)} days` : 'Finish one today and it lands here'}" aria-label="Walk through today">${icon('plus')}</button>` : '';
    const name = c.before ? `<span class="shelf-day" style="--i:${i + 1}" title="${esc(c.title)}: before Fetch kept a record"><span>${c.label}</span><b>–</b></span>` : `<button type="button" class="shelf-day" style="--i:${i + 1}" data-do="win" data-arg="d:${c.key}"${markAttrs(false)} aria-pressed="${S.win === `d:${c.key}`}" title="${plural(list.length, 'to-do')} done ${c.name}"${list.length ? '' : ' disabled'}><span>${c.label}</span><b>${num(list.length)}</b></button>`;
    return `<div class="shelf-st" style="--i:${i + 1}"${c.now ? ' data-today' : ''}>${shelfStickers(list, u).map((g, j) => one(g, c, j)).join('')}${slot}</div>${name}`;
  };
  const html = cols.map(col).join('');
  return `<div class="shelf"${pick ? ' data-pick' : ''}${cols.length > 7 ? ' data-dense' : ''} data-unit="${u}" style="--n:${cols.length};--k:${k};--cap:${cap.toFixed(2)}px;--hr:${w.done.length ? hr : 3}" ${ROVE} role="group" aria-label="Done each ${cols[0]?.week ? 'week' : 'day'}, ${u > 1 ? `one sticker for every ${num(u)}` : 'one sticker each'}. Arrow keys move between them; press one to list it.">${beforeHTML(cols)}${grid ? `<i class="shelf-grid" style="--g:${grid / u / k}" aria-hidden="true"><b>${num(grid)}</b></i>` : ''}${html}</div>`;
}
/** The unit, said under the level at the shelf's foot when a sticker stands for more than one: a blank sticker, so the
 * paw keeps its one meaning (no area). */
const unitKey = () => (shelfUnit > 1 ? `<p class="unit-key"><span class="art-blank" aria-hidden="true"></span>1 sticker = ${num(shelfUnit)} done</p>` : '');
/** The level: its medal, and the whole ladder as one track, each rung's sticker at its place and a mark where this
 * range stands. Over 14 days and 5 weeks the mark is the weekly pace, and says so. */
function levelHTML(w) {
  const { at, next, share } = w.lv, i = at ? LEVELS.indexOf(at) : -1, n = w.pace ?? w.done.length, pos = Math.min(1, Math.max(0, (i + (next ? share : 0)) / (LEVELS.length - 1)));
  const rung = (l, j) => `<span class="lv-r" style="--x:${j / (LEVELS.length - 1)}"${j <= i ? ' data-on' : ''} title="${esc(l.name)}: ${plural(l.n, 'to-do')} a week">${art(l.sticker)}</span>`;
  return `<div class="lv"><span class="medal" title="${esc(at.name)} ${w.pace != null ? 'pace' : 'week'}">${art(at.sticker)}</span><p class="lv-n">${esc(at.name)} <span>${w.pace != null ? 'pace' : 'week'}</span></p><div class="ladder" role="img" aria-label="The ladder: ${LEVELS.map((l) => `${l.name} at ${l.n}`).join(', ')}. ${w.pace != null ? `${num(n)} a week` : `${num(n)} done`}, ${next ? `${num(w.lv.left)} more for ${next.name}` : 'the top'}.">${LEVELS.map(rung).join('')}<div class="ladder-t" style="--at:${pos}"><i></i></div><span class="ladder-m" style="--at:${pos}"><b>${num(n)}</b>${w.pace != null ? ' a week' : ''}</span></div></div>`;
}
/** The badges as cards: each earned one's sticker, its name, and its number with its own noun. Pressed, it lights its
 * stickers and filters the list to them. */
const badgesHTML = (w) => (w.badges.length ? `<div class="bdgs" ${ROVE} role="group" aria-label="Earned ${rangeNow().in}. Press one to list its to-dos.">${w.badges.map((b, i) => `<button type="button" class="bdg" style="--r:${TILT[i % TILT.length]}deg" data-do="win" data-arg="${b.key}"${markAttrs(!i)} aria-pressed="${S.win === b.key}" title="${esc(b.title)}">${art(b.sticker)}<span class="bdg-n">${esc(b.name)}</span><span class="bdg-w">${esc(b.words)}</span></button>`).join('')}</div>` : '');
/** The shelf's key, under the answer: the tools its stickers happened in, each with its mark and how many; pressed, it
 * lights them and filters the list. */
const placesHTML = (w) => { const by = placesOf(w); return by.length ? `<p class="places" ${ROVE} role="group" aria-label="Where it happened. Press one to list its to-dos."><span class="places-l">Done in</span>${by.map(([t, l], i) => { const prs = sum(l.map((x) => prsOf(x).length)); return `<button type="button" class="place" data-do="win" data-arg="t:${t}"${markAttrs(!i)} aria-pressed="${S.win === `t:${t}`}" title="${prs ? `${plural(prs, 'pull request')} merged, from ${plural(l.length, 'to-do')}` : `${plural(l.length, 'to-do')} done in ${SOURCE[t][0]}`}">${placeMark(t)}<span>${SOURCE[t][0]}</span><span class="place-n">${num(l.length)}</span></button>`; }).join('')}</p>` : ''; };
/** Every to-do done in the range, newest day first, each day's name and count in the label column. A press on the shelf
 * filters it, and a chip at its top says so and lets it go. A to-do the record still has opens in Work. Long lists
 * show the latest days, with the earlier ones a press away. */
function doneListHTML(w, pick) {
  const all = (pick ? pick.items : w.done).slice().sort((a, b) => (b.day || '').localeCompare(a.day || '')), items = all.slice(0, S.more.win || (S.phone ? 5 : 16));
  const by = S.doneBy === 'type' ? byType : byArea;
  const groups = [...new Set(items.map(by))];
  let first = true;
  const row = (x) => {
    const p = placeOf(x), prs = prsOf(x), open = !!item(x.key), f = first && open; if (open) first = false;
    const meta = [x.day === D.today ? 'Today' : dayShort(x.day), tookText(x) ? `<span>${tookText(x)}</span>` : ''].filter(Boolean).join('<span aria-hidden="true">·</span>');
    const title = open ? `<button type="button" class="dl-t" data-do="open" data-id="${esc(x.key)}"${markAttrs(f)}>${esc(x.title)}</button>` : `<span class="dl-t">${esc(x.title)}</span>`;
    return `<li class="dl-r">${areaArt(x.area)}<div class="dl-b">${title}${prs.length ? `<span class="dl-pr">${prs.slice(0, PR_CAP).map((q) => `<a href="${esc(q.url)}" target="_blank" rel="noopener noreferrer"${markAttrs(false)} title="${esc(q.label || '')}">${esc(prName(q))}</a>`).join('')}${prs.length > PR_CAP ? `<span class="soft">+${num(prs.length - PR_CAP)} more</span>` : ''}</span>` : ''}</div><span class="dl-m">${meta}${p ? `<span class="dl-at" title="${esc(capFirst(whereText(x)))}">${placeMark(p)}</span>` : ''}</span></li>`;
  };
  const chip = pick ? `<div class="dl-f"><button type="button" class="k-chip" data-sticker data-do="win" data-arg="${esc(S.win)}" title="Show every one again">${pick.sticker ? `<span class="k-chip-sticker" aria-hidden="true">${art(pick.sticker)}</span>` : pick.mark ? `<span class="k-chip-sticker" aria-hidden="true">${placeMark(pick.mark)}</span>` : ''}${esc(pick.label)} · ${num(pick.items.length)}${icon('xmark')}</button></div>` : '';
  // Long lists stop after a number of rows, not of days (fewer on a phone): one big day never lists all of itself.
  const left = all.length - items.length;
  return `<div class="dl" role="region" aria-label="${pick ? esc(pick.label) : capFirst(rangeNow().done)}">${chip}${pills(['area','type'], S.doneBy, 'donegroup')}<div class="dl-days" ${ROVE}>${groups.map(label => {
    const list = items.filter(x => by(x) === label), whole = all.filter(x => by(x) === label).length;
    return `<div class="dl-d gut"><p class="dl-h">${S.doneBy === 'area' ? areaMark(label) : typeMark(label)}<b>${esc(label)}</b> <span class="soft">${num(whole)}</span></p><ul class="dl-l" role="list">${list.map(row).join('')}</ul></div>`;
  }).join('')}</div>${left > 0 ? `<p class="dl-more gut"><span></span>${ghost('Show more', 'more', { arg: 'win' })}<span class="soft">${num(left)} not shown</span></p>` : ''}</div>`;
}
function winRegion({ win: w }) {
  if (!w.done.length) {
    return region('pr-win', 'What got done?', '', `Nothing done ${rangeNow().in} yet.`, `<div class="win gut"><div class="lv-none">${empty('peek', '', 'Finish a to-do and it lands here.', { cls: 'win-empty', small: true, actions: walkToday() })}</div>${shelfHTML(w, null)}</div>`);
  }
  const pick = winPick(w), { at, next, left } = w.lv;
  const ans = w.pace != null ? `${/^[AEIOU]/.test(at.name) ? 'An' : 'A'} <b>${esc(at.name)}</b> pace: ${num(w.pace)} a week ${rangeNow().in}.` : `${/^[AEIOU]/.test(at.name) ? 'An' : 'A'} <b>${esc(at.name)}</b> week${next ? `: ${num(left)} more for ${art(next.sticker)} ${esc(next.name)}.` : ', the top of the ladder.'}`;
  const shelf = shelfHTML(w, pick); // first: it settles the unit the key says
  return region('pr-win', 'What got done?', '', ans, `${placesHTML(w)}<div class="win gut">${levelHTML(w)}${shelf}${unitKey()}</div>${badgesHTML(w)}${doneListHTML(w, pick)}`);
}

/** What mattered: the range's done to-dos weighted by how much each mattered (`Impact`, which the automation sets by
 * the person's own rules: signals.mjs, IMPACT), a column a day on the shelf's time axis, high at the foot; under each
 * working day since the record began that it holds meetings for, whether it was focused or scattered (signals.mjs, focusOf). Over five
 * weeks a week's column counts its focused days. Not drawn while the record has neither. */
function focusDay(k) {
  const m = D.met?.find((x) => x.day === k);
  return m ? { day: k, ...focusOf(m, closedAll().filter((x) => x.day === k).reverse().map(byArea)) } : null;
}
const focusDays = (days, start) => days.filter((k) => k >= start).map(focusDay).filter(Boolean);
function impactHelp() {
  const meaning = {
    high: 'Someone could decide, ship, reuse the work or get unstuck.',
    medium: 'It helped a few people or hasn’t landed yet.',
    low: 'Nobody else’s work changed.',
  };
  const rows = IMPACT.filter(([k]) => meaning[k]).map(([k, label, weight]) => {
    const dots = [1,2,3].map(i => `<i${i <= weight ? ` data-imp="${k}"` : ''}></i>`).join('');
    return `<div class="impact-row"><span aria-label="${weight} of 3" role="img">${dots}</span><b>${label}</b><span>${meaning[k]}</span></div>`;
  }).join('');
  return picker('impact', 'How impact is estimated', '<span aria-hidden="true">?</span>', `${rows}<hr><p>Fetch estimates impact from what changed for others. Hours don’t count.</p>`, 'impact-help');
}
function impactRegion({ done, days, start }) {
  // a day before the record began has no done to-dos to count switches from, so it is neither focused nor scattered
  const rated = done.some((x) => x.impact), per = days.map((c) => done.filter((x) => c.days.includes(x.day))), fo = days.map((c) => focusDays(c.days, start)), known = fo.flat();
  if (!rated && !known.length) return '';
  const parts = IMPACT.filter(([k]) => done.some((x) => (x.impact || 'none') === k)), top = Math.max(1, ...per.map((l) => sum(l.map(weightOf)))), unit = days[0]?.week ? 'week' : 'day';
  const focused = known.filter((f) => f.focused).length, high = done.filter((x) => x.impact === 'high').length;
  const fWords = (f) => `${f.focused ? 'Focused' : 'Scattered'}: ${plural(f.meetings, 'meeting')}, ${span(f.free)} free at most, ${f.switches === 1 ? '1 switch' : `${num(f.switches)} switches`} between areas`;
  const col = (c, i) => {
    const l = per[i], by = Object.fromEntries(parts.map(([k]) => [k, l.filter((x) => (x.impact || 'none') === k).length])), f = fo[i];
    const said = c.before ? 'before Fetch kept a record' : `${plural(l.length, 'to-do')} done${rated && l.length ? ` (${parts.filter(([k]) => by[k]).map(([k, n]) => `${num(by[k])} ${n.toLowerCase()}`).join(', ')})` : ''}${c.week ? (f.length ? `; ${num(f.filter((x) => x.focused).length)} of ${plural(f.length, 'day')} focused` : '') : f[0] ? `. ${fWords(f[0])}` : ''}`;
    const mark = c.week ? (f.length ? `<span class="ic-n">${num(f.filter((x) => x.focused).length)}/${num(f.length)}</span>` : '') : f[0] ? `<i class="ic-f" data-focus="${f[0].focused ? 'focused' : 'scattered'}"></i>` : '';
    return `<button type="button" class="ic" style="--i:${i + 1}"${c.now ? ' data-today' : ''}${c.before ? ' data-before' : ''}${markAttrs(!i)} title="${esc(c.title)}: ${esc(said)}"><span class="ic-b" aria-hidden="true">${rated ? parts.filter(([k]) => by[k]).map(([k, , wt]) => `<i data-imp="${k}" style="--v:${(by[k] * wt) / top}"></i>`).join('') : ''}</span><span class="ic-fr" aria-hidden="true">${mark}</span><small>${c.label}</small></button>`;
  };
  const ans = [rated ? `<b>${num(high)} high-impact</b> of ${num(done.length)} done` : '', known.length ? `<b>${num(focused)}</b> of ${plural(known.length, 'working day')} focused` : ''].filter(Boolean).join('; ') + '.';
  const key = `<div class="ic-g">${rated ? `<div class="ic-gk">${parts.map(([k, l]) => `<span class="key"><i data-imp="${k}"></i>${l}</span>`).join('')}</div>` : ''}${known.length ? `<div class="ic-gf"><span class="key"><i class="ic-f" data-focus="focused"></i>Focused</span><span class="key"><i class="ic-f" data-focus="scattered"></i>Scattered</span></div>` : ''}</div>`;
  return region('pr-imp', 'What mattered?', impactHelp(), ans, `<figure class="gut imp">${key}<div class="ic-x"${days.length > 7 ? ' data-dense' : ''}${rated ? '' : ' data-flat'} style="--n:${days.length}" ${ROVE} role="group" aria-label="Done each ${unit}, weighted by impact${known.length ? ', and whether each day was focused' : ''}. Arrow keys move between them.">${beforeHTML(days)}${days.map(col).join('')}</div></figure>`);
}

/** Is the pile shrinking: one chart in two bands on the same columns. Above, the open count at each column's end as a
 * line; under it, what came in (up, it adds to the pile) against what was done (down, it takes away), so the bars say
 * why the line moved. A column pointed at or arrowed to lights through both bands and says its numbers. */
function pileRegion({ open, days, came, done, level, from, before, net, start }) {
  const n = days.length, known = level.slice(from), step = stepFor(Math.max(1, ...known) * 1.1, 2), lift = step * 2, y = (v) => 100 - (v / lift) * 100;
  const d = known.map((v, i) => `${i ? 'L' : 'M'}${(((from + i) / n) * 1000).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const top = Math.max(1, ...days.flatMap((x) => [x.done, x.came])), R = rangeNow(), unit = days[0]?.week ? 'week' : 'day';
  const at = from ? (days[from - 1].week ? addDays(days[from - 1].key, 6) : days[from - 1].key) : null, fromWords = from ? `on ${dm(at)}` : R.ago;
  const verdict = net > 0 ? `<b>${num(net)} heavier</b>` : net < 0 ? `<b class="good">${num(-net)} lighter</b>` : '<b>The same size</b>';
  const ans = `${verdict}: ${plural(came, 'to-do')} came in, ${done.length ? `${num(done.length)} done` : 'nothing done'}.${from ? ` Counted from ${dm(at)}, ${at === start ? 'when Fetch began keeping a record' : `as Fetch began keeping a record on ${dm(start)}`}.` : ''}`;
  const rise = known.length > 1 && known[1] > known[0], fall = known.length > 1 && known[known.length - 2] > known[known.length - 1];
  const col = (x, i) => `<button type="button" class="pc" style="--i:${i + 1}"${x.now ? ' data-today' : ''}${x.before ? ' data-before' : ''}${markAttrs(!i)} title="${esc(x.title)}: ${x.before ? 'before Fetch kept a record' : `${num(level[i + 1])} open at the ${unit}’s end, ${num(x.came)} came in, ${num(x.done)} done`}"><span class="pc-up" aria-hidden="true">${x.came ? `<b>${num(x.came)}</b><i data-part="came" style="--v:${x.came / top}"></i>` : ''}</span><span class="pc-dn" aria-hidden="true">${x.done ? `<i data-part="done" style="--v:${x.done / top}"></i><b>${num(x.done)}</b>` : ''}</span><small>${x.label}</small></button>`;
  return region('pr-pile', 'Is the pile shrinking?', '', ans, `<figure class="pile gut">
<div class="pl-g" aria-hidden="true"><div class="pl-gl"><span class="key"><i data-part="open"></i>Open at the ${unit}’s end</span><span class="pl-tk" style="--y:.5">${num(step)}</span><span class="pl-tk" style="--y:1">${num(lift)}</span></div><div class="pl-gu">${keyOf('came', 'Came in', num(came))}</div><div class="pl-gd">${done.length ? keyOf('done', 'Done', num(done.length)) : ''}</div></div>
<div class="pl-x"${n > 7 ? ' data-dense' : ''} style="--n:${n}" ${ROVE} role="group" aria-label="Open to-dos at the end of each ${unit}, what came in and what was done. Arrow keys move between the ${unit}s.">${beforeHTML(days)}<div class="pl-plot" aria-hidden="true"><i class="pl-grid" style="--y:.5"></i><i class="pl-grid" style="--y:1"></i><svg viewBox="0 0 1000 100" preserveAspectRatio="none"><path class="pl-line" d="${d}"/></svg><i class="pl-dot" style="--x:${from / n};--y:${before / lift}"></i><i class="pl-dot" style="--x:1;--y:${open.length / lift}"></i><span class="pl-v" data-at="start" style="--x:${from / n};--y:${before / lift}"${from ? ' data-left' : rise ? ' data-below' : ''}${open.length > before ? ' data-up' : ''}><b>${num(before)}</b> open ${fromWords}</span><span class="pl-v" data-at="end" style="--y:${open.length / lift}"${fall ? ' data-below' : ''}><b>${num(open.length)}</b> open now</span></div>${days.map(col).join('')}</div></figure>`);
}

/** What is stuck: every open to-do as its status mark, in a column for each day it has been open, new on the left,
 * the whole width so every age fits; past four weeks they share one column. Past a week the columns sit on a quiet band
 * that says how many in place. Under the chart, those open more than a week, oldest first, and the one action: rescue
 * them as a walk. */
function stuckRegion({ open, cols, unknown, old }) {
  const last = cols.length - 1, walkable = old.filter(inWalk), states = PARTS.filter(([k]) => open.some((t) => partOf(t) === k));
  // The shelf's rule at a mark's size: a mark a to-do up to sixteen tall (a mark is 16 px, a sticker 44); past that one
  // mark stands for 2, 5, 10… of a column's to-dos, grouped by state, what is left a whole mark at its share, and the
  // key says so.
  const MARK_ROWS = 16, tall = Math.max(0, unknown.length, ...cols.map((c) => c.items.length)), u = UNITS.find((v) => Math.ceil(tall / v) <= MARK_ROWS) || UNITS[UNITS.length - 1];
  const order = (l) => l.slice().sort((a, b) => PARTS.findIndex(([k]) => k === partOf(a)) - PARTS.findIndex(([k]) => k === partOf(b)));
  const chunks = (l) => { if (u === 1) return l.map((t) => [t]); const o = order(l), out = []; for (let i = 0; i < o.length; i += u) out.push(o.slice(i, i + u)); return out; };
  let first = true;
  const ageSay = (age) => (age == null ? 'age unknown' : age ? `open ${plural(age, 'day')}` : 'new today');
  const dot = (g, age) => {
    const t = g[0], f = first; first = false;
    if (g.length === 1 && u === 1) return `<button type="button" class="dot" data-do="open" data-id="${esc(t.id)}"${markAttrs(f)} title="${esc(t.title)} · ${ageSay(age)}" aria-label="${esc(t.title)}, ${NAME[stateOf(t)].toLowerCase()}, ${ageSay(age)}">${markOf(t)}</button>`;
    const most = PARTS.map(([k]) => [k, g.filter((x) => partOf(x) === k)]).sort((a, b) => b[1].length - a[1].length)[0][1][0];
    return `<button type="button" class="dot" data-do="open" data-id="${esc(most.id)}"${g.length < u ? ` data-rest style="--f:${(g.length / u).toFixed(3)}"` : ''}${markAttrs(f)} title="${plural(g.length, 'to-do')}, ${ageSay(age)}: ${esc(g.slice(0, 3).map((x) => x.title).join(', '))}${g.length > 3 ? ` and ${num(g.length - 3)} more` : ''}" aria-label="${plural(g.length, 'to-do')}, ${ageSay(age)}. Opens ${esc(most.title)}">${markOf(most)}</button>`;
  };
  const ageWords = (c) => (c.more ? `${c.age / 7} weeks or more` : c.age >= 14 && c.age % 7 === 0 ? `${c.age / 7} weeks` : plural(c.age, 'day'));
  const tick = (c) => (c.age === 0 ? 'New' : c.age % 7 === 0 ? `${c.age / 7} week${c.age > 7 ? 's' : ''}${c.more ? '+' : ''}` : c.age === last && last > 8 ? `${c.age} days` : '');
  const ans = old.length ? `Oldest: ${ageWords(cols[last])}. <b>${num(old.length)}</b> open for more than a week.` : open.length ? 'Nothing open for more than a week.' : 'Nothing open.';
  const n = cols.length + (unknown.length ? 1 : 0);
  const chart = `<div class="ages" style="--n:${n};--old:${Math.max(0, last - 7)}" ${ROVE} role="group" aria-label="Open to-dos by how long they have been open. Arrow keys move between them; press one to open it.">${last > 7 ? `<div class="ages-old" aria-hidden="true"><span>More than a week <b>${num(old.length)}</b></span></div>` : ''}${cols.map((c, i) => `<span class="agest" style="--i:${i + 1}">${chunks(c.items).map((g) => dot(g, c.age)).join('')}</span><small style="--i:${i + 1}"${c.age === last && last > 8 && c.age % 7 ? ' data-end' : ''}>${tick(c)}</small>`).join('')}${unknown.length ? `<span class="agest" data-unknown style="--i:${n}">${chunks(unknown).map((g) => dot(g, null)).join('')}</span><small style="--i:${n}">Unknown</small>` : ''}</div>`;
  const key = `<div class="ag-g">${states.map(([k, l]) => keyOf(k, l, num(open.filter((t) => partOf(t) === k).length))).join('')}${u > 1 ? `<span class="unit-key">1 mark = ${num(u)} to-dos</span>` : ''}</div>`;
  const shownOld = S.more.old ? old : old.slice(0, S.phone ? 5 : 10);
  let f2 = true;
  const row = (t) => { const age = daysApart(t.seen, D.today), who = t.state === 'waiting' && t.people.length ? `waits on ${t.people.map((p) => D.people[p]?.name || p).join(', ')}` : '', f = f2; f2 = false; return `<li class="dl-r">${markOf(t)}<div class="dl-b"><button type="button" class="dl-t" data-do="open" data-id="${esc(t.id)}"${markAttrs(f)}>${esc(t.title)}</button></div><span class="dl-m">${[t.area ? `${areaArt(t.area)}<span class="dl-ma" title="${esc(t.area)}">${esc(t.area)}</span>` : '', `<span>open ${plural(age, 'day')}</span>`, who ? `<span class="dl-ma" title="${esc(who)}">${esc(who)}</span>` : ''].filter(Boolean).join('<span aria-hidden="true">·</span>')}</span></li>`; };
  const list = old.length ? `<div class="dl-d gut stuck-l"><div class="dl-h"><p><b>Open more than a week</b> <span class="soft">${num(old.length)}</span></p>${walkable.length ? btn(`Rescue the oldest ${walkable.length}`, 'walkold', '', { variant: 'secondary', size: 's' }) : ''}</div><div><ul class="dl-l" role="list" ${ROVE}>${shownOld.map(row).join('')}</ul>${old.length > shownOld.length ? `<p class="dl-more">${ghost(`Show all ${num(old.length)}`, 'more', { arg: 'old' })}</p>` : ''}</div></div>` : '';
  return region('pr-stuck', 'What is stuck?', '', ans, `<figure class="gut">${key}${chart}</figure>${list}`);
}

/** Where did the work go: one row for each area or type, its name in the label column, done growing left from a centre
 * line and what is still open growing right, split by state, on one scale whose ticks are drawn. The centre sits where
 * the scale puts it, so a short done side keeps the names close to their bars. Nothing done, no done side. A row with
 * something done and nothing open says it is cleared. Each row says its breakdown on hover and focus. */
function mixRegion({ done, open }) {
  const by = S.by === 'type' ? byType : byArea, rows = breakdown(done, open, by, partOf);
  const dMax = Math.max(0, ...rows.map((r) => r.done)), oMax = Math.max(0, ...rows.map((r) => r.open)), units = Math.max(8, dMax + oMax), dU = dMax, oU = units - dMax;
  const step = stepFor(Math.max(dU, oU), 4), seen = new Set(open.map(partOf));
  const toggle = `<ui-toggle-group class="k-toggle-group" id="by" aria-label="Count by" deselectable="false" value="${S.by}">${[['area', 'Area'], ['type', 'Work type']].map(([k, l]) => `<ui-toggle value="${k}"><button type="button"><span class="k-toggle-label" data-label="${l}">${l}</span></button></ui-toggle>`).join('')}</ui-toggle-group>`;
  const clear = (r) => !r.open && r.done && !/^No /.test(r.label);
  const told = (r) => `${r.label}: ${num(r.done)} done; ${clear(r) ? 'nothing left open' : `${num(r.open)} open${r.open ? `: ${PARTS.filter(([k]) => r.parts[k]).map(([k, l]) => `${num(r.parts[k])} ${l.toLowerCase()}`).join(', ')}` : ''}`}`;
  const row = (r, i) => `<button type="button" class="mix-r" data-do="go" data-arg="${S.by}:${esc(r.label)}"${markAttrs(!i)} title="${esc(told(r))}"><span class="mix-l">${S.by === 'area' ? areaArt(r.label) : `<span class="slot">${typeMark(r.label)}</span>`}<span>${esc(r.label)}</span></span><span class="mix-a" aria-hidden="true">${dU ? `<span class="mix-d">${r.done ? `<i data-part="done" style="--v:${r.done / dU}"><b>${num(r.done)}</b></i>` : ''}</span>` : ''}<span class="mix-o">${r.open ? `<span class="mix-s" style="--v:${r.open / oU}">${PARTS.filter(([k]) => r.parts[k]).map(([k]) => `<i data-part="${k}" style="--n:${r.parts[k]}"></i>`).join('')}<b>${num(r.open)}</b></span>` : clear(r) ? `<span class="mix-clear">${art('🧹')}Cleared</span>` : ''}</span></span></button>`;
  const ticks = (u, side) => Array.from({ length: Math.floor(u / step) }, (_, j) => (j + 1) * step).map((v) => `<i style="--x:${v / u}"><b>${num(v)}</b></i>`).join('');
  const axis = `<div class="mix-x gut" aria-hidden="true"><span></span><span class="mix-a">${dU ? `<span class="mix-d">${ticks(dU, 'd')}</span>` : ''}<span class="mix-o">${ticks(oU, 'o')}</span></span></div>`;
  const key = `<p class="keyrow small mix-k">${dU ? keyOf('done', capFirst(rangeNow().done)) : ''}${PARTS.filter(([k]) => seen.has(k)).map(([k, l]) => keyOf(k, l)).join('')}</p>`;
  const topDone = rows.filter((r) => r.done).sort((a, b) => b.done - a.done)[0], topOpen = rows.filter((r) => r.open).sort((a, b) => b.open - a.open)[0];
  const ans = rows.length ? [topDone ? `Most done in <b>${esc(topDone.label)}</b> (${num(topDone.done)})` : `Nothing done ${rangeNow().in}`, topOpen ? `most still open in <b>${esc(topOpen.label)}</b> (${num(topOpen.open)})` : 'nothing still open'].join('; ') + '.' : `Nothing came in or was done ${rangeNow().in}.`;
  return region('pr-mix', 'Where did the work go?', toggle, ans, rows.length ? `${key}<div class="mix"${oMax >= 1000 ? ' data-large' : ''} style="--d:${dU};--o:${oU};--step:${step}" ${ROVE} role="group" aria-label="Done and still open by ${S.by}. Arrow keys move between them; press one to see it in Work.">${rows.map((r, i) => `<div class="gut mix-w">${row(r, i)}</div>`).join('')}${axis}</div>` : '');
}

/** Signals, on the page: who sets the agenda, where work comes in, how fast it closes, each counted over the range and
 * each its own question, side by side on a wide screen. */
function signalsRegion({ cameIn, done }) {
  const own = cameIn.filter((x) => x.origin === 'self-started').length, asked = cameIn.length - own;
  const src = breakdown([], cameIn, (x) => x.source || 'other'), srcTop = Math.max(1, ...src.map((r) => r.open));
  const leads = done.map(waited).filter((x) => x != null), mid = median(leads), slow = Math.max(0, ...leads), span = Math.max(7, slow);
  const at = new Map(); for (const v of leads) at.set(v, (at.get(v) || 0) + 1);
  const sig = (h, ans, body) => { const id = `sig-${h.split(' ')[0].toLowerCase()}`, fold = S.phone && !!ans; return `<section class="sig" aria-label="${h}"${fold ? ' data-fold' : ''}><h3>${fold ? prFold(id, h) : h}</h3><p class="ans">${ans}</p>${!fold || prOpen(id) ? body : ''}</section>`; };
  const R = rangeNow(), none = `<p class="soft">Nothing came in ${R.in}.</p>`;
  const agenda = cameIn.length ? sig('Who sets the agenda?', `<b>${num(asked)}</b> of ${num(cameIn.length)} asked of you.`, `<div class="split" ${ROVE} role="group" aria-label="Asked of you and started by you">${[['asked', 'Asked of you', asked], ['own', 'You started', own]].filter(([, , v]) => v).map(([k, l, v], i) => `<span class="split-p" data-part="${k}" style="--v:${v}"${markAttrs(!i)} title="${l}: ${num(v)} of ${num(cameIn.length)}"><b>${num(v)}</b></span>`).join('')}</div><p class="keyrow small">${keyOf('asked', 'Asked of you')}${keyOf('own', 'You started')}</p>`) : sig('Who sets the agenda?', '', none);
  const where = src.length ? sig('Where does it come in?', `Most from <b>${esc(SOURCE[src[0].label]?.[0] || 'elsewhere')}</b>: ${num(src[0].open)} of ${num(cameIn.length)}.`, `<div class="srcs" ${ROVE} role="group" aria-label="Where it comes in">${src.sort((a, b) => b.open - a.open).map((r, i) => `<div class="src"${markAttrs(!i)} title="${esc(SOURCE[r.label]?.[0] || 'Elsewhere')}: ${plural(r.open, 'to-do')} came in"><span class="src-m">${SOURCE[r.label] ? placeMark(r.label) : icon('inbox')}</span><span class="src-l">${esc(SOURCE[r.label]?.[0] || 'Elsewhere')}</span><span class="src-t" aria-hidden="true"><i style="--v:${r.open / srcTop}"></i><b>${num(r.open)}</b></span></div>`).join('')}</div>`) : sig('Where does it come in?', '', none);
  // a dot a to-do up to twelve in a column; past that every column is a bar with its number, on one scale
  const m = Math.max(1, ...at.values()), bars = m > SHELF.rows;
  const strip = `<div class="fast"${bars ? ' data-bars' : ''} style="--span:${span};--m:${bars ? SHELF.rows : m}" ${ROVE} role="group" aria-label="Days from coming in to done, ${bars ? 'a bar for each day it took' : 'one dot a to-do'}">${[...at].sort((a, b) => a[0] - b[0]).map(([v, c], i) => `<span class="fast-c" style="--x:${v / span}${bars ? `;--v:${c / m}` : ''}"${markAttrs(!i)} title="${plural(c, 'to-do')} done ${v ? `after ${plural(v, 'day')}` : 'the day it came in'}">${bars ? `<i></i><b>${num(c)}</b>` : '<i></i>'.repeat(c)}</span>`).join('')}<span class="fast-mid" style="--x:${mid / span}" aria-hidden="true"><b>Half within ${mid < 1 ? 'a day' : plural(Math.round(mid), 'day')}</b></span><span class="fast-ax" aria-hidden="true"><span>Same day</span><span>${plural(span, 'day')}</span></span></div>`;
  const fast = mid == null ? sig('How fast do things close?', 'Nothing closed has a first day yet.', '') : sig('How fast do things close?', `Half closed <b>${mid < 1 ? 'the day they came in' : `within ${plural(Math.round(mid), 'day')}`}</b>; the slowest took ${plural(slow, 'day')}.`, strip);
  return `<section class="pr pr-sigs" id="pr-sigs" aria-label="Signals">${agenda}${where}${fast}</section>`;
}

/** The head of the page: the range in four facts, each a link to the section that answers it. The level rides in it as
 * its sticker. */
function headSay(P) {
  const w = P.win, n = P.done.length, link = (id, words) => `<a href="#${id}">${words}</a>`;
  const pile = P.net > 0 ? `the pile is ${link('pr-pile', `${num(P.net)} heavier`)}` : P.net < 0 ? `the pile is ${link('pr-pile', `<span class="good">${num(-P.net)} lighter</span>`)}` : `the pile is ${link('pr-pile', 'the same size')}`;
  const stuck = P.old.length ? `${link('pr-stuck', `${num(P.old.length)} stuck`)} for more than a week` : 'nothing stuck for more than a week';
  return `<p class="head-say">${link('pr-win', `${num(n)} done`)}${w.lv.at ? ` <span class="head-lv" title="${esc(w.lv.at.name)} ${w.pace != null ? 'pace' : 'week'}">${art(w.lv.at.sticker)}</span>` : ''}, ${link('pr-pile', `${num(P.came)} came in`)}, ${pile}, and ${stuck}.</p>`;
}

/** The empty places' one action: walk through what is on today, when anything is. */
const walkToday = () => { const n = todayLeft().length; return n ? btn(`Walk through today’s ${num(n)}`, 'today', '', { variant: 'secondary', size: 's' }) : ''; };
/** Before the record has a single day: one place for the whole page, no charts of nothing and no counts from before. */
const firstDay = () => `<div class="pr-first">${empty('peek', 'Fetch starts counting today', 'Finish a to-do and it lands here as a sticker.', { cls: 'win-empty', small: true, actions: walkToday() })}</div>`;
function renderProgress() {
  const P = progress(); regionsDrawn = 0;
  // The first import is the starting pile. Show the first stickers as soon as something is done,
  // but leave day-to-day comparisons until there is an earlier day to compare with.
  const ranges = `<div class="range-list" data-rove role="group" aria-label="Range">${rangeChoices()}</div>`;
  const dates = period(WEEK);
  const pick = picker('ranges', `${rangeNow().label}, ${dates}`, `<span><strong>${rangeNow().label}</strong><span class="soft range">${dates}</span></span>${caret}`, ranges, 'period');
  const head = viewHead('Track progress', pick);
  if (!P.start || (P.opening && !P.done.length)) return `${head}<div class="k-card sheet prog" data-pane="progress">${firstDay()}</div>`;
  return `${head}
<div class="k-card sheet prog" data-pane="progress">${P.opening ? winRegion(P) + impactRegion(P) : headSay(P) + winRegion(P) + impactRegion(P) + pileRegion(P) + stuckRegion(P) + mixRegion(P) + signalsRegion(P)}</div>`;
}
/* The view's one moment, after it is drawn: a sticker lands only the first time it is seen, ever (the stickers seen
   and each range's level are kept with the person's settings, `winSeen`), so opening the page again moves nothing.
   The very first look lands them all, day by day, each dropped a little from above and turned a few degrees more,
   settling where it sticks; later only a to-do done since lands. A level of Bronze or more that is new since the last
   look pops the medal and throws a few stickers, the pop starting as the last sticker settles, so it answers the
   landing. One thing at a time: nothing else on the page moves, and nothing moves out of sight (a shelf scrolled away
   is not replayed). All of it runs once and ends; reduced motion and the None profile skip it (duration() is 0), and
   the view is complete without it. */
let winSeen = null, winLevel = null;
/** The stickers seen and each range's level at the last look, as kept: null before the first look ever. */
function keptWin() { if (winSeen) return; const k = SRC.pref('winSeen'); winSeen = k ? new Set(k.keys || []) : null; winLevel = { ...(k?.levels || {}) }; }
const LAND = 22, LAND_MAX = 240, OVERLAP = 80; // between two stickers landing, the most the landing waits for the last, and how far the medal's pop starts before the last settles
let sessionPeeked = false;
/** The shelf is drawn for a column width; once it is on the page its real width is known, and if that changes how it
 * holds its stickers (two abreast or not), it is drawn again before anything lands. */
function refitShelf() {
  const el = document.querySelector('.shelf'); if (!el || !el.clientWidth) return;
  const w = progress().win, n = (w.cols || COLS).length, colW = el.clientWidth / n, top = Math.max(1, ...(w.cols || COLS).map((c) => w.done.filter((x) => c.days.includes(x.day)).length));
  const was = shelfFit(top, shelfColW || guessColW(n)), now = shelfFit(top, colW); shelfColW = colW;
  if (was.u === now.u && was.k === now.k) return;
  const pick = winPick(w), win = el.parentElement; el.outerHTML = shelfHTML(w, pick, colW);
  win.querySelector('.unit-key')?.remove(); win.insertAdjacentHTML('beforeend', unitKey());
}
addEventListener('resize', () => { if (S.view === 'progress' && D && document.querySelector('.shelf')) refitShelf(); });
function afterProgress() {
  refitShelf();
  keptWin();
  const P = progress(), w = P.win, first = !winSeen, ms = duration('large'), stk = [...document.querySelectorAll('.shelf .stk[data-keys]')];
  // New means a to-do done since the last look, never one a wider range brings into view: every look counts every done
  // to-do the record has as seen; a level counts as gained against the same range's level at its last look (a range
  // looked at for the first time has nothing to gain against), or on the first look ever.
  const fresh = first ? stk : stk.filter((el) => el.dataset.keys.split(' ').some((k) => !winSeen.has(k))), rung = w.lv.at ? LEVELS.indexOf(w.lv.at) + 1 : 0, up = rung >= 2 && (first || (S.range in winLevel && rung > winLevel[S.range]));
  const record = P.record.map((x) => x.key), peek = !w.done.length && !sessionPeeked;
  if (P.start && (first || record.some((k) => !winSeen.has(k)) || winLevel[S.range] !== rung)) { winSeen = new Set(record); winLevel[S.range] = rung; SRC.setPref('winSeen', { keys: record, levels: winLevel }); }
  // Nothing done in the range: the pup beside the empty shelf peeks up once a sitting, the navigation pup's move.
  // (held hidden through its delay, `fill: 'backwards'`, so it never shows its end state first)
  if (peek) { sessionPeeked = true; const el = document.querySelector('.win-empty .k-empty-pup .pup'); if (!keyed() && ms && el) el.animate([{ translate: '0 75%', clipPath: 'inset(0 0 75% 0)' }, { translate: '0 0', clipPath: 'inset(0 0 0 0)' }], { duration: ms * 2, easing: easing('large'), delay: 150, fill: 'backwards' }); return; }
  const shelf = document.querySelector('.shelf'), view = $('view').getBoundingClientRect(), box = shelf?.getBoundingClientRect();
  if (keyed() || !ms || !box || box.bottom < view.top || box.top > view.bottom) return;
  fresh.forEach((el, i) => el.animate([{ opacity: 0.7, transform: 'translateY(-6px) scale(1.06) rotate(-5deg)' }, { opacity: 1, transform: 'none' }], { duration: ms, easing: easing('large'), delay: Math.min(i * LAND, LAND_MAX), fill: 'backwards' }));
  const down = fresh.length ? Math.min(fresh.length - 1, LAND_MAX / LAND) * LAND + ms - OVERLAP : 0;
  if (up) burst(w, down);
}
/** A press on the win changes the page in place: what is lit and pressed, and the list under it, drawn again. Nothing
 * else is redrawn, so the fades page.css gives the stickers, badges and tools run (150 ms on the kit's ease); a press
 * from the keyboard is instant. False when the win is not on the page. */
function pressWin(keyed) {
  const prog = document.querySelector('.prog'), shelf = prog?.querySelector('.shelf'), dl = prog?.querySelector('#pr-win .dl');
  if (!shelf || !dl) return false;
  // A filter owns opacity immediately, even during the first landing.
  for (const el of prog.querySelectorAll('.stk,.medal,.confetti')) {
    for (const a of el.getAnimations()) if (a.constructor === Animation) a.finish();
  }
  const w = progress().win, pick = winPick(w), lit = pick ? new Set(pick.items.map((x) => x.key)) : null;
  prog.toggleAttribute('data-instant', keyed);
  for (const el of prog.querySelectorAll('#pr-win [data-do="win"]')) if (!dl.contains(el)) el.setAttribute('aria-pressed', String(S.win === el.dataset.arg));
  shelf.toggleAttribute('data-pick', !!pick);
  for (const el of shelf.querySelectorAll('.stk[data-keys]')) el.toggleAttribute('data-in', !!lit && el.dataset.keys.split(' ').some((k) => lit.has(k)));
  dl.outerHTML = doneListHTML(w, pick);
  if (keyed) { void prog.offsetWidth; prog.removeAttribute('data-instant'); }
  if (tipFor && !tipFor.isConnected) hideTip();
  return true;
}
/** The medal pops and throws a few of the week's stickers, which fall away and are gone. */
function burst(w, delay) {
  const medal = document.querySelector('.medal'), box = medal?.closest('.lv'); if (!medal || !box) return;
  const ms = duration('large');
  medal.animate([{ transform: 'none' }, { transform: 'scale(1.18) rotate(10deg)' }, { transform: 'scale(.97) rotate(-4deg)' }, { transform: 'none' }], { duration: ms * 2, easing: easing('large'), delay });
  const at = medal.getBoundingClientRect(), from = box.getBoundingClientRect(), x = at.left - from.left + at.width / 2, y = at.top - from.top + at.height / 2;
  const pool = [art(w.lv.at.sticker), ...w.badges.map((b) => art(b.sticker)), ...w.done.slice(0, 4).map(stickerOf)];
  for (let i = 0; i < 8; i++) {
    const s = document.createElement('span'); s.className = 'confetti'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = pool[i % pool.length];
    s.style.left = `${x}px`; s.style.top = `${y}px`; box.append(s);
    const a = -Math.PI / 2 + 0.5 + (i - 3.5) * 0.28, r = 64 + (i % 3) * 26, dx = Math.cos(a) * r, dy = Math.sin(a) * r, spin = (i % 2 ? 1 : -1) * (30 + i * 10);
    s.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(.6)' }, { opacity: 1, transform: `translate(calc(-50% + ${dx * 0.7}px), calc(-50% + ${dy * 0.7}px)) scale(1) rotate(${spin / 2}deg)`, offset: 0.4 }, { opacity: 0, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 32}px)) scale(.9) rotate(${spin}deg)` }], { duration: ms * 3, easing: easing('large'), delay: delay + i * 20, fill: 'backwards' }).finished.then(() => s.remove(), () => s.remove());
  }
}
/** Inside a chart a keyboard enters once (ROVE), the arrow keys move between its marks, Home and End to its ends. */
document.addEventListener('keydown', (e) => {
  const g = e.target.closest?.(`[${ROVE}]`), keys = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
  if (!g || !(e.key in keys || e.key === 'Home' || e.key === 'End') || e.metaKey || e.ctrlKey || e.altKey) return;
  const all = [...g.querySelectorAll('[data-mark]')].filter((el) => !el.disabled && el.closest(`[${ROVE}]`) === g), i = all.indexOf(e.target.closest('[data-mark]'));
  if (i < 0) return;
  e.preventDefault();
  const flip = e.key.startsWith('Arrow') && ['ArrowLeft', 'ArrowRight'].includes(e.key) ? rtl() : 1, to = all[e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : Math.max(0, Math.min(all.length - 1, i + keys[e.key] * flip))];
  for (const el of all) el.tabIndex = el === to ? 0 : -1;
  to.focus();
});

/* ---------- what the pup brings: what the automation fetched since the person last looked ---------- */
/* The record's rows carry when they were written (shape.mjs, `fx` and a closed one's `at`): a to-do that came in, one
   with new activity, one the automation closed. They are counted from the last time the person looked (the source's
   `looked`). Before any look it is what the last run brought: counted from the run before it (the page's data, `run.prev`),
   or from the source's `since` (the page's first open, a day back) when that is later or the record has one run: `since`
   never moves, so alone it would count the whole record as new. While something is newer than that look, the pup holds its
   ball, and Work carries the same ball beside its title as a sticker with the count: the ball is the sticker.
   Pressing it is looking: Work sorts into what happened (new, with news, done for you), the pup lets the ball go
   and is glad for a moment, and the look is remembered. The count stays for the sitting, since it is still what that
   look found, until a run brings more. The phone pup opens the list summary. */
const FETCHED = [['new', 'New'], ['news', 'With news'], ['done', 'Done for you']];
const later = (iso, ref) => !!iso && !!ref && Date.parse(iso) > Date.parse(ref);
const looked = () => { const at = SRC.pref('looked'); if (at) return at; const since = SRC.pref('since') || null, prev = D?.run?.prev; return since && later(prev, since) ? prev : since; };
function fetched() {
  const at = looked(), from = S.took ? S.fromKept : at, out = { new: [], news: [], done: [], ball: false, n: 0 };
  if (!D || !from) return out;
  // With only today's first run, there was no previous delivery to compare against.
  if (!D.run?.prev && !SRC.pref('looked') && openingDay(recordStart())) return out;
  for (const t of DB.items) {
    if (!live(t) || !t.fx) continue;
    const k = later(t.fx.came, from) ? 'new' : later(t.fx.news, from) ? 'news' : '';
    if (k) { out[k].push(t); out.ball ||= later(k === 'new' ? t.fx.came : t.fx.news, at); }
  }
  for (const [i, x] of D.closed.entries()) if (later(x.at, from)) { out.done.push({ key: x.id || `c${i}`, ...x }); out.ball ||= later(x.at, at); }
  out.n = out.new.length + out.news.length + out.done.length;
  return out;
}
/** The pup's ball as a sticker's mark, drawn from the same part the pup holds. */
const BALL_MARK = '<span class="fetch-ball" aria-hidden="true"><svg class="pup" viewBox="12.2 17.8 7.8 7.8" focusable="false"><use href="#p-ball"/></svg></span>';
function fetchedButton(f) {
  if (!f.n) return '';
  const on = !!S.fetched, kind = FETCHED.find(([k]) => k === S.fetched);
  const n = kind ? f[S.fetched].length : f.n, word = kind ? kind[1].toLowerCase() : 'fetched';
  const label = on ? 'Clear fetched filter' : `${num(f.new.length)} new · ${num(f.news.length)} with news · ${num(f.done.length)} done for you`;
  return `<button type="button" class="k-button" data-variant="ghost" data-size="s" data-do="fetched" title="${label}" aria-label="${num(n)} ${word}${on ? ', clear fetched filter' : ''}" aria-pressed="${on}">${BALL_MARK}<span>${num(n)}<span class="fetch-word"> ${word}</span></span>${on ? icon('xmark') : ''}</button>`;
}
/** Where each kind of what was fetched came from, by tool: a new to-do by the tool it came in from, news by the tool of
 * its latest activity, a closing by the tool the automation closed it in. Most first: [logo or '', count]. */
function toolsOf(f, k) {
  const m = new Map();
  for (const x of f[k]) { const t = (k === 'new' ? x.fx?.entry : k === 'news' ? x.fx?.tool : x.tool) || ''; m.set(t, (m.get(t) || 0) + 1); }
  return [...m].sort((a, b) => b[1] - a[1] || (a[0] ? 0 : 1) - (b[0] ? 0 : 1));
}
const toolName = (t) => (t ? logoLabel(t) : 'Other');
/** The delivery, in the side beside the list (sideMoment): how many were fetched, three chips that show each kind in
 * the list (pressed again, the list is as it was), each chip's tools in its tooltip, and the one urgent to-do among
 * them, as a line that opens it. Nothing else. */
function fetchedSide(f) {
  const WORD = { new: 'new', news: 'with news', done: 'done for you' };
  const chips = FETCHED.filter(([k]) => f[k].length).map(([k]) => {
    const by = toolsOf(f, k), words = by.map(([t, n]) => `${toolName(t)} ${num(n)}`).join(', ');
    const art = `<span class="tip-tools">${by.map(([t, n]) => `<span>${toolOr(t)}${num(n)}</span>`).join('')}</span>`;
    return `<button type="button" class="k-chip" data-do="deliverykind" data-arg="${k}" aria-pressed="${S.fetched === k}" title="${esc(words)}" data-tip-html="${esc(art)}">${num(f[k].length)} ${WORD[k]}</button>`;
  }).join('');
  const from = S.took ? S.fromKept : looked();
  const stamp = from ? `Since ${dayShort(dayKey(from))}, ${new Date(from).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : '';
  const subtitle = S.fetched === true ? `${num(f.new.length + f.news.length)} open and ${num(f.done.length)} already done` : esc(f[S.fetched][0]?.title || '');
  const urgent = scope(f).find((t) => t.fx?.urgent);
  return `<div class="k-empty-body fetched-side"><p class="k-empty-title">${S.fetched === true ? num(f.n) + ' fetched' : num(f[S.fetched].length) + ' ' + WORD[S.fetched]}</p><p class="k-empty-text">${subtitle}</p><div class="fetched-k" role="group" aria-label="Show in the list">${chips}</div><small>${stamp}</small>${urgent ? `<button type="button" class="urgent-l" data-do="show" data-id="${esc(urgent.id)}"${urgent.fx.reason ? ` title="${esc(urgent.fx.reason)}"` : ''}>${icon('flag')}<b>Urgent</b><span>${esc(urgent.title)}</span>${icon('chevron-right')}</button>` : ''}</div>`;
}
/** The corner's pup glad for a moment (a to-do done with no big pup in view to answer). */
function gladFor(ms) { if (S.mood === 'happy') return; S.mood = 'happy'; renderNav(); clearTimeout(gladTimer); gladTimer = setTimeout(() => { S.mood = ''; renderNav(); }, ms); }
// Record a look at the press, even if another press immediately replaces the navigation.
let gladTimer = 0;
function takeBall() {
  if (!fetched().ball) return;
  S.fromKept = looked(); S.took = true; SRC.setPref('looked', new Date().toISOString());
  gladFor(1500);
}

/* ---------- the side navigation, and the page ---------- */
/** A view's glyph: the brand's regular weight, and its fill while the view is open. Literal names, so pack() embeds them. */
const VIEW_ICON = { work: [icon('layer-group'), icon('layer-group-fill')], calendar: [icon('calendar-week'), icon('calendar-week-fill')], progress: [icon('chart-simple'), icon('chart-simple-fill')] };
/** A view in the navigation. Shut to its icons, each says its name in a tooltip to the right. */
function navItem(v, label, cur, n, badge = 0) {
  const tab = S.phone ? ` role="tab" id="tab-${v}" aria-controls="view" aria-selected="${cur}" tabindex="${cur ? 0 : -1}" aria-label="${esc(label)}${badge ? ', ' + num(badge) + ' fetched' : ''}"` : '';
  const count = badge ? `<span aria-hidden="true" class="tray-count pup pup-fixed">${num(badge)}</span>` : '';
  const ink = S.phone && cur ? '<span aria-hidden="true" class="tray-ink"></span>' : '';
  return `<button type="button" class="nav-i"${tab} data-do="view" data-arg="${esc(v)}"${cur ? ' aria-current="page"' : ''}${S.phone ? '' : ` aria-label="${esc(label)}"`}>${ink}${VIEW_ICON[v][cur ? 1 : 0]}<span class="nav-l${S.phone && !cur ? ' k-sr' : ''}">${esc(label)}</span>${count}${n != null ? `<span class="soft">${num(n)}</span>` : ''}</button>`;
}
const navToggle = () => `<button type="button" class="nav-i nav-t" data-do="nav" aria-pressed="${!S.navShut}" aria-label="Pin sidebar" title="${S.navShut ? 'Pin' : 'Unpin'} sidebar  [">${icon('sidebar')}<span class="nav-l">${S.navShut ? 'Pin' : 'Unpin'} sidebar</span></button>`;
const rail = $('nav'), shell = rail.parentElement;
// A modal owns its controls. Keep a single set of tab ids, in the frontmost phone view.
const searchDialog = $('cmdk').querySelector('.k-dialog');
function placeTray() {
  const host = S.phone && (searchDialog.hidden ? $('view').querySelector('.walk') : searchDialog);
  if (host && rail.parentElement !== host) host.append(rail);
  else if (!host && rail.parentElement !== shell) shell.prepend(rail);
}
new MutationObserver(placeTray).observe(searchDialog, { attributes: true, attributeFilter: ['hidden'] });

// Sample the painted pill and icons before replacing the tabs. A second tap starts where they are now.
let lastTabs;
function drawTray(tabs) {
  const current = rail.querySelector('[aria-selected=true]');
  // Taking the ball redraws the navigation twice. Leave an unchanged tray mid-slide.
  if (current && tabs === lastTabs) return;
  lastTabs = tabs;
  const switching = current && current.dataset.arg !== S.view;
  const ms = current && !S.chunk && !keyed() ? duration() : 0;
  const moving = '.tray-ink, .views .ico, .tray-count';
  const key = el => el.matches('.ico') ? el.parentElement.dataset.arg : el.className;
  const before = ms && new Map([...rail.querySelectorAll(moving)].map(el => [key(el), el.getBoundingClientRect()]));
  rail.innerHTML = `<div class="tray">
    <div class="views k-material-float" role="tablist" aria-label="Views">${tabs}</div>
    <button type="button" class="tray-search k-material-float" data-do="search" aria-label="Search" aria-haspopup="dialog">${icon('magnifying-glass')}</button>
  </div>`;
  if (!ms) return;
  const timing = { duration: ms, easing: easing() };
  for (const el of rail.querySelectorAll(moving)) {
    const start = before.get(key(el)), end = el.getBoundingClientRect();
    if (!start?.width || !end.width) {
      if (el.matches('.tray-count')) el.animate([{ opacity: 0 }, { opacity: 1 }], timing);
      continue;
    }
    const dx = start.x - end.x + (start.width - end.width) / 2, dy = start.y - end.y;
    if (!dx && !dy && start.width === end.width) continue;
    el.animate([{ transform: `translate(${dx}px,${dy}px) scaleX(${start.width / end.width})` }, { transform: 'none' }], timing);
  }
  // Let the moving glyph clear the label before revealing its name.
  if (switching) rail.querySelector('[aria-selected=true] .nav-l')?.animate([{ opacity: 0 }, { opacity: 1 }],
    { ...timing, delay: ms / 3, duration: ms * 2 / 3, fill: 'backwards' });
}
// Peek overlays the view. Only an explicit pin changes the grid or writes a preference.
const peek = on => rail.toggleAttribute('data-peek', on && S.navShut && !S.phone);
rail.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') peek(true); });
rail.addEventListener('pointerleave', () => { if (!keyed() || !rail.contains(document.activeElement)) peek(false); });
rail.addEventListener('focusin', () => { if (keyed()) peek(true); });
rail.addEventListener('focusout', e => { if (!rail.contains(e.relatedTarget)) peek(false); });
/* The page's mark, where a logo would sit: Fetch's pup alone, from the same parts as every other (PUP, above). Pressed,
   it falls asleep: it is the light and dark switch, awake by day. */
/* The switch stays put as the record arrives. */
// Keep the ball separate for its arrival bounce. Only the empty-mouthed pup rises behind the ledge.
function skyArt(ball, mood) {
  const mark = (key, face) => `<svg class="pup ${key}" viewBox="0 0 32 32" aria-hidden="true" focusable="false">${face}</svg>`;
  if (ball) {
    const holding = eyes => `<g class="tilt"><use href="#p-carry"/>${eyes}<g class="ball"><use href="#p-ball" transform="translate(0 1.25)"/></g><use href="#p-grip"/></g>`;
    return mark('sun', holding('<use href="#p-eyes"/>')) + mark('moon', holding('<use href="#p-shut"/><use href="#p-zzz"/>'));
  }
  const peek = face => `<g clip-path="url(#c-above)"><g class="tilt"><g class="rise"><use href="#p-peek-${face}"/></g></g></g><use href="#p-ledge"/>`;
  return mark('sun', peek(mood === 'happy' ? 'glad' : 'awake')) + mark('moon', peek('asleep'));
}
let firstPeek;
const sky = (dark, ball = false) => `<button type="button" class="sky" role="switch" aria-checked="${dark}" aria-label="Dark mode" title="Light or dark" data-do="theme"${ball ? ' data-ball' : ''}>${skyArt(ball, S.mood)}</button>`;
/* The sidebar folds to icons. On a phone the three views become bottom tabs. */
function renderNav() {
  const delivery = fetched(), ball = delivery.ball, count = D ? { work: DB.items.filter(live).length } : {};
  if (S.phone || !S.navShut) peek(false);
  const cur = (v) => (S.chunk ? S.chunk.back === v : S.view === v);
  $('nav').dataset.tipSide = 'right';
  const fresh = S.phone && ball ? delivery.n : 0;
  const tabs = VIEWS.map(([v, label]) => navItem(v, label, cur(v), count[v], v === 'work' ? fresh : 0)).join('');
  if (S.phone) {
    $('view').setAttribute('role', 'tabpanel');
    $('view').setAttribute('aria-labelledby', 'tab-' + (S.chunk?.back || S.view));
    drawTray(tabs);
    return;
  }
  $('view').removeAttribute('role');
  $('view').removeAttribute('aria-labelledby');
  $('nav').innerHTML = `<div class="brand">${sky(isDark(), ball)}</div>
<div class="nav-g find"><button type="button" class="nav-i search-f" data-do="search" aria-label="Search, Command K" aria-haspopup="dialog">${icon('magnifying-glass')}<span class="nav-l">Search</span><kbd>⌘K</kbd></button></div>
<div class="nav-g views">${tabs}</div><span class="grow"></span><div class="nav-g foot">${navToggle()}</div>`;
  // Loading and the first result can redraw navigation in the same half second.
  firstPeek ??= performance.now();
  const elapsed = performance.now() - firstPeek;
  if (elapsed < 520 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (const part of $('nav').querySelectorAll('.sky .rise')) {
      const frames = [{ translate: '0 20px' }, { translate: '0 -1px', offset: .78 }, { translate: '0 0' }];
      part.animate(frames, { duration: 520, delay: -elapsed, easing: 'ease-out' });
    }
  }
  // a run that lands while the page is open: the new ball bounces once
  if (S.bounce) { S.bounce = false; const ms = duration('large') * 2; if (ms) $('nav').querySelector(`.sky svg.${isDark() ? 'moon' : 'sun'} .ball`)?.animate([{ translate: '0 -7px' }, { translate: '0 0' }, { translate: '0 -2.5px' }, { translate: '0 0' }], { duration: ms, easing: easing('large') }); }
}
$('nav').addEventListener('keydown', e => {
  const tab = e.target.closest('[role=tab]');
  if (!tab || e.altKey || e.ctrlKey || e.metaKey) return;
  const tabs = [...tab.parentElement.children], index = tabs.indexOf(tab);
  const next = { Home: 0, End: tabs.length - 1, ArrowLeft: index - rtl(), ArrowRight: index + rtl() }[e.key];
  if (next == null) return;
  e.preventDefault();
  tabs[(next + tabs.length) % tabs.length].click();
  $('nav').querySelector('[aria-selected=true]')?.focus();
});
/* Light or dark. The switch itself shows the change. */
const SYSTEM_DARK = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => (document.documentElement.dataset.theme || (SYSTEM_DARK.matches ? 'dark' : 'light')) === 'dark';
/** The theme the person chose, from the source (app/record/index.mjs); a choice that arrives later (the live page reads it from
 * the artifact's own database) is applied when it comes. */
function keptRange() { const r = String(SRC.pref('range') || ''); if (RANGES[r] && r !== S.range) { S.range = r; if (D) setRange(); } }
function keptTheme() { const kept = SRC.pref('theme'); if (kept === 'dark' || kept === 'light') document.documentElement.dataset.theme = kept; }
keptTheme(); keptRange();
function switchTheme() {
  const next = isDark() ? 'light' : 'dark';
  root.dataset.theme = next;
  $('nav').querySelector('.sky')?.setAttribute('aria-checked', String(next === 'dark'));
  SRC.setPref('theme', next); if (S.phone) render();
}
/* The key: what every mark on the page means, and the keys that drive it, behind one quiet button in the footer (and
   the ? key). Drawn with the same functions the page draws with, so the key cannot show a mark the page does not. */
const BOX_KEY = [['todo', 'Not started. Tick it to mark it done'], ['flight', 'In flight: you or an agent started it'], ['waiting', 'Waiting on someone else'], ['maybe', 'Maybe yours, not confirmed'], ['snz', 'Snoozed until the day you chose'], ['done', 'Done'], ['gone', 'Not mine']];
function keyHTML() {
  const line = (sign, words) => `<div class="key-l"><span class="key-s">${sign}</span><span>${words}</span></div>`;
  const keys = [['J', 'Next to-do'], ['K', 'Previous to-do'], ['↵', 'Open, or do the main thing'], ['S', 'Snooze'], ['esc', 'Close, or leave the walk'], ['1 2 3', VIEWS.map((v) => v[1]).join(', ')], ['[', 'Hide or show the navigation'], ['⌘K', 'Search'], ['⌘Z', 'Undo'], ['?', 'This key']];
  return `<div class="key-h"><h2>Key</h2><ui-popover-close><button type="button" class="k-button" data-variant="ghost" data-size="s" data-icon aria-label="Close the key" title="Close the key">${icon('xmark')}</button></ui-popover-close></div><div class="key-c">
<section><h3>A to-do’s box</h3>${BOX_KEY.map(([st, words]) => line(mark(st), words)).join('')}</section>
<section><h3>On a row</h3>${line(`<span class="row-due">${icon('sun-bright')}Today</span>`, 'On today: prepared for today, or planned into it')}${line(`<span class="row-due">${icon('flag')}Due today</span>`, 'Due today')}${line(`<span class="row-due" data-over>${icon('flag')}Late</span>`, 'Past its due day. Red is only ever this')}${line(priMark('high'), 'High priority. Other levels show only in a to-do’s details')}${line('<i class="unread"></i>', 'New activity since you opened it; its title is bold')}${line(`<span class="kb">2${icon('chevron-down')}</span>`, 'Related work. Press to see it under the to-do')}</section>
<section><h3>Stickers: what is ready</h3>${Object.keys(RS).map((k) => line(`<span class="row-k">${readyArt(k)}</span>`, RS[k])).join('')}</section>
<section><h3>Keys</h3>${keys.map(([k, words]) => line(`<kbd>${k}</kbd>`, words)).join('')}</section></div>${S.phone ? '' : `<p class="key-f">${ghost('Every mark', 'view', { arg: 'sets' })}${ghost('See every part in every state', 'view', { arg: 'parts' })}</p>`}`;
}
/* The key is UI SDK's Popover, drawn in place (`inline`: page.css keeps it in the corner over the footer), with its
   trigger in the footer (render). UI SDK moves focus into it and puts it away on Escape, a press outside, its close
   button or the ? key. Focus inside goes back to the footer's Key, however it was opened (body.html, final-focus),
   except after a press outside, where it stays on what was pressed. Focus leaving it does not put it away; it never did. */
const keysPop = $('keys-pop'), keysBack = $('keys').getAttribute('final-focus');
let keysEsc = null; // the Escape that put the key away, so the page's own Escape does not also act on it
function showKey(on) { if (on) keysPop.api?.open(); else keysPop.api?.close(); }
keysPop.addEventListener('openchange', (e) => {
  if (e.target !== keysPop) return;
  const { value, reason } = e.detail;
  if (!value && reason === 'focus-out') { e.preventDefault(); return; }
  if (reason === 'escape-key') keysEsc = e.detail.event;
  $('keys').setAttribute('final-focus', reason === 'outside-press' ? 'none' : keysBack);
  if (value) $('keys').innerHTML = keyHTML();
}, true);
/* Every part: one page of each thing the page draws, in each of its states, with made-up to-dos. It is drawn by
   the same functions as the page (for the length of the drawing, the specimens stand in for the to-dos), so it shows
   what the page shows. Nothing on it can be pressed. Reached from the key. */
const PART_DAY = 'parts-day';
function specimens() {
  const base = { area: 'Design system', type: 'Review', state: 'todo', pri: null, est: 30, waitingOn: null, due: null, people: [], ready: false, unread: false, act: null, start: { kind: 'do', label: 'Next step', act: 'Mark done' }, kids: [], trail: [], links: [], slot: null };
  const kids = [{ label: 'Questions grouped by topic', state: 'done' }, { label: 'Screenshots from Theo', state: 'waiting' }, { label: 'Publish the first ten answers', state: 'todo' }];
  const t = (id, title, over = {}) => ({ ...base, id: `part-${id}`, title, ...over });
  return [
    ['Not started', t('todo', 'Draft the launch checklist')], ['In flight', t('flight', 'Review the new tab bar', { state: 'flight' })], ['Waiting, and on whom', t('waiting', 'Swap the stand-up time', { state: 'waiting', waitingOn: 'Mo' })],
    ['Maybe yours', t('maybe', 'Rename the beta waitlist', { state: 'maybe' })], ['Snoozed', t('snz', 'Audit the shadow tokens', { snz: { day: addDays(D.today, 3), min: DAY_START } })],
    ['New activity', t('unread', 'Word the invite email', { unread: true })], ['On today, with no due day', t('sun', 'Plan next week’s user interviews', { ready: true })], ['High priority', t('high', 'Choose the onboarding illustrations', { pri: 'high' })],
    ['Due today', t('due', 'Send the team newsletter', { due: { late: true, text: 'Due today' } })], ['Late', t('late', 'Answer the question about dark mode', { due: { late: true, text: 'Due Tue 1 Dec' } })],
    ['Something is prepared', t('prep', 'Ask Mo for the menu sketches', { ready: true, start: { kind: 'message', nudge: true, word: 'nudge', label: 'Nudge', act: 'Copy nudge', then: 'Mark sent', to: 'Mo', where: '#kit-crew', text: 'Hi Mo, could you share the menu sketches when they’re ready? I’d like a look before we start building.' } })],
    ['Everything at once', t('all', 'Move the FAQ to the new site', { unread: true, ready: true, pri: 'high', due: { late: true, text: 'Due Tue 1 Dec' }, kids })],
    ['Related work, folded', t('kids', 'Finish the usage chart', { kids: kids.slice(0, 2) })], ['Related work, open', t('tree', 'Move the FAQ to the new site', { kids })],
    ['With its latest activity', t('act', 'Compare the newsletter tools', { act: { logo: 'slack', where: '#team-updates', ago: '2h', text: 'Mo: our newsletter tool keeps timing out; worth trying two or three others' } })],
    ['Pointed at', t('hot', 'Share the interview notes')], ['Open beside the list', t('sel', 'Test the signup flow on a phone', { state: 'flight' })],
    ['', t('yours', 'Feedback on the form error states', { slot: { day: PART_DAY, s: 13 * 60, e: 14 * 60, set: true } })], ['', t('sug', 'Write the hiring post')],
    ['', t('brief', 'Compare the newsletter tools', { ready: true, est: 45, start: { kind: 'agent', sheet: 'brief', to: 'Claude Code', label: 'Brief', act: 'Copy brief', then: 'Mark started', text: 'Compare three newsletter tools for a team of six', copy: 'Read the thread and the notes on the tool we use today. List three tools that fit a team of six, with the price, how the subscriber list moves over, and anything that would block the switch.' }, act: { logo: 'slack', where: '#team-updates', ago: '2d', text: 'Mo: our newsletter tool keeps timing out' }, trail: [{ where: '#team-updates', when: '2 Dec', text: 'Mo: our newsletter tool keeps timing out', logo: 'slack' }] })],
  ];
}
/** A made-up week for Every part: fifteen done to-dos across the days, five in a row, the best on one day. */
function partWins() {
  const { days: wk, cols } = colsOf('7'), look = ['Design system', 'Website', 'Planning', 'Dashboard', 'Feedback'], per = [0, 1, 3, 2, 5, 4, 0], best = wk[4];
  const done = wk.flatMap((day, i) => Array.from({ length: per[i] }, (_, k) => ({ key: `part-${i}-${k}`, title: 'A made-up to-do', area: look[(i + k) % look.length], day, seen: k % 2 ? addDays(day, -1) : day, source: ['slack', 'linear', 'notion', 'calendar'][(i + k) % 4], prs: k === 1 ? [{ label: 'A made-up pull request', url: 'https://github.com/example/app/pull/41' }] : [] })));
  const say = (key, sticker, name, words) => ({ key, sticker, name, words, title: name, items: [] });
  return { done, cols, st: { n: 5, days: [], today: false }, best: { day: best, n: 5 }, lv: levelOf(done.length), badges: [say('streak', '🔥', 'Streak', '5 days in a row'), say('best', '⭐', 'Best day', `5 done on ${dayShort(best)}`), say('quick', '⚡', 'Same day', '8 done the day they came in'), say('clear', '🧹', 'Cleared', 'Brand: nothing left open')] };
}
function renderParts() {
  const real = DB, sug = SUG, was = { sel: S.sel, detail: S.detail, group: S.group }, spec = specimens(), by = Object.fromEntries(spec.map(([, t]) => [t.id.slice(5), t]));
  DB = { items: spec.map(([, t]) => t) }; SUG = { 'part-sug': { day: PART_DAY, s: 14 * 60 + 30, e: 15 * 60 + 15 } }; S.kids['part-tree'] = true; S.group = 'focus';
  const part = (label, body) => `<div class="part"><p>${label}</p><div inert>${body}</div></div>`, rows = (html) => `<ul class="rows" role="list">${html}</ul>`;
  const one = (label, t) => { S.sel = t.id === 'part-sel' ? t.id : null; S.detail = t.id === 'part-act'; const html = row(t); return part(label, rows(t.id === 'part-hot' ? html.replace('<li class="row"', '<li class="row" data-hot') : html)); };
  const head = (label, n, sign = '', folded = false) => `<div class="bh"><span class="bh-fold"${folded ? ' aria-expanded="false"' : ''}>${icon('chevron-down')}${sign}<span class="bh-n">${label}</span><span class="soft">${n}</span></span></div>`;
  const day = { key: PART_DAY, allDay: [], meetings: [{ s: 9 * 60, e: 10 * 60, at: '9:00', title: 'Weekly design review' }, { s: 10 * 60 + 30, e: 11 * 60 + 30, at: '10:30', title: 'Planning' }, { s: 10 * 60 + 30, e: 11 * 60, at: '10:30', title: 'Stand-up' }, { s: 10 * 60 + 30, e: 11 * 60 + 15, at: '10:30', title: 'Customer call' }, { s: 16 * 60, e: 16 * 60 + 5, at: '16:00', title: 'A five-minute check' }], focus: [{ s: 13 * 60, e: 15 * 60 + 30, at: '13:00', title: 'Focus time' }] };
  const still = (html) => html.replace(' id="card"', '').replace(' id="card-title"', '');
  let html;
  try {
    html = `<header class="vh"><div class="vh-t"><h1>Every part</h1><span class="soft">Made-up to-dos, drawn by the page’s own code. Nothing here can be pressed.</span></div><span class="grow"></span>${btn('Back to Work', 'view', '', { variant: 'secondary', size: 's', arg: 'work' })}</header>
<div class="k-card sheet parts" data-pane="parts">
<section><h2>A to-do’s box</h2><div class="marks">${BOX_KEY.map(([k, words]) => `<div class="markc" inert>${mark(k)}${pic(k)}<b>${NAME[k]}</b>${words === NAME[k] ? '' : `<span>${words}</span>`}</div>`).join('')}</div></section>
<section class="list"><h2>A row</h2>${spec.filter(([label]) => label).map(([label, t]) => one(label, t)).join('')}${part('Done', rows(`<li class="row" data-done>${mark('done')}<span class="row-t">Ship the profile cards</span><span class="row-a">Shipped to everyone</span><span class="row-w">Today</span></li>`))}</section>
<section class="list"><h2>Headings in the list</h2>${part('By status: the heading wears its state’s box', `<div class="bands-x">${head('Not started', 14, pic('todo'))}${head('In flight', 7, pic('flight'))}${head('Waiting', 8, pic('waiting'))}${head('Maybe', 5, pic('maybe'))}</div>`)}${part('By area', head('Design system', 6, `<span class="bh-s">${areaMark('Design system')}</span>`))}${part('By type', head('Review', 4, `<span class="bh-s">${typeMark('Review')}</span>`))}${part('By person', head('Mo', 3, `<span class="bh-s">${face('Mo')}</span>`))}${part('Folded', head('Snoozed', 2, pic('snz'), true))}</section>
<section><h2>Stickers and chips</h2>${part('What is ready, on a row', `<div class="wrap">${Object.keys(RS).map((k) => `<span class="row-k">${readyArt(k)}</span>`).join('')}</div>`)}${part('Due', `<div class="wrap">${chip('', 'Due today', { tilt: false })}${chip('', 'Due Tue 1 Dec', { tint: 'danger', tilt: false })}</div>`)}${part('Areas, each its folder', `<div class="wrap">${['Planning', 'Design system', 'Dashboard', 'Website', 'Hiring', 'Help centre'].map(areaMark).join('')}</div>`)}</section>
<section><h2>Track progress</h2>${(() => { const w = partWins(); return `${part('The level: its medal and the ladder, a mark where the week stands', `<div class="part-score">${levelHTML(w)}</div>`)}${part('Badges, as cards: each earned one lights its to-dos', badgesHTML(w))}${part('The shelf: a sticker for each to-do done, stacked by day, the tool it happened in on hover, an empty place today', `<div class="part-shelf">${shelfHTML(w, null)}</div>`)}${part('The shelf’s key: where it happened, each tool pressable', placesHTML(w))}`; })()}</section>
<section class="choice-states"><h2>List controls</h2>
${part('Show as pills', `<div class="choice-tree">${choice('checkbox','data-mixed',false,'Groupings')}<div>${choice('checkbox','',true,'Focus')}${choice('checkbox','',false,'Area')}${choice('checkbox','disabled',true,'Person')}</div></div>`)}
${part('Order', `<div class="wrap">${choice('radio','name="sample"',true,'Smart')}${choice('radio','name="sample"',false,'Priority')}${choice('radio','name="sample" disabled',false,'Unavailable')}</div>`)}</section>
<section><h2>Buttons and controls</h2>${part('The main button, once a view', `<div class="wrap">${btn('Copy brief', 'x', '', { variant: 'accent' })}</div>`)}${part('Second to it', `<div class="wrap">${btn('Not mine', 'x', '', { variant: 'secondary' })}</div>`)}${part('Quiet', `<div class="wrap">${btn('Go through', 'x', '', { variant: 'ghost', size: 's', ico: icon('play-fill') })}${iconBtn('Mark done', 'x', '', icon('check'))}${iconBtn('Snooze', 'x', '', icon('moon'))}${iconBtn('More', 'x', '', icon('ellipsis'))}${iconBtn('Close', 'x', '', icon('xmark'))}</div>`)}${part('The page’s mark: light, and dark once pressed', `<div class="wrap">${sky(false)}${sky(true)}</div>`)}${part('A key', `<div class="wrap keys-x"><kbd>⌘K</kbd><kbd>J</kbd><kbd>esc</kbd></div>`)}${part('Navigation: the open view’s icon filled', `<div class="nav-x"><div class="find"><span class="nav-i search-f">${icon('magnifying-glass')}<span class="nav-l">Search</span><kbd>⌘K</kbd></span></div><span class="nav-i" aria-current="page">${VIEW_ICON.work[1]}<span class="nav-l">Work</span><span class="soft">34</span></span><span class="nav-i">${VIEW_ICON.calendar[0]}<span class="nav-l">Plan ahead</span></span><span class="nav-i">${VIEW_ICON.progress[0]}<span class="nav-l">Track progress</span></span><span class="nav-i nav-t">${icon('sidebar')}</span></div>`)}</section>
<section><h2>Plan ahead</h2>${part('A day: meetings, three at once, a focus block, a to-do you placed, one suggested', `<div class="cal-x"><div class="cal" style="--days:1;--hrs:${H1 - H0}">${hours()}${dayCol(day)}</div></div>`)}${part('How full a day is', `<div class="load-x">${dayLoad(day)}</div>`)}${part('With no time yet', `<div class="pool-x"><span class="poolrow">${mark('todo')}<span>Share the interview notes</span></span><span class="poolrow">${mark('waiting')}<span>Test the signup flow on a phone</span></span></div>`)}${part('The calendar’s key', `<p class="legend"><span><i data-kind="suggested"></i>Suggested</span><span><i data-kind="yours"></i>Yours</span><span><i data-kind="meeting"></i>Meeting</span></p>`)}</section>
<section><h2>A to-do, opened</h2>${part('A message is ready', still(card(by.prep)))}${part('A brief for an agent', still(card(by.brief)))}${part('Waiting', still(card(by.waiting)))}</section>
</div>`;
  } finally { DB = real; SUG = sug; Object.assign(S, was); delete S.kids['part-tree']; }
  return html;
}
/* Every mark: each set the page draws, whole, on one small page behind the key: a to-do's box, the ready stickers,
   the 64 area folders (this record's areas first, each in its folder), the 24 doodles, the kinds of work, the tools.
   Drawn by the page's own functions, so it shows what the page shows. Nothing on it changes anything. */
const SET_TOOLS = ['slack', 'notion', 'linear', 'github', 'google-calendar', 'gmail', 'google-drive', 'figma', 'jira', 'zoom', 'loom', 'claude'];
function renderSets() {
  const sec = (h, body) => `<section><h2>${h}</h2>${body}</section>`, one = (art, words) => `<span class="set-i">${art}<span>${esc(words)}</span></span>`;
  const areas = Object.keys(D.areas || {}).sort();
  return `<header class="vh"><h1>Every mark</h1><span class="grow"></span>${btn('Back to Work', 'view', '', { variant: 'secondary', size: 's', arg: 'work' })}</header>
<div class="k-card sheet sets" data-pane="sets">
${sec('A to-do’s box', `<div class="set-g">${BOX_KEY.map(([k]) => one(mark(k), NAME[k])).join('')}</div>`)}
${sec('Ready', `<div class="set-g">${Object.keys(RS).map((k) => one(readyArt(k), RS[k])).join('')}</div>`)}
${sec('Areas', `${areas.length ? `<div class="set-g">${areas.map((a) => one(areaMark(a), a)).join('')}</div>` : ''}<div class="set-f">${THEMES.map((th, r) => `<span class="set-th">${th}</span>${MOTIF_NAMES.slice(r * 8, r * 8 + 8).map((m, c) => `<span title="${m}">${folder(r * 8 + c)}</span>`).join('')}`).join('')}</div>`)}
${sec('People', `<div class="set-p">${Array.from({ length: DOODLES }, (_, i) => doodleAt(i)).join('')}</div>`)}
${sec('Kinds of work', `<div class="set-g">${TYPE_NAMES.map((t) => one(typeMark(t), t)).join('')}</div>`)}
${sec('Tools', `<div class="set-g">${SET_TOOLS.filter((t) => tool(t)).map((t) => one(tool(t), logoLabel(t))).join('')}${one(icon('inbox'), 'Any other')}</div>`)}
</div>`;
}
/* The kit owns filtering, keyboard selection and the dialog. Only build the full index after typing. */
function commandItems(typed) {
  const group = (label, items) => ({ type: 'group', label, items });
  const today = todayLeft().sort(byDay), open = DB.items.filter(live);
  const hints = D ? [num(open.length) + ' open', TODAY.key > D.readTo ? 'Not read yet' :
    span(DAY_END - DAY_START - busyMinutes(occupied(TODAY), DAY_START, DAY_END)) + ' free ' + (TODAY.key === D.today ? 'today' : TODAY.short),
    num(doneList().length) + ' ' + rangeNow().done] : [];
  const views = VIEWS.map(([v, label], i) => ({ value: 'view:' + v, label, glyph: VIEW_ICON[v][+(v === S.view)], hint: hints[i], key: i + 1 }));
  const actions = [
    { value: 'today:', label: 'Walk through today', glyph: icon('play'), hint: today.length ? plural(today.length, 'to-do') : 'Nothing left today', disabled: !today.length },
    { value: 'refresh:', label: 'Fetch again', glyph: icon('refresh'), keywords: ['refresh'], hint: D?.run ? 'Fetched ' + D.run.time : D?.asOf },
    { value: 'theme:', label: isDark() ? 'Switch to light' : 'Switch to dark', glyph: isDark() ? icon('sun-bright') : icon('moon'), keywords: ['theme'] },
    { value: 'undo:', label: 'Undo the last change', glyph: icon('undo'), key: '⌘Z', disabled: !changes.canUndo(), hint: changes.canUndo() ? '' : 'Nothing to undo yet' },
  ];
  const todo = t => {
    const sl = slotOf(t), ready = readyOf(t);
    const hint = overdue(t) ? 'Late' : t.due?.late ? 'Due today' : t.snz ? 'Back ' + whenText(t.snz, D.today) :
      sl ? (sl.day === D.today ? '' : dm(sl.day) + ' · ') + hm(sl.s) : t.waitingOn ? 'On ' + t.waitingOn : onToday(t) ? 'Today' : t.area;
    return { value: 'open:' + t.id, label: t.title, glyph: markOf(t), art: ready && readyArt(ready), hint, late: overdue(t),
      keywords: [t.area, t.type, NAME[stateOf(t)], ...t.people.map(whoIs)].filter(Boolean) };
  };
  if (!typed || !D) return [group('Go to', views), group('Next today', today.slice(0, 3).map(todo)), group('Actions', actions)];
  for (const [key, { label, matches }] of Object.entries(shortWalks)) {
    const n = today.filter(matches).length;
    actions.push({ value: 'shortwalk:' + key, label, glyph: icon('play'), keywords: ['Go through'], hint: n ? 'Go through' : 'Nothing left today', disabled: !n });
  }
  const people = new Set(open.filter(inWalk).flatMap(t => t.people));
  const areas = [...new Set(open.map(t => t.area).filter(Boolean))].sort();
  return [
    group('To-dos', DB.items.filter(t => !t.done && !t.gone).map(todo)),
    group('People', [...people].map(p => ({ value: 'person:' + p, label: D.people[p]?.name || p, keywords: [p, 'Go through'], glyph: face(p), hint: 'Go through' }))),
    group('Go to', [...views, ...areas.map(a => ({ value: 'area:' + a, label: a, glyph: areaMark(a), keywords: ['area'] }))]),
    group('Actions', actions),
    group('Done', closedAll().map(x => ({ value: 'completed:' + x.key, label: x.title, glyph: mark('done'), hint: x.day === D.today ? 'Done today' : 'Done ' + dayShort(x.day), keywords: [x.area, x.type, ...(item(x.key)?.people || [])].filter(Boolean) }))),
  ];
}
const command = $('command'), searchInput = $('cmdk-input'), results = command.querySelector('ui-command-list');
command.setAttribute('filter', 'contains');
searchInput.placeholder = 'Search work and actions…';
searchInput.setAttribute('aria-label', 'Find a to-do, person or action');
command.insertAdjacentHTML('beforeend', '<template><ui-command-item><ui-command-item-icon></ui-command-item-icon><ui-command-item-text></ui-command-item-text><span class="cmd-tail"></span></ui-command-item></template><div class="cmd-foot" hidden><span role="status"></span><span aria-hidden="true"><kbd>↑</kbd> <kbd>↓</kbd> move　<kbd>↵</kbd> open</span></div>');
const resultFoot = command.querySelector('.cmd-foot');
const filled = new WeakMap();
let commands, searching;
function indexCommands(typed) {
  searching = typed;
  const groups = commandItems(typed).filter(g => g.items.length);
  commands = new Map(groups.flatMap(g => g.items.map(row => [row.value, row])));
  command.items = groups;
  // Identical labels can survive a reopen with different counts or times.
  fillCommands();
  resultFoot.hidden = !typed;
  results.scrollTop = 0;
}
// UI SDK builds only the matching groups. Fill the row's icon and hint slots without changing its searchable label.
function fillCommands() {
  const rows = results.querySelectorAll('ui-command-item');
  for (const row of rows) {
    const entry = commands.get(row.getAttribute('value'));
    if (!entry || filled.get(row) === entry) continue;
    filled.set(row, entry);
    row.querySelector('ui-command-item-icon').innerHTML = entry.glyph || '';
    row.querySelector('.cmd-tail').innerHTML = (entry.art || '') +
      (entry.hint ? `<span class="cmd-hint"${entry.late ? ' data-late' : ''} title="${esc(entry.hint)}">${esc(entry.hint)}</span>` : '') +
      (entry.key ? `<kbd>${entry.key}</kbd>` : '');
  }
  resultFoot.firstElementChild.textContent = plural(rows.length, 'result');
}
new MutationObserver(fillCommands).observe(results, { childList: true });
searchInput.addEventListener('input', () => {
  if (!!searchInput.value !== searching) indexCommands(!searching);
  results.scrollTop = 0;
});
searchInput.addEventListener('keydown', e => {
  if (e.isComposing || e.altKey || e.shiftKey) return;
  if (!searchInput.value && !e.metaKey && !e.ctrlKey && /^[123]$/.test(e.key)) {
    e.preventDefault(); runCommand('view:' + VIEWS[e.key - 1][0]);
  } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !searchInput.value && changes.canUndo()) {
    e.preventDefault(); e.stopPropagation(); runCommand('undo:');
  }
});
function openSearch() {
  indexCommands(false);
  command.query = '';
  command.value = 'view:work';
  $('cmdk').open = true;
  focusSoon('#cmdk-input');
}
command.addEventListener('action', e => runCommand(e.detail.value), true);
function runCommand(v) {
  const i = v.indexOf(':'), arg = v.slice(i + 1);
  $('cmdk').open = false;
  S.origin = '[data-do="search"]';
  // Give the dialog a chance to restore focus before opening a card or walk.
  setTimeout(() => {
    RUN[v.slice(0, i)]?.(arg, arg);
    if (v.startsWith('view:')) {
      const h = document.querySelector('#view h1');
      if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    }
  }, 0);
}
let PANE = {};
/** Before the first read: the view's heading over one sheet that says the page is reading, or what stops it and the
 * one thing that would fix it (the source's status, app/record/index.mjs). */
function waitingHTML() {
  const st = S.status || { kind: 'reading', title: 'Fetching your to-dos', text: 'From Notion, through your connector.' };
  const label = Object.fromEntries(VIEWS)[S.view] || 'Work';
  return `${S.phone ? '' : `<header class="vh"><h1>${esc(label)}</h1></header>`}<div class="k-card sheet"><div class="nothing wait"${st.kind === 'reading' ? ' data-reading' : ''}>${empty(st.scene || (st.kind === 'error' ? 'puzzled' : 'fetching'), esc(st.title), esc(st.text || ''), { variant: st.kind === 'error' ? 'warning' : '', actions: st.action ? btn(st.action, 'retry', '', { variant: 'secondary', size: 's' }) : '' })}</div></div>`;
}
/** New data from the source: everything derived from it is worked out again, and the to-dos are replaced. The to-dos
 * closed in the window (D.ended) are among them, closed (`ended`), so any of them opens and offers Put back; every count
 * of open work leaves them out. What was acted on in this sitting keeps its line and its Undo; a to-do closed in this
 * sitting and gone from the read (not mine) stays as it was, so its line does not vanish under the person; and the
 * to-do in focus stays in focus until the person moves on, as the read has it: closed elsewhere, it shows closed,
 * with Put back; gone from the record altogether, it is let go. The undo history starts again here. */
function adopt(next) {
  const first = !D, hadBall = !!D && fetched().ball;
  D = next;
  DAYS = [...D.days, ...D.ahead]; TODAY = DAYS[0];
  H1 = Math.max(19, Math.ceil(Math.max(0, ...DAYS.flatMap((d) => [...d.meetings, ...(d.focus || [])].map((m) => m.e))) / 60));
  setRange();
  PAGES_AHEAD = Math.ceil(DAYS.length / 5) - 1;
  EARLIER = earlierPages(D.today, D.closed.map((x) => x.day).sort()[0] || null); PAGES_BACK = EARLIER.length;
  // Slots are the page's to suggest (plan), from the clock it is shown at; a slot kept in the data is one the person set.
  const old = new Map(DB.items.map((t) => [t.id, t])), closed = new Set(D.closed.map((x) => x.id).filter(Boolean));
  const items = D.items.map((t) => { const o = old.get(t.id); return { ...t, slot: t.slot?.set ? t.slot : null, ...(o?.acted ? { acted: o.acted, was: o.was } : {}) }; });
  const ids = new Set(items.map((t) => t.id));
  // closed in the record: as it was closed in this sitting while its line is shown, else as the record has it
  const ended = (D.ended || []).filter((t) => !ids.has(t.id)).map((t) => { const o = old.get(t.id); return o?.acted && (o.done || o.gone) ? o : { ...t, slot: null }; });
  const was = new Set([...ids, ...ended.map((t) => t.id)]);
  const kept = first ? [] : DB.items.filter((t) => !was.has(t.id) && (t.done || t.gone) && !t.ended && !closed.has(t.id));
  DB = { items: [...items, ...ended, ...kept] };
  if (S.view === 'calendar' && S.sel && !item(S.sel) && !closed.has(S.sel)) S.sel = S.cur = null;
  S.keep = S.cur; // the card in focus stays where it is in a walk, even if the read moved it out (renderWalk)
  S.now = SRC.now(); S.status = null;
  // more than the last look found: it is counted from that look again, and the new ball bounces once
  if (fetched().ball) { if (S.took) S.took = false; if (!first && !hadBall) S.bounce = S.landed = true; }
  changes.reset();
  asOf();
}
function render() {
  clearTimeout(glanceTimer);
  if (S.view === 'walk' && !S.chunk) S.view = 'work';
  document.querySelector('.app').dataset.nav = S.navShut && !S.phone ? 'shut' : 'open';
  // A walk is about to be replaced, so save its navigation before redrawing the view.
  if (rail.closest('.walk') || (!S.phone && rail.parentElement !== shell)) shell.prepend(rail);
  if (!D) { renderNav(); $('view').dataset.view = S.view; $('view').innerHTML = waitingHTML(); return; }
  if (S.view !== 'calendar') S.meeting = null;
  plan(); renderNav();
  // Each part of a sheet scrolls on its own (page.css, the frame), and a redraw replaces those parts: a part drawn
  // again under the same name (data-pane) keeps where it was scrolled to; a new name, or a new view, starts at its top.
  for (const el of document.querySelectorAll('[data-pane]')) if (el.clientHeight) PANE[el.dataset.pane] = el.scrollTop;
  $('view').dataset.view = S.view;
  const previousSheet = S.phone && document.querySelector('#view .panel');
  const top = previousSheet ? previousSheet.getBoundingClientRect().top : null;
  const html = S.view === 'walk' ? renderWalk() : S.view === 'calendar' ? renderCal() : S.view === 'progress' ? renderProgress() : S.view === 'parts' ? renderParts() : S.view === 'sets' ? renderSets() : renderWork($('view').querySelector(':scope > .listwrap > .nothing'));
  if (html != null) $('view').innerHTML = html;
  placeTray();
  if (S.phone) asOf();
  if (S.view === 'parts') $('view').querySelector('[data-mixed]').indeterminate = true;
  for (const el of document.querySelectorAll('[data-pane]')) if (PANE[el.dataset.pane]) el.scrollTop = PANE[el.dataset.pane];
  // a phone's Calendar: the day in view stays in view; a week seen for the first time opens an hour before now
  const days = document.querySelector('.cal-days');
  if (days) { days.scrollLeft = rtl() * S.calDay * days.clientWidth; const y = days.closest('.cal-y'); if (PANE[y.dataset.pane] == null && !S.page) { const h = days.firstElementChild.offsetHeight / (H1 - H0); y.scrollTop = Math.max(0, (S.now / 60 - H0 - 1) * h); PANE[y.dataset.pane] = y.scrollTop; } }
  const selected = document.querySelector('.plan-column .blk[aria-current="true"]');
  if (selected) selected.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (S.view === 'progress') afterProgress();
  const track = document.querySelector('.track'), sheet = S.phone && S.chunk ? document.querySelector('.walk') : S.phone && SHEETS.has(S.view) && S.sel ? $('card') : null;
  if (track) { const el = track.querySelector('[aria-current="true"]'); if (el) track.scrollLeft = el.offsetLeft - track.firstElementChild.offsetLeft; }
  if (sheet && (!previousSheet || previousSheet.inert || previousSheet.getAnimations().length)) {
    slide(sheet, true, top == null ? sheet.offsetHeight : Math.max(0, top - sheet.getBoundingClientRect().top));
  }
  if (tipFor && !tipFor.isConnected) hideTip();
  revealPill(); splitValue(); placeCard(); keepHot(); nameCut(); liftToasts();
  // the big pup follows the pointer from where it now is; a ball that just arrived drops into its mouth
  play.schedule();
  if (S.landed && document.querySelector('#view .nothing .play[data-ball]')) play.react('land');
  S.landed = false;
}
/* ---------- a phone's sheet and cards ---------- */
/* The sheet comes up from the foot and goes back down (the curve a drawer has on a phone); the list behind dims with
   it. It follows the finger from its handle or its top line: let go past a third of its height, or flick it, and it
   closes; otherwise it settles back. Reduced motion: it is there, then it is not. */
const DRAWER = 'cubic-bezier(0.32, 0.72, 0, 1)';
/** The views whose opened to-do is a sheet on a phone. */
const SHEETS = new Set(['work', 'calendar']);
// The visible offset includes an interrupted entrance or return, even while the finger takes over.
function sheetOffset(el) { return el.getBoundingClientRect().bottom - document.documentElement.clientHeight; }
function slide(el, up, from, speed = 0) {
  const scrim = document.querySelector('.scrim'), h = el.offsetHeight, to = up ? 0 : h;
  for (const part of [el, scrim]) for (const a of part.getAnimations()) a.cancel();
  el.style.translate = ''; scrim.style.opacity = '';
  const distance = Math.abs(to - from);
  if (!duration('large') || keyed() || distance < 1) return Promise.resolve();
  const ms = Math.min(up ? 320 : 240, 110 + distance / Math.max(1.7, speed));
  const options = { duration: ms, easing: DRAWER, fill: up ? 'none' : 'forwards' };
  scrim.animate([{ opacity: Math.max(0, 1 - from / h) }, { opacity: +up }], options);
  return el.animate([{ translate: `0 ${from}px` }, { translate: `0 ${to}px` }], options).finished.catch(() => {});
}
let pull = null;
document.addEventListener('pointerdown', (e) => {
  const g = S.phone && !pull && e.target.closest?.('.panel [data-grab]');
  if (!g || e.target.closest('button, a, ui-menu, ui-popover')) return;
  const el = g.closest('.panel'), from = sheetOffset(el), scrim = document.querySelector('.scrim');
  for (const part of [el, scrim]) for (const a of part.getAnimations()) { a.commitStyles(); a.cancel(); }
  pull = { el, from, y: e.clientY, at: performance.now(), dy: 0, id: e.pointerId };
  try { g.setPointerCapture(e.pointerId); } catch { /* still follows the finger over the sheet */ }
});
document.addEventListener('pointermove', (e) => {
  if (!pull || e.pointerId !== pull.id) return;
  pull.dy = e.clientY - pull.y;
  const y = pull.from + pull.dy;
  pull.el.style.translate = `0 ${y > 0 ? y : -Math.sqrt(-y) * 2}px`;
  const scrim = document.querySelector('.scrim'); if (scrim) scrim.style.opacity = String(Math.max(0, 1 - Math.max(0, y) / pull.el.offsetHeight));
});
function endPull(e) {
  if (!pull || e.pointerId !== pull.id) return;
  const { el, dy, at } = pull, speed = dy / Math.max(1, performance.now() - at); pull = null;
  if (!el.isConnected) return;
  const offset = sheetOffset(el);
  if (e.type !== 'pointercancel' && dy > 0 && (offset > el.offsetHeight * 0.3 || (dy > 24 && speed > 0.5))) { if (S.chunk) leave(); else closeCard(speed); return; }
  slide(el, true, offset, -speed);
}
document.addEventListener('pointerup', endPull); document.addEventListener('pointercancel', endPull);
function closeCard(speed = 0) {
  const id = S.sel, sheet = S.phone && SHEETS.has(S.view) && $('card');
  S.sel = null; pull = null;
  if (sheet && !sheet.inert && duration('large') && !keyed()) {
    // Relinquish focus and hit testing now. An old exit can only remove its own sheet.
    for (const el of document.querySelectorAll('#view :is(.row,.blk,.poolrow,.agob)[aria-current]')) el.removeAttribute('aria-current');
    sheet.inert = true;
    const scrim = document.querySelector('.scrim');
    scrim.inert = true;
    renderNav(); liftToasts();
    slide(sheet, false, sheetOffset(sheet), speed).then(() => {
      if (!sheet.isConnected) return;
      sheet.remove(); scrim.remove();
      document.querySelector('.listwrap')?.removeAttribute('data-open');
    });
  } else render();
  focusSoon(`[data-do="show"][data-id="${CSS.escape(id || '')}"]`);
}
/* A walk's cards on a phone: the one the row has come to rest on is the one in focus. Its main button and its place in the walk
   are under the row and change with it; nothing else is drawn again, so a swipe is never cut short. */
document.addEventListener('scroll', (e) => {
  const track = e.target?.classList?.contains('track') ? e.target : null; if (!track || !S.phone) return;
  const cards = track.children;
  if (cards.length < 2) return;
  const stride = cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left;
  const i = Math.max(0, Math.min(cards.length - 1, Math.round(track.scrollLeft / stride)));
  const el = cards[i], id = el?.dataset.card;
  if (!id || id === S.cur || !item(id)) return;
  for (let j = Math.max(0, i - 2); j <= Math.min(cards.length - 1, i + 2); j++) {
    const slot = cards[j];
    if (!slot.firstElementChild) {
      const t = item(slot.dataset.card);
      if (t) slot.outerHTML = card(t, { track: true });
    }
  }
  const was = track.querySelector('[aria-current="true"]');
  if (was) { was.removeAttribute('aria-current'); was.removeAttribute('id'); was.querySelector('.f-title')?.removeAttribute('id'); }
  const current = cards[i];
  current.setAttribute('aria-current', 'true'); current.id = 'card'; const h = current.querySelector('.f-title'); if (h) h.id = 'card-title';
  S.cur = id;
  const bar = document.querySelector('[data-bar]'); if (bar) bar.innerHTML = barHTML(item(id));
  document.querySelector('[data-position]').innerHTML = pager(i, cards.length);
  liftToasts();
}, { capture: true, passive: true });
/* A phone's Calendar: the day the row of days comes to rest on is the day in view; the date picker and the day's line follow,
   and nothing else is drawn again. A day picked in the date picker (calGoing) is already marked: the days in between,
   passed on the way there, leave the header and the day's line alone. A finger or a wheel takes over from it. */
let calGoing = null;
document.addEventListener('scroll', (e) => {
  const el = e.target?.classList?.contains('cal-days') ? e.target : null; if (!el || !el.clientWidth) return;
  const i = Math.max(0, Math.min(el.children.length - 1, Math.round(Math.abs(el.scrollLeft) / el.clientWidth)));
  if (calGoing != null) { if (i === calGoing && Math.abs(Math.abs(el.scrollLeft) - i * el.clientWidth) < 2) calGoing = null; return; }
  if (i !== S.calDay) { S.calDay = i; markCalDay(); }
}, { capture: true, passive: true });
for (const type of ['touchstart', 'wheel', 'scrollend']) document.addEventListener(type, (e) => { if (e.target.closest?.('.cal-days')) calGoing = null; }, { capture: true, passive: true });
/** A toast sits over whatever is pinned to the foot of a phone's screen (the tabs, the walk's button, a sheet's), never on it.
 *  Each of those pads itself for the home bar, so the height measured holds it once. */
function liftToasts() {
  if (!S.phone) { document.documentElement.style.removeProperty('--toast-lift'); return; }
  const foot = document.querySelector('.panel:not([inert]):not(.walk) .f-foot');
  // During a walk the sheet can still be sliding. Measure the actions, not the tray's moving position.
  const bar = document.querySelector('[data-bar]');
  const lift = foot ? `${foot.offsetHeight}px` : `calc(var(--tray-height) + var(--tray-offset) + ${bar?.offsetHeight || 0}px)`;
  root.style.setProperty('--toast-lift', lift);
}
/* Tooltips: the kit's Tooltip on UI SDK, one for the whole page (body.html, #tip), opened by its controller against
   whatever is pointed at. Anything with a title, which is every control that is only an icon, every mark and every
   name cut short, shows it: after a short wait under the pointer, at once on keyboard focus. UI SDK places it (above,
   below when there is no room, kept off the window's edges, over any open menu) and closes it on Escape. The title
   moves to data-tip while it shows, so the browser's own tooltip never doubles it. (Kit gap: the kit's Tooltip wraps
   each trigger in its own markup, which does not compose with a menu's or a popover's trigger; this one reads `title`.) */
const tipRoot = $('tip'), tip = tipRoot.querySelector('ui-tooltip-content');
let tipFor = null, tipWait = 0, tipSeen = 0;
/** The title goes back on what showed it. */
function letGo() {
  if (!tipFor) return;
  if (tipFor.dataset.tip != null && !tipFor.hasAttribute('title')) tipFor.setAttribute('title', tipFor.dataset.tip);
  if (tipFor.dataset.tipSaid === 'name') tipFor.removeAttribute('aria-label');
  else if (tipFor.dataset.tipSaid) tipFor.setAttribute('aria-describedby', tipFor.dataset.tipSaid); else tipFor.removeAttribute('aria-describedby');
  delete tipFor.dataset.tip; delete tipFor.dataset.tipSaid; tipFor = null; tipSeen = Date.now();
}
function hideTip() { clearTimeout(tipWait); if (!tipFor) return; letGo(); tipRoot.api?.close(); }
function showTip(el) {
  hideTip(); const text = el.getAttribute('title'); if (!text || !el.isConnected) return;
  // a tooltip may show marks with its words (data-tip-html, drawn by this page: a fetched kind's tools); else words
  el.dataset.tip = text; el.removeAttribute('title'); tipFor = el; if (el.dataset.tipHtml) tip.innerHTML = el.dataset.tipHtml; else tip.textContent = text;
  // A title is also what a screen reader says. While it is off the element, the tooltip's text stands in: as the
  // name of a control that has no other, else as its description.
  if (!el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby') && !el.textContent.trim()) { el.setAttribute('aria-label', text); el.dataset.tipSaid = 'name'; }
  else { el.dataset.tipSaid = el.getAttribute('aria-describedby') || ''; el.setAttribute('aria-describedby', `${el.dataset.tipSaid} ${tip.id}`.trim()); }
  tip.setAttribute('side', el.closest('[data-tip-side]')?.dataset.tipSide || 'top');
  tipRoot.api?.open({ anchor: el });
}
// UI SDK also closes it on its own (Escape, the window losing focus): the title goes back then too.
tipRoot.addEventListener('openchange', (e) => { if (!e.detail?.value) letGo(); }, true);
/* Escape puts away one thing. When UI SDK closes the tooltip on Escape, that key press is spent: the page's own
   Escape (close the open to-do, leave the walk) waits for the next one. */
let layerEsc = null;
document.addEventListener('openchange', (e) => { if (!e.detail?.value && e.detail?.reason === 'escape-key') layerEsc = e.detail.event; }, true);
document.addEventListener('pointerover', (e) => { if (!HOVERS.matches) return; const el = e.target.closest?.('[title]'); if (!el || el === tipFor) return; clearTimeout(tipWait); tipWait = setTimeout(() => showTip(el), Date.now() - tipSeen < 400 ? 0 : 350); });
document.addEventListener('pointerout', (e) => { const from = e.target.closest?.('[title], [data-tip]'); if (from && !from.contains(e.relatedTarget)) hideTip(); });
document.addEventListener('focusin', (e) => { const el = e.target.closest?.('[title]'); if (el && e.target.matches(':focus-visible')) showTip(el); });
document.addEventListener('focusout', hideTip); document.addEventListener('pointerdown', hideTip); document.addEventListener('scroll', hideTip, true);
// With no pointer to point (a phone), a chart's mark that only says its numbers says them when tapped, until the next tap or scroll.
// So does a meeting or a focus block in a phone's Calendar: its exact time and its whole name.
document.addEventListener('click', (e) => { if (HOVERS.matches || e.target.closest?.('[data-do]')) return; const el = e.target.closest?.('.prog [data-mark][title], .cal-p .blk[title], .dayload[title], .cal-line .k-badge[title]'); if (el) showTip(el); });
/* A redraw replaces what the pointer is on, and the browser does not call the new row hovered until the pointer
   moves: its hover action and its fill would blink off and fade back in. So the row and the band under the pointer
   are marked as they are drawn, and the mark goes with the pointer's next move, when :hover is true again. */
const HOVERS = matchMedia('(hover:hover) and (pointer:fine)'); let px = -1, py = -1;
document.addEventListener('pointermove', (e) => { px = e.clientX; py = e.clientY; for (const el of document.querySelectorAll('[data-hot]')) el.removeAttribute('data-hot'); }, { passive: true });
function keepHot() { if (!HOVERS.matches || px < 0) return; const at = document.elementFromPoint(px, py); for (const el of [at?.closest('.row'), at?.closest('.band'), at?.closest('.nav-i'), at?.closest('.poolrow')]) el?.setAttribute('data-hot', ''); }
/** Text cut short by its box gets a title with the whole of it, so there is always a way to read it. */
function nameCut() { for (const el of document.querySelectorAll('.vh:not(.work-head) h1,.work-head .set-name,.row-t,.row-a,.urgent-l>span,.ev-w>span,.bh-n,.upnext-t,.when,.links .k-button>span,.poolrow span,.ix span,.blk[data-kind="todo"] .blk-t,.allday,.tr-h,.kid span,.acted-t')) if (!el.title && el.scrollWidth > el.clientWidth + 1) el.title = el.textContent.trim(); }
// Every change, undo and redo replaces DB whole; the source is told what it was and what it is (app/record/index.mjs, save), so
// Undo saves the old values back like any other change.
const changes = createChanges({ read: () => DB, write: (d) => { const before = DB; DB = d; SRC.save(before, d); }, render });
/** One change to one to-do, with its toast and Undo. In a walk, acting on the one in focus moves on to the next. */
function change(id, message, fn, tone) {
  const l = S.view === 'walk' && S.cur === id ? walkList().filter(inWalk) : null, i = l ? l.findIndex((x) => x.id === id) : -1, after = l ? (l[i + 1] || l[i - 1])?.id || null : null;
  changes.change(message, (db) => { const t = db.items.find((x) => x.id === id); t.was ??= { state: t.state, waitingOn: t.waitingOn, waitingSince: t.waitingSince, start: t.start, ready: t.ready, day: t.day, slot: t.slot, flightBy: t.flightBy ?? null }; fn(t); }, { tone });
  if (l && !inWalk(item(id))) { S.cur = after; render(); focusSoon('#card-title'); }
  else if (S.phone && SHEETS.has(S.view) && S.sel === id && !live(item(id))) RUN.close();
}
// Put back: as it was before this sitting's change, the session it started too (a to-do started here had none). A
// to-do closed elsewhere (ended) is put back.
const revert = (id) => changes.change('Put back', (db) => { const t = db.items.find((x) => x.id === id); Object.assign(t, { flightBy: null }, t.was || {}, { done: null, doneAt: null, gone: false, snz: null, acted: null, ended: false, was: undefined }); S.copied[id] = false; });
/** Any set of to-dos becomes a walk: one in focus, the rest a short index. Back returns to where it began. */
function walk(label, items) { const ids = items.filter(inWalk).map((t) => t.id); if (!ids.length) { toast('Nothing left to go through there'); return; } Object.assign(S, { chunk: { label, ids, back: S.chunk?.back || S.view, origin: S.origin }, view: 'walk', sel: null, cur: ids[0] }); render(); scrollTo(0, 0); focusSoon('#card-title'); }
const leave = () => { const from = S.chunk?.origin; Object.assign(S, { view: S.chunk?.back || 'work', chunk: null, cur: null }); render(); if (from) focusSoon(from); };

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* a frame may refuse the clipboard: fall back to a selection the browser copies */ }
  const ta = Object.assign(document.createElement('textarea'), { value: text }); ta.setAttribute('readonly', ''); ta.className = 'k-sr'; document.body.append(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; } ta.remove(); return ok;
}
/** The words of a sheet as a toast says they were copied. */
const COPIED = { prep: 'Prep copied.', decision: 'Decision copied.' };
async function main(id) {
  const t = item(id), s = t.start, text = s.kind === 'message' ? s.text : s.copy;
  if (S.copied[id] !== copyKey(t) || !s.then) {
    if (!(await copy(text))) { S.open[`p:${id}`] = true; render(); toast('Couldn’t copy from here. Select the text and copy it.', { tone: 'error' }); return; }
    S.copied[id] = copyKey(t); render(); focusSoon(`[data-do="main"][data-id="${CSS.escape(id)}"]`);
    toast(s.kind === 'message' ? `Copied. Paste it in ${s.where}, then mark it sent.` : s.sheet === 'brief' ? `Brief copied. Paste it into ${s.to || 'your agent'}, then mark it started.` : COPIED[s.sheet] || 'Copied.'); return;
  }
  if (s.kind === 'message') change(id, `Sent. Now waiting on ${s.to}.`, (x) => { x.state = 'waiting'; x.waitingOn = s.to; x.waitingSince = new Date().toISOString(); x.acted = `Sent · waiting on ${s.to}`; x.start = { kind: 'do', label: 'Waiting for', text: `${s.to} to answer`, act: 'They replied' }; }, 'success');
  else change(id, 'Started. It is in flight.', (x) => { x.state = 'flight'; x.flightBy = 'you'; x.acted = 'Started · in flight'; }, 'success');
}
/** Start in agent, from the bar at a to-do's foot when no brief is ready: the first press copies the to-do for an
 * agent (handoff), the second says it was started. */
async function agent(id) {
  const t = item(id), text = handoff(t), key = `agent:${text}`;
  if (S.copied[id] !== key) {
    if (!(await copy(text))) { toast('Couldn’t copy from here.', { tone: 'error' }); return; }
    S.copied[id] = key; render(); focusSoon(`[data-do="agent"][data-id="${CSS.escape(id)}"]`);
    toast('Copied for your agent. Paste it into Claude, then mark it started.'); return;
  }
  change(id, 'Started. It is in flight.', (x) => { x.state = 'flight'; x.flightBy = 'you'; x.acted = 'Started · in flight'; }, 'success');
}
const RUN = {
  // a view chosen from inside the key (Every part) puts the key away, so it never covers the view it opened
  view: (a) => { peek(false); if (a === 'work') S.group = lists.work.first; if (a === 'calendar') S.poolBy = lists.pool.first; Object.assign(S, { view: a, page: 0, calDay: 0, calPool: false, area: null, chunk: null, sel: null, cur: null, fetched: false, meeting: null }); PANE = {}; if (!$('keys').hidden) showKey(false); render(); scrollTo(0, 0); $('view').scrollTop = 0; },
  page: (a) => RUN.week(a === '0' ? 0 : S.page + Number(a)),
  // a phone's Calendar: a day of the date picker comes into view; No time yet takes the days' place, pressed again gives it back
  meeting: toggleMeeting, readprep: markPrep,
  calday: (a) => { S.calDay = calGoing = Number(a); const el = document.querySelector('.cal-days'); el?.scrollTo({ left: rtl() * S.calDay * el.clientWidth, behavior: duration('large') && !keyed() ? 'smooth' : 'auto' }); markCalDay(); },
  cleararea: () => { S.area = S.sel = S.cur = null; render(); },
  group: a => { S.groupChosen = true; S.group = a; render(); },
  poolgroup: a => { S.poolByChosen = true; S.poolBy = a; render(); },
  donegroup: a => { S.doneBy = a; render(); },
  range: (a) => {
    if (RANGES[a] && a !== S.range) { S.range = a; S.win = null; SRC.setPref('range', a); setRange(); }
    render(); if (keyed()) focusSoon('[data-menu="ranges"]');
  },
  week: (a) => {
    S.page = Math.max(-PAGES_BACK, Math.min(PAGES_AHEAD, Number(a)));
    S.sel = S.cur = null; S.calPool = false; S.calDay = 0; render();
    if (keyed() && typeof a === 'string') focusSoon('[data-menu="dates"]');
  },
  jumpday: jumpDay,
  calpool: () => { Object.assign(S, { calPool: !S.calPool, sel: null, meeting: null }); render(); if (keyed()) focusSoon('.cal-pool'); },
  // from Progress: a bar goes to its area, or to Work grouped the same way; a dot opens its to-do there
  go: (a) => { const kind = a.slice(0, a.indexOf(':')), label = a.slice(kind.length + 1); if (kind === 'area' && label !== 'No area') { S.shut.done = false; RUN.area(label); return; } RUN.view('work'); if (lists.work.pills.includes(kind)) { S.group = kind; render(); } },
  open: (a, id) => { RUN.view('work'); if (item(id)?.done) S.shut.done = false; for (const b of bandsOf(scope())) { const i = b.items.findIndex((t) => t.id === id); if (i < 0) continue; S.shut[b.key] = false; if (i >= shown(b.key)) S.more[b.key] = Math.ceil((i + 1) / PAGE) * PAGE; } Object.assign(S, { sel: id, cur: id }); render(); focusSoon('#card-title'); },
  completed: key => {
    if (item(key)) return RUN.open('', key);
    const x = closedAll().find(entry => entry.key === key);
    const week = x && EARLIER.findIndex(({ from, to }) => x.day >= from && x.day <= to);
    if (week == null || week < 0) return;
    RUN.view('calendar'); RUN.week(-1 - week); RUN.show('', key);
  },
  walkold: () => walk('Open more than a week', progress().old.filter(inWalk)),
  // the win on Progress: a score, badge, day or sticker pressed lights its to-dos and lists them; pressed again, it lets go
  // a press from the keyboard keeps its place: the same control, drawn again, takes the focus back
  win: (a) => { const keyed = root.hasAttribute('data-keyboard'); S.win = S.win === a ? null : a; delete S.more.win; if (!pressWin(keyed)) render(); if (!keyed) return; const el = document.querySelector(`[data-do="win"][data-arg="${CSS.escape(a)}"]`); if (el) { for (const m of el.closest('[data-rove]')?.querySelectorAll('[data-mark]') || []) m.tabIndex = m === el ? 0 : -1; el.focus(); } },
  area: (a) => { Object.assign(S, { view: 'work', area: a, chunk: null, sel: null, cur: null, fetched: false, group: lists.work.first }); render(); scrollTo(0, 0); $('view').scrollTop = 0; },
  keys: () => showKey(!keysPop.open), theme: switchTheme,
  search: openSearch, undo: () => changes.undo(),
  shortwalk: key => {
    const { label, matches } = shortWalks[key];
    walk(label, todayLeft().filter(matches).sort(byDay));
  },
  today: () => walk('Today', todayLeft().sort(byDay)),
  nav: () => { S.navShut = !S.navShut; SRC.setPref('navShut', S.navShut); hideTip(); render(); },
  // Keep the grouping and the position in the unfiltered list. A second press clears the filter.
  deliverykind: a => RUN.fetched(a),
  fetched: a => {
    S.fetched = a ? (S.fetched === a ? true : a) : !S.fetched;
    S.sel = S.cur = null;
    if (S.fetched) { S.shut.delivered = false; takeBall(); }
    render();
  },
  walkband: (a) => { const b = bandsOf(scope()).find((x) => x.key === a); walk(S.area ? `${S.area}: ${b.label}` : b.label, b.items); },
  person: (a) => walk(`With ${a}`, withPerson(a)),
  // on a phone a step is a swipe: the row of cards moves, and where it comes to rest is the one in focus
  leave, step: (a) => { const track = S.phone ? document.querySelector('.track') : null, el = track?.querySelector('[aria-current="true"]'), to = Number(a) < 0 ? el?.previousElementSibling : el?.nextElementSibling; if (to) track.scrollTo({ left: to.offsetLeft - track.firstElementChild.offsetLeft, behavior: duration('large') && !keyed() ? 'smooth' : 'auto' }); else if (!track) step(Number(a)); },
  jump: (a, id) => { if (!inWalk(item(id))) return; S.cur = id; render(); },
  show: (a, id) => {
    // Keep the order of No time yet when a narrow layout hides it behind the detail.
    S.poolOrder = S.view === 'calendar' && document.querySelector(`.pool .poolrow[data-id="${CSS.escape(id)}"]`)
      ? [...document.querySelectorAll('.pool .poolrow')].map((r) => r.dataset.id) : null;
    S.sel = S.sel === id ? null : id; S.cur = id; markSeen(id); render();
    if (S.sel) focusSoon('#card-title');
  },
  close: () => closeCard(),
  unsearch: () => { $('cmdk').open = false; },
  more: (a) => { S.more[a] = shown(a) + PAGE; render(); },
  kids: (a, id) => { S.kids[id] = !S.kids[id]; render(); },
  fold: (a) => { S.open[a] = !S.open[a]; render(); },
  main: (a, id) => main(id), agent: (a, id) => agent(id),
  wake: (a, id) => change(id, 'Awake now', (x) => { x.snz = null; }),
  mine: (a, id) => change(id, 'It’s yours now', (x) => { x.state = 'todo'; x.start = { ...x.start, ask: false, kind: x.start.copy ? 'agent' : 'do', label: 'Next step', act: x.start.copy ? 'Copy brief' : 'Mark done' }; }),
  replied: (a, id) => change(id, 'Back with you', (x) => { x.state = 'todo'; x.waitingOn = null; x.waitingSince = null; x.acted = null; }),
  // the pup answers: the big one beside the list wags (cheers for the day's last); with none in view, the corner's is glad
  done: (a, id) => {
    const due = (t) => live(t) && (t.due?.late || (inWalk(t) && onToday(t))), last = due(item(id)) && DB.items.filter(due).length === 1;
    change(id, 'Marked done', (x) => { x.done = 'Done'; x.doneAt = Date.now(); }, 'success');
    const cheer = last || !DB.items.some(live);
    if (!play.react(cheer ? 'clear' : 'tick')) gladFor(cheer ? 1050 : 600);
  },
  gone: (a, id) => change(id, 'Marked not yours', (x) => { x.gone = true; }),
  snooze: (a, id) => { const [day, min] = a.split('|'), w = { day, min: Number(min) }; change(id, `Snoozed until ${whenText(w, D.today)}`, (x) => { x.snz = w; }); },
  revert: (a, id) => {
    if (S.view === 'calendar' && S.page < 0) S.sel = S.cur = null;
    revert(id);
  },
  plan: (a, id) => showPlan(id),
  keep: (a) => { const on = new Set(a ? [a] : pageDays().map((d) => d.key)), ids = DB.items.filter((t) => inWalk(t) && !t.slot?.set && on.has(slotOf(t)?.day)).map((t) => [t.id, slotOf(t)]); changes.change(`Kept ${plural(ids.length, 'suggestion')}`, (db) => { for (const [id, sl] of ids) db.items.find((x) => x.id === id).slot = { ...sl, set: true }; }, { tone: 'success' }); },
};
/* Work: the list keeps one width whether or not a to-do is open beside it. The line between them drags (and takes
   the arrow keys) to change that width; a double press puts it back. The width is kept on this device. */
{ const w = Number(SRC.pref('listW')); if (w > 0) S.listW = w; }
/** The divider's value for a screen reader: the list's share of the sheet, in percent. */
function splitValue() { const h = document.querySelector('.split-h'), sheet = h?.parentElement; if (h && sheet.clientWidth) h.setAttribute('aria-valuenow', String(Math.round((h.previousElementSibling.getBoundingClientRect().width / sheet.clientWidth) * 100))); }
function setListW(px) {
  const sheet = document.querySelector('.listwrap'); if (!sheet) return;
  S.listW = px == null ? null : Math.round(Math.max(sheet.clientWidth * 0.3, Math.min(px, sheet.clientWidth * 0.64)));
  if (S.listW) sheet.style.setProperty('--list', `${S.listW}px`); else sheet.style.removeProperty('--list');
  SRC.setPref('listW', S.listW || null);
  splitValue();
}
const rtl = () => (getComputedStyle(document.documentElement).direction === 'rtl' ? -1 : 1);
let splitDrag = null;
document.addEventListener('pointerdown', (e) => { const h = e.target.closest?.('.split-h'); if (!h) return; splitDrag = { x: e.clientX, w: h.previousElementSibling.getBoundingClientRect().width }; h.setPointerCapture?.(e.pointerId); h.setAttribute('data-drag', ''); e.preventDefault(); });
document.addEventListener('pointermove', (e) => { if (splitDrag) setListW(splitDrag.w + (e.clientX - splitDrag.x) * rtl()); });
document.addEventListener('pointerup', () => { if (splitDrag) { splitDrag = null; document.querySelector('.split-h')?.removeAttribute('data-drag'); } });
document.addEventListener('dblclick', (e) => { if (e.target.closest?.('.split-h')) setListW(null); });
document.addEventListener('keydown', (e) => { const h = e.target.closest?.('.split-h'); if (!h || !['ArrowLeft', 'ArrowRight', 'Home'].includes(e.key)) return; e.preventDefault(); if (e.key === 'Home') setListW(null); else setListW(h.previousElementSibling.getBoundingClientRect().width + (e.key === 'ArrowRight' ? 1 : -1) * rtl() * 24); });

/* the calendar: a to-do's lower edge drags to make it longer or shorter, a quarter of an hour at a time */
let grip = null, gripEnded = 0;
document.addEventListener('pointerdown', (e) => {
  const g = e.target.closest?.('[data-grip]'); if (!g) return;
  const blk = g.closest('.blk'), sl = slotOf(item(g.dataset.grip)); if (!sl) return;
  grip = { id: g.dataset.grip, blk, day: sl.day, s: sl.s, from: sl.e, e: sl.e, y: e.clientY, px: blk.closest('.col').getBoundingClientRect().height / (H1 - H0) };
  g.setPointerCapture?.(e.pointerId); e.preventDefault();
});
document.addEventListener('pointermove', (e) => {
  if (!grip) return;
  grip.e = Math.max(grip.s + 15, Math.min(Math.round((grip.from + ((e.clientY - grip.y) / grip.px) * 60) / 15) * 15, H1 * 60));
  grip.blk.style.setProperty('--l', (grip.e - grip.s) / 60); grip.blk.title = `${hm(grip.s)}–${hm(grip.e)}`;
});
const endGrip = () => {
  if (!grip) return; const g = grip; grip = null; gripEnded = Date.now();
  if (g.e !== g.from) changes.change(`${span(g.e - g.s)} now, until ${hm(g.e)}`, (db) => { const x = db.items.find((y) => y.id === g.id); x.slot = { day: g.day, s: g.s, e: g.e, set: true }; x.day = g.day; }); else render();
};
document.addEventListener('pointerup', endGrip); document.addEventListener('pointercancel', endGrip);

const OPENERS = new Set(['show', 'open', 'walkband', 'walkold', 'person']);
document.addEventListener('click', (e) => {
  // A fact jumps inside the card. Open a folded section first on a phone.
  const to = e.target.closest?.('.head-say a[href^="#"]'), id = to?.getAttribute('href').slice(1);
  if (to && $(id)) {
    e.preventDefault();
    if (!prOpen(id) && $(id).hasAttribute('data-fold')) { S.open[`pr:${id}`] = true; render(); }
    const pane = document.querySelector('.prog'), target = $(id);
    pane.scrollTop += target.getBoundingClientRect().top - pane.getBoundingClientRect().top - parseFloat(getComputedStyle(pane).scrollPaddingTop);
    const heading = $(`${id}-h`) || target;
    if (!heading.matches('button')) heading.tabIndex = -1; heading.focus({ preventScroll: true }); return;
  }
  if (Date.now() - gripEnded < 300 && e.target.closest?.('[data-drag]')) return; // the press that ended a stretch or a drag is not a press on that block
  const b = e.target.closest?.('[data-do]'); if (!b || b.disabled) return;
  if (b.closest('.tray') && $('cmdk').open) {
    $('cmdk').open = false;
    if (b.dataset.do === 'search') return;
  }
  const d = b.dataset, again = `[data-do="${d.do}"]${d.arg ? `[data-arg="${CSS.escape(d.arg)}"]` : ''}${d.id ? `[data-id="${CSS.escape(d.id)}"]` : ''}`;
  const row = b.closest('.row'), near = row && [row.nextElementSibling, row.previousElementSibling].find((r) => r?.matches('.row'))?.querySelector('.row-t')?.dataset.id;
  const pickerOrigin = b.closest('.picker')?.querySelector('[data-menu]');
  if (pickerOrigin) {
    b.closest('.picker').open = false;
    S.origin = `[data-menu="${pickerOrigin.dataset.menu}"]`;
  } else if (OPENERS.has(d.do)) S.origin = again;
  // A scripted focus after a pointer press can look like keyboard navigation on the replacement bar.
  const pointerBar = !keyed() && b.closest('header,.pool-h,.pills,.f-top,.f-bar,.walkbar,.tray,.side,.status');
  RUN[d.do]?.(d.arg || '', d.id || '');
  if (pointerBar) return;
  // A redraw replaces the pressed control: unless the action put focus somewhere, its replacement takes it. When it
  // is gone for good (a row marked done, a button that no longer applies), the row beside it or the view's heading does.
  requestAnimationFrame(() => {
    if (b.isConnected || (document.activeElement && document.activeElement !== document.body)) return;
    const el = document.querySelector(again) || (near && document.querySelector(`.row-t[data-id="${CSS.escape(near)}"]`)) || document.querySelector('#view h1');
    if (el) { if (el.matches('h1')) el.tabIndex = -1; el.focus({ preventScroll: true }); }
  });
});
// A fold asks to open or close (foldOf): the page keeps it, redraws, and gives the new button focus.
document.addEventListener('openchange', (e) => {
  const c = e.target; if (!c.matches?.('ui-collapsible[data-fold]')) return;
  e.preventDefault();
  const { fold, key } = c.dataset, open = !!e.detail?.value;
  if (fold === 'shut') { S.shut[key] = !open; SRC.setPref('shut', S.shut); } else S.open[key] = open;
  queueMicrotask(() => { render(); focusSoon(`ui-collapsible[data-fold="${fold}"][data-key="${CSS.escape(key)}"] ui-collapsible-trigger button`); });
}, true);
// A menu's choice (UI SDK's events do not bubble: listen as they go down).
document.addEventListener('action', (e) => {
  const m = e.target.closest?.('ui-menu[data-for]'); if (!m) return;
  const id = m.dataset.for, v = String(e.detail?.value ?? '');
  setTimeout(() => { if (v === 'notion') window.open(item(id).notion, '_blank', 'noopener'); else if (v.startsWith('state:')) change(id, `Set to ${NAME[v.slice(6)].toLowerCase()}`, (x) => { x.state = v.slice(6); x.snz = null; x.acted = null; x.waitingSince = x.state === 'waiting' ? new Date().toISOString() : null; if (x.state !== 'waiting') x.waitingOn = null; }); else RUN[v]?.('', id); }, 0);
}, true);
document.addEventListener('valuechange', (e) => { if (e.target.id === 'by') { const v = [].concat(e.detail?.value ?? [])[0]; if (v && v !== S.by) { S.by = v; render(); focusSoon(`#by ui-toggle[value="${CSS.escape(v)}"] button`); } return; } }, true);

/* snooze: typed words are said back as an exact time before they are saved */
document.addEventListener('input', (e) => {
  const inp = e.target.closest?.('[data-snooze-words]'); if (!inp) return;
  const w = parseSnooze(inp.value, { today: D.today, now: S.now }), says = inp.closest('.snz').querySelector('[data-snooze-says]');
  says.textContent = !inp.value.trim() ? '' : w ? `Back ${whenText(w, D.today)}${w.day === addDays(D.today, 7) ? ', a week from today' : ''}.${S.phone ? '' : ' Press Enter.'}` : 'Try a day or a time, like Friday or 4 pm.';
  says.toggleAttribute('data-bad', !!inp.value.trim() && !w);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && rail.hasAttribute('data-peek') && !$('cmdk').open && !keysPop.open && !document.querySelector('.picker[data-open]')) { peek(false); return; }
  if (e.key === 'Escape' && $('glance')?.matches(':popover-open')) { glance(false); return; }
  if (planner.open) return;
  const inp = e.target.closest?.('[data-snooze-words]');
  if (inp && e.key === 'Enter') { const w = parseSnooze(inp.value, { today: D.today, now: S.now }); if (w) { e.preventDefault(); RUN.snooze(`${w.day}|${w.min}`, inp.dataset.snoozeWords); } return; }
  if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); if ($('cmdk').open) $('cmdk').open = false; else openSearch(); return; }
  if (e.target.closest?.('.settings')) return;
  if (e.metaKey || e.ctrlKey || e.altKey || $('cmdk').open || e.target.closest?.('input, textarea, [contenteditable]')) return;
  const layer = document.querySelector('ui-menu[data-open], ui-popover[data-open]:not(#keys-pop)');
  // Escape puts away one thing: an open menu or the key (UI SDK does both), else the to-do open beside the list, else the walk
  if (e.key === 'Escape') {
    const tipUp = !!tipFor; hideTip();
    if (layer || keysPop.open || e === keysEsc || e === layerEsc || tipUp) return;
    if (S.meeting) toggleMeeting(''); else if (S.sel) RUN.close(); else if (S.chunk) leave(); return;
  }
  if (layer) return;
  const id = S.sel || S.cur;
  if (e.key === 'j') step(1); else if (e.key === 'k') step(-1);
  else if (e.key === 'Enter' && (e.target === document.body || e.target.id === 'card-title') && S.cur) { if (S.view === 'work') RUN.show('', S.cur); else if (S.view === 'walk') document.querySelector('#card [data-lead]')?.click(); }
  else if (e.key === 's' && id) { const a = document.querySelector(`[data-snooze-for="${CSS.escape(id)}"]`); if (a) { e.preventDefault(); a.click(); } }
  else if (e.key === '?') RUN.keys();
  else if (['1', '2', '3'].includes(e.key)) RUN.view(VIEWS[e.key - 1][0]);
  else if (e.key === '[' && !S.phone) RUN.nav();
});
/** The to-dos a step moves through: the walk's, or those the view lists, in the order it lists them. */
function markSeen(id) {
  const t = item(id);
  if (t && !t.done && !t.gone) { t.unread = false; SRC.seen(id); }
}
function stepIds() {
  if (S.view === 'walk') return walkList().filter(inWalk).map((t) => t.id);
  if (S.view === 'calendar' && S.page >= 0 && S.sel) {
    if (S.poolOrder?.includes(S.sel)) return S.poolOrder.filter(item);
    return [...document.querySelectorAll('.col .blk[data-do="show"]')].map(r => r.dataset.id);
  }
  if (!['work', 'calendar'].includes(S.view)) return [];
  return [...new Set([...document.querySelectorAll('#view :is(.bands,.cal,.cal-p,.pool,.ago) [data-do="show"][data-id]')].map((r) => r.dataset.id))];
}
/** An open to-do's place in the list beside it, in its top bar, and its arrows at the list's ends. */
function placeCard() {
  const pos = document.querySelector('#card [data-pos]'); if (!pos) return;
  const ids = stepIds(), i = ids.indexOf(S.sel), bar = pos.parentElement;
  pos.textContent = i < 0 ? '' : `${num(i + 1)} / ${num(ids.length)}`;
  bar.querySelector('[data-do="step"][data-arg="-1"]').disabled = i <= 0;
  bar.querySelector('[data-do="step"][data-arg="1"]').disabled = i < 0 || i >= ids.length - 1;
}
function step(by) {
  const ids = stepIds();
  if (!ids.length) return;
  const i = ids.indexOf(S.cur), id = ids[Math.min(Math.max(i < 0 ? 0 : i + by, 0), ids.length - 1)];
  S.cur = id; if (S.view !== 'walk' && S.sel) { S.sel = id; markSeen(id); }
  render();
  if (S.view !== 'walk') { const r = document.querySelector(`#view [data-do="show"][data-id="${CSS.escape(id)}"]`); if (r?.offsetParent && !(S.view === 'calendar' && S.sel && (S.page < 0 || S.poolOrder))) r.scrollIntoView({ block: 'nearest' }); if (r?.offsetParent && !S.sel) focusSoon(r); else focusSoon('#card-title'); }
}

/* the calendar: drag a to-do to a time, or back to "No time yet" */
document.addEventListener('dragstart', (e) => { if (grip) { e.preventDefault(); return; } const b = e.target.closest?.('[data-drag]'); if (b) { e.dataTransfer.setData('text/plain', b.dataset.drag); e.dataTransfer.effectAllowed = 'move'; } });
document.addEventListener('dragend', () => { gripEnded = Date.now(); }); // a drag that ends is not a press on what was dragged
document.addEventListener('dragover', (e) => { const z = e.target.closest?.('[data-drop]'); if (z) { e.preventDefault(); z.setAttribute('data-over', ''); } });
document.addEventListener('dragleave', (e) => { e.target.closest?.('[data-drop]')?.removeAttribute('data-over'); });
document.addEventListener('drop', (e) => {
  const z = e.target.closest?.('[data-drop]'); if (!z) return; e.preventDefault(); z.removeAttribute('data-over');
  const id = e.dataTransfer.getData('text/plain'), t = item(id); if (!t) return;
  if (!z.dataset.drop) return clearPlan(id);
  const cur = slotOf(t), len = cur ? cur.e - cur.s : lenOf(t), box = z.getBoundingClientRect(), px = box.height / (H1 - H0);
  const s = Math.max(H0 * 60, Math.min(Math.round((((e.clientY - box.top) / px) * 60 + H0 * 60 - len / 2) / 15) * 15, H1 * 60 - len)), day = DAYS.find((x) => x.key === z.dataset.drop);
  changes.change(`Planned ${day.key === D.today ? 'today' : day.short}, ${hm(s)}`, (db) => { const x = db.items.find((y) => y.id === id); x.slot = { day: day.key, s, e: s + len, set: true }; x.day = day.key; if (day.key !== D.today) x.ready = false; });
});
function fitScreen() { S.phone = PHONE.matches; }
matchMedia('(max-width: 1100px)').addEventListener('change', () => render());
PHONE.addEventListener('change', () => { fitScreen(); render(); });
fitScreen();
// Keep the Key trigger mounted. The same time control ends Work on a phone.
function stamp() {
  return '<button type="button" class="k-button" data-variant="ghost" data-size="s" data-asof data-do="refresh"></button>';
}
const grass = `<svg class="grass" viewBox="0 0 48 24" aria-hidden="true" focusable="false">
  <path d="M7 25Q6 21 2 18Q8 19 10 25ZM11 25Q10 19 14 15Q13 21 13 25Z"/>
  <path d="M23 25Q22 18 17 14Q23 15 26 25ZM26 25Q25 16 31 10Q28 17 29 25Z"/>
  <path d="M30 25Q31 20 38 17Q34 21 33 25ZM40 25Q41 21 45 20L42 25Z"/>
</svg>`;
$('status').innerHTML = `${stamp()}<span class="grow">${grass}</span><ui-popover-trigger for="keys-pop"><button type="button" class="k-button" data-variant="ghost" data-size="s" data-keys>Key<kbd>?</kbd></button></ui-popover-trigger>`;
/* The footer's one line: when the automation last ran ("Fetched 07:55") and, after it, a source that run could not
   read in full. Without a run (a record no run has written to) it is the time of the data. */
function asOfParts() {
  // the last visit's copy, shown while Notion is read again (or, when that read failed, with the time it is from)
  if (D?.kept) return { html: D.kept === 'updating' ? 'Showing your last visit · updating…' : `Showing your last visit, ${esc(D.asOf)}`, title: `Read from Notion ${D.asOf}.` };
  const run = D?.run, took = D?.took ? `, in ${(D.took.ms / 1000).toFixed(1)} s over ${num(D.took.calls)} calls (longest: ${D.took.slow}, ${num(D.took.slowCalls)})` : '';
  if (!run) return { html: D?.asOf ? `As of ${esc(D.asOf)}` : D ? 'A snapshot' : 'Fetching…', title: '' };
  const when = run.day === D.today ? run.time : `${dayShort(run.day)}, ${run.time}`, lost = run.missed.length ? `${run.missed.length > 2 ? `${num(run.missed.length)} sources` : run.missed.join(' and ')} not fully read` : '';
  return { html: `Fetched ${esc(when)}${lost ? ` · <span class="lost">${esc(lost)}</span>` : ''}`, title: `The automation’s last run. The page read Notion ${D.asOf}${took}.` };
}
function asOf() {
  const a = asOfParts(), failed = D && SRC.readFailed();
  for (const el of document.querySelectorAll('[data-asof]')) {
    if (el === tipFor) hideTip();
    el.hidden = !D;
    el.innerHTML = `<span>${a.html}</span>${failed ? ' <strong>Try again</strong>' : ''}`;
    el.title = `Fetch again. ${a.title}`.trim();
    el.setAttribute('aria-label', `${el.firstChild.textContent}. ${failed ? 'Try again' : 'Fetch again'}`);
  }
}
RUN.refresh = () => SRC.refresh();
RUN.retry = () => SRC.retry();
asOf();
render();
// The source's hooks into the page: new data, a message, what stops the first read, preferences that arrived later.
// Every redraw the page starts on its own (new data, late preferences) goes through renderFree: while the person is
// typing or choosing (a field in focus, a menu, the planner, a popover or the search open, a drag under way) the data is
// taken in at once but the redraw waits, so it never empties a field, moves the focus or closes a menu under them.
const busy = () => !!(document.activeElement?.closest?.('input, textarea, [contenteditable]') || document.querySelector('ui-menu[data-open], ui-popover[data-open]:not(#keys-pop), ui-menu-content:not([hidden])') || planner.open || $('cmdk').open || grip || splitDrag || pull);
/** A redraw that waits until the person is done typing or choosing (one at a time, however often it is asked for). */
let freeTimer = 0;
const renderFree = () => { clearTimeout(freeTimer); if (busy()) freeTimer = setTimeout(renderFree, 500); else render(); };
// A message from the source, by its id when it has one (a later one with the same id takes its place): an error stays,
// with Retry when there is something to try again; a note stays until it is answered; "ok" is a passing success.
const say = (s) => toast(s.title, { tone: s.kind === 'ok' ? 'success' : s.kind === 'error' ? 'error' : undefined, ...(s.id ? { id: s.id } : {}), ...(s.kind === 'note' ? { duration: Infinity } : {}), ...(s.retry ? { action: { label: 'Retry', onAction: s.retry } } : {}) });
SRC.start({
  adopt: (d) => { adopt(d); renderFree(); },
  status: (s) => { if (s?.kind === 'note' || s?.kind === 'ok') { if (D) say(s); return; } S.status = s; if (!D) render(); else if (s?.kind === 'error') say(s); asOf(); },
  // preferences read late: the theme at once; the redraw they need waits while the person types or chooses
  prefs: () => { readLists(); Object.assign(S.shut, SRC.pref('shut') || {}); keptTheme(); keptRange(); if (SRC.pref('navShut') != null) S.navShut = SRC.pref('navShut') !== false; const w = Number(SRC.pref('listW')); if (w > 0) S.listW = w; if (D) renderFree(); },
  // the data is taken down (the last visit's copy, when Notion's door turns out closed): the page says why, as before a first read
  drop: (s) => { planner.close(); $('cmdk').open = false; D = null; DB = { items: [] }; S.cur = S.sel = null; S.status = s; render(); asOf(); },
  asOf,
});
}
