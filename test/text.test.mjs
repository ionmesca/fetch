// Where and when a trail line happened, short enough for a row (app/text.mjs). Made-up lines only.
//   node --test test/text.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { setNow } from '../app/days.mjs';
import { ago, whereShort } from '../app/text.mjs';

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
