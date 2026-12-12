// LOOK. Click through the built page and keep screenshots of each state, for a person to look at.
//   node build/page.mjs --stub && node checks/look.mjs [--dark] [--width=390] [--file=../dist/fetch-stand-in/index.html]
// It runs on the page over the stand-in for Notion (host/stand-in.mjs), its browser clock set to a weekday morning;
// --file names another build of the same page (the split one: index.html and its four files).
// Screenshots go to shots/polish/ (git-ignored). Each line printed is
// one check: "ok" or "FAIL". The last line lists any error the page logged. The command fails on any FAIL or error.
import { chromium } from '@playwright/test';

const dark = process.argv.includes('--dark'), width = Number(process.argv.find((a) => a.startsWith('--width='))?.slice(8) || 1440);
const file = process.argv.find((x) => x.startsWith('--file='))?.slice(7); // another build of the same page, e.g. ../dist/fetch-stand-in/index.html
const here = (p) => new URL(p, import.meta.url).pathname, tag = `${file ? 'file-' : ''}${dark ? 'dark' : 'light'}-${width}`;
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 }, colorScheme: dark ? 'dark' : 'light', timezoneId: 'Europe/Berlin', locale: 'en-GB', permissions: ['clipboard-read', 'clipboard-write'] });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.clock.install({ time: new Date('2026-12-04T09:40:00+01:00') });
await page.goto(`file://${here(file || '../dist/fetch-stand-in.html')}`);
await page.waitForSelector('#today-data', { state: 'attached', timeout: 15e3 });
const w = (ms = 350) => page.waitForTimeout(ms);
let fails = 0;
const say = (m, c) => { if (!c) fails++; console.log(c ? 'ok  ' : 'FAIL', m); };
const shot = async (name, full = false) => { await w(); await page.screenshot({ path: here(`../shots/polish/${name}-${tag}.png`), fullPage: full }); };
const title = () => page.locator('#card-title').textContent();
const text = (sel) => page.locator(sel).first().textContent();
const wide = width > 1100, phone = width <= 640;
// a to-do's main button: in its card, and on a phone pinned under a walk's row of cards
const LEAD = '#card [data-lead]';
const toWork = async () => { if (phone) { if (await page.locator('.back').count()) await page.locator('.back').click(); } else await page.locator('.nav-i', { hasText: 'All work' }).click(); await w(); };
const groupBy = async (v) => { await page.locator(`#groupby ui-toggle[value="${v}"] button`).click(); await w(); };
await w(900);

/* the page opens on All work, on a phone too */
const chips = '.summary .say.lens .k-chip';
say('the page opens on All work; the corner is the pup alone, no greeting', (await page.locator('.vh h1').first().textContent()) === 'All work' && (await page.locator('.brand .sky').isVisible()) && !(await text('.brand')).trim());
if (phone) {
  say('on a phone: one list, and under the thumb three tabs, All work current', (await page.locator('.bands').isVisible()) && (await page.locator('.views .nav-i').allTextContents()).map((t) => t.replace(/\d/g, '').trim()).join('|') === 'All work|Calendar|Track progress' && (await page.locator('.views .nav-i[aria-current="page"]').getAttribute('data-arg')) === 'work' && await page.evaluate(() => { const r = document.querySelector('.views').getBoundingClientRect(), tabs = [...document.querySelectorAll('.views .nav-i')].map((b) => b.getBoundingClientRect()); return Math.abs(r.bottom - innerHeight) < 1 && tabs.every((t) => t.height >= 44 && Math.abs(t.width - tabs[0].width) < 1 && t.bottom <= innerHeight); }));
  say(`on a phone: Walk through today\'s to-dos is a small accent at the end of All work\'s header${width < 360 ? '' : ', on its one line'}`, /^Walk through \d+$/.test((await text('.vh [data-do="today"]')).trim()) && /^Walk through today’s \d+$/.test(await page.locator('.vh [data-do="today"]').getAttribute('aria-label')) && (await page.locator('.vh [data-do="today"]').getAttribute('data-size')) === 's' && await page.evaluate(() => { const h = document.querySelector('.vh'), b = h.querySelector('[data-do="today"]').getBoundingClientRect(), t = h.querySelector('h1').getBoundingClientRect(); return h.lastElementChild.matches('[data-do="today"]') && (innerWidth < 360 || Math.abs(b.top + b.height / 2 - (t.top + t.height / 2)) < 4) && h.getBoundingClientRect().right - b.right < 17; }));
  say('on a phone: the pup and search on top, no day\'s sentence', (await page.locator('.brand').boundingBox()).y < 8 && (await page.locator('.find .nav-i').isVisible()) && (await page.locator('.summary').count()) === 0);
  say('on a phone: the page itself never scrolls; the list does', await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.body.scrollHeight <= innerHeight + 1));
  const n = Number((await text('.vh [data-do="today"]')).match(/\d+/)[0]);
  await page.locator('.vh [data-do="today"]').click(); await w();
  say('on a phone: the button walks today\'s to-dos as a row of cards, the next one\'s edge in view, the button and the count pinned under it where the tabs were', (await text('.hello.chunk h1')) === 'Today' && !(await page.locator('.views').isVisible()) && await page.evaluate((n) => { const t = document.querySelector('.track'), c = [...t.children], bar = document.querySelector('[data-bar]').getBoundingClientRect(); return c.length === n && c[1].getBoundingClientRect().left < innerWidth - 8 && c[0].getBoundingClientRect().right < innerWidth && bar.top >= t.getBoundingClientRect().bottom - 1 && new RegExp(`^1 of ${n}$`).test(document.querySelector('.pager .count').textContent); }, n));
  { const before = await title(); await page.locator('.track').evaluate((el) => el.scrollTo({ left: el.children[1].offsetLeft - el.children[0].offsetLeft })); await w(400); const moved = await title(); say('on a phone: a swipe puts the next card in focus, and the count and the button follow', moved !== before && /2 of \d+/.test(await text('.pager .count')) && (await page.locator('.track [aria-current="true"]').count()) === 1); await page.locator('.pager [data-arg="-1"]').click(); await w(700); say('on a phone: the arrows step the same row', (await title()) === before && /1 of \d+/.test(await text('.pager .count'))); }
  say('on a phone: the to-do in focus starts in the first screen', (await page.locator('#card-title').boundingBox()).y < 420);
} else {
  say('the day\'s sentence heads All work, led by the date: what is on today, its parts as stickers', /^Friday 4 Dec:/.test((await text('.summary .say.lens')).trim()) && (await page.locator(chips).count()) >= 3 && (await page.locator(`${chips}[aria-pressed]`).count()) === 0 && (await page.locator('.summary').evaluate((el) => el.previousElementSibling.matches('header.vh') && el.nextElementSibling.matches('.sheet'))));
  say('the sentence sits in the kit\'s tray, a sentence of stickers, each comma and full stop outside its pill', (await page.locator('.summary.k-material-tray .say.k-sentence.lens').count()) === 1 && await page.evaluate(() => [...document.querySelectorAll('.say.lens .k-chip')].filter((c) => /^[.,]/.test(c.nextSibling?.textContent || '')).length >= 2) && await page.evaluate(() => [...document.querySelectorAll('.say.lens .k-chip')].every((c) => !/[.,]$/.test(c.textContent.trim()) && c.hasAttribute('data-sticker'))));
  say('the side: the pup, search right under it, three views, and the fold at its foot', (await page.locator('.side .nav-g').first().locator('[data-do="search"]').count()) === 1 && (await page.locator('.side .views .nav-i').allInnerTexts()).map((t) => t.replace(/\s*\d+$/, '').trim()).join('|') === 'All work|Calendar|Track progress' && (await page.locator('.side .nav-g').last().locator('.nav-t[data-do="nav"]').count()) === 1);
  // each sticker walks through its part: as many to-dos as it counts
  const quick = page.locator(`${chips}[data-arg="quick"]`), qn = Number((await quick.textContent()).match(/\d+/)[0]);
  await quick.click(); await w();
  say(`a sticker walks through its part (${qn} quick wins)`, (await text('.hello.chunk h1')) === 'Quick wins' && (await page.locator('.index .ix').count()) === qn && (await page.locator('.side .nav-i[data-arg="work"][aria-current="page"]').count()) === 1);
  await page.keyboard.press('Escape'); await w();
  say('Esc leaves the walk for All work, under its sentence', (await text('.vh h1')) === 'All work' && (await page.locator('.summary').count()) === 1);
  const wait = page.locator(`${chips}[data-arg="waiting"]`);
  if (await wait.count()) { await wait.click(); await w(); say('waiting on others is a part of the day\'s sentence, not a page of its own', (await text('.hello.chunk h1')) === 'Waiting on others' && (await page.locator('#card [data-state="waiting"]').count()) > 0); await shot('walk-waiting'); await page.keyboard.press('Escape'); await w(); }
  // All work's Walk through walks every open to-do; the walk below runs on today's sentence's first sticker that holds a reply
  const parts = await page.locator(chips).count();
  say('the sentence\'s three kinds of work add up to what is on today', await page.evaluate(() => { const n = (k) => Number(document.querySelector(`.say.lens .k-chip[data-arg="${k}"]`)?.textContent.match(/\d+/)?.[0] || 0); const d = JSON.parse(document.getElementById('today-data').textContent); return n('quick') + n('agents') + n('rest') === d.items.filter((t) => ['todo', 'flight', 'waiting', 'maybe'].includes(t.state) && !t.snz && (t.ready || (t.slot?.set && t.slot.day === d.today))).length; }) && parts >= 3);
  await page.locator(`${chips}[data-arg="quick"]`).click(); await w();
}
say('one to-do in focus, its one main thing marked, and no loud button but the walk\'s', (await page.locator('#card').count()) === 1 && (await page.locator(LEAD).count()) === 1 && (await page.locator('#card .k-button[data-variant="accent"]').count()) === 0);
await shot('walk');
const first = await title();
say('the briefing, top to bottom: the state, the title, its properties, what was said, what is ready, the bar at the foot', await page.evaluate(() => { const c = document.querySelector('#card'), at = (sel) => (c.querySelector(sel) || document.querySelector(`[data-bar] ${sel}`))?.getBoundingClientRect().top ?? -1, order = ['.f-top .st-pick', '.f-title', '.meta', '.feed', '.prep[data-ready]', '.f-bar'].map(at); return order.every((y, i) => y >= 0 && (!i || y > order[i - 1])) && !c.querySelector('.details, .fold'); }));
if (!phone) {
  const day = page.locator('#card ui-select[data-plan="day"]');
  await day.locator('button').first().click(); await w();
  await day.locator('ui-select-item').nth(3).click(); await w(600);
  say('a to-do can be planned by choice: day, start, length', /Planned \w+ \d+ \w+, \d+:\d\d/.test(await page.locator('ui-toast').last().textContent()));
  await page.locator('ui-toast button', { hasText: 'Undo' }).first().click(); await w();
}
say('its actions sit in a bar at its foot (Snooze, Mark done at the end); the copy button in the block it copies', (await page.locator(`${phone ? '[data-bar]' : '#card'} .f-bar [data-snooze-for]`).count()) === 1 && (await page.locator(`${phone ? '[data-bar]' : '#card'} .f-bar > [data-do="done"]:last-child`).count()) === 1 && (await page.locator('#card .prep [data-lead]').count()) === 1);
await shot('walk-details', true);

/* the main action: copy, then say it was sent or started; it moves on and the state is right */
const lead = page.locator(LEAD).first();
const label = (await lead.locator('.swap > :first-child').textContent()).trim();
await lead.click(); await w();
const then = (await page.locator(`${LEAD} .swap > :first-child`).first().textContent()).trim();
say(`"${label}" then "${then}"`, label !== then && /Mark (sent|started)/.test(then));
await shot('walk-copied');
await page.locator(LEAD).first().click(); await w(500);
// on a phone the lines of what was acted on wait under the walk's end; until then the toast says it, with Undo
say(phone ? 'the walk moves on, and a toast says what happened' : 'it folds to a line and the walk moves on', (await title()) !== first && (phone ? /waiting|in flight/i.test(await page.locator('ui-toast').first().textContent()) : (await page.locator('.acted').count()) === 1));
if (!phone) say('sent or started is not done', !/Done/.test(await text('.acted')) && /waiting|in flight/.test(await text('.acted')));
await shot('walk-acted');

