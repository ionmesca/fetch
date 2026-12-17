// Where a prepared message goes (app/record/send.mjs): its route, read strictly from `Send to`, and the one draft call
// Save draft makes. Nothing here calls a connector.   node --test test/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { draftCall, draftNames, listNames, placeOf, profileNames, routeOf, sendCall, sendNames, sentOf, slackLink, subjectOf } from '../app/record/send.mjs';

const J = (o) => JSON.stringify(o);
const THREAD = { via: 'slack', conversation: 'CEXAMPLE01', kind: 'public', mode: 'thread', root: '1700000000.000100', outside: false, name: '#charts-squad' };
const DM = { via: 'slack', conversation: 'DEXAMPLE02', kind: 'dm', mode: 'post', outside: false, name: 'Sam Ito' };
const NEW = { via: 'gmail', mode: 'new', to: ['bookings@example.com'], subject: 'Table for six', outside: true };
const REPLY = { via: 'gmail', mode: 'reply', to: ['a@example.com'], cc: ['b@example.org'], subject: 'Plan', message: '18c0ffee12345678', thread: '18c0ffee00000001', outside: false };

test('a route: a Slack thread, a DM, a new Gmail email, a Gmail reply with Cc', () => {
  assert.deepEqual(routeOf(J(THREAD), 'Reply').route, { via: 'slack', conversation: 'CEXAMPLE01', kind: 'public', mode: 'thread', root: '1700000000.000100', outside: false, name: '#charts-squad' });
  assert.deepEqual(routeOf(J(DM), 'Nudge').route, { via: 'slack', conversation: 'DEXAMPLE02', kind: 'dm', mode: 'post', root: null, outside: false, name: 'Sam Ito' });
  assert.deepEqual(routeOf(J(NEW), 'Email').route, { via: 'gmail', mode: 'new', to: ['bookings@example.com'], cc: [], subject: 'Table for six', message: null, thread: null, outside: true });
  assert.deepEqual(routeOf(J({ v: 1, ...REPLY }), 'Reply').route, { via: 'gmail', mode: 'reply', to: ['a@example.com'], cc: ['b@example.org'], subject: 'Plan', message: '18c0ffee12345678', thread: '18c0ffee00000001', outside: false });
  assert.deepEqual(routeOf('', 'Reply'), {}, 'no Send to: no route, nothing refused');
  assert.deepEqual(routeOf(null, 'Reply'), {});
});

test('another email client: its subject and addresses, Copy only', () => {
  const r = routeOf(J({ via: 'outlook', to: ['a@example.com'], subject: 'Re: Plan', outside: true }), 'Email').route;
  assert.deepEqual(r, { via: 'outlook', copyOnly: true, client: 'Outlook', to: ['a@example.com'], cc: [], subject: 'Re: Plan', outside: true });
  assert.equal(routeOf(J({ via: 'email', to: ['a@example.com'], subject: 'Plan', outside: false }), 'Email').route.copyOnly, true);
  assert.throws(() => draftCall(r, { text: 'Hi' }), /no drafts in outlook/);
});

