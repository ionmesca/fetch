// SETTINGS. The Settings view over the stand-in's hub page (host/fixtures.mjs, hubOf), driven by hand: it opens from the
// sidebar and from ⌘K, shows the owner's Settings, and a change made on it is saved to the hub as an exact text edit
// that keeps the block's comments, says Saved only once the hub shows it (the stand-in's hub lag), and has Undo, the
// page's one Undo. Another editor of the hub (a check changes window.__notionHub.md) keeps their value; what is typed
// stays through a save, a read and a redraw; the keyboard presses what it is on; Settings written another way still
// show; and a read that fails says what is shown is the last good one. Changing the working hours moves Plan ahead's
// hours, and everything scheduled stays in sight. Screenshots: shots/settings/ (light, dark, phone).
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
async function open(opts, query = '') {
  const ctx = await browser.newContext({ timezoneId: 'Europe/Berlin', locale: 'en-GB', ...opts });
  const page = await ctx.newPage();
  const errs = listen(page);
  await installClock(page, { time: new Date('2026-12-04T09:40:00+01:00') });
  await page.goto(`file://${here('../dist/fetch-stand-in.html')}${query}`);
  for (let i = 0; i < 30 && !(await page.$('#today-data')); i++) await pass(page, 1000);
  return { ctx, page, errs };
}
const DESK = { viewport: { width: 1440, height: 900 } }, PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const NUDGE = 'opt:nudge_after_working_days', RULE = 'Asks in #faq-crew start as Maybe unless they name Robin.';
/** A page on its Settings view, with what the checks do on it. `before(page)`: run before Settings opens. */
async function settings(opts = DESK, before = null, query = '') {
  const o = await open(opts, query), { page } = o, w = (ms = 350) => pass(page, ms);
  if (before) await before(page);
  const h = {
    ...o, w,
    go: async (view) => {
      if (view !== 'settings' || !opts.isMobile) await page.locator(`${opts.isMobile ? '.tray ' : '.nav-i'}[data-arg=${view}]`).first().click();
      else { await page.locator('.tray-search').click(); await w(); await page.locator('[value="view:settings"]').first().click(); }
      await w(600);
    },
    hub: () => page.evaluate(() => window.__notionHub.md),
    /** Another editor of the hub: `from` becomes `to` in its text. A save or a read sees it after the hub's lag. */
    other: (from, to) => page.evaluate(([a, b]) => { const md = window.__notionHub.md; if (!md.includes(a)) throw new Error(`not in the hub: ${a}`); window.__notionHub.md = md.replace(a, () => b); }, [from, to]),
    mark: () => page.evaluate(() => window.__notionCalls.length),
    writes: (from) => page.evaluate((n) => window.__notionCalls.slice(n).filter((c) => c.tool === 'notion-update-page'), from),
    row: (id) => page.locator(`[data-row="${id}"]`),
    /** What is said beside a control, in its row or its form. */
    said: (id) => page.locator(id.startsWith('rule:') ? `.sg-rule:has([data-form="${id}"]) .sg-say` : `[data-row="${id}"] .sg-say`).textContent({ timeout: 500 }).catch(() => ''),
    toasts: () => page.evaluate(() => [...document.querySelectorAll('ui-toast')].filter((t) => !t.hasAttribute('data-ending') && !t.hasAttribute('data-closed')).map((t) => t.textContent.replace(/\s+/g, ' ').trim())),
    edit: async (key) => { await page.locator(`[data-do=setedit][data-arg="${key}"]`).click(); await w(); },
    field: (key, f = 'value') => page.locator(`[data-form="${key}"] [data-field="${f}"]`),
    save: async (key) => { await page.locator(`[data-do=setsave][data-arg="${key}"]`).click(); await w(50); },
    focus: () => page.evaluate(() => { const el = document.activeElement; return el.dataset.field ? `${el.closest('[data-form]').dataset.form}/${el.dataset.field}` : el.dataset.do ? `${el.dataset.do}:${el.dataset.arg}` : el.dataset.setSwitch || el.tagName; }),
    /** Moves the page's clock on until `what()` holds, up to `ms`. */
    until: async (what, ms = 40e3) => { for (let t = 0; t <= ms; t += 500) { if (await what()) return true; await page.clock.runFor(500); await w(30); } return false; },
  };
  h.toast = (re, ms) => h.until(async () => (await h.toasts()).some((t) => re.test(t)), ms);
  await h.go('settings');
  return h;
}
const end = async (o) => { say('nothing logged an error', !o.errs.length, o.errs.join(' | ')); await o.ctx.close(); };

