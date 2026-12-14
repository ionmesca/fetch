// PICTURES OF WHAT IS READY. Every kind of prepared card and every state of a message's card (at rest, copied, edited,
// empty (with Restore), changed elsewhere, saving a draft, saved, each way a draft can fail, a draft that changed
// before it saved, an edit a newer draft displaced, Checking Notion… while a rich-text edit elsewhere is moments old), into shots/prepared/ (never committed),
// with a contact sheet, shots/prepared/index.html. Over the stand-in only: its Slack and Gmail keep and send nothing.
//   node build/page.mjs --stub && node checks/prepared-shots.mjs [--dark] [--phone]
import { writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
const dark = process.argv.includes('--dark'), phone = process.argv.includes('--phone');
const here = (p) => new URL(p, import.meta.url).pathname, tag = `${phone ? 'phone' : 'desktop'}-${dark ? 'dark' : 'light'}`, dir = here('../shots/prepared/');
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 940 }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', timezoneId: 'Europe/Berlin', locale: 'en-GB', ...(phone ? { hasTouch: true, isMobile: true } : {}) });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.stack || e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.clock.install({ time: new Date('2026-12-04T09:40:00+01:00') });
await page.goto(`file://${here('../dist/fetch-stand-in.html')}`);
await page.waitForSelector('.bands', { timeout: 15e3 });
const w = (ms = 400) => page.waitForTimeout(ms);
await w(900);
for (let i = 0; i < 9 && await page.locator('.bh-fold[aria-expanded="false"]').count(); i++) { await page.locator('.bh-fold[aria-expanded="false"]').first().click(); await w(150); }
const idOf = (title) => page.evaluate((t) => { const d = JSON.parse(document.getElementById('today-data').textContent); return [...d.items, ...(d.ended || [])].find((x) => x.title === t)?.id; }, title);
async function open(title) {
  const id = await idOf(title);
  if (!id) { errs.push(`no ${title}`); return; }
  if (await page.locator('#card [data-do="close"]').count()) { await page.locator('#card [data-do="close"]').click(); await w(phone ? 700 : 200); }
  await page.evaluate((i) => document.querySelector(`.bands [data-do="show"][data-id="${CSS.escape(i)}"]`)?.click(), id); await w(phone ? 800 : 400);
}
/** A change made to a draft's Prepared row behind the page's back, then the page's read of it once Notion's lists show it. */
async function rowSet(title, props) {
  const id = await idOf(title);
  await page.evaluate(([i, p]) => { const P = Object.values(window.__notionRows)[1], todo = Object.values(window.__notionRows)[0].find((r) => r.url.replace(/-/g, '').includes(i.replace(/-/g, ''))); const r = P.find((x) => x.State === 'Ready' && JSON.parse(x['To-do'] || '[]')[0] === todo?.url); if (r) Object.assign(r, p); }, [id, props]);
  for (let round = 0; round < 2; round++) {
    const n = await page.evaluate(() => window.__adopts || 0);
    await page.clock.fastForward(21e3); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    for (let i = 0; i < 40 && (await page.evaluate(() => window.__adopts || 0)) === n; i++) { await page.clock.fastForward(1000); await w(60); }
  }
}
const blur = async () => { await page.mouse.move(310, 1); await page.evaluate(() => document.activeElement?.blur()); await w(150); };
const shots = [];
async function shot(name, { keepFocus = false } = {}) {
  if (!keepFocus) await blur();
  const card = page.locator('#card .prep[data-ready]').first();
  if (!(await card.count())) { errs.push(`${name}: no card`); return; }
  const file = `${name}-${tag}.png`;
  await card.screenshot({ path: `${dir}${file}` });
  shots.push(file); console.log('shot', name);
}
const ta = () => page.locator('#card .draft-t').first();
/** Into the words, the caret at their end. */
const toEnd = async () => { await ta().click(); await ta().evaluate((el) => el.setSelectionRange(el.value.length, el.value.length)); };
const press = (verb) => page.locator(`#card .prep [data-do="${verb}"]`).first().click();
const fail = (f) => page.evaluate((x) => { window.__sendFail = x; }, f);
const settle = async (ms = 1500) => { for (let i = 0; i < ms / 100; i++) { await page.clock.fastForward(100); await w(20); } };

