// The owner's changes to a to-do and a read taken into the sitting (app/changes.mjs). Made-up to-dos only.
//   node --test test/changes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as edit from '../app/changes.mjs';
import { toWrites } from '../app/record/shape.mjs';

const TODAY = '2026-12-04';
const todo = (id, over = {}) => ({ id, title: `To-do ${id}`, state: 'todo', waitingOn: null, waitingSince: null, ready: false, day: null, slot: null, start: { kind: 'do', label: 'Next step', act: 'Mark done' }, ...over });
const message = (id, over = {}) => todo(id, { ready: true, start: { kind: 'message', to: 'Mo', where: '#kit-crew', text: 'Hi Mo', prep: 'draft-1', then: 'Mark sent' }, ...over });
/** The page's data as a read gives it: open to-dos, those closed in the window, the done list. */
const read = ({ items = [], ended = [], closed = [] } = {}) => ({ items, ended, closed });
const closedAs = (t, how = { done: 'Done' }) => ({ ...t, state: 'todo', ...how, ended: true });
/** One change as main.js makes it through change(): what the to-do was is kept first. */
const make = (t, fn) => { edit.remember(t); fn(t); return t; };

test('done, not mine, snooze and wake each touch only their own field', () => {
  const t = todo('a');
  edit.done(t, 1234); assert.deepEqual([t.done, t.doneAt, t.state], ['Done', 1234, 'todo']);
  const u = todo('b'); edit.notMine(u); assert.deepEqual([u.gone, u.done], [true, undefined]);
  const v = todo('c'); edit.snooze(v, { day: '2026-12-07', min: 540 }); assert.deepEqual(v.snz, { day: '2026-12-07', min: 540 });
  edit.wake(v); assert.equal(v.snz, null);
});

test('sent: it waits on whom the message went to, from now, and keeps its line', () => {
  const t = message('a');
  edit.sent(t, '2026-12-04T09:40:00.000Z');
  assert.deepEqual([t.state, t.waitingOn, t.waitingSince, t.acted], ['waiting', 'Mo', '2026-12-04T09:40:00.000Z', 'Sent · waiting on Mo']);
  assert.deepEqual(t.start, { kind: 'do', label: 'Waiting for', text: 'Mo to answer', act: 'They replied' }, 'the draft is no longer its next step');
});

test('a start taken back leaves a message sent before it sent, and a plan given since', () => {
  const t = message('a');
  edit.remember(t); edit.sent(t, '2026-12-04T09:40:00.000Z');
  edit.remember(t); edit.started(t, 'Claude Code');
  const slot = { day: '2026-12-07', s: 600, e: 660, set: true }; Object.assign(t, { day: '2026-12-07', slot });
  edit.putBack(t);
  assert.deepEqual([t.state, t.waitingOn, t.waitingSince, t.acted, t.flightBy, t.day], ['waiting', 'Mo', '2026-12-04T09:40:00.000Z', 'Sent · waiting on Mo', null, '2026-12-07']);
  assert.equal(t.slot, slot);
  edit.putBack(t);
  assert.equal(t.start.kind, 'message', 'its earlier line still has its own Undo');
});

test('started: in flight, by the owner, with its line', () => {
  const t = todo('a'); edit.started(t);
  assert.deepEqual([t.state, t.flightBy, t.acted], ['flight', 'you', 'Started · in flight']);
});

test('a state from the menu wakes the to-do, drops its line, and keeps whom it waits on only while waiting', () => {
  const t = todo('a', { state: 'waiting', waitingOn: 'Mo', waitingSince: '2026-12-01T10:00:00.000Z', snz: { day: '2026-12-07', min: 540 }, acted: 'Sent · waiting on Mo' });
  edit.setState(t, 'flight', '2026-12-04T09:40:00.000Z');
  assert.deepEqual([t.state, t.snz, t.acted, t.waitingOn, t.waitingSince], ['flight', null, null, null, null]);
  const u = todo('b', { waitingOn: 'Lea' });
  edit.setState(u, 'waiting', '2026-12-04T09:40:00.000Z');
  assert.deepEqual([u.state, u.waitingOn, u.waitingSince], ['waiting', 'Lea', '2026-12-04T09:40:00.000Z'], 'set to waiting: since now, on whom it already named');
});

