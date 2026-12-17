// Where and when a trail line happened, short enough for a row, and a prep's text read as a brief (app/text.mjs).
// Made-up lines only.
//   node --test test/text.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { setNow } from '../app/days.mjs';
import { ago, bareUrl, briefOf, leadOf, linkName, pointOf, roleOf, settledOf, shortUrl, webUrl, whereShort } from '../app/text.mjs';

setNow('2026-12-04T09:40:00');

test('where and when, short enough for a row', () => {
  assert.equal(whereShort('Slack #pup-park'), '#pup-park');
  assert.equal(whereShort('Slack DM Lea Okafor'), 'Lea Okafor');
  assert.equal(whereShort('Slack group DM (Juno, Theo)'), 'Group DM');
  assert.equal(whereShort('Meeting note "Weekly walk: Cleanup"'), 'Weekly walk: Cleanup');
  assert.equal(whereShort('Linear PUP-346'), 'PUP-346');
  assert.equal(ago('2026-12-04T09:15'), '25m');
  assert.equal(ago('2026-12-04T06:40'), '3h');
  assert.equal(ago('2026-12-03T18:00'), '1d');
  assert.equal(ago('2026-11-26T10:00'), '26 Nov');
});

const PREP = `About
Review of the draft roadmap. Your group challenges it bottom up.

Read first
Draft brief | https://example.com/doc/abc#the-brief
Kim's message | https://example.slack.com/archives/C01/p123
https://www.example.com/a/very/long/path/to/the/launch-checklist?week=50

What to know
- Output: one page per group, seven sections.
- Input due Wed 16 Dec; share the link in the channel.
Ask in the channel when unsure.`;

test('a prep as a brief: headings over runs of text, of links and of list items', () => {
  assert.deepEqual(briefOf(PREP), [
    { head: 'About', body: [{ kind: 'text', lines: ['Review of the draft roadmap. Your group challenges it bottom up.'] }] },
    { head: 'Read first', body: [{ kind: 'links', items: [{ label: 'Draft brief', url: 'https://example.com/doc/abc#the-brief' }, { label: 'Kim\'s message', url: 'https://example.slack.com/archives/C01/p123' }, { label: '', url: 'https://www.example.com/a/very/long/path/to/the/launch-checklist?week=50' }] }] },
    { head: 'What to know', body: [{ kind: 'list', items: ['Output: one page per group, seven sections.', 'Input due Wed 16 Dec; share the link in the channel.'] }, { kind: 'text', lines: ['Ask in the channel when unsure.'] }] },
  ]);
  // one plain sentence, and a part with no heading: as written
  assert.deepEqual(briefOf('Mo is waiting for your review of the keyboard fixes.'), [{ head: null, body: [{ kind: 'text', lines: ['Mo is waiting for your review of the keyboard fixes.'] }] }]);
  assert.deepEqual(briefOf('- one\n- two'), [{ head: null, body: [{ kind: 'list', items: ['one', 'two'] }] }], 'a point is never a heading');
  assert.deepEqual(briefOf('Plan | https://example.com/plan\nmore')[0].head, null, 'nor is a reference');
  assert.deepEqual(briefOf('Goal:\nShip it'), [{ head: 'Goal', body: [{ kind: 'text', lines: ['Ship it'] }] }]);
  assert.deepEqual(briefOf('Read first\n- Plan | https://example.com/plan\n* https://example.com/b')[0].body, [{ kind: 'links', items: [{ label: 'Plan', url: 'https://example.com/plan' }, { label: '', url: 'https://example.com/b' }] }], 'a reference written as a point is a reference');
  assert.deepEqual(briefOf(''), []);
});

test('a prep as a brief: no line is dropped, and only an http(s) address is a link', () => {
  const count = (text) => briefOf(text).reduce((n, { head, body }) => n + (head == null ? 0 : 1) + body.reduce((m, run) => m + (run.lines || run.items).length, 0), 0);
  for (const text of [PREP, 'One\nTwo\nThree', 'A | b | c\n|\n-\n- \n-- x\nhttps://\n\n\n  spaced  \n\t- tabbed', 'Read first\nPlan | javascript:alert(1)\nfile:///etc/hosts\nNote | ftp://example.com/x']) assert.equal(count(text), text.split('\n').filter((l) => l.trim()).length, text);
  const unsafe = briefOf('Read first\nPlan | javascript:alert(1)\nfile:///etc/hosts\nNote | ftp://example.com/x\nOld | http://example.com/old')[0].body;
  assert.deepEqual(unsafe, [{ kind: 'text', lines: ['Plan | javascript:alert(1)', 'file:///etc/hosts', 'Note | ftp://example.com/x'] }, { kind: 'links', items: [{ label: 'Old', url: 'http://example.com/old' }] }]);
  assert.deepEqual(['https://example.com/a b', 'HTTPS://EXAMPLE.COM/A', 'javascript:alert(1)', ' https://example.com ', 'example.com', null].map(webUrl), [null, 'https://example.com/A', null, 'https://example.com/', null, null]);
});