test('refused, never guessed: each malformed route leaves the draft Copy only', () => {
  const bad = [
    ['the old pipe format', 'slack | CEXAMPLE01 | 1700000000.000100', 'Reply'],
    ['not JSON', '{via: slack}', 'Reply'],
    ['a list', '[]', 'Reply'],
    ['an unknown key', J({ ...THREAD, channel: 'CEXAMPLE01' }), 'Reply'],
    ['another version', J({ v: 2, ...THREAD }), 'Reply'],
    ['an unknown app', J({ ...THREAD, via: 'teams' }), 'Reply'],
    ['outside missing', J({ ...THREAD, outside: undefined }), 'Reply'],
    ['outside not a yes or no', J({ ...THREAD, outside: 'no' }), 'Reply'],
    ['a channel name for an id', J({ ...THREAD, conversation: '#charts-squad' }), 'Reply'],
    ['a user id for a conversation', J({ ...DM, conversation: 'UEXAMPLE02' }), 'Nudge'],
    ['a DM kind on a channel', J({ ...THREAD, kind: 'dm' }), 'Reply'],
    ['a channel kind on a DM', J({ ...DM, kind: 'public' }), 'Nudge'],
    ['a thread without its root', J({ ...THREAD, root: undefined }), 'Reply'],
    ['a time stamp missing its dot', J({ ...THREAD, root: '1700000000000100' }), 'Reply'],
    ['a time stamp a digit short', J({ ...THREAD, root: '170000000.000100' }), 'Reply'],
    ['a post with a root', J({ ...DM, root: '1700000000.000100' }), 'Nudge'],
    ['an unknown mode', J({ ...THREAD, mode: 'reply' }), 'Reply'],
    ['an email with a Slack route', J(THREAD), 'Email'],
    ['a brief with a route', J(NEW), 'Brief'],
    ['no addresses', J({ ...NEW, to: [] }), 'Email'],
    ['a name for an address', J({ ...NEW, to: ['Venue'] }), 'Email'],
    ['two addresses in one', J({ ...NEW, to: ['a@example.com, b@example.com'] }), 'Email'],
    ['a bad Cc', J({ ...REPLY, cc: ['not an address'] }), 'Reply'],
    ['a new email with no subject', J({ ...NEW, subject: ' ' }), 'Email'],
    ['a subject that is not text', J({ ...NEW, subject: 42 }), 'Email'],
    ['a reply without the message it answers', J({ ...REPLY, message: undefined }), 'Reply'],
    ['a reply without its thread', J({ ...REPLY, thread: undefined }), 'Reply'],
    ['a reply id with spaces', J({ ...REPLY, message: 'not an id' }), 'Reply'],
    ['a new email naming a message', J({ ...NEW, message: '18c0ffee12345678' }), 'Email'],
  ];
  for (const [why, sendTo, kind] of bad) { const r = routeOf(sendTo, kind); assert.ok(r.refused && !r.route, `${why}: ${JSON.stringify(r)}`); }
});

test('a subject that ends in an id-like word is a subject: a new email stays new', () => {
  const r = routeOf(J({ ...NEW, subject: 'Invoice 18c0ffee12345678' }), 'Email').route;
  assert.equal(r.mode, 'new'); assert.equal(r.message, null); assert.equal(subjectOf(r), 'Invoice 18c0ffee12345678');
  assert.equal(subjectOf(routeOf(J(REPLY), 'Reply').route), 'Re: Plan');
  assert.equal(subjectOf(routeOf(J({ ...REPLY, subject: 'RE: Plan' }), 'Reply').route), 'RE: Plan', 'no second Re:');
  assert.equal(subjectOf(routeOf(J(THREAD), 'Reply').route), '');
});

test('the draft call: Slack in its thread or conversation, Gmail new or a reply with Cc, the words exactly as typed', () => {
  const words = 'Thanks,\nRobin\n\n  P.S. Two spaces stay.  ';
  assert.deepEqual(draftCall(routeOf(J(THREAD), 'Reply').route, { text: words }), { via: 'slack', input: { channel_id: 'CEXAMPLE01', message: words, thread_ts: '1700000000.000100' } });
  assert.deepEqual(draftCall(routeOf(J(DM), 'Nudge').route, { text: 'Hi' }), { via: 'slack', input: { channel_id: 'DEXAMPLE02', message: 'Hi' } }, 'a post has no thread');
  assert.deepEqual(draftCall(routeOf(J(NEW), 'Email').route, { text: words }), { via: 'gmail', input: { to: ['bookings@example.com'], subject: 'Table for six', body: words } });
  assert.deepEqual(draftCall(routeOf(J(REPLY), 'Reply').route, { text: 'Yes' }), { via: 'gmail', input: { to: ['a@example.com'], cc: ['b@example.org'], subject: 'Re: Plan', body: 'Yes', replyToMessageId: '18c0ffee12345678' } });
});

