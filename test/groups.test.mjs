// A to-do's standing and Work's grouping (app/groups.mjs). Made-up to-dos only.
//   node --test test/groups.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { FOCUS, GROUPS, LISTS, byDay, dayOf, focusKey, groupsOf, inWalk, listControls, live, oldFolds, onToday, overdue, partOf, personKey, readyOf, scopeOf, stateOf } from '../app/groups.mjs';

const TODAY = '2026-12-04';
const todo = (id, over = {}) => ({ id, title: `To-do ${id}`, state: 'todo', pri: null, area: 'Design system', type: 'Review', people: [], due: null, ready: false, slot: null, start: { kind: 'do' }, ...over });
const late = { late: true, text: 'Due Tue 1 Dec' }, dueToday = { late: true, text: 'Due today' };
const message = { kind: 'message', to: 'Mo', text: 'Hi Mo' };
const at = (s, day = TODAY) => ({ day, s, e: s + 30, set: true });
/** The page's suggested slots stand in as a plain map; a to-do's own time comes first, as on the page. */
const slots = (sug = {}) => (t) => (t.slot?.set ? t.slot : sug[t.id] || null);
const group = (list, by, over = {}) => groupsOf(list, { by, today: TODAY, slotOf: slots(), ...over });
const shape = (groups) => groups.map((g) => [g.label, g.items.map((t) => t.id)]);

test('a to-do’s standing: live, in a walk, its state, its part of the pile', () => {
  assert.deepEqual([todo('a'), todo('b', { done: 'Done' }), todo('c', { gone: true }), todo('d', { snz: { day: '2026-12-07', min: 540 } })].map(live), [true, false, false, false]);
  assert.deepEqual([todo('a'), todo('b', { acted: 'Sent · waiting on Mo' })].map(inWalk), [true, false]);
  assert.deepEqual([todo('a', { state: 'flight' }), todo('b', { state: 'flight', done: 'Done' }), todo('c', { gone: true }), todo('d', { state: 'waiting', snz: { day: '2026-12-07', min: 540 } })].map(stateOf), ['flight', 'done', 'gone', 'snz']);
  assert.deepEqual(['todo', 'flight', 'waiting', 'maybe', 'anything else'].map((state) => partOf({ state })), ['todo', 'flight', 'waiting', 'maybe', 'todo']);
});

test('on today: prepared for today, or planned into it by the owner; late is past the day, not due today', () => {
  assert.equal(onToday(todo('a', { ready: true }), TODAY), true);
  assert.equal(onToday(todo('b', { slot: at(600) }), TODAY), true);
  assert.ok(!onToday(todo('c', { slot: at(600, '2026-12-07') }), TODAY));
  assert.ok(!onToday(todo('d', { slot: { day: TODAY, s: 600, e: 630 } }), TODAY), 'a slot the owner did not set is a suggestion');
  // the owner's plan comes before being prepared: a reply drafted is prepared at every read, wherever it was planned
  assert.equal(onToday(todo('e', { ready: true, slot: at(600, '2026-12-07') }), TODAY), false, 'prepared, and planned by the owner for a later day');
  assert.equal(onToday(todo('f', { ready: true, slot: at(600) }), TODAY), true, 'prepared, and planned today');
  assert.equal(onToday(todo('g', { ready: true, slot: at(600, '2026-12-02') }), TODAY), true, 'prepared, its plan on a day gone by: still to do today');
  assert.deepEqual([todo('a', { due: late }), todo('b', { due: dueToday }), todo('c')].map(overdue), [true, false, false]);
});

