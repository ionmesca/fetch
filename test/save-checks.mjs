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
import { ELSEWHERE_URL, OUTSIDE_URL, settingsBody } from '../host/fixtures.mjs';
import * as edit from '../app/changes.mjs';

setNow('2026-12-04T09:40:00'); // the harness's clock
const QS = queries({ todosDsId: 't' }, '2026-12-04'), inWindow = QS[0].test;

let fails = 0;
const ok = (name, c, more = '') => { if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${!c && more ? ` (${more})` : ''}`); };
const TABLE = process.argv.includes('--table');
const ONLY = (process.argv.find((a) => a.startsWith('--only='))?.slice(7) || '').toLowerCase();
const SHARD = (() => { const m = /^--shard=(\d+)\/(\d+)$/.exec(process.argv.find((a) => a.startsWith('--shard=')) || ''); return m ? { i: Number(m[1]), n: Number(m[2]) } : null; })();
let secIdx = 0, matched = 0;
const inScope = (name) => { const i = secIdx++, hit = (!SHARD || i % SHARD.n === SHARD.i) && (!ONLY || name.toLowerCase().includes(ONLY)); if (hit) matched++; return hit; };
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
    plan: r['date:Plan start:start'] || null, doOn: r['date:Do on:start'] || null, block: r['Calendar block ID'] || null,
    preps: preps.map((p) => T.prepared.find((x) => pageId(x.url) === p)?.State ?? null),
    sessions: mine(h, id).filter((x) => x.State !== 'Failed').map((x) => x.State),
  });
}
/** What the screen shows of a to-do: a closed one by being closed, an open one by its state, day, plan and start. */
const shown = (t) => (!t ? 'none' : t.done || t.gone ? JSON.stringify({ closed: t.done ? 'done' : 'not mine' }) : JSON.stringify({ state: t.state, snz: t.snz || null, flightBy: t.flightBy || null, waitingOn: t.waitingOn || null, day: t.day || null, slot: t.slot?.set ? [t.slot.day, t.slot.s, t.slot.e] : null, block: t.block?.id || null, start: t.start?.kind || null, prep: t.start?.prep || null }));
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

if (inScope('mention')) {
  const h = await harness(), row = h.tables().todos.find(r => r.__md?.Links), id = pageId(row.url);
  const target = 'https://www.notion.so/example/new-notes';
  const links = () => h.item(id).links.map(l => l.url);
  ok('mention: the first read recovers the target missing from the list', links().includes('https://www.notion.so/example/release-notes'));
  row.__md.Links = `Release notes | <mention-page url="${target}">Revised notes</mention-page>`;
  await h.refresh();
  ok('mention: Fetch again follows a changed destination even with the same label', links().length === 1 && links()[0] === target);
  const calls = () => h.win.__notionCalls.filter(c => c.tool === 'fetch' && c.input.id === id).length;
  const before = calls();
  await h.returnToTab();
  ok('mention: a routine read reuses a complete link without another lookup', calls() === before);
  row.__md.Links = `Release notes \\| <mention url="https://app.notion.com/p/0123456789abcdef0123456789abcdef">Revised notes</mention>`;
  await h.refresh();
  ok('mention: the shorter form Notion gives now is recovered too', links().length === 1 && links()[0] === 'https://app.notion.com/p/0123456789abcdef0123456789abcdef');
  row.Links = 'Minutes';
  row.__md.Links = 'Minutes';
  await h.tick(21000);
  await h.refresh();
  ok('mention: a missing target is never guessed from an older line', links().length === 0);
  row.__md.Links = `Minutes | <mention-page url="${target}">Notes</mention-page>`;
  await h.returnToTab();
  ok('mention: after an incomplete fetch the next background read tries again', links().includes(target));
  const slack = 'https://example.slack.com/archives/CEXAMPLE/p1700000000000100';
  row.Links = `Minutes\nDiscussion | ${slack}`;
  row.__md.Links = `Minutes | <mention-page url="${target}">Notes</mention-page><br />Discussion | ${slack}`;
  await h.tick(21000);
  await h.refresh();
  ok('mention: a working Slack link does not hide a missing Notion destination on the same row',
    links().length === 2 && links()[0] === target && links()[1] === slack);
  ok('mention: recovering links never writes to the record', h.calls().length === 0);
}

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
if (inScope('fifth review and pre-v8')) {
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
{ // A rename never writes over a title changed in Notion since the page read it, on the first try or on Retry
  const name = (x) => edit.rename(x, 'My own words'), theirs = 'A newer title [draft] from *Notion*';
  let h = await harness(), t = h.current.items.find(plain), row = rowOf(h, t.id);
  h.change(t.id, name); await h.tick(15e3);
  ok('rename: saved, and the page shows it', row.Title === 'My own words' && h.item(t.id).title === 'My own words');
  row.Title = theirs; const n = events(h, t.id);
  h.change(t.id, (x) => edit.rename(x, 'Other words')); await h.tick(2 * MIN);
  ok('rename: a newer title in Notion stays, the page says so and shows it', row.Title === theirs && lastSay(h, t.id)?.kind === 'error' && /another title/.test(lastSay(h, t.id).title) && h.item(t.id).title === theirs && events(h, t.id) === n, `${row.Title}; ${lastSay(h, t.id)?.title}; ${h.item(t.id).title}`);
  h = await harness(); t = h.current.items.find(plain); row = rowOf(h, t.id);
  h.arm((i) => (i === 1 ? 'fail' : null)); h.change(t.id, name); await h.tick(2 * MIN); h.disarm();
  row.Title = theirs; lastSay(h, t.id)?.retry?.(); await h.tick(2 * MIN);
  ok('rename: refused, then renamed in Notion, then Retry: the newer title stays', row.Title === theirs && /another title/.test(lastSay(h, t.id)?.title || ''), `${row.Title}; ${lastSay(h, t.id)?.title}`);
  h = await harness(); t = h.current.items.find(plain); row = rowOf(h, t.id);
  h.arm((i) => (i === 1 ? 'late' : null)); h.change(t.id, (x) => edit.rename(x, 'Fix the [beta] label_text *now*')); await h.tick(3 * MIN); h.disarm();
  ok('rename: a title with signs Notion escapes, answered late, is saved and not taken for a newer one', row.Title === 'Fix the [beta] label_text *now*' && !saysOf(h, t.id).some((x) => /another title|was changed/.test(x.title || '')), `${row.Title}; ${lastSay(h, t.id)?.title}`);
  // a newer title in Notion that the lists do not show yet: the page shows it at once, held over them like other fields
  h = await harness(); t = h.current.items.find(plain); row = rowOf(h, t.id);
  row.Title = 'A newer title from Notion';
  h.change(t.id, (x) => edit.rename(x, 'Other words')); await h.tick(12e3); // the read after it lands within the lists' lag
  ok('rename: refused for a newer title, the page shows that title at once, not the older one the lists still give', /another title/.test(lastSay(h, t.id)?.title || '') && h.item(t.id).title === 'A newer title from Notion', h.item(t.id).title);
  // a rename begun before a read brought a newer title: the title it began from is the one checked
  h = await harness(); t = h.current.items.find(plain); row = rowOf(h, t.id);
  const began = t.title;
  row.Title = 'Newer words from Notion'; await h.tick(25e3); await h.refresh();
  {
    const before = structuredClone({ items: [...h.current.items, ...h.current.ended] }), after = structuredClone(before);
    after.items.find((x) => x.id === t.id).title = 'My own words';
    h.src.save(before, after, { titled: { [t.id]: began } }); await h.tick(2 * MIN);
  }
  ok('rename: begun before a read brought a newer title, it never writes over that title', row.Title === 'Newer words from Notion' && /another title/.test(lastSay(h, t.id)?.title || ''), `${row.Title}; ${lastSay(h, t.id)?.title}`);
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
for (const sq of SEQ) if (inScope(`lagging lists ${sq.name}`)) {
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
if (inScope('fourth review and plain use')) {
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
for (const how of ['every lookup answers', 'lookups fail from 2 to 6 minutes']) { // C2. A start undone while nobody knows whether its session was made, which then lands: it is found and cancelled
  let t0 = Infinity, h = null;
  h = await harness({ intercept: (call, tool, input) => (how !== 'every lookup answers' && tool === 'query-data-sources' && input.data.query.includes('"Action ID" = ?') && h && h.now - t0 > 2 * MIN && h.now - t0 < 6 * MIN ? Promise.reject(Object.assign(new Error('down'), { code: 'upstream_error' })) : call(tool, input)) });
  const t = h.current.items.find(brief), S = dsOf('sessions').replace('collection://', '');
  let sent2 = 0;
  h.arm((n, tool, input) => (tool === 'notion-create-pages' && input.parent.data_source_id === S && ++sent2 === 1 ? { lands: how === 'every lookup answers' ? 50e3 : 100e3, answers: 100, error: 'upstream_error' } : undefined));
  t0 = h.now; h.change(t.id, start); await h.tick(1500);
  h.changeAll((items) => edit.putBack(one(items, t.id)));
  await h.tick(10 * MIN); h.disarm(); await h.refresh();
  const s = mine(h, t.id), now = h.item(t.id), brf = h.tables().prepared.find((x) => pageId(x.url) === t.start.prep), last = lastSay(h, t.id);
  ok(`a start undone while its session may still land (${how}): one session, found and marked Failed, the brief Ready, the to-do free to start again, and said saved`, sent2 === 1 && s.length === 1 && s[0].State === 'Failed' && brf.State === 'Ready' && rowOf(h, t.id).Status === 'Not started' && !now.flightBy && last?.kind === 'ok', `${sent2} creates, ${s.map((x) => x.State)}, brief ${brf.State}, ${rowOf(h, t.id).Status}, ${now.flightBy}: ${saysOf(h, t.id).map((x) => x.title).join(' | ')}`);
}
{ // C3. … and one that never lands: no session, no second create, and the undo is said saved
  const h = await harness(), t = h.current.items.find(brief), S = dsOf('sessions').replace('collection://', '');
  let sent2 = 0;
  h.arm((n, tool, input) => (tool === 'notion-create-pages' && input.parent.data_source_id === S && ++sent2 ? { answers: 100, error: 'upstream_error' } : undefined));
  h.change(t.id, start); await h.tick(1500);
  h.changeAll((items) => edit.putBack(one(items, t.id)));
  await h.tick(8 * MIN); h.disarm(); await h.refresh();
  ok('a start undone whose session never lands: none made, none made again, the to-do free to start again', sent2 === 1 && mine(h, t.id).length === 0 && rowOf(h, t.id).Status === 'Not started' && !h.item(t.id).flightBy && lastSay(h, t.id)?.kind === 'ok', `${sent2} ${saysOf(h, t.id).map((x) => x.title).join(' | ')}`);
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
}

/* ---------- part 1: the third review's findings, each failing on d32d7aa ---------- */
if (inScope('third review and queue')) {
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
}
/* ---------- a draft's words, edited on the page ---------- */
// The page says which text an edit started from (base); the source writes only while Notion still holds it.
const promptOf = async (opts) => { const h = await harness(opts), t = h.current.items.find((x) => x.start.kind === 'message' && x.start.prep && !x.done); return { h, t, prep: t.start.prep, row: () => h.tables().prepared.find((r) => pageId(r.url) === pageId(t.start.prep)) }; };
const sentMark = (x) => { const s = x.start; x.state = 'waiting'; x.waitingOn = s.to; x.start = { kind: 'do', label: 'Waiting for', text: `${s.to} to answer`, act: 'They replied' }; };
if (inScope('draft edit and rich text')) {
{ // Edited, then marked sent before Notion's lists show the edit: the draft is used, holding the words the person wrote
  const { h, t, prep, row } = await promptOf(), base = t.start.text, edited = `${base} Thanks!`;
  const said = h.src.edit(prep, edited, base); await h.tick(3000); const r1 = await said; h.item(t.id).start.text = edited;
  ok('edit: a draft edited on the page is written to its Prepared row', r1?.ok === true && row()?.Text === edited, JSON.stringify(r1));
  h.change(t.id, sentMark); await h.tick(MIN);
  ok('edit: marked sent seconds later, while the lists still show the old words, the draft is used', row()?.State === 'Used' && row()?.Text === edited, `state ${row()?.State}`);
}
{ // Exactly as typed: line breaks, a blank line, spaces at either end
  const { h, t, prep, row } = await promptOf(), typed = '  Hi Juno,\n\nThanks,\nRobin\n';
  const said = h.src.edit(prep, typed, t.start.text); await h.tick(3000); const r = await said;
  ok('edit: the words are written byte for byte as typed (Thanks,\\nRobin stays one line break)', r?.ok === true && row()?.Text === typed, JSON.stringify(row()?.Text));
}
{ // A draft that is no longer ready in Notion takes no edit
  const { h, t, prep, row } = await promptOf(); row().State = 'Expired';
  const said = h.src.edit(prep, 'New words', t.start.text); await h.tick(3000); const r = await said;
  ok('edit: a draft expired in Notion is not written over, and the page is told it is gone', r?.ok === false && r.why === 'gone' && row().Text !== 'New words', JSON.stringify(r));
}
{ // Changed elsewhere: the agent rewrote the draft since the edit started; nothing is written, the latest is said
  const { h, t, prep, row } = await promptOf(), base = t.start.text;
  row().Text = 'The agent’s newer words.'; await h.tick(25e3);
  const said = h.src.edit(prep, `${base} Mine.`, base); await h.tick(3000); const r = await said;
  ok('edit: a draft rewritten elsewhere since the edit began is not written over: a conflict, with Notion\'s latest', r?.ok === false && r.why === 'conflict' && r.latest === 'The agent’s newer words.' && row().Text === 'The agent’s newer words.', JSON.stringify(r));
  const keep = h.src.edit(prep, `${base} Mine.`, r.latest); await h.tick(3000); const r2 = await keep;
  ok('edit: Keep mine writes against the newly read text', r2?.ok === true && row().Text === `${base} Mine.`, JSON.stringify(r2));
}
{ // Emptied on purpose: written empty, and read back empty (never the old words again)
  const { h, t, prep, row } = await promptOf();
  const said = h.src.edit(prep, '', t.start.text); await h.tick(3000); const r = await said;
  await h.refresh(); const back = h.item(t.id)?.start;
  ok('edit: a draft emptied on purpose is written empty and stays empty after a read', r?.ok === true && row().Text === '' && back?.kind === 'message' && back.text === '', `${JSON.stringify(r)} ${JSON.stringify(back?.text)}`);
  await h.tick(25e3); await h.refresh();
  ok('… and once the lists show it too', h.item(t.id)?.start.text === '', JSON.stringify(h.item(t.id)?.start.text));
}
{ // The page's own write stands for the lists' lag only: a later change elsewhere is seen, and the draft is not marked used
  const { h, t, prep, row } = await promptOf(), base = t.start.text, mine = `${base} Thanks!`;
  const said = h.src.edit(prep, mine, base); await h.tick(3000); await said; h.item(t.id).start.text = mine;
  await h.tick(25e3); await h.refresh();
  row().Text = 'The agent rewrote it after the thread moved on.'; await h.tick(25e3);
  h.change(t.id, sentMark); await h.tick(MIN);
  ok('edit: the page\'s own earlier write cannot hide a later change elsewhere: marked sent, the rewritten draft stays Ready', row().State === 'Ready' && /moved on/.test(row().Text), `state ${row().State}`);
}
{ // Two edits in a row, the second against the first's words while the lists still show the words before both
  const { h, t, prep, row } = await promptOf(), base = t.start.text;
  const one = h.src.edit(prep, `${base} One.`, base); await h.tick(3000); await one;
  const two = h.src.edit(prep, `${base} One. Two.`, `${base} One.`); await h.tick(3000); const r = await two;
  ok('edit: a second edit seconds after the first is no conflict while the lists lag behind the first', r?.ok === true && row().Text === `${base} One. Two.`, JSON.stringify(r));
}
{ // Another writer's newer words, seconds before the person's save: the lists still show the old words, a fetch does not
  const { h, t, prep, row } = await promptOf(), base = t.start.text;
  row().Text = 'The agent’s newer words.'; await h.tick(2000);
  const said = h.src.edit(prep, `${base} Mine.`, base); await h.tick(3000); const r = await said;
  ok('edit: words rewritten elsewhere two seconds before a save, still unseen by the lists, are not written over: a conflict', r?.ok === false && r.why === 'conflict' && r.latest === 'The agent’s newer words.' && row().Text === 'The agent’s newer words.', `${JSON.stringify(r)} ${row().Text}`);
}
{ // Three saves of one draft within a few seconds, each from the words the one before wrote, all inside the lists' lag
  const { h, t, prep, row } = await promptOf(), base = t.start.text, one = `${base} One.`, two = `${one} Two.`, three = `${two} Three.`;
  const r1 = h.src.edit(prep, one, base); await h.tick(2000);
  const r2 = h.src.edit(prep, two, one); await h.tick(2000);
  const r3 = h.src.edit(prep, three, two); await h.tick(3000);
  const got = [await r1, await r2, await r3];
  ok('edit: three quick saves in a row are no conflict, and Notion ends with the third', got.every((r) => r?.ok === true) && row().Text === three, `${JSON.stringify(got)} ${row().Text}`);
}
{ // Copied, then rewritten elsewhere seconds before Mark sent: the lists still show the copied words, a fetch does not
  const { h, t, row } = await promptOf();
  row().Text = 'The agent rewrote it a moment ago.'; await h.tick(2000);
  h.change(t.id, sentMark); await h.tick(MIN);
  ok('mark sent: a draft rewritten elsewhere seconds before, still unseen by the lists, is not marked used', row().State === 'Ready' && /moment ago/.test(row().Text), `state ${row().State}`);
}
{ // Words with markdown's characters (Notion's fetch escapes them, and writes a new line as <br />) compare as words
  const { h, t, prep, row } = await promptOf(), odd = 'Use *option_two* <b>now</b> \\ [see] `x`\n\nThanks,\nRobin';
  const said = h.src.edit(prep, odd, t.start.text); await h.tick(3000); const r1 = await said;
  const again = h.src.edit(prep, `${odd}!`, odd); await h.tick(3000); const r2 = await again; h.item(t.id).start.text = `${odd}!`;
  h.change(t.id, sentMark); await h.tick(MIN);
  ok('edit: words with * _ < > \\ [ ] ` and line breaks are compared as words: edited twice, then marked used', r1?.ok === true && r2?.ok === true && row().Text === `${odd}!` && row().State === 'Used', `${JSON.stringify([r1, r2])} ${row().State}`);
}
{ // Exact words: a space added at the end is an edit, written, and read back with it
  const { h, t, prep, row } = await promptOf();
  row().Text = 'Hello'; await h.tick(25e3); await h.refresh();
  const said = h.src.edit(prep, 'Hello ', 'Hello'); await h.tick(3000); const r = await said;
  ok('edit: "Hello" to "Hello " is written (a space is part of the words)', r?.ok === true && row().Text === 'Hello ', `${JSON.stringify(r)} ${JSON.stringify(row().Text)}`);
  await h.tick(25e3); await h.refresh();
  row().Text = '\n  Hi Juno,\n\nThanks,\nRobin\n\n'; await h.tick(25e3); await h.refresh();
  ok('… and a read gives the words exactly as Notion holds them: spaces and blank lines at either end too', h.item(t.id)?.start.text === '\n  Hi Juno,\n\nThanks,\nRobin\n\n', JSON.stringify(h.item(t.id)?.start.text));
}

