// PICTURES OF THE PHONE. The stand-in page at a phone's size, state by state, into shots/phone/ (never committed).
//   node build/page.mjs --stub && node checks/phone-shots.mjs [--dark]
import { chromium } from '@playwright/test';
import { installClock, settle } from './settle.mjs';
const dark = process.argv.includes('--dark'), here = (p) => new URL(p, import.meta.url).pathname, tag = dark ? 'dark' : 'light';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: dark ? 'dark' : 'light', timezoneId: 'Europe/Berlin', locale: 'en-GB' });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await installClock(page, { time: new Date('2026-12-04T09:40:00+01:00') });
await page.goto(`file://${here('../dist/fetch-stand-in.html')}`);
const w = (ms = 400) => settle(page, ms), shot = async (n) => { await w(); await page.screenshot({ path: here(`../shots/phone/${n}-${tag}.png`) }); console.log('shot', n); };
await page.waitForSelector('.k-empty-big:visible, .bands:visible', { timeout: 60e3 }); await shot('0-reading');
const WALK = '[data-do=walkband][data-arg="work:focus:ready"]';
await page.waitForSelector(WALK, { timeout: 60e3 }); await w(600); await shot('1-work');
await page.locator(WALK).tap(); await w(600); await shot('2-walk');
await page.locator('.track').evaluate((el) => el.scrollTo({ left: el.children[1].offsetLeft - el.children[0].offsetLeft })); await w(500); await shot('3-walk-second');
await page.locator('.back').tap(); await w(500);
await page.locator('.bands').evaluate((el) => { el.scrollTop = 500; }); await shot('4-work-scrolled');
await page.locator('.bands').evaluate((el) => { el.scrollTop = 0; });
await page.locator('.bands .row .row-t').first().tap(); await w(700); await shot('5-sheet');
await page.locator('.panel .f-body').evaluate((el) => { el.scrollTop = el.scrollHeight; }); await w(500); await shot('6-sheet-details');
await page.locator('.panel [data-do="close"]').tap(); await w(600); await shot('7-sheet-closed');
await page.locator('.tray-search').tap(); await w(500); await page.keyboard.type('zzzz'); await shot('8-search-nothing');
await page.locator('.cmdk-x').tap(); await w(400);
await page.locator('.work-head [data-do=fetched]').tap(); await w(600); await shot('9-fetched');
// acted on: a to-do marked done from its sheet (the sheet goes, a toast says so), then the ready group to its end
await page.locator('.work-head [data-do=fetched][aria-pressed=true]').tap(); await w(300);
await page.locator('.bands .row .row-t').first().tap(); await w(700); await page.locator('.panel .f-foot [data-do="done"]').first().tap(); await w(900); await shot('a-done-from-sheet');
await page.locator(WALK).tap(); await w(500);
await page.locator('#card [data-lead]').first().tap(); await w(500); await shot('b-walk-copied');
for (let i = 0; i < 12 && await page.locator('.track').count(); i++) { const done = page.locator('.bar [data-do="done"], .bar [data-do="gone"]').first(); if (await done.count()) await done.tap(); else await page.locator('.bar [data-do]').last().tap(); await w(450); }
await w(4500); await shot('c-walk-done');
if (await page.locator('.back').count()) { await page.locator('.back').tap(); await w(500); }
// the other tabs: Track progress (its parts, a card on a tap, a folder opened), and Plan ahead (a day at a time, planned by tap)
const fails = [], check = (m, c) => { if (!c) fails.push(m); };
await page.locator('.views .nav-i[data-arg="progress"]').tap(); await w(1500); await shot('g-progress');
await page.locator('.rack:not([data-solo]) .pk-name').first().tap(); await w(600); await shot('h-progress-folder');
check('a tap on a folder\'s name opens it as a sheet from the foot', (await page.locator('#pr-folder .todo-l').count()) > 0);
await page.locator('#pr-folder [data-do="prshut"]').tap(); await w(300);
await page.locator('#pg-pile').evaluate((el) => el.scrollIntoView({ block: 'center' })); await w(300);
await page.locator('.stacks button.pt').nth(3).tap(); await shot('i-progress-pile-tapped');
check('a tap on a day\'s stack shows its numbers in a card', /· \d+ open/.test(await page.locator('#pcard .pc-h').textContent()) && /\d+ came in/.test(await page.locator('#pcard').textContent()) && await page.locator('#pcard').isVisible());
await page.locator('#pg-old').evaluate((el) => el.scrollIntoView({ block: 'center' })); await w(300);
await page.locator('.leaf').first().tap(); await shot('j-progress-page-tapped');
check('a tap on a calendar page shows its to-do as a link', (await page.locator('#pcard .todo-l').count()) === 1);
await page.locator('.pg-old .claim').tap(); await w(200);
await page.locator('.views .nav-i[data-arg="calendar"]').tap(); await w(500); await shot('k-calendar');
{ const blk = page.locator('.cal-days .col').first().locator('.blk[data-kind="meeting"]').first(), name = await blk.locator('.blk-n').textContent();
  await blk.tap(); await w(700); await shot('l-calendar-meeting-tapped');
  check('a tap on a meeting opens it in the sheet a to-do opens in, with its name and time', await page.locator('#entry.panel[role="dialog"]').isVisible() && (await page.locator('#entry-title').textContent()) === name && /\d+:\d\d–\d+:\d\d/.test(await page.locator('#entry .meta').first().textContent()) && await page.locator('#entry .grab').count() === 1);
  await page.locator('#entry [data-do="close"]').tap(); await w(700);
  check('… and Close puts the sheet away', !await page.locator('#entry').count() && !await page.locator('.scrim').count()); }
