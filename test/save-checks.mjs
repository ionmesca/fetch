// SAVE CHECKS. The record's save and read paths (app/record/index.mjs) over the stand-in for Notion, on a hand-moved clock
// (harness.mjs). Each line printed is one check, "ok" or "FAIL"; the run ends with "all ok" or "<n> FAILED", and fails
// on any FAIL.
//   node --experimental-vm-modules test/save-checks.mjs [--table]
// (node --test runs it through save.test.mjs.) FETCH_ROOT=<an older Fetch checkout> runs the same checks against
// that copy of the code.
//
// The rule they hold the page to: Notion is the truth. The page never writes an earlier value back to undo its own
// change. When a part of a change is refused or does not answer, the page reads what Notion holds, shows it, and says
// the change is not finished, with Retry; Retry reads first and sends only what is missing, and "Saved" is said only
// when Notion holds every part. So every check asks the same three things of a change: is what the screen shows what
// a fresh read of Notion would show (truthful), is "Saved" said only over the whole change (honest), and does Retry
// end with every part in Notion exactly once (whole).
//
// The first part replays the third review of the live code (d32d7aa): each check there fails on it. The second part
// keeps the earlier reviews' read and queue cases. The third is the table: every change that writes more than one
// row, with each of its writes refused, hung (never answers, never lands) and late (lands, never answers).
import { harness, dsOf } from './harness.mjs';
import { list, pageId, queries, toPage } from '../app/record/shape.mjs';
import { setNow } from '../app/days.mjs';
import * as edit from '../app/changes.mjs';

setNow('2026-12-04T09:40:00'); // the harness's clock
const QS = queries({ todosDsId: 't' }, '2026-12-04'), inWindow = QS[0].test;

