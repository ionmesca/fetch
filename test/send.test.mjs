// Sending a prepared message (app/record/send.mjs): where a draft goes, from its `Send to` or its Slack link, and the one
// connector call that sends it or saves it as a draft. Nothing here calls a connector.   node --test test/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mailOf, sendCall, sendTarget } from '../app/record/send.mjs';

test('Send to: a Slack channel and thread, a DM, a Gmail reply and a new email', () => {
  assert.deepEqual(sendTarget('slack | CEXAMPLE01 | 1700000000.000100'), { via: 'slack', channel: 'CEXAMPLE01', thread: '1700000000.000100' });
  assert.deepEqual(sendTarget('Slack|UEXAMPLE02'), { via: 'slack', channel: 'UEXAMPLE02', thread: null });
  assert.deepEqual(sendTarget('gmail | a@example.com, b@example.com | Re: Plan | 18c0ffee'), { via: 'gmail', to: ['a@example.com', 'b@example.com'], subject: 'Re: Plan', reply: '18c0ffee' });
  assert.deepEqual(sendTarget('gmail | a@example.com | Hello'), { via: 'gmail', to: ['a@example.com'], subject: 'Hello', reply: null });
});

test('no Send to: a Slack permalink is answered in its thread; anything else cannot be sent', () => {
  assert.deepEqual(sendTarget('', 'https://example.slack.com/archives/CEXAMPLE01/p1700000000000100'), { via: 'slack', channel: 'CEXAMPLE01', thread: '1700000000.000100' });
  assert.deepEqual(sendTarget(null, 'https://example.slack.com/archives/CEXAMPLE01/p1700000099000200?thread_ts=1700000000.000100&cid=CEXAMPLE01'), { via: 'slack', channel: 'CEXAMPLE01', thread: '1700000000.000100' });
  for (const [to, url] of [[null, 'https://mail.google.com/mail/u/0/#inbox/abc'], ['', 'https://linear.app/example/issue/PUP-1'], ['slack | #general', null], ['gmail | not an address | Hi', null], ['teams | X', null], [null, 'http://example.slack.com/archives/CEXAMPLE01/p1700000000000100'], [null, 'https://slack.com.example.org/archives/CEXAMPLE01/p1700000000000100']]) assert.equal(sendTarget(to, url), null, `${to} ${url}`);
});

test('an email in any client shows its subject; only Gmail can be sent to; an email never falls back to Slack', () => {
  assert.deepEqual(mailOf('outlook | a@example.com | Re: Plan | AAMkAGI2-1'), { client: 'outlook', to: ['a@example.com'], subject: 'Re: Plan', reply: 'AAMkAGI2-1' });
  assert.deepEqual(mailOf('email | a@example.com | Plan'), { client: 'email', to: ['a@example.com'], subject: 'Plan', reply: null });
  for (const x of ['', null, 'slack | CEXAMPLE01', 'outlook | not an address | Hi']) assert.equal(mailOf(x), null, String(x));
  assert.equal(sendTarget('outlook | a@example.com | Plan'), null);
  // a subject with a "|" of its own keeps it; the message id is the last part only when it reads as one
  assert.deepEqual(mailOf('gmail | a@example.com | Re: Workshop | Slides | 18c0ffee12'), { client: 'gmail', to: ['a@example.com'], subject: 'Re: Workshop | Slides', reply: '18c0ffee12' });
  assert.deepEqual(mailOf('gmail | a@example.com | Re: Workshop | Slides'), { client: 'gmail', to: ['a@example.com'], subject: 'Re: Workshop | Slides', reply: null });
  // an email whose Send to is empty and whose Target URL is the Slack message it came from: Copy only, never Slack
  const slack = 'https://example.slack.com/archives/CEXAMPLE01/p1700000000000100';
  assert.equal(sendTarget('', slack, { email: true }), null);
  assert.deepEqual(sendTarget('', slack, { email: false }), { via: 'slack', channel: 'CEXAMPLE01', thread: '1700000000.000100' });
});

test('the call: send or draft, in Slack or Gmail, the words as they stand', () => {
  const slack = sendTarget('slack | CEXAMPLE01 | 1700000000.000100'), dm = sendTarget('slack | UEXAMPLE02');
  assert.deepEqual(sendCall(slack, 'Hi', 'send'), { via: 'slack', tool: 'slack_send_message', input: { channel_id: 'CEXAMPLE01', message: 'Hi', thread_ts: '1700000000.000100' } });
  assert.deepEqual(sendCall(dm, 'Hi', 'draft'), { via: 'slack', tool: 'slack_send_message_draft', input: { channel_id: 'UEXAMPLE02', message: 'Hi' } });
  const reply = sendTarget('gmail | a@example.com | Re: Plan | 18c0ffee'), fresh = sendTarget('gmail | a@example.com | Plan');
  assert.deepEqual(sendCall(reply, 'Yes', 'send'), { via: 'gmail', tool: 'reply', input: { messageId: '18c0ffee', body: 'Yes', to: ['a@example.com'] } });
  assert.deepEqual(sendCall(reply, 'Yes', 'draft'), { via: 'gmail', tool: 'create_draft', input: { to: ['a@example.com'], subject: 'Re: Plan', body: 'Yes', replyToMessageId: '18c0ffee' } });
  assert.deepEqual(sendCall(fresh, 'Yes', 'send'), { via: 'gmail', tool: 'send_message', input: { to: ['a@example.com'], subject: 'Plan', body: 'Yes' } });
  assert.deepEqual(sendCall(fresh, 'Yes', 'draft'), { via: 'gmail', tool: 'create_draft', input: { to: ['a@example.com'], subject: 'Plan', body: 'Yes' } });
});