/* ---------- a write that answers without landing, and markdown that may be rich text ---------- */
// The connector can answer a write with its error inside a resolved result (isError), or with what looks like success
// while Notion does not hold the write. Neither is "Saved": the page fetches the row again and believes only that.
const ERROR = { isError: true, content: [{ type: 'text', text: 'validation_error' }] };
const onPrep = (answer) => async () => { // a harness whose write to Prepared rows answers `answer` (without writing)
  let prep = null;
  const p = await promptOf({ intercept: (call, tool, input) => (tool === 'notion-update-page' && prep && pageId(input.page_id) === prep ? Promise.resolve(structuredClone(answer(input))) : call(tool, input)) });
  prep = pageId(p.prep);
  return p;
};
for (const [what, answer] of [['answered with the tool\'s error (isError)', () => ERROR], ['answered as a success while Notion did not take it', (i) => ({ payload: { page_id: i.page_id }, content: [{ type: 'text', text: '{}' }] })]]) {
  {
    const { h, t, prep, row } = await onPrep(answer)(), base = t.start.text;
    const said = h.src.edit(prep, `${base} Mine.`, base); await h.tick(3000); const r = await said;
    ok(`edit: a write ${what} is not saved: the page is told it failed, and Notion keeps the words`, r?.ok === false && r.why === 'failed' && row().Text === base, `${JSON.stringify(r)} ${JSON.stringify(row().Text)}`);
    await h.refresh();
    ok('… and a read seconds later shows Notion\'s words, not the edit (nothing held on screen)', h.item(t.id)?.start.text === base, JSON.stringify(h.item(t.id)?.start.text));
  }
  {
    const { h, t, row } = await onPrep(answer)();
    h.change(t.id, sentMark); await h.tick(MIN);
    const said = lastSay(h, t.id);
    ok(`mark sent: the draft's write ${what}: never "Saved", the change is not finished, and the draft stays Ready`, row().State === 'Ready' && said?.kind === 'error' && /^Not finished/.test(said.title), `${row().State} ${JSON.stringify(said)}`);
  }
}
{ // Literal markdown characters, then rich text whose plain words differ: the fetch's bare markdown is not taken as
  // words; once Notion's lists have caught up with the edit, their plain words are, and they are not the base
  for (const [what, literal, plain, md] of [
    ['a link', '[review](https://example.com)', 'review', '[review](https://example.com)'],
    ['bold', '**bold**', 'bold', '**bold**'],
  ]) {
    const { h, t, prep, row } = await promptOf();
    row().Text = literal; await h.tick(25e3); await h.refresh();
    ok(`edit: the literal words ${JSON.stringify(literal)} read and shown as they are`, h.item(t.id)?.start.text === literal, JSON.stringify(h.item(t.id)?.start.text));
    // made rich text elsewhere: SQL gives the plain words, the fetch markdown that looks like the literal ones
    row().Text = plain; Object.defineProperty(row(), '__md', { value: { Text: md }, enumerable: false, writable: true, configurable: true });
    await h.tick(2000);
    const said = h.src.edit(prep, `${literal} thanks`, literal); await h.tick(3000); const r = await said;
    ok(`edit: over ${what} made elsewhere moments ago (fetch ${JSON.stringify(md)}), nothing is written: Notion is checked again later (checking)`, r?.ok === false && r.why === 'checking' && r.after > 0 && row().Text === plain, `${JSON.stringify(r)} ${JSON.stringify(row().Text)}`);
    await h.tick((r.after || 0) + 1000);
    const again = h.src.edit(prep, `${literal} thanks`, literal); await h.tick(3000); const r2 = await again;
    ok(`edit: … checked again once the lists have caught up: changed elsewhere, with the list's plain words, and nothing is written`, r2?.ok === false && r2.why === 'conflict' && r2.latest === plain && row().Text === plain, `${JSON.stringify(r2)} ${JSON.stringify(row().Text)}`);
    h.change(t.id, sentMark); await h.tick(MIN);
    ok(`mark sent: over ${what} made elsewhere, the draft is not marked used`, row().State === 'Ready', row().State);
  }
}
{ // An ordinary message round-trips and saves: quotes, apostrophes, underscores in words, a bare URL, emoji, other
  // scripts, blank lines, spaces at line ends; no false "unread"
  const { h, t, prep, row } = await promptOf(), base = t.start.text;
  const plain = '“Quick one,” said Juno. It’s Lea\'s call, isn\'t it?\n\nNotes: https://example.com/q4_plan?id=7&view=full for the snake_case_name 🎉👍🏽\n日本語のメモ · Ελληνικά · Привет\n\n\nThanks,  \nRobin  ';
  const one = h.src.edit(prep, plain, base); await h.tick(3000); const r1 = await one;
  const two = h.src.edit(prep, `${plain}!`, plain); await h.tick(3000); const r2 = await two;
  await h.tick(25e3); await h.refresh();
  ok('edit: an ordinary message with quotes, URL, underscores, emoji, other scripts, blank lines and end spaces saves, and saves again from its own words', r1?.ok === true && r2?.ok === true && row().Text === `${plain}!` && h.item(t.id)?.start.text === `${plain}!`, `${JSON.stringify([r1, r2])} ${JSON.stringify(row().Text)}`);
  h.change(t.id, sentMark); await h.tick(MIN);
  ok('… and marked sent, it is used', row().State === 'Used', row().State);
}
{ // Words that start with "[" or read as JSON stay words in the stand-in's fetch, as in Notion's
  for (const words of ['[draft] Hi Juno,\n\nThe two options:\n[1] teal\n[2] blue', '["teal","blue"]']) {
    const { h, t, prep, row } = await promptOf(), base = t.start.text;
    const one = h.src.edit(prep, words, base); await h.tick(3000); const r1 = await one;
    const two = h.src.edit(prep, `${words} `, words); await h.tick(3000); const r2 = await two;
    await h.tick(25e3); await h.refresh();
    ok(`edit: ${JSON.stringify(words)} round-trips as words: saved, saved again from them, and read back`, r1?.ok === true && r2?.ok === true && row().Text === `${words} ` && h.item(t.id)?.start.text === `${words} `, `${JSON.stringify([r1, r2])} ${JSON.stringify(row().Text)}`);
  }
}
}

