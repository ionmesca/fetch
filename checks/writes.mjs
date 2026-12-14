// WRITES. The live page over the stand-in for Notion (host/stand-in.mjs), driven by hand through its own controls: each kind of
// change the person can make on the page is checked for the calls it sends to Notion and the properties in them.
//   node build/page.mjs --stub && node checks/writes.mjs
// Each line printed is one check: "ok" or "FAIL"; the command fails on any FAIL or any error the page logs. The kinds
// the page has no control for yet (dismissing a draft, and editing priority, area, type, due day or estimate) are
// checked where the page makes its writes, in test/shape.test.mjs. The later parts replay the review of the first live build
// (findings 1 to 13), the second review (9293b15) and the third (d32d7aa): each check there failed on the build it was
// found in. (The save path's failures, write by write, are checked in test/save-checks.mjs.)
import { chromium } from '@playwright/test';
import { queries, toPage } from '../app/record/shape.mjs';
import { setNow, todayKey } from '../app/days.mjs';
import { hash } from '../app/sets.mjs';
process.env.TZ = 'Europe/Berlin'; // the page's own time zone, for working out what Notion holds as the page would show it
const here = (p) => new URL(p, import.meta.url).pathname;
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'Europe/Berlin', locale: 'en-GB', permissions: ['clipboard-read', 'clipboard-write'] });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.clock.install({ time: new Date('2026-12-04T09:40:00+01:00') });
await page.goto(`file://${here('../dist/fetch-stand-in.html')}`);
await page.waitForSelector('#today-data', { state: 'attached', timeout: 15e3 });
await page.evaluate(() => { window.__adopts = 0; window.addEventListener('fetch:adopted', () => { window.__adopts++; }); });
const w = (ms = 350) => page.waitForTimeout(ms);
let fails = 0;
const say = (m, c, more = '') => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', m, !c && more ? more : ''); };
const idOf = (title) => page.evaluate((t) => JSON.parse(document.getElementById('today-data').textContent).items.find((x) => x.title === t)?.id, title);
const urlOf = (title) => page.evaluate((t) => JSON.parse(document.getElementById('today-data').textContent).items.find((x) => x.title === t)?.n.url, title);
const mark = () => page.evaluate(() => window.__notionCalls.length);
/** The writes sent since `from`, once the page's queue has run dry. */
async function sent(from) { await w(900); return page.evaluate((n) => window.__notionCalls.slice(n).filter((c) => c.server === 'Notion' && c.tool !== 'query-data-sources' && c.tool !== 'fetch').map((c) => ({ tool: c.tool, input: c.input })), from); }
const props = (c) => c?.input.properties || c?.input.pages?.[0].properties || {};
const updateOf = (calls, url) => calls.find((c) => c.tool === 'notion-update-page' && url && (c.input.page_id === url || url.includes(c.input.page_id)));
const createsIn = (calls, ds) => calls.filter((c) => c.tool === 'notion-create-pages' && c.input.parent.data_source_id === ds);
const cfg = await page.evaluate(() => { const c = JSON.parse(document.getElementById('today-config').textContent); return { ...c, ...c.notion }; });
const bare = (id) => id.replace(/^collection:\/\//, '');
const EVENTS = bare(cfg.eventsDsId), SESSIONS = bare(cfg.sessionsDsId);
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
  await q.locator('.nav-i[data-arg=work]').click(); await q.waitForTimeout(150);
  const closed = q.locator('.bands > .band .bh-fold[aria-expanded=false]');
  while (await closed.count()) { await closed.first().click(); await q.waitForTimeout(80); }
};
/** Work as it opens, its folds as they are. */
const work0 = async q => { await q.locator('.nav-i[data-arg=work]').click(); await q.waitForTimeout(150); };
const walkReady = async q => { await work(q); await q.locator('[data-do=walkband][data-arg="work:focus:ready"]').click(); await q.waitForTimeout(150); };
const onRow = async (title) => { await work(page); await w(); const id = await idOf(title); await page.evaluate((i) => document.querySelector(`.row-t[data-id="${CSS.escape(i)}"]`)?.click(), id); await w(500); return id; };
/** The Undo of the latest change's toast (what a person presses within its few seconds). */
const undo = () => page.evaluate(() => [...document.querySelectorAll('ui-toast button')].filter((b) => /Undo/.test(b.textContent)).at(-1)?.click());
const menuPick = async (value) => { await page.locator('#card ui-menu button').first().click(); await w(); await page.locator(`ui-menu-item[value="${value}"]`).first().click(); await w(); };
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
const lead = page.locator('#card [data-lead]').first();
await lead.click(); await w(); from = await mark();
await page.locator('#card [data-lead]').first().click(); calls = await sent(from); p = props(updateOf(calls, url));
const pp = props(updateOf(calls, prep));
say('"Mark sent" sends Status Waiting on the to-do, locked', p.Status === 'Waiting' && locks(p, 'Status') && touched(p));
say('… and marks its draft Used, with the time', pp.State === 'Used' && /T/.test(pp['date:Used at:start']) && event(calls, url, /Marked sent to/));

