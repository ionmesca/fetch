// HARNESS. The record (app/record/index.mjs, openRecord) over the stand-in for Notion (host/stand-in.mjs, standIn), in
// Node, on a clock the checks move by hand: no browser, no waiting. The page is a stand-in too: it takes each read in
// with the page's own merge (app/changes.mjs, merge), keeps what it was told (status), and makes changes the way
// main.js does (what the to-do was is kept, then a before and an after snapshot handed to save). Needs Node's module VM, for
// the hand-moved clock (Date and setTimeout in the modules' own context):
//   node --experimental-vm-modules test/save-checks.mjs
// FETCH_ROOT=<a Fetch checkout> runs the same checks against another copy of the code (an older commit).
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { webcrypto } from 'node:crypto';
import { merge, remember } from '../app/changes.mjs';

process.env.TZ = 'Europe/Berlin';
export const ROOT = process.env.FETCH_ROOT ? resolve(process.env.FETCH_ROOT) : resolve(dirname(new URL(import.meta.url).pathname), '..');
const sourceCache = new Map();
const readSource = (p) => { if (!sourceCache.has(p)) sourceCache.set(p, readFile(p, 'utf8')); return sourceCache.get(p); };
const READS = new Set(['query-data-sources', 'fetch']); // the connector's reads; every other call is a write
const DS = ['todos', 'prepared', 'sessions', 'events', 'meetings', 'rollup'];
export const HUB = 'https://www.notion.so/0123456789abcdef0123456789abcdef';
export const dsOf = (key) => `collection://00000000-0000-4000-8000-00000000000${DS.indexOf(key) + 1}`;

/**
 * A fresh page over a fresh stand-in, read once.
 *   plan(write, tool, input, win) → 'fail' | 'hang' | 'late' | undefined, for each write call (`write` counts from 1
 *   once armed; `win.__notionRows` is the record, for another writer's change just before it):
 *     fail: Notion refuses it; hang: it never answers and never lands; late: it lands but never answers
 *     or { lands, answers, with }: the write reaches Notion `lands` ms after it was sent (left out: never), and the
 *     page gets its answer `answers` ms after (left out: never): what Notion gave for it, or `with` in its place (an
 *     answer that names no page); with `error` it gets that error in place of an answer
 *   intercept(callTool, tool, input, win) → a promise, for anything else (a read changed between two pages)
 *   prefixed: the connector names every tool with `notion-` in front (`notion-query-data-sources`, `notion-fetch`), as
 *   some accounts' Notion connector does, and lists them with listTools; `named` holds each name the page called
 *   unlisted: listTools gives Notion no tools (a connector not chosen yet, or a declaration spelt the other way), so
 *   the page learns the spelling from a refused call
 *   db: { fresh, blank }  a new copy with nothing stored; the first `blank` reads of the notes find nothing, unconfirmed
 *   db: { seed, delay } the page preferences stored for the owner before the page opens, and how long (ms) the
 *   artifact's database takes to give them; `docs` holds what it stores (by path)
 *   storage: a Map that stands in for this device's localStorage (none: the device keeps nothing)
 *   early(src): called with the source before it is started, for a preference set before the owner is known
 *   apps: the other servers listTools gives, by name, with their tools (the stand-in's Slack and Gmail draft tools by
 *   default); a call to one goes to the stand-in, which answers it only for a tool its declaration lists
 *   noList: the runtime has no listTools at all; send: the page config's `send`
 *   settings: where the Settings page is ('hub', the default; 'none': the hub has none; 'outside': one titled
 *   Settings sits elsewhere, fixtures.mjs, hubPages); `settingsCalls` counts the page's settings hook
 *   listing(server, all): listTools in place of the default (`all()` gives the default's answer); it may throw, as a
 *   listing that does not answer does, or answer differently from one call to the next
 * `another()` opens a second tab of the page over the same stand-in, database and device storage, and resolves to its
 * source and what it was told ({ src, statuses, close }), once it has read. close(): the tab is gone (every call it
 * makes from then on, a lease's renewal too, never answers).
 *   noDb: the page has no database of its own (the runtime gives none)
 *   timers: the page's own reads every five minutes happen too (left out: only what a check asks for)
 */
