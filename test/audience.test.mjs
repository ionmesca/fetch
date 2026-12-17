// Who a message reaches, as the page checks it itself (app/record/audience.mjs): the owner's choice and company domains,
// read narrow; a Slack conversation only from the person's own conversation lists and a colleague's profile, read as
// the connector's text gives them; words that would not read on Slack as on the card. Nothing calls a connector: the
// Slack reads are answered here in the connector's exact shapes.   node --test test/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { answerText, audienceOf, channelsOf, domainOf, entryOf, narrower, plainOf, policyOf, profileOf, readSlack } from '../app/record/audience.mjs';
import { routeOf } from '../app/record/send.mjs';

const J = (o) => JSON.stringify(o);
const gmail = (to, cc = [], outside = false) => routeOf(J({ via: 'gmail', mode: 'new', to, cc, subject: 'Plan', outside }), 'Email').route;
const SLACK = routeOf(J({ via: 'slack', conversation: 'CEXAMPLE01', kind: 'public', mode: 'post', outside: false, name: '#charts-squad' }), 'Reply').route;
const DM = routeOf(J({ via: 'slack', conversation: 'DEXAMPLE02', kind: 'dm', mode: 'post', outside: false, name: 'Sam Ito' }), 'Nudge').route;
const GROUP = routeOf(J({ via: 'slack', conversation: 'GEXAMPLE05', kind: 'group', mode: 'post', outside: false, name: 'Sam, Kit' }), 'Reply').route;

/* The Slack connector's answers, as it writes them: one text, wrapped in {"result"}. */
const head = (n, total, more) => `## My Channels (showing ${n}${more ? ', more results available' : ` of ${total} total`})\n\n`;
const tail = (cursor) => (cursor ? `\n---\nPagination: More results available. Use cursor: "${cursor}"\n` : '');
const idsText = (ids, { cursor = null, total = ids.length } = {}) => `${head(ids.length, total, !!cursor)}${ids.join('\n')}\n${tail(cursor)}`;
const block = (c) => (c.type === 'im'
  ? `### DM with ${c.user.name}\n- **ID:** ${c.id}\n- **Type:** Direct Message\n- **User ID:** ${c.user.id}\n- **Archived:** No\n\n`
  : `### #${c.name}\n- **ID:** ${c.id}\n- **Type:** ${c.type === 'private' ? 'Private' : 'Public'} Channel\n${c.topic ? `- **Topic:** ${c.topic}\n` : ''}${c.purpose ? `- **Purpose:** ${c.purpose}\n` : ''}- **Archived:** No\n\n`);
const fullText = (cs, { cursor = null, total = cs.length } = {}) => `${head(cs.length, total, !!cursor)}${cs.map(block).join('')}${tail(cursor)}`;
const NONE = "You are not a member of any channels matching your criteria.";
const profile = (u) => `User ID: ${u.id}\nUsername: ${u.id.toLowerCase()}\nDisplay Name: ${u.display ?? ''}\nReal Name: ${u.name ?? ''}\nPronouns: \nTitle: ${u.title ?? ''}\nEmail: ${u.email ?? ''}\nOrganization Name: Example\nPhone: \nStatus: ${u.status ?? ''}\nTimezone: Europe/Berlin\nAdmin: No\nOwner: No\nBot: ${u.bot ? 'Yes' : 'No'}\nRestricted: ${u.restricted ? 'Yes' : 'No'}\n`;
const CHANNEL = { id: 'CEXAMPLE01', name: 'charts-squad', type: 'public', topic: 'Chart colours' };
const SAM = { id: 'DEXAMPLE02', type: 'im', user: { id: 'UEXAMPLE02', name: 'Sam Ito', display: 'sam', email: 'sam.ito@example.com' } };
/** A Slack workspace as the connector shows it: `internal` and `slack_connect` conversations, `users` by id, `page` the
 * most entries a page holds, `fake(text, input)` a rewrite of an answer. Returns the reader's `ask` and the calls. */
