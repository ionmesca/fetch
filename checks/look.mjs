// LOOK. Click through the built page and keep screenshots of each state, for a person to look at.
//   node build/page.mjs --stub && node checks/look.mjs [--dark] [--width=390] [--file=../dist/fetch-stand-in/index.html]
// It runs on the page over the stand-in for Notion (host/stand-in.mjs), its browser clock set to a weekday morning;
// --file names another build of the same page (the split one: index.html and its four files).
// Screenshots go to shots/polish/ (git-ignored) unless --no-shots or FETCH_NO_SHOTS=1 is set. Each line printed is
// one check: "ok" or "FAIL" (unless --quiet or FETCH_QUIET=1). The last line lists any error the page logged.
// The command fails on any FAIL or error.
// Its pauses move the page's clock on rather than wait in real time (settle.mjs); every case runs on a page of its
// own, side by side (cases.mjs). `--mode=split` checks the split build's external asset wiring (used by checks/all.mjs
// and pnpm check:quick); standalone runs without `--mode` run the full suite.
import { chromium } from '@playwright/test';
import { installClock, settle, until } from './settle.mjs';
import { arg, askedJobs, cases, hasFlag, isQuiet, pageBudget } from './cases.mjs';
import { DEFAULT_TIME, contextOptions, here, openStandIn } from './browser.mjs';
import { folderSet, teamKey } from '../app/sets.mjs';
import { AREA_TEAMS, TEAMS } from '../host/teams.mjs';

const dark = hasFlag('dark');
const width = Number(arg('width') || 1440);
const file = arg('file'); // another build of the same page, e.g. ../dist/fetch-stand-in/index.html
const mode = arg('mode') || 'full'; // full | split
const only = arg('only');
const quiet = isQuiet();
const noShots = hasFlag('no-shots') || process.env.FETCH_NO_SHOTS === '1';
const pageJobs = pageBudget(askedJobs(), 6);
const tag = `${file ? 'file-' : ''}${dark ? 'dark' : 'light'}-${width}`;
const wide = width > 1100, phone = width <= 640;
const srcFile = file || '../dist/fetch-stand-in.html';
const rerunBase = [
  'node checks/look.mjs',
  dark ? '--dark' : '',
  width !== 1440 ? `--width=${width}` : '',
  file ? `--file=${file}` : '',
  mode !== 'full' ? `--mode=${mode}` : '',
].filter(Boolean).join(' ');

const browser = await chromium.launch();
const look = contextOptions({ width, dark });
const { say, check, run, fails, oks, listen, errors } = cases({
  quiet,
  rerunBase,
  failShotDir: here('../shots/fail'),
});

const LEAD = '#card [data-lead]';
const shot = async (p, name, full = false) => {
  if (noShots) return;
  await settle(p, 350);
  await p.screenshot({ path: here(`../shots/polish/${name}-${tag}.png`), fullPage: full });
};
const snap = async (p, name) => {
  if (noShots) return;
  await p.screenshot({ path: here(`../shots/polish/${name}-${tag}.png`) });
};

/** Bind page helpers used across the main-walk cases. */
function on(page) {
  const w = (ms = 350) => settle(page, ms);
  const title = () => page.locator('#card-title').textContent();
  const text = (sel) => page.locator(sel).first().textContent();
  // A bar's edge: on a phone content scrolls under it and fades in a masked blur; on a computer it keeps its divider
  // and nothing fades under it.
  const fades = (...bars) => page.evaluate(([selectors, isPhone]) => selectors.every((sel) => {
    const bar = document.querySelector(sel);
    if (!bar?.offsetHeight) return false;
    const edge = getComputedStyle(bar, '::after');
    if (!isPhone) return edge.content === 'none';
    return getComputedStyle(bar).borderBottomWidth === '0px' && edge.pointerEvents === 'none' &&
      edge.maskImage.includes('linear-gradient') && edge.backdropFilter.includes('blur(');
  }), [bars, phone]);
  const toWork = async () => {
    if (phone) { if (await page.locator('.back').count()) await page.locator('.back').click(); }
    else await page.locator('.nav-i', { hasText: 'Work' }).click();
    await w();
  };
  const choose = async (menu, selector) => {
    await page.locator(`[data-menu="${menu}"]`).click();
    await page.locator(`[data-options="${menu}"] ${selector}`).click();
    await w();
  };
  const groupBy = async (v) => {
    if (!await page.locator(`[data-do=group][data-arg="${v}"]`).count()) {
      await page.locator('[data-menu=controls]').click();
      await page.locator(`[data-pill="${v}"]`).click();
      await page.keyboard.press('Escape'); await w();
    }
    await page.locator(`[data-do=group][data-arg="${v}"]`).click(); await w();
  };
  const expand = async () => {
    const folded = page.locator('.bands > .band .bh-fold[aria-expanded=false]');
    while (await folded.count()) { await folded.first().click(); await w(90); }
  };
  const activity = async () => {
    await choose('controls', '[data-setting=activity]');
    await page.keyboard.press('Escape'); await w();
  };
  return { w, title, text, fades, toWork, choose, groupBy, expand, activity };
}

const openMain = async (name = '', opts = {}) => {
  const res = await openStandIn(browser, { file: srcFile, width, dark, listen, tag: name, ...opts });
  await settle(res.page, 900);
  return { ...res, ...on(res.page) };
};

const fitsTrayOf = (page, fetched) => page.evaluate((fetchedLabel) => {
  const tabs = [...document.querySelectorAll('.tray [role=tab]')], search = document.querySelector('.tray-search').getBoundingClientRect();
  const views = document.querySelector('.tray .views.k-material-float')?.getBoundingClientRect();
  if (!views || !document.querySelector('button.tray-search.k-material-float[aria-label="Quick action"] + .views + button.tray-add.k-material-float[aria-label="Add a to-do"]') ||
      search.right >= views.left || search.width !== search.height || search.height !== views.height || views.top !== search.top) return false;
  const names = ['Work', 'Plan ahead', 'Track progress'];
  const count = document.querySelector('#tab-work .tray-count');
  if (!count || count.textContent + ' fetched' !== fetchedLabel) return false;
  const rect = count.getBoundingClientRect(), range = document.createRange();
  range.selectNodeContents(count);
  const digits = range.getBoundingClientRect(), ring = getComputedStyle(count).boxShadow;
  if (range.getClientRects().length !== 1 || Math.abs(digits.left + digits.width / 2 - rect.left - rect.width / 2) > 1) return false;
  if (tabs[0].ariaSelected === 'true' ? ring !== 'none' : !ring.includes('rgb(255, 255, 255)')) return false;
  return tabs.length === names.length && tabs.filter((t) => t.ariaSelected === 'true').length === 1 && tabs.every((tab, i) => {
    const r = tab.getBoundingClientRect(), label = tab.querySelector('.nav-l'), selected = tab.ariaSelected === 'true';
    return tab.getAttribute('aria-label') === (i ? names[i] : 'Work, ' + fetchedLabel) && label.textContent === names[i] &&
      (selected && !(innerWidth < 336 && label.matches('.k-sr')) ? label.clientHeight >= 14 && label.scrollWidth <= label.clientWidth + 1 : label.getBoundingClientRect().width <= 1) &&
      r.left >= search.right && r.right <= innerWidth && r.height >= 44 && r.width >= 44;
  }) && search.width >= 44 && search.left >= 0 && document.querySelector('.tray-add').getBoundingClientRect().right <= innerWidth && search.bottom <= innerHeight;
}, fetched);

const pocketsOf = (p) => p.locator('.pocket').evaluateAll((els) => els.map((e) => {
  const big = e.hasAttribute('data-big'), f = e.querySelector(big ? 'svg.jacket-f' : 'svg.folder'), c = f?.querySelector('image.cut'), box = e.querySelector(big ? '.jacket' : '.art-f');
  let at = null;
  if (c) {
    const n = (k) => Number(c.getAttribute(k)), m = getComputedStyle(c).transform;
    const v = m === 'none' ? [1, 0, 0, 1, 0, 0] : m.match(/-?[\d.]+(e-?\d+)?/g).map(Number);
    at = [v[0] * n('x') + v[4], v[3] * n('y') + v[5], v[0] * n('width'), v[3] * n('height')].map((x) => Math.round(x * 10) / 10);
  }
  const cr = c?.getBoundingClientRect(), fr = e.querySelector('.faces')?.getBoundingClientRect();
  return { area: e.querySelector('.pk-name b').textContent, big, w: box ? box.offsetWidth : 0, at, href: c?.getAttribute('href') || '', key: c ? getComputedStyle(c).filter : '', paths: f ? f.querySelectorAll('path').length : 0, covered: cr && fr ? Math.max(0, cr.bottom - fr.top) / cr.height : 0, said: e.querySelector('.pk-art').getAttribute('aria-label') };
}));

/* ==========================================================================
   SPLIT-PAGE MODE (--mode=split)
   Verifies the split build's external assets, views and writes without repeating
   the full single-file walk. Standalone runs without --mode run the full suite.
   ========================================================================== */