test('the day a to-do is on: today when prepared, the coming day it was put on, and from a day off the next working day', () => {
  assert.equal(dayOf(todo('a', { ready: true }), TODAY), TODAY, 'prepared, on a working day');
  assert.equal(dayOf(todo('b', { day: '2026-12-08' }), TODAY), '2026-12-08', 'put on a coming day');
  assert.equal(dayOf(todo('c', { day: '2026-12-02' }), TODAY), null, 'a day gone by is no day');
  assert.equal(dayOf(todo('d'), TODAY), null);
  // a Saturday and a Sunday: what is prepared for today is done on Monday, where Plan ahead's days begin
  for (const off of ['2026-12-05', '2026-12-06']) {
    assert.equal(dayOf(todo('e', { ready: true }), off), '2026-12-07', `prepared on ${off}`);
    assert.equal(onToday(todo('e', { ready: true }), off), true, 'and still today’s work, as Work says');
    assert.equal(dayOf(todo('f', { ready: true, slot: at(600, off) }), off), off, 'the owner’s own time on the day off stays there');
    assert.equal(dayOf(todo('g', { ready: true, slot: at(600, '2026-12-09') }), off), '2026-12-09', 'the owner’s plan for a later day');
    assert.equal(dayOf(todo('h', { ready: true, slot: at(600, '2026-12-03') }), off), '2026-12-07', 'a plan gone by, still prepared');
  }
  assert.equal(dayOf(todo('i', { day: '2026-12-05' }), TODAY), '2026-12-07', 'put on a coming Saturday: the Monday after');
});

test('what is ready follows the draft’s kind, and nothing is ready once it was acted on', () => {
  const ready = (start, over = {}) => readyOf(todo('a', { start, ...over }));
  assert.deepEqual([ready(message), ready({ ...message, nudge: true }), ready({ ...message, word: 'email' })], ['reply', 'nudge', 'email']);
  assert.deepEqual([ready({ kind: 'agent', copy: 'A brief', sheet: 'brief' }), ready({ kind: 'review', copy: 'A sheet', sheet: 'prep' }), ready({ kind: 'do', copy: 'A sheet', sheet: 'prep' }), ready({ kind: 'do', copy: 'A sheet', sheet: 'decision' })], ['brief', 'review', 'prep', 'decision']);
  assert.deepEqual([ready({ kind: 'do' }), ready({ kind: 'do', copy: 'Words', sheet: 'unknown' }), ready({ ...message, ask: true }), ready(message, { acted: 'Sent · waiting on Mo' }), ready(message, { done: 'Done' })], [null, null, null, null, null]);
});

test('today by hand: what the person put on today is in its group whatever else it is, in their own order', () => {
  const picked = new Set(['late', 'next']);
  assert.equal(focusKey(todo('late', { due: late }), TODAY, picked), 'ready', 'put on today by hand, a late to-do is in today\'s group');
  assert.equal(focusKey(todo('next'), TODAY, picked), 'ready'); assert.equal(focusKey(todo('other'), TODAY, picked), 'todo');
  const list = [todo('a', { start: message }), todo('b', { slot: at(600) }), todo('c', { start: message, pri: 'high' }), todo('next'), todo('late', { due: late }), todo('other')];
  const today = (over) => group(list, 'focus', over).find((g) => g.id === 'ready').items.map((x) => x.id);
  assert.deepEqual(today({}), ['b', 'c', 'a'], 'with no order of their own: the day\'s order, and nothing put there by hand');
  assert.deepEqual(today({ picked }), ['late', 'b', 'next', 'c', 'a'], 'picked ones join, in the day\'s order: the late one first, and one put on today counts as on today');
  assert.deepEqual(today({ picked, hand: ['next', 'a', 'b'] }), ['next', 'a', 'b', 'late', 'c'], 'their order first; what they have not placed follows in the day\'s order');
  assert.deepEqual(today({ picked, hand: ['gone', 'late', 'c', 'b', 'a', 'next'] }), ['late', 'c', 'b', 'a', 'next'], 'an id no longer there is passed over');
  assert.deepEqual(group(list, 'area', { picked, hand: ['next', 'a'] })[0].items.map((x) => x.id), group(list, 'area', { picked })[0].items.map((x) => x.id), 'other groupings do not take the hand order');
  assert.deepEqual(group(list, 'area', { picked })[0].items.map((x) => x.id), ['late', 'b', 'next', 'c', 'a', 'other'], 'and there, one put on today sorts with what is on today');
  assert.equal(focusKey(todo('next', { slot: at(600, '2026-12-07') }), TODAY, picked), 'todo', 'planned by the person for a later day, a to-do is not put on today');
});

