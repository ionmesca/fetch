// Where and when a trail line happened, short enough for a row, and a prep's text read as a brief (app/text.mjs).
// Made-up lines only.
//   node --test test/text.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { setNow } from '../app/days.mjs';
import { ago, bareUrl, briefOf, shortUrl, webUrl, whereShort } from '../app/text.mjs';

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
  assert.deepEqual(briefOf('Goal:\nShip it'), [{ head: null, body: [{ kind: 'text', lines: ['Goal:', 'Ship it'] }] }]);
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
