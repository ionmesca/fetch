// THE RECORD. The person's Notion record as the page's data, and back. Its interface is one function:
//   openRecord(host, config, { directory })  → the page's source (below), over `host`
// `host` is the seam to Claude's artifact runtime: anything with use(name) for 'mcp' (the person's Notion connector),
// 'db' (the artifact's own database) and 'user'. app/entry.mjs passes window.claude; host/stand-in-entry.mjs passes the
// stand-in (host/stand-in.mjs), and test/harness.mjs the same stand-in in Node. `config` is the page's config block
// (the record's data sources under `notion`, or flat), `directory` the colleague directory ({} when none ships).
//
// The source, which the page (main.js, startPage) is started on:
//   calendarAccount()    server name, undefined while listing, null if unavailable. relistCalendar() resets it.
//   freezeBlock(t, slot) immutable snapshot for block(snap, current). It and retryLink(id) resolve to
//                        { ok: true, event, slot } or { ok: false, why }. rememberBlock(id, value) persists an
//                        attempt or clears it with null, rejecting when the private store is unavailable.
//   now()                minutes since midnight that the page treats as now
//   pref(key)            a remembered preference (theme, divider width, folded groups, the folded side; `winSeen`, the done
//                        to-dos Track progress has shown and each range's level then; `looked`, when the pup's ball
//                        was last taken, and `since`, the day back a first open counts from), or undefined
//   setPref(key, value)  remember one
//   seen(id)             the person opened a to-do (what is unread is counted from it)
//   save(before, after, { titled })  the to-dos changed from `before` to `after` (each a { items } snapshot); undo is a
//                        change too. `titled`: id → the title a rename was begun from (a read may have brought a newer)
//   add(words)           a to-do typed in Quick action ({ title, due, doOn }: app/capture.mjs): saved as one new row in
//                        To-dos, and returned at once as the page holds a to-do, marked `adding` and with no Notion page
//                        yet; once Notion has made the row, the page is told its id (app.added)
//   zone()               the person's time zone from the config (the day Quick action counts days from), or null
//   refresh(), retry()   read Notion again (Fetch again, Try again after a failed first read)
//   edit(prep, text, base)  keep the person's own words in a message draft (its Prepared row's Text), exactly as typed,
//                        only while the draft is Ready and Notion still holds `base`, the text the edit started from →
//                        Promise of { ok: true } or { ok: false, why: 'conflict', latest } | 'gone' | 'failed' | 'unsure'
//                        | 'unread' (Notion's words could not be read back for sure: nothing written) | 'checking'
//                        (their markdown may be formatting and the row was edited less than LAG ago: asked again
//                        `after` ms from now, it can say). Words written whose landing was not confirmed ('unsure',
//                        'checking') count as Notion's words too until a fetch settles them: the next edit writes over
//                        them, never over anything else
//   draftable(via)       the account Save draft uses for 'slack' or 'gmail': { server, draft } when exactly one declared
//                        server can be it, else null (null until the listing answers; the page is asked to redraw then)
//   deliver(route, snap) save `snap.text` as a private draft where `route` goes (send.mjs), once, through the account
//                        `snap.account`, only if the row `snap.prep` still holds those words and that route, Ready; never
//                        sends, writes nothing to Notion → { ok: true, url } or { ok: false, why: 'changed' | 'gone' |
//                        'unread' (nothing called) | 'checking' (nothing called: ask again `after` ms from now) |
//                        'consent' | 'policy' | 'disconnected' | 'refused' | 'unsure' }
//   sending()            the owner's choice for sending, as it stands on this device (docs/adr/0020): { mode: 'off' |
//                        'inside' | 'everyone', domains, tools: { slack, gmail } (the account each
//                        sends with: { server, send, read } | null | undefined while listing), known (read yet) }
//   setSending({ mode, domains })  the owner's choice from Settings → { ok: true } or { ok: false, why: 'device' (this
//                        device cannot keep it: off here unless it already was) | 'elsewhere' (off here, the database
//                        not written) | 'failed' (nothing turned on) | 'unavailable' (no private store) }
//   audience(item)       what a message's card can do now: { can: 'send' (inside: one press) | 'review' (outside or unknown, with
//                        everyone) | 'no' (Save draft) | 'wait' (still reading: draw Checking…), audience: 'inside' |
//                        'outside' | 'unknown', account, name (Slack: the channel's or the colleague's, from the page's own reads) |
//                        addresses (Gmail: To and Cc) }. The page is asked to redraw when what it waits on arrives
//   freezeSend(item, text)  the press of Send, as the card drew it (`text`: the words it showed) → a frozen snapshot
//                        for dispatch, or null when the card cannot send
//   preflight(snap)      what a send has to check, read during the hold; it changes nothing → for dispatch, or
//                        { ok: false, why } as dispatch gives it
//   dispatch(snap, current, early)  send it, once: `early` (a preflight) when it passed less than 15 s ago, else one
//                        now; then the draft and the to-do read once more (`current()`: the hold is still the
//                        owner's, asked just before the call, and with true before anything is written) → { ok: true, url } (the page then saves the to-do as
//                        sent: changes.mjs, sentHere) or { ok: false, why, after?, check? }: nothing sent for 'off' |
//                        'changed' | 'gone' | 'checking' (ask again `after` ms from now) | 'unread' | 'busy' | 'already'
//                        | 'refused' (with `cause`: 'consent' | 'disconnected' | 'policy'); 'stuck' (nothing sent, but the draft could not be put back: it stays Sending and
//                        the question comes); 'unsure' (it may have gone: the draft stays Sending, `check` the link)
//   sendState(item)      for a message whose draft Notion holds as Sending: { state: 'going' | 'ask' | 'sent', url,
//                        check }, or null for any other. 'sent': the record is still to be written (Update Fetch saves
//                        sentHere and never sends); one another page sent is 'going' for two minutes, while that
//                        page saves it
//   answerSend(prep, 'sent' | 'not')  the owner's answer to Did it send?, only once it is asked → { ok: true } (for
//                        'sent' the page then saves sentHere) or { ok: false, why: 'changed' | 'unread' | 'stuck' }
//   freezeBlock, block    capture the destination and time, then verify the row and reserve it once.
//   retryLink             retry only the Notion association.
//   readFailed()         the last read failed in whole or in part
//   settings()           the person's Settings page in Notion, as the page shows it: { state, values, areas, hours }.
//                        state 'reading' (not read yet), 'ready', 'none' (the hub has no Settings page: a copy that
//                        has not moved yet), 'broken' (it has no yaml block) or 'failed' (it could not be read);
//                        `values` each top-level key's value, `areas` the area entries (each with its `line`), `hours`
//                        the working day ('09:00-18:00': Settings, else the page config's workingHours, else null).
//                        A change being saved shows as saved until it is settled
//   setting(key, value, base)  save one top-level line, changed from `base` (the line the change began from, as
//                        settingLine(key) gave it; left out: the one shown now) → Promise of { ok: true } or { ok: false,
//                        why: 'conflict' | 'open' | 'none' | 'unreachable' | 'moved' } (settled below)
//   settingLine(key)     a top-level line as the screen shows it (null: the block lacks it)
//   setArea(line, patch) save one area entry, the one shown as `line`, with `patch` ({ name, sticker }); a rename
//                        writes `was` (the name the to-dos still hold) → the same promise
//   readSettings()       read the Settings page again (Try again)
//   start(app)           called once, with the page's hooks: { adopt(data), status(s), prefs(), asOf(), drop(s), redraw(),
//                        added(was, { id, url }), settings() (what settings() gives has changed) };
//                        until the first adopt the page shows that it is reading; adopt takes the data in at once
//                        and redraws when the person is not typing or choosing; drop takes it down again and shows
//                        `s` in its place
//
// The page reads the person's Notion record through his own Notion connector, inside the Claude artifact (the `mcp`
// capability), and saves each change behind it. What is private to the page (what he has
// opened, which groups are folded, the divider's place, the theme) goes in the artifact's own database (`db`), under
// his user id, which nobody else can read.
//
// Reading: every list on open and on Fetch again. On return to the tab and every five minutes while the page is visible it
// asks one thing, whether Events holds a row it has not met (anyNews), and reads every list again only when it does, on
// a new day or after half an hour (Notion's plans below Business allow so many list calls an hour, shared by the
// workspace); a return reads the lists a person edits in Notion either way. One SQL query per database (shape.mjs,
// queries), fifty rows a call, paged by url until a page holds all that was left, by the count in its own rows (the
// connector's "more rows" flag is not trusted); on the first read the first call goes alone, because it is the one that asks the person to
// allow Notion, then every list is read side by side. The connector keeps each list call's answer for a week (its
// call cache: per viewer and artifact, in Claude, not in the page): the first read of a visit asks for those kept
// answers, so the page opens on the last visit's copy at once, says so, and reads Notion again behind it (KEPT, below).
// A read waits for the saves before it, and is thrown away and read again if, while it ran, the person changed
// something or the page learned something newer about a row (a write landed, a row was read back: one revision
// count), since it would put the older value back on screen; it is adopted only when nothing has changed for a few
// seconds, so Undo keeps meaning the last thing he did. (The page takes the data in at once, and redraws only when he
// is not typing or choosing: main.js, renderFree.) When one database cannot be read, its last good rows stay and the page says
// which part is not fresh. A row the page created stays in what it reads until Notion's own read returns it (the
// connector's SQL sees a new row only after a minute or so); after a few minutes it is read by its id, and let go.
// Notion's SQL lags behind a property change too (from a few seconds to about 20, measured on the record): what the page has saved,
// or has fetched to decide a save, is held on screen until a list read agrees with it (hold, below).
//
// Saving. Notion is the truth: the page never writes an earlier value back to undo its own change (Undo, which the person
// presses, is a change of his like any other), and it decides what to write from the row as Notion holds it, read just
// before the write (one row by its id), never from its own copy, which may be minutes old. A change is one unit per
// to-do, its parts in order: the to-do's own write, the rows that belong to its meaning (the draft marked used, the
// session started or cancelled), its line in Events. The units run one at a time, each worked out by shape.mjs (toWrites) only when
// its turn comes, so it builds on what the saves before it did (the session they made).
//   - The to-do is read first. Gone, or closed or reopened elsewhere since the page read it: nothing is sent, and the
//     page shows what Notion holds. A snooze is never written to a to-do Notion holds closed. Its locks are the ones
//     Notion holds now, with this change's added.
//   - A draft, brief or session is written only while it is as the change expects (shape.mjs, `need`): a session a
//     runner has taken, or that has a result, is not cancelled (and its brief stays used), and the page says so.
//   - A read that fails sends nothing: the change is not finished, with Retry.
//   - Every part answered: saved (the page says nothing more).
//   - A part refused or not answered: the change stops there. After a while, when a write did not answer (so one that
//     lands late is seen), the page reads the rows the change touches; if Notion holds every part, "Saved"; else it
//     shows what Notion holds (a fresh read) and says the change is not finished, with Retry. Retry reads again and
//     sends only the parts Notion does not hold. Before the rest is sent, and before "Saved", the parts already in
//     Notion are read once more: one that no longer holds (someone else changed it) stops the change, and the page says
//     so. A row the page creates (a session, an Events line) carries an Action ID and is looked for by it before it is
//     made again, no sooner than a lookup can prove it never landed (LOOK and LAND, below); two sessions met with one
//     Action ID are shown as one. An answer that names no page is no answer, and one that comes after the page stopped
//     waiting is still taken in (answered, below): it names the row, which settles it.
//   - A to-do added in Quick action is a change of its own with one part, the create (its row carries an External
//     key, by which it is looked for the same way). It is shown while it is saved or checked; shown as not finished, it
//     is not on screen (Notion does not hold it) and the message names it, with Retry. One Notion never answered for and
//     no lookup finds may still land, so the page makes it again only when the person, told so, says to (Add again).
//     "Saved" is said once Notion has made the row, and the page holds the row over Notion's lagging lists as it does a
//     session it started.
//   - A newer change of the same to-do waits while its last change is being saved or checked; once that one is shown
//     as not finished, the newer change takes its place (the page says so), worked out from what the screen shows.
// A save cannot be made conditional on what Notion holds, so between the read and the write a narrow window remains,
// and a write that answers late, after the page has read it as missing, can still land.
import { blocked } from '../changes.mjs';
import { at, todayKey } from '../days.mjs';
import { clip } from '../text.mjs';
import { VIA, draftCall, draftNames, listNames, placeOf, profileNames, routeOf, sendCall, sendNames, sentOf } from './send.mjs';
import { answerText, audienceOf, narrower, plainOf, policyOf, readSlack } from './audience.mjs';
import { zoneOf, blockCall, eventOf, acceptsBlock, matchesBlock } from './calendar.mjs';
import { blockOf, childOf, entryAt, entryLine, keyAt, keyLine, updateOf, valuesOf, withLine } from './settings-page.mjs';
import { ROWS_LEFT, STATUS, actionQuery, addTodo, clearWake, editText, dsId, https, inputOf, iso, keyQuery, list, lostLink, mendLinks, databaseIn, fromView, multi, newsInput, pageId, queries, rowQuery, statusOf, textOf, toPage, toWrites, viewIn, viewInput } from './shape.mjs';

const SERVER = 'Notion', EVERY = 5 * 60e3, QUIET = 8e3, RETURN_COOLDOWN = 20e3;
// The connector's call cache, for the window's list reads only (never one row by its id, never a write). A read of
// Notion as it is now runs every call and leaves its answers there (FRESH); the first read of a visit takes the
// answers left by the last one (KEPT), when the connector still has them. The window's edges are days, so the kept
// answers are asked for with the day they were read on (DAY, kept on this device; without it, today).
const WEEK = 7 * 864e5, FRESH = { refresh: true, staleTime: WEEK, gcTime: WEEK }, KEPT = { staleTime: WEEK, gcTime: WEEK };
const DAY = 'today-read-day';
const AUTH = ['needs_reauth', 'approval_required', 'server_not_connected'];
const LIMIT = { write: 20e3, read: 45e3 }; // the longest the page waits for one answer from the connector
// How long after a write that did not answer, or a create that failed, its row is read back: a change to a row shows
// in reads at once, a new row only after a minute or so.
const SETTLE = { update: 30e3 };
// A create whose outcome is unknown is made again only after a lookup that finds nothing proves it never landed. The
// lookup goes through Notion's SQL, the one read that finds a row by its key, and a new row shows there only after a
// minute or so (60 s in the stand-in); a fetch is current at once, but needs the id only the create's answer gives. So:
//   LOOK   a row that has landed shows in a lookup by then: the minute, and half as much again.
//   LAND   the longest a create Notion has not answered is taken to be still on its way. The page stops waiting after
//          LIMIT.write (20 s), but the call goes on: Claude's runtime gives it up only after about 130 s (its reply
//          budget, in the `mcp` capability's types, contract 0.2.110).
// Once Notion has answered (it refused), an empty lookup LOOK after the answer is proof. Without an answer, one LAND +
// LOOK (3 min 40 s) after it was sent is the best there is, and still no proof: a call can wait longer, as for a
// permission. A to-do is then added again only if the person says so; a session or a line, on Retry (two sessions with
// one Action ID are shown as one). AGAIN: how often the page looks until then.
const LOOK = 90e3, LAND = 130e3, AGAIN = 30e3;
// The errors that say a call did not run, or ran and failed. Any other (a lost connection, or the runtime's own time
// limit, comes as `upstream_error`) says nothing of whether the write landed, however soon it comes.
const SAID = ['tool_error', 'needs_reauth', 'approval_required', 'consent_required', 'server_not_connected', 'server_not_found', 'selection_required', 'not_in_manifest', 'blocked_by_policy', 'bad_request'];
const SHOW = 15e3; // how often a cancel waits for a session the page created to show in Notion's reads
const MADE = { check: 3 * 60e3, drop: 15 * 60e3 }; // a row the page created and no read has returned: read it by id; let it go
const MIRROR = 'today-private'; // this device's copy of the private state, so the theme is right before the database answers
// Notion's lists show a property change 15 to 20 s after it (measured on the record): once a row's last edit is older
// than LAG, its list row holds what a fetch holds. A draft's words whose fetched markdown may be formatting are read
// from the list then (wordsIn), and checked again up to CHECKS times while the edit is younger.
const LAG = 30e3, CHECKS = 3;

/** The record over `host`, for the page described by `config`: the page's source (above). Everything it keeps (what
 * it read, what it is saving, the private state) lives in this call. (The body is not indented, so that its history
 * reads as the module it was.) */
export function openRecord(host, config, { directory = {} } = {}) {
// the handoff's shape (publish-page.md): the ids under `notion`; a flat one (private/settings.json) reads the same
const CFG = { ...config, ...(config?.notion || {}) };
const DIRECTORY = directory || {};
let app = null, mcp = null, doc = null, last = null, latest = [];
let queue = Promise.resolve(), pending = 0, lastChange = 0, lastReadAt = 0, returnTimer = 0;
// rev: counts what the page has learned about the record (a write that landed, a row read back); a read that began
// before the last of it is not taken in
let rev = 0;
// started: to-do id → the Sessions page this page created for it; made: page id → a row this page created that
// Notion's read has not returned yet (as SQL would return it), and when
const started = new Map(), made = new Map();
// reported: Action IDs Notion holds on more than one session (a create that landed late, after it was made again)
const reported = new Set();
// held: to-do id → its unit, from the moment it runs until Notion holds it all or a newer change takes its place
const held = new Map();
// the last rows read of each database, kept for a read of it that fails, and when they were read
const good = {}, goodAt = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const local = (() => { try { return JSON.parse(localStorage.getItem(MIRROR) || '{}'); } catch { return {}; } })();
const priv = { theme: local.theme, listW: local.listW, shut: local.shut, range: local.range, navShut: local.navShut, today: local.today, settingsPage: local.settingsPage, seen: {}, since: null, looked: null }; // looked: when the person last took the pup's ball (main.js, fetched)

/* ---------- the connector ---------- */
const late = () => Object.assign(new Error('Notion did not answer in time'), { code: 'timeout', uncertain: true });
/** A call that answers within `ms`, or fails as late (a write that is late may still land). `after(res, e)`: told its
 * answer, or its error, when that comes once the wait is over. */
function bounded(p, ms, after = null) {
  let t, over = false;
  if (after) p.then((res) => over && after(res, null), (e) => over && after(null, e));
  return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => { over = true; no(late()); }, ms); })]).finally(() => clearTimeout(t));
}
// The Notion connector names its tools differently on different accounts: `query-data-sources` and `fetch` on some,
// `notion-query-data-sources` and `notion-fetch` on others (the same goes for every tool). The page's declaration
// names the ones the person's connector has (publish-page.md), so the names the page calls are the ones listTools
// gives for Notion (it lists the declaration before the person is asked, and never asks). Each tool below is called
// by its name as written here, or by the same name with `notion-` added or taken away, whichever is listed; with no
// list (an older runtime, the stand-in, a failed listing), by its name as written. An empty or failed listing (Notion
// not chosen yet, a listing that timed out) is asked again after a while rather than kept. A call refused because its
// name is not declared is tried once by the other spelling, which is kept when it answers: a declaration and a listing
// can disagree, and the person cannot fix that with Allow.
let named = null;
const toolNames = () => (named ??= (async () => {
  let got = new Set();
  try { const r = mcp.listTools ? await bounded(mcp.listTools(SERVER), LIMIT.read) : null; got = new Set((r?.servers || []).filter((s) => s.server === SERVER).flatMap((s) => (s.tools || []).map((t) => t.name))); }
  catch { /* asked again below */ }
  if (!got.size) setTimeout(() => { named = null; }, 30e3);
  return got;
})());
const PREFIX = 'notion-', REFUSED = new Set(['not_in_manifest', 'blocked_by_policy']);
const otherOf = (tool) => (tool.startsWith(PREFIX) ? tool.slice(PREFIX.length) : PREFIX + tool);
const spelt = new Map(); // tool → the spelling that answered after the written one was refused
async function nameOf(tool) {
  if (spelt.has(tool)) return spelt.get(tool);
  const have = await toolNames(), other = otherOf(tool);
  return !have.has(tool) && have.has(other) ? other : tool;
}
let limited = 0, limitTimer = 0; // until when Notion's hourly limit holds, and the one read that follows it
/** When Notion's hourly limit on list reads (plans below Business) opens again, by its own refusal; 0 for any other error. */
function limitOf(e) {
  const said = e?.code === 'tool_error' ? `${e.message} ${JSON.stringify(e.result ?? '')}` : '';
  if (!/usage_limit_reached|Query Data Source (?:usage limit|allowance)/.test(said)) return 0;
  const secs = Number(/retry_after_seconds\D{1,6}(\d+)/.exec(said)?.[1]) || 60 * Number(/resets in about (\d+) minute/.exec(said)?.[1]) || 600;
  return Date.now() + Math.min(secs, 3600) * 1e3;
}
/** Until the limit opens the page reads through the databases' views (throughView) or, where it cannot, asks for
 * nothing by itself; then it reads once. */