/* the Settings view, from the sidebar through ⌘K, on one page */
check('the Settings view: opened, changed, saved to the hub, undone, refused and saved again, and the working hours', async () => {
  const o = await settings(DESK, (page) => page.evaluate(() => { window.__notionHubLag = 3e3; })), { page, w } = o;

  /* 1. it opens from the sidebar, read from the hub */
  say('the sidebar opens Settings', await page.locator('#view h1').textContent() === 'Settings');
  say('it read the hub page', await page.evaluate(() => window.__notionCalls.some((c) => c.tool === 'fetch' && window.__notionHub.url.endsWith(c.input.id))));
  say('it shows the working hours', /09:00 to 18:00/.test(await o.row('hours').textContent()));
  say('what Fetch keeps is folded, with who keeps it', await page.locator('.sg-fold').count() === 5 && !(await page.locator('.sg-fold ui-collapsible-panel').count()) && /Fetch keeps this up to date/.test(await page.locator('.sg-fold').first().textContent()));
  say('projects cannot be changed', !(await page.locator('[data-arg^="project"]').count()));
  await page.screenshot({ path: `${SHOTS}light.png` });

  /* 2. an option: the nudge after 3 working days; saved only once the hub shows it, comments kept */
  let from = await o.mark();
  await o.edit(NUDGE); await o.field(NUDGE).fill('3'); await page.keyboard.press('Enter'); await w(200);
  say('the save shows beside its control, with the value being saved', /Saving/.test(await o.said(NUDGE)) && /3 working days/.test(await o.row(NUDGE).textContent()));
  say('nothing says saved before the hub shows it', !(await o.toasts()).some((t) => /saved/.test(t)));
  say('the toast names the field once the hub shows it', await o.toast(/^Nudge after saved\. The next run uses it\./) && (await o.toasts()).length === 1 && !(await o.said(NUDGE)), JSON.stringify(await o.toasts()));
  const sent = await o.writes(from);
  say('one exact text edit to the hub', sent.length === 1 && sent[0].input.command === 'update_content' && sent[0].input.content_updates.length === 1 && /nudge_after_working_days: 3/.test(sent[0].input.content_updates[0].new_str), JSON.stringify(sent.map((c) => c.input)));
  say('the hub holds it, its comments kept', /nudge_after_working_days: 3\n/.test(await o.hub()) && (await o.hub()).includes('# Records what the person finished unasked'));

  /* 3. Undo puts back what the hub held */
  await page.locator('ui-toast button', { hasText: 'Undo' }).click();
  say('Undo is said once the hub shows it', await o.toast(/^Undone\. Nudge after is as before\./), JSON.stringify(await o.toasts()));
  say('Undo put back 2', /nudge_after_working_days: 2\n/.test(await o.hub()));

  /* 4. a rule: added, then changed */
  await o.edit('rule:new'); await o.field('rule:new').fill('Reviews from the brand team are High impact.'); await o.save('rule:new');
  say('the new rule is saved', await o.toast(/^Rule added\./));
  say('the hub lists it under own_rules', /own_rules:[^\n]*\n(\s+- .*\n){1}\s+- "Reviews from the brand team are High impact\."/.test(await o.hub()));
  await o.edit('rule:Reviews from the brand team are High impact.'); await o.field('rule:Reviews from the brand team are High impact.').fill('Reviews from the brand team are High impact, all week.'); await o.save('rule:Reviews from the brand team are High impact.');
  say('the changed rule is saved', await o.toast(/^Rule changed\./));
  say('the hub holds the change, once', (await o.hub()).split('brand team').length === 2 && (await o.hub()).includes('all week.'));

  /* 5. a source turned on: the switch shows it while it is saved */
  const github = page.locator('[data-set-switch="sources.github.enabled"]');
  await github.click(); await w(100);
  say('while it is saved, the switch is on and its own row says so', await github.getAttribute('data-checked') != null && /Saving/.test(await o.said('src-github')) && await page.locator('.sg-say').count() === 1);
  say('the switch is saved', await o.toast(/^GitHub turned on from the next run\./), JSON.stringify(await o.toasts()));
  say('the hub has GitHub on, its comment untouched', /github:\n\s+enabled: true\n/.test(await o.hub()) && (await o.hub()).includes('enabled: false                      # Leave false unless'));
  say('a source not set up cannot be turned on', await page.locator('[data-set-switch="sources.transcripts.enabled"][disabled]').count() === 1);

  /* 6. a write Notion refuses: said in plain words by its control, the words kept, and saved on the next try */
  await page.evaluate(() => { window.__notionFail = { tool: 'notion-update-page', code: 'upstream_error' }; });
  await o.edit('opt:draft_tone'); await o.field('opt:draft_tone').fill('warm and short'); await page.keyboard.press('Enter');
  say('a refused write says Not saved, in words, with what was typed still there', await o.until(async () => /^Not saved\. Could not reach Notion\./.test(await o.said('opt:draft_tone'))) && await o.field('opt:draft_tone').inputValue() === 'warm and short' && !(await o.hub()).includes('warm and short'), await o.said('opt:draft_tone'));
  await o.save('opt:draft_tone');
  say('saving again saves it', await o.toast(/^Tone of drafts saved\./) && (await o.hub()).includes('draft_tone: "warm and short"'));
  await page.evaluate(() => { window.__notionFail = { tool: 'notion-update-page', code: 'needs_reauth' }; });
  await github.click();
  say('a refused switch goes back to what Notion holds and says how to fix it', await o.until(async () => /Reconnect it in claude\.ai/.test(await o.said('src-github'))) && await github.getAttribute('data-checked') != null);
  await page.locator('[data-do=setretry]').click();
  say('Retry saves it', await o.toast(/^GitHub turned off from the next run\./) && /github:\n\s+enabled: false\n/.test(await o.hub()));

  /* 7. ⌘K goes to Settings */
  await o.go('work'); await page.keyboard.press('Meta+k'); await w();
  await page.locator('[value="view:settings"]').first().click(); await w(600);
  say('⌘K opens Settings', await page.locator('#view h1').textContent() === 'Settings');
  await page.locator('.sg-fold ui-collapsible-trigger button').first().click(); await w();
  say('a fold opens', await page.locator('.sg-fold ui-collapsible-panel').count() === 1);
  await end(o);
});