/* snooze: words said back as a time */
await page.locator(phone ? '[data-bar] [data-snooze-for]' : '#card [data-snooze-for]').click(); await w(400);
await page.locator('[data-snooze-words]').first().fill('friday 2pm'); await w();
say('snooze says the exact time back', /Fri 11 Dec, 14:00/.test(await text('[data-snooze-says]')));
/* touch: what makes it feel like a page on a phone (page.css, touch) */
const touch = await page.evaluate(() => { const cs = (el) => getComputedStyle(el), b = document.querySelector('#card button'), t = document.querySelector('#card-title'); return { tap: cs(document.documentElement).webkitTapHighlightColor, over: cs(document.documentElement).overscrollBehaviorY, fields: [...document.querySelectorAll('input,textarea,select')].map((el) => parseFloat(cs(el).fontSize)), ta: cs(b).touchAction, sel: cs(b).userSelect, title: t.closest('button') ? 'a button' : cs(t).userSelect }; });
say('a tap flashes no grey, is a tap at once, and a pull past the top moves nothing behind the page', /rgba\(0, 0, 0, 0\)|transparent/.test(touch.tap) && touch.ta === 'manipulation' && touch.over === 'none');
say('a long press does not select a control’s label; a to-do’s title can still be selected', touch.sel === 'none' && touch.title !== 'none' && touch.title !== 'a button');
if (phone) say('on a phone no field’s text is under 16 px, so focusing one does not zoom the page', touch.fields.length >= 2 && touch.fields.every((f) => f >= 16));
await shot('snooze');
const snoozed = phone ? await page.locator('#card').getAttribute('data-card') : null;
await page.keyboard.press('Enter'); await w(500);
if (phone) {
  say('snoozed: a toast says when it comes back', /Snoozed until Fri 11 Dec, 14:00/.test(await page.locator('ui-toast').first().textContent()));
  const gone = (await page.locator(`.track [data-card="${snoozed}"]`).count()) === 0;
  await page.locator('ui-toast button', { hasText: 'Undo' }).first().click(); await w();
  say('snoozed, it leaves the row; Undo in the toast puts it back', gone && (await page.locator(`.track [data-card="${snoozed}"]`).count()) === 1);
} else {
say('snoozed: folded, with the time it comes back', /Back Fri 11 Dec, 14:00/.test(await page.locator('.acteds').textContent()));
await page.locator('.acted .k-button').last().click(); await w();
say('Undo on the line puts it back', (await page.locator('.acted').count()) === 1);
}

/* Calendar: not on a phone */
if (!phone) {
await page.locator('.nav-i', { hasText: 'Calendar' }).click(); await w();
say('the five day headers sit on one line', (await page.evaluate(() => new Set([...document.querySelectorAll('.calh')].map((h) => Math.round(h.getBoundingClientRect().top))).size)) === 1);
say('Calendar: five days by the hour', (await page.locator('.calh').count()) === 5 && (await page.locator('.col .blk[data-kind="meeting"]').count()) > 10);
say('Calendar: the person\'s focus blocks in their own colour, apart from meetings', await page.evaluate(() => { const f = document.querySelector('.col .blk[data-kind="focus"]'), m = document.querySelector('.col .blk[data-kind="meeting"]'); return !!f && getComputedStyle(f).backgroundColor !== getComputedStyle(m).backgroundColor && f.textContent.includes('Focus time'); }));
say('Calendar: the now line and what is past stay inside the day\'s hours', await page.evaluate(() => { const c = document.querySelector('.col:has(.past)')?.getBoundingClientRect(), p = document.querySelector('.col .past')?.getBoundingClientRect(), n = document.querySelector('.col .nowl')?.getBoundingClientRect(); return !!c && !!p && p.bottom <= c.bottom + 0.5 && (!n || (n.top >= c.top && n.bottom <= c.bottom + 0.5)); }));
await shot('calendar');
if (wide) {
  const keep = page.locator('.vh .k-button', { hasText: 'Keep' });
  const n = await page.locator('.blk[data-suggested]').count();
  await keep.click(); await w();
  say(`keeping ${n} suggestions makes them solid`, (await page.locator('.blk[data-suggested]').count()) === 0);
  await page.locator('.poolrow').first().dragTo(page.locator('.col').nth(2), { targetPosition: { x: 40, y: 200 } }); await w(500);
  say('drag from "No time yet" plans it', (await page.locator('.col').nth(2).locator('.blk[data-kind="todo"]').count()) > 0);
  // stretch a block by its lower edge: an hour further down is an hour longer
  const panels = await page.locator('.panel').count();
  const blk = page.locator('.col .blk[data-kind="todo"]').first(), box = await blk.boundingBox(), before = await blk.getAttribute('title');
  const hour = (await page.locator('.col').first().boundingBox()).height / (await page.locator('.hours span').count() - 1);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 3); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2, box.y + box.height - 3 + hour / 2, { steps: 4 }); await page.mouse.move(box.x + box.width / 2, box.y + box.height - 3 + hour, { steps: 4 }); await page.mouse.up(); await w(500);
  const after = await page.locator('.col .blk[data-kind="todo"]').first().getAttribute('title');
  const mins = (t) => { const [a, b] = t.match(/\d+:\d+/g).map((x) => x.split(':').reduce((h, m) => h * 60 + +m)); return b - a; };
  say(`a block stretches by its lower edge (${mins(before)} to ${mins(after)} min)`, mins(after) === mins(before) + 60 && (await page.locator('.panel').count()) === panels);
  await page.locator('.col .blk[data-kind="todo"]').first().click(); await w();
  say('a block opens its to-do beside the days', (await page.locator('.panel').count()) === 1);
  await shot('calendar-open');
  await page.keyboard.press('Escape'); await w();
}
/* earlier and later weeks */
const range = () => text('.vh .range');
const thisWeek = await range();
await page.locator('.pager .k-button').first().click(); await w();
say(`an earlier week (${await range()}) lists what was done each day`, (await range()) !== thisWeek && (await page.locator('.agol li').count()) > 10 && (await page.locator('.col').count()) === 0);
await shot('calendar-earlier');
await page.locator('.vh .k-button', { hasText: 'Today' }).click(); await w();
say('"Today" comes back to this week', (await range()) === thisWeek && (await page.locator('.vh .k-button', { hasText: 'Today' }).count()) === 0);
await page.locator('.pager .k-button').last().click(); await w();
say(`a later week (${await range()}) says its meetings are not read yet`, (await page.locator('.calh').count()) === 5 && /Not read yet/.test(await page.locator('.calh').last().textContent()));
await shot('calendar-later');
await page.locator('.vh .k-button', { hasText: 'Today' }).click(); await w();
}