test('Focus: the first matching group takes the to-do', () => {
  const key = (over) => focusKey(todo('a', over), TODAY);
  assert.equal(key({ due: late, start: message, state: 'flight' }), 'due', 'late comes before ready and in flight');
  assert.equal(key({ due: dueToday, state: 'waiting' }), 'due', 'due today counts as late or due today');
  assert.equal(key({ start: message, state: 'flight' }), 'ready', 'a draft comes before in flight');
  assert.equal(key({ slot: at(600), state: 'waiting' }), 'ready', 'planned today by the owner');
  assert.equal(key({ slot: at(600, '2026-12-07'), state: 'flight' }), 'flight', 'planned on another day');
  assert.equal(key({ slot: { day: TODAY, s: 600, e: 630 }, state: 'maybe' }), 'maybe', 'a suggestion alone is no plan');
  assert.equal(key({ ready: true }), 'todo', 'on today by its day alone, with nothing drafted');
  assert.equal(key({ start: message, acted: 'Sent · waiting on Mo', state: 'waiting' }), 'waiting', 'its draft was sent');
  assert.deepEqual(['flight', 'todo', 'waiting', 'maybe'].map((state) => key({ state })), ['flight', 'todo', 'waiting', 'maybe']);
});

test('Focus: the groups come in Focus’s order, with its names, and only those that hold something', () => {
  const list = [todo('m', { state: 'maybe' }), todo('w', { state: 'waiting' }), todo('t'), todo('f', { state: 'flight' }), todo('r', { start: message }), todo('d', { due: dueToday }), todo('gone', { gone: true })];
  const groups = group(list, 'focus');
  assert.deepEqual(shape(groups), [['Late or due today', ['d']], ['Ready or planned today', ['r']], ['In flight', ['f']], ['Up next', ['t']], ['Waiting on others', ['w']], ['Maybe', ['m']]]);
  assert.deepEqual(groups.map((g) => g.label), Object.values(FOCUS));
  assert.deepEqual(groups.map((g) => g.key), ['work:focus:due', 'work:focus:ready', 'work:focus:flight', 'work:focus:todo', 'work:focus:waiting', 'work:focus:maybe']);
  assert.deepEqual(shape(group([todo('w', { state: 'waiting' }), todo('d', { due: late })], 'focus')), [['Late or due today', ['d']], ['Waiting on others', ['w']]]);
});

test('the heading sums: every live to-do is in exactly one group, in every grouping', () => {
  const list = [
    todo('a', { people: ['Mo', 'Lea'], pri: 'high', due: late }), todo('b', { people: ['Lea', 'Mo'], area: 'Website', type: 'Decision', state: 'flight' }),
    todo('c', { people: ['Mo'], pri: 'low', area: '', type: '', state: 'waiting' }), todo('d', { state: 'maybe', start: message }), todo('e', { done: 'Done' }), todo('f', { snz: { day: '2026-12-07', min: 540 } }),
  ];
  for (const by of Object.keys(GROUPS)) {
    const groups = group(list, by), ids = groups.flatMap((g) => g.items.map((t) => t.id));
    assert.equal(groups.reduce((n, g) => n + g.items.length, 0), 4, by);
    assert.deepEqual([...ids].sort(), ['a', 'b', 'c', 'd'], `${by}: each once, none closed or snoozed`);
  }
});

test('inside a group: late, due today, on today, the rest; in each, by time, then what has no time; high priority; then as they came', () => {
  const list = [
    todo('rest-2'), todo('rest-high', { pri: 'high' }), todo('today-1100', { slot: at(660) }), todo('today-no-time', { ready: true }), todo('today-0900', { slot: at(540) }),
    todo('due-today', { due: dueToday }), todo('late', { due: late }), todo('rest-1'), todo('rest-monday', { slot: at(540, '2026-12-07') }), todo('today-suggested', { ready: true }),
  ];
  const slotOf = slots({ 'today-suggested': { day: TODAY, s: 600, e: 630 } });
  assert.deepEqual(group(list, 'area', { slotOf })[0].items.map((t) => t.id), ['late', 'due-today', 'today-0900', 'today-suggested', 'today-1100', 'today-no-time', 'rest-monday', 'rest-high', 'rest-2', 'rest-1']);
  assert.deepEqual([...list].sort(byDay(TODAY, slotOf)).map((t) => t.id).slice(0, 3), ['late', 'due-today', 'today-0900'], 'the same order outside a group');
});

