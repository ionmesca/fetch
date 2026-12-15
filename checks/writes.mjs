// WRITES. The live page over the stand-in for Notion (host/stand-in.mjs), driven by hand through its own controls: each kind of
// change the person can make on the page is checked for the calls it sends to Notion and the properties in them.
//   node build/page.mjs --stub && node checks/writes.mjs
// Each line printed is one check: "ok" or "FAIL"; the command fails on any FAIL or any error the page logs. The kinds
// the page has no control for yet (dismissing a draft, and editing priority, area, type, due day or estimate) are
// checked where the page makes its writes, in test/shape.test.mjs. The later parts replay the review of the first live build
// (findings 1 to 13), the second review (9293b15) and the third (d32d7aa): each check there failed on the build it was
// found in. (The save path's failures, write by write, are checked in test/save-checks.mjs.)
//
// Each case is a `check(name, async () => { ... })` block on a page of its own (most open one with `fresh()`): the
// cases run side by side in one browser and each one's lines print together (checks/cases.mjs). A new check is a new
// `check(...)` block beside the ones it belongs with, sharing nothing with them but the helpers; it starts
// `const { q, c } = await fresh();` and ends `await c.close();`. Run one alone with `--only=<words of its name>`.
// The page's clock is Playwright's, paused: the stand-in lags as Notion does on it, and a check moves it on (`tick`, `on`,
// `pass` and `until` in checks/settle.mjs) instead of sitting through the lag in real time; every timer due fires, in
// order, and nothing moves between steps, so a check that depends on where in a minute an edit lands puts it there.
import { chromium } from '@playwright/test';
import { queries, toPage } from '../app/record/shape.mjs';
import { setNow, todayKey } from '../app/days.mjs';
import { hash } from '../app/sets.mjs';
import { cases } from './cases.mjs';
import { installClock, pass, until } from './settle.mjs';
process.env.TZ = 'Europe/Berlin'; // the page's own time zone, for working out what Notion holds as the page would show it
const here = (p) => new URL(p, import.meta.url).pathname;
const browser = await chromium.launch();
let page; // the page of the first case, which the helpers just below work on
const w = (ms = 350) => pass(page, ms);
const { say, check, run, fails, listen, errors } = cases(); // each case's lines print together (cases.mjs)
const toastText = () => page.locator('ui-toast').allTextContents().then((a) => a.join(' '));
const idOf = (title) => page.evaluate((t) => JSON.parse(document.getElementById('today-data').textContent).items.find((x) => x.title === t)?.id, title);
const urlOf = (title) => page.evaluate((t) => JSON.parse(document.getElementById('today-data').textContent).items.find((x) => x.title === t)?.n.url, title);
const mark = () => page.evaluate(() => window.__notionCalls.length);
/** The writes sent since `from`, once the page's queue has run dry. */
async function sent(from) { await w(900); return page.evaluate((n) => window.__notionCalls.slice(n).filter((c) => c.server === 'Notion' && c.tool !== 'query-data-sources' && c.tool !== 'fetch').map((c) => ({ tool: c.tool, input: c.input })), from); }
const props = (c) => c?.input.properties || c?.input.pages?.[0].properties || {};
const updateOf = (calls, url) => calls.find((c) => c.tool === 'notion-update-page' && url && (c.input.page_id === url || url.includes(c.input.page_id)));
const createsIn = (calls, ds) => calls.filter((c) => c.tool === 'notion-create-pages' && c.input.parent.data_source_id === ds);
const bare = (id) => id.replace(/^collection:\/\//, '');
let cfg, EVENTS, SESSIONS;
const actionIds = new Set();
/** The Events row every change ends with: a person's edit, with a unique Action ID, on the to-do. */
function event(calls, url, words) {
  const e = createsIn(calls, EVENTS).map(props).find((p) => p['To-do']?.[0] === url) || {};
  const fresh = /^page-[0-9a-f-]{36}$/.test(e['Action ID'] || '') && !actionIds.has(e['Action ID']); actionIds.add(e['Action ID']);
  return e.Kind === 'Person edit' && e.Who === 'Robin Example' && e.Tool === 'Page' && e.Where === 'Page' && fresh && words.test(e.What || '') && /T/.test(e['date:When:start'] || '') && e['date:When:is_datetime'] === 1;
}
const locks = (p, ...names) => { try { const l = JSON.parse(p['Person-locked fields']); return names.every((n) => l.includes(n)); } catch { return false; } };
const touched = (p) => /^\d{4}-\d\d-\d\dT/.test(p['date:Last updated:start'] || '');
// Work starts with two open groups. Reveal the remaining rows for the write scenarios.
const work = async q => {
  await q.locator('.nav-i[data-arg=work]').click(); await pass(q, 150);
  const closed = q.locator('.bands > .band .bh-fold[aria-expanded=false]');
  while (await closed.count()) { await closed.first().click(); await pass(q, 80); }
};
/** Work as it opens, its folds as they are. */
const work0 = async q => { await q.locator('.nav-i[data-arg=work]').click(); await pass(q, 150); };
const walkReady = async q => { await work(q); await q.locator('[data-do=walkband][data-arg="work:focus:ready"]').click(); await pass(q, 150); };
const onRow = async (title) => { await work(page); await w(); const id = await idOf(title); await page.evaluate((i) => document.querySelector(`.row-t[data-id="${CSS.escape(i)}"]`)?.click(), id); await w(500); return id; };
/** The Undo of the latest change's toast (what a person presses within its few seconds). */
const undo = () => page.evaluate(() => [...document.querySelectorAll('ui-toast button')].filter((b) => /Undo/.test(b.textContent)).at(-1)?.click());
const menuPick = async (value) => { await page.locator('#card ui-menu button').first().click(); await w(); await page.locator(`ui-menu-item[value="${value}"]`).first().click(); await w(); };
async function planThirdDay(q) {
  await q.locator('#card [data-do=plan]').click();
  await q.locator('.planner [name=day]').nth(2).click();
  await q.locator('.planner [data-confirm]').click();
}
/* ---------- one page through every kind of change, and the review of the first live build ---------- */
check('one page through every kind of change, and the review of the first live build', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'Europe/Berlin', locale: 'en-GB', permissions: ['clipboard-read', 'clipboard-write'] });
  page = await ctx.newPage(); listen(page);
  await installClock(page, { time: new Date('2026-12-04T09:40:00+01:00') });
  await page.goto(`file://${here('../dist/fetch-stand-in.html')}`);
  await until(page, '#today-data', { state: 'attached' });
  await page.evaluate(() => { window.__adopts = 0; window.addEventListener('fetch:adopted', () => { window.__adopts++; }); });
  cfg = await page.evaluate(() => { const c = JSON.parse(document.getElementById('today-config').textContent); return { ...c, ...c.notion }; });
  EVENTS = bare(cfg.eventsDsId); SESSIONS = bare(cfg.sessionsDsId);
  /* 1. done, a state, not mine */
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
  /* 2. snooze, and clearing the wake reason */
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
  /* 3. a message marked sent */
  t = 'Answer Juno about the chart colours'; url = await urlOf(t); await onRow(t);
  const prep = await page.evaluate((u) => window.__notionRows[Object.keys(window.__notionRows)[1]].find((r) => JSON.parse(r['To-do'] || '[]')[0] === u)?.url, url);
  // Juno's reply leads with Save draft: Copy is behind •••, and Mark sent leads once it is copied
  await page.locator('#card .prep-more button').first().click(); await w(200); await page.locator('ui-menu-item[value="copyAgain"]').click(); await w(); from = await mark();
  await page.locator('#card [data-lead]').first().click(); calls = await sent(from); p = props(updateOf(calls, url));
  const pp = props(updateOf(calls, prep));
  say('"Mark sent" sends Status Waiting on the to-do, locked', p.Status === 'Waiting' && locks(p, 'Status') && touched(p));
  say('… and marks its draft Used, with the time', pp.State === 'Used' && /T/.test(pp['date:Used at:start']) && event(calls, url, /Marked sent to/));
  /* 3b. a message's words edited where they are read, and Save draft: a private draft in the stand-in's Slack or Gmail,
     which keeps and sends nothing. The page never sends: no Send button anywhere. */
  const outside = (n) => page.evaluate((k) => window.__notionCalls.slice(k).filter((c) => c.server !== 'Notion').map((c) => ({ server: c.server, tool: c.tool, input: c.input })), n);
  const rowOfTodo = (u) => page.evaluate((x) => window.__notionRows[Object.keys(window.__notionRows)[1]].find((r) => r.State === 'Ready' && JSON.parse(r['To-do'] || '[]')[0] === x)?.url, u);
  const setRow = (u, props) => page.evaluate(([x, p]) => Object.assign(window.__notionRows[Object.keys(window.__notionRows)[1]].find((r) => r.url === x), p), [u, props]);
  const rowText = (u) => page.evaluate((x) => window.__notionRows[Object.keys(window.__notionRows)[1]].find((r) => r.url === x)?.Text, u);
  /** A read the page takes in, past Notion's lag behind a change made to the record behind its back. */
  const reread = async () => {
    for (let round = 0; round < 2; round++) {
      const n = await page.evaluate(() => window.__adopts);
      await pass(page, 21e3); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      for (let i = 0; i < 40 && (await page.evaluate(() => window.__adopts)) === n; i++) await pass(page, 1000);
    }
  };
  const run = (ms) => pass(page, ms);
  const words = page.locator('#card .prep[data-ready] .draft-t');
  const toEnd = async () => { await words.click(); await words.evaluate((el) => el.setSelectionRange(el.value.length, el.value.length)); };
  const unfocus = async () => { await page.evaluate(() => document.activeElement?.blur()); await w(100); };
  const sayLine = () => page.evaluate(() => document.querySelector('#card .prep-say')?.textContent?.trim() || '');
  const draftB = page.locator('#card .prep [data-do="draft"]');
  const copyItem = async () => { await page.locator('#card .prep-more button').first().click(); await w(200); const it = page.locator('ui-menu-item[value="copyAgain"]'); return it; };
  const noSend = async () => !(await page.locator('#view [data-do="send"]').count()) && !(await page.locator('#view button', { hasText: /^\s*Send( now)?\s*$/ }).count());
  const errorToasts = () => page.locator('ui-toast[data-tone="error"], ui-toast[tone="error"]').count();
  /** The page's time moved on to second `s` of its minute (the next one, when that second has passed). */
  const atSecond = async (s) => run((s * 1e3 - (await page.evaluate(() => Date.now())) % 60e3 + 60e3) % 60e3);
  /** Writes of words to the draft `venue` since `from`. */
  const textWrites = (from) => page.evaluate(([n, u]) => window.__notionCalls.slice(n).filter((c) => c.tool === 'notion-update-page' && u.includes(c.input.page_id) && c.input.properties?.Text != null).length, [from, venue]);
  /** What Notion's lists say draft `u`'s words are now: the stand-in's newest version of the row that a query may return
   * (host/stand-in.mjs, listed), so a check can say the lists still lag. */
  const listWords = (u) => page.evaluate((x) => { const vs = window.__notionRows[Object.keys(window.__notionRows)[1]].find((r) => r.url === x)?.__versions || []; for (let i = vs.length - 1; i >= 0; i--) if (vs[i].shows <= Date.now()) return vs[i].snap.Text; return null; }, u);
  /** An edit made at :52 (atSecond), seen at :64: its minute is over and Notion's lists still lag it. The page still
   * says Checking Notion… and has written the words once: it takes no list's words for an edit younger than LAG. */
  const lagWindow = async (from, want, what) => {
    await run(64e3 - (await page.evaluate(() => Date.now())) % 60e3);
    const line = await sayLine(), n = await textWrites(from), list = await listWords(venue);
    say(`… ${what}, seen after its minute is over while Notion's lists still show the words before it: Checking Notion…, written once, the field and Notion on the edit`, line === 'Checking Notion…' && n === 1 && list !== want && (await rowText(venue)) === want && (await words.inputValue()) === want, JSON.stringify({ line, writes: n, listed: list }));
  };

  await onRow('Nudge Sam about the hiring brief');
  say('a draft with no route keeps Copy only: no Save draft, and nothing anywhere sends', !(await draftB.count()) && (await page.locator('#card .prep [data-lead]').textContent()).includes('Copy nudge') && await noSend());
  t = 'Book the table for the birthday dinner'; url = await urlOf(t); await onRow(t);
  const venue = await rowOfTodo(url), words0 = await rowText(venue);
  say('a Gmail draft with a valid route leads with Save draft; Copy email is behind •••; it says it goes outside', (await page.locator('#card .prep [data-lead]').textContent()).includes('Save draft') && (await (await copyItem()).textContent()).includes('Copy email') && (await page.locator('#card .dest .k-badge', { hasText: 'Outside' }).count()) === 1 && await noSend());
  await page.keyboard.press('Escape'); await w(200);
  say('… its subject shows above its words, and its addresses in the header', (await page.locator('#card .subject').textContent()).trim() === 'Table for six on Saturday' && /bookings@example\.com/.test(await page.locator('#card .dest').textContent()));
  // the words, exactly: what the words holds is what Notion holds, line breaks and blank lines too
  say('the field holds the words exactly as Notion does (blank lines, Thanks,\\nRobin on two lines)', (await words.inputValue()) === words0 && /Thanks,\nRobin$/.test(words0));
  const look = () => words.evaluate((el) => { const r = el.getBoundingClientRect(), c = getComputedStyle(el); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), c.fontSize, c.lineHeight, c.paddingTop, c.paddingLeft].join('|'); });
  const atRest = await look(); from = await mark();
  await toEnd(); await w(100);
  say('a click puts the cursor in the words where they are: nothing moves, the text keeps its size and place', (await look()) === atRest && (await page.locator('#card .prep [data-do="editDone"]').isVisible()), `${atRest} / ${await look()}`);
  await page.keyboard.press('Enter'); await page.keyboard.type('See you then!'); await run(300);
  say('… nothing is written while the person is still typing', !(await page.evaluate((n) => window.__notionCalls.slice(n).filter((c) => c.input?.properties?.Text != null).length, from)));
  await run(1500); calls = await sent(from);
  let edited = calls.filter((c) => c.tool === 'notion-update-page' && venue.includes(c.input.page_id) && c.input.properties?.Text != null);
  say('… a pause keeps the words in Notion in one write, byte for byte (no line break added or lost)', edited.length === 1 && edited[0].input.properties.Text === `${words0}\nSee you then!`, JSON.stringify(edited.map((c) => c.input.properties.Text)));
  say('… and says Saved, beside Done (Saving… while a write is under way: the review of b315a28, 13, below)', (await sayLine()) === 'Saved in Fetch' && (await page.locator('#card .prep [data-do="editDone"]').isVisible()));
  await unfocus();
  // emptied on purpose: Copy and Save draft wait for words; the empty draft is kept, never the old words back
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
  // changed elsewhere: the agent rewrote the draft after the page read it; the person's edit is not written over it
  await reread(); await onRow(t);
  await setRow(venue, { Text: 'Hi,\n\nThe agent rewrote this after the venue answered.\n\nThanks,\nRobin' }); await run(21e3);
  from = await mark();
  await toEnd(); await page.keyboard.type(' (mine)'); await unfocus(); await run(1500);
  say('changed elsewhere: nothing is written, and the card shows both versions with Use latest and Keep mine', !(await sent(from)).some((c) => c.input.properties?.Text != null) && /Changed while you edited/.test(await page.locator('#card .clash').textContent()) && /\(mine\)/.test(await page.locator('#card .clash').textContent()) && /agent rewrote/.test(await page.locator('#card .clash').textContent()) && (await page.locator('#card [data-do="useLatest"]').count()) === 1 && (await page.locator('#card [data-do="keepMine"]').count()) === 1);
  await page.locator('#card [data-do="keepMine"]').click(); await run(1500);
  say('… Keep mine writes the person\'s words over the latest, once', /\(mine\)$/.test(await rowText(venue)) && (await words.inputValue()) === await rowText(venue));
  // (new words each time: a row put back to words the page wrote before reads as Notion's lag, and is held over)
  const words1 = words0.replace('19:30', '19:45'), words2 = words0.replace('19:30', '20:00'), words3 = words0.replace('19:30', '20:15');
  await setRow(venue, { Text: words1 }); await reread(); await onRow(t);
  // Save draft: one Gmail draft of the words Notion holds; nothing written to Notion; then Open draft and Mark sent
  from = await mark();
  await draftB.click(); await run(800);
  let out = await outside(from);
  say('Save draft makes one Gmail draft: the address, the subject, the words exactly; nothing is written to Notion', out.length === 1 && out[0].server === 'Gmail' && out[0].tool === 'create_draft' && JSON.stringify(out[0].input) === JSON.stringify({ to: ['bookings@example.com'], subject: 'Table for six on Saturday', body: words1 }) && !(await sent(from)).length, JSON.stringify(out));
  say('… then Open draft leads, Mark sent beside it, Saved in Gmail', (await page.locator('#card .prep a[data-lead]', { hasText: 'Open draft' }).count()) === 1 && (await page.locator('#card .prep [data-do="main"]', { hasText: 'Mark sent' }).count()) === 1 && (await sayLine()) === 'Saved in Gmail drafts');
  // a draft saved while the words change: the words pressed are saved; Mark sent is for those only
  await setRow(venue, { Text: words2 }); await reread(); await onRow(t);
  await page.evaluate(() => { window.__notionDelay = { create_draft: 3000 }; }); from = await mark();
  await draftB.click(); await run(300);
  await toEnd(); await page.keyboard.type(' P.S. Candles?'); await unfocus(); await run(3500); await page.evaluate(() => { window.__notionDelay = null; }); await run(800);
  out = await outside(from);
  say('Save draft takes the words as they were at the press: an edit during the save is not in the draft', out.length === 1 && out[0].input.body === words2 && /Candles\?$/.test(await rowText(venue)), JSON.stringify(out.map((x) => x.input.body)));
  say('… the card says an earlier version was saved, keeps Copy, and offers no Mark sent for the new words', /earlier version/.test(await sayLine()) && !(await page.locator('#card .prep [data-do="main"]', { hasText: 'Mark sent' }).count()) && (await (await copyItem()).count()) === 1);
  await page.keyboard.press('Escape'); await w(200);
  // what a draft can come to, said once in the card, with Copy in reach; no error toast
  const LINES = [['approval_required', /^Allow Gmail when Claude asks\.$/], ['needs_reauth', /^Reconnect Gmail in Claude\.$/], ['server_not_connected', /^Reconnect Gmail in Claude\.$/], ['upstream_error', /^Gmail didn’t save the draft\.$/], ['blocked_by_policy', /^This page can’t save Gmail drafts\. Copy it instead\.$/]];
  for (const [code, line] of LINES) {
    await page.evaluate((c) => { window.__sendFail = { code: c }; }, code); from = await mark();
    if (await draftB.count()) await draftB.click(); await run(600);
    const copyThere = (await page.locator('#card .prep [data-do="main"]', { hasText: 'Copy email' }).count()) + (await page.locator('#card .prep-more').count());
    say(`${code}: one line in the card, "${String(line).slice(2, -2)}", Copy still in reach, no toast, nothing in Notion`, line.test(await sayLine()) && copyThere > 0 && !(await errorToasts()) && !(await sent(from)).length, await sayLine());
  }
  await setRow(venue, { Text: words3 }); await reread(); await onRow(t); // new words: what a draft came to is said for the words it was pressed for
  await page.evaluate(() => { window.__sendFail = { error: true }; }); await draftB.click(); await run(600);
  say('a draft the connector answered with an error: "Gmail didn’t save it", and the main action is Try again', /^Gmail didn’t save the draft\.$/.test(await sayLine()) && /Try again/.test(await draftB.textContent()));
  await page.evaluate(() => { window.__notionDelay = { create_draft: 25e3 }; }); from = await mark();
  await draftB.click(); await run(21e3); await page.evaluate(() => { window.__notionDelay = null; });
  say('no answer in time: "Not sure it saved", the way to the drafts, and no second try of its own', /^Not sure it saved\. Check your drafts before saving again\.$/.test(await sayLine()) && (await page.locator('#card .prep a[data-lead]', { hasText: 'Open drafts' }).count()) === 1 && (await outside(from)).length === 1);
  await run(6000);
  // Copy only: another email client, a route the page refuses, and a draft tool the declaration does not list
  await setRow(venue, { 'Send to': JSON.stringify({ via: 'outlook', to: ['bookings@example.com'], subject: 'Table for six on Saturday', outside: true }) }); await reread(); await onRow(t);
  say('an Outlook email: its subject shows, Copy only', !(await draftB.count()) && (await page.locator('#card .subject').textContent()).includes('Table for six') && (await page.locator('#card .prep [data-lead]').textContent()).includes('Copy email'));
  await setRow(venue, { 'Send to': 'gmail | bookings@example.com | Table for six on Saturday' }); await reread(); await onRow(t);
  say('a route the page cannot read for sure (the old pipe format): Copy only, no subject guessed', !(await draftB.count()) && !(await page.locator('#card .subject').count()));
  await setRow(venue, { 'Send to': JSON.stringify({ via: 'gmail', mode: 'reply', to: ['bookings@example.com'], subject: 'Table for six on Saturday', message: 'msg0example1', thread: 'thr0example1', outside: true }) }); await reread(); await onRow(t);
  say('a reply shows the reply mark and Re: its thread\'s subject', (await page.locator('#card .subject .ico').count()) === 1 && (await page.locator('#card .subject').textContent()).trim() === 'Re: Table for six on Saturday');
  from = await mark(); await draftB.click(); await run(800); out = await outside(from);
  say('… and its draft answers that message', out.length === 1 && out[0].input.replyToMessageId === 'msg0example1' && out[0].input.subject === 'Re: Table for six on Saturday');
  // the press, checked against Notion just before the one call: a change the lists do not show yet stops it
  const leadNow = () => page.locator('#card .prep [data-lead] .swap > span:first-child').first().textContent().then((x) => x.trim()).catch(() => '');
  const REPLY_TO = { via: 'gmail', mode: 'reply', to: ['bookings@example.com'], subject: 'Table for six on Saturday', message: 'msg0example1', thread: 'thr0example1', outside: true };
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
  // copied first, then Save draft from •••: what the draft came to is said, never hidden by the copy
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
  // an emptied draft whose save fails: the failure is said, with Try again; then Restore puts the words back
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
  // words whose markdown may be formatting: Notion's fetch giving $ bare, just after they were written. Never stuck: the
  // card says Checking Notion…, and checks again once Notion's lists have caught up with the edit
  // Each edit is placed at :52 of the page's minute on purpose. Notion's fetch stamps an edit to its minute, so the page
  // counts it as made at :60 at the latest, and Notion's lists show it only at :67 to :72. In between, from :60 on, a
  // page that took the lists' words once the minute was over (LAG too short) would take the words before the edit.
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
  // an edit whose read-back never answered, typed back to the words before (after, and while it is under way): Notion
  // and the field end on the same words, and the page never says Saved for words Notion may not hold
  const typeBack = async (x) => { await words.click(); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.insertText(x); await unfocus(); };
  const hangReadBack = async (extra) => {
    await page.evaluate(() => { window.__notionDelay = { 'notion-update-page': 2000 }; });
    await toEnd(); await page.keyboard.type(extra); await unfocus(); await run(1000);
    await page.evaluate(() => { window.__notionDelay = { fetch: 60e3 }; }); await run(3000); // the write lands; its read-back hangs
    await page.evaluate(() => { window.__notionDelay = null; });
  };
  await setRow(venue, { Text: words0.replace('19:30', '18:45') }); await reread(); await onRow(t); // plain words again: no $ to check
  const a9 = await words.inputValue();
  await hangReadBack(' (changed my mind)'); await run(50e3);
  say('an edit whose read-back did not answer: Not sure it saved, Notion holding the edit', /^Not sure your edit saved/.test(await sayLine()) && (await rowText(venue)) === `${a9} (changed my mind)`, await sayLine());
  await typeBack(a9); await run(1500);
  say('… typed back to the words before: written over the edit, Notion and the field agree, no Not sure', (await rowText(venue)) === a9 && (await words.inputValue()) === a9 && !/Not sure|Couldn/.test(await sayLine()), `${JSON.stringify(await rowText(venue))} / ${await sayLine()}`);
  await reread(); await onRow(t);
  const a10 = await words.inputValue();
  await hangReadBack(' (on second thought)'); await typeBack(a10); await run(50e3); await run(1500);
  say('typed back while the read-back still hangs: Notion and the field end on the words before, no Not sure', (await rowText(venue)) === a10 && (await words.inputValue()) === a10 && !/Not sure|Couldn/.test(await sayLine()), `${JSON.stringify(await rowText(venue))} / ${await sayLine()}`);
  // an edit that did not save, then a newer draft for the same to-do: the newer one starts clean, the old edit is the person's to copy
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
  // Save draft on Slack, then Mark sent for the words saved
  t = 'Nudge Sam about the hiring brief'; url = await urlOf(t);
  const sam = await rowOfTodo(url);
  await setRow(sam, { 'Send to': JSON.stringify({ via: 'slack', conversation: 'DEXAMPLE02', kind: 'dm', mode: 'post', outside: false, name: 'Sam Ito' }) }); await reread(); await onRow(t); from = await mark();
  await draftB.click(); await run(800); out = await outside(from);
  say('a Slack draft goes to its conversation (a DM: no thread), with the words', out.length === 1 && JSON.stringify(out[0]) === JSON.stringify({ server: 'Slack', tool: 'slack_send_message_draft', input: { channel_id: 'DEXAMPLE02', message: await rowText(sam) } }), JSON.stringify(out));
  from = await mark(); await page.locator('#card .prep [data-lead]').click(); calls = await sent(from);
  say('… then Mark sent marks it sent: waiting, its draft Used', props(updateOf(calls, url)).Status === 'Waiting' && props(updateOf(calls, sam)).State === 'Used' && event(calls, url, /Marked sent to/));
  {
    const q = await ctx.newPage(); listen(q, 'declared');
    await installClock(q, { time: new Date('2026-12-04T09:40:00+01:00') });
    await q.addInitScript(() => { window.__declared = { Notion: ['query-data-sources', 'notion-update-page', 'notion-create-pages', 'fetch'], Slack: ['slack_send_message_draft'] }; });
    await q.goto(`file://${here('../dist/fetch-stand-in.html')}`); await until(q, '#today-data', { state: 'attached' }); await pass(q, 800);
    const open = async (title) => { await work(q); const i = await q.evaluate((x) => JSON.parse(document.getElementById('today-data').textContent).items.find((y) => y.title === x)?.id, title); await q.evaluate((x) => document.querySelector(`.row-t[data-id="${CSS.escape(x)}"]`)?.click(), i); await pass(q, 600); };
    await open('Book the table for the birthday dinner'); const gmail = await q.locator('#card .prep [data-do="draft"]').count();
    await open('Answer Juno about the chart colours'); const slack = await q.locator('#card .prep [data-do="draft"]').count();
    say('a draft tool the page\'s declaration does not list: Copy only there (Gmail), Save draft where it does (Slack)', gmail === 0 && slack === 1);
    await q.close(); await page.bringToFront();
  }
  say('nothing on the page sends: no Send button, no send tool called', await noSend() && !(await page.evaluate(() => window.__notionCalls.some((c) => /send_message$|^reply$|^send_message/.test(c.tool)))));
  /* 4. started by the person: a Sessions row */
  t = 'Audit the spacing tokens'; url = await urlOf(t); await onRow(t);
  await page.locator('#card [data-lead]').first().click(); await w(); from = await mark();
  await page.locator('#card [data-lead]').first().click(); calls = await sent(from); p = props(updateOf(calls, url));
  const s = createsIn(calls, SESSIONS).map(props)[0] || {};
  say('"Mark started" sends Status In flight on the to-do', p.Status === 'In flight' && locks(p, 'Status'));
  say('… and adds a Sessions row: started by the person, on that to-do', s['Started by'] === 'Person' && s.State === 'Started' && s['To-do']?.[0] === url && !!s.Label && /T/.test(s['date:Updated at:start']) && event(calls, url, /Marked started/));
  from = await mark(); await undo(); calls = await sent(from);
  const made = await page.evaluate((u) => window.__notionRows[Object.keys(window.__notionRows)[2]].find((r) => r['Started by'] === 'Person' && JSON.parse(r['To-do'] || '[]')[0] === u)?.url, url);
  say('Undo marks that session Failed and puts the state back', props(updateOf(calls, made)).State === 'Failed' && props(updateOf(calls, url)).Status === 'Not started');
  /* 5. a plan */
  t = 'Check the FAQ draft'; url = await urlOf(t); await onRow(t); from = await mark();
  await planThirdDay(page); calls = await sent(from); p = props(updateOf(calls, url));
  say('planning sends Plan start and end, set by the person, and its day', /T/.test(p['date:Plan start:start']) && /T/.test(p['date:Plan end:start']) && p['Plan set by'] === 'Person' && /^\d{4}-\d\d-\d\d$/.test(p['date:Do on:start']) && p['date:Do on:is_datetime'] === 0 && locks(p, 'Plan', 'Do on') && event(calls, url, /Planned/));
  /* 5b. Block this time: the to-do's time as a private busy event in the stand-in's Google Calendar, after five seconds to undo */
  {
    const cals = (n) => page.evaluate((k) => window.__notionCalls.slice(k).filter((c) => c.server === 'Google_Calendar').map((c) => ({ tool: c.tool, input: c.input })), n);
    const blockB = page.locator('#card [data-do="block"]'), inCal = page.locator('#card a.k-button', { hasText: 'Open in Google Calendar' });
    await onRow('Prep the roadmap check-in');
    say('a time already in Google Calendar is not offered again: the way to its event instead', !(await blockB.count()) && (await inCal.getAttribute('href'))?.includes('example-roadmap-prep'));
    t = 'Decide the empty state wording'; url = await urlOf(t); await onRow(t); // on today, with only a suggested time (Sam's nudge is sent by 3b above)
    say('a to-do with a time ahead, only suggested, offers Block this time beside its plan', /Today ·/.test(await page.locator('#card [data-do="plan"]').textContent()) && (await page.locator('#card .meta.plan [data-do="plan"] + [data-do="block"]').count()) === 1);
    from = await mark(); await blockB.click(); await w(300);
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
    from = await mark(); await hold(); calls = await sent(from);
    const made = await cals(from), ev = made[0]?.input || {};
    say('one private busy event, no guests or conference', made.length === 1 && made[0].tool === 'create_event' && ev.summary === t && ev.eventType === 'DEFAULT' && ev.availability === 'AVAILABILITY_BUSY' && ev.timeZone === cfg.timezone && ev.endTime > ev.startTime && ev.description === 'From Fetch' && ev.calendarId === 'primary' && !ev.focusTimeProperties && ev.visibility === 'private' && ev.notificationLevel === 'NONE' && !ev.attendees && !ev.conferenceData, JSON.stringify(made));
    p = props(updateOf(calls, url));
    say('… and the to-do keeps it: the suggested time made the owner\'s, the event\'s id and link, and an Events line that says it went from the page', p['Plan set by'] === 'Person' && /T/.test(p['date:Plan start:start']) && /^stand-in-event-\d+$/.test(p['Calendar block ID']) && /^https:\/\/calendar\.google\.com\//.test(p['Calendar block URL']) && locks(p, 'Plan') && event(calls, url, /Blocked .* in Google Calendar from the page/), JSON.stringify(p));
    say('… then it is not offered again: the way to the event instead', !(await blockB.count()) && (await inCal.count()) === 1);
    await pass(page, 25e3);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await pass(page, 10e3);
    await onRow(t);
    say('… through the reads after it too', !(await blockB.count()) && (await inCal.count()) === 1 && (await cals(from)).length === 1);
  }
  /* a save that fails: the page says it is not finished, shows what Notion holds, and Retry finishes it */
  const retryButton = () => page.locator('ui-toast button', { hasText: 'Retry' });
  t = 'Draft the quarterly design update'; url = await urlOf(t);
  await work(page); await w();
  await page.evaluate(() => { window.__notionFail = { tool: 'notion-update-page', code: 'upstream_error' }; });
  from = await mark();
  await page.locator(`button[data-do="done"][data-id="${await idOf(t)}"]`).first().click(); await w(1500);
  calls = await sent(from);
  say('a refused save does not flag the last read as failed', !await page.locator('#status [data-asof] strong').count());
  say('a save Notion refuses: the page says the change is not finished, with Retry, and writes no Events line for it', /Not finished in Notion/.test(await page.locator('ui-toast').allTextContents().then((a) => a.join(' '))) && (await retryButton().count()) > 0 && !createsIn(calls, EVENTS).length);
  await pass(page, 15e3);
  say('… then shows the to-do as Notion holds it: not done', (await page.locator(`button[data-do="done"][data-id="${await idOf(t)}"]`).count()) === 1 && (await page.evaluate((u) => Object.values(window.__notionRows)[0].find((r) => r.url === u)?.Status, url)) !== 'Done');
  from = await mark(); await retryButton().last().click(); await w(1500); calls = await sent(from);
  say('… and Retry reads it, sends it with its Events line, and says Saved', (await page.evaluate((u) => Object.values(window.__notionRows)[0].find((r) => r.url === u)?.Status, url)) === 'Done' && createsIn(calls, EVENTS).length === 1 && /Saved to Notion/.test(await page.locator('ui-toast').allTextContents().then((a) => a.join(' '))));
  await pass(page, 15e3);
  /* what Notion holds after it all */
  const rows = await page.evaluate(() => window.__notionRows);
  const todos = Object.values(rows)[0], events = Object.values(rows)[3];
  say('in the stand-in, the done to-do reads Done and the planned one Person', todos.find((r) => r.Title === 'Tidy the icon set')?.Status === 'Done' && todos.find((r) => r.Title === 'Check the FAQ draft')?.['Plan set by'] === 'Person');
  say(`every change wrote one Events row with its own Action ID (${actionIds.size})`, events.filter((r) => r.Kind === 'Person edit').length >= actionIds.size && new Set(events.filter((r) => r.Kind === 'Person edit').map((r) => r['Action ID'])).size === events.filter((r) => r.Kind === 'Person edit').length);
  const priv = await page.evaluate(() => [...window.__dbDocs.entries()]);
  say('what the person has opened is kept in the artifact\'s own database, under his id', priv.some(([k, v]) => k === 'data/users/u-stand-in/today' && Object.keys(v.seen || {}).length >= 3));
  /* ---------- the review of the first live build: each case it got wrong ---------- */
  const adopts = () => page.evaluate(() => window.__adopts);
  const data = () => page.evaluate(() => JSON.parse(document.getElementById('today-data').textContent));
  const toasts = () => page.locator('ui-toast').allTextContents().then((a) => a.join(' '));
  /** A read, as when the person comes back to the tab, run through its quiet wait. A read already under way (one after a failed
   * save) is shared, and holds rows from before: so the first read taken in is let go, and a second one is waited for. */
  async function readNow() {
    for (let round = 0; round < 2; round++) {
      const n = await adopts();
      await page.clock.fastForward(21e3);
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      for (let i = 0; i < 40 && (await adopts()) === n; i++) await pass(page, 1000);
    }
  }
  /** Notion's lists show a change made elsewhere only after 15 to 20 s, a new row after a minute (the stand-in lags the
   * same way): a check that changes the record behind the page's back waits that long before the page reads it. */
  const pastLag = (ms) => pass(page, ms);
  const leadWords = () => page.locator('#card [data-lead] .swap > span:first-child').first().textContent();
  const sessionOf = (u) => page.evaluate((u) => Object.values(window.__notionRows)[2].find((r) => r['Started by'] === 'Person' && JSON.parse(r['To-do'] || '[]')[0] === u)?.url, u);
  const briefOf = (u) => page.evaluate((u) => Object.values(window.__notionRows)[1].find((r) => /^(Brief|Prep)$/.test(r.Kind) && JSON.parse(r['To-do'] || '[]')[0] === u)?.url, u);
  const updatesOf = (calls, u) => calls.filter((c) => c.tool === 'notion-update-page' && u && (c.input.page_id === u || u.includes(c.input.page_id))).map(props);
  /* 1. a draft copied, then replaced by a refresh */
  t = 'Reply to Lea on the onboarding copy'; url = await urlOf(t); await onRow(t);
  await page.locator('#card [data-lead]').first().click(); await w();
  const copiedFirst = (await leadWords()) === 'Mark sent';
  await page.evaluate((u) => { const P = Object.values(window.__notionRows)[1], old = P.find((r) => JSON.parse(r['To-do'] || '[]')[0] === u); old.State = 'Used'; P.push({ ...old, url: `https://www.notion.so/${'ab'.repeat(16)}`, State: 'Ready', Text: 'A newer draft, written after the thread moved on.' }); }, url);
  await pastLag(61e3); await readNow();
  say('finding 1: a replacement draft brought by a refresh asks to be copied, never "Mark sent" at once', copiedFirst && (await leadWords()) === 'Copy reply' && /newer draft/.test(await page.locator('#card .prep[data-ready] .draft').textContent()));
  /* 2. two quick edits, the first save still under way */
  t = 'Update the brand guidelines'; url = await urlOf(t); await onRow(t);
  await page.evaluate(() => { window.__notionDelay = { 'notion-update-page': 2500 }; }); from = await mark();
  await menuPick('state:flight');
  await planThirdDay(page);
  await w(6500); await page.evaluate(() => { window.__notionDelay = null; });
  let ups = updatesOf(await sent(from), url);
  say('finding 2: a second edit made while the first saves keeps the first one\'s lock', ups.length === 2 && locks(ups[0], 'Status') && locks(ups[1], 'Status', 'Plan', 'Do on'));
  /* 3. a wait put back, and a nudge sent on a to-do already waiting */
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
  await page.locator('#card [data-lead]').first().click(); p = props(updateOf(await sent(from), url));
  const pageNow = await page.evaluate(() => Date.now());
  say('… and a nudge sent on a to-do already waiting starts the wait again, now', Math.abs(new Date(p['date:Waiting since:start']).getTime() - pageNow) < 120e3 && p['Waiting on'] === 'Juno');
  /* 5 and 11. started from a brief: Undo before the session exists; a refresh before Notion's read returns it */
  t = 'Review the toggle switch'; url = await urlOf(t); await onRow(t);
  const brief1 = await briefOf(url);
  await page.locator('#card [data-lead]').first().click(); await w();
  await page.evaluate(() => { window.__notionDelay = { 'notion-create-pages': 2000 }; }); from = await mark();
  await page.locator('#card [data-lead]').first().click(); await w(150); await undo();
  await w(7000); await page.evaluate(() => { window.__notionDelay = null; });
  calls = await sent(from);
  say('finding 5: Undo pressed before the session is created still marks that session Failed', updatesOf(calls, await sessionOf(url)).some((x) => x.State === 'Failed'));
  say('finding 11: starting from a brief marks the brief Used; Undo puts it back Ready', updatesOf(calls, brief1).map((x) => x.State).join() === 'Used,Ready');
  await page.evaluate(() => { window.__notionLag = 120e3; });
  t = 'Prep the roadmap check-in'; url = await urlOf(t); const pid = await idOf(t);
  await walkReady(page); await w();
  await page.evaluate((i) => document.querySelector(`[data-do="jump"][data-id="${CSS.escape(i)}"]`)?.click(), pid); await w(400);
  // a prep sheet is read, not started: this one is started in an agent from the bar at its foot
  await page.locator('#card [data-do="agent"]').first().click(); await w();
  await page.locator('#card [data-do="agent"]').first().click(); await w(1500);
  await readNow();
  const keptRun = (await data()).items.find((x) => x.id === pid)?.flightBy === 'you';
  from = await mark();
  await page.evaluate((i) => document.querySelector(`.acted [data-do="revert"][data-id="${CSS.escape(i)}"]`)?.click(), pid);
  // the session is not in Notion's reads yet (a new row shows after a minute or so): its cancel reads it first, so it
  // waits for it to show (fourth review A), while the screen has already changed
  const sid = await sessionOf(url);
  for (let i = 0; i < 180 && !updatesOf(await sent(from), sid).length; i++) await pass(page, 2000);
  calls = await sent(from);
  say('finding 5: a refresh before Notion returns the new session keeps it, and Undo still marks it Failed', keptRun && updatesOf(calls, await sessionOf(url)).some((x) => x.State === 'Failed'));
  await page.evaluate(() => { delete window.__notionLag; }); // back to Notion's own minute
  /* 6. a change of several to-dos, one refused */
  await page.locator('.nav-i', { hasText: 'Plan ahead' }).click(); await w();
  const order = (await data()).items.map((x) => x.id);
  const sug = (await page.evaluate(() => [...new Set([...document.querySelectorAll('.col .blk[data-suggested][data-id]')].map((b) => b.dataset.id))])).sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const [okId, badId] = sug, urlById = async (i) => (await data()).items.find((x) => x.id === i)?.n.url;
  const okUrl = await urlById(okId), badUrl = await urlById(badId);
  await page.evaluate((u) => { window.__notionFail = { tool: 'notion-update-page', page: u }; }, badUrl); from = await mark();
  await page.locator('.vh-actions > [data-do="keep"]').click(); await w(1500);
  // each to-do's row is read before it is written: eight of them take a little longer to save behind the screen
  for (let i = 0; i < 40 && !/Not finished in Notion/.test(await toasts()); i++) await w(200);
  const said = await toasts(); calls = await sent(from);
  const eventFor = (u) => createsIn(calls, EVENTS).map(props).some((x) => x['To-do']?.[0] === u);
  await pass(page, 15e3);
  const setOn = await page.evaluate((ids) => ids.map((i) => !!document.querySelector(`.col .blk[data-id="${CSS.escape(i)}"]:not([data-suggested])`)), [okId, badId]);
  say(`finding 6: of ${sug.length} kept at once, the one Notion refuses is said not finished, with no event, and shown as Notion has it; the rest stay saved`, sug.length >= 2 && eventFor(okUrl) && !eventFor(badUrl) && setOn[0] && !setOn[1] && /Not finished in Notion/.test(said));
  await w(3000);
  /* 7. a refresh whose meetings read fails (second review, finding 9: checked straight after that one read, not after
     a second one that reads them again) */
  /** One read, as when the person comes back to the tab, waited for until it is taken in. */
  async function readOnce() {
    const n = await adopts();
    await page.clock.fastForward(21e3);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    for (let i = 0; i < 40 && (await adopts()) === n; i++) await pass(page, 1000);
    return (await adopts()) > n;
  }
  await w(3000); await readNow();
  const meetingsIn = (d) => [...d.days, ...d.ahead].reduce((a, x) => a + x.meetings.length, 0), m0 = meetingsIn(await data());
  await page.evaluate((ds) => { window.__notionFail = { tool: 'query-data-sources', ds }; }, cfg.meetingsDsId);
  const tookIn = await readOnce(), m1 = meetingsIn(await data()), failedOnce = await page.evaluate(() => !window.__notionFail);
  say('a partial read offers Try again', await page.locator('#status [data-asof] strong').isVisible());
  say(`finding 7: when the meetings cannot be read, the meetings read before stay (${m0} → ${m1}), straight after that read, and the page says so`, tookIn && failedOnce && m0 > 0 && m1 === m0 && /meetings could not be read/i.test(await toasts()));
  /* 13. a refresh while the person types a snooze; the to-do in focus closed elsewhere */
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
  // second review, finding 1: kept as the record has it, closed: no menu to set a state from, only Put back
  const reopen = page.locator('#card [data-lead]', { hasText: 'Put back' });
  say('second review, finding 1: the card kept in focus shows the to-do closed, with Put back, and no menu of states', (await page.locator('#card ui-menu').count()) === 0 && (await reopen.count()) === 1);
  from = await mark(); if (await reopen.count()) await reopen.click(); p = props(updateOf(await sent(from), focusUrl));
  say('… Put back returns it to Not started and clears Done at, so no closed to-do is left half open', p.Status === 'Not started' && p['date:Done at:start'] === null && locks(p, 'Status'));
  await ctx.close();
});
/* Block this time: Mark done cancels the hold, and undoing Done does not revive it */
check('Block this time: Mark done cancels the hold, and its Undo does not revive it', async () => {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'Europe/Berlin', locale: 'en-GB' }), q = await c.newPage(); listen(q);
  await installClock(q, { time: new Date('2026-12-04T09:40:00+01:00') });
  await q.goto(`file://${here('../dist/fetch-stand-in.html')}`);
  await until(q, '#today-data', { state: 'attached' });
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
// Keep refusal and mismatch cases on their own clock. Each press freezes a suggestion.
check('Block this time: a refusal and a mismatched event, on a clock of their own', async () => {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'Europe/Berlin', locale: 'en-GB' }), q = await c.newPage(); listen(q);
  await installClock(q, { time: new Date('2026-12-04T09:40:00+01:00') });
  await q.goto(`file://${here('../dist/fetch-stand-in.html')}`);
  await until(q, '#today-data', { state: 'attached' });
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
/* ---------- the second review (9293b15): the page's part ---------- */
/** A page of its own over a fresh stand-in, read, its private state there before it opens (read after `delay`; `seed`:
 * more of it), on a screen of its own size when one is given. */