test('mine and replied bring a to-do back to Not started', () => {
  const t = todo('a', { state: 'maybe', start: { kind: 'do', ask: true, copy: 'A brief' } }); edit.mine(t);
  assert.deepEqual([t.state, t.start.ask, t.start.kind, t.start.act], ['todo', false, 'agent', 'Copy brief']);
  const u = todo('b', { state: 'maybe', start: { kind: 'do', ask: true } }); edit.mine(u);
  assert.deepEqual([u.start.kind, u.start.act], ['do', 'Mark done']);
  const w = todo('c', { state: 'waiting', waitingOn: 'Mo', waitingSince: '2026-12-01T10:00:00.000Z', acted: 'Sent · waiting on Mo' }); edit.replied(w);
  assert.deepEqual([w.state, w.waitingOn, w.waitingSince, w.acted], ['todo', null, null, null]);
});

test('a plan sets the time and the day together; on another day the to-do leaves today', () => {
  const t = message('a');
  edit.plan(t, { day: '2026-12-07', s: 600, e: 660 }, TODAY);
  assert.deepEqual([t.slot, t.day, t.ready], [{ day: '2026-12-07', s: 600, e: 660, set: true }, '2026-12-07', false]);
  const u = message('b');
  edit.plan(u, { day: TODAY, s: 600, e: 630 }, TODAY);
  assert.deepEqual([u.slot, u.day, u.ready], [{ day: TODAY, s: 600, e: 630, set: true }, TODAY, true], 'planned today, it stays prepared for today');
});

test('a kept suggestion is a plan: a to-do on today only for its draft gets today as its day', () => {
  // the suggestion as the page holds it (main.js, SUG): a day, a start and an end, nothing more
  const t = message('a', { day: null });
  edit.plan(t, { day: TODAY, s: 615, e: 645 }, TODAY);
  assert.deepEqual([t.slot, t.day], [{ day: TODAY, s: 615, e: 645, set: true }, TODAY]);
});

test('a stretch changes the plan on its day and leaves the rest', () => {
  const t = message('a', { day: '2026-12-07', slot: { day: '2026-12-07', s: 600, e: 660, set: true } });
  edit.stretch(t, { day: '2026-12-07', s: 600, e: 690 });
  assert.deepEqual([t.slot, t.day, t.ready], [{ day: '2026-12-07', s: 600, e: 690, set: true }, '2026-12-07', true]);
});

test('Block this time: the time becomes the owner\'s with its event kept; moving or clearing the plan keeps the event', () => {
  const t = message('a', { day: null });
  edit.blocked(t, { day: '2026-12-07', s: 600, e: 630 }, { id: 'ev-1', url: 'https://calendar.google.com/x' }, TODAY);
  assert.deepEqual([t.slot, t.day, t.block], [{ day: '2026-12-07', s: 600, e: 630, set: true }, '2026-12-07', { id: 'ev-1', url: 'https://calendar.google.com/x' }]);
  edit.plan(t, { day: '2026-12-07', s: 600, e: 630 }, TODAY); assert.ok(t.block, 'the same time keeps its event');
  edit.stretch(t, { day: '2026-12-07', s: 600, e: 660 }); assert.equal(t.block.id, 'ev-1');
  edit.plan(t, { day: '2026-12-08', s: 600, e: 660 }, TODAY); assert.equal(t.block.id, 'ev-1');
  edit.unplan(t); assert.equal(t.block.id, 'ev-1');
});

test('No time yet clears the time, the day and being on today', () => {
  const t = message('a', { day: TODAY, slot: { day: TODAY, s: 600, e: 660, set: true } }); edit.unplan(t);
  assert.deepEqual([t.slot, t.day, t.ready], [null, null, false]);
});