let fails = 0;
const ok = (name, c, more = '') => { if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${!c && more ? ` (${more})` : ''}`); };
const TABLE = process.argv.includes('--table');
const MIN = 60e3;
const toOf = (r) => list(r['To-do']).map(pageId);
const rowOf = (h, id) => h.tables().todos.find((r) => pageId(r.url) === id);
const events = (h, id) => h.tables().events.filter((r) => r.Kind === 'Person edit' && toOf(r).includes(id)).length;
const mine = (h, id) => h.tables().sessions.filter((x) => x['Started by'] === 'Person' && toOf(x).includes(id));
/** What a change means in the record for one to-do: its row's fields, its drafts and briefs, its live sessions. */
function meaning(h, id, preps = []) {
  const T = h.tables(), r = rowOf(h, id) || {};
  return JSON.stringify({
    status: r.Status, done: !!r['date:Done at:start'], snooze: r['date:Snooze until:start'] || null, waitingOn: r['Waiting on'] || null,
    plan: r['date:Plan start:start'] || null, doOn: r['date:Do on:start'] || null,
    preps: preps.map((p) => T.prepared.find((x) => pageId(x.url) === p)?.State ?? null),
    sessions: mine(h, id).filter((x) => x.State !== 'Failed').map((x) => x.State),
  });
}
/** What the screen shows of a to-do: a closed one by being closed, an open one by its state, day, plan and start. */
const shown = (t) => (!t ? 'none' : t.done || t.gone ? JSON.stringify({ closed: t.done ? 'done' : 'not mine' }) : JSON.stringify({ state: t.state, snz: t.snz || null, flightBy: t.flightBy || null, waitingOn: t.waitingOn || null, day: t.day || null, slot: t.slot?.set ? [t.slot.day, t.slot.s, t.slot.e] : null, start: t.start?.kind || null, prep: t.start?.prep || null }));
/** A to-do on the page now: open, or closed and still held (D.ended). */
const onScreen = (h, id) => h.item(id) || h.current.ended?.find((x) => x.id === id);
/** What a fresh read of Notion would give the page now. */
function fresh(h) {
  const T = h.tables(), raw = Object.fromEntries(QS.map((q) => [q.key, T[q.of || q.key].filter((r) => !r.__trash && q.test(r))])); // a row in Notion's trash is not read
  return toPage(raw, { person: 'Robin Example', readAt: new Date(h.now).toISOString(), seen: {}, since: null });
}
/** What a fresh read of Notion would show of a to-do now. */
const truth = (h, id) => { const P = fresh(h); return shown(P.items.find((x) => x.id === id) || P.ended.find((x) => x.id === id)); };
const screen = (h, id) => shown(onScreen(h, id));
const lastSay = (h, id) => [...h.statuses].reverse().find((s) => s.id === `save:${id}`);

/* ---------- the changes that write more than one row: the page's own (app/changes.mjs), as main.js makes them ---------- */
const TODAY = '2026-12-04';
const sent = (x) => edit.sent(x), start = (x) => edit.started(x), done = (x) => edit.done(x);
const plain = (x) => x.state === 'todo' && !x.start.prep && !x.slot && !x.snz && !x.done;
const message = (x) => x.start.kind === 'message' && x.state !== 'waiting';
const brief = (x) => x.state === 'todo' && x.start.copy && x.start.prep && x.start.kind !== 'message';
const slot = { day: '2026-12-07', s: 600, e: 660 };
const one = (items, id) => items.find((x) => x.id === id);
// main.js makes a change to a to-do's standing through change() (h.change: what it was is kept for Put back), and a
// plan, a kept suggestion and Put back straight on the to-dos (h.changeAll). "Move 2 to a day" has no control on the
// page: it stays as the one change of a day alone.
const ACTIONS = [
  { name: 'Mark done', pick: plain, act: (h, t) => h.change(t.id, done) },
  { name: 'Set a state (menu)', pick: plain, act: (h, t) => h.change(t.id, (x) => edit.setState(x, 'waiting')) },
  { name: 'Snooze', pick: plain, act: (h, t) => h.change(t.id, (x) => edit.snooze(x, { day: '2026-12-11', min: 14 * 60 })) },
  { name: 'Mark sent', pick: message, act: (h, t) => h.change(t.id, sent) },
  { name: 'Undo of Mark sent', pick: message, setup: (h, t) => h.change(t.id, sent), act: (h, t, c) => h.undo(c) },
  { name: 'Mark started', pick: brief, act: (h, t) => h.change(t.id, start) },
  { name: 'Undo of Mark started', pick: brief, setup: (h, t) => h.change(t.id, start), act: (h, t, c) => h.undo(c) },
  { name: 'Move 2 to a day (bulk)', pick: plain, two: true, act: (h, t, c, u) => h.changeAll((items) => { for (const id of [t.id, u.id]) one(items, id).day = '2026-12-08'; }) },
  { name: 'Keep 2 suggestions (bulk plan)', pick: plain, two: true, act: (h, t, c, u) => h.changeAll((items) => { for (const id of [t.id, u.id]) edit.plan(one(items, id), slot, TODAY); }) },
  { name: 'Plan a time', pick: plain, act: (h, t) => h.changeAll((items) => edit.plan(one(items, t.id), slot, TODAY)) },
  { name: 'Reopen', pick: plain, setup: (h, t) => h.change(t.id, done), act: (h, t) => h.changeAll((items) => edit.putBack(one(items, t.id))) },
];
const A = Object.fromEntries(ACTIONS.map((a) => [a.name, a]));
/** A fresh page with the action's to-do(s) picked and its setup saved. */
async function ready(a, hopts) {
  const h = await harness(hopts), picks = h.current.items.filter(a.pick), t = picks[0], u = a.two ? picks[1] : null;
  const preps = [t.start?.prep].filter(Boolean), orig = [t, u].filter(Boolean).map((x) => meaning(h, x.id, preps));
  const c = a.setup ? a.setup(h, t) : null; if (c) await h.tick(5000);
  return { h, t, u, preps, c, orig };
}
/**
 * Run one action with a failure plan, then press Retry (twice each time: it must be safe to press again) while the
 * page offers it, up to `rounds` times. At each point the page has settled, "Saved" must stand over a record that holds
 * the whole change (honest), and the screen must show what Notion holds (truthful).
 *   during(h, t)  something else that happens 10 s after the change (another writer)
 *   keep          the plan stays armed through the Retries (else Retry runs on a Notion that answers)
 */
async function cell(a, plan, { want = null, during = null, keep = false, rounds = 4, hopts } = {}) {
  const { h, t, u, preps, c, orig } = await ready(a, hopts), ids = [t.id, ...(u ? [u.id] : [])];
  const before = ids.map((id) => meaning(h, id, preps)), ev0 = ids.map((id) => events(h, id)), s0 = ids.map((id) => mine(h, id).length);
  const from = h.calls().length;
  h.arm(plan); const made = a.act(h, t, c, u);
  if (during) { await h.tick(10e3); during(h, t); }
  await h.tick(4 * MIN); if (!keep) h.disarm();
  const look = (stage) => ids.map((id, i) => ({ stage, record: meaning(h, id, preps), screen: screen(h, id), truth: truth(h, id), said: lastSay(h, id), ev: events(h, id) - ev0[i], sessions: mine(h, id).length - s0[i] }));
  const seen = [look('first')];
  for (let n = 0; n < rounds && seen.at(-1).some((x) => x.said?.retry); n++) {
    for (const x of seen.at(-1)) { x.said?.retry?.(); x.said?.retry?.(); }
    await h.tick(2.5 * MIN); seen.push(look(`retry ${n + 1}`));
  }
  h.disarm();
  const end = seen.at(-1);
  const honest = seen.every((s) => s.every((x, i) => x.said?.kind !== 'ok' || !want || x.record === want[i]));
  // a change shown as saved is the screen as the person made it, which the harness does not redraw (its start line); one not
  // finished is the screen as Notion has it, to the last field
  const core = (v) => v.replace(/,"start":.*\}$/, '}');
  const truthful = seen.every((s) => s.every((x) => (x.said?.kind === 'ok' ? core(x.screen) === core(x.truth) : x.screen === x.truth)));
  return { h, t, u, ids, preps, before, orig, seen, end, honest, truthful, from, made, retried: seen.length > 1 };
}
/**
 * What each action must leave, stated here and not taken from the code under test (fourth review, F): the writes a
 * clean run sends, in order (the to-do's own update, a draft or brief updated, a session created or updated, an
 * Events line), the properties of the to-do's update and the locks it must carry, what the record means for each
 * to-do after it (`record(before, to-do, as it was before the action's setup)`), and the sessions it adds.
 */
const SNOOZED = '2026-12-11T13:00:00.000Z', PLANNED = '2026-12-07T09:00:00.000Z';
const SPEC = {
  'Mark done': { writes: ['todo', 'event'], props: { Status: 'Done' }, locks: ['Status'], record: (b) => ({ ...b, status: 'Done', done: true }) },
  'Set a state (menu)': { writes: ['todo', 'event'], props: { Status: 'Waiting' }, locks: ['Status'], record: (b) => ({ ...b, status: 'Waiting' }) },
  Snooze: { writes: ['todo', 'event'], props: { 'date:Snooze until:start': SNOOZED, 'State before snooze': 'Not started' }, locks: [], record: (b) => ({ ...b, snooze: SNOOZED }) },
  'Mark sent': { writes: ['todo', 'draft', 'event'], props: { Status: 'Waiting' }, locks: ['Status', 'Waiting on'], record: (b, t) => ({ ...b, status: 'Waiting', waitingOn: t.start.to, preps: ['Used'] }) },
  'Undo of Mark sent': { writes: ['todo', 'draft', 'event'], props: { Status: 'Not started', 'Waiting on': null }, locks: ['Status'], record: (b, t, o) => o },
  'Mark started': { writes: ['todo', 'session', 'draft', 'event'], props: { Status: 'In flight' }, locks: ['Status'], record: (b) => ({ ...b, status: 'In flight', preps: ['Used'], sessions: ['Started'] }), sessions: 1 },
  'Undo of Mark started': { writes: ['todo', 'session update', 'draft', 'event'], props: { Status: 'Not started' }, locks: ['Status'], record: (b, t, o) => o },
  'Move 2 to a day (bulk)': { writes: ['todo', 'event', 'todo', 'event'], props: { 'date:Do on:start': '2026-12-08' }, locks: ['Do on'], record: (b) => ({ ...b, doOn: '2026-12-08' }) },
  'Keep 2 suggestions (bulk plan)': { writes: ['todo', 'event', 'todo', 'event'], props: { 'Plan set by': 'Person', 'date:Do on:start': '2026-12-07' }, locks: ['Plan', 'Do on'], record: (b) => ({ ...b, plan: PLANNED, doOn: '2026-12-07' }) },
  'Plan a time': { writes: ['todo', 'event'], props: { 'Plan set by': 'Person', 'date:Plan start:start': PLANNED, 'date:Do on:start': '2026-12-07' }, locks: ['Plan', 'Do on'], record: (b) => ({ ...b, plan: PLANNED, doOn: '2026-12-07' }) },
  Reopen: { writes: ['todo', 'event'], props: { Status: 'Not started', 'date:Done at:start': null }, locks: ['Status'], record: (b, t, o) => o },
};
/** What a write is, by where it lands. */
function kindOf(h, c) {
  const T = h.tables(), in_ = (k, id) => T[k].some((r) => pageId(r.url) === id);
  if (c.tool === 'notion-create-pages') return c.input.parent.data_source_id === dsOf('events').replace('collection://', '') ? 'event' : c.input.parent.data_source_id === dsOf('sessions').replace('collection://', '') ? 'session' : 'other create';
  const id = pageId(c.input.page_id);
  return in_('todos', id) ? 'todo' : in_('prepared', id) ? 'draft' : in_('sessions', id) ? 'session update' : 'other update';
}
const same = (v, w) => (w == null ? v == null || v === '' : String(v) === String(w));
/** The clean run of an action, held to its SPEC. `want`: what the record must mean after it, per to-do. */
const cleanOf = new Map();
async function clean(a, hopts) {
  if (hopts || !cleanOf.has(a)) {
    const spec = SPEC[a.name], r = await cell(a, () => undefined, { hopts }), calls = r.h.calls().slice(r.from), kinds = calls.map((c) => kindOf(r.h, c));
    const want = r.ids.map((id, i) => JSON.stringify(spec.record(JSON.parse(r.before[i]), i ? r.u : r.t, JSON.parse(r.orig[i]))));
    const mains = calls.filter((c, i) => kinds[i] === 'todo').map((c) => c.input.properties);
    const props = mains.length > 0 && mains.every((p) => Object.entries(spec.props).every(([k, v]) => same(p[k], v)) && spec.locks.every((l) => list(p['Person-locked fields']).includes(l)));
    const record = r.end.every((x, i) => x.record === want[i]), sessions = r.end.every((x) => x.sessions === (spec.sessions || 0));
    const res = { want, sessions: r.ids.map(() => spec.sessions || 0), writes: calls.length, calls, kinds, good: JSON.stringify(kinds) === JSON.stringify(spec.writes) && props && record && sessions, why: `${JSON.stringify(kinds)} props ${props} record ${record} sessions ${sessions}: ${r.end.map((x) => x.record).join(' ')} want ${want.join(' ')}` };
    if (hopts) return res; cleanOf.set(a, res);
  }
  return cleanOf.get(a);
}
/** Whole: Saved (or, for a to-do whose save never ran into trouble, nothing said), the record as the clean run left it, one Events line and the clean run's sessions, the screen true. */
const whole = (r, cl) => r.end.every((x, i) => (x.said ? x.said.kind === 'ok' : !r.seen.some((st) => st[i].said)) && x.record === cl.want[i] && x.ev === 1 && x.sessions === cl.sessions[i]) && r.truthful;
const why = (r) => r.seen.map((s) => s.map((x) => `${x.stage}: ${x.said?.kind || "-"}${x.said?.retry ? "+retry" : ""} ev ${x.ev} s ${x.sessions}${x.screen === x.truth ? "" : ` SCREEN ${x.screen} ≠ NOTION ${x.truth}`} ${x.record}`).join(' | ')).join(' || ');

/* ---------- part 00: the fifth review (773dd44), each failing on it ---------- */
const saysOf = (h, id) => h.statuses.filter((s) => s.id === `save:${id}`);
const writesSince = (h, n) => h.calls().slice(n);
const agree = (h, id) => { const core = (v) => v.replace(/,"start":.*\}$/, '}'); return core(screen(h, id)) === core(truth(h, id)); };
const seq = (name, c, more) => ok(`plain use: ${name}`, c, more);
// Notion's lists lag (the stand-in's, as the real ones: a property change after 15 to 20 s, a new row after a minute).
// What the page has saved, or fetched to decide a save, stays on screen until a list read agrees with it.
const fullAgree = (h, id) => screen(h, id) === truth(h, id);
{ // 1. Mark started, a refresh inside the lag, no failed call: the card never offers the start again, one session
  const h = await harness(), t = h.current.items.find(brief);
  h.change(t.id, start); await h.tick(2000);
  h.src.refresh(); await h.tick(8500); // 10.5 s: the refresh, read while the lists still hold the old to-do and brief, is taken in
  const at10 = h.item(t.id), shownAt10 = screen(h, t.id), truthAt10 = truth(h, t.id);
  // what the person would do if the card offered "Mark started" again: press it
  if (at10?.flightBy !== 'you') { h.change(t.id, start); }
  await h.tick(3000); // 13.5 s
  ok('fifth review 1: Mark started, then a refresh inside Notion\'s list lag: the card shows it started (as Notion holds it), never offers it again, one session', at10?.flightBy === 'you' && shownAt10 === truthAt10 && mine(h, t.id).length === 1, `${shownAt10} vs ${truthAt10}; ${mine(h, t.id).length} sessions`);
}
for (const how of ['trashed', 'failed']) { // 2. Retry trusts a session it created earlier without looking at it
  const h = await harness(), t = h.current.items.find(brief), S = dsOf('sessions');
  h.arm((n, tool, input, win) => {
    if (n !== 3) return undefined; // the to-do (1), the session (2), the brief (3): refused, after the session is changed elsewhere
    const s = win.__notionRows[S].find((x) => x['Started by'] === 'Person' && toOf(x).includes(t.id));
    if (s) { if (how === 'trashed') s.__trash = true; else Object.assign(s, { State: 'Failed', Result: 'Stopped elsewhere' }); }
    return 'fail';
  });
  const ev0 = events(h, t.id), n0 = h.tables().sessions.length;
  h.change(t.id, start); await h.tick(2 * MIN); h.disarm();
  lastSay(h, t.id)?.retry?.(); await h.tick(3 * MIN);
  const said = lastSay(h, t.id), brf = h.tables().prepared.find((x) => pageId(x.url) === t.start.prep);
  ok(`fifth review 2: a session ${how} elsewhere before Retry: not made again, the rest not sent, no "Saved", said so, the screen as Notion has it`, !saysOf(h, t.id).some((x) => x.kind === 'ok') && /agent session/i.test(said?.title || '') && h.tables().sessions.length === n0 + 1 && brf.State === 'Ready' && events(h, t.id) === ev0 && agree(h, t.id), `${said?.kind} ${said?.title}; ${h.tables().sessions.length - n0} sessions, brief ${brf.State}, ${events(h, t.id) - ev0} events; ${screen(h, t.id)} vs ${truth(h, t.id)}`);
}
{ // 3. Snooze records the state Notion holds, not the screen's
  const h = await harness(), t = h.current.items.find(plain), row = rowOf(h, t.id);
  row.Status = 'In flight';
  h.change(t.id, (x) => { x.snz = { day: '2026-12-11', min: 14 * 60 }; }); await h.tick(15e3);
  ok('fifth review 3: snoozing a to-do that became In flight elsewhere records In flight as the state before snooze', row['State before snooze'] === 'In flight' && row['date:Snooze until:start'] === SNOOZED, row['State before snooze']);
}
{ // 4. Redo clears a Wake reason only while it is the one the change saw
  const h = await harness(), t = h.current.items.find((x) => x.n.wake), row = rowOf(h, t.id), seenWake = t.n.wake;
  const c = h.change(t.id, (x) => { x.done = 'Done'; x.n.wake = null; }); await h.tick(15e3);
  const cleared = row['Wake reason'] == null;
  h.undo(c); await h.tick(15e3);
  row['Wake reason'] = 'A newer reason arrived';
  h.src.save(structuredClone(c.before), structuredClone(c.after)); await h.tick(15e3); // Redo
  ok('fifth review 4: Redo of a done after a newer Wake reason arrived keeps that reason (the first done cleared the one it saw)', !!seenWake && cleared && row.Status === 'Done' && row['Wake reason'] === 'A newer reason arrived', `${cleared} ${row.Status} ${row['Wake reason']}`);
}
{ // 5. "Notion already holds this change" only for the very status asked for
  const h = await harness(), t = h.current.items.find(plain), row = rowOf(h, t.id);
  Object.assign(row, { Status: 'Not mine', 'date:Done at:start': new Date(h.now).toISOString() });
  const n = h.calls().length; h.change(t.id, (x) => { x.done = 'Done'; }); await h.tick(15e3);
  const said = lastSay(h, t.id);
  ok('fifth review 5: ticking done a to-do marked Not mine elsewhere sends nothing, says so (not "already holds"), and shows it as Notion has it', h.calls().length === n && row.Status === 'Not mine' && said?.kind === 'error' && /Not mine/.test(said?.title || '') && fullAgree(h, t.id), `${h.calls().length - n} writes; ${said?.kind} ${said?.title}; ${screen(h, t.id)} vs ${truth(h, t.id)}`);
}
{ // … and one closed as asked is quietly taken as saved
  const h = await harness(), t = h.current.items.find(plain), row = rowOf(h, t.id);
  Object.assign(row, { Status: 'Done', 'date:Done at:start': new Date(h.now).toISOString() });
  const n = h.calls().length; h.change(t.id, (x) => { x.done = 'Done'; }); await h.tick(15e3);
  ok('fifth review 5: ticking done a to-do already Done elsewhere sends nothing and says nothing more', h.calls().length === n && !saysOf(h, t.id).some((x) => x.kind === 'error') && agree(h, t.id), `${h.calls().length - n} writes`);
}
{ // 6. A draft rewritten since the person copied it stays Ready
  const h = await harness(), t = h.current.items.find(message), d = h.tables().prepared.find((x) => pageId(x.url) === t.start.prep);
  d.Text = 'A rewritten draft he has not seen.';
  await h.tick(21e3); // the rewrite shows in Notion's lists after 15 to 20 s; the page compares with them (known limit)
  h.change(t.id, sent); await h.tick(15e3);
  const said = lastSay(h, t.id);
  ok('fifth review 6: Mark sent after the draft was rewritten in place: the to-do waits, the rewritten draft stays Ready, and the page says the draft changed', rowOf(h, t.id).Status === 'Waiting' && d.State === 'Ready' && events(h, t.id) === 1 && /draft changed/i.test(said?.title || ''), `${rowOf(h, t.id).Status} ${d.State} ${said?.title}`);
}
{ // … and one unchanged is marked Used as before, even with words a fetch gives otherwise (escaped, a <br /> for a new line)
  const h = await harness(), t0 = h.current.items.find(message), d = h.tables().prepared.find((x) => pageId(x.url) === t0.start.prep);
  d.Text = 'Hi Juno — it\'s "fine" & <ok>: 50% done_now [a] `x` \\ end\nsecond line *here*';
  await h.tick(21e3); await h.refresh(); const t = h.item(t0.id);
  h.change(t.id, sent); await h.tick(15e3);
  ok('fifth review 6: Mark sent with the draft as copied (escapes, a new line) marks it Used and says nothing', t.start.text === d.Text && d.State === 'Used' && !lastSay(h, t.id), `${d.State} ${lastSay(h, t.id)?.title}`);
}

/* ---------- part 00a: the two reviews before version 8, each failing before its fix ---------- */
const edits = (h, id) => h.tables().events.filter((r) => r.Kind === 'Person edit' && toOf(r).includes(id)).map((r) => r.What);
const draftOf = (h, t) => h.tables().prepared.find((x) => pageId(x.url) === t.start.prep);
{ // 1. Put back of a to-do closed after its message was sent undoes the close, never the send
  const h = await harness(), t = h.current.items.find(message), d = draftOf(h, t), to = t.start.to;
  h.change(t.id, sent); await h.tick(25e3); await h.refresh();
  h.change(t.id, done); await h.tick(25e3); await h.refresh();
  const usedAt = d['date:Used at:start'], n = h.calls().length;
  h.changeAll((items) => edit.putBack(one(items, t.id))); await h.tick(25e3); await h.refresh();
  const row = rowOf(h, t.id), touched = writesSince(h, n).filter((c) => c.tool === 'notion-update-page' && pageId(c.input.page_id) === pageId(d.url));
  ok('review before version 8, 1: Put back of a to-do marked done after its message was sent undoes the close alone: it waits again, its draft stays Used, and nothing says "not sent"', row.Status === 'Waiting' && row['Waiting on'] === to && !row['date:Done at:start'] && d.State === 'Used' && !!usedAt && d['date:Used at:start'] === usedAt && !touched.length && !edits(h, t.id).some((w) => /not sent/i.test(w)) && fullAgree(h, t.id), `${row.Status}, draft ${d.State}, ${touched.length} draft writes; ${edits(h, t.id).join(' / ')}; ${screen(h, t.id)} vs ${truth(h, t.id)}`);
}
{ // … nor does Undo on a later line: sent, they replied, snoozed, and that snooze undone
  const h = await harness(), t = h.current.items.find(message), d = draftOf(h, t);
  h.change(t.id, sent); await h.tick(25e3); await h.refresh();
  h.change(t.id, (x) => edit.replied(x)); await h.tick(5e3);
  h.change(t.id, (x) => edit.snooze(x, { day: '2026-12-11', min: 14 * 60 })); await h.tick(5e3);
  h.changeAll((items) => edit.putBack(one(items, t.id))); await h.tick(25e3); await h.refresh();
  const row = rowOf(h, t.id);
  ok('review before version 8, 1: Undo of a snooze made after a sent message was answered wakes the to-do and leaves its draft Used', row.Status === 'Not started' && !row['date:Snooze until:start'] && d.State === 'Used' && !edits(h, t.id).some((w) => /not sent/i.test(w)) && fullAgree(h, t.id), `${row.Status}, draft ${d.State}; ${edits(h, t.id).join(' / ')}`);
}
{ // 2. a snooze chosen from a control a refresh left behind: by then the page and Notion both hold the to-do closed
  const h = await harness(), t = h.current.items.find(plain), row = rowOf(h, t.id);
  Object.assign(row, { Status: 'Done', 'date:Done at:start': new Date(h.now).toISOString() });
  await h.tick(21e3); await h.refresh();
  const closed = !!h.current.ended.find((x) => x.id === t.id), n = h.calls().length;
  h.change(t.id, (x) => edit.snooze(x, { day: '2026-12-11', min: 14 * 60 })); await h.tick(15e3);
  ok('review before version 8, 2: a snooze of a to-do the page and Notion both hold closed is not saved: nothing sent, no snooze on the closed row, and the page says so', closed && h.calls().length === n && !row['date:Snooze until:start'] && !row['State before snooze'] && /closed in Notion/.test(lastSay(h, t.id)?.title || '') && agree(h, t.id), `${h.calls().length - n} writes; snooze ${row['date:Snooze until:start']}, state before ${row['State before snooze']}; ${lastSay(h, t.id)?.title}`);
}

/* ---------- part 00b: plain use over the lagging lists: refreshes at 5, 12 and 25 s after each save ---------- */
// No call fails. After each refresh is taken in, the screen shows each to-do exactly as a fresh read of Notion would
// (its state, snooze, wait, day, plan, start, draft), so it never offers what is already done. Each action is followed
// by its undo (Put back), and by its redo (the action again); then the same three in quick succession, before any read.
const SEQ = [
  { name: 'mark started from a brief', pick: brief, act: (x) => start(x) },
  { name: 'mark sent', pick: message, act: (x) => sent(x) },
  { name: 'tick done', pick: plain, act: done },
  { name: 'set a state', pick: plain, act: (x) => edit.setState(x, 'waiting') },
  { name: 'snooze', pick: plain, act: (x) => edit.snooze(x, { day: '2026-12-11', min: 14 * 60 }) },
  { name: 'plan a time', pick: plain, act: (x) => edit.plan(x, slot, TODAY) },
  { name: 'a bulk move', pick: plain, two: true, act: (x) => { x.day = '2026-12-08'; } },
];
async function refreshes(h, ids) {
  const bad = [];
  for (const [at, next] of [[5e3, 7e3], [12e3, 13e3], [25e3, 15e3]]) {
    if (at === 5e3) await h.tick(5e3);
    const n = h.adopts.length; h.src.refresh(); await h.tick(next);
    if (h.adopts.length === n) bad.push(`no read taken in after the refresh at ${at / 1e3} s`);
    for (const id of ids) if (!fullAgree(h, id)) bad.push(`after the refresh at ${at / 1e3} s: ${screen(h, id)} ≠ ${truth(h, id)}`);
  }
  return bad;
}
for (const sq of SEQ) {
  const h = await harness(), picks = h.current.items.filter(sq.pick), ids = (sq.two ? picks.slice(0, 2) : picks.slice(0, 1)).map((x) => x.id);
  const s0 = ids.map((id) => mine(h, id).length);
  const act = () => h.changeAll((items) => { for (const id of ids) sq.act(items.find((x) => x.id === id)); });
  const c = act(); const done = await refreshes(h, ids);
  h.undo(c); const undone = await refreshes(h, ids);
  act(); const redone = await refreshes(h, ids);
  const runs = ids.map((id, i) => mine(h, id).filter((x) => x.State !== 'Failed').length - s0[i]);
  seq(`lagging lists, ${sq.name}, then undo, then redo, each with refreshes at 5, 12 and 25 s: the screen is Notion each time`, !done.length && !undone.length && !redone.length && runs.every((n) => n === (sq.name.includes('started') ? 1 : 0)), [...done.map((x) => `do: ${x}`), ...undone.map((x) => `undo: ${x}`), ...redone.map((x) => `redo: ${x}`), `live sessions ${runs}`].join('; '));
  // quick: the action, Undo at 2 s and Redo at 4 s, before any read, then the refreshes
  const q = await harness(), qpicks = q.current.items.filter(sq.pick), qids = (sq.two ? qpicks.slice(0, 2) : qpicks.slice(0, 1)).map((x) => x.id);
  const cq = q.changeAll((items) => { for (const id of qids) sq.act(items.find((x) => x.id === id)); });
  await q.tick(2000); q.undo(cq); await q.tick(2000); q.src.save(structuredClone(cq.before), structuredClone(cq.after));
  const quick = await refreshes(q, qids);
  seq(`lagging lists, ${sq.name}, Undo and Redo within 4 s, then refreshes at 5, 12 and 25 s: the screen is Notion each time`, !quick.length, quick.join('; '));
}

/* ---------- part 0: the fourth review (c086d89), each failing on it ---------- */
// The page decided what to write from its own copy of a row, minutes old. Now it reads the row from Notion just
// before writing to it, and decides from that; a read that fails sends nothing.
{ // A. Undo of a start after its runner finished the session: no failure anywhere
  const h = await harness(), t = h.current.items.find(brief);
  const c = h.change(t.id, start); await h.tick(2000);
  const s = mine(h, t.id)[0]; Object.assign(s, { State: 'Finished', Result: 'Runner output' });
  const n = h.calls().length; h.undo(c); await h.tick(20e3);
  const after = mine(h, t.id), said = lastSay(h, t.id), touched = writesSince(h, n).filter((x) => x.tool === 'notion-update-page' && pageId(x.input.page_id) === pageId(s.url));
  ok('fourth review A: Undo of a start whose session a runner finished leaves the session and its result alone, undoes the to-do, and says so', after.length === 1 && after[0].State === 'Finished' && after[0].Result === 'Runner output' && touched.length === 0 && rowOf(h, t.id).Status === 'Not started' && /left as it is/.test(said?.title || '') && screen(h, t.id) === truth(h, t.id), `${JSON.stringify(after.map((x) => [x.State, x.Result]))} ${said?.title}`);
}
{ // B. An edit after another writer added a lock: the lock stays. No failure anywhere
  const h = await harness(), t = h.current.items.find(plain), row = rowOf(h, t.id);
  row['Person-locked fields'] = JSON.stringify([...list(row['Person-locked fields']), 'Priority']);
  h.change(t.id, (x) => { x.done = 'Done'; }); await h.tick(15e3);
  const locks = list(rowOf(h, t.id)['Person-locked fields']);
  ok('fourth review B: ticking done after another writer added a lock keeps that lock beside Status', rowOf(h, t.id).Status === 'Done' && locks.includes('Priority') && locks.includes('Status'), JSON.stringify(locks));
}
{ // B'. … and a change to a to-do closed elsewhere sends nothing, and the page shows it closed
  const h = await harness(), t = h.current.items.find(plain), row = rowOf(h, t.id);
  Object.assign(row, { Status: 'Done', 'date:Done at:start': new Date(h.now).toISOString() });
  const n = h.calls().length; h.change(t.id, (x) => { x.state = 'waiting'; x.waitingSince = new Date(h.now).toISOString(); }); await h.tick(15e3);
  ok('fourth review B: a state set on a to-do closed elsewhere sends nothing and shows it closed, as Notion has it', writesSince(h, n).length === 0 && rowOf(h, t.id).Status === 'Done' && screen(h, t.id) === truth(h, t.id) && /closed in Notion/.test(lastSay(h, t.id)?.title || ''), `${writesSince(h, n).length} writes; ${screen(h, t.id)} vs ${truth(h, t.id)}`);
}
{ // C. Retry after an earlier, confirmed part changed elsewhere: never "Saved"
  const h = await harness(), t = h.current.items.find(message);
  h.arm((n) => (n === 2 ? 'fail' : undefined)); h.change(t.id, sent); await h.tick(2 * MIN); h.disarm();
  rowOf(h, t.id).Status = 'Not started';
  const n = h.calls().length; lastSay(h, t.id)?.retry?.(); await h.tick(3 * MIN);
  const said = lastSay(h, t.id);
  ok('fourth review C: a Retry finds the to-do changed elsewhere since its write was confirmed: no "Saved", nothing more sent, the screen shows Notion', !saysOf(h, t.id).slice(-3).some((s) => s.kind === 'ok') && /changed in Notion/i.test(said?.title || '') && writesSince(h, n).length === 0 && rowOf(h, t.id).Status === 'Not started' && screen(h, t.id) === truth(h, t.id), `${said?.kind} ${said?.title}; ${writesSince(h, n).length} writes`);
}
{ // D. A Retry whose reads fail sends nothing, and Retry stays offered
  let bad = false;
  const h = await harness({ intercept: (call, tool, input) => (bad && (tool === 'fetch' || (tool === 'query-data-sources' && /instr\(replace/.test(input.data.query))) ? Promise.reject(Object.assign(new Error('read refused'), { code: 'upstream_error' })) : call(tool, input)) });
  const t = h.current.items.find(plain);
  h.arm((n) => (n === 1 ? 'hang' : undefined)); h.change(t.id, (x) => { x.done = 'Done'; }); await h.tick(2 * MIN); h.disarm();
  rowOf(h, t.id)['Person-locked fields'] = JSON.stringify(['Priority']); bad = true;
  const n = h.calls().length; lastSay(h, t.id)?.retry?.(); await h.tick(3 * MIN);
  const said = lastSay(h, t.id);
  ok('fourth review D: a Retry whose read of the row fails sends nothing and offers Retry again', writesSince(h, n).length === 0 && said?.kind === 'error' && !!said?.retry && list(rowOf(h, t.id)['Person-locked fields']).includes('Priority'), `${writesSince(h, n).length} writes; ${said?.kind} ${said?.title}`);
}
{ // E. A create refused: not sent again until a lookup ninety seconds after the first attempt finds nothing
  const h = await harness(), t = h.current.items.find(brief);
  const at = [], S = dsOf('sessions').replace('collection://', '');
  h.arm((n, tool, input) => { if (tool === 'notion-create-pages' && input.parent.data_source_id === S) { at.push(h.now); if (at.length === 1) return 'fail'; } return undefined; });
  h.change(t.id, start);
  for (let i = 0; i < 40; i++) { await h.tick(5000); const s = lastSay(h, t.id); if (s?.retry) { s.retry(); break; } }
  await h.tick(3 * MIN); h.disarm();
  ok('fourth review E: a refused create is sent again only after a lookup 90 s after the first attempt, and the page says it is checking', at.length === 2 && at[1] - at[0] >= 90e3 && h.statuses.some((s) => /Checking whether Notion took it/.test(s.title || '')) && mine(h, t.id).length === 1, `${at.length} creates, second at ${at[1] ? (at[1] - at[0]) / 1e3 : '-'} s`);
}
{ // E. … and when the first lands after all, the page shows one session and says so once, writing nothing
  let delayed;
  const h = await harness({ intercept: (call, tool, input) => { if (!delayed && tool === 'notion-create-pages' && input.parent.data_source_id === dsOf('sessions').replace('collection://', '')) { delayed = () => call(tool, input); return new Promise(() => {}); } return call(tool, input); } });
  const t = h.current.items.find(brief);
  h.change(t.id, start); await h.tick(2 * MIN); lastSay(h, t.id)?.retry?.(); await h.tick(3 * MIN);
  const landing = delayed(); await h.tick(1000); await landing;
  await h.tick(60e3); // the late session shows in Notion's lists only a minute after it lands
  const n = h.calls().length; await h.refresh(); await h.refresh();
  const runs = h.item(t.id)?.kids.filter((k) => k.kind === 'agent') || [], dup = h.statuses.filter((s) => /two agent sessions/i.test(s.title || ''));
  ok('fourth review E: two sessions with one Action ID are shown as one and reported once, with nothing written', mine(h, t.id).length === 2 && runs.length === 1 && dup.length === 1 && writesSince(h, n).length === 0, `${runs.length} shown, ${dup.length} notices, ${writesSince(h, n).length} writes`);
}

{ // F. The table's expectations are its own: a Mark sent that never marks its draft Used is caught by its clean run
  const skip = (call, tool, input, win) => (tool === 'notion-update-page' && win.__notionRows[dsOf('prepared')].some((r) => pageId(r.url) === pageId(input.page_id)) ? Promise.resolve({ payload: {} }) : call(tool, input));
  const r = await clean(A['Mark sent'], { intercept: skip });
  ok('fourth review F: the table\'s clean run of Mark sent fails when the draft update is skipped', !r.good, r.why);
}

/* ---------- part 0b: plain use, with another writer acting between the page's read and the person's action ---------- */
// No call fails. Each ends with the screen and the stand-in agreeing (the to-do's state, snooze, wait, day, plan and
// whether it is started, as a fresh read of Notion would show them).
{
  const h = await harness(), t = h.current.items.find(plain), row = rowOf(h, t.id);
  row['Person-locked fields'] = JSON.stringify(['Priority']);
  h.change(t.id, (x) => { x.done = 'Done'; }); await h.tick(15e3);
  seq('tick done after a lock was added elsewhere: Done, both locks, screen = Notion', row.Status === 'Done' && list(row['Person-locked fields']).join() === 'Priority,Status' && agree(h, t.id), `${row['Person-locked fields']} ${screen(h, t.id)}`);
}
{
  const h = await harness(), t = h.current.items.find(plain), row = rowOf(h, t.id);
  Object.assign(row, { Status: 'Not mine', 'date:Done at:start': new Date(h.now).toISOString() });
  const n = h.calls().length; h.change(t.id, (x) => { x.state = 'flight'; }); await h.tick(15e3);
  seq('set a state after the to-do was closed elsewhere: nothing sent, shown closed, said so', h.calls().length === n && row.Status === 'Not mine' && agree(h, t.id) && /closed in Notion/.test(lastSay(h, t.id)?.title || ''), `${h.calls().length - n} writes ${screen(h, t.id)}`);
}
{
  const h = await harness(), t = h.current.items.find(brief);
  const c = h.change(t.id, start); await h.tick(3000);
  Object.assign(mine(h, t.id)[0], { State: 'Finished', Result: 'Runner output' });
  h.undo(c); await h.tick(15e3);
  const s = mine(h, t.id)[0], brf = h.tables().prepared.find((x) => pageId(x.url) === t.start.prep);
  seq('undo a start after the session finished: the session and its brief stay as the runner left them, the to-do is back, said so', s.State === 'Finished' && s.Result === 'Runner output' && brf.State === 'Used' && rowOf(h, t.id).Status === 'Not started' && agree(h, t.id) && /left as it is/.test(lastSay(h, t.id)?.title || ''), `${s.State} ${brf.State} ${screen(h, t.id)} vs ${truth(h, t.id)}`);
}
{
  const h = await harness(), t = h.current.items.find(brief);
  const c = h.change(t.id, start); await h.tick(3000); await h.refresh();
  const S = h.tables().sessions; S.splice(S.indexOf(mine(h, t.id)[0]), 1);
  // a session Notion's lists do not return yet (a new row shows after a minute) is waited for, up to MADE.check
  h.undo(c); await h.tick(4 * MIN);
  const brf = h.tables().prepared.find((x) => pageId(x.url) === t.start.prep);
  seq('undo a start after the session was deleted: nothing written to it, the to-do is back, said so', mine(h, t.id).length === 0 && rowOf(h, t.id).Status === 'Not started' && brf.State === 'Used' && agree(h, t.id) && /no longer in Notion/.test(lastSay(h, t.id)?.title || ''), `${brf.State} ${lastSay(h, t.id)?.title}`);
}
{
  const h = await harness(), t = h.current.items.find(plain), row = rowOf(h, t.id);
  row.__trash = true;
  const n = h.calls().length; h.change(t.id, (x) => { x.day = '2026-12-08'; }); await h.tick(15e3);
  seq('move a to-do to a day after it was moved to Notion\'s trash: nothing sent, let go from the screen, said so', h.calls().length === n && !h.item(t.id) && /no longer in Notion/.test(lastSay(h, t.id)?.title || ''), `${h.calls().length - n} writes ${lastSay(h, t.id)?.title}`);
}
{
  const h = await harness(), t = h.current.items.find(plain), row = rowOf(h, t.id);
  row.Priority = 'High';
  h.change(t.id, (x) => { x.snz = { day: '2026-12-11', min: 14 * 60 }; }); await h.tick(15e3);
  seq('snooze after the automation changed the priority: snoozed, the new priority kept', row['date:Snooze until:start'] === SNOOZED && row.Priority === 'High' && agree(h, t.id), `${row.Priority} ${row['date:Snooze until:start']}`);
}
{
  const h = await harness(), t = h.current.items.find(message), d = h.tables().prepared.find((x) => pageId(x.url) === t.start.prep);
  d.State = 'Expired';
  h.change(t.id, sent); await h.tick(15e3);
  seq('mark sent after the draft expired: the to-do waits, the draft stays Expired, one Events line', rowOf(h, t.id).Status === 'Waiting' && d.State === 'Expired' && events(h, t.id) === 1 && agree(h, t.id), `${rowOf(h, t.id).Status} ${d.State} ${screen(h, t.id)} vs ${truth(h, t.id)}`);
}
{ // two tabs of the page over one record, a minute apart
  const one = await harness(), two = await harness();
  for (const k of Object.keys(one.win.__notionRows)) two.win.__notionRows[k] = one.win.__notionRows[k];
  const both = (ms) => Promise.all([one.tick(ms), two.tick(ms)]);
  const [t, o] = one.current.items.filter(plain);
  one.change(t.id, (x) => { x.state = 'flight'; }); await both(60e3);
  two.change(t.id, (x) => { x.day = '2026-12-08'; }); await both(15e3);
  const row = rowOf(one, t.id);
  seq('two tabs a minute apart, each changing a different field: both changes and both locks are in Notion', row.Status === 'In flight' && row['date:Do on:start'] === '2026-12-08' && list(row['Person-locked fields']).join() === 'Status,Do on', `${row.Status} ${row['date:Do on:start']} ${row['Person-locked fields']}`);
  one.change(o.id, (x) => { x.done = 'Done'; }); await both(60e3);
  const n = two.calls().length; two.change(o.id, (x) => { x.day = '2026-12-09'; }); await both(15e3);
  await one.refresh();
  seq('… and one tab ticks done while the other, a minute later, moves the same to-do: nothing sent over the close, both tabs show it closed', two.calls().length === n && rowOf(one, o.id).Status === 'Done' && agree(one, o.id) && agree(two, o.id) && agree(one, t.id) === true, `${two.calls().length - n} writes; ${screen(two, o.id)} vs ${truth(two, o.id)}`);
}

/* ---------- part 1: the third review's findings, each failing on d32d7aa ---------- */
{ // 1. a write that lands without answering, in the middle of a recovery: Retry must not say Saved over a half change
  const a = A['Mark sent'], cl = await clean(a);
  const r = await cell(a, (n) => (n === 2 ? 'fail' : n === 3 ? 'late' : undefined), { want: cl.want, keep: true });
  ok('finding 1: Mark sent, the draft refused, the next write landing unanswered: never "Saved" over a half change, and Retry ends whole', r.honest && r.truthful && whole(r, cl), why(r));
}
{
  const a = A['Mark started'], cl = await clean(a);
  const r = await cell(a, (n) => (n === 3 ? 'fail' : n === 4 ? 'late' : undefined), { want: cl.want, keep: true });
  ok('finding 1: … the same with a session: no Failed session behind a "saved" start, one session, whole', r.honest && r.truthful && whole(r, cl) && mine(r.h, r.t.id).every((s) => s.State !== 'Failed'), why(r));
}
{ // 2. another writer: a runner finishes the session, then the brief's update is refused
  const a = A['Mark started'];
  // writes: the to-do (1), the session (2), the brief used (3, refused, after the runner has finished the session)
  const r = await cell(a, (n, tool, input, win) => {
    if (n !== 3) return undefined;
    const s = win.__notionRows[dsOf('sessions')].find((x) => x['Started by'] === 'Person' && x.State === 'Started' && !/^0[0-9]/.test(pageId(x.url)));
    if (s) Object.assign(s, { State: 'Finished', Result: 'Done by the runner' });
    return 'fail';
  });
  const s = mine(r.h, r.t.id);
  ok('finding 2: a session a runner finished keeps its result when a later part of the change is refused', s.length === 1 && s[0].State === 'Finished' && s[0].Result === 'Done by the runner' && r.truthful, JSON.stringify(s.map((x) => [x.State, x.Result])) + why(r));
}
{ // … and a lock someone else added while the change was being checked
  const a = A['Mark done'];
  const r = await cell(a, (n) => (n === 1 ? 'hang' : undefined), { during: (h, t) => { const row = rowOf(h, t.id); row['Person-locked fields'] = JSON.stringify([...list(row['Person-locked fields']), 'Priority']); } });
  const row = rowOf(r.h, r.t.id), locks = list(row['Person-locked fields']);
  ok('finding 2: a lock another writer added while a save was being checked stays, and Retry adds the change\'s own', locks.includes('Priority') && (row.Status !== 'Done' || locks.includes('Status')) && r.truthful, `${row.Status} ${JSON.stringify(locks)}`);
}
{ // 3. a session created without an answer, moved on by its runner before the page looks for it
  const a = A['Mark started'], cl = await clean(a);
  const r = await cell(a, (n) => (n === 2 ? 'late' : undefined), { during: (h, t) => { const s = mine(h, t.id)[0]; if (s) Object.assign(s, { State: 'Running', 'date:Updated at:start': new Date(h.now).toISOString() }); } });
  // what the person would do if the page showed the to-do as not started: mark it started again
  if (r.h.item(r.t.id)?.flightBy !== 'you') { r.h.change(r.t.id, start); await r.h.tick(4 * MIN); for (const s of r.h.statuses.filter((x) => x.retry)) s.retry(); await r.h.tick(3 * MIN); }
  const s = mine(r.h, r.t.id);
  ok('finding 3: a session that moved on before the page looked is found by its Action ID: one session, never a second', s.length === 1 && r.h.item(r.t.id)?.flightBy === 'you' && whole(r, { ...cl, want: [r.end[0].record] }) && r.truthful, `${s.length} sessions; ${why(r)}`);
}
{ // 4. a read that began before the page learned something newer about a row is not taken in
  let gate = null, release = null;
  const h = await harness({ intercept: async (callTool, tool, input) => {
    const res = await callTool(tool, input);
    if (gate && tool === 'query-data-sources' && input.data.data_source_urls[0] === dsOf('todos') && !input.data.params.some((p) => /^[0-9a-f]{32}$/.test(p))) {
      gate = null; const held = structuredClone(res); await new Promise((r) => { release = r; }); return held;
    }
    return res;
  } });
  const t = h.current.items.find(message);
  h.arm((n) => (n === 1 ? 'late' : undefined));
  h.change(t.id, sent); await h.tick(25e3);
  gate = true; h.src.refresh(); await h.tick(10e3); // the refresh reads the to-dos as they stand at 25 s, and is held
  h.disarm(); release?.(); await h.tick(3 * MIN);
  for (const s of h.statuses.filter((x) => x.retry && x.id === `save:${t.id}`).slice(-1)) { s.retry(); await h.tick(3 * MIN); }
  ok('finding 4: a refresh that began before the page learned more about a row does not put the older row back on screen', screen(h, t.id) === truth(h, t.id), `${screen(h, t.id)} vs ${truth(h, t.id)}`);
}
{ // 6. a lookup of a kept session that fails is not taken for "the row is not there"
  const h = await harness({ intercept: async (callTool, tool, input) => {
    if (tool === 'query-data-sources' && input.data.data_source_urls[0] === dsOf('sessions') && /instr\(replace\("url"/.test(input.data.query)) throw Object.assign(new Error('busy'), { code: 'upstream_error' });
    return callTool(tool, input);
  } });
  const t = h.current.items.find(brief);
  h.win.__notionLag = 25 * MIN; // Notion's SQL does not return the new session for a long while
  h.change(t.id, start); await h.tick(4 * MIN); await h.refresh();
  await h.tick(12 * MIN); await h.refresh();
  ok('finding 6: a started session whose lookup fails is kept, not dropped after a quarter of an hour', h.item(t.id)?.flightBy === 'you' && mine(h, t.id).length === 1, shown(h.item(t.id)));
}
{ // 7. an Events line that is refused is a part like any other: not finished, with Retry, written once
  const a = A['Mark done'], cl = await clean(a);
  const r = await cell(a, (n, tool, input) => (tool === 'notion-create-pages' && input.parent?.data_source_id === dsOf('events').replace('collection://', '') ? 'fail' : undefined), { want: cl.want });
  ok('finding 7: a refused Events line leaves the change not finished, with Retry, and Retry writes it once', r.seen[0][0].said?.kind === 'error' && r.seen[0][0].said?.retry && r.honest && whole(r, cl), why(r));
}
{ // 9 (the checks' own): a short page does not end the read early, asserted straight after the shortened read
  let n = 0;
  const h = await harness({ intercept: async (callTool, tool, input) => {
    const r = await callTool(tool, input);
    // a short first page (fewer rows than asked, though more exist)
    if (tool === 'query-data-sources' && input.data.data_source_urls[0] === dsOf('todos') && ++n === 1) r.payload.results = r.payload.results.slice(0, 20);
    return r;
  } });
  const want = fresh(h).items.map((x) => x.id), ids = h.current.items.map((x) => x.id);
  ok(`finding 9: straight after a read whose first page was short, every open to-do is there (${want.length})`, n > 2 && want.length > 20 && ids.length === new Set(ids).size && want.every((id) => ids.includes(id)), `${ids.length} items, ${n} pages`);
}

/* ---------- part 2: the earlier reviews' read and queue cases ---------- */
{ // a save that never answers: the queue goes on, a refresh is taken in, the person is told, and then sees what Notion holds
  const h = await harness(), [t, o] = h.current.items.filter(plain);
  h.arm((n) => (n === 1 ? 'hang' : undefined));
  h.change(t.id, (x) => { x.state = 'flight'; });
  await h.tick(25e3);
  const n0 = h.adopts.length; h.change(o.id, (x) => { x.done = 'Done'; }); await h.tick(10e3);
  const otherSaved = rowOf(h, o.id).Status === 'Done';
  await h.refresh(); const refreshed = h.adopts.length > n0;
  const checking = h.statuses.some((s) => s.kind === 'note' && s.id === `save:${t.id}`);
  await h.tick(3 * MIN);
  const said = lastSay(h, t.id);
  ok('a save that never answers does not stop the next save, nor a refresh', otherSaved && refreshed);
  ok('… the person is told it is being checked, then that it is not finished, with Retry', checking && said?.kind === 'error' && !!said?.retry, JSON.stringify(h.statuses.filter((s) => s.id === `save:${t.id}`).map((s) => s.title)));
  ok('… and the screen shows what Notion holds', screen(h, t.id) === truth(h, t.id), `${screen(h, t.id)} vs ${truth(h, t.id)}`);
}
{ // every update hangs for an hour, another edit is made, a refresh is asked for
  const h = await harness(), t = h.current.items.find(plain);
  h.arm((n, tool) => (tool === 'notion-update-page' ? 'hang' : undefined));
  h.change(t.id, (x) => { x.state = 'flight'; }); await h.tick(1000);
  const n = h.win.__notionCalls.length, a0 = h.adopts.length;
  h.change(t.id, (x) => { x.day = '2026-12-08'; }); h.src.refresh(); await h.tick(60 * MIN);
  const said = lastSay(h, t.id);
  ok('with every update hanging for an hour, calls and refreshes go on, the screen shows Notion, and nothing says Saved', h.win.__notionCalls.length > n && h.adopts.length > a0 && screen(h, t.id) === truth(h, t.id) && !h.statuses.some((s) => s.kind === 'ok' && s.id === `save:${t.id}`), `${rowOf(h, t.id).Status} / ${h.item(t.id)?.state} / ${said?.kind}`);
}
{ // a session the page created, finished elsewhere and out of the window before any read returned it
  const h = await harness(), t = h.current.items.find(brief);
  h.win.__notionLag = 2 * MIN;
  h.change(t.id, start); await h.tick(1000);
  const s = mine(h, t.id)[0]; s.State = 'Finished'; s.Result = 'Completed';
  await h.tick(16 * 24 * 60 * MIN); await h.refresh();
  const read = h.item(t.id);
  ok('a kept session the window no longer returns is read by its id and let go', !read?.kids.some((k) => k.kind === 'agent' && k.state === 'flight') && read?.flightBy !== 'you', JSON.stringify(read?.kids));
}
{ // paging: a row removed after the first page shifts nothing
  let seen = new Set(), first = true;
  const h = await harness({ intercept: async (callTool, tool, input, win) => {
    const r = await callTool(tool, input);
    if (tool === 'query-data-sources' && input.data.data_source_urls[0] === dsOf('todos')) {
      for (const x of r.payload.results) seen.add(pageId(x.url));
      if (first) { first = false; const T = win.__notionRows[dsOf('todos')], row = T.find((x) => pageId(x.url) === pageId(r.payload.results[0].url)); T.splice(T.indexOf(row), 1); }
    }
    return r;
  } });
  const all = new Set(h.tables().todos.filter(inWindow).map((x) => pageId(x.url))), missed = [...all].filter((id) => !seen.has(id));
  ok(`paging: a row removed after the first page shifts nothing: every row that stays is read (${all.size} rows)`, all.size > 50 && missed.length === 0, `${missed.length} missed`);
}
{
  let n = 0;
  const h = await harness({ intercept: async (callTool, tool, input) => {
    const r = await callTool(tool, input);
    if (tool === 'query-data-sources' && input.data.data_source_urls[0] === dsOf('todos') && ++n === 2) r.payload.results = [{ ...r.payload.results[0] }, ...r.payload.results];
    return r;
  } });
  await h.refresh();
  const ids = h.current.items.map((x) => x.id);
  ok('paging: a row met on two pages is read once', ids.length === new Set(ids).size);
}
{ // one failed read of meetings keeps the meetings read before, straight after that one read
  const h = await harness(), count = (d) => [...d.days, ...d.ahead].reduce((a, x) => a + x.meetings.length, 0), m0 = count(h.current);
  h.win.__notionFail = { tool: 'query-data-sources', ds: dsOf('meetings') }; await h.refresh();
  ok('straight after one failed read of meetings, the meetings read before are still there, and the page says so', m0 > 0 && count(h.current) === m0 && h.statuses.some((s) => /meetings could not be read/i.test(s.title || '')), `${m0} → ${count(h.current)}`);
  ok('a partial read offers Try again', h.src.readFailed?.());
  await h.refresh();
  ok('a complete read clears Try again', h.src.readFailed?.() === false);
  h.win.__notionFail = { tool: 'query-data-sources', ds: dsOf('todos') }; await h.refresh();
  ok('a failed to-do read offers Try again over the last good list', h.src.readFailed?.() && count(h.current) === m0);
}
{ // two quick edits and an Undo
  const h = await harness(), t = h.current.items.find(plain);
  h.win.__notionDelay = { 'notion-update-page': 2500 };
  h.change(t.id, (x) => { x.state = 'flight'; }); const b = h.change(t.id, (x) => { x.day = '2026-12-08'; }); h.undo(b); await h.tick(30e3);
  const ups = h.calls().filter((x) => x.tool === 'notion-update-page' && pageId(x.input.page_id) === t.id).map((x) => x.input.properties);
  ok('two quick edits and an Undo: three writes, each keeping the locks before it', ups.length === 3 && JSON.parse(ups[1]['Person-locked fields']).includes('Status') && rowOf(h, t.id).Status === 'In flight');
}
{ // a write that landed unanswered, with a time in it, is read back as landed (Notion keeps no seconds): Retry sends
  // only the Events line, never the to-do again
  const h = await harness(), t = h.current.items.find(plain);
  await h.tick(7500); // a clock off the minute, so Done at carries seconds
  h.arm((n) => (n === 1 ? 'late' : undefined)); h.change(t.id, (x) => { x.done = 'Done'; }); await h.tick(4 * MIN); h.disarm();
  const said = lastSay(h, t.id), n0 = h.calls().length; said?.retry?.(); await h.tick(2 * MIN);
  const again = h.calls().slice(n0).map((c) => c.tool);
  ok('a landed write whose time Notion keeps to the minute is read back as landed: Retry sends only the Events line', /\d\d:\d\d:00/.test(rowOf(h, t.id)['date:Done at:start']) && JSON.stringify(again) === '["notion-create-pages"]' && lastSay(h, t.id)?.kind === 'ok', JSON.stringify(again));
}
{ // a newer change of a to-do whose change did not finish takes its place, and says so; Retry of the old one does nothing
  const h = await harness(), t = h.current.items.find(message);
  h.arm((n) => (n === 2 ? 'fail' : undefined));
  h.change(t.id, sent); await h.tick(MIN); h.disarm();
  const old = lastSay(h, t.id);
  h.change(t.id, (x) => { x.day = '2026-12-08'; }); await h.tick(MIN);
  const calls = h.calls().length; old?.retry?.(); await h.tick(2 * MIN);
  ok('a newer change of an unfinished one takes its place and says so, in place of the old message; the old Retry then sends nothing', !!old?.retry && /takes its place/.test(lastSay(h, t.id)?.title) && !lastSay(h, t.id)?.retry && h.calls().length === calls && rowOf(h, t.id)['date:Do on:start'] === '2026-12-08', `${old?.kind} ${lastSay(h, t.id)?.title}`);
}

/* ---------- the connector's tool names ---------- */
{ // A Notion connector that names its reads notion-query-data-sources and notion-fetch: the page reads and saves through them
  const h = await harness({ prefixed: true }), t = h.current?.items.find(plain), row = t && rowOf(h, t.id);
  if (t) { h.change(t.id, (x) => { x.done = 'Done'; }); await h.tick(MIN); }
  const reads = h.named.filter((n) => /query-data-sources|fetch$/.test(n)), bare = h.named.filter((n) => !n.startsWith('notion-'));
  ok('tool names: with a connector whose tools all start notion-, the page reads its record and saves a change, calling only the names the connector lists', !!t && row.Status === 'Done' && reads.length > 0 && bare.length === 0, `${h.current?.items.length ?? 'no'} to-dos, status ${row?.Status}; called ${[...new Set(h.named)].join(', ')}`);
}
{ // The connector that names them query-data-sources and fetch: the names stay as they were
  const h = await harness();
  ok('tool names: with a connector whose reads are query-data-sources and fetch, the page calls those names', h.current.items.length > 0 && h.named.includes('query-data-sources') && !h.named.some((n) => n === 'notion-query-data-sources' || n === 'notion-fetch'), [...new Set(h.named)].join(', '));
}

{ // The listing gives no tools while the connector names them notion-: the page learns the spelling from the refusal
  const h = await harness({ prefixed: true, unlisted: true }), t = h.current?.items.find(plain), row = t && rowOf(h, t.id);
  if (t) { h.change(t.id, (x) => { x.done = 'Done'; }); await h.tick(MIN); }
  const tried = [...new Set(h.named)];
  ok('tool names: with no listing and a connector whose tools start notion-, the page still reads its record and saves a change, after one refused call per tool', !!t && row.Status === 'Done' && h.named.filter((n) => n === 'query-data-sources').length === 1, `${h.current?.items.length ?? 'no'} to-dos, status ${row?.Status}; called ${tried.join(', ')}`);
}

{ // … and the spelling learnt from the refusal answers its first read with an error that may pass: tried once more, as any read is
  let failed = 0;
  const h = await harness({ prefixed: true, unlisted: true, intercept: (call, tool, input) => (tool === 'query-data-sources' && !failed++ ? Promise.reject(Object.assign(new Error('busy'), { code: 'upstream_error', retryable: true })) : call(tool, input)) });
  ok('tool names: a read refused by its written name, then failing once by the other in a way that may pass, is tried again and the record is read', failed > 1 && (h.current?.items.length ?? 0) > 0 && !h.statuses.some((x) => x.kind === 'error'), `${failed} calls reached Notion, ${h.current?.items.length ?? 'no'} to-dos; ${h.statuses.map((x) => x.title).join(' / ')}`);
}

/* ---------- page preferences: what the owner changes before the stored ones arrive ---------- */
{
  // the artifact's database takes 12 s to give the stored preferences; the owner marks a prep read, folds a group and
  // opens Track progress meanwhile. What was stored stays, with the changes over it.
  const seed = { since: '2026-11-20T08:00:00.000Z', shut: { 'work:area:Website': true, done: false }, prepRead: { 'm1/2026-12-03/11': '2026-12-03T08:00:00.000Z' }, winSeen: { keys: ['a', 'b'], levels: { 7: 2, 14: 3 } } };
  const h = await harness({ db: { seed, delay: 12e3 } });
  h.src.setPref('prepRead', { 'm2/2026-12-04/22': '2026-12-04T08:41:00.000Z' });
  h.src.setPref('shut', { done: true, snz: true, 'work:focus:maybe': true });
  h.src.setPref('winSeen', { keys: ['b', 'c'], levels: { 7: 3 } });
  await h.tick(20e3);
  const doc = h.docs.get('data/users/u-stand-in/today') || {}, same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  const want = { prepRead: { 'm1/2026-12-03/11': '2026-12-03T08:00:00.000Z', 'm2/2026-12-04/22': '2026-12-04T08:41:00.000Z' }, shut: { 'work:area:Website': true, done: true, snz: true, 'work:focus:maybe': true }, winSeen: { keys: ['a', 'b', 'c'], levels: { 7: 3, 14: 3 } } };
  const keys = Object.keys(want);
  ok('page preferences slow to arrive: a prep marked read, a fold and Track progress’s shown wins changed meanwhile are merged with the stored ones, on the page and in what is stored', keys.every((k) => same(h.src.pref(k), want[k]) && same(doc[k], want[k])), JSON.stringify(Object.fromEntries(keys.map((k) => [k, [h.src.pref(k), doc[k]]]))));
  // the same wait with nothing changed meanwhile: the stored ones are taken as they are
  const q = await harness({ db: { seed, delay: 12e3 } }); await q.tick(20e3);
  ok('page preferences slow to arrive, nothing changed meanwhile: the stored ones are taken as they are', ['prepRead', 'shut', 'winSeen'].every((k) => same(q.src.pref(k), seed[k])));
}
{
  // list controls are kept on this device under the owner's id: one changed before the id is known is written once it is
  const store = 'today-private:lists:u-stand-in', storage = new Map([[store, JSON.stringify({ workList: { pills: ['focus'], first: 'focus' }, poolList: { pills: ['type'], first: 'type' } })]]);
  const mine = { pills: ['area', 'focus'], first: 'area' };
  const h = await harness({ storage, early: (src) => src.setPref('workList', mine) });
  const kept = JSON.parse(storage.get(store) || '{}');
  ok('list controls changed before the owner is known: kept on this device once they are, beside the other list’s stored ones', kept.workList?.first === 'area' && kept.poolList?.first === 'type' && h.src.pref('workList')?.first === 'area' && h.src.pref('poolList')?.first === 'type', JSON.stringify(kept));
}

/* ---------- Adding a to-do (Quick action): a to-do added on the page is one new row ---------- */
// Shown at once, before Notion answers; "Saved" only once Notion holds the row; refused, hung or late, the screen is
// what Notion holds and Retry ends with exactly one row (the External key finds a create whose answer was lost).
const ADDED = 'Send Juno the invented deck';
const addedRows = (h) => h.tables().todos.filter((r) => /^fetch:/.test(r['External key'] || '') && r.Title === ADDED && !r.__trash);
const addedShown = (list) => JSON.stringify(list.filter((t) => t.title === ADDED).map((t) => ({ state: t.state, due: t.dueOn || null, day: t.day || null })));
async function addCell(plan) {
  const h = await harness(), from = h.calls().length;
  h.arm(plan); const t = h.add({ title: ADDED, due: '2026-12-11', doOn: '2026-12-07' });
  const at0 = { shown: h.current.items.filter((x) => x.title === ADDED).length, adding: !!t.adding && !t.notion };
  await h.tick(4 * MIN); h.disarm();
  const look = (stage) => ({ stage, rows: addedRows(h).length, screen: addedShown(h.current.items), truth: addedShown(fresh(h).items), said: lastSay(h, t.id), ids: h.current.items.filter((x) => x.title === ADDED).map((x) => x.id) });
  const seen = [look('first')];
  for (let n = 0; n < 4 && seen.at(-1).said?.retry; n++) { seen.at(-1).said.retry(); seen.at(-1).said.retry(); await h.tick(2.5 * MIN); seen.push(look(`retry ${n + 1}`)); }
  // past the new row's lag in Notion's lists, two more reads: one row, shown as Notion holds it
  await h.tick(MIN); await h.refresh(); await h.refresh(); seen.push(look('later'));
  const end = seen.at(-1), row = addedRows(h)[0];
  return { h, t, at0, seen, row, writes: h.calls().slice(from),
    honest: seen.every((x) => x.said?.kind !== 'ok' || x.rows === 1),
    truthful: seen.every((x) => x.screen === x.truth),
    whole: end.rows === 1 && end.said?.kind === 'ok' && /^Saved/.test(end.said.title) && end.ids.length === 1 && end.ids[0] === pageId(row?.url) };
}
const addWhy = (r) => r.seen.map((x) => `${x.stage}: ${x.said?.kind || '-'}${x.said?.retry ? '+retry' : ''} rows ${x.rows} ids ${x.ids.length}${x.screen === x.truth ? '' : ` SCREEN ${x.screen} ≠ NOTION ${x.truth}`}`).join(' | ');
{
  const r = await addCell(() => undefined), p = r.writes[0]?.input.pages[0].properties || {};
  const props = r.writes.length === 1 && r.writes[0].tool === 'notion-create-pages' && r.writes[0].input.parent.data_source_id === dsOf('todos').replace('collection://', '') && p.Title === ADDED && p.Status === 'Not started' && p.Origin === 'Self-started' && p.Source === 'Manual' && /^fetch:[0-9a-f-]{36}$/.test(p['External key']) && p['date:Created at:is_datetime'] === 1 && p['date:Last updated:is_datetime'] === 1 && p['date:Due:start'] === '2026-12-11' && p['date:Do on:start'] === '2026-12-07';
  ok('Adding a to-do, clean: shown at once before Notion answers, one create in To-dos (Not started, Self-started, Manual, a fetch: key, Created at and Last updated as times), "Saved to Notion", then shown under its own id as Notion holds it', r.at0.shown === 1 && r.at0.adding && props && r.whole && r.honest && r.truthful, `${JSON.stringify(r.at0)} ${r.writes.length} writes ${JSON.stringify(p)}; ${addWhy(r)}`);
}
for (const mode of ['fail', 'hang', 'late']) {
  const r = await addCell((w) => (w === 1 ? mode : undefined));
  ok(`Adding a to-do, the create ${mode}: never "Saved" before Notion holds it, the screen as Notion has it, and Retry ends with one row`, r.honest && r.truthful && r.whole, addWhy(r));
}
{ // once Notion made it, the added to-do is a to-do like any other: a change to it is saved under its own id
  const h = await harness(), t = h.add({ title: ADDED }); await h.tick(5000);
  const id = h.current.items.find((x) => x.title === ADDED)?.id;
  if (id) h.change(id, done); await h.tick(30e3);
  ok('Adding a to-do: the added to-do takes a change at once, once Notion made it (marked done, under its own id)', !!id && id !== t.id && addedRows(h)[0]?.Status === 'Done' && addedRows(h).length === 1, `${t.id} → ${id}; ${addedRows(h).map((r) => r.Status)}`);
}

/* ---------- part 3: every change that writes more than one row, against each failure ---------- */
const rows = [];
for (const a of ACTIONS) {
  const cl = await clean(a), n = cl.writes;
  const line = { action: a.name, writes: n, cells: [] };
  ok(`${a.name}: the clean run sends what its SPEC states (${SPEC[a.name].writes.join(', ')}) and leaves what it states`, cl.good, cl.why);
  for (let k = 1; k <= n; k++) {
    const what = cl.kinds[k - 1];
    for (const mode of ['fail', 'hang', 'late']) {
      const r = await cell(a, (w) => (w === k ? mode : undefined), { want: cl.want });
      const good = r.honest && r.truthful && whole(r, cl);
      const outcome = r.retried ? `not finished, shown as Notion has it; Retry ×${r.seen.length - 1} → whole` : 'saved whole';
      line.cells.push({ k, mode, what, outcome: good ? outcome : 'BAD', good });
      ok(`${a.name}: write ${k} of ${n} (${what}) ${mode}: ${good ? outcome : 'BAD'}`, good, why(r));
    }
  }
  rows.push(line);
}
if (TABLE) {
  console.log('\nTABLE');
  for (const l of rows) console.log(`${l.action} (${l.writes} writes): ${l.cells.map((c) => `#${c.k} ${c.what} ${c.mode} → ${c.outcome}`).join('; ')}`);
}
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