/* 3b. a message sent, or saved as a draft, from the page (Send now, Save draft): through the stand-in's Slack or Gmail */
const sends = (n) => page.evaluate((k) => window.__notionCalls.slice(k).filter((c) => c.server !== 'Notion').map((c) => ({ server: c.server, tool: c.tool, input: c.input })), n);
await onRow('Nudge Sam about the hiring brief');
say('a draft with no destination keeps Copy only: no Send now, no Save draft', !(await page.locator('#card [data-do="send"], #card [data-do="draft"]').count()));
t = 'Book the table for the birthday dinner'; url = await urlOf(t); await onRow(t);
const venue = await page.evaluate((u) => window.__notionRows[Object.keys(window.__notionRows)[1]].find((r) => JSON.parse(r['To-do'] || '[]')[0] === u)?.url, url);
const sendB = page.locator('#card [data-do="send"]'), draftB = page.locator('#card [data-do="draft"]');
say('a Gmail draft with a destination offers Send now and Save draft', (await sendB.count()) === 1 && (await draftB.count()) === 1);
// its subject shows above its words; made a reply (the id of the message it answers), the reply mark and Re: its thread's
const subjectOf = () => page.locator('#card .prep[data-ready] .subject').first().evaluate((el) => `${el.querySelector('.ico') ? '[reply] ' : ''}${el.textContent.trim()}`).catch(() => '');
const asNew = await subjectOf();
const sendToBe = async (v) => {
  await page.evaluate(([u, v]) => { const r = window.__notionRows[Object.keys(window.__notionRows)[1]].find((x) => x.url === u); r['Send to'] = v; }, [venue, v]);
  for (let round = 0; round < 2; round++) {
    const n = await page.evaluate(() => window.__adopts);
    await page.clock.fastForward(21e3); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    for (let i = 0; i < 40 && (await page.evaluate(() => window.__adopts)) === n; i++) { await page.clock.fastForward(1000); await w(60); }
  }
  await onRow(t);
};
await sendToBe('gmail | bookings@example.com | Table for six on Saturday | venue-message-1');
const asReply = await subjectOf();
await sendToBe('gmail | bookings@example.com | Table for six on Saturday');
say('an email shows its subject above its words; a reply shows the reply mark and Re: its thread\'s subject', asNew === 'SubjectTable for six on Saturday' && asReply === '[reply] Re: Table for six on Saturday' && (await subjectOf()) === asNew, `${asNew} / ${asReply}`);
// its words are edited where they are read: no box appears, the text does not move, and a pause in typing keeps them
const draftT = page.locator('#card .prep[data-ready] .draft');
const look = () => draftT.evaluate((el) => { const r = el.getBoundingClientRect(), p = el.querySelector('p').getBoundingClientRect(), c = getComputedStyle(el); return [r.x, r.y, r.width, p.x, p.y, c.borderTopWidth, c.backgroundColor, c.outlineStyle, c.fontSize, c.padding].join('|'); });
const still = await look(); from = await mark();
await draftT.click(); await w(100);
say('a message draft is edited in place: in focus it looks as it did, and its text does not move', (await draftT.getAttribute('contenteditable')) === 'plaintext-only' && (await look()) === still);
await page.keyboard.press('ControlOrMeta+End'); await page.keyboard.type(' See you then!'); await w(300);
say('… nothing is written while the person is still typing', !(await page.evaluate((n) => window.__notionCalls.slice(n).filter((c) => c.input?.properties?.Text).length, from)));
await page.clock.fastForward(1200); calls = await sent(from);
const edited = calls.filter((c) => c.tool === 'notion-update-page' && venue.includes(c.input.page_id) && c.input.properties?.Text);
say('… a pause keeps the edited words in its Prepared row, in one write', edited.length === 1 && /19:30[\s\S]*See you then!$/.test(edited[0].input.properties.Text));
await page.locator('#card .prep-h').first().click(); await w(200);
await page.evaluate(() => { window.__sendFail = { code: 'blocked_by_policy' }; }); from = await mark();
await draftB.click(); await w(600);
say('Gmail not allowed: the page says so, and nothing is written to Notion', (await page.locator('ui-toast', { hasText: 'Gmail is not allowed for this page yet' }).count()) > 0 && !(await sent(from)).length);
from = await mark(); await draftB.click(); await w(600);
let out = await sends(from);
say('Save draft makes one Gmail draft with the words, the address and the subject, and writes nothing to Notion', out.length === 1 && out[0].tool === 'create_draft' && out[0].input.to?.[0] === 'bookings@example.com' && /19:30/.test(out[0].input.body) && out[0].input.subject && !(await sent(from)).length);
say('… then the lead button asks to mark it sent', (await page.locator('#card [data-lead]').first().textContent()).includes('Mark sent'));
from = await mark(); await sendB.click(); await w(300);
say('Send now asks once more before it sends', /Confirm send in Gmail/.test(await sendB.textContent()) && !(await sends(from)).length);
await page.clock.fastForward(6000); await w(200);
say('… and lets go of the question after a few seconds', (await sendB.textContent()).includes('Send now'));
await sendB.click(); await w(200); await sendB.click(); calls = await sent(from); out = await sends(from);
p = props(updateOf(calls, url));
say('the second press sends it once, through Gmail, with the edited words', out.length === 1 && out[0].tool === 'send_message' && out[0].input.to?.[0] === 'bookings@example.com' && /See you then!$/.test(out[0].input.body));
say('… and marks it sent: waiting, its draft Used, and an Events line that says it went from the page', p.Status === 'Waiting' && props(updateOf(calls, venue)).State === 'Used' && event(calls, url, /Sent to .* in Gmail from the page/));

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
async function planThirdDay(q) {
  await q.locator('#card [data-do=plan]').click();
  await q.locator('.planner [name=day]').nth(2).click();
  await q.locator('.planner [data-confirm]').click();
}
t = 'Check the FAQ draft'; url = await urlOf(t); await onRow(t); from = await mark();
await planThirdDay(page); calls = await sent(from); p = props(updateOf(calls, url));
say('planning sends Plan start and end, set by the person, and its day', /T/.test(p['date:Plan start:start']) && /T/.test(p['date:Plan end:start']) && p['Plan set by'] === 'Person' && /^\d{4}-\d\d-\d\d$/.test(p['date:Do on:start']) && p['date:Do on:is_datetime'] === 0 && locks(p, 'Plan', 'Do on') && event(calls, url, /Planned/));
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
for (let i = 0; i < 15; i++) { await page.clock.fastForward(1000); await w(60); }
say('… then shows the to-do as Notion holds it: not done', (await page.locator(`button[data-do="done"][data-id="${await idOf(t)}"]`).count()) === 1 && (await page.evaluate((u) => Object.values(window.__notionRows)[0].find((r) => r.url === u)?.Status, url)) !== 'Done');
from = await mark(); await retryButton().last().click(); await w(1500); calls = await sent(from);
say('… and Retry reads it, sends it with its Events line, and says Saved', (await page.evaluate((u) => Object.values(window.__notionRows)[0].find((r) => r.url === u)?.Status, url)) === 'Done' && createsIn(calls, EVENTS).length === 1 && /Saved to Notion/.test(await page.locator('ui-toast').allTextContents().then((a) => a.join(' '))));
for (let i = 0; i < 15; i++) { await page.clock.fastForward(1000); await w(60); }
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
    for (let i = 0; i < 40 && (await adopts()) === n; i++) { await page.clock.fastForward(1000); await w(60); }
  }
}
/** Notion's lists show a change made elsewhere only after 15 to 20 s, a new row after a minute (the stand-in lags the
 * same way): a check that changes the record behind the page's back waits that long before the page reads it. */