test('every field is the type it must be before it is read: a list, an object, a number or null where text goes is refused, and nothing throws', () => {
  const bad = [
    ['a conversation in a list', J({ ...THREAD, conversation: ['CEXAMPLE01'] }), 'Reply'],
    ['a conversation as an object', J({ ...THREAD, conversation: { id: 'CEXAMPLE01' } }), 'Reply'],
    ['a root in a list', J({ ...THREAD, root: ['1700000000.000100'] }), 'Reply'],
    ['a kind in a list', J({ ...THREAD, kind: ['public'] }), 'Reply'],
    ['a mode in a list', J({ ...THREAD, mode: ['thread'] }), 'Reply'],
    ['a name in a list', J({ ...THREAD, name: ['#charts-squad'] }), 'Reply'],
    ['a via in a list', J({ ...THREAD, via: ['slack'] }), 'Reply'],
    ['a reply id in a list', J({ ...REPLY, message: ['18c0ffee12345678'] }), 'Reply'],
    ['a thread id as an object', J({ ...REPLY, thread: { id: '18c0ffee00000001' } }), 'Reply'],
    ['a subject in a list', J({ ...NEW, subject: ['Table for six'] }), 'Email'],
    ['to as text, not a list', J({ ...NEW, to: 'bookings@example.com' }), 'Email'],
    ['an address that is a list', J({ ...NEW, to: [['bookings@example.com']] }), 'Email'],
    ['cc as null', J({ ...REPLY, cc: null }), 'Reply'],
    ['a version as text', J({ v: '1', ...THREAD }), 'Reply'],
    ['the empty key', J({ ...THREAD, '': 1 }), 'Reply'],
    ['__proto__ as a key', '{"via":"slack","conversation":"CEXAMPLE01","kind":"public","mode":"post","outside":false,"__proto__":{"x":1}}', 'Reply'],
    ['constructor as a key', J({ ...DM, constructor: 'x' }), 'Nudge'],
    ['an internal name for the app', J({ ...NEW, via: 'other' }), 'Email'],
    ['an inherited name for the app', J({ ...NEW, via: 'constructor' }), 'Email'],
    ['toString for the app', J({ ...NEW, via: 'toString' }), 'Email'],
    ['a capitalised app', J({ ...THREAD, via: 'Slack' }), 'Reply'],
    ['a number', '42', 'Reply'],
    ['a string', '"slack"', 'Reply'],
    ['null', 'null', 'Reply'],
  ];
  for (const [why, sendTo, kind] of bad) {
    let r; assert.doesNotThrow(() => { r = routeOf(sendTo, kind); }, why);
    assert.ok(r.refused && !r.route, `${why}: ${JSON.stringify(r)}`);
  }
  for (const odd of [42, {}, [], true, { toString: () => { throw new Error('no'); } }]) { let r; assert.doesNotThrow(() => { r = routeOf(odd, 'Reply'); }); assert.ok(r.refused, JSON.stringify(r)); }
  assert.ok(routeOf(J(THREAD), ['Reply']).refused, 'a kind that is not text');
  const got = routeOf(J(NEW), 'Email').route; got.to.push('x@example.com');
  assert.deepEqual(routeOf(J(NEW), 'Email').route.to, ['bookings@example.com'], 'the route holds its own copy of the addresses');
});

test('a Slack route and its Target URL: the permalink must name the same conversation, and the same thread for a thread', () => {
  const at = (ts, thread) => `https://example.slack.com/archives/CEXAMPLE01/p${ts.replace('.', '')}${thread ? `?thread_ts=${thread}&cid=CEXAMPLE01` : ''}`;
  assert.deepEqual(slackLink(at('1700000000.000200', '1700000000.000100')), { channel: 'CEXAMPLE01', ts: '1700000000.000200', thread: '1700000000.000100' });
  assert.equal(slackLink('https://linear.app/example/issue/PUP-1'), null);
  assert.ok(routeOf(J(THREAD), 'Reply', at('1700000000.000100')).route, 'the thread\'s root itself');
  assert.ok(routeOf(J(THREAD), 'Reply', at('1700000000.000200', '1700000000.000100')).route, 'a message inside that thread');
  assert.ok(routeOf(J(THREAD), 'Reply', 'https://www.notion.so/example').route, 'a link that is not a Slack permalink says nothing');
  assert.ok(routeOf(J(THREAD), 'Reply', null).route, 'no link');
  assert.ok(routeOf(J(THREAD), 'Reply', 'https://example.slack.com/archives/COTHER0001/p1700000000000100').refused, 'another conversation');
  assert.ok(routeOf(J(THREAD), 'Reply', at('1700000000.000300')).refused, 'another thread');
  assert.ok(routeOf(J(THREAD), 'Reply', at('1700000000.000300', '1700000000.000299')).refused, 'a message in another thread');
  const POST = { ...THREAD, mode: 'post', root: undefined };
  assert.ok(routeOf(J(POST), 'Reply', at('1700000000.000300')).route, 'a post beside a message in the channel');
  assert.ok(routeOf(J(POST), 'Reply', at('1700000000.000300', '1700000000.000100')).refused, 'a post where the source is inside a thread: post or thread is not sure');
  assert.ok(routeOf(J(DM), 'Nudge', at('1700000000.000300')).refused, 'a DM route under a channel link');
});