test('inside a group, ordered by priority: high, medium, low, none, each in the day’s order', () => {
  const list = [todo('none'), todo('low', { pri: 'low' }), todo('medium-late', { pri: 'medium', due: late }), todo('high', { pri: 'high' }), todo('medium', { pri: 'medium' }), todo('none-late', { due: late })];
  assert.deepEqual(group(list, 'area', { order: 'priority' })[0].items.map((t) => t.id), ['high', 'medium-late', 'medium', 'low', 'none-late', 'none']);
  assert.deepEqual(group(list, 'area')[0].items.map((t) => t.id), ['medium-late', 'none-late', 'high', 'none', 'low', 'medium'], 'the default order');
});

test('Person: the group that takes a to-do is whom it waits on, else the first of its people, else nobody', () => {
  const lead = (over) => personKey(todo('a', over));
  assert.equal(lead({ people: ['Mo', 'Lea'] }), 'Mo', 'the first of its people, in the record’s order');
  assert.equal(lead({ people: ['Lea', 'Mo'] }), 'Lea');
  assert.equal(lead({}), '', 'nobody: Just me');
  const waits = (waitingOn, people = ['Mo', 'Lea']) => lead({ state: 'waiting', waitingOn, people });
  assert.equal(waits('Lea'), 'Lea', 'waiting on one of its people: that one, though another is listed first');
  assert.deepEqual([waits('lea'), waits('Lea (the last line)'), waits('Lea Okafor'), waits('Lea, then legal'), waits('Lea', ['Mo', 'Lea Okafor'])], ['Lea', 'Lea', 'Lea', 'Lea', 'Lea Okafor'], 'matched by first name, as its people name them');
  assert.equal(waits('juno@example.com', ['Mo', 'juno@example.com']), 'juno@example.com', 'a name written the same way');
  assert.deepEqual([waits('Noor'), waits('Noor Haddad'), waits('Noor (the wording)'), waits('Noor', [])], ['Noor', 'Noor Haddad', 'Noor', 'Noor'], 'someone not among its people, named on their own: as written');
  const known = (waitingOn) => personKey(todo('a', { state: 'waiting', waitingOn, people: ['Mo'] }), ['Mo', 'Noor', 'Lea Okafor']);
  assert.deepEqual([known('Noor Haddad'), known('Noor'), known('Lea'), known('Lea Okafor (her notes)')], ['Noor', 'Noor', 'Lea Okafor', 'Lea Okafor'], 'one of the record’s people, in full or by first name: that person');
  assert.deepEqual([known('Customer Success'), known('The Board'), known('Dr. Smith')], ['Customer Success', 'The Board', 'Dr. Smith'], 'a name the record does not know stays whole: a team is never cut to its first word');
  assert.equal(waits('noor@example.com'), 'noor@example.com', 'or by an address, as written');
  assert.deepEqual([waits('the agency'), waits('Lea’s manager'), waits('legal, for the last line'), waits('2 approvals'), waits('')], ['Mo', 'Mo', 'Mo', 'Mo', 'Mo'], 'words that name nobody: the first of its people');
  assert.equal(waits('the agency', []), '', 'and with no people, nobody');
  assert.equal(lead({ people: ['Mo', 'Lea'], waitingOn: 'Lea' }), 'Mo', 'not waiting: whom it waited on once is not read');
  assert.equal(lead({ state: 'flight', people: ['Mo', 'Lea'], waitingOn: 'Lea' }), 'Mo');
});

test('by Person: one person a group, a shared to-do once under one of them; Just me last', () => {
  const list = [todo('a', { people: ['Mo', 'Lea'] }), todo('b', { people: ['Lea', 'Mo', 'Mo'] }), todo('c', { people: ['Mo'] }), todo('d'), todo('e'), todo('f'),
    todo('g', { people: ['Mo', 'Lea'], state: 'waiting', waitingOn: 'Lea (her review)' }), todo('h', { state: 'waiting', waitingOn: 'Noor Haddad' })];
  const groups = group(list, 'person', { people: ['Mo', 'Lea', 'Noor'] });
  assert.deepEqual(shape(groups), [['Lea', ['b', 'g']], ['Mo', ['a', 'c']], ['Noor', ['h']], ['Just me', ['d', 'e', 'f']]]);
  assert.deepEqual(shape(group(list, 'person')).map(([label]) => label), ['Lea', 'Mo', 'Noor Haddad', 'Just me'], 'told none of the record’s people, a name stays as written');
  assert.deepEqual(groups.map((g) => [g.id, g.missing, g.by]), [['Lea', false, 'person'], ['Mo', false, 'person'], ['Noor', false, 'person'], ['', true, 'person']]);
  assert.deepEqual(groups.map((g) => g.key), ['work:person:Lea', 'work:person:Mo', 'work:person:Noor', 'work:person:']);
  assert.ok(groups.every((g) => !g.label.includes('+')), 'never the people together');
});

