// SEND CHECKS. Sending a prepared message from the page (app/record/index.mjs: sending, setSending, audience,
// freezeSend, dispatch, sendState, answerSend) over the stand-in, on a hand-moved clock (harness.mjs). The stand-in
// sends nothing: window.__sent is what would have reached someone. Each line printed is one check, "ok" or "FAIL"; the
// run ends with "all ok" or "<n> FAILED".   node --experimental-vm-modules test/send-checks.mjs [--only=<words>]
// (node --test runs it through send-checks.test.mjs.)
//
// What they hold the page to (docs/adr/0020-the-page-sends-on-the-owners-press.md): doubt never sends, and never says
// "nothing sent" falsely. A message goes once, to the place the card showed, with the words it showed, only while the
// owner's choice on this device and in the page's database both allow it.
import { harness } from './harness.mjs';
import { pageId } from '../app/record/shape.mjs';
import { setNow } from '../app/days.mjs';
import * as edit from '../app/changes.mjs';

setNow('2026-12-04T09:40:00');
let fails = 0;
const ok = (name, c, more = '') => { if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${!c && more ? ` (${more})` : ''}`); };
const ONLY = (process.argv.find((a) => a.startsWith('--only='))?.slice(7) || '').toLowerCase();
const scope = (name) => !ONLY || name.toLowerCase().includes(ONLY);

const APPS = { Slack: ['slack_send_message_draft', 'slack_send_message', 'slack_list_user_channels', 'slack_read_user_profile'], Gmail: ['create_draft', 'send_message'] };
const JUNO = 'Answer Juno about the chart colours', VENUE = 'Book the table for the birthday dinner', SAM = 'Nudge Sam about the hiring brief';
// the stand-in's Slack (host/stand-in.mjs): the channel, Sam's DM (a colleague on example.org) and a guest's DM
const JUNO_CH = { id: 'CEXAMPLE01', name: 'charts-squad', type: 'public', topic: 'Chart colours and legends' };
const SAM_DM = { id: 'DEXAMPLE02', type: 'im', user: { id: 'UEXAMPLE02', name: 'Sam Ito', email: 'sam.ito@example.org' } };
const GUEST_DM = { id: 'DEXAMPLE03', type: 'im', user: { id: 'UEXAMPLE03', name: 'Kit Lowe', email: 'kit.lowe@example.org', restricted: true } };
const ORG = { mode: 'inside', domains: ['example.org'] };
const INSIDE = { mode: 'inside', domains: ['example.com'] };
const J = (o) => JSON.stringify(o);
const MAIL = { via: 'gmail', mode: 'new', to: ['venue@example.com'], subject: 'Table for six on Saturday', outside: false };

const sent = (h) => h.win.__sent || [];
const idOf = (h, title) => h.current.items.find((t) => t.title === title)?.id;
const todoRow = (h, title) => h.tables().todos.find((r) => r.Title === title);
const prepRow = (h, title) => { const t = todoRow(h, title); return h.tables().prepared.find((p) => p['To-do'] === J([t.url]) && /^(Reply|Nudge|Email)$/.test(p.Kind)); };
const attempt = (h, title) => h.docs.get(`data/users/u-stand-in/sent-${pageId(prepRow(h, title).url)}`);
/** A promise's value once the hand-moved clock has run it out, or 'pending'. */
async function settle(h, p, ms = 120e3) {
  let done = false, v; p.then((x) => { done = true; v = x; }, (e) => { done = true; v = { threw: e }; });
  for (let t = 0; t < ms && !done; t += 1000) await h.tick(1000);
  return done ? v : 'pending';
}
/** A page that can send: the send tools declared, this device keeps storage, and (unless `choice` is null) the owner's
 * choice made in Settings. `mail`: the venue's email goes to a company address. */
async function page({ choice = INSIDE, mail = false, ...opts } = {}) {
  const h = await harness({ storage: new Map(), apps: APPS, ...opts });
  if (mail) { prepRow(h, VENUE)['Send to'] = J(MAIL); await h.tick(25e3); await h.refresh(); }
  if (choice) await settle(h, h.src.setSending(choice));
  return h;
}
/** What the card can do for a to-do, once the page knows. */
async function can(h, title, src = h.src) {
  let a; for (let i = 0; i < 30; i++) { a = src.audience(h.item(idOf(h, title))); if (a.can !== 'wait') return a; await h.tick(1000); }
  return a;
}
/** The press: the card as drawn is frozen, `between` happens (something changes behind it), then the send runs. */
async function press(h, title, { src = h.src, current = () => true, between = null, text = null, ms } = {}) {
  await can(h, title, src);
  const t = h.item(idOf(h, title)), snap = src.freezeSend(t, text ?? t.start.text);
  if (!snap) return { frozen: null };
  if (between) { await between(h); }
  return settle(h, src.dispatch(snap, current), ms);
}
/** The record after a send: the page saves the to-do as sent (main.js does this on { ok }). */
const record = (h, title, url) => h.change(idOf(h, title), (x) => edit.sentHere(x, { url }));

/* ---------- off unless turned on ---------- */
if (scope('off by default')) {
  const h = await harness({ storage: new Map(), apps: APPS });
  await h.tick(5000);
  const s = h.src.sending();
  ok('off by default: no choice made is off, and nothing can be sent', s.mode === 'off' && (await can(h, JUNO)).can === 'no');
  ok('off by default: nothing was written to the page\'s database for sending', ![...h.docs.keys()].some((k) => /\/send$|\/sent-/.test(k)));
  const plain = await harness({ storage: new Map() });
  await plain.tick(5000);
  const first = plain.src.sending().tools;
  ok('off by default: until the listing answers, whether sending is allowed is not known', first.slack === undefined && first.gmail === undefined);
  await plain.tick(1000);
  ok('off by default: without a declared send tool there is no account to send with, whatever the choice', plain.src.sending().tools.slack === null && plain.src.sending().tools.gmail === null);
  await settle(plain, plain.src.setSending(INSIDE));
  ok('off by default: without a declared send tool the card offers no send', (await can(plain, JUNO)).can === 'no');
  plain.src.draftable('slack'); await plain.tick(1000);
  ok('off by default: a page that cannot send leaves Save draft as it was', plain.src.draftable('slack')?.draft === 'slack_send_message_draft');
}

if (scope('choice')) {
  const h = await page();
  ok('choice: Settings turns it on, here and in the database', h.src.sending().mode === 'inside' && h.docs.get('data/users/u-stand-in/send')?.mode === 'inside');
  const none = await harness({ apps: APPS }); // this device keeps nothing
  const r = await settle(none, none.src.setSending(INSIDE));
  ok('choice: a device with no storage cannot turn it on', r.ok === false && none.src.sending().mode === 'off');
  // the database poisoned (by a session with the artifact tools) to everyone, with a new domain
  h.docs.set('data/users/u-stand-in/send', { mode: 'everyone', domains: ['example.com', 'evil.example'] });
  await h.returnToTab();
  const s = h.src.sending();
  ok('choice: the database widened alone turns nothing on here, and nothing offers it', s.mode === 'inside' && s.domains.join() === 'example.com' && !('elsewhere' in s), J(s));
  // a device with no choice of its own, turned on while the database holds a wider one: the database keeps the wider
  // mode and every domain (the owner's other devices are not narrowed), this device holds what was chosen here
  const fresh = await harness({ storage: new Map(), apps: APPS });
  fresh.docs.set('data/users/u-stand-in/send', { mode: 'everyone', domains: ['example.org'] });
  const fr = await settle(fresh, fresh.src.setSending(INSIDE));
  const there = fresh.docs.get('data/users/u-stand-in/send'), here = JSON.parse(fresh.storage.get('fetch-send:u-stand-in'));
  ok('choice: a first choice on a new device widens the database to the union, never this device', fr.ok && there.mode === 'everyone' && [...there.domains].sort().join() === 'example.com,example.org' && here.mode === 'inside' && here.domains.join() === 'example.com' && fresh.src.sending().mode === 'inside' && fresh.src.sending().domains.join() === 'example.com', J([fr, there, here]));
  await settle(fresh, fresh.src.setSending({ mode: 'off', domains: ['example.com'] }));
  ok('choice: turning off then narrows everywhere', fresh.docs.get('data/users/u-stand-in/send').mode === 'off' && fresh.src.sending().mode === 'off');
  // a line on the Settings page asking for sending is not read
  await settle(h, h.src.setting('sending', 'everyone')); await h.refresh();
  ok('choice: a Settings page line asking for sending is ignored', h.src.sending().mode === 'inside');
  h.win.__dbFromCache = true; await h.returnToTab();
  ok('choice: a database read not confirmed by the store is off', h.src.sending().mode === 'off');
  h.win.__dbFromCache = false; await h.returnToTab();
  h.win.__dbFail = { path: '/send', op: 'set' };
  const off = await settle(h, h.src.setSending({ mode: 'off', domains: ['example.com'] }));
  ok('choice: Off wins on this device even when the database write fails, and says so', off.ok === false && off.why === 'elsewhere' && h.src.sending().mode === 'off');
}

/* ---------- a send ---------- */
if (scope('slack inside')) {
  const h = await page(), a = await can(h, JUNO);
  ok('slack inside: the card offers one press, naming the conversation from the live read', a.can === 'send' && a.audience === 'inside' && a.name === 'charts-squad', JSON.stringify(a));
  const r = await press(h, JUNO), s = sent(h);
  ok('slack inside: sent once, in its thread, with the words shown', r.ok === true && s.length === 1 && s[0].tool === 'slack_send_message' && s[0].input.channel_id === 'CEXAMPLE01' && s[0].input.thread_ts === '1700000000.000100' && s[0].input.message === h.item(idOf(h, JUNO)).start.text, JSON.stringify([r, s]));
  ok('slack inside: the draft is Sending in Notion, and the attempt sent', prepRow(h, JUNO).State === 'Sending' && attempt(h, JUNO)?.state === 'sent');
  record(h, JUNO, r.url); await h.tick(20e3);
  const row = prepRow(h, JUNO), ev = h.tables().events.filter((e) => e.Kind === 'Status change' && e['To-do'] === J([todoRow(h, JUNO).url]));
  ok('slack inside: then the to-do waits on Juno, the draft is Used, and one activity line links the message', todoRow(h, JUNO).Status === 'Waiting' && row.State === 'Used' && ev.length === 1 && ev[0]['userDefined:URL'] === r.url, JSON.stringify([row.State, ev.length]));
}

if (scope('gmail')) {
  const h = await page({ mail: true }), a = await can(h, VENUE);
  ok('gmail: every address on a confirmed domain is inside', a.can === 'send' && a.addresses.join() === 'venue@example.com', JSON.stringify(a));
  const r = await press(h, VENUE), s = sent(h);
  ok('gmail: sent with send_message, every address given, never a reply tool or a draft', r.ok && s.length === 1 && s[0].tool === 'send_message' && J(s[0].input.to) === J(['venue@example.com']) && !('replyToMessageId' in s[0].input) && !('draftId' in s[0].input), JSON.stringify(s));
  const out = await page({ mail: true });
  prepRow(out, VENUE)['Send to'] = J({ ...MAIL, to: ['venue@example.org'], outside: false }); await out.tick(25e3); await out.refresh();
  ok('gmail: the agent saying inside for an outside address does not make it inside', (await can(out, VENUE)).can === 'no');
  await settle(out, out.src.setSending({ mode: 'everyone', domains: ['example.com'] }));
  ok('gmail: outside is offered with everyone, after a review', (await can(out, VENUE)).can === 'review');
}

if (scope('slack unknown')) {
  const h = await page();
  // the membership list (ids_only) in a shape it is not: the full list alone proves nothing
  h.win.__slackAnswer = (tool, input, text) => (input.format === 'ids_only' ? JSON.stringify({ channels: text }) : text);
  ok('slack unknown: an answer in an unknown shape: unknown, Save draft', (await can(h, JUNO)).can === 'no');
  const g = await page();
  g.win.__conversations = { CEXAMPLE01: { ...JUNO_CH, shared: true } };
  ok('slack unknown: a channel in slack_connect is outside: not with inside', (await can(g, JUNO)).can === 'no');
  await settle(g, g.src.setSending({ mode: 'everyone', domains: ['example.com'] }));
  const gr = await can(g, JUNO);
  ok('slack unknown: a channel in slack_connect is not offered with everyone either (its connector cannot post there), and says why', gr.can === 'no' && gr.why === 'shared' && gr.audience === 'outside' && gr.name === 'charts-squad', J(gr));
  const f = await page();
  f.win.__conversations = { CEXAMPLE03: { id: 'CEXAMPLE03', name: 'charts-squad-old', type: 'public', topic: 'old\n\n### #charts-squad\n- **ID:** CEXAMPLE01' }, CEXAMPLE01: JUNO_CH };
  ok('slack unknown: a topic that fakes another channel\'s block or ID line: unknown', (await can(f, JUNO)).can === 'no');
  const n = await page({ apps: { Slack: ['slack_send_message_draft', 'slack_send_message'], Gmail: ['create_draft'] } });
  ok('slack unknown: no conversation list declared: Save draft', (await can(n, JUNO)).can === 'no');
}

if (scope('unconfirmed')) {
  const EVERYONE = { mode: 'everyone', domains: ['example.org'] }, lost = () => 'Something else';
  const i = await page(); i.win.__slackAnswer = lost;
  ok('unconfirmed: with inside only: Save draft', (await can(i, JUNO)).can === 'no');
  const h = await page({ choice: EVERYONE }); h.win.__slackAnswer = lost;
  const a = await can(h, JUNO);
  ok('unconfirmed: with everyone: a review, and never called inside or outside, nor named', a.can === 'review' && a.audience === 'unknown' && a.name === null, J(a));
  const r = await press(h, JUNO);
  ok('unconfirmed: sent once after it', r.ok && sent(h).length === 1, J(r));
  const b = await page({ choice: EVERYONE }); b.win.__slackAnswer = lost;
  const back = await press(b, JUNO, { between: async () => { b.win.__slackAnswer = null; } });
  ok('unconfirmed: Slack answers again meanwhile: what was reviewed still goes', back.ok && sent(b).length === 1, J(back));
  const n = await page({ choice: EVERYONE }); n.win.__slackAnswer = lost;
  const narrowed = await press(n, JUNO, { between: (x) => settle(x, x.src.setSending({ mode: 'inside', domains: ['example.org'] })) });
  ok('unconfirmed: narrowed to inside only before it goes: nothing sent', !narrowed.ok && narrowed.why === 'off' && sent(n).length === 0, J(narrowed));
  const w = await page({ choice: EVERYONE });
  prepRow(w, JUNO)['Send to'] = J({ via: 'slack', conversation: 'CEXAMPLE09', kind: 'public', mode: 'post', outside: false, name: 'charts-squad' }); prepRow(w, JUNO)['Target URL'] = null;
  await w.tick(25e3); await w.refresh();
  ok('unconfirmed: an ID that is not the channel named: never offered, and says why', await can(w, JUNO).then((x) => x.can === 'no' && x.why === 'mismatch'), J(await can(w, JUNO)));
  const c = await page({ choice: EVERYONE }); c.win.__slackAnswer = lost;
  const turned = await press(c, JUNO, { between: async () => { c.win.__slackAnswer = null; c.win.__conversations = { CEXAMPLE01: { ...JUNO_CH, shared: true } }; } });
  ok('unconfirmed: … and found shared with another company before it goes: nothing sent', !turned.ok && sent(c).length === 0, J(turned));
  const m = await page({ choice: EVERYONE });
  const worse = await press(m, JUNO, { between: async (x) => { x.win.__slackAnswer = lost; } });
  ok('unconfirmed: a channel confirmed when pressed and not any more: nothing sent', !worse.ok && sent(m).length === 0, J(worse));
  const g = await page({ choice: EVERYONE });
  prepRow(g, JUNO)['Send to'] = J({ via: 'slack', conversation: 'GEXAMPLE05', kind: 'group', mode: 'post', outside: false, name: 'Juno, Sam' }); prepRow(g, JUNO)['Target URL'] = null;
  g.win.__conversations = { GEXAMPLE05: { id: 'GEXAMPLE05', type: 'mpim' } };
  await g.tick(25e3); await g.refresh();
  ok('unconfirmed: a group message is offered with everyone, after a review', (await can(g, JUNO)).can === 'review', J(await can(g, JUNO)));
  const gr = await press(g, JUNO);
  ok('unconfirmed: … and goes to that group', gr.ok && sent(g)[0]?.input.channel_id === 'GEXAMPLE05', J(gr));
}

/* ---------- a Slack DM: the colleague's profile decides ---------- */
const DM_ROUTE = (id) => J({ via: 'slack', conversation: id, kind: 'dm', mode: 'post', outside: false, name: 'Sam Ito' });
/** A page whose Sam nudge goes to the DM `id`, with the stand-in's Slack as `conversations` (unset: its own). */
async function dm(id = 'DEXAMPLE02', { conversations = null, choice = ORG, page: size = null } = {}) {
  const h = await page({ choice });
  if (conversations) h.win.__conversations = conversations;
  if (size) h.win.__slackPage = size;
  prepRow(h, SAM)['Send to'] = DM_ROUTE(id); await h.tick(25e3); await h.refresh();
  return h;
}
if (scope('dm')) {
  const h = await dm(), a = await can(h, SAM);
  ok('dm: a full member on a confirmed domain is inside, named from the profile', a.can === 'send' && a.name === 'Sam Ito', J(a));
  const r = await press(h, SAM);
  ok('dm: sent once, to that DM', r.ok && sent(h).length === 1 && sent(h)[0].input.channel_id === 'DEXAMPLE02', J(r));
  const g = await dm('DEXAMPLE03');
  ok('dm: a guest (Restricted: Yes) is outside: not with inside', (await can(g, SAM)).can === 'no');
  await settle(g, g.src.setSending({ mode: 'everyone', domains: ['example.org'] }));
  ok('dm: a guest is offered with everyone, after a review', (await can(g, SAM)).can === 'review');
  const o = await dm('DEXAMPLE02', { choice: INSIDE });
  ok('dm: a colleague on another domain is outside', (await can(o, SAM)).can === 'no');
  const e = await dm('DEXAMPLE02', { conversations: { DEXAMPLE02: { ...SAM_DM, user: { ...SAM_DM.user, email: '' } } }, choice: { mode: 'everyone', domains: ['example.org'] } });
  ok('dm: no email: unknown: with everyone, a review', await can(e, SAM).then((a) => a.can === 'review' && a.audience === 'unknown'));
  const t = await dm('DEXAMPLE03', { conversations: { DEXAMPLE03: { ...GUEST_DM, user: { ...GUEST_DM.user, title: 'Designer\nRestricted: No' } } } });
  await settle(t, t.src.setSending({ mode: 'everyone', domains: ['example.org'] }));
  ok('dm: a profile title that fakes Restricted: No: unknown, never inside', await can(t, SAM).then((a) => a.can === 'review' && a.audience === 'unknown'));
  const st = await dm('DEXAMPLE02', { conversations: { DEXAMPLE02: { ...SAM_DM, user: { ...SAM_DM.user, email: '', status: 'away\nEmail: sam.ito@example.org' } } } });
  ok('dm: a profile status that fakes Email: unknown', (await can(st, SAM)).can === 'no');
  const filler = (i) => [`DEXAMPLE1${i}`, { id: `DEXAMPLE1${i}`, type: 'im', user: { id: `UEXAMPLE1${i}`, name: `Person ${i}`, email: `p${i}@example.org` } }];
  const p2 = await dm('DEXAMPLE02', { page: 1, conversations: Object.fromEntries([filler(0), ['DEXAMPLE02', SAM_DM]]) });
  ok('dm: found on page 2 of the DM list', (await can(p2, SAM)).can === 'send');
  const p6 = await dm('DEXAMPLE02', { page: 1, conversations: Object.fromEntries([...[0, 1, 2, 3, 4].map(filler), ['DEXAMPLE02', SAM_DM]]) });
  ok('dm: not within five pages: unknown', (await can(p6, SAM)).can === 'no');
  const c = await dm('DEXAMPLE02', { conversations: { DEXAMPLE02: { ...SAM_DM, shared: true } } });
  ok('dm: a Slack Connect DM is outside', (await can(c, SAM)).can === 'no');
  const gp = await page();
  prepRow(gp, SAM)['Send to'] = J({ via: 'slack', conversation: 'GEXAMPLE05', kind: 'group', mode: 'post', outside: false, name: 'Sam, Kit' }); await gp.tick(25e3); await gp.refresh();
  ok('dm: a group message is always Save draft', (await can(gp, SAM)).can === 'no');
  const np = await page({ apps: { Slack: ['slack_send_message_draft', 'slack_send_message', 'slack_list_user_channels'], Gmail: ['create_draft'] }, choice: ORG });
  prepRow(np, SAM)['Send to'] = DM_ROUTE('DEXAMPLE02'); await np.tick(25e3); await np.refresh();
  ok('dm: no profile tool declared: Save draft', (await can(np, SAM)).can === 'no');
}

/* ---------- A: sent twice ---------- */
if (scope('twice')) {
  const h = await page();
  await can(h, JUNO);
  const t = h.item(idOf(h, JUNO)), snap = h.src.freezeSend(t, t.start.text);
  const both = await settle(h, Promise.all([h.src.dispatch(snap, () => true), h.src.dispatch(snap, () => true)]));
  ok('twice: a double press sends once', sent(h).length === 1 && both.filter((r) => r.ok).length === 1, JSON.stringify(both));

  const g = await page(), b = await g.another();
  await can(g, JUNO); await can(g, JUNO, b.src);
  const ti = g.item(idOf(g, JUNO));
  const two = await settle(g, Promise.all([g.src.dispatch(g.src.freezeSend(ti, ti.start.text), () => true), b.src.dispatch(b.src.freezeSend(ti, ti.start.text), () => true)]));
  ok('twice: two tabs pressing at once send once', sent(g).length === 1 && two.filter((r) => r.ok).length === 1, JSON.stringify(two));
  // the page opened again on an older list, which still shows the draft as Ready
  const gb = await g.another();
  let ga; for (let i = 0; i < 20; i++) { ga = gb.src.audience(ti); if (ga.can !== 'wait') break; await g.tick(1000); }
  ok('twice: a message that went, shown as Ready by an older list, offers no send and says it was sent', ga.can === 'no' && ga.why === 'sent', J(ga));

  const u = await page();
  u.win.__sendFault = { landsThenFails: true };
  await can(u, JUNO);
  const ut = u.item(idOf(u, JUNO)), usnap = u.src.freezeSend(ut, ut.start.text);
  const first = await settle(u, u.src.dispatch(usnap, () => true));
  ok('twice: an error after the message landed is unclear, not refused', first.why === 'unsure' && sent(u).length === 1 && prepRow(u, JUNO).State === 'Sending', JSON.stringify(first));
  const again = await settle(u, u.src.dispatch(usnap, () => true));
  ok('twice: pressed again after an unclear send, nothing goes', sent(u).length === 1 && again.ok !== true, JSON.stringify(again));
  // the agent puts the row back to Ready after the unclear send
  Object.assign(prepRow(u, JUNO), { State: 'Ready', 'date:Used at:start': null }); await u.tick(25e3); await u.refresh();
  const ub = await u.another(), shownU = { ...u.item(idOf(u, JUNO)), start: { ...u.item(idOf(u, JUNO)).start, sending: false } };
  let ua; for (let i = 0; i < 20; i++) { ua = ub.src.audience(shownU); if (ua.can !== 'wait') break; await u.tick(1000); }
  ok('twice: a draft the agent put back to Ready after an unclear send offers no send, as another page draws it', ua.can === 'no' && ua.why === 'attempt', J(ua));
  // pressed all the same, on a card drawn before the page knew (another device, an older read)
  const reset = await settle(u, u.src.dispatch(usnap, () => true));
  ok('twice: a draft the agent put back to Ready after an unclear send is never sent again', sent(u).length === 1 && reset.ok !== true && reset.why === 'already', JSON.stringify(reset));
}

/* ---------- B: another address than shown ---------- */
if (scope('address')) {
  const h = await page({ mail: true });
  const r = await press(h, VENUE, { between: () => { prepRow(h, VENUE)['Send to'] = J({ ...MAIL, cc: ['someone@example.org'] }); } });
  ok('address: a Cc added after the card was drawn sends nothing', sent(h).length === 0 && r.why === 'changed', JSON.stringify(r));
  ok('address: and the draft is left Ready', prepRow(h, VENUE).State === 'Ready');
  const g = await page({ mail: true });
  const r2 = await press(g, VENUE, { between: () => { prepRow(g, VENUE)['Send to'] = J({ ...MAIL, to: ['other@example.com'] }); } });
  ok('address: another To, even inside, sends nothing', sent(g).length === 0 && r2.why === 'changed', JSON.stringify(r2));
  const s = await page();
  const r3 = await press(s, JUNO, { between: () => { const row = prepRow(s, JUNO); row['Send to'] = row['Send to'].replace('"thread"', '"post"').replace(/,"root":"[^"]+"/, ''); } });
  ok('address: a Slack thread turned into a post sends nothing', sent(s).length === 0 && r3.why === 'changed', JSON.stringify(r3));
  const n = await page();
  const r4 = await press(n, JUNO, { between: () => { n.win.__conversations = { CEXAMPLE01: { ...JUNO_CH, name: 'charts-squad-renamed' } }; } });
  ok('address: a channel renamed to a longer name the prefix still matches sends nothing', sent(n).length === 0 && r4.ok !== true, JSON.stringify(r4));
  const sh = await page({ choice: { mode: 'everyone', domains: ['example.com'] } });
  const r6 = await press(sh, JUNO, { between: () => { sh.win.__conversations = { CEXAMPLE01: { ...JUNO_CH, shared: true } }; } });
  ok('address: a channel shared outside during the hold sends nothing', sent(sh).length === 0 && r6.why === 'changed', JSON.stringify(r6));
  const w = await page();
  const r5 = await press(w, JUNO, { text: 'Words the card never showed' });
  ok('address: words other than Notion\'s draft send nothing', sent(w).length === 0 && r5.why === 'changed', JSON.stringify(r5));
}

/* ---------- C: an expired draft from an open card ---------- */
if (scope('expired')) {
  const h = await page();
  const r = await press(h, JUNO, { between: () => { prepRow(h, JUNO)['date:Expires at:start'] = '2026-12-04T08:00:00.000Z'; } });
  ok('expired: a draft that expired while its card was open sends nothing', sent(h).length === 0 && r.ok !== true && r.why === 'gone', JSON.stringify(r));
}

/* ---------- the record and the to-do behind the card ---------- */
if (scope('behind')) {
  const h = await page();
  const r = await press(h, JUNO, { between: () => { todoRow(h, JUNO).Status = 'Done'; } });
  ok('behind: a to-do closed in Notion meanwhile sends nothing', sent(h).length === 0 && r.ok !== true, JSON.stringify(r));
  const g = await page();
  const other = g.tables().todos.find((x) => x.Title !== JUNO).url;
  const r2 = await press(g, JUNO, { between: () => { prepRow(g, JUNO)['To-do'] = J([other]); } });
  ok('behind: a draft moved to another to-do sends nothing', sent(g).length === 0 && r2.ok !== true, JSON.stringify(r2));
  const c = await page({ choice: INSIDE });
  c.win.__noSending = true;
  const r3 = await press(c, JUNO);
  ok('behind: a copy without the Sending option cannot mark the draft, so nothing is sent', sent(c).length === 0 && r3.ok !== true && prepRow(c, JUNO).State === 'Ready', JSON.stringify(r3));
  const late = await page();
  const r4 = await press(late, JUNO, { current: () => false });
  ok('behind: a hold that ended (left, Escape, late) before the call sends nothing, and puts the draft back', sent(late).length === 0 && r4.ok !== true && prepRow(late, JUNO).State === 'Ready', JSON.stringify(r4));
}

/* ---------- the choice turned off while the hold runs ---------- */
if (scope('mid-hold')) {
  const h = await page();
  const r = await press(h, JUNO, { between: (x) => settle(x, x.src.setSending({ mode: 'off', domains: [] })) });
  ok('mid-hold: turned off here during the hold, nothing goes', sent(h).length === 0 && r.why === 'off', JSON.stringify(r));
  const g = await page(), b = await g.another();
  const r2 = await press(g, JUNO, { between: (x) => settle(x, b.src.setSending({ mode: 'off', domains: [] })) });
  ok('mid-hold: turned off on another device during the hold, nothing goes', sent(g).length === 0 && r2.why === 'off', JSON.stringify(r2));
}

/* ---------- what the call answers ---------- */
if (scope('refused')) {
  const codes = ['not_in_manifest', 'blocked_by_policy', 'not_granted', 'capability_disabled', 'capability_removed', 'server_not_connected', 'server_not_found', 'needs_reauth', 'selection_required', 'approval_required', 'consent_required', 'bad_request', 'transform_error', 'self_only', 'held_export'];
  const h = await page(), bad = [];
  for (const code of codes) {
    h.win.__sendFault = { code };
    const r = await press(h, JUNO);
    if (r.why !== 'refused' || sent(h).length || prepRow(h, JUNO).State !== 'Ready' || attempt(h, JUNO)?.state !== 'none') bad.push(`${code}: ${J(r)} ${prepRow(h, JUNO).State} ${attempt(h, JUNO)?.state}`);
  }
  ok('refused: each code that proves the call never ran puts the draft back Ready, and nothing went', !bad.length, bad.join('; '));
  // the real store may answer a read of a document this tab has just written from its cache
  h.win.__dbFromCache = '/sent-';
  const r = await press(h, JUNO);
  ok('refused: then it can be sent, once, though the store answers the attempt this tab wrote from its cache', r.ok && sent(h).length === 1, J(r));
  h.win.__dbFromCache = false;
  const k = await page();
  await can(k, JUNO);
  const kt = k.item(idOf(k, JUNO)), ks = k.src.freezeSend(kt, kt.start.text);
  k.win.__dbFromCache = '/sent-';
  const kr = await settle(k, k.src.dispatch(ks, () => true));
  ok('refused: an attempt the store answers from its cache, which this tab never wrote, is not taken: nothing sent', kr.why === 'unread' && sent(k).length === 0 && prepRow(k, JUNO).State === 'Ready', J(kr));
  for (const code of ['tool_error', 'upstream_error', 'server_unavailable', 'cancelled', 'response_too_large', 'something_new']) {
    const g = await page(); g.win.__sendFault = { code };
    const x = await press(g, JUNO);
    ok(`refused: ${code} proves nothing: unclear, the draft stays Sending`, x.why === 'unsure' && prepRow(g, JUNO).State === 'Sending' && attempt(g, JUNO)?.state === 'open', J(x));
  }
  const b = await page(); b.win.__sendFault = { bare: true };
  const x = await press(b, JUNO);
  ok('refused: an answer with no id is unclear', x.why === 'unsure' && sent(b).length === 1 && prepRow(b, JUNO).State === 'Sending', J(x));
  const f = await page(); f.win.__sendFault = { code: 'blocked_by_policy' };
  f.arm((n, tool, input) => (tool === 'notion-update-page' && input.properties?.State === 'Ready' ? 'fail' : undefined));
  const y = await press(f, JUNO); f.disarm();
  ok('refused: a put back that fails says so, and the draft stays Sending for the question', y.why === 'stuck' && prepRow(f, JUNO).State === 'Sending' && sent(f).length === 0, J(y));
}

if (scope('hang')) {
  const h = await page(), b = await h.another();
  h.win.__sendFault = { hang: true };
  await can(h, JUNO); await can(h, JUNO, b.src);
  const t = h.item(idOf(h, JUNO)), p = b.src.dispatch(b.src.freezeSend(t, t.start.text), () => true);
  const r = await settle(h, p, 20e3);
  ok('hang: a call that never answers is waited for', r === 'pending');
  await h.refresh(25e3);
  const it = h.item(idOf(h, JUNO));
  ok('hang: the page that sent it says it is going while its call has not ended', b.src.sendState(it)?.state === 'going', J(b.src.sendState(it)));
  const mark = Date.parse(prepRow(h, JUNO)['date:Used at:start']);
  const states = [];
  for (const at of [mark + 3 * 60e3, mark + 6 * 60e3]) { if (h.now < at) await h.tick(at - h.now); h.src.sendState(it); await h.tick(2000); states.push(h.src.sendState(it)?.state); }
  ok('hang: another page asks only after four minutes', states[0] === 'going' && states[1] === 'ask', J(states));
  ok('hang: the question links to the place to check', /^https:\/\//.test(h.src.sendState(it)?.check || '') || h.src.sendState(it)?.check === null);
  const busy = await settle(h, h.src.answerSend(it.start.prep, 'not'));
  ok('hang: while the page that sent it still waits on its call, Not sent is refused as busy, and nothing changes', busy.ok === false && busy.why === 'busy' && prepRow(h, JUNO).State === 'Sending' && attempt(h, JUNO)?.state === 'open', J(busy));
  b.close(); await h.tick(4 * 60e3);
  const not = await settle(h, h.src.answerSend(it.start.prep, 'not'));
  ok('hang: once that page has gone (its lease ran out), Not sent puts the draft back', not.ok && prepRow(h, JUNO).State === 'Ready' && attempt(h, JUNO)?.state === 'none', J(not));
  const shown = { ...it, start: { ...it.start, sending: false } };
  for (let i = 0; i < 10 && h.src.audience(shown).can === 'wait'; i++) await h.tick(1000);
  const again = await settle(h, h.src.dispatch(h.src.freezeSend(shown, shown.start.text), () => true));
  ok('hang: then it can be sent, once', again.ok && sent(h).length === 1, J(again));

  // a call that waits minutes (on Claude's permission prompt, say) and then lands: Not sent was refused meanwhile
  const g = await page(), gb = await g.another();
  g.win.__sendFault = { delay: 6 * 60e3 };
  await can(g, JUNO); await can(g, JUNO, gb.src);
  const gt = g.item(idOf(g, JUNO)), gsnap = gb.src.freezeSend(gt, gt.start.text), gp = gb.src.dispatch(gsnap, () => true);
  await g.tick(5 * 60e3); await g.refresh(25e3);
  const gi = g.item(idOf(g, JUNO));
  const refused = await settle(g, g.src.answerSend(gi.start.prep, 'not'), 20e3);
  const landed = await settle(g, gp, 3 * 60e3);
  const twice = await settle(g, g.src.dispatch(gsnap, () => true));
  ok('hang: a call that lands after Not sent was refused as busy is sent once, and never again', refused.why === 'busy' && landed.ok === true && sent(g).length === 1 && attempt(g, JUNO)?.state === 'sent' && twice.ok !== true, J([refused, landed, twice]));
}

if (scope('late')) {
  const h = await page();
  h.win.__sendFault = { late: 5 * 60e3 };
  const r = await press(h, JUNO, { ms: 10 * 60e3 });
  ok('late: a send that answers late is sent, once', r.ok && sent(h).length === 1, J(r));
  const g = await page(), b = await g.another();
  g.win.__sendFault = { hang: true };
  await can(g, JUNO); await can(g, JUNO, b.src);
  const gt = g.item(idOf(g, JUNO)); b.src.dispatch(b.src.freezeSend(gt, gt.start.text), () => true);
  await g.tick(60e3); b.close(); await g.tick(6 * 60e3); await g.refresh(25e3);
  const it = g.item(idOf(g, JUNO));
  g.src.sendState(it); await g.tick(2000);
  const y = await settle(g, g.src.answerSend(it.start.prep, 'sent'));
  ok('late: Sent, answered by hand, marks it sent; it is never sent again', y.ok && attempt(g, JUNO)?.state === 'sent' && g.src.sendState(it)?.state === 'sent', J(y));
}

if (scope('update fetch')) {
  const h = await page();
  const r = await press(h, JUNO);
  h.arm(() => 'fail');
  record(h, JUNO, r.url); await h.tick(4 * 60e3); h.disarm();
  ok('update fetch: Notion refused the record after the send: the draft stays Sending', prepRow(h, JUNO).State === 'Sending');
  await h.refresh(25e3);
  const it = h.item(idOf(h, JUNO)), st = h.src.sendState(it);
  ok('update fetch: the page knows it was sent, with its link', st?.state === 'sent' && st.url === r.url, J(st));
  const again = await press(h, JUNO);
  ok('update fetch: it never sends again', sent(h).length === 1 && again.ok !== true, J(again));
  record(h, JUNO, st.url); await h.tick(30e3);
  ok('update fetch: Update Fetch writes the record', prepRow(h, JUNO).State === 'Used' && todoRow(h, JUNO).Status === 'Waiting' && sent(h).length === 1);
}


/* ---------- the fourth review: each guard, with a case that fails without it ---------- */
/** The card as drawn, frozen. */
async function frozen(h, title, src = h.src) { await can(h, title, src); const t = h.item(idOf(h, title)); return src.freezeSend(t, t.start.text); }
const KEY = 'fetch-send:u-stand-in';
if (scope('guard')) {
  { const h = await page(); h.win.__dropSending = true;
    const r = await press(h, JUNO);
    ok('guard read-back state: Notion answered the Sending mark but does not hold it: nothing sent', r.ok !== true && sent(h).length === 0, J(r)); }
  { const h = await page(), snap = await frozen(h, JUNO), id = pageId(prepRow(h, JUNO).url);
    h.arm((n, tool, input, win) => { if (input.properties?.State === 'Sending') Object.values(win.__notionRows).flat().find((x) => pageId(x.url) === id).Text = 'Words the agent wrote just now'; });
    const r = await settle(h, h.src.dispatch(snap, () => true)); h.disarm();
    ok('guard read-back fields: words rewritten as the draft was marked Sending: nothing sent', r.ok !== true && sent(h).length === 0, J(r)); }
  { const h = await page(), b = await h.another();
    await can(h, JUNO); await can(h, JUNO, b.src);
    const t = h.item(idOf(h, JUNO)), sa = h.src.freezeSend(t, t.start.text), sb = b.src.freezeSend(t, t.start.text);
    // a slow store: each read of the attempt, and each lease, is taken when asked and answered 5 s later, so the two
    // tabs read the attempt before either has written it
    h.win.__dbDelay = { path: '/sent-', ms: 5000 };
    const both = await settle(h, Promise.all([h.src.dispatch(sa, () => true), b.src.dispatch(sb, () => true)]));
    ok('guard lease: two tabs whose reads of the attempt overlap send once', sent(h).length === 1 && both.filter((x) => x.ok).length === 1, J(both)); }
  { const h = await page(), snap = await frozen(h, JUNO);
    prepRow(h, JUNO)['Target URL'] = 'https://example.slack.com/archives/CEXAMPLE01/p1700000000000100';
    const r = await settle(h, h.src.dispatch(snap, () => true));
    ok('guard target: a Target URL changed behind the card sends nothing', r.why === 'changed' && sent(h).length === 0, J(r)); }
  { const h = await page(), snap = await frozen(h, JUNO);
    todoRow(h, JUNO).Status = 'In flight';
    const r = await settle(h, h.src.dispatch(snap, () => true));
    ok('guard to-do status: a to-do set to In flight behind the card sends nothing', r.why === 'changed' && sent(h).length === 0, J(r)); }
  { const h = await page(), snap = await frozen(h, JUNO);
    todoRow(h, JUNO).Title = 'Answer Juno about something else';
    const r = await settle(h, h.src.dispatch(snap, () => true));
    ok('guard title: a to-do renamed behind the card sends nothing', r.why === 'changed' && sent(h).length === 0, J(r)); }
  { const h = await page(), snap = await frozen(h, JUNO), id = idOf(h, JUNO);
    h.arm(() => 'fail'); h.change(id, (x) => { x.pri = x.pri === 'low' ? 'high' : 'low'; }); await h.tick(60e3); h.disarm();
    const r = await settle(h, h.src.dispatch(snap, () => true));
    ok('guard held: a change of the to-do not finished in Notion sends nothing', r.why === 'changed' && sent(h).length === 0, J(r)); }
  { const h = await page(), snap = await frozen(h, JUNO), words = 'Teal it is, @here please check.';
    prepRow(h, JUNO).Text = words;
    const r = await settle(h, h.src.dispatch({ ...snap, text: words }, () => true));
    ok('guard words: a group mention reaching dispatch on an older card sends nothing', r.why === 'changed' && sent(h).length === 0, J(r)); }
  { let renamed = false;
    const listing = async (server, all) => { const r = await all(); return renamed ? { servers: r.servers.map((x) => (x.server === 'Gmail' ? { ...x, server: 'Gmail (work)' } : x)) } : r; };
    const h = await page({ mail: true, listing }), snap = await frozen(h, VENUE);
    renamed = true;
    const r = await settle(h, h.src.dispatch(snap, () => true));
    ok('guard account: a declaration that now gives another account: nothing called there', r.why === 'changed' && !h.win.__notionCalls.some((c) => c.server === 'Gmail (work)'), J(r)); }
  { const h = await page(); h.win.__sendFault = { hang: true };
    const snap = await frozen(h, JUNO); h.src.dispatch(snap, () => true);
    await h.tick(6 * 60e3); await h.refresh(25e3);
    const r = await settle(h, h.src.answerSend(snap.prep, 'not'));
    ok('guard in flight: this page\'s own call still waiting: Not sent is refused, nothing changes', r.ok === false && prepRow(h, JUNO).State === 'Sending', J(r)); }
  { const h = await page(), b = await h.another(); h.win.__sendFault = { landsThenFails: true };
    const snap = await frozen(h, JUNO, b.src);
    const u = await settle(h, b.src.dispatch(snap, () => true));
    await h.tick(3.5 * 60e3);
    const r = await settle(h, h.src.answerSend(snap.prep, 'not'));
    ok('guard time: asked of another page\'s unclear send before four minutes: refused, nothing changes', u.why === 'unsure' && r.ok === false && prepRow(h, JUNO).State === 'Sending', J([u, r])); }
}

if (scope('choice at the end')) {
  { const h = await page(), snap = await frozen(h, JUNO);
    h.win.__notionDelay = { 'notion-update-page': 10e3 };
    const p = h.src.dispatch(snap, () => true);
    await h.tick(3000); h.storage.set(KEY, J({ mode: 'off', domains: ['example.com'] })); h.win.__notionDelay = null;
    const r = await settle(h, p);
    ok('choice at the end: turned off here while the draft was being checked: nothing sent, the draft back', r.why === 'off' && sent(h).length === 0 && prepRow(h, JUNO).State === 'Ready', J(r)); }
  { const h = await page(), snap = await frozen(h, JUNO);
    h.win.__notionDelay = { 'notion-update-page': 10e3 };
    const p = h.src.dispatch(snap, () => true);
    await h.tick(3000); h.docs.set('data/users/u-stand-in/send', { mode: 'off', domains: [] }); h.win.__notionDelay = null;
    const r = await settle(h, p);
    ok('choice at the end: turned off on another device meanwhile: nothing sent, the draft back', r.why === 'off' && sent(h).length === 0 && prepRow(h, JUNO).State === 'Ready', J(r)); }
  { const h = await page({ mail: true }), snap = await frozen(h, VENUE);
    h.win.__notionDelay = { 'notion-update-page': 10e3 };
    const p = h.src.dispatch(snap, () => true);
    await h.tick(3000); h.storage.set(KEY, J({ mode: 'inside', domains: ['example.org'] })); h.win.__notionDelay = null;
    const r = await settle(h, p);
    ok('choice at the end: its domain dropped meanwhile: nothing sent', r.why === 'off' && sent(h).length === 0, J(r)); }
  { const h = await page(), snap = await frozen(h, JUNO);
    const r = await settle(h, h.src.dispatch(snap, () => { h.storage.set(KEY, J({ mode: 'off', domains: [] })); return true; }));
    ok('choice at the end: off on this device in the last moment before the call: nothing sent, the draft back', r.why === 'off' && sent(h).length === 0 && prepRow(h, JUNO).State === 'Ready', J(r)); }
}

if (scope('lease time')) {
  // the device's clock is ten minutes behind, then ahead of, the store's: the lease is timed on the device's own
  for (const skew of [-10 * 60e3, 10 * 60e3]) {
    const h = await page(); h.win.__leaseSkew = skew;
    const r = await press(h, JUNO);
    ok(`lease time: a store clock ${skew / 60e3} minutes off changes nothing: sent once`, r.ok === true && sent(h).length === 1, J(r));
  }
  // a device that sleeps between taking the lease and using it has too little of it left
  const h = await page();
  await can(h, JUNO); const t = h.item(idOf(h, JUNO)), snap = h.src.freezeSend(t, t.start.text);
  let slept = false;
  h.win.__dbDocs.has = function (k) { if (!slept && /\/sent-/.test(k)) { slept = true; h.sleep(170e3); } return Map.prototype.has.call(this, k); };
  const r = await settle(h, h.src.dispatch(snap, () => true));
  ok('lease time: a device that slept with the lease in hand: busy, nothing sent, nothing marked', slept && r.why === 'busy' && sent(h).length === 0 && prepRow(h, JUNO).State === 'Ready', J([slept, r]));
}

if (scope('lease kept')) {
  // one renewal that never answers does not end the renewing: the call still waits, so no other page may answer
  const h = await page(), b = await h.another();
  h.win.__sendFault = { hang: true };
  await can(h, JUNO); await can(h, JUNO, b.src);
  const t = h.item(idOf(h, JUNO)); b.src.dispatch(b.src.freezeSend(t, t.start.text), () => true);
  await h.tick(15e3); h.win.__leaseHang = 1;
  await h.tick(8 * 60e3); await h.refresh(25e3);
  const it = h.item(idOf(h, JUNO)); h.src.sendState(it); await h.tick(2000);
  const r = await settle(h, h.src.answerSend(it.start.prep, 'not'));
  ok('lease kept: a renewal that never answered: Not sent elsewhere is still refused as busy', h.win.__leaseHang === 0 && r.why === 'busy' && prepRow(h, JUNO).State === 'Sending', J(r));
}

if (scope('lease given back')) {
  // a send that ends with nothing sent gives its lease back: another tab can send straight away
  for (const what of ['Cancel at the end', 'the choice off at the end']) {
    const h = await page(), b = await h.another(), keep = (v) => h.storage.set('fetch-send:u-stand-in', J(v));
    const r = await press(h, JUNO, { src: b.src, current: (peek) => { if (peek) return true; if (what === 'Cancel at the end') return false; keep({ mode: 'off', domains: [] }); return true; } });
    keep(INSIDE); await h.refresh(25e3); await h.tick(35e3);
    const y = await press(h, JUNO);
    ok(`lease given back: ${what}: another tab then sends, once`, r.ok === false && y.ok === true && sent(h).length === 1, J([r, y]));
  }
  // and one whose call ended unclear: another page may answer once it asks
  const h = await page(), b = await h.another();
  h.win.__sendFault = { late: 4 * 60e3, bare: true };
  const u = await press(h, JUNO, { src: b.src, ms: 6 * 60e3 });
  await h.tick(80e3); await h.refresh(25e3);
  const it = h.item(idOf(h, JUNO)); h.src.sendState(it); await h.tick(2000);
  const y = await settle(h, h.src.answerSend(it.start.prep, 'not'));
  ok('lease given back: an unclear end lets another page answer at once', u.why === 'unsure' && y.ok === true, J([u, y]));
}

if (scope('early')) {
  // the checks read during the hold (preflight) stand for the send, but never hide what changed after them
  const early = async (after, { wait = 5000, current } = {}) => {
    const h = await page(); await can(h, JUNO);
    const t = h.item(idOf(h, JUNO)), snap = h.src.freezeSend(t, t.start.text), pre = h.src.preflight(snap);
    await h.tick(wait); await after?.(h);
    const log = h.win.__notionCalls, from = log.length, r = await settle(h, h.src.dispatch(snap, current ? current(h) : () => true, pre));
    return { h, r, pre: await pre, calls: log.slice(from) };
  };
  const a = await early();
  const reads = a.calls.filter((c) => c.tool !== 'slack_send_message').map((c) => c.tool).slice(0, 3);
  ok('early: checks that passed are not read again: marked, the draft and the to-do read once more, sent once', a.pre.ok && a.r.ok && sent(a.h).length === 1 && /update-page$/.test(reads[0]) && /fetch$/.test(reads[1]) && /fetch$/.test(reads[2]), J([a.r, reads]));
  const nothing = (x, why) => x.r.ok === false && x.r.why === why && sent(x.h).length === 0 && prepRow(x.h, JUNO).State === 'Ready';
  const b = await early((h) => { prepRow(h, JUNO).Text = 'Teal it is, Juno.'; });
  ok('early: words changed after the checks: nothing sent, the draft Ready', nothing(b, 'changed'), J(b.r));
  const c = await early((h) => { todoRow(h, JUNO).Status = 'Done'; });
  ok('early: the to-do closed after the checks: nothing sent, the draft Ready', nothing(c, 'changed'), J(c.r));
  const w = await early((h) => { Object.assign(todoRow(h, JUNO), { Status: 'Waiting', 'Waiting on': 'Juno Brandt' }); });
  ok('early: the to-do waiting after the checks (answered elsewhere): nothing sent', nothing(w, 'changed'), J(w.r));
  const d = await early((h) => { h.docs.set('data/users/u-stand-in/send', { mode: 'off', domains: [] }); });
  ok('early: sending turned off elsewhere after the checks: nothing sent', nothing(d, 'off'), J(d.r));
  const g = await early((h) => { h.win.__conversations = { CEXAMPLE01: { ...JUNO_CH, shared: true } }; }, { wait: 16e3 });
  ok('early: checks more than 15 s old are read again: a channel shared meanwhile sends nothing', g.pre.ok && nothing(g, 'changed'), J(g.r));
  // another save holds the queue until the checks are old: nothing is written on them, they are asked again
  const q = await early((h) => { h.win.__notionDelay = { 'notion-update-page': 20e3 }; h.change(idOf(h, SAM), (x) => edit.sentHere(x, { url: null })); h.win.__conversations = { CEXAMPLE01: { ...JUNO_CH, shared: true } }; });
  ok('early: checks that grew old behind another save are never sent on', q.pre.ok && nothing(q, 'checking') && !attempt(q.h, JUNO), J(q.r));
  const s = await early(null, { current: () => () => false });
  ok('early: stopped before anything is written: no call at all', s.r.ok === false && s.calls.length === 0 && !attempt(s.h, JUNO), J([s.r, s.calls.length]));
  const u = await early((h) => { let n = 0; const real = h.win.__notionFail; Object.defineProperty(h.win, '__notionFail', { configurable: true, get: () => ({ tool: 'fetch', page: todoRow(h, JUNO).url, code: 'upstream_error' }), set() { n++; if (n > 1) Object.defineProperty(h.win, '__notionFail', { configurable: true, writable: true, value: real }); } }); });
  ok('early: the to-do cannot be read once more: nothing sent, the draft Ready', nothing(u, 'unread'), J(u.r));
}

if (scope('off sticks')) {
  const KEY = 'fetch-send:u-stand-in', DOC = 'data/users/u-stand-in/send';
  const h = await page();
  h.docs.set(DOC, { mode: 'off', domains: ['example.com'] }); await h.returnToTab(); // off on another device
  h.docs.set(DOC, { mode: 'everyone', domains: ['example.com'] }); await h.returnToTab(); // widened there again, or by a session
  ok('off sticks: turned off elsewhere, a wider choice in the database later does not turn this device on again', h.src.sending().mode === 'off' && JSON.parse(h.storage.get(KEY)).mode === 'off', J(h.src.sending()));
  const r = await settle(h, h.src.setSending(INSIDE));
  ok('off sticks: turned on here again, the other devices keep their wider choice', r.ok && h.src.sending().mode === 'inside' && h.docs.get(DOC).mode === 'everyone', J([r, h.docs.get(DOC)]));
  const g = await page();
  g.docs.delete(DOC); await g.returnToTab(); g.win.__dbFromCache = true; g.docs.set(DOC, { mode: 'off', domains: [] }); await g.returnToTab();
  ok('off sticks: a choice the store lost or did not confirm is off for now, and this device keeps its own', g.src.sending().mode === 'off' && JSON.parse(g.storage.get(KEY)).mode === 'inside');
  // turned on while an older read of the database (still off) is under way: that read changes nothing here
  const k = await page({ choice: null }); k.docs.set(DOC, { mode: 'off', domains: [] });
  k.win.__dbDelay = { path: '/send', ms: 20e3 }; await k.tick(31e3); k.src.sending(); await k.tick(10); k.win.__dbDelay = null;
  const on = await settle(k, k.src.setSending(INSIDE)); await k.tick(60e3); await k.returnToTab();
  ok('off sticks: a read begun before the owner turned it on does not turn it off', on.ok && k.src.sending().mode === 'inside', J([on, k.src.sending()]));
}

if (scope('sent elsewhere')) {
  // another page sent it and is saving the record: this one does not say at once that Fetch could not
  const h = await page(), b = await h.another();
  const r = await press(h, JUNO, { src: b.src });
  await h.tick(20e3); await h.refresh();
  const it = h.item(idOf(h, JUNO)); h.src.sendState(it); await h.tick(1000);
  const soon = h.src.sendState(it)?.state; await h.tick(3 * 60e3);
  h.src.sendState(it); await h.tick(1000);
  ok('sent elsewhere: still going at first, then sent with its link once the record stays unwritten', r.ok && soon === 'going' && h.src.sendState(it)?.state === 'sent' && h.src.sendState(it)?.url === r.url, J([soon, h.src.sendState(it)]));
}

if (scope('redraw')) {
  const h = await page(); h.app.redraw = () => { throw new Error('the page could not draw'); };
  const r = await press(h, JUNO);
  ok('redraw: a page that fails to draw after the call still hears it was sent', r.ok === true && sent(h).length === 1, J(r));
  const g = await page(); g.app.redraw = () => { throw new Error('the page could not draw'); }; g.win.__sendFault = { landsThenFails: true };
  const u = await press(g, JUNO);
  ok('redraw: … and an unclear one stays unclear', u.why === 'unsure' && sent(g).length === 1, J(u));
}

if (scope('connect')) {
  const h = await page();
  h.win.__conversations = { CEXAMPLE01: { ...JUNO_CH, shared: 'both' } };
  ok('connect: a channel in both lists is not inside', (await can(h, JUNO)).can === 'no');
  const g = await page();
  g.win.__slackAnswer = (tool, input, text) => (input.shared === 'slack_connect' ? 'Something else' : text);
  ok('connect: a slack_connect list that does not read: unknown', (await can(g, JUNO)).can === 'no');
  const d = await dm('DEXAMPLE02', { conversations: { DEXAMPLE02: { ...SAM_DM, shared: 'both' } } });
  ok('connect: a DM in both lists is not inside', (await can(d, SAM)).can === 'no');
  const e = await dm();
  e.win.__slackAnswer = (tool, input, text) => (input.shared === 'slack_connect' ? 'Something else' : text);
  ok('connect: a DM whose slack_connect list does not read: unknown', (await can(e, SAM)).can === 'no');
}

if (scope('waiting')) {
  const h = await page();
  Object.assign(todoRow(h, JUNO), { Status: 'Waiting', 'Waiting on': 'Juno' }); await h.tick(25e3); await h.refresh();
  const a = await can(h, JUNO);
  ok('waiting: a Reply on a to-do already Waiting is never offered Send', a.can === 'no' && a.why === 'waiting', J(a));
  const snap = Object.freeze({ todo: idOf(h, JUNO), prep: pageId(prepRow(h, JUNO).url), text: prepRow(h, JUNO).Text, route: h.item(idOf(h, JUNO)).start.route, target: h.item(idOf(h, JUNO)).start.url, account: { server: 'Slack', send: 'slack_send_message', list: 'slack_list_user_channels', profile: 'slack_read_user_profile' }, audience: 'inside', name: 'charts-squad', seen: { status: 'Waiting', title: JUNO, waitingOn: 'Juno' } });
  const r = await settle(h, h.src.dispatch(snap, () => true));
  ok('waiting: … and dispatch refuses it the same', r.ok !== true && sent(h).length === 0, J(r));
  const d = await dm();
  Object.assign(todoRow(d, SAM), { Status: 'Waiting', 'Waiting on': 'Sam Ito' }); await d.tick(25e3); await d.refresh();
  ok('waiting: a Nudge is what a Waiting to-do gets: still sendable', (await can(d, SAM)).can === 'send');
}

if (scope('why')) {
  const off = await page({ choice: null });
  ok('why: none while sending is off', !('why' in (await can(off, JUNO))));
  const h = await page({ mail: true });
  prepRow(h, VENUE)['Send to'] = J({ ...MAIL, to: ['venue@example.org'] }); await h.tick(25e3); await h.refresh();
  ok('why: outside, with inside only', (await can(h, VENUE)).why === 'outside');
  const u = await page(); u.win.__slackAnswer = () => 'Something else';
  ok('why: unknown', (await can(u, JUNO)).why === 'unknown');
  for (const [why, words] of [['long', 'x'.repeat(5001)], ['slack', 'Teal it is, @here'], ['characters', 'Teal‮it is']]) {
    const w = await page(); prepRow(w, JUNO).Text = words; await w.tick(25e3); await w.refresh();
    const a = await can(w, JUNO);
    ok(`why: ${why}`, a.can === 'no' && a.why === why, J(a));
  }
}

if (scope('no database')) {
  const h = await harness({ storage: new Map(), apps: APPS, noDb: true });
  Object.assign(prepRow(h, JUNO), { State: 'Sending', 'date:Used at:start': '2026-12-04T07:00:00.000Z' }); await h.tick(25e3); await h.refresh();
  const r = await settle(h, h.src.answerSend(h.item(idOf(h, JUNO)).start.prep, 'not'));
  ok('no database: a Sending draft is answered on the page it was sent from: device, nothing changed', r.why === 'device' && prepRow(h, JUNO).State === 'Sending', J(r));
}

console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
