// PICTURES OF SENDING. Every state of a message's card that can send (at rest, its menu, the hold as it drains,
// checking, sending, slow, sent, Did it send? before and after its link is opened, review, each way nothing is sent,
// another page sending, Update Fetch) and the Sending group in Settings, into shots/send/ (never committed), with a
// contact sheet, shots/send/index.html. Over the stand-in only: it sends nothing (window.__sent keeps what would have).
//   node build/page.mjs --stub && node checks/send-shots.mjs [--dark] [--phone]
import { writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { pass } from './settle.mjs';
import { openStandIn, work } from './browser.mjs';
const dark = process.argv.includes('--dark'), phone = process.argv.includes('--phone');
const here = (p) => new URL(p, import.meta.url).pathname, tag = `${phone ? 'phone' : 'desktop'}-${dark ? 'dark' : 'light'}`, dir = here('../shots/send/');
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const errs = [], shots = [];
const JUNO = 'Answer Juno about the chart colours', VENUE = 'Book the table for the birthday dinner', SAM = 'Nudge Sam about the hiring brief';
const ME = 'u-stand-in';

/** A page with sending chosen (`mode`) on this device and in the database, and the send tools declared unless `send` is false. */
async function fresh({ mode = 'everyone', domains = ['example.org'], there, send = true } = {}) {
  const both = there === undefined ? { mode, domains } : there;
  const init = `${mode ? `localStorage.setItem('fetch-send:${ME}', ${JSON.stringify(JSON.stringify({ mode, domains }))});` : ''}
    window.__dbSeed = Object.assign(window.__dbSeed || {}, ${JSON.stringify(both ? { [`data/users/${ME}/send`]: both } : {})});`;
  const { ctx, page } = await openStandIn(browser, { query: send ? '?send' : '', width: phone ? 390 : 1440, dark, touch: phone, mobile: phone, dpr: 2, init, trackAdopts: true });
  page.on('pageerror', (e) => errs.push(e.stack || e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await pass(page, 1500);
  const w = (ms = 300) => pass(page, ms);
  const idOf = (t) => page.evaluate((x) => JSON.parse(document.getElementById('today-data').textContent).items.find((i) => i.title === x)?.id, t);
  const show = async (title) => {
    const id = await idOf(title);
    if (await page.locator('#card [data-do="close"]').count()) { await page.locator('#card [data-do="close"]').click(); await w(phone ? 700 : 300); }
    if (!(await page.locator(`.bands [data-do="show"][data-id="${id}"]`).count())) await work(page);
    await page.evaluate((i) => document.querySelector(`.bands [data-do="show"][data-id="${CSS.escape(i)}"]`)?.click(), id); await w(1500);
  };
  const prepOf = async (title) => { const id = await idOf(title); return page.evaluate((i) => { const todo = Object.values(window.__notionRows)[0].find((r) => r.url.replace(/-/g, '').includes(i.replace(/-/g, ''))); return Object.values(window.__notionRows)[1].find((r) => ['Ready', 'Sending'].includes(r.State) && JSON.parse(r['To-do'] || '[]')[0] === todo?.url)?.url; }, id); };
  const setPrep = (url, p) => page.evaluate(([u, v]) => Object.assign(Object.values(window.__notionRows)[1].find((r) => r.url === u), v), [url, p]);
  const reread = async () => { for (let i = 0; i < 2; i++) { await w(21e3); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await w(3000); } };
  const btn = (v) => page.locator(`#card [data-send="${v}"]`);
  return { ctx, page, w, show, prepOf, setPrep, reread, btn };
}
const blur = async (page) => { await page.mouse.move(310, 1); await page.evaluate(() => document.activeElement?.blur()); await pass(page, 100); };
async function shot(page, name, { keepFocus = false, sel = '#card .prep[data-ready]', below = 0 } = {}) {
  if (!keepFocus) await blur(page);
  const el = page.locator(sel).first();
  if (!(await el.count())) { errs.push(`${name}: nothing to picture`); return; }
  const file = `${name}-${tag}.png`;
  if (below) { const b = await el.boundingBox(); await page.screenshot({ path: `${dir}${file}`, clip: { x: b.x, y: b.y, width: b.width, height: b.height + below } }); }
  else await el.screenshot({ path: `${dir}${file}` });
  shots.push(file); console.log('shot', name);
}
const hold = (p) => p.w(5600);
/** The rail runs on the browser's own time and the page's clock is paused: put it where `ms` into the hold has it. */
const rail = (page, ms) => page.evaluate((ms) => document.querySelector('.send-ring[data-kind="drain"] circle:last-child').getAnimations().forEach((x) => { x.pause(); x.currentTime = ms; }), ms);

{ // Slack, inside: rest, menu, the hold as it drains, checking, sending, slow, sent
  const p = await fresh({ mode: 'inside' }), { page } = p;
  await p.show(JUNO); await shot(page, '01-rest-slack');
  await page.locator('#card .prep-more button').click(); await p.w(300);
  if (!phone) await shot(page, '02-menu', { keepFocus: true, below: 110 });
  await page.keyboard.press('Escape'); await p.w(600);
  await p.btn('send').click(); await p.w(100); await shot(page, '03-hold-5', { keepFocus: true });
  await p.w(2000); await rail(page, 2100); await shot(page, '04-hold-3', { keepFocus: true });
  await p.w(2000); await rail(page, 4100); await shot(page, '05-hold-1', { keepFocus: true });
  await page.evaluate(() => { window.__notionDelay = { fetch: 2500 }; });
  await p.w(1100); await shot(page, '06-checking');
  await page.evaluate(() => { window.__notionDelay = null; window.__sendFault = { late: 30e3 }; });
  await p.w(8000); await shot(page, '07-sending');
  await p.w(15e3); await shot(page, '08-sending-slow');
  await p.w(10e3); await shot(page, '09-sent');
  await p.ctx.close();
}
{ // Slack, everyone, and the page cannot tell who it reaches: Review with a line, then Send anyway
  const p = await fresh(), { page } = p;
  await page.evaluate(() => { window.__slackAnswer = () => 'Something else'; });
  await p.show(JUNO); await shot(page, '09-unconfirmed');
  await p.w(600); await p.btn('review').click(); await p.w(800); await shot(page, '09-unconfirmed-review');
  await p.ctx.close();
}
{ // Gmail, outside, everyone: Review, the review, Send outside held, Did it send? before and after its link
  const p = await fresh(), { page } = p;
  await p.show(VENUE); await shot(page, '10-review-rest-gmail');
  await p.w(600); await p.btn('review').click(); await p.w(300); await shot(page, '11-review');
  await p.w(600); await page.evaluate(() => { window.__sendFault = { landsThenFails: true }; });
  await p.btn('outside').click(); await p.w(2000); await rail(page, 2000); await shot(page, '12-hold-outside', { keepFocus: true });
  await hold(p); await p.w(1000); await shot(page, '13-unsure-check-first');
  const [tab] = await Promise.all([p.ctx.waitForEvent('page').catch(() => null), p.btn('look').click()]); await tab?.close().catch(() => {}); await p.w(300);
  await shot(page, '14-unsure-answer');
  await p.ctx.close();
}
{ // Did it send? with no link to give; nothing sent, per reason
  const p = await fresh({ mode: 'inside' }), { page } = p;
  await p.show(JUNO); await p.w(600);
  await page.evaluate(() => { window.__sendFault = { bare: true }; });
  await p.btn('send').click(); await hold(p); await p.w(1000); await shot(page, '15-unsure-no-link');
  await p.btn('no').click(); await p.w(1500);
  for (const [n, f] of [['16-said-consent', { code: 'approval_required' }], ['17-said-disconnected', { code: 'needs_reauth' }], ['18-said-policy', { code: 'blocked_by_policy' }]]) {
    const q = await fresh({ mode: 'inside' });
    await q.show(JUNO); await q.w(600);
    await q.page.evaluate((x) => { window.__sendFault = x; }, f);
    await q.btn('send').click(); await hold(q); await q.w(1200); await shot(q.page, n);
    await q.ctx.close();
  }
  await p.w(600); await p.btn('send').click(); await p.w(1000); await p.btn('undo').click(); await p.w(300); await shot(page, '19-said-undone');
  await p.w(600); await p.btn('send').click(); await p.w(1000);
  const prep = await p.prepOf(JUNO); await p.setPrep(prep, { Text: 'Teal it is, Juno.' });
  await hold(p); await p.w(1500); await shot(page, '20-said-changed');
  await p.ctx.close();
}
{ // still reading, another page sending, Update Fetch
  const p = await fresh({ mode: 'inside' }), { page } = p;
  await page.evaluate(() => { window.__notionDelay = { slack_list_user_channels: 60e3 }; });
  await p.show(JUNO); await shot(page, '21-wait-checking');
  await page.evaluate(() => { window.__notionDelay = null; });
  const prep = await p.prepOf(JUNO);
  await p.setPrep(prep, { State: 'Sending', 'date:Used at:start': new Date(await page.evaluate(() => Date.now())).toISOString(), 'date:Used at:is_datetime': 1 });
  await p.reread(); await p.show(SAM); await p.show(JUNO); await shot(page, '22-another-page-sending');
  await p.w(6 * 60e3); await p.show(SAM); await p.show(JUNO); await shot(page, '23-another-page-ask');
  await page.evaluate(([me, u]) => window.__dbDocs.set(`data/users/${me}/sent-${u.slice(-32)}`, { state: 'sent', url: null, via: 'slack', at: Date.now() }), [ME, prep.replace(/-/g, '')]);
  await p.w(40e3); await p.show(SAM); await p.show(JUNO); await shot(page, '24-update-fetch');
  await p.ctx.close();
}
{ // a Slack DM, and Gmail inside with Cc: every address in the header
  const p = await fresh({ mode: 'inside', domains: ['example.org', 'company.com'] }), { page } = p;
  await p.setPrep(await p.prepOf(SAM), { 'Send to': JSON.stringify({ via: 'slack', conversation: 'DEXAMPLE02', kind: 'dm', mode: 'post', outside: false, name: 'Sam Ito' }) });
  await p.setPrep(await p.prepOf(VENUE), { 'Send to': JSON.stringify({ via: 'gmail', mode: 'new', to: ['juno@company.com'], cc: ['robin@example.org', 'mo@example.org'], subject: 'Chart colours', outside: false }) });
  await p.reread();
  await p.show(SAM); await shot(page, '25-nudge-dm');
  await p.show(VENUE); await shot(page, '26-gmail-inside-cc');
  await p.setPrep(await p.prepOf(JUNO), { Text: 'Could @channel check the contrast before Monday?' }); await p.reread();
  await p.show(JUNO); await shot(page, '31-why-not-mention');
  await p.ctx.close();
}
{ // Settings > Drafts > Sending: with a send tool, and without one
  const pic = async (p, name) => { await p.page.keyboard.press(','); await p.w(1500); await p.page.locator('#settings [data-sending]').scrollIntoViewIfNeeded(); await shot(p.page, name, { sel: '#settings [data-sending]' }); };
  const a = await fresh({ mode: 'inside', domains: ['example.org', 'company.com'] }); await pic(a, '27-settings-sending'); await a.ctx.close();
  const c = await fresh({ mode: null, there: null, send: false }); await pic(c, '29-settings-no-tool');
  await c.page.keyboard.press('Escape'); await c.w(400);
  await c.show(JUNO); await shot(c.page, '30-no-tool-card'); await c.ctx.close();
}

const all = readdirSync(dir).filter((f) => f.endsWith('.png')).sort();
const sets = ['desktop-light', 'desktop-dark', 'phone-light', 'phone-dark'];
const names = [...new Set(all.map((f) => f.replace(/-(desktop|phone)-(light|dark)\.png$/, '')))];
writeFileSync(`${dir}index.html`, `<!doctype html><meta charset="utf-8"><title>Sending</title><body style="margin:0;padding:24px;background:#8892a0;font:13px system-ui;color:#fff"><h1 style="font-size:18px">Sending: every state of a card that can send (stand-in)</h1><table style="border-spacing:16px">${`<tr><th></th>${sets.map((s) => `<th style="text-align:start">${s}</th>`).join('')}</tr>`}${names.map((n) => `<tr><td style="vertical-align:top;white-space:nowrap">${n}</td>${sets.map((s) => (all.includes(`${n}-${s}.png`) ? `<td style="vertical-align:top"><img src="${n}-${s}.png" style="width:${s.startsWith('phone') ? 340 : 460}px;display:block;border-radius:10px"></td>` : '<td></td>')).join('')}</tr>`).join('')}</table></body>`);
console.log(errs.length ? `errors:\n${errs.join('\n')}` : 'no errors logged');
await browser.close();
process.exit(errs.length ? 1 : 0);