await page.locator('[data-menu=dates]').tap(); await page.locator('.cal-day').nth(1).tap(); await w(700); await shot('m-calendar-next-day');
{ const i = await page.locator('.cal-days .col').evaluateAll((cols) => cols.findIndex((c) => c.querySelector('.blk[data-kind="todo"]'))); await page.locator('[data-menu=dates]').tap(); await page.locator('.cal-day').nth(Math.max(0, i)).tap(); await w(700);
  await page.locator('.cal-days .col').nth(Math.max(0, i)).locator('.blk[data-kind="todo"]').first().tap(); await w(700); await shot('n-calendar-sheet'); }
await page.locator('.panel [data-do="close"]').tap(); await w(600);
await page.locator('.cal-pool').tap(); await w(500); await shot('o-calendar-no-time-yet');
await page.locator('.cal-pool').tap(); await w(400);
await page.locator('.cal-strip .k-button').first().tap(); await w(500); await shot('p-calendar-earlier');
await page.locator('.vh .k-button', { hasText: 'Today' }).tap(); await w(400);
await page.locator('.views .nav-i[data-arg="work"]').tap(); await w(500);
if (fails.length) errs.push(...fails.map((f) => `FAIL ${f}`));
// the states that take the whole view: reading, a read that failed, Notion not allowed
for (const [name, init] of [['d-reading', () => { window.__notionDelay = { 'query-data-sources': 60e3 }; }], ['e-failed', () => { window.__notionFail = { tool: 'query-data-sources', code: 'timeout' }; }], ['f-not-allowed', () => { window.__notionFail = { tool: 'query-data-sources', code: 'blocked_by_policy' }; }]]) {
  const p2 = await ctx.newPage(); await installClock(p2, { time: new Date('2026-12-04T09:40:00+01:00') }); await p2.addInitScript(init);
  await p2.goto(`file://${here('../dist/fetch-stand-in.html')}`); await p2.waitForSelector('.k-empty-big', { timeout: 60e3 }); await settle(p2, 900);
  await p2.screenshot({ path: here(`../shots/phone/${name}-${tag}.png`) }); console.log('shot', name); await p2.close();
}
console.log(errs.length ? `errors:\n${errs.join('\n')}` : 'no errors logged');
await browser.close();
process.exit(errs.length ? 1 : 0);
