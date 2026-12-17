// SHAPE. The schema in code: the person's Notion record (plugins/fetch/skills/setup/references/notion-schema.md, six
// databases) as the page reads it, and back. One module for what the record looks like: which rows the page reads and
// the SQL that reads them, those rows as the page's data, and a change on the page as the writes that save it. Pure:
// no DOM, no network, no clock but days.mjs's. The record module (index.mjs) is its caller; the stand-in for Notion
// (host/stand-in.mjs) answers from it.
//
// Interface:
//   queries(config, today)        the window's reads, each { key, ds, where, params, test }; `test` says in JavaScript
//                                 what `where` says in SQL
//   rowQuery(ds, id), actionQuery(ds, aid), keyQuery(ds, key)   one row by its page id, by the Action ID a write gave
//                                 it, or by the External key a to-do the page added carries
//   inputOf(q, after)             the connector's query-data-sources input for one page of a query
//   answer(q, rows, after)        what Notion's SQL returns for that page, from rows as SQL holds them (the stand-in)
//   toPage(raw, opts)             the rows read, as the page's data
//   toWrites(before, after, ctx)  a change on the page, as the writes that save it; clearWake(item, nowIso) the one
//                                 write the page sends outside a change
//   addTodo(words, ctx)           a to-do typed in Quick action, as the one write that creates its row
//   statusOf(item), STATUS        a to-do's Status, and Notion's names for the page's states
//   pageId, iso, list, multi, dsUrl, dsId   a row's values as the connector writes them
// Everything else is internal; forTests holds the row readers test/shape.test.mjs checks one by one.
//
// (Was two modules, map.mjs and queries.mjs. Their notes follow.)
//
// QUERIES. What the live page reads from Notion, and when (REPORT-BUILD.md, section 5): every open to-do, those closed
// in the last 14 days, the drafts ready for them, their sessions and activity, the automation's runs of the last week,
// and meetings from 14 days back to 28 ahead; and, on its own (`past`), the to-dos done 15 to 35 days back, which only
// Progress counts (five weeks is its longest range): read beside the rest so it lengthens no other read, and kept apart
// from the to-dos the page works with (toPage, below). Each is one SQL query on one database through the connector's query-data-sources tool, read a page of PAGE
// rows at a time, in url order. `test` says in JavaScript what the SQL says, so a stand-in for Notion (host/stand-in.mjs)
// answers exactly what Notion would. (The Daily Roll-up is not read: nothing on the page shows it yet. Reading it into Progress and the
// calendar's earlier weeks is for later.)
//
// The window's edges are days in the reader's time zone. Notion's SQL holds a time as UTC text ("2026-11-23
// 23:30:00Z") and a day as "2026-11-24", so an edge is two values: the instant its local midnight begins, for a
// property that carries a time, and the day itself, for one that does not.
//
// MAP. The Notion record to the object the page reads (the same object app/main.js reads), and a change on the page
// back to the Notion writes that save it. test/shape.test.mjs checks both ways.
//
// Rows arrive as the Notion connector's SQL mode returns them: one object per page, `url` for the page, a property's
// value under its name, a date under "date:<name>:start", a multi-select or relation as a JSON array in a string (or
// an array), a checkbox as "__YES__" / "__NO__". Times are read in the reader's own time zone (the browser's).
import { calendarLink } from './calendar.mjs';
import { DAY_END, DAY_START, addDays, at, dIdx, dayLabel, hasTime, isWorkday, keyOf, longestFree, minOfDay, now, stamp, tm, todayKey, weekday, workdays } from '../days.mjs';
import { ago, settledOf, whereShort } from '../text.mjs';
import { movedOf } from '../progress.mjs';
import { routeOf } from './send.mjs';

const PAGE = 50;
/** A data source's collection:// URL, from its id or its URL. */
export const dsUrl = (id) => (String(id).startsWith('collection://') ? String(id) : `collection://${id}`);
/** A data source's bare id, for creating a row in it. */
export const dsId = (id) => String(id).replace(/^collection:\/\//, '');

const raw = (row, name) => String(row[`date:${name}:start`] ?? '');
const has = (v) => v != null && v !== '';
/** The instant a local day begins, as Notion's SQL writes a time in UTC: "2026-11-23 23:00:00". */
const midnight = (day) => at(day, 0).toISOString().slice(0, 19).replace('T', ' ');
/** SQL: a date property is on or after (`>=`) or before (`<`) the local day whose edge is bound as two params
 * (midnight's instant, then the day). A value with a time is compared as an instant, a plain day as a day. */
const edge = (name, op) => `(CASE WHEN length("date:${name}:start") > 10 THEN datetime("date:${name}:start") ${op} datetime(?) ELSE "date:${name}:start" ${op} ? END)`;
/** The same comparison in JavaScript, for the stand-in and the tests. An empty or unreadable value is never inside. */
function onEdge(row, name, op, day) {
  const v = raw(row, name);
  if (!v) return false;
  if (v.length > 10) { const t = Date.parse(v.replace(' ', 'T')), m = at(day, 0).getTime(); return Number.isFinite(t) && (op === '>=' ? t >= m : t < m); }
  return op === '>=' ? v >= day : v < day;
}

/** The window's queries, for the settings' data sources and the day it is read. */
export function queries(cfg, today) {
  const back = addDays(today, -14), ahead = addDays(today, 29), B = [midnight(back), back], A = [midnight(ahead), ahead];
  const far = addDays(today, -35), F = [midnight(far), far]; // done to-dos, for Progress: five weeks, its longest range
  const week = addDays(today, -7), W = [midnight(week), week]; // the automation's last runs: a week covers a long weekend
  return [
    { key: 'todos', ds: cfg.todosDsId, params: [...B, ...B],
      where: `("Status" IS NULL OR "Status" NOT IN ('Done', 'Not mine') OR ${edge('Done at', '>=')} OR ("date:Done at:start" IS NULL AND ${edge('Last updated', '>=')}))`,
      test: (r) => !has(r.Status) || !['Done', 'Not mine'].includes(r.Status) || onEdge(r, 'Done at', '>=', back) || (!has(r['date:Done at:start']) && onEdge(r, 'Last updated', '>=', back)) },
    { key: 'prepared', ds: cfg.preparedDsId, params: [],
      where: `"State" IN ('Ready', 'Sending')`, // Sending: the page has begun to send it (docs/adr/0020)
      test: (r) => r.State === 'Ready' || r.State === 'Sending' },
    { key: 'sessions', ds: cfg.sessionsDsId, params: [...B],
      where: `("State" IS NULL OR "State" NOT IN ('Finished', 'Failed') OR ${edge('Updated at', '>=')})`,
      test: (r) => !has(r.State) || !['Finished', 'Failed'].includes(r.State) || onEdge(r, 'Updated at', '>=', back) },
    { key: 'events', ds: cfg.eventsDsId, params: [...B],
      where: `${edge('When', '>=')} AND ("Kind" IS NULL OR "Kind" NOT IN ('Automation run', 'Person edit'))`,
      test: (r) => onEdge(r, 'When', '>=', back) && !['Automation run', 'Person edit'].includes(r.Kind) },
    { key: 'runs', of: 'events', ds: cfg.eventsDsId, params: [...W], // a second read of the Events database (`of`: whose rows it reads)
      where: `"Kind" = 'Automation run' AND ${edge('When', '>=')}`,
      test: (r) => r.Kind === 'Automation run' && onEdge(r, 'When', '>=', week) },
    { key: 'meetings', ds: cfg.meetingsDsId, params: [...B, ...A],
      where: `${edge('Start', '>=')} AND ${edge('Start', '<')}`,
      test: (r) => onEdge(r, 'Start', '>=', back) && onEdge(r, 'Start', '<', ahead) },
    { key: 'past', of: 'todos', ds: cfg.todosDsId, params: [...F, ...B], // a second read of the To-dos database: done before the window, within five weeks
      where: `"Status" = 'Done' AND ${edge('Done at', '>=')} AND ${edge('Done at', '<')}`,
      test: (r) => r.Status === 'Done' && onEdge(r, 'Done at', '>=', far) && onEdge(r, 'Done at', '<', back) },
  ];
}

/** How many rows a page of a query could hold: each row's answer carries it, so a page that holds them all is known to
 * be the last without asking for an empty one (Notion's hourly limit counts every call). */
export const ROWS_LEFT = 'fetch_left';
/** The tool input for one page of one query: the rows whose url sorts after `after` (the last url of the page before),
 * fifty at a time, in url order. Paging by key, not by count: a row that leaves the set between two pages (closed,
 * moved out of the window) shifts nothing, so no row that stays is skipped. ('' starts at the first row.) */
export function inputOf(q, after = '') {
  const url = dsUrl(q.ds);
  return { data: { mode: 'sql', data_source_urls: [url], query: `SELECT *, COUNT(*) OVER () AS "${ROWS_LEFT}" FROM "${url}" WHERE (${q.where}) AND "url" > ? ORDER BY "url" LIMIT ${PAGE}`.replace(/\s+/g, ' ').trim(), params: [...q.params, after] } };
}

/** One row of a data source, by its page id (32 hex characters, no dashes), wherever it stands: for reading back a
 * write that was not confirmed, and a row the page created that the window has not returned. */
export const rowQuery = (ds, id) => ({ key: 'row', ds, params: [id], where: 'instr(replace("url", \'-\', \'\'), ?) > 0', test: (r) => String(r.url || '').replace(/-/g, '').includes(id) });
/** The row of a data source a write created, by the Action ID it was given (Sessions, Events): for finding a row
 * whose creation was not confirmed before making it again. (A new row shows in SQL only after a minute or so.) */
export const actionQuery = (ds, aid) => ({ key: 'action', ds, params: [aid], where: '"Action ID" = ?', test: (r) => r['Action ID'] === aid });
/** The to-do Quick action added, by the External key the page gave it (`fetch:<id>`): the To-dos database has no
 * Action ID, and the External key is the one the scheduled agent matches rows by. */
export const keyQuery = (ds, key) => ({ key: 'external', ds, params: [key], where: '"External key" = ?', test: (r) => r['External key'] === key });

/** The newest rows of Events, by when they were written: what the page asks instead of reading every list again. The
 * automation writes one for each run and each change, and every copy of the page one for each change made there. */
export const newsInput = (ds) => { const url = dsUrl(ds); return { data: { mode: 'sql', data_source_urls: [url], query: `SELECT "url", "createdTime" FROM "${url}" ORDER BY "createdTime" DESC LIMIT 20`, params: [] } }; };

/* The same rows through a database's saved view, which Notion's hourly limit does not count (its own refusal says so):
 * the view every database is made with, which holds every row. The rows come as SQL names them, the text in Notion's
 * markdown, and the page keeps those a query's `test` keeps. */
/** The address of a data source's database, as the hub page names it, or null. */
export const databaseIn = (hub, ds) => [...String(hub || '').matchAll(/<database\b[^>]*>/g)].map(([tag]) => (tag.includes(`data-source-url="${dsUrl(ds)}"`) ? /\surl="([^"]+)"/.exec(tag)?.[1] : null)).find(Boolean) ?? null;
/** The view of a database (as a fetch of it answers) that holds every row of `ds`: a table with no filter. Null: none. */
export function viewIn(text, ds) {
  for (const [, url, said] of String(text || '').matchAll(/<view url="(view:\/\/[0-9a-f-]+)">\s*(\{[\s\S]*?\})\s*<\/view>/g)) {
    let v; try { v = JSON.parse(said); } catch { continue; }
    if (v.type === 'table' && v.dataSourceUrl === dsUrl(ds) && !Object.keys(v).some((k) => /filter/i.test(k))) return url;
  }
  return null;
}
export const viewInput = (view, cursor) => ({ data: { mode: 'view', view_url: view, page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) } });
/** A view's row as SQL gives it: its text properties back from markdown, a link's address kept in Links and Related work. */
export function fromView(row) {
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    const words = typeof v === 'string' && !/^(?:url$|date:)/.test(k) && !/^(?:https?:\/\/\S+|__(?:YES|NO)__)$/.test(v) && !listed(v);
    out[k] = words ? textOf(v) ?? bareOf(v) : v;
  }
  return mendLinks(out, row);
}
/** Words that hold formatting, without it: bold, italics, struck out and code lose their marks (SQL gives none), a link
 * its address; a mark that is the character itself (escaped) stays. */