test('No time yet holds through a re-read: a drafted reply is not put back on today, until it is planned or the record gives it a day', () => {
  // a reply with no day: the record has nothing to write for "not today", and reads it as prepared for today each time
  const held = [message('a')]; edit.unplan(held[0]);
  const again = () => read({ items: [message('a')] });
  let [a] = edit.merge(held, again(), false);
  assert.deepEqual([a.ready, a.slot, a.day], [false, null, null], 'still off today after the read');
  [a] = edit.merge([a], again(), false);
  assert.equal(a.ready, false, 'and after the next');
  // the record gives it a day, or the owner's own time (set elsewhere): the record is followed again
  assert.equal(edit.merge([a], read({ items: [message('a', { day: TODAY })] }), false)[0].ready, true);
  const planned = edit.merge([a], read({ items: [message('a', { day: '2026-12-07', slot: { day: '2026-12-07', s: 600, e: 660, set: true } })] }), false)[0];
  assert.deepEqual([planned.ready, planned.slot.day], [true, '2026-12-07']);
  assert.equal(edit.merge([planned], again(), false)[0].ready, true, 'the hold ended with it');
  // planned again on the page, it is no longer set aside
  edit.plan(a, { day: TODAY, s: 600, e: 630 }, TODAY);
  assert.equal(edit.merge([a], again(), false)[0].ready, true);
});

test('put back on a closed to-do undoes the close alone: a message sent or a session started before it stays', () => {
  const t = message('a', { day: TODAY });
  make(t, (x) => edit.sent(x, '2026-12-04T09:40:00.000Z'));
  make(t, (x) => edit.done(x, 1234));
  edit.putBack(t);
  assert.deepEqual([t.state, t.waitingOn, t.waitingSince, t.start.kind, t.acted], ['waiting', 'Mo', '2026-12-04T09:40:00.000Z', 'do', 'Sent · waiting on Mo'], 'it waits again, its message still sent');
  assert.deepEqual([t.done, t.doneAt, t.gone, t.ended], [null, null, false, false]);
  // its line is back with it, and that line's Undo is what takes the send back
  edit.putBack(t);
  assert.deepEqual([t.state, t.waitingOn, t.waitingSince, t.start.kind, t.ready, t.day, t.acted, t.was], ['todo', null, null, 'message', true, TODAY, null, undefined]);
  const s = make(make(todo('b'), edit.started), edit.notMine); edit.putBack(s);
  assert.deepEqual([s.state, s.flightBy, s.gone], ['flight', 'you', false], 'started, then not mine, then put back: still started');
  const m = make(make(todo('c', { state: 'maybe', start: { kind: 'do', ask: true } }), edit.mine), (x) => edit.done(x, 1234)); edit.putBack(m);
  assert.deepEqual([m.state, m.start.ask, m.done], ['todo', false, null], 'taken as mine, then done, then put back: still mine');
  const z = make(make(todo('d'), (x) => edit.snooze(x, { day: '2026-12-07', min: 540 })), (x) => edit.done(x, 1234)); edit.putBack(z);
  assert.deepEqual([z.snz, z.done], [null, null], 'put back, a to-do is awake');
});

test('undo on a line: as it was before the change that gave the to-do its line, whatever was done before that', () => {
  // sent, then snoozed: the line says it was sent, and its Undo takes both back
  const t = message('a', { day: TODAY });
  make(t, (x) => edit.sent(x, '2026-12-04T09:40:00.000Z'));
  make(t, (x) => edit.snooze(x, { day: '2026-12-07', min: 540 }));
  edit.putBack(t);
  assert.deepEqual([t.state, t.waitingOn, t.start.kind, t.snz, t.acted, t.was], ['todo', null, 'message', null, null, undefined]);
  // sent, they replied (the line is gone), then snoozed: Undo on the snoozed line wakes it, and the message stays sent
  const u = message('b');
  make(u, (x) => edit.sent(x, '2026-12-04T09:40:00.000Z'));
  make(u, edit.replied);
  make(u, (x) => edit.snooze(x, { day: '2026-12-07', min: 540 }));
  edit.putBack(u);
  assert.deepEqual([u.state, u.start.kind, u.snz], ['todo', 'do', null]);
  // snoozed and woken, planned, then started: Undo of the start keeps the plan made in between
  const v = todo('c');
  make(v, (x) => edit.snooze(x, { day: '2026-12-07', min: 540 })); make(v, edit.wake);
  edit.plan(v, { day: '2026-12-07', s: 600, e: 660 }, TODAY);
  make(v, edit.started);
  edit.putBack(v);
  assert.deepEqual([v.state, v.flightBy, v.slot, v.day], ['todo', null, { day: '2026-12-07', s: 600, e: 660, set: true }, '2026-12-07']);
  const s = make(todo('d'), edit.started); edit.putBack(s);
  assert.deepEqual([s.state, s.flightBy], ['todo', null], 'a to-do started here had no session before');
});

