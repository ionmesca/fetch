// SEND. The page sending a prepared message on the owner's press (docs/adr/0020-the-page-sends-on-the-owners-press.md),
// over the stand-in (host/stand-in.mjs), which sends nothing: what would have reached someone is kept in window.__sent,
// and every check here asserts on that, not only on the screen. The engine's own rules (the choice, the audience, one
// call, the lease, two tabs over one record) are checked in Node, in test/send-checks.mjs: two tabs need one stand-in,
// and each browser page here has its own.
//   node build/page.mjs --stub && node checks/send.mjs [--only=words] [--quiet]
import { chromium } from '@playwright/test';
import { cases, isQuiet } from './cases.mjs';
import { pass, until } from './settle.mjs';
import { here, openStandIn, work } from './browser.mjs';

const browser = await chromium.launch();
const { say, check, run, fails, oks, errors, listen } = cases({ quiet: isQuiet(), rerunBase: 'node checks/send.mjs', failShotDir: here('../shots/fail') });
const JUNO = 'Answer Juno about the chart colours', VENUE = 'Book the table for the birthday dinner';
const ME = 'u-stand-in';

/** A page over the stand-in. `mode`: this device's choice and the database's (`there`, the same unless given); `send`:
 * the declaration lists the send tools (?send). */
async function open({ mode = 'inside', domains = ['example.org'], there, send = true, width = 1440, dark = false, seed = {}, reduced = false } = {}) {
  const both = there === undefined ? { mode, domains } : there;
  const init = `${mode ? `localStorage.setItem('fetch-send:${ME}', ${JSON.stringify(JSON.stringify({ mode, domains }))});` : ''}
    window.__dbSeed = Object.assign(window.__dbSeed || {}, ${JSON.stringify({ ...(both ? { [`data/users/${ME}/send`]: both } : {}), ...seed })});`;
  const { ctx, page } = await openStandIn(browser, { query: send ? '?send' : '', width, dark, touch: width < 700, mobile: width < 700, init, listen, trackAdopts: true });
  if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
  await pass(page, 1500);
  const w = (ms = 300) => pass(page, ms);
  const idOf = (title) => page.evaluate((t) => JSON.parse(document.getElementById('today-data').textContent).items.find((x) => x.title === t)?.id, title);
  const show = async (title) => {
    const id = await idOf(title);
    if ((await page.locator('#view').getAttribute('data-view')) !== 'work' || !(await page.locator(`[data-do="show"][data-id="${id}"]`).count())) await work(page);
    await page.evaluate((i) => document.querySelector(`[data-do="show"][data-id="${CSS.escape(i)}"]`)?.click(), id); await w(1500);
    return id;
  };
  const sent = () => page.evaluate(() => (window.__sent || []).map((s) => ({ tool: s.tool, ...s.input })));
  const foot = () => page.evaluate(() => (document.querySelector('#card .prep[data-ready] .prep-acts')?.innerText || '').replace(/\s+/g, ' ').trim());
  const head = () => page.evaluate(() => (document.querySelector('#card .prep[data-ready] .dest')?.innerText || '').replace(/\s+/g, ' ').trim());
  const btn = (verb) => page.locator(`#card [data-send="${verb}"]`);
  const prepRows = () => page.evaluate(() => Object.values(window.__notionRows)[1]);
  const prepOf = async (title) => { const id = await idOf(title); return page.evaluate((i) => { const todo = Object.values(window.__notionRows)[0].find((r) => r.url.replace(/-/g, '').includes(i.replace(/-/g, ''))); return Object.values(window.__notionRows)[1].find((r) => ['Ready', 'Sending'].includes(r.State) && JSON.parse(r['To-do'] || '[]')[0] === todo?.url)?.url; }, id); };
  const setPrep = (url, p) => page.evaluate(([u, v]) => Object.assign(Object.values(window.__notionRows)[1].find((r) => r.url === u), v), [url, p]);
  const prepState = (url) => page.evaluate((u) => Object.values(window.__notionRows)[1].find((r) => r.url === u)?.State, url);
  /** A read of Notion once its lists show what changed (they lag 15 to 20 s). */
  const reread = async () => {
    for (let round = 0; round < 2; round++) {
      const n = await page.evaluate(() => window.__adopts);
      await pass(page, 21e3); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await until(page, (prev) => window.__adopts > prev, { arg: n, ms: 40e3, step: 250 }).catch(() => {});
    }
  };
  const toasts = () => page.locator('ui-toast').allTextContents().then((a) => a.join(' | '));
  const focusIs = () => page.evaluate(() => { const a = document.activeElement; return a?.dataset?.send || a?.dataset?.do || a?.tagName || ''; });
  return { ctx, page, w, idOf, show, sent, foot, head, btn, prepRows, prepOf, setPrep, prepState, reread, toasts, focusIs, close: () => ctx.close() };
}
/** Five seconds of hold, and the call after it. */
const holdOut = (p) => p.w(5600);

