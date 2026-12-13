// The area review's seven tests, as the script the update skill runs (plugins/fetch/skills/setup/scripts/check-areas.py).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../plugins/fetch/skills/setup/scripts/check-areas.py', import.meta.url));
const python = spawnSync('python3', ['--version']).status === 0;
const run = (settings, rows) => {
  const dir = mkdtempSync(join(tmpdir(), 'areas-'));
  writeFileSync(join(dir, 's.yaml'), settings); writeFileSync(join(dir, 'r.json'), JSON.stringify(rows));
  const out = spawnSync('python3', [SCRIPT, join(dir, 's.yaml'), join(dir, 'r.json'), '--today', '2026-12-13'], { encoding: 'utf8' });
  const lines = out.stdout.trim().split('\n');
  return { last: lines.at(-1), line: (name) => lines.find((l) => l.startsWith(name + ':')) || '', status: out.status };
};
const row = (Area, sticker, more = {}) => ({ Area, 'Area sticker': sticker, Status: 'In flight', ...more });
const many = (n, ...a) => Array.from({ length: n }, () => row(...a));
const TIDY = `areas:
  - { name: "Core app", sticker: "🧭", covers: "the main product" }
  - { name: "Hiring", sticker: "👥", covers: "interviews and onboarding" }
  - { name: "Other", sticker: "📁", covers: "one-offs that fit nowhere else" }

types:
  - { name: "Review", covers: "feedback on someone else's work" }
  - { name: "Planning", covers: "roadmap and priorities" }
`;

test('a tidy record: nothing fires, and the last line says none', { skip: !python }, () => {
  const r = run(TIDY, [...many(6, 'Core app', '🧭'), ...many(3, 'Hiring', '👥'), row('Other', '📁')]);
  assert.equal(r.last, 'review: none');
  assert.equal(r.status, 0);
});

test('each test fires on its own fault, and only then', { skip: !python }, () => {
  const tidy = [...many(6, 'Core app', '🧭'), ...many(3, 'Hiring', '👥')];
  assert.equal(run(TIDY, [...tidy, ...many(10, 'Other', '📁')]).last, 'review: other', 'over a fifth, and ten');
  assert.equal(run(TIDY, [...many(60, 'Core app', '🧭'), ...many(3, 'Hiring', '👥'), ...many(10, 'Other', '📁')]).last, 'review: none', 'ten, but under a fifth');
  assert.equal(run(TIDY.replace('"👥"', '"🦄"'), [...many(6, 'Core app', '🧭'), ...many(3, 'Hiring', '🦄')]).last, 'review: sticker', 'a sticker the page cannot draw');
  assert.equal(run(TIDY, [...tidy, row('Core app', '📱')]).last, 'review: mixed', 'two stickers on one area');
  assert.equal(run(TIDY, [...many(6, 'Core app', '\u{1F9ED}️'), ...many(3, 'Hiring', '👥')]).last, 'review: none', 'the same sticker with its variation mark is the same');
  assert.equal(run(TIDY.replace(', covers: "interviews and onboarding"', ''), tidy).last, 'review: covers');
  assert.equal(run(TIDY.replace('"Hiring"', '"Reviews"'), [...many(6, 'Core app', '🧭'), ...many(3, 'Reviews', '👥')]).last, 'review: type-like', 'a type\'s name, a final s aside');
  assert.equal(run(TIDY.replace('"Hiring"', '"Product reviews"'), [...many(6, 'Core app', '🧭'), ...many(3, 'Product reviews', '👥')]).last, 'review: type-like', 'or a word of it');
  assert.equal(run(TIDY, many(6, 'Core app', '🧭')).last, 'review: retire', 'an area no counted row uses');
  assert.equal(run(TIDY, [...many(6, 'Core app', '🧭'), row('Hiring', '👥', { Status: 'Done', 'Done at': '2026-10-01' })]).last, 'review: retire', 'a row done before the window is not counted');
  assert.equal(run(TIDY, [...many(6, 'Core app', '🧭'), row('Hiring', '👥', { Status: 'Done', 'Done at': '2026-12-01' })]).last, 'review: none', 'one done inside it is');
  assert.equal(run(TIDY.replace('{ name: "Review", covers: "feedback on someone else\'s work" }', '"Review"'), tidy).last, 'review: type-covers', 'a bare type has no covers');
});

test('an area kept on purpose is skipped by the name test and the retire test, and by no other', { skip: !python }, () => {
  const kept = TIDY.replace('"Hiring", sticker: "👥", covers: "interviews and onboarding"', '"Reviews", sticker: "👥", covers: "x", keep: true');
  assert.equal(run(kept, many(6, 'Core app', '🧭')).last, 'review: none');
  assert.equal(run(kept.replace(', covers: "x"', ''), many(6, 'Core app', '🧭')).last, 'review: covers');
});