function waitOut(until) {
  limited = until; clearTimeout(limitTimer);
  limitTimer = setTimeout(() => { read(last ? 'timer' : 'retry'); }, until - Date.now() + 5e3);
}
/** One call to a Notion tool. A read that failed in a way that may pass is tried once more, after a short wait. A call
 * refused as not declared is tried once by its other spelling (a refused call did nothing, so a write may be too),
 * and a read by that spelling has the same second try. */
async function call(tool, input, opts = {}) {
  // a write answered with the tool's error (isError) did not land as asked: it failed, whatever else it holds
  const wrong = (res) => (opts.write && res?.isError ? Object.assign(new Error(String(res.content?.[0]?.text || 'Notion answered with an error').slice(0, 160)), { code: 'tool_error' }) : null);
  const res = await ask(tool, input, { ...opts, after: opts.after && ((res, e) => opts.after(res, e || wrong(res))) })
    .catch((e) => { const until = limitOf(e); if (until) waitOut(until); throw e; });
  const e = wrong(res); if (e) throw e;
  return res;
}
async function ask(tool, input, { write = false, cache = false, after = null } = {}) {
  let name = await nameOf(tool);
  const once = () => bounded(mcp.callTool(SERVER, name, input, { cache }), write ? LIMIT.write : LIMIT.read, after);
  const again = async (e) => {
    if (write || !e?.retryable) throw e;
    await sleep(Math.min(e.retryAfterMs || 0, 10e3) + 400 + Math.random() * 600);
    return once();
  };
  try { return await once(); }
  catch (e) {
    if (REFUSED.has(e?.code) && !spelt.has(tool)) {
      name = otherOf(name);
      try { const r = await once().catch(again); spelt.set(tool, name); return r; }
      catch (e2) { throw REFUSED.has(e2?.code) ? e : e2; }
    }
    return again(e);
  }
}
const payloadOf = (res) => { const p = res?.payload ?? res; if (typeof p === 'string') { try { return JSON.parse(p) || {}; } catch { return {}; } } return p || {}; };
/** Every row a query keeps: fifty at a time, each page the rows after the last url of the one before, until a page
 * holds as many as its rows say were left (ROWS_LEFT; without that count, until one is empty). A row met twice is kept once; a page that does not move on stops the read as failed, never short. `cache`:
 * how the connector's call cache is used (FRESH or KEPT; none for a read of one row). `head`: the answer to the first
 * page, when it was already asked. `note` counts the calls, and those answered from the cache, with the oldest's time. */
async function readAll(q, opts = {}) {
  if (Date.now() < limited) { const rows = await throughView(q, opts.note); if (rows) return rows; }
  try { return await bySql(q, opts); } catch (e) {
    const rows = limitOf(e) ? await throughView(q, opts.note) : null;
    if (rows) return rows; throw e;
  }
}
/** A query's rows while Notion's hourly limit holds, through its database's own view (shape.mjs, viewIn); null when
 * that has no view holding every row, or it cannot be read: the limit is then said. Queries of one database share a read. */
const VIEW_PAGES = 30, views = new Map(), viewed = new Map();
async function throughView(q, note) {
  if (!viewed.has(q.ds)) viewed.set(q.ds, viewRows(q.ds, note).finally(() => setTimeout(() => viewed.delete(q.ds), 5e3)));
  // a view does not say when a row was made: a list read before does
  try { return (await viewed.get(q.ds))?.filter(q.test).map((r) => ({ ...r, createdTime: listed[q.key]?.get(pageId(r.url))?.createdTime })) ?? null; } catch (e) { console.warn('Today: not read through its view', q.key, e?.code); return null; }
}
async function viewRows(ds, note) {
  if (!views.has(ds)) {
    views.hub ??= pageText(hubOf()).catch((e) => { views.hub = null; throw e; });
    const db = databaseIn(await views.hub, ds);
    views.set(ds, db ? viewIn(await pageText(db), ds) : null);
  }
  const view = views.get(ds), rows = new Map(); if (!view) return null;
  for (let i = 0, cursor = null; i < VIEW_PAGES; i++) {
    if (note) note.calls++;
    const p = payloadOf(await call('query-data-sources', viewInput(view, cursor), { cache: FRESH }));
    if (!Array.isArray(p.results)) throw Object.assign(new Error('Notion\'s view gave no rows'), { code: 'tool_error' });
    for (const r of p.results) rows.set(pageId(r.url), fromView(r));
    if (!p.next_cursor) return [...rows.values()];
    cursor = p.next_cursor;
  }
  return null;
}
async function bySql(q, { cache = false, head = null, note = null } = {}) {
  const rows = [], ids = new Set();
  let after = '';
  for (let i = 0; i < 200; i++) {
    const res = i === 0 && head ? head : await call('query-data-sources', inputOf(q, after), { cache });
    if (note) { note.calls++; const at = res?.cache?.storedAt; if (at) { note.kept++; note.oldest = Math.min(note.oldest ?? at, at); } }
    const got = payloadOf(res).results || [];
    if (!got.length) return rows;
    const left = Number(got[0][ROWS_LEFT]);
    for (const r of got) { delete r[ROWS_LEFT]; const id = pageId(r.url); if (id && !ids.has(id)) { ids.add(id); rows.push(r); } }
    if (left === got.length) return rows;
    const next = String(got[got.length - 1].url || '');
    if (!(next > after)) throw Object.assign(new Error('Notion\'s read did not move on'), { code: 'tool_error' });
    after = next;
  }
  throw Object.assign(new Error('More rows than the page reads'), { code: 'response_too_large' });
}
/** A connector failure, in words, with the one thing that fixes it. `scene` names the pup's picture for it: at a
 * closed door when the way in is what is missing (the page's puzzled pup is for everything else). `reading`: it was a
 * read that failed, not a change. */
function trouble(e, reading = false) {
  const code = e?.code || 'upstream_error';
  if (code === 'needs_reauth') return { scene: 'door', title: 'Reconnect Notion', text: 'Your Notion connection has lapsed. Reconnect it in claude.ai, Settings, Connectors, then try again.', action: 'Try again' };
  if (code === 'server_not_connected' || code === 'server_not_found') return { scene: 'door', title: 'Add Notion to Claude', text: 'This page reads your to-dos through the Notion connector. Add it in claude.ai, Settings, Connectors, then try again.', action: 'Try again' };
  if (code === 'selection_required') return { scene: 'door', title: 'Choose your Notion', text: 'You have more than one Notion connected. Choose the one with your Today record when claude.ai asks.', action: 'Try again' };
  if (['approval_required', 'not_in_manifest', 'consent_required', 'not_granted'].includes(code)) return { scene: 'door', title: 'Allow Notion for this page', text: 'The page needs your permission to read and update your Today record in Notion.', action: 'Allow Notion' };
  if (code === 'blocked_by_policy') return { scene: 'door', title: 'Notion is not allowed for this page yet', text: 'Start a new Claude session, open this page again and choose Allow when Claude asks about Notion. If nothing asks: in Claude, Settings, Connectors, Notion, switch its read tools off and on again, then open the page in a new session.', action: 'Try again' };
  if (code === 'held_export') return { scene: 'door', title: 'Notion is not available here', text: e.message || 'Connectors cannot run on this page for you.' };
  if (code === 'capability_disabled' || code === 'capability_removed') return { scene: 'door', title: 'Open this page on claude.ai', text: 'It reads your to-dos through your Notion connector, which only works inside Claude.' };
  if (code === 'response_too_large') return { title: 'Notion sent too much at once', text: 'A part of your record is larger than this page can take in one read.', action: 'Try again' };
  if (code === 'timeout') return { title: 'Notion did not answer in time', text: 'It may be a moment. Your changes on the page were not affected.', action: 'Try again' };
  const until = limitOf(e);
  if (until) return { title: 'Notion’s hourly limit is reached', text: `Fetch reads your to-dos again at ${clock(until)}.`, action: 'Try again' };
  if (code === 'tool_error') { console.warn('Today: Notion answered with an error', e?.message); return { title: reading ? 'Notion could not read your to-dos' : 'Notion didn’t take the change', text: 'Try again.', action: 'Try again' }; }
  return { title: 'Could not reach Notion', text: 'It may be a moment. Your changes on the page were not affected.', action: 'Try again' };
}

/* ---------- reading ---------- */
const PART = { prepared: 'drafts', sessions: 'agent sessions', events: 'activity', runs: 'last run', meetings: 'meetings', past: 'older finished work' };
const clock = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
/** Rows this page created and Notion's read does not have yet, added to what was read; the read's own once it has
 * them. One the read still lacks after a few minutes is read by its id: shown as Notion has it if it is still inside
 * the window (`q`), else let go; one Notion answers it cannot find is let go after a quarter of an hour. A lookup that
 * fails says nothing: the row is kept, and looked up again next time. */
async function withMade(q, rows) {
  const ids = new Set(rows.map((r) => pageId(r.url))), out = [...rows];
  for (const [id, m] of [...made]) {
    if (m.key !== q.key) continue;
    if (ids.has(id)) { made.delete(id); continue; }
    const age = Date.now() - m.at;
    if (age >= MADE.check) {
      let found = null, answered = false;
      try { found = (await readAll(rowQuery(q.ds, id)))[0] || null; answered = true; } catch { /* read it again next time */ }
      if (found) { made.delete(id); if (q.test(found)) out.push(found); continue; }
      if (answered && age >= MADE.drop) { made.delete(id); continue; }
    }
    out.push(structuredClone(m.row));
  }
  return out;
}
/** Sessions that share an Action ID (one start, made twice): the first is kept. Returns the Action IDs met twice. */
function once(raw) {
  const seen = new Set(), twice = [];
  raw.sessions = raw.sessions.filter((r) => { const k = r['Action ID']; if (!k) return true; if (seen.has(k)) { twice.push(k); return false; } seen.add(k); return true; });
  return twice;
}
/* ---------- what the page knows, held over Notion's lagging lists ---------- */
// The lists come from Notion's SQL, which lags behind the record: a property change shows in it after a few seconds to
// about 20 (measured 7 and 8 Dec), a new row after a few seconds to a minute (a fetch of one page by id is current at once). So what the page knows of a
// row beyond its lists (a write it confirmed, or a row it fetched to decide a write) is held: for each such row, the
// versions of it the page has known, oldest first, compared over the properties it wrote or found changed. A list
// read that returns the row as one of the older versions is behind, and the newest is shown in its place. One that
// returns the newest lets the row go; so does one that returns none of them (someone else has changed the row since,
// and Notion is the truth). The release is tied to that agreement, never to a timer, with one exception: a read that
// cannot tell the newest from an older version (an Undo then a Redo writes the same values twice; a draft put back to
// Ready carries no time) shows the same values either way, so the row stays held, and is let go by such a read only
// once it comes long after the last write. A row deleted is a version too (null): a list that still returns it is
// behind.
const SURE = 2 * 60e3;
const pins = new Map(); // page id → { key: the list it is read in, keys: Set of properties, versions: [row | null], at }
const listed = {}; // the last fresh list read of each database: page id → the row as Notion's SQL returned it
const UNCOMPARED = /^date:.*:is_datetime$|^Person-locked fields$/; // another writer's lock is no conflict
/** What the screen shows of a row the page fetched but did not write, and the time stamp a write of it moves. */
const SHOWN = { todos: ['Title', 'Calendar block ID', 'Calendar block URL', 'Status', 'date:Done at:start', 'date:Snooze until:start', 'Waiting on', 'date:Do on:start', 'date:Plan start:start', 'date:Plan end:start', 'Plan set by'], prepared: ['State'], sessions: ['State'] };
const STAMP = { todos: 'date:Last updated:start', sessions: 'date:Updated at:start' };
/** A property as a list and a fetch both give it: empty as '', a time to the minute (Notion keeps no seconds). */
function norm(k, v) {
  if (v == null || v === '') return '';
  if (/^date:.*:start$/.test(k)) { const t = String(v); if (t.length <= 10) return t; const m = minute(t); return Number.isFinite(m) ? m : t; }
  return Array.isArray(v) ? JSON.stringify(v) : String(v);
}
const alike = (keys, a, b) => (a === null || b === null ? a === b : [...keys].every((k) => norm(k, a[k]) === norm(k, b[k])));
/** The page knows the row `id` (in the list `key`) as `after` (null: gone from Notion), and, just before, as `before`
 * (undefined: not known). Without a version it knew before, nothing is held: a list could not be told behind. */
function pinRow(key, id, before, after, keys) {
  let p = pins.get(id);
  if (!p) { if (before === undefined) return; pins.set(id, (p = { key, keys: new Set(), versions: [] })); }
  for (const k of keys) if (!UNCOMPARED.test(k)) p.keys.add(k);
  const last = () => p.versions[p.versions.length - 1];
  if (before !== undefined && (!p.versions.length || !alike(p.keys, last(), before))) p.versions.push(before);
  if (!p.versions.length || !alike(p.keys, last(), after)) p.versions.push(after); else p.versions[p.versions.length - 1] = after;
  p.at = Date.now();
}
/** A row the page fetched to decide a write, and did not write: shown as fetched until a list agrees. */
function learn(key, id, row) {
  if (!key || !id) return;
  const before = listed[key]?.get(id), now = row ? asRow(id, row) : null;
  let keys = [...SHOWN[key], ...(STAMP[key] ? [STAMP[key]] : [])];
  // a fetch gives the title as Notion's markdown, a list as plain words: held as words, or not held when they are unclear
  if (now && 'Title' in now) { const t = textOf(now.Title); if (t == null) keys = keys.filter((k) => k !== 'Title'); else now.Title = t; }
  if (before && now && alike(keys, before, now)) return;
  pinRow(key, id, before, now, keys); rev++;
}
/** One list read, with what the page knows held over it. `fresh`: it was read just now (not the rows kept from an
 * earlier read when this one failed), so it may let rows go: returned, to be let go once the read is taken in. */
function hold(q, rows, fresh) {
  const out = [], ids = new Set(), agreed = [];
  const verdict = (p, matches) => {
    const n = p.versions.length - 1, now = matches(p.versions[n]), before = p.versions.slice(0, n).some(matches);
    return now ? (before && Date.now() - p.at < SURE ? 'unsure' : 'agrees') : before ? 'behind' : 'moved';
  };
  const newest = (p) => p.versions[p.versions.length - 1];
  for (const r of rows) {
    const id = pageId(r.url), p = pins.get(id); ids.add(id);
    if (!p || p.key !== q.key) { out.push(r); continue; }
    const v = verdict(p, (x) => x !== null && alike(p.keys, x, r));
    if (v === 'behind') {
      const now = newest(p); if (!now) continue; // deleted: a list that returns it is behind
      const row = { ...r }; for (const k of p.keys) row[k] = now[k] ?? null;
      if (q.test(row)) out.push(row); continue;
    }
    out.push(r); if (v !== 'unsure') agreed.push([id, p, p.versions.length]);
  }
  for (const [id, p] of pins) {
    if (p.key !== q.key || ids.has(id) || made.has(id)) continue; // a row the page created: withMade has it
    const v = verdict(p, (x) => x === null || !q.test(x));
    if (v === 'behind') { const now = newest(p); if (now && q.test(now)) out.push(structuredClone(now)); continue; }
    if (v !== 'unsure') agreed.push([id, p, p.versions.length]);
  }
  return { rows: out, agreed: fresh ? agreed : [] };
}

/* ---------- links Notion turned into mentions ---------- */
// SQL can show the same label after the owner changes a mention's target. Fetch again checks
// the row directly. Automatic reads reuse complete repairs until the row changes or an hour passes.
const mended = new Map(), MEND_MAX = 20;
async function mendRows(rows, refresh) {
  const out = [...rows], pending = [];
  for (const [i, r] of rows.entries()) {
    const id = pageId(r.url);
    if (!lostLink(r)) { mended.delete(id); continue; }
    const key = JSON.stringify([r.Links, r['Related work'], r['date:Last updated:start']]);
    const have = mended.get(id);
    if (have?.key === key && have.fix) {
      out[i] = { ...r, ...have.fix };
      if (!refresh && Date.now() - have.at < HOUR) continue;
    }
    pending.push({ i, r, id, key, at: have?.at ?? 0 });
  }
  // Oldest attempts first, so repeated misses do not starve links beyond the per-read budget.
  pending.sort((a, b) => a.at - b.at);
  await Promise.all(pending.slice(0, MEND_MAX).map(async ({ i, r, id, key }) => {
    out[i] = r; // a failed lookup must not keep an old destination
    mended.set(id, { key, at: Date.now() });
    try {
      const props = fetched(await call('fetch', { id })); if (!props) return;
      const m = mendLinks(r, props);
      out[i] = m;
      if (!lostLink(m)) mended.set(id, { key, at: Date.now(), fix: { Links: m.Links, 'Related work': m['Related work'] } });
    } catch { /* retry on the next read */ }
  }));
  return out;
}