test('a route needs its draft\'s kind: a row whose Kind is empty, or not text, has none', () => {
  for (const kind of ['', undefined, null, 'Brief']) assert.ok(routeOf(J(THREAD), kind).refused, String(kind));
});

test('every Slack permalink form is read: a link to the conversation alone, an Enterprise Grid team, a #fragment', () => {
  assert.deepEqual(slackLink('https://example.slack.com/archives/COTHER0001'), { channel: 'COTHER0001', ts: null, thread: null });
  assert.deepEqual(slackLink('https://example.slack.com/archives/COTHER0001/'), { channel: 'COTHER0001', ts: null, thread: null });
  assert.deepEqual(slackLink('https://org.enterprise.slack.com/archives/CEXAMPLE01/p1700000000000200?thread_ts=1700000000.000100&cid=CEXAMPLE01'), { channel: 'CEXAMPLE01', ts: '1700000000.000200', thread: '1700000000.000100' });
  assert.deepEqual(slackLink('https://example.slack.com/archives/CEXAMPLE01/p1700000000000200?thread_ts=1700000000.000100#top'), { channel: 'CEXAMPLE01', ts: '1700000000.000200', thread: '1700000000.000100' });
  assert.equal(slackLink('https://example.slack.com/archives/CEXAMPLE01/p1700000000000200#thread_ts=1700000000.000100').thread, null, 'a fragment is not the query');
  const POST = { ...THREAD, mode: 'post', root: undefined };
  assert.ok(routeOf(J(THREAD), 'Reply', 'https://example.slack.com/archives/COTHER0001').refused, 'another conversation, linked alone');
  assert.ok(routeOf(J(POST), 'Reply', 'https://org.enterprise.slack.com/archives/COTHER0001/p1700000000000300').refused, 'another conversation on an Enterprise Grid team');
  assert.ok(routeOf(J(THREAD), 'Reply', 'https://example.slack.com/archives/CEXAMPLE01').refused, 'the conversation alone never confirms a thread');
  assert.ok(routeOf(J(POST), 'Reply', 'https://example.slack.com/archives/CEXAMPLE01').route, 'a post to the conversation it links');
  assert.ok(routeOf(J(POST), 'Reply', 'https://example.slack.com/archives/CEXAMPLE01/p1700000000000300?thread_ts=1700000000.000100#top').refused, 'a post where the source is inside a thread, with a #fragment');
});

test('a draft tool by either of its spellings, and never another tool', () => {
  assert.deepEqual(draftNames('slack'), ['slack_send_message_draft', 'send_message_draft']);
  assert.deepEqual(draftNames('gmail'), ['create_draft', 'gmail_create_draft']);
  for (const via of ['outlook', 'email', '__proto__', 'constructor', '']) assert.deepEqual(draftNames(via), [], via);
});

test('the send call: every address given, a reply by its thread, never a draft or a message id', () => {
  const words = 'Thanks,\nRobin';
  assert.deepEqual(sendCall(routeOf(J(THREAD), 'Reply').route, { text: words }), { via: 'slack', input: { channel_id: 'CEXAMPLE01', message: words, thread_ts: '1700000000.000100' } });
  assert.deepEqual(sendCall(routeOf(J(DM), 'Nudge').route, { text: 'Hi' }), { via: 'slack', input: { channel_id: 'DEXAMPLE02', message: 'Hi' } });
  assert.deepEqual(sendCall(routeOf(J(NEW), 'Email').route, { text: words }), { via: 'gmail', input: { to: ['bookings@example.com'], subject: 'Table for six', body: words } });
  const reply = sendCall(routeOf(J(REPLY), 'Reply').route, { text: 'Yes' });
  assert.deepEqual(reply, { via: 'gmail', input: { to: ['a@example.com'], cc: ['b@example.org'], subject: 'Re: Plan', body: 'Yes', replyThreadId: '18c0ffee00000001' } });
  for (const k of ['replyToMessageId', 'draftId', 'bcc', 'htmlBody', 'includeSignature']) assert.ok(!(k in reply.input), k);
  assert.throws(() => sendCall(routeOf(J({ via: 'outlook', to: ['a@example.com'], subject: 'x', outside: false }), 'Email').route, { text: 'x' }));
});