check('another editor: their value is kept, the person is told, and Undo takes back only what this page wrote', async () => {
  const o = await settings(), { page } = o;
  /* the hub changes between the read and the write: 2 becomes 20 while 3 is on its way */
  await page.evaluate(() => { window.__notionDelay = { 'notion-update-page': 1500 }; window.__notionHubLag = 0; });
  await o.edit(NUDGE); await o.field(NUDGE).fill('3'); await o.save(NUDGE); await o.w(200);
  await o.other('nudge_after_working_days: 2\n', 'nudge_after_working_days: 20\n');
  say('a value changed while the edit was on its way is kept whole', await o.until(async () => !!(await o.said(NUDGE)) && !/Saving/.test(await o.said(NUDGE))) && /nudge_after_working_days: 20\n/.test(await o.hub()), (await o.hub()).match(/nudge.*/)[0]);
  say('it says what Notion holds, with the typed 3 still in the form', /changed in Notion to 20 working days/.test(await o.said(NUDGE)) && await o.field(NUDGE).inputValue() === '3', await o.said(NUDGE));
  say('nothing to undo: no toast, and ⌘K says so', !(await o.toasts()).length);
  await page.screenshot({ path: `${SHOTS}changed-elsewhere.png` });
  await o.save(NUDGE);
  say('saving again replaces it, knowingly', await o.toast(/^Nudge after saved/) && /nudge_after_working_days: 3\n/.test(await o.hub()));
  await page.locator('ui-toast button', { hasText: 'Undo' }).click();
  say('Undo puts back what was replaced, the other editor’s 20', await o.toast(/^Undone/) && /nudge_after_working_days: 20\n/.test(await o.hub()));
  /* the page shows 20, the hub now holds 7 */
  await o.other('nudge_after_working_days: 20\n', 'nudge_after_working_days: 7\n');
  let from = await o.mark();
  await o.edit(NUDGE); await o.field(NUDGE).fill('4'); await o.save(NUDGE); await o.until(async () => /changed in Notion/.test(await o.said(NUDGE)));
  say('a value changed since the page read it is not written over', /nudge_after_working_days: 7\n/.test(await o.hub()) && !(await o.writes(from)).length);
  await page.locator(`[data-do=setcancel][data-arg="${NUDGE}"]`).click(); await o.w();
  say('Cancel shows the hub’s value', /7 working days/.test(await o.row(NUDGE).textContent()));
  /* Undo looks first: somebody changed the value after this page saved it */
  await o.edit(NUDGE); await o.field(NUDGE).fill('4'); await o.save(NUDGE); await o.toast(/^Nudge after saved/);
  await o.other('nudge_after_working_days: 4\n', 'nudge_after_working_days: 9\n'); from = await o.mark();
  await page.locator('ui-toast button', { hasText: 'Undo' }).click();
  say('Undo leaves a value somebody changed since', await o.toast(/^Not undone\. Nudge after changed in Notion to 9 working days/) && /nudge_after_working_days: 9\n/.test(await o.hub()) && !(await o.writes(from)).length, JSON.stringify(await o.toasts()));
  await o.edit('opt:draft_tone'); await o.field('opt:draft_tone').fill('plain'); await o.save('opt:draft_tone'); await o.toast(/^Tone of drafts saved/);
  say('the next message is a plain success again, one on screen', JSON.stringify(await o.toasts()) === '["Tone of drafts saved. The next run uses it.Undo"]', JSON.stringify(await o.toasts()));
  /* the same rule, added by both */
  const rule = 'Invoices from the invented vendor are Admin.';
  await o.edit('rule:new'); await o.field('rule:new').fill(rule);
  await o.other(`    - "${RULE}"\n`, `    - "${RULE}"\n    - "${rule}"\n`); from = await o.mark();
  await o.save('rule:new'); await o.toast(/^Rule added/);
  say('a rule the hub holds already is not written, and has no Undo', !(await o.writes(from)).length && !(await page.locator('ui-toast button', { hasText: 'Undo' }).count()), JSON.stringify(await o.toasts()));
  await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('Meta+z'); await o.w(8e3);
  say('⌘Z leaves the other editor’s rule', (await o.hub()).includes(rule));
  /* a rule changed there while it is being changed here */
  await o.edit(`rule:${RULE}`); await o.field(`rule:${RULE}`).fill('Mine.'); await o.other(`"${RULE}"`, '"Theirs."'); await o.save(`rule:${RULE}`);
  say('a rule changed in Notion meanwhile: theirs shows, and mine is kept in the form', await o.until(async () => /changed or removed in Notion/.test(await o.said(`rule:${RULE}`))) && await o.field(`rule:${RULE}`).inputValue() === 'Mine.' && /Theirs\./.test(await page.locator('.sg-list').textContent()), await o.said(`rule:${RULE}`));
  await end(o);
});