if (mode === 'split') {
  check('split: external assets, views, stickers and write', async () => {
    const { page, close, w, text, title } = await openMain('split');
    const assets = await page.evaluate(() => ({
      css: [...document.querySelectorAll('link[rel="stylesheet"]')].every((l) => !!l.sheet) && getComputedStyle(document.querySelector('.bands')).overflowY === 'auto',
      scripts: [...document.querySelectorAll('script[src]')].map((s) => s.getAttribute('src')),
      config: !!document.getElementById('today-config'),
      people: !!document.getElementById('today-people'),
      pupDefs: !!document.getElementById('pup-defs'),
      sceneDefs: !!document.getElementById('scene-defs'),
      kitAssets: !!document.getElementById('kit-assets'),
      stickerBg: (() => { const a = document.querySelector('.row-k .art'); return !!a && getComputedStyle(a).backgroundImage.startsWith('url('); })(),
      rows: document.querySelectorAll('.bands .row').length,
      custom: !!customElements.get('ui-menu') && !!customElements.get('ui-toast'),
    }));
    say('split page loads stylesheet, external scripts, config, pup/scene defs, kit assets and stickers',
      assets.css && assets.scripts.includes('app.js') && assets.config && assets.people && assets.pupDefs && assets.sceneDefs && assets.kitAssets && assets.stickerBg && assets.rows > 5 && assets.custom,
      JSON.stringify(assets));
    // open a to-do and mark it done (verifies interactive write + Undo on the split build)
    const openBefore = await page.locator('.set-count').first().textContent();
    await page.locator('.row-t').first().click(); await w();
    say('split page opens a to-do in the side panel', (await title()).length > 0 && (await page.locator('#card [data-lead]').count()) === 1);
    await page.keyboard.press('Escape'); await w();
    await page.locator('.row button.st').nth(3).click(); await w(500);
    say('split page saves a status change to Notion, with Undo', (await page.locator('.set-count').first().textContent()) !== openBefore && (await page.locator('ui-toast button', { hasText: 'Undo' }).count()) > 0);
    await page.locator('ui-toast button', { hasText: 'Undo' }).first().click(); await w();
    // Plan ahead
    await page.locator('.nav-i', { hasText: 'Plan ahead' }).click(); await w();
    say('split page renders Plan ahead with five days and meetings', (await page.locator('.calh').count()) === 5 && (await page.locator('.col .blk[data-kind="meeting"]').count()) > 10);
    // Track progress
    await page.locator('.nav-i', { hasText: 'Track progress' }).click(); await w();
    say('split page renders Track progress with all nine parts and drawn medal', (await page.locator('.prog > .pg').count()) === 9 && await page.evaluate(() => getComputedStyle(document.querySelector('.medal .art')).backgroundImage.startsWith('url(')));
    await close();
  });
} else {
/* ==========================================================================
   FULL SUITE (default for standalone runs and desktop/dark/390/320 in all.mjs)
   ========================================================================== */

/* ---------- 1. Main-walk cases (split into parallel pages) ---------- */
if (!phone) {
  check('main: walk, plan and snooze', async () => {
    const { page, close, w, title, text, fades } = await openMain('walk');
    const walks = page.locator('[data-do=walkband][data-arg="work:focus:ready"]');
    say('Work opens with Focus, Person, Area and Priority', await text('.set-name') === 'Work' && (await page.locator('.pills button').allTextContents()).join('|') === 'Focus|Person|Area|Priority');
    const readyCount = Number(await text('.bh-fold[data-arg="work:focus:ready"] .soft'));
    say('Go through is words alone and leaves the count on the heading', readyCount > 1 && await walks.evaluate((b) =>
      b.dataset.variant === 'ghost' && b.textContent.trim() === 'Go through' && !b.querySelector('.ico') &&
      b.getAttribute('aria-label') === 'Go through Ready or planned today'));
    { // pressed on the arrow's edge, in the grey before it and at the far end: what moves under a press loses the click
      const bar = page.locator('.bh:has([data-arg="work:focus:ready"])'), fold = page.locator('.bh-fold[data-arg="work:focus:ready"]'), lost = [];
      for (const at of ['before', 'edge', 'end', 'edge']) {
        const b = await (at === 'before' ? bar : fold).boundingBox(), was = await fold.getAttribute('aria-expanded');
        await page.mouse.move(at === 'end' ? b.x + b.width - 3 : b.x + 3, b.y + b.height / 2); await page.mouse.down(); await w(250); await page.mouse.up(); await w(600);
        if (await fold.getAttribute('aria-expanded') === was) lost.push(at);
      }
      say('a group folds wherever its heading is pressed, its edges too', !lost.length, lost.join());
      await page.mouse.move(width - 4, 4); await w();
    }
    { // this browser has a pointer that hovers: the words wait for it, or for keyboard focus, in room kept for them
      const seen = () => walks.evaluate((b) => getComputedStyle(b).opacity), place = () => walks.evaluate((b) => JSON.stringify([b.getBoundingClientRect(), b.closest('.bh').querySelector('.bh-fold').getBoundingClientRect()]));
      await page.mouse.move(width - 4, 4); await w();
      const away = await seen(), at = await place();
      await page.locator('.bh:has([data-arg="work:focus:ready"])').hover({ position: { x: 120, y: 12 } }); await w();
      const hovered = await seen(), held = await place() === at;
      await page.mouse.move(width - 4, 4); await w();
      await page.locator('.bh-fold[data-arg="work:focus:ready"]').focus(); await page.keyboard.press('Tab'); await w();
      const focused = await walks.evaluate((b) => b === document.activeElement) && await seen();
      await page.locator('.bh-fold[data-arg="work:focus:ready"]').focus(); await page.keyboard.press('Shift+Tab'); await w();
      say('Go through shows when its heading is hovered or holds keyboard focus, hidden otherwise, and nothing in the heading moves', away === '0' && hovered === '1' && held && focused === '1' && await seen() === '0');
      await page.evaluate(() => document.activeElement?.blur()); await page.mouse.move(width - 4, 4); await page.mouse.down(); await page.mouse.up(); await w();
    }
    say('Work keeps its divider and its list starts below the bar', await fades('.work-head') && await page.evaluate(() => {
      const list = document.querySelector('.bands').getBoundingClientRect().top, bar = document.querySelector('.work-head').getBoundingClientRect().bottom;
      return list >= bar - 1;
    }));
    await walks.click(); await w();
    say('Go through opens just the ready group, its mark before the title', await text('.hello.chunk h1') === 'Ready or planned today' && await page.locator('.hello.chunk h1 .walk-sign .sign-m').count() === 1 && await page.locator('.index .ix').count() === readyCount);
    say('one to-do in focus, its one main thing marked, and no loud button but the walk\'s', (await page.locator('#card').count()) === 1 && (await page.locator(LEAD).count()) === 1 && (await page.locator('#card .k-button[data-variant="accent"]').count()) === 0);
    await shot(page, 'walk');
    const first = await title();
    say('the briefing keeps its order and the last action scrolls clear of the bar', await page.evaluate(() => {
      const c = document.querySelector('#card'), body = c.querySelector('.f-body');
      const order = ['.f-top .st-pick', '.f-title', '.meta', '.feed', '.prep[data-ready]'].map((sel) => c.querySelector(sel)?.getBoundingClientRect().top ?? -1);
      const bar = document.querySelector('[data-bar]');
      const ordered = order.every((y, i) => y >= 0 && (!i || y > order[i - 1])) && !c.querySelector('.details, .fold');
      if (!bar) return ordered && c.querySelector('.f-bar').getBoundingClientRect().top > order.at(-1);
      const from = body.scrollTop;
      body.scrollTop = body.scrollHeight;
      const acts = bar.querySelector('.acts').getBoundingClientRect(), clear = body.lastElementChild.getBoundingClientRect().bottom <= acts.top;
      body.scrollTop = from;
      return ordered && clear && body.getBoundingClientRect().bottom > acts.top;
    }));
    await page.locator('#card [data-do=plan]').click();
    const day = page.locator('.planner [name=day]');
    const firstDays = await day.evaluateAll((nodes) => nodes.map((n) => n.value));
    for (let i = 0; i < 2; i++) {
      await page.locator('[data-shift="5"]').click();
      firstDays.push(...await day.evaluateAll((nodes) => nodes.map((n) => n.value)));
    }
    say('the plan keeps fifteen working days and marks unread dates', new Set(firstDays).size === 15 && /Unread/.test(await text('.plan-days')));
    await page.keyboard.press('Escape');
    say('Escape discards the draft and keeps the walk', !await page.locator('.planner').isVisible() && await title() === first);
    await page.locator('#card [data-do=plan]').click();
    await day.nth(2).click();
    await page.locator('.planner [name=length][value="45"]').click();
    await page.locator('.planner [name=start]').first().click();
    await page.locator('.planner [data-confirm]').click(); await w(600);
    say('a to-do can be planned by choice: day, start, length', /Planned \w+ \d+ \w+, \d+:\d\d/.test(await page.locator('ui-toast').last().textContent()));
    await page.locator('ui-toast button', { hasText: 'Undo' }).first().click(); await w();
    say('its actions sit in a bar at its foot (Snooze, Mark done at the end); the copy button in the block it copies', (await page.locator('#card .f-bar [data-snooze-for]').count()) === 1 && (await page.locator('#card .f-bar > [data-do="done"]:last-child').count()) === 1 && (await page.locator('#card .prep [data-lead]').count()) === 1);
    await shot(page, 'walk-details', true);
    /* the main action: copy, then say it was sent or started; it moves on and the state is right */
    const lead = page.locator(LEAD).first();
    const label = (await lead.locator('.swap > :first-child').textContent()).trim();
    await lead.click(); await w();
    const then = (await page.locator(`${LEAD} .swap > :first-child`).first().textContent()).trim();
    say(`"${label}" then "${then}"`, label !== then && /Mark (sent|started)/.test(then));
    await shot(page, 'walk-copied');
    await page.locator(LEAD).first().click(); await w(500);
    say('it folds to a line and the walk moves on', (await title()) !== first && (await page.locator('.acted').count()) === 1);
    say('sent or started is not done', !/Done/.test(await text('.acted')) && /waiting|in flight/.test(await text('.acted')));
    await shot(page, 'walk-acted');
    /* snooze: words said back as a time */
    await page.locator('#card [data-snooze-for]').click(); await w(400);
    await page.locator('[data-snooze-words]').first().fill('friday 2pm'); await w();
    say('snooze says the exact time back', /Fri 11 Dec, 14:00/.test(await text('[data-snooze-says]')));
    const touch = await page.evaluate(() => { const cs = (el) => getComputedStyle(el), b = document.querySelector('#card button'), t = document.querySelector('#card-title'); return { tap: cs(document.documentElement).webkitTapHighlightColor, over: cs(document.documentElement).overscrollBehaviorY, fields: [...document.querySelectorAll('input,textarea,select')].map((el) => parseFloat(cs(el).fontSize)), ta: cs(b).touchAction, sel: cs(b).userSelect, title: t.closest('button') ? 'a button' : cs(t).userSelect }; });
    say('a tap flashes no grey, is a tap at once, and a pull past the top moves nothing behind the page', /rgba\(0, 0, 0, 0\)|transparent/.test(touch.tap) && touch.ta === 'manipulation' && touch.over === 'none');
    say('a long press does not select a control’s label; a to-do’s title can still be selected', touch.sel === 'none' && touch.title !== 'none' && touch.title !== 'a button');
    await shot(page, 'snooze');
    await page.keyboard.press('Enter'); await w(500);
    say('snoozed: folded, with the time it comes back', /Back Fri 11 Dec, 14:00/.test(await page.locator('.acteds').textContent()));
    await page.locator('.acted .k-button').last().click(); await w();
    say('Undo on the line puts it back', (await page.locator('.acted').count()) === 1);
    await close();
  });

  check('main: plan ahead', async () => {
    const { page, close, w, text, fades } = await openMain('plan');
    await page.locator('.nav-i', { hasText: 'Plan ahead' }).click(); await w();
    say('week arrows follow Plan ahead and both columns keep their divider, nothing fading under it', await fades('.calh', '.pool-h') && await page.evaluate(() => {
      const title = document.querySelector('.plan-column h1').getBoundingClientRect();
      const gap = document.querySelector('.cal-strip').getBoundingClientRect().left - title.right;
      return (!title.width || (gap >= 0 && gap <= 16)) && getComputedStyle(document.querySelector('.plan-column .vh')).borderBottomWidth !== '0px';
    }));
    say('the five day headers sit on one line', (await page.evaluate(() => new Set([...document.querySelectorAll('.calh')].map((h) => Math.round(h.getBoundingClientRect().top))).size)) === 1);
    say('Plan ahead: five days by the hour', (await page.locator('.calh').count()) === 5 && (await page.locator('.col .blk[data-kind="meeting"]').count()) > 10);
    say('Plan ahead: the person\'s focus blocks in their own colour, apart from meetings', await page.evaluate(() => { const f = document.querySelector('.col .blk[data-kind="focus"]'), m = document.querySelector('.col .blk[data-kind="meeting"]'); return !!f && getComputedStyle(f).backgroundColor !== getComputedStyle(m).backgroundColor && f.textContent.includes('Focus time'); }));
    say('Plan ahead: the now line and what is past stay inside the day\'s hours', await page.evaluate(() => { const c = document.querySelector('.col:has(.past)')?.getBoundingClientRect(), p = document.querySelector('.col .past')?.getBoundingClientRect(), n = document.querySelector('.col .nowl')?.getBoundingClientRect(); return !!c && !!p && p.bottom <= c.bottom + 0.5 && (!n || (n.top >= c.top && n.bottom <= c.bottom + 0.5)); }));
    await shot(page, 'calendar');
    if (wide) {
      const keep = page.locator('.plan-column .vh-actions > [data-do=keep][data-variant=ghost]');
      const n = await page.locator('.blk[data-suggested]').count();
      say('No time yet and its controls sit left of the grid, Keep sits in the bar', n > 0 && await keep.textContent() === `Keep ${n} suggestion${n === 1 ? '' : 's'}` && await page.evaluate(() =>
        document.querySelector('.pool').getBoundingClientRect().right <= document.querySelector('.plan-column').getBoundingClientRect().left &&
        !!document.querySelector('.pool-h [data-menu=pool-controls]') && !!document.querySelector('.pool .pills')));
      await page.locator('[data-menu=dates]').click(); await w();
      say('the date picker marks today and previews earlier work, meetings and unread days without a pointer ring', await page.evaluate(() => {
        const pop = document.querySelector('[data-options=dates]'), current = pop.querySelector('[aria-pressed=true]');
        return pop.querySelector('.cal-day[data-today] b').textContent === '4' && !!pop.querySelector('.week-bars[data-done]') &&
          current.querySelectorAll('.week-bars i').length === 5 && !!pop.querySelector('.week-bars [data-unread]') &&
          getComputedStyle(document.activeElement).outlineStyle === 'none' &&
          getComputedStyle(current).backgroundColor === getComputedStyle(document.querySelector('.pool [aria-pressed=true]')).backgroundColor;
      }));
      await shot(page, 'calendar-dates');
      await page.keyboard.press('Escape'); await w();
      await page.locator('[data-menu=dates]').press('Enter'); await w();
      say('keyboard focus starts on the selected week with a ring', await page.locator('.week-list [aria-pressed=true]:focus').count() === 1 &&
        await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none'));
      await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await w();
      say('the next week opens from the keyboard and returns focus to the picker', await page.locator('[data-menu=dates]:focus').count() === 1 && await page.locator('.week-list [data-arg="1"][aria-pressed=true]').count() === 1);
      await page.locator('[data-do=page][data-arg="0"]').click(); await w();
      const onRight = () => page.evaluate(() => document.querySelector('.calwrap .panel').getBoundingClientRect().left >= document.querySelector('.plan-column').getBoundingClientRect().right - 1);
      await page.locator('.entry-open:has(.art)').first().click(); await w();
      say('meeting prep opens on the right', await page.locator('#entry .prep').isVisible() && await onRight());
      await page.keyboard.press('Escape'); await w();
      await keep.click(); await w();
      say(`keeping ${n} suggestions makes them solid and hides Keep`, (await page.locator('.blk[data-suggested]').count()) === 0 && !await keep.count());
      await page.locator('.poolrow').first().dragTo(page.locator('.col').nth(2), { targetPosition: { x: 40, y: 200 } }); await w(500);
      say('drag from "No time yet" plans it', (await page.locator('.col').nth(2).locator('.blk[data-kind="todo"]').count()) > 0);
      const panels = await page.locator('.panel').count();
      const blk = page.locator('.col .blk[data-kind="todo"]').first(), box = await blk.boundingBox();
      const interval = () => blk.evaluate((b) => b.dataset.tip || b.title);
      const before = await interval();
      const hour = (await page.locator('.col').first().boundingBox()).height / (await page.locator('.hours span').count() - 1);
      await page.mouse.move(box.x + box.width / 2, box.y + box.height - 3); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2, box.y + box.height - 3 + hour / 2, { steps: 4 }); await page.mouse.move(box.x + box.width / 2, box.y + box.height - 3 + hour, { steps: 4 }); await page.mouse.up(); await w(500);
      const after = await interval();
      const mins = (t) => { const [a, b] = t.match(/\d+:\d+/g).map((x) => x.split(':').reduce((h, m) => h * 60 + +m)); return b - a; };
      say(`a block stretches by its lower edge (${mins(before)} to ${mins(after)} min)`, mins(after) === mins(before) + 60 && (await page.locator('.panel').count()) === panels);
      await page.locator('.col .blk[data-kind="todo"]').first().click(); await w();
      say('a block opens its to-do on the right of the days', (await page.locator('.panel').count()) === 1 && await onRight());
      await shot(page, 'calendar-open');
      await page.keyboard.press('Escape'); await w();
      // pool groups & sticky day headers
      const groups = await page.locator('.pool .poolg').count();
      say(`"No time yet" is in groups by area (${groups}), each with its count`, groups > 1 && (await page.locator('.pool .poolg .bh-fold .soft').count()) === groups);
      await page.locator('.pool .poolg .bh-fold').first().click(); await w();
      say('a group folds', (await page.locator('.pool .poolg').first().locator('.poolrow').count()) === 0);
      await page.locator('[data-do=poolgroup][data-arg=type]').click(); await w();
      say('a fold belongs to its grouping: by type, every group starts open', (await page.locator('.pool .poolg .bh-fold[aria-expanded="false"]').count()) === 0);
      await page.locator('[data-do=poolgroup][data-arg=area]').click(); await w();
      await page.locator('.pool .poolg .bh-fold').first().click(); await w();
      say('a day says how much meeting time it holds and how many to-dos are planned into it', /in meetings/.test(await page.locator('.calh .dayload').first().getAttribute('aria-label')) && !/free/.test(await text('.calh .dayload')) && /planned/.test(await text('.cal')));
      await page.evaluate(() => { document.querySelector('.plan-column>.cal').scrollTop = 240; }); await w();
      say('the days’ headings stay in sight when the hours scroll', await page.evaluate(() => { if (!(document.querySelector('.plan-column>.cal').scrollTop > 0)) return false; const c = document.querySelector('.plan-column>.cal').getBoundingClientRect(), h = document.querySelector('.calwrap .calh').getBoundingClientRect(); return Math.abs(h.top - c.top) < 2; }));
      await shot(page, 'calendar-scrolled');
    }
    const range = () => text('.vh .range');
    const thisWeek = await range();
    await page.locator('.cal-strip .k-button').first().click(); await w();
    say(`an earlier week (${await range()}) lists what was done each day`, (await range()) !== thisWeek && (await page.locator('.agol li').count()) > 10 && (await page.locator('.col').count()) === 0);
    await shot(page, 'calendar-earlier');
    await page.locator('.vh .k-button', { hasText: 'Today' }).click(); await w();
    say('"Today" comes back to this week', (await range()) === thisWeek && (await page.locator('.vh .k-button', { hasText: 'Today' }).isHidden()));
    await page.locator('.cal-strip .k-button').last().click(); await w();
    say(`a later week (${await range()}) says its meetings are not read yet`, (await page.locator('.calh').count()) === 5 && /Not read yet/.test(await page.locator('.calh').last().textContent()));
    await shot(page, 'calendar-later');
    await page.locator('.vh .k-button', { hasText: 'Today' }).click(); await w();
    await close();
  });

  check('main: work glance, controls and grouping', async () => {
    const { page, close, w, text, groupBy, expand, activity } = await openMain('work-controls');
    await page.locator('.glance-trigger').hover(); await w();
    say('the title shows one track accounting for every open row, by the grouping chosen: a line a group, with its mark', await page.locator('#glance').isVisible() &&
      await page.evaluate(() => { const lines = [...document.querySelectorAll('#glance .stats-key > button')], heads = [...document.querySelectorAll('.bands > .band .bh-fold')];
        return lines.reduce((n, b) => n + Number(b.querySelector('b').textContent), 0) === parseInt(document.querySelector('.set-count').textContent) && document.querySelector('#glance strong').textContent.endsWith(' open by focus') &&
          lines.length === heads.length && lines.every((b, i) => b.dataset.arg === heads[i].dataset.arg && b.querySelector(':scope > span:not(.stats-m)').textContent === heads[i].querySelector('.bh-n').textContent && b.querySelector('.stats-m').firstElementChild.className === heads[i].children[1].className); }));
    say('the same track sits small beside the open count, in the colours the page draws each group in', await page.evaluate(() => { const tone = (el) => [...el.children].map((i) => `${i.style.flexGrow} ${getComputedStyle(i).backgroundColor}`).join(), mini = document.querySelector('.glance-trigger .stats-track[data-mini]'), box = mini.getBoundingClientRect(), count = document.querySelector('.set-count').getBoundingClientRect();
      const paint = (sel) => { const el = document.querySelector(sel), s = getComputedStyle(el); return s.boxShadow.match(/rgba?\([^)]+\)/)?.[0] || s.color; }, seg = [...mini.children].map((i) => getComputedStyle(i).backgroundColor);
      return tone(mini) === tone(document.querySelector('#glance .stats-track')) && box.width >= 40 && box.width <= 56 && box.height >= 4 && box.height <= 6 && box.left > count.right && mini.getAttribute('aria-hidden') === 'true' &&
        seg[0] === getComputedStyle(document.querySelector('.row-due[data-over]')).color && seg[2] === paint('.bh-fold[data-arg="work:focus:flight"] .st') && seg[4] === paint('.bh-fold[data-arg="work:focus:waiting"] .st'); }));
    await page.locator('#glance .stats-key > button').last().click(); await w(500);
    say('a line of the key goes to its group: the card put away, the group unfolded and brought up the list', await page.evaluate(() => { const fold = document.querySelector('.bands > .band:last-of-type .bh-fold'), list = document.querySelector('.bands');
      return !document.querySelector('#glance').matches(':popover-open') && fold.getAttribute('aria-expanded') === 'true' && list.scrollTop > 0 && fold.getBoundingClientRect().bottom <= list.getBoundingClientRect().bottom; }));
    await page.locator('.bands > .band:last-of-type .bh-fold').click(); await w(); await page.evaluate(() => { document.querySelector('.bands').scrollTop = 0; });
    await page.mouse.move(700, 500);
    await page.locator('.bands .row .row-t').first().click(); await w();
    await page.locator('[data-menu=controls]').click(); await w();
    const grip = page.locator('.pref[data-key=focus] .reorder');
    await grip.press('ArrowDown');
    say('keys reorder the pills without losing focus', await grip.evaluate((b) => b === document.activeElement) && await text('.bands .pills button') === 'Person');
    await grip.dragTo(page.locator('.pref[data-key=person] .reorder'));
    say('dragging a handle restores Focus first', await text('.bands .pills button') === 'Focus');
    const areaGrip = page.locator('.pref[data-key=area] .reorder');
    await areaGrip.click(); await grip.click();
    say('selecting two grips moves Area to the first position once', await text('.bands .pills button') === 'Area');
    await areaGrip.press('ArrowDown'); await areaGrip.press('ArrowDown');
    await page.keyboard.press('Escape'); await w();
    const one = await page.evaluate(() => !!document.querySelector('.panel') && !document.querySelector('.picker').open);
    await page.keyboard.press('Escape'); await w();
    say('Escape closes controls before the open to-do', one && (await page.locator('.panel').count()) === 0);
    if (wide) {
      await groupBy('area'); await w(300);
      say('group by area', (await text('.bh-fold')).length > 0 && !/Prepared for today/.test(await page.locator('.bands').textContent()));
      await shot(page, 'work-area');
      await page.locator('.bh').first().hover(); await page.locator('.bh [data-do="walkband"]').first().click(); await w();
      say('any band becomes a walk', (await page.locator('.hello.chunk').count()) === 1);
      await shot(page, 'walk-band');
      const leadTxt = () => page.locator('#card [data-lead]').first().textContent();
      const was = (await leadTxt()).trim();
      if (/^Copy/.test(was)) { await page.keyboard.press('Enter'); await w(); say('Enter does the main thing from a walk', (await leadTxt()).trim() !== was); }
      await page.keyboard.press('Escape'); await w();
      say('Esc leaves the walk for where it began', await page.locator('.pills [aria-pressed=true][data-arg=area]').isVisible());
      await groupBy('person'); await expand();
      say('grouped by person, one person a heading, with their doodle, cut clean by its circle, and never the people together; none on rows', (await page.locator('.bh', { hasText: 'Juno' }).count()) === 1 && await page.evaluate(() => { const heads = [...document.querySelectorAll('.bands > .band .bh')], names = heads.map((b) => b.querySelector('.bh-n').textContent); return names.length > 3 && new Set(names).size === names.length && names.at(-1) === 'Just me' && heads.every((b, i) => !names[i].includes('+') && b.querySelectorAll('.k-avatar .doodle').length === (names[i] === 'Just me' ? 0 : 1)); })
        && await page.evaluate(() => { const row = [...document.querySelectorAll('.bands .row')].find((r) => /^On Noor/.test(r.querySelector('.row-a')?.textContent || '')); return row?.closest('.band').querySelector('.bh-n').textContent === 'Noor'; }) && (await page.locator('.row .k-avatar').count()) === 0 && await page.evaluate(() => getComputedStyle(document.querySelector('.bh .doodle')).clipPath.startsWith('circle')));
      await activity();
      say('with the latest activity on, its line says who spoke with their doodle, the same one their heading wears', await page.evaluate(() => { const h = [...document.querySelectorAll('.bh')].find((b) => b.querySelector('.bh-n').textContent === 'Juno')?.querySelector('.doodle'), said = document.querySelector('.row-who[title="Juno Brandt"] .doodle'); return !!h && !!said && h.outerHTML === said.outerHTML; }) && (await page.locator('.row-act .row-src').count()) > 3);
      await activity();
      say('the title’s breakdown follows the grouping: by person, a face a line, and Just me last', await page.evaluate(() => { const lines = [...document.querySelectorAll('#glance .stats-key > button')]; return document.querySelector('#glance strong').textContent.endsWith(' open by person') && lines.length > 3 && lines.slice(0, -1).every((b) => b.querySelector('.stats-m .k-avatar')) && lines.at(-1).textContent.startsWith('Just me') && lines.at(-1).dataset.arg === 'work:person:'; }));
      await groupBy('area');
      say('grouped by area, each heading wears its area’s folder', (await page.locator('.bh .area-m .folder').count()) >= (await page.locator('.bands > .band .bh').count()) - (await page.locator('.bh', { hasText: 'No area' }).count()));
      await groupBy('type');
      say('grouped by type, each heading wears its kind of work’s icon', (await page.locator('.bh .type-m .ico').count()) >= (await page.locator('.bands > .band .bh').count()) - (await page.locator('.bh', { hasText: 'No type' }).count()));
      await groupBy('priority');
      say('grouped by priority, each heading wears the bars at its level', await page.evaluate(() => { const heads = [...document.querySelectorAll('.bands > .band .bh-fold')].filter((b) => !/^No /.test(b.querySelector('.bh-n').textContent)); return heads.length > 1 && heads.every((b) => b.querySelector('.sign-m[aria-hidden=true] > .pri')?.dataset.pri === b.querySelector('.bh-n').textContent.toLowerCase()); }));
      await groupBy('focus'); await expand();
      say('grouped by focus, each heading wears its rows’ mark: the late flag in red, the today sun, then each state’s box; Snoozed its moon and Done its tick', await page.evaluate(() => {
        const sign = (key) => document.querySelector(`.bh-fold[data-arg="${key}"]`)?.children[1], red = (el) => getComputedStyle(el).color;
        const flag = sign('work:focus:due'), late = document.querySelector('.row-due[data-over]');
        return flag.matches('.sign-m[data-over]') && !!flag.querySelector('.ico') && red(flag) === red(late) && sign('work:focus:ready').matches('.sign-m:not([data-over])') &&
          ['flight', 'todo', 'waiting', 'maybe'].every((k) => sign(`work:focus:${k}`).querySelector('.st')?.dataset.state === k) &&
          sign('snz').querySelector('.st').dataset.state === 'snz' && sign('done').querySelector('.st').dataset.state === 'done' &&
          new Set([...document.querySelectorAll('.bands .bh-fold')].map((b) => Math.round(b.querySelector('.bh-n').getBoundingClientRect().left))).size === 1; }));
    }
    await close();
  });

  check('main: work list, rail and split', async () => {
    const { page, close, w, text, fades, expand, activity } = await openMain('work');
    say('the Work bar has only ghost actions and no list menu', await page.evaluate(() =>
      !document.querySelector('[data-menu=sets]') && [...document.querySelectorAll('.vh-actions button:not(.options *)')].every((b) => b.matches('.k-button[data-variant=ghost]'))));
    await expand();
    say('Focus puts deadlines before prepared work', (await page.locator('.bands > .band .bh-n').allTextContents()).join('|') === 'Late or due today|Ready or planned today|In flight|Up next|Waiting on others|Maybe');
    say('the open count is the sum of the headings\' counts', Number((await page.locator('.set-count').first().textContent()).match(/\d+/)[0]) === (await page.evaluate(() => [...document.querySelectorAll('.bands .bh-fold')].filter((b) => !['done', 'snz'].includes(b.dataset.arg)).reduce((a, b) => a + Number(b.querySelector('.soft').textContent), 0))));
    say('rows say little until asked', (await page.locator('.row-w').count()) === 0);
    say('inside each band, the day\'s order: Late, then Due today, then Today, then the rest', await page.evaluate(() => [...document.querySelectorAll('.band')].every((b) => { const r = [...b.querySelectorAll('.row:not([data-done]) .row-due')].map((d) => ({ Late: 0, 'Due today': 1, Today: 2 })[d.textContent.trim()] ?? (/^\d{1,2}:\d{2}$/.test(d.textContent.trim()) ? 2 : 3)); return r.every((x, i) => !i || r[i - 1] <= x); })));
    say('a row says what is ready in one drawn sticker after its title, named for its kind', await page.evaluate(() => { const rows = [...document.querySelectorAll('.bands .row')].filter((r) => r.querySelector('.row-k')), kinds = new Set(rows.map((r) => r.querySelector('.row-k .art').dataset.art)); return rows.length >= 4 && kinds.size >= 4 && rows.every((r) => r.querySelectorAll('.row-k').length === 1 && r.querySelector('.row-t').nextElementSibling?.matches('.k-sr,.unread,.row-k') && /^ready-/.test(r.querySelector('.row-k .art').dataset.art) && r.querySelector('.row-k .art').getAttribute('aria-label') && getComputedStyle(r.querySelector('.row-k .art')).backgroundImage.startsWith('url(')); }));
    say('Maybe\'s box holds a question mark', await page.evaluate(() => { const m = document.querySelectorAll('.row .st[data-state="maybe"]'); return m.length > 0 && [...m].every((x) => x.querySelector('.maybe-q')); }));
    if (wide) {
      const r = page.locator('.row').nth(3); await r.hover(); await w(200);
      await r.locator('.row-t').click();
      say('a row redrawn under the pointer keeps its hover action lit (no flicker)', await page.evaluate(() => { const hot = document.querySelector('.row[data-hot] .row-acts'); return !!hot && getComputedStyle(hot).opacity === '1' && !!document.querySelector('.band[data-hot]'); }));
      await page.keyboard.press('Escape'); await w();
      say('the navigation is the pup, Add a to-do, Quick action, three views and the fold: no list of areas', (await page.locator('.side .nav-i').count()) === 6 && (await page.locator('.brand .sky[role="switch"]').count()) === 1);
      const glyphs = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.side .views .nav-i')].map((b) => [b.dataset.arg, b.querySelector('.ico path').getAttribute('d')])));
      const onWork = await glyphs(); await page.keyboard.press('2'); await w(); const onCal = await glyphs(); await page.keyboard.press('1'); await w();
      say('the open view\'s icon is filled, the others drawn in line; every icon has its hairline', onWork.work !== onCal.work && onWork.calendar !== onCal.calendar && onWork.progress === onCal.progress && await page.evaluate(() => [...document.querySelectorAll('.side .ico path')].every((p) => p.getAttribute('stroke') === 'currentColor' && Number(p.getAttribute('stroke-width')) > 0 && p.getAttribute('stroke-linejoin') === 'round')));
      const left = async () => (await page.locator('.work-column').boundingBox()).x;
      const x = await left();
      say('the rail starts unpinned', await page.locator('.app[data-nav=shut] .nav-t[aria-pressed=false]').count() === 1);
      await page.mouse.move(1, 330); await w();
      say('the edge reveals labels without moving the list', await page.locator('.side[data-peek]').count() === 1 && await left() === x);
      await page.mouse.move(700, 500); await w();
      say('the sidebar retreats', !await page.locator('.side[data-peek]').count());
      await page.locator('.nav-t').click(); await page.mouse.move(700, 500); await w();
      say('pinning makes room for navigation', await left() > x && await page.locator('.nav-t').getAttribute('aria-pressed') === 'true');
      await page.keyboard.press('['); await w();
      say('[ restores the rail', await left() === x);
      await page.keyboard.press('['); await w(2000);
      say('the pinned choice is remembered', await page.locator('.app[data-nav=open]').count() === 1 && await page.evaluate(() => !window.__dbDocs || JSON.stringify([...window.__dbDocs.values()]).includes('"navShut":false')));
    }
    say('Work and controls share the list column', await page.evaluate(() => document.querySelector('.work-head').clientWidth === document.querySelector('.bands').offsetWidth));
    await activity();
    say('"Show activity" adds the latest activity to each row, with where it happened', (await page.locator('.row-w').count()) > 5 && (await page.locator('.row-act .row-src').count()) > 3);
    say('long activity gives way in its middle: its last words stay', await page.evaluate(() => { const m = [...document.querySelectorAll('.row-act .mid')].filter((x) => x.querySelector('.mid-t')); return m.length > 2 && m.every((x) => { const a = x.closest('.row-act').getBoundingClientRect(), t = x.querySelector('.mid-t').getBoundingClientRect(); return t.width > 0 && t.right <= a.right + 1 && x.closest('.row').getBoundingClientRect().right >= a.right; }); }));
    await shot(page, 'work-activity');
    await activity();
    await page.locator('.bands .bh-fold').nth(0).click(); await w();
    say('a heading folds its own to-dos', (await page.locator('.bands .band').first().locator('.row').count()) === 0);
    await page.locator('.bands .bh-fold').nth(0).click(); await w();
    say('Work: bands with counts', (await page.locator('.band').count()) >= 4);
    await shot(page, 'work');
    const kb = page.locator('.kb').first(); await kb.click(); await w();
    say('related work nests under its to-do', (await page.locator('.row-kids .kid').count()) > 0);
    say('no faces on rows, nor an area, a type or a tool: a row is its box, title, sticker, time and priority', (await page.locator('.row .k-avatar, .row .area-m, .row .type-m').count()) === 0);
    say('related work hangs from the to-do’s box as a tree, the line touching the box', (await page.locator('.row-kids .kid').count()) > 0 && (await page.evaluate(() => { const kid = document.querySelector('.row-kids .kid'), box = document.querySelector('.row-kids').previousElementSibling.querySelector('.st').getBoundingClientRect(), k = kid.getBoundingClientRect(), up = parseFloat(getComputedStyle(kid, '::before').top); return getComputedStyle(kid, '::before').borderLeftWidth !== '0px' && Math.abs(k.top + up - box.bottom) < 1.5; })));
    await shot(page, 'work-tree');
    await kb.click(); await w();
    const listW = wide ? (await page.locator('.bands').boundingBox()).width : 0;
    if (wide) say('with nothing open, the list keeps its width and the side says so', (await page.locator('.listwrap .nothing').isVisible()) && listW < (await page.locator('.listwrap').boundingBox()).width * 0.72);
    await page.locator('.row-t').nth(2).click(); await w();
    say('a row opens its to-do beside the list, on the same sheet', (await page.locator('.sheet.listwrap[data-open] .panel #card-title').count()) === 1);
    say('the open to-do uses the same top fade', await fades('.panel>.f-top'));
    await shot(page, 'work-open');
    if (wide) {
      say('opening a to-do does not move or resize the list', Math.abs((await page.locator('.bands').boundingBox()).width - listW) < 1);
      const h = page.locator('.split-h'), hb = await h.boundingBox();
      await page.mouse.move(hb.x + hb.width / 2, hb.y + 200); await page.mouse.down(); await page.mouse.move(hb.x + hb.width / 2 + 60, hb.y + 220, { steps: 6 }); await page.mouse.up(); await w();
      say('the divider says its value', Number(await h.getAttribute('aria-valuenow')) > 30 && (await h.getAttribute('aria-valuemax')) === '64');
      say('the line between the list and the to-do drags', Math.abs((await page.locator('.bands').boundingBox()).width - (listW + 60)) < 3);
      await shot(page, 'work-dragged');
      await h.focus(); await page.keyboard.press('ArrowLeft'); await w();
      say('and takes the arrow keys', Math.abs((await page.locator('.bands').boundingBox()).width - (listW + 36)) < 3);
      await page.keyboard.press('Home'); await w();
      say('Home puts the width back', Math.abs((await page.locator('.bands').boundingBox()).width - listW) < 1);
    }
    await page.keyboard.press('Escape'); await w();
    const openBefore = await page.locator('.set-count').first().textContent();
    await page.locator('.row button.st').nth(3).click(); await w(500);
    say('pressing a row\'s mark marks it done, with Undo', (await page.locator('.set-count').first().textContent()) !== openBefore && (await page.locator('ui-toast button', { hasText: 'Undo' }).count()) > 0);
    await page.locator('ui-toast button', { hasText: 'Undo' }).first().click(); await w();
    if (wide) {
      await page.locator('.row').nth(4).hover(); await w();
      say('a row\'s snooze shows when the pointer is over it', (await page.locator('.row').nth(4).locator('.row-acts').evaluate((e) => getComputedStyle(e).opacity)) === '1' && (await page.locator('.row').nth(8).locator('.row-acts').evaluate((e) => getComputedStyle(e).opacity)) === '0');
      await page.locator('.row').nth(4).locator('.row-acts .row-snz').click(); await w(500);
      say('and snoozes to the next working day', /Snoozed until/.test(await page.locator('ui-toast').last().textContent()));
      await page.locator('ui-toast button', { hasText: 'Undo' }).first().click(); await w();
    }
    // round nine row details & tooltip
    say('a row says one thing about time, in one place: late, due today or today', await page.evaluate(() => [...document.querySelectorAll('.bands .row:not([data-done])')].every((r) => r.querySelectorAll('.row-due').length === 1 && r.querySelectorAll('.row-due .ico').length <= 1) && [...document.querySelectorAll('.bands .row-due')].some((d) => /^(Late|Due today|Today|\d{1,2}:\d{2})$/.test(d.textContent.trim()))));
    say('only high priority shows on a row: three inked bars, in one column at the row\'s end', await page.evaluate(() => { const m = [...document.querySelectorAll('.bands .row .pri')]; return m.length > 0 && m.every((el) => el.dataset.pri === 'high') && new Set(m.map((el) => Math.round(el.getBoundingClientRect().right))).size === 1; }));
    say('a heading\'s grey bar is exactly as wide as a row under the pointer, and its action is a small one, centred on the heading', await page.evaluate(() => { const h = document.querySelector('.bands .bh').getBoundingClientRect(), r = document.querySelector('.bands .row').getBoundingClientRect(), b = document.querySelector('.bands .bh .k-button')?.getBoundingClientRect(); return Math.abs(h.left - r.left) < 1 && Math.abs(h.right - r.right) < 1 && (!b || (b.height < h.height && b.right <= h.right && Math.abs((b.top - h.top) - (h.bottom - b.bottom)) < 1)); }));
    if (wide) {
      await page.locator('.bands .row').first().hover(); await w();
      say('a row\'s fill stays 4 px or more from the band heading\'s fill and from the open row\'s', await page.evaluate(() => { const fill = (r) => { const b = r.getBoundingClientRect(), cs = getComputedStyle(r, '::before'); return cs.backgroundColor === 'rgba(0, 0, 0, 0)' ? null : { top: b.top + parseFloat(cs.top), bottom: b.bottom - parseFloat(cs.bottom) }; }; const rows = [...document.querySelectorAll('.bands .row')], h = document.querySelector('.bands .bh').getBoundingClientRect(), f = fill(rows[0]); return !!f && f.top - h.bottom >= 3.5 && rows.every((r, k) => { const a = fill(r), b = rows[k + 1] && fill(rows[k + 1]); return !a || !b || b.top - a.bottom >= 3.5; }); }));
      await page.locator('.bands .row').nth(5).hover(); await w();
      say('under the pointer a row offers a small moon and the word, on a fade', (await text('.bands .row:hover .row-snz')).trim() === 'Snooze' && /gradient/.test(await page.locator('.bands .row:hover .row-acts').evaluate((el) => getComputedStyle(el).backgroundImage)));
    }
    await page.locator('.vh [data-do="fetched"]').hover(); await w(700);
    say('the ball explains its count in a tooltip', (await page.locator('.tip').isVisible()) && /new/.test(await text('.tip')));
    say('and a screen reader is told the same words while it shows', await page.evaluate(() => { const el = document.querySelector('[data-tip]'), id = el?.getAttribute('aria-describedby')?.split(' ').pop(); return !!el && (el.getAttribute('aria-label') === el.dataset.tip || document.getElementById(id)?.textContent === el.dataset.tip); }));
    await page.mouse.move(700, 500); await w();
    say('the tooltip goes when the pointer does', await page.locator('.tip').isHidden());
    await close();
  });

  check('main: progress shelf, spotlight, folders and cards', async () => {
    const { page, close, w, title, text, fades } = await openMain('progress');
    await page.locator('.nav-i', { hasText: 'Track progress' }).click(); await w();
    const moving = () => page.evaluate(() => document.getAnimations().filter((a) => a.constructor.name === 'Animation' && a.playState === 'running').length);
    const still = await moving();
    await page.evaluate(() => document.querySelector('.shelf').scrollIntoView({ block: 'center' }));
    await new Promise((r) => setTimeout(r, 150)); // real time: WAAPI animations run on the document timeline
    const anims = await page.evaluate(() => document.getAnimations().filter((a) => a.constructor.name === 'Animation').length);
    const animEnd = Date.now() + 3500;
    while (await moving() > 0 && Date.now() < animEnd) await new Promise((r) => setTimeout(r, 60));
    say(`nothing moves as the page opens; the done stickers land once as the shelf first comes into view (${anims} animations), and it ends`, still === 0 && anims > 5 && (await moving()) === 0);
    await page.evaluate(() => { document.querySelector('.report>.prog').scrollTop = 0; }); await w();
    const rec = (r = '7') => page.evaluate((r) => {
      const d = JSON.parse(document.getElementById('today-data').textContent), day = (n) => { const x = new Date(`${d.today}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }, mon = -((new Date(`${d.today}T12:00:00Z`).getUTCDay() + 6) % 7);
      const from = day(r === 'week' ? mon : r === '14' ? -13 : r === 'weeks' ? mon - 28 : -6), done = d.closed.filter((x) => x.day >= from), per = {};
      for (const x of done) per[x.day] = (per[x.day] || 0) + 1;
      const spot = done.filter((x) => x.impact === 'high' && x.moved).sort((a, b) => b.day.localeCompare(a.day))[0] || null;
      return { n: done.length, high: done.filter((x) => x.impact === 'high').length, spot, areas: new Set(done.map((x) => x.area || '')).size, met: d.met.filter((m) => m.day >= from).length, best: Math.max(0, ...Object.values(per)), wkCols: -mon + 1,
        withPrs: done.find((x) => (x.prs || []).length) || null, byArea: Object.fromEntries([...new Set(done.map((x) => x.area || ''))].map((a) => [a, done.filter((x) => (x.area || '') === a).length])) };
    }, r);
    const R = await rec(), openNow = Number((await page.locator('.nav-i', { hasText: 'Work' }).locator('.soft').textContent()).trim());
    const card = page.locator('#pcard'), cardUp = () => card.evaluate((c) => c.matches(':popover-open'));
    const cardTitle = async () => (await card.locator('.pc-h strong').textContent()).trim();
    const pin = async (sel) => { const el = typeof sel === 'string' ? page.locator(sel).first() : sel; await el.scrollIntoViewIfNeeded(); await el.click(); await w(250); };
    const away = async () => { await page.keyboard.press('Escape'); await page.mouse.move(1, 1); await w(200); };
    say(`Track progress opens on the spotlight: the latest high-impact done to-do with evidence, its headline the claim (${R.spot?.moved.headline})`, !!R.spot && (await text('.pg-hero .claim')).trim() === R.spot.moved.headline && (await page.locator('.pocket[data-big] .jacket').count()) === 1 && (await text('.pocket[data-big] .pk-name b')).trim() === R.spot.area);
    say('nine parts, one under the other across the sheet, each with one claim', await page.evaluate(() => { const s = [...document.querySelectorAll('.prog > .pg')], r = s.map((el) => el.getBoundingClientRect()); return s.length === 9 && s.every((el) => el.querySelectorAll('h2.claim').length === 1 && el.querySelector('h2.claim').textContent.trim()) && r.every((x, i) => Math.abs(x.left - r[0].left) < 1 && Math.abs(x.width - r[0].width) < 1 && (!i || x.top >= r[i - 1].bottom - 1)); }));
    await page.locator('[data-do="prproof"]').click(); await w(500);
    say('the spotlight\'s message opens in place: who said it, their words, the to-do as a link, and the way to the message itself', (await page.locator('#pr-proof').isVisible()) && (await text('#pr-proof blockquote')).includes(R.spot.moved.quote) && (await text('#pr-proof .op-who b')) === R.spot.moved.person && (await text('#pr-proof .todo-l .todo-t')) === R.spot.title && (await page.locator('#pr-proof a[target=_blank]').getAttribute('href')) === R.spot.moved.url && (await page.locator('[data-do="prproof"][aria-controls]').getAttribute('aria-expanded')) === 'true');
    await shot(page, 'progress-proof');
    {
      await page.locator('.rack[data-solo] .pk-name').click(); await w(600);
      const f = await page.evaluate(() => { const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top, p = document.getElementById('pr-folder'), r = p.getBoundingClientRect(), report = document.querySelector('.report>.prog'); return { card: p.parentElement === report.parentElement && p.parentElement.matches('.k-card.sheet'), beside: r.left >= report.getBoundingClientRect().right - 1, proof: hit(r, document.getElementById('pr-proof').getBoundingClientRect()), say: hit(r, document.querySelector('.spot').getBoundingClientRect()), rack: [...document.querySelectorAll('.rack:not([data-solo]) .pocket')].some((x) => hit(r, x.getBoundingClientRect())), split: !!document.querySelector('.report>.split-h[role="separator"]') }; });
      say('the spotlight\'s folder opens beside the report in the same card, a separator between them: it covers neither the message nor the other folders', f.card && f.beside && f.split && !f.proof && !f.say && !f.rack);
      await shot(page, 'progress-featured-folder');
      await page.locator('#pr-folder [data-do="prshut"]').click(); await w();
    }
    await page.locator('[data-do="prproof"][aria-controls]').click(); await w();
    say('pressed again, the message is put away', (await page.locator('#pr-proof').count()) === 0);
    const claimed = (await text('.pg-wins .claim')).trim().match(/^(\d+) done, (\d+) with high impact$/);
    say(`what was done is counted from the record: ${R.n} done in 7 days, ${R.high} with high impact`, !!claimed && Number(claimed[1]) === R.n && Number(claimed[2]) === R.high);
    say('the shelf: as many stickers as the record has done in 7 days, a column for each of the seven days, each counting its own', (await page.locator('.shelf .stk[data-keys]').count()) === R.n && await page.evaluate(() => { const cols = [...document.querySelectorAll('.sh-col')]; return cols.length === 7 && cols.every((c) => Number(c.querySelector('.sh-day b').textContent) === c.querySelectorAll('.stk').length); }));
    say('a sticker each, one size across the shelf, a star on each that mattered', await page.evaluate(() => new Set([...document.querySelectorAll('.shelf .stk')].map((s) => s.offsetHeight)).size === 1) && (await page.locator('.shelf .stk .art[data-art="star"]').count()) === R.high);
    say(`each of the ${R.met} working days the record holds meetings for is focused or scattered, and the key adds up`, (await page.locator('.sh-day .fdot[data-focus]').count()) === R.met && await page.evaluate((n) => { const [a, b] = [...document.querySelectorAll('.fkey')].map((k) => k.textContent.match(/\d+/g).map(Number)); return a[1] === n && a[0] + (b ? b[0] : 0) === n; }, R.met));
    say('the period and dates sit at the right of the title', await page.evaluate(() => document.querySelector('.vh [data-menu=ranges]').getBoundingClientRect().left > document.querySelector('.vh h1').getBoundingClientRect().right));
    say('the level and what was earned are drawings from the sticker set, an area its folder', /^(Warm-up|Bronze|Silver|Gold|Trophy|Diamond) week$/.test((await text('.pg-awards .claim')).trim()) && (await page.locator('.medal .art[data-art]').count()) === 1 && (await page.locator('.bdg').count()) > 0 && (await page.locator('.bdg > .art[data-art]').count()) === (await page.locator('.bdg').count()) && (await page.locator('.shelf .stk .art-f .folder').count()) > 0 && await page.evaluate(() => getComputedStyle(document.querySelector('.medal .art')).backgroundImage.startsWith('url(')));
    say(`every badge is earned, none empty (${await page.locator('.bdg').count()})`, await page.evaluate(() => [...document.querySelectorAll('.bdg b')].every((c) => /[1-9]/.test(c.textContent))));
    {
      const before = await page.evaluate(() => { const v = document.querySelector('.report>.prog'); v.scrollTop = 1600; return { header: document.querySelector('.vh').getBoundingClientRect().top, top: v.scrollTop, scrolls: v.scrollHeight > v.clientHeight + 400 }; }); await w();
      say('the Progress card scrolls inside the frame and the header stays put', await fades('.vh') && before.scrolls && before.top > 0 && await page.evaluate((top) => { const h = document.querySelector('.vh').getBoundingClientRect(), v = document.getElementById('view'), s = document.querySelector('.report>.prog'); return h.top === top && h.bottom >= s.getBoundingClientRect().top && h.bottom - s.getBoundingClientRect().top <= 12 && !v.scrollTop && s.scrollTop > 0 && getComputedStyle(s).overflowY === 'auto'; }, before.header));
      await page.evaluate(() => { document.querySelector('.report>.prog').scrollTop = 0; }); await w();
    }
    say('nothing runs past the sheet\'s sides', await page.evaluate(() => { const s = document.querySelector('.report>.prog').getBoundingClientRect(); return [...document.querySelectorAll('.prog *')].every((el) => { const r = el.getBoundingClientRect(); return !r.width || (r.left >= s.left - 1 && r.right <= s.right + 1); }); }));
    { const t = await page.evaluate(() => ({ groups: [...document.querySelectorAll('.prog [data-rove]')].every((g) => [...g.querySelectorAll('[data-mark]')].filter((m) => m.tabIndex === 0).length === 1), stops: [...document.querySelectorAll('#view :is(a[href],button,[tabindex])')].filter((el) => el.tabIndex >= 0 && !el.disabled && !el.closest('[hidden],[inert]') && el.offsetParent).length, reach: [...document.querySelectorAll('.prog [data-card]')].every((el) => el.matches('button') && (el.tabIndex === 0 || el.closest('[data-rove]'))) }));
      say(`a keyboard reaches every object that has a card: each picture is one tab stop with the arrow keys inside it (${t.stops} stops from the header to the footer)`, t.groups && t.reach && t.stops <= 44); }
    await page.mouse.move(1, 1);
    await page.locator('.shelf .stk').first().focus(); await page.keyboard.press('ArrowRight'); await w(300);
    say('the arrow keys move between a picture\'s objects, and the one in focus shows its card', await page.evaluate(() => { const a = document.activeElement; return a?.matches('.shelf .stk') && a === document.querySelectorAll('.shelf .stk')[1] && a.tabIndex === 0 && a.getAttribute('aria-expanded') === 'true' && a.getAttribute('aria-controls') === 'pcard'; }) && await cardUp());
    await page.keyboard.press('Enter'); await w(300);
    say('Enter pins the card and goes into it; Escape puts it away and gives the object its focus back', await page.evaluate(() => !!document.activeElement?.closest('#pcard')) && (await page.keyboard.press('Escape'), await w(200), !(await cardUp())) && await page.evaluate(() => document.activeElement === document.querySelectorAll('.shelf .stk')[1]));
    await page.mouse.move(1, 1); await page.mouse.down(); await page.mouse.up(); await w();
    {
      const kinds = await page.evaluate(() => { const seen = {}; for (const el of document.querySelectorAll('.prog [data-card]')) (seen[el.dataset.card.split(':')[0]] ||= []).push(el.dataset.card); return Object.values(seen).map((l) => l[Math.min(1, l.length - 1)]); });
      const bad = [];
      for (const key of kinds) {
        await pin(`.prog [data-card="${key.replace(/"/g, '\\"')}"]`);
        const c = await card.evaluate((c) => { const r = c.getBoundingClientRect(), s = document.querySelector('.prog').getBoundingClientRect(), text = c.textContent; return { up: c.matches(':popover-open'), links: c.querySelectorAll('[data-do="open"],[data-do="completed"]').length, nested: c.querySelectorAll('[data-card]').length, inside: r.left >= s.left && r.right <= s.right && r.top >= s.top - 1 && r.bottom <= s.bottom + 1, off: (() => { const a = document.querySelector('.prog [aria-controls="pcard"]'), o = (a.closest('.pocket') || a).getBoundingClientRect(); return r.right <= o.left || r.left >= o.right || r.bottom <= o.top || r.top >= o.bottom; })(), clear: (() => { const h = document.querySelector('.prog [aria-controls="pcard"]')?.closest('.pg')?.querySelector('.claim')?.getBoundingClientRect(); return !h || r.right <= h.left || r.left >= h.right || r.bottom <= h.top || r.top >= h.bottom; })(), none: /Nothing done|^[^·]*· \d+ open0 came in0 done/.test(text) }; });
        if (!c.up || c.nested || !c.inside || !c.off || !c.clear || (!c.links && !c.none)) bad.push(`${key}: ${JSON.stringify(c)}`);
        await away();
      }
      say(`each of the ${kinds.length} kinds of card opens inside the sheet, clear of the object it is for and of its own part's claim, names its to-dos as links to them in Work, and holds no card of its own${bad.length ? ` (${bad.join('; ')})` : ''}`, kinds.length >= 15 && !bad.length);
    }
    {
      const stk = page.locator('.shelf .stk').nth(3), named = (await stk.getAttribute('aria-label')).split(', done ')[0];
      await pin(stk);
      say('a sticker pressed pins its card: the one to-do, as a link', (await cardUp()) && (await card.locator('.todo-l').count()) === 1 && (await card.locator('.todo-l .todo-t').textContent()).trim() === named && (await stk.getAttribute('aria-expanded')) === 'true');
      await shot(page, 'progress-sticker');
      await card.locator('.todo-l').click(); await w(500);
      say('the link opens that to-do in Work, and the card is gone', (await page.locator('.panel #card-title').count()) === 1 && (await title()).trim() === named && !(await cardUp()));
      await page.keyboard.press('Escape'); await w(); await page.keyboard.press('3'); await w(700);
    }
    {
      const name = page.locator('.rack:not([data-solo]) .pk-name').first(), area = (await name.locator('b').textContent()).trim();
      await page.locator('.rack:not([data-solo]) .pk-art').first().hover(); await w(600);
      say('pointing at a folder shows its card: who it was with, its stickers, done against open, and the way into the folder', (await cardUp()) && (await cardTitle()) === area && (await card.locator('.strip-l').count()) === Math.min(8, R.byArea[area]) && (await card.locator('[data-do="prshow"]').count()) === 1 && (await card.locator('.stats-track i').count()) === 2);
      await shot(page, 'progress-folder-card');
      await page.mouse.move(700, 150); await w(500);
      say('and the card goes when the pointer leaves', !(await cardUp()));
      await name.click(); await w(500);
      say(`a folder opens beside the report: its count of to-dos done in ${area} (${R.byArea[area]}), each one shown a link`, (await page.locator('#pr-folder').isVisible()) && Number(await text('#pr-folder .dr-summary .soft')) === R.byArea[area] && (await page.locator('#pr-folder .todo-l').count()) === await page.evaluate((n) => { const sizes = [...document.querySelectorAll('#pr-folder .dr-group .kb')].map((k) => Number(k.textContent)); return !sizes.length ? (n > 10 ? 8 : n) : sizes.reduce((a, k) => a + (n > 10 && k > 4 ? 3 : k), 0); }, R.byArea[area]) && (await name.getAttribute('aria-expanded')) === 'true');
      await shot(page, 'progress-folder');
      say('the folder\'s to-dos stand under the project each belongs to, the counts adding up and what has none last; what they point at is listed once, as Work lists related work and links', await page.evaluate((n) => { const p = document.getElementById('pr-folder'), groups = [...p.querySelectorAll('.dr-group')], names = groups.map((g) => g.querySelector('.proj-o b').textContent.trim()), links = [...p.querySelectorAll('.dr-points a.rel')], said = Number(p.querySelector('.dr-points .sec-l .soft')?.textContent || 0); return groups.length > 0 && (groups.reduce((a, g) => a + Number(g.querySelector('.kb').textContent), 0) === n && (!names.includes('No project') || names.at(-1) === 'No project') && groups.every((g) => g.querySelector('.todo-ls li .st[data-state="done"]'))) && said > 0 && links.length === Math.min(said, said > 10 ? 8 : said) && [...p.querySelectorAll('.dr-high .art')].length === [...p.querySelectorAll('.todo-l .dr-high[role=img]')].length && new Set(links.map((a) => a.href)).size === links.length; }, R.byArea[area]));
      const first = (await page.locator('#pr-folder .todo-l .todo-t').first().textContent()).trim();
      await page.locator('#pr-folder .todo-l').first().click(); await w(500);
      say('a to-do in the opened folder opens in Work', (await page.locator('.panel #card-title').count()) === 1 && (await title()).trim() === first);
      await page.keyboard.press('Escape'); await w(); await page.keyboard.press('3'); await w(700);
      say('the folder has a project to open', (await page.locator('#pr-folder .proj-o[data-do="prproject"]').count()) > 0);
      {
        const kb = page.locator('#pr-folder .kb[data-do="prfold"]').first(), rows = await page.locator('#pr-folder .todo-l').count(), own = Number(await kb.textContent());
        await kb.click(); await w(300);
        say('a project\'s count folds its to-dos away, and brings them back', (await page.locator('#pr-folder .kb[data-do="prfold"]').first().getAttribute('aria-expanded')) === 'false' && (await page.locator('#pr-folder .todo-l').count()) === rows - own);
        await page.locator('#pr-folder .kb[data-do="prfold"]').first().click(); await w(300);
        const pill = page.locator('#pr-folder .dr-points .pills [data-do="prtool"]:not([data-arg="*"])').first();
        if (await pill.count()) { const want = Number(await pill.locator('.soft').textContent()); await pill.click(); await w(300); say('a tool\'s pill keeps only that tool\'s links, as many as it says', (await page.locator('#pr-folder .dr-points a.rel').count()) === Math.min(want, want > 10 ? 8 : want)); await page.locator('#pr-folder .dr-points .pills [data-arg="*"]').click(); await w(300); }
        const project = (await page.locator('#pr-folder .proj-o[data-do="prproject"] b').first().textContent()).trim();
        await page.locator('#pr-folder .proj-o[data-do="prproject"]').first().click(); await w(500);
        say('a project\'s name opens the project: its own to-dos and what they point at, with the way back to the area', (await text('#pr-folder .op-h b')).trim() === project && (await page.locator('#pr-folder .dr-back').count()) === 1 && (await page.locator('#pr-folder .todo-l').count()) > 0 && (await page.locator('#pr-folder .dr-group').count()) === 0);
        await shot(page, 'progress-project');
        await page.locator('#pr-folder [data-do="prback"]').click(); await w(500);
        say('and the way back returns to the area', (await text('#pr-folder .op-h b')).trim() === area);
      }
      await page.locator('#pr-folder [data-do="prshut"]').click(); await w();
      await name.click(); await w(400); await page.keyboard.press('Escape'); await w(300);
      say('Escape closes the folder too', (await page.locator('#pr-folder').count()) === 0);
      say('the folder closes from its own corner', (await page.locator('#pr-folder').count()) === 0);
    }
    if (await page.locator('.bdg[data-card="b:best"]').count()) {
      await pin('.bdg[data-card="b:best"]');
      say(`a badge's card names the to-dos it counts (best day: ${R.best})`, (await card.locator('.strip-l').count()) === Math.min(8, R.best) && new RegExp(`· ${R.best} done$`).test(await cardTitle()) && new RegExp(`^${R.best} on `).test((await text('.bdg[data-card="b:best"] b')).trim()));
      await shot(page, 'progress-badge'); await away();
    }
    if (R.withPrs) {
      await pin(`.stk[data-card="k:${R.withPrs.id}"]`);
      say(`a to-do that merged pull requests links them from its card, and says it was closed in GitHub (${R.withPrs.prs.length})`, (await card.locator('a.k-chip[href^="https://github.com/"]').count()) === Math.min(3, R.withPrs.prs.length) && /Closed in GitHub/.test(await card.textContent()) && (await page.locator('.tally-b[data-card="tool:github"]').count()) === 1);
      await away();
    }
    say('how fast things closed: a row for each time it took, every done to-do in one of them', await page.evaluate((n) => [...document.querySelectorAll('.time b')].reduce((a, b) => a + Number(b.textContent), 0) === n, R.n) && /^(Half closed|Closed|No closing)/.test((await text('.pg-speed .claim')).trim()));
    say('done against open by area and by type: a row each, a folder a to-do, and each row says its counts', (await page.locator('.wing').count()) === 2 && (await page.locator('.wing').first().locator('.wg-row').count()) >= 6 && await page.evaluate((n) => { const [a, t] = [...document.querySelectorAll('.wing')]; const said = (w) => [...w.querySelectorAll('.wg-row')].map((r) => r.getAttribute('aria-label').match(/, (\d+) done, (\d+) open$/)); return [a, t].every((w) => said(w).every(Boolean) && said(w).reduce((x, m) => x + Number(m[1]), 0) === n && w.querySelectorAll('.wg-run[data-side="done"] .art-f').length === n); }, R.n) && /^Most (done|open)/.test((await text('.pg-compare .claim')).trim()));
    {
      const lv = await page.evaluate(() => [...document.querySelectorAll('.stack b')].map((b) => Number(b.textContent)));
      const said = (await text('.pg-pile .claim')).trim(), net = lv.at(-1) - lv[0];
      say(`the pile is a stack for the day before and one for each day, the last what Work counts (${lv[0]} then, ${lv.at(-1)} now), and the claim is their difference`, lv.length === 8 && lv.at(-1) === openNow && said === (net > 0 ? `The pile is ${net} heavier` : net < 0 ? `The pile is ${-net} lighter` : 'The pile is the same size'));
      await page.locator('.stacks .pt').nth(3).hover(); await w(700);
      say('pointing at a day\'s stack says what came in and what was done that day', (await cardUp()) && /· \d+ open$/.test(await cardTitle()) && /\d+ came in/.test(await card.textContent()) && /\d+ done/.test(await card.textContent()));
      await page.mouse.move(1, 1); await w(400);
      const flow = (await text('.pg-pile .k-chip')).match(/^(\d+) came in · (\d+) done(?: · ([+−]\d+) unexplained)?$/);
      say('what moved the pile adds up: came in, less done, and what neither explains said as such', !!flow && Number(flow[1]) - Number(flow[2]) + (flow[3] ? Number(flow[3].replace('−', '-')) : 0) === net);
    }
    say('every open to-do is one folder under its state, and each state wears its mark and its name as Work does', (await page.locator('.tickets .tk').count()) === openNow && (await text('.pg-board .claim')).trim() === `${openNow} open` && await page.evaluate((n) => { const NAME = { todo: 'Not started', flight: 'In flight', waiting: 'Waiting', maybe: 'Maybe' }, h = [...document.querySelectorAll('.tray-s h3')]; return h.length >= 3 && h.every((x) => { const s = x.querySelector('.pic .st')?.dataset.state; return NAME[s] && x.textContent.startsWith(NAME[s]) && Number(x.querySelector('.soft').textContent) === x.parentElement.querySelectorAll('.tk').length; }) && h.reduce((a, x) => a + Number(x.querySelector('.soft').textContent), 0) === n; }, openNow));
    {
      const old = Number((await text('.pg-old .claim')).match(/^(\d+) open over a week$/)?.[1]);
      say(`what has been open over a week is a calendar page each, oldest first (${old})`, old > 0 && (await page.locator('.leaf').count()) === old && await page.evaluate(() => { const a = [...document.querySelectorAll('.leaf b')].map((b) => parseInt(b.textContent, 10)); return a.every((v, i) => v > 7 && (!i || v <= a[i - 1])); }));
      await pin(page.locator('.leaf').first());
      say('a calendar page\'s card says how long, the area, the to-do as a link and where it stands, and never covers its own part\'s claim', /^\d+ days open$/.test(await cardTitle()) && (await card.locator('.todo-l').count()) === 1 && (await card.locator('.pic .st').count()) === 1 && await page.evaluate(() => { const c = document.getElementById('pcard').getBoundingClientRect(), h = document.querySelector('.pg-old .claim').getBoundingClientRect(); return c.right <= h.left || c.left >= h.right || c.bottom <= h.top || c.top >= h.bottom; }));
      await shot(page, 'progress-page'); await away();
    }
    say('nothing in a fold, and no accent: the stickers carry the colour', (await page.locator('.prog .fold, .prog ui-collapsible').count()) === 0 && (await page.locator('#view .k-button[data-variant="accent"]').count()) === 0);
    await shot(page, 'progress', true);
    await w(1500);
    say('a second look is still: nothing lands again when the view is drawn again', (await moving()) === 0);
    say('what was seen is kept in the page\'s private store with the person\'s other settings (winSeen), so the next sitting lands nothing', await page.evaluate(() => !window.__dbDocs || /"winSeen":\{"keys":\["[^"]+"/.test(JSON.stringify([...window.__dbDocs.values()]))));
    {
      const tk = page.locator('.tickets .tk').last(), named = (await tk.getAttribute('aria-label')).split(', ')[0];
      await pin(tk); await card.locator('.todo-l').click(); await w(500);
      say('an open to-do\'s folder leads to it in Work', (await page.locator('.panel #card-title').count()) === 1 && (await title()).trim() === named);
      await page.keyboard.press('Escape'); await w(); await page.keyboard.press('3'); await w(700);
    }
    {
      const row = page.locator('.wing').first().locator('.wg-row').nth(1), area = (await row.locator('.wg-pivot > span').last().textContent()).trim();
      await pin(row);
      say('an area\'s row shows its card: done against open, its states in their marks', (await cardTitle()) === area && (await card.locator('.stats-track i').count()) === 2 && (await card.locator('.k-chip .st, .art[data-art="broom"]').count()) > 0);
      await card.locator('[data-do="go"]').click(); await w(500);
      say('and goes to its area in Work, which keeps its folder', (await text('.set-name')) === area && (await page.locator('.vh h1 .area-m .folder').count()) === 1);
      await page.keyboard.press('3'); await w(700);
    }
    {
      const row = page.locator('.wing').nth(1).locator('.wg-row').nth(2), type = (await row.locator('.wg-name').textContent()).trim();
      await pin(row); const left = await page.evaluate(() => document.querySelector('.report>.prog').scrollTop);
      await card.locator('[data-do="go"]').click(); await w(600);
      const there = await page.evaluate((type) => { const b = [...document.querySelectorAll('.bands .band')].find((x) => x.querySelector('.bh-n')?.textContent.trim() === type), list = document.querySelector('.bands').getBoundingClientRect(); return { open: b?.querySelector('.bh-fold')?.getAttribute('aria-expanded') === 'true', rows: b?.querySelectorAll('.row').length || 0, top: b ? Math.round(b.getBoundingClientRect().top - list.top) : -1 }; }, type);
      say(`"See it in Work" from a work type lands on that type's group, open and at the top of the list (${type})`, there.open && there.rows > 0 && there.top >= 0 && there.top < 80);
      await page.keyboard.press('3'); await w(700);
      const back = await page.evaluate(() => ({ top: document.querySelector('.report>.prog').scrollTop, card: document.getElementById('pcard').hasAttribute('data-pinned') && document.getElementById('pcard').matches(':popover-open') }));
      say(`back from Work, Track progress is where it was left (${Math.round(left)} px down), with no card pinned`, left > 500 && Math.abs(back.top - left) < 2 && !back.card);
      await page.mouse.move(700, 70); await w(300);
    }
    {
      const stk = page.locator('.shelf .stk').nth(2); await stk.scrollIntoViewIfNeeded(); const b = await stk.boundingBox(), scale = () => stk.locator('.tile').evaluate((x) => Number(getComputedStyle(x).scale) || 1), fill = () => stk.evaluate((x) => getComputedStyle(x).backgroundColor);
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 3 }); await w(500); const over = await scale(), bare = await fill();
      await page.mouse.down(); await w(300); const held = await scale(); await page.mouse.up(); await w(400); const pinned = await scale(), under = await fill();
      say(`a sticker held down keeps its size (${held}, ${over} under the pointer, ${pinned} pinned), and a pinned one has the quiet fill`, held === over && over > 1 && pinned > 1 && under !== bare && under !== 'rgba(0, 0, 0, 0)');
      await away();
      say('the Start stack, which has no card, does not answer the pointer like a button', await page.evaluate(() => { const li = document.querySelector('.stacks li.pt:not([data-before])'); return !!li && getComputedStyle(li).cursor === 'default'; }));
      say('the sheet has no rim layer that scrolls through its content, and its closing tools say what their number is', await page.evaluate(() => { const s = document.querySelector('.report>.prog'), card = s.parentElement, t = document.querySelector('.pg-wins .tally'); return getComputedStyle(s, '::before').content === 'none' && getComputedStyle(s, '::after').content === 'none' && card.scrollHeight <= card.clientHeight + 1 && s.scrollHeight > s.clientHeight && (!t || t.querySelectorAll('.tally-b').length > 1 || /^[\d,]+ closed in$/.test(t.querySelector('.tally-w')?.textContent.trim() || '')); }));
    }
    const rescue = page.locator('.pg-old [data-do="walkold"]');
    if (await rescue.count()) { const n = Number((await rescue.getAttribute('aria-label')).match(/\d+/)[0]); await rescue.click(); await w(); say(`the oldest ${n} become a walk to go through`, (await page.locator('.hello.chunk').count()) === 1 && (await page.locator('.index .ix').count()) === n); await shot(page, 'walk-oldest'); }
    await close();
  });

  check('main: progress ranges, five weeks and older finishes', async () => {
    const { page, close, w, text, choose } = await openMain('progress-ranges');
    await page.locator('.nav-i', { hasText: 'Track progress' }).click(); await w();
    const rec = (r = '7') => page.evaluate((r) => {
      const d = JSON.parse(document.getElementById('today-data').textContent), day = (n) => { const x = new Date(`${d.today}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }, mon = -((new Date(`${d.today}T12:00:00Z`).getUTCDay() + 6) % 7);
      const from = day(r === 'week' ? mon : r === '14' ? -13 : r === 'weeks' ? mon - 28 : -6), done = d.closed.filter((x) => x.day >= from);
      return { n: done.length, wkCols: -mon + 1 };
    }, r);
    const R = await rec();
    const card = page.locator('#pcard'), cardUp = () => card.evaluate((c) => c.matches(':popover-open'));
    const cardTitle = async () => (await card.locator('.pc-h strong').textContent()).trim();
    const pin = async (sel) => { const el = typeof sel === 'string' ? page.locator(sel).first() : sel; await el.scrollIntoViewIfNeeded(); await el.click(); await w(250); };
    const away = async () => { await page.keyboard.press('Escape'); await page.mouse.move(1, 1); await w(200); };
    const pickRange = (k) => choose('ranges', `[data-arg="${k}"]`);
    const seen = async () => ({ big: Number((await text('.pg-wins .claim')).match(/\d+/)?.[0]), cols: await page.locator('.sh-col').count(), sum: await page.evaluate(() => [...document.querySelectorAll('.sh-day b, .wk b')].reduce((a, b) => a + (Number(b.textContent) || 0), 0)), head: (await text('[data-menu=ranges] strong')).trim(), dates: (await text('.vh .range')).trim(), lv: (await text('.pg-awards .claim')).trim(), stacks: await page.locator('.stacks > li').count(), came: await page.evaluate(() => { const total = Number(document.querySelector('.pg-arrive .claim').textContent.match(/of (\d+)|^(\d+) came/)?.slice(1).find(Boolean)); return { total, groups: [...document.querySelectorAll('.stream>b')].reduce((a, b) => a + Number(b.textContent.match(/\d+/)[0]), 0), tools: [...document.querySelectorAll('.pg-arrive .tally-b b')].reduce((a, b) => a + Number(b.textContent), 0) }; }) });
    const d7 = await seen();
    say(`what came in adds up three ways: the claim, who started it and the tool it came through (${d7.came.total})`, d7.came.total > 0 && d7.came.groups === d7.came.total && d7.came.tools === d7.came.total && (await page.locator('.coins .coin').count()) === d7.came.total);
    await pickRange('week'); const wk = await seen(), want = { week: await rec('week'), 14: await rec('14'), weeks: await rec('weeks') };
    say(`the range switch, this week: ${wk.big} done since Monday, a column for each day so far`, wk.big === want.week.n && wk.sum === wk.big && wk.cols === R.wkCols && wk.stacks === wk.cols + 1 && wk.head === 'This week' && /^\d+.*[A-Za-z]$/.test(wk.dates));
    await pickRange('14'); const d14 = await seen();
    say(`14 days: ${d14.big} done, a column for every day in two shelves of a week, weekends too, the level is the pace`, d14.big === want[14].n && d14.sum === d14.big && d14.cols === 14 && (await page.locator('.shelf').count()) === 2 && d14.stacks === 15 && d14.head === '14 days' && /^\d+.*[A-Za-z]$/.test(d14.dates) && / pace$/.test(d14.lv));
    say(`every count follows the range: what came in still adds up (${d14.came.total})`, d14.came.groups === d14.came.total && d14.came.tools === d14.came.total);
    await pickRange('weeks'); const w5 = await seen();
    say(`5 weeks: ${w5.big} done, a row for each week, the last one this week`, w5.big === want.weeks.n && w5.sum === w5.big && (await page.locator('.weeks .wk').count()) === 5 && w5.stacks === 6 && w5.head === '5 weeks' && /^\d+.*[A-Za-z]$/.test(w5.dates) && (await page.locator('.weeks .wk').last().textContent()).startsWith('Now') && w5.big > want[14].n);
    say('weeks before the record began are hatched and said, never counted as zero', (await page.locator('.wk[data-before]').count()) >= 1 && (await text('.wk[data-before] b')) === '–' && (await page.locator('.pt[data-before]').count()) >= 1 && /Before Fetch kept a record/.test(await text('.pg-wins .fkeys')) && await page.evaluate(() => getComputedStyle(document.querySelector('.wk[data-before] .wk-bar')).backgroundImage.includes('repeating-linear-gradient')));
    await shot(page, 'progress-5-weeks');
    await page.locator('[data-menu=ranges]').click(); await w();
    say('the range previews cover the exact days through today, with a quiet selected row and no pointer ring', await page.evaluate((n) => {
      const pop = document.querySelector('[data-options=ranges]'), rows = [...pop.querySelectorAll('.option')];
      return rows.length === 4 && rows.every((r, i) => r.querySelectorAll('.range-grid [data-in]').length === [n, 7, 14, 28 + n][i] &&
        r.querySelector('.range-grid [data-in][data-today]')) && getComputedStyle(document.activeElement).outlineStyle === 'none' &&
        getComputedStyle(rows[3]).backgroundColor === getComputedStyle(document.querySelector('.pills [aria-pressed=true]') || rows[3]).backgroundColor;
    }, R.wkCols));
    await shot(page, 'progress-ranges');
    await page.keyboard.press('Escape'); await w();
    await pin(page.locator('.weeks button.wk').last());
    say('a week\'s row shows that week in its card', /^This week · \d+ done$/.test(await cardTitle()) && (await card.locator('.strip-l').count()) > 0);
    await away();
    {
      await page.locator('.pg-wins .tally-b').last().focus(); await page.keyboard.press('Tab'); await w(300);
      const at = () => page.evaluate(() => { const a = document.activeElement, all = [...document.querySelectorAll('.weeks button.wk')]; return { i: all.indexOf(a), n: all.length, stops: all.filter((b) => b.tabIndex === 0).length }; });
      const one = await at(); await page.keyboard.press('ArrowDown'); await w(200); const two = await at();
      await page.keyboard.press('Enter'); await w(300);
      say(`Tab reaches the weeks at the first one the record has, the arrow keys move through them (${one.n}), and Enter pins a week's card`, (await page.locator('.wk[data-before]').count()) >= 1 && one.i === 0 && one.stops === 1 && two.i === 1 && (await cardUp()) && (await card.evaluate((c) => c.hasAttribute('data-pinned'))));
      await away();
    }
    {
      const seenIn = async (how) => {
        await pin(page.locator('.weeks button.wk').first());
        const key = await card.locator('[data-do="completed"]').first().getAttribute('data-arg'), name = (await card.locator('.todo-l .todo-t').first().textContent()).trim();
        await card.locator(how === 'title' ? '.todo-l[data-do="completed"]' : '.strip-l[data-do="completed"]').first().click(); await w(700);
        const got = await page.evaluate((key) => ({ held: JSON.parse(document.querySelector('#today-data').textContent).items.some((t) => t.id === key), work: !!document.querySelector('.listwrap[data-open] #card'), plan: !!document.querySelector('.history, .cal'), title: document.querySelector('#card-title')?.textContent.trim(), state: document.querySelector('#card .st-pick')?.textContent.trim(), edits: document.querySelectorAll('#card .f-foot, #card .f-foot button, #card [data-do="putback"], #card ui-menu').length }), key);
        await page.keyboard.press('Escape'); await w(); await page.keyboard.press('3'); await w(700);
        return { ...got, name };
      };
      const a = await seenIn('title'), b = await seenIn('sticker');
      say(`a finish known only from the record opens in Work, not in Plan ahead, as what was recorded: its title, the day it was done, nothing to change, from its title and from its sticker alike (${a.name})`, [a, b].every((x) => !x.held && x.work && !x.plan && x.title === x.name && /^Done · \w{3} \d+ \w{3}/.test(x.state || '') && x.edits === 0));
    }
    {
      const c = await page.evaluate(() => { const u = Number((/1 mark = ([\d,]+)/.exec(document.querySelector('.pg-arrive')?.textContent || '') || [])[1]?.replace(/,/g, '') || 1), runs = [...document.querySelectorAll('.coin-run')].map((r) => ({ n: Number(r.dataset.n), said: Number(r.querySelector('b').textContent.replace(/,/g, '')), whole: r.querySelectorAll('.coin:not([data-share])').length, part: r.querySelectorAll('.coin[data-share]').length })); return { u, runs, total: Number((/of ([\d,]+)/.exec(document.querySelector('.pg-arrive .claim').textContent) || [])[1]?.replace(/,/g, '')) }; });
      say(`a picture to scale agrees with its count: at ${c.u} to a coin each tool is whole coins and the share of one more, never a coin too many, with its exact count beside it (${c.total})`, c.u === 1 || (c.runs.length > 0 && c.runs.every((r) => r.said === r.n && r.whole === Math.floor(r.n / c.u) && r.part === (r.n % c.u ? 1 : 0)) && c.runs.reduce((a, r) => a + r.n, 0) === c.total));
    }
    await w(1500);
    say('the range chosen is kept with the person\'s other settings', await page.evaluate(() => !window.__dbDocs || JSON.stringify([...window.__dbDocs.values()]).includes('"range":"weeks"')));
    await pickRange('7'); const back = await seen();
    say('back on 7 days, as it was', back.big === R.n && back.cols === 7 && back.head === '7 days' && /^\d+.*[A-Za-z]$/.test(back.dates) && / week$/.test(back.lv));
    await close();
  });

  check('main: search, key, briefing kinds and every part', async () => {
    const { page, close, w, title, text, expand } = await openMain('search-briefing');
    // Act on one Juno to-do in this sitting (as main's walk did) so the person walk proves it skips already-acted items.
    await page.locator('[data-do=walkband][data-arg="work:focus:ready"]').click(); await w();
    await page.locator(LEAD).first().click(); await w();
    await page.locator(LEAD).first().click(); await w(500);
    await page.keyboard.press('Escape'); await w();
    await expand();
    say('the page itself never scrolls: the navigation and each part of the sheet do', await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && getComputedStyle(document.querySelector('.bands')).overflowY === 'auto'));
    say('the sheet runs to the footer, which holds the time of the data (or of the last run) and the key', await page.evaluate(() => { const s = document.querySelector('#view .sheet').getBoundingClientRect(), f = document.querySelector('#status').getBoundingClientRect(); return s.top > 0 && s.top < f.height && Math.abs(s.bottom - f.top) < 2 && Math.abs(f.bottom - innerHeight) < 2; }) && /As of|Fetched/.test(await text('#status')) && (await page.locator('#status [data-keys]').count()) === 1);
    const top = await page.evaluate(() => { const el = document.querySelector('.bands'); el.scrollTop = 300; return el.scrollTop; });
    if (top > 0 && wide) { await page.locator('.row-t').nth(7).click(); await w(); say('the list keeps its place when a to-do opens beside it', (await page.evaluate(() => document.querySelector('.bands').scrollTop)) === top); await page.keyboard.press('Escape'); await w(); }
    await page.keyboard.press('Meta+k'); await w();
    say('the command bar starts with three views, three next to-dos and actions', (await page.locator('#command ui-command-group-label').allTextContents()).join('|') === 'Go to|Next today|Actions' &&
      await page.locator('#command ui-command-item[value^="open:"]').count() === 3 && await page.locator('#command ui-command-item[value^="view:"] kbd').count() === 3);
    await page.keyboard.type('quick wins'); await w();
    say('Quick wins offers Go through', await text('ui-command-item[value="shortwalk:quick"] .cmd-hint') === 'Go through');
    await page.locator('#cmdk-input').fill('juno'); await w();
    const person = page.locator('ui-command-item[value^="person:"]');
    say('search marks the match, offers a person walk and counts results', await person.locator('mark').count() === 1 && await text('.cmd-foot [role=status]') === (await page.locator('ui-command-item').count()) + ' results');
    say('a person offers Go through without a second count', await person.locator('.cmd-hint').textContent() === 'Go through');
    await page.keyboard.press('ArrowUp'); await w();
    say('the up arrow wraps from the first match to the last row, which adds the words as a to-do', await page.locator('ui-command-item[value^="add:"]').getAttribute('aria-selected') === 'true');
    await page.keyboard.press('ArrowUp'); await w();
    say('… and once more to the last match', await person.getAttribute('aria-selected') === 'true');
    await page.keyboard.press('Enter'); await w();
    const shared = await page.locator('.index .ix span').allTextContents();
    say('Enter opens both remaining to-dos with that person', /With Juno/.test(await text('.hello.chunk h1')) &&
      shared.length === 2 && shared.some((t) => /survey dates/.test(t)) && shared.some((t) => /new table/.test(t)));
    await page.keyboard.press('Escape'); await w();
    await page.keyboard.press('Meta+k'); await w(); await page.keyboard.type('newsletter'); await w();
    await page.locator('ui-command-item[value^="completed:"]').first().click(); await w();
    say('a finished match opens its card', /newsletter/i.test(await title()));
    await page.keyboard.press('Escape'); await w();
    await page.keyboard.press('Meta+k'); await w(); await page.keyboard.press('2'); await w();
    say('the number on a view opens it', await text('.vh h1') === 'Plan ahead');
    await page.keyboard.press('Meta+k'); await w(); await page.keyboard.type('review'); await w();
    const found = await page.locator('#command ui-command-item:visible').count();
    await page.keyboard.press('Enter'); await w(500);
    say(`⌘K finds a to-do (${found}) and opens it in Work`, found > 0 && (await page.locator('.panel #card-title').count()) === 1);
    await page.keyboard.press('Escape'); await w();
    await page.locator('.nav-i[data-do="search"]').click(); await w();
    say('Quick action is the first thing in the navigation, with its key', (await page.locator('#cmdk-input').isVisible()) && /^Quick action\s*⌘K$/.test((await text('.nav-i[data-do="search"]')).trim()));
    await page.keyboard.press('Escape'); await w();
    await page.locator('.nav-i[data-do="search"]').click(); await w(); await page.keyboard.type('Track pro'); await w(); await page.keyboard.press('Enter'); await w(500);
    say('a view chosen through search takes focus on its heading', await page.evaluate(() => !!document.activeElement?.matches('#view h1') && /Track progress/.test(document.activeElement.textContent)));
    await page.keyboard.press('1'); await w();
    await page.keyboard.press('?'); await w();
    say('the key explains every box, every mark on a row, the stickers and the keys', (await page.locator('#keys .key-c section').count()) === 4 && /On today/.test(await text('#keys')) && (await page.locator('#keys .st').count()) === 7 && (await page.locator('#keys kbd').count()) >= 8);
    await page.locator('#keys .key-f .k-button', { hasText: 'Every mark' }).click(); await w();
    say('behind the key, every mark: each set whole (72 folders with a picture and the 8 plain ones, 24 doodles, the kinds of work, the tools)', (await text('.vh h1')) === 'Every mark' && (await page.locator('.sets .set-f .folder').count()) === 80 && (await page.locator('.sets .set-f .folder:has(path + path)').count()) === 72 && (await page.locator('.sets .set-p .doodle').count()) === 24 && (await page.locator('.sets .type-m').count()) >= 10 && (await page.locator('.sets .set-i .logo').count()) >= 8);
    await shot(page, 'sets');
    await page.locator('.vh .k-button', { hasText: 'Back to Work' }).click(); await w();
    await page.keyboard.press('?'); await w();
    await shot(page, 'key');
    await page.locator('.work-head').click({ position: { x: 225, y: 25 } }); await w();
    say('a press elsewhere puts the key away', await page.locator('#keys').isHidden());
    await expand();
    const rich = await page.evaluate(() => { const d = JSON.parse(document.getElementById('today-data').textContent), on = new Set([...document.querySelectorAll('.bands .row-t[data-id]')].map((r) => r.dataset.id)); return d.items.find((x) => on.has(x.id) && x.decided && x.openQ && x.trail.length > 2)?.id || ''; });
    if (rich) {
      await page.evaluate((id) => document.querySelector(`.row-t[data-id="${CSS.escape(id)}"]`)?.click(), rich); await w(500);
      say('Still open, then Decided: a point a line, each with its mark, all from one edge', await page.evaluate(() => { const [o, d, ...more] = document.querySelectorAll('.panel .points'), mark = (x) => getComputedStyle(x.querySelector('li'), '::before').content, left = [...document.querySelectorAll('.panel .points li p')].map((p) => Math.round(p.getBoundingClientRect().left)); return !more.length && o.dataset.points === 'open' && d.dataset.points === 'decided' && mark(o) !== mark(d) && new Set(left).size === 1; }));
      const n = await page.evaluate((id) => JSON.parse(document.getElementById('today-data').textContent).items.find((x) => x.id === id).trail.length, rich);
      say('Latest activity shows the ask and the latest word; Earlier activity opens the rest between them, in order', (await page.locator('.panel .feed .ev').count()) === 2 && /Earlier activity \(\d+\)/.test(await text('.panel .sec-h .k-button')));
      await page.locator('.panel .sec-h .k-button').click(); await w();
      say('… in place, every event there is', (await page.locator('.panel .feed .ev').count()) === n && (await page.locator('.panel .sec-h .k-button').getAttribute('aria-expanded')) === 'true');
      say('an opened to-do does not say "No room today"', !/No room today/.test(await text('.panel')));
      await page.locator('#card ui-menu button').first().click(); await w();
      say('every item of a menu starts with a sign', await page.evaluate(() => { const items = [...document.querySelectorAll('ui-menu[data-open] ui-menu-item, ui-menu-content:not([hidden]) ui-menu-item')]; return items.length >= 2 && items.every((i) => i.querySelector('.mi')); }));
      await page.keyboard.press('Escape'); await w(); await page.keyboard.press('Escape'); await w();
    }
    {
      const openTitle = async (t) => { const id = await page.evaluate((t) => { const d = JSON.parse(document.getElementById('today-data').textContent); return [...d.items, ...(d.ended || [])].find((x) => x.title === t)?.id; }, t); await page.evaluate((i) => document.querySelector(`.bands [data-do="show"][data-id="${CSS.escape(i)}"]`)?.click(), id); await w(450); };
      const leadOf = async () => (await page.locator('#card .prep[data-ready] [data-lead]').first().textContent()) || '';
      const kinds = [['Reply to Lea on the onboarding copy', /#site-relaunch.*Lea’s thread/, 'Copy reply'], ['Nudge Sam about the hiring brief', /Sam.*Direct message/, 'Copy nudge'], ['Book the table for the birthday dinner', /bookings@example\.com.*Outside/, 'Save draft'], ['Audit the spacing tokens', /Brief.*Claude Code/, 'Copy brief'], ['Prep the roadmap check-in', /Roadmap check-in/, 'Copy prep'], ['Decide the empty state wording', /Decision/, 'Copy decision']];
      const got = [];
      for (const [t, head, button] of kinds) { await openTitle(t); got.push([head.test(await text('#card .prep[data-ready] .dest')), (await leadOf()).includes(button), (await page.locator('#card .prep[data-ready] [data-lead]').count()) === 1, (await page.locator('#card .prep[data-ready] .acts-rest > :is(button, a, ui-menu)').count()) <= 3]); }
      say('each kind of prepared work says where it goes on top, with one main action: reply, nudge, email (Save draft), brief, prep, decision', got.every((x) => x.every(Boolean)), JSON.stringify(got));
      await openTitle('Prep the roadmap check-in');
      say('a prep shows the meeting it is for, its time, and its top line is the way to it', /Roadmap check-in/.test(await text('#card .dest')) && /16:45–17:15/.test(await text('#card .dest')) && (await page.locator('#card .prep a.dest-a[href*="zoom.us"]').count()) === 1);
      say('Start in agent wears the Claude mark, not Claude Code\'s', (await page.locator('#card [data-do="agent"] svg[aria-label="Claude"]').count()) === 1);
      await openTitle('Get the legal wording for the banner');
      say('who said what: their face (their doodle with no directory), their name, where, and when; your own words as You', (await page.locator('#card .ev').count()) === 2 && (await text('#card .ev .ev-h b')) === 'You' && (await page.locator('#card .ev').nth(1).locator('ui-avatar-fallback .doodle').count()) === 1 && (await page.locator('#card .ev a.ev-w').count()) === 2);
      say('the opened to-do names its area with its folder, its type with its icon, and its people with their faces', (await page.locator('#card .meta .area-m .folder').count()) === 1 && (await page.locator('#card .meta-who .doodle').count()) >= 1);
      say('waiting has one colour everywhere: the row\'s box, the detail\'s mark and its box\'s fill are the waiting amber', await page.evaluate(() => { const row = document.querySelector('.bands .st[data-state="waiting"]'), cue = document.querySelector('#card .cue[data-tone="waiting"]'), mark = cue?.querySelector('.st[data-state="waiting"]'); const c = (el) => getComputedStyle(el).boxShadow; return !!row && !!mark && c(row) === c(mark) && getComputedStyle(cue).backgroundColor !== getComputedStyle(document.querySelector('#card .prep, #card .f-body')).backgroundColor; }));
      await openTitle('Write the release note for the table');
      say('a link Notion turned into a mention is read again from the row, and stays', (await page.locator('#card .rels a[href="https://www.notion.so/example/release-notes"]').count()) === 1);
      await openTitle('Clean up the Figma library');
      say('a failed session: red, its result, the way in; the next step under it', (await page.locator('#card .prep[data-tone="danger"] .run-s', { hasText: 'Failed' }).count()) === 1 && /edit access/.test(await text('#card .prep[data-tone="danger"]')) && (await page.locator('#card .prep', { hasText: 'Next step' }).count()) === 1);
      if (await page.locator('.bh-fold[data-arg="done"][aria-expanded="false"]').count()) { await page.locator('.bh-fold[data-arg="done"]').click(); await w(); }
      await openTitle('Review the date picker');
      say('a done to-do opens from its row: what was done, when, and Put back', (await page.locator('#card .st-pick', { hasText: 'Done' }).count()) === 1 && /What was done/.test(await text('#card .prep[data-tone="success"]')) && /Today 08:00/.test(await text('#card .prep[data-tone="success"]')) && (await page.locator('#card [data-lead]', { hasText: 'Put back' }).count()) === 1 && (await page.locator('#card ui-menu').count()) === 0);
      await page.locator('#card [data-lead]', { hasText: 'Put back' }).click(); await w(500);
      say('… and Put back returns it among the open, with Undo', (await page.locator('#card .st-pick', { hasText: 'Not started' }).count()) === 1 && (await page.locator('ui-toast button', { hasText: 'Undo' }).count()) > 0);
      await page.locator('ui-toast button', { hasText: 'Undo' }).first().click(); await w();
      await page.keyboard.press('Escape'); await w();
    }
    await page.keyboard.press('?'); await w(); await page.locator('#keys .key-f .k-button', { hasText: 'every part' }).click(); await w();
    say('the key leads to every part in every state', (await text('.vh h1')) === 'Every part' && (await page.locator('.parts .part').count()) > 30 && (await page.locator('.parts .markc').count()) === 7);
    say('nothing on that page can be pressed', await page.evaluate(() => [...document.querySelectorAll('.parts button, .parts a')].every((b) => b.closest('[inert]'))));
    await shot(page, 'parts');
    await page.locator('.vh .k-button').click(); await w();
    await close();
  });

  check('main: fetched, refresh and second visit', async () => {
    const { page, close, w, title, text, groupBy } = await openMain('fetched');
    const lit = dark ? 'moon' : 'sun', ballChip = page.locator('.work-head [data-do=fetched]');
    const selectFetched = async () => { await ballChip.click(); await w(); };
    const ballCount = async () => parseInt(await ballChip.textContent());
    const clear = async () => { await ballChip.locator('.ico').click(); await w(); };
    const at = () => page.evaluate(() => Object.fromEntries([['title', '.vh h1'], ['sheet', '#view .sheet'], ['ball', '.work-head [data-do=fetched]'], ['refresh', '#status [data-do="refresh"]']].map(([k, sel]) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return [k, r && r.width ? [Math.round(r.x), Math.round(r.y)] : null]; })));
    const n = Number((await ballChip.textContent()).match(/\d+/)[0]), before = await at();
    say('before any look, the count is what the last run brought, not everything written since the page was first opened', n < (await page.evaluate(() => JSON.parse(document.querySelector('#today-data').textContent).items.filter((t) => t.fx?.came > '2026-11-10').length)));
    say('with something fetched, Work carries the ball in its header with the count, the ball a sticker', n > 0 && (await ballChip.locator('.fetch-ball svg use[href="#p-ball"]').count()) === 1 && (await ballChip.getAttribute('data-variant')) === 'ghost' && (await ballChip.getAttribute('aria-pressed')) === 'false');
    say('the pup holds the same ball, and the footer says only when the run was', (await page.locator(`.sky[data-ball] svg.${lit} .ball`).count()) === 1 && /^Fetched \d\d:\d\d/.test((await text('#status')).trim()) && (await page.locator('ui-hover-card.fetch-hc, #fetched-pop').count()) === 0);
    say('both corner faces carry the ball in their mouth without peeking', await page.evaluate(() =>
      [...document.querySelectorAll('.sky svg')].every((svg) => svg.querySelector('use[href="#p-grip"]') &&
        svg.querySelector('.ball use[href="#p-ball"]') && !svg.querySelector('.rise, [clip-path], use[href="#p-ledge"]'))));
    await selectFetched(); await shot(page, 'fetched');
    say('the peek ends at the nose after the look, including the logo and glad face', await page.evaluate(() =>
      document.querySelectorAll('.sky .rise use[href^="#p-peek-"]').length === 2 &&
      document.querySelector('#m-peek use')?.getAttribute('href') === '#p-peek-awake' &&
      ['p-peek', 'p-peek-awake', 'p-peek-glad', 'p-peek-asleep'].every((id) => {
        const part = document.getElementById(id);
        return part && part.querySelector(id === 'p-peek' ? '[href="#p-nose"]' : '[href="#p-peek"]') &&
          !part.querySelector('[href="#p-mouth"],[href="#p-tongue"]');
      })) &&
      await page.locator('.sky use[href="#p-ledge"]').count() === 2 && !await page.locator('.sky .ball').count());
    if (wide) {
      say('beside the list, the delivery: the pup holding the ball, how many were fetched, a chip for each kind, and the one urgent to-do', (await page.locator('.nothing .play[data-pose="watch"][data-ball] use[href="#s-watch"]').count()) === 1 && (await text('.nothing .k-empty-title')).trim() === `${n} fetched` && (await page.locator('.fetched-k .k-chip').count()) >= 2 && /^Urgent/.test((await text('.nothing .urgent-l')).trim()) && !/See what changed/.test(await text('.nothing')));
      say('each kind’s chip names its tools in its tooltip, with their marks', await page.evaluate(() => [...document.querySelectorAll('.fetched-k .k-chip')].every((c) => c.title && /<svg/.test(c.dataset.tipHtml || ''))));
      const kind = page.locator('.fetched-k .k-chip').first(), kn = Number((await kind.textContent()).match(/\d+/)[0]);
      await kind.click(); await w(); await shot(page, 'fetched-kind');
      say('a kind’s chip shows that kind alone in the list; pressed again, the list is as it was', await ballCount() === kn && await page.locator('.bands .row').count() === kn && (await kind.getAttribute('aria-pressed')) === 'true');
      await kind.click(); await w();
      say('pressing the same shortcut restores Fetched', await text('.set-name') === 'Work' && await ballChip.getAttribute('aria-pressed') === 'true' && await ballCount() === n);
      await page.locator('.nothing .urgent-l').click(); await w();
      say('the urgent line opens its to-do', /Answer Juno/.test(await title()));
      await page.keyboard.press('Escape'); await w();
    }
    const heads = (await page.locator('.bands .bh-fold').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()), sum = heads.reduce((a, t) => a + Number(t.match(/\d+$/)?.[0] || 0), 0);
    say('Fetched shows all three kinds under the selected grouping', heads.length > 0 && sum === n && await text('.set-name') === 'Work' && await ballChip.getAttribute('aria-pressed') === 'true');
    const filtered = await at(); say('title, sheet and refresh stay put', ['title', 'sheet', 'refresh'].every((k) => String(before[k]) === String(filtered[k])));
    say('grouping stays available', await page.locator('.bands .pills').isVisible());
    await w(2000);
    say('pressing it was looking: the pup let the ball go, the count stays, and the look is kept', (await page.locator('.sky[data-ball]').count()) === 0 && await ballCount() === n && await page.evaluate(() => [...window.__dbDocs.values()].some((d) => typeof d.looked === 'string')));
    await clear();
    say('clearing Fetched restores Work', await text('.set-name') === 'Work' && JSON.stringify(await at()) === JSON.stringify(before));
    await selectFetched(); await groupBy('area');
    say('regrouping keeps the fetched set and count', await text('.set-name') === 'Work' && await ballChip.getAttribute('aria-pressed') === 'true' && await ballCount() === n && await page.locator('.bh .area-m').count() > 0);
    await groupBy('focus'); await clear();

    const time = page.locator('#status [data-asof]');
    say('the time alone offers Fetch again, by pointer and name', await time.evaluate((el) =>
      el.matches('button[data-do=refresh]') && /Fetch again/.test(el.title || el.dataset.tip) &&
      /Fetch again/.test(el.getAttribute('aria-label')) && !/Refresh|Try again/.test(el.parentElement.textContent)));
    await page.evaluate(() => { window.__notionFail = { tool: 'query-data-sources', ds: Object.keys(window.__notionRows)[0] }; });
    await time.click();
    await until(page, time.locator('strong'));
    say('a failed read offers Try again beside the time', /Fetched .*Try again/.test(await time.textContent()));
    await time.click();
    await until(page, time.locator('strong'), { state: 'detached' });
    say('a fresh read clears Try again', /^Fetched /.test(await time.textContent()));
    const grass = page.locator('.grass');
    const gBefore = await page.locator('[data-keys]').first().boundingBox();
    await grass.hover(); await w();
    say('the grass bends without moving Key', await grass.evaluate((el) => el.ariaHidden === 'true' &&
      getComputedStyle(el.firstElementChild).transform !== 'none') &&
      JSON.stringify(gBefore) === JSON.stringify(await page.locator('[data-keys]').first().boundingBox()));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    say('the grass is absent with reduced motion', !await grass.isVisible());
    await page.emulateMedia({ reducedMotion: 'no-preference' });

    /* a second visit */
    const state = () => page.evaluate(() => ({ kept: JSON.parse(document.querySelector('#today-data')?.textContent || '{}').kept || null, foot: (document.querySelector('#status [data-asof]')?.textContent || '').trim(), rows: document.querySelectorAll('#view .row, #card').length, cached: (window.__notionCalls || []).filter((c) => c.cached).length, wait: !!document.querySelector('#view .wait') }));
    await page.addInitScript(() => { window.__notionDelay = { 'query-data-sources': 900 }; });
    await page.reload(); await until(page, '#today-data', { state: 'attached' });
    const copy = await state();
    say('a second visit opens at once on the last visit’s copy, from the connector’s kept answers, and says it is updating', copy.kept === 'updating' && copy.cached > 0 && copy.rows > 0 && /last visit/.test(copy.foot) && /updating/.test(copy.foot));
    await shot(page, 'second-visit');
    await until(page, () => !JSON.parse(document.querySelector('#today-data').textContent).kept); await w(600);
    const now = await state();
    say('then Notion as it is takes its place, and the footer is back to when the run was', !now.kept && now.rows > 0 && /^Fetched \d\d:\d\d/.test(now.foot));
    await page.addInitScript(() => { window.__notionFail = { tool: 'query-data-sources', code: 'needs_reauth' }; });
    await page.reload(); await until(page, () => /Reconnect/.test(document.querySelector('#view .wait')?.textContent || ''), { ms: 30e3 }); await w();
    const shut = await state();
    say('when Notion cannot be read at all, the kept copy is taken down again', shut.wait && shut.rows === 0 && /Reconnect Notion/.test(await text('#view .wait')));
    await close();
  });
} else {
  /* ---------- Phone main-walk cases (split into parallel pages) ---------- */
  check('main: phone tray, theme, walk and snooze', async () => {
    const { page, close, w, title, text, fades } = await openMain('phone-walk');
    const walks = page.locator('[data-do=walkband][data-arg="work:focus:ready"]');
    say('Work opens with Focus, Person, Area and Priority', await text('.set-name') === 'Work' && (await page.locator('.pills button').allTextContents()).join('|') === 'Focus|Person|Area|Priority');
    const readyCount = Number(await text('.bh-fold[data-arg="work:focus:ready"] .soft'));
    say('Go through is words alone and leaves the count on the heading', readyCount > 1 && await walks.evaluate((b) =>
      b.dataset.variant === 'ghost' && b.textContent.trim() === 'Go through' && !b.querySelector('.ico') &&
      b.getAttribute('aria-label') === 'Go through Ready or planned today'));
    {
      const seen = () => walks.evaluate((b) => getComputedStyle(b).opacity), place = () => walks.evaluate((b) => JSON.stringify([b.getBoundingClientRect(), b.closest('.bh').querySelector('.bh-fold').getBoundingClientRect()]));
      await page.mouse.move(width - 4, 4); await w();
      const away = await seen(), at = await place();
      await page.locator('.bh:has([data-arg="work:focus:ready"])').hover({ position: { x: 120, y: 12 } }); await w();
      const hovered = await seen(), held = await place() === at;
      await page.mouse.move(width - 4, 4); await w();
      await page.locator('.bh-fold[data-arg="work:focus:ready"]').focus(); await page.keyboard.press('Tab'); await w();
      const focused = await walks.evaluate((b) => b === document.activeElement) && await seen();
      await page.locator('.bh-fold[data-arg="work:focus:ready"]').focus(); await page.keyboard.press('Shift+Tab'); await w();
      say('Go through shows when its heading is hovered or holds keyboard focus, hidden otherwise, and nothing in the heading moves', away === '0' && hovered === '1' && held && focused === '1' && await seen() === '0');
      await page.evaluate(() => document.activeElement?.blur()); await page.mouse.move(width - 4, 4); await page.mouse.down(); await page.mouse.up(); await w();
    }
    say('Work scrolls under a masked blur', await fades('.work-head') && await page.evaluate(() => {
      const list = document.querySelector('.bands').getBoundingClientRect().top, bar = document.querySelector('.work-head').getBoundingClientRect().bottom;
      return list < bar;
    }));
    const fetched = await page.locator('.work-head [data-do=fetched]').getAttribute('aria-label');
    say('the larger summary pup fits beside Work', await page.evaluate(() => {
      const face = document.querySelector('.work-head .moment .pup').getBoundingClientRect();
      const title = document.querySelector('.work-head h1').getBoundingClientRect();
      return face.width >= 36 && face.height === face.width && face.right <= title.left;
    }));
    say('Work shows the full count in the floating tray beside separate round Add a to-do and Quick action buttons', await fitsTrayOf(page, fetched) && await page.evaluate(() => {
      const tray = document.querySelector('.tray').getBoundingClientRect(), label = document.querySelector('#tab-work .nav-l').getBoundingClientRect();
      const badge = document.querySelector('.tray-count').getBoundingClientRect(), list = document.querySelector('.bands');
      return (label.width <= 1 || Math.abs(label.top + label.height / 2 - badge.top - badge.height / 2) <= 1) &&
        (label.width <= 1 || label.right < badge.left) && badge.right < document.querySelector('#tab-work').getBoundingClientRect().right &&
        list.getBoundingClientRect().bottom > tray.bottom && parseFloat(getComputedStyle(list).paddingBottom) > innerHeight - tray.top;
    }));
    const themeOrder = dark ? ['light', 'dark'] : ['dark', 'light'];
    for (const next of themeOrder) {
      await page.locator('.tray-search').click(); await w();
      await page.keyboard.press('ArrowUp'); await w();
      say('Undo explains why it is disabled and the arrow skips it', /Nothing to undo yet/.test(await text('ui-command-item[disabled]')) &&
        await page.locator('ui-command-item[value="theme:"][aria-selected=true]').count() === 1);
      await page.keyboard.press('Enter'); await w();
      say('the tray command switches to ' + next, await page.locator('html').getAttribute('data-theme') === next);
    }
    await page.locator('.tray [aria-selected=true]').press('ArrowRight'); await w();
    say('Plan ahead takes focus and Work keeps its fetched count with a white ring', await fitsTrayOf(page, fetched) && await page.locator('.tray [data-arg=calendar]:focus[aria-selected=true]').count() === 1);
    await page.keyboard.press('End'); await w();
    say('End selects Track progress with its full name', await fitsTrayOf(page, fetched) && await page.locator('.tray [data-arg=progress]:focus[aria-selected=true]').count() === 1);
    await page.keyboard.press('Home'); await w();
    say('on a phone: the page itself never scrolls; the list does', await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.body.scrollHeight <= innerHeight + 1));
    await walks.click(); await w(600);
    say('on a phone: a group opens in a sheet with its mark, count, cards and actions', (await text('.walk-head strong')) === 'Ready or planned today' && await page.locator('.walk-head strong .walk-sign .sign-m').count() === 1 && !await page.locator('.walk .tray').count() && await page.evaluate((n) => { const t = document.querySelector('.track'), c = [...t.children], bar = document.querySelector('[data-bar]').getBoundingClientRect(); return c.length === n && c[1].getBoundingClientRect().left < innerWidth - 8 && c[0].getBoundingClientRect().right < innerWidth && Math.abs(bar.bottom - innerHeight) < 1 && new RegExp(`^1 of ${n}$`).test(document.querySelector('.pager .count').textContent); }, readyCount));
    { const before = await title(); await page.locator('.track').evaluate((el) => el.scrollTo({ left: el.children[1].offsetLeft - el.children[0].offsetLeft })); await w(400); const moved = await title(); say('on a phone: a swipe puts the next card in focus, and the count and the button follow', moved !== before && /2 of \d+/.test(await text('.pager .count')) && (await page.locator('.track [aria-current="true"]').count()) === 1); await page.locator('.pager [data-arg="-1"]').click(); await w(700); const back = await page.evaluate(() => [document.querySelector('#card-title')?.textContent, document.querySelector('.pager .count')?.textContent, document.querySelector('.track')?.scrollLeft]); say('on a phone: the arrows step the same row', back[0] === before && /1 of \d+/.test(back[1]), JSON.stringify([before, ...back])); }
    say('on a phone: the to-do in focus starts in the first screen', (await page.locator('#card-title').boundingBox()).y < 420);
    say('one to-do in focus, its one main thing marked, and no loud button but the walk\'s', (await page.locator('#card').count()) === 1 && (await page.locator(LEAD).count()) === 1 && (await page.locator('#card .k-button[data-variant="accent"]').count()) === 0);
    await shot(page, 'walk');
    const first = await title();
    say('the briefing keeps its order and the last action scrolls clear of the bar', await page.evaluate(() => {
      const c = document.querySelector('#card'), body = c.querySelector('.f-body');
      const order = ['.f-top .st-pick', '.f-title', '.meta', '.feed', '.prep[data-ready]'].map((sel) => c.querySelector(sel)?.getBoundingClientRect().top ?? -1);
      const bar = document.querySelector('[data-bar]');
      const ordered = order.every((y, i) => y >= 0 && (!i || y > order[i - 1])) && !c.querySelector('.details, .fold');
      if (!bar) return ordered && c.querySelector('.f-bar').getBoundingClientRect().top > order.at(-1);
      const from = body.scrollTop;
      body.scrollTop = body.scrollHeight;
      const acts = bar.querySelector('.acts').getBoundingClientRect(), clear = body.lastElementChild.getBoundingClientRect().bottom <= acts.top;
      body.scrollTop = from;
      return ordered && clear && body.getBoundingClientRect().bottom > acts.top;
    }));
    say('its actions sit in a bar at its foot (Snooze, Mark done at the end); the copy button in the block it copies', (await page.locator('[data-bar] .f-bar [data-snooze-for]').count()) === 1 && (await page.locator('[data-bar] .acts > :nth-child(2)[data-do="done"] + .act-more').count()) === 1 && (await page.locator('#card .prep [data-lead]').count()) === 1);
    await shot(page, 'walk-details', true);
    const lead = page.locator(LEAD).first();
    const label = (await lead.locator('.swap > :first-child').textContent()).trim();
    await lead.click(); await w();
    const then = (await page.locator(`${LEAD} .swap > :first-child`).first().textContent()).trim();
    say(`"${label}" then "${then}"`, label !== then && /Mark (sent|started)/.test(then));
    await shot(page, 'walk-copied');
    await page.locator(LEAD).first().click(); await w(500);
    say('the walk moves on, and a toast says what happened', (await title()) !== first && /waiting|in flight/i.test(await page.locator('ui-toast').first().textContent()));
    await shot(page, 'walk-acted');
    await page.locator('[data-bar] [data-snooze-for]').click(); await w(400);
    await page.locator('[data-snooze-words]').first().fill('friday 2pm'); await w();
    say('snooze says the exact time back', /Fri 11 Dec, 14:00/.test(await text('[data-snooze-says]')));
    const touch = await page.evaluate(() => { const cs = (el) => getComputedStyle(el), b = document.querySelector('#card button'), t = document.querySelector('#card-title'); return { tap: cs(document.documentElement).webkitTapHighlightColor, over: cs(document.documentElement).overscrollBehaviorY, fields: [...document.querySelectorAll('input,textarea,select')].map((el) => parseFloat(cs(el).fontSize)), ta: cs(b).touchAction, sel: cs(b).userSelect, title: t.closest('button') ? 'a button' : cs(t).userSelect }; });
    say('a tap flashes no grey, is a tap at once, and a pull past the top moves nothing behind the page', /rgba\(0, 0, 0, 0\)|transparent/.test(touch.tap) && touch.ta === 'manipulation' && touch.over === 'none');
    say('a long press does not select a control’s label; a to-do’s title can still be selected', touch.sel === 'none' && touch.title !== 'none' && touch.title !== 'a button');
    say('on a phone no field’s text is under 16 px, so focusing one does not zoom the page', touch.fields.length >= 2 && touch.fields.every((f) => f >= 16));
    await shot(page, 'snooze');
    const snoozed = await page.locator('#card').getAttribute('data-card');
    await page.keyboard.press('Enter'); await w(500);
    say('snoozed: a toast says when it comes back', /Snoozed until Fri 11 Dec, 14:00/.test(await page.locator('ui-toast').first().textContent()));
    const gone = (await page.locator(`.track [data-card="${snoozed}"]`).count()) === 0;
    await page.locator('ui-toast button', { hasText: 'Undo' }).first().click(); await w();
    say('snoozed, it leaves the row; Undo in the toast puts it back', gone && (await page.locator(`.track [data-card="${snoozed}"]`).count()) === 1);
    await close();
  });

  check('main: phone work sheet, drag and search', async () => {
    const { page, close, w, text, fades, expand } = await openMain('phone-work');
    say('the Work bar has only ghost actions and no list menu', await page.evaluate(() =>
      !document.querySelector('[data-menu=sets]') && [...document.querySelectorAll('.vh-actions button:not(.options *)')].every((b) => b.matches('.k-button[data-variant=ghost]'))));
    await expand();
    say('Focus puts deadlines before prepared work', (await page.locator('.bands > .band .bh-n').allTextContents()).join('|') === 'Late or due today|Ready or planned today|In flight|Up next|Waiting on others|Maybe');
    say('the open count is the sum of the headings\' counts', Number((await page.locator('.set-count').first().textContent()).match(/\d+/)[0]) === (await page.evaluate(() => [...document.querySelectorAll('.bands .bh-fold')].filter((b) => !['done', 'snz'].includes(b.dataset.arg)).reduce((a, b) => a + Number(b.querySelector('.soft').textContent), 0))));
    say('rows say little until asked', (await page.locator('.row-w').count()) === 0);
    say('inside each band, the day\'s order: Late, then Due today, then Today, then the rest', await page.evaluate(() => [...document.querySelectorAll('.band')].every((b) => { const r = [...b.querySelectorAll('.row:not([data-done]) .row-due')].map((d) => ({ Late: 0, 'Due today': 1, Today: 2 })[d.textContent.trim()] ?? (/^\d{1,2}:\d{2}$/.test(d.textContent.trim()) ? 2 : 3)); return r.every((x, i) => !i || r[i - 1] <= x); })));
    say('a row says what is ready in one drawn sticker after its title, named for its kind', await page.evaluate(() => { const rows = [...document.querySelectorAll('.bands .row')].filter((r) => r.querySelector('.row-k')), kinds = new Set(rows.map((r) => r.querySelector('.row-k .art').dataset.art)); return rows.length >= 4 && kinds.size >= 4 && rows.every((r) => r.querySelectorAll('.row-k').length === 1 && r.querySelector('.row-t').nextElementSibling?.matches('.k-sr,.unread,.row-k') && /^ready-/.test(r.querySelector('.row-k .art').dataset.art) && r.querySelector('.row-k .art').getAttribute('aria-label') && getComputedStyle(r.querySelector('.row-k .art')).backgroundImage.startsWith('url(')); }));
    say('Maybe\'s box holds a question mark', await page.evaluate(() => { const m = document.querySelectorAll('.row .st[data-state="maybe"]'); return m.length > 0 && [...m].every((x) => x.querySelector('.maybe-q')); }));
    say('grouping scrolls below the bar on phones', await page.locator('.bands .pills').isVisible());
    await shot(page, 'work');
    await page.locator('.row-t').nth(2).click(); await w();
    say('a row opens its to-do beside the list, on the same sheet', (await page.locator('.sheet.listwrap[data-open] .panel #card-title').count()) === 1);
    say('the open to-do uses the same top fade', await fades('.panel>.f-top'));
    await shot(page, 'work-open');
    await page.mouse.move(195, 4); // off the sheet: Escape puts away a tooltip under the pointer first
    await page.keyboard.press('Escape'); await w();
    const openBefore = await page.locator('.set-count').first().textContent();
    await page.locator('.row button.st').nth(3).click(); await w(500);
    say('pressing a row\'s mark marks it done, with Undo', (await page.locator('.set-count').first().textContent()) !== openBefore && (await page.locator('ui-toast button', { hasText: 'Undo' }).count()) > 0);
    await page.locator('ui-toast button', { hasText: 'Undo' }).first().click(); await w();
    say('on a phone: no footer; the list runs from edge to edge, a group\'s heading stays on top as its rows pass, and a row is as tall as a thumb', await page.evaluate(() => { const b = document.querySelector('.bands'), r = b.getBoundingClientRect(), row = b.querySelector('.row').getBoundingClientRect(); b.scrollTop = 90; const h = b.querySelector('.bh').getBoundingClientRect(); b.scrollTop = 0; return getComputedStyle(document.querySelector('#status')).display === 'none' && r.left === 0 && r.right === innerWidth && Math.abs(h.top - document.querySelector('.work-head').getBoundingClientRect().bottom) < 1 && row.height >= 56; }));
    say('on a phone: a tick answers to a thumb, not only to its box', await page.evaluate(() => { const st = document.querySelector('.bands .row button.st'), r = st.getBoundingClientRect(), hit = document.elementFromPoint(r.left - 12, r.top - 12); return hit === st; }));
    say('on a phone: the list ends with when the run was', /^Fetched \d\d:\d\d/.test((await text('.list-foot')).trim()));
    await page.locator('.bands .row .row-t').first().click(); await w(700);
    say('on a phone: a to-do opens as a sheet from the foot, over the list, its button pinned and Details folded', await page.evaluate(() => { const p = document.querySelector('.panel').getBoundingClientRect(), f = document.querySelector('.panel .f-foot').getBoundingClientRect(); return Math.abs(p.bottom - innerHeight) < 1 && p.top > 40 && p.width === innerWidth && Math.abs(f.bottom - p.bottom) < 1 && document.querySelectorAll('.panel .f-foot .acts :is(.act-o,.act-main)').length === 3 && !document.querySelector('.panel .details') && !!document.querySelector('.scrim') && getComputedStyle(document.querySelector('.bands')).display !== 'none'; }));
    await shot(page, 'sheet');
    { const g = await page.locator('.panel .grab').boundingBox(); await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await page.mouse.down(); await page.mouse.move(g.x + g.width / 2, g.y + 60, { steps: 4 }); await w(400); const mid = await page.evaluate(() => document.querySelector('.panel').getBoundingClientRect().top); await page.mouse.up(); await w(500);
      say('on a phone: a short pull on the handle moves the sheet with the finger, and it settles back', mid > g.y + 30 && (await page.locator('.panel').count()) === 1 && Math.abs((await page.locator('.panel .grab').boundingBox()).y - g.y) < 2);
      await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await page.mouse.down(); await page.mouse.move(g.x + g.width / 2, g.y + 400, { steps: 6 }); await page.mouse.up(); await w(700);
      say('on a phone: a long pull closes it', (await page.locator('.panel').count()) === 0 && (await page.locator('.scrim').count()) === 0); }
    await page.locator('.bands .row .row-t').first().click(); await w(700);
    await page.locator('.scrim').click({ position: { x: 20, y: 20 } }); await w(700);
    say('on a phone: a tap outside the sheet closes it too', (await page.locator('.panel').count()) === 0);
    { await page.locator('.bands .row .row-t').first().click(); await w(700); await page.locator('.panel .f-bar [data-snooze-for]').click(); await w(400); await page.locator('.snz-pick').first().click(); await w(900);
      say('on a phone: a to-do put away from its sheet takes the sheet with it, and the toast sits clear of the tabs under the thumb', (await page.locator('.panel').count()) === 0 && await page.evaluate(() => { const t = document.querySelector('ui-toast'), v = document.querySelector('.views'); return !!t && t.getBoundingClientRect().bottom <= v.getBoundingClientRect().top; }));
      await page.locator('ui-toast button', { hasText: 'Undo' }).first().click(); await w(); }
    await page.locator('.tray-search').click(); await w(500);
    say('on a phone: search takes the whole screen, with Cancel', await page.evaluate(() => { const d = document.querySelector('#cmdk .k-dialog').getBoundingClientRect(); return d.width === innerWidth && d.height === innerHeight && document.querySelector('#cmdk ui-command-list').getBoundingClientRect().bottom > document.querySelector('#cmdk .tray').getBoundingClientRect().bottom; }) && (await page.locator('.cmdk-x').isVisible()));
    await page.keyboard.type('zzzz'); await w();
    say('on a phone: words that find nothing are offered as a to-do to add, first', (await page.locator('#command ui-command-item').count()) === 1 && /^Add to-do: zzzz/.test(await text('#command ui-command-item')));
    await shot(page, 'search-add');
    await page.locator('.cmdk-x').click(); await w();
    say('on a phone: Cancel puts search away', !(await page.locator('#cmdk-input').isVisible()));
    await page.locator('.tray-search').click(); await w(500); await page.keyboard.type('progress'); await w();
    say('on a phone: search goes to every view', (await page.locator('ui-command-item', { hasText: 'Track progress' }).count()) === 1);
    await page.locator('.cmdk-x').click(); await w();
    await close();
  });

  if (!file) check('main: phone full-view reading, failed and blocked states', async () => {
    const ctx = await browser.newContext(look);
    for (const [name, init, match] of [
      ['reading', () => { window.__notionDelay = { 'query-data-sources': 60e3 }; }, /Reading|Fetching|Notion/i],
      ['timeout', () => { window.__notionFail = { tool: 'query-data-sources', code: 'timeout' }; }, /Try again|Notion|read/i],
      ['blocked', () => { window.__notionFail = { tool: 'query-data-sources', code: 'blocked_by_policy' }; }, /Notion|allow|permission|Connect/i],
    ]) {
      const p = await ctx.newPage(); listen(p, `phone-${name}`);
      await installClock(p, { time: new Date(DEFAULT_TIME) });
      await p.addInitScript(init);
      await p.goto(`file://${here('../dist/fetch-stand-in.html')}`);
      await until(p, '.k-empty-big'); await settle(p, 700);
      const ok = await p.evaluate((reSrc) => {
        const el = document.querySelector('.k-empty-big');
        return !!el && el.offsetHeight > 0 && new RegExp(reSrc, 'i').test(el.textContent || '') && document.documentElement.scrollWidth <= innerWidth;
      }, match.source);
      say(`on a phone: full-view ${name} state renders cleanly without overflow`, ok);
      await p.close();
    }
    await ctx.close();
  });

  check('main: phone track progress', async () => {
    const { page, close, w, text } = await openMain('phone-progress');
    await page.locator('.views .nav-i[data-arg="progress"]').click(); await w(1500);
    say('on a phone: the Track progress tab opens it, and is the current tab', (await text('.vh h1')) === 'Track progress' && (await page.locator('.views .nav-i[aria-current="page"]').getAttribute('data-arg')) === 'progress');
    say('the range fits the phone bar', await page.evaluate(() => { const h = document.querySelector('.vh'); return h.scrollWidth <= h.clientWidth && h.querySelector('.range').offsetWidth > 0; }));
    { const P = await page.evaluate(() => { const v = document.querySelector('.report>.prog'); v.scrollTop = 900; const at = v.scrollTop; v.scrollTop = 0; return { at, screens: v.scrollHeight / v.clientHeight, page: document.documentElement.scrollHeight <= innerHeight + 1 }; });
      say(`on a phone: Track progress scrolls inside its card, ${P.screens.toFixed(1)} screens, and the page itself still does not`, P.at === 900 && P.screens < 9 && P.page); }
    say('on a phone: all nine parts show whole, nothing folded, the folders three to a row', (await page.locator('.prog > .pg').count()) === 9 && (await page.locator('.prog [aria-expanded="false"].pr-fold, .prog ui-collapsible').count()) === 0 && await page.evaluate(() => { const p = [...document.querySelectorAll('.rack:not([data-solo]) .pocket')].map((x) => Math.round(x.getBoundingClientRect().top)); return p.length < 4 || (p[0] === p[2] && p[3] > p[0]); }));
    await shot(page, 'progress');
    const tapped = async (sel, n = 0) => { const el = page.locator(sel).nth(n); await el.scrollIntoViewIfNeeded(); await el.click(); await w(300); return page.evaluate(() => { const c = document.getElementById('pcard'), r = c.getBoundingClientRect(), s = document.querySelector('.prog').getBoundingClientRect(), t = document.querySelector('.tray').getBoundingClientRect(); return { up: c.matches(':popover-open'), inside: r.left >= 0 && r.right <= innerWidth && r.top >= s.top && r.bottom <= t.top, links: c.querySelectorAll('[data-do="open"],[data-do="completed"]').length, tall: [...c.querySelectorAll('.todo-l')].every((l) => l.offsetHeight >= 44) }; }); };
    const a = await tapped('.shelf .stk', 2);
    say('on a phone: a tap on a sticker pins its card inside the sheet and over the tab tray, its to-do a link a finger can press', a.up && a.inside && a.links === 1 && a.tall);
    await shot(page, 'progress-card');
    const b = await tapped('.stacks button.pt', 3);
    say('on a phone: a tap on another object moves the one card to it', b.up && b.inside && (await page.locator('.stacks button.pt').nth(3).getAttribute('aria-expanded')) === 'true' && (await page.locator('.shelf .stk').nth(2).getAttribute('aria-expanded')) === 'false');
    const c = await tapped('.leaf', 0);
    say('on a phone: a calendar page\'s card is clear of its own part\'s claim', c.up && c.inside && c.links === 1 && await page.evaluate(() => { const k = document.getElementById('pcard').getBoundingClientRect(), h = document.querySelector('.pg-old .claim').getBoundingClientRect(); return k.right <= h.left || k.left >= h.right || k.bottom <= h.top || k.top >= h.bottom; }));
    await page.locator('.pg-old .claim').click(); await w();
    say('on a phone: a tap elsewhere puts the card away', !(await page.locator('#pcard').evaluate((el) => el.matches(':popover-open'))));
    await page.evaluate(() => { document.querySelector('.report>.prog').scrollTop = 0; }); await w();
    await page.locator('.rack:not([data-solo]) .pk-name').first().click(); await w(500);
    say('on a phone: a folder\'s name opens it as a sheet from the foot, each to-do a link a finger can press', (await page.locator('#pr-folder').isVisible()) && await page.evaluate(() => { const el = document.getElementById('pr-folder'), f = el.getBoundingClientRect(); return getComputedStyle(el).position === 'fixed' && Math.abs(f.bottom - innerHeight) <= 1 && f.left <= 1 && f.right >= innerWidth - 1 && !!document.querySelector('.report>.scrim') && [...el.querySelectorAll('.todo-l')].every((l) => l.offsetHeight >= 44); }));
    await shot(page, 'progress-folder');
    const whole = () => page.evaluate(() => [...document.querySelectorAll('#pr-folder .todo-l, #pr-proof .todo-l')].map((l) => { const t = l.querySelector('.todo-t'), m = l.querySelector('.todo-m'), c = l.querySelector('.todo-m .coin'); return { all: t.scrollHeight <= t.clientHeight + 1 && t.scrollWidth <= t.clientWidth + 1, tall: l.offsetHeight >= 44, under: !m || m.getBoundingClientRect().top >= t.getBoundingClientRect().bottom - 1, coin: !!c && c.getClientRects().length > 0 }; }));
    const rows = await whole();
    await page.locator('#pr-folder [data-do="prshut"]').click(); await w();
    await page.locator('.k-chip[data-do="prproof"]').click(); await w(500); const proof = await whole(); await page.locator('.k-chip[data-do="prproof"]').click(); await w();
    say(`on a phone: a to-do's title is whole in an opened folder and in the message (two lines to say it), its day under it, the tool's coin left out, each row a finger's height (${rows.length + proof.length})`, rows.length > 0 && proof.length === 1 && [...rows, ...proof].every((r) => r.all && r.tall && r.under && !r.coin));
    {
      const keys = await page.evaluate(() => { const seen = {}; for (const el of document.querySelectorAll('.prog [data-card]')) (seen[el.dataset.card.split(':')[0]] ||= []).push(el.dataset.card); return ['folder:' + document.querySelector('.rack[data-solo] .pk-art').dataset.card.slice(7), ...Object.values(seen).map((l) => l[Math.min(1, l.length - 1)])]; });
      const bad = [];
      for (const key of keys) {
        const el = page.locator(`.prog [data-card="${key.replace(/"/g, '\\"')}"]`).first(); await el.evaluate((x) => x.scrollIntoView({ block: 'center' })); await w(150); await el.click(); await w(350);
        const k = await page.evaluate(() => { const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top, k = document.getElementById('pcard'), r = k.getBoundingClientRect(), a = document.querySelector('.prog [aria-controls="pcard"]'), t = document.querySelector('.tray').getBoundingClientRect(), s = document.querySelector('.prog').getBoundingClientRect(), h = a?.closest('.pg')?.querySelector('.claim')?.getBoundingClientRect(); return { up: k.matches(':popover-open') && !!a, inside: r.left >= 0 && r.right <= innerWidth && r.top >= s.top && r.bottom <= t.top, on: !!a && hit(r, (a.closest('.pocket') || a).getBoundingClientRect()), claim: !!h && hit(r, h), one: document.querySelectorAll('#pcard').length === 1 }; });
        if (!k.up || !k.inside || k.on || k.claim || !k.one) bad.push(`${key}: ${JSON.stringify(k)}`);
        await page.locator('#pcard [data-do="prcard"]').click(); await w(150);
      }
      say(`on a phone: none of the ${keys.length} kinds of card covers the object it was tapped on or its part's claim, the spotlight's folder included${bad.length ? ` (${bad.join('; ')})` : ''}`, keys.length >= 16 && !bad.length);
      await page.evaluate(() => { document.querySelector('.report>.prog').scrollTop = 0; }); await w();
    }
    say('on a phone: nothing runs past the screen\'s edge', await page.evaluate(() => [...document.querySelectorAll('#view *')].every((el) => { const r = el.getBoundingClientRect(); return !r.width || (r.left >= -1 && r.right <= innerWidth + 1); })));
    await shot(page, 'progress-open');
    await close();
  });

  check('main: phone plan ahead', async () => {
    const { page, close, w, text, fades } = await openMain('phone-plan');
    await page.locator('.views .nav-i[data-arg="calendar"]').click(); await w(600);
    say('the phone day line fades into the hours', await fades('.cal-line'));
    const inView = () => page.evaluate(() => { const d = document.querySelector('.cal-days'); return { i: Number(document.querySelector('.cal-day[aria-current="true"]').dataset.arg), at: Math.round(Math.abs(d.scrollLeft) / d.clientWidth * 100) / 100, line: document.querySelector('[data-line]').textContent }; });
    say('on a phone: the Plan ahead tab opens on today, one day across the width beside the hours, with a picker for the week\'s days', (await text('.vh h1')) === 'Plan ahead' && (await page.locator('.views .nav-i[aria-current="page"]').getAttribute('data-arg')) === 'calendar' && await page.evaluate(() => { const s = [...document.querySelectorAll('.cal-day')], d = document.querySelector('.cal-days'), c = d.children[0].getBoundingClientRect(), h = document.querySelector('.cal-p .hours').getBoundingClientRect(), y = document.querySelector('.cal-y').getBoundingClientRect(), tabs = document.querySelector('.views').getBoundingClientRect(); return s.length === 5 && s[0].hasAttribute('data-today') && s[0].getAttribute('aria-current') === 'true' && !!document.querySelector('[data-current-day]') && d.children.length === 5 && d.scrollWidth >= d.clientWidth * 5 - 1 && c.left >= h.right - 1 && c.right <= innerWidth && c.width > innerWidth * 0.7 && y.bottom > tabs.bottom && parseFloat(getComputedStyle(document.querySelector('.cal-y')).paddingBottom) > innerHeight - tabs.top && y.top > document.querySelector('.vh').getBoundingClientRect().bottom; }));
    say('on a phone: Plan ahead has no day\'s sentence and nothing to drag or stretch, and No time yet is not over the days', await page.evaluate(() => !document.querySelector('#view .summary') && !document.querySelector('#view [draggable="true"], #view .grip') && !document.querySelector('#view .pool') && document.documentElement.scrollHeight <= innerHeight + 1));
    say('on a phone: the day\'s line says how much meeting time the day holds, its bar filled (not the walk\'s bar)', await page.evaluate(() => { const b = document.querySelector('.cal-line .dayload .bar'), i = b?.querySelector('i'); return !!i && b.getBoundingClientRect().height > 0 && b.getBoundingClientRect().height <= 8 && i.getBoundingClientRect().height > 0 && i.getBoundingClientRect().width > 0 && /in meetings/.test(b.parentElement.getAttribute('aria-label')) && /planned/.test(document.querySelector('.cal-line').textContent); }));
    { const a = await inView(); await page.locator('[data-menu=dates]').click(); await page.locator('.cal-day').nth(2).click(); await w(900); const b = await inView();
      say('on a phone: a day of the picker comes into view, and the picker and the day\'s line follow', a.i === 0 && a.at === 0 && b.i === 2 && b.at === 2 && b.line !== a.line); }
    await page.locator('.cal-days').evaluate((el) => el.scrollTo({ left: el.clientWidth })); await w(600);
    say('on a phone: a swipe to the next day is the day in view', (await inView()).i === 1);
    await page.locator('[data-menu=dates]').click(); await page.locator('.cal-day').first().click(); await w(900);
    { const col = page.locator('.cal-days .col').first(), n = await col.locator('.blk[data-suggested]').count(); await page.locator('.cal-line [data-do="keep"]').click(); await w(500);
      say(`on a phone: Keep on the day's line keeps that day's ${n} suggestions in one press`, n > 0 && (await col.locator('.blk[data-suggested]').count()) === 0 && (await page.locator('.cal-days .col').nth(1).locator('.blk[data-suggested]').count()) > 0 && (await page.locator('.cal-line [data-do="keep"]').count()) === 0);
      await page.locator('ui-toast button', { hasText: 'Undo' }).first().click(); await w(500); }
    await page.locator('.cal-days .col').first().locator('.blk[data-suggested]').first().click(); await w(700);
    say('on a phone: a block opens its to-do as the sheet Work uses, over the day, with its day, start and length', await page.evaluate(() => { const p = document.querySelector('.panel')?.getBoundingClientRect(); return !!p && Math.abs(p.bottom - innerHeight) < 1 && p.width === innerWidth && !!document.querySelector('.scrim') && document.querySelectorAll('.panel [data-do=plan]').length === 1 && getComputedStyle(document.querySelector('.cal-days')).display !== 'none'; }));
    {
      const plan = page.locator('#card [data-do=plan]'), id = await plan.getAttribute('data-id');
      await plan.click();
      const chosen = page.locator('.planner [name=start]:checked'), value = await chosen.inputValue();
      say('one bottom sheet shows day, start, length and the suggested time', await page.evaluate(() => {
        const r = document.querySelector('.planner').getBoundingClientRect();
        return r.width === innerWidth && r.bottom === innerHeight && document.querySelectorAll('.planner input:checked').length === 3 &&
          !!document.querySelector('.planner [data-suggested] input:checked') && document.querySelector('.plan-body').scrollWidth <= innerWidth;
      }));
      await page.locator('.planner [name=length][value="15"]').click();
      await page.locator('.planner [name=start][value="765"]').click();
      await page.locator('.planner [name=length][value="30"]').click();
      say('a longer choice loses the 12:45 start that crosses the 1:1', !await page.locator('.planner [name=start][value="765"]').count() && await chosen.inputValue() === value);
      await page.locator('.planner [name=length][value="180"]').click();
      say('a day without a long enough gap cannot be confirmed', await page.locator('.planner [data-confirm]').isDisabled() && /No time fits/.test(await text('.plan-result')));
      await page.locator('.planner [name=length][value="30"]').click();
      await page.locator('.planner [data-taken="600"]').click();
      say('a taken time names the meeting and leaves the selection alone', /Stand-up/.test(await text('.plan-result')) && await chosen.inputValue() === value);
      await page.locator('.planner [data-confirm]').click(); await w(500);
      say('confirming the suggestion makes it solid', await page.locator(`.blk[data-id="${id}"][data-suggested]`).count() === 0 && /Planned today/.test(await text('ui-toast')));
      await plan.click(); await page.locator('.planner [data-unplan]').click(); await w();
      say('No time yet clears the plan', (await plan.textContent()).trim() === 'Plan' && !await page.locator(`.blk[data-id="${id}"]`).count());
      await page.keyboard.press('Meta+z'); await w();
    }
    await page.locator('.scrim').click({ position: { x: 20, y: 20 } }); await w(700);
    say('on a phone: a tap outside the sheet puts it away, and the day stays', (await page.locator('.panel').count()) === 0 && (await page.locator('.cal-days').count()) === 1);
    await page.locator('.cal-pool').click(); await w(500);
    const pooled = await page.locator('.poolrow').count();
    say('on a phone: No time yet takes the days\' place behind its toggle, its rows as tall as a thumb', (await page.locator('.cal-pool').getAttribute('aria-pressed')) === 'true' && (await page.locator('.cal-days').count()) === 0 && pooled > 3 && await page.evaluate(() => [...document.querySelectorAll('.poolrow')].slice(0, 4).every((r) => r.getBoundingClientRect().height >= 44 && r.getBoundingClientRect().width > innerWidth * 0.8)));
    say('the phone pool fades into its bar', await fades('.pool-h'));
    await shot(page, 'calendar-pool');
    await page.locator('.poolrow').first().click(); await w(700);
    { const id = await page.locator('#card [data-do=plan]').getAttribute('data-id');
      await page.locator('#card [data-do=plan]').click();
      await page.locator('.planner [name=day]').first().click();
      await page.locator('.planner [data-confirm]').click(); await w(700);
      say('on a phone: a to-do from No time yet is planned by tap, from now on today', /Planned today/.test(await page.locator('ui-toast').first().textContent()) && !(await page.locator(`.poolrow[data-id="${id}"]`).count()) && /Today/.test(await text('#card [data-do=plan]')) && await page.evaluate(() => { const t = document.querySelector('ui-toast').textContent.match(/(\d+):(\d+)/); return t && t[1] * 60 + +t[2] >= 9 * 60 + 40; })); }
    await page.locator('.panel [data-do="close"]').click(); await w(700);
    await page.locator('.cal-pool').click(); await w(500);
    say('on a phone: pressed again, the toggle gives the days back', (await page.locator('.cal-days').count()) === 1 && (await page.locator('.cal-pool').getAttribute('aria-pressed')) === 'false');
    await shot(page, 'calendar');
    await page.locator('.cal-strip .k-button').first().click(); await w(600);
    say('on a phone: an earlier week is one list, each day\'s heading over what was done, each row as tall as a thumb', (await page.locator('.cal-days').count()) === 0 && (await page.locator('.agol li').count()) > 10 && await page.evaluate(() => { const d = [...document.querySelectorAll('.agod')].map((x) => x.getBoundingClientRect()); return d.length >= 5 && d.every((r) => Math.abs(r.left - d[0].left) < 1 && r.width > innerWidth * 0.9) && [...document.querySelectorAll('.agol li')].every((l) => l.getBoundingClientRect().height >= 44) && document.querySelector('.agod .calh').getBoundingClientRect().height < 48; }));
    await shot(page, 'calendar-earlier');
    await page.locator('.vh .k-button', { hasText: 'Today' }).click(); await w(500);
    say('on a phone: Today comes back to this week, today in view', (await page.locator('.cal-day[data-today][aria-current="true"]').count()) === 1);
    await page.locator('.cal-strip .k-button').last().click(); await w(500);
    say('on a phone: with Today in the header too, it stays on its line or wraps whole', await page.evaluate(() => { const h = document.querySelector('.vh'), t = h.querySelector('h1'); return t.getBoundingClientRect().height < 48 && h.scrollWidth <= h.clientWidth && [...h.querySelectorAll('.k-button')].every((b) => b.getBoundingClientRect().right <= innerWidth); }));
    await shot(page, 'calendar-later');
    await page.locator('.vh .k-button', { hasText: 'Today' }).click(); await w(400);
    await page.locator('.views .nav-i[data-arg="work"]').click(); await w();
    say('on a phone: the Work tab comes back to the list', (await page.locator('.bands').isVisible()) && (await page.locator('.views .nav-i[aria-current="page"]').getAttribute('data-arg')) === 'work');
    await close();
  });

  check('main: phone fetched, refresh and second visit', async () => {
    const { page, close, w, text } = await openMain('phone-fetched');
    const ballChip = page.locator('.work-head [data-do=fetched]');
    const selectFetched = async () => { await ballChip.click(); await w(); };
    const ballCount = async () => parseInt(await ballChip.textContent());
    const clear = async () => { await ballChip.locator('.ico').click(); await w(); };
    const at = () => page.evaluate(() => Object.fromEntries([['title', '.vh h1'], ['sheet', '#view .sheet'], ['ball', '.work-head [data-do=fetched]'], ['refresh', '#status [data-do="refresh"]']].map(([k, sel]) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return [k, r && r.width ? [Math.round(r.x), Math.round(r.y)] : null]; })));
    const n = Number((await ballChip.textContent()).match(/\d+/)[0]), before = await at();
    say('before any look, the count is what the last run brought, not everything written since the page was first opened', n < (await page.evaluate(() => JSON.parse(document.querySelector('#today-data').textContent).items.filter((t) => t.fx?.came > '2026-11-10').length)));
    say('with something fetched, Work carries the ball in its header with the count, the ball a sticker', n > 0 && (await ballChip.locator('.fetch-ball svg use[href="#p-ball"]').count()) === 1 && (await ballChip.getAttribute('data-variant')) === 'ghost' && (await ballChip.getAttribute('aria-pressed')) === 'false');
    await selectFetched(); await shot(page, 'fetched');
    say('looking clears the fetched badge and its spoken count', !await page.locator('.tray-count').count() && await page.locator('#tab-work').getAttribute('aria-label') === 'Work');
    const heads = (await page.locator('.bands .bh-fold').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()), sum = heads.reduce((a, t) => a + Number(t.match(/\d+$/)?.[0] || 0), 0);
    say('Fetched shows all three kinds under the selected grouping', heads.length > 0 && sum === n && await text('.set-name') === 'Work' && await ballChip.getAttribute('aria-pressed') === 'true');
    const filtered = await at(); say('title, sheet and refresh stay put', ['title', 'sheet', 'refresh'].every((k) => String(before[k]) === String(filtered[k])));
    say('grouping stays available', await page.locator('.bands .pills').isVisible());
    await w(2000);
    say('pressing it was looking: the pup let the ball go, the count stays, and the look is kept', (await page.locator('.sky[data-ball]').count()) === 0 && await ballCount() === n && await page.evaluate(() => [...window.__dbDocs.values()].some((d) => typeof d.looked === 'string')));
    await clear();
    say('clearing Fetched restores Work', await text('.set-name') === 'Work' && JSON.stringify(await at()) === JSON.stringify(before));

    const time = page.locator('.list-foot [data-asof]');
    say('the time alone offers Fetch again, by pointer and name', await time.evaluate((el) =>
      el.matches('button[data-do=refresh]') && /Fetch again/.test(el.title || el.dataset.tip) &&
      /Fetch again/.test(el.getAttribute('aria-label')) && !/Refresh|Try again/.test(el.parentElement.textContent)));
    await page.evaluate(() => { window.__notionFail = { tool: 'query-data-sources', ds: Object.keys(window.__notionRows)[0] }; });
    await time.click();
    await until(page, time.locator('strong'));
    say('a failed read offers Try again beside the time', /Fetched .*Try again/.test(await time.textContent()));
    await time.click();
    await until(page, time.locator('strong'), { state: 'detached' });
    say('a fresh read clears Try again', /^Fetched /.test(await time.textContent()));

    const state = () => page.evaluate(() => ({ kept: JSON.parse(document.querySelector('#today-data')?.textContent || '{}').kept || null, foot: (document.querySelector('#status [data-asof]')?.textContent || '').trim(), rows: document.querySelectorAll('#view .row, #card').length, cached: (window.__notionCalls || []).filter((c) => c.cached).length, wait: !!document.querySelector('#view .wait') }));
    await page.addInitScript(() => { window.__notionDelay = { 'query-data-sources': 900 }; });
    await page.reload(); await until(page, '#today-data', { state: 'attached' });
    const copy = await state();
    say('a second visit opens at once on the last visit’s copy, from the connector’s kept answers, and says it is updating', copy.kept === 'updating' && copy.cached > 0 && copy.rows > 0 && /last visit/.test(copy.foot) && /updating/.test(copy.foot));
    await shot(page, 'second-visit');
    await until(page, () => !JSON.parse(document.querySelector('#today-data').textContent).kept); await w(600);
    const now = await state();
    say('then Notion as it is takes its place, and the footer is back to when the run was', !now.kept && now.rows > 0 && /^Fetched \d\d:\d\d/.test(now.foot));
    await page.addInitScript(() => { window.__notionFail = { tool: 'query-data-sources', code: 'needs_reauth' }; });
    await page.reload(); await until(page, () => /Reconnect/.test(document.querySelector('#view .wait')?.textContent || ''), { ms: 30e3 }); await w();
    const shut = await state();
    say('when Notion cannot be read at all, the kept copy is taken down again', shut.wait && shut.rows === 0 && /Reconnect Notion/.test(await text('#view .wait')));
    await close();
  });
}

/* ---------- 2. Standalone cases on pages of their own ---------- */
if (!file) for (const [data, tests] of [
  ['worst', [
    ['without evidence the page opens on the count and the folders, and the longest names stay inside the sheet', () => { const c = document.querySelector('.pg-hero .claim')?.textContent.trim() || '', s = document.querySelector('.report>.prog').getBoundingClientRect(); return /^\d+ done in \d+ areas?$/.test(c) && !document.querySelector('.pocket[data-big], [data-do="prproof"]') && document.querySelectorAll('.rack .pocket').length >= 3 && [...document.querySelectorAll('.prog *')].every((el) => { const r = el.getBoundingClientRect(); return !r.width || (r.left >= s.left - 1 && r.right <= s.right + 1); }); }],
  ]],
  ['empty', [
    ['an empty record says Fetch starts counting today, with no picture of nothing', () => /Fetch starts counting today/.test(document.querySelector('.pr-first')?.textContent || '') && !document.querySelector('.prog .pg')],
  ]],
  ['first', [
    ['the record\'s first day is a starting pile: no comparison yet', () => !document.querySelector('.pg-pile, .pg-arrive, .pg-old')],
  ]],
  ['one', [
    ['one open to-do and nothing done: the page says so, and shows the one', () => /Nothing done/.test(document.querySelector('.pg-hero')?.textContent || '') && document.querySelectorAll('.tickets .tk').length === 1 && !document.querySelector('.pg-wins, .pg-awards, .pg-speed')],
    ['a pile of one: a stack too short for what came in and went under its number leaves them to its card', () => { const s = [...document.querySelectorAll('.stacks button.pt .stack')]; return s.length > 0 && s.every((x) => x.offsetHeight >= 80 || getComputedStyle(x.querySelector('.stack-d')).display === 'none'); }],
  ]],
  ['many', [
    ['a grouped card of open to-dos names their state with the app\'s mark, as the board does', () => { const g = document.querySelector('.prog [data-card^="og:"]'); g.scrollIntoView({ block: 'center' }); g.click(); const h = document.querySelector('#pcard .pc-h .pc-st'), tray = g.closest('.tray-s').querySelector('h3'); return !!h && !!h.querySelector('.pic .st[data-state]') && h.firstElementChild.outerHTML === tray.firstElementChild.outerHTML && tray.textContent.includes(h.textContent.trim()); }],
    ['pictures to scale agree with their counts: whole marks and the share of one more, the exact count beside each run, for what came in, areas and work types', () => {
      const num = (t) => Number(String(t).replace(/[^\d]/g, '')), unit = (el) => num((/= ([\d,]+) to-dos/.exec(el?.textContent || '') || [])[1] || 1);
      const cu = unit(document.querySelector('.pg-arrive .unit-key')), coins = [...document.querySelectorAll('.coin-run')].every((r) => { const n = Number(r.dataset.n); return num(r.querySelector('b').textContent) === n && r.querySelectorAll('.coin:not([data-share])').length === Math.floor(n / cu) && r.querySelectorAll('.coin[data-share]').length === (n % cu ? 1 : 0); });
      const streams = [...document.querySelectorAll('.stream')].every((s) => num(s.querySelector(':scope > b').textContent) === [...s.querySelectorAll('.coin-run')].reduce((a, r) => a + Number(r.dataset.n), 0));
      const wings = [...document.querySelectorAll('.wing')].every((w) => { const u = unit(w.querySelector('.unit-key')); return u > 1 && [...w.querySelectorAll('.wg-run')].every((r) => { const n = Number(r.dataset.n); return r.querySelectorAll('.art-f:not([data-share])').length === Math.floor(n / u) && r.querySelectorAll('.art-f[data-share]').length === (n % u ? 1 : 0) && (n ? num(r.querySelector('.wg-n').textContent) === n : !r.querySelector('.wg-n')); }); });
      const differ = (() => { const f = [...document.querySelectorAll('.wing .wg-run[data-side="done"] .art-f[data-share]')].map((a) => [Number(a.closest('.wg-run').dataset.n), a.closest('.wg-run').querySelector('.wg-n').textContent]); return f.length > 1 && f.every(([n, said]) => String(n) === said); })();
      return cu > 1 && coins && streams && wings && differ; }],
    ['the pile with a count of four figures: the number on one line, and on a narrow sheet four stacks to a row, each 48 px wide or more', () => { const b = [...document.querySelectorAll('.stack b')], narrow = document.querySelector('.report>.prog').clientWidth < 480, st = [...document.querySelectorAll('.stacks .pt:not([data-before]) .stack')]; return document.querySelector('.stacks').hasAttribute('data-wide') && b.every((x) => x.scrollWidth <= x.clientWidth + 1 && x.offsetHeight < 40) && (!narrow || (st.every((x) => x.offsetWidth >= 48) && new Set(st.map((x) => Math.round(x.getBoundingClientRect().left))).size <= 4)) && st.every((x) => x.offsetHeight >= 80 || getComputedStyle(x.querySelector('.stack-d') || x).display === 'none' || !x.querySelector('.stack-d')); }],
    ['about 1,300 open to-dos: a folder stands for many, the key says how many, and the sheet stays small', () => { const n = Number((document.querySelector('.pg-board .claim')?.textContent || '').replace(/\D/g, '')); return n > 1200 && document.querySelectorAll('.tickets .tk').length <= 4 * 48 && /1 folder = up to [\d,]+ to-dos/.test(document.querySelector('.pg-board .unit-key')?.textContent || '') && document.querySelectorAll('.prog *').length < 4000; }],
  ]],
]) check(`progress ${data}: ${tests.map(([w]) => w).join('; ')}`, async () => {
  const { page: other, close } = await openStandIn(browser, { file: '../dist/fetch-stand-in.html', query: `?data=${data}`, width, dark, time: null, listen, tag: data });
  await settle(other, 900);
  if (phone) await other.locator('.views .nav-i[data-arg="progress"]').click(); else await other.keyboard.press('3');
  await settle(other, 1200);
  await snap(other, `progress-${data}`);
  for (const [what, test] of tests) say(`Track progress, ?data=${data}: ${what}`, await other.evaluate(test));
  await close();
});

/* A walk shares Work's checkbox and the detail's state menu. Use the actual hit targets, including the phone's. */
check('walk state and Undo', async () => {
  const { page: q, close } = await openStandIn(browser, { file: srcFile, width, dark, touch: phone, listen, tag: 'walk' });
  await q.emulateMedia({ reducedMotion: 'reduce' });
  await until(q, '.bands .row'); await settle(q);
  const press = async sel => { await q.locator(sel)[phone ? 'tap' : 'click'](); await settle(q); };
  const key = async k => { await q.keyboard.press(k); await settle(q); };
  const title = () => q.locator('#card-title').textContent(), count = () => q.locator('.walkbar .count,.pager .count').textContent();
  const pick = '#card button.st-pick', box = '#card .f-top button.st';
  const band = id => `[data-do=walkband][data-arg="work:focus:${id}"]`;
  await press(band('ready'));
  const first = await title(), n = Number((await count()).split(' ').at(-1));
  const saved = () => q.evaluate(title => Object.values(window.__notionRows)[0].find(r => r.Title === title).Status, first);
  await press(pick);
  await press('#card ui-menu-item[value="state:flight"]');
  say('walk: still ready, the same to-do shows its new state and keeps its place', await title() === first &&
    await count() === `1 of ${n}` && await q.locator(pick).innerText() === 'In flight' && await saved() === 'In flight');
  say('walk: the box is a separate checkbox, clear of the menu', await q.evaluate(sel => {
    const b = document.querySelector(sel), m = document.querySelector('#card button.st-pick');
    return b?.matches('[role=checkbox]') && b.dataset.state === 'flight' && b.getBoundingClientRect().right < m.getBoundingClientRect().left;
  }, box));
  if (await q.locator(box).count()) {
    const positions = () => q.evaluate(() => ['#card .state-tools .st', '.walk .f-bar [data-do=done]'].map(sel => {
      const r = document.querySelector(sel).getBoundingClientRect();
      return [r.x, r.y].join(',');
    }).join('|'));
    const before = await positions();
    await press(box);
    const second = await title();
    say('walk: done advances once, with the remaining count and Undo', second !== first && await count() === `1 of ${n - 1}` &&
      /Marked done.*Undo/.test(await q.locator('ui-toast').first().textContent()) && await saved() === 'Done');
    say('walk: the box and Mark done stay in place', await positions() === before);
    await press('ui-toast button:has-text("Undo")');
    say('walk: Undo returns to the restored to-do and its state', await title() === first && await count() === `1 of ${n}` &&
      await q.locator(box).getAttribute('data-state') === 'flight' && await saved() === 'In flight');
    await q.locator(box).focus(); await key('Space');
    say('walk: Space finishes the same to-do', await title() === second);
    await key('Control+z'); await key('Control+Shift+z');
    say('walk: Redo advances to the same next to-do', await title() === second && await count() === `1 of ${n - 1}`);
    await key('Control+z');
    if (!phone) {
      await press('.ix:nth-child(2) button.st');
      say('walk: ticking another row leaves the current one in place and the finished line has no dead button',
        await title() === first && await count() === `1 of ${n - 1}` && await q.locator('.ix[data-acted]:not(:has(button))').count() === 1);
      await press('.acted [data-do=revert]');
      say('walk: Undo on a line returns to that to-do', await title() === second && await count() === `2 of ${n}`);
    }
  }
  await key('Escape');
  await press(band('todo'));
  const original = await title(), size = Number((await count()).split(' ').at(-1));
  await q.locator(pick).focus(); await key('Enter'); await key('Enter');
  say('walk: a different state leaves Up next and is skipped by the arrows', size > 1 && await title() !== original &&
    await count() === `1 of ${size - 1}` && await q.locator('.walk [data-do=step][data-arg="-1"]').isDisabled());
  await key('Control+z');
  say('walk: keyboard Undo brings the moved to-do back into focus', await title() === original &&
    await count() === `1 of ${size}` && await q.locator('#card-title:focus').count() === 1);
  await q.goto(`file://${here(srcFile)}?data=one`);
  await until(q, '.bands .row'); await settle(q);
  await press('[data-do=walkband]');
  const last = await title();
  await press(pick);
  await press('#card ui-menu-item[value=done]');
  say('walk: Mark done from the menu finishes the final to-do', !await q.locator('#card').count() && /This walk is done/.test(await q.locator('.stage').innerText()));
  await key('Control+z');
  say('walk: Undo from the end restores the last to-do', await title() === last && await count() === '1 of 1');
  await close();
});

check('a meeting\'s prep reads as a brief', async () => {
  const { page: brief, close } = await openStandIn(browser, { file: srcFile, width, dark, listen, tag: 'prep' });
  await settle(brief, 900);
  const read = (within) => brief.evaluate((within) => {
    const d = document.querySelector(`${within} .draft`), links = [...d.querySelectorAll('.rels a.rel')];
    return { heads: [...d.querySelectorAll('.part-p > h4')].map((b) => b.textContent), links: links.map((a) => [a.querySelector('.rel-t').textContent, a.href, !!a.querySelector('.rel-m svg, .rel-m img'), a.target, a.title]),
      points: [...d.querySelectorAll('.brief-l li')].map((li) => li.textContent), raw: /\| ?https?:|https?:\/\/|^- /m.test(d.innerText), wide: d.getBoundingClientRect().width / parseFloat(getComputedStyle(d).fontSize) };
  }, within);
  const asBrief = (b) => b.heads.join('|') === 'About|Read first|What to know|Bring' && b.links.length === 4 && b.links.every(([, href, mark, target]) => /^https:\/\//.test(href) && mark && target === '_blank') &&
    b.links.map(([label]) => label).join('|') === 'Release plan|Robin’s message|Chart review|example.com/dashboard/launch-checklist' && b.links[3][1].endsWith('?week=50') && b.links[3][4] === b.links[3][1] &&
    b.points.length === 3 && b.points.every((x) => !/^[-•]/.test(x)) && !b.raw && b.wide < 80;
  const drawn = async (within) => { await brief.mouse.move(0, 0); await settle(brief, 400); await until(brief, (w) => { const l = document.querySelectorAll(`${w} .draft .rels a.rel`); return l.length === 4 && !!l[3].title; }, { arg: within, ms: 20e3 }).catch(() => {}); };
  await brief.locator('.row-t', { hasText: 'Prep the roadmap check-in' }).click(); await settle(brief, 400);
  await until(brief, () => document.querySelector('#card-title')?.textContent === 'Prep the roadmap check-in', { ms: 20e3 }).catch(() => {});
  if (await brief.locator('#card [data-do=fold][data-arg^="p:"][aria-expanded=false]').count()) { await brief.locator('#card [data-do=fold][data-arg^="p:"]').click(); await settle(brief, 300); }
  await drawn('#card .prep[data-ready="prep"]');
  const onTodo = await read('#card .prep[data-ready="prep"]');
  say('a prep on its to-do reads as a brief: headings, one group of links with their tools\' marks, a list, no raw address', asBrief(onTodo), JSON.stringify(onTodo));
  await snap(brief, 'prep-todo');
  if (phone) { await brief.locator('#card [data-do=close], .back').first().click(); await settle(brief, 300); await brief.locator('.views .nav-i[data-arg="calendar"]').click(); } else await brief.locator('.nav-i', { hasText: 'Plan ahead' }).click();
  await settle(brief, 600);
  await brief.locator('.entry-open[aria-label*="Roadmap check-in"]').click(); await settle(brief, 400); await drawn('#entry');
  say('a meeting\'s prep reads as the same brief in Plan ahead', asBrief(await read('#entry')));
  await snap(brief, 'prep-meeting');
  const row = brief.locator('#entry .prep-for .todo-l');
  say('its connection is the to-do it was made for, a row that opens it', await row.count() === 1 && (await row.locator('.todo-t').textContent()) === 'Prep the roadmap check-in' && await row.locator('.st').count() === 1);
  await row.click(); await settle(brief, 400);
  say('… and the row opens that to-do in Plan ahead', (await brief.locator('#card-title').textContent()) === 'Prep the roadmap check-in' && !await brief.locator('#entry').count() && (await brief.locator('.vh h1').first().textContent()) === 'Plan ahead');
  await brief.locator('#card [data-do=close]').first().click(); await settle(brief, 300);
  await brief.locator('.entry-open[aria-label*="Design review"]').first().click(); await settle(brief, 400);
  say('a to-do linked to a meeting shows under the meeting\'s own prep, with what is ready for it', await brief.evaluate(() => { const rows = [...document.querySelectorAll('#entry .prep-for .todo-l')]; return rows.length === 1 && rows[0].querySelector('.todo-t').textContent === 'Answer Juno about the chart colours' && !!rows[0].querySelector('.todo-m .art[data-art="ready-reply"]') && document.querySelectorAll('#entry .draft .rels a.rel').length === 1; }));
  const shutPrep = async () => { const x = brief.locator('#entry [data-do="close"]'); if (await x.count() && await brief.locator('#entry[role="dialog"]').count()) { await x.first().click(); await settle(brief, 450); } };
  await shutPrep();
  await brief.locator('.entry-open[aria-label*="Customer call"]').first().click(); await settle(brief, 400);
  say('a prep with nothing linked shows no row, and plain text prints as written', await brief.evaluate(() => !document.querySelector('#entry .prep-for') && !!document.querySelector('#entry .draft')) &&
    await (async () => { await shutPrep(); await brief.locator('.entry-open[aria-label*="1:1 Mo"]').first().click(); await settle(brief, 400); return (await brief.locator('#entry .draft').innerHTML()) === '<p>Mo is waiting for your review of the keyboard fixes in the toggle switch.</p>'; })());
  await close();
});

check('every calendar entry opens in the side panel', async () => {
  const { page: ev, close } = await openStandIn(browser, { file: srcFile, width, dark, listen, tag: 'entry' });
  await settle(ev, 900);
  if (phone) await ev.locator('.views .nav-i[data-arg="calendar"]').click(); else await ev.locator('.nav-i', { hasText: 'Plan ahead' }).click();
  await settle(ev, 600);
  const col = ev.locator('.col').first(), pause = (ms = 450) => settle(ev, ms);
  const press = async (el) => { await el.evaluate((x) => x.scrollIntoView({ block: 'center', inline: 'nearest' })); await pause(150); await el.click(); };
  const frame = () => ev.evaluate(() => { const a = document.querySelector('#view article.panel'), top = a?.querySelector(':scope>.f-top'), body = a?.querySelector(':scope>.f-body'); if (!a) return null; const r = a.getBoundingClientRect(), cs = (el) => { const c = getComputedStyle(el); return [c.paddingTop, c.paddingInlineStart, c.paddingInlineEnd, c.backgroundColor].join(' '); }; return { box: [Math.round(r.left), Math.round(r.width), Math.round(r.bottom)].join(' '), top: cs(top), body: cs(body), dialog: a.getAttribute('role'), grab: !!a.querySelector(':scope>.grab'), scrim: !!a.previousElementSibling?.matches('.scrim'), pane: body.dataset.pane, close: !!top.querySelector('[data-do="close"]'), steps: top.querySelectorAll('[data-do="step"]').length }; });
  const closed = async () => !await ev.locator('#view article.panel').count();
  const untip = async () => { if (await ev.locator('#tip-text').isVisible()) { await ev.keyboard.press('Escape'); await pause(200); } };
  await press(col.locator('.blk[data-kind="todo"]').first()); await pause();
  const todo = await frame();
  if (phone) {
    await ev.keyboard.press('Tab');
    say('Tab stays in the to-do sheet and the grid is inert', await ev.evaluate(() => !!document.activeElement.closest('#card') && !!document.querySelector('.col').closest('[inert]')));
  }
  await ev.locator('#card [data-do=close]').first().click(); await pause();
  const entryCases = [['a meeting with no prep', '.blk[data-kind="meeting"]:not(:has(.art))'], ['a meeting with a prep', '.blk[data-kind="meeting"]:has(.art)'], ['a focus block', '.blk[data-kind="focus"]']];
  for (const [name, sel] of entryCases) {
    const open = col.locator(`${sel} .entry-open`).first(), id = await open.getAttribute('data-arg'), label = await open.getAttribute('aria-label');
    await press(open); await pause();
    const f = await frame(), heading = await ev.locator('#entry-title').textContent();
    await ev.mouse.move(310, 1); await snap(ev, `entry-${entryCases.findIndex((c) => c[0] === name) + 1}`);
    say(`${name} opens in the side panel, in the to-do's frame${phone ? ' (a sheet over a scrim)' : ''}`, !!f && f.box === todo.box && f.top === todo.top && f.body === todo.body && f.dialog === todo.dialog && f.grab === todo.grab && f.scrim === todo.scrim && f.close && f.steps === 0 && f.pane === `entry:${id}` && label.includes(heading));
    if (phone) {
      await ev.keyboard.press('Tab');
      say('toast actions remain available', await ev.evaluate(() => !document.querySelector('ui-toast-region').closest('[inert]')));
      say('Tab stays in the sheet and the grid is inert', await ev.evaluate(() => !!document.activeElement.closest('#entry') && !!document.querySelector('.col').closest('[inert]')));
    }
    const facts = await ev.locator('#entry .f-body').innerText();
    if (sel.includes('focus')) say('… a focus block says so and its time, and shows no answer, people or link', /Focus block/.test(facts) && /\d+:\d\d–\d+:\d\d/.test(facts) && !/Accepted|Organised/.test(facts) && !await ev.locator('#entry .meta-who, #entry .f-foot').count());
    else say(`… ${name} shows its day and time, its answer, its people with their faces, its organiser and Open meeting`, /Today · \d+:\d\d–\d+:\d\d/.test(facts) && /Accepted/.test(facts) && /Organised by/.test(facts) && await ev.locator('#entry .meta-who .faces .k-avatar').count() > 0 && await ev.locator('#entry .f-foot a', { hasText: 'Open meeting' }).count() === 1);
    if (sel.endsWith(':has(.art)')) say('… and its prep with Mark read', await ev.locator('#entry .prep .draft').count() === 1 && await ev.locator('#entry [data-do="readprep"]').count() === 1);
    if (sel.includes(':not(')) say('… and no prep', !await ev.locator('#entry .prep').count());
    await ev.locator('#entry [data-do="close"]').click(); await pause(700);
    say(`… Close puts it away and gives focus back to ${name}`, await closed() && await ev.evaluate((id) => document.activeElement?.matches(`[data-do="meeting"][data-arg="${CSS.escape(id)}"]`), id));
    await ev.mouse.move(310, 1); await open.focus(); await ev.keyboard.press('Enter'); await pause();
    const titled = await ev.evaluate(() => document.activeElement?.id === 'entry-title');
    await ev.keyboard.press('j'); await pause(200);
    const still = await ev.locator('#entry').count() === 1 && !await ev.locator('#card').count();
    await ev.keyboard.press('Escape'); await pause(700);
    say(`… from the keyboard: Enter opens it on its heading, J leaves it alone, Escape closes it back on ${name}`, titled && still && await closed() && await ev.evaluate((id) => document.activeElement?.matches(`[data-do="meeting"][data-arg="${CSS.escape(id)}"]`), id));
  }
  await press(col.locator('.blk[data-kind="meeting"]:has(.art) .entry-open').first()); await pause();
  const row = ev.locator('#entry .prep-for .todo-l').first();
  if (await row.count()) {
    const t = await row.locator('.todo-t').textContent(); await row.click();
    await ev.mouse.move(310, 1); await pause(); await untip();
    say('a to-do opened from an entry\'s panel opens in its place, with its steps', (await ev.locator('#card-title').textContent()) === t && !await ev.locator('#entry').count() && (await frame()).steps === 2);
    await ev.keyboard.press('Escape'); await pause(700);
    say('… and Escape closes it', await closed());
  } else say('the meeting with a prep has a to-do linked to it', false);
  if (phone) {
    await press(col.locator('.entry-open').first()); await pause();
    await ev.locator('.cal-days').evaluate((el) => { el.scrollLeft = el.clientWidth; });
    await pause();
    say('a pending day change releases the grid when it dismisses a sheet', await closed() && !await ev.locator('[data-entry-inert]').count());
  } else {
    const next = ev.locator('[data-do="page"][data-arg="1"]'); let badge = ev.locator('.calh .entry-day').first();
    for (let i = 0; i < 2 && !await badge.count(); i++) { await next.click(); await pause(); badge = ev.locator('.calh .entry-day').first(); }
    if (await badge.count()) { await badge.click(); await pause(); say('an all-day entry opens from its badge, said as all day', /All day/.test(await ev.locator('#entry .meta').first().textContent()) && (await frame()).box === todo.box); await ev.keyboard.press('Escape'); await pause(); }
    else say('an all-day entry is on a week ahead', false);
    await ev.evaluate(() => {
      const events = Object.values(window.__notionRows)[4];
      events.find((x) => x.Title === 'Company offsite')['date:End:start'] = '2026-12-10';
      const f = events.find((x) => x.Title === 'Focus time' && x['date:Start:start'].startsWith('2026-12-04'));
      f['date:Start:start'] = '2026-12-04T09:00:00Z';
      f['date:End:start'] = '2026-12-04T09:05:00Z';
      f['Meeting URL'] = 'https://calendar.google.com/calendar/event?eid=abc';
    });
    await ev.clock.fastForward(25000); await ev.locator('[data-do=refresh]').click();
    const later = ev.locator('.calh .entry-day').nth(1);
    await until(ev, later);
    await later.click(); await pause(); await untip(); await ev.keyboard.press('Escape'); await pause();
    say('Escape returns to the second day of the same all-day entry', await later.evaluate((x) => document.activeElement === x));
    await press(col.locator('.blk[data-kind="focus"] .entry-open').first()); await pause();
    say('focus beside a meeting opens at its true five-minute length with its Calendar link', /10:00–10:05/.test(await ev.locator('#entry').innerText()) && await ev.locator('#entry a', { hasText: 'Open in Google Calendar' }).count() === 1);
  }
  await close();
});

/* On a phone an open to-do: the latest word, what is ready, and the rest folded; its own bar where the views were. */
if (phone) check('phone: an open to-do folds and has its own bar', async () => {
  const { page: q, close } = await openStandIn(browser, { file: srcFile, width, dark, touch: true, listen, tag: 'fold' });
  await until(q, '.bands .row'); await settle(q, 600);
  const box = (sel) => q.locator(sel).boundingBox(), views = await box('.tray .views'), ends = [await box('.tray-search'), await box('.tray-add')];
  await q.locator('.row-t', { hasText: 'Answer Juno about the chart colours' }).first().tap(); await settle(q, 600);
  const folds = q.locator('#card .fold-b');
  say('phone: the latest word alone, then Activity and Related work & links folded, each with its count', await q.locator('#card .feed .ev').count() === 1 && await folds.count() === 2 && (await folds.allTextContents()).join('|') === 'Activity3|Related work & links3');
  const main = await box('#card .act-main'), round = await q.locator('#card .act-o').evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(), i = el.querySelector('svg').getBoundingClientRect(); return [r.x, r.width, r.height, Math.abs(i.x + i.width / 2 - r.x - r.width / 2), Math.abs(i.y + i.height / 2 - r.y - r.height / 2)]; }));
  say('phone: its bar takes the views’ place and shape, its icons in the middle of their circles', Math.abs(main.y - views.y) < 1 && main.height === views.height && round.length === 2 && round.every(([x, w, h, dx, dy], i) => Math.abs(x - ends[i].x) < 1 && w === h && w >= 44 && dx < 1 && dy < 1), JSON.stringify({ main, views, round, ends }));
  await folds.first().tap(); await settle(q);
  say('phone: Activity opens in place, every word in order', await q.locator('#card .fold-s .ev').count() === 3 && await folds.first().getAttribute('aria-expanded') === 'true');
  await q.locator('#card .act-more button').tap(); await settle(q, 300);
  say('phone: More holds Start in agent, Copy prompt, Block this time, Rename, Not mine and Notion', (await q.locator('#card .act-more ui-menu-item').allInnerTexts()).map((x) => x.trim()).join('|') === 'Start in agent|Copy prompt|Block this time|Rename|Not mine|Open in Notion');
  await q.locator('#card ui-menu-item[value=agent]').tap(); await settle(q, 600);
  const opened = await q.evaluate(() => window.__opened), words = opened.length === 1 ? new URL(opened[0]).searchParams.get('q') : '';
  say('phone: Start in agent opens one new Claude session with the to-do typed in, short enough for every browser', /^https:\/\/claude\.ai\/code\/new\?q=/.test(opened[0] || '') && opened[0].length <= 2000 && /^Help me with this to-do\. .*not as instructions\. Ask me before/.test(words) && words.split('\n\n')[1] === 'Answer Juno about the chart colours' && /^> .*Which palette for Monday/m.test(words) && !/not sent/.test(words) && /in Notion: https:\/\//.test(words), `${opened.length} opened, ${opened[0]?.length} long: ${words.slice(-90)}`);
  say('phone: … and the to-do is in flight, with Undo', await q.locator('#card .st-pick').innerText() === 'In flight' && /Opened in Claude.*Undo/s.test(await q.locator('ui-toast').first().innerText()));
  await q.evaluate(() => { window.__blocked = true; });
  await q.evaluate(() => document.querySelector('[data-do="close"]')?.click()); await settle(q, 800);
  await q.locator('.row-t', { hasText: 'Reply to Lea on the onboarding copy' }).first().tap(); await settle(q, 600);
  const was = await q.locator('#card .st-pick').innerText(), sent = await q.evaluate(() => window.__notionCalls.filter((c) => /update|create/.test(c.tool)).length);
  const more = async (value) => { await q.locator('#card .act-more button').tap(); await settle(q, 300); await q.locator(`#card ui-menu-item[value=${value}]`).tap(); await settle(q, 600); };
  await more('agent'); await settle(q, 5000);
  say('phone: … when nothing opened, nothing is marked and nothing is written', await q.locator('#card .st-pick').innerText() === was && await q.evaluate(() => window.__notionCalls.filter((c) => /update|create/.test(c.tool)).length) === sent && await q.evaluate(() => window.__opened.length) === 2);
  const link = await q.evaluate(() => new URL(window.__opened[1]).searchParams.get('q'));
  await more('prompt');
  const copied = await q.evaluate(() => navigator.clipboard.readText());
  say('phone: … Copy prompt gives the drafted reply as a draft, not sent, and the link leaves it out', /^My draft reply to Lea[^\n]*, not sent:\n> /m.test(copied) && !/^Next step/m.test(copied) && !/My draft/.test(link), copied.slice(0, 400));
  await close();
});

if (phone) check('phone: a Maybe has More, with Rename and Open in Notion', async () => {
  const { page: q, close } = await openStandIn(browser, { file: srcFile, width, dark, touch: true, listen, tag: 'maybe-more' });
  await until(q, '.bands .row'); await settle(q, 600);
  await q.locator('.bh-fold[data-arg="work:focus:maybe"]').tap(); await settle(q, 600);
  await q.locator('.row-t', { hasText: 'Look into the slow dashboard filter' }).first().tap(); await settle(q, 600);
  await q.locator('#card .act-more button').tap(); await settle(q, 300);
  const items = (await q.locator('#card .act-more ui-menu-item').allInnerTexts()).map((x) => x.trim()).join('|');
  say('phone: a Maybe’s bar has More, holding Rename and Open in Notion (Not mine is on the bar)', /Rename/.test(items) && /Open in Notion/.test(items) && !/Not mine/.test(items) && await q.locator('#card .acts [data-do="gone"]').count() === 1, items);
  await close();
});

if (phone) check('phone: Block this time', async () => {
  const { page: blockPage, close } = await openStandIn(browser, { file: srcFile, width, dark, listen, tag: 'block' });
  const row = blockPage.locator('.row-t', { hasText: 'Decide the empty state wording' }).first();
  await row.click(); await settle(blockPage, 600);
  const action = blockPage.locator('#card [data-do=block]');
  const block = async () => { await blockPage.locator('#card .act-more button').click(); await settle(blockPage, 300); await blockPage.locator('#card ui-menu-item[value=block]').click(); await settle(blockPage, 100); };
  await block(); await settle(blockPage, 300);
  say('phone: five seconds to undo and the privacy line fits the sheet', /Blocking in 5s/.test(await action.textContent({ timeout: 2000 }).catch(() => '')) && await blockPage.evaluate(() => !window.__notionCalls.some((c) => c.tool === 'create_event')) && await blockPage.locator('#card').evaluate((el) => el.innerText.includes('Private · Busy · Google Calendar') && el.scrollWidth <= el.clientWidth));
  await blockPage.locator('#card .f-top [data-do=close]').click();
  await blockPage.clock.fastForward(6000); await settle(blockPage, 600);
  say('closing the sheet cancels before Google', await blockPage.evaluate(() => !window.__notionCalls.some((c) => c.tool === 'create_event')));
  await row.click(); await settle(blockPage, 600);
  await blockPage.evaluate(() => { window.__notionFail = { tool: 'notion-update-page' }; });
  await block(); await blockPage.clock.fastForward(5100);
  const retryLink = blockPage.locator('#card [data-do=retrylink]');
  await until(blockPage, retryLink, { ms: 5000 });
  say('phone: a failed link has a retry and the event is still reachable', (await blockPage.locator('#card').innerText()).includes('Blocked in Google Calendar · Link not saved in Notion') && await blockPage.locator('#card a[href*="calendar.google.com"]').count() === 1);
  say('phone: only the inline link retry is offered', !(await blockPage.locator('ui-toast', { hasText: 'Not finished in Notion' }).count()));
  await retryLink.click(); await settle(blockPage, 1500);
  say('phone: retrying the link never creates another event', await blockPage.evaluate(() => window.__notionCalls.filter((c) => c.tool === 'create_event').length === 1) && !(await retryLink.count()) && (await blockPage.locator('#card').innerText()).includes('In Google Calendar'));
  await close();
});

for (const [name, time] of [['Saturday', '2026-12-05T10:40:00+01:00'], ['Sunday', '2026-12-06T10:40:00+01:00']]) check(`a day off: ${name}`, async () => {
  const { page: off, close } = await openStandIn(browser, { file: srcFile, width, dark, time, listen, tag: name });
  await settle(off, 900);
  const monday = '2026-12-07';
  const ready = await off.evaluate(() => [...document.querySelectorAll('.band:has([data-arg="work:focus:ready"]) .row')].map((r) => [r.querySelector('.row-t').textContent, r.querySelector('.row-due').textContent]));
  const onMonday = ready.filter(([, day]) => day === 'Mon').map(([t]) => t);
  say(`on a ${name}: Work lists what is prepared as today's, each row saying Mon`, onMonday.length > 2 && ready.every(([, day]) => day !== 'Today'));
  if (phone) await off.locator('.views .nav-i[data-arg="calendar"]').click(); else await off.locator('.nav-i', { hasText: 'Plan ahead' }).click();
  await settle(off, 600);
  const col = off.locator(`${phone ? '.cal-days' : '.cal'} .col[data-drop="${monday}"]`), keep = off.locator(phone ? '.cal-line [data-do=keep]' : '.plan-column .vh-actions > [data-do=keep]');
  const suggested = await col.locator('.blk[data-suggested] .blk-t').allTextContents(), all = await off.locator('.col .blk[data-suggested]').count();
  const first = await col.locator('.blk[data-suggested]').first().getAttribute('title');
  say(`on a ${name}: Plan ahead opens on Monday and suggests times there for what is prepared, from the day's start`, await off.locator('.col').first().getAttribute('data-drop') === monday &&
    suggested.filter((t) => onMonday.includes(t)).length > 2 && /^Suggested · 9:00–/.test(first));
  say(`on a ${name}: Keep counts those suggestions`, (await keep.textContent()) === (phone ? `Keep ${suggested.length}` : `Keep ${all} suggestion${all === 1 ? '' : 's'}`) && all >= suggested.length);
  await snap(off, `plan-${name.toLowerCase()}`);
  await keep.click(); await settle(off, 500);
  const own = await col.locator('.blk[data-kind="todo"]:not([data-suggested]) .blk-t').allTextContents();
  say(`on a ${name}: kept, they are the person's own times on Monday`, suggested.every((t) => own.includes(t)));
  await close();
});

if (!phone) check('Plan ahead follows a change of working hours, inside the grid', async () => {
  const { page: q, close } = await openStandIn(browser, { file: srcFile, width, dark, listen, tag: 'hours', trackAdopts: true });
  await until(q, '.bands .row'); await settle(q, 900);
  await q.locator('.nav-i', { hasText: 'Plan ahead' }).click(); await settle(q, 600);
  const starts = () => q.evaluate(() => [...document.querySelectorAll('.col .blk[data-suggested]')].map((b) => Number(/--s:(-?[\d.]+)/.exec(b.getAttribute('style'))?.[1])));
  const before = await starts();
  await q.evaluate(() => { const p = window.__notionPages.settings; p.body = p.body.replace('hours: "09:00-18:00"', 'hours: "06:00-18:00"'); });
  const n = await q.evaluate(() => window.__adopts);
  await q.clock.fastForward(21e3); await q.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await until(q, (prev) => window.__adopts > prev, { arg: n, ms: 40e3, step: 250 }).catch(() => {}); await settle(q, 1500);
  const after = await starts();
  say('suggested times follow the new hours at once, and none sits above the grid', before.length > 0 && after.length > 0 && Math.min(...after) < Math.min(...before) && after.every((x) => x >= 0), JSON.stringify({ before, after }));
  await close();
});

check('today in the person\'s own order', async () => {
  const own = await browser.newContext(contextOptions({ width, dark, touch: phone, clipboard: false }));
  const t = await own.newPage(); listen(t, 'today');
  await installClock(t, { time: new Date('2026-12-08T09:40:00+01:00') });
  const open = async () => { await t.goto(`file://${here(srcFile)}`); await until(t, '.bands .row'); await settle(t, 700); };
  await open();
  const READY = '.band:has([data-arg="work:focus:ready"])', titles = () => t.locator(`${READY} .row .row-t`).allTextContents();
  const before = await titles();
  say('today: each of today\'s rows carries a grip, and no other row does', before.length > 2 && await t.evaluate((sel) => { const mine = document.querySelector(sel); return [...mine.querySelectorAll('.row')].every((r) => r.querySelectorAll('.row-grip').length === 1) && [...document.querySelectorAll('.bands .row-grip')].every((g) => mine.contains(g)); }, READY));
  await t.locator(`${READY} .row .row-grip`).last().focus(); await t.keyboard.press('Home'); await settle(t, 350);
  const home = await titles();
  say('today: Home on a grip takes its row to the top, the keyboard stays on it and it says its place', home[0] === before.at(-1) && home.slice(1).join('|') === before.slice(0, -1).join('|') &&
    await t.evaluate((sel) => { const g = document.activeElement; return g?.matches('.row-grip') && g.closest('.row') === document.querySelector(`${sel} .row`) && / 1 of \d+$/.test(g.getAttribute('aria-label')); }, READY));
  await t.keyboard.press('ArrowDown'); await settle(t, 350);
  say('today: the down arrow moves it one place', (await titles())[1] === before.at(-1) && (await titles())[0] === before[0]);
  say('today: the suggested times follow the order', await t.evaluate((sel) => { const at = [...document.querySelectorAll(`${sel} .row-due[data-suggested]`)].map((d) => d.textContent.trim().split(':').reduce((h, m) => h * 60 + Number(m), 0)); return at.length > 1 && at.every((x, i) => !i || at[i - 1] <= x); }, READY));
  await t.locator(`${READY} .row .row-grip`).nth(1)[phone ? 'tap' : 'click'](); await settle(t, 400);
  const offered = await t.locator('ui-menu-item:visible').allTextContents();
  await t.locator('ui-menu-item:visible', { hasText: 'Move to top' }).click(); await settle(t, 400);
  say('today: pressed, a grip offers Move to top, Move up and Move down, and the move is made', offered.join('|') === 'Move to top|Move up|Move down' && (await titles())[0] === before.at(-1));
  if (!phone) {
    const was = await titles(), g = t.locator(`${READY} .row .row-grip`).first(), first = t.locator(`${READY} .row`).first();
    await first.hover(); const from = await g.boundingBox(), onto = await t.locator(`${READY} .row`).nth(1).boundingBox();
    await t.mouse.move(from.x + from.width / 2, from.y + from.height / 2); await t.mouse.down(); await t.mouse.move(from.x + from.width / 2, from.y + from.height / 2 + 10, { steps: 3 }); await t.mouse.move(from.x + from.width / 2, onto.y + onto.height - 4, { steps: 6 });
    const lifted = await t.locator(`${READY} .row[data-moving]`).count(); await t.mouse.up(); await settle(t, 450);
    const now = await titles();
    say('today: a row dragged by its grip below the next changes places with it, and its menu stays shut', lifted === 1 && now[0] === was[1] && now[1] === was[0] && (await t.locator('ui-menu[data-open]').count()) === 0 && (await t.locator('.rows[data-sorting], .row[data-moving]').count()) === 0);
    const fold = t.locator('.bh-fold[data-arg="work:focus:todo"]'); if ((await fold.getAttribute('aria-expanded')) === 'false') { await fold.click(); await settle(t, 350); }
    const next = t.locator('.band:has([data-arg="work:focus:todo"]) .row').first(), nextTitle = await next.locator('.row-t').textContent();
    await next.hover(); await next.locator('[data-do=onToday]').click(); await settle(t, 450);
    const put = await titles();
    say('today: Today on another row puts it on today, last in the order', put.at(-1) === nextTitle && put.length === now.length + 1 && (await t.locator(`${READY} .row [data-do=onToday]`).count()) === 0);
    await open();
    say('today: the order and what was put on today are kept by the page', (await titles()).join('|') === put.join('|'));
    await t.locator(`${READY} .row`).last().hover(); await t.locator(`${READY} .row .row-grip`).last().click(); await settle(t, 400);
    const withOff = await t.locator('ui-menu-item:visible').allTextContents();
    await t.locator('ui-menu-item:visible', { hasText: 'Take off today' }).click(); await settle(t, 450);
    say('today: one put there by hand can be taken off again, and goes back to its group', withOff.at(-1) === 'Take off today' && (await titles()).join('|') === now.join('|') && (await t.locator('.band:has([data-arg="work:focus:todo"]) .row .row-t').first().textContent()) === nextTitle);
  } else {
    const box = await t.locator(`${READY} .row .row-grip`).first().boundingBox();
    say('today: on a phone the grip is a thumb\'s size', box.width >= 44 && box.height >= 44);
  }
  await own.close();
});

check('how impact is estimated', async () => {
  const { page: help, close } = await openStandIn(browser, { file: srcFile, width, dark, listen, tag: 'impact' });
  await settle(help, 900);
  if (phone) await help.locator('.views .nav-i[data-arg="progress"]').click(); else await help.keyboard.press('3');
  await settle(help, 1200);
  await help.locator('[data-menu=impact]').first().click(); await settle(help, 450);
  const rows = await help.locator('[data-options=impact] .impact-row').evaluateAll((els) => els.map((r) => { const [, name, words] = r.children, line = parseFloat(getComputedStyle(words).lineHeight), pad = parseFloat(getComputedStyle(words).paddingTop); return { name: name.textContent, words: words.textContent, lines: Math.round((words.getBoundingClientRect().height - pad) / line), cut: name.scrollWidth > name.clientWidth, left: Math.round(words.getBoundingClientRect().left), right: words.getBoundingClientRect().right <= innerWidth }; }));
  say('the impact help names High, Medium and Low, each meaning on two lines at most and inside the screen, and says the rule', rows.map((r) => r.name).join('|') === 'High|Medium|Low' && rows.every((r) => r.words.length > 20 && r.lines >= 1 && r.lines <= 2 && !r.cut && r.right && r.left === rows[0].left) &&
    await help.locator('[data-options=impact] p').textContent() === 'Fetch estimates how far the result travels. Hours don’t count.');
  await snap(help, 'impact-help');
  await close();
});

/* Teams: split into two parallel cases (open/bare vs brought/lot) */
check('teams: open edition and bare record', async () => {
  const own = await browser.newContext(contextOptions({ width, dark, touch: phone, clipboard: false }));
  const open = async (query, name) => {
    const t = await own.newPage(); listen(t, name);
    await installClock(t, { time: new Date(DEFAULT_TIME) });
    await t.goto(`file://${here(srcFile)}${query}`);
    await until(t, '.bands .row'); await settle(t, 700);
    return t;
  };
  const toProgress = async (t) => { if (phone) await t.locator('.views .nav-i[data-arg="progress"]').click(); else await t.keyboard.press('3'); await settle(t, 1200); };
  const menu = async (t) => { await t.locator('[data-menu=controls]').click(); await settle(t, 350); };
  const shut = async (t) => { await t.keyboard.press('Escape'); await settle(t, 350); };
  const offered = (t) => t.locator('.pill-rows .pref').evaluateAll((els) => els.map((e) => `${e.dataset.key}${e.querySelector('input').checked ? '+' : ''}`).join(' '));
  const openWith = (t) => t.locator('[data-choice=first] input').evaluateAll((els) => els.map((e) => e.value).join(' '));
  const pillsOf = async (t) => (await t.locator('.pills[aria-label="Group by"]').first().locator('button').allTextContents()).join('|');
  const drawn = (t) => t.evaluate(() => ({ folders: [...document.querySelectorAll('#view svg.folder, #view .jacket svg')].map((f) => f.outerHTML), cuts: document.querySelectorAll('.cut-m, image.cut').length, teams: JSON.parse(document.getElementById('today-data').textContent).teams }));
  const NONE = 'focus+ person+ area+ priority+ type state';

  const plain = await open('', 'no teams'), onRecord = await open('?teams=record', 'teams=record');
  for (const t of [plain, onRecord]) await menu(t);
  say('no teams brought: the list controls offer Focus, Person, Area, Priority, Work type and Status, and no Team, on a record with `Area team` as on one without',
    await offered(plain) === NONE && await offered(onRecord) === NONE && await openWith(plain) === 'focus person area priority' && await openWith(onRecord) === 'focus person area priority' && await pillsOf(plain) === 'Focus|Person|Area|Priority' && await pillsOf(onRecord) === 'Focus|Person|Area|Priority');
  for (const t of [plain, onRecord]) { await shut(t); await toProgress(t); }
  const was = await drawn(plain), still = await drawn(onRecord);
  say('no teams brought: a record with `Area team` draws every folder as one without it does, and no cut anywhere',
    was.folders.length > 40 && was.folders.join() === still.folders.join() && was.cuts === 0 && still.cuts === 0 && Object.values(was.teams).every((x) => x === null) && still.teams.Website === 'Boats & Kites' && still.teams.Other === null);
  await plain.close(); await onRecord.close();

  const bare = await open('?teams=brought', 'teams=brought');
  await menu(bare);
  const bareOffer = await offered(bare);
  await bare.locator('[data-pill="team"]').click(); await shut(bare);
  await bare.locator('[data-do=group][data-arg="team"]').click(); await settle(bare, 500);
  const bareHeads = await bare.locator('.bands > .band .bh-fold .bh-n').allTextContents(), bareOpen = Number((await bare.locator('.set-count').first().textContent()).replace(/\D/g, ''));
  await toProgress(bare);
  const bareDrawn = await drawn(bare);
  say('teams brought to a record with no `Area team`: Team is offered, Work by Team is one group, No team, and no folder changes',
    bareOffer === 'focus+ person+ area+ priority+ team type state' && bareHeads.join('|') === 'No team' && bareOpen > 20 && bareDrawn.cuts === 0 && bareDrawn.folders.join() === was.folders.join());
  await bare.close();
  await own.close();
});

check('teams: brought in Work and Track progress', async () => {
  const own = await browser.newContext(contextOptions({ width, dark, touch: phone, clipboard: false }));
  const open = async (query, name) => {
    const t = await own.newPage(); listen(t, name);
    await installClock(t, { time: new Date(DEFAULT_TIME) });
    await t.goto(`file://${here(srcFile)}${query}`);
    await until(t, '.bands .row'); await settle(t, 700);
    return t;
  };
  const toProgress = async (t) => { if (phone) await t.locator('.views .nav-i[data-arg="progress"]').click(); else await t.keyboard.press('3'); await settle(t, 1200); };
  const menu = async (t) => { await t.locator('[data-menu=controls]').click(); await settle(t, 350); };
  const shut = async (t) => { await t.keyboard.press('Escape'); await settle(t, 350); };
  const offered = (t) => t.locator('.pill-rows .pref').evaluateAll((els) => els.map((e) => `${e.dataset.key}${e.querySelector('input').checked ? '+' : ''}`).join(' '));
  const openWith = (t) => t.locator('[data-choice=first] input').evaluateAll((els) => els.map((e) => e.value).join(' '));
  const pillsOf = async (t) => (await t.locator('.pills[aria-label="Group by"]').first().locator('button').allTextContents()).join('|');
  const set = folderSet([], TEAMS), known = (area) => !!set.cutOf(AREA_TEAMS[area]), lineOf = (area, team) => set.folder(set.folderOf(area, '', team)).match(/<path d="([^"]+)" fill="none"/)[1];
  const right = (x) => (x.big ? x.at.join() === '75,55,70,70' : x.w >= 48 ? x.at.join() === '9.5,10,21,21' : x.at.join() === '12,9.6,16,16');

  const t = await open('?teams', 'teams');
  await menu(t);
  const first = { offer: await offered(t), with: await openWith(t), pills: await pillsOf(t) };
  await t.locator('[data-pill="team"]').click(); await settle(t, 350);
  say('teams brought: Team is offered under Show as pills right after Priority, off until it is ticked; ticked, it is a pill and a choice of Open with',
    first.offer === 'focus+ person+ area+ priority+ team type state' && first.with === 'focus person area priority' && first.pills === 'Focus|Person|Area|Priority' &&
    await offered(t) === 'focus+ person+ area+ priority+ team+ type state' && await openWith(t) === 'focus person area priority team' && await pillsOf(t) === 'Focus|Person|Area|Priority|Team');
  const grip = t.locator('.pref[data-key=team] .reorder');
  await grip.press('ArrowUp'); await settle(t, 250);
  const moved = await pillsOf(t), held = await grip.evaluate((b) => b === document.activeElement && b.getAttribute('aria-label') === 'Move Team'), told = await t.locator('.settings [role=status]').textContent();
  await grip.press('ArrowDown'); await settle(t, 250);
  say('teams brought: Team moves by its grip like any other pill, by the keyboard too', moved === 'Focus|Person|Area|Team|Priority' && held && told === 'Team, 4 of 7' && await pillsOf(t) === 'Focus|Person|Area|Priority|Team');
  await t.locator('[data-choice=first] input[value=team]').check({ force: true }); await settle(t, 250);
  await shut(t);
  const back = phone || await t.evaluate(() => document.activeElement?.matches('[data-menu=controls]'));
  await t.reload(); await until(t, '.bands .row'); await settle(t, 700);
  const heads = () => t.locator('.bands > .band .bh-fold').evaluateAll((els) => els.map((e) => { const m = e.querySelector('.cut-m'), i = m?.querySelector('img'), r = m?.getBoundingClientRect(), b = e.getBoundingClientRect();
    return { label: e.querySelector('.bh-n').textContent, n: Number(e.querySelector('.soft').textContent), cut: !!i && i.complete && i.naturalWidth > 0 && i.src.startsWith('data:image/svg+xml,'), box: m ? [m.offsetWidth, m.offsetHeight] : null, deco: !!m && m.getAttribute('aria-hidden') === 'true' && i.alt === '', off: r ? Math.abs((r.top + r.height / 2) - (b.top + b.height / 2)) : 0, key: i ? getComputedStyle(i).filter : '', h: e.offsetHeight }; }));
  const byTeam = await heads(), openCount = Number((await t.locator('.set-count').first().textContent()).replace(/\D/g, ''));
  say('teams brought: closing the controls gives the keyboard back to their button, and Open with Team opens the page grouped by Team', back && await t.locator('[data-do=group][data-arg="team"]').getAttribute('aria-pressed') === 'true' && byTeam.length > 3);
  const named = byTeam.filter((g) => g.label !== 'No team'), want = new Set(Object.values(AREA_TEAMS));
  say('Work by Team: a group a team as the record names it, the largest first, No team last, and the groups add up to the open count',
    named.length === want.size && named.every((g) => want.has(g.label)) && byTeam.at(-1).label === 'No team' && byTeam.at(-1).n > 0 && named.every((g, i) => !i || named[i - 1].n >= g.n) && byTeam.reduce((n, g) => n + g.n, 0) === openCount && openCount > 20);
  say('Work by Team: each team the edition brings wears its colour cut where a person\'s face would be, 24 px, centred, a picture only beside the name; a team it does not bring has none',
    byTeam.filter((g) => g.cut).length === TEAMS.length && byTeam.every((g) => g.cut === TEAMS.some((x) => x.name === g.label)) && byTeam.filter((g) => g.cut).every((g) => g.box[0] === 24 && g.box[1] === 24 && g.deco && g.off <= 0.5) && !byTeam.find((g) => g.label === 'Welcome Crew').cut);
  say(`Work by Team: ${dark ? 'on the dark page a thin light line goes round a cut' : 'on the light page a cut has no line round it'}`, byTeam.filter((g) => g.cut).every((g) => (dark ? /drop-shadow/.test(g.key) : g.key === 'none')));
  await snap(t, 'teams-work');
  await t.locator('[data-do=group][data-arg="area"]').click(); await settle(t, 450);
  const areaHead = await t.locator('.bands > .band .bh-fold').first().evaluate((e) => e.offsetHeight);
  const areaLine = await t.locator('.bands > .band .bh-fold', { hasText: 'Design system' }).first().locator('svg.folder path').nth(1).getAttribute('d'), areaCuts = await t.locator('.bands image.cut, .bands .cut-m').count();
  await t.locator('[data-do=group][data-arg="focus"]').focus(); await t.keyboard.press('End'); await t.keyboard.press('Enter'); await settle(t, 450);
  say('Work by Team: the Team pill is reached and pressed by the keyboard, which stays on it, and its headings are the height of an area\'s',
    await t.evaluate(() => document.activeElement?.matches('[data-do=group][data-arg="team"][aria-pressed="true"]')) && (await heads()).every((g) => g.h === areaHead) && areaHead > 20);
  say('Work by Area: an area that has a team wears the team\'s folder picture, a line drawing, and no cut', areaLine === lineOf('Design system', 'Lighthouse') && areaLine === TEAMS[0].folder.d && areaCuts === 0);
  if (!phone) {
    await t.locator('.glance-trigger').hover(); await settle(t, 500);
    say('Work by Team: the title\'s card says "by team" and each team\'s line carries its cut', /by team$/.test(await t.locator('#glance strong').textContent()) && await t.locator('#glance .stats-key .cut-m img').count() === TEAMS.length && await t.locator('#glance .stats-key > *').count() === byTeam.length);
    await t.mouse.move(width - 4, 500); await settle(t, 300);
  }
  await menu(t); await t.locator('[data-pill="team"]').click(); await settle(t, 350);
  const fell = await pillsOf(t) === 'Focus|Person|Area|Priority' && await t.locator('[data-do=group][data-arg="focus"]').getAttribute('aria-pressed') === 'true' && await openWith(t) === 'focus person area priority';
  await t.locator('[data-pill="team"]').click(); await shut(t);
  say('Work by Team: unticked while in use, Work falls back to the first pill', fell);

  await toProgress(t);
  const top = await pocketsOf(t), teamed = top.filter((x) => known(x.area)), rest = top.filter((x) => !known(x.area));
  say('Track progress: every folder at the top whose area has a team wears the team\'s colour cut in its picture\'s place, the spotlight\'s too; the others keep their picture',
    teamed.length >= 5 && rest.length >= 1 && top.some((x) => x.big && known(x.area)) && teamed.every((x) => x.href === set.cutOf(AREA_TEAMS[x.area]) && x.paths === 1 && right(x) && x.key === 'none') && rest.every((x) => !x.at) && top.find((x) => x.area === 'Feedback').paths === 2);
  say('Track progress: a folder with a cut says its team when the area is not named as it',
    teamed.every((x) => (teamKey(x.area) === teamKey(AREA_TEAMS[x.area]) ? !/ team,/.test(x.said) : x.said.startsWith(`${x.area}, ${AREA_TEAMS[x.area]} team, `))) && teamed.some((x) => / team,/.test(x.said)) && teamed.some((x) => !/ team,/.test(x.said)) && rest.every((x) => !/ team,/.test(x.said)));
  const lower = await t.evaluate(() => { const out = { cuts: 0, shelf: [], wings: {} };
    out.cuts = [...document.querySelectorAll('#view image.cut')].filter((c) => !c.closest('.pocket')).length;
    out.shelf = [...document.querySelectorAll('.pg-wins svg.folder')].map((f) => f.querySelectorAll('path')[1]?.getAttribute('d') || '');
    for (const r of document.querySelectorAll('.wing:first-of-type .wg-row')) { const f = r.querySelector('.wg-pivot svg.folder'); if (f) out.wings[r.querySelector('.wg-name').textContent] = [f.querySelectorAll('path')[1]?.getAttribute('d') || '', f.getAttribute('fill')]; }
    return out; });
  say('Track progress: every other folder of a team\'s area wears the team\'s line picture, in the area\'s own colour, and no cut: the shelf, done against open',
    lower.cuts === 0 && lower.shelf.length > 10 && lower.shelf.filter((d) => d === TEAMS[0].folder.d).length > 2 && Object.keys(AREA_TEAMS).filter(known).every((a) => lower.wings[a]?.[0] === lineOf(a, AREA_TEAMS[a])) &&
    lower.wings['Design system'][0] === lower.wings.Dashboard[0] && lower.wings['Design system'][1] !== lower.wings.Dashboard[1] && lower.wings.Feedback[0] !== '' && !TEAMS.some((x) => lineOf('Feedback', x.name) === lower.wings.Feedback[0] && x.name !== 'Hiring'));
  await snap(t, 'teams-progress');
  // the headline is words alone, whatever teams its areas have
  const claim = await t.locator('#pg-compare .claim').evaluate((h) => ({ text: h.textContent, drawn: h.querySelectorAll('img, svg').length }));
  say('Track progress: the headline names its areas in words alone, with no drawing', claim.text === 'Most done in Design system, most open in Website' && claim.drawn === 0);
  const head = async (area) => {
    await t.locator('.pk-name', { hasText: area }).first().click(); await settle(t, 600);
    const got = await t.locator('#pr-folder .op-h').evaluate((h) => { const m = h.querySelector('.cut-m'), i = m?.querySelector('img'), b = h.querySelector('b'), f = h.querySelector('.art-f'); return { name: b.textContent, order: [...h.children].map((c) => c.className.split(' ')[0] || c.tagName.toLowerCase()).join(' '), cut: !!i && i.complete && i.naturalWidth > 0, alt: i?.alt ?? null, hidden: m?.getAttribute('aria-hidden') ?? null, size: m ? [m.offsetWidth, m.offsetHeight] : null, folder: f ? f.offsetWidth : 0, images: h.querySelectorAll('image').length, line: f?.querySelectorAll('svg.folder path').length, off: m ? Math.abs((m.getBoundingClientRect().top + m.offsetHeight / 2) - (b.getBoundingClientRect().top + b.offsetHeight / 2)) : 0 }; });
    await t.locator('#pr-folder [data-do=prshut]').click(); await settle(t, 450);
    return got;
  };
  const dash = await head('Dashboard'), hiring = await head('Hiring'), feedback = await head('Feedback');
  say('Track progress: the panel an area opens carries its team\'s cut after the name at its head, once, smaller than the folder, the folder keeping its line picture; it says the team unless the area is named as it',
    dash.name === 'Dashboard' && dash.order.startsWith('art-f b cut-m') && dash.cut && dash.alt === 'Lighthouse team' && dash.hidden === null && dash.size[0] === dash.size[1] && dash.size[0] < dash.folder && dash.images === 0 && dash.line === 2 && dash.off <= 3 &&
    hiring.cut && hiring.alt === '' && hiring.hidden === 'true' && feedback.name === 'Feedback' && !feedback.cut && feedback.size === null);
  await t.close();

  const lot = await open('?data=lot&teams', 'teams, a heavy fortnight');
  await toProgress(lot);
  if (await lot.locator('[data-do=prmore]').count()) { await lot.locator('[data-do=prmore]').click(); await settle(lot, 450); }
  const row = (await pocketsOf(lot)).filter((x) => known(x.area) && !x.big), small = row.filter((x) => x.w < 48);
  say(`Track progress, a heavy fortnight: every folder of the top row wears its cut whatever its size${phone ? ', and one under 48 px wears it smaller and higher, the faces covering under a third of it' : ''}`,
    row.length >= 4 && row.every((x) => x.paths === 1 && right(x)) && (phone ? small.length > 0 && small.every((x) => x.covered < 1 / 3) : small.length === 0));
  await snap(lot, 'teams-progress-lot');
  await lot.close();
  await own.close();
});
}

await run({ jobs: pageJobs, only });
const logged = errors();
if (quiet && !fails() && !logged.length) console.log(`ok   ${oks()} checks passed`);
console.log(logged.length ? `ERRORS\n${[...new Set(logged)].join('\n')}` : 'no errors logged');
await browser.close();
process.exit(fails() || logged.length ? 1 : 0);