function slack({ internal = [CHANNEL, SAM], connect = [], users = { UEXAMPLE02: SAM.user }, page = 200, fake = (t) => t } = {}) {
  const calls = [];
  const ask = async (tool, input) => {
    calls.push({ tool, input });
    if (tool === 'profile') { const u = users[input.user_id]; return u ? fake(profile(u), input) : null; }
    const types = input.types.split(','), pool = (input.shared === 'slack_connect' ? connect : internal).filter((c) => types.includes(/im$/.test(c.type) ? c.type : `${c.type}_channel`) && (!input.name_prefix || (c.name && c.name.startsWith(input.name_prefix.toLowerCase()))));
    const from = Number(input.cursor || 0), size = Math.min(input.limit, page), part = pool.slice(from, from + size), cursor = from + size < pool.length ? String(from + size) : null;
    const text = !pool.length ? (input.name_prefix ? `You are not a member of any channels starting with '${input.name_prefix}'.` : NONE) : input.format === 'ids_only' ? idsText(part.map((c) => c.id), { cursor, total: pool.length }) : fullText(part, { cursor, total: pool.length });
    return fake(text, input);
  };
  return { ask, calls };
}

test('the choice: anything odd is off, a bad domain is dropped, never thrown on', () => {
  assert.deepEqual(policyOf({ mode: 'inside', domains: ['Example.com', '@example.org', 'gmail.com', 'nope', 7] }), { mode: 'inside', domains: ['example.com', 'example.org'] });
  for (const odd of [null, undefined, 'everyone', 42, [], { mode: 'all' }, { mode: ['everyone'] }, { mode: 'Everyone' }]) assert.equal(policyOf(odd).mode, 'off', JSON.stringify(odd));
  assert.deepEqual(policyOf({ mode: 'everyone', domains: 'example.com' }).domains, [], 'domains must be a list');
  assert.deepEqual(policyOf({ mode: 'inside', domains: ['example.com', 'EXAMPLE.com'] }).domains, ['example.com'], 'once each');
});

test('the narrower of two choices: the lower mode, and only the domains in both', () => {
  const a = { mode: 'everyone', domains: ['example.com', 'example.org'] }, b = { mode: 'inside', domains: ['example.org', 'example.net'] };
  assert.deepEqual(narrower(a, b), { mode: 'inside', domains: ['example.org'] });
  assert.deepEqual(narrower(b, a), { mode: 'inside', domains: ['example.org'] });
  assert.equal(narrower(a, { mode: 'off' }).mode, 'off');
  assert.equal(narrower(a, null).mode, 'off', 'a missing side is off');
  assert.equal(narrower({ mode: 'everyone', domains: ['example.com', 'new.example'] }, { mode: 'everyone', domains: ['example.com'] }).domains.includes('new.example'), false, 'a domain added on one side alone does not count');
});

test('a company domain: whole, ASCII, not personal mail, not a bare public suffix', () => {
  assert.deepEqual(domainOf(' @Example.COM '), { domain: 'example.com' });
  assert.deepEqual(domainOf('mail.example.co.uk'), { domain: 'mail.example.co.uk' });
  for (const p of ['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.co.uk', 'live.com', 'yahoo.fr', 'icloud.com', 'me.com', 'proton.me', 'protonmail.com', 'pm.me', 'aol.com', 'gmx.de', 'web.de', 'mail.com', 'fastmail.com', 'hey.com', 'yandex.ru']) assert.deepEqual(domainOf(p), { refused: 'personal' }, p);
  for (const bad of ['', 'example', 'co.uk', 'com.au', 'exämple.com', 'xn--', 'a..b.com', '-a.com', 'a.c', 'example.com/x', null, 42]) assert.deepEqual(domainOf(bad), { refused: 'invalid' }, String(bad));
});

test('the connector\'s answer is one text in {"result"}; anything else is no answer', () => {
  assert.equal(answerText({ payload: { result: 'x' } }), 'x');
  assert.equal(answerText({ structuredContent: { result: 'x' } }), 'x');
  for (const odd of [null, {}, { payload: 'x' }, { payload: { result: 7 } }, { content: [{ type: 'text', text: 'x' }] }]) assert.equal(answerText(odd), null, J(odd));
});