test('a bare address, short enough to read', () => {
  assert.equal(shortUrl('https://www.example.com/doc/abc?x=1#the-brief'), 'example.com/doc/abc');
  assert.equal(shortUrl('https://example.com/'), 'example.com');
  assert.equal(shortUrl('https://www.example.com/a/very/long/path/to/the/launch-checklist?week=50'), 'example.com/…/launch-checklist');
  assert.equal(shortUrl('https://example.com/an-address-with-one-part-that-runs-on-and-on-and-on'), 'example.com/an-address-with-one-part-th…');
  assert.equal(shortUrl('https://example.com/caf%C3%A9/men%C3%BC'), 'example.com/café/menü');
  assert.equal(shortUrl('not an address'), 'not an address');
});

test('an address found in running words: the sentence\'s own full stop or bracket is not part of it', () => {
  assert.equal(bareUrl('https://example.com/plan.'), 'https://example.com/plan');
  assert.equal(bareUrl('https://example.com/plan),'), 'https://example.com/plan');
  assert.equal(bareUrl('https://example.com/wiki/Rust_(language)'), 'https://example.com/wiki/Rust_(language)', 'a bracket the address opened stays');
  assert.equal(bareUrl('https://example.com/wiki/Rust_(language)).'), 'https://example.com/wiki/Rust_(language)');
  assert.equal(bareUrl('https://example.com/a?b=1'), 'https://example.com/a?b=1');
  assert.deepEqual(briefOf('https://example.com/plan.')[0].body, [{ kind: 'links', items: [{ label: '', url: 'https://example.com/plan' }] }], 'an address alone on a line, with the full stop that ends it');
});

test('a decision or a brief: "Heading: words" on one line is a heading too, and two names in one part are a list', () => {
  const [q, o, g] = briefOf('Question: This week or next?\n\nOptions and views:\n- This week (Nora): "sooner"; fewer tests.\n- Next week (Ravi): more tests.\n\nRecommendation (guess): Next week.');
  assert.deepEqual(q, { head: 'Question', body: [{ kind: 'text', lines: ['This week or next?'] }] });
  assert.equal(o.head, 'Options and views'); assert.equal(o.body[0].items.length, 2);
  assert.equal(g.head, 'Recommendation (guess)');
  assert.deepEqual(briefOf('What to do?\n\nOption one: short.\nOption two: long.')[1], { head: null, body: [{ kind: 'list', items: ['Option one: short.', 'Option two: long.'] }] });
  assert.equal(briefOf('Dana: asked for the numbers')[0].head, null, 'one line alone is a line');
  assert.deepEqual(briefOf('Nora: yes\nTom: no')[0].body, [{ kind: 'list', items: ['Nora: yes', 'Tom: no'] }]);
  assert.deepEqual(['The question asked', 'Question', 'Goal', 'About', 'Draft answer (for #kit)', 'Questions people ask', 'Shared'].map(roleOf), ['ask', 'ask', 'ask', 'ask', 'answer', null, null]);
  assert.deepEqual(leadOf('This week (Nora): "sooner"; fewer tests'), { name: 'This week (Nora)', words: '"sooner"; fewer tests' });
  assert.equal(leadOf('It is ready. Note: later').name, ''); assert.equal(leadOf('https://example.com/a').name, ''); assert.equal(leadOf('At 14:00 we start').name, '');
});

test('what is decided and what is still open: a point each, whatever stands inside its brackets or quotes', () => {
  const of = (d, o) => settledOf(d, o);
  assert.deepEqual(of('Keep it short; No illustrations', 'Who signs off?'), { decided: ['Keep it short', 'No illustrations'], open: ['Who signs off?'] });
  assert.deepEqual(of('', 'colours; export (Juno wants a view; only 3 used it); "a; b" or c').open, ['colours', 'export (Juno wants a view; only 3 used it)', '"a; b" or c']);
  assert.deepEqual(of('', 'a (never closed; b\n- c').open, ['a (never closed', 'b', 'c'], 'a bracket left open holds nothing back');
  assert.deepEqual(of('nothing yet; Juno prefers a warning', 'colours'), { decided: [], open: ['colours', 'Juno prefers a warning'] }, 'beside "nothing yet" nothing is decided');
  for (const none of ['nothing yet', 'None.', 'n/a', 'Not yet', 'No decisions yet', '', null]) assert.deepEqual(of(none, none), { decided: [], open: [] }, String(none));
  assert.deepEqual(of('Nothing ships on Friday', '').decided, ['Nothing ships on Friday']);
  assert.deepEqual(of('-10% agreed; *Nora* owns it; Launch Monday; Not yet', 'see https://example.com/a;b=1 first; c'), { decided: ['-10% agreed', '*Nora* owns it', 'Launch Monday'], open: ['see https://example.com/a;b=1 first', 'c'] });
  assert.deepEqual(pointOf('export format (Juno suggests a separate saved view)'), { words: 'Export format', aside: 'Juno suggests a separate saved view' });
  assert.deepEqual(pointOf('iOS first (short)'), { words: 'iOS first (short)', aside: '' });
});

test('what an address opens, in words', () => {
  const names = { 'https://example.slack.com/archives/C01/p1795688574552419?thread_ts=1': 'Slack message', 'https://www.notion.so/example/release-plan': 'Notion page', 'https://app.notion.com/p/0123': 'Notion page', 'https://www.figma.com/design/abc': 'Figma file', 'https://linear.app/example/issue/MOB-214/photos': 'MOB-214', 'https://github.com/example/kit/pull/82': 'kit #82', 'https://example.com/plan': null, 'https://notslack.com/archives/C01/p1': null, 'nonsense': null };
  for (const [u, name] of Object.entries(names)) assert.equal(linkName(u), name, u);
});
