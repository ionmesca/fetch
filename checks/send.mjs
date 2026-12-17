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
const JUNO = 'Answer Juno about the chart colours', VENUE = 'Book the table for the birthday dinner', SAM = 'Nudge Sam about the hiring brief';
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
  say('Send holds: Undo in its place, nothing beside it, focus on Undo, nothing sent yet', (await p.foot()) === 'Undo' && (await p.focusIs()) === 'undo' && (await p.sent()).length === 0, await p.foot());
  await p.w(4800);
  say('… then Sending, nothing sent yet', (await p.foot()) === 'Sending' && (await p.sent()).length === 0, await p.foot());
  await p.w(2500);
  const went = await p.sent();
  say('… then it goes once, to the thread, with the words the card showed', went.length === 1 && went[0].tool === 'slack_send_message' && went[0].channel_id === 'CEXAMPLE01' && went[0].thread_ts === '1700000000.000100' && /^Let’s ship option two, Juno\./.test(went[0].message), JSON.stringify(went));
  say('… and the line Slack adds is shown with them', /Sent using Claude/.test(await page.locator('#card .prep[data-ready]').innerText()));
  say('… the card says Sent', (await p.foot()) === 'Sent', await p.foot());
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
  say('Undo: Send is back, with nothing to read, focus back on it', (await p.foot()) === 'Send' && (await p.focusIs()) === 'send', `${await p.foot()} / ${await p.focusIs()}`);
  await p.w(8000);
  say('… nothing sent', (await p.sent()).length === 0);
  await p.btn('send').click(); await p.w(1000); await page.keyboard.press('Escape'); await p.w(8000);
  say('Escape: nothing sent, the to-do still open', (await p.sent()).length === 0 && (await page.locator('#card').count()) === 1 && (await p.foot()) === 'Send', await p.foot());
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
  say('a hold that ends more than 3 s late: nothing sent, and it says so', (await p.sent()).length === 0 && /Not sent\. The page was paused\./.test(await p.foot()), await p.foot());
  await p.w(8000);
  say('… nothing later either', (await p.sent()).length === 0);
  await p.w(600); await p.btn('send').click(); await p.w(1000);
  await page.locator('#card .draft-t').click(); await p.w(8000);
  say('opening the words to edit during the hold: nothing sent', (await p.sent()).length === 0);
  await page.evaluate(() => document.activeElement?.blur()); await p.w(1200);
  say('… and Send is back', /^Send$/.test(await p.foot()), await p.foot());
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
  say('a slow answer: Sending', (await p.foot()) === 'Sending', await p.foot());
  await p.w(20e3);
  say('… after 20 s: Allow Slack if Claude asks.', /^Sending Allow Slack if Claude asks\.$/.test(await p.foot()), await p.foot());
  await p.w(6000);
  say('… then Sent, once', /^Sent/.test(await p.foot()) && (await p.sent()).length === 1, await p.foot());
  const p2 = await open({ mode: 'everyone' }), q = p2.page;
  await p2.show(JUNO); await p2.w(600);
  await q.evaluate(() => { window.__sendFault = { hang: true }; });
  await p2.btn('send').click(); await holdOut(p2); await p2.w(60e3);
  say('an answer that never comes: still Sending, nothing sent, nothing called again', /^Sending/.test(await p2.foot()) && (await p2.sent()).length === 0 && (await q.evaluate(() => window.__notionCalls.filter((c) => c.tool === 'slack_send_message').length)) === 1, await p2.foot());
  // an answer with no id: it landed, and the page cannot know
  const p3 = await open(), r = p3.page;
  await p3.show(JUNO); await p3.w(600);
  await r.evaluate(() => { window.__sendFault = { bare: true }; });
  await p3.btn('send').click(); await holdOut(p3); await p3.w(1000);
  say('no id in the answer: Did it send?, with where to look (no link to give) and Sent / Not sent', /^Did it send\? Sent Not sent Slack didn’t confirm it\. Look in #charts-squad\.$/.test(await p3.foot()), await p3.foot());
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
  say('Review: the words frozen (no field), Send outside and Cancel, focus not on Send outside', (await page.locator('#card .draft-t').count()) === 0 && (await p.foot()) === 'Send outside Cancel' && (await p.focusIs()) !== 'outside', await p.foot());
  await p.btn('cancel').click(); await p.w(300);
  say('Cancel: back to Review, focus on it', (await p.btn('review').count()) === 1 && (await p.focusIs()) === 'review');
  await p.w(600); await p.btn('review').click(); await p.w(600);
  await page.evaluate(() => { window.__sendFault = { landsThenFails: true }; });
  await p.btn('outside').click(); await p.w(300);
  say('Send outside holds: Undo', (await p.foot()) === 'Undo', await p.foot());
  await holdOut(p); await p.w(1000);
  const went = await p.sent();
  say('… it went with every address, its subject and words, never as a reply to a message', went.length === 1 && went[0].tool === 'send_message' && went[0].to.join() === 'bookings@example.com' && went[0].subject === 'Table for six on Saturday' && !('replyToMessageId' in went[0]) && /table for six/.test(went[0].body), JSON.stringify(went));
  say('an error after it landed: Did it send?, with Check Gmail first and no answer yet', /^Did it send\? Check Gmail Gmail didn’t confirm it\.$/.test(await p.foot()) && (await p.btn('yes').count()) === 0, await p.foot());
  const [tab] = await Promise.all([p.ctx.waitForEvent('page').catch(() => null), p.btn('look').click()]); await tab?.close().catch(() => {}); await p.w(300);
  say('… once it is opened: Sent and Not sent', (await p.btn('yes').count()) === 1 && (await p.btn('no').count()) === 1, await p.foot());
  await p.btn('yes').click(); await p.w(1500);
  say('… Sent: the card says so, nothing sent again', (await p.foot()) === 'Sent' && (await p.sent()).length === 1, await p.foot());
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
  await once({ code: 'approval_required' }, 'Not sent. Claude needs your permission.', 'Try again');
  await p.w(600); await p.btn('send').click(); await holdOut(p); await p.w(1200); await page.evaluate(() => { window.__sendFault = null; });
  await page.evaluate(() => { window.__sent = []; });
  // each refusal put the draft back: Try again goes on from Ready
  const p2 = await open(); await p2.show(JUNO);
  await p2.page.evaluate(() => { window.__sendFault = { code: 'needs_reauth' }; }); await p2.w(600); await p2.btn('send').click(); await holdOut(p2); await p2.w(1200);
  say('disconnected: Slack is disconnected, with Copy', /Copy reply/.test(await p2.foot()) && /Not sent\. Slack is disconnected\./.test(await p2.foot()) && (await p2.btn('send').count()) === 0, await p2.foot());
  const p3 = await open(); await p3.show(JUNO);
  await p3.page.evaluate(() => { window.__sendFault = { code: 'blocked_by_policy' }; }); await p3.w(600); await p3.btn('send').click(); await holdOut(p3); await p3.w(1200);
  say('policy: Slack doesn’t allow it from here, with Save draft', /Not sent\. Slack doesn’t allow it from here\./.test(await p3.foot()) && /Save draft/.test(await p3.foot()) && (await p3.sent()).length === 0, await p3.foot());
  await p.close(); await p2.close(); await p3.close();
});

