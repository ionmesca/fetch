// What an edition's build may change, and what it may not reach (brand/index.mjs, build/people.mjs, pup/pup.mjs).
// Made-up values only.
//   node --test test/edition.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { directory } from '../build/people.mjs';
import { pup } from '../pup/pup.mjs';

test('the pup: an adapter is handed each drawing and what it returns is packed', () => {
  const seen = [], plain = pup();
  const same = pup((sheet, text) => { seen.push(sheet); return text; });
  assert.deepEqual(seen, ['marks', 'scenes', 'peek']);
  assert.deepEqual(same, plain, 'a hook that changes nothing packs the sheets as they are');

  const green = pup((sheet, text) => (sheet === 'peek' ? text.replace('<title>Fetch</title>', '<title>Fetch, another edition</title>')
    : text.replace('.fm-blue{fill:#5396F5}', '.fm-blue{fill:#0A7F4F}').replace(/<path id="p-scarf" class="fm-blue" d="([^"]+)"\/>/, '<g id="p-scarf"><path class="fm-blue" d="$1"/><path class="ed-mark" d="M15 22h2v2h-2z"/></g>')));
  assert.match(plain.css, /\.fm-blue\{fill:#5396F5\}/);
  assert.match(green.css, /\.fm-blue\{fill:#0A7F4F\}/);
  assert.doesNotMatch(green.css, /#5396F5/);
  assert.match(green.defs, /<g id="p-scarf"><path class="fm-blue"[^>]*\/><path class="ed-mark"/);
  assert.match(green.scenes, /ed-mark/, 'the generated module carries the changed marks');
  assert.match(green.scenes, /another%20edition/, 'and the changed peek');
  assert.throws(() => pup(() => undefined), /must return the sheet's text/);
});

test('the directory: empty unless a file is named', () => {
  assert.deepEqual(directory(''), {});
  const dir = mkdtempSync(join(tmpdir(), 'fetch-people-')), file = join(dir, 'people.json'), bad = join(dir, 'bad.json');
  const people = { Lea: { name: 'Lea Okafor', title: 'Park keeper', img: 'data:image/png;base64,AAAA' } };
  writeFileSync(file, JSON.stringify(people));
  writeFileSync(bad, JSON.stringify(['Lea Okafor']));
  assert.deepEqual(directory(file), people);
  assert.throws(() => directory(bad), /a directory is/);
  assert.throws(() => directory(join(dir, 'missing.json')), /no directory could be read/);
});

test("the committed template: the plugin's build stops when an edition's values are set", () => {
  const script = new URL('../build/plugin.mjs', import.meta.url).pathname;
  for (const key of ['FETCH_BRAND', 'FETCH_PEOPLE']) {
    const run = spawnSync(process.execPath, [script], { env: { ...process.env, FETCH_BRAND: '', FETCH_PEOPLE: '', [key]: '/nowhere/edition' }, encoding: 'utf8' });
    assert.equal(run.status, 1, key);
    assert.match(run.stderr, new RegExp(`${key} set\\. .*build/page\\.mjs --template`), key);
    assert.equal(run.stdout, '', `${key}: nothing was built`);
  }
});
