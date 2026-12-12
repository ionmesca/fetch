// PICTURES OF THE DETAIL. Every kind of to-do the record can hold, opened beside All work (and as a phone's sheet),
// into shots/detail/ (never committed), with a contact sheet of each set to compare them side by side.
//   node build/page.mjs --stub && node checks/detail-shots.mjs [--dark] [--phone]
import { writeFileSync, mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const dark = process.argv.includes('--dark'), phone = process.argv.includes('--phone');
const here = (p) => new URL(p, import.meta.url).pathname, tag = `${phone ? 'phone' : 'desktop'}-${dark ? 'dark' : 'light'}`, dir = here('../shots/detail/');
mkdirSync(dir, { recursive: true });
// [name, title]: a to-do of the made-up record (host/fixtures.mjs) for each case
const CASES = [
  ['01-reply', 'Answer Juno about the chart colours'], ['02-email', 'Book the table for the birthday dinner'], ['03-agent-brief', 'Audit the spacing tokens'],
  ['04-meeting-prep', 'Prep the roadmap check-in'], ['05-decision', 'Decide the empty state wording'], ['06-next-step', 'Write the release note for the table'],
  ['07-nothing-prepared', 'Tidy the icon set'], ['08-session-started', 'Compare the newsletter tools'], ['09-session-finished', 'Migrate the old banners'],
  ['10-session-failed', 'Clean up the Figma library'], ['11-long-thread', 'Reply to Lea on the onboarding copy'], ['12-nudge', 'Nudge Sam about the hiring brief'],
  ['13-waiting', 'Get the legal wording for the banner'], ['14-maybe', 'Look into the slow dashboard filter'], ['15-done', 'Review the date picker'],
  ['16-done-self-started', 'Ship the button states'], ['17-snoozed', 'Revisit the colour audit'], ['18-long-title', 'Agree on which columns to keep in the dashboard export when someone hides a column or saves a filtered view'],
  ['19-running', 'Generate the token documentation'], ['20-related-work', 'Ship the new table'],
];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 940 }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', timezoneId: 'Europe/Berlin', locale: 'en-GB', ...(phone ? { hasTouch: true, isMobile: true } : {}) });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.stack || e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.clock.install({ time: new Date('2026-12-04T09:40:00+01:00') });
await page.goto(`file://${here('../dist/fetch-stand-in.html')}`);
await page.waitForSelector('.bands', { timeout: 15e3 });
const w = (ms = 400) => page.waitForTimeout(ms);
await w(900);
// every band open, so every to-do has its row
for (let i = 0; i < 9 && await page.locator('.bh-fold[aria-expanded="false"]').count(); i++) { await page.locator('.bh-fold[aria-expanded="false"]').first().click(); await w(150); }
const shots = [];
for (const [name, title] of CASES) {
  const id = await page.evaluate((t) => JSON.parse(document.getElementById('today-data').textContent), title).then((d) => [...d.items, ...(d.ended || [])].find((x) => x.title === title)?.id);
  if (!id) { console.log('FAIL', name, 'not in the record:', title); errs.push(`no ${title}`); continue; }
  if (await page.locator('#card [data-do="close"]').count()) { await page.locator('#card [data-do="close"]').click(); await w(phone ? 700 : 200); }
  await page.evaluate((i) => document.querySelector(`.bands [data-do="show"][data-id="${CSS.escape(i)}"]`)?.click(), id); await w(phone ? 800 : 400);
  if (!(await page.locator('#card').count())) { console.log('FAIL', name, 'did not open'); errs.push(`${title} did not open`); continue; }
  await page.mouse.move(1, 1); await page.evaluate(() => document.activeElement?.blur()); await w(150);
  const file = `${name}-${tag}.png`;
  if (phone) await page.screenshot({ path: `${dir}${file}` }); else await page.locator('#card').screenshot({ path: `${dir}${file}` });
  shots.push(file); console.log('shot', name);
}
// a contact sheet of the set
const board = await browser.newPage({ viewport: { width: phone ? 1720 : 2200, height: 900 } });
writeFileSync(`${dir}board.html`, `<body style="margin:0;display:flex;flex-wrap:wrap;gap:16px;padding:16px;background:#8892a0;font:13px system-ui">${shots.map((f) => `<figure style="margin:0;width:${phone ? 320 : 420}px"><img src="${f}" style="width:100%;display:block;border-radius:10px"><figcaption style="color:#fff;padding-top:6px">${f}</figcaption></figure>`).join('')}</body>`);
await board.goto(`file://${dir}board.html`); await board.waitForTimeout(500);
await board.screenshot({ path: `${dir}board-${tag}.png`, fullPage: true });
console.log(errs.length ? `errors:\n${errs.join('\n')}` : 'no errors logged');
await browser.close();
process.exit(errs.length ? 1 : 0);