/* ---------- Save draft: the press, checked against Notion before the one call ---------- */
const slackCalls = (h) => h.win.__notionCalls.filter((c) => c.server === 'Slack' || c.server === 'Gmail');
const routed = async (opts) => {
  const h = await harness(opts), t = h.current.items.find((x) => x.start.kind === 'message' && x.start.route?.via === 'slack');
  const row = () => h.tables().prepared.find((r) => pageId(r.url) === pageId(t.start.prep));
  h.src.draftable('slack'); await h.tick(500);
  return { h, t, row, route: t.start.route, account: h.src.draftable('slack'), press: () => ({ prep: t.start.prep, text: t.start.text, account: h.src.draftable('slack') }) };
};
if (inScope('save draft deliver')) {
{
  const { h, t, row, route, account, press } = await routed();
  ok('draft: the one declared Slack server with its draft tool is the account', account?.server === 'Slack' && account?.draft === 'slack_send_message_draft', JSON.stringify(account));
  const said = h.src.deliver(route, press()); await h.tick(3000); const r = await said, got = slackCalls(h);
  ok('draft: the row as pressed, still Ready with those words and that route: one draft, the words exactly', r?.ok === true && got.length === 1 && got[0].input.message === t.start.text && got[0].input.channel_id === route.conversation, `${JSON.stringify(r)} ${got.length}`);
  const words = '  Hi Juno,\n\nThe *second* option.\n';
  const ed = h.src.edit(t.start.prep, words, t.start.text); const queued = h.src.deliver(route, { ...press(), text: words }); await h.tick(5000);
  const r2 = await queued;
  ok('draft: pressed while an edit is still being saved, it waits for it, then saves those words', (await ed)?.ok === true && r2?.ok === true && slackCalls(h).at(-1).input.message === words, JSON.stringify(r2));
}
for (const [what, change, why] of [
  ['expired in Notion a moment ago', (row) => { row.State = 'Expired'; }, 'gone'],
  ['past its Expires at', (row) => { row['date:Expires at:start'] = '2026-12-04T08:00:00.000Z'; }, 'gone'],
  ['rewritten elsewhere a moment ago', (row) => { row.Text = 'The agent’s newer words.'; }, 'changed'],
  ['a space added at its end elsewhere', (row) => { row.Text = `${row.Text} `; }, 'changed'],
  ['routed elsewhere a moment ago (another thread)', (row) => { row['Send to'] = JSON.stringify({ ...JSON.parse(row['Send to']), root: '1700000000.000999' }); }, 'changed'],
  ['routed elsewhere a moment ago (a post, not the thread)', (row) => { const o = JSON.parse(row['Send to']); delete o.root; row['Send to'] = JSON.stringify({ ...o, mode: 'post' }); }, 'changed'],
  ['its route taken away', (row) => { row['Send to'] = ''; }, 'changed'],
  ['with only its permalink moved to another conversation', (row) => { row['Target URL'] = 'https://example.slack.com/archives/COTHER0001/p1700000000000100'; }, 'changed'],
  ['with only its permalink moved to another thread', (row) => { row['Target URL'] = 'https://example.slack.com/archives/CEXAMPLE01/p1700000000000300'; }, 'changed'],
]) {
  const { h, row, route, press } = await routed(), pressed = press();
  change(row()); await h.tick(2000);
  const said = h.src.deliver(route, pressed); await h.tick(3000); const r = await said;
  ok(`draft: a row ${what}, unseen by the lists: nothing is saved (${why})`, r?.ok === false && r.why === why && !slackCalls(h).length, `${JSON.stringify(r)} ${slackCalls(h).length}`);
}
{
  const { h, route, press } = await routed();
  h.win.__notionFail = { tool: 'fetch', code: 'upstream_error' };
  const said = h.src.deliver(route, press()); await h.tick(3000); const r = await said;
  ok('draft: Notion cannot be read just before: nothing is saved (unread)', r?.ok === false && r.why === 'unread' && !slackCalls(h).length, JSON.stringify(r));
}
{
  const { h, route, press } = await routed(), pressed = { ...press(), account: { server: 'Slack (other)', draft: 'slack_send_message_draft' } };
  const said = h.src.deliver(route, pressed); await h.tick(3000); const r = await said;
  ok('draft: an account other than the one the button named: nothing is saved', r?.ok === false && !slackCalls(h).length, JSON.stringify(r));
}
for (const [what, opts, want] of [
  ['two Gmail servers that could both be it', { apps: { Slack: ['slack_send_message_draft'], Gmail: ['create_draft'], 'claude.ai Gmail': ['create_draft'] } }, null],
  ['the page config naming one of the two', { apps: { Gmail: ['create_draft'], 'claude.ai Gmail': ['create_draft'] }, send: { gmail: { server: 'claude.ai Gmail' } } }, 'claude.ai Gmail'],
  ['the page config naming one that is not listed', { apps: { Gmail: ['create_draft'] }, send: { gmail: { server: 'Gmail (work)' } } }, null],
  ['one server under another name', { apps: { 'claude.ai Gmail': ['create_draft'] } }, 'claude.ai Gmail'],
  ['a Gmail that lists only send tools', { apps: { Gmail: ['send_message', 'reply'] } }, null],
  ['a page config naming a send tool', { apps: { Gmail: ['create_draft', 'send_message'] }, send: { gmail: { server: 'Gmail', draft: 'send_message' } } }, null],
  ['a runtime with no listTools', { noList: true }, null],
]) {
  const h = await harness(opts); h.src.draftable('gmail'); await h.tick(500); const a = h.src.draftable('gmail');
  ok(`draft account: ${what} → ${want || 'none (Copy only)'}`, want ? a?.server === want && a?.draft === 'create_draft' : a == null, JSON.stringify(a));
}
// A listing of every server that does not answer: a lookup of the default server alone cannot say no other could be it
const scopedOnly = async (server, all) => { if (!server) throw Object.assign(new Error('Claude did not answer in time'), { code: 'timeout' }); const r = await all(); return { servers: r.servers.filter((s) => s.server === server) }; };
for (const [what, opts, via, want] of [
  ['the full listing fails, the default Gmail alone answers', { listing: scopedOnly }, 'gmail', null],
  ['the full listing fails, the default Slack alone answers', { listing: scopedOnly }, 'slack', null],
  ['the full listing fails, the page config names the server and it alone answers', { listing: scopedOnly, apps: { Gmail: ['create_draft'], 'claude.ai Gmail': ['create_draft'] }, send: { gmail: { server: 'claude.ai Gmail' } } }, 'gmail', 'claude.ai Gmail'],
]) {
  const h = await harness(opts); h.src.draftable(via); await h.tick(500); const a = h.src.draftable(via);
  ok(`draft account: ${what} → ${want || 'none (Copy only)'}`, want ? a?.server === want : a == null, JSON.stringify(a));
}
// The declaration, listed again just before the call: one that changed after the press saves nothing
for (const [what, now] of [
  ['the Slack server no longer lists its draft tool', (r) => ({ servers: r.servers.map((s) => (s.server === 'Slack' ? { ...s, tools: [{ name: 'slack_send_message' }] } : s)) })],
  ['a second Slack server with the draft tool appeared', (r) => ({ servers: [...r.servers, { server: 'Slack (work)', tools: [{ name: 'slack_send_message_draft' }] }] })],
  ['the listing does not answer', () => { throw Object.assign(new Error('Claude did not answer in time'), { code: 'timeout' }); }],
]) {
  let moved = false;
  const { h, route, press } = await routed({ listing: async (server, all) => { const r = await all(); return moved && server !== 'Notion' ? now(r) : r; } }), pressed = press();
  moved = true;
  const said = h.src.deliver(route, pressed); await h.tick(3000); const r = await said;
  ok(`draft: after the press, ${what}: nothing is saved (changed), and Save draft is no longer offered`, r?.ok === false && r.why === 'changed' && !slackCalls(h).length && h.src.draftable('slack') == null, `${JSON.stringify(r)} ${slackCalls(h).length}`);
}
{ // The account asked again on every press: unchanged, the draft is saved
  const { h, route, press } = await routed({ listing: async (server, all) => all() });
  const said = h.src.deliver(route, press()); await h.tick(3000); const r = await said;
  ok('draft: the declaration unchanged since the press: one draft', r?.ok === true && slackCalls(h).length === 1, JSON.stringify(r));
}
{ // Made rich text by the time of the press: nothing is saved until the lists have caught up, then only for the
  // plain words pressed
  for (const [what, plainNow, want] of [['the same words made bold', null, 'ok'], ['words made bold and changed', 'Other words', 'changed']]) {
    const { h, row, route, press } = await routed(), pressed = press();
    row().Text = plainNow ?? `${row().Text} `; if (!plainNow) row().Text = pressed.text; // an edit elsewhere, ending on the pressed words
    Object.defineProperty(row(), '__md', { value: { Text: `**${row().Text}**` }, enumerable: false, writable: true, configurable: true }); await h.tick(1000);
    const said = h.src.deliver(route, pressed); await h.tick(3000); const r = await said;
    ok(`draft: ${what} moments ago (fetch gives formatting): nothing is saved yet (checking)`, r?.ok === false && r.why === 'checking' && r.after > 0 && !slackCalls(h).length, JSON.stringify(r));
    await h.tick((r.after || 0) + 1000);
    const again = h.src.deliver(route, pressed); await h.tick(3000); const r2 = await again;
    ok(`draft: … pressed on once the lists have caught up: ${want === 'ok' ? 'saved, the plain words exactly' : 'nothing is saved (changed)'}`, want === 'ok' ? r2?.ok === true && slackCalls(h).length === 1 && slackCalls(h)[0].input.message === pressed.text : r2?.ok === false && r2.why === 'changed' && !slackCalls(h).length, JSON.stringify(r2));
  }
}
}