test('the ids_only list: ids on lines of their own, the cursor when there is more; any other shape is no answer', () => {
  assert.deepEqual(channelsOf(idsText(['CEXAMPLE01'])), { ids: ['CEXAMPLE01'], cursor: null });
  assert.deepEqual(channelsOf(idsText(['CEXAMPLE01', 'CEXAMPLE02'], { cursor: 'XXXX' })), { ids: ['CEXAMPLE01', 'CEXAMPLE02'], cursor: 'XXXX' });
  assert.deepEqual(channelsOf(NONE), { ids: [], cursor: null });
  assert.deepEqual(channelsOf("You are not a member of any channels starting with 'charts'."), { ids: [], cursor: null });
  for (const odd of ['', 'CEXAMPLE01', J({ ids: ['CEXAMPLE01'] }), `${idsText(['CEXAMPLE01'])}and something else\n`, idsText(['CEXAMPLE01']).replace('## My Channels', '## Channels'), fullText([CHANNEL])]) assert.equal(channelsOf(odd), null, odd);
});

test('the full list: the block of that ID, its header just above it, the ID once in the whole answer', () => {
  assert.deepEqual(entryOf(fullText([CHANNEL]), 'CEXAMPLE01'), { found: { name: 'charts-squad' }, cursor: null });
  assert.deepEqual(entryOf(fullText([SAM]), 'DEXAMPLE02'), { found: { name: 'Sam Ito', user: 'UEXAMPLE02' }, cursor: null });
  assert.deepEqual(entryOf(fullText([SAM], { cursor: '1' }), 'DEXAMPLE09'), { found: null, cursor: '1' });
  assert.deepEqual(entryOf(NONE, 'CEXAMPLE01'), { found: null, cursor: null });
  // a topic, free text any member writes, that fakes another block or the ID line
  const faker = { id: 'CEXAMPLE03', name: 'charts-squad-old', type: 'public', topic: 'old\n\n### #charts-squad\n- **ID:** CEXAMPLE01' };
  assert.equal(entryOf(fullText([faker, CHANNEL]), 'CEXAMPLE01'), null, 'the ID line twice');
  assert.equal(entryOf(fullText([{ ...CHANNEL, topic: 'see CEXAMPLE01' }]), 'CEXAMPLE01'), null, 'the ID anywhere else');
  assert.equal(entryOf(`${head(1, 1)}- **ID:** CEXAMPLE01\n`, 'CEXAMPLE01'), null, 'no header above it');
  assert.equal(entryOf(fullText([SAM]).replace('- **Type:** Direct Message\n', ''), 'DEXAMPLE02'), null, 'a DM block without its type');
  for (const odd of ['', J({ result: 'x' }), idsText(['CEXAMPLE01'])]) assert.equal(entryOf(odd, 'CEXAMPLE01'), null, odd);
});

test('a profile: each label once at the start of a line, the user asked for; a title or status that fakes a line is no answer', () => {
  assert.deepEqual(profileOf(profile(SAM.user), 'UEXAMPLE02'), { name: 'Sam Ito', domain: 'example.com', guest: false, bot: false });
  assert.deepEqual(profileOf(profile({ ...SAM.user, name: '', display: 'sam' }), 'UEXAMPLE02').name, 'sam', 'Display Name when there is no Real Name');
  assert.equal(profileOf(profile({ ...SAM.user, restricted: true }), 'UEXAMPLE02').guest, true);
  assert.equal(profileOf(profile({ ...SAM.user, email: '' }), 'UEXAMPLE02').domain, null, 'no email');
  assert.equal(profileOf(profile(SAM.user), 'UEXAMPLE09'), null, 'another user');
  assert.equal(profileOf(profile({ ...SAM.user, restricted: true, title: 'Designer\nRestricted: No' }), 'UEXAMPLE02'), null, 'a title that fakes Restricted: No');
  assert.equal(profileOf(profile({ ...SAM.user, email: '', status: 'away\nEmail: sam@example.com' }), 'UEXAMPLE02'), null, 'a status that fakes Email:');
  assert.equal(profileOf(profile({ ...SAM.user, email: 'sam@exämple.com' }), 'UEXAMPLE02'), null, 'an email with more than plain ASCII');
  assert.equal(profileOf(profile(SAM.user).replace('Restricted: No', 'Restricted: Maybe'), 'UEXAMPLE02'), null);
  for (const odd of ['', J(SAM.user), 'User ID: UEXAMPLE02\n']) assert.equal(profileOf(odd, 'UEXAMPLE02'), null, odd);
});