check('send: a draft changed, expired or replaced, and a to-do closed', async () => {
  const p = await open(), { page } = p;
  await p.show(JUNO); await p.w(600);
  const prep = await p.prepOf(JUNO);
  await p.btn('send').click(); await p.w(1000);
  await p.setPrep(prep, { Text: 'Teal it is, Juno.' }); await holdOut(p); await p.w(1500);
  say('words changed in Notion during the hold: nothing sent, The draft changed', (await p.sent()).length === 0 && /Not sent\. The draft or to-do changed\./.test(await p.foot()), await p.foot());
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

check('send: Escape after the hold, the choice turned off elsewhere, and another page sending', async () => {
  const p = await open(), { page } = p;
  await p.show(JUNO); await p.w(600);
  await page.evaluate(() => { window.__notionDelay = { fetch: 3000 }; });
  await p.btn('send').click(); await p.w(5300);
  say('after the hold: Sending, with no Cancel to aim at', (await p.foot()) === 'Sending', await p.foot());
  await page.keyboard.press('Escape'); await p.w(300);
  say('Escape is answered at once: Stopping', (await p.foot()) === 'Stopping' && (await p.sent()).length === 0, await p.foot());
  await p.w(15e3);
  await page.evaluate(() => { window.__notionDelay = null; });
  say('… nothing sent, Send is back, the draft Ready again', (await p.sent()).length === 0 && (await p.foot()) === 'Send' && (await p.prepState(await p.prepOf(JUNO))) === 'Ready', await p.foot());
  // the database's choice turned off on another device while the hold ran
  await p.w(600); await p.btn('send').click(); await p.w(1000);
  await page.evaluate((me) => window.__dbDocs.set(`data/users/${me}/send`, { mode: 'off', domains: [] }), ME);
  await holdOut(p); await p.w(1500);
  say('turned off elsewhere during the hold: nothing sent, Sending is off, Save draft', (await p.sent()).length === 0 && /Not sent\. Sending is off\./.test(await p.foot()) && /Save draft/.test(await p.foot()), await p.foot());
  // another page began sending this draft
  const p2 = await open(), q = p2.page;
  const prep = await p2.prepOf(JUNO);
  await p2.setPrep(prep, { State: 'Sending', 'date:Used at:start': new Date(await q.evaluate(() => Date.now())).toISOString(), 'date:Used at:is_datetime': 1 });
  await p2.reread(); await p2.show(JUNO);
  say('a draft another page is sending: Sending, no Send, words not editable', (await p2.foot()) === 'Sending' && (await p2.btn('send').count()) === 0 && (await q.locator('#card .draft-t').count()) === 0, await p2.foot());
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
  say('a channel in Slack Connect, everyone: Save draft, why, and Outside', (await p2.btn('review').count()) === 0 && /Save draft/.test(await p2.foot()) && /Slack doesn’t allow this in shared channels/.test(await p2.foot()) && /Outside/.test(await p2.head()), `${await p2.foot()} / ${await p2.head()}`);
  // Slack answers in a way the page cannot read: it says so, and the owner decides
  const pu = await open({ mode: 'everyone' }), u = pu.page;
  await u.evaluate(() => { window.__slackAnswer = () => 'Something else'; });
  await pu.show(JUNO);
  say('a reach the page cannot tell, everyone: Review, why, and no Outside it did not find', (await pu.btn('review').count()) === 1 && /Can’t confirm who this reaches/.test(await pu.foot()) && !/Outside/.test(await pu.head()) && /#charts-squad Not confirmed/.test(await pu.head()), `${await pu.foot()} / ${await pu.head()}`);
  await pu.w(600); await pu.btn('review').click(); await pu.w(800);
  say('… reviewed: Send anyway and Cancel, the line still there', (await pu.foot()).startsWith('Send anyway Cancel') && /Can’t confirm who this reaches/.test(await pu.foot()), await pu.foot());
  await pu.btn('outside').click(); await pu.w(300);
  say('… the hold is the same: Undo, the name still not confirmed', (await pu.foot()) === 'Undo' && /Not confirmed/.test(await pu.head()), `${await pu.foot()} / ${await pu.head()}`);
  await holdOut(pu); await pu.w(2000);
  say('… and it goes once', (await pu.sent()).length === 1 && (await pu.foot()) === 'Sent', await pu.foot());
  const pi = await open({ mode: 'inside' });
  await pi.page.evaluate(() => { window.__slackAnswer = () => 'Something else'; });
  await pi.show(JUNO);
  say('… with inside only: Save draft, and why', /Save draft/.test(await pi.foot()) && /Can’t confirm who this reaches/.test(await pi.foot()) && (await pi.btn('review').count()) === 0, await pi.foot());
  // reviewed as outside, and Slack stops answering before the second press: the review says what is true now
  const ps = await open({ mode: 'everyone' }), v = ps.page;
  await ps.setPrep(await ps.prepOf(JUNO), { 'Send to': JSON.stringify({ via: 'slack', conversation: 'CEXAMPLE01', kind: 'public', mode: 'thread', root: '1700000000.000100', outside: true, name: 'charts-squad' }) });
  await ps.reread(); await ps.show(JUNO); await ps.w(600); await ps.btn('review').click(); await ps.w(800);
  say('reviewed as outside: Send outside', /^Send outside/.test(await ps.foot()), await ps.foot());
  await v.evaluate(() => { window.__slackAnswer = () => 'Something else'; });
  await ps.w(4 * 60e3); await ps.reread(); await ps.w(1500);
  say('… then not confirmed any more: Review again, and why', /^Review/.test(await ps.foot()) && /Can’t confirm/.test(await ps.foot()), await ps.foot());
  await ps.close();
  await pu.close(); await pi.close();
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
  say('a read shows it as sent, with Update Fetch', /^Sent Update Fetch Fetch couldn’t save that\.$/.test(await p.foot()), await p.foot());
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
  say('… Settings > Drafts says to run /fetch:update, and offers nothing to change', /To send from here, tell Claude “allow sending”\./.test(await page.locator('#settings [data-sending]').innerText()) && (await page.locator('#settings [data-send-mode]').count()) === 0);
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
  say('chosen on another device: off here, and nothing here shows or offers it', !/another device|Use here|Everyone ·/.test(await r.locator('#settings [data-sending]').innerText()) && (await r.locator('#settings [data-send-mode]').getAttribute('value')) === 'off' && (await r.locator('#settings [data-send-here]').count()) === 0);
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
  say('reduced motion: no ring, the seconds in digits', (await p.btn('undo').evaluate((b) => getComputedStyle(b.querySelector('.send-ring')).display)) === 'none' && /^Undo [45]$/.test(await p.foot()), await p.foot());
  await p.btn('undo').click(); await p.close();
});

/* ---------- the second round: keys, leaving while checked, a late Undo, the walk, screen readers, review, why not, faces, Settings ---------- */
const slowChecks = (p) => p.page.evaluate(() => { window.__notionDelay = { fetch: 3000 }; });
check('send: ⌘Z and Escape stop it, in the hold and in its checks, without "Nothing to undo"', async () => {
  const p = await open(), { page } = p;
  await p.show(JUNO); await p.w(600);
  await p.btn('send').click(); await p.w(1000);
  await page.keyboard.press('ControlOrMeta+z'); await p.w(300);
  const said = await p.toasts();
  say('⌘Z in the hold: Send is back, and not Nothing to undo', (await p.foot()) === 'Send' && !/Nothing to undo/.test(said), `${await p.foot()} / ${said}`);
  await p.w(8000);
  say('… nothing sent', (await p.sent()).length === 0);
  for (const key of ['ControlOrMeta+z', 'Escape']) {
    await slowChecks(p); await p.w(600);
    await p.btn('send').click(); await p.w(5300);
    const was = await p.foot();
    await page.keyboard.press(key); await p.w(300);
    const told = await p.toasts(); await p.w(15e3);
    say(`${key} just after the hold: nothing sent, Send is back, not Nothing to undo`, was === 'Sending' && (await p.sent()).length === 0 && (await p.foot()) === 'Send' && !/Nothing to undo/.test(told), `${was} / ${await p.foot()} / ${told}`);
  }
  await p.close();
});

check('send: leaving while it is checked sticks, coming back sends nothing, said once', async () => {
  const p = await open(), { page } = p;
  await p.show(JUNO); await p.w(600); await slowChecks(p);
  await p.btn('send').click(); await p.w(5300);
  await page.locator('#card [data-do="close"]').click(); await p.w(300);
  const told = await p.toasts();
  await p.show(JUNO); await p.w(15e3);
  say('left just after the hold and back before the checks end: nothing sent', (await p.sent()).length === 0, JSON.stringify(await p.sent()));
  say('… Not sent said once', (told.match(/Not sent/g) || []).length === 1 && !/Not sent/.test(await p.toasts()), `${told} / ${await p.toasts()}`);
  await p.w(600); await slowChecks(p);
  await p.btn('send').click(); await p.w(5300);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))); await p.w(15e3);
  say('pagehide just after the hold: nothing sent', (await p.sent()).length === 0);
  await p.close();
});

