// WRITES. The live page over the stand-in for Notion (host/stand-in.mjs), driven by hand through its own controls: each kind of
// change the person can make on the page is checked for the calls it sends to Notion and the properties in them.
//   node build/page.mjs --stub && node checks/writes.mjs
// Each line printed is one check: "ok" or "FAIL"; the command fails on any FAIL or any error the page logs. The kinds
// the page has no control for yet (dismissing a draft, and editing priority, area, type, due day or estimate) are
// checked where the page makes its writes, in test/shape.test.mjs. The save path's write-by-write failure matrix and
// full 7-action lagging-list matrix are checked in Node in test/save-checks.mjs; here we check the live DOM, keyboard,
// toast, focus, and lag-window wiring through the browser controls.
//
// Each case is a `check(name, async () => { ... })` block on a page of its own: cases run side by side in one browser
// (checks/cases.mjs). Run one alone with `--only=<words of its name>`, or `--quiet` for failures only.
import { chromium } from '@playwright/test';
import { queries, toPage } from '../app/record/shape.mjs';
import { setNow, todayKey } from '../app/days.mjs';
import { hash } from '../app/sets.mjs';
import { arg, cases, isQuiet } from './cases.mjs';
import { installClock, pass, until } from './settle.mjs';
import { dataOf, here, openStandIn, planThirdDay, rowIn, work, work0 } from './browser.mjs';
process.env.TZ = 'Europe/Berlin'; // the page's own time zone, for working out what Notion holds as the page would show it

const quiet = isQuiet();
const browser = await chromium.launch();
const { say, check, run, fails, oks, listen, errors } = cases({
  quiet,
  rerunBase: 'node checks/writes.mjs',
  failShotDir: here('../shots/fail'),
});
const allActionIds = [];