test('by Area and by Work type: the largest first, a tie by name, what has none last', () => {
  const list = [todo('a', { area: 'Website' }), todo('b', { area: '' }), todo('c', { area: '' }), todo('d', { area: '' }), todo('e', { area: 'Brand' }), todo('f'), todo('g')];
  assert.deepEqual(shape(group(list, 'area')), [['Design system', ['f', 'g']], ['Brand', ['e']], ['Website', ['a']], ['No area', ['b', 'c', 'd']]]);
  const types = [todo('a', { type: 'Decision' }), todo('b', { type: null }), todo('c'), todo('d', { type: 'Decision' })];
  assert.deepEqual(shape(group(types, 'type')), [['Decision', ['a', 'd']], ['Review', ['c']], ['No type', ['b']]]);
  assert.equal(group(types, 'type', { which: 'pool' })[0].key, 'pool:type:Decision', 'No time yet keeps its own folds');
});

test('by Team: a to-do under its team as the record names it, the largest first, a tie by name, No team last', () => {
  const items = [todo('a', { team: 'Harbour' }), todo('b', { team: 'Lantern' }), todo('c', { team: 'Lantern' }), todo('d', { team: null }), todo('e'), todo('f', { team: '' }), todo('g', { team: 'Anvil' }), todo('h', { team: 'Lantern', done: 'Done' })];
  assert.deepEqual(shape(group(items, 'team')), [['Lantern', ['b', 'c']], ['Anvil', ['g']], ['Harbour', ['a']], ['No team', ['d', 'e', 'f']]]);
  const groups = group(items, 'team');
  assert.deepEqual(groups.map((g) => [g.id, g.key, g.by, g.missing]), [['Lantern', 'work:team:Lantern', 'team', false], ['Anvil', 'work:team:Anvil', 'team', false], ['Harbour', 'work:team:Harbour', 'team', false], ['', 'work:team:', 'team', true]], 'a group knows its team by name: the page draws the team\'s cut from it, or none for a team its edition did not bring');
  assert.deepEqual(shape(group([todo('a'), todo('b', { team: null })], 'team')), [['No team', ['a', 'b']]], 'a record with no teams is one group');
  assert.deepEqual(shape(group([todo('a', { team: 'Harbour' }), todo('b'), todo('c'), todo('d')], 'team')), [['Harbour', ['a']], ['No team', ['b', 'c', 'd']]], 'No team is last however large');
});

test('by Priority and by Status: each in its own order, whatever the sizes', () => {
  const list = [todo('a'), todo('b'), todo('c', { pri: 'low' }), todo('d', { pri: 'high' }), todo('e', { pri: 'medium' })];
  assert.deepEqual(shape(group(list, 'priority')), [['High', ['d']], ['Medium', ['e']], ['Low', ['c']], ['No priority', ['a', 'b']]]);
  const states = [todo('m', { state: 'maybe' }), todo('w1', { state: 'waiting' }), todo('w2', { state: 'waiting' }), todo('f', { state: 'flight' }), todo('t', { due: late }), todo('odd', { state: 'unknown' })];
  assert.deepEqual(shape(group(states, 'state')), [['Not started', ['t', 'odd']], ['In flight', ['f']], ['Waiting', ['w1', 'w2']], ['Maybe', ['m']]]);
});

