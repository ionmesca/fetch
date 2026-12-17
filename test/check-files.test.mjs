// What check-files.py says about a page's own files. A wrong "older" would replace somebody's edits without a word,
// and a wrong "ok" would let changed code be published or send.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const setup = fileURLToPath(new URL('../plugins/fetch/skills/setup/', import.meta.url));
const page = join(setup, 'assets/fetch-page');
const dir = mkdtempSync(join(tmpdir(), 'check-files-'));
test.after(() => rmSync(dir, { recursive: true, force: true }));

const FILES = ['app.css', 'app.js', 'kit-assets.js'];
const last = (...args) => spawnSync('python3', [join(setup, 'scripts/check-files.py'), ...args], { encoding: 'utf8' })
  .stdout.trim().split('\n').at(-1);
const list = readFileSync(join(setup, 'assets/RELEASED'), 'utf8').trim().split('\n').map(line => line.split('  '));
const sums = (name, rows) => { const file = join(dir, name); writeFileSync(file, rows.join('\n') + '\n'); return file; };
const from = version => FILES.map(name => { const row = list.find(r => r[1] === name && r[2] === version); return row && row[0] + '  ' + name; }).filter(Boolean);
const copy = name => { const to = join(dir, name); mkdirSync(to); for (const f of FILES) copyFileSync(join(page, f), join(to, f)); return to; };

test('the files this plugin ships are current, from a folder or from a list of hashes', () => {
  assert.equal(last('--released', page, ...FILES), 'current');
  assert.equal(last('--released', join(page, 'SHA256SUMS'), ...FILES), 'current');
});

test('the page of an earlier release is older, and never passes the check that lets it publish', () => {
  const ten = sums('ten', from('10'));
  assert.equal(last('--released', ten, ...FILES), 'older');
  assert.match(last(ten, ...FILES), /^STOPPED/);
});

test('files of two earlier releases, as an update cut short leaves them, are older', () => {
  const nine = from('9'), ten = from('10');
  assert.equal(last('--released', sums('mixed', [nine[0], ten[1], ten[2]]), ...FILES), 'older');
});

test('one edited file makes the page unknown, whatever the others are', () => {
  const edited = copy('edited');
  appendFileSync(join(edited, 'app.css'), '/* mine */');
  assert.equal(last('--released', edited, ...FILES), 'unknown');
  assert.equal(last('--released', sums('odd', [...from('10').slice(1), 'a'.repeat(64) + '  app.css']), ...FILES), 'unknown');
});

test('a released file under another file\'s name is not a released file', () => {
  const [css, js, kit] = from('10').map(row => row.slice(0, 64));
  assert.equal(last('--released', sums('swapped', [js + '  app.css', css + '  app.js', kit + '  kit-assets.js']), ...FILES), 'unknown');
});

test('a page that cannot be read whole is not described', () => {
  assert.match(last('--released', sums('short', from('10').slice(1)), ...FILES), /^STOPPED: app.css is missing/);
  assert.match(last('--released', join(dir, 'nowhere'), ...FILES), /^STOPPED/);
});
