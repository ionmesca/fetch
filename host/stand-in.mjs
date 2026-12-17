// THE STAND-IN FOR NOTION. Only in dist/fetch-stand-in.html (build/page.mjs --stub), never in the page the person opens.
// standIn(config) is the host seam's second adapter: a host like the artifact's window.claude, which
// host/stand-in-entry.mjs (and test/harness.mjs) hand to openRecord (app/record/index.mjs) in its place: `mcp` answers the page's SQL from the made-up record (fixtures.mjs),
// exactly as the connector would (the query must be one shape.mjs writes, or it fails), and its fetch of one
// page by id, and applies the page's
// writes to it; `db` and `user` keep the private state in memory. Every call is kept in window.__notionCalls, so the
// checks (checks/look.mjs, checks/writes.mjs) can say what the page sent. What the checks can make it do:
//   window.__notionFail = { tool, code, page?, ds? }  the next call to that tool (on that page, or reading that data
//                                                     source) fails with that code, once
//   window.__notionDelay = { <tool>: ms }             each call to that tool takes that long (Slack's and Gmail's too)
//   window.__declared = { <server>: [tool] }          what the page's declaration lists (listTools)
//   window.__listDelay = ms, __listEmpty = n          how long each listing takes (a live page: about a second), and
//                                                     the next n listings come back with no server
//   window.__sendFail = { code } | { error: true }    the next Slack or Gmail draft fails that way, once
//   window.__sendBare = true                          a Slack or Gmail draft is answered with its JSON as text only,
//                                                     no payload (as some connectors answer)
//   window.__notionLag = ms                           a row created (by the page, or pushed into a table by a check)
//                                                     is not in what a query returns until ms after (default 60 s)
//   window.__notionPropLag = [min, max]               a change to a row's properties shows in what a query returns
//                                                     only after this long (default 15 to 20 s)
//   row.__trash = true                                that row is in Notion's trash: no query returns it, and fetch
//                                                     answers it marked deleted
//   window.__notionMarkdown = 'bare' | 'escaped'      how a fetch writes $ ~ _ * that are the characters themselves:
//                                                     left bare, or escaped with a backslash (unset: * and _ escaped,
//                                                     $ and ~ bare). Notion's own convention is not known for sure, so
//                                                     the save checks run both
// Notion's SQL lags (measured on the real record, 7 and 8 Dec): a property change shows in a query only after 15 to
// 20 seconds, a new row only after a minute; a fetch of one page by id is current at once. So does the stand-in's:
// every row keeps its versions, each with when a query first returns it, and a query answers from the newest version
// it may return, the row as a whole (as Notion's index takes a page in). A change made straight to a row (a check
// playing another writer) lags the same way as one the page makes.
//   window.__notionPages = { hub, settings, … }        the hub and its child pages (fixtures.mjs, hubPages): a
//                                                     check plays another writer by changing a page's `body`.
//                                                     Fetched current at once, as any page by id; written only by
//                                                     update_content (search and replace, each old_str once), and
//                                                     failed or delayed like any call (__notionFail with `page`,
//                                                     __notionDelay). The Settings page's body is kept for the tab
//                                                     (sessionStorage), so a reload reads what was saved.
//                                                     ?no-settings: the hub has no Settings page (a copy that has not
//                                                     moved yet)
//   window.__dbSeed = { <path>: doc }, __dbGetDelay   (set before the page loads) the private state's documents, and
//                                                     how long reading one takes
//   window.__dbFail = { path?, op? }                  the next db call of that kind (get, set, update, acquire), on a
//                                                     path holding `path`, fails as unavailable, once
//   window.__dbDelay = { path, ms }                  each db get and acquire on a path holding `path` is taken when
//                                                     asked and answered ms later
//   window.__dbBlank = n                              the next n reads of the private notes find nothing, unconfirmed
//   window.__leaseSkew = ms                           how far the store's clock is from the device's (expiresAt only)
//   window.__leaseHang = n                            the next n acquires never answer
//   window.__dbFromCache = true | '<part of a path>'  every db read (or each on such a path) is marked fromCache, not
//                                                     confirmed by the store
// Sending (only when a check declares a send tool, or the address has ?send). The stand-in sends nothing: what would
// have reached someone is kept in window.__sent, in order.
//   window.__sendFault = { code } | { hang } | { late: ms } | { delay: ms } | { bare } | { landsThenFails }
//                                                     the next send fails with that code before it runs; never
//                                                     answers and never lands; lands and answers ms later; lands and
//                                                     answers only ms later (waiting on a permission, say); lands and
//                                                     answers with no id; lands and then fails as tool_error. Once
//   window.__conversations = { <id>: conversation }  the person's Slack, as slack_list_user_channels and
//                                                     slack_read_user_profile answer it, in the connector's own text
//                                                     ({"result": "<text>"}): { id, name, type: 'public' | 'private' |
//                                                     'im', shared (Slack Connect; 'both': in either list), topic, purpose, archived, user: { id,
//                                                     name, display, email, restricted (a guest), bot, title, status } }
//                                                     (default: the channel CEXAMPLE01, Sam Ito's DM on example.org, a
//                                                     guest's DM). Topic, purpose, title and status go in as written
//   window.__slackPage = n                            the most entries a list page holds (default: the call's limit)
//   window.__slackAnswer = (tool, input, text) → text  an answer rewritten before it is given (a fake, an odd shape)
//   window.__dropSending = true                       a write of State Sending is answered, and quietly not kept
//   window.__noSending = true                         the record's Prepared State has no Sending option: a write of it
//                                                     is refused
import { fixtures, hubPages } from './fixtures.mjs';
import { actionQuery, answer, dsUrl, inputOf, keyQuery, newsInput, pageId, queries, rowQuery } from '../app/record/shape.mjs';
import { todayKey } from '../app/days.mjs';