const APPS = { Slack: ['slack_send_message_draft'], Gmail: ['create_draft'] };
export async function harness({ intercept, prefixed = false, unlisted = false, db = null, noDb = false, storage = null, early = null, apps = APPS, noList = false, send = null, listing = null, settings = 'hub', timers = false } = {}) {
  let time = Date.parse('2026-12-04T08:40:00Z'), serial = 0;
  const tasks = new Map(), logs = [], adopts = [], statuses = [];
  const later = (fn, ms = 0, ...args) => { const id = ++serial; tasks.set(id, { fn: () => fn(...args), at: time + (Number(ms) || 0) }); return id; };
  class ClockDate extends Date { constructor(...a) { super(...(a.length ? a : [time])); } static now() { return time; } }
  class CE extends Event { constructor(type, opts = {}) { super(type); this.detail = opts.detail; } }
  const cfg = { personName: 'Robin Example', workingHours: '09:00-18:00', notion: { hubPageUrl: HUB, ...Object.fromEntries(DS.map((k) => [`${k}DsId`, dsOf(k)])) }, ...(send ? { send } : {}) };
  const elements = {};
  const doc = Object.assign(new EventTarget(), { getElementById: (id) => elements[id], createElement: () => ({}), body: { append(el) { elements[el.id] = el; } }, hidden: false });
  const win = new EventTarget();
  if (db?.seed) win.__dbSeed = { 'data/users/u-stand-in/today': db.seed };
  if (db?.fresh) win.__dbSeed = {}; // a new copy: nothing stored yet
  if (db?.blank) win.__dbBlank = db.blank;
  if (db?.delay) win.__dbGetDelay = db.delay;
  let plan = null, writes = 0;
  const route = (real, tool, input, opts) => {
    if (!READS.has(tool) && plan) {
      const what = plan(++writes, tool, input, win);
      if (what === 'fail') return Promise.reject(Object.assign(new Error('refused'), { code: 'tool_error' }));
      if (what === 'hang') { win.__notionCalls?.push({ tool, input: structuredClone(input), hung: true }); return new Promise(() => {}); }
      if (what === 'late') { real.callTool('Notion', tool, input, opts); return new Promise(() => {}); }
      if (what) {
        const asked = structuredClone(input), landed = what.lands == null ? null : new Promise((r) => later(() => r(real.callTool('Notion', tool, asked, opts)), what.lands));
        return new Promise((r, no) => { if (what.answers != null) later(() => (what.error ? no(Object.assign(new Error('lost'), { code: what.error })) : r(what.with ? structuredClone(what.with) : landed)), what.answers); });
      }
    }
    return intercept ? intercept((t, i) => real.callTool('Notion', t, i, opts), tool, input, win) : real.callTool('Notion', tool, input, opts);
  };
  const ctx = vm.createContext({ window: win, document: doc, console: { info: (...a) => logs.push(a), warn: (...a) => logs.push(a), error: (...a) => logs.push(['ERROR', ...a]) }, Date: ClockDate, Event, CustomEvent: CE, structuredClone, crypto: webcrypto, localStorage: { getItem: (k) => storage?.get(k) ?? null, setItem(k, v) { storage?.set(k, String(v)); } }, setTimeout: later, clearTimeout: (id) => tasks.delete(id), setInterval: (fn, ms) => { if (!timers) return 0; const go = () => { later(go, ms); fn(); }; return later(go, ms); } });
  const modules = new Map();
  async function load(p) {
    if (modules.has(p)) return modules.get(p);
    const m = new vm.SourceTextModule(await readSource(p), { context: ctx, identifier: p });
    modules.set(p, m); await m.link((s) => load(resolve(dirname(p), s))); return m;
  }
  const standIn = await load(resolve(ROOT, 'host/stand-in.mjs')), record = await load(resolve(ROOT, 'app/record/index.mjs'));
  await standIn.evaluate(); await record.evaluate();
  // the stand-in as the host, its connector's writes going through the failure plan
  const real = standIn.namespace.standIn(cfg, { settings });
  const named = [], TOOLS = ['query-data-sources', 'fetch', 'notion-update-page', 'notion-create-pages'];
  const listed = prefixed ? TOOLS.map((t) => (t.startsWith('notion-') ? t : `notion-${t}`)) : TOOLS;
  const own = (t) => (prefixed && READS.has(t.replace(/^notion-/, '')) ? t.replace(/^notion-/, '') : t);
  const call = (a, s, t, i, o) => { named.push(t); if (!listed.includes(t)) return Promise.reject(Object.assign(new Error(`no tool ${t}`), { code: 'blocked_by_policy' })); return route(a, own(t), i, o); };
  win.__declared = { Notion: TOOLS, ...apps };
  const others = Object.entries(apps).map(([server, tools]) => ({ server, authStatus: 'unknown', tools: tools.map(standIn.namespace.declaredTool || (name => ({name}))) }));
  const all = async () => ({ servers: [{ server: 'Notion', authStatus: 'unknown', tools: unlisted ? [] : listed.map((n) => ({ name: n, description: '' })) }, ...others] });
  const listTools = async (server) => (listing ? listing(server, all) : all());
  const host = { use: async (name) => { const a = await real.use(name); if (noDb && name === 'db') return null; return name === 'mcp' ? { callTool: (s, t, i, o) => (s === 'Notion' ? call(a, s, t, i, o) : a.callTool(s, t, i, o)), ...(noList ? {} : { listTools }) } : a; } };
  const src = record.namespace.openRecord(host, cfg);
  // `current` is the page's data as last read, with the to-dos the page holds after its merge: `items` the open ones
  // and those closed in this sitting, `ended` those the record closed
  let current;
  const hold = (data, items) => ({ ...data, items: items.filter((t) => !t.ended), ended: items.filter((t) => t.ended) });
  const held = () => (current ? [...current.items, ...current.ended] : []);
  let settingsCalls = 0;
  const app = { settings() { settingsCalls++; }, adopt(d) { const read = structuredClone(d); current = hold(read, merge(held(), read, !current)); adopts.push(current); }, status(s) { statuses.push(s); }, prefs() {},
    // a to-do added in Quick action got its Notion page: the page holds it under that id, as main.js does
    added(was, { id, url }) { if (current) current = hold(current, held().map((t) => (t.id === was ? { ...t, id, notion: url, n: { ...t.n, url }, adding: false } : t))); } };
  // every queued promise step runs before the clock moves on
  const flush = () => new Promise((r) => setImmediate(r));
  async function tick(ms) {
    await flush(); const end = time + ms;
    for (let n = 0; ; n++) {
      let pick; for (const [id, t] of tasks) if (t.at <= end && (!pick || t.at < pick[1].at)) pick = [id, t];
      if (!pick) break; if (n > 50000) throw new Error('timer runaway');
      time = pick[1].at; tasks.delete(pick[0]); pick[1].fn(); await flush();
    }
    time = end; await flush();
  }
  early?.(src);
  src.start(app); await tick(2000);
  const tables = () => Object.fromEntries(DS.map((k) => [k, win.__notionRows[dsOf(k)]]));
  /** A change to any of the to-dos the page holds, as main.js makes one: the page shows it, the source is told what it
   * was and what it is ({ items } snapshots, the closed ones among them). */
  const changeAll = (fn) => { const before = structuredClone({ items: held() }), after = structuredClone(before); fn(after.items); current = hold(current, after.items); src.save(before, after); return { before, after }; };
  /** One change to the to-do `id`, as main.js's change() makes it: what it was is kept first, for Put back. */
  const change = (id, fn) => changeAll((items) => { const t = items.find((x) => x.id === id); remember(t); fn(t, items); });
  /** Undo of a change: the snapshot before it, saved back. */
  /** A to-do typed in Quick action, as main.js adds it: shown at once, saved behind. */
  const add = (words) => { const t = src.add(words); current = hold(current, [...held(), t]); return t; };
  const undo = (c) => { current = hold(current, structuredClone(c.before.items)); src.save(structuredClone(c.after), structuredClone(c.before)); };
  /** A second tab: its own page over the same host, read once. */
  const another = async () => {
    let closed = false; const never = () => new Promise(() => {});
    const gone = (f) => (...a) => (closed ? never() : f(...a));
    const db = (d) => ({ collection: (p) => { const c = d.collection(p); return { ...c, doc: (k) => Object.fromEntries(Object.entries(c.doc(k)).map(([m, f]) => [m, typeof f === 'function' ? gone(f) : f])) }; } });
    const tab = { use: async (name) => { const a = await host.use(name); return name === 'db' && a ? db(a) : name === 'mcp' && a ? { ...a, callTool: gone(a.callTool) } : a; } };
    const said = [], other = record.namespace.openRecord(tab, cfg);
    other.start({ settings() {}, adopt() {}, status(s) { said.push(s); }, prefs() {}, added() {}, redraw() {} });
    await tick(2000);
    return { src: other, statuses: said, close() { closed = true; } };
  };
  return {
    /** The device slept: its clock moved on, and nothing ran. */
    sleep(ms) { time += ms; },
    /** The stand-in's database itself, to check it against what the real store does. */
    db: () => real.use('db'),
    win, src, app, logs, adopts, statuses, tick, tables, change, changeAll, undo, add, named, another, storage,
    get docs() { return win.__dbDocs; },
    returnToTab: async () => { doc.dispatchEvent(new Event('visibilitychange')); await tick(30000); },
    refresh: async (ms = 15000) => { src.refresh(); await tick(ms); },
    arm: (p) => { plan = p; writes = 0; }, disarm: () => { plan = null; },
    get current() { return current; }, get now() { return time; }, get settingsCalls() { return settingsCalls; },
    item: (id) => current.items.find((x) => x.id === id),
    calls: () => win.__notionCalls.filter((c) => !READS.has(c.tool)),
  };
}