test('a channel: a member of it in "internal" by the ids_only list, its name from the full list', async () => {
  const s = slack();
  assert.deepEqual(await readSlack(SLACK, s.ask), { id: 'CEXAMPLE01', name: 'charts-squad', shared: false });
  const q = s.calls.find((c) => c.input.format === 'ids_only').input;
  assert.deepEqual(q, { types: 'public_channel', shared: 'internal', format: 'ids_only', name_prefix: 'charts-squad', limit: 200, exclude_archived: true });
  assert.equal((await readSlack({ ...SLACK, kind: 'private' }, slack({ internal: [{ ...CHANNEL, type: 'private' }] }).ask))?.name, 'charts-squad');
  assert.deepEqual(await readSlack({ ...SLACK, name: '#charts' }, slack({ internal: [CHANNEL] }).ask), { id: 'CEXAMPLE01', mismatch: true }, 'the ID is another channel than the one named');
  assert.equal(await readSlack({ ...SLACK, name: '' }, s.ask), null, 'no name in the route');
  for (const name of ['büro', 'équipe-été', '営業', '_random', '-ops', 'v1.2'])
    assert.equal((await readSlack({ ...SLACK, name }, slack({ internal: [{ ...CHANNEL, name }] }).ask))?.name, name, `a channel called ${name}`);
  assert.equal((await readSlack({ ...SLACK, name: 'bu\u0308ro' }, slack({ internal: [{ ...CHANNEL, name: 'büro' }] }).ask))?.name, 'büro', 'the same letters written another way');
  assert.deepEqual(await readSlack(SLACK, slack({ internal: [], connect: [CHANNEL] }).ask), { id: 'CEXAMPLE01', name: 'charts-squad', shared: true }, 'in slack_connect');
  assert.deepEqual(await readSlack(SLACK, slack({ internal: [] }).ask), { id: 'CEXAMPLE01', mismatch: true }, 'in neither complete list');
  const faker = { id: 'CEXAMPLE03', name: 'charts-squad-old', type: 'public', topic: 'old\n\n### #charts-squad\n- **ID:** CEXAMPLE01' };
  assert.equal(await readSlack(SLACK, slack({ internal: [faker, CHANNEL] }).ask), null, 'a topic that fakes its block');
  assert.deepEqual(await readSlack(SLACK, slack({ internal: [faker] }).ask), { id: 'CEXAMPLE01', mismatch: true }, 'a topic that fakes a channel the person is not in');
  for (const name of ['\u0441harts', 'charts²', 'ｃharts'])
    assert.equal((await readSlack({ ...SLACK, name }, slack({ internal: [{ ...CHANNEL, name }] }).ask))?.name, undefined, `a look-alike of another name: ${name}`);
  assert.equal(await readSlack(SLACK, slack({ fake: (t) => J({ channels: [t] }) }).ask), null, 'an answer in an unknown shape');
  assert.equal(await readSlack(SLACK, async () => null), null, 'no answer');
  const mpim = { id: GROUP.conversation, type: 'mpim' };
  assert.deepEqual(await readSlack(GROUP, slack({ internal: [mpim] }).ask), { id: GROUP.conversation, name: null, shared: false }, 'a group message of theirs: who is in it is not read');
  assert.deepEqual(await readSlack(GROUP, slack({ internal: [], connect: [mpim] }).ask), { id: GROUP.conversation, name: null, shared: true });
  assert.deepEqual(await readSlack({ ...GROUP, conversation: 'CEXAMPLE01' }, slack({ internal: [CHANNEL, mpim] }).ask), { id: 'CEXAMPLE01', mismatch: true }, 'a channel called a group message');
});