check('the block stays whole: an empty value gets its space, and an edit that cannot be made safely is not sent', async () => {
  const o = await settings(DESK, (page) => page.evaluate(() => { window.__notionHubLag = 0; window.__notionHub.md = window.__notionHub.md.replace(/draft_tone: "[^"]*" #/, 'draft_tone:          #'); })), { page } = o;
  say('an empty tone says Not set', /Not set/.test(await o.row('opt:draft_tone').textContent()));
  await o.edit('opt:draft_tone'); await o.field('opt:draft_tone').fill('short'); await page.keyboard.press('Enter');
  say('an empty value is filled and the block still reads', await o.toast(/^Tone of drafts saved/) && /draft_tone: "short" +# Optional/.test(await o.hub()), (await o.hub()).match(/.*draft_tone.*/)[0]);
  await page.locator('ui-toast button', { hasText: 'Undo' }).click();
  say('and Undo empties it again', await o.toast(/^Undone/) && /draft_tone: +# Optional/.test(await o.hub()) && /Not set/.test(await o.row('opt:draft_tone').textContent()));
  await end(o);
});

check('the keyboard: a button does its own job, Enter saves from a one-line field, and focus goes back to Change', async () => {
  const o = await settings(), { page } = o;
  await page.evaluate(() => { window.__notionHubLag = 0; });
  let from = await o.mark();
  await o.edit('opt:draft_tone'); await page.keyboard.type('x'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  say('Tab reaches Cancel', await o.focus() === 'setcancel:opt:draft_tone');
  await page.keyboard.press('Enter'); await o.w(5e3);
  say('Enter on Cancel puts the form away and saves nothing', !(await page.locator('[data-form]').count()) && !(await o.writes(from)).length);
  say('the focus is back on Change', await o.focus() === 'setedit:opt:draft_tone', await o.focus());
  await page.keyboard.press('Enter'); await o.w();
  say('Enter on Change opens the form, its field in focus', await o.focus() === 'opt:draft_tone/value');
  await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type('warm'); await page.keyboard.press('Enter'); await o.w(100);
  say('Enter in the field saves, the focus on Change while it does', /Saving/.test(await o.said('opt:draft_tone')) && await o.focus() === 'setedit:opt:draft_tone', await o.focus());
  await o.toast(/^Tone of drafts saved/);
  say('and after it', await o.focus() === 'setedit:opt:draft_tone', await o.focus());
  /* a rule: Enter is a new line; Save and Remove by keyboard */
  await o.edit('rule:new'); await page.keyboard.type('One'); await page.keyboard.press('Enter'); await page.keyboard.type('rule.'); await o.w(1e3);
  say('Enter in a rule’s words makes a new line', await o.field('rule:new').inputValue() === 'One\nrule.');
  await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await o.w(100);
  say('Enter on Save saves the rule, the focus on Add a rule', await o.focus() === 'setedit:rule:new' && await o.toast(/^Rule added/) && (await o.hub()).includes('"One rule."'), await o.focus());
  await o.edit('rule:One rule.'); for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
  say('Tab reaches Remove', await o.focus() === 'setremove:rule:One rule.');
  await page.keyboard.press('Enter'); await o.w(100);
  say('Enter on Remove removes the rule, the focus on Add a rule', await o.focus() === 'setedit:rule:new' && await o.toast(/^Rule removed/) && !(await o.hub()).includes('One rule.'), await o.focus());
  await o.edit(`rule:${RULE}`); await page.keyboard.press('Escape'); await o.w();
  say('Escape puts a rule’s form away, the focus on its Change', await o.focus() === `setedit:rule:${RULE}`, await o.focus());
  /* a switch keeps the focus through its save */
  await page.locator('[data-set-switch="sources.github.enabled"]').focus(); await page.keyboard.press('Space'); await o.toast(/^GitHub turned on/);
  say('a switch keeps the focus through its save', await o.focus() === 'sources.github.enabled', await o.focus());
  await end(o);
});

for (const [name, opts] of [['desktop', DESK], ['phone', PHONE]]) check(`${name}: what is being typed stays through a save, a read and a redraw`, async () => {
  const o = await settings(opts), { page } = o, caret = () => page.evaluate(() => document.activeElement.selectionStart);
  await page.locator('[data-set-switch="sources.github.enabled"]').click(); await o.w(100);
  await o.edit('rule:new'); await page.keyboard.type('Asks from the made-up desk'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
  const at = await caret(), el = await o.field('rule:new').elementHandle();
  await o.toast(/^GitHub turned on/);
  say('another save finishing leaves the words, the focus and the caret', await o.field('rule:new').inputValue() === 'Asks from the made-up desk' && await o.focus() === 'rule:new/value' && await caret() === at && await el.evaluate((x) => x.isConnected), `${await o.focus()} ${await caret()}`);
  /* a slow read of the hub, with a change in it, while a tone is typed */
  await o.go('work');
  await page.evaluate(() => { window.__notionDelay = { fetch: 4e3 }; window.__notionHubLag = 0; });
  await o.other('nudge_after_working_days: 2\n', 'nudge_after_working_days: 6\n');
  await o.go('settings');
  say('the words are still there on coming back', await o.field('rule:new').inputValue() === 'Asks from the made-up desk');
  await o.edit('opt:draft_tone'); await o.field('opt:draft_tone').fill('dry but kind'); await o.until(async () => /6 working days/.test(await o.row(NUDGE).textContent()), 10e3);
  say('a slow read takes in the hub’s news around the form, and leaves it', /6 working days/.test(await o.row(NUDGE).textContent()) && await o.field('opt:draft_tone').inputValue() === 'dry but kind' && await o.focus() === 'opt:draft_tone/value' && await o.field('rule:new').inputValue() === 'Asks from the made-up desk', await o.focus());
  /* a time half typed, while a switch saves */
  if (!opts.isMobile) {
    await o.edit('hours'); await o.field('hours', 'start').focus(); await page.keyboard.type('07');
    await page.locator('[data-set-switch="sources.github.enabled"]').evaluate((x) => x.click()); await o.toast(/^GitHub turned off/);
    await page.keyboard.type('30');
    say('a time goes on being typed where it was', await o.field('hours', 'start').inputValue() === '07:30' && await o.focus() === 'hours/start', await o.field('hours', 'start').inputValue());
    await page.locator('[data-do=setcancel][data-arg=hours]').click(); await o.w(); await o.field('opt:draft_tone').focus();
  }
  /* a redraw of the whole page */
  await page.evaluate(() => { window.__notionDelay = {}; }); await page.emulateMedia({ colorScheme: 'dark' }); await o.w();
  await page.setViewportSize(opts.isMobile ? { width: 700, height: 844 } : { width: 600, height: 900 }); await o.w(800); await page.setViewportSize(opts.viewport); await o.w(800);
  say('a redraw at another width leaves it', await o.field('opt:draft_tone').inputValue() === 'dry but kind' && await o.focus() === 'opt:draft_tone/value', await o.focus());
  /* a rule is known by its words: one before it goes while it is edited */
  await o.other(`    - "${RULE}"\n`, '    - "First."\n    - "Second."\n'); await o.go('work'); await o.go('settings'); await o.w(1e3);
  await o.edit('rule:Second.'); await o.field('rule:Second.').fill('Second, changed.');
  await o.other('    - "First."\n', ''); await page.locator('[data-set-switch="options.log_own_work"]').click(); await o.toast(/^Log your own work turned off/);
  say('a rule removed before it leaves the form on the same rule', await o.field('rule:Second.').inputValue() === 'Second, changed.');
  await o.save('rule:Second.');
  say('and it is that rule that changes', await o.toast(/^Rule changed/) && /own_rules:[^\n]*\n\s+- "Second, changed\."\n\n/.test(await o.hub()), (await o.hub()).match(/own_rules[\s\S]{0,160}/)[0]);
  await end(o);
});

check('the working hours move Plan ahead, and everything scheduled stays in sight', async () => {
  const o = await settings(), { page } = o;
  await page.evaluate(() => { window.__notionHubLag = 0; });
  const hours = async (start, stop) => { if (await page.locator('#view h1').textContent() !== 'Settings') await o.go('settings'); await o.edit('hours'); await o.field('hours', 'start').fill(start); await o.field('hours', 'end').fill(stop); await page.keyboard.press('Enter'); await o.until(async () => (await o.hub()).includes(`"${start}-${stop}"`)); await o.w(1e3); say('the toast names the hours', await o.toast(/^Working hours saved\. The next run uses them\./)); await o.go('calendar'); };
  const grid = () => page.evaluate(() => {
    const box = document.querySelector('.cal .col').getBoundingClientRect(), blks = [...document.querySelectorAll('.cal .col .blk')].map((b) => { const r = b.getBoundingClientRect(); return { kind: b.dataset.kind, suggested: b.hasAttribute('data-suggested'), top: r.top - box.top, over: r.top < box.top - 1 || r.bottom > box.bottom + 1 }; });
    const marks = [...document.querySelectorAll('.cal .hours span')].map((x) => parseInt(x.textContent, 10));
    return { n: blks.length, meetings: blks.filter((b) => b.kind !== 'todo').length, over: blks.filter((b) => b.over).length, first: marks[0], last: marks.at(-1), early: blks.filter((b) => b.suggested && b.top / (box.height / (marks.at(-1) - marks[0])) + marks[0] < 13).length };
  });
  await hours('07:00', '16:00');
  say('Plan ahead starts an hour before the new working day', (await grid()).first === 6, JSON.stringify(await grid()));
  await hours('13:00', '18:00');
  const g = await grid();
  say('a day that starts at 13:00 still shows the morning’s meetings', g.meetings > 0 && !g.over && g.first <= 10, JSON.stringify(g));
  say('and suggests times in the working hours only', g.early === 0 && (await page.locator('.dayload').first().getAttribute('title')).includes('13:00–18:00'), JSON.stringify(g));
  await page.screenshot({ path: `${SHOTS}plan-ahead-13.png` });
  await end(o);
});

check('Settings written another way still show, and one part that cannot be read takes nothing else with it', async () => {
  const o = await settings(DESK, (page) => page.evaluate(() => {
    window.__notionHubLag = 0;
    const put = (a, b) => { if (!window.__notionHub.md.includes(a)) throw new Error(a); window.__notionHub.md = window.__notionHub.md.replace(a, () => b); };
    put('team_keys: ["PUP"]  ', 'team_keys: PUP      '); put('repos: ["example/kit"]', 'repos: example/kit'); put('key_people: ["Mo Varga", "Juno Brandt"]', 'key_people: Mo Varga');
    put('skipped: []', 'skipped: 10-3'); put('working_hours: "09:00-18:00"', 'working_hours: mornings     '); put('log_own_work: true', 'log_own_work: mostly'); put('  work_gmail:\n    enabled: false ', '  work_gmail: later # ');
    put('    - "Asks in #faq-crew start as Maybe unless they name Robin."\n', '    - Invoices: always Admin\n    - 7\n');
  })), { page } = o;
  say('the view shows', await page.locator('.sg-r').count() > 10 && !(await page.locator('[data-reading]').count()));
  const row = async (id) => (await o.row(id).textContent({ timeout: 500 }).catch(() => '')).replace(/\s+/g, ' ');
  say('a text where a list is expected is shown as that text', /PUP/.test(await row('src-linear')) && /robin-example, example\/kit/.test(await row('src-github')), await row('src-linear'));
  say('so are hours, a switch and a source written as words', /mornings/.test(await row('hours')) && /mostly/.test(await row('opt:log_own_work')) && /later/.test(await row('src-work_gmail')));
  say('rules written without quotes show', /Invoices: always Admin/.test(await page.locator('.sg-list').textContent({ timeout: 500 }).catch(() => '')));
  for (const id of ['people', 'setup']) { await page.locator(`[data-set-fold="${id}"] ui-collapsible-trigger button`).click({ timeout: 1000 }).catch(() => {}); await o.w(); }
  say('and the folded parts', /Mo Varga/.test(await page.locator('[data-set-fold=people]').textContent()) && /10-3/.test(await page.locator('[data-set-fold=setup]').textContent()));
  await o.edit('rule:new'); await o.field('rule:new').fill('A new one.'); await o.save('rule:new');
  say('a rule is added beside them', await o.toast(/^Rule added/) && /- Invoices: always Admin\n\s+- 7\n\s+- "A new one\."\n/.test(await o.hub()));
  await end(o);
});

check('a read that fails: the last good Settings are shown as such, unchangeable, until a read works', async () => {
  const o = await settings(), { page } = o, good = await o.hub(), link = page.locator('.vh a', { hasText: 'Open in Notion' });
  await page.evaluate(() => { window.__notionHubLag = 0; });
  await o.edit('opt:draft_tone'); await o.field('opt:draft_tone').fill('kept'); await o.go('work');
  await page.evaluate(() => { window.__notionHub.md = window.__notionHub.md.replace('working_hours: "09:00-18:00"', 'working_hours: "09:00-18:00'); });
  await page.clock.runFor(10 * 60e3); await o.go('settings'); await o.w(1e3);
  const notice = await page.locator('.sg-wait').textContent({ timeout: 500 }).catch(() => '');
  say('it says what is shown was last read, when, and why', /could not be read/.test(notice) && /last read at 09:4\d/.test(notice), notice);
  say('the values are still there, and none can be changed', /09:00 to 18:00/.test(await o.row('hours').textContent()) && !(await page.locator('[data-set-switch]:not([disabled])').count()) && await page.locator('[data-do=setedit]:not([aria-disabled])').count() === 0);
  const from = await o.mark(); await page.locator('[data-do=setsave]').click().catch(() => {}); await o.w(1e3);
  say('an open form keeps its words and is not sent', await o.field('opt:draft_tone').inputValue() === 'kept' && !(await o.writes(from)).length);
  say('Open in Notion and Try again are there', await link.count() === 1 && await page.locator('[data-do=setread]').count() === 1);
  await page.screenshot({ path: `${SHOTS}last-read.png` });
  await page.evaluate((md) => { window.__notionHub.md = md; }, good); await page.locator('[data-do=setread]').click(); await o.w(1e3);
  say('Try again brings them back, the words still in the form', !(await page.locator('.sg-wait').count()) && await page.locator('[data-set-switch="sources.github.enabled"]:not([disabled])').count() === 1 && await o.field('opt:draft_tone').inputValue() === 'kept');
  await end(o);
  /* the first read */
  const p = await settings(PHONE, (page) => page.evaluate(() => { window.__notionHubLag = 0; window.__notionHub.md = window.__notionHub.md.replace('working_hours: "09:00-18:00"', 'working_hours: "09:00-18:00'); }));
  say('a first read that fails says why, with Try again and Open in Notion', /could not be read/.test(await p.page.locator('.sg-wait').textContent()) && await p.page.locator('[data-do=setread]').count() === 1 && await p.page.locator('.vh a[href]', { hasText: 'Open in Notion' }).count() === 1 && !(await p.page.locator('[data-reading]').count()));
  await end(p);
});

check('a save that fails after the person has left Settings is said where they are, their words kept', async () => {
  const o = await settings(), { page } = o;
  await page.evaluate(() => { window.__notionDelay = { 'notion-update-page': 2e3 }; window.__notionFail = { tool: 'notion-update-page', code: 'upstream_error' }; });
  await o.edit('opt:draft_tone'); await o.field('opt:draft_tone').fill('calm'); await o.save('opt:draft_tone'); await o.go('work');
  say('a toast names it', await o.toast(/^Tone of drafts: not saved\./), JSON.stringify(await o.toasts()));
  await page.locator('ui-toast button', { hasText: 'Open Settings' }).click(); await o.w(600);
  say('Open Settings shows why, the words in the form', /Could not reach Notion/.test(await o.said('opt:draft_tone')) && await o.field('opt:draft_tone').inputValue() === 'calm');
  await end(o);
});

for (const width of [320, 360, 390, 430]) check(`phone, ${width} px: the last row comes clear of the tabs, folded and open`, async () => {
  const o = await settings({ ...PHONE, viewport: { width, height: 844 } }), { page } = o;
  /** Scrolled to the end, whether the last thing in the view ends above the tabs, and a press on it reaches it. */
  const clear = async (last) => { await page.locator('.your-settings').evaluate((el) => { el.scrollTop = el.scrollHeight; }); await o.w(); return page.evaluate((last) => { const el = [...document.querySelectorAll(last)].at(-1), r = el.getBoundingClientRect(), tabs = document.querySelector('.tray .views').getBoundingClientRect(); return r.bottom <= tabs.top && el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }, last); };
  const fold = '[data-set-fold=setup] ui-collapsible-trigger button';
  say(`${width} px: Schedule and version can be pressed`, await clear(fold));
  await page.locator(fold).evaluate((b) => b.click()); await o.w();
  say(`${width} px: and, open, read to its last row`, await clear('[data-set-fold=setup] .sg-r'));
  if (width === 390) await page.screenshot({ path: `${SHOTS}phone-end.png` });
  await end(o);
});

check('an area’s folder is the one the rest of the page draws, its team’s where teams are brought', async () => {
  for (const query of ['?teams', '']) {
    const o = await settings(DESK, null, query), { page } = o;
    await page.locator('[data-set-fold=areas] ui-collapsible-trigger button').click(); await o.w();
    const here = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-set-fold=areas] li')].map((li) => [li.querySelector('.sg-kn').textContent.trim(), li.querySelector('.area-m').innerHTML])));
    await o.go('work'); await page.locator('.pill, [data-do=group]', { hasText: 'Area' }).first().click(); await o.w();
    const there = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.bands .band')].map((b) => [b.querySelector('.bh-n')?.textContent.trim(), b.querySelector('.area-m')?.innerHTML]).filter(([, f]) => f)));
    const both = Object.keys(there).filter((a) => here[a]), differ = both.filter((a) => here[a] !== there[a]);
    say(`${query || 'no teams'}: the same folder as in Work`, both.length > 3 && !differ.length, `${both.length} areas, different: ${differ.join(', ')}`);
    await end(o);
  }
});

check('one Undo: the toast and ⌘K take back the same latest change, a to-do’s or a setting’s', async () => {
  const o = await settings(), { page, w } = o;
  await page.evaluate(() => { window.__notionHubLag = 0; });
  const first = async () => { await page.locator('.bands .row button.st').first().click(); await w(); };
  const undo = async () => { await page.keyboard.press('Meta+k'); await w(); const item = page.locator('ui-command-item[value="undo:"]'), off = await item.getAttribute('disabled') != null; if (!off) await item.click(); else await page.keyboard.press('Escape'); await w(); return !off; };
  await o.edit('opt:draft_tone'); await o.field('opt:draft_tone').fill('dry'); await page.keyboard.press('Enter'); await o.toast(/^Tone of drafts saved/);
  say('⌘K offers the Undo the toast does', await undo() && await o.toast(/^Undone\. Tone of drafts is as before/) && (await o.hub()).includes('"short, direct, friendly"'), JSON.stringify(await o.toasts()));
  say('and then has nothing left', !(await undo()));
  /* a to-do, then a setting: the latest first */
  await o.go('work'); const open = await page.locator('.bands .row').count(); await first();
  say('a to-do is done', (await o.toasts()).some((t) => /Undo/.test(t)));
  await o.go('settings'); await o.edit(NUDGE); await o.field(NUDGE).fill('5'); await page.keyboard.press('Enter'); await o.toast(/^Nudge after saved/);
  say('one Undo on screen: the latest change’s', (await o.toasts()).filter((t) => /Undo/.test(t)).length === 1, JSON.stringify(await o.toasts()));
  await undo(); await o.toast(/^Undone\. Nudge after is as before/);
  say('Undo takes back the setting first', /nudge_after_working_days: 2\n/.test(await o.hub()));
  await undo(); await o.go('work');
  say('then the to-do', await page.locator('.bands .row').count() === open, `${await page.locator('.bands .row').count()} of ${open}`);
  await end(o);
});

/* the look: dark and phone */
for (const [name, opts] of [['dark', { ...DESK, colorScheme: 'dark' }], ['phone', PHONE], ['phone-dark', { ...PHONE, colorScheme: 'dark' }]]) check(`the look: ${name}`, async () => {
  const o = await open(opts);
  if (opts.isMobile) { await o.page.locator('.tray-search').click(); await pass(o.page, 400); await o.page.locator('[value="view:settings"]').first().click(); }
  else await o.page.locator('.nav-i[data-arg=settings]').click();
  await pass(o.page, 800);
  say(`${name}: Settings shows`, await o.page.locator('.sg-r').count() > 10);
  await o.page.screenshot({ path: `${SHOTS}${name}.png` });
  say(`${name}: nothing logged an error`, !o.errs.length, o.errs.join(' | '));
  await o.ctx.close();
});
await run();
const logged = errors();
console.log(logged.length ? `ERRORS\n${[...new Set(logged)].join('\n')}` : 'no errors logged');
await browser.close();
process.exit(fails() || logged.length ? 1 : 0);