const JUNO = 'Answer Juno about the chart colours', VENUE = 'Book the table for the birthday dinner', SAM = 'Nudge Sam about the hiring brief', LEA = 'Reply to Lea on the onboarding copy';
// the kinds, at rest
await open(JUNO); await shot('01-reply-slack-thread');
await open(LEA); await shot('02-reply-copy-only-long');
await open(SAM); await shot('03-nudge-copy-only');
await open(VENUE); await shot('04-email-gmail-outside');
await open('Audit the spacing tokens'); await shot('05-brief');
await open('Prep the roadmap check-in'); await shot('06-prep-meeting');
await open('Decide the empty state wording'); await shot('07-decision');
await rowSet(SAM, { 'Send to': JSON.stringify({ via: 'slack', conversation: 'DEXAMPLE02', kind: 'dm', mode: 'post', outside: false, name: 'Sam Ito' }) });
await open(SAM); await shot('08-nudge-slack-dm');
await rowSet(VENUE, { 'Send to': JSON.stringify({ via: 'gmail', mode: 'reply', to: ['bookings@example.com'], cc: ['robin@example.org'], subject: 'Table for six on Saturday', message: 'msg0example1', thread: 'thr0example1', outside: true }) });
await open(VENUE); await shot('09-email-gmail-reply-cc');
await rowSet(VENUE, { 'Send to': JSON.stringify({ via: 'outlook', to: ['bookings@example.com'], subject: 'Table for six on Saturday', outside: true }) });
await open(VENUE); await shot('10-email-outlook-copy-only');
await rowSet(VENUE, { 'Send to': JSON.stringify({ via: 'gmail', mode: 'new', to: ['bookings@example.com'], subject: 'Table for six on Saturday', outside: true }) });
// a message's states
await open(JUNO);
await page.locator('#card .prep [data-menu], #card .prep-more button').first().click(); await w(300);
if (!phone) { const file = `11-menu-open-${tag}.png`; await page.screenshot({ path: `${dir}${file}`, clip: await page.locator('#card .prep[data-ready]').boundingBox().then((b) => ({ x: b.x, y: b.y, width: b.width, height: b.height + 90 })) }); shots.push(file); }
await page.keyboard.press('Escape'); await w(200);
await page.locator('#card .prep-more button').first().click(); await w(200); await page.locator('ui-menu-item[value="copyAgain"]').click(); await w(400);
await shot('12-copied-mark-sent');
await toEnd(); await page.keyboard.type(' Thanks!'); await w(100);
await shot('13-editing', { keepFocus: true });
await settle(1200); await shot('14-editing-saved', { keepFocus: true });
await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.press('Backspace'); await w(100);
await shot('15-empty', { keepFocus: true });
await page.keyboard.press('ControlOrMeta+Z'); await settle(1500); await blur(); await settle(1500);
// changed elsewhere: the agent rewrote the draft while the person had it open
await rowSet(JUNO, { Text: 'Let’s try teal, Juno. Could we check both themes today?' });
await open(JUNO);
await page.evaluate(() => { const r = Object.values(window.__notionRows)[1].find((x) => /teal/.test(x.Text || '')); r.Text = 'Teal it is. Could you check both themes before noon?'; });
await page.clock.fastForward(21e3); await w(100);
await toEnd(); await page.keyboard.type(' Thanks!'); await blur(); await settle(2500);
await shot('16-changed-elsewhere');
await press('useLatest'); await w(300);
// Save draft and what it comes to
await page.evaluate(() => { window.__notionDelay = { slack_send_message_draft: 4000 }; });
await press('draft'); await settle(400); await shot('17-saving-draft');
await settle(4500); await page.evaluate(() => { window.__notionDelay = null; }); await w(300);
await shot('18-draft-saved');
await open(VENUE); await press('draft'); await settle(800); await shot('19-gmail-draft-saved-open');
for (const [n, f] of [['20-error-consent', { code: 'approval_required' }], ['21-error-policy', { code: 'blocked_by_policy' }], ['22-error-disconnected', { code: 'needs_reauth' }], ['23-error-refused', { error: true }], ['24-error-unsure', { code: 'timeout' }]]) {
  await open(SAM); // another to-do clears nothing; the venue's draft keeps what it came to, so make it new: copy changes nothing
  await rowSet(VENUE, { Text: `Hi,\n\nCould we move our table for six on Saturday to 19:30? (${n})\n\nThanks,\nRobin` });
  await open(VENUE);
  if (f.code === 'timeout') await page.evaluate(() => { window.__notionDelay = { create_draft: 25e3 }; }); else await fail(f);
  await press('draft'); await settle(f.code === 'timeout' ? 21e3 : 800); await page.evaluate(() => { window.__notionDelay = null; });
  await shot(n);
}
// an edit Notion did not take
await open(JUNO);
await page.evaluate(() => { window.__notionFail = { tool: 'notion-update-page' }; });
await toEnd(); await page.keyboard.type(' See you at noon.'); await blur(); await settle(2500);
await shot('25-edit-not-saved');
// an emptied draft, with Restore for the words before
await open(SAM); await toEnd(); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.press('Backspace'); await blur(); await settle(1500);
await shot('26-empty-restore');
await page.locator('#card .prep-say [data-do="restore"]').click(); await settle(1500);
// Save draft pressed seconds after Notion's words changed, before its lists show it: nothing saved
await rowSet(VENUE, { Text: 'Hi,\n\nCould we move our table for six on Saturday to 19:30?\n\nThanks,\nRobin' }); await open(VENUE);
await page.evaluate(() => { const P = Object.values(window.__notionRows)[1], r = P.find((x) => x.State === 'Ready' && /table for six/.test(x.Text || '')); if (r) r.Text = 'Hi,\n\nThe agent rewrote this a moment ago.\n\nThanks,\nRobin'; });
await settle(2000); await press('draft'); await settle(1500);
await shot('27-draft-changed-nothing-saved');
// copied, then Save draft from ••• refused by policy: the line is not hidden by the copy
await rowSet(VENUE, { Text: 'Hi,\n\nCould we move our table for six on Saturday to 20:00?\n\nThanks,\nRobin' }); await open(VENUE);
await page.locator('#card .prep-more button').first().click(); await w(200); await page.locator('ui-menu-item[value="copyAgain"]').click(); await w(300);
await fail({ code: 'blocked_by_policy' });
await page.locator('#card .prep-more button').first().click(); await w(200); await page.locator('ui-menu-item[value="draft"]').click(); await settle(1000);
await shot('28-copied-then-policy');
// Juno's edit did not save (25); a newer draft for the same to-do replaces it
await page.evaluate(() => { window.__notionLag = 1000; });
const juno = await idOf(JUNO);
await page.evaluate((i) => { const P = Object.values(window.__notionRows)[1], todo = Object.values(window.__notionRows)[0].find((r) => r.url.replace(/-/g, '').includes(i.replace(/-/g, ''))); const old = P.find((x) => x.State === 'Ready' && JSON.parse(x['To-do'] || '[]')[0] === todo?.url); old.State = 'Expired'; P.push({ ...old, url: `https://www.notion.so/${'ef'.repeat(16)}`, State: 'Ready', Text: 'Option two it is, Juno. Mo’s teal fixed the dark theme; could you send the contrast numbers before the build?' }); }, juno);
await rowSet(JUNO, {}); await open(JUNO);
await shot('29-replaced-copy-my-edit');
// made rich text elsewhere a moment ago (bold, its plain words changed too): Notion's fetch gives formatting, not
// words for sure, so an edit writes nothing and checks again once Notion's lists have caught up: changed elsewhere
const lea = await idOf(LEA);
await open(LEA);
await page.evaluate((i) => { const P = Object.values(window.__notionRows)[1], todo = Object.values(window.__notionRows)[0].find((r) => r.url.replace(/-/g, '').includes(i.replace(/-/g, ''))); const r = P.find((x) => x.State === 'Ready' && JSON.parse(x['To-do'] || '[]')[0] === todo?.url); r.Text = `${r.Text} Shipping Friday.`; Object.defineProperty(r, '__md', { value: { Text: `**${r.Text}**` }, enumerable: false, writable: true, configurable: true }); }, lea);
await toEnd(); await page.keyboard.type(' Thanks!'); await blur(); await settle(2500);
await shot('30-edit-checking-notion');
await settle(100e3);
await shot('32-checked-changed-elsewhere');
// the declaration no longer lists Gmail's draft tool when Save draft is pressed: nothing saved, and Save draft goes
await rowSet(VENUE, { Text: 'Hi,\n\nCould we move our table for six on Saturday to 20:30?\n\nThanks,\nRobin' }); await open(VENUE);
await page.evaluate(() => { window.__declared = { Notion: ['query-data-sources', 'notion-update-page', 'notion-create-pages', 'fetch'], Slack: ['slack_send_message_draft'], Gmail: ['send_message'] }; });
await press('draft'); await settle(1000);
await shot('31-draft-account-changed');
await page.evaluate(() => { window.__declared = null; });