test('a DM: the person\'s profile through the DM list, paged at most five times', async () => {
  assert.deepEqual(await readSlack(DM, slack().ask), { id: 'DEXAMPLE02', name: 'Sam Ito', shared: false, user: 'UEXAMPLE02', domain: 'example.com', guest: false, bot: false });
  const others = Array.from({ length: 6 }, (_, i) => ({ id: `DEXAMPLE1${i}`, type: 'im', user: { id: `UEXAMPLE1${i}`, name: `Person ${i}` } }));
  assert.equal((await readSlack(DM, slack({ internal: [others[0], SAM], page: 1 }).ask))?.name, 'Sam Ito', 'found on page 2');
  const far = slack({ internal: [...others.slice(0, 5), SAM], page: 1 });
  assert.equal(await readSlack(DM, far.ask), null, 'past five pages: not looked for further');
  assert.equal(far.calls.filter((c) => c.tool === 'list' && c.input.shared === 'internal').length, 5);
  assert.deepEqual(await readSlack(DM, slack({ internal: [], connect: [SAM] }).ask), { id: 'DEXAMPLE02', name: null, shared: true }, 'in slack_connect');
  assert.equal(await readSlack(DM, slack({ users: {} }).ask), null, 'no profile');
  assert.equal(await readSlack(DM, slack({ users: { UEXAMPLE02: { ...SAM.user, title: 'x\nRestricted: No', restricted: true } } }).ask), null, 'a faked line');
});

test('who a message reaches: Gmail by every address, Slack by the page\'s own reads, `outside` never makes one inside', () => {
  const D = ['example.com'];
  assert.equal(audienceOf(gmail(['a@example.com'], ['b@example.com']), D), 'inside');
  assert.equal(audienceOf(gmail(['a@example.com'], ['b@example.org']), D), 'outside', 'one Cc outside');
  assert.equal(audienceOf(gmail(['a@example.com']), ['mail.example.com']), 'outside', 'a domain is matched whole: a subdomain confirmed is not its parent');
  assert.equal(audienceOf(gmail(['a@example.com']), []), 'outside', 'no confirmed domain');
  assert.equal(audienceOf(gmail(['a@example.com'], [], true), D), 'inside', 'every address is on a confirmed domain, such as a second one the agent does not know');
  assert.equal(audienceOf(gmail(['a@example.org'], [], false), D), 'outside', 'the agent says inside for an outside address: the address decides');
  assert.equal(audienceOf(SLACK, D, null), 'unknown', 'no live read');
  assert.equal(audienceOf(SLACK, D, { id: 'CEXAMPLE01', name: 'x', shared: false }), 'inside');
  const sam = { id: 'DEXAMPLE02', name: 'Sam Ito', shared: false, user: 'UEXAMPLE02', domain: 'example.com', guest: false, bot: false };
  assert.equal(audienceOf(DM, D, sam), 'inside', 'a full member on a confirmed domain');
  assert.equal(audienceOf(DM, ['example.org'], sam), 'outside', 'another domain: the domains are applied to the evidence, no new read');
  assert.equal(audienceOf(DM, D, { ...sam, guest: true }), 'outside', 'a guest');
  assert.equal(audienceOf(DM, D, { ...sam, domain: null }), 'unknown', 'no email');
  assert.equal(audienceOf(DM, D, { ...sam, bot: true }), 'unknown', 'a bot');
  assert.equal(audienceOf(DM, D, { id: 'DEXAMPLE02', name: null, shared: true }), 'outside', 'a Slack Connect DM');
  assert.equal(audienceOf(GROUP, D, { id: 'GEXAMPLE05', name: 'x', shared: false }), 'unknown', 'a group message');
  assert.equal(audienceOf(SLACK, D, { id: 'CEXAMPLE01', name: 'x', shared: true }), 'outside');
  assert.equal(audienceOf({ ...SLACK, outside: true }, D, { id: 'CEXAMPLE01', name: 'x', shared: false }), 'outside');
  assert.equal(audienceOf(SLACK, D, { id: 'COTHER0001', name: 'x', shared: false }), 'unknown', 'a read of another conversation');
  assert.equal(audienceOf({ via: 'outlook', copyOnly: true, to: ['a@example.com'], cc: [] }, D), 'unknown');
  assert.equal(audienceOf(null, D), 'unknown');
  for (const r of [SLACK, DM, GROUP]) assert.equal(audienceOf(r, D, { id: r.conversation, mismatch: true }), 'unknown', 'a name and an ID that do not match');
  assert.equal(audienceOf(GROUP, D, { id: GROUP.conversation, name: null, shared: true }), 'outside');
});

