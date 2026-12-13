// The number the drawn sets are picked by (app/sets.mjs, hash). Made-up names only.
//   node --test test/sets.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { doodle, doodlePaper, hash, palette } from '../app/sets.mjs';

test('a name’s number ignores case and the space around it, and stays what it was: a doodle, a folder and a stored read mark hang on it', () => {
  assert.equal(hash('Mo Varga'), hash('  mo varga '));
  assert.deepEqual([hash('Mo Varga'), hash('Design system')], [3712486256, 906230743]);
  assert.equal(hash(null), hash(''));
});

test('exact: words that differ only in case have different numbers, and words with no capitals keep the one they had', () => {
  assert.notEqual(hash('Bring the Q3 numbers.', true), hash('Bring the q3 numbers.', true));
  assert.equal(hash('Bring the Q3 numbers.', true), hash(' Bring the Q3 numbers. ', true), 'the space around them still does not count');
  assert.equal(hash('bring the numbers.', true), hash('bring the numbers.'));
});

test('a person’s colour is the paper behind their doodle', () => {
  for (const name of ['Mo Varga', 'Juno Brandt', 'Lea', '']) {
    const paper = doodlePaper(name);
    assert.ok(palette.some(([, p]) => p === paper), name);
    assert.ok(doodle(name).includes(`<rect width="48" height="48" fill="${paper}"`), `${name}: the square the drawing sits on`);
  }
  assert.equal(doodlePaper('Mo Varga'), doodlePaper(' mo varga '));
});