let areasRead = new Set(); // the areas the to-do rows of the last read hold (tidyAreas), those under another and closed weeks ago too
let reading = null, readFailed = false, saidFailed = false, keptTried = false, privateRead = null;
// The to-dos done before the window (`past`) change little: read on the first read, on a new day, on Fetch again, and
// otherwise once an hour; between, the rows of the last read stand.
const HOUR = 36e5; let pastAt = 0, pastOn = '';
// A read nobody asked for (the timer, a return to the tab) first asks whether Events holds a row the page has not met
// (met: the rows seen there, and those it wrote): every change by the automation or by a copy of the page writes one.
// What writes none is read all the same: every list after WHOLE, the lists a person edits in Notion on a return, the
// sessions while one is open.
// (with the timer's five minutes: within half an hour)
const WHOLE = 25 * 60e3, BY_HAND = ['todos', 'prepared', 'sessions'], met = new Set(); let wholeAt = 0, wholeOn = '', lastEvent = 0, asked = [];
async function anyNews() {
  let res; try { res = await call('query-data-sources', newsInput(CFG.eventsDsId)); } catch (e) { if (limitOf(e) || AUTH.includes(e?.code)) throw e; return true; } // not answered: every list is read
  asked = payloadOf(res).results || []; // met once a whole read is taken in
  // older than the newest row of that read, by Notion's clock: no news, but for one that showed in SQL a minute late
  return asked.some((r) => !met.has(pageId(r.url)) && !(Date.parse(iso(r.createdTime)) < lastEvent - 2 * 60e3));
}
/** The lists a read asks for: null for all of them. */
async function listsFor(why) {
  if (!['timer', 'return'].includes(why) || !last || last.kept || readFailed || !CFG.eventsDsId || wholeOn !== todayKey() || Date.now() - wholeAt >= WHOLE || Date.now() < limited) return null;
  try { if (await anyNews()) return null; } catch (e) { if (limitOf(e)) return null; throw e; }
  return why === 'return' ? BY_HAND : last.items.some((t) => (t.runs || []).some((x) => !['finished', 'failed'].includes(x.state))) ? ['sessions'] : [];
}
const keptDay = () => { try { const d = localStorage.getItem(DAY); return /^\d{4}-\d\d-\d\d$/.test(d || '') ? d : null; } catch { return null; } };
/** What is read beside the record, and costs none of Notion's hourly list calls. */
const beside = () => { readSettings(); if (choiceAt) refreshChoice(); };
function read(why) {
  if (!mcp) return null;
  reading ??= (async () => {
    try {
      let only = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        await queue; // the saves before this read land first
        const began = Date.now(), known = rev;
        let qs = queries(CFG, todayKey()), cache = FRESH, head = null, stale = false;
        if (!attempt) only = await listsFor(why); // none of them, with nothing new: the page is drawn from the rows it has, its times as of now
        if (!last) {
          // The first call alone: it is the one that asks the person to allow Notion. On the first read of a visit it asks
          // for the answer the connector kept from the last one: kept, the page opens on that copy and reads again.
          const day = keptTried ? null : keptDay() || todayKey(); keptTried = true;
          const kq = day ? queries(CFG, day) : qs;
          head = await call('query-data-sources', inputOf(kq[0], ''), { cache: day ? KEPT : FRESH }).catch((e) => { if (limitOf(e)) return null; throw e; }); // readAll goes on from there
          if (day && head?.cache?.storedAt) { qs = kq; cache = KEPT; stale = true; }
          else if (day && day !== todayKey()) head = null; // read just now, for another day's window: not used
        }
        const raw = {}, missed = [], notes = qs.map((q) => ({ key: q.key, calls: 0, kept: 0, oldest: null, ms: 0 }));
        const kept = (q) => !!only && !only.includes(q.key) && !!good[q.key]; // not asked for this time: its last rows stand
        const have = !stale && why !== 'refresh' && !!good.past && pastOn === todayKey() && Date.now() - pastAt < HOUR;
        await Promise.all(qs.map(async (q, i) => {
          if ((q.key === 'past' && have) || kept(q)) { raw[q.key] = good[q.key]; return; }
          try { raw[q.key] = q.ds ? await readAll(q, { cache, note: notes[i], head: i ? null : head }) : []; }
          catch (e) { if (!i || AUTH.includes(e?.code)) throw e; raw[q.key] = good[q.key] || []; missed.push(q.key); }
          notes[i].ms = Date.now() - began;
        }));
        // the calls made, those the connector answered from what it kept (and the oldest of them), and the list that took longest
        const stamps = notes.map((n) => n.oldest).filter(Boolean), slow = [...notes].sort((a, b) => b.ms - a.ms)[0];
        const note = { calls: notes.reduce((a, n) => a + n.calls, 0), kept: notes.reduce((a, n) => a + n.kept, 0), oldest: stamps.length ? Math.min(...stamps) : null };
        // when the rows were read: just now, or, for the last visit's copy, when the oldest of its answers was
        const readAt = new Date(stale && note.oldest ? note.oldest : Date.now()).toISOString(), standing = qs.filter((q) => q.key !== 'past' && kept(q)).map((q) => goodAt[q.key]).sort();
        for (const q of qs) if (!missed.includes(q.key) && !(q.key === 'past' && have) && !kept(q)) { good[q.key] = raw[q.key]; goodAt[q.key] = readAt; }
        const events = [...(raw.events || []), ...(raw.runs || [])]; // as read, for what is news after it
        if (!stale && !only && !have && !missed.includes('past')) { pastAt = Date.now(); pastOn = todayKey(); }
        await privateRead; // what the person has opened and folded, before the rows become the page's data
        // what the page knows beyond the lists (a save they do not show yet) is held over them
        const agreed = [], lists = {};
        for (const q of qs) {
          if (!raw[q.key]) continue;
          // the last visit's copy is no fresh list: it lets nothing the page knows go, and is not what a change is compared with
          const fresh = !stale && !missed.includes(q.key) && !kept(q);
          if (fresh) lists[q.key] = new Map(raw[q.key].map((r) => [pageId(r.url), r]));
          const h = hold(q, raw[q.key], fresh); raw[q.key] = h.rows; agreed.push(...h.agreed);
        }
        raw.sessions = await withMade(qs.find((q) => q.key === 'sessions'), raw.sessions || []);
        raw.todos = await withMade(qs.find((q) => q.key === 'todos'), raw.todos || []); // to-dos added in Quick action
        if (raw.todos) raw.todos = await mendRows(raw.todos, why === 'refresh');
        const twice = once(raw);
        const data = toPage(raw, { person: CFG.personName, directory: DIRECTORY, readAt: standing[0] || readAt, seen: priv.seen, since: priv.since });
        data.took = { ms: Date.now() - began, calls: note.calls, slow: PART[slow.key] || 'to-dos', slowCalls: slow.calls };
        if (stale) data.kept = 'updating'; // main.js says so in the footer, until the read that follows lands
        if (last) { const until = Date.now() + 60e3; while ((pending || Date.now() - lastChange < QUIET) && Date.now() < until) await sleep(1000); }
        // the person changed something while it ran, or the page learned something newer about a row: read again
        if (lastChange > began || pending || rev !== known) continue;
        // a to-do whose change is still being saved or checked stays as the page has it; one shown as not finished,
        // and every other, as Notion has it
        // (a to-do being added is shown as the page holds it, under the id Notion gave it once it has one)
        const units = [...held.values()].filter((u) => u.phase !== 'open'), moving = units.map((u) => u.id || u.todo);
        if (moving.length) {
          const mine = new Map(latest.map((t) => [t.id, t]));
          data.items = [...data.items.filter((t) => !moving.includes(t.id)), ...units.map((u) => mine.get(u.id || u.todo) || (u.fresh ? u.item : null)).filter(Boolean)];
        }
        Object.assign(listed, lists);
        for (const [id, p, n] of agreed) if (pins.get(id) === p && p.versions.length === n) pins.delete(id); // the lists agree
        readFailed = !stale && missed.length > 0;
        if (!stale && !only) {
          wholeAt = began; wholeOn = todayKey(); lastEvent = Math.max(0, ...events.map((r) => Date.parse(iso(r.createdTime)) || 0));
          for (const r of [...events, ...asked]) met.add(pageId(r.url));
        }
        if (!stale) lastReadAt = Date.now();
        if (!stale) areasRead = new Set([...(raw.todos || []), ...(raw.past || [])].map((r) => r.Area).filter(Boolean));
        last = data; latest = data.items; if (!stale) reconcileCalendar(raw.todos); app.adopt(data); // the page redraws when the person is not typing or choosing
        window.dispatchEvent(new CustomEvent('fetch:adopted', { detail: data }));
        const news = twice.filter((k) => !reported.has(k)); news.forEach((k) => reported.add(k));
        if (news.length) app.status({ kind: 'error', title: `Notion holds two agent sessions for ${news.length === 1 ? 'one start' : `${news.length} starts`} of yours. The page shows one; the other can be removed in Notion.` });
        // a read that failed said so in a toast that stays: a whole read now takes its place with a passing "up to date"
        if (saidFailed && !stale && !missed.length) { saidFailed = false; app.status({ kind: 'ok', id: 'read', title: 'Notion answered again. Up to date.' }); }
        if (missed.length && !stale) {
          const kept = missed.filter((k) => good[k]), lost = missed.filter((k) => !good[k]), names = (ks) => ks.map((k) => PART[k] || k).join(' and ');
          saidFailed = true;
          app.status({ kind: 'error', id: 'read', retry: () => { read('refresh'); }, title: [kept.length ? `Your ${names(kept)} could not be read from Notion just now. Showing them as read at ${clock(goodAt[kept[0]])}.` : '', lost.length ? `Your ${names(lost)} could not be read from Notion. The rest is up to date.` : ''].filter(Boolean).join(' ') });
        }
        console.info(`Today: ${stale ? 'showing the last visit' : 'read Notion'} (${why}) in ${Date.now() - began} ms, ${note.calls} calls${note.kept ? ` (${note.kept} kept)` : ''}: ${raw.todos.length} to-dos, ${raw.past?.length ?? 0} done before, ${raw.events?.length ?? 0} events, ${raw.meetings?.length ?? 0} meetings. By list: ${notes.map((n) => `${n.key} ${n.calls} in ${n.ms} ms`).join(', ')}.`);
        if (stale) { attempt--; continue; } // now Notion as it is
        if (['open', 'refresh', 'retry', 'timer', 'return'].includes(why)) beside(); else tidyAreas(); // beside the record, after it
        try { localStorage.setItem(DAY, todayKey()); } catch { /* this device keeps nothing: the next visit asks with its own day */ }
        return;
      }
    } catch (e) {
      readFailed = true;
      const t = trouble(e, true);
      // the last visit's copy, and Notion's door is closed (not connected, not allowed): the copy is taken down
      if (last?.kept && t.scene === 'door') { last = null; latest = []; lastReadAt = 0; app.drop({ kind: 'error', ...t }); }
      else if (!last) app.status({ kind: 'error', ...t });
      else {
        const turned = last.kept === 'updating'; // the copy stays, now with the time it is from
        if (turned) last.kept = 'old';
        if (why !== 'timer' || turned) { app.status({ kind: 'error', id: 'read', title: `${t.title}. Showing what was read before.`, retry: () => { read('refresh'); } }); saidFailed = true; }
        else app.asOf(); // a failed background read offers Try again without interrupting work
      }
      console.warn('Today: read failed', e?.code, e?.message);
      if (last && SET.state === 'reading') readSettings(); // a page read by its id: Notion may still give it (OPEN.md #18)
    } finally { reading = null; }
  })();
  return reading;
}

/* ---------- saving ---------- */
const ctx = () => ({
  person: CFG.personName, nowIso: new Date().toISOString(), uid: () => crypto.randomUUID(),
  ds: { todos: dsId(CFG.todosDsId), prepared: dsId(CFG.preparedDsId), events: dsId(CFG.eventsDsId), sessions: dsId(CFG.sessionsDsId) },
  session: (id) => started.get(id),
});
/** Every Notion id in a value, in order. */
const idsIn = (v) => [...String(JSON.stringify(v) ?? '').matchAll(/(?<![0-9a-f])(?:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-f]{32})(?![0-9a-f])/gi)].map((m) => pageId(m[0]));
/** The id of the row the connector just created from `input`: the page its answer gives (`pages`, or the page itself),
 * by that page's own `id` or `url`. Null: the answer gives no page, or one the page itself sent (the data source, a
 * to-do it is for), so it proves nothing. No other id in an answer is read: a request or a parent has one too. */