/* All work */
await toWork();
if (!phone) say('the open work at a glance sits beside the title: a part per state, as wide as its count', await page.evaluate(() => { const parts = [...document.querySelectorAll('.vh .glance-bar i')], heads = [...document.querySelectorAll('.bands .bh-fold')].filter((b) => !['done', 'snz'].includes(b.dataset.arg)); const w = (el) => el.getBoundingClientRect().width, n = (b) => Number(b.querySelector('.soft').textContent); return parts.length === heads.length && parts.length >= 3 && parts.every((el, k) => el.dataset.part === heads[k].dataset.arg) && w(parts[0]) / w(parts[1]) > 0.8 * n(heads[0]) / n(heads[1]) && w(parts[0]) / w(parts[1]) < 1.25 * n(heads[0]) / n(heads[1]); }));
if (!phone) { await page.locator('.vh .glance').hover(); await w(); say('pointing at it shows the counts', (await page.locator('.vh .glance-card').isVisible()) && (await page.locator('.vh .glance-card .glance-l').count()) >= 3); await shot('work-glance'); await page.mouse.move(700, 500); await w(); }
if (!phone) { await page.locator('.bands .row .row-t').first().click(); await w(); await page.locator('.vh .glance').hover(); await w(); await page.keyboard.press('Escape'); await w(); const one = await page.evaluate(() => !!document.querySelector('.panel') && !document.querySelector('ui-hover-card').open); await page.keyboard.press('Escape'); await w(); say('Escape puts away one thing: the counts first, the open to-do on the next press', one && (await page.locator('.panel').count()) === 0); await page.mouse.move(700, 500); await w(); }
if (!phone) say('each heading is a grey divider that wears its state\'s box', await page.evaluate(() => [...document.querySelectorAll('.bands .bh-fold')].filter((b) => b.dataset.arg !== 'done').every((b) => b.querySelector('.st')?.dataset.state === b.dataset.arg) && getComputedStyle(document.querySelector('.bands .bh')).backgroundColor !== 'rgba(0, 0, 0, 0)'));
say('every box in a band is that band\'s state', await page.evaluate(() => [...document.querySelectorAll('.band')].every((b) => { const k = b.querySelector('.bh-fold').dataset.arg; return k === 'done' || [...b.querySelectorAll('.row > .st')].every((m) => m.dataset.state === k); })));
say('the open count is the sum of the headings\' counts', Number((await page.locator('.vh .soft').first().textContent()).match(/\d+/)[0]) === (await page.evaluate(() => [...document.querySelectorAll('.bands .bh-fold')].filter((b) => !['done', 'snz'].includes(b.dataset.arg)).reduce((a, b) => a + Number(b.querySelector('.soft').textContent), 0))));
say('rows say little until asked', (await page.locator('.row-w').count()) === 0);
say('inside each band, the day\'s order: Late, then Due today, then Today, then the rest', await page.evaluate(() => [...document.querySelectorAll('.band')].every((b) => { const r = [...b.querySelectorAll('.row:not([data-done]) .row-due')].map((d) => ({ Late: 0, 'Due today': 1, Today: 2 })[d.textContent.trim()] ?? 3); return r.every((x, i) => !i || r[i - 1] <= x); })));
say('a row says what is ready in one drawn sticker after its title, named for its kind', await page.evaluate(() => { const rows = [...document.querySelectorAll('.bands .row')].filter((r) => r.querySelector('.row-k')), kinds = new Set(rows.map((r) => r.querySelector('.row-k .art').dataset.art)); return rows.length >= 4 && kinds.size >= 4 && rows.every((r) => r.querySelectorAll('.row-k').length === 1 && r.querySelector('.row-t').nextElementSibling?.matches('.k-sr,.unread,.row-k') && /^ready-/.test(r.querySelector('.row-k .art').dataset.art) && r.querySelector('.row-k .art').getAttribute('aria-label') && getComputedStyle(r.querySelector('.row-k .art')).backgroundImage.startsWith('url(')); }));
say('Maybe\'s box holds a question mark', await page.evaluate(() => { const m = document.querySelectorAll('.row .st[data-state="maybe"]'); return m.length > 0 && [...m].every((x) => x.querySelector('.maybe-q')); }));
if (wide) {
  // a redraw under the pointer must not blink: the row's hover action is lit in the very frame it is drawn
  const r = page.locator('.row').nth(3); await r.hover(); await w(200);
  await r.locator('.row-t').click();
  say('a row redrawn under the pointer keeps its hover action lit (no flicker)', await page.evaluate(() => { const hot = document.querySelector('.row[data-hot] .row-acts'); return !!hot && getComputedStyle(hot).opacity === '1' && !!document.querySelector('.band[data-hot]'); }));
  await page.keyboard.press('Escape'); await w();
  say('the navigation is the pup, search, three views and the fold: no list of areas', (await page.locator('.side .nav-i').count()) === 5 && (await page.locator('.brand .sky[role="switch"]').count()) === 1);
  const glyphs = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.side .views .nav-i')].map((b) => [b.dataset.arg, b.querySelector('.ico path').getAttribute('d')])));
  const onWork = await glyphs(); await page.keyboard.press('2'); await w(); const onCal = await glyphs(); await page.keyboard.press('1'); await w();
  say('the open view\'s icon is filled, the others drawn in line; every icon has its hairline', onWork.work !== onCal.work && onWork.calendar !== onCal.calendar && onWork.progress === onCal.progress && await page.evaluate(() => [...document.querySelectorAll('.side .ico path')].every((p) => p.getAttribute('stroke') === 'currentColor' && Number(p.getAttribute('stroke-width')) > 0 && p.getAttribute('stroke-linejoin') === 'round')));
  // the side folds to its icons, by its button or the [ key, and each names itself in a tooltip to the right
  const sideW = (await page.locator('.side').boundingBox()).width;
  await page.locator('.nav-t').click(); await w();
  const shut = await page.evaluate(() => ({ nav: document.querySelector('.app').dataset.nav, labels: [...document.querySelectorAll('.side .nav-l')].every((l) => !l.offsetWidth), exp: document.querySelector('.nav-t').getAttribute('aria-expanded') }));
  say('the fold at the side\'s foot shuts it to a column of icons', shut.nav === 'shut' && shut.labels && shut.exp === 'false' && (await page.locator('.side').boundingBox()).width < sideW / 3);
  await page.locator('.side .nav-i[data-arg="calendar"]').hover(); await w(900);
  say('folded, a view\'s icon names it in a tooltip to its right', (await page.locator('.tip').isVisible()) && (await text('.tip')).trim() === 'Calendar' && (await page.locator('.tip').boundingBox()).x > (await page.locator('.side .nav-i[data-arg="calendar"]').boundingBox()).x + 10);
  await shot('nav-shut');
  await page.mouse.move(700, 500); await w(); await page.keyboard.press('['); await w(1500);
  say('[ opens it again, and the choice is kept with the person\'s settings', (await page.evaluate(() => document.querySelector('.app').dataset.nav)) === 'open' && await page.evaluate(() => !window.__dbDocs || JSON.stringify([...window.__dbDocs.values()]).includes('"navShut":false')));
}
if (phone) { say('on a phone: no chart and no grouping over the list', !(await page.locator('.vh .glance').isVisible()) && (await page.locator('#groupby').count()) === 0 && (await page.locator('.vh [data-do="detail"]').count()) === 0); await shot('work'); }
if (!phone) {
say('one line over the list: the title, the small bar, the grouping tabs, activity as an icon, the main button', await page.evaluate(() => { const y = (el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; }, all = ['.vh h1', '.vh .glance', '#groupby', '.vh [data-do="detail"]', '.vh [data-do="walkall"]'].map((q) => document.querySelector(q)); return all.every(Boolean) && all.every((el) => Math.abs(y(el) - y(all[0])) < 6) && !document.querySelector('.vh [data-do="foldall"]'); }));
await page.locator('.vh [data-do="detail"]').click(); await w();
say('"Show activity" adds the latest activity to each row, with where it happened', (await page.locator('.row-w').count()) > 5 && (await page.locator('.row-act .row-src').count()) > 3);
say('long activity gives way in its middle: its last words stay', await page.evaluate(() => { const m = [...document.querySelectorAll('.row-act .mid')].filter((x) => x.querySelector('.mid-t')); return m.length > 2 && m.every((x) => { const a = x.closest('.row-act').getBoundingClientRect(), t = x.querySelector('.mid-t').getBoundingClientRect(); return t.width > 0 && t.right <= a.right + 1 && x.closest('.row').getBoundingClientRect().right >= a.right; }); }));
await shot('work-activity');
await page.locator('.vh [data-do="detail"]').click(); await w();
await page.locator('.bands .bh-fold').nth(0).click(); await w();
say('a heading folds its own to-dos', (await page.locator('.bands .band').first().locator('.row').count()) === 0);
await page.locator('.bands .bh-fold').nth(0).click(); await w();
say('All work: bands with counts', (await page.locator('.band').count()) >= 4);
await shot('work');
}
if (!phone) { const kb = page.locator('.kb').first(); await kb.click(); await w(); say('related work nests under its to-do', (await page.locator('.row-kids .kid').count()) > 0); }
const listW = wide ? (await page.locator('.bands').boundingBox()).width : 0;
if (wide) say('with nothing open, the list keeps its width and the side says so', (await page.locator('.listwrap .nothing').isVisible()) && listW < (await page.locator('.listwrap').boundingBox()).width * 0.72);
await page.locator('.row-t').nth(2).click(); await w();
say('a row opens its to-do beside the list, on the same sheet', (await page.locator('.sheet.listwrap[data-open] .panel #card-title').count()) === 1);
await shot('work-open');
if (wide) {
  say('opening a to-do does not move or resize the list', Math.abs((await page.locator('.bands').boundingBox()).width - listW) < 1);
  const h = page.locator('.split-h'), hb = await h.boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + 200); await page.mouse.down(); await page.mouse.move(hb.x + hb.width / 2 + 60, hb.y + 220, { steps: 6 }); await page.mouse.up(); await w();
  say('the divider says its value', Number(await h.getAttribute('aria-valuenow')) > 30 && (await h.getAttribute('aria-valuemax')) === '64');
  say('the line between the list and the to-do drags', Math.abs((await page.locator('.bands').boundingBox()).width - (listW + 60)) < 3);
  await shot('work-dragged');
  await h.focus(); await page.keyboard.press('ArrowLeft'); await w();
  say('and takes the arrow keys', Math.abs((await page.locator('.bands').boundingBox()).width - (listW + 36)) < 3);
  await page.keyboard.press('Home'); await w();
  say('Home puts the width back', Math.abs((await page.locator('.bands').boundingBox()).width - listW) < 1);
}

await page.keyboard.press('Escape'); await w();
const openBefore = await page.locator('.vh .soft').first().textContent();
await page.locator('.row button.st').nth(3).click(); await w(500);
say('pressing a row\'s mark marks it done, with Undo', (await page.locator('.vh .soft').first().textContent()) !== openBefore && (await page.locator('ui-toast button', { hasText: 'Undo' }).count()) > 0);
await page.locator('ui-toast button', { hasText: 'Undo' }).first().click(); await w();
if (wide) {
  await page.locator('.row').nth(4).hover(); await w();
  say('a row\'s snooze shows when the pointer is over it', (await page.locator('.row').nth(4).locator('.row-acts').evaluate((e) => getComputedStyle(e).opacity)) === '1' && (await page.locator('.row').nth(8).locator('.row-acts').evaluate((e) => getComputedStyle(e).opacity)) === '0');
  await page.locator('.row').nth(4).locator('.row-acts .row-snz').click(); await w(500);
  say('and snoozes to the next working day', /Snoozed until/.test(await page.locator('ui-toast').last().textContent()));
  await page.locator('ui-toast button', { hasText: 'Undo' }).first().click(); await w();
}
if (wide) {
  await groupBy('area'); await w(300);
  say('group by area', (await text('.bh-fold')).length > 0 && !/Prepared for today/.test(await page.locator('.bands').textContent()));
  await shot('work-area');
  await page.locator('.bh').first().hover(); await page.locator('.bh [data-do="walkband"]').first().click(); await w();
  say('any band becomes a walk', (await page.locator('.hello.chunk').count()) === 1);
  await shot('walk-band');
  const lead = () => page.locator('#card [data-lead]').first().textContent();
  const was = (await lead()).trim();
  if (/^Copy/.test(was)) { await page.keyboard.press('Enter'); await w(); say('Enter does the main thing from a walk', (await lead()).trim() !== was); }
  await page.keyboard.press('Escape'); await w();
  say('Esc leaves the walk for where it began', (await page.locator('#groupby').count()) === 1);
}

/* Progress: not on a phone. One long page under a sticky header: the sentence, then the sections (Track progress,
   version B pass 2, and What mattered). */