const pastLag = async (ms) => { for (let i = 0; i < ms / 1000; i++) { await page.clock.fastForward(1000); await w(30); } };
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
for (let i = 0; i < 180 && !updatesOf(await sent(from), sid).length; i++) { await page.clock.fastForward(2000); await w(40); }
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
for (let i = 0; i < 15; i++) { await page.clock.fastForward(1000); await w(60); }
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
  for (let i = 0; i < 40 && (await adopts()) === n; i++) { await page.clock.fastForward(1000); await w(60); }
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
for (let i = 0; i < 15; i++) { await page.clock.fastForward(1000); await w(60); }
say('finding 13: a refresh while the person types is read, and its redraw waits: the field keeps its words and its focus', (await adopts()) > n0 && (await page.locator('#card-title').textContent()).trim() === title0 && (await page.locator('[data-snooze-words]').first().inputValue()) === 'fri' && await page.evaluate(() => !!document.activeElement?.matches('[data-snooze-words]')));
await page.keyboard.press('Escape'); await w();
for (let i = 0; i < 3; i++) { await page.clock.fastForward(1000); await w(60); }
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
/* ---------- the second review (9293b15): the page's part ---------- */
/** A page of its own over a fresh stand-in, read, its private state there before it opens (read after `delay`; `seed`:
 * more of it), on a screen of its own size when one is given. */
