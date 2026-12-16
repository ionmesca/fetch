// SETTINGS. The Settings view over the stand-in's hub page (host/fixtures.mjs, hubOf), driven by hand: it opens from the
// sidebar and from ⌘K, shows the owner's Settings, and a change made on it is saved to the hub as an exact text edit
// that keeps the block's comments, says Saved only once the hub shows it (the stand-in's hub lag), and has Undo.
// Changing the working hours moves Plan ahead's hours. Screenshots: shots/settings/ (light, dark, phone).
//   node build/page.mjs --stub && node checks/settings.mjs
// Each line printed is one check: "ok" or "FAIL"; the command fails on any FAIL or any error the page logs. Each case is
// a `check(name, async () => { ... })` block on a page of its own, run side by side (checks/cases.mjs); the page's clock
// is Playwright's, paused, and moved on by the check (`pass` in checks/settle.mjs), never by real time.
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { cases } from './cases.mjs';
import { installClock, pass } from './settle.mjs';
const here = (p) => new URL(p, import.meta.url).pathname;
const SHOTS = here('../shots/settings/');
mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch();
const { say, check, run, fails, listen, errors } = cases(); // each case's lines print together (cases.mjs)
async function open(opts) {
  const ctx = await browser.newContext({ timezoneId: 'Europe/Berlin', locale: 'en-GB', ...opts });
  const page = await ctx.newPage();
  const errs = listen(page);
  await installClock(page, { time: new Date('2026-12-04T09:40:00+01:00') });
  await page.goto(`file://${here('../dist/fetch-stand-in.html')}`);
  for (let i = 0; i < 30 && !(await page.$('#today-data')); i++) await pass(page, 1000);
  return { ctx, page, errs };
}
let page; // the page of the first case, which the helpers just below work on
const w = (ms = 350) => pass(page, ms);
const hubMd = () => page.evaluate(() => window.__notionHub.md);
const writes = (from) => page.evaluate((n) => window.__notionCalls.slice(n).filter((c) => c.tool === 'notion-update-page'), from);
const mark = () => page.evaluate(() => window.__notionCalls.length);
const said = (group) => page.locator(`section[aria-labelledby="set-h-${group}"] .sg-say`).textContent().catch(() => '');
/** Waits (on the page's clock) until the group's line says it is saved, up to `ms`. */
async function savedWithin(group, ms) {
  for (let t = 0; t < ms; t += 500) { await page.clock.runFor(500); await w(30); if (/Saved in Notion/.test(await said(group))) return true; }
  return false;
}
/* the Settings view, from the sidebar through ⌘K, on one page */
check('the Settings view: opened, changed, saved to the hub, undone, refused and retried, and the working hours', async () => {
  const o = await open({ viewport: { width: 1440, height: 900 } }), { ctx, errs } = o; page = o.page;
  await page.evaluate(() => { window.__notionHubLag = 3e3; });

  /* 1. it opens from the sidebar, read from the hub */
  await page.locator('.nav-i[data-arg=settings]').click(); await w(600);
  say('the sidebar opens Settings', await page.locator('#view h1').textContent() === 'Settings');
  say('it read the hub page', await page.evaluate(() => window.__notionCalls.some((c) => c.tool === 'fetch' && window.__notionHub.url.endsWith(c.input.id))));
  say('it shows the working hours', /09:00 to 18:00/.test(await page.locator('[data-row=hours]').textContent()));
  say('what Fetch keeps is folded, with who keeps it', await page.locator('.sg-fold').count() === 5 && !(await page.locator('.sg-fold ui-collapsible-panel').count()) && /Fetch keeps this up to date/.test(await page.locator('.sg-fold').first().textContent()));
  say('projects cannot be changed', !(await page.locator('[data-arg^="project"]').count()));
  await page.screenshot({ path: `${SHOTS}light.png` });

  /* 2. an option: the nudge after 3 working days; Saved only once the hub shows it, comments kept */
  let from = await mark();
  await page.locator('[data-do=setedit][data-arg="opt:nudge_after_working_days"]').click(); await w();
  await page.locator('[data-form="opt:nudge_after_working_days"] input').fill('3');
  await page.keyboard.press('Enter'); await w(200);
  say('the save shows while it runs', /Saving|Saved/.test(await said('options')));
  say('not Saved before the hub shows it', !/Saved/.test(await said('options')));
  say('Saved once the hub shows it', await savedWithin('options', 30e3));
  let sent = await writes(from);
  say('one exact text edit to the hub', sent.length === 1 && sent[0].input.command === 'update_content' && sent[0].input.content_updates.length === 1 && /nudge_after_working_days: 3/.test(sent[0].input.content_updates[0].new_str), JSON.stringify(sent.map((c) => c.input)));
  say('the hub holds it, its comment kept', /nudge_after_working_days: 3\s+# Working days|nudge_after_working_days: 3\n/.test(await hubMd()) && (await hubMd()).includes('# Records what the person finished unasked'));
  say('the page shows it', /3 working days/.test(await page.locator('[data-row="opt:nudge_after_working_days"]').textContent()));

  /* 3. Undo puts back what the hub held */
  from = await mark();
  await page.evaluate(() => [...document.querySelectorAll('ui-toast button')].filter((b) => /Undo/.test(b.textContent)).at(-1)?.click());
  say('Undo saved', await savedWithin('options', 30e3));
  say('Undo put back 2', /nudge_after_working_days: 2\b/.test(await hubMd()));

  /* 4. a rule: added, then changed */
  from = await mark();
  await page.locator('[data-do=setedit][data-arg="rule:new"]').click(); await w();
  await page.locator('[data-form="rule:new"] textarea').fill('Reviews from the brand team are High impact.');
  await page.locator('[data-do=setsave][data-arg="rule:new"]').click();
  say('the new rule is saved', await savedWithin('rules', 30e3));
  say('the hub lists it under own_rules', /own_rules:[^\n]*\n(\s+- .*\n){1}\s+- "Reviews from the brand team are High impact\."/.test(await hubMd()));
  await page.locator('[data-do=setedit][data-arg="rule:1"]').click(); await w();
  await page.locator('[data-form="rule:1"] textarea').fill('Reviews from the brand team are High impact, all week.');
  await page.locator('[data-do=setsave][data-arg="rule:1"]').click();
  say('the changed rule is saved', await savedWithin('rules', 30e3));
  say('the hub holds the change, once', (await hubMd()).split('brand team').length === 2 && (await hubMd()).includes('all week.'));

  /* 5. a source turned on */
  await page.locator('[data-set-switch="sources.github.enabled"]').click();
  say('the switch is saved', await savedWithin('sources', 30e3));
  say('the hub has GitHub on, its comment untouched', /github:\n\s+enabled: true\n/.test(await hubMd()) && (await hubMd()).includes('enabled: false                      # Leave false unless'));
  say('a source not set up cannot be turned on', await page.locator('[data-set-switch="sources.personal_sheet.enabled"][disabled]').count() === 1);

  /* 6. a write Notion refuses: not saved, told so, Retry saves it */
  await page.evaluate(() => { window.__notionFail = { tool: 'notion-update-page', code: 'upstream_error' }; });
  await page.locator('[data-do=setedit][data-arg="opt:draft_tone"]').click(); await w();
  await page.locator('[data-form="opt:draft_tone"] input').fill('warm and short');
  await page.keyboard.press('Enter');
  for (let i = 0; i < 20 && !/Not saved/.test(await said('options')); i++) { await page.clock.runFor(1e3); await w(30); }
  say('a refused write says Not saved', /Not saved in Notion/.test(await said('options')) && !(await hubMd()).includes('warm and short'));
  await page.locator('[data-do=setretry][data-arg=options]').click();
  say('Retry saves it', await savedWithin('options', 30e3) && (await hubMd()).includes('draft_tone: "warm and short"'));

  /* 7. working hours move Plan ahead */
  await page.locator('[data-do=setedit][data-arg=hours]').click(); await w();
  await page.locator('[data-form=hours] [data-field=start]').fill('07:00');
  await page.locator('[data-form=hours] [data-field=end]').fill('16:00');
  await page.keyboard.press('Enter');
  say('the hours are saved', await savedWithin('you', 30e3) && /working_hours: "07:00-16:00"/.test(await hubMd()));
  await page.locator('.nav-i[data-arg=calendar]').click(); await w(600);
  say('Plan ahead starts an hour before the new working day', (await page.locator('.cal .hours span').first().textContent()) === '6:00');

  /* 8. ⌘K goes to Settings */
  await page.keyboard.press('Meta+k'); await w();
  await page.locator('[value="view:settings"]').first().click(); await w(600);
  say('⌘K opens Settings', await page.locator('#view h1').textContent() === 'Settings');
  await page.locator('.sg-fold ui-collapsible-trigger button').first().click(); await w();
  say('a fold opens', await page.locator('.sg-fold ui-collapsible-panel').count() === 1);
  say('nothing logged an error', !errs.length, errs.join(' | '));
  await ctx.close();
});

/* every source alike: another connected tool (sources.other) is a row with a short line and a switch, saved as one line */
check('another connected tool: a row like any source, switched off and back with Undo, one line in the hub', async () => {
  const { ctx, errs, page: p } = await open({ viewport: { width: 1440, height: 900 } }); // its own page: the helpers above work on the first case's
  const hub = () => p.evaluate(() => window.__notionHub.md), at = () => p.evaluate(() => window.__notionCalls.length);
  const saidHere = () => p.locator('section[aria-labelledby="set-h-sources"] .sg-say').textContent().catch(() => '');
  const saved = async () => { for (let t = 0; t < 30e3; t += 500) { await p.clock.runFor(500); await pass(p, 30); if (/Saved in Notion/.test(await saidHere())) return true; } return false; };
  await p.evaluate(() => { window.__notionHubLag = 3e3; });
  await p.locator('.nav-i[data-arg=settings]').click(); await pass(p, 600);
  const rowText = (id) => p.locator(`[data-row="${id}"]`).innerText();
  const figma = p.locator('[data-row="other-Figma"]'), board = p.locator('[data-row="other-Hiring board"]');
  say('each other tool has a switch, on when its entry has no enabled', await figma.locator('ui-switch[data-set-match="Figma"]').count() === 1 && await board.locator('ui-switch[data-set-match="Hiring board"]').count() === 1 && await figma.locator('ui-switch[default-checked]').count() === 1);
  const words = `${await rowText('other-Figma')}\n${await rowText('other-Hiring board')}`, all = await p.locator('section[aria-labelledby="set-h-sources"]').innerText();
  say('no "Always read", and no kind', !/Always read/.test(all) && !/\bother\b|\btickets\b|\bnotes\b|·/.test(words), words);
  say('another tool shows only its name and its switch', await figma.locator('.sg-what').count() === 0 && await board.locator('.sg-what').count() === 0 && !/scorecards|Robin owns/.test(words), words);
  say('meeting notes say where they come from in words', (await rowText('src-transcripts')).includes('Notion AI meeting notes') && !(await rowText('src-transcripts')).includes('_'));

  const was = await hub(), from = await at();
  await board.locator('ui-switch').click();
  say('switching it off is saved', await saved());
  const sent = await p.evaluate((n) => window.__notionCalls.slice(n).filter((c) => c.tool === 'notion-update-page'), from), now = await hub();
  const want = was.replace('      enabled: true                     # Written by set-up', '      enabled: false                    # Written by set-up');
  say('one exact text edit: that entry’s enabled, nothing else', sent.length === 1 && want !== was && now === want, JSON.stringify(sent.map((c) => c.input.content_updates)));
  say('the long scope and read text stay as they were', now.includes("candidates waiting on Robin's decision") && now.includes('Read comments since `since`.'));
  say('the switch shows it off', await board.locator('ui-switch[default-checked]').count() === 0);
  await p.evaluate(() => [...document.querySelectorAll('ui-toast button')].filter((b) => /Undo/.test(b.textContent)).at(-1)?.click());
  say('Undo saved', await saved());
  say('Undo puts back every byte of the hub', (await hub()) === was);
  say('the switch shows it on again', await board.locator('ui-switch[default-checked]').count() === 1);
  say('nothing logged an error', !errs.length, errs.join(' | '));
  await ctx.close();
});

/* Ashby, HiBob and HubSpot: built-in rows with their short line; one the hub has no group for cannot be turned on */
check('Ashby, HiBob and HubSpot: rows like any source, HiBob switched off and back, HubSpot not set up', async () => {
  const { ctx, errs, page: p } = await open({ viewport: { width: 1440, height: 900 } });
  const hub = () => p.evaluate(() => window.__notionHub.md), at = () => p.evaluate(() => window.__notionCalls.length);
  const saidHere = () => p.locator('section[aria-labelledby="set-h-sources"] .sg-say').textContent().catch(() => '');
  const saved = async () => { for (let t = 0; t < 30e3; t += 500) { await p.clock.runFor(500); await pass(p, 30); if (/Saved in Notion/.test(await saidHere())) return true; } return false; };
  await p.evaluate(() => { window.__notionHubLag = 3e3; });
  await p.locator('.nav-i[data-arg=settings]').click(); await pass(p, 600);
  const rowText = (id) => p.locator(`[data-row="${id}"]`).innerText();
  say('Ashby is switched on', await p.locator('[data-row="src-ashby"] ui-switch[default-checked]:not([disabled])').count() === 1);
  say('Ashby and HiBob show only their name and switch, no line', (await rowText('src-ashby')).trim() === 'Ashby' && (await rowText('src-hibob')).trim() === 'HiBob' && !(await p.locator('[data-row="src-ashby"] .sg-what, [data-row="src-hibob"] .sg-what, [data-row="src-hubspot"] .sg-what').count()));
  say('HubSpot, not set up, says so and cannot be turned on', /Set it up first with \/fetch:setup/.test(await rowText('src-hubspot')) && await p.locator('[data-set-switch="sources.hubspot.enabled"][disabled]').count() === 1);
  const order = await p.locator('section[aria-labelledby="set-h-sources"] .sg-r').evaluateAll((rows) => rows.map((r) => r.dataset.row));
  say('they come after the personal sheet and before other tools', order.indexOf('src-ashby') > order.indexOf('src-github') && order.indexOf('src-hubspot') < order.indexOf('other-Figma'), order.join());

  const was = await hub(), from = await at();
  await p.locator('[data-set-switch="sources.hibob.enabled"]').click();
  say('switching HiBob off is saved', await saved());
  const sent = await p.evaluate((n) => window.__notionCalls.slice(n).filter((c) => c.tool === 'notion-update-page'), from), now = await hub();
  say('one exact text edit: HiBob’s enabled, nothing else', sent.length === 1 && now === was.replace(/(  hibob:\n    )enabled: true/, '$1enabled: false'), JSON.stringify(sent.map((c) => c.input.content_updates)));
  await p.locator('.sg-fold[data-set-fold=people] ui-collapsible-trigger button').click(); await pass(p, 300);
  say('Key people stops counting HiBob’s leadership once HiBob is off', !/Plus HiBob/.test(await p.locator('.sg-fold[data-set-fold=people]').innerText()));
  await p.evaluate(() => [...document.querySelectorAll('ui-toast button')].filter((b) => /Undo/.test(b.textContent)).at(-1)?.click());
  say('Undo saved', await saved());
  say('Undo puts back every byte of the hub', (await hub()) === was);
  say('Key people counts HiBob’s leadership again', /Plus HiBob’s leadership \(CEO, CTO, VP of\)/.test(await p.locator('.sg-fold[data-set-fold=people]').innerText()));
  say('nothing logged an error', !errs.length, errs.join(' | '));
  await ctx.close();
});

/* the look: dark and phone */
for (const [name, opts] of [['dark', { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }], ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) check(`the look: ${name}`, async () => {
  const o = await open(opts);
  if (name === 'phone') { await o.page.locator('.tray-search').click(); await pass(o.page, 400); await o.page.locator('[value="view:settings"]').first().click(); }
  else await o.page.locator('.nav-i[data-arg=settings]').click();
  await pass(o.page, 800);
  say(`${name}: Settings shows`, await o.page.locator('.sg-r').count() > 10);
  if (name === 'dark') {
    // the card stays put and its body scrolls inside it, as History does: the card's rim does not move with the rows
    const at = await o.page.evaluate(() => { const c = document.querySelector('.your-settings'), b = c.querySelector('.sg-scroll'), y = c.getBoundingClientRect().top; b.scrollTop = 400; return { y, now: c.getBoundingClientRect().top, card: c.scrollTop, body: b.scrollTop, tall: b.scrollHeight > b.clientHeight }; });
    say('dark: the body scrolls inside a card that stays put', at.tall && at.body > 0 && at.card === 0 && at.y === at.now, JSON.stringify(at));
    await pass(o.page, 200); await o.page.screenshot({ path: `${SHOTS}${name}-scrolled.png` });
  }
  await o.page.screenshot({ path: `${SHOTS}${name}.png` });
  say(`${name}: nothing logged an error`, !o.errs.length, o.errs.join(' | '));
  await o.ctx.close();
});
await run();
const logged = errors();
console.log(logged.length ? `ERRORS\n${[...new Set(logged)].join('\n')}` : 'no errors logged');
await browser.close();
process.exit(fails() || logged.length ? 1 : 0);
