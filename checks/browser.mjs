// SHARED BROWSER SETUP for Fetch's Playwright checks (checks/look.mjs, checks/writes.mjs).
// One place for opening the stand-in page with a paused Berlin clock, expanding Work groups, and common selectors.
import { installClock, pass, until } from './settle.mjs';

export const DEFAULT_TIME = '2026-12-04T09:40:00+01:00';
export const here = (p) => new URL(p, import.meta.url).pathname;

export function contextOptions({ width = 1440, dark = false, touch = false, mobile = false, dpr = 1, clipboard = true } = {}) {
  return {
    viewport: { width, height: width < 700 ? 844 : 900 },
    colorScheme: dark ? 'dark' : 'light',
    timezoneId: 'Europe/Berlin',
    locale: 'en-GB',
    ...(dpr !== 1 ? { deviceScaleFactor: dpr } : {}),
    ...(touch ? { hasTouch: true } : {}),
    ...(mobile ? { isMobile: true } : {}),
    ...(clipboard ? { permissions: ['clipboard-read', 'clipboard-write'] } : {}),
  };
}

/** Opens a fresh browser context and page on the stand-in (or `--file`), with Playwright's clock paused. */
export async function openStandIn(browser, {
  file = '../dist/fetch-stand-in.html',
  query = '',
  width = 1440,
  dark = false,
  touch = false,
  mobile = false,
  dpr = 1,
  clipboard = true,
  time = DEFAULT_TIME,
  poll = false,
  seed = null,
  dbDelay = 0,
  init = null,
  listen = null,
  tag = '',
  ready = '#today-data',
  readyState = 'attached',
  trackAdopts = false,
} = {}) {
  const ctx = await browser.newContext(contextOptions({ width, dark, touch, mobile, dpr, clipboard }));
  const page = await ctx.newPage();
  const pageErrs = listen ? listen(page, tag) : [];
  await installClock(page, time ? { time: time instanceof Date ? time : new Date(time) } : {}, { poll });
  if (seed || dbDelay) {
    await page.addInitScript(([d, s]) => {
      if (d) window.__dbGetDelay = d;
      if (s) window.__dbSeed = { 'data/users/u-stand-in/today': s };
    }, [dbDelay, seed]);
  }
  // Every page of one browser shares its clipboard, and cases run side by side: a page reads back what it copied itself.
  if (clipboard) {
    await page.addInitScript(() => {
      const c = navigator.clipboard; if (!c) return;
      const write = c.writeText.bind(c); let own = '';
      c.writeText = async (text) => { await write(text); own = text; };
      c.readText = async () => own;
    });
  }
  if (init) await page.addInitScript(init);
  await page.goto(`file://${here(file)}${query}`);
  if (ready) await until(page, ready, { state: readyState });
  if (trackAdopts) {
    await page.evaluate(() => { window.__adopts = 0; window.addEventListener('fetch:adopted', () => { window.__adopts++; }); });
  }
  return { ctx, page, pageErrs, close: () => ctx.close() };
}

export const dataOf = (q) => q.evaluate(() => JSON.parse(document.getElementById('today-data').textContent));

/** Switch to Work and expand every folded group. */
export async function work(q) {
  await q.locator('.nav-i[data-arg=work]').click(); await pass(q, 150);
  const closed = q.locator('.bands > .band .bh-fold[aria-expanded=false]');
  while (await closed.count()) { await closed.first().click(); await pass(q, 80); }
}

/** Switch to Work leaving its folds as they opened. */
export async function work0(q) {
  await q.locator('.nav-i[data-arg=work]').click(); await pass(q, 150);
}

/** Open a to-do row by its id in Work. */
export async function rowIn(q, id) {
  await work(q); await pass(q, 120);
  await q.evaluate((i) => document.querySelector(`.row-t[data-id="${CSS.escape(i)}"]`)?.click(), id);
  await pass(q, 200);
}

/** Plan the open to-do onto the third working day in the planner dialog. */
export async function planThirdDay(q) {
  await q.locator('#card [data-do=plan]').click();
  await q.locator('.planner [name=day]').nth(2).click();
  await q.locator('.planner [data-confirm]').click();
}