const all = readdirSync(dir).filter((f) => f.endsWith('.png')).sort();
const sets = ['desktop-light', 'desktop-dark', 'phone-light', 'phone-dark'];
const names = [...new Set(all.map((f) => f.replace(/-(desktop|phone)-(light|dark)\.png$/, '')))];
writeFileSync(`${dir}index.html`, `<!doctype html><meta charset="utf-8"><title>Prepared cards</title><body style="margin:0;padding:24px;background:#8892a0;font:13px system-ui;color:#fff"><h1 style="font-size:18px">Prepared cards: every kind and state (stand-in)</h1><table style="border-spacing:16px">${`<tr><th></th>${sets.map((s) => `<th style="text-align:start">${s}</th>`).join('')}</tr>`}${names.map((n) => `<tr><td style="vertical-align:top;white-space:nowrap">${n}</td>${sets.map((s) => (all.includes(`${n}-${s}.png`) ? `<td style="vertical-align:top"><img src="${n}-${s}.png" style="width:${s.startsWith('phone') ? 340 : 460}px;display:block;border-radius:10px"></td>` : '<td></td>')).join('')}</tr>`).join('')}</table></body>`);
console.log(errs.length ? `errors:\n${errs.join('\n')}` : 'no errors logged');
await browser.close();
process.exit(errs.length ? 1 : 0);