async function fresh({ delay = 0, seed = {}, viewport = { width: 1440, height: 900 } } = {}) {
  const c = await browser.newContext({ viewport, timezoneId: 'Europe/Berlin', locale: 'en-GB', permissions: ['clipboard-read', 'clipboard-write'] });
  const q = await c.newPage(); q.on('pageerror', (e) => errs.push(e.message)); q.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await q.addInitScript(([d, more]) => { window.__dbGetDelay = d; window.__dbSeed = { 'data/users/u-stand-in/today': { theme: 'dark', since: '2026-12-01T00:00:00Z', ...more } }; }, [delay, seed]);
  await q.clock.install({ time: new Date('2026-12-04T09:40:00+01:00') }); await q.goto(`file://${here('../dist/fetch-stand-in.html')}`);
  for (let i = 0; i < 30 && !(await q.$('#today-data')); i++) { await q.clock.fastForward(1000); await q.waitForTimeout(30); }
  await q.evaluate(() => { window.__adopts = 0; window.addEventListener('fetch:adopted', () => window.__adopts++); });
  return { q, c, on: (n) => (async () => { for (let i = 0; i < n; i++) { await q.clock.fastForward(1000); await q.waitForTimeout(25); } })() };
}
/* finding 5: the private state read late, while the person types a snooze */
{
  const { q, c, on } = await fresh({ delay: 20e3 });
  await walkReady(q);
  await q.locator('#card [data-snooze-for]').click(); await q.waitForTimeout(150);
  await q.locator('[data-snooze-words]').fill('friday 2pm'); await on(25);
  const kept = (await q.locator('[data-snooze-words]').count()) && (await q.locator('[data-snooze-words]').inputValue()) === 'friday 2pm' && (await q.evaluate(() => !!document.activeElement?.matches('[data-snooze-words]')));
  const dark = (await q.evaluate(() => document.documentElement.dataset.theme)) === 'dark';
  say('second review, finding 5: the private state read late, while the person types, empties nothing and keeps focus; its theme still comes in', !!kept && dark);
  await q.keyboard.press('Escape'); await on(2);
  await c.close();
}
/* third review, finding 5: a save that fails on one to-do while the person types in another */
{
  const { q, c, on } = await fresh();
  await work(q); await q.waitForTimeout(150);
  const d = await q.evaluate(() => JSON.parse(document.getElementById('today-data').textContent));
  const [A, B] = d.items.filter((x) => x.state === 'todo' && !x.start.prep && !x.snz).slice(2);
  await q.evaluate((u) => { window.__notionDelay = { 'notion-update-page': 3000 }; window.__notionFail = { tool: 'notion-update-page', page: u }; }, B.n.url);
  await q.locator(`button[data-do="done"][data-id="${B.id}"]`).first().click(); await q.waitForTimeout(150);
  await q.evaluate((i) => document.querySelector(`.row-t[data-id="${CSS.escape(i)}"]`)?.click(), A.id); await q.waitForTimeout(150);
  await q.locator('#card [data-snooze-for]').click(); await q.waitForTimeout(150);
  await q.locator('[data-snooze-words]').fill('friday 2pm'); await on(25);
  const failed = await q.evaluate(() => !window.__notionFail);
  const kept = (await q.locator('[data-snooze-words]').count()) && (await q.locator('[data-snooze-words]').inputValue()) === 'friday 2pm' && (await q.evaluate(() => !!document.activeElement?.matches('[data-snooze-words]')));
  say('third review, finding 5: a save that fails on one to-do while the person types in another empties nothing and keeps his focus', failed && !!kept);
  await q.keyboard.press('Escape'); await on(2);
  await c.close();
}
/* finding 8: an open to-do in a walk of today's quick wins that leaves today on a refresh keeps its card */
{
  const { q, c, on } = await fresh();
  await q.keyboard.press('Meta+k');
  await q.locator('#cmdk-input').fill('Quick wins');
  await q.locator('ui-command-item[value="shortwalk:quick"]').click();
  await q.waitForSelector('#card-title');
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
  await q.locator('#status [data-do="refresh"]').click();
  await on(3);
  const manualImmediate = (await q.evaluate(() => window.__adopts)) > a0;
  say('becoming-visible re-read waits 20s while Fetch again fetches at once', skippedQuick && manualImmediate);
  await c.close();
}
/* finding 2: a status change on a started to-do leaves its session and brief alone */
{
  const { q, c, on } = await fresh();
  const d = await q.evaluate(() => JSON.parse(document.getElementById('today-data').textContent)), t = d.items.find((x) => x.state === 'todo' && x.start.copy && x.start.prep && x.start.kind !== 'message');
  await work(q); await q.waitForTimeout(150);
  await q.evaluate((i) => document.querySelector(`.row-t[data-id="${CSS.escape(i)}"]`)?.click(), t.id); await q.waitForTimeout(150);
  await q.locator('#card [data-lead]').first().click(); await q.waitForTimeout(150); await q.locator('#card [data-lead]').first().click(); await on(10);
  await q.evaluate((u) => { const s = Object.values(window.__notionRows)[2].find((x) => x['Started by'] === 'Person' && JSON.parse(x['To-do'])[0] === u); s.Result = 'A result the runner wrote'; }, t.n.url);
  const n0 = await q.evaluate(() => window.__notionCalls.length);
  await q.locator('#card ui-menu button').first().click(); await q.waitForTimeout(150); await q.locator('ui-menu-item[value="state:waiting"]').first().click(); await on(10);
  const r = await q.evaluate(([t, n0]) => { const [T, P, S] = Object.values(window.__notionRows), s = S.find((x) => x['Started by'] === 'Person' && JSON.parse(x['To-do'])[0] === t.n.url); return { todo: T.find((x) => x.url === t.n.url).Status, session: s?.State, result: s?.Result, brief: P.find((x) => x.url.endsWith(t.start.prep)).State, touched: window.__notionCalls.slice(n0).filter((x) => x.tool === 'notion-update-page' && s && s.url.endsWith(String(x.input.page_id).replace(/-/g, ''))).length }; }, [t, n0]);
  say('second review, finding 2: "Set to waiting" on a started to-do sets Waiting and leaves its session, its result and its brief alone', r.todo === 'Waiting' && r.session === 'Started' && r.result === 'A result the runner wrote' && r.brief === 'Used' && r.touched === 0, JSON.stringify(r));
  await c.close();
}
/* ---------- the fourth review (c086d89): the page decides from the row as Notion holds it now ---------- */
/* A. Undo of a start after its runner finished the session, through the page's own controls, no call failing */
{
  const { q, c, on } = await fresh();
  const d = await q.evaluate(() => JSON.parse(document.getElementById('today-data').textContent)), t = d.items.find((x) => x.state === 'todo' && x.start.copy && x.start.prep && x.start.kind !== 'message');
  await work(q); await q.waitForTimeout(150);
  await q.evaluate((i) => document.querySelector(`.row-t[data-id="${CSS.escape(i)}"]`)?.click(), t.id); await q.waitForTimeout(150);
  await q.locator('#card [data-lead]').first().click(); await q.waitForTimeout(150); await q.locator('#card [data-lead]').first().click(); await q.waitForTimeout(1200);
  await q.evaluate((u) => { const s = Object.values(window.__notionRows)[2].find((x) => x['Started by'] === 'Person' && JSON.parse(x['To-do'])[0] === u); Object.assign(s, { State: 'Finished', Result: 'A result the runner wrote' }); }, t.n.url);
  const n0 = await q.evaluate(() => window.__notionCalls.length);
  await q.evaluate(() => [...document.querySelectorAll('ui-toast button')].filter((b) => /Undo/.test(b.textContent)).at(-1)?.click()); await q.waitForTimeout(1500);
  const said = await q.locator('ui-toast').allTextContents().then((a) => a.join(' '));
  await on(15);
  const r = await q.evaluate(([t, n0]) => { const [T, , S] = Object.values(window.__notionRows), s = S.find((x) => x['Started by'] === 'Person' && JSON.parse(x['To-do'])[0] === t.n.url); return { todo: T.find((x) => x.url === t.n.url).Status, session: s?.State, result: s?.Result, touched: window.__notionCalls.slice(n0).filter((x) => x.tool === 'notion-update-page' && s && s.url.endsWith(String(x.input.page_id).replace(/-/g, ''))).length }; }, [t, n0]);
  say('fourth review A: Undo of a start whose runner has finished leaves the session and its result, puts the to-do back, and says so', r.todo === 'Not started' && r.session === 'Finished' && r.result === 'A result the runner wrote' && r.touched === 0 && /left as it is/.test(said), `${JSON.stringify(r)} ${said}`);
  await c.close();
}
/* B. Ticking done after another writer locked a field: that lock stays */
{
  const { q, c, on } = await fresh();
  await work(q); await q.waitForTimeout(150);
  const d = await q.evaluate(() => JSON.parse(document.getElementById('today-data').textContent)), t = d.items.find((x) => x.state === 'todo' && !x.start.prep && !x.snz);
  await q.evaluate((u) => { const r = Object.values(window.__notionRows)[0].find((x) => x.url === u); r['Person-locked fields'] = JSON.stringify([...JSON.parse(r['Person-locked fields'] || '[]'), 'Priority']); }, t.n.url);
  await q.locator(`button[data-do="done"][data-id="${t.id}"]`).first().click(); await on(5);
  const r = await q.evaluate((u) => { const x = Object.values(window.__notionRows)[0].find((y) => y.url === u); return { status: x.Status, locks: JSON.parse(x['Person-locked fields']) }; }, t.n.url);
  say('fourth review B: ticking done after another writer locked Priority keeps that lock beside Status', r.status === 'Done' && r.locks.includes('Priority') && r.locks.includes('Status'), JSON.stringify(r));
  await c.close();
}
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
const tick = async (q, ms) => { for (let i = 0; i < ms / 1000; i++) { await q.clock.fastForward(1000); await q.waitForTimeout(30); } };
/** Fetched time pressed 5, 12 and 25 s after a save: after each read is taken in, the page holds each to-do as Notion does. */
// `wait`: how long a refresh may take to be taken in. A read waits for the saves before it, and a bulk change of ten
// to-dos (each row read, then written, with an event) and its undo take about a minute of Notion calls.
async function threeReads(q, ids, label, wait = 40) {
  const bad = [], t0 = await q.evaluate(() => Date.now()), since = async () => ((await q.evaluate(() => Date.now())) - t0) / 1000;
  for (const at of [5, 12, 25]) {
    while ((await since()) < at) await tick(q, 1000);
    const n = await q.evaluate(() => window.__adopts);
    await q.locator('#status [data-do="refresh"]').click();
    for (let i = 0; i < wait && (await q.evaluate(() => window.__adopts)) === n; i++) await tick(q, 1000);
    if ((await q.evaluate(() => window.__adopts)) === n) { bad.push(`${label}: no read taken in within ${wait} s of the refresh at ${at} s`); continue; }
    for (const id of ids) { const a = await onPage(q, id), b = await truthIn(q, id); if (a !== b) bad.push(`${label}, refresh at ${at} s (taken in at ${Math.round(await since())} s): page ${a} ≠ Notion ${b}`); }
  }
  return bad;
}
const dataOf = (q) => q.evaluate(() => JSON.parse(document.getElementById('today-data').textContent));
const rowIn = async (q, id) => { await work(q); await q.waitForTimeout(120); await q.evaluate((i) => document.querySelector(`.row-t[data-id="${CSS.escape(i)}"]`)?.click(), id); await q.waitForTimeout(200); };
const leadOf = (q) => q.locator('#card [data-lead]').first();
const leadText = async (q) => ((await q.locator('#card [data-lead] .swap > span:first-child').first().textContent().catch(() => '')) || (await leadOf(q).textContent().catch(() => '')) || '').trim();
const key = (q, k) => q.keyboard.press(k);
/* 1. Mark started on a brief, a refresh inside the lag: the card must not offer "Mark started" again */
{
  const { q, c } = await fresh();
  const d = await dataOf(q), t = d.items.find((x) => x.state === 'todo' && x.start.copy && x.start.prep && x.start.kind !== 'message');
  await rowIn(q, t.id); await leadOf(q).click(); await q.waitForTimeout(150); await leadOf(q).click(); // Copy brief, then Mark started
  await tick(q, 2000); await q.locator('#status [data-do="refresh"]').click(); await tick(q, 8500); // 10.5 s
  await rowIn(q, t.id);
  const words = await leadText(q), again = /Mark started|Copy brief/.test(words);
  const at10 = await onPage(q, t.id), truth10 = await truthIn(q, t.id);
  if (again) { await leadOf(q).click(); await q.waitForTimeout(150); if (/Mark started/.test(await leadText(q))) await leadOf(q).click(); }
  await tick(q, 3000); // 13.5 s
  const runs = await q.evaluate((u) => Object.values(window.__notionRows)[2].filter((x) => x['Started by'] === 'Person' && JSON.parse(x['To-do'])[0] === u).length, t.n.url);
  const failed = await q.evaluate(() => window.__notionCalls.some((x) => x.failed));
  say('fifth review 1: Mark started, then a refresh while Notion\'s lists still hold the old to-do: the card shows it started, never offers "Mark started" again, and Notion holds one session', !again && at10 === truth10 && runs === 1 && !failed, `lead "${words}"; ${at10} vs ${truth10}; ${runs} sessions`);
  await c.close();
}
/* step 2: each plain action through the page's controls, with refreshes at 5, 12 and 25 s after each save */
const picks = {
  brief: (x) => x.state === 'todo' && x.start.copy && x.start.prep && x.start.kind !== 'message',
  message: (x) => x.start.kind === 'message' && x.state !== 'waiting',
  plain: (x) => x.state === 'todo' && !x.start.prep && !x.slot && !x.snz && !x.done,
};
const ACTS = [
  { name: 'mark started from a brief', pick: 'brief', act: async (q, t) => { await rowIn(q, t.id); await leadOf(q).click(); await q.waitForTimeout(150); await leadOf(q).click(); } },
  { name: 'mark sent', pick: 'message', act: async (q, t) => { await rowIn(q, t.id); await leadOf(q).click(); await q.waitForTimeout(150); await leadOf(q).click(); } },
  { name: 'tick done', pick: 'plain', act: async (q, t) => { await work(q); await q.waitForTimeout(120); await q.locator(`button[data-do="done"][data-id="${t.id}"]`).first().click(); } },
  { name: 'set a state', pick: 'plain', act: async (q, t) => { await rowIn(q, t.id); await q.locator('#card ui-menu button').first().click(); await q.waitForTimeout(150); await q.locator('ui-menu-item[value="state:waiting"]').first().click(); } },
  { name: 'snooze', pick: 'plain', act: async (q, t) => { await rowIn(q, t.id); await q.locator('#card [data-snooze-for]').click(); await q.waitForTimeout(200); await q.locator('[data-snooze-words]').first().fill('friday 2pm'); await q.waitForTimeout(100); await q.keyboard.press('Enter'); } },
  { name: 'plan a time', pick: 'plain', act: async (q, t) => { await rowIn(q, t.id); await planThirdDay(q); } },
  { name: 'a bulk plan ("Keep" the Plan ahead\'s suggestions)', bulk: true, act: async (q) => { await q.locator('.nav-i', { hasText: 'Plan ahead' }).click(); await q.waitForTimeout(150); await q.locator('.vh-actions > [data-do="keep"]').click(); } },
];
const suggested = (q) => q.evaluate(() => [...new Set([...document.querySelectorAll('.col .blk[data-suggested][data-id]')].map((b) => b.dataset.id))]);
for (const a of ACTS) {
  const bad = [];
  // a: the action alone; b: the action, ⌘Z at 3 s, then (Undo gone once a read is taken in) the action again; c: the
  // action, ⌘Z at 2 s and ⌘⇧Z at 4 s
  for (const run of ['a', 'b', 'c']) {
    const { q, c } = await fresh();
    await q.locator('.nav-i', { hasText: a.bulk ? 'Plan ahead' : 'Work' }).click(); await q.waitForTimeout(150);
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
}
/* 4. the private state slow to read: a page of its own, its document there before it opens */
const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'Europe/Berlin', locale: 'en-GB' });
const p2 = await ctx2.newPage(); p2.on('pageerror', (e) => errs.push(e.message)); p2.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const KEPT = 'data/users/u-stand-in/today', FIRST = `01000001${'0'.repeat(24)}`, SECOND = `01000002${'0'.repeat(24)}`;
await p2.addInitScript(([key, id]) => { window.__dbSeed = { [key]: { theme: 'dark', listW: 520, shut: { done: false }, seen: { [id]: '2026-12-01T10:00:00.000Z' }, since: '2026-12-01T00:00:00.000Z', extra: 'kept' } }; window.__dbGetDelay = 20e3; }, [KEPT, FIRST]);
await p2.clock.install({ time: new Date('2026-12-04T09:40:00+01:00') });
await p2.goto(`file://${here('../dist/fetch-stand-in.html')}`);
for (let i = 0; i < 30 && !(await p2.$('#today-data')); i++) { await p2.clock.fastForward(1000); await p2.waitForTimeout(60); }
await work(p2); await p2.waitForTimeout(300);
await p2.evaluate((i) => document.querySelector(`.row-t[data-id="${i}"]`)?.click(), SECOND); await p2.waitForTimeout(300);
await p2.clock.fastForward(3000); await p2.waitForTimeout(200);
const doc1 = await p2.evaluate((k) => window.__dbDocs.get(k), KEPT);
say('finding 4: while the private state is slow to read, nothing is written over it', doc1?.theme === 'dark' && doc1.seen?.[FIRST] && doc1.extra === 'kept');
await p2.clock.fastForward(20e3); await p2.waitForTimeout(200); await p2.clock.fastForward(3000); await p2.waitForTimeout(200);
const doc2 = await p2.evaluate((k) => window.__dbDocs.get(k), KEPT);
say('… once read, what the person opened meanwhile is added to it, and his theme comes back', doc2?.theme === 'dark' && doc2.listW === 520 && doc2.seen?.[FIRST] && doc2.seen?.[SECOND] && doc2.extra === 'kept' && (await p2.evaluate(() => document.documentElement.dataset.theme)) === 'dark');
/* ---------- the two reviews before version 8: the page's part, each failing before its fix ---------- */
/** One read, as when the person comes back to the tab, waited for until it is taken in. */
const readIn = async (q) => { const n = await q.evaluate(() => window.__adopts); await q.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); for (let i = 0; i < 40 && (await q.evaluate(() => window.__adopts)) === n; i++) await tick(q, 1000); };
const writesOf = (q, from) => q.evaluate((n) => window.__notionCalls.slice(n).filter((c) => c.tool !== 'query-data-sources' && c.tool !== 'fetch').length, from);
const rowOfUrl = (q, u) => q.evaluate((u) => { const r = Object.values(window.__notionRows)[0].find((x) => x.url === u); return r && { status: r.Status, snooze: r['date:Snooze until:start'] || null, before: r['State before snooze'] || null }; }, u);
/* 2. a control a read left behind: the redraw waits while the snooze popover or a menu is open, the data does not */
{
  const { q, c } = await fresh();
  const [A, B] = (await dataOf(q)).items.filter(picks.plain);
  await rowIn(q, A.id); await q.locator('#card [data-snooze-for]').click(); await q.waitForTimeout(200);
  await q.evaluate((u) => { const r = Object.values(window.__notionRows)[0].find((x) => x.url === u); r.Status = 'Done'; r['date:Done at:start'] = new Date().toISOString(); }, A.n.url);
  await tick(q, 21e3); await readIn(q);
  const waited = await q.locator('.snz-pick').first().isVisible(), from = await q.evaluate(() => window.__notionCalls.length);
  await q.locator('.snz-pick').first().click(); await tick(q, 3000);
  const row = await rowOfUrl(q, A.n.url);
  say('review before version 8, 2: a snooze picked after a read brought its to-do closed changes nothing: no write, no snooze on the closed row, and the card shows it closed, with Put back', waited && (await writesOf(q, from)) === 0 && row.status === 'Done' && !row.snooze && !row.before && (await q.locator('.snz-pick').count()) === 0 && (await q.locator('#card [data-lead]', { hasText: 'Put back' }).count()) === 1, JSON.stringify(row));
  // … and a state chosen from the menu of a to-do the read took away altogether
  await rowIn(q, B.id); await q.locator('#card ui-menu button').first().click(); await q.waitForTimeout(200);
  await q.evaluate((u) => { Object.values(window.__notionRows)[0].find((x) => x.url === u).__trash = true; }, B.n.url);
  await tick(q, 21e3); await readIn(q);
  const open = await q.locator('ui-menu-item[value="state:flight"]').first().isVisible(), from2 = await q.evaluate(() => window.__notionCalls.length), e0 = errs.length;
  await q.locator('ui-menu-item[value="state:flight"]').first().click(); await tick(q, 3000);
  say('… and a state chosen after a read took its to-do away changes nothing and breaks nothing: the page shows what it holds now', open && errs.length === e0 && (await writesOf(q, from2)) === 0 && (await q.locator('#card').count()) === 0 && (await q.locator(`.row-t[data-id="${B.id}"]`).count()) === 0, errs.slice(e0).join(' | '));
  await c.close();
}
/** Search, typed into and one of its results chosen. */
const search = async (q, words, value) => { await q.keyboard.press('ControlOrMeta+k'); await q.locator('#cmdk-input').fill(words); await q.locator(`ui-command-item[value="${value}"]`).click(); await q.waitForTimeout(250); };
const asleepNot = (d) => d.items.find((x) => picks.plain(x) && !x.n.wake);
const keptSeen = (q) => q.evaluate(() => Object.keys(window.__dbDocs.get('data/users/u-stand-in/today')?.seen || {}));
const focusOn = (q) => q.evaluate(() => { const a = document.activeElement; return a && a !== document.body ? `${a.dataset.do || a.id || a.tagName}:${a.dataset.arg || ''}:${a.dataset.id || ''}:${a.closest('#card') ? 'card' : a.closest('.row') ? 'row' : ''}` : 'nothing'; });
/* 4. Plan ahead on its earliest week, which a read then takes away */
{
  const { q, c } = await fresh();
  await q.locator('.nav-i', { hasText: 'Plan ahead' }).click(); await q.waitForTimeout(150);
  const earlier = q.locator('.cal-strip [data-do="page"][data-arg="-1"]');
  let back = 0; while (!(await earlier.isDisabled()) && back < 12) { await earlier.click(); await q.waitForTimeout(80); back++; }
  const first = await q.locator('[data-menu="dates"] .range').textContent();
  await q.evaluate(() => { Object.values(window.__notionRows)[0].find((r) => r.Title === 'One from four weeks back').__trash = true; });
  await tick(q, 21e3);
  const n = await q.evaluate(() => window.__adopts), e0 = errs.length;
  await q.locator('#status [data-do="refresh"]').click(); // Fetch again reads the to-dos done before the window too
  for (let i = 0; i < 40 && (await q.evaluate(() => window.__adopts)) === n; i++) await tick(q, 1000);
  await tick(q, 1000);
  const now = (await q.locator('[data-menu="dates"] .range').count()) ? await q.locator('[data-menu="dates"] .range').textContent() : '';
  say('review before version 8, 4: Plan ahead on an earlier week the record no longer reaches shows the earliest week it has, and nothing breaks', back > 2 && (await q.evaluate(() => window.__adopts)) > n && errs.length === e0 && !!now && now !== first && await earlier.isDisabled() && (await q.locator('.history .agod').count()) > 0, `${back} weeks back; "${first}" → "${now}"; ${errs.slice(e0).join(' | ')}`);
  await c.close();
}
/* 5, 6 and 8. For agents, what counts as seen, and a snoozed to-do opened from search */
{
  const { q, c } = await fresh();
  const d = await dataOf(q), byId = new Map(d.items.map((x) => [x.id, x]));
  await search(q, 'For agents', 'shortwalk:agents'); await q.waitForSelector('#card-title');
  const walked = (await q.locator('.index .ix').evaluateAll((l) => l.map((b) => b.dataset.id))).map((id) => byId.get(id));
  say('review before version 8, 5: For agents goes through to-dos with a brief for an agent, never a prep or a decision sheet', walked.length > 0 && walked.every((x) => x.start.sheet === 'brief') && d.items.some((x) => x.start.sheet === 'prep' && x.ready), walked.map((x) => `${x.title} (${x.start.sheet})`).join(', '));
  await tick(q, 2000);
  say('review before version 8, 6: the to-do a walk puts in focus counts as seen', walked[0].unread && (await keptSeen(q)).includes(walked[0].id), `${walked[0].title}: unread ${walked[0].unread}`);
  await q.locator('.back').first().click(); await q.waitForTimeout(150);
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
}
/* 7. a group folded on a page of version 7, kept under its name alone */
{
  const { q, c } = await fresh({ seed: { shut: { Website: true, waiting: true } } });
  await work0(q);
  await q.locator('[data-do=group][data-arg="area"]').click(); await q.waitForTimeout(150);
  const first = await q.locator('.bands > .band .bh-fold').first().evaluate((b) => [b.dataset.arg, b.getAttribute('aria-expanded')]);
  say('review before version 8, 7: a group folded under its old name is still folded: the largest area, which Work would open', first.join() === 'work:area:Website,false', first.join());
  await c.close();
}
/* 10. a phone: the list ends with the fetched time, after a list control is changed too */
{
  const { q, c } = await fresh({ viewport: { width: 390, height: 844 } });
  const foot = () => q.locator('.list-foot [data-asof]').textContent();
  const before = (await foot()).trim();
  await q.locator('[data-menu="controls"]').click(); await q.waitForTimeout(200);
  await q.locator('[data-options="controls"] label', { hasText: 'Show latest activity' }).click(); await q.waitForTimeout(200);
  say('review before version 8, 10: on a phone, changing a list control leaves the fetched time at the list’s end', /^Fetched \d\d:\d\d/.test(before) && (await foot()).trim() === before && (await q.locator('.bands .row[data-act]').count()) > 0, `"${before}" → "${(await foot()).trim()}"`);
  await c.close();
}
/* 11. a prep marked read before case counted stays read; marked again, a change of its capitals alone asks for it to be read again */
{
  const peek = await fresh(), p = (await dataOf(peek.q)).days[0].meetings.find((m) => m.prep).prep; await peek.c.close();
  const { q, c } = await fresh({ seed: { prepRead: { [`${p.id}/${p.day}/${hash(p.text)}`]: '2026-12-03T10:00:00.000Z' } } });
  await q.locator('.nav-i', { hasText: 'Plan ahead' }).click(); await q.waitForTimeout(150);
  const block = q.locator(`.prep-open[data-arg="${p.id}"]`), pressed = () => q.locator('.cal-prep [data-do="readprep"]').getAttribute('aria-pressed');
  const kept = /, read$/.test(await block.getAttribute('aria-label'));
  await block.click(); await q.waitForTimeout(200);
  const shown = await pressed();
  await q.locator('.cal-prep [data-do="readprep"]').click(); await q.waitForTimeout(200); const unread = await pressed();
  await q.locator('.cal-prep [data-do="readprep"]').click(); await q.waitForTimeout(200); const again = await pressed();
  say('review before version 8, 11: a prep marked read on an earlier page is still read, and can be marked unread and read again', kept && shown === 'true' && unread === 'false' && again === 'true', `${kept} ${shown} ${unread} ${again}`);
  await q.evaluate((id) => { const m = Object.values(window.__notionRows)[4].find((r) => r.url.endsWith(id)); m.Prep = m.Prep.toUpperCase(); }, p.id);
  await tick(q, 21e3); await readIn(q);
  say('… and a prep whose capitals alone changed since is to be read again', (await pressed()) === 'false' && /[A-Z]{4}/.test(await q.locator('.cal-prep .draft').textContent()), await pressed());
  await c.close();
}
/* 15. a read's redraw gives the keyboard its place back: a pill, a card's action, a row, and the row beside one the read took */
{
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
}
/* a reply planned for another day, and one taken off its day: both as the owner left them after a read */
{
  const { q, c } = await fresh();
  const [A, B] = (await dataOf(q)).items.filter((x) => picks.message(x) && !x.day && !x.slot);
  const today = (id) => q.locator(`.row:has(.row-t[data-id="${id}"]) .row-due`).textContent();
  await rowIn(q, A.id); const was = (await today(A.id)).trim();
  await planThirdDay(q); await q.waitForTimeout(300);
  const planned = (await today(A.id)).trim();
  await tick(q, 25e3); await readIn(q);
  say('a reply the owner planned for another day is not on today, before a read and after it', /^(Today|\d{1,2}:\d{2})$/.test(was) && planned === '' && (await today(A.id)).trim() === '', `"${was}" → "${planned}" → "${(await today(A.id)).trim()}"`);
  await rowIn(q, B.id); await q.locator('#card [data-do=plan]').click(); await q.locator('.planner [data-unplan]').click(); await q.waitForTimeout(300);
  const off = (await today(B.id)).trim();
  await tick(q, 25e3); await readIn(q);
  await q.locator('.nav-i', { hasText: 'Plan ahead' }).click(); await q.waitForTimeout(200);
  say('… and a reply taken off its day (No time yet) stays off it through a read: no suggested time comes back', off === '' && (await q.locator(`.col .blk[data-id="${B.id}"]`).count()) === 0 && (await q.locator(`.pool .poolrow[data-id="${B.id}"]`).count()) === 1, off);
  await c.close();
}
console.log(errs.length ? `ERRORS\n${[...new Set(errs)].join('\n')}` : 'no errors logged');
await browser.close();
process.exit(fails || errs.length ? 1 : 0);