const props = (c) => c?.input.properties || c?.input.pages?.[0].properties || {};
const updateOf = (calls, url) => calls.find((c) => c.tool === 'notion-update-page' && url && (c.input.page_id === url || url.includes(c.input.page_id)));
const updatesOf = (calls, u) => calls.filter((c) => c.tool === 'notion-update-page' && u && (c.input.page_id === u || u.includes(c.input.page_id))).map(props);
const createsIn = (calls, ds) => calls.filter((c) => c.tool === 'notion-create-pages' && c.input.parent.data_source_id === ds);
const bare = (id) => id.replace(/^collection:\/\//, '');
const locks = (p, ...names) => { try { const l = JSON.parse(p['Person-locked fields']); return names.every((n) => l.includes(n)); } catch { return false; } };
const touched = (p) => /^\d{4}-\d\d-\d\dT/.test(p['date:Last updated:start'] || '');
const walkReady = async (q) => { await work(q); await q.locator('[data-do=walkband][data-arg="work:focus:ready"]').click(); await pass(q, 150); };
const tick = (q, ms) => pass(q, ms);
const leadOf = (q) => q.locator('#card [data-lead]').first();
const leadText = (q) => q.evaluate(() => (document.querySelector('#card [data-lead] .swap > span:first-child')?.textContent || document.querySelector('#card [data-lead]')?.textContent || '').trim());
const key = (q, k) => q.keyboard.press(k);
/** Fetch again: every list read, as a person asks for it (a return to the tab reads those a person edits in Notion). */
const fetchAgain = async (q) => {
  const n = await q.evaluate(() => window.__adopts);
  await q.locator('#status [data-do="refresh"]').click();
  await until(q, (prev) => window.__adopts > prev, { arg: n, ms: 40e3, step: 250 }).catch(() => {});
};
const readIn = async (q) => {
  const n = await q.evaluate(() => window.__adopts);
  await q.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await until(q, (prev) => window.__adopts > prev, { arg: n, ms: 40e3, step: 250 }).catch(() => {});
};
const writesOf = (q, from) => q.evaluate((n) => window.__notionCalls.slice(n).filter((c) => c.tool !== 'query-data-sources' && c.tool !== 'fetch').length, from);
const rowOfUrl = (q, u) => q.evaluate((u) => { const r = Object.values(window.__notionRows)[0].find((x) => x.url === u); return r && { status: r.Status, snooze: r['date:Snooze until:start'] || null, before: r['State before snooze'] || null }; }, u);
const search = async (q, words, value) => { await q.keyboard.press('ControlOrMeta+k'); await q.locator('#cmdk-input').fill(words); await q.locator(`ui-command-item[value="${value}"]`).click(); await pass(q, 250); };
const keptSeen = (q) => q.evaluate(() => Object.keys(window.__dbDocs.get('data/users/u-stand-in/today')?.seen || {}));
const focusOn = (q) => q.evaluate(() => { const a = document.activeElement; return a && a !== document.body ? `${a.dataset.do || a.id || a.tagName}:${a.dataset.arg || ''}:${a.dataset.id || ''}:${a.closest('#card') ? 'card' : a.closest('.row') ? 'row' : ''}` : 'nothing'; });
const picks = {
  brief: (x) => x.state === 'todo' && x.start.copy && x.start.prep && x.start.kind !== 'message',
  message: (x) => x.start.kind === 'message' && x.state !== 'waiting',
  plain: (x) => x.state === 'todo' && !x.start.prep && !x.slot && !x.snz && !x.done,
};
const asleepNot = (d) => d.items.find((x) => picks.plain(x) && !x.n.wake);

/** A fresh stand-in page with helper methods scoped to that page (so cases run side by side cleanly). */
async function open({ delay = 0, seed = null, viewport = { width: 1440, height: 900 }, poll = false, trackIds = false } = {}) {
  const { ctx, page, pageErrs } = await openStandIn(browser, {
    width: viewport.width,
    seed: seed ? { theme: 'dark', since: '2026-12-01T00:00:00Z', ...seed } : null,
    dbDelay: delay,
    poll,
    listen,
    trackAdopts: true,
  });
  const cfg = await page.evaluate(() => { const c = JSON.parse(document.getElementById('today-config').textContent); return { ...c, ...c.notion }; });
  const EVENTS = bare(cfg.eventsDsId), SESSIONS = bare(cfg.sessionsDsId);
  const actionIds = new Set();
  const w = (ms = 350) => pass(page, ms);
  const idOf = (title) => page.evaluate((t) => JSON.parse(document.getElementById('today-data').textContent).items.find((x) => x.title === t)?.id, title);
  const urlOf = (title) => page.evaluate((t) => JSON.parse(document.getElementById('today-data').textContent).items.find((x) => x.title === t)?.n.url, title);
  const mark = () => page.evaluate(() => window.__notionCalls.length);
  const sent = async (from) => { await w(900); return page.evaluate((n) => window.__notionCalls.slice(n).filter((c) => c.server === 'Notion' && c.tool !== 'query-data-sources' && c.tool !== 'fetch').map((c) => ({ tool: c.tool, input: c.input })), from); };
  const outside = (n) => page.evaluate((k) => window.__notionCalls.slice(k).filter((c) => c.server !== 'Notion').map((c) => ({ server: c.server, tool: c.tool, input: c.input })), n);
  const event = (calls, url, words) => {
    const e = createsIn(calls, EVENTS).map(props).find((p) => p['To-do']?.[0] === url) || {};
    const id = e['Action ID'] || '';
    const freshId = /^page-[0-9a-f-]{36}$/.test(id) && !actionIds.has(id); actionIds.add(id);
    if (trackIds && freshId) allActionIds.push(id);
    return e.Kind === 'Person edit' && e.Who === 'Robin Example' && e.Tool === 'Page' && e.Where === 'Page' && freshId && words.test(e.What || '') && /T/.test(e['date:When:start'] || '') && e['date:When:is_datetime'] === 1;
  };
  const onRow = async (title) => { await work(page); await w(); const id = await idOf(title); await page.evaluate((i) => document.querySelector(`.row-t[data-id="${CSS.escape(i)}"]`)?.click(), id); await w(500); return id; };
  const undo = () => page.evaluate(() => [...document.querySelectorAll('ui-toast button')].filter((b) => /Undo/.test(b.textContent)).at(-1)?.click());
  const menuPick = async (value) => { await page.locator('#card ui-menu button').first().click(); await w(); await page.locator(`ui-menu-item[value="${value}"]`).first().click(); await w(); };
  const rowOfTodo = (u) => page.evaluate((x) => window.__notionRows[Object.keys(window.__notionRows)[1]].find((r) => r.State === 'Ready' && JSON.parse(r['To-do'] || '[]')[0] === x)?.url, u);
  const setRow = (u, p) => page.evaluate(([x, v]) => Object.assign(window.__notionRows[Object.keys(window.__notionRows)[1]].find((r) => r.url === x), v), [u, p]);
  const rowText = (u) => page.evaluate((x) => window.__notionRows[Object.keys(window.__notionRows)[1]].find((r) => r.url === x)?.Text, u);
  const reread = async () => {
    for (let round = 0; round < 2; round++) {
      const n = await page.evaluate(() => window.__adopts);
      await pass(page, 21e3); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await until(page, (prev) => window.__adopts > prev, { arg: n, ms: 40e3, step: 250 }).catch(() => {});
    }
  };
  const toasts = () => page.locator('ui-toast').allTextContents().then((a) => a.join(' '));
  return { c: ctx, q: page, page, pageErrs, cfg, EVENTS, SESSIONS, actionIds, w, on: (n) => pass(page, n * 1000), idOf, urlOf, mark, sent, outside, event, onRow, undo, menuPick, rowOfTodo, setRow, rowText, reread, toasts };
}

/** A page with default seeded dark/since private state (for the review cases below). */
const fresh = ({ delay = 0, seed = {}, viewport = { width: 1440, height: 900 }, poll = false } = {}) => open({ delay, seed, viewport, poll });

/* ---------- 1. Core writes: done, state, not mine, snooze, wake reason, mark sent, mark started, plan ---------- */
check('core writes: done, state, not mine, snooze, wake, mark sent, mark started, plan', async () => {
  const { c, page, w, idOf, urlOf, mark, sent, event, onRow, undo, menuPick, SESSIONS, actionIds } = await open({ trackIds: true });
  let t = 'Tidy the icon set', url = await urlOf(t), from = await mark();
  await work(page); await w();
  await page.locator(`.row-t[data-id="${await idOf(t)}"] [data-do="done"], button[data-do="done"][data-id="${await idOf(t)}"]`).first().click();
  let calls = await sent(from), p = props(updateOf(calls, url));
  say('ticking a to-do done sends Status Done, Done at, the Status lock and Last updated', p.Status === 'Done' && /T/.test(p['date:Done at:start']) && locks(p, 'Status') && touched(p));
  say('… and an Events row: a person\'s edit, a fresh Action ID, on that to-do', event(calls, url, /Marked done/));
  say('… the to-do\'s write goes first, the event last', calls[0]?.input.page_id === url && calls.at(-1)?.tool === 'notion-create-pages');
  t = 'Look into the slow dashboard filter'; url = await urlOf(t); await onRow(t); from = await mark();
  await menuPick('state:todo'); calls = await sent(from); p = props(updateOf(calls, url));
  say('setting a state sends that Status and locks it', p.Status === 'Not started' && locks(p, 'Status') && touched(p) && event(calls, url, /Set to Not started/));
  t = 'A logo for the internal tool'; url = await urlOf(t); await onRow(t); from = await mark();
  await menuPick('gone'); calls = await sent(from); p = props(updateOf(calls, url));
  say('"Not mine" sends Status Not mine with Done at, locked', p.Status === 'Not mine' && /T/.test(p['date:Done at:start']) && locks(p, 'Status') && event(calls, url, /Marked not mine/));

  t = 'Write the accessibility checklist'; url = await urlOf(t); await onRow(t); from = await mark();
  await page.locator('#card [data-snooze-for]').click(); await w(400);
  await page.locator('[data-snooze-words]').first().fill('friday 2pm'); await w();
  await page.keyboard.press('Enter'); calls = await sent(from); p = props(updateOf(calls, url));
  say('snoozing sends Snooze until (Fri 11 Dec, 14:00) and the state it had', new Date(p['date:Snooze until:start']).getTime() === new Date('2026-12-11T14:00:00+01:00').getTime() && p['State before snooze'] === 'Not started' && !('Status' in p) && event(calls, url, /Snoozed until/));
  from = await mark(); await undo(); calls = await sent(from); p = props(updateOf(calls, url));
  say('Undo writes the old values back: no snooze', p['date:Snooze until:start'] === null && p['State before snooze'] === null && event(calls, url, /Woken/));

  t = 'Fix the dark mode chart legend'; url = await urlOf(t); from = await mark(); await onRow(t); calls = await sent(from); p = props(updateOf(calls, url));
  say('opening a to-do woken for a reason clears its Wake reason', p['Wake reason'] === null && touched(p) && calls.length === 1);
  from = await mark(); await page.locator('.nav-i', { hasText: 'Plan ahead' }).click(); await onRow(t); calls = await sent(from);
  say('… once: opening it again writes nothing', calls.length === 0);

  t = 'Answer Juno about the chart colours'; url = await urlOf(t); await onRow(t);
  const prep = await page.evaluate((u) => window.__notionRows[Object.keys(window.__notionRows)[1]].find((r) => JSON.parse(r['To-do'] || '[]')[0] === u)?.url, url);
  await page.locator('#card .prep-more button').first().click(); await w(200); await page.locator('ui-menu-item[value="copyAgain"]').click(); await w(); from = await mark();
  await page.locator('#card [data-lead]').first().click(); calls = await sent(from); p = props(updateOf(calls, url));
  const pp = props(updateOf(calls, prep));
  say('"Mark sent" sends Status Waiting on the to-do, locked', p.Status === 'Waiting' && locks(p, 'Status') && touched(p));
  say('… and marks its draft Used, with the time', pp.State === 'Used' && /T/.test(pp['date:Used at:start']) && event(calls, url, /Marked sent to/));

  t = 'Audit the spacing tokens'; url = await urlOf(t); await onRow(t);
  await page.locator('#card [data-lead]').first().click(); await w(); from = await mark();
  await page.locator('#card [data-lead]').first().click(); calls = await sent(from); p = props(updateOf(calls, url));
  const s = createsIn(calls, SESSIONS).map(props)[0] || {};
  say('"Mark started" sends Status In flight on the to-do', p.Status === 'In flight' && locks(p, 'Status'));
  say('… and adds a Sessions row: started by the person, on that to-do', s['Started by'] === 'Person' && s.State === 'Started' && s['To-do']?.[0] === url && !!s.Label && /T/.test(s['date:Updated at:start']) && event(calls, url, /Marked started/));
  from = await mark(); await undo(); calls = await sent(from);
  const made = await page.evaluate((u) => window.__notionRows[Object.keys(window.__notionRows)[2]].find((r) => r['Started by'] === 'Person' && JSON.parse(r['To-do'] || '[]')[0] === u)?.url, url);
  say('Undo marks that session Failed and puts the state back', props(updateOf(calls, made)).State === 'Failed' && props(updateOf(calls, url)).Status === 'Not started');

  t = 'Check the FAQ draft'; url = await urlOf(t); await onRow(t); from = await mark();
  await planThirdDay(page); calls = await sent(from); p = props(updateOf(calls, url));
  say('planning sends Plan start and end, set by the person, and its day', /T/.test(p['date:Plan start:start']) && /T/.test(p['date:Plan end:start']) && p['Plan set by'] === 'Person' && /^\d{4}-\d\d-\d\d$/.test(p['date:Do on:start']) && p['date:Do on:is_datetime'] === 0 && locks(p, 'Plan', 'Do on') && event(calls, url, /Planned/));

  await pass(page, 2000);
  const rows = await page.evaluate(() => window.__notionRows);
  const todos = Object.values(rows)[0], events = Object.values(rows)[3];
  say('in the stand-in, the done to-do reads Done and the planned one Person', todos.find((r) => r.Title === 'Tidy the icon set')?.Status === 'Done' && todos.find((r) => r.Title === 'Check the FAQ draft')?.['Plan set by'] === 'Person');
  say(`every change wrote one Events row with its own Action ID (${actionIds.size})`, events.filter((r) => r.Kind === 'Person edit').length >= actionIds.size && new Set(events.filter((r) => r.Kind === 'Person edit').map((r) => r['Action ID'])).size === events.filter((r) => r.Kind === 'Person edit').length);
  const priv = await page.evaluate(() => [...window.__dbDocs.entries()]);
  say('what the person has opened is kept in the artifact\'s own database, under his id', priv.some(([k, v]) => k === 'data/users/u-stand-in/today' && Object.keys(v.seen || {}).length >= 3));
  await c.close();
});

/* ---------- 2. Draft editing, emptied draft, changed elsewhere, lag window, hung read-back, newer draft ---------- */
check('draft editing, emptied draft, conflict, lag window and hung read-back', async () => {
  const { c, page, w, urlOf, mark, sent, outside, onRow, rowOfTodo, setRow, rowText, reread } = await open();
  const run = (ms) => pass(page, ms);
  const words = page.locator('#card .prep[data-ready] .draft-t');
  const toEnd = async () => { await words.click(); await words.evaluate((el) => el.setSelectionRange(el.value.length, el.value.length)); };
  const unfocus = async () => { await page.evaluate(() => document.activeElement?.blur()); await w(100); };
  const sayLine = () => page.evaluate(() => document.querySelector('#card .prep-say')?.textContent?.trim() || '');
  const draftB = page.locator('#card .prep [data-do="draft"]');
  const copyItem = async () => { await page.locator('#card .prep-more button').first().click(); await w(200); return page.locator('ui-menu-item[value="copyAgain"]'); };
  const noSend = async () => !(await page.locator('#view [data-do="send"]').count()) && !(await page.locator('#view button', { hasText: /^\s*Send( now)?\s*$/ }).count());
  const atSecond = async (s) => run((s * 1e3 - (await page.evaluate(() => Date.now())) % 60e3 + 60e3) % 60e3);

  await onRow('Nudge Sam about the hiring brief');
  say('a draft with no route keeps Copy only: no Save draft, and nothing anywhere sends', !(await draftB.count()) && (await page.locator('#card .prep [data-lead]').textContent()).includes('Copy nudge') && await noSend());
  const t = 'Book the table for the birthday dinner', url = await urlOf(t); await onRow(t);
  const venue = await rowOfTodo(url), words0 = await rowText(venue);
  const textWrites = (from) => page.evaluate(([n, u]) => window.__notionCalls.slice(n).filter((c) => c.tool === 'notion-update-page' && u.includes(c.input.page_id) && c.input.properties?.Text != null).length, [from, venue]);
  const listWords = (u) => page.evaluate((x) => { const vs = window.__notionRows[Object.keys(window.__notionRows)[1]].find((r) => r.url === x)?.__versions || []; for (let i = vs.length - 1; i >= 0; i--) if (vs[i].shows <= Date.now()) return vs[i].snap.Text; return null; }, u);
  const lagWindow = async (from, want, what) => {
    await run(64e3 - (await page.evaluate(() => Date.now())) % 60e3);
    const line = await sayLine(), n = await textWrites(from), list = await listWords(venue);
    say(`… ${what}, seen after its minute is over while Notion's lists still show the words before it: Checking Notion…, written once, the field and Notion on the edit`, line === 'Checking Notion…' && n === 1 && list !== want && (await rowText(venue)) === want && (await words.inputValue()) === want, JSON.stringify({ line, writes: n, listed: list }));
  };

  say('a Gmail draft with a valid route leads with Save draft; Copy email is behind •••; it says it goes outside', (await page.locator('#card .prep [data-lead]').textContent()).includes('Save draft') && (await (await copyItem()).textContent()).includes('Copy email') && (await page.locator('#card .dest .k-badge', { hasText: 'Outside' }).count()) === 1 && await noSend());
  await page.keyboard.press('Escape'); await w(200);
  say('… its subject shows above its words, and its addresses in the header', (await page.locator('#card .subject').textContent()).trim() === 'Table for six on Saturday' && /bookings@example\.com/.test(await page.locator('#card .dest').textContent()));
  say('the field holds the words exactly as Notion does (blank lines, Thanks,\\nRobin on two lines)', (await words.inputValue()) === words0 && /Thanks,\nRobin$/.test(words0));
  const look = () => words.evaluate((el) => { const r = el.getBoundingClientRect(), c = getComputedStyle(el); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), c.fontSize, c.lineHeight, c.paddingTop, c.paddingLeft].join('|'); });
  const atRest = await look(); let from = await mark();
  await toEnd(); await w(100);
  say('a click puts the cursor in the words where they are: nothing moves, the text keeps its size and place', (await look()) === atRest && (await page.locator('#card .prep [data-do="editDone"]').isVisible()), `${atRest} / ${await look()}`);
  await page.keyboard.press('Enter'); await page.keyboard.type('See you then!'); await run(300);
  say('… nothing is written while the person is still typing', !(await page.evaluate((n) => window.__notionCalls.slice(n).filter((c) => c.input?.properties?.Text != null).length, from)));
  await run(1500); let calls = await sent(from);
  const edited = calls.filter((c) => c.tool === 'notion-update-page' && venue.includes(c.input.page_id) && c.input.properties?.Text != null);
  say('… a pause keeps the words in Notion in one write, byte for byte (no line break added or lost)', edited.length === 1 && edited[0].input.properties.Text === `${words0}\nSee you then!`, JSON.stringify(edited.map((c) => c.input.properties.Text)));
  say('… and says Saved, beside Done (Saving… while a write is under way: the review of b315a28, 13, below)', (await sayLine()) === 'Saved in Fetch' && (await page.locator('#card .prep [data-do="editDone"]').isVisible()));
  await unfocus();

  from = await mark();
  await toEnd(); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.press('Backspace'); await w(100);
  say('an emptied draft says Add a message, with Restore for the words before', (await sayLine()) === 'Add a message · Undo clear');
  await unfocus(); await run(1500); calls = await sent(from);
  say('… is kept empty in Notion, and stays empty on the page: Save draft and Copy wait for words', calls.some((c) => venue.includes(c.input.page_id) && c.input.properties?.Text === '') && (await words.inputValue()) === '' && (await draftB.isDisabled()) && (await (await copyItem()).getAttribute('disabled')) != null);
  await page.keyboard.press('Escape'); await w(200);
  await reread(); await onRow(t);
  say('… and after a read too', (await words.inputValue()) === '' && (await rowText(venue)) === '');
  await toEnd(); await page.keyboard.insertText(words0); await unfocus(); await run(1500);
  say('the words typed back are kept', (await rowText(venue)) === words0);

  await reread(); await onRow(t);
  await setRow(venue, { Text: 'Hi,\n\nThe agent rewrote this after the venue answered.\n\nThanks,\nRobin' }); await run(21e3);
  from = await mark();
  await toEnd(); await page.keyboard.type(' (mine)'); await unfocus(); await run(1500);
  say('changed elsewhere: nothing is written, and the card shows both versions with Use latest and Keep mine', !(await sent(from)).some((c) => c.input.properties?.Text != null) && /Changed while you edited/.test(await page.locator('#card .clash').textContent()) && /\(mine\)/.test(await page.locator('#card .clash').textContent()) && /agent rewrote/.test(await page.locator('#card .clash').textContent()) && (await page.locator('#card [data-do="useLatest"]').count()) === 1 && (await page.locator('#card [data-do="keepMine"]').count()) === 1);
  await page.locator('#card [data-do="keepMine"]').click(); await run(1500);
  say('… Keep mine writes the person\'s words over the latest, once', /\(mine\)$/.test(await rowText(venue)) && (await words.inputValue()) === await rowText(venue));

  await reread(); await onRow(t);
  const before7 = await words.inputValue();
  await toEnd(); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.press('Backspace');
  await page.evaluate(() => { window.__notionFail = { tool: 'notion-update-page', code: 'upstream_error' }; });
  await unfocus(); await run(1500);
  say('an emptied draft whose save failed says Couldn’t save with Try again, not Add a message', /^Couldn’t save your edit · Try again$/.test(await sayLine()) && (await rowText(venue)) === before7, await sayLine());
  await page.locator('#card .prep-say [data-do="editAgain"]').click(); await run(1500);
  say('… Try again keeps it empty, then says Add a message · Restore', (await rowText(venue)) === '' && (await sayLine()) === 'Add a message · Undo clear', await sayLine());
  await page.locator('#card .prep-say [data-do="restore"]').click(); await run(1500);
  say('… Restore puts the words before back in the field and in Notion', (await words.inputValue()) === before7 && (await rowText(venue)) === before7);

  // Lag window (:52 → :64): proves both LAG = 30 s and that the stand-in still lags like Notion
  await reread(); await onRow(t);
  await page.evaluate(() => { window.__notionMarkdown = 'bare'; });
  const priced = `${await words.inputValue()} About $5 or $10 a head?`;
  await atSecond(52); from = await mark();
  await toEnd(); await page.keyboard.type(' About $5 or $10 a head?'); await unfocus(); await run(1500);
  say('words with two bare $ in Notion\'s fetch, just written: "Checking Notion…", not Couldn’t check', (await sayLine()) === 'Checking Notion…' && (await rowText(venue)) === priced, await sayLine());
  await lagWindow(from, priced, 'the first edit');
  await run(100e3);
  say('… checked again once Notion\'s lists caught up: saved, the field and Notion on the same words', !/Checking|Couldn|Not sure/.test(await sayLine()) && (await rowText(venue)) === priced && (await words.inputValue()) === priced, await sayLine());
  await atSecond(52); from = await mark();
  await toEnd(); await page.keyboard.type(' Thanks!'); await unfocus(); await run(1500);
  await lagWindow(from, `${priced} Thanks!`, 'edited again');
  await run(100e3);
  say('… edited again: saved again, never stuck', (await rowText(venue)) === `${priced} Thanks!` && (await words.inputValue()) === `${priced} Thanks!` && !/Checking|Couldn|Not sure|Changed/.test(await sayLine()), await sayLine());
  await page.evaluate(() => { window.__notionMarkdown = null; });

  const typeBack = async (x) => { await words.click(); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.insertText(x); await unfocus(); };
  const hangReadBack = async (extra) => {
    await page.evaluate(() => { window.__notionDelay = { 'notion-update-page': 2000 }; });
    await toEnd(); await page.keyboard.type(extra); await unfocus(); await run(1000);
    await page.evaluate(() => { window.__notionDelay = { fetch: 60e3 }; }); await run(3000);
    await page.evaluate(() => { window.__notionDelay = null; });
  };
  await setRow(venue, { Text: words0.replace('19:30', '18:45') }); await reread(); await onRow(t);
  const a9 = await words.inputValue();
  await hangReadBack(' (changed my mind)'); await run(50e3);
  say('an edit whose read-back did not answer: Not sure it saved, Notion holding the edit', /^Not sure your edit saved/.test(await sayLine()) && (await rowText(venue)) === `${a9} (changed my mind)`, await sayLine());
  await typeBack(a9); await run(1500);
  say('… typed back to the words before: written over the edit, Notion and the field agree, no Not sure', (await rowText(venue)) === a9 && (await words.inputValue()) === a9 && !/Not sure|Couldn/.test(await sayLine()), `${JSON.stringify(await rowText(venue))} / ${await sayLine()}`);
  await reread(); await onRow(t);
  const a10 = await words.inputValue();
  await hangReadBack(' (on second thought)'); await typeBack(a10); await run(50e3); await run(1500);
  say('typed back while the read-back still hangs: Notion and the field end on the words before, no Not sure', (await rowText(venue)) === a10 && (await words.inputValue()) === a10 && !/Not sure|Couldn/.test(await sayLine()), `${JSON.stringify(await rowText(venue))} / ${await sayLine()}`);

  await reread(); await onRow(t);
  await page.evaluate(() => { window.__notionFail = { tool: 'notion-update-page', code: 'upstream_error' }; });
  await toEnd(); await page.keyboard.type(' (my unsaved edit)'); await unfocus(); await run(1500);
  const unsaved = await words.inputValue();
  say('an edit Notion refused: Couldn’t save · Try again · Copy my edit', /^Couldn’t save your edit · Try again · Copy my edit$/.test(await sayLine()), await sayLine());
  const newer = `https://www.notion.so/${'c0de'.repeat(8)}`;
  await page.evaluate(([u, n]) => { const P = window.__notionRows[Object.keys(window.__notionRows)[1]], old = P.find((r) => r.url === u); old.State = 'Expired'; P.push({ ...old, url: n, State: 'Ready', Text: 'A newer draft, written after the venue answered.' }); }, [venue, newer]);
  await pass(page, 61e3);
  await reread(); await onRow(t); from = await mark();
  say('a newer draft that replaced it starts clean: its own words, no Couldn’t save, and the old edit offered as Copy my edit', (await words.inputValue()) === 'A newer draft, written after the venue answered.' && /^A new draft replaced the one you were editing · Copy my edit$/.test(await sayLine()) && !(await page.locator('#card .prep-say [data-do="editAgain"]').count()), await sayLine());
  await page.locator('#card .prep-say [data-do="copyMine"]').click(); await run(500);
  say('… Copy my edit copies the words typed into the old one, and nothing is written to the newer draft', (await page.evaluate(() => navigator.clipboard.readText())) === unsaved && (await rowText(newer)) === 'A newer draft, written after the venue answered.' && !(await sent(from)).length && !/earlier draft/.test(await sayLine()));
  await setRow(newer, { State: 'Expired' }); await run(2000);
  from = await mark(); await draftB.click(); await run(1500);
  const expiredSaid = await sayLine();
  say('Save draft pressed seconds after the draft expired in Notion: no draft, "No longer ready in Notion: nothing saved"', !(await outside(from)).length && /^This draft was replaced or closed\. Nothing saved\.$/.test(expiredSaid), expiredSaid);
  await c.close();
});