test('the send tool and the conversation read by either spelling, and never another tool', () => {
  assert.deepEqual(sendNames('slack'), ['slack_send_message', 'send_message']);
  assert.deepEqual(sendNames('gmail'), ['send_message', 'gmail_send_message']);
  assert.deepEqual(listNames('slack'), ['slack_list_user_channels', 'list_user_channels']);
  assert.deepEqual(profileNames('slack'), ['slack_read_user_profile', 'read_user_profile']);
  assert.deepEqual(listNames('gmail'), []); assert.deepEqual(profileNames('gmail'), []);
  for (const via of ['outlook', '__proto__', 'constructor', '']) { assert.deepEqual(sendNames(via), [], via); assert.deepEqual(listNames(via), [], via); assert.deepEqual(profileNames(via), [], via); }
});

test('where to check a message that may have gone: built from the route, a Slack link only for the same conversation', () => {
  const at = 'https://example.slack.com/archives/CEXAMPLE01/p1700000000000100';
  assert.equal(placeOf(routeOf(J(THREAD), 'Reply').route, at), at);
  assert.equal(placeOf(routeOf(J(THREAD), 'Reply').route, 'https://example.slack.com/archives/COTHER0001/p1700000000000100'), null);
  assert.equal(placeOf(routeOf(J(THREAD), 'Reply').route, 'https://evil.example/archives/CEXAMPLE01'), null);
  assert.equal(placeOf(routeOf(J(REPLY), 'Reply').route, null), 'https://mail.google.com/mail/u/0/#all/18c0ffee00000001');
  assert.equal(placeOf(routeOf(J(NEW), 'Email').route, 'https://mail.google.com/mail/u/0/#inbox/x'), 'https://mail.google.com/mail/u/0/#sent');
});

test('a send answered: sent only with an id, a time stamp or a link; anything else is unclear', () => {
  const slack = routeOf(J(THREAD), 'Reply').route, mail = routeOf(J(NEW), 'Email').route;
  assert.deepEqual(sentOf({ payload: { ok: true, channel: 'CEXAMPLE01', ts: '1700000001.000200' } }, slack, null), { url: null });
  assert.deepEqual(sentOf({ payload: { ok: true, ts: '1700000001.000200', permalink: 'https://example.slack.com/archives/CEXAMPLE01/p1700000001000200' } }, slack), { url: 'https://example.slack.com/archives/CEXAMPLE01/p1700000001000200' });
  assert.deepEqual(sentOf({ payload: { id: '18c0ffee99999999', threadId: '18c0ffee99999999' } }, mail), { url: 'https://mail.google.com/mail/u/0/#all/18c0ffee99999999' });
  for (const res of [null, {}, { payload: { ok: true } }, { payload: 'sent' }, { payload: { ts: 'soon' } }, { content: [{ type: 'text', text: 'Message sent' }] }]) assert.equal(sentOf(res, slack), null, JSON.stringify(res));
  assert.equal(sentOf({ payload: { ok: true } }, mail), null);
});

test('a Slack answer names the message by its link or time stamp, only in the conversation it was sent to', () => {
  const r = routeOf(J(THREAD), 'Reply').route, at = (c) => `https://example.slack.com/archives/${c}/p1700000000000900`;
  assert.deepEqual(sentOf({ structuredContent: { message_link: at('CEXAMPLE01'), message_context: { message_ts: '1700000000.000900', channel_id: 'CEXAMPLE01' } } }, r), { url: at('CEXAMPLE01') });
  assert.deepEqual(sentOf({ structuredContent: { message_link: at('COTHER0001'), message_context: { message_ts: '1700000000.000900' } } }, r), { url: null }, 'never a link to another conversation');
  assert.equal(sentOf({ structuredContent: { ok: true } }, r), null);
});

test('Gmail\'s own link to the message, when it is on mail.google.com itself', () => {
  const mail = routeOf(J(NEW), 'Email').route;
  const view = 'https://mail.google.com/mail/?authuser=robin@example.com#all/18c0ffee99999999';
  assert.deepEqual(sentOf({ payload: { id: '18c0ffee99999999', threadId: '18c0ffee99999999', viewUrl: view } }, mail), { url: view });
  for (const odd of ['https://mail.google.com.example.org/mail/#all/x', 'http://mail.google.com/mail/#all/x', 'https://evil.example/https://mail.google.com/', 'javascript:alert(1)', 42]) {
    assert.deepEqual(sentOf({ payload: { id: '18c0ffee99999999', viewUrl: odd } }, mail), { url: 'https://mail.google.com/mail/u/0/#all/18c0ffee99999999' }, String(odd));
  }
});