function createdId(res, input) {
  let p = payloadOf(res);
  if (res?.payload == null && typeof res?.content?.[0]?.text === 'string') { try { p = JSON.parse(res.content[0].text) || {}; } catch { p = {}; } }
  const pages = Array.isArray(p.pages) ? p.pages : [p.page ?? (p.object === 'page' ? p : null)];
  if (pages.length !== 1) return null;
  const [made] = pages; if (made?.object && made.object !== 'page') return null;
  // an address ends in the page's id; a view or a block it names is after the ? or the #
  const end = /([0-9a-f]{32}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i.exec(String(made?.url || '').split(/[?#]/)[0])?.[1];
  const id = pageId(made?.id) || pageId(end);
  return id && !idsIn(input).includes(id) ? id : null;
}
/** A row as Notion's SQL returns it, from the properties a write sent: relations and multi-selects are JSON text. */
const asRow = (id, props) => ({ url: `https://www.notion.so/${id}`, ...Object.fromEntries(Object.entries(props).map(([k, v]) => [k, Array.isArray(v) ? JSON.stringify(v) : v])) });
/** A write to a row the page created (and Notion's read does not return yet) landed: the kept copy follows it. */
function know(page, props) {
  const id = pageId(page), row = asRow(id, props); delete row.url;
  if (made.has(id)) Object.assign(made.get(id).row, row);
}
/** Whether a row read back holds what a write sent. Its time stamps (Last updated, Updated at) are anyone's to move;
 * a time is compared to the minute (Notion keeps no seconds: 03:15:11 is read back as 03:15); the locks it sent must
 * all be there, beside any another writer added. */
const minute = (v) => Math.floor(Date.parse(iso(v) || '') / 60e3);
function holds(row, props) {
  return Object.entries(props).every(([k, v]) => {
    if (/^date:.*:is_datetime$/.test(k) || /^date:(Last updated|Updated at):start$/.test(k)) return true;
    const r = row[k];
    if (/^date:.*:start$/.test(k)) return (v == null || v === '') ? (r == null || r === '') : minute(r) === minute(v) || String(r) === String(v);
    if (k === 'Person-locked fields') { const have = list(r); return list(v).every((x) => have.includes(x)); }
    if (k === 'Title') return (textOf(r) ?? String(r).replace(/\\(.)/g, '$1')) === v; // the fetch gives it as markdown
    return String(r ?? '') === String(v ?? '');
  });
}
/** Whether a row is still as a write to it expects (shape.mjs, `need`): a value, or empty for null. */
const meets = (row, need) => Object.entries(need).every(([k, v]) => (v == null ? row[k] == null || row[k] === '' : String(row[k] ?? '') === String(v)));
const isCreate = (op) => op.tool === 'notion-create-pages';
const aidOf = (op) => op.input.pages[0].properties['Action ID'];
/** The read that finds the row a create made: by its Action ID, or (a to-do added in Quick action) its External key. */
const lookupOf = (op) => (op.find ? keyQuery(op.input.parent.data_source_id, op.find) : actionQuery(op.input.parent.data_source_id, aidOf(op)));
const closedOf = (status) => status === STATUS.done || status === STATUS.gone;
/** One row as Notion holds it now, by its id: the connector's fetch, which sees a change at once (its SQL lags behind
 * a property change by some seconds, and a new row by a minute or so), with the row's properties keyed as SQL keys
 * them (a multi-select or relation as an array, an empty value left out). Null: Notion has no such page. A read that
 * fails throws: nothing is decided from it. */
function fetched(res) {
  let p = payloadOf(res);
  if (typeof p?.text !== 'string' && typeof res?.content?.[0]?.text === 'string') { try { p = JSON.parse(res.content[0].text); } catch { p = { text: res.content[0].text }; } }
  const text = String(p?.text ?? ''), m = /<properties>\s*([\s\S]*?)\s*<\/properties>/.exec(text);
  if (!m) throw Object.assign(new Error('Notion\'s answer held no properties'), { code: 'tool_error' });
  // a page in Notion's trash is still answered, marked <page … deleted>: it is gone from the record
  if (/<page\b[^>]*\sdeleted[\s>]/.test(text)) return null;
  const row = JSON.parse(m[1]), at = p?.page_last_edited_at ?? p?.metadata?.last_edited_time ?? p?.last_edited_time ?? /<page\b[^>]*\slast[-_]edited[-_]time="([^"]+)"/.exec(text)?.[1];
  if (typeof at === 'string') row[EDITED] = at;
  return row;
}
const EDITED = Symbol('last edited'); // on a fetched row: when Notion says the page was last edited, when it says
/** When a fetched row may have been last edited, at the latest: Notion's time, a whole minute (as its API gives it)
 * counted to its end; null when the fetch gave none. */
function editedOf(r) {
  const v = r?.[EDITED], t = Date.parse(v ?? '');
  if (!Number.isFinite(t)) return null;
  return t % 60e3 === 0 ? t + 60e3 : t;
}
// a row's markdown the page could not read back, by row and property, and when it first fetched it: for a fetch that
// gives no last edited time, the edit is taken to be that recent
const firstSeen = new Map();
/** The words of text property `key` of row `id` (in data source `ds`), just fetched as `r`: { text }, read back from the
 * fetch's markdown (shape.mjs, textOf). Markdown that may be formatting ($ ~ _ * [ ] ` left bare) is never guessed at:
 * once the row's last edit is older than LAG, the list's plain words for it are the truth ({ text }); until then
 * { wait: ms }; { unread } when the list cannot be read. A list row's own times lag with it, so only the fetch's, or
 * when the page first fetched this markdown, say how recent the edit is. */
async function wordsIn(id, r, key, ds) {
  const t = textOf(r?.[key]);
  if (t != null) return { text: t };
  const md = String(r[key]), k = `${id}|${key}`;
  let at = editedOf(r);
  if (at == null) { if (firstSeen.get(k)?.md !== md) firstSeen.set(k, { md, at: Date.now() }); at = firstSeen.get(k).at; }
  const age = Date.now() - at;
  if (age < LAG) return { wait: LAG - age };
  let row; try { row = (await readAll(rowQuery(ds, id)))[0]; } catch { return { unread: true }; }
  if (!row) return { wait: LAG }; // a new row the lists do not return yet
  return { text: row[key] == null ? '' : String(row[key]) };
}
const missing = (e) => e?.code === 'object_not_found' || /object_not_found|could not find page/i.test(String(e?.message || ''));
async function readRow(id) {
  const want = pageId(id);
  let row;
  try { row = fetched(await call('fetch', { id: want })); } catch (e) { if (missing(e)) return null; throw e; }
  return row && { ...row, url: row.url || `https://www.notion.so/${want}` };
}
const rowOf = (p) => readRow(p.op.input.page_id);

function enqueue(job) {
  pending++;
  queue = queue.then(job).catch((e) => console.warn('Today: save step failed', e?.code || e)).finally(() => { pending--; });
  return queue;
}
const say = (u) => `save:${u.todo}`;
/** A part's write as it is sent now, built from its row as Notion holds it: the to-do's locks are the ones it holds
 * now, with this change's added; a snooze keeps the state the to-do holds now (not the one the screen had); a Wake
 * reason is cleared only while it is still the one this change saw (a newer one stays). */
function build(p, row) {
  if (!p.op.main) return p.op.input;
  const props = { ...p.op.input.properties };
  if (props['Person-locked fields']) props['Person-locked fields'] = multi([...list(row['Person-locked fields']), ...(p.op.locks || [])]);
  if (props['State before snooze'] != null && !('Status' in props) && row.Status) props['State before snooze'] = row.Status;
  if ('Wake reason' in props && props['Wake reason'] == null && String(row['Wake reason'] ?? '') !== String(p.op.wake ?? '')) delete props['Wake reason'];
  return { ...p.op.input, properties: props };
}
/** Two texts of a draft or brief are the same words: exactly, but for how a line ends (\r\n or \n). */
const same = (a, b) => String(a ?? '').replace(/\r\n?/g, '\n') === String(b ?? '').replace(/\r\n?/g, '\n');
/** The list a row the change writes is read in. */
const listOf = (op) => (op.main ? 'todos' : Object.entries(ctx().ds).find(([k, v]) => v === op.ds && k !== 'todos')?.[0]);
/** A session this change created, read by its id when the change ran into trouble: one deleted, or failed, elsewhere
 * is not made again and the change goes no further. One that moved on through a runner's progress is fine. */
async function runGone(u, p) {
  if (!p.op.key?.startsWith('session:') || !p.id) return null;
  const r = await readRow(p.id);
  const why = !r ? 'removed' : /^failed$/i.test(r.State || '') ? 'marked Failed' : null;
  if (!why) return null;
  made.delete(p.id); if (started.get(u.todo) === p.id) started.delete(u.todo);
  learn('sessions', p.id, r);
  return why;
}
const gone = (u, why) => end(u, `The agent session this change started was ${why} in Notion, so the rest was not sent. Showing what Notion holds.`);

/** One to-do's change. Each row is read just before it is written, and the write is decided from that read: the
 * to-do first (gone, or closed or reopened elsewhere: nothing is sent), then each part in order. A part that failed is
 * never sent again until a read has said what Notion holds; a part whose read fails is not sent (not finished, Retry);
 * after trouble, the parts already in Notion are read again and must still hold before the rest is sent. */
async function drive(u) {
  u.phase = 'running';
  let row;
  const main = u.parts.find((p) => p.op.main);
  // a to-do being added has no row to read first: its one part is the create
  if (!u.fresh) {
    try { row = await readRow(u.todo); } catch (e) { return unknown(u, null, e); }
    if (!row) return moot(u, 'deleted', null);
    if (main?.state !== 'done' && main?.op.input.properties?.['Calendar block ID']) {
      const props = main.op.input.properties;
      if (['Calendar block ID', 'Calendar block URL'].some(k => row[k] && row[k] !== props[k])) return changed(u, main, row);
      // A plan changed after creation belongs to the owner. Save only the link on a fresh retry.
      if (row['Plan set by'] === 'Person' && props['date:Plan start:start'] && row['date:Plan start:start'] && Date.parse(iso(row['date:Plan start:start'])) !== Date.parse(props['date:Plan start:start'])) return changed(u, main, row);
    }
    // closed or reopened elsewhere: Notion holds this change only when it holds the very status asked for
    if (main?.state !== 'done' && closedOf(row.Status) !== u.wasClosed) return moot(u, row.Status === u.wants ? 'already' : closedOf(row.Status) ? (u.willClose ? 'closedAs' : 'closed') : 'reopened', row);
    // a snooze is for an open to-do: one Notion holds closed is not snoozed, whatever the page took it for
    if (main && main.state !== 'done' && closedOf(row.Status) && !('Status' in main.op.input.properties) && main.op.input.properties['date:Snooze until:start']) return moot(u, 'closed', row);
  }
  // a title changed in Notion since the page read it is the newer one: a rename never writes over it, on Retry either
  if (main?.op.titled != null && main.state !== 'done' && !holds(row, { Title: main.op.input.properties.Title })) {
    let w; try { w = await wordsIn(pageId(u.todo), row, 'Title', ctx().ds.todos); } catch (e) { return unknown(u, main, e); }
    if (w.wait != null && (main.checks = (main.checks || 0) + 1) <= CHECKS) return recheck(u, w.wait);
    if (w.text == null) return moot(u, 'unread', row);
    if ((w.text.trim() || 'Untitled') !== main.op.titled) return moot(u, 'titled', row);
  }
  for (const p of u.parts) {
    if (p.state === 'left') continue;
    if (p.state === 'sent') return halt(u, u.err);
    let r = p.op.main ? row : undefined;
    const fresh = async () => { if (r === undefined) r = await rowOf(p); return r; };
    if (p.state === 'done') {
      if (!u.err) continue;
      if (isCreate(p.op)) {
        let why; try { why = await runGone(u, p); } catch (e) { return unknown(u, null, e); }
        if (why) return gone(u, why);
        continue;
      }
      try { await fresh(); } catch (e) { return unknown(u, null, e); }
      if (!r || !holds(r, p.sent.properties)) return changed(u, p, r);
      continue;
    }
    let input = p.op.input;
    if (isCreate(p.op)) {
      if (p.landed) { took(u, p, p.landed); continue; } // answered since it was looked for
      if (p.state !== 'new' && !mayMake(u, p)) return unfinished(u);
    } else {
      try { await fresh(); } catch (e) { return unknown(u, p, e); }
      if (!r) { if (p.op.cancel && young(p)) return later(u); leave(u, p, null); continue; }
      if (p.op.need && !meets(r, p.op.need)) { leave(u, p, r); continue; }
      // a draft or brief rewritten since the person copied it is not the one they used: it stays ready, and the page says
      // so. Its words are the fetch's, read back from Notion's markdown (wordsIn): current at once, where a list lags
      if (p.op.copied != null) {
        let w; try { w = await wordsIn(pageId(p.op.input.page_id), r, 'Text', p.op.ds); } catch (e) { return unknown(u, p, e); }
        if (w.wait != null && (p.checks = (p.checks || 0) + 1) <= CHECKS) return recheck(u, w.wait);
        if (w.text == null) { leave(u, p, r, 'unread'); continue; }
        if (!same(w.text, p.op.copied)) { leave(u, p, r, 'changed'); continue; }
      }
      input = build(p, r);
      if (holds(r, input.properties)) { Object.assign(p, { sent: input, before: r }); took(u, p, r, input, r); continue; }
    }
    Object.assign(p, { sent: input, sentAt: Date.now(), before: r });
    const t = isCreate(p.op) ? { at: p.sentAt, over: null } : null;
    if (t) (p.tries ||= []).push(t);
    let res;
    try {
      res = await call(p.op.tool, input, { write: true, after: t && ((late, e) => answered(u, p, t, late, e)) });
      if (t && !createdId(res, input)) throw Object.assign(new Error('Notion’s answer named no page'), { code: 'timeout', uncertain: true });
    } catch (e) {
      console.warn('Today: save failed', p.op.tool, e?.code, e?.message);
      if (t && SAID.includes(e?.code)) t.over = Date.now();
      Object.assign(p, { state: 'sent', at: Date.now(), late: !!e?.uncertain });
      return halt(u, e);
    }
    // a draft or brief marked used: an answer that looks like success proves nothing, so the row is fetched again (current
    // at once) and must hold the write before it counts; else the change stops and the page checks what Notion holds
    if (p.op.copied != null || input.properties?.['Calendar block ID']) {
      let back, e = null;
      try { back = await rowOf(p); } catch (x) { e = x; }
      if (e || !back || !holds(back, input.properties)) {
        Object.assign(p, { state: 'sent', at: Date.now(), late: false });
        return halt(u, e || Object.assign(new Error('Notion did not hold the change after it answered'), { code: 'tool_error' }));
      }
      took(u, p, res, input, back); continue;
    }
    took(u, p, res, input);
  }
  return saved(u);
}
/** Part p is in Notion (`res`: the write's answer, or the row read back; `row`: the row as read back, when it was):
 * what the page knows follows it, and is held on screen until the lists agree (hold). */
function took(u, p, res, input = p.op.input, row = null) {
  p.state = 'done'; rev++;
  const op = p.op;
  if (op.key?.startsWith('todo:')) {
    // a to-do added in Quick action: Notion has made its row; until its lists return it, the page holds it (withMade)
    const read = !!row, id = read ? pageId(row.url) : createdId(res, op.input);
    if (!id) return;
    p.id = id;
    if (!read && !made.has(id)) made.set(id, { key: 'todos', row: structuredClone({ ...asRow(id, op.input.pages[0].properties), createdTime: p.sentAt ? new Date(p.sentAt).toISOString() : undefined }), at: Date.now() });
    addedAs(u, id);
  } else if (op.key?.startsWith('session:')) {
    const read = !!row, id = read ? pageId(row.url) : createdId(res, op.input);
    if (!id) return;
    p.id = id; started.set(u.todo, id);
    if (!read && !made.has(id)) made.set(id, { key: 'sessions', row: structuredClone(asRow(id, op.input.pages[0].properties)), at: Date.now() });
  } else if (isCreate(op)) {
    if (res) met.add(createdId(res, op.input)); // its Events line: no news to this page
  } else {
    know(op.input.page_id, input.properties);
    const id = pageId(op.input.page_id), key = listOf(op);
    if (key && p.before) pinRow(key, id, asRow(id, p.before), asRow(id, row || { ...p.before, ...input.properties }), Object.keys(input.properties));
  }
}
/** A to-do added in Quick action has its Notion page: the page holds it under that id from now on. */
function addedAs(u, id) {
  if (u.id === id) return;
  const was = u.id || u.todo, url = `https://www.notion.so/${id}`;
  u.id = id;
  const as = (t) => ({ ...t, id, notion: url, n: { ...t.n, url }, adding: false });
  u.item = as(u.item);
  latest = latest.map((t) => (t.id === was ? as(t) : t));
  app.added?.(was, { id, url });
}
/** A session the page created that Notion's read does not return yet: its cancel waits for it to show. */
const young = (p) => { const m = made.get(pageId(p.op.input.page_id)); return !!m && Date.now() - m.at < MADE.check; };
function later(u, ms = SHOW) { u.phase = 'waiting'; sleep(ms).then(() => enqueue(async () => { if (held.get(u.todo) === u) await drive(u); })); }
/** A draft's words that Notion's fetch may give as formatting, edited less than LAG ago: the change waits, and the page
 * says so until it is saved. */
function recheck(u, ms) {
  u.checked = true;
  app.status({ kind: 'note', id: say(u), title: 'Checking Notion…' });
  later(u, ms + 1e3);
}
/** A part not sent: its row has moved on (or is gone), or a draft was rewritten since the person copied it. A session left as
 * it is keeps its brief used, and the page says so; so it does of a draft that changed. */
function leave(u, p, r, why) {
  p.state = 'left';
  learn(listOf(p.op), pageId(p.op.input.page_id), r);
  if (why === 'changed') { u.note = `The ${p.op.copyOf || 'draft'} changed in Notion since you copied it, so it’s kept`; return; }
  if (why === 'unread') { u.note = `Couldn’t check the ${p.op.copyOf || 'draft'} in Notion, so it’s kept`; return; }
  if (!p.op.cancel) return;
  for (const q of u.parts) if (q.op.withCancel && q.state === 'new') q.state = 'left';
  u.note = r ? `The agent session had moved on in Notion (${r.State || 'no state'}${r.Result ? ', with a result' : ''}), so it is left as it is` : 'The agent session is no longer in Notion, so it is left as it is';
}
/** Read back every part not known to be in Notion: an update by its row, a create by its Action ID. A part whose read
 * fails is unknown, and is not sent. True when Notion holds them all. */
async function check(u) {
  for (const p of u.parts) {
    // a session this change created, which Notion's lists do not return yet: the page's copy of it follows Notion's
    if (p.state === 'done' && p.id && made.has(p.id)) {
      try { const r = await readRow(p.id); if (r) Object.assign(made.get(p.id).row, asRow(p.id, r)); else made.delete(p.id); } catch { /* kept as it was */ }
    }
    if (['done', 'new', 'left'].includes(p.state)) continue;
    if (p.landed) { took(u, p, p.landed); continue; }
    try {
      if (isCreate(p.op)) {
        p.lookedAt = Date.now();
        const row = (await readAll(lookupOf(p.op)))[0];
        if (row) took(u, p, row, p.op.input, row); else p.state = 'missing';
      } else {
        const row = await rowOf(p);
        if (row && holds(row, p.sent.properties)) took(u, p, row, p.sent, row); else p.state = 'missing';
      }
    } catch (e) { p.state = 'unknown'; console.warn('Today: could not read a write back', e?.code); }
  }
  rev++;
  return u.parts.every((p) => p.state === 'done' || p.state === 'left');
}
/** A create sent whose outcome is not known. `p.tries` holds each time it was sent: { at, over }, `over` when Notion's
 * answer came that it was not made (null: no answer that says). */
const limbo = (p) => isCreate(p.op) && ['sent', 'missing', 'unknown'].includes(p.state);
const refused = (p) => p.tries.every((t) => t.over);
/** From when a lookup that finds nothing says a create did not land (LOOK and LAND, above), and whether one has. */
const tellsAt = (p) => Math.max(...p.tries.map((t) => (t.over ?? t.at + LAND) + LOOK));
const absent = (p) => p.state === 'missing' && p.lookedAt >= tellsAt(p);
/** Whether a create may be made again: it is not there, and, for a to-do Notion never answered for, the person said so. */
const mayMake = (u, p) => absent(p) && (!u.fresh || refused(p) || p.again);
/** When to look for a create next: once the row has had time to show, then every AGAIN until the lookup that tells. */
const looksAt = (p) => (refused(p) ? tellsAt(p) : Math.min(tellsAt(p), p.lookedAt > p.sentAt ? p.lookedAt + AGAIN : p.sentAt + LOOK));
/** After a wait long enough for what was sent to show in a read (an update that did not answer, a create whose outcome
 * is unknown), `job` runs in its turn, unless the change is over by then. */
function settle(u, job) {
  const at = (p) => (limbo(p) ? looksAt(p) : !isCreate(p.op) && p.state === 'sent' ? p.at + (p.late ? SETTLE.update : 0) : 0);
  sleep(Math.max(0, ...u.parts.map((p) => at(p) - Date.now()))).then(() => enqueue(async () => { if (held.get(u.todo) === u) await job(); }));
}
/** Looks for what was sent until it is found or a lookup has told that it is not there; then `next`. */
function seek(u, next) {
  settle(u, async () => {
    await check(u);
    return u.parts.some((p) => limbo(p) && !(p.lookedAt >= tellsAt(p))) ? seek(u, next) : next();
  });
}
const looking = (u) => u.parts.some((p) => limbo(p) && Date.now() < tellsAt(p));
/** What came of a create once the page had stopped waiting for it (`t`: the time it was sent): an answer that names its
 * page settles it, whatever the page has said of it since; an error says it did not land only when it is one of SAID. */
function answered(u, p, t, res, e) {
  if (e) { if (SAID.includes(e.code)) t.over = Date.now(); return; }
  if (p.state === 'done' || !createdId(res, p.op.input)) return;
  p.landed = res; // known from now on: a check or a Retry already under way takes it rather than make the row again
  enqueue(async () => {
    if (p.state === 'done' || held.get(u.todo) !== u) return;
    took(u, p, res);
    if (u.parts.every((x) => x.state === 'done' || x.state === 'left')) return saved(u);
    if (u.phase === 'open') read('after a create was answered late'); // the rest waits for Retry, as the page has said
  });
}
// The card owns recovery for an unlinked event. A later failure writing the activity line still uses normal Retry.
const missingCalendarLink = u => u.calendarLink && u.parts.some(p => p.op.main && p.state !== 'done');
/** A part failed: the change stops, and the page checks what Notion holds. */
function halt(u, e) {
  u.err = e; u.phase = 'checking';
  if (!missingCalendarLink(u)) app.status({ kind: 'note', id: say(u), title: u.fresh ? `Notion did not answer when “${clip(u.item.title, 60)}” was added. Checking whether Notion took it…` : looking(u) ? 'Notion did not answer for all of this change. Checking whether Notion took it…' : 'Notion did not take all of this change. Checking what it holds…' });
  // a to-do being added is looked for until it can be told; of any other change the page shows what Notion holds after one look
  if (u.fresh) seek(u, () => (u.parts[0].state === 'done' ? saved(u) : unfinished(u)));
  else settle(u, async () => { if (await check(u)) await saved(u); else unfinished(u); });
}
/** A read failed, or a create's outcome is not known: nothing is sent, and the change is not finished. */
function unknown(u, p, e) {
  if (p && p.state !== 'done') p.state = 'unknown';
  u.err = e || u.err;
  return unfinished(u);
}
/** What is said of a to-do being added that Notion does not show: not there, not known, or (never answered) the person's
 * to decide. */
function notAdded(u) {
  const [p] = u.parts, name = `“${clip(u.item.title, 60)}”`;
  if (!absent(p)) return { title: `The page could not check whether ${name} is in Notion. Retry checks again.`, retry: () => retry(u) };
  if (refused(p)) return { title: `${name} is not in Notion: ${trouble(u.err).title.toLowerCase()}. Retry adds it.`, retry: () => retry(u) };
  return { title: `${name} is not in Notion yet, but it may still arrive. If you add it again, it could be there twice.`, label: 'Add again', retry: () => retry(u, true) };
}
/** Notion holds part of the change: the page shows what it holds, says the change is not finished, and offers Retry. */
function unfinished(u) {
  u.phase = 'open'; u.shown = true; u.release();
  if (missingCalendarLink(u)) held.delete(u.todo);
  else if (u.fresh) app.status({ kind: 'error', id: say(u), ...notAdded(u) });
  else app.status({ kind: 'error', id: say(u), title: `Not finished in Notion: ${trouble(u.err).title.toLowerCase()}. Showing what Notion holds; Retry sends the rest.`, retry: () => retry(u) });
  read('after a change that did not finish');
}
/** Retry: read again, then send only what Notion does not hold. Pressed again, or after a newer change, it does nothing.
 * `again`: the person has said to add a to-do Notion never answered for again, should it still not be there. */
function retry(u, again = false) {
  if (held.get(u.todo) !== u || u.phase !== 'open') return;
  u.phase = 'checking';
  if (u.fresh) u.parts[0].again = again;
  app.status({ kind: 'note', id: say(u), title: looking(u) ? 'Checking whether Notion took it…' : 'Saving to Notion again…' });
  seek(u, () => drive(u));
}
/** This change is over without (all of) it being sent: the page shows what Notion holds. */
function end(u, title, kind = 'error') {
  for (const p of u.parts) if (p.state !== 'done') p.state = 'left';
  if (held.get(u.todo) === u) held.delete(u.todo);
  u.phase = 'open'; u.release();
  if (title) app.status({ kind, id: say(u), title });
  read('after a change Notion had moved on from');
}
/** The to-do is not as this change was made from: gone, or closed or reopened elsewhere. Nothing is sent, and the page
 * shows the to-do as fetched. Closed elsewhere with another status than the one asked for is a conflict, said even
 * when nothing failed. */
function moot(u, why, row) {
  learn('todos', u.todo, row);
  if (why === 'already') return end(u, u.err ? 'Notion already holds this change' : null, 'ok');
  if (why === 'closedAs') return end(u, `This to-do was marked ${row.Status} in Notion since the page read it, so it was not marked ${String(u.wants).toLowerCase()}. Showing what Notion holds.`);
  end(u, `${{ titled: 'This to-do has another title in Notion now', unread: 'This to-do’s title in Notion could not be checked', deleted: 'This to-do is no longer in Notion', closed: 'This to-do was closed in Notion since the page read it', reopened: 'This to-do was reopened in Notion since the page read it' }[why]}, so this change was not saved. Showing what Notion holds.`);
}
/** A part already in Notion no longer holds there: someone else changed it. The rest is not sent, and nothing is put back. */
const changed = (u, p, r) => { if (p) learn(listOf(p.op), pageId(p.op.input.page_id), r); end(u, 'This to-do was changed in Notion while this change was being saved, so the rest was not sent. Showing what Notion holds.'); };
/** Every part is in Notion (or left as Notion has moved it on). A change that ran into trouble reads each of its parts
 * once more before it says "Saved"; one that was shown as not finished is read again, so the screen shows it whole. (A
 * change that saved at once says nothing, unless it left a session as it was.) */
async function saved(u) {
  if (u.err) {
    for (const p of u.parts) {
      if (p.state !== 'done') continue;
      if (isCreate(p.op)) {
        let why; try { why = await runGone(u, p); } catch (e) { return unknown(u, null, e); }
        if (why) return gone(u, why);
        continue;
      }
      let r; try { r = await rowOf(p); } catch (e) { return unknown(u, null, e); }
      if (!r || !holds(r, p.sent.properties)) return changed(u, p, r);
    }
  }
  if (held.get(u.todo) === u) held.delete(u.todo);
  u.phase = 'saved'; u.release();
  // a to-do added in Quick action is said saved every time: until now the page only showed it
  if (u.err || u.note || u.checked || u.fresh) app.status({ kind: 'ok', id: say(u), title: u.note ? `Saved to Notion. ${u.note}.` : 'Saved to Notion' });
  if (u.shown || u.note || u.fresh) read(u.fresh ? 'after a to-do was added' : 'after a change was finished');
}

/** The screen changed from `before` to `after`: each to-do that differs is queued as its own unit. */
function save(before, after, { titled = {} } = {}) {
  latest = after.items; lastChange = Date.now();
  const was = new Map(before.items.map((t) => [t.id, t]));
  for (const a of after.items) {
    const b = was.get(a.id);
    if (b && b !== a) change(b, a, false, titled[a.id]);
  }
}
function change(b, a, calendarLink = false, titled = null) {
  const id = a.id;
  if (!toWrites([b], [a], ctx()).length) return; // the page hands over every to-do anew: only one that differs is a change
  const run = async () => {
    const h = held.get(id);
    if (h && h.phase !== 'open') { h.wait.then(() => enqueue(run)); return; } // after the change before it is settled
    // A start undone while nobody can say whether its session was made: it is looked for until it is found or a lookup
    // that answered tells it is not there, so the undo has the session to cancel. A lookup that fails tells nothing: the
    // page looks again. The session is never made again for it.
    if (h && b.flightBy && !a.flightBy && h.parts.some((p) => p.op.key?.startsWith('session:') && limbo(p) && !absent(p))) {
      const again = h.undone;
      Object.assign(h, { phase: 'checking', undone: true }); h.wait = new Promise((r) => { h.release = r; });
      if (!again) app.status({ kind: 'note', id: say(h), title: 'Undone here. Checking whether Notion made the agent session…' });
      const look = () => seek(h, () => { h.phase = 'open'; h.release(); });
      if (again) sleep(AGAIN).then(look); else look();
      h.wait.then(() => enqueue(run)); return;
    }
    // its message (with a Retry that would now do nothing) gives way to one that says so
    if (h) held.delete(id);
    if (h && !h.undone) { app.status({ kind: 'error', id: say(h), title: 'An earlier change of this to-do was not finished in Notion. Your newer change takes its place.' }); }
    // worked out now, not when the change was made: the saves before it have made their rows
    const ops = toWrites([b], [a], titled == null ? ctx() : { ...ctx(), titled: { [id]: titled } });
    if (!ops.length) return;
    const u = { todo: id, calendarLink, parts: ops.map((op) => ({ op, state: 'new' })), phase: 'running', wasClosed: closedOf(statusOf(b)), willClose: closedOf(statusOf(a)), wants: statusOf(a), checked: !!h?.undone };
    u.wait = new Promise((r) => { u.release = r; });
    held.set(id, u);
    await drive(u);
  };
  enqueue(run);
}

/** A to-do typed in Quick action: shown at once (the item returned, as toPage would read its row, marked `adding`
 * and with no Notion page), saved behind as one new row. Its unit is held under the id it was shown with until Notion
 * has made the row (addedAs, above). */
function add(words) {
  const c = ctx(), temp = c.uid().replace(/-/g, '');
  const op = { ...addTodo(words, c), todo: temp, key: `todo:${temp}` };
  const item = toPage({ todos: [{ ...asRow(temp, op.input.pages[0].properties), createdTime: c.nowIso }] }, { person: CFG.personName, directory: DIRECTORY, seen: { [temp]: c.nowIso } }).items[0];
  Object.assign(item, { notion: null, n: { ...item.n, url: null }, adding: true });
  latest = [...latest, item]; lastChange = Date.now();
  const u = { todo: temp, fresh: true, item, parts: [{ op, state: 'new' }], phase: 'running' };
  u.wait = new Promise((r) => { u.release = r; });
  held.set(temp, u);
  enqueue(() => drive(u));
  return item;
}

/* ---------- private state: the artifact's own database ---------- */
// The document is written only once it has been read (or is known not to exist): a read that is slow or fails must
// never be taken for an empty document and written over. Until then, what the person changes is kept here and merged in.
// The store's `update` is what writes it, so a page never replaces what another page or a newer version put there. Two
// rules of that store shape this part: it refuses a document that is not there (a new copy has none: made once, below),
// and it merges objects, so a key left out of a map stays stored (what is taken out is written as '', and read as gone).
let privTimer = 0, docRead = false, lookedAt = 0; // lookedAt: when the document was last read
let docThere = false, making = null, misses = 0, readsKept = new Set(); // readsKept: the prepRead keys stored with a time
const touched = new Set();
const NONE = () => Object.assign(new Error('The store did not confirm the private notes'), { code: 'unavailable' });
/** The document there to update. One that a read the store confirmed says is missing is made, with the day it began and
 * nothing else, under a short lease: of two tabs on a new copy one makes it, and neither writes over the other. */
function thereNow() {
  if (docThere) return Promise.resolve();
  return (making ??= (async () => {
    const lease = await bounded(doc.acquire({ holder: TAB, ttlMs: 10e3 }), LIMIT.read), snap = await bounded(doc.get(), LIMIT.read);
    if (snap?.exists) { docThere = true; adoptPrivate(snap); return; } // made by another page meanwhile: taken in first
    if (snap?.metadata?.fromCache !== false || !lease?.acquired) throw NONE();
    await bounded(doc.set({ since: priv.since ??= dayBack() }), LIMIT.write);
    docThere = true;
  })().finally(() => { making = null; }));
}
/** `fields()` merged into the document: worked out once it is there, and once more when it turns out to have gone. */
async function putPrivate(fields) {
  for (let again = false; ; again = true) {
    await thereNow();
    try { await bounded(doc.update(fields()), LIMIT.write); return; }
    catch (e) {
      const snap = again ? null : await bounded(doc.get(), LIMIT.read).catch(() => null);
      if (!snap || snap.exists || snap.metadata?.fromCache !== false) throw e;
      docThere = false;
    }
  }
}
/** What the page keeps, as it is written. */
function privateFields() {
  // what was opened is kept for the to-dos Notion holds now; the last visit's copy does not say which those are
  const ids = new Set(latest.map((t) => t.id)), seen = Object.fromEntries(Object.entries(priv.seen).filter(([id]) => ids.has(id) || !latest.length || last?.kept));
  const reads = { ...priv.prepRead };
  for (const k of readsKept) if (!(k in reads)) reads[k] = ''; // marked unread
  // one this page neither read nor changed is left as it is: another page may have written it since
  const own = Object.fromEntries(['theme', 'listW', 'range', 'navShut', 'looked', 'winSeen', 'today', 'settingsPage'].filter((k) => priv[k] != null || touched.has(k)).map((k) => [k, priv[k] ?? null]));
  return { ...own, shut: priv.shut ?? {}, seen, since: priv.since, prepRead: reads };
}
function keep() {
  try { localStorage.setItem(MIRROR, JSON.stringify({ theme: priv.theme, listW: priv.listW, shut: priv.shut, range: priv.range, navShut: priv.navShut, today: priv.today, settingsPage: priv.settingsPage })); } catch { /* this device keeps nothing */ }
  keepSoon(1500);
}
function keepSoon(ms) {
  clearTimeout(privTimer);
  privTimer = setTimeout(async () => {
    if (!doc || !docRead) return;
    // today's order may have been set in another tab or on another device since this page read the document: the
    // later of the two stays, here and in what is written. A document read
    // in the last ten seconds is not read again, and the look is given two seconds: a slow database does not hold
    // the save back.
    if (Date.now() - lookedAt > 10e3) try { const snap = await Promise.race([doc.get(), sleep(2e3).then(() => null)]), there = snap?.data?.()?.today; if (snap) lookedAt = Date.now(); if (laterToday(there, priv.today)) { priv.today = there; app.prefs(); } } catch { /* not read: written as this page has it */ }
    let sent;
    try { await putPrivate(() => (sent = privateFields())); misses = 0; for (const [k, v] of Object.entries(sent.prepRead)) if (v) readsKept.add(k); else readsKept.delete(k); }
    catch (e) { console.warn('Today: private state not kept', e?.code || e); if (++misses < 4) keepSoon(15e3 * misses); }
  }, ms);
}
const dayBack = () => new Date(Date.now() - 864e5).toISOString(); // on the first open, a day back is new
/** Whether one copy of today's order (`{ picked, hand, at }`) was set later than another. */
const laterToday = (a, b) => !!a && (!b || String(a.at || '') > String(b.at || ''));
/** The document as read, merged under what the person changed while it was being read. */
function adoptPrivate(snap) {
  const v = { ...(snap?.exists === false ? null : snap?.data?.()) };
  docThere ||= !!snap?.exists;
  // a key written as '' was taken out (marked unread); a page before this one kept none
  if (v.prepRead) { v.prepRead = Object.fromEntries(Object.entries(v.prepRead).filter(([, at]) => at)); readsKept = new Set(Object.keys(v.prepRead)); }
  for (const k of ['calendarAttempts', 'calendarTimes', 'theme', 'listW', 'shut', 'range', 'navShut', 'winSeen', 'prepRead', 'settingsPage']) if (v[k] != null && !touched.has(k)) priv[k] = v[k];
  for (const key of ['calendarAttempts', 'calendarTimes']) {
    priv[key] = { ...priv[key] };
    for (const [field, value] of Object.entries(v)) if (field.startsWith(key + '_')) {
      const id = field.slice(key.length + 1);
      if (value) priv[key][id] = value; else delete priv[key][id];
    }
  }
  // today's order: the later of what is stored and what this device holds (a move made just before the tab closed
  // is in this device's copy only)
  const ahead = laterToday(priv.today, v.today);
  if (laterToday(v.today, priv.today)) priv.today = v.today;
  // a map the person changed meanwhile holds only what the page knew then: what was stored stays, under the change
  for (const k of ['shut', 'prepRead']) if (v[k] != null && touched.has(k)) priv[k] = { ...v[k], ...priv[k] };
  if (v.winSeen != null && touched.has('winSeen')) priv.winSeen = { keys: [...new Set([...(v.winSeen.keys || []), ...(priv.winSeen?.keys || [])])], levels: { ...v.winSeen.levels, ...priv.winSeen?.levels } };
  const mine = priv.seen; priv.seen = { ...(v.seen || {}) };
  for (const [id, at] of Object.entries(mine)) if (!priv.seen[id] || priv.seen[id] < at) priv.seen[id] = at;
  priv.since = v.since || priv.since || dayBack();
  if (v.looked && (!priv.looked || v.looked > priv.looked)) priv.looked = v.looked; // the later look, here or on another device
  docRead = true; lookedAt = Date.now();
  if (!v.since || touched.size || Object.keys(mine).length || ahead) keep();
  app.prefs();
}
// List choices belong to this person on this device. Wait for the host's user
// before reading them, and keep only presentation choices in this local copy.
const listKeys = ['workList', 'poolList'];
let listStore;
function keepLists() {
  try {
    if (listStore) localStorage.setItem(listStore, JSON.stringify({ workList: priv.workList, poolList: priv.poolList }));
  } catch { /* the choice still lasts for this sitting */ }
}
function loadLists(id) {
  listStore = `${MIRROR}:lists:${id}`;
  try {
    const saved = JSON.parse(localStorage.getItem(listStore) || '{}');
    for (const key of listKeys) if (saved[key] && !touched.has(key)) priv[key] = saved[key];
  } catch { /* local storage unavailable */ }
  // a choice made before the user was known is kept now, beside what was stored for the other list
  if (listKeys.some((key) => touched.has(key))) keepLists();
  app.prefs();
}
async function loadPrivate() {
  try {
    const [db, user] = await Promise.all([host.use('db'), host.use('user')]);
    const id = db && user ? await user.id() : null;
    if (!id) { priv.since = dayBack(); return; }
    sendUser = id; sendCol = db.collection(`data/users/${id}`);
    loadLists(id);
    doc = db.collection(`data/users/${id}`).doc('today');
    // nothing found, and not confirmed by the store, is no answer: it is asked again, never taken for a new copy
    const got = (async () => { for (let i = 0; ; i++) { const s = await doc.get(); if (s?.exists || s?.metadata?.fromCache === false) return s; if (i > 4) throw NONE(); await sleep(2e3); } })();
    const snap = await Promise.race([got, sleep(10e3).then(() => 'slow')]);
    if (snap !== 'slow') { adoptPrivate(snap); return; }
    // slow: the page goes on without it, and takes it in when it comes; nothing is written before then
    priv.since ??= dayBack();
    console.warn('Today: private state slow to read; waiting for it before keeping anything');
    got.then(adoptPrivate, (e) => console.warn('Today: private state not read; nothing will be kept this time', e?.code || e));
  } catch (e) { console.warn('Today: private state not read; nothing will be kept this time', e?.code || e); priv.since ??= dayBack(); }
}

/* ---------- a draft's words, edited on the page ---------- */
// The person's own words in a message draft (Prepared.Text), written exactly as typed, in turn with the saves before
// them. Compared before they are written: the page says which text the edit started from (`base`), and the words are
// written only while the draft is Ready and unexpired and Notion still holds that text, or words of the page's own whose
// landing it could not confirm (`tried`); otherwise nothing is written and the page is told what Notion holds now (a
// conflict, for the person to settle). The text compared is the one a fetch of the row gives just before the write,
// which is current at once (a list lags a change by up to 20 s, and would hide another writer's newer words or the
// page's own last write); its markdown is read back to the words (wordsIn), from the list's plain words when the
// markdown may be formatting and the row's last edit is older than LAG, and nothing is decided ('checking') while it is
// younger. The write's answer proves nothing: the words count as saved only once a fetch after it holds them. Held on
// screen until a list read agrees (pinRow), as any write is.
/** Whether a fetched row is a draft the person can still use: Ready, and not past its Expires at. */
const usable = (r) => !!r && /^ready$/i.test(r.State || '') && !(r['date:Expires at:start'] && Date.parse(iso(r['date:Expires at:start'])) < Date.now());
// tried: Prepared row id → every set of words written there whose landing no fetch has confirmed (the write or its
// read-back did not answer, or the read-back could not say yet), kept until a fetch settles the row: the words land
// (saved), or Notion holds someone else's (a conflict), or the draft is gone. Notion may hold any of them: the next edit
// of that row may write over them as over its base; any other words there are someone else's (a conflict). A later
// write that fails cleanly takes only its own words out: one that did not answer before may still be what Notion holds.
const tried = new Map();
const triedHas = (id, have) => [...(tried.get(id) || [])].some((x) => same(have, x));
const waitOf = (w) => ({ ok: false, why: 'checking', after: w.wait });
function edit(prep, text, base) {
  const id = pageId(prep), ds = ctx().ds.prepared; lastChange = Date.now(); rev++;
  return enqueue(async () => {
    let r;
    try { r = await readRow(id); } catch { return { ok: false, why: 'failed' }; }
    if (!usable(r)) { tried.delete(id); learn('prepared', id, r); return { ok: false, why: 'gone' }; }
    const w = await wordsIn(id, r, 'Text', ds);
    if (w.wait != null) return waitOf(w);
    if (w.unread) return { ok: false, why: 'unread' };
    const have = w.text, mine = triedHas(id, have);
    if (same(have, text)) { const was = tried.has(id); tried.delete(id); if (was) pinText(id, r, base, text); return { ok: true }; }
    // someone else's words: held on screen as Notion holds them (Use latest shows them), until a list agrees
    if (!same(have, base) && !mine) { tried.delete(id); pinText(id, r, base, have); return { ok: false, why: 'conflict', latest: have }; }
    const op = editText(id, text), all = tried.get(id) || new Set(), had = [...all].some((x) => same(x, text));
    all.add(text); tried.set(id, all);
    const drop = () => { if (!had) all.delete(text); if (!all.size && tried.get(id) === all) tried.delete(id); };
    try { await call(op.tool, op.input, { write: true }); }
    catch (e) { const unsure = e?.uncertain || e?.code === 'timeout'; if (!unsure) drop(); return { ok: false, why: unsure ? 'unsure' : 'failed' }; }
    // an answer that looks like success proves nothing: the words count as saved only once a fetch holds them
    let back; try { back = await readRow(id); } catch { return { ok: false, why: 'unsure' }; }
    if (!back) { tried.delete(id); learn('prepared', id, back); return { ok: false, why: 'gone' }; }
    const got = await wordsIn(id, back, 'Text', ds);
    if (got.wait != null) return waitOf(got);
    if (got.unread) return { ok: false, why: 'unsure' };
    if (!same(got.text, text)) { drop(); return { ok: false, why: 'failed' }; }
    tried.delete(id);
    pinText(id, r, have, text);
    return { ok: true };
  });
}
/** The page's words now in Notion: held on screen until a list read agrees (pinRow), over every version a lagging list
 * may still give: the one it lists (when a version the page knew of since, `was`, is not it) and `was`. */
function pinText(id, r, was, text) {
  const listedRow = listed.prepared?.get(id), p = pins.get(id), known = (v) => p?.versions.some((x) => x && same(x.Text, v));
  if (listedRow && !same(listedRow.Text, was) && !known(listedRow.Text)) pinRow('prepared', id, listedRow, { ...listedRow, Text: was }, ['Text']);
  const before = { ...(listedRow ?? asRow(id, r)), Text: was };
  pinRow('prepared', id, before, { ...before, Text: text }, ['Text']); rev++;
}

/* ---------- a private draft in the person's Slack or Gmail ---------- */
// The page's only call outside Notion: on the person's press of Save draft, once, never repeated on its own (a call that
// answers late may still land, and a second would be a second draft). It never sends. Its account is one server that
// the page's declaration lists with the app's draft tool (send.mjs, DRAFT_TOOLS; never another tool), by either of its
// spellings (draftNames: a connector may name it with the app's name in front, or without, as Notion's connector does
// its tools), the one the listing gives: the server the page config names (`send`: { slack: { server }, gmail: {
// server } }), else the only server named for the app that a full listing shows with the draft tool. Only a server the config names may be looked up alone (a listing of one server
// cannot say no other could be it). Two that could be it, a full listing that does not answer or a runtime that lists
// nothing: no account, and Save draft is not offered (Copy is). The account found is asked again just before each
// draft is saved (deliver).
/** The way to the saved draft, from the answer's payload or, when a connector gives none, the JSON of its text. */
const urlOf = (res) => {
  const pick = (p) => { const u = p?.viewUrl || p?.permalink || p?.url; return typeof u === 'string' && /^https:\/\//.test(u) ? u : null; };
  const text = res?.content?.[0]?.text;
  let inText = null; if (typeof text === 'string') { try { inText = JSON.parse(text); } catch { /* words, not JSON */ } }
  return (res?.payload != null ? pick(payloadOf(res)) : null) || pick(inText);
};
const accounts = {}; // via → { server, draft } or null, once the listing answered
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/** The account for `via` as the declaration lists it now: { got: { server, draft } | null, again } (`again`: the
 * listing did not answer or listed nothing, so it is worth asking again). */
async function lookUp(via, send = false) {
  const want = CFG.send?.[via], names = send ? sendNames(via) : draftNames(via);
  const server = typeof want === 'string' ? want : typeof want?.server === 'string' ? want.server : null;
  if (!send && want?.draft != null && !names.includes(want.draft)) return { got: null, again: false }; // never another tool
  const toolIn = (s, ns) => (Array.isArray(s?.tools) ? ns.find((n) => s.tools.some((t) => t?.name === n)) : undefined), has = (s) => !!toolIn(s, names);
  const listed = async (...a) => (await bounded(mcp.listTools(...a), LIMIT.read))?.servers || [];
  let all;
  try {
    try { all = await listed(); } catch (e) { if (!server) throw e; all = await listed(server); }
  } catch { return { got: null, again: true }; }
  const named = new RegExp(`(?:^|[^a-z0-9])${VIA[via].name}(?:$|[^a-z0-9])`, 'i'); // "Slack", "claude.ai Slack", "claude_ai_Slack"; never "Slackbot"
  const could = server ? all.filter((s) => s.server === server && has(s)) : all.filter((s) => typeof s.server === 'string' && named.test(s.server) && has(s));
  const one = could.length === 1 ? could[0] : null;
  // sending: the send tool, and (Slack) the list of the person's conversations and the profile read on the same server,
  // each by either spelling
  return { got: one && (send ? { server: one.server, send: toolIn(one, names), list: toolIn(one, listNames(via)) ?? null, profile: toolIn(one, profileNames(via)) ?? null } : { server: one.server, draft: toolIn(one, names) }), again: !all.length };
}
const sameAccount = (a, b) => !!a && !!b && a.server === b.server && a.draft === b.draft;
/** The account a draft for `via` ('slack' or 'gmail') is saved in: { server, draft }, or null (none, not yet known,
 * or more than one could be it). The page is asked to redraw when the listing finds one. */
function draftable(via) {
  if (!hasOwn(VIA, via) || !mcp?.listTools) return null;
  if (hasOwn(accounts, via)) return accounts[via];
  accounts[via] = null; // until the listing answers
  lookUp(via).then((found) => { take(via, found); if (found.got) app?.redraw?.(); });
  return null;
}
/** What a listing found for `via`, kept; one that did not answer, or listed nothing, is asked again after a while (the
 * page redraws then, and the next draw asks). */
function take(via, { got, again }) {
  accounts[via] = got;
  if (again) setTimeout(() => { if (accounts[via] === got) { delete accounts[via]; app?.redraw?.(); } }, 30e3);
}
/** The press of Save draft, as it was: `snap` = { prep, text, account } (the draft's row, its words, the account its
 * button named), `route` its route. Saved only when, read just now and after the saves before it, the row is still
 * Ready and unexpired with those very words and that route (its `Send to`, and its `Target URL` naming the same
 * conversation), and the declaration, listed again just before the call, still gives that account: else nothing is
 * called ('changed', 'gone', or 'unread' when Notion could not say). */
async function deliver(route, snap) {
  const via = route?.via, acct = draftable(via), id = pageId(snap?.prep);
  if (!mcp) return { ok: false, why: 'disconnected' };
  if (!sameAccount(acct, snap?.account) || !id) return { ok: false, why: 'changed' };
  let after = 0;
  const why = await enqueue(async () => {
    let r; try { r = await readRow(id); } catch { return 'unread'; }
    if (!usable(r)) { learn('prepared', id, r); return 'gone'; }
    const ds = ctx().ds.prepared, text = await wordsIn(id, r, 'Text', ds), sendTo = await wordsIn(id, r, 'Send to', ds);
    if (text.wait != null || sendTo.wait != null) { after = Math.max(text.wait ?? 0, sendTo.wait ?? 0); return 'checking'; }
    if (text.text == null || sendTo.text == null) return 'unread';
    if (!same(text.text, snap.text)) return 'changed';
    const now = routeOf(sendTo.text, String(r.Kind ?? ''), https(r['Target URL'])).route;
    return now && JSON.stringify(now) === JSON.stringify(route) ? 'ok' : 'changed';
  });
  if (why === 'checking') return { ok: false, why, after };
  if (why !== 'ok') return { ok: false, why: why || 'unread' };
  // the account, asked again: a declaration that no longer gives this one (or cannot say) saves nothing
  const found = await lookUp(via);
  if (!sameAccount(found.got, snap.account)) { take(via, found); app?.redraw?.(); return { ok: false, why: 'changed' }; }
  const { input } = draftCall(route, { text: snap.text });
  try {
    const res = await bounded(mcp.callTool(acct.server, acct.draft, input), LIMIT.write);
    return res?.isError ? { ok: false, why: 'refused' } : { ok: true, url: urlOf(res) };
  } catch (e) {
    const code = e?.code || 'upstream_error';
    if (code === 'timeout') return { ok: false, why: 'unsure' };
    if (['approval_required', 'consent_required', 'not_granted'].includes(code)) return { ok: false, why: 'consent' };
    if (['blocked_by_policy', 'not_in_manifest'].includes(code)) return { ok: false, why: 'policy' };
    if (['server_not_connected', 'server_not_found', 'needs_reauth'].includes(code)) return { ok: false, why: 'disconnected' };
    return { ok: false, why: 'refused' };
  }
}
/* ---------- sending a message (docs/adr/0020-the-page-sends-on-the-owners-press.md) ---------- */
// The page sends a prepared Reply, Nudge or Email itself only on the owner's press, and only once the owner turned
// sending on. The scheduled agent writes every draft's words, route and `outside` mark from what strangers wrote, so
// nothing it can write turns sending on or calls a destination inside:
//   - The choice (off, inside, everyone, and the company's domains) is kept on this device (localStorage, `fetch-send:`
//     and the viewer's id) and in the page's per-viewer database (`data/users/<id>/send`), never in Notion, and the
//     narrower of the two counts. A narrower one the store confirms is kept on this device too, so a database widened
//     again later turns nothing back on here. A missing, unread, unconfirmed (fromCache) or odd value is off, and a device with no
//     choice of its own is off: nothing the database holds turns it on, or is offered here. Both are read again as the
//     last step before the call, and this device's once more just before it.
//   - Who a message reaches is the page's own check (audience.mjs): an email's addresses against the confirmed domains,
//     a Slack conversation by the person's own conversation lists and, for a DM, the colleague's profile, read live
//     (audience.mjs, readSlack). Anything unknown keeps Save draft, or with everyone goes after a review that says so.
//   - One call, once: after the hold, everything the card showed is read again; any difference stops it. A lease on
//     the draft's attempt document (`sent-<draft id>`), held and renewed from before the attempt is read until the call
//     has ended, covers two tabs, and keeps another page from answering Did it send? while this one's call still waits
//     (on Claude's permission prompt, say). The attempt is noted `open` there before the draft is marked Sending in
//     Notion, and a draft with an attempt open or sent is never sent again, whatever Notion says of it. The call is
//     made once, never repeated, and waited for however long it takes (outside the save queue, so the page's saves go
//     on meanwhile).
//   - Its answer: an id or a link is sent (attempt `sent`); an error whose code proves the call never ran puts the
//     draft back (attempt `none`, Notion Ready); anything else is unclear: the draft stays Sending on every device, and
//     the owner is asked, once the call can no longer land, whether it went.
const SEND_KEY = 'fetch-send:', SEND_DOC = 'send';
// LEASE: how long the lease is asked for, RENEW how often it is renewed, LEFT the least it must have left before the
// attempt is written (a slow database can eat into it)
const LEASE = 3 * 60e3, RENEW = 30e3, LEFT = 30e3, CONVO = 3 * 60e3, AGAIN_READ = 30e3;
// An unclear send is asked about once its call can no longer land: when it ended here, else this long after it began
// (the runtime gives up on a call after about 130 s: LAND).
const ASK_AFTER = 4 * 60e3;
// The codes that prove a call never ran. Any other, tool_error included, says nothing of whether it was sent.
const NEVER_RAN = new Set(['not_in_manifest', 'blocked_by_policy', 'not_granted', 'capability_disabled', 'capability_removed', 'server_not_connected', 'server_not_found', 'needs_reauth', 'selection_required', 'approval_required', 'consent_required', 'bad_request', 'transform_error', 'self_only', 'held_export']);
/** What the owner can do about a call that never ran: allow it, connect the app again, or nothing here (policy). */
const causeOf = (code) => (['approval_required', 'consent_required', 'not_granted'].includes(code) ? 'consent' : ['server_not_connected', 'server_not_found', 'needs_reauth', 'selection_required'].includes(code) ? 'disconnected' : 'policy');
const TAB = crypto.randomUUID(); // this page in this tab: the lease's holder
const RANKS = ['off', 'inside', 'everyone'];
let sendUser = null, sendCol = null; // the viewer, and their private collection in the page's database (loadPrivate)
let choice = { mode: 'off', domains: [], known: false }, choiceAt = 0, choosing = null;
/** The page asked to draw again. A page that fails to draw never changes what a send says (sent, unclear). */
const redraw = () => { try { app?.redraw?.(); } catch (e) { console.warn('Today: the page could not draw', e?.message); } };
const sameChoice = (a, b) => a.mode === b.mode && a.domains.join() === b.domains.join();
/** This device's choice: off when it keeps none, or cannot be read. `mine`: whether this device keeps one at all. */
function localChoice() {
  try { const v = localStorage.getItem(SEND_KEY + sendUser); return { ...policyOf(v == null ? null : JSON.parse(v)), mine: v != null }; } catch { return { ...policyOf(null), mine: false }; }
}
function keepChoice(v) {
  try { localStorage.setItem(SEND_KEY + sendUser, JSON.stringify(v)); return sameChoice(localChoice(), v); } catch { return false; }
}
/** The database's choice, or null when it holds none, did not answer, or the store did not confirm it: off. */
async function dbChoice() {
  try {
    const snap = await bounded(sendCol.doc(SEND_DOC).get(), LIMIT.read);
    return snap?.exists && snap.metadata?.fromCache === false ? policyOf(snap.data?.()) : null;
  } catch { return null; }
}
/** The choice as it stands now: the narrower of this device's and the database's. One narrowed on another device is
 * kept here, unless this device's own changed while the database was read (the owner has just chosen). */
async function readChoice() {
  await privateRead;
  if (!sendCol) return policyOf(null);
  const was = localChoice(), there = await dbChoice(), here = localChoice(), now = narrower(here, there);
  if (there && here.mine && sameChoice(was, here) && !sameChoice(now, here)) keepChoice(now);
  return now;
}
function refreshChoice() {
  return (choosing ??= readChoice().then((c) => {
    const was = JSON.stringify(choice);
    choice = { ...c, known: true }; choiceAt = Date.now();
    if (JSON.stringify(choice) !== was) redraw();
  }).finally(() => { choosing = null; }));
}
function sending() {
  if (Date.now() - choiceAt > AGAIN_READ) refreshChoice();
  return { mode: choice.mode, domains: [...choice.domains], tools: { slack: listedFor('slack'), gmail: listedFor('gmail') }, known: choice.known };
}
/** The owner's choice from Settings. Narrower (or off): this device first, so it holds here at once, then the database,
 * so the other devices stop too. Wider: the database first and read back, then this device. A device that is off (or
 * never chose), turned on while the database holds a choice that is not, writes the database the wider mode and every
 * domain of both (never this device), so the owner's other devices are not narrowed by it. */
async function setSending(want) {
  await privateRead;
  if (!sendCol) return { ok: false, why: 'unavailable' };
  const next = policyOf(want), here = localChoice();
  const keepHere = () => keepChoice(next);
  const keepThere = async (v = next) => {
    try {
      await bounded(sendCol.doc(SEND_DOC).set({ ...v, at: new Date().toISOString() }), LIMIT.write);
      const snap = await bounded(sendCol.doc(SEND_DOC).get(), LIMIT.read);
      return !!snap?.exists && snap.metadata?.fromCache === false && sameChoice(policyOf(snap.data?.()), v);
    } catch { return false; }
  };
  if (here.mode === 'off' && next.mode !== 'off') {
    const there = await dbChoice();
    if (there && there.mode !== 'off') {
      const both = { mode: RANKS[Math.max(RANKS.indexOf(there.mode), RANKS.indexOf(next.mode))], domains: [...new Set([...there.domains, ...next.domains])] };
      const r = !(await keepThere(both)) ? { ok: false, why: 'failed' } : keepHere() ? { ok: true } : { ok: false, why: 'device' };
      await refreshChoice();
      return r;
    }
  }
  let r;
  if (next.mode === 'off' || sameChoice(narrower(next, here), next)) {
    const a = keepHere() || (next.mode === 'off' && localChoice().mode === 'off'), b = await keepThere();
    r = a && b ? { ok: true } : { ok: false, why: a ? 'elsewhere' : 'device' };
  } else r = !(await keepThere()) ? { ok: false, why: 'failed' } : keepHere() ? { ok: true } : { ok: false, why: 'device' };
  await refreshChoice();
  return r;
}
// The account each app sends with: { server, send, list, profile } or null, undefined while the listing has not answered.
const sendAccounts = {}, unlisted = new Set(); // unlisted: the listing did not answer, or held nothing
/** The account for Settings: null only when a listing that answered holds none (the owner has not allowed sending);
 * undefined while that is not known (the listing takes about a second on a live page, or it did not answer). */
const listedFor = (via) => { const a = sendable(via); return unlisted.has(via) ? undefined : a; };
function sendable(via) {
  if (!hasOwn(VIA, via) || !mcp?.listTools) return null;
  if (hasOwn(sendAccounts, via)) return sendAccounts[via];
  sendAccounts[via] = undefined;
  lookUp(via, true).then(({ got, again }) => {
    sendAccounts[via] = got; if (again) unlisted.add(via); else unlisted.delete(via);
    redraw();
    if (again) setTimeout(() => { if (sendAccounts[via] === got) { delete sendAccounts[via]; redraw(); } }, AGAIN_READ);
  });
  return undefined;
}
/** Who a Slack route reaches, as the person's own conversation lists and (a DM) the colleague's profile say it
 * (audience.mjs, readSlack): the evidence, or null when it cannot be told. Read live, never from the call cache. */
function readConversation(acct, route) {
  const ask = async (kind, input) => {
    const tool = kind === 'list' ? acct?.list : kind === 'profile' ? acct?.profile : null;
    if (!tool) return null;
    try { return answerText(await bounded(mcp.callTool(acct.server, tool, input, { cache: false }), LIMIT.read)); } catch { return null; }
  };
  return readSlack(route, ask);
}
// a route's conversation as last read → { value, at, done, reading }: kept a few minutes for drawing; the evidence
// carries no domains, so a change of them needs no new read
const conversations = new Map(), convKey = (r) => `${r.kind}|${r.conversation}|${r.name}`;
function conversation(acct, route) {
  const key = convKey(route);
  let c = conversations.get(key);
  if (!c || (!c.reading && Date.now() - c.at > CONVO)) {
    c = { ...c, reading: true }; conversations.set(key, c);
    readConversation(acct, route).then((value) => { conversations.set(key, { value, at: Date.now(), done: true }); redraw(); });
  }
  return c.done ? c.value : undefined;
}
// Each draft's attempt, from the page's database: { state: 'open' | 'sent' | 'none', at, url, … } or null (none yet).
const attemptDoc = (id) => sendCol.doc(`sent-${id}`);
const attempts = new Map(); // draft id → { v, at } as last read; reading: those being read
const attemptReads = new Set();
const written = new Map(); // draft id → the attempt this tab last wrote there, as JSON with its keys in order
const canon = (v) => JSON.stringify(v, v && typeof v === 'object' ? Object.keys(v).sort() : undefined);
/** A draft's attempt as the store holds it. A read the store has not confirmed (fromCache: the real store may answer
 * a document this tab has just written from its cache) is taken only when it stops a send (open or sent), or is the
 * very attempt this tab last wrote there; any other could hide one written elsewhere, and is no answer. */
async function readAttempt(id) {
  const snap = await bounded(attemptDoc(id).get(), LIMIT.read);
  const v = snap?.exists ? { ...snap.data() } : null;
  if (snap?.metadata?.fromCache !== false && !(v?.state === 'open' || v?.state === 'sent') && written.get(id) !== canon(v)) throw Object.assign(new Error('The store did not confirm the attempt'), { code: 'unavailable' });
  attempts.set(id, { v, at: Date.now() });
  return v;
}
async function writeAttempt(id, v) { written.delete(id); await bounded(attemptDoc(id).set(v), LIMIT.write); written.set(id, canon(v)); attempts.set(id, { v, at: Date.now() }); }
/** A draft's attempt for drawing: undefined until it has been read (and while a read fails). */
function attemptOf(id) {
  if (!sendCol) return null;
  const a = attempts.get(id);
  if ((!a || Date.now() - a.at > AGAIN_READ) && !attemptReads.has(id)) {
    attemptReads.add(id);
    readAttempt(id).catch(() => {}).finally(() => setTimeout(() => { attemptReads.delete(id); redraw(); }, a ? 0 : 1000));
  }
  return a?.v;
}
/** The lease on a draft's attempt, taken now and renewed every RENEW until stop(), whatever one renewal does: { until }
 * (when it runs out, on this device's clock from before it asked: the store's clock may differ), { busy } when another
 * page holds it, or null when the store did not answer. stop() gives it back: the store has no release, so it is asked
 * for once more at its shortest, after any renewal under way and before this tab takes it again. */
const givenBack = new Map(); // draft id → its lease being given back
async function takeLease(id) {
  await givenBack.get(id);
  const ask = (ttlMs) => bounded(attemptDoc(id).acquire({ holder: TAB, ttlMs }), LIMIT.read).catch(() => null);
  const l = { until: Date.now() + LEASE, live: true, timer: 0, asking: null };
  const got = await ask(LEASE);
  if (!got) return null;
  if (!got.acquired) return { busy: true };
  const renew = () => { l.timer = setTimeout(async () => {
    const at = Date.now();
    l.asking = ask(LEASE);
    if ((await l.asking)?.acquired) l.until = at + LEASE;
    if (l.live) renew();
  }, RENEW); };
  renew();
  l.stop = () => {
    if (!l.live) return;
    l.live = false; clearTimeout(l.timer);
    const back = Promise.resolve(l.asking).then(() => ask(1000)).then(() => { if (givenBack.get(id) === back) givenBack.delete(id); });
    givenBack.set(id, back);
  };
  return l;
}
/** The words and route an attempt was for, as one short mark (the words themselves are not kept). */
const hashOf = (text, route) => { let h = 0x811c9dc5; for (const c of `${text}\u0000${JSON.stringify(route)}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; return h.toString(16); };

/** A Slack conversation that is never sent to, whatever the choice. */
const barred = (conv) => !!(conv?.shared || conv?.mismatch);
// why a card that could send cannot (audience, `why`): plainOf's refusals as the page names them
const WORDS = { long: 'long', slack: 'slack' };
function audience(item) {
  const s = item?.start, route = s?.kind === 'message' ? s.route : null, wait = { can: 'wait', audience: 'unknown' }, no = { can: 'no', audience: 'unknown' };
  if (!route || s.sending || !hasOwn(VIA, route.via) || route.copyOnly) return no;
  // off on this device is off, at once: a page that never turned sending on draws today's card, never Checking…
  if (!sendCol || localChoice().mode === 'off') return no;
  const account = sendable(route.via);
  if (account === undefined) return wait;
  if (!account) return no;
  const c = sending();
  if (!c.known) return wait;
  if (c.mode === 'off') return no;
  // from here sending is on and a tool is declared: a card that cannot send says why
  const not = (why, more = {}) => ({ can: 'no', audience: 'unknown', why, ...more });
  // a Reply or an Email to a to-do already waiting may be a second draft of one that went; a Nudge is what it gets
  if (item.state === 'waiting' && !s.nudge) return not('waiting');
  const plain = plainOf(route, s.text);
  if (!plain.ok) return not(WORDS[plain.refused] || 'characters');
  const at = attemptOf(pageId(s.prep));
  if (at === undefined) return wait;
  if (at?.state === 'open' || at?.state === 'sent') return not(at.state === 'sent' ? 'sent' : 'attempt'); // never sent again
  const conv = route.via === 'slack' ? conversation(account, route) : null;
  if (conv === undefined) return wait;
  const who = audienceOf(route, c.domains, conv);
  // unknown (a group message, a hidden email, an answer that does not read): with everyone the owner may still send it
  // after a review that says so (docs/adr/0020)
  // a channel shared with another company is never sent to (Slack's connector says it cannot post there), nor an ID that
  // is not the conversation the draft names
  const can = who === 'inside' ? 'send' : c.mode === 'everyone' && !barred(conv) ? 'review' : 'no';
  return { can, audience: who, account, ...(route.via === 'slack' ? { name: conv?.name ?? null } : { addresses: [...route.to, ...route.cc] }), ...(can === 'no' ? { why: conv?.mismatch ? 'mismatch' : who !== 'outside' ? 'unknown' : c.mode === 'everyone' ? 'shared' : 'outside' } : {}) };
}
function freezeSend(item, text) {
  const a = audience(item), s = item?.start;
  if (a.can !== 'send' && a.can !== 'review') return null;
  return Object.freeze({
    todo: item.id, prep: pageId(s.prep), text: String(text ?? ''), route: Object.freeze(structuredClone(s.route)), target: https(s.url),
    account: Object.freeze({ ...a.account }), audience: a.audience, name: a.name ?? null,
    seen: Object.freeze({ status: statusOf(item), title: item.title, waitingOn: item.state === 'waiting' ? item.waitingOn ?? null : null }),
  });
}
const PREPARED = (id, properties) => ({ page_id: id, command: 'update_properties', properties, allow_async: false });
/** Nothing went: the attempt is none and, when Notion holds the draft as Sending, it is Ready again. False when either
 * could not be written: the draft stays Sending, and the owner is asked. */
async function putBack(id) {
  let ok = true;
  try { await writeAttempt(id, { state: 'none', at: Date.now() }); } catch { ok = false; }
  try {
    const r = await readRow(id);
    if (r && /^sending$/i.test(r.State || '')) {
      await call('notion-update-page', PREPARED(id, { State: 'Ready', 'date:Used at:start': null }), { write: true });
      const back = await readRow(id);
      if (!back || /^sending$/i.test(back.State || '')) ok = false;
      learn('prepared', id, back);
    }
  } catch { ok = false; }
  return ok;
}
const inFlight = new Set(), ended = new Map(); // drafts whose call this tab made: not ended yet; ended (as sent or unsure)
// What a send reads before it goes (preflight) is read while the owner can still undo, and stands this long.
const CHECKED = 15e3;
/** The choice allows this audience: inside with any choice on, outside or unknown only with everyone. */
const modeAllows = (snap, c) => (snap.audience === 'inside' ? c.mode !== 'off' : ['outside', 'unknown'].includes(snap.audience) && c.mode === 'everyone');
/** … and the message still reaches whom it did. One reviewed as unknown was pressed for whoever it reaches. */
const allowsSend = (snap, c, conv) => modeAllows(snap, c) && !barred(conv) && (snap.audience === 'unknown' || audienceOf(snap.route, c.domains, conv) === snap.audience);
const canTry = (snap) => !!mcp && !!pageId(snap?.prep) && !!pageId(snap?.todo) && hasOwn(VIA, snap?.route?.via) && typeof snap?.text === 'string' && !!snap.account && !!snap.seen;
/** Everything a send checks by reading, and changes nothing: run during the hold, so that nothing is left to wait for
 * when it ends (dispatch runs it again when it is old). { ok: true, at, r, t, acct, conv } or { ok: false, why, after }. */
async function preflight(snap) {
  if (!canTry(snap)) return { ok: false, why: 'changed' };
  const id = pageId(snap.prep), todo = pageId(snap.todo), { route } = snap, { via } = route, at = Date.now();
  let after = 0, acct = null, conv = null, r, t;
  const why = await enqueue(async () => {
    const none = Symbol('unread'), row = (x) => readRow(x).catch(() => none);
    const [first, draft, item, found] = await Promise.all([readChoice(), row(id), row(todo), lookUp(via, true)]);
    // 1. the choice, on this device and in the database (read once more at the end)
    if (!modeAllows(snap, first)) return 'off';
    if (via === 'gmail' && !allowsSend(snap, first, null)) return 'off';
    if (!sendCol || !plainOf(route, snap.text).ok || held.has(todo)) return 'changed';
    // 2. the draft: Ready, unexpired, the words and route the card showed, still this to-do's
    r = draft; if (r === none) return 'unread';
    if (!usable(r)) { learn('prepared', id, r); return 'gone'; }
    const ds = ctx().ds.prepared, text = await wordsIn(id, r, 'Text', ds), sendTo = await wordsIn(id, r, 'Send to', ds);
    if (text.wait != null || sendTo.wait != null) { after = Math.max(text.wait ?? 0, sendTo.wait ?? 0); return 'checking'; }
    if (text.text == null || sendTo.text == null) return 'unread';
    if (!same(text.text, snap.text)) return 'changed';
    const now = routeOf(sendTo.text, String(r.Kind ?? ''), https(r['Target URL'])).route;
    if (!now || JSON.stringify(now) !== JSON.stringify(route) || https(r['Target URL']) !== snap.target) return 'changed';
    const owners = list(r['To-do']).map(pageId);
    if (owners.length !== 1 || owners[0] !== todo) return 'changed';
    // 3. the to-do: there, open, as the card showed it, and not waiting on a message that may have gone
    t = item; if (t === none) return 'unread';
    if (!t || closedOf(t.Status)) { learn('todos', todo, t); return 'changed'; }
    if (t.Status === STATUS.waiting && !/^nudge$/i.test(String(r.Kind ?? ''))) { learn('todos', todo, t); return 'changed'; }
    const waits = t.Status === STATUS.waiting ? String(t['Waiting on'] ?? '').trim() || null : null;
    if ((t.Status || STATUS.todo) !== snap.seen.status || waits !== snap.seen.waitingOn) { learn('todos', todo, t); return 'changed'; }
    const title = await wordsIn(todo, t, 'Title', ctx().ds.todos);
    if (title.wait != null) { after = title.wait; return 'checking'; }
    if (title.text == null) return 'unread';
    if ((title.text.trim() || 'Untitled') !== snap.seen.title) return 'changed';
    // 4. the declaration still gives this account
    if (!found.got && found.again) return 'unread';
    if (!found.got || found.got.server !== snap.account.server || found.got.send !== snap.account.send) { sendAccounts[via] = found.got; redraw(); return 'changed'; }
    acct = found.got;
    // 5. who it reaches: Slack's lists (and a DM's profile) read live, the same name and the same audience
    if (via === 'slack') {
      conv = await readConversation(acct, route);
      conversations.set(convKey(route), { value: conv, at: Date.now(), done: true });
      if (snap.audience !== 'unknown' && (!conv || conv.name !== snap.name)) return 'changed';
    }
    return allowsSend(snap, first, conv) ? 'go' : 'changed';
  });
  return why === 'go' ? { ok: true, at, r, t, acct, conv } : { ok: false, why: why || 'unread', after };
}
const differs = (a, b, keys) => keys.some((k) => JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k] ?? null));
/** The send, once the hold has ended. `early`: the preflight begun with the hold, taken when it passed and is recent. */
async function dispatch(snap, current = () => true, early = null) {
  if (!canTry(snap)) return { ok: false, why: 'changed' };
  let seen = early ? await Promise.resolve(early).catch(() => null) : null;
  if (!seen?.ok || Date.now() - seen.at > CHECKED) seen = await preflight(snap);
  if (!seen.ok) return seen;
  if (!current(true)) return { ok: false, why: 'changed' };
  const id = pageId(snap.prep), todo = pageId(snap.todo), { route } = snap, { via } = route, { r, t, acct, conv } = seen;
  const allows = (c) => allowsSend(snap, c, conv);
  let lease = null;
  const why = await enqueue(async () => {
    if (held.has(todo)) return 'changed';
    if (Date.now() - seen.at > CHECKED) return 'checking'; // grew old behind another save: asked again
    // 6. the lease, held until the call has ended, then the attempt: one open or sent for this draft, whatever its
    // words, is never sent again; and the lease must still have time enough for what follows
    lease = await takeLease(id);
    if (!lease) return 'unread';
    if (lease.busy) return 'busy';
    let had; try { had = await readAttempt(id); } catch { return 'unread'; }
    if (had?.state === 'open' || had?.state === 'sent') return 'already';
    if (lease.until - Date.now() < LEFT) return 'busy';
    try { await writeAttempt(id, { state: 'open', hash: hashOf(snap.text, route), via, at: Date.now() }); } catch { return 'unread'; } // may have landed: open, never sent
    // 7. Notion: the draft marked Sending, read back with the very words, route and to-do of step 2
    try { await call('notion-update-page', PREPARED(id, { State: 'Sending', 'date:Used at:start': new Date().toISOString(), 'date:Used at:is_datetime': 1 }), { write: true }); }
    catch { return (await putBack(id)) ? 'unread' : 'stuck'; }
    // and the to-do, read again beside it: still as step 3 found it
    const [back, still] = await Promise.all([readRow(id).catch(() => undefined), readRow(todo).catch(() => undefined)]);
    if (!back || !/^sending$/i.test(back.State || '') || differs(back, r, ['Text', 'Send to', 'Target URL', 'Kind', 'To-do'])) return (await putBack(id)) ? 'changed' : 'stuck';
    if (!still || differs(still, t, ['Title', 'Status', 'Waiting on'])) { if (still) learn('todos', todo, still); return (await putBack(id)) ? (still === undefined ? 'unread' : 'changed') : 'stuck'; }
    learn('prepared', id, back);
    // 8. the choice, read again in both places as the last step: turned off or narrowed meanwhile, nothing goes
    if (!allows(await readChoice())) return (await putBack(id)) ? 'off' : 'stuck';
    return 'go';
  });
  if (why !== 'go') { lease?.stop?.(); return { ok: false, why: why || 'unread' }; }
  const check = placeOf(route, snap.target);
  const back = async (said) => { const ok = await enqueue(() => putBack(id)); lease.stop(); return ok ? { ok: false, why: said } : { ok: false, why: 'stuck', check }; };
  // 9. the hold is still the owner's, and this device's choice, read now, still allows it; then the one call: no
  // cache, no signal, waited for however long it takes
  if (!current()) return back('changed');
  if (!allows(localChoice())) return back('off');
  const { input } = sendCall(route, { text: snap.text });
  inFlight.add(id);
  let res, err = null;
  try { res = mcp.callTool(acct.server, acct.send, input); redraw(); res = await res; } catch (e) { err = e || {}; }
  inFlight.delete(id);
  if (err && NEVER_RAN.has(err.code)) { const r = await back('refused'); return r.why === 'refused' ? { ...r, cause: causeOf(err.code) } : r; }
  const got = err || res?.isError ? null : sentOf(res, route);
  if (!got) { lease.stop(); ended.set(id, { state: 'unsure' }); redraw(); console.warn('Today: a send did not say whether it went', err?.code); return { ok: false, why: 'unsure', check }; }
  ended.set(id, { state: 'sent', url: got.url });
  try { await writeAttempt(id, { state: 'sent', url: got.url, via, at: attempts.get(id)?.v?.at ?? Date.now(), went: Date.now() }); } catch { /* open there: never sent again, and this tab knows it went */ }
  lease.stop(); redraw();
  return { ok: true, url: got.url };
}
/** When a call begun from another page can no longer land: four minutes after it began (the attempt's time, else the
 * draft's Used at, a whole minute as Notion keeps it, counted to its end). */
const askFrom = (at, used) => Math.max(at?.at ?? 0, (Date.parse(iso(used) || '') || 0) + 60e3) + ASK_AFTER;
// A send another page made is being saved by that page: only after this long is its record one Fetch could not save.
const SAVING = 2 * 60e3;
const askTimers = new Map(); // draft id → { at, timer }: the next moment its state changes by itself
function redrawAt(id, at) {
  const t = askTimers.get(id); if (t && t.at <= at) return;
  clearTimeout(t?.timer);
  askTimers.set(id, { at, timer: setTimeout(() => { askTimers.delete(id); redraw(); }, at - Date.now() + 1000) });
}
function sendState(item) {
  const s = item?.start;
  if (s?.kind !== 'message' || !s.sending) return null;
  const id = pageId(s.prep), check = placeOf(s.route, s.url), end = ended.get(id), at = attemptOf(id);
  if (inFlight.has(id)) return { state: 'going', url: null, check };
  if (!end && at?.state === 'sent' && Date.now() < (at.went ?? 0) + SAVING) { redrawAt(id, at.went + SAVING); return { state: 'going', url: null, check }; }
  if (end?.state === 'sent' || at?.state === 'sent') return { state: 'sent', url: end?.url ?? at?.url ?? null, check };
  if (end) return { state: 'ask', url: null, check };
  if (at === undefined) return { state: 'going', url: null, check };
  const asks = askFrom(at, s.used);
  if (Date.now() >= asks) return { state: 'ask', url: null, check };
  redrawAt(id, asks);
  return { state: 'going', url: null, check };
}
function answerSend(prep, answer) {
  const id = pageId(prep);
  if (!id || !['sent', 'not'].includes(answer)) return Promise.resolve({ ok: false, why: 'changed' });
  // a page with no database of its own cannot tell whether a call is still waiting: it is answered where it was sent
  if (!sendCol) return Promise.resolve({ ok: false, why: 'device' });
  return enqueue(async () => {
    // the lease first: a page whose call still waits renews it, and nothing is changed under that call
    const lease = await takeLease(id);
    if (!lease) return { ok: false, why: 'unread' };
    if (lease.busy) return { ok: false, why: 'busy' };
    try {
      let r, at; try { r = await readRow(id); at = await readAttempt(id); } catch { return { ok: false, why: 'unread' }; }
      if (!r || !/^sending$/i.test(r.State || '')) { learn('prepared', id, r); return { ok: false, why: 'changed' }; }
      // asked only once the call can no longer land, and never of one known to have gone
      if (inFlight.has(id) || at?.state === 'sent' || (!ended.has(id) && Date.now() < askFrom(at, r['date:Used at:start']))) return { ok: false, why: 'changed' };
      if (answer === 'not') return (await putBack(id)) ? { ok: true } : { ok: false, why: 'stuck' };
      try { await writeAttempt(id, { state: 'sent', url: null, via: at?.via ?? null, at: at?.at ?? Date.now(), went: Date.now(), answered: true }); } catch { return { ok: false, why: 'unread' }; }
      ended.set(id, { state: 'sent', url: null });
      return { ok: true };
    } finally { lease.stop(); }
  });
}
/* ---------- blocking time ---------- */
// The declaration is authoritative. A named account still has to list the exact tool once.
async function calendarListing(input = blockCall({ day: todayKey(), s: 600, e: 630 }, { title: 'Busy', timeZone: zoneOf() }).input, read = false) {
  const name = typeof CFG.calendar === 'string' ? CFG.calendar : CFG.calendar?.server;
  try {
    const { servers } = await bounded(mcp.listTools(), LIMIT.read);
    const matches = servers.filter(s => name ? s.server === name : /(?:^|[^a-z0-9])google[ _-]+calendar(?:$|[^a-z0-9])/i.test(s.server))
      .flatMap(s => (s.tools || []).filter(t => t.name === 'create_event').map(tool => ({ s, tool })));
    if (matches.length !== 1 || !acceptsBlock(matches[0].tool.inputSchema, input)) return null;
    const { s } = matches[0];
    if (read && !s.tools.some(t => t.name === 'get_event' && acceptsBlock(t.inputSchema, { calendarId: 'primary', eventId: read }))) return null;
    return s.server;
  } catch { return null; }
}
let calendarServer, listingCalendar = false;
function calendarAccount() {
  if (calendarServer === undefined && !listingCalendar) {
    listingCalendar = true;
    calendarListing().then(server => { calendarServer = server; listingCalendar = false; app?.redraw?.(); });
  }
  return calendarServer;
}
function freezeBlock(t, slot) {
  const { day, s, e } = slot;
  return Object.freeze({ id: t.id, slot: Object.freeze({ day, s, e }), planned: !!t.slot?.set,
    account: calendarAccount(), timeZone: zoneOf(CFG.timezone), reader: zoneOf() });
}
const startOf = (day, min) => at(day, Math.floor(min / 60), min % 60).getTime();
function samePlan(row, snap) {
  const { day, s, e } = snap.slot;
  if (!snap.planned) return row['Plan set by'] !== 'Person';
  return row['Plan set by'] === 'Person' && Date.parse(iso(row['date:Plan start:start'])) === startOf(day, s) &&
    Date.parse(iso(row['date:Plan end:start'])) === startOf(day, e);
}
// Update one top-level field per to-do. A preference write never includes Calendar state.
// A null tombstone also masks an entry from an older page's nested map.
async function calendarValue(key, id, value) {
  if (!docRead || !doc) throw new Error('Private state unavailable');
  await putPrivate(() => ({ [key + '_' + id]: value }));
  if (value) (priv[key] ??= {})[id] = value; else if (priv[key]) delete priv[key][id];
}
const rememberBlock = (id, value) => calendarValue('calendarAttempts', id, value);
function reconcileCalendar(rows) {
  for (const row of rows || []) {
    const id = pageId(row.url), attempt = priv.calendarAttempts?.[id], saved = priv.calendarTimes?.[id];
    const closed = closedOf(row.Status), event = row['Calendar block ID'];
    if (attempt && (closed || (event && event === attempt.event?.id && row['Calendar block URL'] === attempt.event.url)))
      rememberBlock(id, null).catch(() => {});
    if (saved && (closed || event !== saved.eventId)) calendarValue('calendarTimes', id, null).catch(() => {});
  }
}
function busyAt(m, start, end, day) {
  if (/^declined$/i.test(m.RSVP || '')) return false;
  const from = m['date:Start:start'], to = m['date:End:start'] || from;
  if (m['All day'] === '__YES__') return m.RSVP !== 'Needs action' && from?.slice(0, 10) <= day && to.slice(0, 10) >= day;
  return Date.parse(iso(from)) < end && Date.parse(iso(to)) > start;
}
const why = reason => ({ ok: false, why: reason });
const invalid = code => ['invalid_params', 'invalid_arguments', 'validation_error', -32602].includes(code);
function calendarAnswer(response) {
  let answer = payloadOf(response);
  if (!answer?.event && !answer?.id && !answer?.eventId && response?.content?.[0]?.text) {
    try { answer = JSON.parse(response.content[0].text); } catch { return {}; }
  }
  return answer?.event || answer;
}
const pendingBlocks = new Set();
async function block(snap, current = () => true) {
  const { id, slot, account, timeZone } = snap;
  if (!timeZone) return why('zone');
  if (!account) { calendarServer = undefined; return why('account'); }
  if (pendingBlocks.has(id) || priv.calendarAttempts?.[id]) return why('unsure');
  pendingBlocks.add(id);
  try {
    await queue;
    const pending = held.get(id);
    if (pending) await pending.wait;
    return await enqueue(async () => {
      if (held.has(id) || !docRead) return why('read');
      const q = queries(CFG, todayKey()).find(q => q.key === 'meetings');
      const meetings = await readAll(q, { cache: FRESH });
      const row = await readRow(id);
      if (!row || closedOf(row.Status)) return why('closed');
      if (row['Calendar block ID'] || row['Calendar block URL']) return why('exists');
      if (!samePlan(row, snap) || !current() || snap.reader !== zoneOf() || timeZone !== zoneOf(CFG.timezone)) return why('changed');
      const start = startOf(slot.day, slot.s), end = startOf(slot.day, slot.e);
      if (!(start > Date.now() && end > start)) return why('past');
      const overlaps = time => time?.day === slot.day && time.s < slot.e && time.e > slot.s;
      if (meetings.some(m => busyAt(m, start, end, slot.day)) ||
          Object.values(priv.calendarTimes || {}).some(overlaps) ||
          Object.values(priv.calendarAttempts || {}).some(a => overlaps(a.slot))) return why('busy');
      const call = blockCall(slot, { title: textOf(row.Title) || latest.find(t => t.id === id)?.title, timeZone });
      if (account !== await calendarListing(call.input)) { calendarServer = undefined; return why('account'); }
      const stored = (await bounded(doc.get(), LIMIT.read)).data?.();
      const key = 'calendarAttempts_' + id;
      const previous = Object.hasOwn(stored || {}, key) ? stored[key] : stored?.calendarAttempts?.[id];
      if (previous) { priv.calendarAttempts[id] = previous; return why('unsure'); }
      // not remembered, nothing is made: a block whose answer is lost must be found again
      try { await rememberBlock(id, { state: 'unsure', slot }); } catch (e) { console.warn('Today: block not begun', e?.code || e); return why('read'); }
      if (!current() || start <= Date.now()) { await rememberBlock(id, null); return why('changed'); }
      let response;
      try { response = await bounded(mcp.callTool(account, call.tool, call.input), LIMIT.write); }
      catch (e) {
        if (invalid(e?.code)) { await rememberBlock(id, null); return why('invalid'); }
        if (['not_in_manifest','blocked_by_policy','approval_required','consent_required','not_granted','server_not_connected','server_not_found','needs_reauth'].includes(e?.code)) {
          await rememberBlock(id, null); calendarServer = undefined; return why('account');
        }
        return why('unsure');
      }
      const echo = calendarAnswer(response), event = eventOf(echo);
      if (response?.isError && invalid(response.code ?? echo?.error?.code ?? response.content?.[0]?.text)) {
        await rememberBlock(id, null); return why('invalid');
      }
      if (response?.isError || !event.id || !event.url) return why('unsure');
      if (!matchesBlock(echo, call.input, start, end)) {
        await rememberBlock(id, { state: 'mismatch', event, slot }); return why('mismatch');
      }
      await rememberBlock(id, { state: 'link', event, slot, account, input: call.input });
      return { created: true };
    }).then(result => result?.created ? retryLink(id, snap) : result || why(priv.calendarAttempts?.[id]?.state || 'read'));
  } finally { pendingBlocks.delete(id); }
}
async function retryLink(id, snap = null) {
  const attempt = priv.calendarAttempts?.[id];
  if (attempt?.state !== 'link' || !attempt.event) return why('unsure');
  const { event, slot } = attempt;
  try {
    await queue;
    const pending = held.get(id);
    if (pending) await pending.wait;
    const row = await readRow(id), t = latest.find(t => t.id === id);
    if (!row || !t || closedOf(row.Status)) return why('closed');
    if ((row['Calendar block ID'] && row['Calendar block ID'] !== event.id) || (row['Calendar block URL'] && row['Calendar block URL'] !== event.url)) return why('link');
    if (row['Calendar block ID'] !== event.id || row['Calendar block URL'] !== event.url) {
      if (!snap) {
        if (!attempt.input || !attempt.account || await calendarListing(attempt.input, event.id) !== attempt.account) return why('verify');
        const res = await bounded(mcp.callTool(attempt.account, 'get_event', { calendarId: 'primary', eventId: event.id }, { cache: false }), LIMIT.read);
        const found = calendarAnswer(res);
        if (res?.isError || found?.id !== event.id ||
            !matchesBlock(found, attempt.input, startOf(slot.day, slot.s), startOf(slot.day, slot.e))) return why('verify');
      }
      const after = { ...t, block: event };
      if (snap && !snap.planned && samePlan(row, snap)) {
        blocked(after, slot, event, todayKey());
      }
      change(t, after, true);
      await queue;
    }
    const back = await readRow(id);
    if (back?.['Calendar block ID'] !== event.id || back?.['Calendar block URL'] !== event.url) return why('link');
    await calendarValue('calendarTimes', id, { ...slot, eventId: event.id });
    await rememberBlock(id, null);
    learn('todos', id, back);
    read('calendar block');
    return { ok: true, event, slot };
  } catch { return why('link'); }
}

/* ---------- the person's Settings page ---------- */
// The person's choices: a private child page of the hub titled exactly Settings, one yaml block of one-line values
// (settings-page.mjs). It is the hub's own child (the hub the config names, hubPageUrl), never a page found anywhere
// else; its id is remembered in the private state, so the next visit fetches it beside the hub, and is used only once
// the hub lists it as its child. It is read after the record, so it never holds the first paint back, and again with
// each read the person or the clock starts. A change is one line, saved the way a to-do's change is: in the queue,
// decided from a fresh fetch of the page by id just before the write, and said saved only when a fetch after the write
// holds the line. The line Notion holds must be one the page knows (`mine`: the line the screen showed when the person
// made the change, and lines this page wrote or tried there since); any other is someone else's, newer: it is shown,
// and never written over. The write is update_content with the old line and the new one, each between its line
// breaks, so it can change that line alone, and changes nothing once Notion no longer holds the old line. A write
// refused or unanswered: the page fetches the page again (after a while, when it did not answer, as one that lands
// late shows by then); Notion holding the line is saved, else the change is not finished, with Retry, which decides
// again from a fresh fetch. A newer change of the same line waits for the one before it, and takes the place of one
// shown as not finished.
const SET = { state: 'reading', id: null, lines: null };
const setUnits = new Map(); // what a change is about ('key:<key>', 'area:<its line>') → its unit, until it is settled
const SETTINGS_TITLE = 'Settings';
let setReading = null;
const tellSettings = () => app?.settings?.();
/** A page's text as the connector's fetch gives it. A page Notion cannot find reads as null. */
async function pageText(id) {
  let res; try { res = await call('fetch', { id }); } catch (e) { if (missing(e)) return null; throw e; }
  let p = payloadOf(res);
  if (typeof p?.text !== 'string' && typeof res?.content?.[0]?.text === 'string') { try { p = JSON.parse(res.content[0].text); } catch { p = { text: res.content[0].text }; } }
  return String(p?.text ?? '');
}
function settled(state) { SET.state = state; tellSettings(); tidyAreas(); }
const hubOf = () => (/^__/.test(String(CFG.hubPageUrl || '')) ? null : pageId(CFG.hubPageUrl));
/** Read the Settings page: the hub's child titled Settings, fetched beside the hub when its id is remembered. A read
 * that fails keeps what was read before. */
function readSettings() {
  if (!mcp) return Promise.resolve();
  return (setReading ??= new Promise((done) => enqueue(async () => {
    try {
      const hub = hubOf();
      if (!hub) return settled('none');
      const known = priv.settingsPage || null, early = known ? pageText(known).catch(() => null) : null;
      const id = childOf(await pageText(hub), SETTINGS_TITLE);
      if (!id) { SET.id = null; SET.lines = null; return settled('none'); }
      const text = (id === known ? await early : null) ?? await pageText(id);
      if (text == null) { SET.id = null; SET.lines = null; return settled('none'); }
      if (priv.settingsPage !== id) { priv.settingsPage = id; touched.add('settingsPage'); keep(); }
      const block = blockOf(text);
      SET.id = id; SET.lines = block ? block.lines : null;
      settled(block ? 'ready' : 'broken');
    } catch (e) {
      console.warn('Today: Settings not read', e?.code, e?.message);
      if (SET.state !== 'ready') settled('failed');
    } finally { setReading = null; done(); }
  })));
}
/** The lines as the screen shows them: Notion's, with every change being saved or checked in place. */
function shownLines() {
  let lines = SET.lines;
  if (!lines) return null;
  for (const u of setUnits.values()) if (u.phase !== 'open') lines = withLine(lines, u.find(lines), u.line);
  return lines;
}
const HOURS = /^(?:[01]\d|2[0-3]):[0-5]\d-(?:[01]\d|2[0-3]):[0-5]\d$/;
const hoursOf = (v) => (typeof v === 'string' && HOURS.test(v) && v.slice(0, 5) < v.slice(6) ? v : null);
function settingsNow() {
  const lines = shownLines(), { values, areas } = lines ? valuesOf(lines) : { values: {}, areas: [] };
  return { state: SET.state, values, areas, hours: hoursOf(values.hours) || hoursOf(CFG.workingHours) };
}
/** Save `line` in place of `base` (the line the screen shows; null: the key is not there yet), found in the page's
 * lines by `find(lines, mine)`. `quiet`: the page's own tidying, which says nothing and is tried again later. */
function setLine(what, base, find, line, { quiet = false } = {}) {
  if (SET.state !== 'ready' || !SET.id) return Promise.resolve({ ok: false, why: 'none' });
  if (base === undefined) return Promise.resolve({ ok: false, why: 'unreachable' });
  // the same line asked again while it is being saved: saved when that one is, not before
  if (base === line) { const p = setUnits.get(what); return p && p.line === line && p.phase !== 'open' ? p.done : Promise.resolve({ ok: true }); }
  const prior = setUnits.get(what) || [...setUnits.values()].find((x) => x.line === base);
  const u = { what, line, quiet, page: SET.id, phase: 'running', mine: new Set([base, ...(prior ? [...prior.mine, prior.line] : [])]) };
  u.find = (lines) => find(lines, new Set([...u.mine, u.line]));
  u.done = new Promise((r) => { u.resolve = r; }); u.wait = new Promise((r) => { u.release = r; });
  if (prior) setUnits.delete(prior.what);
  setUnits.set(what, u); tellSettings();
  const run = async () => {
    // after the one before it is settled, the queue let go meanwhile (its check runs in the queue too)
    if (prior && (prior.phase === 'running' || prior.phase === 'checking')) { prior.wait.then(() => enqueue(run)); return; }
    if (prior?.phase === 'open') prior.gone = true;
    if (prior?.phase === 'open' && !prior.quiet) app.status({ kind: 'ok', id: `settings:${prior.what}`, title: 'Your newer change takes the place of the one not saved' });
    return driveSet(u);
  };
  enqueue(run);
  return u.done;
}
const holdsLine = (lines, u) => { const i = u.find(lines); return i >= 0 && lines[i].text === u.line; };
async function driveSet(u) {
  if (u.gone) return;
  u.phase = 'running';
  let page;
  // the page the change was made for must still be the hub's own Settings page: else nothing is written, Retry too
  try {
    const [hub, t] = await Promise.all([hubOf() ? pageText(hubOf()) : null, pageText(u.page)]);
    if (SET.id !== u.page || childOf(hub, SETTINGS_TITLE) !== u.page) { setOver(u, 'Your Settings page in Notion was moved or replaced since the page read it, so this change was not saved.', 'moved'); return readSettings(); }
    page = t == null ? null : blockOf(t);
  } catch (e) { u.err = e; return setOpen(u); }
  if (!page) return setOver(u, 'This setting is no longer on your Settings page in Notion, so your change was not saved.');
  SET.lines = page.lines;
  const i = u.find(page.lines), now = i >= 0 ? page.lines[i].text : i === -1 ? null : undefined;
  if (now === u.line) return setSaved(u);
  if (i === -2) return setOver(u, 'This setting is on your Settings page in Notion twice, so the page did not change it. Change it there.');
  if (!u.mine.has(now)) return setOver(u, 'This setting was changed in Notion since the page read it, so your change was not saved. Showing the newer one.', 'conflict');
  const edit = updateOf(page.lines, i, u.line);
  if (!edit) return setOver(u, 'This setting is written across two blocks on your Settings page in Notion, so the page did not change it. Change it there.');
  try { await call('notion-update-page', { page_id: u.page, command: 'update_content', content_updates: [edit] }, { write: true }); }
  catch (e) { u.err = e; u.late = !!e?.uncertain; return setHalt(u); }
  // an answer that looks like success proves nothing: the line counts as saved only once a fetch holds it
  let back; try { const t = await pageText(u.page); back = t == null ? null : blockOf(t); } catch (e) { u.err = e; u.late = true; return setHalt(u); }
  if (back && SET.id === u.page) SET.lines = back.lines;
  if (back && holdsLine(back.lines, u)) return setSaved(u);
  u.err = Object.assign(new Error('Notion did not hold the change after it answered'), { code: 'tool_error' });
  return setHalt(u);
}
/** The write was refused or did not answer: after a while (one that did not answer may land late), the page fetches
 * the page again and says what Notion holds. */
function setHalt(u) {
  u.phase = 'checking'; tellSettings();
  if (!u.quiet) app.status({ kind: 'note', id: `settings:${u.what}`, title: u.late ? 'Notion did not answer for this setting. Checking whether it took it…' : 'Notion did not take this setting. Checking what it holds…' });
  sleep(u.late ? SETTLE.update : 0).then(() => enqueue(async () => {
    if (u.gone) return;
    let page; try { const t = await pageText(u.page); page = t == null ? null : blockOf(t); } catch (e) { u.err = e; return setOpen(u); }
    if (page && SET.id === u.page) SET.lines = page.lines;
    if (page && holdsLine(page.lines, u)) return setSaved(u);
    setOpen(u);
  }));
}
/** Not finished: the screen shows what Notion holds, and Retry decides again from a fresh fetch. */
function setOpen(u) {
  u.phase = 'open'; u.release(); u.resolve({ ok: false, why: 'open' });
  if (u.quiet) setUnits.delete(u.what);
  else app.status({ kind: 'error', id: `settings:${u.what}`, title: `Not saved in Notion: ${trouble(u.err).title.toLowerCase()}. Showing what Notion holds; Retry saves it again.`, retry: () => retrySet(u) });
  tellSettings();
}
function retrySet(u) {
  if (u.gone || u.phase !== 'open') return;
  u.phase = 'checking'; tellSettings();
  app.status({ kind: 'note', id: `settings:${u.what}`, title: 'Saving to Notion again…' });
  enqueue(() => driveSet(u));
}
function setSaved(u) {
  if (setUnits.get(u.what) === u) setUnits.delete(u.what);
  u.phase = 'saved'; u.release(); u.resolve({ ok: true });
  if (u.err && !u.quiet) app.status({ kind: 'ok', id: `settings:${u.what}`, title: 'Saved to Notion' });
  tellSettings();
}
/** The change will not be saved (Notion holds someone else's newer line, or a line the page cannot reach): the screen
 * shows what Notion holds, and says so. */
function setOver(u, title, why = 'unreachable') {
  if (setUnits.get(u.what) === u) setUnits.delete(u.what);
  u.phase = 'over'; u.release(); u.resolve({ ok: false, why });
  if (!u.quiet) app.status({ kind: 'error', id: `settings:${u.what}`, title });
  tellSettings();
}
/** A top-level setting's line as the screen shows it: null when the block lacks it, undefined when it cannot be told. */
function settingLine(key) {
  const lines = shownLines(), i = lines ? keyAt(lines, key) : -1;
  return i >= 0 ? lines[i].text : i === -1 ? null : undefined;
}
/** One top-level setting, changed from `base`: the line the screen showed when the person began (typed words: when they
 * began typing, as a read may have brought a newer line since), else the one it shows now. */
function setting(key, value, base = settingLine(key)) {
  return setLine(`key:${key}`, base, (ls) => keyAt(ls, key), keyLine(key, value));
}
/** One area, shown as `line`: a new picture (`sticker`) or name (`name`; the name the to-dos still hold is kept as `was`
 * until no to-do holds it: tidyAreas), or `dropWas`. */
function setArea(line, { name, sticker, dropWas = false } = {}, opts) {
  const lines = shownLines();
  let entry; try { entry = JSON.parse(/\{.*\}/.exec(line)?.[0]); } catch { entry = null; }
  if (!lines || !entry || !lines.some((l) => l.text === line)) return Promise.resolve({ ok: false, why: SET.state === 'ready' ? 'conflict' : 'none' });
  const next = { ...entry };
  if (sticker) next.sticker = sticker;
  if (name && name !== entry.name) { next.name = name; if (next.was === undefined) next.was = entry.name; else if (next.was === name) delete next.was; }
  if (dropWas) delete next.was;
  return setLine(`area:${line}`, line, (ls, mine) => entryAt(ls, mine, entry.name), entryLine(next), opts);
}
/** A renamed area carries `was` until the run has moved its to-dos (it never writes to Settings): once no to-do row of
 * a whole read holds the old name (one under another, or closed weeks ago, too), nor any the page holds, it drops it. */
function tidyAreas() {
  if (SET.state !== 'ready' || !last || last.kept || readFailed) return;
  const held = new Set([...areasRead, ...[...(last.items || []), ...(last.ended || [])].map((t) => t.area).filter(Boolean)]);
  for (const a of settingsNow().areas) {
    if (!a.was || held.has(a.was) || [...setUnits.values()].some((u) => u.line === a.line)) continue;
    setArea(a.line, { dropWas: true }, { quiet: true });
  }
}

/* ---------- start ---------- */
async function boot() {
  if (!host?.use) { app.status({ kind: 'error', scene: 'door', title: 'Open this page on claude.ai', text: 'It reads your to-dos through your Notion connector, which only works inside Claude.' }); return; }
  privateRead = loadPrivate(); // read beside Notion: the first read waits for it only before it shows anything
  mcp = await host.use('mcp');
  if (!mcp) { app.status({ kind: 'error', scene: 'door', title: 'Notion is not reachable from here', text: 'Open this page on claude.ai, signed in to your work account, with the Notion connector added.' }); return; }
  // asked now, so an opened to-do does not wait for them and then move: whether its time can be blocked, and (with
  // sending on) the choice and the accounts
  calendarAccount(); privateRead.then(() => { if (sendCol && localChoice().mode !== 'off') sending(); });
  await read('open');
  // Back on the tab: read, unless a read landed in the last 20 seconds; then the read waits out the rest of them, so a
  // change made elsewhere in between still shows without waiting for the timer.
  document.addEventListener('visibilitychange', () => {
    clearTimeout(returnTimer);
    if (document.hidden || !last || (readFailed && Date.now() < limited)) return;
    const wait = RETURN_COOLDOWN - (Date.now() - lastReadAt);
    if (wait <= 0) read('return'); else returnTimer = setTimeout(() => { if (!document.hidden && last) read('return'); }, wait);
  });
  setInterval(() => { if (!document.hidden && last && !(readFailed && Date.now() < limited)) read('timer'); }, EVERY);
}

return {
  now: () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); },
  pref: (key) => priv[key] ?? undefined,
  setPref(key, value) {
    priv[key] = value ?? undefined;
    touched.add(key);
    if (!listKeys.includes(key)) return keep();
    keepLists();
  },
  seen(id) {
    priv.seen[id] = new Date().toISOString(); keep();
    const t = latest.find((x) => x.id === id);
    // cleared only while Notion still holds the reason the page showed (read just before): a newer one stays
    if (t?.n?.wake) {
      const wake = t.n.wake; t.n.wake = null; const op = clearWake(t, new Date().toISOString());
      enqueue(async () => {
        try { const r = await readRow(id); if (r?.['Wake reason'] === wake) await call(op.tool, op.input, { write: true }); }
        catch (e) { console.warn('Today: wake reason not cleared', e?.code); }
      });
    }
  },
  save,
  add,
  zone: () => (typeof CFG.timezone === 'string' && CFG.timezone && !CFG.timezone.startsWith('__') ? CFG.timezone : null),
  readFailed: () => readFailed,
  settings: settingsNow, setting, settingLine, setArea, readSettings,
  edit,
  draftable,
  deliver,
  sending, setSending, audience, freezeSend, preflight, dispatch, sendState, answerSend,
  block, freezeBlock, retryLink, calendarAccount, rememberBlock,
  relistCalendar() { calendarServer = undefined; calendarAccount(); },
  refresh: () => read('refresh'),
  retry: () => { app.status({ kind: 'reading', title: 'Fetching your to-dos', text: 'From Notion, through your connector.' }); return read('retry'); },
  start(a) { app = a; boot(); },
};
}