test('an acted line survives a re-read, with what the to-do was before', () => {
  const held = [make(message('a'), (x) => edit.sent(x, '2026-12-04T09:40:00.000Z')), todo('b', { slot: { day: TODAY, s: 600, e: 630 } })];
  // Notion has taken the change: the read gives the to-do waiting, and knows nothing of the line
  const fresh = read({ items: [todo('a', { state: 'waiting', waitingOn: 'Mo', waitingSince: '2026-12-04T09:40:02.000Z' }), todo('b', { slot: { day: TODAY, s: 700, e: 730 } }), todo('new')] });
  const items = edit.merge(held, fresh, false);
  assert.deepEqual(items.map((t) => t.id), ['a', 'b', 'new']);
  assert.equal(items[0].acted, 'Sent · waiting on Mo');
  assert.equal(items[0].was.state, 'todo');
  assert.equal(items[0].waitingSince, '2026-12-04T09:40:02.000Z', 'everything else is as the record has it');
  assert.equal(items[1].slot, null, 'a slot that is not the owner’s own is the page’s to suggest again');
  assert.equal(items[1].acted, undefined);
});

test('a to-do closed elsewhere leaves the open ones and is held closed, as the record has it', () => {
  const held = [todo('a'), make(todo('b'), edit.started), todo('c')];
  const fresh = read({ items: [todo('c')], ended: [closedAs(todo('a')), closedAs(todo('b'), { gone: true })], closed: [{ id: 'a' }] });
  const items = edit.merge(held, fresh, false);
  assert.deepEqual(items.map((t) => [t.id, !!t.ended, t.done || (t.gone ? 'Not mine' : null)]), [['c', false, null], ['a', true, 'Done'], ['b', true, 'Not mine']]);
  assert.equal(items[2].acted, undefined, 'started here but still open then: the record’s closing takes its place');
  assert.equal(items[1].slot, null);
});

test('a to-do closed in this sitting keeps its line through a re-read, and stays when the read no longer has it', () => {
  const sentThenDone = make(make(message('a'), (x) => edit.sent(x, '2026-12-04T09:40:00.000Z')), (x) => edit.done(x, 1234));
  const notMine = make(todo('b'), edit.notMine), plainDone = make(todo('c'), (x) => edit.done(x, 1234));
  const held = [sentThenDone, notMine, plainDone, todo('d')];
  // the record holds a and c closed; b is no longer in what the page reads; d is gone from it without being closed here
  const fresh = read({ items: [], ended: [closedAs(todo('a')), closedAs(todo('c'))], closed: [{ id: 'a' }, { id: 'c' }] });
  const items = edit.merge(held, fresh, false);
  assert.deepEqual(items.map((t) => t.id), ['a', 'c', 'b']);
  assert.equal(items[0], sentThenDone, 'as it was closed here, with its line');
  assert.equal(items[1].ended, true, 'no line to keep: as the record has it');
  assert.equal(items[2], notMine, 'closed here and gone from the read: it stays');
  assert.deepEqual(edit.merge(held, fresh, true).map((t) => t.id), ['a', 'c'], 'a first read keeps nothing from before');
  // done here, the write not yet in Notion's done list, the row gone from the read: it stays; once the done list has it, it goes
  assert.deepEqual(edit.merge([plainDone], read(), false).map((t) => t.id), ['c']);
  assert.deepEqual(edit.merge([plainDone], read({ closed: [{ id: 'c' }] }), false).map((t) => t.id), []);
});