test('what Work lists: the open to-dos, of one area when one is chosen, or what was fetched', () => {
  const items = [todo('a'), todo('b', { area: 'Website' }), todo('c', { done: 'Done' })];
  const f = { new: [items[0]], news: [items[1]], done: [{ key: 'c' }] };
  assert.deepEqual(scopeOf(items, f, false, null).map((t) => t.id), ['a', 'b']);
  assert.deepEqual(scopeOf(items, f, undefined, 'Website').map((t) => t.id), ['b']);
  assert.deepEqual(scopeOf(items, f, true, 'Website').map((t) => t.id), ['a', 'b'], 'the fetched filter: new, then with news, whatever the area');
  assert.deepEqual([scopeOf(items, f, 'new', null), scopeOf(items, f, 'news', null), scopeOf(items, f, 'done', null)].map((l) => l.map((t) => t.id)), [['a'], ['b'], []], 'done for you is listed apart');
});

test('list controls with nothing stored: the defaults', () => {
  assert.deepEqual(listControls('work', undefined), { pills: ['focus', 'person', 'area', 'priority'], sequence: ['focus', 'person', 'area', 'priority', 'type', 'state'], first: 'focus', order: 'smart', activity: false });
  assert.deepEqual(listControls('pool', null), { pills: ['area', 'state', 'type'], sequence: ['area', 'state', 'type'], first: 'area', order: 'smart', activity: false });
  assert.notEqual(listControls('work').pills, LISTS.work, 'a copy: changing the controls leaves the defaults');
});

test('stored list controls: unknown keys dropped, missing ones filled in, the stored order kept', () => {
  const got = listControls('work', { pills: ['state', 'board', 'area', 'state'], sequence: ['state', 'board', 'area'], first: 'area', order: 'priority', activity: 1 });
  assert.deepEqual(got, { pills: ['state', 'area'], sequence: ['state', 'area', 'focus', 'person', 'priority', 'type'], first: 'area', order: 'priority', activity: true });
  assert.deepEqual(listControls('work', { pills: ['board'], first: 'board', order: 'newest' }), { pills: ['focus', 'person', 'area', 'priority'], sequence: ['focus', 'person', 'area', 'priority', 'type', 'state'], first: 'focus', order: 'smart', activity: false }, 'no known pill left: the defaults');
  assert.equal(listControls('work', { pills: ['person', 'area'], first: 'focus' }).first, 'person', 'the grouping to open with must be a pill shown');
  assert.deepEqual(listControls('work', { pills: 'area', sequence: 'area' }).pills, ['focus', 'person', 'area', 'priority'], 'a stored value of the wrong kind');
  // No time yet offers three groupings; Work's others are unknown to it
  assert.deepEqual(listControls('pool', { pills: ['focus', 'type'], sequence: ['type', 'focus'] }), { pills: ['type'], sequence: ['type', 'area', 'state'], first: 'type', order: 'smart', activity: false });
  // with no stored sequence, the pills shown lead it
  assert.deepEqual(listControls('work', { pills: ['priority', 'focus'] }).sequence, ['priority', 'focus', 'person', 'area', 'type', 'state']);
});

test('Team is a choice only where the edition brings teams: after Priority, off until ticked, and dropped where it is not offered', () => {
  assert.equal(GROUPS.team, 'Team');
  assert.deepEqual(Object.keys(GROUPS), ['focus', 'person', 'area', 'priority', 'team', 'type', 'state']);
  // not offered (the open edition): never a pill, never in the sequence, whatever is stored
  for (const stored of [undefined, { pills: ['team', 'area'], sequence: ['team', 'area', 'focus'], first: 'team' }]) {
    const c = listControls('work', stored);
    assert.ok(!c.pills.includes('team') && !c.sequence.includes('team') && c.first !== 'team', JSON.stringify(stored));
  }
  assert.deepEqual(listControls('work', { pills: ['team'], first: 'team' }), listControls('work', undefined), 'a stored Team alone leaves the defaults');
  // offered: in the sequence after Priority, not a pill until the person ticks it
  assert.deepEqual(listControls('work', undefined, { team: true }), { pills: ['focus', 'person', 'area', 'priority'], sequence: ['focus', 'person', 'area', 'priority', 'team', 'type', 'state'], first: 'focus', order: 'smart', activity: false });
  assert.deepEqual(listControls('work', { pills: ['area', 'priority'], sequence: ['state', 'priority', 'area', 'focus', 'person', 'type'], first: 'area' }, { team: true }).sequence, ['state', 'priority', 'team', 'area', 'focus', 'person', 'type'], 'a sequence stored before teams: Team right after Priority, wherever the person moved Priority');
  assert.deepEqual(listControls('work', { pills: ['area'], sequence: ['state', 'priority', 'area', 'focus', 'person', 'type'] }, { team: true }).pills, ['area'], 'and still off');
  // ticked, moved and chosen to open with: kept as stored
  const mine = listControls('work', { pills: ['team', 'focus'], sequence: ['team', 'focus', 'person', 'area', 'priority', 'type', 'state'], first: 'team' }, { team: true });
  assert.deepEqual([mine.pills, mine.sequence, mine.first], [['team', 'focus'], ['team', 'focus', 'person', 'area', 'priority', 'type', 'state'], 'team']);
  assert.deepEqual(listControls('pool', { pills: ['team', 'area'] }, { team: true }), { pills: ['area'], sequence: ['area', 'state', 'type'], first: 'area', order: 'smart', activity: false }, 'No time yet has no Team');
});