const bareOf = (v) => {
  const own = [], kept = v.replace(/\\(.)/g, (_, c) => `\uE000${own.push(c) - 1}\uE001`);
  const bare = kept.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/(\*\*|~~|`)(?=\S)([\s\S]*?\S)\1/g, '$2').replace(/(?<![\w*])\*(?=\S)([^*\n]*\S)\*(?![\w*])/g, '$1');
  return bare.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\uE000(\d+)\uE001/g, (_, i) => own[i]);
};
const listed = (v) => { if (!v.startsWith('[')) return false; try { return Array.isArray(JSON.parse(v)); } catch { return false; } };

/** What Notion's SQL returns for one page of a query, from rows as its index holds them: the rows the query keeps,
 * after the url `after`, in url order (SQL compares text byte by byte), PAGE at most. For the stand-in for Notion. */
export function answer(q, rows, after = '') {
  const keep = rows.filter(q.test).filter((r) => r.url > String(after ?? '')).sort((a, b) => (a.url < b.url ? -1 : a.url > b.url ? 1 : 0));
  return { results: keep.slice(0, PAGE).map((r) => ({ ...r, [ROWS_LEFT]: keep.length })), has_more: keep.length > PAGE };
}


/* ---------- reading a row ---------- */
/** A Notion page's id (32 hex characters, no dashes) from its URL or id. */
export function pageId(v) {
  const s = String(v || '');
  if (!s) return null;
  if (s.length === 32 && /^[0-9a-f]{32}$/i.test(s)) return s.toLowerCase();
  if (s.startsWith('https://www.notion.so/') && s.length === 54 && /^[0-9a-f]{32}$/i.test(s.slice(22))) return s.slice(22).toLowerCase();
  // a dashed UUID, else the last run of exactly 32 hex characters (a URL's slug may end in hex letters: "Abc-0123…")
  const dashed = [...s.matchAll(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi)].pop()?.[0];
  const plain = [...s.matchAll(/(?<![0-9a-f])[0-9a-f]{32}(?![0-9a-f])/gi)].pop()?.[0];
  return (dashed || plain || '').replace(/-/g, '').toLowerCase() || null;
}
/** A time as ISO 8601: SQL writes "2026-12-07 16:49:32Z". A plain day stays a day. */
export const iso = (v) => (v == null || v === '' ? null : String(v).trim().replace(/^(\d{4}-\d{2}-\d{2}) (\d)/, '$1T$2'));
/** A multi-select or relation: a JSON array in a string, an array, a comma list, or nothing. */
export function list(v) {
  if (v == null || v === '') return [];
  if (Array.isArray(v)) return v.map(String).filter(Boolean);
  const s = String(v).trim();
  if (s.startsWith('[')) { try { return JSON.parse(s).map(String).filter(Boolean); } catch { /* not JSON after all */ } }
  return s.split(',').map((x) => x.trim()).filter(Boolean);
}
const yes = (v) => v === true || v === '__YES__' || v === 'true' || v === 1;
const txt = (v) => (v == null ? null : String(v).trim() || null);
/** A time or a day, as ISO 8601, or null when it is not one: one malformed value must not stop the read. */
const valid = (v) => { const s = iso(v); return s && /^\d{4}-\d{2}-\d{2}/.test(s) && Number.isFinite(Date.parse(s)) ? s : null; };
const date = (row, name) => valid(row[`date:${name}:start`] ?? row[name]);
const num = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
/** A link is followed only when it is https (values from the record are data, never trusted markup). */
export const https = (u) => (/^https:\/\//i.test(String(u || '').trim()) ? String(u).trim() : null);
/** The last row of a text list: one item per line, or per semicolon when it is all on one line. */
const lines = (v) => String(v || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
const semis = (v) => String(v || '').split(/;|\r?\n/).map((x) => x.replace(/^[-•*]\s*/, '').trim()).filter(Boolean);

/** The page's six states, and Notion's names for them. */
export const STATUS = { todo: 'Not started', flight: 'In flight', waiting: 'Waiting', maybe: 'Maybe', done: 'Done', gone: 'Not mine' };
const STATE_OF = Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [v.toLowerCase(), k]));
const CLOSED = new Set(['done', 'gone']);

/** The tool a link opens in, by its host: the name of a kit logo, or null. */
const HOSTS = [['slack.com', 'slack'], ['notion.', 'notion'], ['linear.app', 'linear'], ['github.com', 'github'], ['figma.com', 'figma'], ['loom.com', 'loom'], ['zoom.us', 'zoom'], ['calendar.google', 'google-calendar'], ['mail.google', 'gmail'], ['drive.google', 'google-drive'], ['docs.google', 'google-drive'], ['meet.google', 'google-meet'], ['google.com', 'google'], ['claude.ai', 'claude'], ['webflow.', 'webflow'], ['atlassian.net', 'jira'], ['teams.microsoft', 'microsoft-teams'], ['outlook.', 'outlook'], ['discord.', 'discord'], ['asana.com', 'asana'], ['trello.com', 'trello'], ['cursor.', 'cursor']];
const toolOf = (url) => { let host = ''; try { host = new URL(url).host; } catch { return null; } return HOSTS.find(([h]) => host.includes(h))?.[1] || null; };
/** A tool named in the record (Events.Tool, Sessions.Tool) as a kit logo, or null. */
const LOGOS = { slack: 'slack', notion: 'notion', linear: 'linear', github: 'github', 'google calendar': 'google-calendar', calendar: 'google-calendar', gmail: 'gmail', claude: 'claude', 'claude code': 'claude-code', cursor: 'cursor', figma: 'figma', jira: 'jira', confluence: 'confluence', atlassian: 'atlassian', 'google drive': 'google-drive', drive: 'google-drive', 'google meet': 'google-meet', zoom: 'zoom', loom: 'loom', 'microsoft teams': 'microsoft-teams', teams: 'microsoft-teams', outlook: 'outlook', discord: 'discord', asana: 'asana', trello: 'trello', webflow: 'webflow' };
const logoOf = (name, url) => LOGOS[String(name || '').toLowerCase()] || toolOf(url);
/** What a to-do's links hold besides code, by the tool each lives in: a document, a design file, a video. The record
 * says a thing is linked, not who made it. */
/** Everything a finished to-do points at, as Work lists it under Related work & links: its tickets and pull requests, then its links. Once each. */
const pointsOf = (related, links) => { const seen = new Set(); return [...relatedOf(related).filter((k) => k.url).map((k) => ({ label: k.label, url: k.url, logo: toolOf(k.url), work: true })), ...linksOf(links)].filter((l) => !seen.has(l.url) && seen.add(l.url)); };

/** An area's sticker as the record has it, cut to its first character as a reader sees it (one emoji, however many
 * code points): the property is free text that the automation or anyone with the record can write, and the page
 * shows it beside every to-do of the area. */
const SEG = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const oneMark = (s) => { const first = SEG.segment(String(s || '').trim())[Symbol.iterator]().next().value?.segment || ''; return /[<>&"'\s]/.test(first) ? '' : first; };
/**
 * Each area's sticker, area → one emoji or null, from every row of the area (open, closed and done earlier): rows of
 * one area may carry different stickers, and the answer must hang neither on the order they were read in nor on
 * which row was touched last (every write to a row moves its `Last updated`). The sticker most of its open rows
 * carry; with no open row carrying one, the one most of its rows carry. Of two as common, the one on the row changed
 * last (`Last updated`, else when it was created). An area whose rows carry none has null: the page then goes by
 * the area's name (sets.mjs, folderOf), the one place words become pictures.
 *
 * An area's team (`Area team`, text beside `Area` on every row, as the sticker is) is read by the same rule, `field`
 * 'team': a team belongs to the area, so rows that disagree, or that were written before the record had the property,
 * are one area with one team. A record with no such property gives every area null.
 */
function areaValues(rows, field = 'sticker') {
  const byArea = new Map(), when = (t) => Date.parse(t.updated || t.created || '') || 0, latest = (list) => list.reduce((a, b) => (when(b) > when(a) ? b : a));
  for (const t of rows) if (t.area) { let list = byArea.get(t.area); if (!list) byArea.set(t.area, list = []); list.push(t); }
  const common = (list) => {
    const groups = new Map(); for (const t of list) groups.set(t[field], [...(groups.get(t[field]) || []), t]);
    return [...groups].sort(([x, a], [y, b]) => b.length - a.length || when(latest(b)) - when(latest(a)) || (x < y ? -1 : 1))[0][0];
  };
  const out = {};
  for (const [area, list] of byArea) {
    const marked = list.filter((t) => t[field]), open = marked.filter((t) => !CLOSED.has(t.state));
    out[area] = marked.length ? common(open.length ? open : marked) : null;
  }
  return out;
}

/** How much a to-do matters (`Impact`, set by the automation by the person's rules): high, medium, low, or null. */
const impactOf = (v) => ({ high: 'high', medium: 'medium', low: 'low' })[String(v ?? '').trim().toLowerCase()] || null;
/** One To-dos row, read. */
function todoOf(r) {
  const status = txt(r.Status);
  return {
    id: pageId(r.url), url: https(r.url) || r.url || null, title: txt(r.Title) || 'Untitled', status, state: STATE_OF[String(status || '').toLowerCase()] || 'todo',
    priority: txt(r.Priority), urgent: yes(r.Urgent), urgentReason: txt(r['Urgent reason']), due: keyOf(date(r, 'Due')), doOn: keyOf(date(r, 'Do on')),
    planStart: date(r, 'Plan start'), planEnd: date(r, 'Plan end'), planBy: txt(r['Plan set by']), blockId: txt(r['Calendar block ID']), blockUrl: calendarLink(r['Calendar block URL']) ? r['Calendar block URL'] : null, estimate: num(r.Estimate),
    area: txt(r.Area), sticker: oneMark(txt(r['Area sticker'])), team: txt(r['Area team']), type: txt(r.Type), project: txt(r.Project), projectKind: txt(r['Project kind']), impact: impactOf(r.Impact), side: txt(r.Side), origin: txt(r.Origin), source: txt(r.Source),
    people: list(r.People), waitingOn: txt(r['Waiting on']), waitingSince: date(r, 'Waiting since'),
    snoozeUntil: date(r, 'Snooze until'), stateBefore: txt(r['State before snooze']), wake: txt(r['Wake reason']),
    next: txt(r['Next step']), context: txt(r.Context), ...settledOf(r.Decided, r['Still open']), outcome: txt(r.Outcome),
    links: lines(r.Links), related: lines(r['Related work']),
    partOf: list(r['Part of']).map(pageId), parts: list(r.Parts).map(pageId), follows: list(r.Follows).map(pageId), meeting: list(r.Meeting).map(pageId),
    locked: list(r['Person-locked fields']), reasons: txt(r['Field reasons']), created: date(r, 'Created at') || valid(r.createdTime), updated: date(r, 'Last updated'), doneAt: date(r, 'Done at'),
    came: valid(r.createdTime) || date(r, 'Created at'), // when the row was written: `Created at` is the source's time, which can be days before
  };
}
const preparedOf = (r) => ({ id: pageId(r.url), url: r.url, headline: txt(r.Headline), todo: list(r['To-do']).map(pageId)[0] || null, kind: txt(r.Kind), text: r.Text == null ? '' : String(r.Text), to: txt(r.To), where: txt(r.Where), target: https(r['Target URL']), sendTo: txt(r['Send to']), state: txt(r.State), made: date(r, 'Made at'), expires: date(r, 'Expires at'), used: date(r, 'Used at') });
const sessionOf = (r) => ({ id: pageId(r.url), url: r.url, label: txt(r.Label) || 'Agent session', todo: list(r['To-do']).map(pageId)[0] || null, tool: txt(r.Tool), link: https(r.Link), state: txt(r.State), by: txt(r['Started by']), updated: date(r, 'Updated at'), result: txt(r.Result) });
const eventOf = (r) => ({ id: pageId(r.url), what: txt(r.What) || '', todo: list(r['To-do']).map(pageId)[0] || null, kind: txt(r.Kind), who: txt(r.Who), where: txt(r.Where), tool: txt(r.Tool), url: referenceUrl(r['userDefined:URL'] ?? r.URL), when: date(r, 'When'), wrote: valid(r.createdTime) || date(r, 'When') });
const meetingOf = (r) => ({ id: pageId(r.url), eventId: txt(r['Event ID']), title: txt(r.Title) || 'Busy', focus: /^focus$/i.test(txt(r.Kind) || ''), start: date(r, 'Start'), end: date(r, 'End'), allDay: yes(r['All day']), rsvp: txt(r.RSVP), attendees: list(r.Attendees), organizer: txt(r.Organizer), recurring: yes(r.Recurring), prep: txt(r.Prep), link: https(r['Meeting URL']), notes: referenceUrl(r['Notes URL']) });

/* ---------- the page's data from the record ---------- */
/** The automation's newest run, from its heartbeat row (automation-work-template.md, Step 7): when it ran, when the
 * run before it did (`prev`: what was written after that, the newest run brought; null with one run), and the sources
 * it could not read in full, each by its first word ("slack 6 channels (…)" is "Slack"), and every source its coverage
 * line names, the same way, in its order (`read`: "waiting threads", the run's own list, is no source). Null with no run. */
/** The shortfalls a heartbeat names, one per source. A cause stands in brackets and may hold a `;` of its own, so only
 * one outside them starts the next. */
const shortfalls = (tail) => { let deep = 0, at = 0; const out = []; for (let i = 0; i <= tail.length; i++) { const c = tail[i]; if (c === '(') deep++; else if (c === ')') deep = Math.max(0, deep - 1); else if (c === undefined || (c === ';' && !deep)) { out.push(tail.slice(at, i).trim()); at = i + 1; } } return out; };
function runOf(rows) {
  const runs = rows.map((r) => ({ what: txt(r.What) || '', when: date(r, 'When') })).filter((r) => r.when).sort((a, b) => String(a.when).localeCompare(String(b.when))), last = runs.pop();
  if (!last) return null;
  const tail = /;\s*errors:\s*(.+)$/i.exec(last.what), n = Number(/(\d+) source errors?/i.exec(last.what)?.[1] || 0);
  const missed = tail ? [...new Set(shortfalls(tail[1]).map((x) => x.split(/[\s(]/)[0]).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()))] : [];
  const cover = /·\s*read:\s*(.*?)(?:;\s*errors:|$)/i.exec(last.what)?.[1] || '', word = (x) => x.split(/[\s(]/)[0];
  const read = [...new Set(shortfalls(cover).map(word).filter((w) => w && !/^waiting$/i.test(w)).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()))];
  return { at: last.when, prev: runs.pop()?.when || null, time: tm(last.when), day: keyOf(last.when), missed: missed.length ? missed : n ? ['A source'] : [], read };
}

const first = (name) => String(name || '').trim().split(/\s+/)[0] || '';
/** A to-do's Links: one per line, "Label | URL". A bare URL is its own label. */
const linksOf = rows => rows.map(line => {
  const [label, target] = line.includes('|') ? line.split('|').map(s => s.trim()) : ['', line.trim()];
  const url = referenceUrl(target);
  if (!url) return null;
  return { label: label || (target !== url && plainIn(target)) || 'Link', url, logo: toolOf(url) };
}).filter(Boolean);
/** A to-do's Related work: one per line, "kind | label | state | url". */
const KID_STATE = { todo: 'todo', flight: 'flight', waiting: 'waiting', done: 'done' };
/** A session's State (notion-schema.md, Sessions) as the mark the page has for it: running, it needs you, finished;
 * one that failed is open again. */
/** The tools a session can name (Sessions' Tool, notion-setup.md); any other, or one not known, is Other. */
const TOOLS = ['Claude Code', 'Claude', 'Cursor'];
const RUN_STATE = { started: 'flight', running: 'flight', 'needs you': 'waiting', finished: 'done', failed: 'todo' };
/** The pull requests a to-do shipped: its Related work lines of kind `pr` that are done and have a link. */
const shippedOf = (rows) => relatedOf(rows).filter((k) => k.kind === 'pr' && k.state === 'done' && k.url).map(({ label, url }) => ({ label, url }));
const relatedOf = (rows) => rows.map((l) => { const [kind, label, state, url] = l.split('|').map((x) => x.trim()); return label ? { kind: ['ticket', 'pr', 'doc'].includes(kind) ? kind : 'ticket', label, state: KID_STATE[String(state || '').toLowerCase()] || 'todo', url: referenceUrl(url) } : null; }).filter(Boolean);
/* ---------- links Notion turned into mentions ---------- */
// A URL the automation writes into Links or Related work can come back from Notion as a mention (or a link on the
// words), and Notion's SQL drops a mention's target: the line comes back with its label and no URL. The connector's
// fetch of the row still has it, in Notion's markdown. So a row whose link line lost its URL is read again by its id,
// and each such line takes its URL back from the fetched text (index.mjs, read).
const LINKED = ['Links', 'Related work'];
/** SQL may leave "label | " or just the label, even beside a working link. Check each line.
 * A label prompts a read of the original row. Only a confirmed URL becomes a link. */
export function lostLink(row) {
  const missing = line => !referenceUrl(line.slice(line.lastIndexOf('|') + 1));
  return lines(row.Links).some(missing) || lines(row['Related work']).some(line => line.includes('|') && missing(line));
}
/** A URL property or link column can already contain the complete mention. Only unwrap a link
 * that fills the value: <mention-page url="…">, or <mention url="…">, the form first seen on 17 December 2026.
 * Never turn a URL mentioned in prose or in a link label into a destination. */
function referenceUrl(value) {
  const text = String(value ?? '').trim();
  const match = /^<(mention(?:-(?:page|database|data-source))?)\s(?:[^>]*?\s)?url="(?<url>https:\/\/[^"\s]+)"[^>]*(?:\/>|>[^<]*<\/\1>)$/i.exec(text)
    || /^\[[^\]]*\]\((?<url>https:\/\/[^)\s]+)\)$/i.exec(text);
  if (match) return match.groups.url.replace(/\\(.)/g, '$1').replace(/&amp;/g, '&');
  return /[\s<>]/.test(text) ? null : https(text);
}
/** A line of Notion's markdown as plain words: tags and a link's target gone, escapes undone. */
const plainIn = (m) => m.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '').replace(/\\(.)/g, '$1').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
/** A row's Links and Related work as the fetched row (`props`, the fetch's properties, in Notion's markdown) holds
 * them, each line in the form the automation writes ("label | … | URL"): a mention or a link on the words gives its
 * URL back as the line's last part. A property the fetch does not hold stays as SQL gave it. */
export function mendLinks(row, props) {
  const out = { ...row };
  for (const k of LINKED) {
    if (props?.[k] == null) continue;
    out[k] = String(props[k]).split(/<br\s*\/?>|\r?\n/).map((m) => {
      const bar = m.lastIndexOf('|');
      const target = m.slice(bar + 1).trim() || m.slice(0, bar).trim();
      const u = referenceUrl(https(target) ? plainIn(target) : target);
      const words = plainIn(m);
      if (!u) return m.trim();
      if (!words.includes('|')) return words && words !== u ? `${words} | ${u}` : u;
      const parts = words.split('|').map((x) => x.trim()); parts[parts.length - 1] = u; return parts.join(' | ');
    }).filter(Boolean).join('\n');
  }
  return out;
}

/** "Was due Mon 30 Nov", "Due today", "Due Wed". */
function dueOf(k, t0) {
  if (!k) return null;
  const near = (x) => (Math.abs(dIdx(x)) < 7 ? weekday(x) : dayLabel(x));
  return k <= t0 ? { late: true, text: k === t0 ? 'Due today' : `Was due ${near(k)}` } : { late: false, text: `Due ${near(k)}` };
}
const dayName = (k, t0) => (k === t0 ? 'Today' : dIdx(k) === 1 ? 'Tomorrow' : dayLabel(k));

/** What the person would start with, prepared ahead, from the record's Prepared rows: a message (`Reply`, `Nudge`,
 * `Email`), with its route when the row has a valid one (`route`, send.mjs: where Save draft puts it), or a sheet (`Brief`, `Prep`, `Decision`) to copy, each with its own copy button (`act`). A brief is started
 * in an agent once copied (`then`); a prep or a decision sheet is copied and read. */
const COPY = { brief: 'Copy brief', prep: 'Copy prep', decision: 'Copy decision' };
function startOf(t, { msg, sheet }, who) {
  if (msg) {
    const nudge = /^nudge$/i.test(msg.kind), email = /^email$/i.test(msg.kind), word = nudge ? 'nudge' : email ? 'email' : 'reply';
    const to = who(msg.to) || msg.to || 'them', where = msg.where || (email ? 'email' : 'Slack');
    // where it goes (send.mjs): a route the page can save a draft by, or show; a refused one leaves it Copy only
    const { route = null } = routeOf(msg.sendTo, msg.kind, msg.target);
    // `sending`: the page has begun to send it (its row is Sending since `used`), and may not know whether it went
    const sending = /^sending$/i.test(msg.state || '');
    return { kind: 'message', word, label: `${nudge ? 'Nudge' : email ? 'Email' : 'Reply'} to ${to} in ${where}`, text: msg.text, act: `Copy ${word}`, then: 'Mark sent', where, to, nudge, url: msg.target, prep: msg.id, route, sending, ...(sending ? { used: msg.used } : {}) };
  }
  const k = sheet ? String(sheet.kind).toLowerCase() : null;
  const s = sheet ? { copy: sheet.text, sheet: k, prep: sheet.id, to: k === 'brief' ? sheet.to || null : who(sheet.to) || sheet.to || null, where: sheet.where || null, url: sheet.target } : {};
  const act = k ? COPY[k] : 'Mark done', then = k === 'brief' ? 'Mark started' : null, type = String(t.type || '').toLowerCase();
  if (t.state === 'maybe') return { kind: 'decision', label: 'Is this yours?', text: t.next || t.context || '', act: 'It’s mine', then: null, ask: true };
  if (type === 'decision' || k === 'decision') return { kind: 'decision', label: 'To decide', text: t.next || '', act, then, ...s };
  if (type === 'review') return { kind: 'review', label: 'To review', text: t.next || '', act, then, ...s };
  if (type === 'meeting prep' || k === 'prep') return { kind: 'prep', label: 'Prep', text: t.next || '', act, then, ...s };
  if (k === 'brief') return { kind: 'agent', label: 'An agent can start', text: t.next || '', act, then, ...s };
  return { kind: 'do', label: 'Next step', text: t.next || '', act: 'Mark done', then: null };
}

/**
 * The page's data from the record's rows.
 *   raw   { todos, prepared, sessions, events, meetings }: arrays of rows as SQL returns them
 *   opts  { person: the person's full name, directory: { "<first name>": { name, title, img } }, readAt: ISO time
 *           of the read, seen: { <to-do id>: ISO time last opened }, since: ISO time before which nothing is unread }
 */
export function toPage(raw, opts = {}) {
  const t0 = todayKey(), nowAt = now(), person = String(opts.person || '').trim(), me = first(person).toLowerCase();
  const directory = opts.directory || {}, seen = opts.seen || {}, since = opts.since || null;
  const todos = (raw.todos || []).map(todoOf).filter((t) => t.id);
  const byId = new Map(todos.map((t) => [t.id, t]));
  const plain = (x) => String(x || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim(), last = (x) => plain(x).split(/\s+/).at(-1), isFull = (n) => /\s/.test(String(n || '').trim());
  /** Two names that can be one person: the same first name, and the same surname where both give one. */
  const sameOne = (a, b) => plain(first(a)) === plain(first(b)) && (!isFull(a) || !isFull(b) || last(a) === last(b));
  // a colleague who shares the owner's first name is not the owner
  const notMe = (n) => n && !sameOne(n, person);
  // First names more than one person in this read goes by: each of them is named in full.
  const byFirst = new Map();
  for (const n of [person, ...(raw.todos || []).flatMap((r) => list(r.People)), ...(raw.meetings || []).flatMap((r) => list(r.Attendees))]) if (isFull(n)) { const f = plain(first(n)); byFirst.set(f, (byFirst.get(f) || new Set()).add(last(n))); }
  const shared = (n) => (byFirst.get(plain(first(n)))?.size || 0) > 1;
  /** A person as the page names them: the directory's key (a first name) when it knows them, else their first name, or
   * as written when someone else goes by it too. A first name alone is taken as the directory's; a full name only when
   * the surname agrees, so nobody gets someone else's face: whoever no entry answers to gets a drawn one. */
  const byName = new Map(Object.entries(directory).map(([k, p]) => [plain(p.name), k]));
  const who = (n) => {
    if (!n) return null; const f = first(n), known = byName.get(plain(n));
    if (known) return known;
    if (directory[f]) return sameOne(directory[f].name, n) && (isFull(directory[f].name) || !isFull(n) || !shared(n)) ? f : n;
    return isFull(n) && !shared(n) && /^\p{Lu}/u.test(f) ? f : n;
  };

  // a message being sent is the to-do's message whatever else is ready, and the clock never expires it: whether it went
  // is still to be told
  const sendingOf = (p) => /^sending$/i.test(p.state || '') && /^(reply|nudge|email)$/i.test(p.kind || '');
  const prepared = (raw.prepared || []).map(preparedOf).filter((p) => p.todo && (sendingOf(p) || (/^ready$/i.test(p.state || '') && !(p.expires && new Date(p.expires) < nowAt))))
    .sort((a, b) => sendingOf(b) - sendingOf(a) || String(b.made || '').localeCompare(String(a.made || '')));
  const sessions = (raw.sessions || []).map(sessionOf).filter((s) => s.todo).sort((a, b) => String(a.updated || '').localeCompare(String(b.updated || '')));
  const calendar = (raw.meetings || []).map(meetingOf).filter((m) => m.start);
  const meetingsById = new Map(calendar.filter((m) => m.id).map((m) => [m.id, m]));
  /** A meeting still to come that the calendar draws: the ones a prep can show on. */
  const coming = (m) => !m.focus && !/^declined$/i.test(m.rsvp || '') && !!m.end && new Date(m.end) > nowAt;
  /** The meeting a to-do's Prep draft `p` is for, among those the to-do is linked to that are still to come (when none
   * is, among them all): the only one; of several, the one whose link is the draft's target, else the one its `Where`
   * names (`Meeting "<title>"`), when that is exactly one. Null when it cannot be told: the draft is then shown on no
   * meeting, and each keeps its own prep. With no draft to tell by, the first. */
  const meetingFor = (t, p) => {
    const linked = t.meeting.map((id) => meetingsById.get(id)).filter(Boolean), ahead = linked.filter(coming), among = ahead.length ? ahead : linked;
    if (among.length < 2 || !p) return among[0] || null;
    const named = /^Meeting\s+["“](.*)["”]\s*$/i.exec(p.where || '')?.[1].trim().toLowerCase();
    for (const is of [(m) => !!p.target && m.link === p.target, (m) => named != null && m.title.trim().toLowerCase() === named]) { const got = among.filter(is); if (got.length === 1) return got[0]; }
    return null;
  };
  /** Who said it, as the activity names them: the person as "You", the automation as Fetch, a runner as an agent, anyone
   * else by the name the record holds. `key`: the directory's key for their picture. */
  const speaker = (e) => (e.mine ? { who: 'You', key: null } : /^automation$/i.test(e.who || '') ? { who: 'Fetch', key: null, bot: true } : /^runner$/i.test(e.who || '') ? { who: 'Agent', key: null, bot: true } : { who: e.who || null, key: e.who ? who(e.who) : null });
  // Events: the person's own edits and the automation's heartbeats are not activity on a to-do. What the person said
  // in a source (`mine`) is: it tells what was asked of whom. It is in the trail, and never new to them.
  const isMe = (n) => !!person && !!n && n.toLowerCase() === person.toLowerCase();
  const events = (raw.events || []).map(eventOf).filter((e) => e.todo && e.when && !/^(person edit|automation run)$/i.test(e.kind || '')).map((e) => ({ ...e, mine: isMe(e.who) }))
    .sort((a, b) => String(a.when).localeCompare(String(b.when)));
  const others = events.filter((e) => !e.mine);
  const EMPTY = [];
  const indexByTodo = (rows) => {
    const m = new Map();
    for (const r of rows) {
      let arr = m.get(r.todo);
      if (!arr) { arr = []; m.set(r.todo, arr); }
      arr.push(r);
    }
    return m;
  };
  const preparedByTodo = indexByTodo(prepared);
  const sessionsByTodo = indexByTodo(sessions);
  const eventsByTodo = indexByTodo(events);
  const othersByTodo = indexByTodo(others);
  const todoOrder = new Map(todos.map((t, i) => [t.id, i]));
  const partOfChildren = new Map();
  for (const c of todos) {
    for (const pid of c.partOf) {
      if (pid === c.id) continue;
      let arr = partOfChildren.get(pid);
      if (!arr) { arr = []; partOfChildren.set(pid, arr); }
      arr.push(c);
    }
  }

  const childOf = (t) => t.partOf.some((p) => byId.has(p));
  /** A session the person started and then undid on the page (written Failed by the person) is no session at all. */
  const kept = (s) => !(/^failed$/i.test(s.state || '') && /^person$/i.test(s.by || ''));
  const kidsOf = (t) => {
    const fromPartOf = partOfChildren.get(t.id);
    let parts = EMPTY;
    if (fromPartOf?.length || t.parts.length) {
      if (!t.parts.length) parts = fromPartOf;
      else {
        const seenIds = new Set(), merged = [];
        if (fromPartOf) for (const c of fromPartOf) if (!seenIds.has(c.id)) { seenIds.add(c.id); merged.push(c); }
        for (const cid of t.parts) {
          if (cid === t.id || seenIds.has(cid)) continue;
          const c = byId.get(cid);
          if (c) { seenIds.add(cid); merged.push(c); }
        }
        merged.sort((a, b) => todoOrder.get(a.id) - todoOrder.get(b.id));
        parts = merged;
      }
    }
    const runs = (sessionsByTodo.get(t.id) || EMPTY).filter(kept);
    return [
      ...parts.map((p) => ({ kind: 'part', label: p.title, state: p.state === 'done' ? 'done' : p.state === 'waiting' ? 'waiting' : 'todo' })),
      ...runs.map((s) => ({ kind: 'agent', label: s.result ? `${s.label}: ${s.result}` : s.label, state: RUN_STATE[String(s.state || '').toLowerCase()] || 'flight', url: s.link, logo: logoOf(s.tool) || 'claude-code' })),
      ...relatedOf(t.related).map((k) => ({ ...k, logo: toolOf(k.url) })),
      ...t.follows.filter((f) => byId.has(f)).map((f) => ({ kind: 'follows', label: `Follows: ${byId.get(f).title}`, state: byId.get(f).state === 'done' ? 'done' : 'todo' })),
    ];
  };

  /** One to-do as the page holds it. */
  const itemOf = (t) => {
    // one message and one sheet at most: a decision sheet before a brief or a prep (Step 6 prepares the one that moves it furthest)
    const mine = preparedByTodo.get(t.id) || EMPTY, msg = mine.find((p) => /^(reply|nudge|email)$/i.test(p.kind || '')), sheet = mine.find((p) => /^decision$/i.test(p.kind || '')) || mine.find((p) => /^(brief|prep)$/i.test(p.kind || ''));
    const line = (e) => ({ where: whereShort(e.where || e.tool || ''), text: e.what || 'Link', when: stamp(e.when), url: e.url, logo: logoOf(e.tool, e.url), tool: e.tool || null, ...speaker(e), ...(e.mine ? { mine: true } : {}), at: e.when });
    const tEvents = eventsByTodo.get(t.id) || EMPTY, tOthers = othersByTodo.get(t.id) || EMPTY;
    const trail = tEvents.map(line), last = tOthers.length ? line(tOthers[tOthers.length - 1]) : undefined;
    const snoozed = t.snoozeUntil && new Date(t.snoozeUntil) > nowAt;
    const slot = /^person$/i.test(t.planBy || '') && t.planStart && hasTime(t.planStart) ? (() => { const s = minOfDay(t.planStart), e = t.planEnd && keyOf(t.planEnd) === keyOf(t.planStart) ? minOfDay(t.planEnd) : s + 30; return { day: keyOf(t.planStart), s, e: Math.max(e, s + 15), set: true }; })() : null;
    const runs = sessionsByTodo.get(t.id) || EMPTY, mineRun = runs.find((s) => /^person$/i.test(s.by || '') && /^(started|running)$/i.test(s.state || ''));
    const people = [...new Set(t.people.filter(notMe).map(who))];
    const lastSeen = seen[t.id] || since;
    let news = null;
    for (const e of tOthers) if (e.wrote && (!news || String(e.wrote) >= String(news.wrote))) news = e;
    const meet = meetingFor(t, /^prep$/i.test(sheet?.kind || '') ? sheet : null);
    const due = dueOf(t.due, t0);
    return {
      id: t.id, title: t.title, area: t.area, type: t.type, project: t.project, projectKind: t.projectKind, impact: t.impact, emoji: '',
      state: t.state, pri: t.priority ? t.priority.toLowerCase() : null, est: t.estimate,
      waitingOn: t.state === 'waiting' ? t.waitingOn : null, waitingSince: t.state === 'waiting' ? t.waitingSince : null, due, dueOn: t.due, urgent: t.urgent || !!due?.late, day: t.doOn, people,
      ready: t.doOn === t0 || !!msg, unread: !!last && (!lastSeen || String(last.at) > String(lastSeen)),
      act: last ? { where: last.where, text: last.text, ago: ago(last.at), logo: last.logo, who: last.who, key: last.key, ...(last.bot ? { bot: true } : {}) } : null,
      start: startOf(t, { msg, sheet }, who),
      ctx: t.context, decided: t.decided.length ? t.decided : null, openQ: t.open.length ? t.open : null,
      seen: t.created ? keyOf(t.created) : null, origin: t.origin ? t.origin.toLowerCase() : null, source: t.source ? t.source.split(/[ :(]/)[0].toLowerCase() : null,
      notion: https(t.url), kids: kidsOf(t), trail: trail.map(({ at: _, ...x }) => x),
      // every session in the order it was last updated, as the record holds it: the detail shows the newest as it stands
      runs: runs.filter(kept).map((s) => ({ label: s.label, logo: logoOf(s.tool) || (s.tool ? null : 'claude-code'), tool: /^other$/i.test(s.tool || '') ? 'An agent' : s.tool || 'Claude Code', state: String(s.state || 'started').toLowerCase(), by: /^person$/i.test(s.by || '') ? 'you' : 'runner', when: stamp(s.updated), result: s.result, url: s.link })),
      ...(meet ? { meet: { title: meet.title, day: keyOf(meet.start), s: hasTime(meet.start) ? minOfDay(meet.start) : null, e: meet.end && hasTime(meet.end) && keyOf(meet.end) === keyOf(meet.start) ? minOfDay(meet.end) : null, url: meet.link } } : {}),
      ...(t.outcome ? { outcome: t.outcome } : {}), ...(CLOSED.has(t.status ? STATE_OF[t.status.toLowerCase()] : '') && t.doneAt ? { closedAt: stamp(t.doneAt) } : {}),
      ...(/^manual$/i.test(t.source || '') && t.created ? { typed: { at: t.created, when: stamp(t.created) } } : {}), // the person added it, and when
      links: linksOf(t.links), slot, ...(t.blockId || t.blockUrl ? { block: { id: t.blockId || null, url: t.blockUrl || null } } : {}), ...(snoozed ? { snz: { day: keyOf(t.snoozeUntil), min: minOfDay(t.snoozeUntil) } } : {}),
      ...(t.state === 'flight' && mineRun ? { flightBy: 'you' } : {}),
      n: { url: t.url, status: t.status, locked: t.locked, wake: t.wake, side: t.side },
      // what the pup brings (main.js, fetched): when the record got it and from which tool, its latest activity and that
      // activity's tool, and the automation's own urgent mark with its reason
      fx: { came: /^manual$/i.test(t.source || '') ? null : t.came || null, // one the person added (in Quick action) was not fetched
         news: news?.wrote || null, entry: logoOf(t.source ? t.source.split(/[:(]/)[0].trim() : ''), tool: news ? logoOf(news.tool, news.url) : null, urgent: !!t.urgent, reason: t.urgentReason || null },
    };
  };
  const items = todos.filter((t) => !CLOSED.has(t.state) && !childOf(t)).map(itemOf);
  // Closed in the window, as the page would hold them closed: the card in focus, closed elsewhere, shows this (main.js,
  // adopt). Reopening one puts it back to Not started.
  const ended = todos.filter((t) => CLOSED.has(t.state) && !childOf(t)).map((t) => ({ ...itemOf({ ...t, state: 'todo' }), ...(t.state === 'done' ? { done: 'Done' } : { gone: true }), ended: true, n: { url: t.url, status: t.status, locked: t.locked, wake: t.wake, side: t.side } }));

  const week = addDays(t0, -7);
  /** When the automation closed a to-do: the time it wrote the Status change (the person's own closing writes none). */
  /** The automation's closing of a to-do: the Status change it wrote, the latest (the person's own closing writes none). */
  const closedBy = (t) => {
    let best = null;
    for (const e of eventsByTodo.get(t.id) || EMPTY) {
      if (/^status change$/i.test(e.kind || '') && e.wrote && (!best || String(e.wrote) >= String(best.wrote))) best = e;
    }
    return best;
  };
  // Done to-dos, for Progress: those in the window, and those done before it (`past`, read on its own: queries.mjs),
  // which are counted and nothing else: they are no part of the to-dos the page works with, above.
  const past = (raw.past || []).map(todoOf).filter((t) => t.id && !byId.has(t.id)), known = new Set([...byId.keys(), ...past.map((t) => t.id)]);
  // Newest first, by the instant each was done: the page writes `Done at` in UTC and the automation with the person's
  // offset, so the texts do not sort as times.
  const at_ = (v) => Date.parse(v) || 0;
  /** What a finished to-do moved, when its Field reasons hold the whole line of evidence and name one of its People:
   * the parts as written, the person as the page names them, and the mark of the tool the link leads to. */
  const provenOf = (t) => { const m = movedOf(t.reasons, t.people.filter(notMe)); return m ? { ...m, who: who(m.person), logo: toolOf(m.url) } : null; };
  const closed = [...todos, ...past].filter((t) => t.state === 'done' && t.doneAt && !t.partOf.some((p) => known.has(p))).map((t) => ({ t, day: keyOf(t.doneAt) }))
    .filter(({ day }) => day && day <= t0).sort((a, b) => b.day.localeCompare(a.day) || at_(b.t.doneAt) - at_(a.t.doneAt))
    .map(({ t, day }) => {
      const e = closedBy(t), entry = logoOf(t.source ? t.source.split(/[:(]/)[0].trim() : '');
      return { id: t.id, title: t.title, area: t.area, type: t.type, project: t.project, projectKind: t.projectKind, impact: t.impact, outcome: t.outcome, when: dayName(day, t0), day, at: e?.wrote || null, tool: e ? logoOf(e.tool, e.url) : entry, seen: t.created ? keyOf(t.created) : null, origin: t.origin ? t.origin.toLowerCase() : null, source: t.source ? t.source.split(/[ :(]/)[0].toLowerCase() : null, prs: shippedOf(t.related), links: pointsOf(t.related, t.links),
        // for Track progress: who it was with (never the owner), the tool it came in through, the tool the automation
        // closed it in (its own closing; the owner's leaves none), and the evidence of what it moved (progress.mjs, movedOf)
        people: [...new Set(t.people.filter(notMe).map(who))], entry, closedIn: e ? logoOf(e.tool, e.url) : null, moved: provenOf(t) };
    });
  const done = closed.filter((x) => x.day > week).map(({ id, title, area, outcome, when, day }) => ({ id, title, area, outcome, when, day }));

  // The calendar: fifteen working days; meetings by the minute (not declined, not all day), all-day ones by title, and
  // the person's focus blocks (Kind = Focus) on their own: they are time kept for work, never a meeting.
  // A time the person blocked from the page (Block this time) comes back from their calendar as a focus block: it is
  // the to-do's own time, drawn as the to-do, so the event that is one open to-do's block is not drawn again.
  const blocked = new Map(items.filter(t => t.block?.id && !t.done && !t.gone).map(t => [t.block.id, t]));
  const cal = calendar.filter(m => {
    if (/^declined$/i.test(m.rsvp || '')) return false;
    const owner = blocked.get(m.eventId);
    if (!owner || !m.focus || m.allDay || !m.end) return true;
    const time = owner.blockTime = { day: keyOf(m.start), s: minOfDay(m.start), e: minOfDay(m.end) };
    const plan = owner.slot;
    return !plan?.set || time.day !== keyOf(m.end) || plan.day !== time.day || plan.s !== time.s || plan.e !== time.e;
  });
  const meetings = cal.filter((m) => !m.focus || m.allDay || !hasTime(m.start)), focus = cal.filter((m) => m.focus && !m.allDay && hasTime(m.start));
  const allDayMeetings = [], timedMeetingsByDay = new Map(), focusByDay = new Map();
  const visibleDays = workdays(15);
  for (const m of [...meetings, ...focus]) {
    const a = keyOf(m.start), b = m.end ? keyOf(m.end) : a;
    if (m.allDay || !hasTime(m.start)) { allDayMeetings.push({ m, title: m.title, a, b }); continue; }
    const index = m.focus ? focusByDay : timedMeetingsByDay;
    for (let k = a < addDays(t0, -13) ? addDays(t0, -13) : a; k <= b && k <= visibleDays.at(-1); k = addDays(k, 1)) {
      if (k !== a && k === b && !minOfDay(m.end)) break;
      if (!index.has(k)) index.set(k, []);
      index.get(k).push(m);
    }
  }
  // Read a meeting's own prep or the live draft on its linked to-do. A review of an unrelated
  // document can also have Kind = Prep, so only use drafts addressed to the meeting. A to-do linked to several
  // meetings gives its draft to the one the draft is for (meetingFor), never to them all.
  const meetingDrafts = new Map();
  for (const p of prepared) {
    const t = byId.get(p.todo);
    if (!t || CLOSED.has(t.state) || p.kind !== 'Prep' || !p.text.trim() || !/^Meeting /i.test(p.where || '')) continue;
    const m = meetingFor(t, p);
    if (m && !meetingDrafts.has(m.id)) meetingDrafts.set(m.id, p);
  }
  // A prep's connections: the open to-dos linked to its meeting (`todos`), the one its draft is on first.
  const todosByMeeting = new Map();
  for (const t of todos) if (!CLOSED.has(t.state)) for (const id of t.meeting) { let arr = todosByMeeting.get(id); if (!arr) { arr = []; todosByMeeting.set(id, arr); } arr.push(t.id); }
  /** A calendar entry as its panel shows it, on day `k`: what the record holds for it, each part only when it is there. `todos`:
   * the open to-dos linked to it, the one its prep draft is on first. `organizer`: true when it is the person's own. */
  const calEntryOf = (m, k) => {
    const draft = meetingDrafts.get(m.id);
    const fromDay = keyOf(m.start), all = m.allDay || !hasTime(m.start);
    const end = m.end && keyOf(m.end), toDay = all && end > fromDay ? addDays(end, -1) : end || fromDay;
    const url = !m.focus || calendarLink(m.link) ? m.link : null;
    return { id: m.id, day: k, fromDay, toDay, from: all ? null : tm(m.start), until: !all && m.end ? tm(m.end) : null, title: m.title, kind: m.focus ? 'focus' : 'meeting', rsvp: m.rsvp || null, recurring: m.recurring, url, notes: m.notes,
      people: m.attendees.filter(notMe).map(who), organizer: m.organizer ? (notMe(m.organizer) ? who(m.organizer) : true) : null,
      todos: [...new Set([draft?.todo, ...(todosByMeeting.get(m.id) || EMPTY)].filter(Boolean))] };
  };
  const block = (k) => (m) => {
    const s = keyOf(m.start) === k ? minOfDay(m.start) : 0, e = m.end && keyOf(m.end) === k ? minOfDay(m.end) : m.end ? 24 * 60 : s + 30;
    const b = { s, e, at: keyOf(m.start) === k ? tm(m.start) : '00:00', title: m.title, cal: m.id ? calEntryOf(m, k) : null };
    const draft = meetingDrafts.get(m.id), text = draft?.text || m.prep;
    if (text && m.id && !m.focus && m.end && new Date(m.end) > nowAt) {
      b.prep = { id: m.id, day: k, text, url: m.link, people: b.cal.people, draft: draft?.id, todo: draft?.todo, todos: b.cal.todos };
    }
    return b;
  };
  const everyDay = visibleDays.map((k) => ({
    key: k, label: dayName(k, t0), short: dayLabel(k),
    // an all-day meeting covers its first day up to, not including, its end day (as calendars write it)
    allDay: allDayMeetings.filter(({ a, b }) => k === a || (a < k && k < b)).map((m) => m.title),
    // the same, each with its panel's details (calEntryOf), at the same place in the list
    allDayEntries: allDayMeetings.filter(({ a, b }) => k === a || (a < k && k < b)).map(({ m }) => (m.id ? { ...calEntryOf(m, k), allDay: true } : null)),
    meetings: (timedMeetingsByDay.get(k) || EMPTY).map(block(k)).sort((a, b) => a.s - b.s),
    focus: (focusByDay.get(k) || EMPTY).map(block(k)).sort((a, b) => a.s - b.s),
  }));
  const readTo = cal.map((m) => keyOf(m.start)).filter(Boolean).sort().pop() || t0;
  // The working days behind, back to the first the read holds (14), with their meetings: how many, and the longest
  // stretch from 9:00 to 18:00 none of them covers. Track progress tells a focused day from a scattered one by it.
  const met = [];
  for (let k = addDays(t0, -13); k <= t0; k = addDays(k, 1)) {
    if (!isWorkday(k)) continue;
    const blocks = (timedMeetingsByDay.get(k) || EMPTY).map(block(k)); // a focus block is no meeting: it leaves the day focused
    met.push({ day: k, n: blocks.length, free: longestFree(blocks, DAY_START, DAY_END) });
  }

  const named = new Set([...items.flatMap((t) => [...t.people, t.start.to]), ...closed.flatMap((x) => [...x.people, x.moved?.who])].filter(Boolean));
  const mine = person && directory[who(person)] ? who(person) : person; // the person's own key in the directory: their picture is theirs too
  const people = Object.fromEntries([...named, mine].filter((n) => directory[n]).map((n) => [n, directory[n]]));
  const areas = areaValues([...todos, ...past]); // an area only earlier done work is in keeps its sticker too
  // A to-do's team is its area's (ADR 0018): read for the area whole, then put on each to-do, open, closed and done
  // earlier, so Work groups by it and Track progress draws it. No area, no team.
  const teams = areaValues([...todos, ...past], 'team');
  for (const x of [...items, ...ended, ...closed]) x.team = (x.area && teams[x.area]) || null;
  const readAt = opts.readAt || nowAt.toISOString();
  const run = runOf(raw.runs || []);
  return {
    today: t0, dateLine: dayLabel(t0), now: nowAt.getHours() * 60 + nowAt.getMinutes(), asOf: `${dayLabel(keyOf(readAt))}, ${tm(readAt)}`,
    items, ended, days: everyDay.slice(0, 5), done, ahead: everyDay.slice(5), readTo, closed, met, people, areas, teams, run, me: mine || null,
  };
}

/* ---------- a change on the page, as Notion writes ---------- */
/** What a to-do's Status is on the page: closed, else its state. */
export const statusOf = (t) => (t.done ? STATUS.done : t.gone ? STATUS.gone : STATUS[t.state] || STATUS.todo);
const isoAt = (day, min) => at(day, Math.floor(min / 60), min % 60).toISOString();
const sameSlot = (a, b) => (!a?.set && !b?.set) || (!!a?.set && !!b?.set && a.day === b.day && a.s === b.s && a.e === b.e);
const sameSnz = (a, b) => (!a && !b) || (!!a && !!b && a.day === b.day && a.min === b.min);
/** A date property: its start, and whether it has a time; null clears it. */
function setDate(props, name, value, { time = true } = {}) {
  props[`date:${name}:start`] = value ?? null;
  if (value != null) props[`date:${name}:is_datetime`] = time ? 1 : 0;
}
/** A multi-select's value, as the connector's update tool takes it. */
export const multi = (values) => JSON.stringify([...new Set(values)]);

/**
 * The writes that save one change: for each to-do that differs between `before` and `after` (arrays of the page's
 * items), the to-do's own properties (with Person-locked fields grown where the schema says an edit locks), the rows
 * of other databases it touches (a draft marked used, a session started), and one Events row.
 *   ctx  { person, nowIso, uid(): unique id, ds: { todos, prepared, events, sessions }, locked(id): fields this page
 *          already locked, session(id): the Sessions page this page started for the to-do, if any, titled: id → the
 *          title a rename was begun from, when a read may have brought another since }
 * Returns [{ tool, input, todo, ds?, key?, main?, locks?, wake?, titled?, need?, copied?, copyOf?, cancel?, withCancel?, event? }], in the order they should
 * run: per to-do, its own write first (`main`: the change itself, `locks`: the fields it locks), then the other rows,
 * then its event (`event`). `ds` is the data source an update's row is in; `key` marks a created row whose id the
 * caller keeps (session:<to-do id>). Every created row (a session, an Events line) carries its own Action ID, by which a
 * create that was not confirmed is found before it is made again. The record (index.mjs) reads each row just before
 * writing it and decides from what Notion holds: the to-do's locks are the ones it holds now with this change's added;
 * a write to another row is sent only while that row holds `need`; a session's cancel (`cancel`) that is not sent
 * takes its brief's return (`withCancel`) with it.
 *
 * A session is started only when `flightBy` appears (Mark started) and cancelled only when it goes (Undo, Put back):
 * a change of state alone never touches a session or its brief. A session that has moved on is left as it is.
 */
export function toWrites(before, after, ctx) {
  const ops = [], was = new Map(before.map((t) => [t.id, t]));
  const nowIso = ctx.nowIso;
  for (const a of after) {
    const b = was.get(a.id); if (!b || b === a) continue;
    const page = a.n?.url || a.notion; if (!page) continue;
    const props = {}, locks = [], what = [], own = [];
    const sb = statusOf(b), sa = statusOf(a), closed = (s) => s === STATUS.done || s === STATUS.gone;
    // 1. ticked done, a state, not mine
    if (sb !== sa) {
      props.Status = sa; locks.push('Status');
      if (closed(sa)) { setDate(props, 'Done at', nowIso); what.push(sa === STATUS.done ? 'Marked done' : a.removed ? 'Deleted on the page' : 'Marked not mine'); }
      else if (closed(sb)) { setDate(props, 'Done at', null); what.push(`Put back to ${sa}`); }
      else what.push(`Set to ${sa}`);
      if (sb === STATUS.waiting && sa !== STATUS.waiting && !closed(sa)) { props['Waiting on'] = null; setDate(props, 'Waiting since', null); }
    }
    // Waiting: on whom, and since when. A message just sent starts the wait now, even on a to-do already waiting; a
    // wait put back (Undo, "Put back") keeps the time it began, which the to-do carries (waitingSince).
    const sent = b.start?.kind === 'message' && a.start?.kind !== 'message', unsent = a.start?.kind === 'message' && b.start?.kind !== 'message';
    if (sa === STATUS.waiting && (sb !== sa || sent || unsent || (a.waitingSince ?? null) !== (b.waitingSince ?? null))) {
      if (a.waitingOn) { props['Waiting on'] = a.waitingOn; locks.push('Waiting on'); }
      setDate(props, 'Waiting since', sent ? nowIso : a.waitingSince || nowIso);
    } else if (sa === STATUS.waiting && a.waitingOn !== b.waitingOn) { props['Waiting on'] = a.waitingOn || null; locks.push('Waiting on'); what.push('Changed who it waits on'); }
    // 2. snooze (snooze is not a state: the state it had is kept beside it)
    if (!sameSnz(a.snz, b.snz)) {
      if (a.snz) { setDate(props, 'Snooze until', isoAt(a.snz.day, a.snz.min)); props['State before snooze'] = sa; what.push(`Snoozed until ${a.snz.day} ${String(Math.floor(a.snz.min / 60)).padStart(2, '0')}:${String(a.snz.min % 60).padStart(2, '0')}`); }
      else { setDate(props, 'Snooze until', null); props['State before snooze'] = null; what.push('Woken'); }
    }
    if (b.n?.wake && !a.n?.wake) props['Wake reason'] = null;
    // 3. a message marked sent, or a draft dismissed: the Prepared row says so
    const prepB = b.start?.prep, prepA = a.start?.prep;
    const P = ctx.ds?.prepared, S = ctx.ds?.sessions;
    // sent from the page (`sentHere`): its draft goes from Sending to Used, whatever its words now
    const here = sent && !!a.sentHere && !b.sentHere;
    if (here && prepB) own.push(when(update(prepB, { State: 'Used', ...dates({ 'Used at': nowIso }) }, a.id, [], P), { State: 'Sending' }));
    // a draft is marked used only while it still holds the words the person copied (`copied`: the source compares them)
    else if (sent && prepB) { own.push({ ...when(update(prepB, { State: 'Used', ...dates({ 'Used at': nowIso }) }, a.id, [], P), { State: 'Ready' }), copied: b.start.text ?? '', copyOf: 'draft' }); what.push(`Marked sent to ${b.start.to}`); }
    else if (unsent && prepA) { own.push(when(update(prepA, { State: 'Ready', ...dates({ 'Used at': null }) }, a.id, [], P), { State: 'Used' })); what.push('Marked not sent'); }
    if (a.start?.dismissed && !b.start?.dismissed && prepA) { own.push(when(update(prepA, { State: 'Dismissed' }, a.id, [], P), { State: 'Ready' })); what.push('Dismissed a draft'); }
    else if (b.start?.dismissed && !a.start?.dismissed && prepA) { own.push(when(update(prepA, { State: 'Ready' }, a.id, [], P), { State: 'Dismissed' })); what.push('Brought a draft back'); }
    // 4. started by the person: a Sessions row says so, and the brief it started from is used
    // the brief it started from is used; a prep or decision sheet stays ready to read
    const brief = a.start?.kind !== 'message' && (a.start?.sheet ?? 'brief') === 'brief' ? a.start?.prep : null;
    if (a.flightBy && !b.flightBy) {
      own.push({ tool: 'notion-create-pages', todo: a.id, key: `session:${a.id}`, input: { parent: { data_source_id: ctx.ds.sessions }, pages: [{ properties: { Label: a.title, 'Action ID': `page-${ctx.uid()}`, 'To-do': [page], Tool: TOOLS.includes(a.startedIn) ? a.startedIn : 'Other', State: 'Started', 'Started by': 'Person', ...dates({ 'Updated at': nowIso }) } }], allow_async: false } });
      if (brief) own.push({ ...when(update(brief, { State: 'Used', ...dates({ 'Used at': nowIso }) }, a.id, [], P), { State: 'Ready' }), ...(b.start?.copy != null ? { copied: b.start.copy, copyOf: 'brief' } : {}) });
      what.push('Marked started');
    } else if (b.flightBy && !a.flightBy) {
      // cancelled only while it is still the page's own Started, with no result; its brief goes back with it
      const s = ctx.session?.(a.id);
      if (s) own.push({ ...when(update(s, { State: 'Failed', Result: 'Undone on the page', ...dates({ 'Updated at': nowIso }) }, a.id, [], S), { State: 'Started', Result: null }), cancel: true });
      if (brief) own.push({ ...when(update(brief, { State: 'Ready', ...dates({ 'Used at': null }) }, a.id, [], P), { State: 'Used' }), ...(s ? { withCancel: true } : {}) });
      what.push('Marked not started');
    }
    // 5. a plan: a time the person set, or a day
    if (!sameSlot(a.slot, b.slot)) {
      if (a.slot?.set) { setDate(props, 'Plan start', isoAt(a.slot.day, a.slot.s)); setDate(props, 'Plan end', isoAt(a.slot.day, a.slot.e)); props['Plan set by'] = 'Person'; locks.push('Plan'); what.push(`Planned ${a.slot.day}`); }
      else { setDate(props, 'Plan start', null); setDate(props, 'Plan end', null); props['Plan set by'] = null; what.push('Unplanned'); }
    }
    // A snapshot or a plan edit can never remove a Calendar association.
    if (a.block?.id && calendarLink(a.block.url) && (a.block.id !== b.block?.id || a.block.url !== b.block?.url)) {
      props['Calendar block ID'] = a.block.id; props['Calendar block URL'] = a.block.url;
      what.push(`Blocked ${a.slot ? `${a.slot.day} ${hhmm(a.slot.s)}–${hhmm(a.slot.e)}` : 'its time'} in Google Calendar from the page`);
    }
    if ((a.day || null) !== (b.day || null)) { setDate(props, 'Do on', a.day || null, { time: false }); locks.push('Do on'); if (!what.some((w) => w.startsWith('Planned'))) what.push(a.day ? `Moved to ${a.day}` : 'No day'); }
    // 6. edits to priority, area, type, due day, estimate
    const edit = (field, va, vb, value) => { if ((va ?? null) !== (vb ?? null)) { props[field] = value; locks.push(field); what.push(`Changed ${field.toLowerCase()}`); } };
    // a run never rewrites the title of a to-do it finds, so a rename needs no lock; one renamed in Notion since keeps
    // that title (`titled`: the one this change was begun from)
    if (a.title !== b.title) { props.Title = a.title; what.push('Renamed'); }
    edit('Priority', a.pri, b.pri, a.pri ? a.pri[0].toUpperCase() + a.pri.slice(1) : null);
    edit('Area', a.area, b.area, a.area || null);
    edit('Type', a.type, b.type, a.type || null);
    edit('Estimate', a.est, b.est, a.est ?? null);
    if ((a.dueOn || null) !== (b.dueOn || null)) { setDate(props, 'Due', a.dueOn || null, { time: false }); locks.push('Due'); what.push('Changed due day'); }

    if (!Object.keys(props).length && !what.length) continue;
    if (Object.keys(props).length) {
      setDate(props, 'Last updated', nowIso);
      if (locks.length) props['Person-locked fields'] = multi([...(b.n?.locked || []), ...(ctx.locked?.(a.id) || []), ...locks]);
      // `wake`: the Wake reason this change saw; the source clears it only while Notion still holds that one
      ops.push({ ...update(page, props, a.id, locks, ctx.ds?.todos), main: true, ...('Wake reason' in props ? { wake: b.n.wake } : {}), ...('Title' in props ? { titled: ctx.titled?.[a.id] ?? b.title } : {}) });
    }
    ops.push(...own);
    // a message sent from the page is activity on the to-do, not an edit: one line that links the message
    if (here) { const h = a.sentHere, tool = h.via === 'gmail' ? 'Gmail' : 'Slack'; ops.push({ tool: 'notion-create-pages', todo: a.id, event: true, input: { parent: { data_source_id: ctx.ds.events }, pages: [{ properties: { What: `Sent your ${h.word || 'message'} to ${h.to || 'them'}`, 'Action ID': `page-${ctx.uid()}`, 'To-do': [page], Kind: 'Status change', Who: ctx.person || 'Person', Where: tool, Tool: tool, ...(h.url ? { 'userDefined:URL': h.url } : {}), ...dates({ When: nowIso }) } }], allow_async: false } }); continue; }
    ops.push({ tool: 'notion-create-pages', todo: a.id, event: true, input: { parent: { data_source_id: ctx.ds.events }, pages: [{ properties: { What: what.join('; ') || 'Edited on the page', 'Action ID': `page-${ctx.uid()}`, 'To-do': [page], Kind: 'Person edit', Who: ctx.person || 'Person', Where: 'Page', Tool: 'Page', ...dates({ When: nowIso }) } }], allow_async: false } });
  }
  return ops;
}
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
function dates(map) { const p = {}; for (const [k, v] of Object.entries(map)) setDate(p, k, v); return p; }
/** A write to another row that only means something while that row is as the page left it (`need`: property → value,
 * null for empty). The source reads the row first, and leaves it alone when it has moved on. */
const when = (op, need) => ({ ...op, need });
function update(page, properties, todo, locks = [], ds) { return { tool: 'notion-update-page', todo, locks, ...(ds ? { ds } : {}), input: { page_id: page, command: 'update_properties', properties, allow_async: false } }; }
/**
 * A to-do typed in Quick action (app/capture.mjs read its words), as the one write that creates its row in To-dos: the
 * person's own (`Origin = Self-started`, `Source = Manual`), Not started, its days locked as the person's (an edit of
 * them on the page locks them too), created and updated now, and an External key the scheduled agent matches it by
 * (`fetch:<id>`), which is also how a create whose answer was lost is found before it is made again (keyQuery). The
 * agent fills what it lacks (Estimate, Effort, Who can do it, Area, Type, Priority) on its next run.
 *   words  { title, due, doOn }: day keys or null    ctx  { nowIso, uid(), ds: { todos } }
 * Returns { tool, input, find }: `find` is the External key.
 */
export function addTodo({ title, due = null, doOn = null }, ctx) {
  const ext = `fetch:${ctx.uid()}`, locks = [...(due ? ['Due'] : []), ...(doOn ? ['Do on'] : [])];
  const properties = { Title: String(title).trim(), Status: STATUS.todo, Origin: 'Self-started', Source: 'Manual', Side: 'Work', 'External key': ext, ...(locks.length ? { 'Person-locked fields': multi(locks) } : {}), ...dates({ 'Created at': ctx.nowIso, 'Last updated': ctx.nowIso }) };
  if (due) setDate(properties, 'Due', due, { time: false });
  if (doOn) setDate(properties, 'Do on', doOn, { time: false });
  return { tool: 'notion-create-pages', find: ext, input: { parent: { data_source_id: ctx.ds.todos }, pages: [{ properties }], allow_async: false } };
}
/** The write that keeps the person's own words in a draft, edited on the page (Prepared.Text, the page's to write when refined). */
export const editText = (prep, text) => update(prep, { Text: text });
const ESCAPED = /[!-/:-@[-`{-~]/; // ASCII punctuation: what a backslash in Notion's markdown escapes
// Markdown that may be formatting rather than the characters themselves: bold or italics (* _), code (`), a link ([ ]),
// and, when two or more stand unescaped, strikethrough (~) and an equation ($). A fetch escapes each that is a
// character, so one left bare says the words carry rich text, whose plain words the markdown does not give for sure.
const FORMAT = /[*_`[\]]/, PAIRED = /[~$]/;
// An address or a URL typed in a text property comes back as a link to itself ([a@example.com](mailto:a@example.com)): its label is
// the plain words. Any other link is rich text.
const SELF = /^\[((?:\\[!-/:-@[-`{-~]|[^\\[\]<>*`])+)\]\(([^()\s<>]+)\)/, unescaped = (x) => x.replace(/\\([!-/:-@[-`{-~])/g, '$1');
/** A text property as a fetch gives it (Notion's markdown: special characters escaped, a new line as <br />) back to
 * the words; null when it holds markdown this page cannot read back for sure: a backslash before anything else, a tag
 * other than <br />, or formatting (FORMAT, PAIRED) but for a link to its own label (SELF). Never a guess at what rich text says. */
export function textOf(v) {
  const s = String(v ?? '');
  let out = '';
  const bare = {};
  for (let i = 0; i < s.length;) {
    const c = s[i];
    if (c === '\\') { const n = s[i + 1]; if (n == null || !ESCAPED.test(n)) return null; out += n; i += 2; continue; }
    if (c === '<') { const m = /^<br\s*\/?>/.exec(s.slice(i)); if (!m) return null; out += '\n'; i += m[0].length; continue; }
    if (c === '[') { const m = SELF.exec(s.slice(i)), words = m && unescaped(m[1]), to = m && unescaped(m[2]); if (!m || (to !== words && to !== `mailto:${words}`)) return null; out += words; i += m[0].length; continue; }
    if (FORMAT.test(c)) return null;
    if (PAIRED.test(c) && (bare[c] = (bare[c] || 0) + 1) > 1) return null;
    out += c; i++;
  }
  return out;
}
/** The write that clears a to-do's Wake reason once the person has seen it back. */
export const clearWake = (item, nowIso) => update(item.n?.url || item.notion, { 'Wake reason': null, ...dates({ 'Last updated': nowIso }) }, item.id);

/** The row readers and SQL helpers above, for test/shape.test.mjs to check one by one. Not for the page. */
export const forTests = { midnight, todoOf, runOf, linksOf, relatedOf, shippedOf, oneMark };