test('put back after a re-read: a to-do acted on returns to what it was, one closed elsewhere to Not started', () => {
  const held = [make(message('a', { day: TODAY }), (x) => edit.sent(x, '2026-12-04T09:40:00.000Z')), make(todo('b', { state: 'flight' }), (x) => edit.done(x, 1234))];
  const fresh = read({ items: [todo('a', { state: 'waiting', waitingOn: 'Mo', waitingSince: '2026-12-04T09:40:02.000Z', day: TODAY })], ended: [closedAs(todo('b'))], closed: [{ id: 'b' }] });
  const [a, b] = edit.merge(held, fresh, false);
  edit.putBack(a);
  assert.deepEqual([a.state, a.waitingOn, a.waitingSince, a.start.kind, a.ready, a.acted], ['todo', null, null, 'message', true, null], 'the message is its next step again');
  // done here with no line: after the read it is the record's closed to-do, which does not know it was in flight
  edit.putBack(b);
  assert.deepEqual([b.state, b.done, b.ended], ['todo', null, false]);
});

test('undo on a line after a read takes back only what the change gave it: a day or a plan from Notion stays', () => {
  const plan = { day: '2026-12-08', s: 600, e: 660, set: true };
  // sent, then Notion gives it a plan and a day: Undo takes the send back and keeps both
  const [a] = edit.merge([make(message('a', { day: TODAY }), (x) => edit.sent(x, '2026-12-04T09:40:00.000Z'))], read({ items: [todo('a', { state: 'waiting', waitingOn: 'Mo', waitingSince: '2026-12-04T09:40:02.000Z', day: '2026-12-08', slot: plan })] }), false);
  edit.putBack(a);
  assert.deepEqual([a.state, a.waitingOn, a.start.kind, a.acted, a.day, a.slot], ['todo', null, 'message', null, '2026-12-08', plan]);
  // snoozed, then Notion gives it a day: Undo wakes it and keeps the day
  const [z] = edit.merge([make(todo('z', { day: TODAY }), (x) => edit.snooze(x, { day: '2026-12-07', min: 540 }))], read({ items: [todo('z', { day: '2026-12-09', snz: { day: '2026-12-07', min: 540 } })] }), false);
  edit.putBack(z);
  assert.deepEqual([z.snz, z.day, z.state], [null, '2026-12-09', 'todo']);
  // started, then Notion gives it a plan: Undo takes the start back alone
  const [s] = edit.merge([make(todo('s'), edit.started)], read({ items: [todo('s', { state: 'flight', day: '2026-12-08', slot: plan })] }), false);
  edit.putBack(s);
  assert.deepEqual([s.state, s.flightBy, s.acted, s.day, s.slot], ['todo', null, null, '2026-12-08', plan]);
});

test('a line goes once a read shows its to-do moved on in Notion, and nothing is taken back', () => {
  // sent, then set to In flight in Notion
  const [a] = edit.merge([make(message('a'), (x) => edit.sent(x, '2026-12-04T09:40:00.000Z'))], read({ items: [todo('a', { state: 'flight' })] }), false);
  assert.deepEqual([a.acted, a.was, a.state], [undefined, undefined, 'flight'], 'sent, then In flight in Notion: no line');
  // sent, then waiting on someone else in Notion
  const [b] = edit.merge([make(message('b'), (x) => edit.sent(x, '2026-12-04T09:40:00.000Z'))], read({ items: [todo('b', { state: 'waiting', waitingOn: 'Lea', waitingSince: '2026-12-04T10:00:00.000Z' })] }), false);
  assert.deepEqual([b.acted, b.was, b.waitingOn], [undefined, undefined, 'Lea']);
  // started, then Waiting in Notion
  const [s] = edit.merge([make(todo('s'), edit.started)], read({ items: [todo('s', { state: 'waiting', waitingOn: 'Lea' })] }), false);
  assert.deepEqual([s.acted, s.was, s.from, s.state], [undefined, undefined, undefined, 'waiting']);
  // snoozed, then woken in Notion: no line
  const [w] = edit.merge([make(todo('w'), (x) => edit.snooze(x, { day: '2026-12-07', min: 540 }))], read({ items: [todo('w')] }), false);
  assert.deepEqual([w.was, w.snz], [undefined, undefined]);
  // snoozed, then snoozed to another time in Notion: still snoozed, so it keeps a line, whose Undo leaves it as it is
  const later = { day: '2026-12-10', min: 600 };
  const [z] = edit.merge([make(todo('z'), (x) => edit.snooze(x, { day: '2026-12-07', min: 540 }))], read({ items: [todo('z', { snz: later })] }), false);
  assert.equal(edit.movedOn(z), true);
  edit.putBack(z);
  assert.deepEqual(z.snz, later, 'the newer snooze stays');
  // it stays so through the next read, until the owner changes it again
  const [z2] = edit.merge([z], read({ items: [todo('z', { snz: later })] }), false);
  assert.equal(edit.movedOn(z2), true);
  make(z2, edit.wake); assert.equal(edit.movedOn(z2), false);
  // a line whose to-do still holds what was written keeps its Undo
  const [k] = edit.merge([make(todo('k'), (x) => edit.snooze(x, { day: '2026-12-07', min: 540 }))], read({ items: [todo('k', { snz: { day: '2026-12-07', min: 540 } })] }), false);
  assert.equal(edit.movedOn(k), false);
});