check('send: an Undo pressed on the hold that lands just after it ended is a Cancel', async () => {
  const p = await open(), { page } = p;
  await p.show(JUNO); await p.w(600); await slowChecks(p);
  await p.btn('send').click(); await p.w(4850);
  const b = await p.btn('undo').boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
  await p.w(400);
  const between = await p.foot();
  await page.mouse.up(); await p.w(15e3);
  say('the hold ended under the press , and the press stopped it: nothing sent', between === 'Sending' && (await p.sent()).length === 0 && (await p.foot()) === 'Send', `${between} / ${await p.foot()}`);
  await p.close();
});

check('send: a press just after the hold ended, on the Sending that took Undo’s place, is a Cancel', async () => {
  const p = await open(), { page } = p;
  await p.show(JUNO); await p.w(600); await slowChecks(p);
  await p.btn('send').click(); await p.w(4850);
  const b = await p.btn('undo').boundingBox();
  await page.mouse.move(b.x + 12, b.y + b.height / 2); await p.w(450);
  const under = await p.foot();
  await page.mouse.down(); await page.mouse.up(); await p.w(15e3);
  say('Undo aimed at a moment too late still stops it: nothing sent', under === 'Sending' && (await p.sent()).length === 0 && (await p.foot()) === 'Send', `${under} / ${await p.foot()}`);
  await p.w(600); await slowChecks(p);
  await p.btn('send').click(); await p.w(6500);
  await page.mouse.down(); await page.mouse.up(); await p.w(15e3);
  say('… a press on Sending later is nothing: it is sent', (await p.sent()).length === 1, await p.foot());
  await p.close();
});