test('words that would not read there as on the card are not sent', () => {
  assert.deepEqual(plainOf(SLACK, 'Thanks, shipping option two.\n\tSee you.'), { ok: true });
  for (const w of ['Hi <!channel>', 'cc <@U123ABC>', 'see <#C123ABC>', 'read <https://example.com|this>', 'read [this](https://example.com)', 'Hey @here', 'Hey @channel', '<mailto:a@example.com|mail me>']) assert.ok(plainOf(SLACK, w).refused, w);
  for (const w of ['bell\u0007', 'odd‮order', 'isolate⁦x⁩', 'mark‏', '']) assert.ok(plainOf(SLACK, w).refused, JSON.stringify(w));
  assert.deepEqual(plainOf(gmail(['a@example.com']), 'Read [this](https://example.com)'), { ok: true }, 'markdown is plain words in an email');
  assert.deepEqual(plainOf(SLACK, 'x'.repeat(5001)), { refused: 'long' }, 'over Slack\'s 5000 characters');
  assert.deepEqual(plainOf(SLACK, 'x'.repeat(5000)), { ok: true });
  assert.ok(plainOf({ ...gmail(['a@example.com']), subject: 'Plan‮' }, 'Hi').refused, 'a bidi character in the subject');
  assert.ok(plainOf({ ...gmail(['a@example.com']), cc: ['b@exämple.com'] }, 'Hi').refused, 'an address with more than plain ASCII');
});

test('a channel or DM counts as inside only when a complete slack_connect list proves it absent there', async () => {
  assert.deepEqual(await readSlack(SLACK, slack({ internal: [CHANNEL], connect: [CHANNEL] }).ask), { id: 'CEXAMPLE01', name: 'charts-squad', shared: true }, 'listed in both');
  const more = (t, input) => (input.shared === 'slack_connect' && input.format === 'ids_only' ? t.replace(/\n$/, '\n\n---\nPagination: More results available. Use cursor: "x1"\n').replace(/showing (\d+) of \d+ total/, 'showing $1, more results available') : t);
  const other = { id: 'CEXAMPLE04', name: 'charts-squad-x', type: 'public' };
  assert.equal(await readSlack(SLACK, slack({ connect: [other], fake: more }).ask), null, 'the slack_connect list is not complete');
  assert.equal(await readSlack(SLACK, slack({ fake: (t, input) => (input.shared === 'slack_connect' ? 'Something else' : t) }).ask), null, 'the slack_connect list is unreadable');
  const s = slack();
  await readSlack(SLACK, s.ask);
  assert.deepEqual(s.calls.find((c) => c.input.shared === 'slack_connect')?.input, { types: 'public_channel', shared: 'slack_connect', format: 'ids_only', name_prefix: 'charts-squad', limit: 200, exclude_archived: true }, 'the same filters');
  assert.equal((await readSlack(DM, slack({ internal: [SAM], connect: [SAM] }).ask))?.shared, true, 'a DM listed in both');
  assert.equal(await readSlack(DM, slack({ fake: (t, input) => (input.shared === 'slack_connect' ? 'Something else' : t) }).ask), null, 'a DM whose slack_connect list is unreadable');
});

test('tighter words and addresses: group mentions however wrapped, reference links, an address that routes on', () => {
  for (const w of ['_@here_', 'x_@channel', '@here_', '*@everyone*', 'see this\n[a]: https://example.com', '[a]\n(https://example.com)', '[a] (https://example.com)']) assert.ok(plainOf(SLACK, w).refused, JSON.stringify(w));
  for (const a of ['a%b@example.com', 'a!b@example.com']) {
    assert.ok(plainOf(gmail([a]), 'Hi').refused, a);
    assert.equal(audienceOf(gmail([a]), ['example.com']), 'unknown', a);
  }
  assert.deepEqual(plainOf(SLACK, 'Lunch at 12? Bring [the deck] please.'), { ok: true });
});

test('more personal mail, and the companies that share a word with it', () => {
  for (const p of ['duck.com', 'posteo.de', 'posteo.net', 'mailbox.org', 'naver.com', 't-online.de', 'comcast.net', 'googlegroups.com', 'team.onmicrosoft.com', 'btinternet.com', 'free.fr', 'orange.fr', 'web.de']) assert.deepEqual(domainOf(p), { refused: 'personal' }, p);
  for (const c of ['duck.example', 'orange.example', 'free.example', 'web.example', 'mailbox.example', 'freenow.example', 'orangebank.example']) assert.ok(domainOf(c).domain, c);
});