/* ---------- 3. Save draft: Gmail, Slack, errors, routes, declaration ---------- */
check('Save draft: Gmail, Slack, errors, routes and declaration', async () => {
  const { c, page, w, urlOf, mark, sent, outside, event, onRow, rowOfTodo, setRow, rowText, reread } = await open();
  const run = (ms) => pass(page, ms);
  const words = page.locator('#card .prep[data-ready] .draft-t');
  const toEnd = async () => { await words.click(); await words.evaluate((el) => el.setSelectionRange(el.value.length, el.value.length)); };
  const unfocus = async () => { await page.evaluate(() => document.activeElement?.blur()); await w(100); };
  const sayLine = () => page.evaluate(() => document.querySelector('#card .prep-say')?.textContent?.trim() || '');
  const draftB = page.locator('#card .prep [data-do="draft"]');
  const copyItem = async () => { await page.locator('#card .prep-more button').first().click(); await w(200); return page.locator('ui-menu-item[value="copyAgain"]'); };
  const noSend = async () => !(await page.locator('#view [data-do="send"]').count()) && !(await page.locator('#view button', { hasText: /^\s*Send( now)?\s*$/ }).count());
  const errorToasts = () => page.locator('ui-toast[data-tone="error"], ui-toast[tone="error"]').count();
  const leadNow = () => page.locator('#card .prep [data-lead] .swap > span:first-child').first().textContent().then((x) => x.trim()).catch(() => '');

  let t = 'Book the table for the birthday dinner', url = await urlOf(t); await onRow(t);
  const venue = await rowOfTodo(url), words0 = await rowText(venue);
  const words1 = words0.replace('19:30', '19:45'), words2 = words0.replace('19:30', '20:00'), words3 = words0.replace('19:30', '20:15');
  await setRow(venue, { Text: words1 }); await reread(); await onRow(t);

  let from = await mark();
  await draftB.click(); await run(800);
  let out = await outside(from);
  say('Save draft makes one Gmail draft: the address, the subject, the words exactly; nothing is written to Notion', out.length === 1 && out[0].server === 'Gmail' && out[0].tool === 'create_draft' && JSON.stringify(out[0].input) === JSON.stringify({ to: ['bookings@example.com'], subject: 'Table for six on Saturday', body: words1 }) && !(await sent(from)).length, JSON.stringify(out));
  say('… then Open draft leads, Mark sent beside it, Saved in Gmail', (await page.locator('#card .prep a[data-lead]', { hasText: 'Open draft' }).count()) === 1 && (await page.locator('#card .prep [data-do="main"]', { hasText: 'Mark sent' }).count()) === 1 && (await sayLine()) === 'Saved in Gmail drafts');

  await setRow(venue, { Text: words2 }); await reread(); await onRow(t);
  await page.evaluate(() => { window.__notionDelay = { create_draft: 3000 }; }); from = await mark();
  await draftB.click(); await run(300);
  await toEnd(); await page.keyboard.type(' P.S. Candles?'); await unfocus(); await run(3500); await page.evaluate(() => { window.__notionDelay = null; }); await run(800);
  out = await outside(from);
  say('Save draft takes the words as they were at the press: an edit during the save is not in the draft', out.length === 1 && out[0].input.body === words2 && /Candles\?$/.test(await rowText(venue)), JSON.stringify(out.map((x) => x.input.body)));
  say('… the card says an earlier version was saved, keeps Copy, and offers no Mark sent for the new words', /earlier version/.test(await sayLine()) && !(await page.locator('#card .prep [data-do="main"]', { hasText: 'Mark sent' }).count()) && (await (await copyItem()).count()) === 1);
  await page.keyboard.press('Escape'); await w(200);

  const LINES = [['approval_required', /^Allow Gmail when Claude asks\.$/], ['needs_reauth', /^Reconnect Gmail in Claude\.$/], ['server_not_connected', /^Reconnect Gmail in Claude\.$/], ['upstream_error', /^Gmail didn’t save the draft\.$/], ['blocked_by_policy', /^This page can’t save Gmail drafts\. Copy it instead\.$/]];
  for (const [code, line] of LINES) {
    await page.evaluate((c) => { window.__sendFail = { code: c }; }, code); from = await mark();
    if (await draftB.count()) await draftB.click(); await run(600);
    const copyThere = (await page.locator('#card .prep [data-do="main"]', { hasText: 'Copy email' }).count()) + (await page.locator('#card .prep-more').count());
    say(`${code}: one line in the card, "${String(line).slice(2, -2)}", Copy still in reach, no toast, nothing in Notion`, line.test(await sayLine()) && copyThere > 0 && !(await errorToasts()) && !(await sent(from)).length, await sayLine());
  }
  await setRow(venue, { Text: words3 }); await reread(); await onRow(t);
  await page.evaluate(() => { window.__sendFail = { error: true }; }); await draftB.click(); await run(600);
  say('a draft the connector answered with an error: "Gmail didn’t save it", and the main action is Try again', /^Gmail didn’t save the draft\.$/.test(await sayLine()) && /Try again/.test(await draftB.textContent()));
  await page.evaluate(() => { window.__notionDelay = { create_draft: 25e3 }; }); from = await mark();
  await draftB.click(); await run(21e3); await page.evaluate(() => { window.__notionDelay = null; });
  say('no answer in time: "Not sure it saved", the way to the drafts, and no second try of its own', /^Not sure it saved\. Check your drafts before saving again\.$/.test(await sayLine()) && (await page.locator('#card .prep a[data-lead]', { hasText: 'Open drafts' }).count()) === 1 && (await outside(from)).length === 1);
  await run(6000);
  await c.close();
});

check('Save draft: routes, Slack, changed before save and declaration', async () => {
  const { c, page, w, urlOf, mark, sent, outside, event, onRow, rowOfTodo, setRow, rowText, reread } = await open();
  const run = (ms) => pass(page, ms);
  const sayLine = () => page.evaluate(() => document.querySelector('#card .prep-say')?.textContent?.trim() || '');
  const draftB = page.locator('#card .prep [data-do="draft"]');
  const copyItem = async () => { await page.locator('#card .prep-more button').first().click(); await w(200); return page.locator('ui-menu-item[value="copyAgain"]'); };
  const noSend = async () => !(await page.locator('#view [data-do="send"]').count()) && !(await page.locator('#view button', { hasText: /^\s*Send( now)?\s*$/ }).count());
  const leadNow = () => page.locator('#card .prep [data-lead] .swap > span:first-child').first().textContent().then((x) => x.trim()).catch(() => '');

  let t = 'Book the table for the birthday dinner', url = await urlOf(t); await onRow(t);
  const venue = await rowOfTodo(url), words0 = await rowText(venue);
  let from, out;

  await setRow(venue, { 'Send to': JSON.stringify({ via: 'outlook', to: ['bookings@example.com'], subject: 'Table for six on Saturday', outside: true }) }); await reread(); await onRow(t);
  say('an Outlook email: its subject shows, Copy only', !(await draftB.count()) && (await page.locator('#card .subject').textContent()).includes('Table for six') && (await page.locator('#card .prep [data-lead]').textContent()).includes('Copy email'));
  await setRow(venue, { 'Send to': 'gmail | bookings@example.com | Table for six on Saturday' }); await reread(); await onRow(t);
  say('a route the page cannot read for sure (the old pipe format): Copy only, no subject guessed', !(await draftB.count()) && !(await page.locator('#card .subject').count()));
  const REPLY_TO = { via: 'gmail', mode: 'reply', to: ['bookings@example.com'], subject: 'Table for six on Saturday', message: 'msg0example1', thread: 'thr0example1', outside: true };
  await setRow(venue, { 'Send to': JSON.stringify(REPLY_TO) }); await reread(); await onRow(t);
  say('a reply shows the reply mark and Re: its thread\'s subject', (await page.locator('#card .subject .ico').count()) === 1 && (await page.locator('#card .subject').textContent()).trim() === 'Re: Table for six on Saturday');
  from = await mark(); await draftB.click(); await run(800); out = await outside(from);
  say('… and its draft answers that message', out.length === 1 && out[0].input.replyToMessageId === 'msg0example1' && out[0].input.subject === 'Re: Table for six on Saturday');

  const words4 = words0.replace('19:30', '20:30'), words5 = words0.replace('19:30', '20:45'), words6 = words0.replace('19:30', '21:00');
  await setRow(venue, { Text: words4 }); await reread(); await onRow(t);
  await setRow(venue, { Text: 'Hi,\n\nRewritten by the agent a moment ago.\n\nThanks,\nRobin' }); await run(2000);
  from = await mark(); await draftB.click(); await run(1500);
  const copyReach = async () => (await page.locator('#card .prep [data-do="main"]', { hasText: 'Copy email' }).count()) + (await page.locator('#card .prep-more').count());
  say('Save draft pressed seconds after the words changed in Notion (the lists not showing it yet): no draft, "nothing saved", Copy in reach', !(await outside(from)).length && /^Draft changed before saving\. Nothing saved\.$/.test(await sayLine()) && (await copyReach()) > 0, await sayLine());
  await setRow(venue, { Text: words4 }); await reread(); await onRow(t);
  from = await mark();
  say('… the words back as pressed: the card still says so, with Try again', /^Draft changed before saving\. Nothing saved\.$/.test(await sayLine()) && /Try again/.test(await draftB.textContent()), await sayLine());
  await draftB.click(); await run(1000);
  say('… Try again checks again, saves the draft, and Mark sent is offered', (await outside(from)).length === 1 && (await page.locator('#card .prep [data-do="main"]', { hasText: 'Mark sent' }).count()) === 1);
  await setRow(venue, { 'Send to': JSON.stringify({ ...REPLY_TO, to: ['events@example.com'] }) }); await reread(); await onRow(t);
  say('a saved draft whose route then changed in Notion: no Mark sent for the new route, Save draft again', !(await page.locator('#card .prep [data-do="main"]', { hasText: 'Mark sent' }).count()) && (await draftB.count()) === 1 && /Save draft/.test(await draftB.textContent()));
  await setRow(venue, { 'Send to': JSON.stringify(REPLY_TO), Text: words5 }); await reread(); await onRow(t);

  // another route comes in while the card's menu holds its redraw back: the press is for the one that was shown
  await (await copyItem()).click(); await w(300); from = await mark();
  await page.locator('#card .prep-more button').first().click(); await w(200);
  await setRow(venue, { 'Send to': JSON.stringify({ ...REPLY_TO, to: ['someone-else@example.com'] }) }); await reread();
  const heldBack = !/someone-else/.test(await page.locator('#card .prep').first().innerText());
  await page.locator('ui-menu-item[value="draft"]').click(); await run(1000);
  say('Save draft pressed on a card whose draft now goes elsewhere: nothing is saved, and the card shows the new way', heldBack && (await outside(from)).length === 0 && /someone-else/.test(await page.locator('#card .prep').first().innerText()), `${heldBack} ${(await outside(from)).length}`);
  await setRow(venue, { 'Send to': JSON.stringify(REPLY_TO) }); await reread(); await onRow(t);

  await (await copyItem()).click(); await w(300);
  await page.evaluate(() => { window.__sendFail = { code: 'blocked_by_policy' }; }); from = await mark();
  await page.locator('#card .prep-more button').first().click(); await w(200); await page.locator('ui-menu-item[value="draft"]').click(); await run(1000);
  say('copied, then Save draft from ••• refused by policy: the card says so, Mark sent still leads', /^This page can’t save Gmail drafts\. Copy it instead\.$/.test(await sayLine()) && (await leadNow()) === 'Mark sent' && (await outside(from)).length === 1, `${await sayLine()} / ${await leadNow()}`);
  await setRow(venue, { Text: words6 }); await reread(); await onRow(t);
  await (await copyItem()).click(); await w(300);
  await page.evaluate(() => { window.__notionDelay = { create_draft: 25e3 }; }); from = await mark();
  await page.locator('#card .prep-more button').first().click(); await w(200); await page.locator('ui-menu-item[value="draft"]').click(); await run(21e3); await page.evaluate(() => { window.__notionDelay = null; });
  say('copied, then Save draft from ••• with no answer in time: "Not sure it saved", with Open drafts and Mark sent in reach', /^Not sure it saved\. Check your drafts before saving again\.$/.test(await sayLine()) && (await page.locator('#card .prep a[data-lead]', { hasText: 'Open drafts' }).count()) === 1 && (await page.locator('#card .prep-more').count()) === 1, await sayLine());
  await run(6000);

  t = 'Nudge Sam about the hiring brief'; url = await urlOf(t);
  const sam = await rowOfTodo(url);
  await setRow(sam, { 'Send to': JSON.stringify({ via: 'slack', conversation: 'DEXAMPLE02', kind: 'dm', mode: 'post', outside: false, name: 'Sam Ito' }) }); await reread(); await onRow(t); from = await mark();
  await draftB.click(); await run(800); out = await outside(from);
  say('a Slack draft goes to its conversation (a DM: no thread), with the words', out.length === 1 && JSON.stringify(out[0]) === JSON.stringify({ server: 'Slack', tool: 'slack_send_message_draft', input: { channel_id: 'DEXAMPLE02', message: await rowText(sam) } }), JSON.stringify(out));
  from = await mark(); await page.locator('#card .prep [data-lead]').click(); const calls = await sent(from);
  say('… then Mark sent marks it sent: waiting, its draft Used', props(updateOf(calls, url)).Status === 'Waiting' && props(updateOf(calls, sam)).State === 'Used' && event(calls, url, /Marked sent to/));

  {
    const q = await c.newPage(); listen(q, 'declared');
    await installClock(q, { time: new Date('2026-12-04T09:40:00+01:00') });
    await q.addInitScript(() => { window.__declared = { Notion: ['query-data-sources', 'notion-update-page', 'notion-create-pages', 'fetch'], Slack: ['slack_send_message_draft'] }; });
    await q.goto(`file://${here('../dist/fetch-stand-in.html')}`); await until(q, '#today-data', { state: 'attached' }); await pass(q, 800);
    const openT = async (title) => { await work(q); const i = await q.evaluate((x) => JSON.parse(document.getElementById('today-data').textContent).items.find((y) => y.title === x)?.id, title); await q.evaluate((x) => document.querySelector(`.row-t[data-id="${CSS.escape(x)}"]`)?.click(), i); await pass(q, 600); };
    await openT('Book the table for the birthday dinner'); const gmail = await q.locator('#card .prep [data-do="draft"]').count();
    await openT('Answer Juno about the chart colours'); const slack = await q.locator('#card .prep [data-do="draft"]').count();
    say('a draft tool the page\'s declaration does not list: Copy only there (Gmail), Save draft where it does (Slack)', gmail === 0 && slack === 1);
    await q.close(); await page.bringToFront();
  }
  say('nothing on the page sends: no Send button, no send tool called', await noSend() && !(await page.evaluate(() => window.__notionCalls.some((c) => /send_message$|^reply$|^send_message/.test(c.tool)))));
  await c.close();
});