/* ---------- words whose markdown may be formatting: $ ~ _ * as the characters themselves ---------- */
// Notion's fetch may give $ ~ _ * bare or escaped when they are only characters (the stand-in plays both:
// window.__notionMarkdown). Bare, they may be formatting: the page never guesses, waits until Notion's lists have caught
// up with the row's last edit (LAG), and takes their plain words then. Nothing is ever stuck: successive edits, Save
// draft and Mark used all end saved, in both conventions. (pageEdit asks again as main.js does: after `after`.)
const pageEdit = async (h, prep, text, base) => {
  const seen = [];
  for (let i = 0; i < 3; i++) {
    const said = h.src.edit(prep, text, base); await h.tick(3000); const r = await said; seen.push(r?.why || 'ok');
    if (r?.why !== 'checking') return { r, seen };
    await h.tick((r.after || 0) + 1000);
  }
  return { r: { ok: false, why: 'unread' }, seen };
};
const pageDeliver = async (h, route, snap) => {
  const seen = [];
  for (let i = 0; i < 3; i++) {
    const said = h.src.deliver(route, snap); await h.tick(3000); const r = await said; seen.push(r?.why || 'ok');
    if (r?.why !== 'checking') return { r, seen };
    await h.tick((r.after || 0) + 1000);
  }
  return { r: { ok: false, why: 'unread' }, seen };
};
for (const mode of ['bare', 'escaped']) {
  for (const words of ['$5 or $10', '~5 to ~10', 'snake_case_name', '5 * 3']) if (inScope(`markdown ${mode} ${words}`)) {
    const name = `${JSON.stringify(words)}, the fetch giving them ${mode}`;
    { // successive edits, then Save draft
      const { h, t, row, route, press } = await routed(); h.win.__notionMarkdown = mode;
      const base = t.start.text, prep = t.start.prep;
      const one = await pageEdit(h, prep, words, base);
      const two = await pageEdit(h, prep, `${words}!`, words);
      const three = await pageEdit(h, prep, `${words}!!`, `${words}!`);
      ok(`edit ${name}: three successive saves all end saved, and Notion holds the last`, [one, two, three].every((x) => x.r?.ok === true) && row().Text === `${words}!!`, `${JSON.stringify([one, two, three])} ${JSON.stringify(row().Text)}`);
      if (mode === 'bare') ok(`edit ${name}: the first save, its words just written, is checked again (Checking Notion…) and then saved`, one.seen[0] === 'checking' && one.seen.at(-1) === 'ok', JSON.stringify(one.seen));
      else ok(`edit ${name}: escaped, every save is read back at once, without a check later`, [one, two, three].every((x) => x.seen.length === 1), JSON.stringify([one.seen, two.seen, three.seen]));
      const d = await pageDeliver(h, route, { ...press(), text: `${words}!!` });
      ok(`draft ${name}: Save draft saves those words, exactly, once`, d.r?.ok === true && slackCalls(h).length === 1 && slackCalls(h)[0].input.message === `${words}!!`, `${JSON.stringify(d)} ${slackCalls(h).length}`);
    }
    { // Mark used, minutes after the words were saved, and seconds after
      for (const soon of [false, true]) {
        const { h, t, row } = await promptOf(); h.win.__notionMarkdown = mode;
        const e = await pageEdit(h, t.start.prep, words, t.start.text); h.item(t.id).start.text = words;
        if (!soon) await h.tick(2 * MIN); else { row().Headline = 'Touched elsewhere'; await h.tick(1000); } // a row edited a second ago
        h.change(t.id, sentMark); await h.tick(4 * MIN);
        ok(`mark sent ${name}${soon ? ', the row edited a second before' : ''}: the draft is used`, e.r?.ok === true && row().State === 'Used' && row().Text === words, `${JSON.stringify(e)} ${row().State}`);
      }
    }
  }
}
if (inScope('markdown equation and PR 9')) {
{ // A formatted value whose plain list words differ from the base is changed elsewhere, never written over, in both
  for (const mode of ['bare', 'escaped']) {
    const { h, t, prep, row } = await promptOf(); h.win.__notionMarkdown = mode;
    const base = '$5 or $10';
    await pageEdit(h, prep, base, t.start.text); await h.tick(2 * MIN);
    row().Text = '5 or 10'; Object.defineProperty(row(), '__md', { value: { Text: '$5 or $10' }, enumerable: false, writable: true, configurable: true }); // an equation made elsewhere
    await h.tick(1000);
    const e = await pageEdit(h, prep, `${base} each`, base);
    ok(`edit (${mode}): words made an equation elsewhere (fetch "$5 or $10", plain "5 or 10"): checked, then changed elsewhere, and nothing is written`, e.seen[0] === 'checking' && e.r?.why === 'conflict' && e.r.latest === '5 or 10' && row().Text === '5 or 10', `${JSON.stringify(e)} ${JSON.stringify(row().Text)}`);
  }
}

/* ---------- an edit whose landing was not confirmed, then typed back ---------- */
// After A → B whose read-back did not answer ('unsure'), Notion may hold B. Words typed back to A are saved through the
// record (main.js never takes A for saved on its own): Notion holding B, A is written against B; holding neither, it is
// changed elsewhere. Also when A is typed while B's read-back is still under way.
const hungBack = async () => { // the first fetch of the draft after a write to it never answers
  let prep = null, step = 0; // 1: the write was sent; 2: its read-back hung
  const p = await promptOf({ intercept: (call, tool, input) => {
    if (tool === 'notion-update-page' && prep && pageId(input.page_id) === prep && step === 0) { step = 1; return call(tool, input); }
    if (tool === 'fetch' && step === 1 && pageId(input.id) === prep) { step = 2; return new Promise(() => {}); }
    return call(tool, input);
  } });
  prep = pageId(p.prep);
  return p;
};
{
  const { h, t, prep, row } = await hungBack(), A = t.start.text, B = `${A} Changed my mind.`;
  const one = h.src.edit(prep, B, A); await h.tick(60e3); const r1 = await one;
  ok('edit: A → B, its read-back never answers: not sure it saved, and Notion holds B', r1?.ok === false && r1.why === 'unsure' && row().Text === B, `${JSON.stringify(r1)} ${JSON.stringify(row().Text)}`);
  const back = h.src.edit(prep, A, A); await h.tick(3000); const r2 = await back;
  ok('edit: … typed back to A: written against B, and Notion ends on A (what the screen shows)', r2?.ok === true && row().Text === A, `${JSON.stringify(r2)} ${JSON.stringify(row().Text)}`);
}
{
  const { h, t, prep, row } = await hungBack(), A = t.start.text, B = `${A} Changed my mind.`;
  const one = h.src.edit(prep, B, A); await h.tick(2000);
  const back = h.src.edit(prep, A, A); // typed back while B's read-back is still under way
  await h.tick(60e3); const [r1, r2] = [await one, await back];
  ok('edit: A → B, typed back to A while B\'s read-back hangs: Notion ends on A, and only the second says saved', r1?.why === 'unsure' && r2?.ok === true && row().Text === A, `${JSON.stringify([r1, r2])} ${JSON.stringify(row().Text)}`);
}
{
  const { h, t, prep, row } = await hungBack(), A = t.start.text, B = `${A} Changed my mind.`;
  const one = h.src.edit(prep, B, A); await h.tick(60e3); await one;
  row().Text = 'The agent’s newer words.'; await h.tick(2000);
  const back = h.src.edit(prep, A, A); await h.tick(3000); const r2 = await back;
  ok('edit: A → B unsure, then rewritten elsewhere, then typed back to A: changed elsewhere, nothing written', r2?.ok === false && r2.why === 'conflict' && r2.latest === 'The agent’s newer words.' && row().Text === 'The agent’s newer words.', `${JSON.stringify(r2)} ${JSON.stringify(row().Text)}`);
}
{ // a write that never lands and never answers: typed back to A, Notion holds A, nothing more is written
  const { h, t, prep, row } = await promptOf(), A = t.start.text, B = `${A} Changed my mind.`;
  h.arm((n) => (n === 1 ? 'hang' : undefined));
  const one = h.src.edit(prep, B, A); await h.tick(60e3); const r1 = await one; h.disarm();
  const before = h.calls().length;
  const back = h.src.edit(prep, A, A); await h.tick(3000); const r2 = await back;
  ok('edit: A → B never landed, typed back to A: saved without a write, Notion holds A', r1?.why === 'unsure' && r2?.ok === true && row().Text === A && h.calls().length === before, `${JSON.stringify([r1, r2])} ${JSON.stringify(row().Text)}`);
}

/* ---------- the review of b315a28 (PR 9): each check here fails on that build ---------- */
/** A read the page takes in, seconds from now (a refresh asked moments after a change may wait for the next). */
const readSoon = async (h) => { const n = h.adopts.length; for (let i = 0; i < 4 && h.adopts.length === n; i++) await h.refresh(2000); return h.adopts.length > n; };
{ // 3. Use latest, then a read while the lists still give the words before the other writer's: the card keeps the latest
  const { h, t, prep, row } = await promptOf(), base = t.start.text;
  row().Text = 'The agent’s newer words.'; await h.tick(2000);
  const said = h.src.edit(prep, `${base} Mine.`, base); await h.tick(3000); const r = await said;
  h.item(t.id).start.text = r.latest; // Use latest
  const read = await readSoon(h);
  ok('edit: Use latest, then a read within Notion\'s lag: the card keeps the latest words, never the ones before', read && r?.why === 'conflict' && h.item(t.id)?.start.text === 'The agent’s newer words.', JSON.stringify(h.item(t.id)?.start.text));
}
{ // 3. Keep mine, then a read within the lag: the person's words stay
  const { h, t, prep, row } = await promptOf(), base = t.start.text;
  row().Text = 'The agent’s newer words.'; await h.tick(2000);
  const said = h.src.edit(prep, `${base} Mine.`, base); await h.tick(3000); const r = await said;
  const mine = `${r.latest} Mine.`, kept = h.src.edit(prep, mine, r.latest); await h.tick(3000); const r2 = await kept; h.item(t.id).start.text = mine;
  const read = await readSoon(h);
  ok('edit: Keep mine, then a read within Notion\'s lag: the card keeps the person\'s words, never the ones before the conflict', read && r2?.ok === true && row().Text === mine && h.item(t.id)?.start.text === mine, JSON.stringify(h.item(t.id)?.start.text));
}
{ // 3. A → B unsure, then C over it, then a read whose lists still give A: the card keeps C
  const { h, t, prep, row } = await hungBack(), A = t.start.text, B = `${A} One.`, C = `${A} Two.`;
  h.win.__notionPropLag = [120e3, 120e3];
  const one = h.src.edit(prep, B, A); await h.tick(60e3); const r1 = await one;
  const two = h.src.edit(prep, C, A); await h.tick(3000); const r2 = await two; h.item(t.id).start.text = C;
  const read = await readSoon(h);
  ok('edit: a save over an unsure one, then a read whose lists still give the words before both: the card keeps the last save', read && r1?.why === 'unsure' && r2?.ok === true && row().Text === C && h.item(t.id)?.start.text === C, `${JSON.stringify([r1, r2])} ${JSON.stringify(h.item(t.id)?.start.text)}`);
}
for (const mode of ['fail', 'hang']) { // 4. A → B unsure; C's write refused or unanswered; Try again: B is still the page's own
  const { h, t, prep, row } = await hungBack(), A = t.start.text, B = `${A} One.`, C = `${A} Two.`;
  const one = h.src.edit(prep, B, A); await h.tick(60e3); const r1 = await one;
  h.arm((n) => (n === 1 ? mode : undefined));
  const two = h.src.edit(prep, C, A); await h.tick(30e3); const r2 = await two; h.disarm();
  const three = h.src.edit(prep, C, A); await h.tick(3000); const r3 = await three;
  ok(`edit: A → B unsure, then C's write ${mode === 'fail' ? 'refused' : 'unanswered'}: Try again writes C over B, the page's own words (no false Changed elsewhere)`, r1?.why === 'unsure' && r2?.why === (mode === 'fail' ? 'failed' : 'unsure') && r3?.ok === true && row().Text === C, `${JSON.stringify([r1, r2, r3])} ${JSON.stringify(row().Text)}`);
}
{ // 6. A listing that does not answer just before a draft: Save draft is offered again once a later listing answers
  let down = false;
  const { h, route, press } = await routed({ listing: async (server, all) => { if (down) throw Object.assign(new Error('Claude did not answer in time'), { code: 'timeout' }); return all(); } });
  down = true;
  const said = h.src.deliver(route, press()); await h.tick(3000); const r = await said;
  const off = h.src.draftable('slack');
  down = false; await h.tick(31e3); h.src.draftable('slack'); await h.tick(500);
  ok('draft: a listing that timed out just before a draft: nothing saved, then Save draft is back once a listing answers', r?.why === 'changed' && off == null && h.src.draftable('slack')?.server === 'Slack', `${JSON.stringify(r)} ${JSON.stringify(h.src.draftable('slack'))}`);
}
for (const [what, apps, via, want] of [ // 9. a draft tool by its other spelling; 13. a server name with underscores
  ['Slack\'s draft tool listed as send_message_draft', { Slack: ['send_message_draft'] }, 'slack', ['Slack', 'send_message_draft']],
  ['Gmail\'s draft tool listed as gmail_create_draft', { Gmail: ['gmail_create_draft'] }, 'gmail', ['Gmail', 'gmail_create_draft']],
  ['a Gmail that lists only gmail_send_message', { Gmail: ['gmail_send_message'] }, 'gmail', null],
  ['a Slack server named claude_ai_Slack', { claude_ai_Slack: ['slack_send_message_draft'] }, 'slack', ['claude_ai_Slack', 'slack_send_message_draft']],
  ['a server named Slackbot is not Slack', { Slackbot: ['slack_send_message_draft'] }, 'slack', null],
]) {
  const h = await harness({ apps }); h.src.draftable(via); await h.tick(500); const a = h.src.draftable(via);
  ok(`draft account: ${what} → ${want ? want.join(' / ') : 'none (Copy only)'}`, want ? a?.server === want[0] && a?.draft === want[1] : a == null, JSON.stringify(a));
}
{ // 9. the draft is saved by the spelling the listing gives
  const { h, route, press } = await routed({ apps: { Slack: ['send_message_draft'], Gmail: ['create_draft'] } });
  const said = h.src.deliver(route, press()); await h.tick(3000); const r = await said, got = slackCalls(h);
  ok('draft: saved with the draft tool by the spelling the declaration lists', r?.ok === true && got.length === 1 && got[0].tool === 'send_message_draft', `${JSON.stringify(r)} ${JSON.stringify(got.map((c) => c.tool))}`);
}
{ // 13. a connector that answers with its JSON as text only: Open draft still has its link
  const h = await harness(), t = h.current.items.find((x) => x.start.kind === 'message' && x.start.route?.via === 'gmail');
  h.src.draftable('gmail'); await h.tick(500); h.win.__sendBare = true;
  const said = h.src.deliver(t.start.route, { prep: t.start.prep, text: t.start.text, account: h.src.draftable('gmail') }); await h.tick(3000); const r = await said;
  ok('draft: a connector that answers with JSON text and no payload: the draft\'s link is read from the text', r?.ok === true && /^https:\/\/mail\.google\.com\//.test(r.url || ''), JSON.stringify(r));
}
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
/* A create that reaches Notion after the page stopped waiting for it, or whose answer names no page. Each check here fails
   on the build where one empty lookup 90 s after sending was taken for proof (c3eef2a). `press`: the person presses what
   the page offers within a second of its being offered, every time; `said` is everything the page told them. */
const NOTHING = { payload: { pages: [] }, content: [{ type: 'text', text: '{"pages":[]}' }] };
async function lateAdd(plan, { press = true, ms = 10 * MIN, hopts } = {}) {
  const h = await harness(hopts); let sent = 0;
  h.arm((w) => { sent++; return plan(w); });
  const t = h.add({ title: ADDED }), t0 = h.now, said = [], pressed = new Set();
  let honest = true, most = 0;
  for (let at = 0; at < ms; at += 1000) {
    await h.tick(1000);
    const s = lastSay(h, t.id); most = Math.max(most, addedRows(h).length);
    if (s && said.at(-1)?.s !== s) { said.push({ s, at: h.now - t0 }); if (s.kind === 'ok' && addedRows(h).length !== 1) honest = false; }
    if (s?.retry && !pressed.has(s) && press) { pressed.add(s); s.retry(); s.retry(); }
  }
  await h.refresh(); await h.refresh();
  const ids = h.current.items.filter((x) => x.title === ADDED).map((x) => x.id), last = lastSay(h, t.id), saved = said.find((x) => x.s.kind === 'ok');
  return { h, t, said, honest, most, rows: addedRows(h).length, sent, last, saved, ids, once: honest && most === 1 && last?.kind === 'ok' && ids.length === 1 && ids[0] === pageId(addedRows(h)[0]?.url) };
}
const lateWhy = (r) => `rows ${r.rows} creates ${r.sent} ids ${r.ids.length}: ${r.said.map((x) => `${Math.round(x.at / 1000)} s ${x.s.kind}${x.s.retry ? ` [${x.s.label || 'Retry'}]` : ''} "${x.s.title}"`).join(' | ')}`;
{
  const r = await lateAdd((w) => (w === 1 ? { lands: 50e3 } : undefined));
  ok('Adding a to-do, landing 50 s late with no answer, Retry pressed the moment it is offered: one create, one row, then Saved', r.once && r.sent === 1, lateWhy(r));
}
{
  const r = await lateAdd((w) => (w === 1 ? { lands: 50e3, answers: 51e3 } : undefined));
  ok('Adding a to-do, its answer 51 s late: the late answer settles it at once (it names the page), before any lookup could', r.once && r.sent === 1 && r.saved?.at < 55e3, lateWhy(r));
}
for (const [what, plan, want] of [
  ['and nothing was made', { answers: 100, with: NOTHING }, 2],
  ['though the row was made', { lands: 50, answers: 100, with: NOTHING }, 1],
]) {
  const r = await lateAdd((w) => (w === 1 ? plan : undefined));
  ok(`Adding a to-do, an answer that names no page ${what}: not Saved until Notion is seen to hold it, and one row in the end`, r.once && r.sent === want, lateWhy(r));
}
{ // an answer that only gives back what was asked names the data source and the key, not a page
  const r = await lateAdd((w) => (w === 1 ? { answers: 100, with: { payload: { parent: { data_source_id: dsOf('todos').slice('collection://'.length) } } } } : undefined), { press: false });
  ok('Adding a to-do, an answer with the data source’s id alone: that is no page, so never Saved', r.honest && !r.saved && r.rows === 0, lateWhy(r));
}
for (const [what, payload] of [
  ['a request id alone', { request_id: '12345678-9999-4444-8444-555555555555' }],
  ['a list of something else', { pages: [{ object: 'database', id: '12345678-9999-4444-8444-555555555555' }] }],
  ['nothing in it', 'null'],
  ['a page with no id of its own, under its parent', { object: 'page', parent: { database_id: '12345678-9999-4444-8444-555555555555' } }],
]) { // an id in an answer is the new page's only where the answer gives a page
  const r = await lateAdd((w) => (w === 1 ? { answers: 100, with: { payload } } : undefined), { press: false });
  ok(`Adding a to-do, an answer with ${what}: that is no page, so never Saved`, r.honest && !r.saved && r.rows === 0, lateWhy(r));
}
{ // a lost connection is no refusal, however soon it comes: the row may still land
  const r = await lateAdd((w) => (w === 1 ? { lands: 50e3, answers: 100, error: 'upstream_error' } : undefined));
  ok('Adding a to-do, the connection lost at once and the row landing 50 s later, Retry pressed the moment it is offered: one create, one row, then Saved', r.once && r.sent === 1, lateWhy(r));
}
{ // the page gave up and left the choice to the person, who chose nothing; then the answer came
  const r = await lateAdd((w) => (w === 1 ? { lands: 5.5 * MIN, answers: 5.5 * MIN + 1000 } : undefined), { press: false });
  ok('Adding a to-do, answered after the page gave up: the late answer settles it, Saved and on screen under its own id, with one create', r.once && r.sent === 1 && r.said.some((x) => x.s.kind === 'error' && x.at < 5 * MIN), lateWhy(r));
}
{ // never answered: no lookup can prove it will not land, so the page says so and the person decides
  const r = await lateAdd((w) => (w === 1 ? { lands: 8 * MIN } : undefined), { press: false, ms: 7 * MIN }), ask = r.said.at(-1);
  ok('Adding a to-do, never answered: no second create by itself, and the choice is the person’s, its risk said (Add again, could be there twice)', r.sent === 1 && ask.s.kind === 'error' && ask.s.label === 'Add again' && /twice/.test(ask.s.title) && ask.at >= 220e3, lateWhy(r));
  await r.h.tick(3 * MIN); lastSay(r.h, r.t.id).retry(); await r.h.tick(MIN);
  ok('… and Add again looks first: one that has landed meanwhile is found, not made again', addedRows(r.h).length === 1 && lastSay(r.h, r.t.id)?.kind === 'ok', JSON.stringify(lastSay(r.h, r.t.id)));
}
{ // Notion cannot be read while it is looked for: nothing is known, so nothing is made again
  let deaf = true;
  const r = await lateAdd((w) => (w === 1 ? { lands: 50e3 } : undefined), { hopts: { intercept: (call, tool, input) => (deaf && tool === 'query-data-sources' && input.data.query.includes('"External key" = ?') ? Promise.reject(Object.assign(new Error('down'), { code: 'upstream_error' })) : call(tool, input)) }, ms: 6 * MIN });
  const sent = r.sent; deaf = false; lastSay(r.h, r.t.id)?.retry?.(); await r.h.tick(MIN);
  ok('Adding a to-do, landing late while Notion cannot be read: Retry only checks, and ends on the one row', sent === 1 && !r.saved && addedRows(r.h).length === 1 && lastSay(r.h, r.t.id)?.kind === 'ok', lateWhy(r));
}
/* The same create makes an agent session and an activity line, found by their Action ID. */
for (const [what, nth, of] of [['session', 2, (h, id) => mine(h, id).length], ['activity line', 4, events]]) for (const [how, plan, want] of [
  ['lands 50 s late, unanswered', { lands: 50e3 }, 1],
  ['lands and answers after the page gave up', { lands: 150e3, answers: 151e3 }, 1],
  ['is answered with no page named, and was not made', { answers: 100, with: NOTHING }, 2],
]) {
  const a = A['Mark started'], { h, t } = await ready(a), id = t.id, had = of(h, id), asked = [];
  // each create asked for, by its Action ID: the one that went wrong, and any made again for it
  h.arm((w, tool, input) => { asked[w] = input.pages?.[0].properties['Action ID']; return w === nth ? plan : undefined; }); a.act(h, t);
  const pressed = new Set(); let honest = true;
  for (let at = 0; at < 10 * MIN; at += 1000) {
    await h.tick(1000); const s = lastSay(h, id);
    if (s?.kind === 'ok' && of(h, id) - had !== 1) honest = false;
    if (s?.retry && !pressed.has(s)) { pressed.add(s); s.retry(); s.retry(); }
  }
  const held = of(h, id) - had, sent = asked.filter((k) => k && k === asked[nth]).length;
  ok(`Mark started, its ${what} ${how}: Retry pressed the moment it is offered ends with one, and Saved`, honest && held === 1 && sent === want && lastSay(h, id)?.kind === 'ok', `${held} held, ${sent} sent, honest ${honest}: ${h.statuses.filter((s) => s.id === `save:${id}`).map((s) => `${s.kind} "${s.title}"`).join(' | ')}`);
}
{ // once Notion made it, the added to-do is a to-do like any other: a change to it is saved under its own id
  const h = await harness(), t = h.add({ title: ADDED }); await h.tick(5000);
  const id = h.current.items.find((x) => x.title === ADDED)?.id;
  if (id) h.change(id, done); await h.tick(30e3);
  ok('Adding a to-do: the added to-do takes a change at once, once Notion made it (marked done, under its own id)', !!id && id !== t.id && addedRows(h)[0]?.Status === 'Done' && addedRows(h).length === 1, `${t.id} → ${id}; ${addedRows(h).map((r) => r.Status)}`);
}

/* ---------- Notion's hourly limit on list reads (plans below Business) ---------- */
if (inScope('hourly limit')) {
  // the refusal as the connector words it (seen on a real page, 17 Dec)
  const said = 'Your workspace has used up its Query Data Source allowance for SQL and rows-mode queries. The allowance resets in about 5 minutes. {"error":{"code":"usage_limit_reached","retry_after_seconds":275}}';
  let spent = true, tries = 0;
  const h = await harness({ intercept: (call, tool, input) => (spent && tool === 'query-data-sources' ? (tries++, Promise.reject(Object.assign(new Error(said), { code: 'tool_error' }))) : call(tool, input)) });
  const first = h.statuses.findLast((s) => s.kind === 'error');
  ok('hourly limit: the page names it and when it reads again, not a change Notion refused', /hourly limit/.test(first?.title) && /again at \d\d:\d\d\./.test(first?.text), JSON.stringify(first));
  const asked = tries;
  await h.returnToTab(); await h.tick(2 * MIN);
  ok('hourly limit: nothing is asked again before it opens', tries === asked, `${tries - asked} more`);
  spent = false;
  await h.tick(4 * MIN);
  ok('hourly limit: the page reads by itself once it opens', (h.current?.items.length ?? 0) > 0);
  spent = true;
  await h.refresh();
  ok('hourly limit: with to-dos on screen they stay, and it says why', h.current.items.length > 0 && /hourly limit/.test(h.statuses.findLast((s) => s.kind === 'error')?.title));
  const r = await harness({ intercept: (call, tool, input) => (tool === 'query-data-sources' ? Promise.reject(Object.assign(new Error('validation_error'), { code: 'tool_error' })) : call(tool, input)) });
  ok('a read Notion refuses for another reason is called a read, not a change', /read/.test(r.statuses.findLast((s) => s.kind === 'error')?.title));
}

/* ---------- past the limit: the same lists through each database's own view ---------- */
if (inScope('views')) {
  const limited = (on = () => true) => (call, tool, input, win) => { win.__limit = on() ? 1800 : 0; return call(tool, input); };
  const strip = (x) => JSON.stringify(x, (k, v) => (['asOf', 'took', 'readAt', 'came', 'createdTime'].includes(k) ? undefined : v)).replace(/\.000Z/g, 'Z'); // the same moment, however written
  const sql = await harness(), view = await harness({ intercept: limited(), timers: true });
  const errors = () => view.statuses.filter((s) => s.kind === 'error').map((s) => s.title);
  ok('views: opened past the limit, every to-do is there, and nothing is said', view.current?.items.length === sql.current.items.length && !errors().length, `${view.current?.items.length} of ${sql.current.items.length} ${errors()}`);
  const by = (h) => new Map([...h.current.items, ...h.current.ended].map((t) => [t.id, strip(t)])), want = by(sql), got = by(view);
  const differ = [...want].filter(([id, t]) => got.get(id) !== t).map(([id, t]) => { const a = JSON.parse(t), b = JSON.parse(got.get(id) || '{}'); return `${a.title}: ${Object.keys({ ...a, ...b }).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => `${k} ${JSON.stringify(a[k])?.slice(0, 90)} / ${JSON.stringify(b[k])?.slice(0, 90)}`).join('; ')}`; });
  ok(`views: … each as the lists give it (${want.size})`, !differ.length && got.size === want.size, differ.slice(0, 4).join(' | '));
  const round = (h) => strip([h.current.days, h.current.ahead, h.current.run]), held = (h) => [...h.current.days, ...h.current.ahead].reduce((n, x) => n + x.meetings.length, 0);
  ok(`views: meetings (${held(view)}) and runs too`, held(view) > 10 && !!view.current.run && round(view) === round(sql));
  const t = view.current.items.find(plain);
  view.change(t.id, (x) => { x.done = 'Done'; }); await view.tick(MIN); await view.refresh();
  ok('views: a change made past the limit is saved, and a read after it agrees', rowOf(view, t.id).Status === 'Done' && !view.current.items.some((x) => x.id === t.id && !x.done) && !errors().length, JSON.stringify(view.statuses.slice(-2)));
  const o = view.current.items.filter(plain)[1]; rowOf(view, o.id).Title = 'Renamed by hand past the limit'; await view.tick(30e3); await view.returnToTab();
  ok('views: back on the tab past the limit, a change made in Notion shows', view.item(o.id).title === 'Renamed by hand past the limit', view.item(o.id).title);
  // the limit reached while the page is open, and opened again
  let on = false; const mid = await harness({ intercept: limited(() => on), timers: true });
  on = true; await mid.refresh(); const during = mid.current.items.length;
  on = false; await mid.tick(40 * MIN);
  ok('views: reached while the page is open, and opened again: the page goes on, and says nothing', during === sql.current.items.length && mid.current.items.length === during && !mid.statuses.some((s) => s.kind === 'error'), JSON.stringify(mid.statuses.filter((s) => s.kind === 'error')));
  // no view that holds every row: the limit is said, as before
  const none = await harness({ intercept: async (call, tool, input, win) => { win.__limit = 1800; const r = await call(tool, input); if (tool === 'fetch' && /<views>/.test(r.payload?.text || '')) r.payload.text = r.payload.text.replace(/<view url[\s\S]*Default view[\s\S]*?<\/view>/, ''); return r; } });
  ok('views: with only a view that filters, no list is cut short: the limit is said', !none.current && /hourly limit/.test(none.statuses.findLast((s) => s.kind === 'error')?.title), JSON.stringify(none.statuses.at(-1)));
}

/* ---------- how often the page asks: Notion counts every list call against that limit ---------- */
if (inScope('reads')) {
  let asked = [];
  const count = (call, tool, input) => { if (tool === 'query-data-sources') asked.push(input.data.query); return call(tool, input); };
  const since = async (fn) => { asked = []; await fn(); return asked.length; }, isNews = (q) => /ORDER BY "createdTime"/.test(q);
  const h = await harness({ timers: true, intercept: count }), eventRows = () => h.win.__notionRows[dsOf('events')];
  const run = (id, at) => eventRows().push({ url: `https://www.notion.so/${id}`, What: 'made up', Kind: 'Automation run', createdTime: new Date(at).toISOString(), 'date:When:start': new Date(at).toISOString(), 'To-do': '[]' });
  const whole = await since(() => h.refresh());
  ok(`reads: every list is asked for once, and again only for its next fifty rows (${whole})`, whole <= 7 + Object.values(h.win.__notionRows).reduce((n, rows) => n + Math.floor(rows.length / 50), 0), String(whole));
  const quiet = await since(() => h.tick(5 * MIN));
  ok('reads: with nothing new, five minutes cost one question, and one more while a session is open', quiet === 2 && isNews(asked[0]) && asked[1].includes(dsOf('sessions')), JSON.stringify(asked));
  const t = h.current.items.find(plain);
  h.change(t.id, (x) => { x.pri = x.pri === 'High' ? 'Low' : 'High'; }); await h.tick(2 * MIN);
  const own = await since(() => h.tick(5 * MIN));
  ok('reads: a change made here is no news to this page', own <= 2, JSON.stringify(asked.map((q) => q.slice(0, 60))));
  run('e'.repeat(32), h.now); await h.tick(2 * MIN);
  const o = h.current.items.filter(plain)[1]; rowOf(h, o.id).Priority = 'Low'; rowOf(h, o.id).Title = 'Renamed by the run';
  const news = await since(() => h.tick(6 * MIN));
  ok('reads: a run since then, and every list is read', news >= 6 && h.item(o.id).title === 'Renamed by the run', `${news} ${h.item(o.id).title}`);
  const after = await since(() => h.tick(5 * MIN));
  ok('reads: … once', after <= 2, String(after));
  // Notion's clock four minutes behind this device's
  run('f'.repeat(32), h.now - 4 * MIN); rowOf(h, o.id).Title = 'Renamed by a run, its clock behind'; await h.tick(8 * MIN);
  ok('reads: a run whose time is behind this device\'s clock is news all the same', h.item(o.id).title === 'Renamed by a run, its clock behind', h.item(o.id).title);
  rowOf(h, o.id).Title = 'Renamed by hand in Notion'; await h.tick(30e3);
  const back = await since(() => h.returnToTab());
  ok('reads: back on the tab, a title changed by hand in Notion shows, for four questions', back <= 5 && h.item(o.id).title === 'Renamed by hand in Notion', `${back} ${h.item(o.id).title}`);
  rowOf(h, o.id).Title = 'Renamed again by hand'; await h.tick(35 * MIN);
  ok('reads: with no return either, it shows within half an hour', h.item(o.id).title === 'Renamed again by hand', h.item(o.id).title);
  const hour = await since(async () => { for (let i = 0; i < 6; i++) { await h.returnToTab(); await h.tick(9.5 * MIN); } });
  ok(`reads: an hour with the page open and six returns stays under eighty questions (${hour}; it was some 250)`, hour < 80, String(hour));
  // a connector whose answers carry no count, and one that does not take the small question
  const bare = await harness({ intercept: async (call, tool, input) => { const r = await call(tool, input); if (tool === 'query-data-sources') (r.payload?.results || []).forEach((x) => delete x.fetch_left); return r; } });
  ok('reads: without the count every row is still read', bare.current.items.length === h.current.items.length && bare.current.items.length > 20);
  const deaf = await harness({ timers: true, intercept: (call, tool, input) => (tool === 'query-data-sources' && isNews(input.data.query) ? Promise.reject(Object.assign(new Error('no such column: createdTime'), { code: 'tool_error' })) : count(call, tool, input)) });
  ok('reads: the small question refused, every list is read as before', (await since(() => deaf.tick(5 * MIN))) >= 6 && !deaf.src.readFailed());
}

/* ---------- part 3: every change that writes more than one row, against each failure ---------- */
const rows = [];
for (const a of ACTIONS) if (inScope(`table ${a.name}`)) {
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
// The Calendar call is outside Notion retries. Exercise the boundary over the same lagging record.
if (inScope('private notes')) {
  // the page's private document (`today`): made on a new copy, never written over, and what is taken out of it stays out
  const after = async (h, p) => { await h.tick(50); return p; }; // on the hand-moved clock
  {
    // the stand-in's store against the real one, as it answered on a live page on 16 December 2026. A stand-in kinder
    // than the store hid two faults from every check here: change these only after asking a live page again
    const h = await harness({ db: { fresh: true } }), col = (await after(h, h.db())).collection('data/users/u-stand-in'), d = col.doc('contract'), e = col.doc('only-leased');
    const err = await after(h, d.update({ a: 1 }).then(() => null, (x) => x.code));
    ok('private notes: the store refuses an update of a document that is not there', err === 'invalid_argument' && (await after(h, d.get())).exists === false, String(err));
    await after(h, d.set({ m: { a: '1', b: '2' }, l: [1, 2] })); await after(h, d.update({ m: { a: '1', c: null }, l: [3] }));
    const got = JSON.stringify((await after(h, d.get())).data());
    ok('private notes: … merges an object, so a key left out stays, and replaces a list', got === '{"m":{"a":"1","b":"2","c":null},"l":[3]}', got);
    await after(h, e.acquire({ holder: 'x', ttlMs: 1000 }));
    ok('private notes: … and a lease alone makes no document', (await after(h, e.get())).exists === false);
  }
  const KEY = 'data/users/u-stand-in/today', apps = { Google_Calendar: ['create_event', 'get_event'] };
  const reopen = async (h) => harness({ db: { seed: structuredClone(h.docs.get(KEY)) } });
  {
    const h = await harness({ db: { fresh: true } }); await h.tick(5000);
    ok('private notes: a new copy keeps them from its first visit', !!h.docs.get(KEY)?.since, JSON.stringify(h.docs.get(KEY)));
    const id = h.current.items[0].id;
    h.src.seen(id); h.src.setPref('theme', 'dark'); h.src.setPref('today', { picked: [id], hand: [id], at: '2026-12-04T08:41:00.000Z' }); await h.tick(5000);
    const b = await reopen(h);
    ok('private notes: what was opened, the theme and today\'s order are there on the next visit', !!h.docs.get(KEY)?.seen?.[id] && b.src.pref('theme') === 'dark' && b.src.pref('today')?.picked?.[0] === id, JSON.stringify(h.docs.get(KEY)));
  }
  {
    const h = await harness({ db: { fresh: true }, apps }), t = h.current.items.find(plain);
    h.src.calendarAccount(); await h.tick(100);
    const job = h.src.block(h.src.freezeBlock(t, { day: '2026-12-07', s: 1080, e: 1110 })); await h.tick(40000);
    const r = await job;
    ok('private notes: Block this time works on a new copy, once', r?.ok === true && h.calls().filter((c) => c.tool === 'create_event').length === 1, JSON.stringify(r));
  }
  {
    const h = await harness({ db: { fresh: true } }), b = await h.another();
    h.src.rememberBlock('x1', { state: 'unsure' }).catch(() => {}); b.src.setPref('theme', 'dark'); h.src.setPref('listW', 400); await h.tick(20000);
    const d = h.docs.get(KEY) || {};
    ok('private notes: two tabs on a new copy: neither writes over the other', d.calendarAttempts_x1?.state === 'unsure' && d.theme === 'dark' && d.listW === 400, JSON.stringify(d));
  }
  {
    const h = await harness({ db: { seed: { since: '2026-11-20T08:00:00.000Z', theme: 'dark', later: 'kept' }, blank: 2 } });
    h.src.setPref('listW', 400); await h.tick(30000);
    const d = h.docs.get(KEY);
    ok('private notes: a first read that finds nothing, not confirmed, never writes over what is stored', d.theme === 'dark' && d.later === 'kept' && d.since === '2026-11-20T08:00:00.000Z' && d.listW === 400 && h.src.pref('theme') === 'dark', JSON.stringify(d));
  }
  {
    const h = await harness({ db: { fresh: true } }); await h.tick(5000);
    h.docs.delete(KEY); h.src.setPref('theme', 'dark'); await h.tick(5000);
    ok('private notes: gone while the page is open: made again with what the page knows', h.docs.get(KEY)?.theme === 'dark' && !!h.docs.get(KEY)?.since, JSON.stringify(h.docs.get(KEY)));
  }
  for (const op of ['set', 'acquire', 'update']) {
    const h = await harness({ db: { fresh: true }, early: () => {} }); h.docs.delete(KEY);
    h.win.__dbFail = { path: '/today', op }; h.src.setPref('theme', 'dark'); await h.tick(90000);
    ok(`private notes: a store that did not answer once (${op}) is asked again`, h.docs.get(KEY)?.theme === 'dark', JSON.stringify(h.docs.get(KEY)));
  }
  {
    const seed = { since: '2026-11-20T08:00:00.000Z', later: 'kept', prepRead: { 'm1/2026-12-03/11': '2026-12-03T08:00:00.000Z', 'm2/2026-12-04/c22': '2026-12-04T08:00:00.000Z' } };
    const h = await harness({ db: { seed } });
    h.src.setPref('prepRead', { 'm1/2026-12-03/11': '2026-12-03T08:00:00.000Z' }); await h.tick(5000);
    const b = await reopen(h), reads = b.src.pref('prepRead');
    ok('private notes: a prep marked unread stays unread on the next visit, the others stay read', !reads?.['m2/2026-12-04/c22'] && reads?.['m1/2026-12-03/11'] === '2026-12-03T08:00:00.000Z' && Object.values(reads).every((v) => typeof v === 'string' && v), JSON.stringify(reads));
    ok('private notes: what is stored never holds a value an older page would fail on, and keeps what it does not know', Object.values(h.docs.get(KEY).prepRead).every((v) => typeof v === 'string') && h.docs.get(KEY).later === 'kept', JSON.stringify(h.docs.get(KEY)));
    b.src.setPref('prepRead', { ...reads, 'm2/2026-12-04/c22': '2026-12-04T09:00:00.000Z' }); await b.tick(5000);
    ok('private notes: … and read again when marked read again', (await reopen(b)).src.pref('prepRead')?.['m2/2026-12-04/c22'] === '2026-12-04T09:00:00.000Z');
  }
}
if (inScope('calendar block')) {
{
  const apps = { Google_Calendar: ['create_event', 'get_event'] };
  const make = async (more = {}) => {
    const h = await harness({ apps, ...more }), t = h.current.items.find(plain);
    h.src.calendarAccount(); await h.tick(100);
    const snap = h.src.freezeBlock(t, { day: '2026-12-07', s: 1080, e: 1110 });
    return { h, t, snap, creates: () => h.calls().filter(c => c.tool === 'create_event').length };
  };
  for (const omit of ['schema', 'visibility', 'availability', 'notificationLevel', 'attendees']) {
    const { snap } = await make({ listing: async (_, all) => {
      const list = await all(), tool = list.servers.at(-1).tools[0];
      if (omit === 'schema') delete tool.inputSchema;
      else if (tool.inputSchema) {
        if (omit === 'attendees') tool.inputSchema.required = ['attendees'];
        else delete tool.inputSchema.properties[omit];
      }
      return list;
    } });
    ok('no unsafe Calendar declaration: ' + omit, !snap.account);
  }
  {
    const { h, t, snap } = await make();
    Object.assign(rowOf(h, t.id), { 'Plan set by': 'Agent', 'date:Plan start:start': '2026-12-07T08:00:00Z', 'date:Plan end:start': '2026-12-07T09:00:00Z' });
    const job = h.src.block(snap); await h.tick(6000);
    ok('a suggestion replaces the Agent plan', (await job)?.ok && rowOf(h, t.id)['Plan set by'] === 'Person');
  }
  for (const kind of ['Meeting', 'Focus', 'All day']) {
    const { h, snap, creates } = await make();
    const day = kind === 'All day';
    Object.assign(h.tables().meetings[0], { Kind: kind, RSVP: 'Accepted', 'All day': day ? '__YES__' : '__NO__',
      'date:Start:start': day ? snap.slot.day : '2026-12-07T17:10:00Z', 'date:End:start': day ? snap.slot.day : '2026-12-07T17:40:00Z' });
    await h.tick(21000);
    const job = h.src.block(snap); await h.tick(4000);
    ok('future overlap stops creation: ' + kind, (await job)?.why === 'busy' && creates() === 0);
  }
  for (const field of ['status', 'visibility', 'availability', 'startTime', 'endTime', 'eventType']) {
    const { h, t, snap } = await make();
    h.win.__blockEcho = { [field]: 'wrong' };
    const job = h.src.block(snap); await h.tick(6000);
    ok('unverified event: ' + field, (await job)?.why === 'mismatch' && !rowOf(h, t.id)['Calendar block ID']);
  }
  {
    const { h, t, snap } = await make();
    h.win.__blockFail = { code: 'invalid_params' };
    const job = h.src.block(snap); await h.tick(4000);
    ok('definite refusal leaves no attempt', (await job)?.why === 'invalid' && !h.src.pref('calendarAttempts')?.[t.id]);
  }
  {
    const { h, t } = await make(), key = 'data/users/u-stand-in/today';
    h.docs.set(key, { ['calendarAttempts_' + t.id]: { state: 'unsure' } });
    h.src.setPref('theme', 'dark'); await h.tick(3000);
    const restored = await harness({ apps, db: { seed: h.docs.get(key) } });
    ok('a stale preference save preserves another device’s attempt', restored.src.pref('calendarAttempts')?.[t.id]?.state === 'unsure');
  }
  for (const mode of ['fail', 'hang', 'late']) {
    for (const part of [1, 2]) {
      const { h, t, snap, creates } = await make();
      h.arm(n => n === part ? mode : null);
      const job = h.src.block(snap); await h.tick(180000);
      const result = await job, row = rowOf(h, t.id);
      await h.refresh();
      const attempt = h.src.pref('calendarAttempts')?.[t.id];
      ok('Calendar save through retryLink: ' + part + ' ' + mode, creates() === 1 && (row['Calendar block ID']
        ? !attempt && !!row['Calendar block URL'] : result?.why === 'link' && attempt?.state === 'link' && !h.statuses.some(s => s.retry)));
    }
  }
  {
    const { h, t, snap } = await make();
    const job = h.src.block(snap); await h.tick(6000); await job;
    await h.tick(35000);
    rowOf(h, t.id).Status = 'Done'; await h.tick(21000); await h.refresh();
    ok('a closed to-do drops its saved time', !h.src.pref('calendarTimes')?.[t.id]);
  }
  {
    const { h, t, snap, creates } = await make();
    await h.src.rememberBlock(t.id, { state: 'confirmed' });
    rowOf(h, t.id).Status = 'Done'; await h.tick(21000); await h.refresh();
    ok('closing a to-do releases a manually confirmed attempt', !h.src.pref('calendarAttempts')?.[t.id] && creates() === 0);
  }
  {
    const { h, t, snap, creates } = await make();
    const job = h.src.block(snap); await h.tick(6000); await job;
    const second = h.current.items.find(x => x.id !== t.id && plain(x));
    const again = h.src.block(h.src.freezeBlock(second, snap.slot)); await h.tick(6000);
    ok('a just-created Fetch block is busy before the next run', (await again)?.why === 'busy' && creates() === 1);
  }
  for (const reason of ['closed', 'changed', 'exists', 'past']) {
    const { h, t, snap, creates } = await make(), row = rowOf(h, t.id);
    if (reason === 'closed') row.Status = 'Done';
    if (reason === 'changed') { row['Plan set by'] = 'Person'; row['date:Plan start:start'] = '2026-12-07T08:00:00Z'; }
    if (reason === 'exists') row['Calendar block ID'] = 'existing';
    const frozen = reason === 'past' ? h.src.freezeBlock(t, { day: '2026-12-04', s: 480, e: 630 }) : snap;
    const pending = h.src.block(frozen); await h.tick(4000);
    ok('fresh Calendar check stops ' + reason, (await pending)?.why === reason && creates() === 0);
  }
  {
    const { h, t, snap, creates } = await make();
    h.win.__blockFail = { hang: true };
    const pending = h.src.block(snap); await h.tick(24000);
    ok('unclear Calendar outcome is durable', (await pending)?.why === 'unsure' && h.docs.get('data/users/u-stand-in/today')['calendarAttempts_' + t.id]?.state === 'unsure');
    const again = h.src.block(snap); await h.tick(2000);
    ok('no automatic or repeated create', (await again)?.why === 'unsure' && creates() === 1);
    const restored = await harness({ apps, db: { seed: h.docs.get('data/users/u-stand-in/today') } });
    ok('uncertainty survives reload', restored.src.pref('calendarAttempts')[t.id].state === 'unsure');
  }
  {
    const { h, t, snap, creates } = await make();
    h.arm(n => n === 1 ? 'fail' : null);
    const pending = h.src.block(snap); await h.tick(4000);
    ok('a refused Notion link keeps the confirmed event', (await pending)?.why === 'link' && creates() === 1);
    h.disarm(); await h.tick(35000);
    h.win.__deletedEvent = true;
    const missing = h.src.retryLink(t.id); await h.tick(6000);
    ok('Retry link refuses a deleted event', (await missing)?.why === 'verify' && !rowOf(h, t.id)['Calendar block ID']);
    h.win.__deletedEvent = false;
    const retry = h.src.retryLink(t.id); await h.tick(6000);
    const r = rowOf(h, t.id);
    ok('Retry link reads back both properties and never creates again', (await retry)?.ok && !!r['Calendar block ID'] && !!r['Calendar block URL'] && creates() === 1);
  }
}
{
  const apps = { Google_Calendar: ['create_event'], 'Google Calendar 2': ['create_event'] };
  const ambiguous = await harness({ apps });
  ambiguous.src.calendarAccount(); await ambiguous.tick(100);
  ok('two declared Calendar accounts grant no destination', ambiguous.src.calendarAccount() === null);
  let moved = false;
  const h = await harness({ apps: { Google_Calendar: ['create_event'] }, listing: async (_, all) => {
    const list = await all();
    if (moved) list.servers.at(-1).server = 'Google Calendar 2';
    return list;
  } });
  h.src.calendarAccount(); await h.tick(100);
  const t = h.current.items.find(plain), sl = { day: '2026-12-07', s: 1080, e: 1110 };
  const snap = h.src.freezeBlock(t, sl); sl.s = 500; moved = true;
  const result = h.src.block(snap); await h.tick(2000);
  ok('the press freezes the time and stops on a changed account', snap.slot.s === 1080 && (await result)?.why === 'account' && !h.calls().length);
}
}
/* ---------- the Settings page: one line per change, Notion is the truth ---------- */
// The person's Settings page (a child of the hub, one yaml block: app/record/settings-page.mjs) is saved as a to-do
// is: a line is decided from a fresh fetch just before the write, a line someone else changed since the page read it
// is never written over (on Retry either), and "Saved" stands only over a fetch that holds the line.
if (inScope('settings page')) {
  const page = (h) => h.win.__notionPages.settings;
  const lineOf = (h, key) => page(h).body.split('\n').find((l) => l.startsWith(`${key}:`));
  const said = (h, what) => [...h.statuses].reverse().find((s) => s.id === `settings:${what}`);
  const shows = (h, key) => h.src.settings().values[key];
  const other = (h, from, to) => { page(h).body = page(h).body.replace(from, to); };
  /** Counts the page's line writes, and answers each with what `how(n)` says (undefined: Notion answers). */
  const writes = (h, how = () => undefined) => { const c = { n: 0 }; h.arm((k, tool, input) => (input.command === 'update_content' ? how(++c.n) : undefined)); return c; };
  {
    const h = await harness(); await h.tick(5000);
    ok('settings: read beside the record, from the hub’s own child page', h.src.settings().state === 'ready' && shows(h, 'nudge_after') === 2 && h.src.settings().hours === '09:00-18:00');
    const w = writes(h);
    other(h, 'draft_length: "normal"', 'draft_length: "detailed"'); // someone else, in Notion, after the page read it
    const r = await Promise.all([h.src.setting('draft_length', 'short'), h.tick(5000)]).then(([x]) => x);
    ok('settings: a line changed in Notion since the page read it is never written over, and the screen shows the newer one',
      r.why === 'conflict' && lineOf(h, 'draft_length') === 'draft_length: "detailed"' && shows(h, 'draft_length') === 'detailed' && w.n === 0 && /changed in Notion since the page read it/.test(said(h, 'key:draft_length')?.title || ''));
  }
  {
    const h = await harness(); await h.tick(5000);
    const w = writes(h, () => 'fail');
    const r = h.src.setting('draft_length', 'short'); await h.tick(5000);
    ok('settings: a refused write is not finished, shows what Notion holds and offers Retry',
      (await r).why === 'open' && lineOf(h, 'draft_length') === 'draft_length: "normal"' && shows(h, 'draft_length') === 'normal' && !!said(h, 'key:draft_length')?.retry && w.n === 1);
    h.disarm(); const w2 = writes(h);
    other(h, 'draft_length: "normal"', 'draft_length: "detailed"');
    const again = said(h, 'key:draft_length').retry; again(); again(); await h.tick(5000); // pressed twice: as safe
    ok('settings: Retry decides from a fresh fetch: someone else’s newer line is kept and shown, nothing is written',
      lineOf(h, 'draft_length') === 'draft_length: "detailed"' && shows(h, 'draft_length') === 'detailed' && w2.n === 0 && /changed in Notion/.test(said(h, 'key:draft_length')?.title || '') && !said(h, 'key:draft_length')?.retry);
  }
  {
    const h = await harness(); await h.tick(5000);
    const w = writes(h, (n) => (n === 1 ? 'late' : undefined));
    const r = h.src.setting('draft_length', 'short'); await h.tick(10e3);
    const during = shows(h, 'draft_length'), early = h.statuses.some((s) => s.id === 'settings:key:draft_length' && s.kind === 'ok');
    await h.tick(2 * MIN);
    ok('settings: a write that lands but never answers is checked, then said saved once a fetch holds it, written once',
      during === 'short' && !early && (await r).ok && lineOf(h, 'draft_length') === 'draft_length: "short"' && said(h, 'key:draft_length')?.kind === 'ok' && w.n === 1);
  }
  {
    const h = await harness(); await h.tick(5000);
    const w = writes(h, (n) => (n === 1 ? 'hang' : undefined));
    const r = h.src.setting('nudge_after', 4); await h.tick(2 * MIN);
    ok('settings: a write that never lands is not finished, and the screen shows what Notion holds', (await r).why === 'open' && lineOf(h, 'nudge_after') === 'nudge_after: 2' && shows(h, 'nudge_after') === 2 && !!said(h, 'key:nudge_after')?.retry);
    said(h, 'key:nudge_after').retry(); await h.tick(5000);
    ok('settings: Retry then saves it, once, and says so', lineOf(h, 'nudge_after') === 'nudge_after: 4' && shows(h, 'nudge_after') === 4 && said(h, 'key:nudge_after')?.title === 'Saved to Notion' && w.n === 2);
  }
  {
    const h = await harness(); await h.tick(5000);
    writes(h, () => ({ answers: 0, with: { page_id: 'x' } })); // Notion answers, and the line is not there
    const r = h.src.setting('log_finished', 'off'); await h.tick(2 * MIN);
    ok('settings: an answer is not proof: "Saved" only over a fetch that holds the line', (await r).why === 'open' && !h.statuses.some((s) => s.id === 'settings:key:log_finished' && s.kind === 'ok') && shows(h, 'log_finished') === 'everything');
  }
  {
    const h = await harness(); await h.tick(5000);
    other(h, 'role: "Product designer, Growth"', 'role: "Product designer, Growth"\n# my own note: keep the hiring area\nmy_own_key: {"a": 1}');
    other(h, 'Change these on your Fetch page', 'I wrote this in Notion.\n\nChange these on your Fetch page');
    await h.refresh();
    const before = page(h).body;
    await Promise.all([h.src.setting('team_asks', 'mine'), h.tick(5000)]);
    ok('settings: a change rewrites its own line only: unknown keys, a hand-written comment and the person’s words stay exactly',
      page(h).body === before.replace('team_asks: "maybe"', 'team_asks: "mine"') && h.src.settings().values.my_own_key?.a === 1);
  }
  {
    const h = await harness(); await h.tick(5000);
    const w = writes(h);
    const a = h.src.setting('draft_length', 'short'), b = h.src.setting('nudge_after', 4), c = h.src.setting('draft_length', 'detailed');
    await h.tick(10e3);
    ok('settings: quick changes to different lines both land; a second change of one line follows the first',
      (await a).ok && (await b).ok && (await c).ok && lineOf(h, 'draft_length') === 'draft_length: "detailed"' && lineOf(h, 'nudge_after') === 'nudge_after: 4' && w.n === 3);
    h.disarm(); const w2 = writes(h, (n) => (n === 1 ? 'late' : undefined));
    const d = h.src.setting('prep_lookahead', 3), e = h.src.setting('one_to_one_prep', false); await h.tick(2 * MIN);
    ok('settings: a change behind one that never answered still lands, and both are said saved', (await d).ok && (await e).ok && lineOf(h, 'prep_lookahead') === 'prep_lookahead: 3' && lineOf(h, 'one_to_one_prep') === 'one_to_one_prep: false' && w2.n === 2);
    await Promise.all([h.src.setting('nudge_after', 2), h.tick(5000)]);
    ok('settings: Undo is a new change, decided like any other', lineOf(h, 'nudge_after') === 'nudge_after: 2');
  }
  {
    const h = await harness({ settings: 'outside', db: { seed: { settingsPage: pageId(OUTSIDE_URL) } } }); await h.tick(5000);
    const outside = page(h).body, w = writes(h), r = await h.src.setting('draft_length', 'short');
    await h.tick(5000);
    ok('settings: a page titled Settings that is not the hub’s child is never read as Settings, nor written, even when remembered',
      h.src.settings().state === 'none' && r.why === 'none' && page(h).body === outside && w.n === 0 && h.src.settings().hours === '09:00-18:00');
    const n = await harness({ settings: 'none' }); await n.tick(5000);
    ok('settings: a copy with no Settings page yet says so, changes nothing and keeps the config’s hours', n.src.settings().state === 'none' && (await n.src.setting('nudge_after', 3)).why === 'none' && n.src.settings().hours === '09:00-18:00');
  }
  {
    const h = await harness(); await h.tick(5000);
    const line = h.src.settings().areas.find((a) => a.name === 'Hiring').line;
    await Promise.all([h.src.setArea(line, { name: 'People', sticker: '🎯' }), h.tick(5000)]);
    const now = () => h.src.settings().areas.find((a) => a.name === 'People');
    ok('settings: renaming an area writes its new name and picture, with the old name as `was`', now()?.was === 'Hiring' && now()?.sticker === '🎯' && page(h).body.includes('"name":"People","sticker":"🎯","covers":"interviews and hiring briefs","team":"","was":"Hiring"'));
    await h.refresh();
    ok('settings: `was` stays while a to-do on the page holds the old name', now()?.was === 'Hiring');
    for (const r of h.tables().todos) if (r.Area === 'Hiring') r.Area = 'People'; // the run moved them
    await h.tick(25e3); await h.refresh(); await h.tick(5000);
    ok('settings: once no to-do holds the old name, the page drops `was`, and nothing else', now() && now().was === undefined && page(h).body.includes('{"name":"People","sticker":"🎯","covers":"interviews and hiring briefs","team":""}'));
  }
  {
    // a change of one line behind one that hangs: the queue is let go while it waits, so the check of the first runs
    const h = await harness(); await h.tick(5000);
    const w = writes(h, (n) => (n === 1 ? 'hang' : undefined)), got = {};
    h.src.setting('draft_length', 'short').then((x) => { got.a = x; }); await h.tick(1000);
    h.src.setting('draft_length', 'detailed').then((x) => { got.b = x; }); await h.tick(2 * MIN);
    h.src.setting('nudge_after', 4).then((x) => { got.c = x; }); await h.tick(10e3);
    ok('settings: a second change of a line behind one that hangs still lands, and saves after it never stop',
      got.a?.why === 'open' && got.b?.ok && got.c?.ok && lineOf(h, 'draft_length') === 'draft_length: "detailed"' && lineOf(h, 'nudge_after') === 'nudge_after: 4' && w.n === 3, JSON.stringify({ got, n: w.n }));
  }
  {
    // the same change asked again while the first is still being checked: not saved until Notion holds it
    const h = await harness(); await h.tick(5000);
    writes(h, (n) => (n === 1 ? 'late' : undefined)); const got = {};
    h.src.setting('draft_length', 'short').then((x) => { got.a = x; }); await h.tick(1000);
    h.src.setting('draft_length', 'short').then((x) => { got.b = x; }); await h.tick(1000);
    const early = got.b;
    await h.tick(3 * MIN);
    ok('settings: the same change asked twice is said saved only once Notion holds it', early === undefined && got.a?.ok && got.b?.ok, JSON.stringify({ early, got }));
  }
  {
    // typed words begun before a read brought someone else's newer line: the line they began from is the one checked
    const h = await harness(); await h.tick(5000);
    const w = writes(h), from = h.src.settingLine?.('instructions');
    other(h, 'instructions: ""', 'instructions: "Newer words from Notion"'); await h.refresh();
    const r = await Promise.all([h.src.setting('instructions', 'My own words', from), h.tick(5000)]).then(([x]) => x);
    ok('settings: words typed from an older line are not written over a newer one a read brought meanwhile',
      from === 'instructions: ""' && r.why === 'conflict' && lineOf(h, 'instructions') === 'instructions: "Newer words from Notion"' && w.n === 0, JSON.stringify({ from, r, n: w.n }));
  }
  {
    // the page a change was made for: moved out of the hub, or another Settings page in its place
    const h = await harness(); await h.tick(5000);
    const w = writes(h), mine = page(h), was = mine.body;
    mine.parent = ELSEWHERE_URL;
    const r = await Promise.all([h.src.setting('draft_length', 'short'), h.tick(5000)]).then(([x]) => x);
    ok('settings: a Settings page no longer under the hub is not written, and the page says so',
      !r.ok && mine.body === was && w.n === 0 && /Settings page/.test(said(h, 'key:draft_length')?.title || ''), JSON.stringify({ r, n: w.n, say: said(h, 'key:draft_length') }));
    const g = await harness(); await g.tick(5000);
    const w2 = writes(g, (n) => (n === 1 ? 'fail' : undefined)), old = page(g), oldBody = old.body;
    const r2 = g.src.setting('nudge_after', 4); await g.tick(5000);
    old.parent = ELSEWHERE_URL;
    g.win.__notionPages.other = { url: OUTSIDE_URL, title: 'Settings', parent: g.win.__notionPages.hub.url, body: settingsBody() };
    said(g, 'key:nudge_after')?.retry?.(); await g.tick(10e3);
    ok('settings: Retry after another Settings page took its place writes to neither, and says so',
      (await r2).why === 'open' && w2.n === 1 && old.body === oldBody && g.win.__notionPages.other.body === settingsBody() && /Settings page/.test(said(g, 'key:nudge_after')?.title || '') && !said(g, 'key:nudge_after')?.retry, JSON.stringify({ n: w2.n, say: said(g, 'key:nudge_after') }));
  }
  {
    // `was` stays while any row as read holds the old name: a to-do under another, and one closed weeks ago
    const h = await harness(); await h.tick(5000);
    const T = h.tables().todos, kid = T.find((r) => r.Title === 'Table: sticky header'), old = T.find((r) => r.Status === 'Done' && r.Area !== 'Hiring' && !r['Part of']?.includes('http'));
    kid.Area = 'Hiring'; old.Area = 'Hiring'; old['date:Done at:start'] = '2026-11-12T10:00:00.000Z';
    await h.tick(25e3); await h.refresh(); await h.tick(5000);
    const line = h.src.settings().areas.find((a) => a.name === 'Hiring').line;
    await Promise.all([h.src.setArea(line, { name: 'People' }), h.tick(5000)]);
    const now = () => h.src.settings().areas.find((a) => a.name === 'People');
    for (const r of T) if (r.Area === 'Hiring' && r !== kid && r !== old) r.Area = 'People';
    await h.tick(25e3); await h.refresh(); await h.tick(5000);
    ok('settings: `was` stays while a to-do under another still holds the old name', now()?.was === 'Hiring', JSON.stringify(now()));
    kid.Area = 'People'; await h.tick(25e3); await h.refresh(); await h.tick(5000);
    ok('settings: `was` stays while a to-do closed weeks ago still holds the old name', now()?.was === 'Hiring', JSON.stringify(now()));
    old.Area = 'People'; await h.tick(25e3); await h.refresh(); await h.tick(5000);
    ok('settings: … and goes once no row read holds it', now() && now().was === undefined, JSON.stringify(now()));
  }
}
/* ---------- Undo on a walk's line after Notion moved the to-do on (issue 26) ---------- */
// A line's Undo takes back only what its change wrote, and only while Notion still holds it: a newer state, plan, day
// or snooze from Notion is never written over.
if (inScope('undo on a line after notion moved on')) {
  const draftOf = (h, t) => h.tables().prepared.find((x) => pageId(x.url) === t.start.prep);
  const undoLine = (h, id) => { const n = h.calls().length; h.changeAll((items) => edit.putBack(one(items, id))); return n; };
  { // a message sent, then given another day in Notion: Undo takes the send back and leaves the day
    const h = await harness(), t = h.current.items.find(message), d = draftOf(h, t);
    h.change(t.id, sent); await h.tick(25e3); await h.refresh();
    rowOf(h, t.id)['date:Do on:start'] = '2026-12-08'; await h.tick(21e3); await h.refresh();
    undoLine(h, t.id); await h.tick(25e3); await h.refresh();
    const row = rowOf(h, t.id);
    ok('undo on a line: a send undone after Notion gave the to-do another day keeps that day', row.Status === 'Not started' && row['date:Do on:start'] === '2026-12-08' && d.State === 'Ready' && fullAgree(h, t.id), `${row.Status} ${row['date:Do on:start']} draft ${d.State}; ${screen(h, t.id)} vs ${truth(h, t.id)}`);
  }
  { // a message sent, then set In flight in Notion: the line goes, and nothing is written back
    const h = await harness(), t = h.current.items.find(message);
    h.change(t.id, sent); await h.tick(25e3); await h.refresh();
    rowOf(h, t.id).Status = 'In flight'; await h.tick(21e3); await h.refresh();
    const line = !!h.item(t.id).acted, n = undoLine(h, t.id); await h.tick(25e3); await h.refresh();
    ok('undo on a line: a send whose to-do Notion has since set In flight loses its line, and Undo writes nothing', !line && writesSince(h, n).length === 0 && rowOf(h, t.id).Status === 'In flight' && agree(h, t.id), `line ${line}, ${writesSince(h, n).length} writes, ${rowOf(h, t.id).Status}`);
  }
  { // a start, then set Waiting in Notion: the line goes, and nothing is written back
    const h = await harness(), t = h.current.items.find(brief);
    h.change(t.id, start); await h.tick(25e3); await h.refresh();
    Object.assign(rowOf(h, t.id), { Status: 'Waiting', 'Waiting on': 'Ari Example' }); await h.tick(21e3); await h.refresh();
    const line = !!h.item(t.id).acted, n = undoLine(h, t.id); await h.tick(25e3); await h.refresh();
    ok('undo on a line: a start whose to-do Notion has since set Waiting loses its line, and Undo writes nothing', !line && writesSince(h, n).length === 0 && rowOf(h, t.id).Status === 'Waiting' && agree(h, t.id), `line ${line}, ${writesSince(h, n).length} writes, ${rowOf(h, t.id).Status}`);
  }
  { // a snooze, then snoozed to another time in Notion: Undo leaves the newer snooze
    const h = await harness(), t = h.current.items.find(plain);
    h.change(t.id, (x) => edit.snooze(x, { day: '2026-12-11', min: 14 * 60 })); await h.tick(25e3); await h.refresh();
    const later = '2026-12-14T08:00:00.000Z'; rowOf(h, t.id)['date:Snooze until:start'] = later; await h.tick(21e3); await h.refresh();
    const n = undoLine(h, t.id); await h.tick(25e3); await h.refresh();
    ok('undo on a line: a snooze Notion has since moved to another time stays as Notion has it, and Undo writes nothing', writesSince(h, n).length === 0 && rowOf(h, t.id)['date:Snooze until:start'] === later && agree(h, t.id), `${writesSince(h, n).length} writes, ${rowOf(h, t.id)['date:Snooze until:start']}`);
  }
  { // the ordinary case: a snooze Notion still holds is undone
    const h = await harness(), t = h.current.items.find(plain);
    h.change(t.id, (x) => edit.snooze(x, { day: '2026-12-11', min: 14 * 60 })); await h.tick(25e3); await h.refresh();
    undoLine(h, t.id); await h.tick(25e3); await h.refresh();
    ok('undo on a line: a snooze Notion still holds is undone', !rowOf(h, t.id)['date:Snooze until:start'] && fullAgree(h, t.id), `${rowOf(h, t.id)['date:Snooze until:start']}`);
  }
}
if (TABLE) {
  console.log('\nTABLE');
  for (const l of rows) console.log(`${l.action} (${l.writes} writes): ${l.cells.map((c) => `#${c.k} ${c.what} ${c.mode} → ${c.outcome}`).join('; ')}`);
}
if (ONLY && !matched) { fails++; console.log(`FAIL --only=${ONLY}: no save-check section matches`); }
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
