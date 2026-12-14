// QUICK CAPTURE. The live page over the stand-in for Notion (host/stand-in.mjs): a to-do added in one line, from the N
// key, the rail's Add a to-do, the command bar and the phone's tray, checked for what it shows, the one row it sends to
// Notion, and a save Notion refuses. Screenshots of the dialog go to shots/capture/ (git-ignored).
//   node build/page.mjs --stub && node checks/capture.mjs
// Each line printed is one check: "ok" or "FAIL"; the command fails on any FAIL or any error the page logs. (The
// parsing of days is checked in test/capture.test.mjs, the save path's failures in test/save-checks.mjs.)
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const here = (p) => new URL(p, import.meta.url).pathname;
mkdirSync(here('../shots/capture'), { recursive: true });
const browser = await chromium.launch();
const errs = [];
let fails = 0;
const say = (m, c, more = '') => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', m, !c && more ? more : ''); };
const tick = async (q, ms) => { for (let i = 0; i < ms / 1000; i++) { await q.clock.fastForward(1000); await q.waitForTimeout(25); } };
/** A page of its own over a fresh stand-in, read, on a screen of the size given, in the theme given. */
async function fresh({ viewport = { width: 1440, height: 900 }, theme = 'light', touch = false } = {}) {
  const c = await browser.newContext({ viewport, timezoneId: 'Europe/Berlin', locale: 'en-GB', hasTouch: touch, isMobile: touch, colorScheme: theme });
  const q = await c.newPage(); q.on('pageerror', (e) => errs.push(e.message)); q.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await q.addInitScript((t) => { window.__dbSeed = { 'data/users/u-stand-in/today': { theme: t, since: '2026-12-01T00:00:00Z' } }; }, theme);
  // Friday 4 December, 09:40 in Berlin
  await q.clock.install({ time: new Date('2026-12-04T09:40:00+01:00') }); await q.goto(`file://${here('../dist/fetch-stand-in.html')}`);
  for (let i = 0; i < 30 && !(await q.$('#today-data')); i++) await tick(q, 1000);
  await q.waitForTimeout(300);
  return { q, c };
}
const data = (q) => q.evaluate(() => JSON.parse(document.getElementById('today-data').textContent));
const itemsNamed = async (q, t) => (await data(q)).items.filter((x) => x.title === t);
/** The ids of the rows the page shows with that title, and whether each says it is being added. */
const rowsNamed = (q, t) => q.evaluate((t) => [...document.querySelectorAll('.row')].filter((r) => r.querySelector('.row-t')?.textContent.includes(t)).map((r) => ({ id: r.querySelector('.row-t').dataset.id, adding: /Adding to Notion/.test(r.textContent) })), t);
const creates = (q, from) => q.evaluate((n) => window.__notionCalls.slice(n).filter((c) => c.tool === 'notion-create-pages' && c.input.parent.data_source_id === JSON.parse(document.getElementById('today-config').textContent).notion.todosDsId.replace(/^collection:\/\//, '')), from);
const mark = (q) => q.evaluate(() => window.__notionCalls.length);
const rowsKeyed = (q) => q.evaluate(() => Object.values(window.__notionRows).flat().filter((r) => /^fetch:/.test(r['External key'] || '')).map((r) => ({ title: r.Title, key: r['External key'] })));
const toasts = (q) => q.evaluate(() => [...document.querySelectorAll('ui-toast')].map((t) => t.textContent.replace(/\s+/g, ' ').trim()));
const open = (q) => q.evaluate(() => !!document.getElementById('capture')?.open);
const says = (q) => q.locator('#capture-says').textContent();
const shot = (q, name) => q.screenshot({ path: here(`../shots/capture/${name}.png`) });
/** Waits (moving the page's clock) until `test` holds, for at most `ms`. */
async function until(q, test, ms = 120e3) { for (let i = 0; i < ms / 1000; i++) { if (await test()) return true; await tick(q, 1000); } return test(); }

/* the desktop: the N key, the live reading, what one Add sends */
{
  const { q, c } = await fresh();
  const T = 'Send the invented deck to Juno';
  await q.keyboard.press('n'); await q.waitForTimeout(200);
  say('N opens Add a to-do, its line in focus', (await open(q)) && (await q.evaluate(() => document.activeElement?.id)) === 'capture-input');
  say('… which says what it reads before anything is typed', /by Friday|tomorrow/i.test(await says(q)));
  await q.keyboard.type(`${T} by Friday`); await q.waitForTimeout(150);
  const s = await says(q);
  say('as it is typed, it says the title and the day it read: "by Friday" is the Due day, next Friday', s.includes(`“${T}”`) && /Due Fri 11 Dec/.test(s), s);
  await shot(q, 'desktop-light');
  await q.keyboard.press('Control+a'); await q.keyboard.type('Plan the offsite tomorrow by Fri'); await q.waitForTimeout(150);
  say('… a bare day at the end is the Do on day, beside a Due day', /Due Fri 11 Dec · Do on tomorrow/.test(await says(q)), await says(q));
  await q.keyboard.press('Control+a'); await q.keyboard.type('by Friday'); await q.waitForTimeout(150);
  say('… a line with only a day has no title: Add is off and the line says so', (await q.locator('#capture-add').isDisabled()) && /Add what to do/.test(await says(q)) && (await q.locator('#capture-says[data-bad]').count()) === 1);
  await q.keyboard.press('Enter'); await q.waitForTimeout(150);
  say('… and Enter on it adds nothing', (await open(q)) && (await creates(q, 0)).length === 0);
  await q.keyboard.press('Control+a'); await q.keyboard.type(`${T} by Friday`);
  const from = await mark(q);
  await q.evaluate(() => { window.__notionDelay = { 'notion-create-pages': 4000 }; });
  await q.keyboard.press('Enter'); await q.waitForTimeout(400);
  const card = await q.locator('#card-title').textContent().catch(() => '');
  const [made] = await rowsNamed(q, T);
  say('Enter adds it: the dialog closes and the to-do is on the page at once, opened beside the list, marked as being added', !(await open(q)) && card.includes(T) && !!made?.adding, JSON.stringify({ card, rows: await rowsNamed(q, T) }));
  await q.screenshot({ path: here('../shots/capture/desktop-adding-light.png') });
  say('… and the page says it is adding it, not that it is saved', (await toasts(q)).some((t) => t.includes(`Adding “${T}” to Notion`)) && !(await toasts(q)).some((t) => /Saved to Notion/.test(t)));
  await q.locator('.row', { hasText: T }).locator('[data-do="done"]').first().click().catch(() => {}); await q.waitForTimeout(200);
  say('… while it is being added, ticking it changes nothing yet and says why', (await toasts(q)).some((t) => /Still adding this to Notion/.test(t)), (await toasts(q)).join(' | '));
  await tick(q, 5000); await q.evaluate(() => { window.__notionDelay = {}; });
  const sent = await creates(q, from), p = sent[0]?.input.pages[0].properties || {};
  let locks = []; try { locks = JSON.parse(p['Person-locked fields']); } catch {}
  say('one row is created in To-dos, with the title as typed and its Due day as a date', sent.length === 1 && p.Title === T && p['date:Due:start'] === '2026-12-11' && p['date:Due:is_datetime'] === 0 && !('date:Do on:start' in p), JSON.stringify(p));
  say('… Status Not started, Origin Self-started, Source Manual, Side Work, the Due day locked', p.Status === 'Not started' && p.Origin === 'Self-started' && p.Source === 'Manual' && p.Side === 'Work' && locks.includes('Due') && !locks.includes('Do on'));
  say('… Created at and Last updated now, as full date-times, and an External key fetch:<id>', /^2026-12-04T/.test(p['date:Created at:start']) && p['date:Created at:is_datetime'] === 1 && p['date:Last updated:start'] === p['date:Created at:start'] && /^fetch:[0-9a-z-]{8,}$/.test(p['External key'] || ''), JSON.stringify(p));
  const saved = await until(q, async () => (await toasts(q)).some((t) => t.includes('Saved to Notion')), 30e3);
  const now = await rowsNamed(q, T);
  say('once Notion holds it, the page says Saved and the to-do takes its Notion id', saved && now.length === 1 && !now[0].adding && now[0].id !== made?.id, JSON.stringify({ saved, now, was: made?.id }));
  await tick(q, 70e3); await q.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await tick(q, 10e3);
  say('… and after Notion\'s own list takes it in (a minute on), it is there once, never twice', (await itemsNamed(q, T)).length === 1 && (await creates(q, from)).length === 1 && (await rowsKeyed(q)).filter((r) => r.title === T).length === 1);
  /* the rail's button, the command bar, Escape */
  await q.locator('.nav-i.add-f').click(); await q.waitForTimeout(200);
  say('the rail\'s Add a to-do opens it too, its line empty', (await open(q)) && (await q.locator('#capture-input').inputValue()) === '');
  await q.keyboard.press('Escape'); await q.waitForTimeout(200);
  say('… Escape closes it, adding nothing', !(await open(q)) && (await creates(q, from)).length === 1);
  await q.keyboard.press('Control+k'); await q.waitForTimeout(250);
  await q.keyboard.type('add a to'); await q.waitForTimeout(200); await q.keyboard.press('Enter'); await q.waitForTimeout(300);
  say('the command bar has Add a to-do, which opens it', await open(q));
  await q.keyboard.press('Escape'); await q.waitForTimeout(200);
  await c.close();
}
/* a save Notion refuses: not shown as saved, then Retry adds it once */
{
  const { q, c } = await fresh();
  const T = 'Book the invented venue';
  await q.evaluate(() => { window.__notionFail = { tool: 'notion-create-pages', code: 'upstream_error' }; });
  const from = await mark(q);
  await q.keyboard.press('n'); await q.waitForTimeout(150);
  await q.keyboard.type(`${T} on Mon`); await q.keyboard.press('Enter');
  const told = await until(q, async () => (await toasts(q)).some((t) => t.includes(`“${T}” is not in Notion`)), 150e3);
  say('a create Notion refuses: the page says it is checking, then (Notion holding no row with its key) that the to-do is not in Notion, with Retry; never Saved', told && !(await toasts(q)).some((t) => /Saved to Notion/.test(t)) && (await q.locator('ui-toast button', { hasText: 'Retry' }).count()) >= 1, (await toasts(q)).join(' | '));
  await tick(q, 8000);
  await q.screenshot({ path: here('../shots/capture/desktop-refused-light.png') });
  say('… and, once it has read Notion again, does not show it as a to-do Notion holds', (await rowsNamed(q, T)).length === 0 && (await rowsKeyed(q)).length === 0, JSON.stringify(await rowsNamed(q, T)));
  await q.locator('ui-toast button', { hasText: 'Retry' }).last().click();
  const saved = await until(q, async () => (await toasts(q)).some((t) => t.includes('Saved to Notion')), 120e3);
  const sent = await creates(q, from), p = sent.at(-1)?.input.pages[0].properties || {};
  say('Retry adds it: Saved, one row in Notion with its Do on day (Monday)', saved && (await rowsKeyed(q)).filter((r) => r.title === T).length === 1 && p['date:Do on:start'] === '2026-12-07' && !('date:Due:start' in p), JSON.stringify({ saved, p }));
  await tick(q, 8000);
  say('… and, read again, in what the page reads once', (await itemsNamed(q, T)).length === 1, JSON.stringify(await itemsNamed(q, T)));
  await c.close();
}
/* the phone (390 and 320 wide), light and dark, and the desktop in dark: the tray's button and the dialog */
for (const [width, theme] of [[390, 'light'], [390, 'dark'], [320, 'light']]) {
  const { q, c } = await fresh({ viewport: { width, height: 844 }, theme, touch: true });
  await q.screenshot({ path: here(`../shots/capture/phone-tray-${theme}-${width}.png`) });
  const add = q.locator('.tray-add');
  const box = await add.boundingBox(), narrow = width < 336;
  if (narrow) say(`phone ${width} ${theme}: no room for the + circle beside the tray (Add a to-do is in Search's command bar)`, !box);
  else say(`phone ${width} ${theme}: the tray has Add a to-do, in view, a tap high`, !!box && box.x >= 0 && box.x + box.width <= width && box.height >= 40, JSON.stringify(box));
  const clipped = [];
  for (const tab of await q.locator('.tray .views .nav-i').all()) {
    await tab.tap(); await q.waitForTimeout(400);
    const c = await q.evaluate((narrow) => { const l = document.querySelector('.tray .nav-i[aria-current] .nav-l'); return l && (narrow ? l.matches('.k-sr') : !l.matches('.k-sr')) && l.scrollWidth > l.clientWidth + 1 ? l.textContent : null; }, narrow);
    if (c) clipped.push(c);
  }
  await q.screenshot({ path: here(`../shots/capture/phone-tray-last-${theme}-${width}.png`) });
  say(narrow ? '… and the view in use keeps its whole name' : `… and beside it the view in use keeps its whole name, or, with no room for it, its icon alone`, !clipped.length, clipped.join(', '));
  await q.locator('.tray .views .nav-i').first().tap(); await q.waitForTimeout(400);
  if (narrow) { await q.locator('.tray-search').tap(); await q.waitForTimeout(300); await q.keyboard.type('add a to'); await q.waitForTimeout(200); await q.keyboard.press('Enter'); await q.waitForTimeout(400); }
  else { await add.tap(); await q.waitForTimeout(250); }
  await q.locator('#capture-input').fill('Water the invented plants tomorrow'); await q.waitForTimeout(150);
  const d = await q.locator('ui-dialog-content.capture').boundingBox();
  say(`… ${narrow ? 'Search\'s Add a to-do' : 'it'} opens the dialog, inside the screen, reading the day`, (await open(q)) && !!d && d.x >= 0 && d.x + d.width <= width + 0.5 && /Do on tomorrow/.test(await says(q)), JSON.stringify(d));
  await shot(q, `phone-${theme}-${width}`);
  await c.close();
}
{
  const { q, c } = await fresh({ theme: 'dark' });
  await q.keyboard.press('n'); await q.keyboard.type('Send the invented deck by Friday'); await q.waitForTimeout(200);
  say('desktop dark: the dialog opens in the dark theme', (await open(q)) && (await q.evaluate(() => document.documentElement.dataset.theme)) === 'dark');
  await shot(q, 'desktop-dark');
  await c.close();
}
console.log(errs.length ? `ERRORS\n${[...new Set(errs)].join('\n')}` : 'no errors logged');
await browser.close();
process.exit(fails || errs.length ? 1 : 0);
