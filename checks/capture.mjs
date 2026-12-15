// ADDING A TO-DO IN QUICK ACTION. The live page over the stand-in for Notion (host/stand-in.mjs): a to-do added in one
// line in Quick action (⌘K), opened from the N key, the sidebar's Quick action and the phone's +, checked for what its
// add row says, where it stands in the list, the one row it sends to Notion, and a save Notion refuses. Screenshots go to
// shots/capture/ (git-ignored).
//   node build/page.mjs --stub && node checks/capture.mjs
// Each line printed is one check: "ok" or "FAIL"; the command fails on any FAIL or any error the page logs. (The
// parsing of days is checked in test/capture.test.mjs, the save path's failures in test/save-checks.mjs.)
// Each case is a `check(name, async () => { ... })` block on a page of its own: the cases run side by side and each
// one's lines print together (checks/cases.mjs). The page's clock is Playwright's, paused, and moved on by the check
// (`pass` in checks/settle.mjs), never by real time.
import { chromium } from '@playwright/test';
import { cases, isQuiet } from './cases.mjs';
import { installClock, pass } from './settle.mjs';
import { mkdirSync } from 'node:fs';
const here = (p) => new URL(p, import.meta.url).pathname;
mkdirSync(here('../shots/capture'), { recursive: true });
const browser = await chromium.launch();
const quiet = isQuiet();
const { say, check, run, fails, oks, listen, errors } = cases({ quiet, rerunBase: 'node checks/capture.mjs', failShotDir: here('../shots/fail') }); // each case's lines print together (cases.mjs)
const tick = async (q, ms) => { for (let i = 0; i < ms / 1000; i++) await pass(q, 1000); };
/** A page of its own over a fresh stand-in, read, on a screen of the size given, in the theme given. */
async function fresh({ viewport = { width: 1440, height: 900 }, theme = 'light', touch = false } = {}) {
  const c = await browser.newContext({ viewport, timezoneId: 'Europe/Berlin', locale: 'en-GB', hasTouch: touch, isMobile: touch, colorScheme: theme });
  const q = await c.newPage(); listen(q);
  await q.addInitScript((t) => { window.__dbSeed = { 'data/users/u-stand-in/today': { theme: t, since: '2026-12-01T00:00:00Z' } }; }, theme);
  // Friday 4 December, 09:40 in Berlin
  await installClock(q, { time: new Date('2026-12-04T09:40:00+01:00') }); await q.goto(`file://${here('../dist/fetch-stand-in.html')}`);
  for (let i = 0; i < 30 && !(await q.$('#today-data')); i++) await tick(q, 1000);
  await pass(q, 300);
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
const open = (q) => q.evaluate(() => !!document.getElementById('cmdk')?.open);
/** The command list as drawn: each row's value, text, hint, and whether it is off or highlighted. */
const list = (q) => q.evaluate(() => [...document.querySelectorAll('#command ui-command-item')].map((r) => ({ value: r.getAttribute('value'), text: r.querySelector('ui-command-item-text')?.textContent.trim(), hint: r.querySelector('.cmd-hint')?.textContent || '', off: r.hasAttribute('disabled') || r.getAttribute('aria-disabled') === 'true', lit: r.hasAttribute('data-highlighted') || r.getAttribute('aria-selected') === 'true' })));
const addOf = async (q) => (await list(q)).find((r) => r.value?.startsWith('add:'));
/** Escape until Quick action is put away: the first Escape empties a line with words in it (UI SDK's command). */
const shut = async (q) => { for (let i = 0; i < 3 && (await open(q)); i++) { await q.keyboard.press('Escape'); await pass(q, 200); } };
const typeIn = async (q, words) => { await q.locator('#cmdk-input').fill(words); await pass(q, 200); };
const shot = (q, name) => q.screenshot({ path: here(`../shots/capture/${name}.png`) });
/** Waits (moving the page's clock) until `test` holds, for at most `ms`. */
async function until(q, test, ms = 120e3) { for (let i = 0; i < ms / 1000; i++) { if (await test()) return true; await tick(q, 1000); } return test(); }

/* the desktop: the N key, the add row as it is typed, what one Enter sends */
check('the desktop: the N key, the add row as it is typed, what one Enter sends', async () => {
  const { q, c } = await fresh();
  const T = 'Send the invented deck to Juno';
  await q.keyboard.press('n'); await pass(q, 250);
  let rows = await list(q);
  say('N opens Quick action, its line empty and in focus', (await open(q)) && (await q.evaluate(() => document.activeElement?.id)) === 'cmdk-input' && (await q.locator('#cmdk-input').inputValue()) === '');
  say('… with the add hint first and highlighted, before anything is typed', rows[0]?.value === 'add:' && rows[0].lit && !rows.some((r) => r.lit && r !== rows[0]) && /Type a to-do to add it/.test(rows[0].text) && /Send the deck by Friday/.test(rows[0].hint), JSON.stringify(rows.filter((r) => r.lit)));
  const heading = await q.locator('#view h1, .vh h1').first().textContent().catch(() => '');
  await q.keyboard.press('Enter'); await pass(q, 250);
  say('… Enter on the empty line opens nothing: Quick action stays open on its hint', (await open(q)) && (await list(q))[0]?.lit && (await q.evaluate(() => document.activeElement?.id)) === 'cmdk-input' && (await q.locator('#view h1, .vh h1').first().textContent().catch(() => '')) === heading && (await creates(q, 0)).length === 0);
  await q.keyboard.type(`${T} by Friday`); await pass(q, 200);
  rows = await list(q);
  const go = () => q.locator('#command .cmd-go').textContent();
  say('as it is typed, the first row adds it: its title, and "by Friday" said back as the Due day, next Friday', rows[0]?.value?.startsWith('add:') && rows[0].text === `Add to-do: ${T}` && rows[0].hint === 'due Fri 11 Dec' && rows[0].lit && !rows[0].off, JSON.stringify(rows[0]));
  say('… and the footer says Enter adds it', (await go()) === 'add', await go());
  await shot(q, 'desktop-light');
  await typeIn(q, 'Plan the offsite tomorrow by Fri');
  say('… a bare day at the end is the Do on day, beside a Due day', (await addOf(q))?.hint === 'due Fri 11 Dec · do on tomorrow', JSON.stringify(await addOf(q)));
  await typeIn(q, 'by Friday');
  let add = await addOf(q);
  say('… a line with only a day has no title: its add row is off and says what is missing', !!add?.off && /add what to do, too/.test(add.hint), JSON.stringify(add));
  await q.keyboard.press('Enter'); await pass(q, 300);
  say('… and Enter adds nothing', (await creates(q, 0)).length === 0);
  await shut(q);
  if (await q.locator('#card-title').count()) { await q.keyboard.press('Escape'); await pass(q, 200); }
  await q.keyboard.press('n'); await pass(q, 200); await q.keyboard.type(`${T} by Friday`); await pass(q, 200);
  const from = await mark(q);
  await q.evaluate(() => { window.__notionDelay = { 'notion-create-pages': 4000 }; });
  await q.keyboard.press('Enter'); await pass(q, 400);
  const card = await q.locator('#card-title').textContent().catch(() => '');
  const [made] = await rowsNamed(q, T);
  say('Enter adds it: Quick action closes and the to-do is on the page at once, opened beside the list, marked as being added', !(await open(q)) && card.includes(T) && !!made?.adding, JSON.stringify({ card, rows: await rowsNamed(q, T) }));
  await q.screenshot({ path: here('../shots/capture/desktop-adding-light.png') });
  say('… and the page says it is adding it, not that it is saved', (await toasts(q)).some((t) => t.includes(`Adding “${T}” to Notion`)) && !(await toasts(q)).some((t) => /Saved to Notion/.test(t)));
  await q.locator('.row', { hasText: T }).locator('[data-do="done"]').first().click().catch(() => {}); await pass(q, 200);
  say('… while it is being added, ticking it changes nothing yet and says why', (await toasts(q)).some((t) => /Still adding this to Notion/.test(t)), (await toasts(q)).join(' | '));
  await tick(q, 5000); await q.evaluate(() => { window.__notionDelay = {}; });
  const sent = await creates(q, from), p = sent[0]?.input.pages[0].properties || {};
  let locks = []; try { locks = JSON.parse(p['Person-locked fields']); } catch {}
  say('one row is created in To-dos, with the title as typed and its Due day as a date', sent.length === 1 && p.Title === T && p['date:Due:start'] === '2026-12-11' && p['date:Due:is_datetime'] === 0 && !('date:Do on:start' in p), JSON.stringify(p));
  say('… Status Not started, Origin Self-started, Source Manual, Side Work, the Due day locked', p.Status === 'Not started' && p.Origin === 'Self-started' && p.Source === 'Manual' && p.Side === 'Work' && locks.includes('Due') && !locks.includes('Do on'));
  say('… Created at and Last updated now, as full date-times, and an External key fetch:<id>', /^2026-12-04T/.test(p['date:Created at:start']) && p['date:Created at:is_datetime'] === 1 && p['date:Last updated:start'] === p['date:Created at:start'] && /^fetch:[0-9a-z-]{8,}$/.test(p['External key'] || ''), JSON.stringify(p));
  const saved = await until(q, async () => (await toasts(q)).some((t) => t.includes('Saved to Notion')), 30e3);
  say('… opened, it says the person added it, and that the next run fills in the rest', /You\s*added this/.test(await q.locator('#card .feed').innerText()) && /Fetch fills in the rest on its next run/.test(await q.locator('#card .feed').innerText()));
  const now = await rowsNamed(q, T);
  say('once Notion holds it, the page says Saved and the to-do takes its Notion id', saved && now.length === 1 && !now[0].adding && now[0].id !== made?.id, JSON.stringify({ saved, now, was: made?.id }));
  await tick(q, 70e3); await q.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await tick(q, 10e3);
  say('… and after Notion\'s own list takes it in (a minute on), it is there once, never twice', (await itemsNamed(q, T)).length === 1 && (await creates(q, from)).length === 1 && (await rowsKeyed(q)).filter((r) => r.title === T).length === 1);
  /* the sidebar's Quick action, ⌘K, where the add row stands, Escape */
  await q.keyboard.press('Escape'); await pass(q, 200);
  const side = q.locator('.side .nav-i[data-do="search"]');
  say('the sidebar names it Quick action, with ⌘K, under Add a to-do with its N', (await side.locator('.nav-l').textContent()) === 'Quick action' && (await side.getAttribute('aria-label')) === 'Quick action, Command K' && (await q.locator('.side [data-do="capture"]').getAttribute('aria-label')) === 'Add a to-do, N');
  await side.click(); await pass(q, 250);
  const ph = await q.locator('#cmdk-input').getAttribute('placeholder');
  say('… it opens Quick action, its line saying it finds and adds, and no add row until something is typed', (await open(q)) && /type one to add/.test(ph) && !(await addOf(q)) && (await q.evaluate(() => document.querySelector('#cmdk ui-dialog-title').textContent)) === 'Quick action', ph);
  await typeIn(q, 'chart colours');
  rows = await list(q);
  say('a line that names a to-do finds it first; its add row comes last, one up arrow from the top', rows[0]?.value?.startsWith('open:') && rows.at(-1)?.value?.startsWith('add:') && rows.at(-1).text === 'Add to-do: chart colours', JSON.stringify(rows.map((r) => r.value)));
  say('… the footer says Enter opens it', (await go()) === 'open', await go());
  await q.keyboard.press('ArrowUp'); await pass(q, 150);
  say('… and the up arrow from the first result reaches it, the footer now saying Enter adds', !!(await addOf(q))?.lit && (await go()) === 'add', await go());
  await typeIn(q, 'Call the invented plumber on Mon');
  rows = await list(q);
  say('a line nothing matches well puts its add row first, ready for Enter', rows[0]?.value?.startsWith('add:') && rows[0].lit && rows[0].text === 'Add to-do: Call the invented plumber' && rows[0].hint === 'do on Mon 7 Dec', JSON.stringify(rows[0]));
  await shot(q, 'desktop-cmdk-add-light');
  await q.keyboard.press('Escape'); await pass(q, 200);
  say('… Escape empties its line first, and its hint goes with the words', (await open(q)) && (await q.locator('#cmdk-input').inputValue()) === '' && !(await addOf(q)));
  await q.keyboard.press('Escape'); await pass(q, 200);
  say('… a second Escape closes it, adding nothing', !(await open(q)) && (await creates(q, from)).length === 1);
  await q.keyboard.press('Control+k'); await pass(q, 250); await q.keyboard.type('Water the invented plants tomorrow'); await pass(q, 200);
  const from2 = await mark(q);
  await q.keyboard.press('Enter');
  const saved2 = await until(q, async () => (await toasts(q)).some((t) => t.includes('Saved to Notion')), 30e3);
  const p2 = (await creates(q, from2))[0]?.input.pages[0].properties || {};
  say('⌘K adds the same way: one row, its Do on day, Saved once Notion holds it', saved2 && (await creates(q, from2)).length === 1 && p2.Title === 'Water the invented plants' && p2['date:Do on:start'] === '2026-12-05', JSON.stringify({ saved2, p2, t: await toasts(q) }));
  await q.keyboard.press('Escape'); await pass(q, 200);
  await q.keyboard.press('?'); await pass(q, 250);
  const key = (await q.locator('#keys').textContent()).replace(/\s+/g, ' ');
  say('the key names ⌘K Quick action and N Add a to-do (in Quick action)', /⌘K\s*Quick action/.test(key) && /N\s*Add a to-do \(in Quick action\)/.test(key), key);
  await c.close();
});
/* a save Notion refuses: not shown as saved, then Retry adds it once */
check('a save Notion refuses: not shown as saved, then Retry adds it once', async () => {
  const { q, c } = await fresh();
  const T = 'Book the invented venue';
  await q.evaluate(() => { window.__notionFail = { tool: 'notion-create-pages', code: 'tool_error' }; });
  const from = await mark(q);
  await q.keyboard.press('n'); await pass(q, 150);
  await q.keyboard.type(`${T} on Mon`); await pass(q, 150); await q.keyboard.press('Enter');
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
});
/* a save Notion never answers: the person is told it may still arrive, and decides */
check('a save Notion never answers: it may still arrive, so the page asks before it adds it again', async () => {
  const { q, c } = await fresh();
  const T = 'Thank the invented printer', from = await mark(q);
  await q.evaluate(() => { window.__notionDelay = { 'notion-create-pages': 864e5 }; });
  await q.keyboard.press('n'); await pass(q, 150); await q.keyboard.type(T); await pass(q, 150); await q.keyboard.press('Enter');
  await tick(q, 150e3);
  say('two and a half minutes on, it is still looking: no Retry that could add it twice, and not Saved', (await toasts(q)).some((t) => /Checking whether Notion took it/.test(t)) && (await q.locator('ui-toast button', { hasText: /Retry|Add again/ }).count()) === 0 && (await creates(q, from)).length === 1, (await toasts(q)).join(' | '));
  const asked = await until(q, async () => (await q.locator('ui-toast button', { hasText: 'Add again' }).count()) === 1, 120e3);
  say('… then it says the to-do may still arrive and could be there twice, with Add again', asked && (await toasts(q)).some((t) => t.includes(`“${T}”`) && /may still arrive/.test(t) && /twice/.test(t)), (await toasts(q)).join(' | '));
  await q.screenshot({ path: here('../shots/capture/desktop-unanswered-light.png') });
  await q.evaluate(() => { window.__notionDelay = {}; });
  await q.locator('ui-toast button', { hasText: 'Add again' }).click();
  const saved = await until(q, async () => (await toasts(q)).some((t) => t.includes('Saved to Notion')), 30e3);
  say('Add again adds it: Saved, one row in Notion', saved && (await creates(q, from)).length === 2 && (await rowsKeyed(q)).filter((r) => r.title === T).length === 1);
  await c.close();
});
/* from every view: the to-do opens where design.md says (Plan ahead in place, anywhere else in Work) */
for (const phone of [false, true]) check(`added from a view that is not Work, ${phone ? 'phone' : 'desktop'}: the to-do opens`, async () => {
  const { q, c } = await fresh(phone ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const at = () => q.evaluate(() => ({ view: document.getElementById('view').dataset.view, card: document.getElementById('card-title')?.textContent || null, sheet: !!document.querySelector('#view article.panel[aria-modal]') }));
  const to = async (value) => { await q.keyboard.press('Control+k'); await pass(q, 250); await q.locator(`#command ui-command-item[value="${value}"]`).click(); await pass(q, 800); };
  let n = 0;
  for (const [name, go, view] of [
    ['Track progress', () => to('view:progress'), 'work'],
    ['Plan ahead', () => to('view:calendar'), 'calendar'],
    ['an earlier week of Plan ahead', async () => { await to('view:calendar'); await q.locator('[data-do="page"][data-arg="-1"]').first().click(); await pass(q, 400); }, 'work'],
  ]) {
    const T = `Book the invented venue ${++n}`;
    await go();
    const was = await q.evaluate(() => document.querySelector('#view h1')?.textContent);
    if (phone) await q.locator('.tray-add').tap(); else await q.keyboard.press('n');
    await pass(q, 400); await typeIn(q, `${T} due on Friday`);
    if (n === 1) say(`${phone ? 'phone' : 'desktop'}: “due on Friday” is said back as the Due day`, (await addOf(q))?.hint === 'due Fri 11 Dec', JSON.stringify(await addOf(q)));
    await q.locator('#command ui-command-item[value^="add:"]').click(); await pass(q, 900);
    const now = await at();
    say(`${phone ? 'phone' : 'desktop'}, from ${name}: the to-do opens ${view === 'work' ? 'in Work' : 'in Plan ahead'}${phone ? ', in its sheet' : ''}`, now.view === view && now.card === T && now.sheet === phone, JSON.stringify({ was, ...now }));
    if (n === 1) await shot(q, `from-settings-${phone ? 'phone' : 'desktop'}`);
    await tick(q, 4000);
    if (phone) { await q.locator('#card [data-do="close"], #view .scrim').first().click({ position: { x: 8, y: 8 } }).catch(() => {}); await pass(q, 600); }
  }
  await c.close();
});
/* the phone (390 and 320 wide), light and dark, and the desktop in dark: the tray's + and Quick action */
for (const [width, theme] of [[390, 'light'], [390, 'dark'], [320, 'light']]) check(`the phone, ${width} wide, ${theme}: the tray's + and Quick action`, async () => {
  const { q, c } = await fresh({ viewport: { width, height: 844 }, theme, touch: true });
  await q.screenshot({ path: here(`../shots/capture/phone-tray-${theme}-${width}.png`) });
  const add = q.locator('.tray-add');
  const box = await add.boundingBox();
  say(`phone ${width} ${theme}: the tray has Quick action at its start and Add a to-do at its end, in view, a tap high`, !!box && (await q.locator('.tray-search').boundingBox()).x < (await q.locator('.tray .views').boundingBox()).x && box.x >= 0 && box.x + box.width <= width && box.height >= 40 && (await q.locator('.tray-search').getAttribute('aria-label')) === 'Quick action', JSON.stringify(box));
  const clipped = [];
  for (const tab of await q.locator('.tray .views .nav-i').all()) {
    await tab.tap(); await pass(q, 400);
    const c = await q.evaluate(() => { const l = document.querySelector('.tray .nav-i[aria-current] .nav-l'); return l && !l.matches('.k-sr') && l.scrollWidth > l.clientWidth + 1 ? l.textContent : null; });
    if (c) clipped.push(c);
  }
  await q.screenshot({ path: here(`../shots/capture/phone-tray-last-${theme}-${width}.png`) });
  say(`… and between them the view in use keeps its whole name, or, with no room for it, its icon alone`, !clipped.length, clipped.join(', '));
  await q.locator('.tray .views .nav-i').first().tap(); await pass(q, 400);
  await add.tap(); await pass(q, 400);
  const first = (await list(q))[0];
  say('… the + opens Quick action ready to add, the add hint first', (await open(q)) && first?.value === 'add:', JSON.stringify(first));
  const fits = await q.evaluate(() => { const i = document.getElementById('cmdk-input'); return i.scrollWidth <= i.clientWidth + 1 && document.querySelector('#cmdk .k-command-field').scrollWidth <= document.querySelector('#cmdk .k-command-field').clientWidth + 1; });
  await q.locator('#cmdk-input').fill('Water the invented plants tomorrow'); await pass(q, 250);
  const a = (await list(q))[0], d = await q.locator('#cmdk .k-dialog').boundingBox();
  const inside = await q.evaluate(() => { const r = document.querySelector('#command ui-command-item').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 0.5; });
  say(`… it offers the line as a to-do first, its day read, inside the screen, its line not overflowing`, (await open(q)) && !!d && d.x >= 0 && d.x + d.width <= width + 0.5 && a?.value?.startsWith('add:') && a.hint === 'do on tomorrow' && inside && fits, JSON.stringify({ d, a, inside, fits }));
  await shot(q, `phone-${theme}-${width}`);
  if (width === 390 && theme === 'light') {
    await q.locator('#command ui-command-item[value^="add:"]').tap(); await pass(q, 700);
    say('… a tap on it adds it, opened in its sheet', !(await open(q)) && /Water the invented plants/.test(await q.locator('.panel #card-title').textContent().catch(() => '')));
    await shot(q, `phone-added-${theme}-${width}`);
  }
  await c.close();
});
check('desktop dark: Quick action in the dark theme', async () => {
  const { q, c } = await fresh({ theme: 'dark' });
  await q.keyboard.press('n'); await q.keyboard.type('Send the invented deck by Friday'); await pass(q, 200);
  say('desktop dark: Quick action opens in the dark theme, the add row first', (await open(q)) && (await q.evaluate(() => document.documentElement.dataset.theme)) === 'dark' && (await list(q))[0]?.value?.startsWith('add:'));
  await shot(q, 'desktop-dark');
  await c.close();
});
/* while Notion is making the row: what the page alone holds (on today, a walk) follows the to-do to its own id, and what
   would be written to the row (a suggested time kept, a drag) waits for it */
const slow = (q) => q.evaluate(() => { window.__notionDelay = { 'notion-create-pages': 9000 }; });
const addSlow = async (q, words) => { await slow(q); await q.keyboard.press('n'); await pass(q, 200); await q.keyboard.type(words); await pass(q, 150); await q.keyboard.press('Enter'); await pass(q, 400); };
const landed = (q) => until(q, async () => (await toasts(q)).some((t) => t.includes('Saved to Notion')), 60e3);
check('while a to-do is being added: today, a walk and Keep', async () => {
  let { q, c } = await fresh();
  await addSlow(q, 'Make the invented poster');
  say('adding by key leaves the keyboard on the new to-do’s title', (await q.evaluate(() => document.activeElement?.id)) === 'card-title', await q.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)));
  await q.locator('#card [data-do="onToday"], .row[aria-current] [data-do="onToday"]').first().click(); await pass(q, 300);
  const before = (await landed(q), await rowsNamed(q, 'Make the invented poster'));
  say('put on today while it is being added, it is still on today once saved', before.length === 1 && !before[0].adding && await q.evaluate((id) => !!document.querySelector(`[data-do="offToday"][data-id="${id}"]`), before[0].id), JSON.stringify(before));
  await c.close();
  ({ q, c } = await fresh());
  await addSlow(q, 'Walk the invented dog');
  await q.locator('#card [data-do="onToday"], .row[aria-current] [data-do="onToday"]').first().click(); await pass(q, 300);
  await q.keyboard.press('Escape'); await pass(q, 200);
  const key = await q.evaluate(() => { const row = [...document.querySelectorAll('.row')].find((r) => /Walk the invented dog/.test(r.textContent)); return row.closest('.band')?.querySelector('[data-do="walkband"]')?.dataset.arg; });
  await q.evaluate((k) => document.querySelector(`[data-do="walkband"][data-arg="${CSS.escape(k)}"]`).click(), key); await pass(q, 400);
  const size = () => q.evaluate(() => document.querySelectorAll('.walk [data-do="jump"]').length), n = await size();
  await landed(q);
  say('a walk begun while it is being added keeps it once saved', n > 0 && (await size()) === n && /Walk the invented dog/.test(await q.locator('.walk').innerText()), `${n} then ${await size()}`);
  await c.close();
  ({ q, c } = await fresh());
  await q.keyboard.press('2'); await pass(q, 400);
  const keep = () => q.evaluate(() => document.querySelector('[data-do="keep"]')?.textContent.trim() || ''), had = await keep();
  await addSlow(q, 'Draw the invented map today');
  const id = (await itemsNamed(q, 'Draw the invented map'))[0]?.id || await q.evaluate(() => document.querySelector('#card [data-snooze-for]')?.dataset.snoozeFor);
  say('Plan ahead: a to-do being added is not counted by Keep and cannot be dragged', (await keep()) === had && !(await q.evaluate((id) => !!document.querySelector(`[data-drag="${CSS.escape(id)}"], [data-grip="${CSS.escape(id)}"]`), id)), `${had} then ${await keep()}`);
  await landed(q);
  say('… and once saved it can be', await q.evaluate(() => [...document.querySelectorAll('[data-drag]')].some((el) => /Draw the invented map/.test(el.textContent))));
  await c.close();
});
check('the phone: + keeps the line already typed, a long title fits, and the keyboard over a sheet', async () => {
  const { q, c } = await fresh({ viewport: { width: 320, height: 568 }, touch: true });
  await q.locator('.tray-search').tap(); await pass(q, 400);
  await q.locator('#cmdk-input').fill('Audit the invented tokens'); await pass(q, 250);
  await q.locator('.tray-add').tap(); await pass(q, 300);
  const first = (await list(q))[0];
  say('+ pressed over a line already typed keeps it, adding it first', (await q.locator('#cmdk-input').inputValue()) === 'Audit the invented tokens' && first?.value === 'add:Audit the invented tokens' && first.lit && await open(q), JSON.stringify(first));
  await slow(q);
  await q.locator('#cmdk-input').fill(`Review ${'the invented quarterly plan '.repeat(40)}`); await pass(q, 250);
  await q.locator('#command ui-command-item[value^="add:"]').tap(); await pass(q, 700);
  const said = await q.evaluate(() => { const r = document.querySelector('ui-toast').getBoundingClientRect(); return { top: r.top, height: r.height, text: document.querySelector('ui-toast').textContent.trim().length }; });
  say('a very long title is cut in the message that it is being added, which stays on the screen', said.top >= 0 && said.height < 120, JSON.stringify(said));
  await landed(q);
  // a keyboard on a phone's width: Quick action over the sheet takes the keys, and Tab reaches the draft
  await q.keyboard.press('n'); await pass(q, 300); await q.keyboard.type('Over the sheet'); await pass(q, 200);
  say('N over an open sheet: Quick action takes what is typed', (await q.locator('#cmdk-input').inputValue()) === 'Over the sheet' && !(await q.evaluate(() => !!document.getElementById('cmdk').closest('[inert]'))));
  await shut(q); await pass(q, 300); await q.keyboard.press('Escape'); await pass(q, 800);
  const msg = (await data(q)).items.find((t) => t.start?.kind === 'message' && t.start.prep);
  await q.evaluate((id) => document.querySelector(`.row-t[data-id="${id}"]`).click(), msg.id); await pass(q, 700);
  const met = [];
  for (let i = 0; i < 24; i++) { await q.keyboard.press('Tab'); met.push(await q.evaluate(() => document.activeElement?.className || document.activeElement?.tagName)); }
  say('Tab in a phone’s sheet reaches the draft', met.some((x) => /draft-t/.test(x)), met.join(' '));
  await c.close();
});
check('Undo by key puts the keyboard back on the to-do', async () => {
  const { q, c } = await fresh();
  for (const view of ['1', '2']) {
    await q.keyboard.press(view); await pass(q, 400);
    const id = await q.evaluate(() => { const b = document.querySelector('#view :is(.row,.blk,.poolrow) button.st'); b.focus(); return b.dataset.id; });
    await q.keyboard.press('Space'); await pass(q, 400);
    await q.keyboard.press('Control+z'); await pass(q, 500);
    say(`view ${view}: ticked by key, then undone by key, focus is on its title again`, await q.evaluate((id) => document.activeElement?.dataset.id === id, id), await q.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)));
  }
  await c.close();
});
await run();
const logged = errors();
if (quiet && !fails() && !logged.length) console.log(`ok   capture.mjs (${oks()} checks, no errors logged)`);
else console.log(logged.length ? `ERRORS\n${[...new Set(logged)].join('\n')}` : 'no errors logged');
await browser.close();
process.exit(fails() || logged.length ? 1 : 0);