async function fresh({ delay = 0, seed = {}, viewport = { width: 1440, height: 900 }, poll = false } = {}) {
  const c = await browser.newContext({ viewport, timezoneId: 'Europe/Berlin', locale: 'en-GB', permissions: ['clipboard-read', 'clipboard-write'] });
  const q = await c.newPage(), pageErrs = listen(q);
  await installClock(q, { time: new Date('2026-12-04T09:40:00+01:00') }, { poll });
  await q.addInitScript(([d, more]) => { window.__dbGetDelay = d; window.__dbSeed = { 'data/users/u-stand-in/today': { theme: 'dark', since: '2026-12-01T00:00:00Z', ...more } }; }, [delay, seed]);
  await q.goto(`file://${here('../dist/fetch-stand-in.html')}`);
  for (let i = 0; i < 30 && !(await q.$('#today-data')); i++) await pass(q, 1000);
  await q.evaluate(() => { window.__adopts = 0; window.addEventListener('fetch:adopted', () => window.__adopts++); });
  return { q, c, on: (n) => pass(q, n * 1000), pageErrs };
}
/* finding 5: the private state read late, while the person types a snooze */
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
/* third review, finding 5: a save that fails on one to-do while the person types in another */
check('third review, finding 5: a save that fails on one to-do while the person types in another', async () => {
  const { q, c, on } = await fresh();
  await work(q); await pass(q, 150);
  const d = await q.evaluate(() => JSON.parse(document.getElementById('today-data').textContent));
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
/* finding 8: an open to-do in a walk of today's quick wins that leaves today on a refresh keeps its card */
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
  // 20-second return cooldown: a quick tab switch skips re-reading, after 20s it reads, and Fetch again always reads at once
  const a0 = await q.evaluate(() => window.__adopts);
  await q.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await on(3);
  const skippedQuick = (await q.evaluate(() => window.__adopts)) === a0;
  await on(20);
  const a1 = await q.evaluate(() => window.__adopts);
  await q.locator('#status [data-do="refresh"]').click();
  // A refresh may read a mention after the last list page. Let all timers fire inside
  // the same three seconds. One-second jumps defer each chained read to the next jump.
  await q.clock.runFor(3000);
  const manualImmediate = (await q.evaluate(() => window.__adopts)) > a1;
  say('becoming-visible re-read waits 20s while Fetch again fetches at once', skippedQuick && manualImmediate);
  say('… and the re-read it put off follows once the 20s are over', a1 > a0, `${a0} → ${a1}`);
  await c.close();
});
/* finding 2: a status change on a started to-do leaves its session and brief alone */
check('finding 2: a status change on a started to-do leaves its session and brief alone', async () => {
  const { q, c, on } = await fresh();
  const d = await q.evaluate(() => JSON.parse(document.getElementById('today-data').textContent)), t = d.items.find((x) => x.state === 'todo' && x.start.copy && x.start.prep && x.start.kind !== 'message');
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
/* ---------- the fourth review (c086d89): the page decides from the row as Notion holds it now ---------- */
/* A. Undo of a start after its runner finished the session, through the page's own controls, no call failing */
check('A. Undo of a start after its runner finished the session, through the page\'s own controls, no call failing', async () => {
  const { q, c, on } = await fresh();
  const d = await q.evaluate(() => JSON.parse(document.getElementById('today-data').textContent)), t = d.items.find((x) => x.state === 'todo' && x.start.copy && x.start.prep && x.start.kind !== 'message');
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
/* B. Ticking done after another writer locked a field: that lock stays */
check('B. Ticking done after another writer locked a field: that lock stays', async () => {
  const { q, c, on } = await fresh();
  await work(q); await pass(q, 150);
  const d = await q.evaluate(() => JSON.parse(document.getElementById('today-data').textContent)), t = d.items.find((x) => x.state === 'todo' && !x.start.prep && !x.snz);
  await q.evaluate((u) => { const r = Object.values(window.__notionRows)[0].find((x) => x.url === u); r['Person-locked fields'] = JSON.stringify([...JSON.parse(r['Person-locked fields'] || '[]'), 'Priority']); }, t.n.url);
  await q.locator(`button[data-do="done"][data-id="${t.id}"]`).first().click(); await on(5);
  const r = await q.evaluate((u) => { const x = Object.values(window.__notionRows)[0].find((y) => y.url === u); return { status: x.Status, locks: JSON.parse(x['Person-locked fields']) }; }, t.n.url);
  say('fourth review B: ticking done after another writer locked Priority keeps that lock beside Status', r.status === 'Done' && r.locks.includes('Priority') && r.locks.includes('Status'), JSON.stringify(r));
  await c.close();
});
/* ---------- the fifth review (773dd44): Notion's lists lag, and the page holds what it saved ---------- */
// The stand-in's lists lag as Notion's do (a property change after 15 to 20 s, a new row after a minute). Driven by
// the page's own buttons, no call failing.
/** What a fresh read of the stand-in would show of a to-do now, worked out as the page works it out. */
async function truthIn(q, id) {
  const [rows, at] = await q.evaluate(() => [window.__notionRows, Date.now()]);
  setNow(new Date(at)); const T = Object.values(rows), qs = queries({}, todayKey());
  const K = ['todos', 'prepared', 'sessions', 'events', 'meetings', 'rollup']; // the stand-in's tables, in its order
  const raw = Object.fromEntries(qs.map((x) => [x.key, T[K.indexOf(x.of || x.key)].filter((r) => !r.__trash && x.test(r))]));
  const P = toPage(raw, { person: 'Robin Example', readAt: new Date(at).toISOString(), seen: {}, since: null }); setNow(null);
  return shownOf(P.items.find((x) => x.id === id) || P.ended.find((x) => x.id === id));
}
/** A to-do as the page last took it in from its source (what it draws from), or as Notion holds it (truthIn). */
const shownOf = (t) => (!t ? 'none' : t.done || t.gone ? JSON.stringify({ closed: t.done ? 'done' : 'not mine' }) : JSON.stringify({ state: t.state, snz: t.snz || null, flightBy: t.flightBy || null, waitingOn: t.waitingOn || null, day: t.day || null, slot: t.slot?.set ? [t.slot.day, t.slot.s, t.slot.e] : null, start: t.start?.kind || null, prep: t.start?.prep || null }));
const onPage = async (q, id) => shownOf(await q.evaluate((i) => { const d = JSON.parse(document.getElementById('today-data').textContent); return d.items.find((x) => x.id === i) || d.ended?.find((x) => x.id === i); }, id));
const tick = async (q, ms) => { for (let i = 0; i < ms / 1000; i++) await pass(q, 1000); };
/** Fetched time pressed 5, 12 and 25 s after a save: after each read is taken in, the page holds each to-do as Notion does. */
// `wait`: how long a refresh may take to be taken in. A read waits for the saves before it, and a bulk change of ten
// to-dos (each row read, then written, with an event) and its undo take about a minute of Notion calls.
async function threeReads(q, ids, label, wait = 40) {
  const bad = [], t0 = await q.evaluate(() => Date.now()), since = async () => ((await q.evaluate(() => Date.now())) - t0) / 1000;
  for (const at of [5, 12, 25]) {
    const left = at * 1000 - (await since()) * 1000; if (left > 0) await tick(q, Math.ceil(left));
    const n = await q.evaluate(() => window.__adopts);
    await q.locator('#status [data-do="refresh"]').click();
    for (let i = 0; i < wait && (await q.evaluate(() => window.__adopts)) === n; i++) await tick(q, 1000);
    if ((await q.evaluate(() => window.__adopts)) === n) { bad.push(`${label}: no read taken in within ${wait} s of the refresh at ${at} s`); continue; }
    for (const id of ids) { const a = await onPage(q, id), b = await truthIn(q, id); if (a !== b) bad.push(`${label}, refresh at ${at} s (taken in at ${Math.round(await since())} s): page ${a} ≠ Notion ${b}`); }
  }
  return bad;
}
const dataOf = (q) => q.evaluate(() => JSON.parse(document.getElementById('today-data').textContent));
const rowIn = async (q, id) => { await work(q); await pass(q, 120); await q.evaluate((i) => document.querySelector(`.row-t[data-id="${CSS.escape(i)}"]`)?.click(), id); await pass(q, 200); };
const leadOf = (q) => q.locator('#card [data-lead]').first();
/** The words on the card's main button now (none: no card), read at once rather than waited for. */
const leadText = (q) => q.evaluate(() => (document.querySelector('#card [data-lead] .swap > span:first-child')?.textContent || document.querySelector('#card [data-lead]')?.textContent || '').trim());
const key = (q, k) => q.keyboard.press(k);
/* 1. Mark started on a brief, a refresh inside the lag: the card must not offer "Mark started" again */
check('1. Mark started on a brief, a refresh inside the lag: the card must not offer "Mark started" again', async () => {
  const { q, c } = await fresh();
  const d = await dataOf(q), t = d.items.find((x) => x.state === 'todo' && x.start.copy && x.start.prep && x.start.kind !== 'message');
  await rowIn(q, t.id); await leadOf(q).click(); await pass(q, 150); await leadOf(q).click(); // Copy brief, then Mark started
  await tick(q, 2000); await q.locator('#status [data-do="refresh"]').click(); await tick(q, 8500); // 10.5 s
  await rowIn(q, t.id);
  const words = await leadText(q), again = /Mark started|Copy brief/.test(words);
  const at10 = await onPage(q, t.id), truth10 = await truthIn(q, t.id);
  if (again) { await leadOf(q).click(); await pass(q, 150); if (/Mark started/.test(await leadText(q))) await leadOf(q).click(); }
  await tick(q, 3000); // 13.5 s
  const runs = await q.evaluate((u) => Object.values(window.__notionRows)[2].filter((x) => x['Started by'] === 'Person' && JSON.parse(x['To-do'])[0] === u).length, t.n.url);
  const failed = await q.evaluate(() => window.__notionCalls.some((x) => x.failed));
  say('fifth review 1: Mark started, then a refresh while Notion\'s lists still hold the old to-do: the card shows it started, never offers "Mark started" again, and Notion holds one session', !again && at10 === truth10 && runs === 1 && !failed, `lead "${words}"; ${at10} vs ${truth10}; ${runs} sessions`);
  await c.close();
});
/* step 2: each plain action through the page's controls, with refreshes at 5, 12 and 25 s after each save */
const picks = {
  brief: (x) => x.state === 'todo' && x.start.copy && x.start.prep && x.start.kind !== 'message',
  message: (x) => x.start.kind === 'message' && x.state !== 'waiting',
  plain: (x) => x.state === 'todo' && !x.start.prep && !x.slot && !x.snz && !x.done,
};
const ACTS = [
  { name: 'mark started from a brief', pick: 'brief', act: async (q, t) => { await rowIn(q, t.id); await leadOf(q).click(); await pass(q, 150); await leadOf(q).click(); } },
  { name: 'mark sent', pick: 'message', act: async (q, t) => { await rowIn(q, t.id); await leadOf(q).click(); await pass(q, 150); await leadOf(q).click(); } },
  { name: 'tick done', pick: 'plain', act: async (q, t) => { await work(q); await pass(q, 120); await q.locator(`button[data-do="done"][data-id="${t.id}"]`).first().click(); } },
  { name: 'set a state', pick: 'plain', act: async (q, t) => { await rowIn(q, t.id); await q.locator('#card ui-menu button').first().click(); await pass(q, 150); await q.locator('ui-menu-item[value="state:waiting"]').first().click(); } },
  { name: 'snooze', pick: 'plain', act: async (q, t) => { await rowIn(q, t.id); await q.locator('#card [data-snooze-for]').click(); await pass(q, 200); await q.locator('[data-snooze-words]').first().fill('friday 2pm'); await pass(q, 100); await q.keyboard.press('Enter'); } },
  { name: 'plan a time', pick: 'plain', act: async (q, t) => { await rowIn(q, t.id); await planThirdDay(q); } },
  { name: 'a bulk plan ("Keep" the Plan ahead\'s suggestions)', bulk: true, act: async (q) => { await q.locator('.nav-i', { hasText: 'Plan ahead' }).click(); await pass(q, 150); await q.locator('.vh-actions > [data-do="keep"]').click(); } },
];
const suggested = (q) => q.evaluate(() => [...new Set([...document.querySelectorAll('.col .blk[data-suggested][data-id]')].map((b) => b.dataset.id))]);
for (const a of ACTS) check(`step 2, lagging lists: ${a.name}`, async () => {
  const bad = [];
  // a: the action alone; b: the action, ⌘Z at 3 s, then (Undo gone once a read is taken in) the action again; c: the
  // action, ⌘Z at 2 s and ⌘⇧Z at 4 s
  for (const run of ['a', 'b', 'c']) {
    const { q, c } = await fresh();
    await q.locator('.nav-i', { hasText: a.bulk ? 'Plan ahead' : 'Work' }).click(); await pass(q, 150);
    const ids = a.bulk ? await suggested(q) : [(await dataOf(q)).items.filter(picks[a.pick])[{ a: 0, b: 1, c: 2 }[run]].id];
    const t = { id: ids[0] };
    await a.act(q, t);
    if (run === 'a') bad.push(...await threeReads(q, ids, 'done', a.bulk ? 90 : 40));
    if (run === 'b') {
      await tick(q, 3000); await q.mouse.click(500, 2); // Clear focus in the top margin, away from the sidebar.
      await key(q, 'ControlOrMeta+z');
      bad.push(...await threeReads(q, ids, 'undone', a.bulk ? 90 : 40));
      await a.act(q, t); bad.push(...await threeReads(q, ids, 'redone', a.bulk ? 90 : 40));
    }
    if (run === 'c') {
      await tick(q, 2000); await key(q, 'ControlOrMeta+z'); await tick(q, 2000); await key(q, 'ControlOrMeta+Shift+z');
      bad.push(...await threeReads(q, ids, 'undone and redone', a.bulk ? 90 : 40));
    }
    if (!ids.length) bad.push(`${run}: nothing to act on`);
    await c.close();
  }
  say(`step 2, lagging lists: ${a.name}; then undo and redo; then both quickly: after every refresh at 5, 12 and 25 s the page holds what Notion holds`, !bad.length, bad.join(' | '));
});
/* 4. the private state slow to read: a page of its own, its document there before it opens */
check('4. the private state slow to read: a page of its own, its document there before it opens', async () => {
  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'Europe/Berlin', locale: 'en-GB' });
  const p2 = await ctx2.newPage(); listen(p2);
  const KEPT = 'data/users/u-stand-in/today', FIRST = `01000001${'0'.repeat(24)}`, SECOND = `01000002${'0'.repeat(24)}`;
  await installClock(p2, { time: new Date('2026-12-04T09:40:00+01:00') });
  await p2.addInitScript(([key, id]) => { window.__dbSeed = { [key]: { theme: 'dark', listW: 520, shut: { done: false }, seen: { [id]: '2026-12-01T10:00:00.000Z' }, since: '2026-12-01T00:00:00.000Z', extra: 'kept' } }; window.__dbGetDelay = 20e3; }, [KEPT, FIRST]);
  await p2.goto(`file://${here('../dist/fetch-stand-in.html')}`);
  for (let i = 0; i < 30 && !(await p2.$('#today-data')); i++) await pass(p2, 1000);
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
/* ---------- the two reviews before version 8: the page's part, each failing before its fix ---------- */
/** One read, as when the person comes back to the tab, waited for until it is taken in. */
const readIn = async (q) => { const n = await q.evaluate(() => window.__adopts); await q.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); for (let i = 0; i < 40 && (await q.evaluate(() => window.__adopts)) === n; i++) await tick(q, 1000); };
const writesOf = (q, from) => q.evaluate((n) => window.__notionCalls.slice(n).filter((c) => c.tool !== 'query-data-sources' && c.tool !== 'fetch').length, from);
const rowOfUrl = (q, u) => q.evaluate((u) => { const r = Object.values(window.__notionRows)[0].find((x) => x.url === u); return r && { status: r.Status, snooze: r['date:Snooze until:start'] || null, before: r['State before snooze'] || null }; }, u);
/* 2. a control a read left behind: the redraw waits while the snooze popover or a menu is open, the data does not */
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
  // … and a state chosen from the menu of a to-do the read took away altogether
  await rowIn(q, B.id); await q.locator('#card ui-menu button').first().click(); await pass(q, 200);
  await q.evaluate((u) => { Object.values(window.__notionRows)[0].find((x) => x.url === u).__trash = true; }, B.n.url);
  await tick(q, 21e3); await readIn(q);
  const open = await q.locator('ui-menu-item[value="state:flight"]').first().isVisible(), from2 = await q.evaluate(() => window.__notionCalls.length), e0 = pageErrs.length;
  await q.locator('ui-menu-item[value="state:flight"]').first().click(); await tick(q, 3000);
  say('… and a state chosen after a read took its to-do away changes nothing and breaks nothing: the page shows what it holds now', open && pageErrs.length === e0 && (await writesOf(q, from2)) === 0 && (await q.locator('#card').count()) === 0 && (await q.locator(`.row-t[data-id="${B.id}"]`).count()) === 0, pageErrs.slice(e0).join(' | '));
  await c.close();
});
/** Quick action, typed into and one of its results chosen. */
const search = async (q, words, value) => { await q.keyboard.press('ControlOrMeta+k'); await q.locator('#cmdk-input').fill(words); await q.locator(`ui-command-item[value="${value}"]`).click(); await pass(q, 250); };
const asleepNot = (d) => d.items.find((x) => picks.plain(x) && !x.n.wake);
const keptSeen = (q) => q.evaluate(() => Object.keys(window.__dbDocs.get('data/users/u-stand-in/today')?.seen || {}));
const focusOn = (q) => q.evaluate(() => { const a = document.activeElement; return a && a !== document.body ? `${a.dataset.do || a.id || a.tagName}:${a.dataset.arg || ''}:${a.dataset.id || ''}:${a.closest('#card') ? 'card' : a.closest('.row') ? 'row' : ''}` : 'nothing'; });
/* 4. Plan ahead on its earliest week, which a read then takes away */
check('4. Plan ahead on its earliest week, which a read then takes away', async () => {
  const { q, c, pageErrs } = await fresh();
  await q.locator('.nav-i', { hasText: 'Plan ahead' }).click(); await pass(q, 150);
  const earlier = q.locator('.cal-strip [data-do="page"][data-arg="-1"]');
  let back = 0; while (!(await earlier.isDisabled()) && back < 12) { await earlier.click(); await pass(q, 80); back++; }
  const first = await q.locator('[data-menu="dates"] .range').textContent();
  await q.evaluate(() => { Object.values(window.__notionRows)[0].find((r) => r.Title === 'One from four weeks back').__trash = true; });
  await tick(q, 21e3);
  const n = await q.evaluate(() => window.__adopts), e0 = pageErrs.length;
  await q.locator('#status [data-do="refresh"]').click(); // Fetch again reads the to-dos done before the window too
  for (let i = 0; i < 40 && (await q.evaluate(() => window.__adopts)) === n; i++) await tick(q, 1000);
  await tick(q, 1000);
  const now = (await q.locator('[data-menu="dates"] .range').count()) ? await q.locator('[data-menu="dates"] .range').textContent() : '';
  say('review before version 8, 4: Plan ahead on an earlier week the record no longer reaches shows the earliest week it has, and nothing breaks', back > 2 && (await q.evaluate(() => window.__adopts)) > n && pageErrs.length === e0 && !!now && now !== first && await earlier.isDisabled() && (await q.locator('.history .agod').count()) > 0, `${back} weeks back; "${first}" → "${now}"; ${pageErrs.slice(e0).join(' | ')}`);
  await c.close();
});
/* 5, 6 and 8. For agents, what counts as seen, and a snoozed to-do opened from search */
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
  // seeing a to-do that is back for a reason clears the reason in the record, and its card says it all the same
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
/* 7. a group folded on a page of version 7, kept under its name alone */
check('7. a group folded on a page of version 7, kept under its name alone', async () => {
  const { q, c } = await fresh({ seed: { shut: { Website: true, waiting: true } } });
  await work0(q);
  await q.locator('[data-do=group][data-arg="area"]').click(); await pass(q, 150);
  const first = await q.locator('.bands > .band .bh-fold').first().evaluate((b) => [b.dataset.arg, b.getAttribute('aria-expanded')]);
  say('review before version 8, 7: a group folded under its old name is still folded: the largest area, which Work would open', first.join() === 'work:area:Website,false', first.join());
  await c.close();
});
/* 10. a phone: the list ends with the fetched time, after a list control is changed too */
check('10. a phone: the list ends with the fetched time, after a list control is changed too', async () => {
  const { q, c } = await fresh({ viewport: { width: 390, height: 844 } });
  const foot = () => q.locator('.list-foot [data-asof]').textContent();
  const before = (await foot()).trim();
  await q.locator('[data-menu="controls"]').click(); await pass(q, 200);
  await q.locator('[data-options="controls"] label', { hasText: 'Show latest activity' }).click(); await pass(q, 200);
  say('review before version 8, 10: on a phone, changing a list control leaves the fetched time at the list’s end', /^Fetched \d\d:\d\d/.test(before) && (await foot()).trim() === before && (await q.locator('.bands .row[data-act]').count()) > 0, `"${before}" → "${(await foot()).trim()}"`);
  await c.close();
});
/* 11. a prep marked read before case counted stays read; marked again, a change of its capitals alone asks for it to be read again */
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
  await tick(q, 21e3); await readIn(q);
  say('… and a prep whose capitals alone changed since is to be read again', (await pressed()) === 'false' && /[A-Z]{4}/.test(await q.locator('#entry .draft').textContent()), await pressed());
  await c.close();
});
/* 15. a read's redraw gives the keyboard its place back: a pill, a card's action, a row, and the row beside one the read took */
check('15. a read\'s redraw gives the keyboard its place back: a pill, a card\'s action, a row, and the row beside one the read took', async () => {
  const { q, c } = await fresh();
  const d = await dataOf(q), [A, B] = d.items.filter(picks.plain);
  await work0(q);
  await rowIn(q, A.id); await q.keyboard.press('Tab'); // the keyboard is in use from here on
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
/* a reply planned for another day, and one taken off its day: both as the owner left them after a read */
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
/* a read that fails while the page shows what it read before: its toast offers Retry and Dismiss, and a whole read
 * after it puts the toast away */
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
  await q.clock.runFor(3000); // As on Fetch again, include any follow-up read for links.
  const back = await toasts(); await on(6);
  const gone = await toasts();
  say('a failed read says so with Retry and Dismiss; Dismiss puts it away; Retry reads again and says Notion answered, then leaves', shown.join() === 'Could not reach Notion. Showing what was read before. [Retry, Dismiss]' && !dismissed.length && back.join() === 'Notion answered again. Up to date. []' && !gone.length, JSON.stringify({ shown, dismissed, back, gone }));
  await c.close();
});
/* the background re-read, every five minutes (the one case with it on: settle.mjs, installClock): it reads Notion again
 * and takes the answer in; one that fails stays quiet, a Try again beside the time and no toast, however often */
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
    await q.evaluate(() => { window.__notionFail = { tool: 'query-data-sources', code: 'upstream_error' }; });
    await pass(q, 5 * 60e3);
    failed.push({ toasts: await toastCount(), time: (await time.textContent()).trim() });
  }
  say('… a background re-read that fails, three times over, stays quiet: no toast, no error, Try again beside the time it read before', failed.every((f) => f.toasts === 0 && f.time.startsWith(s0) && /Try again$/.test(f.time)) && (await adopts()) === a1 && pageErrs.length === e0, JSON.stringify({ s0, failed, errs: pageErrs.slice(e0) }));
  await pass(q, 5 * 60e3);
  say('… and the next one that answers takes it in and puts Try again away', (await adopts()) > a1 && !/Try again/.test(await time.textContent()) && !(await toastCount()), (await time.textContent()).trim());
  await c.close();
});
/* the review of b315a28 (PR 9): a message's field, its footer and the focus; each check here failed on that build */
check('the review of b315a28 (PR 9): a message\'s field, its footer and the focus', async () => {
  const PREP = (q) => q.evaluate(() => Object.keys(window.__notionRows)[1]);
  // check 1 jumps in 1 s steps (fastForward) so renderFree()'s 500 ms retry timer does not catch up and redraw the card
  // during the 100 ms wait after Escape closes the snooze menu (before the check inspects the stale field and clicks
  // into it); with runFor(1000), renderFree() reschedules right at the boundary and fires during that 100 ms window.
  const jump = async (q, ms, read = false) => {
    const step = async () => { await q.clock.fastForward(1000); await q.waitForTimeout(30); };
    for (let i = 0; i < ms / 1000; i++) await step();
    if (!read) return;
    const n = await q.evaluate(() => window.__adopts); await q.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    for (let i = 0; i < 40 && (await q.evaluate(() => window.__adopts)) === n; i++) await step();
  };
  const draftOf = async (q, title) => { const t = (await dataOf(q)).items.find((x) => x.title === title); const prep = await q.evaluate(([u, k]) => window.__notionRows[k].find((r) => r.State === 'Ready' && JSON.parse(r['To-do'] || '[]')[0] === u)?.url, [t.n.url, await PREP(q)]); return { id: t.id, prep }; };
  const setQ = async (q, u, p) => q.evaluate(([x, v, k]) => Object.assign(window.__notionRows[k].find((r) => r.url === x), v), [u, p, await PREP(q)]);
  const textQ = async (q, u) => q.evaluate(([x, k]) => window.__notionRows[k].find((r) => r.url === x)?.Text, [u, await PREP(q)]);
  const stateQ = async (q, u) => q.evaluate(([x, k]) => window.__notionRows[k].find((r) => r.url === x)?.State, [u, await PREP(q)]);
  const field = (q) => q.locator('#card .prep[data-msg] .draft-t');
  const atEnd = async (q) => { await field(q).click(); await field(q).evaluate((el) => el.setSelectionRange(el.value.length, el.value.length)); };
  const sayQ = (q) => q.locator('#card .prep-say').first().textContent().then((x) => x.trim()).catch(() => '');
  const active = (q) => q.evaluate(() => { const a = document.activeElement; return !a || a === document.body ? 'BODY' : `${a.dataset.do || a.className || a.tagName}${a.closest('#card .prep[data-msg]') ? '@prep' : a.closest('#card') ? '@card' : ''}${a.closest('.acts-rest') ? '@rest' : ''}${a.closest('.prep-more') ? '@more' : ''}`; });
  const visible = (q, sel) => q.locator(sel).first().evaluate((el) => el.checkVisibility()).catch(() => false);
  const SAM = 'Nudge Sam about the hiring brief', JUNO = 'Answer Juno about the chart colours', LEA = 'Reply to Lea on the onboarding copy', VENUE = 'Book the table for the birthday dinner';

  // 1. a read brings newer words while a popover keeps the card from being drawn again; the person clicks into the
  // words they still see and edits them: Changed elsewhere, never a silent write over the newer words
  {
    const { q, c } = await fresh(); const { id, prep } = await draftOf(q, SAM); await rowIn(q, id);
    const shown = await field(q).inputValue();
    await q.locator('#card [data-snooze-for]').click(); await q.waitForTimeout(150);
    await setQ(q, prep, { Text: 'AGENT REWRITE: Sam, the brief is due Monday.' }); await jump(q, 21e3); await jump(q, 0, true);
    await q.keyboard.press('Escape'); await q.waitForTimeout(100);
    const stale = (await field(q).inputValue()) === shown;
    await atEnd(q); await q.keyboard.type(' Sounds good!'); await q.evaluate(() => document.activeElement?.blur()); await tick(q, 3000);
    say('review of b315a28, 1: words edited while a newer version waited to be drawn: Changed elsewhere, and Notion keeps the newer words', stale && (await textQ(q, prep)) === 'AGENT REWRITE: Sam, the brief is due Monday.' && (await q.locator('#card .clash').count()) === 1, `${stale} ${JSON.stringify(await textQ(q, prep))}`);
    await c.close();
  }
  // 2. the keyboard and the pointer between the field, Done, the edit line and the card's actions (a fresh card each)
  const samCard = async () => { const f = await fresh(); const { id } = await draftOf(f.q, SAM); await rowIn(f.q, id); return f; };
  {
    const { q, c } = await samCard();
    await atEnd(q); await q.keyboard.type('!'); await q.keyboard.press('Tab'); await pass(q, 150);
    const onDone = await active(q), doneShows = await visible(q, '#card [data-do="editDone"]');
    await tick(q, 2000); await pass(q, 100);
    const stillDone = await active(q);
    await q.keyboard.press('Enter'); await pass(q, 150);
    say('review of b315a28, 2: Tab from the words lands on Done and stays there (a save meanwhile too); Enter on it goes to the card\'s main action', onDone === 'editDone@prep' && doneShows && stillDone === 'editDone@prep' && /^(main|draft)@prep@rest$/.test(await active(q)), `${onDone} ${doneShows} ${stillDone} ${await active(q)}`);
    await c.close();
  }
  {
    const { q, c } = await samCard();
    await atEnd(q); await q.keyboard.type('?'); await q.locator('#card [data-do="editDone"]').click({ timeout: 3000 }).catch(() => {}); await pass(q, 150);
    say('… a click on Done ends the edit: the card\'s actions are back and the focus is on its main action', /^(main|draft)@prep@rest$/.test(await active(q)) && (await visible(q, '#card .acts-rest .k-button')), await active(q));
    await c.close();
  }
  {
    const { q, c } = await samCard();
    await atEnd(q); await q.keyboard.press('Escape'); await pass(q, 150);
    say('… Escape in the words goes to the card\'s main action', /^(main|draft)@prep@rest$/.test(await active(q)), await active(q));
    await c.close();
  }
  {
    const { q, c } = await samCard();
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
  // 5. Mark sent pressed while the words copied are still being saved: the draft is used, for those words
  {
    const { q, c } = await fresh(); const { id, prep } = await draftOf(q, SAM); await rowIn(q, id);
    await q.evaluate(() => { window.__notionDelay = { 'notion-update-page': 2000 }; });
    await atEnd(q); await q.keyboard.type(' Thanks!'); await q.evaluate(() => document.activeElement?.blur()); await pass(q, 100);
    await q.locator('#card .prep [data-lead]').click(); await pass(q, 150); // Copy nudge
    await q.locator('#card .prep [data-lead]').click(); await pass(q, 150); // Mark sent, the edit still saving
    await tick(q, 20000); await q.evaluate(() => { window.__notionDelay = null; }); await tick(q, 3000);
    const text = await textQ(q, prep);
    say('review of b315a28, 5: Mark sent while the edit is still saving: the edit lands, then the draft is used with those words', /Thanks!$/.test(text || '') && (await stateQ(q, prep)) === 'Used' && !/not marked used/.test(await q.locator('ui-toast').allTextContents().then((a) => a.join(' '))), `${await stateQ(q, prep)} ${JSON.stringify(text)}`);
    await c.close();
  }
  // 7. a long draft folded to its first lines opens whole when its words are clicked, and its fold says Show less
  {
    const { q, c } = await fresh(); const { id } = await draftOf(q, LEA); await rowIn(q, id);
    const before = await q.locator('#card [data-do="fold"][data-arg^="p:"]').getAttribute('aria-expanded');
    await field(q).click(); await pass(q, 100);
    const fold = q.locator('#card [data-do="fold"][data-arg^="p:"]');
    say('review of b315a28, 7: a folded long draft whose words are clicked opens whole, and its fold says Show less, expanded', before === 'false' && (await fold.getAttribute('aria-expanded')) === 'true' && /Show less/.test(await fold.textContent()) && !(await q.locator('#card .draft[data-short]').count()), `${before} ${await fold.getAttribute('aria-expanded')} ${await fold.textContent()}`);
    await c.close();
  }
  // 11. changed elsewhere while the words keep the focus: said at once, not a blank line
  {
    const { q, c } = await fresh(); const { id, prep } = await draftOf(q, SAM); await rowIn(q, id);
    await atEnd(q); await setQ(q, prep, { Text: 'Rewritten by the agent a moment ago.' });
    await q.keyboard.type(' (mine)'); await tick(q, 2000); await pass(q, 100);
    say('review of b315a28, 11: changed elsewhere while the words still have the focus: "Changed elsewhere" beside Done', (await sayQ(q)) === 'Changed while you edited' && (await active(q)) === 'draft-t@prep', `${JSON.stringify(await sayQ(q))} ${await active(q)}`);
    await c.close();
  }
  // 12. the focus across a redraw: the card's ••• keeps it; a word of the edit line pressed from the keyboard hands it on
  {
    const { q, c } = await fresh(); const { id, prep } = await draftOf(q, JUNO); await rowIn(q, id);
    await q.locator('#card .prep-more ui-menu-trigger button').focus(); await q.keyboard.press('Shift'); await tick(q, 21e3); await readIn(q);
    say('review of b315a28, 12: a read while the card\'s ••• has the focus: the focus stays on that •••, not the status menu', /@more$/.test(await active(q)), await active(q));
    await c.close();
  }
  {
    const { q, c } = await fresh(); const { id, prep } = await draftOf(q, JUNO); await rowIn(q, id);
    await q.evaluate(() => { window.__notionFail = { tool: 'notion-update-page', code: 'upstream_error' }; });
    await atEnd(q); await q.keyboard.type(' (unsaved)'); await q.keyboard.press('Escape'); await tick(q, 2000); await pass(q, 100);
    const line = await sayQ(q);
    await q.locator('#card .prep-say [data-do="editAgain"]').focus(); await q.keyboard.press('Enter'); await tick(q, 3000); await pass(q, 150);
    say('… Try again pressed from the keyboard: the edit saves and the focus goes to the card\'s main action, not the page heading', /^Couldn’t save your edit · Try again/.test(line) && /Copy my edit/.test(line) && /\(unsaved\)$/.test(await textQ(q, prep)) && /^(main|draft)@prep@rest$/.test(await active(q)), `${line} / ${await active(q)}`);
    await c.close();
  }
  // 10. an Outlook email carries Outlook's mark, routed or not; 13. Saving…, then Saved
  {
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
  }
});
await run();
const logged = errors();
console.log(logged.length ? `ERRORS\n${[...new Set(logged)].join('\n')}` : 'no errors logged');
await browser.close();
process.exit(fails() || logged.length ? 1 : 0);