const KEYS = ['todos', 'prepared', 'sessions', 'events', 'meetings', 'rollup'];
// the record the stand-in answers from, set by standIn(config): its data sources, its tables, every call
let N = {}, table = {}, calls = [], pages = {};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (code, message = code) => Object.assign(new Error(message), { code, retryable: false });
let made = 0;

/* ---------- the lag: every row keeps its versions ---------- */
const VERSIONS = '__versions'; // on the row itself, not enumerable: two tabs over one record share it
const plainOf = (row) => Object.fromEntries(Object.entries(row));
/** How long a change made at `at` takes to show in a query: between the two bounds, the same for one row's change in
 * the same second (a write of several properties lands as one), and never before an earlier change of that row. */
function lagOf(row, at) {
  const [lo, hi] = window.__notionPropLag || [15e3, 20e3];
  let h = 0; for (const c of `${row.url}|${Math.floor(at / 1000)}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return lo + (hi > lo ? h % (hi - lo + 1) : 0);
}
function remember(row) {
  const vs = row[VERSIONS], at = Date.now(), prev = vs[vs.length - 1];
  vs.push({ snap: plainOf(row), shows: Math.max(prev ? prev.shows : -Infinity, at + lagOf(row, at)), at });
}
/** A row whose every change is kept as a version, with when it was made (`at`: a fetch gives the last as the page's
 * last edited time). `born`: when a query first returns it (-Infinity: always has, last edited a day ago). */
function tracked(row, born) {
  if (Object.getOwnPropertyDescriptor(row, VERSIONS)) return row;
  Object.defineProperty(row, VERSIONS, { value: [{ snap: plainOf(row), shows: born, at: born === -Infinity ? Date.now() - 864e5 : Date.now() }], enumerable: false });
  return new Proxy(row, {
    set(t, k, v) { const was = t[k]; t[k] = v; if (k !== VERSIONS && was !== v) remember(t); return true; },
    deleteProperty(t, k) { const had = k in t; delete t[k]; if (had) remember(t); return true; },
  });
}
const newRowLag = () => window.__notionLag ?? 60e3;
/** A table whose rows are all kept that way: the record's rows, and any row added to it (the page's create, or a check
 * pushing one in) as new. */
const tableOf = (rows) => new Proxy(rows.map((r) => tracked(r, -Infinity)), {
  set(arr, k, v) { arr[k] = /^\d+$/.test(String(k)) && v && typeof v === 'object' && !v[VERSIONS] ? tracked(v, Date.now() + newRowLag()) : v; return true; },
});
/** A row as a query may return it now: its newest version that has shown, or nothing yet. */
function listed(row) {
  const vs = row[VERSIONS]; if (!vs) return plainOf(row);
  for (let i = vs.length - 1; i >= 0; i--) if (vs[i].shows <= Date.now()) return vs[i].snap;
  return null;
}


function query(input) {
  const d = input?.data || {}, url = d.data_source_urls?.[0], p = d.params || [];
  if (d.mode === 'view') return viewPage(d);
  if (window.__limit) throw fail('tool_error', `Your workspace has used up its Query Data Source allowance for SQL and rows-mode queries. {"error":{"code":"usage_limit_reached","retry_after_seconds":${window.__limit}}}`);
  // the query must be one the page writes: a window query, one row by id, or a created row by its Action ID or External key
  // (a window query of today, or of the day the page last read on: its first call of a visit asks with that day)
  const days = [todayKey(), (() => { try { return localStorage.getItem('today-read-day'); } catch { return null; } })()].filter(Boolean);
  const asked = [...days.flatMap((day) => queries(N, day)).filter((x) => dsUrl(x.ds) === url), rowQuery(url, p[0]), actionQuery(url, p[0]), keyQuery(url, p[0])];
  const q = asked.find((x) => { const want = inputOf(x, p.at(-1)).data; return d.query === want.query && JSON.stringify(p) === JSON.stringify(want.params); });
  if (!table[url]) throw fail('tool_error', `No such data source: ${url}`);
  if (d.query === newsInput(url).data.query) { // the newest rows, each by when its list first shows it
    const rows = table[url].map(listed).filter((r) => r && !r.__trash).map((r) => ({ url: r.url, createdTime: r.createdTime || r['date:When:start'] || null }));
    return { results: rows.sort((a, b) => String(b.createdTime || '').localeCompare(String(a.createdTime || ''))).slice(0, 20), has_more: rows.length > 20 };
  }
  if (!q) throw fail('tool_error', `Unexpected SQL for ${url}`);
  // the rows a query may return now (shown, not in the trash), answered as Notion's SQL would (shape.mjs, answer)
  const { results, has_more } = answer(q, table[url].map(listed).filter((r) => r && !r.__trash), p.at(-1));
  return { results: structuredClone(results), has_more };
}
/** A page of a database's own view (view://<key>), as the connector answers it (seen on a real record, 17 Dec 2026):
 * every row as it is now, a hundred at most, named as SQL names them, text in markdown, an empty one '' and no time of
 * creation. `window.__limit` = s: SQL is refused as when Notion's hourly limit is reached, for s seconds; a view is not. */
const VIEW = (key) => `view://${`${KEYS.indexOf(key)}`.padStart(8, '0')}-0000-4000-8000-000000000000`, DATABASE = (key) => `https://www.notion.so/${`d${KEYS.indexOf(key)}`.padEnd(32, '0')}`;
function viewPage(d) {
  const key = KEYS.find((k) => VIEW(k) === d.view_url); if (!key) throw fail('tool_error', `Could not find view ${d.view_url}`);
  const rows = table[dsUrl(N[`${key}DsId`])].filter((r) => !r.__trash), from = Number(d.start_cursor || 0), to = from + Math.min(d.page_size || 100, 100);
  const words = (v) => typeof v === 'string' && !/^(?:https?:\/\/\S+|__(?:YES|NO)__|\[".*)$/.test(v) && v !== '[]';
  const results = rows.slice(from, to).map((r) => ({ ...Object.fromEntries(Object.entries(plainOf(r)).filter(([k]) => k !== 'createdTime').map(([k, v]) => [k, v == null ? (k.startsWith('date:') ? undefined : '') : !k.startsWith('date:') && words(v) ? markdown(v) : v])), ...(r.__md || {}) }));
  return { results, has_more: to < rows.length, ...(to < rows.length ? { next_cursor: String(to) } : {}) };
}
/** A database by its address, as the connector's fetch answers it: its data source and its views, the one it was made
 * with first and one that filters. */
const fetchDatabase = (key) => ({ metadata: { type: 'database' }, title: key, text: `<database url="${DATABASE(key)}">\n<views>\n${[{ dataSourceUrl: dsUrl(N[`${key}DsId`]), advancedFilter: { filters: [], operator: 'and', type: 'group' }, name: 'Open', type: 'table', url: 'view://00000000-0000-4000-8000-00000000000f' }, { dataSourceUrl: dsUrl(N[`${key}DsId`]), displayProperties: [], name: 'Default view', type: 'table', url: VIEW(key) }].map(({ url, ...v }) => `<view url="${url}">\n${JSON.stringify(v)}\n</view>`).join('\n')}\n</views>\n</database>` });
/** A property as the SQL mode reads it back: relations and multi-selects are JSON text, and a time keeps no seconds
 * (Notion stores 03:15:11.876 as 03:15, as a write to the real record showed on 8 Dec). */
const stored = (v, k = '') => (Array.isArray(v) ? JSON.stringify(v) : /^date:.*:start$/.test(k) && typeof v === 'string' && v.length > 10 ? `${new Date(Math.floor(Date.parse(v) / 60e3) * 60e3).toISOString().slice(0, 16)}:00.000Z` : v);
function update(input) {
  const id = pageId(input.page_id);
  const page = Object.values(pages).find((p) => pageId(p.url) === id);
  if (page) return updateContent(page, input);
  const row = Object.values(table).flat().find((r) => pageId(r.url) === id);
  if (!row) throw fail('tool_error', `Could not find page ${input.page_id}`);
  if (input.command !== 'update_properties') throw fail('tool_error', 'Only update_properties');
  if (window.__noSending && input.properties?.State === 'Sending') throw fail('tool_error', 'Invalid select option: Sending');
  for (const [k, v] of Object.entries(input.properties || {})) if (!(window.__dropSending && k === 'State' && v === 'Sending')) row[k] = stored(v, k);
  return { page_id: id };
}
function create(input) {
  const ds = dsUrl(input.parent?.data_source_id), rows = table[ds];
  if (!rows) throw fail('tool_error', `No such data source: ${ds}`);
  const pages = (input.pages || []).map((p) => {
    const url = `https://www.notion.so/${(0xf0000000 + ++made).toString(16)}${'0'.repeat(24)}`;
    const row = { url, createdTime: new Date().toISOString(), ...Object.fromEntries(Object.entries(p.properties || {}).map(([k, v]) => [k, stored(v, k)])) };
    rows.push(row); // kept as a new row: a query returns it only after window.__notionLag
    return { id: pageId(url), url };
  });
  return { pages };
}
/** update_content on a page that is not a row, as the connector does it: each old_str must be in the body exactly
 * once (none: a warning; more: the call fails), and the call fails when none of them matched. */
function updateContent(page, input) {
  if (input.command !== 'update_content') throw fail('tool_error', 'Only update_content on a page');
  let body = page.body, changed = false;
  const warnings = [];
  for (const u of input.content_updates || []) {
    const n = body.split(u.old_str).length - 1;
    if (!n) { warnings.push(`No match for ${JSON.stringify(u.old_str).slice(0, 60)}`); continue; }
    if (n > 1 && !u.replace_all_matches) throw fail('tool_error', 'old_str matched more than once');
    const next = u.replace_all_matches ? body.split(u.old_str).join(u.new_str) : body.replace(u.old_str, () => u.new_str);
    if (next !== body) changed = true;
    body = next;
  }
  if (!changed) throw fail('tool_error', `No content updated. ${warnings.join(' ')}`);
  page.body = body; page.at = Date.now(); keepPages();
  return { page_id: pageId(page.url), ...(warnings.length ? { warnings } : {}) };
}
/** One of the hub's pages by its id, as the connector's fetch answers a page that is not a row: where it sits (its
 * parent, in <ancestor-path>), its title and its body in <content>. */
function fetchHubPage(page) {
  const parent = page.parent && Object.values(pages).find((p) => p.url === page.parent);
  const kids = Object.values(pages).filter((p) => p.parent === page.url).map((p) => `<page url="${p.url}">\n${p.title}\n</page>`);
  const dbs = page.parent ? [] : KEYS.filter((k) => N[`${k}DsId`]).map((k) => `<database url="${DATABASE(k)}" data-source-url="${dsUrl(N[`${k}DsId`])}">${k}</database>`);
  const body = [page.body, ...kids, ...dbs].filter(Boolean).join('\n');
  const edited = new Date(Math.floor((page.at ?? Date.now() - 864e5) / 60e3) * 60e3).toISOString();
  return { metadata: { type: 'page', last_edited_time: edited }, title: page.title, url: page.url, text: `Here is the result of "fetch" for the Page with URL ${page.url}:\n<page url="${page.url}">\n${parent ? `<ancestor-path>\n<parent-page url="${parent.url}" title="${parent.title}"/>\n</ancestor-path>\n` : '<ancestor-path></ancestor-path>\n'}<properties>\n${JSON.stringify({ title: page.title })}\n</properties>\n<content>\n${body}\n</content>\n</page>` };
}
const PAGES = () => `today-stub-pages${CASE || ''}`;
/** The Settings page's body, kept for the tab: a reload reads what the page saved. */
function keepPages() { try { if (pages.settings) sessionStorage.setItem(PAGES(), JSON.stringify({ url: pages.settings.url, body: pages.settings.body })); } catch { /* kept for this load only */ } }
/** A text property as the connector's fetch gives it (seen on the real record, 8 Dec): Notion's markdown, its special
 * characters escaped and a new line as <br />, where SQL gives the plain words. Which of $ ~ _ * it escapes when they
 * are the characters themselves follows window.__notionMarkdown. */
const ESCAPES = { bare: /[\\[\]<>`]/g, escaped: /[\\*_[\]<>`$~]/g };
// An address or a URL comes back as a link to itself (seen on a real record, 16 Dec).
const SELF = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}|https?:\/\/[^\s"<>()[\]\\]*[^\s"<>()[\]\\.,;:!?]/g;
const markdown = (v) => { const s = String(v); let out = '', at = 0; for (const m of s.matchAll(SELF)) { out += escape(s.slice(at, m.index)) + `[${escape(m[0])}](${m[0].includes('@') && !m[0].startsWith('http') ? 'mailto:' : ''}${m[0]})`; at = m.index + m[0].length; } return out + escape(s.slice(at)); };
const escape = (v) => v.replace(ESCAPES[window.__notionMarkdown] || /[\\*_[\]<>`]/g, (c) => `\\${c}`).replace(/\r?\n/g, '<br />');
/** One page by its id, as the connector's fetch answers it: the properties as JSON inside <properties>, a multi-select or
 * relation as an array, an empty value left out, and when the page was last edited, to the minute (as Notion's API
 * gives a page's last_edited_time). It sees a row as it is now, a new one too (unlike SQL: __notionLag). */
function fetchPage(input) {
  const id = pageId(input?.id), page = Object.values(pages).find((p) => pageId(p.url) === id);
  if (page) return fetchHubPage(page);
  const key = KEYS.find((k) => pageId(DATABASE(k)) === id); if (key) return fetchDatabase(key);
  const row = Object.values(table).flat().find((r) => pageId(r.url) === id);
  if (!row) throw Object.assign(new Error(`Could not find page with ID: ${input?.id}. Check that you have access.`), { code: 'object_not_found', retryable: false });
  const props = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === 'createdTime' || k === '__trash' || v == null || v === '') continue;
    // a text property first: its words may start with "[" or read as JSON, and stay words
    props[k] = k === 'Text' || k === 'Send to' ? markdown(v) : typeof v === 'string' && v.startsWith('[') ? (() => { try { return JSON.parse(v); } catch { return v; } })() : v;
  }
  Object.assign(props, row.__md || {}); // a property whose markdown holds what SQL drops (fixtures.mjs: a URL made a mention)
  const at = row[VERSIONS]?.at(-1)?.at ?? Date.now(), edited = new Date(Math.floor(at / 60e3) * 60e3).toISOString();
  return { metadata: { type: 'page', last_edited_time: edited }, title: row.Title || row.Label || '', url: `${row.url}?pvs=204`, text: `Here is the result of "fetch" for the Page with URL ${row.url}:\n<page url="${row.url}"${row.__trash ? ' deleted' : ''}>\n<properties>\n${JSON.stringify(props)}\n</properties>\n</page>` };
}
const TOOLS = { 'query-data-sources': query, 'notion-update-page': update, 'notion-create-pages': create, fetch: fetchPage };

// The connector's call cache (mcp.d.ts, CallToolOptions): an answer asked for with `cache` is kept, and answered again
// without a call while it is younger than `staleTime`, marked with when it was stored; `refresh` always calls. Kept
// for the tab (sessionStorage), so a reload is a second visit.
/** The teams case, from the address (?teams) or a meta (fetch-teams): 'both' (?teams alone: the record's rows carry
 * `Area team` and the page is brought the made-up teams, host/teams.mjs), 'record' (the rows carry it, and no teams
 * are brought: the open edition over such a record) or 'brought' (teams are brought to a record without the
 * property); null without it, which is every other check and the demo. */
export const TEAMS_CASE = typeof location === 'undefined' ? null : (() => { const q = new URLSearchParams(location.search), v = q.has('teams') ? q.get('teams') || 'both' : document.querySelector('meta[name="fetch-teams"]')?.content || null; return ['both', 'record', 'brought'].includes(v) ? v : null; })();
const CASE = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('data') || document.querySelector('meta[name="fetch-case"]')?.content || null; // the meta: a copy of the page that opens on one case, where the address can carry no ?data
const CACHE = 'today-stub-cache' + (CASE || '');
const cached = (() => { try { return new Map(JSON.parse(sessionStorage.getItem(CACHE) || '[]')); } catch { return new Map(); } })();
// What the page's declaration lists (window.__declared, server → tool names; Notion's four, Slack's and Gmail's draft
// tools by default), as listTools answers it.
const SENDS = typeof location !== 'undefined' && /[?&]send\b/.test(location.search);
const DECLARED = { Google_Calendar: ['create_event', 'get_event'], Notion: ['query-data-sources', 'notion-update-page', 'notion-create-pages', 'fetch'], Slack: ['slack_send_message_draft', ...(SENDS ? ['slack_send_message', 'slack_list_user_channels', 'slack_read_user_profile'] : [])], Gmail: ['create_draft', ...(SENDS ? ['send_message'] : [])] };
const mcp = Object.freeze({
  async listTools(server) {
    await wait(window.__listDelay ?? 5);
    if (window.__listEmpty > 0) { window.__listEmpty--; return { servers: [] }; }
    const all = window.__declared || DECLARED;
    return { servers: Object.entries(all).filter(([k]) => !server || k === server).map(([k, tools]) => ({ server: k, tools: tools.map(declaredTool) })) };
  },
  async callTool(server, tool, input, opts) {
    const c = opts?.cache || null, id = c ? `${tool}|${JSON.stringify(input)}` : null, had = id && !c.refresh ? cached.get(id) : null;
    if (had && Date.now() - had.at < (c.staleTime || 0)) { calls.push({ server, tool, input: structuredClone(input), at: Date.now(), cached: true }); await wait(1); return { ...structuredClone(had.res), cache: { storedAt: had.at, revalidating: false } }; }
    const res = await run(server, tool, input);
    if (id && (c.gcTime ?? 3e5) > 0) { cached.set(id, { at: Date.now(), res: structuredClone(res) }); try { sessionStorage.setItem(CACHE, JSON.stringify([...cached])); } catch { /* kept for this load only */ } }
    return res;
  },
});
const CALENDAR = { Google_Calendar: ['create_event', 'get_event'] };
export function declaredTool(name) {
  const keys = name === 'create_event' ? ['summary', 'startTime', 'endTime', 'timeZone', 'eventType', 'availability', 'description', 'calendarId', 'visibility', 'notificationLevel'] : ['calendarId', 'eventId'];
  return { name, inputSchema: { type: 'object', properties: Object.fromEntries(keys.map(k => [k, { type: 'string' }])) } };
}
const calendarEvents = new Map();
let events = 0;
async function run(server, tool, input) {
  calls.push({ server, tool, input: structuredClone(input), at: Date.now() });
  await wait(window.__notionDelay?.[tool] ?? (tool === 'query-data-sources' || tool === 'fetch' ? 40 : 60));
  // Slack and Gmail: the stand-in keeps nothing and sends nothing; it answers a draft tool as the connector would
  // (window.__sendFail = { code } or { error: true }: the next one fails, once)
  if ((server === 'Slack' || server === 'Gmail') && SEND_TOOLS.includes(tool)) return sendOne(server, tool, input);
  if (server === 'Slack' || server === 'Gmail') {
    const f = window.__sendFail; if (f && (!f.tool || f.tool === tool)) { window.__sendFail = null; if (f.error) return { isError: true, content: [{ type: 'text', text: 'invalid_arguments' }] }; throw fail(f.code || 'upstream_error'); }
    if (!(window.__declared || DECLARED)[server]?.includes(tool)) throw fail('not_in_manifest');
    const payload = server === 'Slack' ? { ok: true, channel: input.channel_id } : { id: 'draft-1', threadId: 'thread-1', viewUrl: 'https://mail.google.com/mail/u/0/#drafts?compose=draft-1' };
    return { ...(window.__sendBare ? {} : { payload }), content: [{ type: 'text', text: JSON.stringify(payload) }] };
  }
  // Google Calendar: the stand-in makes no event; it answers as the connector would, so Block this time can be seen.
  // `__blockFail.hang`: the answer never comes (the page's own limit ends the wait)
  if (CALENDAR[server]) {
    const f = window.__blockFail; if (f && (!f.tool || f.tool === tool)) { window.__blockFail = null; if (f.hang) return new Promise(() => {}); throw fail(f.code || 'upstream_error'); }
    if (!(window.__declared || DECLARED)[server]?.includes(tool)) throw fail('not_in_manifest');
    if (tool === 'get_event') return { payload: window.__deletedEvent ? { status: 'cancelled' } : calendarEvents.get(input.eventId) };
    const payload = { ...input, id: `stand-in-event-${++events}`, status: 'confirmed', summary: input.summary, htmlLink: `https://calendar.google.com/calendar/event?eid=stand-in-${events}`, ...window.__blockEcho };
    calendarEvents.set(payload.id, payload);
    return { payload, content: [{ type: 'text', text: JSON.stringify(payload) }] };
  }
  if (server !== 'Notion') throw fail('server_not_connected');
  const f = window.__notionFail;
  if (f && (!f.tool || f.tool === tool) && (!f.page || pageId(input?.page_id ?? input?.id) === pageId(f.page)) && (!f.ds || input?.data?.data_source_urls?.[0] === dsUrl(f.ds))) { window.__notionFail = null; throw fail(f.code || 'upstream_error'); }
  if (!TOOLS[tool]) throw fail('not_in_manifest');
  const payload = TOOLS[tool](input);
  return { payload, content: [{ type: 'text', text: JSON.stringify(payload) }] };
}
/* ---------- sending: nothing leaves the stand-in ---------- */
const SEND_TOOLS = ['slack_send_message', 'send_message', 'gmail_send_message', 'slack_list_user_channels', 'list_user_channels', 'slack_read_user_profile', 'read_user_profile'];
const CONVERSATIONS = {
  CEXAMPLE01: { id: 'CEXAMPLE01', name: 'charts-squad', type: 'public', topic: 'Chart colours and legends' },
  DEXAMPLE02: { id: 'DEXAMPLE02', type: 'im', user: { id: 'UEXAMPLE02', name: 'Sam Ito', display: 'sam', email: 'sam.ito@example.org' } },
  DEXAMPLE03: { id: 'DEXAMPLE03', type: 'im', user: { id: 'UEXAMPLE03', name: 'Kit Lowe', display: 'kit', email: 'kit.lowe@example.org', restricted: true } },
};
const SLACK_TYPE = { public: 'public_channel', private: 'private_channel', im: 'im', mpim: 'mpim' };
/** slack_list_user_channels, as the connector writes its answer: the person's conversations of those types, internal
 * or Slack Connect, by name prefix (never a DM's), a page at a time. */
function listChannels(input = {}) {
  const types = String(input.types || '').split(',').map((t) => t.trim()), prefix = String(input.name_prefix || '').toLowerCase();
  const pool = Object.values(window.__conversations || CONVERSATIONS).filter((c) => types.includes(SLACK_TYPE[c.type])
    && (input.shared === 'slack_connect' ? !!c.shared : input.shared === 'internal' ? !c.shared || c.shared === 'both' : true)
    && (!prefix || (c.name && String(c.name).toLowerCase().startsWith(prefix))) && !(input.exclude_archived && c.archived));
  if (!pool.length) return prefix ? `You are not a member of any channels starting with '${prefix}'.` : 'You are not a member of any channels matching your criteria.';
  const from = Number(input.cursor || 0) || 0, size = Math.min(Number(input.limit) || 100, window.__slackPage || 200), part = pool.slice(from, from + size), more = from + size < pool.length;
  const head = `## My Channels (showing ${part.length}${more ? ', more results available' : ` of ${pool.length} total`})\n\n`;
  const tail = more ? `\n---\nPagination: More results available. Use cursor: "${from + size}"\n` : '';
  if (input.format === 'ids_only') return `${head}${part.map((c) => c.id).join('\n')}\n${tail}`;
  if (input.format !== 'full') throw fail('tool_error', 'Only ids_only and full in the stand-in');
  const block = (c) => (c.type === 'im'
    ? `### DM with ${c.user.name}\n- **ID:** ${c.id}\n- **Type:** Direct Message\n- **User ID:** ${c.user.id}\n- **Archived:** ${c.archived ? 'Yes' : 'No'}\n\n`
    : `### #${c.name}\n- **ID:** ${c.id}\n- **Type:** ${c.type === 'private' ? 'Private' : 'Public'} Channel\n${c.topic ? `- **Topic:** ${c.topic}\n` : ''}${c.purpose ? `- **Purpose:** ${c.purpose}\n` : ''}- **Archived:** ${c.archived ? 'Yes' : 'No'}\n\n`);
  return `${head}${part.map(block).join('')}${tail}`;
}
/** slack_read_user_profile, detailed, as the connector writes it. */
function readProfile(input = {}) {
  const u = Object.values(window.__conversations || CONVERSATIONS).map((c) => c.user).find((x) => x?.id === input.user_id);
  if (!u) throw fail('tool_error', 'user_not_found');
  return `User ID: ${u.id}\nUsername: ${u.id.toLowerCase()}\nDisplay Name: ${u.display ?? ''}\nReal Name: ${u.name ?? ''}\nPronouns: \nTitle: ${u.title ?? ''}\nEmail: ${u.email ?? ''}\nOrganization Name: Example\nPhone: \nStatus: ${u.status ?? ''}\nTimezone: Europe/Berlin\nAdmin: No\nOwner: No\nBot: ${u.bot ? 'Yes' : 'No'}\nRestricted: ${u.restricted ? 'Yes' : 'No'}\n`;
}
let sentCount = 0;
async function sendOne(server, tool, input) {
  if (!(window.__declared || DECLARED)[server]?.includes(tool)) throw fail('not_in_manifest');
  if (/(list_user_channels|read_user_profile)$/.test(tool)) {
    let text = /list_user_channels$/.test(tool) ? listChannels(input) : readProfile(input);
    if (window.__slackAnswer) text = window.__slackAnswer(tool, input, text);
    return { payload: { result: text }, content: [{ type: 'text', text: JSON.stringify({ result: text }) }] };
  }
  const f = window.__sendFault; window.__sendFault = null;
  if (f?.code) throw fail(f.code);
  if (f?.hang) return new Promise(() => {});
  if (f?.delay) await wait(f.delay);
  const n = ++sentCount, ts = `17000000${String(n).padStart(2, '0')}.000100`;
  (window.__sent ||= []).push({ server, tool, input: structuredClone(input), at: Date.now() });
  if (f?.landsThenFails) throw fail('tool_error', 'Something went wrong');
  const payload = f?.bare ? { ok: true } : server === 'Slack' ? { ok: true, channel: input.channel_id, ts, permalink: `https://example.slack.com/archives/${input.channel_id}/p${ts.replace('.', '')}` } : { id: `18c0ffee5e${String(n).padStart(6, '0')}`, threadId: `18c0ffee5e${String(n).padStart(6, '0')}`, labelIds: ['SENT'] };
  if (f?.late) await wait(f.late);
  return { structuredContent: payload, payload, content: [{ type: 'text', text: JSON.stringify(payload) }] };
}
const docs = (window.__dbDocs = new Map(Object.entries(structuredClone(window.__dbSeed || {}))));
const leases = new Map(); // document → { holder, until }
const slowAt = (key) => (window.__dbDelay && key.includes(window.__dbDelay.path) ? window.__dbDelay.ms : 0);
/** A db call that a check made fail (window.__dbFail), once. */
const dbFault = (key, op) => { const f = window.__dbFail; if (f && (!f.op || f.op === op) && (!f.path || key.includes(f.path))) { window.__dbFail = null; throw Object.assign(new Error('The store did not answer'), { code: 'unavailable' }); } };
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const merged = (a, b) => { const out = { ...a }; for (const [k, v] of Object.entries(b)) out[k] = plain(v) && plain(out[k]) ? merged(out[k], v) : v; return out; };
const db = Object.freeze({
  collection: (path) => ({ doc: (k) => {
    const key = `${path}/${k}`;
    return {
      // a slow store (__dbDelay) takes the document as it is when asked, and answers later
      get: async () => { await wait(window.__dbGetDelay || 0); dbFault(key, 'get'); if (window.__dbBlank > 0 && key.endsWith('/today')) { window.__dbBlank--; return { id: k, exists: false, data: () => undefined, metadata: { fromCache: true, hasPendingWrites: false } }; } const has = docs.has(key), v = structuredClone(docs.get(key)), slow = slowAt(key); if (slow) await wait(slow); return { id: k, exists: has, data: () => structuredClone(v), metadata: { fromCache: typeof window.__dbFromCache === 'string' ? key.includes(window.__dbFromCache) : !!window.__dbFromCache, hasPendingWrites: false } }; },
      set: async (v) => { dbFault(key, 'set'); docs.set(key, structuredClone(v)); },
      // as the store does it (seen live, 16 December 2026): a document that is not there is refused, and an object is
      // merged into the one there, so a key left out of it stays
      update: async (v) => { dbFault(key, 'update'); if (!docs.has(key)) throw Object.assign(new Error('not found'), { code: 'invalid_argument' }); docs.set(key, merged(docs.get(key), structuredClone(v))); },
      acquire: async ({ holder, ttlMs = 30e3 } = {}) => {
        await wait(5); dbFault(key, 'acquire');
        if (window.__leaseHang > 0) { window.__leaseHang--; await new Promise(() => {}); }
        const l = leases.get(key), slow = slowAt(key);
        let answer;
        if (l && l.until > Date.now() && l.holder !== holder) answer = { acquired: false, expiresAt: new Date(l.until + (window.__leaseSkew || 0)).toISOString() };
        else { const until = Date.now() + Math.min(Math.max(ttlMs, 1e3), 600e3); leases.set(key, { holder, until }); answer = { acquired: true, holder, expiresAt: new Date(until + (window.__leaseSkew || 0)).toISOString() }; }
        if (slow) await wait(slow); // granted when asked, answered later
        return answer;
      },
    };
  } }),
});
const user = Object.freeze({ id: async () => 'u-stand-in', isOwner: async () => true });
/** The stand-in over the made-up record (fixtures.mjs) for the page's `config`: a host with use(name) for mcp, db and
 * user, as window.claude has. The record is made now, on the page's clock. */
export function standIn(config, { settings = typeof location !== 'undefined' && /[?&]no-settings\b/.test(location.search) ? 'none' : 'hub' } = {}) {
  N = { ...config, ...(config.notion || {}) };
  pages = window.__notionPages = pageId(N.hubPageUrl) ? hubPages(N.hubPageUrl, { settings }) : {};
  try { const kept = JSON.parse(sessionStorage.getItem(PAGES()) || 'null'); if (kept && pages.settings?.url === kept.url) pages.settings.body = kept.body; } catch { /* a first load */ }
  const raw = fixtures(new Date(), { data: CASE, teams: TEAMS_CASE === 'both' || TEAMS_CASE === 'record', person: config.personName, missed: typeof location !== 'undefined' && /[?&]missed\b/.test(location.search) }); // ?missed: the morning's run missed a source
  // The demo owner has used Fetch for weeks and opened the list's to-dos again three hours ago.
  // The look at the ball stays independent. A check can supply its own private document.
  if (typeof location !== 'undefined' && !window.__dbSeed && !['first', 'empty', 'one'].includes(CASE)) {
    const visit = new Date(Date.now() - 3 * 36e5).toISOString();
    docs.set('data/users/u-stand-in/today', {
      since: new Date(Date.now() - 21 * 864e5).toISOString(),
      seen: Object.fromEntries(raw.todos.map((row) => [pageId(row.url), visit])),
    });
  }
  table = Object.fromEntries(KEYS.map((k) => [dsUrl(N[`${k}DsId`]), tableOf(raw[k] || [])]));
  calls = (window.__notionCalls = []);
  window.__notionRows = table;
  return Object.freeze({ use: async (name) => { await wait(5); return { mcp, db, user }[name] ?? null; } });
}

// What the page last read, where the checks that count look for it (look.mjs reads #today-data).
window.addEventListener('fetch:adopted', (e) => {
  let el = document.getElementById('today-data');
  if (!el) { el = document.createElement('script'); el.type = 'application/json'; el.id = 'today-data'; document.body.append(el); }
  el.textContent = JSON.stringify(e.detail);
});