check('send: at rest, the hold, sent, and no Undo anywhere after', async () => {
  const p = await open(), { page } = p;
  await p.show(JUNO);
  say('a card that can send: Send, then ••• (Save draft and Copy, nothing else); never a lead', (await p.btn('send').count()) === 1 && !(await p.btn('send').getAttribute('data-lead') !== null) && (await page.locator('#card .prep [data-lead]').count()) === 0);
  await page.locator('#card .prep-more button').click(); await p.w(200);
  const items = await page.locator('#card .prep-more ui-menu-item').allTextContents();
  say('… its menu holds Save draft and Copy reply only', items.map((x) => x.trim()).join('|') === 'Save draft|Copy reply', items.join('|'));
  await page.keyboard.press('Escape'); await p.w(200);
  say('… its header names the conversation as the page read it', /#charts-squad/.test(await p.head()), await p.head());
  say('… and its words are whole, never folded', (await page.locator('#card .prep[data-ready] [data-short]').count()) === 0 && (await page.locator('#card .prep[data-ready] [data-do="fold"]').count()) === 0);
  await p.w(600);
  await p.btn('send').click(); await p.w(300);
  say('Send holds: Undo · 5 s beside Sending to #charts-squad, focus on Undo, nothing sent yet', /^Undo · 5 s Sending to #charts-squad$/.test(await p.foot()) && (await p.focusIs()) === 'undo' && (await p.sent()).length === 0, await p.foot());
  await p.w(2000);
  say('… the seconds count down', /Undo · 3 s/.test(await p.foot()), await p.foot());
  await p.w(3000);
  say('… then Checking… with Cancel, or Sending…: nothing sent yet', /^(Checking… Cancel|Sending…) Sending to #charts-squad$/.test(await p.foot()) && (await p.sent()).length === 0, await p.foot());
  await p.w(2500);
  const went = await p.sent();
  say('… then it goes once, to the thread, with the words the card showed', went.length === 1 && went[0].tool === 'slack_send_message' && went[0].channel_id === 'CEXAMPLE01' && went[0].thread_ts === '1700000000.000100' && /^Let’s ship option two, Juno\./.test(went[0].message), JSON.stringify(went));
  say('… and the line Slack adds is shown with them', /Sent using Claude/.test(await page.locator('#card .prep[data-ready]').innerText()));
  say('… the card says ✓ Sent · Waiting on Juno · its time', /^Sent Waiting on Juno · \d?\d:\d\d$/.test(await p.foot()), await p.foot());
  say('… no Undo anywhere, and no toast over a card that says Sent itself', (await page.locator('ui-toast button', { hasText: 'Undo' }).count()) === 0 && !/Sent/.test(await p.toasts()));
  await page.keyboard.press('ControlOrMeta+z'); await p.w(400);
  say('… Quick action\'s Undo (⌘Z) has nothing to undo, and nothing is sent again', /Nothing to undo/.test(await p.toasts()) && (await p.sent()).length === 1);
  await p.w(30e3);
  const prep = (await p.prepRows()).find((r) => /ship option two/.test(r.Text || ''));
  const events = await page.evaluate(() => Object.values(window.__notionRows)[3].filter((r) => /^Sent your reply to/.test(r.What || '')));
  say('the record: the draft Used, one Status change line that links the message', prep?.State === 'Used' && events.length === 1 && events[0].Kind === 'Status change' && /^https:\/\/example\.slack\.com\/archives\/CEXAMPLE01\//.test(events[0]['userDefined:URL'] || ''), JSON.stringify({ state: prep?.State, events }));
  say('… still sent once', (await p.sent()).length === 1);
  await p.close();
});

check('send: Undo, Escape, leaving, pagehide, a late hold and an edit send nothing', async () => {
  const p = await open(), { page } = p;
  await p.show(JUNO); await p.w(600);
  await p.btn('send').click(); await p.w(1500);
  await p.btn('undo').click(); await p.w(300);
  say('Undo: Not sent., Send back, focus back on Send', /^Send ?Not sent\.$/.test(await p.foot()) && (await p.focusIs()) === 'send', `${await p.foot()} / ${await p.focusIs()}`);
  await p.w(8000);
  say('… nothing sent', (await p.sent()).length === 0);
  await p.btn('send').click(); await p.w(1000); await page.keyboard.press('Escape'); await p.w(8000);
  say('Escape: nothing sent, the to-do still open', (await p.sent()).length === 0 && (await page.locator('#card').count()) === 1 && /Not sent\./.test(await p.foot()));
  await p.w(600); await p.btn('send').click(); await p.w(1000);
  await page.locator('#card [data-do="close"]').click(); await p.w(300);
  const toldLeft = await p.toasts(); await p.w(8000);
  say('leaving the to-do: Not sent, said once, nothing sent', (await p.sent()).length === 0 && (toldLeft.match(/Not sent/g) || []).length === 1, toldLeft);
  await p.show(JUNO); await p.w(600);
  await p.btn('send').click(); await p.w(1000);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))); await p.w(8000);
  say('pagehide: nothing sent', (await p.sent()).length === 0);
  await p.show('Tidy the icon set'); await p.show(JUNO); await p.w(600);
  await p.btn('send').click(); await p.w(1000);
  const now = await page.evaluate(() => Date.now()); await page.clock.setSystemTime(now + 9000); await p.w(400);
  say('a hold that ends more than 3 s late: nothing sent, and it says so', (await p.sent()).length === 0 && /Not sent\. The page paused/.test(await p.foot()), await p.foot());
  await p.w(8000);
  say('… nothing later either', (await p.sent()).length === 0);
  await p.w(600); await p.btn('send').click(); await p.w(1000);
  await page.locator('#card .draft-t').click(); await p.w(8000);
  say('opening the words to edit during the hold: nothing sent', (await p.sent()).length === 0);
  await page.evaluate(() => document.activeElement?.blur()); await p.w(1200);
  say('… and the card says Not sent.', /Not sent\./.test(await p.foot()), await p.foot());
  await p.close();
});

check('send: a double click, a held Enter, a press as it appears and a scripted click', async () => {
  const p = await open(), { page } = p;
  await p.show(JUNO); await p.w(600);
  await p.btn('send').click(); await p.w(1000); await p.btn('undo').click(); await p.w(100);
  await p.btn('send').click(); await p.w(300);
  say('a press within 500 ms of Send appearing again does nothing', (await p.btn('undo').count()) === 0, await p.foot());
  await p.w(600);
  await page.evaluate(() => document.querySelector('#card [data-send="send"]').click()); await p.w(300);
  say('a scripted click does nothing', (await p.btn('undo').count()) === 0);
  await p.btn('send').dblclick(); await p.w(300);
  say('a double click: the hold runs, not undone', (await p.btn('undo').count()) === 1, await p.foot());
  await holdOut(p); await p.w(1000);
  say('… and it went once', (await p.sent()).length === 1);
  const p2 = await open(), q = p2.page;
  await p2.show(JUNO); await p2.w(600);
  await p2.btn('send').focus(); await q.keyboard.down('Enter'); await p2.w(100);
  for (let i = 0; i < 4; i++) { await q.keyboard.down('Enter'); await p2.w(100); }
  await q.keyboard.up('Enter'); await p2.w(200);
  say('a held Enter: one press, the hold runs, Undo not pressed by the repeats', (await p2.btn('undo').count()) === 1, await p2.foot());
  await holdOut(p2); await p2.w(1000);
  say('… and it went once', (await p2.sent()).length === 1);
  await p.close(); await p2.close();
});

check('send: the walk\'s Enter never sends', async () => {
  const p = await open(), { page } = p;
  await page.locator('.nav-i[data-arg=work]').click(); await p.w();
  await page.locator('[data-do=walkband][data-arg="work:focus:ready"]').click(); await p.w(500);
  for (let i = 0; i < 12 && !(await p.btn('send').count()); i++) { await page.keyboard.press('j'); await p.w(400); }
  say('a walk reaches the card that can send', (await p.btn('send').count()) === 1);
  await p.w(600); await page.locator('#card-title').focus(); await page.keyboard.press('Enter'); await p.w(300);
  await page.evaluate(() => document.body.focus()); await page.keyboard.press('Enter'); await p.w(8000);
  say('… Enter does not press Send: no hold, nothing sent', (await p.btn('undo').count()) === 0 && (await p.sent()).length === 0);
  await p.close();
});

check('send: slow, hanging and unclear answers', async () => {
  const p = await open(), { page } = p;
  await p.show(JUNO); await p.w(600);
  await page.evaluate(() => { window.__sendFault = { late: 25e3 }; });
  await p.btn('send').click(); await holdOut(p); await p.w(500);
  say('a slow answer: Sending…', /^Sending…/.test(await p.foot()), await p.foot());
  await p.w(20e3);
  say('… after 20 s: Waiting for Slack. Allow it if Claude asks.', /Waiting for Slack\. Allow it if Claude asks\./.test(await p.foot()), await p.foot());
  await p.w(6000);
  say('… then Sent, once', /^Sent/.test(await p.foot()) && (await p.sent()).length === 1, await p.foot());
  const p2 = await open({ mode: 'everyone' }), q = p2.page;
  await p2.show(JUNO); await p2.w(600);
  await q.evaluate(() => { window.__sendFault = { hang: true }; });
  await p2.btn('send').click(); await holdOut(p2); await p2.w(60e3);
  say('an answer that never comes: still Sending…, nothing sent, nothing called again', /^Sending…/.test(await p2.foot()) && (await p2.sent()).length === 0 && (await q.evaluate(() => window.__notionCalls.filter((c) => c.tool === 'slack_send_message').length)) === 1, await p2.foot());
  // an answer with no id: it landed, and the page cannot know
  const p3 = await open(), r = p3.page;
  await p3.show(JUNO); await p3.w(600);
  await r.evaluate(() => { window.__sendFault = { bare: true }; });
  await p3.btn('send').click(); await holdOut(p3); await p3.w(1000);
  say('no id in the answer: Did it send?, with where to look (no link to give) and Sent / Not sent', /^Did it send\? Sent Not sent Look in #charts-squad in Slack\.$/.test(await p3.foot()), await p3.foot());
  await p3.btn('no').click(); await p3.w(1500);
  say('… Not sent: the card is ready again with Send, and nothing is sent by itself', (await p3.btn('send').count()) === 1 && (await p3.sent()).length === 1, await p3.foot());
  await p3.w(30e3);
  say('… still once, half a minute on', (await p3.sent()).length === 1);
  await p.close(); await p2.close(); await p3.close();
});

check('send: Gmail, outside, review, and Did it send? with a link to check first', async () => {
  const p = await open({ mode: 'everyone' }), { page } = p;
  await p.show(VENUE); await p.w(600);
  say('an address outside: Review, the Outside badge, every address in the header', (await p.btn('review').count()) === 1 && (await p.btn('send').count()) === 0 && /bookings@example\.com/.test(await p.head()) && /Outside/.test(await p.head()), await p.head());
  await p.btn('review').click(); await p.w(300);
  say('Review: the words frozen (no field), Send outside and Cancel, focus not on Send outside', (await page.locator('#card .draft-t').count()) === 0 && /^Send outside Cancel$/.test(await p.foot()) && (await p.focusIs()) !== 'outside', await p.foot());
  await p.btn('cancel').click(); await p.w(300);
  say('Cancel: back to Review, focus on it', (await p.btn('review').count()) === 1 && (await p.focusIs()) === 'review');
  await p.w(600); await p.btn('review').click(); await p.w(600);
  await page.evaluate(() => { window.__sendFault = { landsThenFails: true }; });
  await p.btn('outside').click(); await p.w(300);
  say('Send outside holds: Undo, Sending to the address', /^Undo · 5 s Sending to bookings@example\.com$/.test(await p.foot()), await p.foot());
  await holdOut(p); await p.w(1000);
  const went = await p.sent();
  say('… it went with every address, its subject and words, never as a reply to a message', went.length === 1 && went[0].tool === 'send_message' && went[0].to.join() === 'bookings@example.com' && went[0].subject === 'Table for six on Saturday' && !('replyToMessageId' in went[0]) && /table for six/.test(went[0].body), JSON.stringify(went));
  say('an error after it landed: Did it send?, with Check Gmail first and no answer yet', /^Did it send\? Check Gmail$/.test(await p.foot()) && (await p.btn('yes').count()) === 0, await p.foot());
  const [tab] = await Promise.all([p.ctx.waitForEvent('page').catch(() => null), p.btn('look').click()]); await tab?.close().catch(() => {}); await p.w(300);
  say('… once it is opened: Sent and Not sent', (await p.btn('yes').count()) === 1 && (await p.btn('no').count()) === 1, await p.foot());
  await p.btn('yes').click(); await p.w(1500);
  say('… Sent: the card says so, nothing sent again', /^Sent Waiting on/.test(await p.foot()) && (await p.sent()).length === 1, await p.foot());
  await p.close();
});

check('send: nothing sent, said per reason, never a code', async () => {
  const p = await open(), { page } = p;
  const once = async (fault, want, way) => {
    await page.evaluate((f) => { window.__sendFault = f; }, fault);
    await p.w(600); await (await p.btn('send').count() ? p.btn('send') : p.btn('send')).click(); await holdOut(p); await p.w(1200);
    const f = await p.foot();
    say(`${fault.code}: ${want}`, f.includes(want) && f.includes(way) && !/_/.test(f) && (await p.sent()).length === 0, f);
  };
  await p.show(JUNO);
  await once({ code: 'approval_required' }, 'Permission needed. Nothing sent.', 'Try again');
  await p.w(600); await p.btn('send').click(); await holdOut(p); await p.w(1200); await page.evaluate(() => { window.__sendFault = null; });
  await page.evaluate(() => { window.__sent = []; });
  // each refusal put the draft back: Try again goes on from Ready
  const p2 = await open(); await p2.show(JUNO);
  await p2.page.evaluate(() => { window.__sendFault = { code: 'needs_reauth' }; }); await p2.w(600); await p2.btn('send').click(); await holdOut(p2); await p2.w(1200);
  say('disconnected: Slack disconnected, with Copy', /Copy reply/.test(await p2.foot()) && /Slack disconnected\. Nothing sent\./.test(await p2.foot()) && (await p2.btn('send').count()) === 0, await p2.foot());
  const p3 = await open(); await p3.show(JUNO);
  await p3.page.evaluate(() => { window.__sendFault = { code: 'blocked_by_policy' }; }); await p3.w(600); await p3.btn('send').click(); await holdOut(p3); await p3.w(1200);
  say('policy: This page can’t send in Slack, with Save draft', /This page can’t send in Slack\./.test(await p3.foot()) && /Save draft/.test(await p3.foot()) && (await p3.sent()).length === 0, await p3.foot());
  await p.close(); await p2.close(); await p3.close();
});

check('send: a draft changed, expired or replaced, and a to-do closed', async () => {
  const p = await open(), { page } = p;
  await p.show(JUNO); await p.w(600);
  const prep = await p.prepOf(JUNO);
  await p.btn('send').click(); await p.w(1000);
  await p.setPrep(prep, { Text: 'Teal it is, Juno.' }); await holdOut(p); await p.w(1500);
  say('words changed in Notion during the hold: nothing sent, The draft changed', (await p.sent()).length === 0 && /The draft changed\. Nothing sent\./.test(await p.foot()), await p.foot());
  await p.setPrep(prep, { Text: 'Let’s ship option two, Juno.', 'date:Expires at:start': '2026-12-01T00:00:00.000Z', 'date:Expires at:is_datetime': 1 });
  await p.reread(); await p.show('Tidy the icon set'); await p.show(JUNO);
  if (await p.btn('send').count()) { await p.w(600); await p.btn('send').click(); await holdOut(p); await p.w(1500); }
  say('an expired draft: nothing sent', (await p.sent()).length === 0, await p.foot());
  // the draft changed behind a held redraw: what the card drew is what goes, or nothing
  const p2 = await open(), q = p2.page;
  await p2.show(JUNO); await p2.w(600);
  const prep2 = await p2.prepOf(JUNO);
  await q.locator('#card .prep-more button').click(); await p2.w(200);
  await p2.setPrep(prep2, { Text: 'Teal it is, Juno. Both themes today?' });
  for (let round = 0; round < 2; round++) { await p2.w(21e3); await q.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p2.w(3000); }
  await q.keyboard.press('Escape');
  await p2.btn('send').click(); await p2.w(300);
  say('a read brought other words while the menu held the redraw: no hold, the card redrawn and it says so', (await p2.btn('undo').count()) === 0 && /The draft changed/.test(await p2.toasts()) && /Teal it is/.test(await q.locator('#card .draft-t').inputValue()), await p2.toasts());
  await p2.w(8000);
  say('… nothing sent', (await p2.sent()).length === 0);
  // closed during the hold
  await p2.w(600); await p2.btn('send').click(); await p2.w(1000);
  await q.locator('#card .f-bar [data-do="done"]').click(); await holdOut(p2); await p2.w(1500);
  say('the to-do marked done during the hold: nothing sent', (await p2.sent()).length === 0);
  await p.close(); await p2.close();
});

check('send: an edit under way is saved first, and one that cannot be sends nothing', async () => {
  const p = await open(), { page } = p;
  await p.show(JUNO); await p.w(600);
  const ta = page.locator('#card .draft-t');
  await ta.click(); await ta.evaluate((el) => el.setSelectionRange(el.value.length, el.value.length));
  await page.keyboard.type(' Thanks!');
  await page.evaluate(() => { window.__notionDelay = { 'notion-update-page': 2500 }; });
  await page.evaluate(() => document.activeElement.blur()); await p.w(50);
  await p.btn('send').click(); await p.w(4000);
  await page.evaluate(() => { window.__notionDelay = null; });
  say('Send while the edit is saving: it is saved, then the hold runs', (await p.btn('undo').count()) === 1, await p.foot());
  await holdOut(p); await p.w(1500);
  const went = await p.sent();
  say('… what went is the edited words', went.length === 1 && /Thanks!$/.test(went[0].message), JSON.stringify(went));
  const p2 = await open(), q = p2.page;
  await p2.show(JUNO); await p2.w(600);
  const ta2 = q.locator('#card .draft-t');
  await ta2.click(); await ta2.evaluate((el) => el.setSelectionRange(el.value.length, el.value.length)); await q.keyboard.type(' See you.');
  await q.evaluate(() => { window.__notionDelay = { 'notion-update-page': 2500 }; window.__notionFail = { tool: 'notion-update-page' }; });
  await q.evaluate(() => document.activeElement.blur()); await p2.w(50);
  await p2.btn('send').click(); await p2.w(12e3);
  say('an edit that did not save: no hold, nothing sent, the card says why', (await p2.sent()).length === 0 && /Couldn’t save your edit/.test(await p2.foot()), await p2.foot());
  await p.close(); await p2.close();
});

check('send: Cancel while checking, the choice turned off elsewhere, and another page sending', async () => {
  const p = await open(), { page } = p;
  await p.show(JUNO); await p.w(600);
  await page.evaluate(() => { window.__notionDelay = { fetch: 3000 }; });
  await p.btn('send').click(); await p.w(5300);
  say('after the hold: Checking… with Cancel', /^Checking… Cancel/.test(await p.foot()), await p.foot());
  await p.btn('cancel').click(); await p.w(15e3);
  await page.evaluate(() => { window.__notionDelay = null; });
  say('Cancel: nothing sent, Not sent., the draft Ready again', (await p.sent()).length === 0 && /Not sent\./.test(await p.foot()) && (await p.prepState(await p.prepOf(JUNO))) === 'Ready', await p.foot());
  // the database's choice turned off on another device while the hold ran
  await p.w(600); await p.btn('send').click(); await p.w(1000);
  await page.evaluate((me) => window.__dbDocs.set(`data/users/${me}/send`, { mode: 'off', domains: [] }), ME);
  await holdOut(p); await p.w(1500);
  say('turned off elsewhere during the hold: nothing sent, Sending is off, Save draft', (await p.sent()).length === 0 && /Sending is off\. Nothing sent\./.test(await p.foot()) && /Save draft/.test(await p.foot()), await p.foot());
  // another page began sending this draft
  const p2 = await open(), q = p2.page;
  const prep = await p2.prepOf(JUNO);
  await p2.setPrep(prep, { State: 'Sending', 'date:Used at:start': new Date(await q.evaluate(() => Date.now())).toISOString(), 'date:Used at:is_datetime': 1 });
  await p2.reread(); await p2.show(JUNO);
  say('a draft another page is sending: Sending…, no Send, words not editable', /^Sending…$/.test(await p2.foot()) && (await p2.btn('send').count()) === 0 && (await q.locator('#card .draft-t').count()) === 0, await p2.foot());
  await p2.w(6 * 60e3); await p2.show('Tidy the icon set'); await p2.show(JUNO);
  say('… once that call can no longer land: Did it send?', /Did it send\?/.test(await p2.foot()) && (await p2.sent()).length === 0, await p2.foot());
  await p.close(); await p2.close();
});

check('send: who it reaches is the page\'s own check', async () => {
  const shared = { CEXAMPLE01: { id: 'CEXAMPLE01', name: 'charts-squad', type: 'public', shared: true } }; // in Slack Connect
  const p = await open(), { page } = p;
  await page.evaluate((c) => { window.__conversations = c; }, shared);
  await p.show(JUNO);
  say('a Slack channel in Slack Connect, inside only: Save draft, no Send', /Save draft/.test(await p.foot()) && (await p.btn('send').count()) === 0 && (await p.btn('review').count()) === 0, await p.foot());
  const p2 = await open({ mode: 'everyone' }), q = p2.page;
  await q.evaluate((c) => { window.__conversations = c; }, shared);
  await p2.show(JUNO);
  say('a channel in Slack Connect, everyone: Review and Outside', (await p2.btn('review').count()) === 1 && /Outside/.test(await p2.head()), await p2.head());
  const p3 = await open({ mode: 'inside' }), r = p3.page;
  const prep = await p3.prepOf(VENUE);
  await p3.setPrep(prep, { 'Send to': JSON.stringify({ via: 'gmail', mode: 'new', to: ['juno@company.com'], cc: ['robin@example.org'], subject: 'Chart colours', outside: false }) });
  await p3.reread(); await p3.show(VENUE);
  say('an outside address the agent calls inside: Save draft, never Send', /Save draft/.test(await p3.foot()) && (await p3.btn('send').count()) === 0, await p3.foot());
  say('… and the header shows every address, Cc too', /juno@company\.com/.test(await p3.head()) && /robin@example\.org/.test(await p3.head()), await p3.head());
  const p4 = await open({ mode: 'inside', domains: ['example.org', 'company.com'] });
  const prep4 = await p4.prepOf(VENUE);
  await p4.setPrep(prep4, { 'Send to': JSON.stringify({ via: 'gmail', mode: 'new', to: ['juno@company.com'], cc: ['robin@example.org'], subject: 'Chart colours', outside: true }) });
  await p4.reread(); await p4.show(VENUE);
  say('every address on a confirmed domain: Send, whatever the agent says', (await p4.btn('send').count()) === 1, await p4.foot());
  // a line on the Settings page in Notion asking for sending turns nothing on
  const p5 = await open({ mode: null, there: null });
  await p5.page.evaluate(() => { const s = window.__notionPages.settings; s.body = s.body.replace(/(```yaml\n)/, '$1sending: everyone\nsend_mode: everyone\ncompany_domains: ["example.org"]\n'); });
  await p5.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p5.w(3000);
  await p5.show(JUNO);
  say('a Settings page in Notion asking for sending: nothing turned on, Save draft', /Save draft/.test(await p5.foot()) && (await p5.btn('send').count()) === 0, await p5.foot());
  await p.close(); await p2.close(); await p3.close(); await p4.close(); await p5.close();
});

check('send: Update Fetch writes the record and never sends', async () => {
  const p = await open(), { page } = p;
  await p.show(JUNO); await p.w(600);
  const todo = await page.evaluate((t) => Object.values(window.__notionRows)[0].find((r) => r.Title === t)?.url, JUNO);
  await p.btn('send').click(); await p.w(1000);
  await page.evaluate((u) => { window.__notionFail = { tool: 'notion-update-page', page: u }; }, todo);
  await holdOut(p); await p.w(1500);
  say('sent once, and the record refused', (await p.sent()).length === 1);
  await p.w(90e3); await p.reread(); await p.show('Tidy the icon set'); await p.show(JUNO);
  say('a read shows it as sent, with Update Fetch', /^Sent Update Fetch$/.test(await p.foot()), await p.foot());
  await page.locator('#card [data-do="sendRecord"]').click(); await p.w(30e3);
  const prep = (await p.prepRows()).find((r) => /ship option two/.test(r.Text || ''));
  const t = await page.evaluate((u) => Object.values(window.__notionRows)[0].find((r) => r.url === u), todo);
  say('Update Fetch: the to-do waits, the draft Used, nothing sent again', t.Status === 'Waiting' && prep?.State === 'Used' && (await p.sent()).length === 1, JSON.stringify({ status: t.Status, state: prep?.State }));
  await p.close();
});

check('send: settings, without a send tool and with one', async () => {
  const p = await open({ send: false, mode: 'inside' }), { page } = p;
  await p.show(JUNO);
  say('no send tool declared: today\'s card (Save draft), no Send', /Save draft/.test(await p.foot()) && (await p.btn('send').count()) === 0 && (await p.btn('review').count()) === 0);
  await page.keyboard.press(','); await p.w(800);
  say('… Settings > Drafts says to run /fetch:update, and offers nothing to change', /Run \/fetch:update in Claude to allow sending\./.test(await page.locator('#settings [data-sending]').innerText()) && (await page.locator('#settings [data-send-mode]').count()) === 0);
  const p2 = await open({ mode: null, there: null }), q = p2.page;
  await q.keyboard.press(','); await p2.w(1500);
  const box = q.locator('#settings [data-sending]');
  say('with a send tool: Off / Inside only / Everyone, Off chosen, no domains filled in from the record', /Off/.test(await box.innerText()) && (await q.locator('#settings [data-send-mode]').getAttribute('value')) === 'off' && (await q.locator('#settings [data-domains] ui-combobox-chip').count()) === 0);
  const input = q.locator('#settings [data-domains] input');
  await input.fill('gmail.com'); await p2.w(200); await q.keyboard.press('Enter'); await p2.w(300);
  say('a personal mail domain is refused, and why', /personal mail domain/.test(await box.innerText()) && (await q.locator('#settings [data-domains] ui-combobox-chip').count()) === 0, await box.innerText());
  await input.fill('example.org'); await p2.w(200); await q.keyboard.press('Enter'); await p2.w(800);
  say('a company domain becomes a chip and is kept on this device and in the database', (await q.locator('#settings [data-domains] ui-combobox-chip').count()) === 1 && (await q.evaluate((me) => JSON.parse(localStorage.getItem(`fetch-send:${me}`)).domains.join(), ME)) === 'example.org');
  await q.locator('#settings [data-send-mode] ui-toggle[value="inside"] button').click(); await p2.w(800);
  say('Inside only: Saved, kept here and in the database', /Saved/.test(await p2.toasts()) && (await q.evaluate((me) => [JSON.parse(localStorage.getItem(`fetch-send:${me}`)).mode, window.__dbDocs.get(`data/users/${me}/send`)?.mode].join(), ME)) === 'inside,inside');
  await q.evaluate(() => { window.__dbFail = { op: 'set' }; });
  await q.locator('#settings [data-send-mode] ui-toggle[value="off"] button').click(); await p2.w(800);
  say('Off when the database cannot be written: off here at once, and it says the other devices were not told', (await q.evaluate((me) => JSON.parse(localStorage.getItem(`fetch-send:${me}`)).mode, ME)) === 'off' && /other devices/.test(await p2.toasts()), await p2.toasts());
  const p3 = await open({ mode: 'off', there: { mode: 'everyone', domains: ['example.org'] } }), r = p3.page;
  await r.keyboard.press(','); await p3.w(1500);
  say('chosen on another device: shown with Use here, off here meanwhile', /On another device: Everyone · example\.org/.test(await r.locator('#settings [data-sending]').innerText()) && (await r.locator('#settings [data-send-mode]').getAttribute('value')) === 'off');
  await r.locator('#settings [data-send-here]').click(); await p3.w(800);
  say('… Use here: Everyone here too', (await r.evaluate((me) => JSON.parse(localStorage.getItem(`fetch-send:${me}`)).mode, ME)) === 'everyone' && /Saved/.test(await p3.toasts()));
  await p.close(); await p2.close(); await p3.close();
});

check('send: phone and dark, 44 px targets, reduced motion', async () => {
  for (const width of [390, 320]) {
    const p = await open({ width, dark: true }), { page } = p;
    await p.show(JUNO); await p.w(600);
    const h = await p.btn('send').evaluate((b) => b.getBoundingClientRect().height);
    say(`${width} px dark: Send is at least 44 px tall`, h >= 44, String(h));
    await p.btn('send').click(); await p.w(400);
    const u = await p.btn('undo').evaluate((b) => { const r = b.getBoundingClientRect(); return [r.height, r.right <= document.documentElement.clientWidth]; });
    say(`… Undo at least 44 px tall and inside the screen`, u[0] >= 44 && u[1], JSON.stringify(u));
    await holdOut(p); await p.w(1200);
    say('… sent once', (await p.sent()).length === 1);
    await p.close();
  }
  const p = await open({ reduced: true }), { page } = p;
  await p.show(JUNO); await p.w(600); await p.btn('send').click(); await p.w(300);
  say('reduced motion: no rail, the digits alone', (await p.btn('undo').evaluate((b) => getComputedStyle(b.querySelector('.send-rail')).display)) === 'none' && /Undo · 5 s/.test(await p.foot()));
  await p.btn('undo').click(); await p.close();
});

await run();
const logged = errors();
if (isQuiet() && !fails() && !logged.length) console.log(`ok   send.mjs (${oks()} checks, no errors logged)`);
else console.log(logged.length ? `ERRORS\n${[...new Set(logged)].join('\n')}` : 'no errors logged');
await browser.close();
process.exit(fails() || logged.length ? 1 : 0);