check('send: in a walk, a toast says it went', async () => {
  const p = await open(), { page } = p;
  await page.locator('.nav-i[data-arg=work]').click(); await p.w();
  await page.locator('[data-do=walkband][data-arg="work:focus:ready"]').click(); await p.w(500);
  for (let i = 0; i < 12 && !(await p.btn('send').count()); i++) { await page.keyboard.press('j'); await p.w(400); }
  await p.w(600); await p.btn('send').click(); await holdOut(p); await p.w(1500);
  const told = await p.toasts();
  say('the walk moved on, and the toast says Sent. Waiting on Juno, with no Undo', (await p.sent()).length === 1 && /Sent\. Waiting on Juno/.test(told) && (await page.locator('ui-toast button', { hasText: 'Undo' }).count()) === 0, told);
  await p.close();
});

check('send: screen readers hear the start and the outcome once, and the focus stays somewhere', async () => {
  const p = await open(), { page } = p;
  await p.show(JUNO); await p.w(600);
  const voice = () => page.evaluate(() => { const v = document.getElementById('send-voice'); return v ? `${v.getAttribute('aria-live')}|${v.textContent}` : 'none'; });
  say('a polite live region is on the page before anything is said', /^polite\|/.test(await voice()));
  await page.evaluate(() => { window.__voice = document.getElementById('send-voice'); });
  await p.btn('send').click(); await p.w(300);
  say('Undo is named Undo sending to #charts-squad', (await p.btn('undo').getAttribute('aria-label')) === 'Undo sending to #charts-squad');
  say('… the start is said', /^polite\|Sending to #charts-squad in 5 seconds/.test(await voice()), await voice());
  await holdOut(p); await p.w(1500);
  say('… then Sent, in the same region', /^polite\|Sent\. Waiting on Juno$/.test(await voice()) && (await page.evaluate(() => window.__voice === document.getElementById('send-voice'))), await voice());
  const at = await page.evaluate(() => { const a = document.activeElement; return a === document.body || !a ? 'body' : a.matches('.send-b[data-state="done"]') ? 'sent' : a.id; });
  say('… and the focus is on Sent or the card title, never on nothing', ['sent', 'card-title'].includes(at), at);
  await p.close();
});

check('send: review says where it goes and brings the header into view; a phone keeps the hold clear of its bar', async () => {
  const p = await open({ mode: 'everyone' }), { page } = p;
  await p.show(VENUE); await p.w(600);
  await page.evaluate(() => { for (const el of document.querySelectorAll('[data-pane]')) el.scrollTop = 1e5; });
  await p.btn('review').click(); await p.w(400);
  const inView = await page.evaluate(() => { const r = document.querySelector('#card .prep[data-ready] .dest').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
  say('Review: every address in the header, lit and in view', /bookings@example\.com/.test(await p.head()) && (await page.locator('#card .prep[data-review]').count()) === 1 && inView, await p.head());
  await p.close();
  const q = await open({ width: 390 });
  await q.show(JUNO); await q.w(600);
  await q.btn('send').click(); await q.w(400);
  const clear = await q.page.evaluate(() => { const say = document.querySelector('#card .prep[data-ready] .send-b').getBoundingClientRect(), bars = [...document.querySelectorAll('.f-bar.acts, .tray')].map((b) => b.getBoundingClientRect()).filter((r) => r.height); return bars.every((b) => say.bottom <= b.top || say.top >= b.bottom) && say.bottom <= innerHeight; });
  say('390 px: Undo is not under the bottom bar during the hold', clear);
  await q.btn('undo').click(); await q.close();
});

check('send: a card that cannot send says why, in one quiet line', async () => {
  const p = await open({ mode: 'everyone' }), { page } = p;
  const prep = await p.prepOf(JUNO);
  const line = async (text, want) => {
    await p.setPrep(prep, { Text: text }); await p.reread(); await p.show('Tidy the icon set'); await p.show(JUNO);
    const f = await p.foot();
    say(`${want}`, f.includes(want) && (await p.btn('send').count()) === 0 && /Save draft/.test(f), f);
  };
  await line('x'.repeat(5200), 'Too long to send from here');
  await line('Could @channel check the contrast?', 'Has a mention or link Slack would change');
  await line('Let’s ship option two‮, Juno.', 'Has characters that can’t be sent from here');
  await p.setPrep(prep, { Text: 'Let’s ship option two, Juno.' });
  await page.evaluate(() => { window.__conversations = {}; });
  await p.reread(); await p.show('Tidy the icon set'); await p.w(200e3); await p.show(JUNO);
  say('a conversation the owner is not in: it doesn’t match', (await p.foot()).includes('Doesn’t match a conversation you’re in'), await p.foot());
  await page.evaluate(() => { window.__slackAnswer = () => 'Something else'; });
  await p.show('Tidy the icon set'); await p.w(200e3); await p.show(JUNO);
  say('a conversation the page cannot read: Can’t confirm who this reaches', (await p.foot()).includes('Can’t confirm who this reaches'), await p.foot());
  await p.close();
  const q = await open({ mode: 'inside' });
  const todo = await q.page.evaluate((t) => Object.values(window.__notionRows)[0].find((r) => r.Title === t)?.url, JUNO);
  await q.page.evaluate((u) => Object.assign(Object.values(window.__notionRows)[0].find((r) => r.url === u), { Status: 'Waiting', 'Waiting on': 'Juno Brandt' }), todo);
  await q.reread(); await q.show(JUNO);
  say('a reply to a to-do already waiting: Already waiting on Juno', (await q.foot()).includes('Already waiting on Juno') && (await q.btn('send').count()) === 0, await q.foot());
  await q.close();
});

check('send: no face beside a checked name that is someone else\'s', async () => {
  const p = await open(), { page } = p;
  const prep = await p.prepOf(SAM);
  await p.setPrep(prep, { 'Send to': JSON.stringify({ via: 'slack', conversation: 'DEXAMPLE02', kind: 'dm', mode: 'post', outside: false, name: 'Sam Ito' }) });
  await p.reread(); await p.show(SAM);
  say('a DM whose checked name is the person: their face', (await p.btn('send').count()) === 1 && (await page.locator('#card .prep[data-ready] .dest .k-avatar').count()) === 1, await p.head());
  await p.setPrep(prep, { To: 'Juno Brandt' }); await p.reread(); await p.show('Tidy the icon set'); await p.show(SAM);
  say('… the agent naming someone else: Sam Ito shown, no face', /Sam Ito/.test(await p.head()) && (await page.locator('#card .prep[data-ready] .dest .k-avatar').count()) === 0, await p.head());
  await p.w(600); await p.btn('send').click(); await holdOut(p); await p.w(1500);
  say('… nor on the Sent card', (await page.locator('#card .prep[data-sent]').count()) === 1 && (await page.locator('#card .prep[data-sent] .dest .k-avatar').count()) === 0);
  await p.close();
});

check('send: company domains keep a refused entry to correct, and the focus; the help line follows the choice', async () => {
  const p = await open({ mode: null, there: null }), { page } = p;
  await page.keyboard.press(','); await p.w(1500);
  const box = page.locator('#settings [data-sending]'), input = page.locator('#settings [data-domains] input');
  const help = () => page.locator('#settings #st-send_mode-h').innerText();
  say('Off: Inside only is a good start.', (await help()) === 'Inside only is a good start.', await help());
  await page.locator('#settings [data-send-mode] ui-toggle[value="inside"] button').click(); await p.w(800);
  say('a choice keeps the focus on the toggle', await page.evaluate(() => document.activeElement?.closest('ui-toggle')?.getAttribute('value')) === 'inside');
  say('on with no domain: Add your company’s domain to send email.', (await help()) === 'Add your company’s domain to send email.', await help());
  await input.click(); await input.fill('gmail.com'); await p.w(200); await page.keyboard.press('Enter'); await p.w(400);
  const kept = await input.inputValue(), why = await box.locator('.st-bad').innerText();
  const covered = await page.evaluate(() => { const b = document.querySelector('#settings [data-sending] .st-bad').getBoundingClientRect(), c = document.querySelector('#settings [data-domains] ui-combobox-content'); if (!c || c.hidden || !c.getBoundingClientRect().height) return false; const r = c.getBoundingClientRect(); return !(r.bottom <= b.top || r.top >= b.bottom || r.right <= b.left || r.left >= b.right); });
  say('a refused domain stays in the field, its reason below and not covered, the focus in the field', kept === 'gmail.com' && /personal mail domain/.test(why) && !covered && (await page.evaluate(() => !!document.activeElement?.closest('[data-domains]'))), `${kept} / ${why} / covered ${covered}`);
  await input.fill('example.org'); await p.w(200); await page.keyboard.press('Enter'); await p.w(800);
  say('an added domain: a chip, the field empty and still in focus', (await page.locator('#settings [data-domains] ui-combobox-chip').count()) === 1 && (await page.evaluate(() => document.activeElement?.matches('#settings [data-domains] input'))) && !(await input.inputValue()));
  say('inside with a domain: Colleagues in one press. Save draft for everyone else.', (await help()) === 'Colleagues in one press. Save draft for everyone else.', await help());
  await page.locator('#settings [data-send-mode] ui-toggle[value="everyone"] button').click(); await p.w(800);
  say('everyone: Colleagues in one press. Everyone else after a review.', (await help()) === 'Colleagues in one press. Everyone else after a review.', await help());
  await p.close();
});

check('send: Settings waits for a slow list of allowed tools, and never asks for a permission already given', async () => {
  const p = await open({ mode: null, there: null }), { page } = p;
  await page.evaluate(() => { window.__listDelay = 2000; });
  await page.keyboard.press(','); await p.w(1200);
  const box = page.locator('#settings [data-sending]'), mode = page.locator('#settings [data-send-mode]');
  say('while the list is read: the choice, not yet to press, and no "allow sending"', !/allow sending/.test(await box.innerText()) && (await mode.getAttribute('disabled')) !== null, (await box.innerText()).replace(/\s+/g, ' '));
  await p.w(2500);
  say('once it answers, with Settings still open: Off / Inside only / Everyone, ready to press', (await mode.count()) === 1 && (await mode.getAttribute('disabled')) === null && !/allow sending/.test(await box.innerText()), (await box.innerText()).replace(/\s+/g, ' '));
  await page.locator('#settings [data-send-mode] ui-toggle[value="inside"] button').click(); await p.w(1000);
  say('… and it turns on', (await mode.getAttribute('value')) === 'inside');
  await p.close();
  const p2 = await open({ mode: null, there: null }), q = p2.page, box2 = q.locator('#settings [data-sending]');
  await q.evaluate(() => { window.__listEmpty = 50; });
  await q.keyboard.press(','); await p2.w(3000);
  say('a list that comes back empty says nothing about permission', !/allow sending/.test(await box2.innerText()), (await box2.innerText()).replace(/\s+/g, ' '));
  await q.evaluate(() => { window.__listEmpty = 0; }); await p2.w(33e3);
  say('… it is asked again by itself, and the choice is ready', (await q.locator('#settings [data-send-mode]').getAttribute('disabled')) === null);
  await p2.close();
});

check('send: Settings is read though Notion refuses the lists, and Everyone asks for a domain only for one press', async () => {
  const refuse = `if (sessionStorage.getItem('refuse')) Object.defineProperty(window, '__notionFail', { get: () => ({ tool: 'query-data-sources', code: 'tool_error' }), set() {} });`;
  const { ctx, page } = await openStandIn(browser, { query: '?send', init: refuse, listen, trackAdopts: true });
  await pass(page, 3000); await page.evaluate(() => sessionStorage.setItem('refuse', '1')); await page.reload(); await pass(page, 5000);
  await page.keyboard.press(','); await pass(page, 2500);
  const body = () => page.locator('#settings .st-body').first().innerText().then((t) => t.replace(/\s+/g, ' '));
  say('the last visit shown, the lists refused: the settings are read all the same', !/Reading your settings/.test(await body()) && (await page.locator('#settings .st-body .st-row').count()) > 3, await body());
  await page.locator('#settings [data-send-mode] ui-toggle[value="everyone"] button').click(); await pass(page, 1000);
  const help = await page.locator('#settings #st-send_mode-h').innerText();
  say('Everyone with no domain: Add your company’s domain to email colleagues in one press.', help === 'Add your company’s domain to email colleagues in one press.', help);
  await ctx.close();
});

check('send: one button through it all: its place and width stay, nothing around it moves, checks run in the hold', async () => {
  for (const [name, title, o] of [['desktop', JUNO, {}], ['phone', JUNO, { width: 390 }], ['outside', VENUE, { mode: 'everyone' }]]) {
    const p = await open(o), { page } = p;
    await page.evaluate(() => { window.__listDelay = 900; window.__notionDelay = { fetch: 900, 'notion-update-page': 1000 }; });
    await p.show(title); await p.w(5000);
    if (name === 'outside') { await p.btn('review').click(); await p.w(800); }
    const at = () => page.evaluate(() => { const r = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round); }; return JSON.stringify([r('#card .send-b'), r('#card .prep[data-ready]'), r('#card-title')]); });
    const was = await at(), seen = new Set(), faces = [];
    await p.btn(name === 'outside' ? 'outside' : 'send').click();
    for (let t = 0; t < 16000; t += 200) { await p.w(200); seen.add(await at()); const f = await p.foot(); if (faces.at(-1) !== f) faces.push(f); }
    say(`${name}: Undo, Sending, Sent, and nothing else is said`, faces.join(' > ') === 'Undo > Sending > Sent', faces.join(' > '));
    say('… the button, its card and the title never move or change size', seen.size === 1 && seen.has(was), `${was} / ${[...seen].join(' / ')}`);
    const calls = await page.evaluate(() => { const c = window.__notionCalls, sent = c.findIndex((x) => /send_message$/.test(x.tool)), mark = c.findIndex((x) => x.tool === 'notion-update-page' && x.input.properties?.State === 'Sending'); return { gap: c[sent].at - c[mark].at, between: c.slice(mark + 1, sent).map((x) => x.tool).sort().join() }; });
    say('… once the draft is marked, only the draft and the to-do are read again before it goes', calls.between === 'fetch,fetch' && calls.gap < 3500, JSON.stringify(calls));
    say('… the waiting line is held back while the card is in view', (await page.locator('#card .cue[data-tone="waiting"]').count()) === 0);
    if (name === 'phone') { await p.close(); continue; }
    await p.show('Tidy the icon set'); await p.show(title);
    say('… and is there when the owner comes back', (await page.locator('#card .cue[data-tone="waiting"]').count()) === 1);
    await p.close();
  }
  const p = await open(), { page } = p;
  await p.show(JUNO); await p.w(600);
  await p.setPrep(await p.prepOf(JUNO), { Text: 'Teal it is, Juno.' });
  await p.btn('send').click(); await p.w(2500);
  say('a draft that changed is said during the hold, not after it', /Not sent\. The draft or to-do changed\./.test(await p.foot()) && (await p.btn('undo').count()) === 0, await p.foot());
  const focusOn = () => page.evaluate(() => { const a = document.activeElement; return a && a !== document.body && a.closest('#card') ? (a.matches('[data-send="send"],[data-send="outside"]') ? 'send' : 'card') : 'lost'; });
  say('… the focus stays on the card, never on Send', (await focusOn()) === 'card', await focusOn());
  await p.setPrep(await p.prepOf(JUNO), { Text: 'Let’s ship option two, Juno.' }); await p.reread(); await p.show('Tidy the icon set'); await p.show(JUNO); await p.w(600);
  await page.evaluate(() => { window.__sendFault = { code: 'blocked_by_policy' }; });
  await p.btn('send').focus(); await page.keyboard.press('Enter'); await holdOut(p); await p.w(2000);
  say('… nor is it lost when a send is refused after the hold', /Not sent\./.test(await p.foot()) && (await focusOn()) === 'card', `${await p.foot()} / ${await focusOn()}`);
  await p.close();
});

await run();
const logged = errors();
if (isQuiet() && !fails() && !logged.length) console.log(`ok   send.mjs (${oks()} checks, no errors logged)`);
else console.log(logged.length ? `ERRORS\n${[...new Set(logged)].join('\n')}` : 'no errors logged');
await browser.close();
process.exit(fails() || logged.length ? 1 : 0);