/* ---------- 4. Block this time ---------- */
check('Block this time: hold, undo, escape, refusal, hang, create and reload', async () => {
  const { c, page, w, cfg, urlOf, mark, sent, event, onRow } = await open({ trackIds: true });
  const cals = (n) => page.evaluate((k) => window.__notionCalls.slice(k).filter((c) => c.server === 'Google_Calendar').map((c) => ({ tool: c.tool, input: c.input })), n);
  const blockB = page.locator('#card [data-do="block"]'), inCal = page.locator('#card a.k-button', { hasText: 'Open in Google Calendar' });
  await onRow('Prep the roadmap check-in');
  say('a time already in Google Calendar is not offered again: the way to its event instead', !(await blockB.count()) && (await inCal.getAttribute('href'))?.includes('example-roadmap-prep'));
  const t = 'Decide the empty state wording', url = await urlOf(t); await onRow(t);
  say('a to-do with a time ahead, only suggested, offers Block this time under its plan, on a line of its own with what it rests on', /Today ·/.test(await page.locator('#card [data-do="plan"]').textContent()) && (await page.locator('#card .meta.plan > .meta-b:last-child > [data-do="block"]:first-child + .block-line').count()) === 1 && await page.evaluate(() => { const p = document.querySelector('#card [data-do="plan"]').getBoundingClientRect(), g = document.querySelector('#card .meta-b').getBoundingClientRect(), row = document.querySelector('#card .meta.plan').getBoundingClientRect(); return g.top >= p.bottom - 1 && Math.abs(g.left - row.left) <= 1; }));
  let from = await mark(); await blockB.click(); await w(300);
  say('one press holds for five seconds and shows privacy and availability', /Blocking in 5s · Undo/.test(await blockB.textContent()) && (await page.locator('#card').innerText()).includes('Private · Busy · Google Calendar') && !(await cals(from)).length);
  await blockB.click(); await page.clock.fastForward(6000); await w(200);
  say('Undo cancels before Google', /Block this time/.test(await blockB.textContent()) && !(await cals(from)).length);
  await blockB.click(); await page.keyboard.press('Escape'); await page.clock.fastForward(6000);
  say('Escape cancels the hold', !(await cals(from)).length && await blockB.isVisible());
  const hold = async () => { await blockB.click(); await page.clock.fastForward(5100); await w(1000); };
  await page.evaluate(() => { window.__blockFail = { code: 'not_in_manifest' }; });
  await hold();
  await until(page, page.locator('#card').getByText('Connect Google Calendar · Choose one account'));
  say('Calendar refusal is inline with a next step', (await page.locator('#card').innerText()).includes('Connect Google Calendar') && !(await sent(from)).length && await blockB.isEnabled());
  await page.evaluate(() => { window.__blockFail = { hang: true }; }); from = await mark();
  await hold();
  say('while Google answers the button takes no second press', await blockB.isDisabled());
  await page.clock.fastForward(21000); await w(600);
  say('unclear outcome prevents another press', (await page.locator('#card').innerText()).includes('This time may already be blocked') && !(await blockB.count()) && (await cals(from)).length === 1);
  await page.locator('#card [data-do="notblocked"]').click();
  from = await mark(); await hold(); const calls = await sent(from);
  const made = await cals(from), ev = made[0]?.input || {};
  say('one private busy event, no guests or conference', made.length === 1 && made[0].tool === 'create_event' && ev.summary === t && ev.eventType === 'DEFAULT' && ev.availability === 'AVAILABILITY_BUSY' && ev.timeZone === cfg.timezone && ev.endTime > ev.startTime && ev.description === 'From Fetch' && ev.calendarId === 'primary' && !ev.focusTimeProperties && ev.visibility === 'private' && ev.notificationLevel === 'NONE' && !ev.attendees && !ev.conferenceData, JSON.stringify(made));
  const p = props(updateOf(calls, url));
  say('… and the to-do keeps it: the suggested time made the owner\'s, the event\'s id and link, and an Events line that says it went from the page', p['Plan set by'] === 'Person' && /T/.test(p['date:Plan start:start']) && /^stand-in-event-\d+$/.test(p['Calendar block ID']) && /^https:\/\/calendar\.google\.com\//.test(p['Calendar block URL']) && locks(p, 'Plan') && event(calls, url, /Blocked .* in Google Calendar from the page/), JSON.stringify(p));
  say('… then it is not offered again: the way to the event instead', !(await blockB.count()) && (await inCal.count()) === 1);
  await pass(page, 25e3);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await pass(page, 10e3);
  await onRow(t);
  say('… through the reads after it too', !(await blockB.count()) && (await inCal.count()) === 1 && (await cals(from)).length === 1);
  await c.close();
});

/* ---------- 5. Save failure and retry ---------- */
check('save failure and retry', async () => {
  const { c, page, w, idOf, urlOf, mark, sent, EVENTS } = await open();
  const retryButton = () => page.locator('ui-toast button', { hasText: 'Retry' });
  const t = 'Draft the quarterly design update', url = await urlOf(t);
  await work(page); await w();
  await page.evaluate(() => { window.__notionFail = { tool: 'notion-update-page', code: 'upstream_error' }; });
  let from = await mark();
  await page.locator(`button[data-do="done"][data-id="${await idOf(t)}"]`).first().click(); await w(1500);
  let calls = await sent(from);
  say('a refused save does not flag the last read as failed', !await page.locator('#status [data-asof] strong').count());
  say('a save Notion refuses: the page says the change is not finished, with Retry, and writes no Events line for it', /Not finished in Notion/.test(await page.locator('ui-toast').allTextContents().then((a) => a.join(' '))) && (await retryButton().count()) > 0 && !createsIn(calls, EVENTS).length);
  await pass(page, 15e3);
  say('… then shows the to-do as Notion holds it: not done', (await page.locator(`button[data-do="done"][data-id="${await idOf(t)}"]`).count()) === 1 && (await page.evaluate((u) => Object.values(window.__notionRows)[0].find((r) => r.url === u)?.Status, url)) !== 'Done');
  from = await mark(); await retryButton().last().click(); await w(1500); calls = await sent(from);
  const retryEv = createsIn(calls, EVENTS).map(props)[0] || {};
  if (/^page-[0-9a-f-]{36}$/.test(retryEv['Action ID'] || '')) allActionIds.push(retryEv['Action ID']);
  say('… and Retry reads it, sends it with its Events line, and says Saved', (await page.evaluate((u) => Object.values(window.__notionRows)[0].find((r) => r.url === u)?.Status, url)) === 'Done' && createsIn(calls, EVENTS).length === 1 && /Saved to Notion/.test(await page.locator('ui-toast').allTextContents().then((a) => a.join(' '))));
  await c.close();
});

/* ---------- 6. Review of the first live build (findings 1 to 13) ---------- */
check('first live build review: findings 1 to 13', async () => {
  const { c, page, w, cfg, EVENTS, idOf, urlOf, mark, sent, onRow, undo, menuPick, reread, toasts } = await open();
  const adopts = () => page.evaluate(() => window.__adopts);
  const data = () => dataOf(page);
  const readNow = () => reread();
  const pastLag = (ms) => pass(page, ms);
  const leadWords = () => page.locator('#card [data-lead] .swap > span:first-child').first().textContent();
  const sessionOf = (u) => page.evaluate((u) => Object.values(window.__notionRows)[2].find((r) => r['Started by'] === 'Person' && JSON.parse(r['To-do'] || '[]')[0] === u)?.url, u);
  const briefOf = (u) => page.evaluate((u) => Object.values(window.__notionRows)[1].find((r) => /^(Brief|Prep)$/.test(r.Kind) && JSON.parse(r['To-do'] || '[]')[0] === u)?.url, u);

  let t = 'Reply to Lea on the onboarding copy', url = await urlOf(t); await onRow(t);
  await page.locator('#card [data-lead]').first().click(); await w();
  const copiedFirst = (await leadWords()) === 'Mark sent';
  await page.evaluate((u) => { const P = Object.values(window.__notionRows)[1], old = P.find((r) => JSON.parse(r['To-do'] || '[]')[0] === u); old.State = 'Used'; P.push({ ...old, url: `https://www.notion.so/${'ab'.repeat(16)}`, State: 'Ready', Text: 'A newer draft, written after the thread moved on.' }); }, url);
  await pastLag(61e3); await readNow();
  say('finding 1: a replacement draft brought by a refresh asks to be copied, never "Mark sent" at once', copiedFirst && (await leadWords()) === 'Copy reply' && /newer draft/.test(await page.locator('#card .prep[data-ready] .draft').textContent()));

  t = 'Update the brand guidelines'; url = await urlOf(t); await onRow(t);
  await page.evaluate(() => { window.__notionDelay = { 'notion-update-page': 2500 }; }); let from = await mark();
  await menuPick('state:flight');
  await planThirdDay(page);
  await w(6500); await page.evaluate(() => { window.__notionDelay = null; });
  let ups = updatesOf(await sent(from), url);
  say('finding 2: a second edit made while the first saves keeps the first one\'s lock', ups.length === 2 && locks(ups[0], 'Status') && locks(ups[1], 'Status', 'Plan', 'Do on'));

  t = 'Get the legal wording for the banner'; url = await urlOf(t);
  const since0 = await page.evaluate((u) => Object.values(window.__notionRows)[0].find((r) => r.url === u)['date:Waiting since:start'], url);
  await onRow(t); from = await mark();
  await page.locator('#card [data-do="replied"]').first().click(); await w(1200); await undo();
  ups = updatesOf(await sent(from), url);
  say('finding 3: Undo of "They replied" puts the wait back with the time it began, not now', ups.length === 2 && ups[1].Status === 'Waiting' && new Date(ups[1]['date:Waiting since:start']).getTime() === new Date(since0).getTime());

  t = 'Confirm the survey dates'; url = await urlOf(t);
  await page.evaluate((u) => { const P = Object.values(window.__notionRows)[1]; P.push({ ...P[0], url: `https://www.notion.so/${'cd'.repeat(16)}`, 'To-do': JSON.stringify([u]), Kind: 'Nudge', Text: 'A gentle nudge on the dates.', To: 'Juno Brandt', State: 'Ready' }); }, url);
  await pastLag(61e3); await readNow(); await onRow(t);
  await page.locator('#card [data-lead]').first().click(); await w(); from = await mark();
  await page.locator('#card [data-lead]').first().click(); let p = props(updateOf(await sent(from), url));
  const pageNow = await page.evaluate(() => Date.now());
  say('… and a nudge sent on a to-do already waiting starts the wait again, now', Math.abs(new Date(p['date:Waiting since:start']).getTime() - pageNow) < 120e3 && p['Waiting on'] === 'Juno');

  t = 'Review the toggle switch'; url = await urlOf(t); await onRow(t);
  const brief1 = await briefOf(url);
  await page.locator('#card [data-lead]').first().click(); await w();
  await page.evaluate(() => { window.__notionDelay = { 'notion-create-pages': 2000 }; }); from = await mark();
  await page.locator('#card [data-lead]').first().click(); await w(150); await undo();
  await w(7000); await page.evaluate(() => { window.__notionDelay = null; });
  let calls = await sent(from);
  say('finding 5: Undo pressed before the session is created still marks that session Failed', updatesOf(calls, await sessionOf(url)).some((x) => x.State === 'Failed'));
  say('finding 11: starting from a brief marks the brief Used; Undo puts it back Ready', updatesOf(calls, brief1).map((x) => x.State).join() === 'Used,Ready');

  await page.evaluate(() => { window.__notionLag = 120e3; });
  t = 'Prep the roadmap check-in'; url = await urlOf(t); const pid = await idOf(t);
  await walkReady(page); await w();
  await page.evaluate((i) => document.querySelector(`[data-do="jump"][data-id="${CSS.escape(i)}"]`)?.click(), pid); await w(400);
  // a prep sheet is read, not started: this one is started in an agent from the bar at its foot
  await page.locator('#card [data-do="agent"]').first().click(); await w(1500);
  await readNow();
  const keptRun = (await data()).items.find((x) => x.id === pid)?.flightBy === 'you';
  from = await mark();
  await page.evaluate((i) => document.querySelector(`.acted [data-do="revert"][data-id="${CSS.escape(i)}"]`)?.click(), pid);
  const sid = await sessionOf(url);
  await until(page, ([n, u]) => window.__notionCalls.slice(n).some((x) => x.tool === 'notion-update-page' && u && (x.input.page_id === u || u.includes(x.input.page_id))), { arg: [from, sid], ms: 360e3, step: 2000 }).catch(() => {});
  calls = await sent(from);
  say('finding 5: a refresh before Notion returns the new session keeps it, and Undo still marks it Failed', keptRun && updatesOf(calls, sid).some((x) => x.State === 'Failed'));
  await page.evaluate(() => { delete window.__notionLag; });

  await page.locator('.nav-i', { hasText: 'Plan ahead' }).click(); await w();
  const order = (await data()).items.map((x) => x.id);
  const sug = (await page.evaluate(() => [...new Set([...document.querySelectorAll('.col .blk[data-suggested][data-id]')].map((b) => b.dataset.id))])).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const [okId, badId] = sug, urlById = async (i) => (await data()).items.find((x) => x.id === i)?.n.url;
  const okUrl = await urlById(okId), badUrl = await urlById(badId);
  await page.evaluate((u) => { window.__notionFail = { tool: 'notion-update-page', page: u }; }, badUrl); from = await mark();
  await page.locator('.vh-actions > [data-do="keep"]').click();
  await until(page, () => [...document.querySelectorAll('ui-toast')].some((x) => /Not finished in Notion/.test(x.textContent)), { ms: 20e3, step: 250 }).catch(() => {});
  const said = await toasts(); calls = await sent(from);
  const eventFor = (u) => createsIn(calls, EVENTS).map(props).some((x) => x['To-do']?.[0] === u);
  await pass(page, 15e3);
  const setOn = await page.evaluate((ids) => ids.map((i) => !!document.querySelector(`.col .blk[data-id="${CSS.escape(i)}"]:not([data-suggested])`)), [okId, badId]);
  say(`finding 6: of ${sug.length} kept at once, the one Notion refuses is said not finished, with no event, and shown as Notion has it; the rest stay saved`, sug.length >= 2 && eventFor(okUrl) && !eventFor(badUrl) && setOn[0] && !setOn[1] && /Not finished in Notion/.test(said));

  await w(3000); await readNow();
  const meetingsIn = (d) => [...d.days, ...d.ahead].reduce((a, x) => a + x.meetings.length, 0), m0 = meetingsIn(await data());
  await page.evaluate((ds) => { window.__notionFail = { tool: 'query-data-sources', ds }; }, cfg.meetingsDsId);
  await fetchAgain(page); const m1 = meetingsIn(await data()), failedOnce = await page.evaluate(() => !window.__notionFail);
  say('a partial read offers Try again', await page.locator('#status [data-asof] strong').isVisible());
  say(`finding 7: when the meetings cannot be read, the meetings read before stay (${m0} → ${m1}), straight after that read, and the page says so`, failedOnce && m0 > 0 && m1 === m0 && /meetings could not be read/i.test(await toasts()));

  await walkReady(page); await w(); await page.clock.fastForward(9000);
  await page.locator('#card [data-snooze-for]').click(); await w(400);
  await page.locator('[data-snooze-words]').first().fill('fri'); await w();
  const n0 = await adopts(), title0 = (await page.locator('#card-title').textContent()).trim();
  await page.evaluate((u) => { Object.values(window.__notionRows)[0].find((r) => r.url === u).Title = 'Renamed in Notion'; }, await urlOf(title0));
  await pastLag(21e3);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await pass(page, 15e3);
  say('finding 13: a refresh while the person types is read, and its redraw waits: the field keeps its words and its focus', (await adopts()) > n0 && (await page.locator('#card-title').textContent()).trim() === title0 && (await page.locator('[data-snooze-words]').first().inputValue()) === 'fri' && await page.evaluate(() => !!document.activeElement?.matches('[data-snooze-words]')));
  await page.keyboard.press('Escape'); await w();
  await pass(page, 3e3);
  say('… and the page redraws once he is done', (await page.locator('#card-title').textContent()).trim() === 'Renamed in Notion');
  const inFocus = (await page.locator('#card-title').textContent()).trim(), focusUrl = await urlOf(inFocus);
  await page.evaluate((u) => { const r = Object.values(window.__notionRows)[0].find((x) => x.url === u); r.Status = 'Done'; r['date:Done at:start'] = new Date().toISOString(); }, focusUrl);
  await pastLag(21e3); await readNow();
  say('… a refresh that finds the to-do in focus closed elsewhere keeps it in focus until the person moves on', !!focusUrl && (await page.locator('#card-title').textContent()).trim() === inFocus);
  const reopen = page.locator('#card [data-lead]', { hasText: 'Put back' });
  say('second review, finding 1: the card kept in focus shows the to-do closed, with Put back, and no menu of states', (await page.locator('#card ui-menu:not(.prep-more)').count()) === 0 && (await reopen.count()) === 1);
  from = await mark(); if (await reopen.count()) await reopen.click(); p = props(updateOf(await sent(from), focusUrl));
  say('… Put back returns it to Not started and clears Done at, so no closed to-do is left half open', p.Status === 'Not started' && p['date:Done at:start'] === null && locks(p, 'Status'));
  await c.close();
});

/* Block this time: Mark done cancels the hold, and undoing Done does not revive it */
check('Block this time: Mark done cancels the hold, and its Undo does not revive it', async () => {
  const { c, q } = await open();
  const row = q.locator('.row-t', { hasText: 'Decide the empty state wording' }).first();
  await row.click(); await pass(q, 500);
  const action = q.locator('#card [data-do=block]');
  await action.click(); await pass(q, 100);
  await q.locator('#card [data-do=done]').first().click(); await pass(q, 100);
  await q.locator('ui-toast button', { hasText: 'Undo' }).last().click(); await pass(q, 300);
  if (!await action.isVisible()) { await row.click(); await pass(q, 500); }
  say('Mark done cancels the hold even if undone immediately', await action.textContent() === 'Block this time');
  await q.clock.fastForward(6000); await pass(q, 500);
  say('undoing Done does not revive Calendar dispatch', await q.evaluate(() => !window.__notionCalls.some(c => c.tool === 'create_event')));
  await c.close();
});

check('Block this time: a refusal and a mismatched event, on a clock of their own', async () => {
  const { c, q } = await open();
  await q.locator('.row-t', { hasText: 'Decide the empty state wording' }).first().click(); await pass(q, 500);
  const action = q.locator('#card [data-do=block]');
  await q.evaluate(() => { window.__blockFail = { code: 'invalid_params' }; });
  await action.click(); await q.clock.fastForward(5100);
  await until(q, q.locator('#card').getByText('Google Calendar refused these settings'));
  say('a validation refusal leaves the button available', await action.isEnabled());
  await q.evaluate(() => { window.__blockEcho = { visibility: 'public' }; });
  await action.click(); await q.clock.fastForward(5100);
  await until(q, q.locator('#card').getByText('The event doesn’t match the requested block'));
  say('a mismatched event offers inspection without claiming success', await q.locator('#card a', { hasText: 'Open in Google Calendar' }).isVisible() && !await action.count());
  await c.close();
});

/* ---------- the second, third, fourth and fifth reviews: the page's part ---------- */
check('finding 5: the private state read late, while the person types a snooze', async () => {
  const { q, c, on } = await fresh({ delay: 20e3 });
  await walkReady(q);
  await q.locator('#card [data-snooze-for]').click(); await pass(q, 150);
  await q.locator('[data-snooze-words]').fill('friday 2pm'); await on(25);
  const kept = (await q.locator('[data-snooze-words]').count()) && (await q.locator('[data-snooze-words]').inputValue()) === 'friday 2pm' && (await q.evaluate(() => !!document.activeElement?.matches('[data-snooze-words]')));
  const dark = (await q.evaluate(() => document.documentElement.dataset.theme)) === 'dark';
  say('second review, finding 5: the private state read late, while the person types, empties nothing and keeps focus; its theme still comes in', !!kept && dark);
  await q.keyboard.press('Escape'); await on(2);
  await c.close();
});

check('third review, finding 5: a save that fails on one to-do while the person types in another', async () => {
  const { q, c, on } = await fresh();
  await work(q); await pass(q, 150);
  const d = await dataOf(q);
  const [A, B] = d.items.filter((x) => x.state === 'todo' && !x.start.prep && !x.snz).slice(2);
  await q.evaluate((u) => { window.__notionDelay = { 'notion-update-page': 3000 }; window.__notionFail = { tool: 'notion-update-page', page: u }; }, B.n.url);
  await q.locator(`button[data-do="done"][data-id="${B.id}"]`).first().click(); await pass(q, 150);
  await q.evaluate((i) => document.querySelector(`.row-t[data-id="${CSS.escape(i)}"]`)?.click(), A.id); await pass(q, 150);
  await q.locator('#card [data-snooze-for]').click(); await pass(q, 150);
  await q.locator('[data-snooze-words]').fill('friday 2pm'); await on(25);
  const failed = await q.evaluate(() => !window.__notionFail);
  const kept = (await q.locator('[data-snooze-words]').count()) && (await q.locator('[data-snooze-words]').inputValue()) === 'friday 2pm' && (await q.evaluate(() => !!document.activeElement?.matches('[data-snooze-words]')));
  say('third review, finding 5: a save that fails on one to-do while the person types in another empties nothing and keeps his focus', failed && !!kept);
  await q.keyboard.press('Escape'); await on(2);
  await c.close();
});

/* Issue 26: a line's Undo never writes an earlier value over a newer one from Notion. */
check('Undo on a walk\'s line after Notion moved the to-do on writes nothing over it, and says why', async () => {
  const { q, c, w, mark, sent, reread, toasts } = await fresh();
  await walkReady(q); await w();
  const title = (await q.locator('#card-title').textContent()).trim();
  const id = await q.evaluate((tt) => JSON.parse(document.getElementById('today-data').textContent).items.find((x) => x.title.trim() === tt)?.id, title);
  await q.locator(`#card [data-snooze-for="${id}"]`).first().click(); await w(400);
  await q.locator('[data-snooze-words]').first().fill('friday 2pm'); await w();
  await q.keyboard.press('Enter'); await w(1500);
  const line = `.acted [data-do="revert"][data-id="${id}"]`, lined = (await q.locator(line).count()) === 1;
  // snoozed to another time in Notion, and read again
  const later = '2026-12-14T09:00:00.000+01:00';
  await q.evaluate(([i, v]) => { const t = Object.values(window.__notionRows)[0].find((x) => x.url.endsWith(i)); t['date:Snooze until:start'] = v; }, [id, later]);
  await reread();
  const from = await mark();
  await q.locator(line).click(); await w(1500);
  const calls = await sent(from), said = await toasts();
  const held = await q.evaluate((i) => Object.values(window.__notionRows)[0].find((x) => x.url.endsWith(i))['date:Snooze until:start'], id);
  say('issue 26: Undo on a snoozed line Notion has since snoozed to another time writes nothing, keeps that snooze and says why', lined && calls.length === 0 && held === later && /It changed in Notion since, so it is left as it is/.test(said), `${lined} ${calls.length} writes, ${held}; ${said}`);
  await c.close();
});

check('finding 8: an open to-do in a walk of today\'s quick wins that leaves today on a refresh keeps its card', async () => {
  const { q, c, on } = await fresh();
  await q.keyboard.press('Meta+k');
  await q.locator('#cmdk-input').fill('Quick wins');
  await q.locator('ui-command-item[value="shortwalk:quick"]').click();
  await until(q, '#card-title');
  const title0 = (await q.locator('#card-title').textContent()).trim();
  const id = await q.evaluate((tt) => JSON.parse(document.getElementById('today-data').textContent).items.find((x) => x.title.trim() === tt)?.id, title0);
  await on(21);
  await q.evaluate((i) => { const [T, P] = Object.values(window.__notionRows), t = T.find((x) => x.url.endsWith(i)); t['date:Do on:start'] = null; t['date:Plan start:start'] = null; t['date:Plan end:start'] = null; t['Plan set by'] = null; for (const r of P) if (JSON.parse(r['To-do'])[0] === t.url) r.State = 'Used'; document.dispatchEvent(new Event('visibilitychange')); }, id);
  await on(15);
  say('second review, finding 8: an open to-do in a walk of today\'s quick wins that leaves today on a refresh stays in focus', (await q.evaluate(() => window.__adopts)) > 0 && (await q.locator('#card-title').textContent()).trim() === title0);
  const a0 = await q.evaluate(() => window.__adopts);
  await q.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await on(3);
  const skippedQuick = (await q.evaluate(() => window.__adopts)) === a0;
  await on(20);
  const a1 = await q.evaluate(() => window.__adopts);
  await q.locator('#status [data-do="refresh"]').click();
  await q.clock.runFor(3000);
  const manualImmediate = (await q.evaluate(() => window.__adopts)) > a1;
  say('becoming-visible re-read waits 20s while Fetch again fetches at once', skippedQuick && manualImmediate);
  say('… and the re-read it put off follows once the 20s are over', a1 > a0, `${a0} → ${a1}`);
  await c.close();
});

check('finding 2: a status change on a started to-do leaves its session and brief alone', async () => {
  const { q, c, on } = await fresh();
  const d = await dataOf(q), t = d.items.find(picks.brief);
  await work(q); await pass(q, 150);
  await q.evaluate((i) => document.querySelector(`.row-t[data-id="${CSS.escape(i)}"]`)?.click(), t.id); await pass(q, 150);
  await q.locator('#card [data-lead]').first().click(); await pass(q, 150); await q.locator('#card [data-lead]').first().click(); await on(10);
  await q.evaluate((u) => { const s = Object.values(window.__notionRows)[2].find((x) => x['Started by'] === 'Person' && JSON.parse(x['To-do'])[0] === u); s.Result = 'A result the runner wrote'; }, t.n.url);
  const n0 = await q.evaluate(() => window.__notionCalls.length);
  await q.locator('#card ui-menu button').first().click(); await pass(q, 150); await q.locator('ui-menu-item[value="state:waiting"]').first().click(); await on(10);
  const r = await q.evaluate(([t, n0]) => { const [T, P, S] = Object.values(window.__notionRows), s = S.find((x) => x['Started by'] === 'Person' && JSON.parse(x['To-do'])[0] === t.n.url); return { todo: T.find((x) => x.url === t.n.url).Status, session: s?.State, result: s?.Result, brief: P.find((x) => x.url.endsWith(t.start.prep)).State, touched: window.__notionCalls.slice(n0).filter((x) => x.tool === 'notion-update-page' && s && s.url.endsWith(String(x.input.page_id).replace(/-/g, ''))).length }; }, [t, n0]);
  say('second review, finding 2: "Set to waiting" on a started to-do sets Waiting and leaves its session, its result and its brief alone', r.todo === 'Waiting' && r.session === 'Started' && r.result === 'A result the runner wrote' && r.brief === 'Used' && r.touched === 0, JSON.stringify(r));
  await c.close();
});

check('A. Undo of a start after its runner finished the session, through the page\'s own controls', async () => {
  const { q, c, on } = await fresh();
  const d = await dataOf(q), t = d.items.find(picks.brief);
  await work(q); await pass(q, 150);
  await q.evaluate((i) => document.querySelector(`.row-t[data-id="${CSS.escape(i)}"]`)?.click(), t.id); await pass(q, 150);
  await q.locator('#card [data-lead]').first().click(); await pass(q, 150); await q.locator('#card [data-lead]').first().click(); await pass(q, 1200);
  await q.evaluate((u) => { const s = Object.values(window.__notionRows)[2].find((x) => x['Started by'] === 'Person' && JSON.parse(x['To-do'])[0] === u); Object.assign(s, { State: 'Finished', Result: 'A result the runner wrote' }); }, t.n.url);
  const n0 = await q.evaluate(() => window.__notionCalls.length);
  await q.evaluate(() => [...document.querySelectorAll('ui-toast button')].filter((b) => /Undo/.test(b.textContent)).at(-1)?.click()); await pass(q, 1500);
  const said = await q.locator('ui-toast').allTextContents().then((a) => a.join(' '));
  await on(15);
  const r = await q.evaluate(([t, n0]) => { const [T, , S] = Object.values(window.__notionRows), s = S.find((x) => x['Started by'] === 'Person' && JSON.parse(x['To-do'])[0] === t.n.url); return { todo: T.find((x) => x.url === t.n.url).Status, session: s?.State, result: s?.Result, touched: window.__notionCalls.slice(n0).filter((x) => x.tool === 'notion-update-page' && s && s.url.endsWith(String(x.input.page_id).replace(/-/g, ''))).length }; }, [t, n0]);
  say('fourth review A: Undo of a start whose runner has finished leaves the session and its result, puts the to-do back, and says so', r.todo === 'Not started' && r.session === 'Finished' && r.result === 'A result the runner wrote' && r.touched === 0 && /left as it is/.test(said), `${JSON.stringify(r)} ${said}`);
  await c.close();
});

check('B. Ticking done after another writer locked a field: that lock stays', async () => {
  const { q, c, on } = await fresh();
  await work(q); await pass(q, 150);
  const d = await dataOf(q), t = d.items.find(picks.plain);
  await q.evaluate((u) => { const r = Object.values(window.__notionRows)[0].find((x) => x.url === u); r['Person-locked fields'] = JSON.stringify([...JSON.parse(r['Person-locked fields'] || '[]'), 'Priority']); }, t.n.url);
  await q.locator(`button[data-do="done"][data-id="${t.id}"]`).first().click(); await on(5);
  const r = await q.evaluate((u) => { const x = Object.values(window.__notionRows)[0].find((y) => y.url === u); return { status: x.Status, locks: JSON.parse(x['Person-locked fields']) }; }, t.n.url);
  say('fourth review B: ticking done after another writer locked Priority keeps that lock beside Status', r.status === 'Done' && r.locks.includes('Priority') && r.locks.includes('Status'), JSON.stringify(r));
  await c.close();
});

async function truthIn(q, id) {
  const [rows, at] = await q.evaluate(() => [window.__notionRows, Date.now()]);
  setNow(new Date(at)); const T = Object.values(rows), qs = queries({}, todayKey());
  const K = ['todos', 'prepared', 'sessions', 'events', 'meetings', 'rollup'];
  const raw = Object.fromEntries(qs.map((x) => [x.key, T[K.indexOf(x.of || x.key)].filter((r) => !r.__trash && x.test(r))]));
  const P = toPage(raw, { person: 'Robin Example', readAt: new Date(at).toISOString(), seen: {}, since: null }); setNow(null);
  return shownOf(P.items.find((x) => x.id === id) || P.ended.find((x) => x.id === id));
}
const shownOf = (t) => (!t ? 'none' : t.done || t.gone ? JSON.stringify({ closed: t.done ? 'done' : 'not mine' }) : JSON.stringify({ state: t.state, snz: t.snz || null, flightBy: t.flightBy || null, waitingOn: t.waitingOn || null, day: t.day || null, slot: t.slot?.set ? [t.slot.day, t.slot.s, t.slot.e] : null, start: t.start?.kind || null, prep: t.start?.prep || null }));
const onPage = async (q, id) => shownOf(await q.evaluate((i) => { const d = JSON.parse(document.getElementById('today-data').textContent); return d.items.find((x) => x.id === i) || d.ended?.find((x) => x.id === i); }, id));
async function threeReads(q, ids, label, wait = 40) {
  const bad = [], t0 = await q.evaluate(() => Date.now()), since = async () => ((await q.evaluate(() => Date.now())) - t0) / 1000;
  for (const at of [5, 12, 25]) {
    const left = at * 1000 - (await since()) * 1000; if (left > 0) await tick(q, Math.ceil(left));
    const n = await q.evaluate(() => window.__adopts);
    await q.locator('#status [data-do="refresh"]').click();
    await until(q, (prev) => window.__adopts > prev, { arg: n, ms: wait * 1000, step: 250 }).catch(() => {});
    if ((await q.evaluate(() => window.__adopts)) === n) { bad.push(`${label}: no read taken in within ${wait} s of the refresh at ${at} s`); continue; }
    for (const id of ids) { const a = await onPage(q, id), b = await truthIn(q, id); if (a !== b) bad.push(`${label}, refresh at ${at} s (taken in at ${Math.round(await since())} s): page ${a} ≠ Notion ${b}`); }
  }
  return bad;
}

check('1. Mark started on a brief, a refresh inside the lag: the card must not offer "Mark started" again', async () => {
  const { q, c } = await fresh();
  const d = await dataOf(q), t = d.items.find(picks.brief);
  await rowIn(q, t.id); await leadOf(q).click(); await pass(q, 150); await leadOf(q).click();
  await tick(q, 2000); await q.locator('#status [data-do="refresh"]').click(); await tick(q, 8500);
  await rowIn(q, t.id);
  const words = await leadText(q), again = /Mark started|Copy brief/.test(words);
  const at10 = await onPage(q, t.id), truth10 = await truthIn(q, t.id);
  if (again) { await leadOf(q).click(); await pass(q, 150); if (/Mark started/.test(await leadText(q))) await leadOf(q).click(); }
  await tick(q, 3000);
  const runs = await q.evaluate((u) => Object.values(window.__notionRows)[2].filter((x) => x['Started by'] === 'Person' && JSON.parse(x['To-do'])[0] === u).length, t.n.url);
  const failed = await q.evaluate(() => window.__notionCalls.some((x) => x.failed));
  say('fifth review 1: Mark started, then a refresh while Notion\'s lists still hold the old to-do: the card shows it started, never offers "Mark started" again, and Notion holds one session', !again && at10 === truth10 && runs === 1 && !failed, `lead "${words}"; ${at10} vs ${truth10}; ${runs} sessions`);
  await c.close();
});

// The full 7-action × undo/redo × lagging-refresh matrix lives in test/save-checks.mjs (part 00b).
// Here we prove the live DOM + ⌘Z/⌘⇧Z + bulk Keep + Refresh button wiring through lagging reads.
check('step 2, lagging lists: keyboard undo/redo and bulk Keep through lagging refreshes', async () => {
  const bad = [];
  {
    const { q, c } = await fresh();
    await work(q); await pass(q, 120);
    const [a, b] = (await dataOf(q)).items.filter(picks.plain);
    await q.locator(`button[data-do="done"][data-id="${a.id}"]`).first().click();
    await tick(q, 3000); await q.mouse.click(500, 2);
    await key(q, 'ControlOrMeta+z');
    bad.push(...await threeReads(q, [a.id], 'done undone', 40));
    await q.locator(`button[data-do="done"][data-id="${b.id}"]`).first().click();
    await tick(q, 2000); await key(q, 'ControlOrMeta+z'); await tick(q, 2000); await key(q, 'ControlOrMeta+Shift+z');
    bad.push(...await threeReads(q, [b.id], 'quick undo+redo', 40));
    await c.close();
  }
  {
    const { q, c } = await fresh();
    await q.locator('.nav-i', { hasText: 'Plan ahead' }).click(); await pass(q, 150);
    const ids = await q.evaluate(() => [...new Set([...document.querySelectorAll('.col .blk[data-suggested][data-id]')].map((b) => b.dataset.id))]);
    await q.locator('.vh-actions > [data-do="keep"]').click();
    bad.push(...await threeReads(q, ids, 'bulk keep', 90));
    if (!ids.length) bad.push('bulk keep: nothing to act on');
    await c.close();
  }
  say('step 2, lagging lists: keyboard undo/redo and bulk Keep stay true to Notion after refreshes at 5, 12 and 25 s', !bad.length, bad.join(' | '));
});

check('4. the private state slow to read: a page of its own, its document there before it opens', async () => {
  const KEPT = 'data/users/u-stand-in/today', FIRST = `01000001${'0'.repeat(24)}`, SECOND = `01000002${'0'.repeat(24)}`;
  const { ctx: ctx2, page: p2 } = await openStandIn(browser, {
    dbDelay: 20e3,
    seed: { theme: 'dark', listW: 520, shut: { done: false }, seen: { [FIRST]: '2026-12-01T10:00:00.000Z' }, since: '2026-12-01T00:00:00.000Z', extra: 'kept' },
    listen,
  });
  await work(p2); await pass(p2, 300);
  await p2.evaluate((i) => document.querySelector(`.row-t[data-id="${i}"]`)?.click(), SECOND); await pass(p2, 300);
  await pass(p2, 3200);
  const doc1 = await p2.evaluate((k) => window.__dbDocs.get(k), KEPT);
  say('finding 4: while the private state is slow to read, nothing is written over it', doc1?.theme === 'dark' && doc1.seen?.[FIRST] && doc1.extra === 'kept');
  await pass(p2, 20.2e3); await pass(p2, 3200);
  const doc2 = await p2.evaluate((k) => window.__dbDocs.get(k), KEPT);
  say('… once read, what the person opened meanwhile is added to it, and his theme comes back', doc2?.theme === 'dark' && doc2.listW === 520 && doc2.seen?.[FIRST] && doc2.seen?.[SECOND] && doc2.extra === 'kept' && (await p2.evaluate(() => document.documentElement.dataset.theme)) === 'dark');
  await ctx2.close();
});

check('2. a control a read left behind: the redraw waits while the snooze popover or a menu is open, the data does not', async () => {
  const { q, c, pageErrs } = await fresh();
  const [A, B] = (await dataOf(q)).items.filter(picks.plain);
  await rowIn(q, A.id); await q.locator('#card [data-snooze-for]').click(); await pass(q, 200);
  await q.evaluate((u) => { const r = Object.values(window.__notionRows)[0].find((x) => x.url === u); r.Status = 'Done'; r['date:Done at:start'] = new Date().toISOString(); }, A.n.url);
  await tick(q, 21e3); await readIn(q);
  const waited = await q.locator('.snz-pick').first().isVisible(), from = await q.evaluate(() => window.__notionCalls.length);
  await q.locator('.snz-pick').first().click(); await tick(q, 3000);
  const row = await rowOfUrl(q, A.n.url);
  say('review before version 8, 2: a snooze picked after a read brought its to-do closed changes nothing: no write, no snooze on the closed row, and the card shows it closed, with Put back', waited && (await writesOf(q, from)) === 0 && row.status === 'Done' && !row.snooze && !row.before && (await q.locator('.snz-pick').count()) === 0 && (await q.locator('#card [data-lead]', { hasText: 'Put back' }).count()) === 1, JSON.stringify(row));
  await rowIn(q, B.id); await q.locator('#card ui-menu button').first().click(); await pass(q, 200);
  await q.evaluate((u) => { Object.values(window.__notionRows)[0].find((x) => x.url === u).__trash = true; }, B.n.url);
  await tick(q, 21e3); await readIn(q);
  const openMenu = await q.locator('ui-menu-item[value="state:flight"]').first().isVisible(), from2 = await q.evaluate(() => window.__notionCalls.length), e0 = pageErrs.length;
  await q.locator('ui-menu-item[value="state:flight"]').first().click(); await tick(q, 3000);
  say('… and a state chosen after a read took its to-do away changes nothing and breaks nothing: the page shows what it holds now', openMenu && pageErrs.length === e0 && (await writesOf(q, from2)) === 0 && (await q.locator('#card').count()) === 0 && (await q.locator(`.row-t[data-id="${B.id}"]`).count()) === 0, pageErrs.slice(e0).join(' | '));
  await c.close();
});

check('4. Plan ahead on its earliest week, which a read then takes away', async () => {
  const { q, c, pageErrs } = await fresh();
  await q.locator('.nav-i', { hasText: 'Plan ahead' }).click(); await pass(q, 150);
  const earlier = q.locator('.cal-strip [data-do="page"][data-arg="-1"]');
  let back = 0; while (!(await earlier.isDisabled()) && back < 12) { await earlier.click(); await pass(q, 80); back++; }
  const first = await q.locator('[data-menu="dates"] .range').textContent();
  await q.evaluate(() => { Object.values(window.__notionRows)[0].find((r) => r.Title === 'One from four weeks back').__trash = true; });
  await tick(q, 21e3);
  const n = await q.evaluate(() => window.__adopts), e0 = pageErrs.length;
  await q.locator('#status [data-do="refresh"]').click();
  await until(q, (prev) => window.__adopts > prev, { arg: n, ms: 40e3, step: 250 }).catch(() => {});
  await tick(q, 1000);
  const now = (await q.locator('[data-menu="dates"] .range').count()) ? await q.locator('[data-menu="dates"] .range').textContent() : '';
  say('review before version 8, 4: Plan ahead on an earlier week the record no longer reaches shows the earliest week it has, and nothing breaks', back > 2 && (await q.evaluate(() => window.__adopts)) > n && pageErrs.length === e0 && !!now && now !== first && await earlier.isDisabled() && (await q.locator('.history .agod').count()) > 0, `${back} weeks back; "${first}" → "${now}"; ${pageErrs.slice(e0).join(' | ')}`);
  await c.close();
});

check('5, 6 and 8. For agents, what counts as seen, and a snoozed to-do opened from search', async () => {
  const { q, c } = await fresh();
  const d = await dataOf(q), byId = new Map(d.items.map((x) => [x.id, x]));
  await search(q, 'For agents', 'shortwalk:agents'); await until(q, '#card-title');
  const walked = (await q.locator('.index .ix').evaluateAll((l) => l.map((b) => b.dataset.id))).map((id) => byId.get(id));
  say('review before version 8, 5: For agents goes through to-dos with a brief for an agent, never a prep or a decision sheet', walked.length > 0 && walked.every((x) => x.start.sheet === 'brief') && d.items.some((x) => x.start.sheet === 'prep' && x.ready), walked.map((x) => `${x.title} (${x.start.sheet})`).join(', '));
  await tick(q, 2000);
  say('review before version 8, 6: the to-do a walk puts in focus counts as seen', walked[0].unread && (await keptSeen(q)).includes(walked[0].id), `${walked[0].title}: unread ${walked[0].unread}`);
  await q.locator('.back').first().click(); await pass(q, 150);
  const fresh1 = d.items.find((x) => x.unread && x.state === 'todo' && !x.snz && !walked.includes(x) && !x.start.prep);
  await search(q, fresh1.title, `open:${fresh1.id}`); await tick(q, 2000);
  say('… and so does one opened from search: its row loses its dot, and the look is kept', (await q.locator('#card-title').textContent()).trim() === fresh1.title && (await q.locator(`.row:has(.row-t[data-id="${fresh1.id}"])`).count()) === 1 && (await q.locator(`.row[data-unread]:has(.row-t[data-id="${fresh1.id}"])`).count()) === 0 && (await keptSeen(q)).includes(fresh1.id), fresh1.title);
  const back = d.items.find((x) => x.n.wake);
  await search(q, back.title, `open:${back.id}`);
  const told = await q.locator('#card .cue[data-tone="info"]').allTextContents();
  await rowIn(q, asleepNot(d).id); await rowIn(q, back.id);
  say('… a to-do back for a reason says why on its card, opened from search or from its row, as the reason is cleared in the record', told.join() === `Back: ${back.n.wake}` && (await q.locator('#card .cue[data-tone="info"]').count()) === 1 && (await q.evaluate((u) => Object.values(window.__notionRows)[0].find((r) => r.url === u)['Wake reason'], back.n.url)) == null, told.join());
  const asleep = d.items.find((x) => x.snz);
  await search(q, asleep.title, `open:${asleep.id}`);
  say('review before version 8, 8: a snoozed to-do opened from search has its row beside its card: Snoozed is unfolded', (await q.locator('#card-title').textContent()).trim() === asleep.title && await q.locator(`.row-t[data-id="${asleep.id}"]`).isVisible() && (await q.locator('.bh-fold[data-arg="snz"]').getAttribute('aria-expanded')) === 'true', asleep.title);
  await c.close();
});

check('7. a group folded on a page of version 7, kept under its name alone', async () => {
  const { q, c } = await fresh({ seed: { shut: { Website: true, waiting: true } } });
  await work0(q);
  await q.locator('[data-do=group][data-arg="area"]').click(); await pass(q, 150);
  const first = await q.locator('.bands > .band .bh-fold').first().evaluate((b) => [b.dataset.arg, b.getAttribute('aria-expanded')]);
  say('review before version 8, 7: a group folded under its old name is still folded: the largest area, which Work would open', first.join() === 'work:area:Website,false', first.join());
  await c.close();
});

check('10. a phone: the list ends with the fetched time, after a list control is changed too', async () => {
  const { q, c } = await fresh({ viewport: { width: 390, height: 844 } });
  const foot = () => q.locator('.list-foot [data-asof]').textContent();
  const before = (await foot()).trim();
  await q.locator('[data-menu="controls"]').click(); await pass(q, 200);
  await q.locator('[data-options="controls"] label', { hasText: 'Show latest activity' }).click(); await pass(q, 200);
  say('review before version 8, 10: on a phone, changing a list control leaves the fetched time at the list’s end', /^Fetched \d\d:\d\d/.test(before) && (await foot()).trim() === before && (await q.locator('.bands .row[data-act]').count()) > 0, `"${before}" → "${(await foot()).trim()}"`);
  await c.close();
});

check('11. a prep marked read before case counted stays read; marked again, a change of its capitals alone asks for it to be read again', async () => {
  const peek = await fresh(), p = (await dataOf(peek.q)).days[0].meetings.find((m) => m.prep).prep; await peek.c.close();
  const { q, c } = await fresh({ seed: { prepRead: { [`${p.id}/${p.day}/${hash(p.text)}`]: '2026-12-03T10:00:00.000Z' } } });
  await q.locator('.nav-i', { hasText: 'Plan ahead' }).click(); await pass(q, 150);
  const block = q.locator(`.entry-open[data-arg="${p.id}:${p.day}"]`), pressed = () => q.locator('#entry [data-do="readprep"]').getAttribute('aria-pressed');
  const kept = /, read$/.test(await block.getAttribute('aria-label'));
  await block.click(); await pass(q, 200);
  const shown = await pressed();
  await q.locator('#entry [data-do="readprep"]').click(); await pass(q, 200); const unread = await pressed();
  await q.locator('#entry [data-do="readprep"]').click(); await pass(q, 200); const again = await pressed();
  say('review before version 8, 11: a prep marked read on an earlier page is still read, and can be marked unread and read again', kept && shown === 'true' && unread === 'false' && again === 'true', `${kept} ${shown} ${unread} ${again}`);
  await q.evaluate((id) => { const m = Object.values(window.__notionRows)[4].find((r) => r.url.endsWith(id)); m.Prep = m.Prep.toUpperCase(); }, p.id);
  await tick(q, 21e3); await fetchAgain(q);
  say('… and a prep whose capitals alone changed since is to be read again', (await pressed()) === 'false' && /[A-Z]{4}/.test(await q.locator('#entry .draft').textContent()), await pressed());
  await c.close();
});

check('15. a read\'s redraw gives the keyboard its place back: a pill, a card\'s action, a row, and the row beside one the read took', async () => {
  const { q, c } = await fresh();
  const d = await dataOf(q), [A, B] = d.items.filter(picks.plain);
  await work0(q);
  await rowIn(q, A.id); await q.keyboard.press('Tab');
  await q.locator('[data-do=group][data-arg="area"]').focus(); await readIn(q);
  const pill = await focusOn(q);
  await q.locator('#card .f-bar [data-do="done"]').focus(); await readIn(q);
  const action = await focusOn(q);
  await q.locator(`.row-t[data-id="${B.id}"]`).focus(); await readIn(q);
  const row = await focusOn(q);
  const beside = await q.locator(`.row:has(.row-t[data-id="${B.id}"])`).evaluate((r) => [r.nextElementSibling, r.previousElementSibling].find((x) => x?.matches('.row'))?.querySelector('.row-t')?.dataset.id);
  await q.evaluate((u) => { Object.values(window.__notionRows)[0].find((x) => x.url === u).__trash = true; }, B.n.url);
  await tick(q, 21e3); await readIn(q);
  const after = await focusOn(q);
  say('review before version 8, 15: a redraw after a read leaves the keyboard where it was: on its pill, its action in the card, its row; and beside a row the read took away', pill === 'group:area::' && action === `done::${A.id}:card` && row === `show::${B.id}:row` && !!beside && after === `show::${beside}:row`, [pill, action, row, after].join(' | '));
  await c.close();
});

check('a reply planned for another day, and one taken off its day: both as the owner left them after a read', async () => {
  const { q, c } = await fresh();
  const [A, B] = (await dataOf(q)).items.filter((x) => picks.message(x) && !x.day && !x.slot);
  const today = (id) => q.locator(`.row:has(.row-t[data-id="${id}"]) .row-due`).textContent();
  await rowIn(q, A.id); const was = (await today(A.id)).trim();
  await planThirdDay(q); await pass(q, 300);
  const planned = (await today(A.id)).trim();
  await tick(q, 25e3); await readIn(q);
  say('a reply the owner planned for another day is not on today, before a read and after it', /^(Today|\d{1,2}:\d{2})$/.test(was) && planned === '' && (await today(A.id)).trim() === '', `"${was}" → "${planned}" → "${(await today(A.id)).trim()}"`);
  await rowIn(q, B.id); await q.locator('#card [data-do=plan]').click(); await q.locator('.planner [data-unplan]').click(); await pass(q, 300);
  const off = (await today(B.id)).trim();
  await tick(q, 25e3); await readIn(q);
  await q.locator('.nav-i', { hasText: 'Plan ahead' }).click(); await pass(q, 200);
  say('… and a reply taken off its day (No time yet) stays off it through a read: no suggested time comes back', off === '' && (await q.locator(`.col .blk[data-id="${B.id}"]`).count()) === 0 && (await q.locator(`.pool .poolrow[data-id="${B.id}"]`).count()) === 1, off);
  await c.close();
});

check('a read that fails while the page shows what it read before: Retry and Dismiss', async () => {
  const { q, c, on } = await fresh();
  const toasts = () => q.evaluate(() => [...document.querySelectorAll('ui-toast')].map((t) => `${t.querySelector('ui-toast-title').textContent} [${[...t.querySelectorAll('ui-toast-action:not([hidden]) button, ui-toast-close:not([hidden]) button')].map((x) => x.textContent).join(', ')}]`));
  const failRead = async () => { await q.evaluate(() => { window.__notionFail = { tool: 'query-data-sources' }; }); await q.locator('#status [data-do="refresh"]').click(); await on(3); };
  await failRead();
  const shown = await toasts();
  await q.locator('ui-toast button', { hasText: 'Dismiss' }).click(); await on(1);
  const dismissed = await toasts();
  await failRead();
  await q.locator('ui-toast button', { hasText: 'Retry' }).click();
  await q.clock.runFor(3000);
  const back = await toasts(); await on(6);
  const gone = await toasts();
  say('a failed read says so with Retry and Dismiss; Dismiss puts it away; Retry reads again and says Notion answered, then leaves', shown.join() === 'Could not reach Notion. Showing what was read before. [Retry, Dismiss]' && !dismissed.length && back.join() === 'Notion answered again. Up to date. []' && !gone.length, JSON.stringify({ shown, dismissed, back, gone }));
  await c.close();
});

check('the background re-read every five minutes: it reads Notion again, and a failed one stays quiet', async () => {
  const { q, c, pageErrs } = await fresh({ poll: true });
  await pass(q, 5e3);
  const reads = () => q.evaluate(() => window.__notionCalls.filter((x) => x.tool === 'query-data-sources' && !x.cached).length);
  const adopts = () => q.evaluate(() => window.__adopts);
  const time = q.locator('#status [data-asof]'), stamp = () => time.locator('span').first().textContent();
  const toastCount = () => q.locator('ui-toast').count();
  const r0 = await reads(), a0 = await adopts(), e0 = pageErrs.length;
  await pass(q, 5 * 60e3 + 5e3);
  say('every five minutes the page reads Notion again on its own and takes the answer in, without a word', (await reads()) > r0 && (await adopts()) > a0 && !(await toastCount()) && pageErrs.length === e0, JSON.stringify({ reads: [r0, await reads()], adopts: [a0, await adopts()], errs: pageErrs.slice(e0) }));
  const s0 = await stamp(), a1 = await adopts();
  const failed = [];
  for (let i = 0; i < 3; i++) {
    // every call of that read fails, not the first alone
    await q.evaluate(() => Object.defineProperty(window, '__notionFail', { configurable: true, get: () => ({ tool: 'query-data-sources', code: 'upstream_error' }), set() {} }));
    await pass(q, 5 * 60e3);
    await q.evaluate(() => { delete window.__notionFail; });
    failed.push({ toasts: await toastCount(), time: (await time.textContent()).trim() });
  }
  say('… a background re-read that fails, three times over, stays quiet: no toast, no error, Try again beside the time it read before', failed.every((f) => f.toasts === 0 && f.time.startsWith(s0) && /Try again$/.test(f.time)) && (await adopts()) === a1 && pageErrs.length === e0, JSON.stringify({ s0, failed, errs: pageErrs.slice(e0) }));
  await pass(q, 5 * 60e3);
  say('… and the next one that answers takes it in and puts Try again away', (await adopts()) > a1 && !/Try again/.test(await time.textContent()) && !(await toastCount()), (await time.textContent()).trim());
  await c.close();
});

/* ---------- review of b315a28 (PR 9): split into parallel cases ---------- */
const b315 = () => {
  const PREP = (q) => q.evaluate(() => Object.keys(window.__notionRows)[1]);
  const draftOf = async (q, title) => { const t = (await dataOf(q)).items.find((x) => x.title === title); const prep = await q.evaluate(([u, k]) => window.__notionRows[k].find((r) => r.State === 'Ready' && JSON.parse(r['To-do'] || '[]')[0] === u)?.url, [t.n.url, await PREP(q)]); return { id: t.id, prep }; };
  const setQ = async (q, u, p) => q.evaluate(([x, v, k]) => Object.assign(window.__notionRows[k].find((r) => r.url === x), v), [u, p, await PREP(q)]);
  const textQ = async (q, u) => q.evaluate(([x, k]) => window.__notionRows[k].find((r) => r.url === x)?.Text, [u, await PREP(q)]);
  const stateQ = async (q, u) => q.evaluate(([x, k]) => window.__notionRows[k].find((r) => r.url === x)?.State, [u, await PREP(q)]);
  const field = (q) => q.locator('#card .prep[data-msg] .draft-t');
  const atEnd = async (q) => { await field(q).click(); await field(q).evaluate((el) => el.setSelectionRange(el.value.length, el.value.length)); };
  const sayQ = (q) => q.locator('#card .prep-say').first().textContent().then((x) => x.trim()).catch(() => '');
  const active = (q) => q.evaluate(() => { const a = document.activeElement; return !a || a === document.body ? 'BODY' : `${a.dataset.do || a.className || a.tagName}${a.closest('#card .prep[data-msg]') ? '@prep' : a.closest('#card') ? '@card' : ''}${a.closest('.acts-rest') ? '@rest' : ''}${a.closest('.prep-more') ? '@more' : ''}`; });
  const visible = (q, sel) => q.locator(sel).first().evaluate((el) => el.checkVisibility()).catch(() => false);
  return { draftOf, setQ, textQ, stateQ, field, atEnd, sayQ, active, visible, SAM: 'Nudge Sam about the hiring brief', JUNO: 'Answer Juno about the chart colours', LEA: 'Reply to Lea on the onboarding copy', VENUE: 'Book the table for the birthday dinner' };
};

check('b315a28 (PR 9): stale redraw conflict and Mark sent while saving', async () => {
  const { draftOf, setQ, textQ, stateQ, field, atEnd, SAM } = b315();
  const jump = async (q, ms, read = false) => {
    const step = async () => { await q.clock.fastForward(1000); await q.waitForTimeout(10); };
    for (let i = 0; i < ms / 1000; i++) await step();
    if (!read) return;
    const n = await q.evaluate(() => window.__adopts); await q.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    for (let i = 0; i < 40 && (await q.evaluate(() => window.__adopts)) === n; i++) await step();
  };
  {
    const { q, c } = await fresh(); const { id, prep } = await draftOf(q, SAM); await rowIn(q, id);
    const shown = await field(q).inputValue();
    await q.locator('#card [data-snooze-for]').click(); await q.waitForTimeout(100);
    await setQ(q, prep, { Text: 'AGENT REWRITE: Sam, the brief is due Monday.' }); await jump(q, 21e3); await jump(q, 0, true);
    await q.keyboard.press('Escape'); await q.waitForTimeout(50);
    const stale = (await field(q).inputValue()) === shown;
    await atEnd(q); await q.keyboard.type(' Sounds good!'); await q.evaluate(() => document.activeElement?.blur()); await tick(q, 3000);
    say('review of b315a28, 1: words edited while a newer version waited to be drawn: Changed elsewhere, and Notion keeps the newer words', stale && (await textQ(q, prep)) === 'AGENT REWRITE: Sam, the brief is due Monday.' && (await q.locator('#card .clash').count()) === 1, `${stale} ${JSON.stringify(await textQ(q, prep))}`);
    await c.close();
  }
  {
    const { q, c } = await fresh(); const { id, prep } = await draftOf(q, SAM); await rowIn(q, id);
    await q.evaluate(() => { window.__notionDelay = { 'notion-update-page': 2000 }; });
    await atEnd(q); await q.keyboard.type(' Thanks!'); await q.evaluate(() => document.activeElement?.blur()); await pass(q, 100);
    await q.locator('#card .prep [data-lead]').click(); await pass(q, 150);
    await q.locator('#card .prep [data-lead]').click(); await pass(q, 150);
    await tick(q, 20000); await q.evaluate(() => { window.__notionDelay = null; }); await tick(q, 3000);
    const text = await textQ(q, prep);
    say('review of b315a28, 5: Mark sent while the edit is still saving: the edit lands, then the draft is used with those words', /Thanks!$/.test(text || '') && (await stateQ(q, prep)) === 'Used' && !/not marked used/.test(await q.locator('ui-toast').allTextContents().then((a) => a.join(' '))), `${await stateQ(q, prep)} ${JSON.stringify(text)}`);
    await c.close();
  }
});

check('b315a28 (PR 9): keyboard and focus on edit field, Done, Escape, Restore and Save draft', async () => {
  const { draftOf, field, atEnd, active, visible, SAM, JUNO } = b315();
  const samCard = async () => { const f = await fresh(); const { id } = await draftOf(f.q, SAM); await rowIn(f.q, id); return f; };
  {
    const { q, c } = await samCard();
    await atEnd(q); await q.keyboard.type('!'); await q.keyboard.press('Tab'); await pass(q, 150);
    const onDone = await active(q), doneShows = await visible(q, '#card [data-do="editDone"]');
    await tick(q, 2000); await pass(q, 100);
    const stillDone = await active(q);
    await q.keyboard.press('Enter'); await pass(q, 150);
    say('review of b315a28, 2: Tab from the words lands on Done and stays there (a save meanwhile too); Enter on it goes to the card\'s main action', onDone === 'editDone@prep' && doneShows && stillDone === 'editDone@prep' && /^(main|draft)@prep@rest$/.test(await active(q)), `${onDone} ${doneShows} ${stillDone} ${await active(q)}`);

    await atEnd(q); await q.keyboard.type('?'); await q.locator('#card [data-do="editDone"]').click({ timeout: 3000 }).catch(() => {}); await pass(q, 150);
    say('… a click on Done ends the edit: the card\'s actions are back and the focus is on its main action', /^(main|draft)@prep@rest$/.test(await active(q)) && (await visible(q, '#card .acts-rest .k-button')), await active(q));

    await atEnd(q); await q.keyboard.press('Escape'); await pass(q, 150);
    say('… Escape in the words goes to the card\'s main action', /^(main|draft)@prep@rest$/.test(await active(q)), await active(q));

    await tick(q, 2000);
    const was = await field(q).inputValue();
    await atEnd(q); await q.keyboard.press('ControlOrMeta+A'); await q.keyboard.press('Backspace'); await pass(q, 100);
    await q.locator('#card .prep-say [data-do="restore"]').click({ timeout: 3000 }).catch(() => {}); await pass(q, 150);
    say('… Restore clicked while the words have the focus: the first click lands, the words are back, the focus stays in them', (await field(q).inputValue()) === was && (await active(q)) === 'draft-t@prep', `${JSON.stringify((await field(q).inputValue()).slice(0, 20))} ${await active(q)}`);
    await q.evaluate(() => document.activeElement?.blur()); await tick(q, 3000);
    await c.close();
  }
  {
    const { q, c } = await fresh(); const { id } = await draftOf(q, JUNO); await rowIn(q, id);
    await q.evaluate(() => { window.__notionDelay = { slack_send_message_draft: 3000 }; });
    await q.locator('#card [data-do="draft"]').focus(); await q.keyboard.press('Enter'); await pass(q, 150);
    const during = await active(q);
    await tick(q, 8000); await pass(q, 150); await q.evaluate(() => { window.__notionDelay = null; });
    say('review of b315a28, 2: Save draft from the keyboard keeps the focus while it saves, and it goes on to the card\'s main action after', during === 'draft@prep@rest' && /^main@prep@rest$/.test(await active(q)), `${during} ${await active(q)}`);
    await c.close();
  }
});

check('b315a28 (PR 9): folded draft, changed while focused, focus across redraw', async () => {
  const { draftOf, setQ, textQ, field, atEnd, sayQ, active, SAM, JUNO, LEA } = b315();
  const { q, c } = await fresh();
  {
    const { id } = await draftOf(q, LEA); await rowIn(q, id);
    const before = await q.locator('#card [data-do="fold"][data-arg^="p:"]').getAttribute('aria-expanded');
    await field(q).click(); await pass(q, 100);
    const fold = q.locator('#card [data-do="fold"][data-arg^="p:"]');
    say('review of b315a28, 7: a folded long draft whose words are clicked opens whole, and its fold says Show less, expanded', before === 'false' && (await fold.getAttribute('aria-expanded')) === 'true' && /Show less/.test(await fold.textContent()) && !(await q.locator('#card .draft[data-short]').count()), `${before} ${await fold.getAttribute('aria-expanded')} ${await fold.textContent()}`);
  }
  {
    const { id, prep } = await draftOf(q, SAM); await rowIn(q, id);
    await atEnd(q); await setQ(q, prep, { Text: 'Rewritten by the agent a moment ago.' });
    await q.keyboard.type(' (mine)'); await tick(q, 2000); await pass(q, 100);
    say('review of b315a28, 11: changed elsewhere while the words still have the focus: "Changed elsewhere" beside Done', (await sayQ(q)) === 'Changed while you edited' && (await active(q)) === 'draft-t@prep', `${JSON.stringify(await sayQ(q))} ${await active(q)}`);
  }
  {
    const { id, prep } = await draftOf(q, JUNO); await rowIn(q, id);
    await q.locator('#card .prep-more ui-menu-trigger button').focus(); await q.keyboard.press('Shift'); await tick(q, 21e3); await readIn(q);
    say('review of b315a28, 12: a read while the card\'s ••• has the focus: the focus stays on that •••, not the status menu', /@more$/.test(await active(q)), await active(q));
    await q.evaluate(() => { window.__notionFail = { tool: 'notion-update-page', code: 'upstream_error' }; });
    await atEnd(q); await q.keyboard.type(' (unsaved)'); await q.keyboard.press('Escape'); await tick(q, 2000); await pass(q, 100);
    const line = await sayQ(q);
    await q.locator('#card .prep-say [data-do="editAgain"]').focus(); await q.keyboard.press('Enter'); await tick(q, 3000); await pass(q, 150);
    say('… Try again pressed from the keyboard: the edit saves and the focus goes to the card\'s main action, not the page heading', /^Couldn’t save your edit · Try again/.test(line) && /Copy my edit/.test(line) && /\(unsaved\)$/.test(await textQ(q, prep)) && /^(main|draft)@prep@rest$/.test(await active(q)), `${line} / ${await active(q)}`);
  }
  await c.close();
});

check('b315a28 (PR 9): Outlook mark and Saving… / Saved', async () => {
  const { draftOf, setQ, atEnd, sayQ, VENUE } = b315();
  const { q, c } = await fresh(); const { id, prep } = await draftOf(q, VENUE);
  await setQ(q, prep, { 'Send to': JSON.stringify({ via: 'outlook', to: ['bookings@example.com'], subject: 'Table for six on Saturday', outside: true }) }); await tick(q, 21e3); await readIn(q); await rowIn(q, id);
  const routed = await q.locator('#card .dest svg[aria-label]').evaluateAll((l) => l.map((x) => x.getAttribute('aria-label')).join(','));
  await setQ(q, prep, { 'Send to': null, 'Target URL': null, Where: 'Outlook' }); await tick(q, 21e3); await readIn(q); await rowIn(q, id);
  const plain = await q.locator('#card .dest svg[aria-label]').evaluateAll((l) => l.map((x) => x.getAttribute('aria-label')).join(','));
  say('review of b315a28, 10: an Outlook email shows Outlook\'s mark, with a route and without one, never Gmail\'s', /outlook/i.test(routed) && /outlook/i.test(plain) && !/gmail/i.test(routed + plain), `${routed} / ${plain}`);
  await q.evaluate(() => { window.__notionDelay = { 'notion-update-page': 2000 }; });
  await atEnd(q); await q.keyboard.type(' See you!'); await tick(q, 2000); await pass(q, 100);
  const saving = await sayQ(q);
  for (let i = 0; i < 8 && (await sayQ(q)) === 'Saving to Fetch…'; i++) await tick(q, 1000);
  await q.evaluate(() => { window.__notionDelay = null; });
  say('review of b315a28, 13: a pause in typing says Saving… while the write is under way, then Saved', saving === 'Saving to Fetch…' && (await sayQ(q)) === 'Saved in Fetch', `${saving} / ${await sayQ(q)}`);
  await c.close();
});

/* Start in agent marks one to-do, the last one pressed, once the page gives way to Claude; Undo works when the person is
   back, whatever was read meanwhile. window.__blocked: the check says itself when the page gives way (__away). */
check('Start in agent: one press, one start, and Undo on the way back', async () => {
  const SHIP = 'Ship the new table', AUDIT = 'Audit the spacing tokens';
  const begin = async () => { const f = await fresh(); await f.q.evaluate(() => { window.__blocked = true; }); return f; };
  const press = async (q, title) => { await q.locator('.row-t', { hasText: title }).first().click(); await pass(q, 400); await q.locator('#card [data-do="agent"]').first().click(); await pass(q, 200); };
  const away = async (q, hidden) => { await q.evaluate((h) => window.__away(h), hidden); await pass(q, 300); };
  const held = (q, title) => q.evaluate((title) => {
    const rows = Object.values(window.__notionRows).flat(), t = rows.find((r) => r.Title === title), id = t.url.split('/').pop();
    return { status: t.Status, sessions: rows.filter((r) => r['Started by'] === 'Person' && String(r['To-do']).includes(id)).map((r) => r.State).join(), brief: rows.filter((r) => r.Kind === 'Brief' && String(r['To-do']).includes(id)).map((r) => r.State).join() };
  }, title);
  const undo = (q) => q.locator('ui-toast button', { hasText: 'Undo' }).first();
  let { q, c } = await begin();
  const was = await held(q, AUDIT);
  await press(q, AUDIT); await away(q, true); await tick(q, 5000);
  // planned in Notion while the person is away
  await q.evaluate((title) => Object.assign(Object.values(window.__notionRows).flat().find((r) => r.Title === title), { 'date:Plan start:start': '2026-12-07T10:00:00.000Z', 'date:Plan start:is_datetime': 1, 'date:Plan end:start': '2026-12-07T11:00:00.000Z', 'date:Plan end:is_datetime': 1, 'Plan set by': 'Person', 'date:Do on:start': '2026-12-07' }), AUDIT);
  await tick(q, 30e3);
  const gone = await held(q, AUDIT);
  await away(q, false); await tick(q, 2000);
  await undo(q).click(); await tick(q, 90e3);
  const back = await held(q, AUDIT), plan = await q.evaluate((title) => { const r = Object.values(window.__notionRows).flat().find((x) => x.Title === title); return [r['date:Plan start:start'], r['Plan set by'], r['date:Do on:start']].join(); }, AUDIT);
  say('… and leaves the plan it was given meanwhile', plan === '2026-12-07T10:00:00.000Z,Person,2026-12-07', plan);
  say('back from Claude after the page read Notion again, Undo takes the start back: the to-do, its session and its brief', gone.status === 'In flight' && gone.sessions === 'Started' && back.status === was.status && back.sessions === 'Failed' && back.brief === was.brief, JSON.stringify({ was, gone, back }));
  await c.close();
  ({ q, c } = await begin());
  await press(q, SHIP); await press(q, AUDIT); await away(q, true); await tick(q, 5000);
  const two = [await held(q, SHIP), await held(q, AUDIT)];
  say('pressed on two to-dos before the page gave way: only the last is started', two[0].status !== 'In flight' && !two[0].sessions && two[1].status === 'In flight' && two[1].sessions === 'Started', JSON.stringify(two));
  await c.close();
  ({ q, c } = await begin());
  await press(q, SHIP); await q.locator('ui-toast button', { hasText: 'Mark started' }).first().click(); await pass(q, 900);
  const offered = await undo(q).isVisible().catch(() => false);
  await undo(q).click(); await pass(q, 300); await away(q, true); await tick(q, 90e3);
  const once = await held(q, SHIP);
  say('Mark started by hand keeps its Undo, and the page giving way after that starts nothing again', offered && once.status !== 'In flight' && once.sessions === 'Failed', JSON.stringify({ offered, once }));
  await c.close();
  ({ q, c } = await begin());
  await press(q, AUDIT); await q.locator('.row-t', { hasText: SHIP }).first().click(); await pass(q, 300);
  await q.locator('#card .act-more button').first().click(); await pass(q, 300); await q.locator('#card .act-more ui-menu-item[value="prompt"]').click(); await pass(q, 300);
  await q.locator('ui-toast', { hasText: 'Prompt copied' }).locator('button', { hasText: 'Mark started' }).click(); await pass(q, 300);
  await away(q, true); await tick(q, 5000);
  const other = [await held(q, AUDIT), await held(q, SHIP)];
  say('a start that opened nothing, then another to-do started from Copy prompt: the page giving way starts nothing more', other[0].status !== 'In flight' && !other[0].sessions && other[1].sessions === 'Started', JSON.stringify(other));
  await c.close();
});

/* ---------- Settings: the person's Settings page in Notion, one line per choice ---------- */
const openSettings = async (q, section) => {
  await q.keyboard.press('ControlOrMeta+k'); await pass(q, 300); await q.locator('#cmdk-input').fill('settings'); await pass(q, 300);
  await q.locator('ui-command-item[value="settings:"]').click(); await pass(q, 600);
  if (section) { await q.locator(`#settings ui-tabs-tab[value="${section}"] button`).click(); await pass(q, 400); }
};
const settingsBody = (q) => q.evaluate(() => window.__notionPages.settings?.body ?? null);
check('settings: a choice is saved to its own line, said saved, and still there after a reload', async () => {
  const { page: q, ctx: c } = await openStandIn(browser, { listen, tag: 'settings' });
  await pass(q, 3000);
  const before = await settingsBody(q);
  await openSettings(q, 'drafts');
  await q.locator('#settings [data-one="draft_length"][data-v="short"]').click(); await pass(q, 2000);
  const after = await settingsBody(q), told = await q.locator('ui-toast').allTextContents().then((a) => a.join(' '));
  say('pressing Short changes only the draft_length line of the Settings page', after === before.replace('draft_length: "normal"', 'draft_length: "short"'));
  say('… and says Saved, with Undo, once Notion holds it', /Saved\. Used from the next run/.test(told) && /Undo/.test(told));
  await q.locator('ui-toast button', { hasText: 'Undo' }).last().click(); await pass(q, 1500);
  say('Undo is a new change: the line is back, and the dialog shows Normal pressed', (await settingsBody(q)) === before && await q.locator('#settings [data-one="draft_length"][data-v="normal"]').getAttribute('aria-pressed') === 'true');
  await q.locator('#settings [data-one="draft_length"][data-v="short"]').click(); await pass(q, 1500);
  await q.locator('#settings ui-tabs-tab[value="you"] button').click(); await pass(q, 400);
  const role = q.locator('#settings [data-text="role"]');
  await role.fill('Design lead, Growth'); await q.keyboard.press('Enter'); await pass(q, 800);
  say('typed words are saved on Enter, and the field says Saved', (await settingsBody(q)).includes('role: "Design lead, Growth"') && await q.locator('#settings .st-field[data-state=saved] [data-text="role"]').count() === 1);
  await q.reload(); await until(q, '#today-data', { state: 'attached' }); await pass(q, 3000);
  await openSettings(q, 'drafts');
  say('after a reload the choice is still there', await q.locator('#settings [data-one="draft_length"][data-v="short"]').getAttribute('aria-pressed') === 'true');
  await q.locator('#settings ui-tabs-tab[value="you"] button').click(); await pass(q, 400);
  say('… and so are the typed words', await q.locator('#settings [data-text="role"]').inputValue() === 'Design lead, Growth');
  await c.close();
});
check('settings: typed words are kept against a newer line, and Saved is only for the words sent', async () => {
  const { page: q, ctx: c } = await openStandIn(browser, { listen, tag: 'settings-words', trackAdopts: true });
  await pass(q, 3000);
  await openSettings(q, 'words');
  const box = q.locator('#settings [data-words]'), field = q.locator('#settings .st-field:has([data-words])');
  await box.click(); await q.keyboard.type('Write to Mo in French.');
  // someone else, in Notion, and a read lands while the person types
  await q.evaluate(() => { const p = window.__notionPages.settings; p.body = p.body.replace('instructions: ""', 'instructions: "Newer words from Notion"'); });
  await q.clock.fastForward(21e3); await readIn(q); await pass(q, 2000);
  await q.keyboard.press('Control+Enter'); await pass(q, 3000);
  say('words begun before a read brought a newer line are not written over it', (await settingsBody(q)).includes('instructions: "Newer words from Notion"'));
  say('… the field keeps the words typed and says the line changed in Notion', await box.inputValue() === 'Write to Mo in French.' && await field.getAttribute('data-state') === 'dirty' && /changed in Notion/i.test(await field.locator('.st-bad').textContent() || ''), JSON.stringify([await box.inputValue(), await field.getAttribute('data-state'), await field.locator('.st-bad').count()]));
  await q.keyboard.press('Control+Enter'); await pass(q, 1000);
  say('… and Save again, now knowing, keeps the person’s words', (await settingsBody(q)).includes('instructions: "Write to Mo in French."') && await field.getAttribute('data-state') === 'saved');
  // typing on while a save is under way: the newer words are not marked Saved
  await q.evaluate(() => { window.__notionDelay = { 'notion-update-page': 4000 }; });
  await box.click(); await q.keyboard.press('End'); await q.keyboard.type(' Keep it short.');
  await q.keyboard.press('Control+Enter'); await pass(q, 300);
  await q.keyboard.press('Control+Enter'); await pass(q, 300);
  const twice = await field.getAttribute('data-state');
  await q.keyboard.type(' And kind.'); await pass(q, 8000);
  say('Save pressed twice says Saved only once Notion holds the words', twice === 'saving');
  say('words typed while a save was under way are not said saved', (await settingsBody(q)).includes('instructions: "Write to Mo in French. Keep it short."') && await field.getAttribute('data-state') === 'dirty' && await box.inputValue() === 'Write to Mo in French. Keep it short. And kind.');
  await c.close();
});
check('rename: a title being edited when a read brings a newer one is never written over it', async () => {
  const { page: q, ctx: c } = await openStandIn(browser, { listen, tag: 'rename-read', trackAdopts: true });
  await pass(q, 3000);
  await walkReady(q); await pass(q, 500);
  const title0 = (await q.locator('#card-title').textContent()).trim();
  const u = await q.evaluate((t) => JSON.parse(document.getElementById('today-data').textContent).items.find((x) => x.title === t)?.n.url, title0);
  await q.locator('#card-title').click(); await pass(q, 200);
  await q.keyboard.press('End'); await q.keyboard.type(' today');
  await q.evaluate((x) => { Object.values(window.__notionRows)[0].find((r) => r.url === x).Title = 'Renamed in Notion'; }, u);
  await q.clock.fastForward(21e3); await readIn(q); await pass(q, 2000);
  await q.keyboard.press('Enter'); await pass(q, 20e3);
  const now = await q.evaluate((x) => Object.values(window.__notionRows)[0].find((r) => r.url === x).Title, u);
  say('the newer title stays in Notion, and the page says so', now === 'Renamed in Notion' && /another title/.test((await q.locator('ui-toast').allTextContents()).join(' ')), now);
  await c.close();
});
check('settings: a copy with no Settings page says so in one line and changes nothing', async () => {
  const { page: q, ctx: c } = await openStandIn(browser, { listen, tag: 'no-settings', query: '?no-settings' });
  await pass(q, 3000);
  const from = await q.evaluate(() => window.__notionCalls.length);
  await openSettings(q, 'drafts');
  const line = await q.locator('#settings .st-body[data-section="drafts"] .st-why').textContent();
  say('the dialog says there is no Settings page and to run /fetch:update', /no Settings page/.test(line || '') && /\/fetch:update/.test(line || ''));
  say('… and offers no control that could change nothing', await q.locator('#settings .st-body button, #settings .st-body input, #settings .st-body textarea').count() === 0);
  const writes = await q.evaluate((n) => window.__notionCalls.slice(n).filter((x) => x.tool === 'notion-update-page').length, from);
  say('… and nothing is written', writes === 0);
  await c.close();
});

await run();
if (!arg('only')) {
  say(`all 10 core/block/retry changes wrote distinct Action IDs (${allActionIds.length})`, allActionIds.length >= 10 && new Set(allActionIds).size === allActionIds.length);
}
const logged = errors();
if (quiet && !fails() && !logged.length) console.log(`ok   writes.mjs (${oks()} checks, no errors logged)`);
else console.log(logged.length ? `ERRORS\n${[...new Set(logged)].join('\n')}` : 'no errors logged');
await browser.close();
process.exit(fails() || logged.length ? 1 : 0);
