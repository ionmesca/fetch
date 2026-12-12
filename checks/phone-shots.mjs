// PICTURES OF THE PHONE. The stand-in page at a phone's size, state by state, into shots/phone/ (never committed).
//   node build/page.mjs --stub && node checks/phone-shots.mjs [--dark]
import { chromium } from '@playwright/test';
const dark = process.argv.includes('--dark'), here = (p) => new URL(p, import.meta.url).pathname, tag = dark ? 'dark' : 'light';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: dark ? 'dark' : 'light', timezoneId: 'Europe/Berlin', locale: 'en-GB' });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.clock.install({ time: new Date('2026-12-04T09:40:00+01:00') });
await page.goto(`file://${here('../dist/fetch-stand-in.html')}`);
const w = (ms = 400) => page.waitForTimeout(ms), shot = async (n) => { await w(); await page.screenshot({ path: here(`../shots/phone/${n}-${tag}.png`) }); console.log('shot', n); };
await page.waitForSelector('.k-empty-big, .bands', { timeout: 15e3 }); await shot('0-reading');
await page.waitForSelector('.pin .k-button', { timeout: 15e3 }); await w(600); await shot('1-work');
await page.locator('.pin .k-button').tap(); await w(600); await shot('2-walk');
await page.locator('.track').evaluate((el) => el.scrollTo({ left: el.children[1].offsetLeft - el.children[0].offsetLeft })); await w(500); await shot('3-walk-second');
await page.locator('.back').tap(); await w(500);
await page.locator('.bands').evaluate((el) => { el.scrollTop = 500; }); await shot('4-work-scrolled');
await page.locator('.bands').evaluate((el) => { el.scrollTop = 0; });
await page.locator('.bands .row .row-t').first().tap(); await w(700); await shot('5-sheet');
await page.locator('.panel .f-body').evaluate((el) => { el.scrollTop = el.scrollHeight; }); await w(500); await shot('6-sheet-details');
await page.locator('.panel [data-do="close"]').tap(); await w(600); await shot('7-sheet-closed');
await page.locator('.find .nav-i').tap(); await w(500); await page.keyboard.type('zzzz'); await shot('8-search-nothing');
await page.locator('.cmdk-x').tap(); await w(400);
await page.locator('[data-do="fetched"]').tap().catch(() => {}); await w(600); await shot('9-fetched');
// acted on: a to-do marked done from its sheet (the sheet goes, a toast says so), then today's walk to its end
await page.locator('[data-do="fetched"]').tap().catch(() => {}); await w(300);
await page.locator('.bands .row .row-t').first().tap(); await w(700); await page.locator('.panel .f-foot [data-do="done"]').first().tap(); await w(900); await shot('a-done-from-sheet');
await page.locator('.pin .k-button').tap(); await w(500);
await page.locator('#card [data-lead]').first().tap(); await w(500); await shot('b-walk-copied');
for (let i = 0; i < 12 && await page.locator('.track').count(); i++) { const done = page.locator('.bar [data-do="done"], .bar [data-do="gone"]').first(); if (await done.count()) await done.tap(); else await page.locator('.bar [data-do]').last().tap(); await w(450); }
await w(4500); await shot('c-walk-done');
// the states that take the whole view: reading, a read that failed, Notion not allowed
for (const [name, init] of [['d-reading', () => { window.__notionDelay = { 'query-data-sources': 60e3 }; }], ['e-failed', () => { window.__notionFail = { tool: 'query-data-sources', code: 'timeout' }; }], ['f-not-allowed', () => { window.__notionFail = { tool: 'query-data-sources', code: 'blocked_by_policy' }; }]]) {
  const p2 = await ctx.newPage(); await p2.clock.install({ time: new Date('2026-12-04T09:40:00+01:00') }); await p2.addInitScript(init);
  await p2.goto(`file://${here('../dist/fetch-stand-in.html')}`); await p2.waitForSelector('.k-empty-big', { timeout: 15e3 }); await p2.waitForTimeout(900);
  await p2.screenshot({ path: here(`../shots/phone/${name}-${tag}.png`) }); console.log('shot', name); await p2.close();
}
console.log(errs.length ? `errors:\n${errs.join('\n')}` : 'no errors logged');
await browser.close();
process.exit(errs.length ? 1 : 0);