test('folds a version 7 page stored are read as the groups they meant, when a name can mean only one', () => {
  const items = [todo('a', { area: 'Website', type: 'Review', people: ['Mo'] }), todo('b', { area: 'Planning', type: 'Planning', people: ['Lea', 'Mo'] }), todo('c', { area: '', type: null })];
  const stored = { done: true, snz: false, waiting: true, maybe: false, Website: true, Review: true, Mo: true, Planning: true, 'No area': true, 'No one else': true, 'Gone since': true, 'pool:area:Website': true, 'pool:area:No area': true, 'pool:state:Not started': true, 'pool:type:No type': true, 'work:focus:due': true };
  assert.deepEqual(oldFolds(stored, items), { 'work:state:waiting': true, 'work:area:Website': true, 'work:type:Review': true, 'work:person:Mo': true, 'work:area:': true, 'work:person:': true, 'pool:area:': true, 'pool:state:todo': true, 'pool:type:': true },
    'Planning is an area and a work type, so it is left; an open group, a name no to-do has, Done and Snoozed add nothing');
  // each key is the one the group has today
  const key = (by, id, which = 'work') => groupsOf(items, { which, by, today: TODAY, slotOf: slots() }).find((g) => g.id === id).key;
  assert.deepEqual([key('area', 'Website'), key('area', ''), key('type', 'Review'), key('person', 'Mo'), key('person', ''), key('state', 'todo', 'pool'), key('type', '', 'pool')], ['work:area:Website', 'work:area:', 'work:type:Review', 'work:person:Mo', 'work:person:', 'pool:state:todo', 'pool:type:']);
  // a group folded or opened since keeps what it was given: the old name does not come back over it
  assert.deepEqual(oldFolds({ Website: true, 'work:area:Website': false, waiting: true, 'work:state:waiting': true }, items), {});
  assert.deepEqual(oldFolds(undefined, items), {});
});

test('folds stored when Person grouped the people together: one person’s and Just me’s are kept, open or folded', () => {
  const items = [todo('a', { people: ['Mo'] }), todo('b', { people: ['Lea', 'Mo'] }), todo('c')];
  const stored = { 'work:person:["Mo"]': true, 'work:person:["Lea"]': false, 'work:person:[]': true, 'work:person:["Lea","Mo"]': true, 'work:person:[not a list': true, 'work:person:Juno': true, 'work:area:Website': true };
  assert.deepEqual(oldFolds(stored, items), { 'work:person:Mo': true, 'work:person:Lea': false, 'work:person:': true }, 'a group of several has no group today; a key of today’s shape is left alone');
  // each key is the one the group has today
  const groups = groupsOf(items, { by: 'person', today: TODAY, slotOf: slots() });
  assert.deepEqual(groups.map((g) => g.key), ['work:person:Lea', 'work:person:Mo', 'work:person:']);
  // a fold given since under today's key is not overwritten, by this page's old key or by a version 7 name
  assert.deepEqual(oldFolds({ 'work:person:["Mo"]': true, 'work:person:Mo': false }, items), {});
  assert.deepEqual(oldFolds({ Mo: true, 'work:person:["Mo"]': false }, items), { 'work:person:Mo': false }, 'the later page’s fold comes before the earlier one’s');
});