test('a to-do gone from the record lets go of the selection; one in the done list is kept', () => {
  const fresh = read({ items: [todo('a')], ended: [closedAs(todo('b'))], closed: [{ id: 'b' }, { id: 'old' }, { title: 'No id' }] });
  const items = edit.merge([todo('a'), todo('b'), todo('gone')], fresh, false);
  assert.equal(edit.letGo('gone', items, fresh), true);
  assert.equal(edit.letGo('a', items, fresh), false);
  assert.equal(edit.letGo('b', items, fresh), false, 'closed elsewhere: it shows closed, with Put back');
  assert.equal(edit.letGo('old', items, fresh), false, 'done weeks ago: an earlier week of Plan ahead still shows it');
});

test('copyOnWrite produces identical Notion writes to full structuredClone for every kind of edit and its undo', () => {
  const url = (n) => `https://www.notion.so/${String(n).padStart(32, '0')}`;
  const mk = (n, over = {}) => ({
    ...todo(`id-${n}`, over),
    notion: url(n),
    n: { url: url(n), status: 'Not started', locked: ['Area'], wake: null, side: null, ...(over.n || {}) },
  });
  const baseItems = [
    mk(1),
    mk(2, { state: 'waiting', waitingOn: 'Mo', waitingSince: '2026-12-03T10:00:00.000Z', n: { status: 'Waiting' } }),
    mk(3, { state: 'maybe', start: { kind: 'decision', label: 'Is this yours?', ask: true, act: 'It’s mine' }, n: { status: 'Maybe' } }),
    mk(4, { ready: true, start: { kind: 'message', to: 'Mo', where: '#kit-crew', text: 'Hi Mo', prep: 'prep-msg', then: 'Mark sent' } }),
    mk(5, { start: { kind: 'agent', sheet: 'brief', copy: 'Brief text', prep: 'prep-brief', then: 'Mark started' } }),
    mk(6, { snz: { day: '2026-12-08', min: 540 } }),
    mk(7, { day: TODAY, slot: { day: TODAY, s: 600, e: 660, set: true } }),
    mk(8),
  ];
  const makeCtx = () => {
    let seq = 0;
    return {
      person: 'Robin Example',
      nowIso: '2026-12-04T09:40:00.000Z',
      uid: () => `u-${++seq}`,
      ds: { todos: 'ds-t', prepared: 'ds-p', events: 'ds-e', sessions: 'ds-s' },
      session: (id) => (id === 'id-5' ? 'sess-5' : null),
    };
  };
  const cases = [
    ['done', ['id-1'], (db) => { const t = db.items.find((x) => x.id === 'id-1'); edit.remember(t); edit.done(t, 1234); }],
    ['notMine', ['id-1'], (db) => { const t = db.items.find((x) => x.id === 'id-1'); edit.remember(t); edit.notMine(t); }],
    ['snooze', ['id-1'], (db) => { const t = db.items.find((x) => x.id === 'id-1'); edit.remember(t); edit.snooze(t, { day: '2026-12-09', min: 600 }); }],
    ['wake', ['id-6'], (db) => { const t = db.items.find((x) => x.id === 'id-6'); edit.remember(t); edit.wake(t); }],
    ['setState', ['id-1'], (db) => { const t = db.items.find((x) => x.id === 'id-1'); edit.remember(t); edit.setState(t, 'waiting', '2026-12-04T09:40:00.000Z'); }],
    ['mine', ['id-3'], (db) => { const t = db.items.find((x) => x.id === 'id-3'); edit.remember(t); edit.mine(t); }],
    ['replied', ['id-2'], (db) => { const t = db.items.find((x) => x.id === 'id-2'); edit.remember(t); edit.replied(t); }],
    ['sent', ['id-4'], (db) => { const t = db.items.find((x) => x.id === 'id-4'); edit.remember(t); edit.sent(t, '2026-12-04T09:40:00.000Z'); }],
    ['started', ['id-5'], (db) => { const t = db.items.find((x) => x.id === 'id-5'); edit.remember(t); edit.started(t); }],
    ['plan', ['id-1'], (db) => edit.plan(db.items.find((x) => x.id === 'id-1'), { day: '2026-12-07', s: 600, e: 660 }, TODAY)],
    ['stretch', ['id-7'], (db) => edit.stretch(db.items.find((x) => x.id === 'id-7'), { day: TODAY, s: 600, e: 720 })],
    ['unplan', ['id-7'], (db) => edit.unplan(db.items.find((x) => x.id === 'id-7'))],
    ['bulk keep', ['id-1', 'id-8'], (db) => {
      edit.plan(db.items.find((x) => x.id === 'id-1'), { day: '2026-12-07', s: 600, e: 660 }, TODAY);
      edit.plan(db.items.find((x) => x.id === 'id-8'), { day: '2026-12-07', s: 660, e: 720 }, TODAY);
    }],
    ['putBack', ['id-1'], (db) => { const t = db.items.find((x) => x.id === 'id-1'); edit.done(t, 1234); edit.putBack(t); }],
  ];
  for (const [name, ids, mutate] of cases) {
    const db = { items: structuredClone(baseItems) };
    const idxMap = new Map(db.items.map((t, i) => [t.id, i]));
    const full = structuredClone(db);
    mutate(full);
    const cow = edit.copyOnWrite(db, ids, mutate, idxMap);
    // Untouched items stay referentially identical; touched items are cloned
    for (let i = 0; i < db.items.length; i++) {
      if (ids.includes(db.items[i].id)) assert.notEqual(cow.items[i], db.items[i], `${name}: touched item ${db.items[i].id} must be cloned`);
      else assert.equal(cow.items[i], db.items[i], `${name}: untouched item ${db.items[i].id} must share reference`);
    }
    assert.deepEqual(cow, full, `${name}: resulting state matches full clone`);
    assert.deepEqual(toWrites(db.items, cow.items, makeCtx()), toWrites(db.items, full.items, makeCtx()), `${name}: forward writes identical`);
    assert.deepEqual(toWrites(cow.items, db.items, makeCtx()), toWrites(full.items, db.items, makeCtx()), `${name}: undo writes identical`);
  }
});

test('sent from the page: it waits on them, with no Undo, and Put back never brings the draft back', () => {
  const t = message('a', { start: { kind: 'message', word: 'reply', to: 'Mo', where: '#kit-crew', text: 'Hi Mo', prep: 'draft-1', then: 'Mark sent', route: { via: 'slack' } } });
  make(t, (x) => edit.sentHere(x, { url: 'https://example.slack.com/archives/CEXAMPLE01/p1700000001000200' }, '2026-12-04T09:40:00.000Z'));
  assert.deepEqual([t.state, t.waitingOn, t.waitingSince], ['waiting', 'Mo', '2026-12-04T09:40:00.000Z']);
  assert.equal(t.was, undefined, 'nothing to undo');
  assert.equal(t.start.kind, 'do');
  edit.putBack(t);
  assert.equal(t.start.kind, 'do'); assert.equal(t.state, 'waiting', 'still sent');
});