if (!phone) {
await page.locator('.nav-i', { hasText: 'Track progress' }).click(); await w();
const anims = await page.evaluate(() => document.getAnimations().filter((a) => a.constructor.name === 'Animation').length); // the script's own, not the kit's CSS
await w(2600);
say(`opening on a good week is a moment (${anims} animations), and it ends: nothing still moving, no thrown sticker left`, anims > 5 && (await page.evaluate(() => document.getAnimations().filter((a) => a.constructor.name === 'Animation' && a.playState === 'running').length)) === 0 && (await page.locator('.confetti').count()) === 0);
const week = await page.evaluate(() => { const d = JSON.parse(document.getElementById('today-data').textContent), from = new Date(`${d.today}T12:00:00Z`); from.setUTCDate(from.getUTCDate() - 6); return d.closed.filter((x) => x.day >= from.toISOString().slice(0, 10)).length; });
const openNow = Number((await page.locator('.nav-i', { hasText: 'All work' }).locator('.soft').textContent()).trim());
const big = () => text('.head-say a[href="#pr-win"]').then((t) => Number(t.replace(/\D/g, '')));
say(`Progress opens on one sentence: ${await big()} done in 7 days, what came in, the pile, what is stuck, each a link to its section`, (await big()) === week && /^Last 7 days: \d+ done/.test((await text('.head-say')).trim()) && (await page.locator('.head-say a').count()) === 4 && await page.evaluate(() => [...document.querySelectorAll('.head-say a')].every((a) => !!document.querySelector(a.getAttribute('href')))));
say(`the win: as many stickers on the shelf as the record has done in 7 days, the week's level in words and on its ladder`, (await page.locator('.shelf .stk[data-key]').count()) === week && /^An? (Warm-up|Bronze|Silver|Gold|Trophy|Diamond) week/.test((await text('#pr-win .ans')).trim()) && (await page.locator('#pr-win .ladder .lv-r').count()) === 6);
say('each day under the shelf counts its own stickers, a column for each of the seven days, weekends too', await page.evaluate(() => { const st = [...document.querySelectorAll('.shelf-st')], days = [...document.querySelectorAll('.shelf-day')]; return st.length === 7 && days.length === 7 && st.every((c, i) => Number(days[i].querySelector('b').textContent) === c.querySelectorAll('.stk[data-key]').length); }));
say('a sticker each, one size across the shelf, so a column is as tall as its count', await page.evaluate(() => { const st = [...document.querySelectorAll('.shelf .stk[data-key]')].map((s) => s.offsetWidth); return new Set(st).size === 1; }));
say('sections stack full width, each opening on its question, then its answer', await page.evaluate(() => { const s = [...document.querySelectorAll('.prog > .pr')].map((el) => el.getBoundingClientRect()); return s.length === 6 && s.every((r) => Math.abs(r.left - s[0].left) < 1 && Math.abs(r.width - s[0].width) < 1) && s.every((r, i) => !i || r.top >= s[i - 1].bottom - 1); }) && (await page.locator('.prog .pr h2').count()) === 5 && (await page.locator('.prog > .pr > .qh + .ans').count()) === 5 && (await page.locator('.sig h3').count()) === 3);
say('one time axis: a day sits at the same x and width on the shelf, under What mattered and under the pile', await page.evaluate(() => { const a = [...document.querySelectorAll('.shelf-st')].map((e) => e.getBoundingClientRect()); return ['.pl-x .pc', '.ic-x .ic'].every((sel) => { const b = [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()); return a.length === b.length && a.every((r, i) => Math.abs(r.left - b[i].left) < 1 && Math.abs(r.width - b[i].width) < 1); }); }));
say('every chart starts on one left edge, after the label column', await page.evaluate(() => { const x = ['.shelf', '.ic-x', '.pl-x', '.ages', '.mix-r .mix-a'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().left)); return x.every((v) => Math.abs(v - x[0]) <= 1); }));
say('the header: the title and its range on the left, the range switch, then Copy summary as a quiet icon at the far right', await page.evaluate(() => { const h = document.querySelector('.vh'), last = h.lastElementChild; return last.matches('[data-do="summary"]') && last.dataset.variant === 'ghost' && Math.abs(document.querySelector('.sheet.prog').getBoundingClientRect().right - last.getBoundingClientRect().right) < 2; }));
say('stickers bigger than their cards: a badge\'s sticker stands out of its card above and below, the medal over the plaque\'s top edge', await page.evaluate(() => { const b = document.querySelector('.bdg'), a = b?.querySelector('.art'); if (!a) return false; const r = b.getBoundingClientRect(), s = a.getBoundingClientRect(), lv = document.querySelector('.lv').getBoundingClientRect(), m = document.querySelector('.medal').getBoundingClientRect(); return s.height > r.height && s.left < r.left && m.top < lv.top && m.bottom > lv.top; }));
say('the stickers are drawn: the level, its ladder and every badge from the sticker set, an area as its folder', (await page.locator('.medal .art[data-art]').count()) === 1 && (await page.locator('.ladder .lv-r .art[data-art]').count()) === 6 && (await page.locator('.bdg .art[data-art]').count()) === (await page.locator('.bdg').count()) && (await page.locator('.shelf .stk .art-f .folder').count()) > 0 && (await page.locator('.shelf .stk [data-art="life-ring"]').count()) === 0 && await page.evaluate(() => getComputedStyle(document.querySelector('.medal .art')).backgroundImage.startsWith('url("data:image/png')));
{
  const imp = await page.evaluate(() => { const d = JSON.parse(document.getElementById('today-data').textContent), from = new Date(`${d.today}T12:00:00Z`); from.setUTCDate(from.getUTCDate() - 6); const k = from.toISOString().slice(0, 10), done = d.closed.filter((x) => x.day >= k); return { high: done.filter((x) => x.impact === 'high').length, rated: done.filter((x) => x.impact).length, days: d.met.filter((m) => m.day >= k).length }; });
  const m = await page.evaluate(() => ({ ans: document.querySelector('#pr-imp .ans').textContent, bars: [...document.querySelectorAll('.ic-x .ic')].map((c) => c.querySelectorAll('.ic-b i').length), dots: document.querySelectorAll('.ic-x .ic-f').length, tip: ((el) => el?.getAttribute('title') || el?.dataset.tip || '')(document.querySelectorAll('.ic-x .ic')[6]) }));
  say(`What mattered: done weighted by impact, ${imp.high} high of ${imp.rated} rated, a column a day, and each of the ${imp.days} working days with meetings focused or scattered`, imp.rated > 0 && m.ans.startsWith(`${imp.high} high-impact of `) && m.bars.length === 7 && m.bars.some((n) => n > 1) && m.dots === imp.days && /: \d+ to-dos? done \(.+\)\. (Focused|Scattered): \d+ meetings?, .+ free at most, \d+ switch(es)? between areas$/.test(m.tip));
}
say('no edge on edge: the band over what is stuck past a week stops inside the sheet, clear of its edge', await page.evaluate(() => { const b = document.querySelector('.ages-old').getBoundingClientRect(), s = document.querySelector('.sheet.prog').getBoundingClientRect(); return s.right - b.right >= 16 && b.left - s.left >= 16; }));
{
  const before = await page.evaluate(() => { const v = document.getElementById('view'); v.scrollTop = 1600; return { top: v.scrollTop, scrolls: v.scrollHeight > v.clientHeight + 400 }; }); await w();
  say('the page scrolls as one, the sheet with it, and the header stays on top', before.scrolls && before.top > 0 && await page.evaluate(() => { const h = document.querySelector('.vh').getBoundingClientRect(), v = document.getElementById('view').getBoundingClientRect(), s = document.querySelector('.sheet.prog'); return Math.abs(h.top - v.top) < 2 && getComputedStyle(s).overflowY === 'visible' && s.scrollHeight <= s.clientHeight + 1; }) && (await page.locator('#range').isVisible()));
  await page.evaluate(() => { document.getElementById('view').scrollTop = 0; }); await w();
}
{ const stops = await page.evaluate(() => [...document.querySelectorAll('#view :is(a[href],button,[tabindex])')].filter((el) => el.tabIndex >= 0 && !el.disabled && !el.closest('[hidden],[inert]') && el.offsetParent).length);
say(`from the header to the footer in at most 21 tab stops, one per chart, list and key: the done list is one now its to-dos open (${stops})`, stops <= 21); }
await page.locator('.shelf .stk[data-key]').first().focus(); await page.keyboard.press('ArrowRight'); await w();
say('a chart is one tab stop: the arrow keys move between its stickers, and the one in focus says its to-do', await page.evaluate(() => { const a = document.activeElement; return a?.matches('.shelf .stk[data-key]') && a === document.querySelectorAll('.shelf .stk[data-key]')[1] && a.tabIndex === 0 && [...document.querySelectorAll('.shelf [data-mark]')].filter((m) => m.tabIndex === 0).length === 1; }) && (await page.locator('#tip-text').isVisible()));
await page.keyboard.press('Escape'); await page.mouse.move(1, 1); await w();
say(`the done list is on the page, without a press: every one, newest day first (${await page.locator('#pr-win .dl-r').count()})`, (await page.locator('#pr-win .dl-r').count()) === Math.min(week, 16) && await page.evaluate(() => { const d = [...document.querySelectorAll('#pr-win .dl-h b')].map((b) => b.textContent); return d[0] === 'Today' && d.length >= 3; }));
const best = page.locator('.bdg[data-arg="best"]');
if (await best.count()) {
  await best.click(); await w();
  const bestDay = await page.evaluate(() => { const d = JSON.parse(document.getElementById('today-data').textContent), from = new Date(`${d.today}T12:00:00Z`), m = {}; from.setUTCDate(from.getUTCDate() - 6); for (const x of d.closed) if (x.day >= from.toISOString().slice(0, 10)) m[x.day] = (m[x.day] || 0) + 1; return Math.max(...Object.values(m)); });
  say(`a badge card lights only its to-dos on the shelf and filters the list to them, its count the same in both (best day: ${bestDay})`, (await page.locator('.shelf .stk[data-in]').count()) === bestDay && (await page.locator('#pr-win .dl-r').count()) === bestDay && new RegExp(`· ${bestDay}$`).test((await text('.dl-f .k-chip')).trim()) && new RegExp(`^${bestDay} done`).test((await text('.bdg[data-arg="best"] .bdg-w')).trim()) && (await page.locator('.bdg[aria-pressed="true"]').count()) === 1);
  await shot('progress-badge');
  await page.locator('.dl-f .k-chip').click(); await w();
  say('the filter chip lets the badge go', (await page.locator('.dl-f').count()) === 0 && (await page.locator('.shelf[data-pick]').count()) === 0 && (await page.locator('.bdg[aria-pressed="true"]').count()) === 0);
}
{
  const want = await page.evaluate(() => { const d = JSON.parse(document.getElementById('today-data').textContent), day = (n) => { const x = new Date(`${d.today}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }, mon = -((new Date(`${d.today}T12:00:00Z`).getUTCDay() + 6) % 7), n = (from) => d.closed.filter((x) => x.day >= day(from)).length; return { week: n(mon), 14: n(-13), weeks: n(mon - 28), 7: n(-6), wkCols: -mon + 1 }; });
  const pickRange = async (k) => { await page.locator(`#range ui-toggle[value="${k}"] button`).click(); await w(); };
  const seen = async () => ({ big: await big(), cols: await page.locator('.shelf-st').count(), sum: await page.evaluate(() => [...document.querySelectorAll('.shelf-day b')].reduce((a, b) => a + (Number(b.textContent) || 0), 0)), head: (await text('.vh .range')).trim(), lv: (await text('#pr-win .ans')).trim(), bars: await page.locator('.pl-x .pc').count(), agenda: await page.evaluate(() => [...document.querySelectorAll('.split-p b')].reduce((a, b) => a + Number(b.textContent), 0)), came: Number((await text('.head-say a[href="#pr-pile"]')).replace(/\D/g, '')) });
  await pickRange('week'); const wk = await seen();
  say(`the range switch, this week: ${wk.big} done since Monday, a column for each day so far`, wk.big === want.week && wk.sum === wk.big && wk.cols === want.wkCols && wk.bars === wk.cols && /^This week, /.test(wk.head));
  await pickRange('14'); const d14 = await seen();
  say(`14 days: ${d14.big} done, a column for every day on every chart, weekends too, the level is the pace`, d14.big === want[14] && d14.sum === d14.big && d14.cols === 14 && d14.bars === 14 && /^Last 14 days, /.test(d14.head) && / pace: /.test(d14.lv));
  say(`every signal counts over the range: who sets the agenda adds up to what came in (${d14.agenda} of ${d14.came})`, d14.agenda === d14.came && (await page.locator('.sig').count()) === 3);
  await pickRange('weeks'); const w5 = await seen();
  say(`5 weeks: ${w5.big} done, a column for each week, the last one this week`, w5.big === want.weeks && w5.sum === w5.big && w5.cols === 5 && w5.bars === 5 && /^Last 5 weeks, /.test(w5.head) && (await page.locator('.shelf-day').last().textContent()).includes('This week') && w5.big > want[14]);
  say('days before the record began are hatched and said, never counted as zero', (await page.locator('.shelf .before').count()) === 1 && (await page.locator('.pl-x .before').count()) === 1 && /Before Fetch kept a record/.test(await text('.shelf .before')) && (await text('.shelf-day >> nth=0')).includes('–'));
  await shot('progress-5-weeks');
  await page.locator('.shelf-day').last().click(); await w();
  say('a week\'s name under the shelf filters the list to that week', (await page.locator('#pr-win .dl-r').count()) > 0 && /^Done this week/.test((await text('.dl-f .k-chip')).trim()));
  await page.locator('.dl-f .k-chip').click(); await w();
  await w(1500);
  say('the range chosen is kept with the person\'s other settings', await page.evaluate(() => !window.__dbDocs || JSON.stringify([...window.__dbDocs.values()]).includes('"range":"weeks"')));
  await pickRange('7'); const d7 = await seen();
  say('back on 7 days, as it was', d7.big === want[7] && d7.cols === 7 && /^Last 7 days, /.test(d7.head) && / week/.test(d7.lv));
}
{
  const want = await page.evaluate(() => { const d = JSON.parse(document.getElementById('today-data').textContent), from = new Date(`${d.today}T12:00:00Z`); from.setUTCDate(from.getUTCDate() - 6); return d.closed.filter((x) => x.day >= from.toISOString().slice(0, 10) && (x.prs || []).length).reduce((a, x) => ({ todos: a.todos + 1, prs: a.prs + x.prs.length }), { todos: 0, prs: 0 }); });
  say(`a to-do that merged pull requests links them in the list (${want.todos} to-dos, ${await page.locator('#pr-win .dl-pr a').count()} pull requests)`, want.prs > 0 && (await page.locator('#pr-win .dl-pr a').count()) === want.prs && (await page.locator('#pr-win .dl-pr a:not([href^="https://"])').count()) === 0 && (await page.locator('.places [data-arg="t:github"]').count()) === 1);
}
say(`every badge is earned, none empty (${await page.locator('.bdg').count()})`, await page.evaluate(() => [...document.querySelectorAll('.bdg .bdg-w')].every((c) => /[1-9]|nothing left open/.test(c.textContent))));
const stk = page.locator('.shelf .stk[data-key]').nth(3), named = (await stk.getAttribute('aria-label')).replace(/, done .*$/, '');
await stk.click(); await w();
say('a sticker pressed filters the list to its to-do', (await page.locator('#pr-win .dl-r').count()) === 1 && (await text('#pr-win .dl-t')).trim() === named.trim() && (await page.locator('.shelf .stk[aria-pressed="true"]').count()) === 1);
await stk.click(); await w();
const level = await page.evaluate(() => [...document.querySelectorAll('.pl-v b')].map((b) => Number(b.textContent)));
say(`the pile is a line from a week ago (${level[0]}) to now, and now is what All work counts`, level.length === 2 && level[1] === openNow);
say('came in and done under the line, on the same seven columns', (await page.locator('.pl-x .pc').count()) === 7 && (await page.locator('.pl-x .pc-up').count()) === 7 && (await page.locator('.pl-x .pc-dn').count()) === 7);
await page.evaluate(() => document.getElementById('pr-pile').scrollIntoView()); await w(); await page.locator('.pl-x .pc').nth(3).hover(); await w(900);
say('pointing at a day lights it through both bands and says its numbers', /open at the day’s end, \d+ came in, \d+ done/.test(await text('#tip-text')) && (await page.locator('#tip-text').isVisible()));
await page.mouse.move(1, 1); await w();
const old = Number((await text('#pr-stuck .ans b')).trim());
say('every open to-do is one mark by its age, past a week on a band that says how many', (await page.locator('.ages .dot').count()) === openNow && (await page.locator('.ages-old').count()) === 1 && new RegExp(`More than a week ${old}$`).test((await text('.ages-old')).trim()));
say(`the stuck ones are listed under the chart, oldest first (${old})`, (await page.locator('.stuck-l .dl-r').count()) === Math.min(10, old) && await page.evaluate(() => { const a = [...document.querySelectorAll('.stuck-l .dl-m')].map((m) => Number(m.textContent.match(/open (\d+) day/)[1])); return a.every((v, i) => !i || v <= a[i - 1]); }));
say('where the work went: done left of a centre line, still open right of it in its states, on a scale with ticks', (await page.locator('.mix-r').count()) >= 3 && (await page.locator('.mix-r .mix-d i[data-part="done"]').count()) > 0 && (await page.locator('.mix-r .mix-s i[data-part="waiting"]').count()) > 0 && (await page.locator('.mix-x i').count()) >= 2);
say('a row says "Cleared" only when something was done and nothing is open', await page.evaluate(() => [...document.querySelectorAll('.mix-r')].every((r) => !!r.querySelector('.mix-clear') === (!!r.querySelector('.mix-d i') && !r.querySelector('.mix-s')))));
say('every area has its row, and each says its breakdown', (await page.locator('.mix-r').count()) >= 6 && await page.evaluate(() => [...document.querySelectorAll('.mix-r')].every((r) => /: \d+ done; /.test(r.getAttribute('title') || r.dataset.tip || ''))));
say('nothing in a fold: the signals are on the page', (await page.locator('.prog .fold, .prog ui-collapsible').count()) === 0 && (await page.locator('.sig').count()) === 3);
say('no accent: the stickers carry the colour', (await page.locator('#view .k-button[data-variant="accent"]').count()) === 0);
await shot('progress', true);
if (wide) { await page.locator('#by ui-toggle[value="type"] button').click(); await w(500); say('the same rows by type', /Design|Review|Automation|Brand/.test(await page.locator('.mix').textContent())); await shot('progress-type'); await page.locator('#by ui-toggle[value="area"] button').click(); await w(500); }
say('a second look is still: nothing lands again when the view is drawn again', (await page.evaluate(() => document.getAnimations().filter((a) => a.constructor.name === 'Animation' && a.playState === 'running').length)) === 0);
say('what was seen is kept in the page\'s private store with the person\'s other settings (winSeen), so the next sitting lands nothing', await page.evaluate(() => !window.__dbDocs || /"winSeen":\{"keys":\["[^"]+"/.test(JSON.stringify([...window.__dbDocs.values()]))));
await page.locator('.vh [data-do="summary"]').click(); await w();
const copied = await page.evaluate(() => navigator.clipboard.readText());
say('the summary is copied as text, with the level and what was earned', /^Last 7 days .*done, .*came in, .*open now \(\d+ a week ago\)/.test(copied) && /\nLevel: \w+ week/.test(copied) && /\nEarned: /.test(copied));
await page.locator('.ages .dot').last().click(); await w();
say('a mark opens its to-do in All work', (await page.locator('.panel #card-title').count()) === 1);
await page.keyboard.press('Escape'); await w();
await page.keyboard.press('3'); await w();
const area = await page.locator('.mix-r .mix-l > span:last-child').nth(1).textContent();
await page.locator('.mix-r').nth(1).click(); await w();
say('a row goes to its area, which keeps its folder', (await page.locator('.vh h1').evaluate((h) => [...h.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim())) === area.trim() && (await page.locator('.vh h1 .area-m .folder').count()) === 1);
await page.keyboard.press('3'); await w();
const rescue = page.locator('#pr-stuck .k-button', { hasText: 'Rescue the oldest' });
if (await rescue.count()) { const n = Number((await rescue.textContent()).match(/\d+/)[0]); await rescue.click(); await w(); say(`the oldest ${n} become a walk to rescue them`, (await page.locator('.hello.chunk').count()) === 1 && (await page.locator('.index .ix').count()) === n); await shot('walk-oldest'); }
await page.keyboard.press('Escape'); await w(); await page.keyboard.press('3'); await w();
const slot = page.locator('.stk-slot');
if (await slot.count()) { await slot.click(); await w(); say('today\'s empty place on the shelf walks through today', (await text('.hello.chunk h1')) === 'Today'); }
}

/* round eight: the frame, search, the key, related work as a tree, faces, the pool in groups, every part */
if (!phone) {
  await page.keyboard.press('Escape'); await w(); await page.keyboard.press('1'); await w();
  say('the page itself never scrolls: the navigation and each part of the sheet do', await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && getComputedStyle(document.querySelector('.bands')).overflowY === 'auto'));
  say('the sheet runs to the footer, which holds the time of the data (or of the last run) and the key', await page.evaluate(() => { const s = document.querySelector('#view .sheet').getBoundingClientRect(), f = document.querySelector('#status').getBoundingClientRect(); return Math.abs(s.bottom - f.top) < 2 && Math.abs(f.bottom - innerHeight) < 2; }) && /As of|Fetched/.test(await text('#status')) && (await page.locator('#status [data-keys]').count()) === 1);
  const top = await page.evaluate(() => { const el = document.querySelector('.bands'); el.scrollTop = 300; return el.scrollTop; });
  if (top > 0 && wide) { await page.locator('.row-t').nth(9).click(); await w(); say('the list keeps its place when a to-do opens beside it', (await page.evaluate(() => document.querySelector('.bands').scrollTop)) === top); await page.keyboard.press('Escape'); await w(); }
  await page.keyboard.press('Meta+k'); await w(); await page.keyboard.type('review'); await w();
  const found = await page.locator('#command ui-command-item:visible').count();
  await page.keyboard.press('Enter'); await w(500);
  say(`⌘K finds a to-do (${found}) and opens it in All work`, found > 0 && (await page.locator('.panel #card-title').count()) === 1);
  await page.keyboard.press('Escape'); await w();
  await page.locator('.nav-i[data-do="search"]').click(); await w();
  say('Search is the first thing in the navigation, with its key', (await page.locator('#cmdk-input').isVisible()) && /⌘K/.test(await text('.nav-i[data-do="search"]')));
  await page.keyboard.press('Escape'); await w();
  await page.locator('.nav-i[data-do="search"]').click(); await w(); await page.keyboard.type('Track pro'); await w(); await page.keyboard.press('Enter'); await w(500);
  say('a view chosen through search takes focus on its heading', await page.evaluate(() => !!document.activeElement?.matches('#view h1') && /Track progress/.test(document.activeElement.textContent)));
  await page.keyboard.press('1'); await w();
  await page.keyboard.press('?'); await w();
  say('the key explains every box, every mark on a row, the stickers and the keys', (await page.locator('#keys .key-c section').count()) === 4 && /On today/.test(await text('#keys')) && (await page.locator('#keys .st').count()) === 7 && (await page.locator('#keys kbd').count()) >= 8);
  await page.locator('#keys .key-f .k-button', { hasText: 'Every mark' }).click(); await w();
  say('behind the key, every mark: each set whole (64 folders, 24 doodles, the kinds of work, the tools)', (await text('.vh h1')) === 'Every mark' && (await page.locator('.sets .set-f .folder').count()) === 64 && (await page.locator('.sets .set-p .doodle').count()) === 24 && (await page.locator('.sets .type-m').count()) >= 10 && (await page.locator('.sets .set-i .logo').count()) >= 8);
  await shot('sets');
  await page.locator('.vh .k-button', { hasText: 'Back to All work' }).click(); await w();
  await page.keyboard.press('?'); await w();
  await shot('key');
  await page.locator('.vh h1').click(); await w();
  say('a press elsewhere puts the key away', await page.locator('#keys').isHidden());
  say('no faces on rows, nor an area, a type or a tool: a row is its box, title, sticker, time and priority', (await page.locator('.row .k-avatar, .row .area-m, .row .type-m').count()) === 0);
  if ((await page.locator('.kb').first().getAttribute('aria-expanded')) !== 'true') { await page.locator('.kb').first().click(); await w(); }
  say('related work hangs from the to-do’s box as a tree, the line touching the box', (await page.locator('.row-kids .kid').count()) > 0 && (await page.evaluate(() => { const kid = document.querySelector('.row-kids .kid'), box = document.querySelector('.row-kids').previousElementSibling.querySelector('.st').getBoundingClientRect(), k = kid.getBoundingClientRect(), up = parseFloat(getComputedStyle(kid, '::before').top); return getComputedStyle(kid, '::before').borderLeftWidth !== '0px' && Math.abs(k.top + up - box.bottom) < 1.5; })));
  await shot('work-tree');
  await page.locator('.kb').first().click(); await w();
  if (wide) {
    await groupBy('person');
    // No colleague directory ships, so the invented record's people have no picture: each wears the doodle their name picks.
    say('grouped by person, a heading for each of the record’s people with their doodle, cut clean by its circle; none on rows', (await page.locator('.bh', { hasText: 'Juno' }).count()) > 0 && await page.evaluate(() => [...document.querySelectorAll('.bh')].filter((b) => !/^(No one else|Done)/.test(b.textContent.trim())).every((b) => b.querySelector('.k-avatar .doodle'))) && (await page.locator('.row .k-avatar').count()) === 0 && await page.evaluate(() => getComputedStyle(document.querySelector('.bh .doodle')).clipPath.startsWith('circle')));
    await page.locator('.vh [data-do="detail"]').click(); await w();
    say('with the latest activity on, its line says who spoke with their doodle, the same one their heading wears', await page.evaluate(() => { const h = [...document.querySelectorAll('.bh')].find((b) => /Juno/.test(b.textContent))?.querySelector('.doodle'), said = document.querySelector('.row-who[title="Juno Brandt"] .doodle'); return !!h && !!said && h.outerHTML === said.outerHTML; }) && (await page.locator('.row-act .row-src').count()) > 3);
    await page.locator('.vh [data-do="detail"]').click(); await w();
    await groupBy('area');
    say('grouped by area, each heading wears its area’s folder', (await page.locator('.bh .area-m .folder').count()) >= (await page.locator('.bh').count()) - (await page.locator('.bh', { hasText: 'No area' }).count()) - 1);
    await groupBy('type');
    say('grouped by type, each heading wears its kind of work’s icon', (await page.locator('.bh .type-m .ico').count()) >= (await page.locator('.bh').count()) - (await page.locator('.bh', { hasText: 'No type' }).count()) - 1);
    await groupBy('focus');
    await page.keyboard.press('2'); await w();
    const groups = await page.locator('.pool .poolg').count();
    say(`"No time yet" is in groups by area (${groups}), each with its count`, groups > 1 && (await page.locator('.pool .poolg .bh-fold .soft').count()) === groups);
    await page.locator('.pool .poolg .bh-fold').first().click(); await w();
    say('a group folds', (await page.locator('.pool .poolg').first().locator('.poolrow').count()) === 0);
    await page.locator('ui-menu[data-pool] button').first().click(); await w(); await page.locator('ui-menu-item[value="type"]').click(); await w();
    say('a fold belongs to its grouping: by type, every group starts open', (await page.locator('.pool .poolg .bh-fold[aria-expanded="false"]').count()) === 0);
    await page.locator('ui-menu[data-pool] button').first().click(); await w(); await page.locator('ui-menu-item[value="area"]').click(); await w();
    await page.locator('.pool .poolg .bh-fold').first().click(); await w();
    await page.locator('ui-menu[data-pool] button').first().click(); await w();
    await page.locator('ui-menu-item[value="none"]').click(); await w();
    say('the pool can be one list again', (await page.locator('.pool .poolg').count()) === 0 && (await page.locator('.pool .poolrow').count()) > 5);
    await page.locator('ui-menu[data-pool] button').first().click(); await w(); await page.locator('ui-menu-item[value="area"]').click(); await w();
    say('a day says how much is free and how many to-dos are planned into it', /free/.test(await text('.calh .dayload')) && /planned/.test(await text('.cal')));
    await page.evaluate(() => { document.querySelector('.calwrap>.cal').scrollTop = 240; }); await w();
    say('the days’ headings stay in sight when the hours scroll', await page.evaluate(() => { if (!(document.querySelector('.calwrap>.cal').scrollTop > 0)) return false; const c = document.querySelector('.calwrap>.cal').getBoundingClientRect(), h = document.querySelector('.calwrap .calh').getBoundingClientRect(); return Math.abs(h.top - c.top) < 2; }));
    await shot('calendar-scrolled');
  }
  /* round nine: one place for time on a row, priority for every level, a quiet snooze, tooltips, the details */
  await page.keyboard.press('1'); await w();
  say('a row says one thing about time, in one place: late, due today or today', await page.evaluate(() => [...document.querySelectorAll('.bands .row:not([data-done])')].every((r) => r.querySelectorAll('.row-due').length === 1 && r.querySelectorAll('.row-due .ico').length <= 1) && [...document.querySelectorAll('.bands .row-due')].some((d) => /^(Late|Due today|Today)$/.test(d.textContent.trim()))));
  say('only high priority shows on a row: three inked bars, in one column at the row\'s end', await page.evaluate(() => { const m = [...document.querySelectorAll('.bands .row .pri')]; return m.length > 0 && m.every((el) => el.dataset.pri === 'high') && new Set(m.map((el) => Math.round(el.getBoundingClientRect().right))).size === 1; }));
  say('a heading\'s grey bar is exactly as wide as a row under the pointer, and its action is a small one, as far in from the bar\'s end as from its top and bottom', await page.evaluate(() => { const h = document.querySelector('.bands .bh').getBoundingClientRect(), r = document.querySelector('.bands .row').getBoundingClientRect(), b = document.querySelector('.bands .bh .k-button')?.getBoundingClientRect(); return Math.abs(h.left - r.left) < 1 && Math.abs(h.right - r.right) < 1 && (!b || (b.height < h.height && Math.abs((h.right - b.right) - (b.top - h.top)) < 1 && Math.abs((b.top - h.top) - (h.bottom - b.bottom)) < 1)); }));
  if (wide) { await page.locator('.bands .row').first().hover(); await w(); say('a row\'s fill stays 4 px or more from the band heading\'s fill and from the open row\'s', await page.evaluate(() => { const fill = (r) => { const b = r.getBoundingClientRect(), cs = getComputedStyle(r, '::before'); return cs.backgroundColor === 'rgba(0, 0, 0, 0)' ? null : { top: b.top + parseFloat(cs.top), bottom: b.bottom - parseFloat(cs.bottom) }; }; const rows = [...document.querySelectorAll('.bands .row')], h = document.querySelector('.bands .bh').getBoundingClientRect(), f = fill(rows[0]); return !!f && f.top - h.bottom >= 3.5 && rows.every((r, k) => { const a = fill(r), b = rows[k + 1] && fill(rows[k + 1]); return !a || !b || b.top - a.bottom >= 3.5; }); })); }
  if (wide) { await page.locator('.bands .row').nth(5).hover(); await w(); say('under the pointer a row offers a small moon and the word, on a fade', (await text('.bands .row:hover .row-snz')).trim() === 'Snooze' && /gradient/.test(await page.locator('.bands .row:hover .row-acts').evaluate((el) => getComputedStyle(el).backgroundImage))); }
  await page.locator('.vh [data-do="detail"]').hover(); await w(700);
  say('a control that is only an icon names itself in a tooltip', (await page.locator('.tip').isVisible()) && /activity/.test(await text('.tip')));
  say('and a screen reader is told the same words while it shows', await page.evaluate(() => { const el = document.querySelector('[data-tip]'), id = el?.getAttribute('aria-describedby')?.split(' ').pop(); return !!el && (el.getAttribute('aria-label') === el.dataset.tip || document.getElementById(id)?.textContent === el.dataset.tip); }));
  await page.mouse.move(700, 500); await w();
  say('the tooltip goes when the pointer does', await page.locator('.tip').isHidden());
  const rich = await page.evaluate(() => { const d = JSON.parse(document.getElementById('today-data').textContent), on = new Set([...document.querySelectorAll('.bands .row-t[data-id]')].map((r) => r.dataset.id)); return d.items.find((x) => on.has(x.id) && x.decided && x.openQ && x.trail.length > 2)?.id || ''; });
  if (rich) {
    await page.evaluate((id) => document.querySelector(`.row-t[data-id="${CSS.escape(id)}"]`)?.click(), rich); await w(500);
    say('Decided and Still open: two short lines, each under its name', (await page.locator('.panel .pair dt').count()) === 2 && await page.evaluate(() => { const [a, b] = [...document.querySelectorAll('.panel .pair dd')].map((el) => el.getBoundingClientRect()); return b.top > a.top && Math.abs(a.left - b.left) < 1; }));
    const n = await page.evaluate((id) => JSON.parse(document.getElementById('today-data').textContent).items.find((x) => x.id === id).trail.length, rich);
    say('Latest activity shows the ask and the latest word; Earlier activity opens the rest between them, in order', (await page.locator('.panel .feed .ev').count()) === 2 && /Earlier activity \(\d+\)/.test(await text('.panel .sec-h .k-button')));
    await page.locator('.panel .sec-h .k-button').click(); await w();
    say('… in place, every event there is', (await page.locator('.panel .feed .ev').count()) === n && (await page.locator('.panel .sec-h .k-button').getAttribute('aria-expanded')) === 'true');
    say('an opened to-do does not say "No room today"', !/No room today/.test(await text('.panel')));
    await page.locator('#card ui-menu button').first().click(); await w();
    say('every item of a menu starts with a sign', await page.evaluate(() => { const items = [...document.querySelectorAll('ui-menu[data-open] ui-menu-item, ui-menu-content:not([hidden]) ui-menu-item')]; return items.length >= 2 && items.every((i) => i.querySelector('.mi')); }));
    await page.keyboard.press('Escape'); await w(); await page.keyboard.press('Escape'); await w();
  }
  /* the detail, kind by kind (the Briefing): what each holds, its own copy button, done that opens, links that stay */
  {
    const openTitle = async (t) => { const id = await page.evaluate((t) => { const d = JSON.parse(document.getElementById('today-data').textContent); return [...d.items, ...(d.ended || [])].find((x) => x.title === t)?.id; }, t); await page.evaluate((i) => document.querySelector(`.bands [data-do="show"][data-id="${CSS.escape(i)}"]`)?.click(), id); await w(450); };
    const copyOf = async () => (await page.locator('#card .prep[data-ready] [data-do="main"]').first().textContent()) || ''; // a swap holds both its labels
    const kinds = [['Reply to Lea on the onboarding copy', 'Reply ready', 'Copy reply'], ['Nudge Sam about the hiring brief', 'Nudge ready', 'Copy nudge'], ['Book the table for the birthday dinner', 'Email ready', 'Copy email'], ['Audit the spacing tokens', 'Brief ready', 'Copy brief'], ['Prep the roadmap check-in', 'Prep ready', 'Copy prep'], ['Decide the empty state wording', 'Decision ready', 'Copy decision']];
    const got = [];
    for (const [t, head, button] of kinds) { await openTitle(t); got.push([(await text('#card .prep[data-ready] .prep-h b')).trim() === head, (await copyOf()).includes(button)]); }
    say('each kind of prepared work says what it is, with its own copy button: reply, nudge, email, brief, prep, decision', got.every(([a, b]) => a && b));
    await openTitle('Prep the roadmap check-in');
    say('a prep shows the meeting it is for, its time and the way to it', /Roadmap check-in/.test(await text('#card .meet')) && /16:45–17:15/.test(await text('#card .meet')) && (await page.locator('#card .prep a', { hasText: 'Open meeting' }).count()) === 1);
    say('Start in agent wears the Claude mark, not Claude Code\'s', (await page.locator('#card [data-do="agent"] svg[aria-label="Claude"]').count()) === 1);
    await openTitle('Get the legal wording for the banner');
    say('who said what: their face (their doodle with no directory), their name, where, and when; your own words as You', (await page.locator('#card .ev').count()) === 2 && (await text('#card .ev .ev-h b')) === 'You' && (await page.locator('#card .ev').nth(1).locator('ui-avatar-fallback .doodle').count()) === 1 && (await page.locator('#card .ev a.ev-w').count()) === 2);
    say('the opened to-do names its area with its folder, its type with its icon, and its people with their faces', (await page.locator('#card .meta .area-m .folder').count()) === 1 && (await page.locator('#card .meta-who .doodle').count()) >= 1);
    say('waiting has one colour everywhere: the row\'s box, the detail\'s mark and its box\'s fill are the waiting amber', await page.evaluate(() => { const row = document.querySelector('.bands .st[data-state="waiting"]'), cue = document.querySelector('#card .cue[data-tone="waiting"]'), mark = cue?.querySelector('.st[data-state="waiting"]'); const c = (el) => getComputedStyle(el).boxShadow; return !!row && !!mark && c(row) === c(mark) && getComputedStyle(cue).backgroundColor !== getComputedStyle(document.querySelector('#card .prep, #card .f-body')).backgroundColor; }));
    await openTitle('Write the release note for the table');
    say('a link Notion turned into a mention is read again from the row, and stays', (await page.locator('#card .rels a[href="https://www.notion.so/example/release-notes"]').count()) === 1);
    await openTitle('Clean up the Figma library');
    say('a failed session: red, its result, the way in; the next step under it', (await page.locator('#card .prep[data-tone="danger"] .run-s', { hasText: 'Failed' }).count()) === 1 && /edit access/.test(await text('#card .prep[data-tone="danger"]')) && (await page.locator('#card .prep', { hasText: 'Next step' }).count()) === 1);
    // a done to-do opens, says what was done and when, and offers Put back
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
  await shot('parts');
  await page.locator('.vh .k-button').click(); await w();
} else {
  /* a phone's All work: one list from edge to edge, the opened to-do as a sheet that pulls down, search over the whole screen */
  await toWork();
  say('on a phone: no footer; the list runs from edge to edge, a group\'s heading stays on top as its rows pass, and a row is as tall as a thumb', await page.evaluate(() => { const b = document.querySelector('.bands'), r = b.getBoundingClientRect(), row = b.querySelector('.row').getBoundingClientRect(); b.scrollTop = 300; const h = b.querySelector('.bh').getBoundingClientRect(); b.scrollTop = 0; return getComputedStyle(document.querySelector('#status')).display === 'none' && r.left === 0 && r.right === innerWidth && Math.abs(h.top - r.top) < 1 && row.height >= 56; }));
  say('on a phone: a tick answers to a thumb, not only to its box', await page.evaluate(() => { const st = document.querySelector('.bands .row button.st'), r = st.getBoundingClientRect(), hit = document.elementFromPoint(r.left - 12, r.top - 12); return hit === st; }));
  say('on a phone: the list ends with when the run was', /^Fetched \d\d:\d\d/.test((await text('.list-foot')).trim()));
  await page.locator('.bands .row .row-t').first().click(); await w(700);
  say('on a phone: a to-do opens as a sheet from the foot, over the list, its button pinned and Details folded', await page.evaluate(() => { const p = document.querySelector('.panel').getBoundingClientRect(), f = document.querySelector('.panel .f-foot').getBoundingClientRect(); return Math.abs(p.bottom - innerHeight) < 1 && p.top > 40 && p.width === innerWidth && Math.abs(f.bottom - p.bottom) < 1 && !!document.querySelector('.panel .f-foot .k-button') && !document.querySelector('.panel .details') && !!document.querySelector('.scrim') && getComputedStyle(document.querySelector('.bands')).display !== 'none'; }));
  await shot('sheet');
  { const g = await page.locator('.panel .grab').boundingBox(); await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await page.mouse.down(); await page.mouse.move(g.x + g.width / 2, g.y + 60, { steps: 4 }); await w(400); /* slower than a flick */ const mid = await page.evaluate(() => document.querySelector('.panel').getBoundingClientRect().top); await page.mouse.up(); await w(500);
    say('on a phone: a short pull on the handle moves the sheet with the finger, and it settles back', mid > g.y + 30 && (await page.locator('.panel').count()) === 1 && Math.abs((await page.locator('.panel .grab').boundingBox()).y - g.y) < 2);
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await page.mouse.down(); await page.mouse.move(g.x + g.width / 2, g.y + 400, { steps: 6 }); await page.mouse.up(); await w(700);
    say('on a phone: a long pull closes it', (await page.locator('.panel').count()) === 0 && (await page.locator('.scrim').count()) === 0); }
  await page.locator('.bands .row .row-t').first().click(); await w(700);
  await page.locator('.scrim').click({ position: { x: 20, y: 20 } }); await w(700);
  say('on a phone: a tap outside the sheet closes it too', (await page.locator('.panel').count()) === 0);
  { const n = await page.locator('.bands .row').count(); await page.locator('.bands .row .row-t').first().click(); await w(700); await page.locator('.panel .f-bar [data-snooze-for]').click(); await w(400); await page.locator('.snz-pick').first().click(); await w(900);
    say('on a phone: a to-do put away from its sheet takes the sheet with it, and the toast sits clear of the tabs under the thumb', (await page.locator('.panel').count()) === 0 && await page.evaluate(() => { const t = document.querySelector('ui-toast'), v = document.querySelector('.views'); return !!t && t.getBoundingClientRect().bottom <= v.getBoundingClientRect().top; }));
    await page.locator('ui-toast button', { hasText: 'Undo' }).first().click(); await w(); }
  await page.locator('.find .nav-i').click(); await w(500);
  say('on a phone: search takes the whole screen, with Cancel', await page.evaluate(() => { const d = document.querySelector('#cmdk .k-dialog').getBoundingClientRect(); return d.width === innerWidth && d.height === innerHeight; }) && (await page.locator('.cmdk-x').isVisible()));
  await page.keyboard.type('zzzz'); await w();
  say('on a phone: a search that finds nothing shows the pup on a trail', (await page.locator('ui-command-empty .scene use[href="#s-sniff"]').isVisible()) && /Nothing found/.test(await text('ui-command-empty')));
  await shot('search-nothing');
  await page.locator('.cmdk-x').click(); await w();
  say('on a phone: Cancel puts search away', !(await page.locator('#cmdk-input').isVisible()));
  say('on a phone: the Done band offers See progress', (await page.locator('.bands .bh [data-do="view"][data-arg="progress"]').count()) === 1);
  await page.locator('.find .nav-i').click(); await w(500); await page.keyboard.type('progress'); await w();
  say('on a phone: search goes to every view', (await page.locator('ui-command-item', { hasText: 'Track progress' }).count()) === 1);
  await page.locator('.cmdk-x').click(); await w();

  /* a phone's other tabs. Track progress: one page that scrolls under a header of two rows; the first two sections
     whole, each later one its question and its answer, the question a fold. Calendar: one day at a time, planned by tap. */
  await page.locator('.views .nav-i[data-arg="progress"]').click(); await w(1500);
  say('on a phone: the Track progress tab opens it, and is the current tab', (await text('.vh h1')) === 'Track progress' && (await page.locator('.views .nav-i[aria-current="page"]').getAttribute('data-arg')) === 'progress');
  say('on a phone: Track progress\'s header is two rows: the title and Copy summary, then the range switch across the width', await page.evaluate(() => { const h = document.querySelector('.vh'), mid = (el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; }, t = h.querySelector('h1'), c = h.querySelector('[data-do="summary"]'), r = h.querySelector('#range').getBoundingClientRect(); return Math.abs(mid(t) - mid(c)) < 4 && r.top >= t.getBoundingClientRect().bottom && r.width > h.clientWidth * 0.8 && h.scrollWidth <= h.clientWidth && r.height >= 36; }));
  { const P = await page.evaluate(() => { const v = document.getElementById('view'); v.scrollTop = 900; const at = v.scrollTop; v.scrollTop = 0; return { at, screens: v.scrollHeight / v.clientHeight, page: document.documentElement.scrollHeight <= innerHeight + 1 }; });
    say(`on a phone: Track progress scrolls as one page, ${P.screens.toFixed(1)} screens folded, and the page itself still does not`, P.at === 900 && P.screens < 4.5 && P.page); }
  say('on a phone: the first two sections show whole, each later one its question and its answer, folded', await page.evaluate(() => { const s = [...document.querySelectorAll('.prog > .pr')]; return s.length === 6 && s.slice(0, 2).every((x) => !x.hasAttribute('data-fold') && x.querySelector('.win, figure')) && s.slice(2, 5).every((x) => x.hasAttribute('data-fold') && x.querySelector('h2 .pr-fold[aria-expanded="false"]') && x.querySelector('.ans').textContent.trim() && !x.querySelector('figure')) && [...document.querySelectorAll('.pr-sigs .sig')].every((x) => x.querySelector('h3 .pr-fold[aria-expanded="false"]') && x.querySelector('.ans').textContent.trim() && !x.querySelector('.split, .srcs, .fast')); }));
  say('on a phone: the done list starts short, with Show more', (await page.locator('#pr-win .dl-r').count()) === 5 && (await page.locator('#pr-win .dl-more [data-do="more"]').count()) === 1);
  await shot('progress');
  await page.locator('#pr-pile .pr-fold').click(); await w();
  say('on a phone: a folded question opens its section in place', (await page.locator('#pr-pile .pr-fold[aria-expanded="true"]').count()) === 1 && (await page.locator('#pr-pile figure.pile').count()) === 1);
  say('on a phone: the pile takes the whole width, on the shelf\'s days, its key over it and its two labels clear of each other', await page.evaluate(() => { const a = [...document.querySelectorAll('.shelf-st')].map((e) => e.getBoundingClientRect()), b = [...document.querySelectorAll('.pl-x .pc')].map((e) => e.getBoundingClientRect()), [s, e] = [...document.querySelectorAll('.pl-v')].map((x) => x.getBoundingClientRect()), f = document.querySelector('#pr-pile figure').getBoundingClientRect(); return a.length === b.length && a.every((r, i) => Math.abs(r.left - b[i].left) < 1 && Math.abs(r.width - b[i].width) < 1) && (s.right <= e.left || e.bottom <= s.top || s.bottom <= e.top) && s.left >= f.left - 4 && e.right <= f.right + 4 && document.querySelector('.pl-g').getBoundingClientRect().bottom <= document.querySelector('.pl-plot').getBoundingClientRect().top; }));
  await page.locator('.head-say a[href="#pr-stuck"]').click(); await w();
  say('on a phone: the sentence\'s link opens a folded section and goes to it', (await page.locator('#pr-stuck .pr-fold[aria-expanded="true"]').count()) === 1 && await page.evaluate(() => { const r = document.getElementById('pr-stuck').getBoundingClientRect(), v = document.getElementById('view').getBoundingClientRect(); return r.top >= v.top - 1 && r.top < v.top + 100; }));
  say('on a phone: Rescue stands over the stuck list, clear of its rows', await page.evaluate(() => { const b = document.querySelector('.stuck-l .dl-h .k-button').getBoundingClientRect(); return [...document.querySelectorAll('.stuck-l .dl-r')].every((r) => { const x = r.getBoundingClientRect(); return x.top >= b.bottom || x.right <= b.left || x.left >= b.right; }) }));
  for (const id of ['pr-mix']) { await page.locator(`#${id} .pr-fold`).click(); await w(); }
  for (const b of await page.locator('.pr-sigs .pr-fold').all()) { await b.click(); await w(300); }
  say('on a phone: every section open, nothing runs past the screen\'s edge', await page.evaluate(() => [...document.querySelectorAll('#view *')].every((el) => { const r = el.getBoundingClientRect(); return !r.width || (r.left >= -1 && r.right <= innerWidth + 1); })));
  await shot('progress-open');
  await page.locator('.views .nav-i[data-arg="calendar"]').click(); await w(600);
  const inView = () => page.evaluate(() => { const d = document.querySelector('.cal-days'); return { i: Number(document.querySelector('.cal-day[aria-current="true"]').dataset.arg), at: Math.round(Math.abs(d.scrollLeft) / d.clientWidth * 100) / 100, line: document.querySelector('[data-line]').textContent }; });
  say('on a phone: the Calendar tab opens on today, one day across the width beside the hours, under a strip of the week\'s days', (await text('.vh h1')) === 'Calendar' && (await page.locator('.views .nav-i[aria-current="page"]').getAttribute('data-arg')) === 'calendar' && await page.evaluate(() => { const s = [...document.querySelectorAll('.cal-day')], d = document.querySelector('.cal-days'), c = d.children[0].getBoundingClientRect(), h = document.querySelector('.cal-p .hours').getBoundingClientRect(), y = document.querySelector('.cal-y').getBoundingClientRect(), tabs = document.querySelector('.views').getBoundingClientRect(); return s.length === 5 && s[0].hasAttribute('data-today') && s[0].getAttribute('aria-current') === 'true' && s.every((b) => b.getBoundingClientRect().height >= 44) && d.children.length === 5 && d.scrollWidth >= d.clientWidth * 5 - 1 && c.left >= h.right - 1 && c.right <= innerWidth && c.width > innerWidth * 0.7 && y.bottom <= tabs.top + 1 && y.top > s[0].getBoundingClientRect().bottom; }));
  say('on a phone: Calendar has no day\'s sentence and nothing to drag or stretch, and No time yet is not over the days', await page.evaluate(() => !document.querySelector('#view .summary') && !document.querySelector('#view [draggable="true"], #view .grip') && !document.querySelector('#view .pool') && document.documentElement.scrollHeight <= innerHeight + 1));
  say('on a phone: the day\'s line says how free the day is, its bar filled (not the walk\'s bar)', await page.evaluate(() => { const b = document.querySelector('.cal-line .dayload .bar'), i = b?.querySelector('i'); return !!i && b.getBoundingClientRect().height > 0 && b.getBoundingClientRect().height <= 8 && i.getBoundingClientRect().height > 0 && i.getBoundingClientRect().width > 0 && /free/.test(document.querySelector('.cal-line').textContent); }));
  { const a = await inView(); await page.locator('.cal-day').nth(2).click(); await w(900); const b = await inView();
    say('on a phone: a day of the strip comes into view, and the strip and the day\'s line follow', a.i === 0 && a.at === 0 && b.i === 2 && b.at === 2 && b.line !== a.line); }
  await page.locator('.cal-days').evaluate((el) => el.scrollTo({ left: el.clientWidth })); await w(600);
  say('on a phone: a swipe to the next day is the day in view', (await inView()).i === 1);
  await page.locator('.cal-day').first().click(); await w(900);
  { const col = page.locator('.cal-days .col').first(), n = await col.locator('.blk[data-suggested]').count(); await page.locator('.cal-line [data-do="keep"]').click(); await w(500);
    say(`on a phone: Keep on the day's line keeps that day's ${n} suggestions in one press`, n > 0 && (await col.locator('.blk[data-suggested]').count()) === 0 && (await page.locator('.cal-days .col').nth(1).locator('.blk[data-suggested]').count()) > 0 && (await page.locator('.cal-line [data-do="keep"]').count()) === 0);
    await page.locator('ui-toast button', { hasText: 'Undo' }).first().click(); await w(500); }
  await page.locator('.cal-days .col').first().locator('.blk[data-suggested]').first().click(); await w(700);
  say('on a phone: a block opens its to-do as the sheet All work uses, over the day, with its day, start and length', await page.evaluate(() => { const p = document.querySelector('.panel')?.getBoundingClientRect(); return !!p && Math.abs(p.bottom - innerHeight) < 1 && p.width === innerWidth && !!document.querySelector('.scrim') && document.querySelectorAll('.panel ui-select[data-plan]').length === 3 && getComputedStyle(document.querySelector('.cal-days')).display !== 'none'; }));
  { const id = await page.locator('#card [data-do="keepone"]').getAttribute('data-id'); await page.locator('#card [data-do="keepone"]').click(); await w(500);
    say('on a phone: a suggested time is kept in one press from its sheet', (await page.locator('#card [data-do="keepone"]').count()) === 0 && (await page.locator(`.blk[data-id="${id}"][data-suggested]`).count()) === 0 && /Kept today/.test(await page.locator('ui-toast').first().textContent())); }
  await page.locator('.scrim').click({ position: { x: 20, y: 20 } }); await w(700);
  say('on a phone: a tap outside the sheet puts it away, and the day stays', (await page.locator('.panel').count()) === 0 && (await page.locator('.cal-days').count()) === 1);
  await page.locator('.cal-pool').click(); await w(500);
  const pooled = await page.locator('.poolrow').count();
  say('on a phone: No time yet takes the days\' place behind its toggle, its rows as tall as a thumb', (await page.locator('.cal-pool').getAttribute('aria-pressed')) === 'true' && (await page.locator('.cal-days').count()) === 0 && pooled > 3 && await page.evaluate(() => [...document.querySelectorAll('.poolrow')].slice(0, 4).every((r) => r.getBoundingClientRect().height >= 44 && r.getBoundingClientRect().width > innerWidth * 0.8)));
  await shot('calendar-pool');
  await page.locator('.poolrow').first().click(); await w(700);
  { const day = page.locator('#card ui-select[data-plan="day"]'); await day.locator('button').first().click(); await w(); await day.locator('ui-select-item').nth(1).click(); await w(700);
    say('on a phone: a to-do from No time yet is planned by tap, from now on today', /Planned today/.test(await page.locator('ui-toast').first().textContent()) && (await page.locator('.poolrow').count()) === pooled - 1 && await page.evaluate(() => { const t = document.querySelector('ui-toast').textContent.match(/(\d+):(\d+)/); return t && t[1] * 60 + +t[2] >= 9 * 60 + 40; })); }
  await page.locator('.panel [data-do="close"]').click(); await w(700);
  await page.locator('.cal-pool').click(); await w(500);
  say('on a phone: pressed again, the toggle gives the days back', (await page.locator('.cal-days').count()) === 1 && (await page.locator('.cal-pool').getAttribute('aria-pressed')) === 'false');
  await shot('calendar');
  await page.locator('.cal-strip .k-button').first().click(); await w(600);
  say('on a phone: an earlier week is one list, each day\'s heading over what was done, each row as tall as a thumb', (await page.locator('.cal-days').count()) === 0 && (await page.locator('.agol li').count()) > 10 && await page.evaluate(() => { const d = [...document.querySelectorAll('.agod')].map((x) => x.getBoundingClientRect()); return d.length >= 5 && d.every((r) => Math.abs(r.left - d[0].left) < 1 && r.width > innerWidth * 0.9) && [...document.querySelectorAll('.agol li')].every((l) => l.getBoundingClientRect().height >= 44) && document.querySelector('.agod .calh').getBoundingClientRect().height < 48; }));
  await shot('calendar-earlier');
  await page.locator('.vh .k-button', { hasText: 'Today' }).click(); await w(500);
  say('on a phone: Today comes back to this week, today in view', (await page.locator('.cal-day[data-today][aria-current="true"]').count()) === 1);
  await page.locator('.cal-strip .k-button').last().click(); await w(500);
  say('on a phone: with Today in the header too, it stays on its line or wraps whole', await page.evaluate(() => { const h = document.querySelector('.vh'), t = h.querySelector('h1'); return t.getBoundingClientRect().height < 48 && h.scrollWidth <= h.clientWidth && [...h.querySelectorAll('.k-button')].every((b) => b.getBoundingClientRect().right <= innerWidth); }));
  await shot('calendar-later');
  await page.locator('.vh .k-button', { hasText: 'Today' }).click(); await w(400);
  await page.locator('.views .nav-i[data-arg="work"]').click(); await w();
  say('on a phone: the All work tab comes back to the list', (await page.locator('.bands').isVisible()) && (await page.locator('.views .nav-i[aria-current="page"]').getAttribute('data-arg')) === 'work');
}
/* what the pup brings: the ball on the pup and beside the title, the list
   sorted by what happened, nothing moving as it does, the footer's one line */
{
  await toWork();
  const lit = dark ? 'moon' : 'sun', ballChip = page.locator('.vh .k-chip', { hasText: 'fetched' });
  const at = () => page.evaluate(() => Object.fromEntries([['title', '.vh h1'], ['sheet', '#view .sheet'], ['chip', '.vh .k-chip'], ['refresh', '#status [data-do="refresh"]']].map(([k, sel]) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return [k, r && r.width ? [Math.round(r.x), Math.round(r.y)] : null]; })));
  const n = Number((await ballChip.textContent()).match(/\d+/)[0]), before = await at();
  say('before any look, the count is what the last run brought, not everything written since the page was first opened', n < (await page.evaluate(() => JSON.parse(document.querySelector('#today-data').textContent).items.filter((t) => t.fx?.came > '2026-11-10').length)));
  say('with something fetched, All work carries the ball beside its title with the count, the ball a sticker', n > 0 && (await ballChip.locator('.fetch-ball svg use[href="#p-ball"]').count()) === 1 && (await ballChip.getAttribute('data-sticker')) !== null && (await ballChip.getAttribute('aria-pressed')) === 'false');
  if (!phone) say('the pup holds the same ball, and the footer says only when the run was', (await page.locator(`.sky[data-ball] svg.${lit} .ball`).count()) === 1 && /^Fetched \d\d:\d\d/.test((await text('#status')).trim()) && (await page.locator('ui-hover-card.fetch-hc, #fetched-pop').count()) === 0);
  if (wide) {
    say('beside the list, the delivery: the pup holding the ball, how many were fetched, a chip for each kind, and the one urgent to-do', (await page.locator('.nothing .play[data-pose="watch"][data-ball] use[href="#s-watch"]').count()) === 1 && (await text('.nothing .k-empty-title')).trim() === `${n} fetched` && (await page.locator('.fetched-k .k-chip').count()) >= 2 && /^Urgent/.test((await text('.nothing .urgent-l')).trim()) && !/See what changed/.test(await text('.nothing')));
    say('each kind’s chip names its tools in its tooltip, with their marks', await page.evaluate(() => [...document.querySelectorAll('.fetched-k .k-chip')].every((c) => c.title && /<svg/.test(c.dataset.tipHtml || ''))));
    const kind = page.locator('.fetched-k .k-chip').first(), kn = Number((await kind.textContent()).match(/\d+/)[0]);
    await kind.click(); await w(); await shot('fetched-kind');
    say('a kind’s chip shows that kind alone in the list; pressed again, the list is as it was', (await page.locator('.bands .bh').count()) === 1 && Number((await text('.bands .bh .soft')).trim()) === kn && (await kind.getAttribute('aria-pressed')) === 'true');
    await kind.click(); await w();
    say('… as it was', /^(Not started|In flight|Waiting|Maybe|Snoozed)/.test((await page.locator('.bands .bh-fold').first().innerText()).trim()));
    await page.locator('.nothing .urgent-l').click(); await w();
    say('the urgent line opens its to-do', /Answer Juno/.test(await title()));
    await page.keyboard.press('Escape'); await w();
  }
  await ballChip.click(); await w(); await shot('fetched');
  const heads = (await page.locator('.bands .bh-fold').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()), sum = heads.reduce((a, t) => a + Number(t.match(/\d+$/)?.[0] || 0), 0);
  say('pressed, the list sorts into what happened: new, with news, done for you', heads.length >= 1 && heads.every((t) => /(New|With news|Done for you) \d+$/.test(t)) && sum === n && (await ballChip.getAttribute('aria-pressed')) === 'true');
  say('nothing moved: the title, the ball, the sheet and Refresh are where they were', JSON.stringify(await at()) === JSON.stringify(before));
  if (!phone) say('while it is pressed, no grouping is chosen', (await page.locator('#groupby ui-toggle[data-state="on"], #groupby ui-toggle[aria-pressed="true"], #groupby [data-pressed]').count()) === 0);
  await w(2000);
  say('pressing it was looking: the pup let the ball go, the count stays, and the look is kept', (await page.locator('.sky[data-ball]').count()) === 0 && Number((await ballChip.textContent()).match(/\d+/)[0]) === n && await page.evaluate(() => [...window.__dbDocs.values()].some((d) => typeof d.looked === 'string')));
  await ballChip.click(); await w();
  say('pressed again, the list is as it was', /^(Not started|In flight|Waiting|Maybe|Snoozed)/.test((await page.locator('.bands .bh-fold').first().innerText()).trim()) && (await ballChip.getAttribute('aria-pressed')) === 'false' && JSON.stringify(await at()) === JSON.stringify(before));
  if (!phone) {
    await ballChip.click(); await w(); await page.locator('#groupby ui-toggle[value="area"] button').click(); await w();
    say('choosing a grouping lets the ball’s sorting go', (await ballChip.getAttribute('aria-pressed')) === 'false' && !/^(New|With news|Done for you) /.test((await page.locator('.bands .bh-fold').first().innerText()).replace(/\s+/g, ' ').trim()));
    await groupBy('focus');
  }
}
/* a second visit: the page opens on the copy the connector kept from the last one, says so, and reads Notion behind it */
{
  const state = () => page.evaluate(() => ({ kept: JSON.parse(document.querySelector('#today-data')?.textContent || '{}').kept || null, foot: (document.querySelector('#status [data-asof]')?.textContent || '').trim(), rows: document.querySelectorAll('#view .row, #card').length, cached: (window.__notionCalls || []).filter((c) => c.cached).length, wait: !!document.querySelector('#view .wait') }));
  await page.addInitScript(() => { window.__notionDelay = { 'query-data-sources': 900 }; }); // Notion answers slowly: the copy is what shows first
  await page.reload(); await page.waitForSelector('#today-data', { state: 'attached', timeout: 15e3 });
  const copy = await state();
  say('a second visit opens at once on the last visit’s copy, from the connector’s kept answers, and says it is updating', copy.kept === 'updating' && copy.cached > 0 && copy.rows > 0 && /last visit/.test(copy.foot) && /updating/.test(copy.foot));
  await shot('second-visit');
  await page.waitForFunction(() => !JSON.parse(document.querySelector('#today-data').textContent).kept, null, { timeout: 60e3 }); await w(600);
  const now = await state();
  say('then Notion as it is takes its place, and the footer is back to when the run was', !now.kept && now.rows > 0 && /^Fetched \d\d:\d\d/.test(now.foot));
  // the copy is shown, and Notion's door turns out closed: the copy is taken down, and the page says what to do
  await page.addInitScript(() => { window.__notionFail = { tool: 'query-data-sources', code: 'needs_reauth' }; });
  await page.reload(); await page.waitForFunction(() => /Reconnect/.test(document.querySelector('#view .wait')?.textContent || ''), null, { timeout: 30e3 }); await w();
  const shut = await state();
  say('when Notion cannot be read at all, the kept copy is taken down again', shut.wait && shut.rows === 0 && /Reconnect Notion/.test(await text('#view .wait')));
}
console.log(errs.length ? `ERRORS\n${[...new Set(errs)].join('\n')}` : 'no errors logged');
await browser.close();
process.exit(fails || errs.length ? 1 : 0);
