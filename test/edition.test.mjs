// What an edition's build may change, and what it may not reach (brand/index.mjs, build/people.mjs,
// build/folders.mjs, pup/pup.mjs).
// Made-up values only.
//   node --test test/edition.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { directory } from '../build/people.mjs';
import { editionFolders, foldersModule } from '../build/folders.mjs';
import { pup } from '../pup/pup.mjs';
import { MOTIF_NAMES, OWN, OWN_PICTURES, PICTURES, PLAIN, folderOf, folderSet, hash, palette } from '../app/sets.mjs';
import { areaPictures, written } from '../scripts/area-pictures.mjs';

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

const ROCKETRY = { name: 'Rocketry', d: 'M4 20L12 3L20 20ZM8 14H16', words: ['rocketry'], emoji: [], gloss: 'the rocketry team' };
const TIDE = { name: 'Tide Pool', d: 'M2 12Q7 6 12 12T22 12', words: ['tidepool', 'tides'], emoji: ['🦀'], gloss: 'the tide pool team', pair: 5 };

test('an edition\'s folder pictures: worn by the areas that name them, and by no other', () => {
  const own = editionFolders([ROCKETRY, TIDE]), set = folderSet(own), worn = (area, sticker) => set.nameOf(set.folderOf(area, sticker));
  assert.equal(set.folderOf('Rocketry tools'), OWN); assert.ok(set.folderOf('Tide and pool') < OWN, 'by a whole word of the name, and this name holds neither of its words');
  assert.deepEqual([worn('Rocketry tools'), worn('ROCKETRY'), worn('Rocketries'), worn('Tides and currents'), worn('Somewhere', '🦀'), worn('Billing', '🦀')], ['Rocketry', 'Rocketry', 'Rocketry', 'Tide Pool', 'Tide Pool', 'Tide Pool']);
  assert.deepEqual([worn('Rocketry', '📊'), worn('Rocketry billing'), worn('Billing for rocketry', '💰')], ['Rocketry', 'Rocketry', 'Rocketry'], 'an area named for a team wears the team\'s picture, whatever its sticker and its other words');
  assert.deepEqual([worn('Other'), worn('Other', '📁'), worn('Rocketryish'), worn('Tidepooling', '🐶')].map((k) => k === 'Plain' || MOTIF_NAMES.includes(k)), [true, true, true, true], 'no other area wears one');
  assert.equal(worn('Other'), 'Plain');
  // every area of a build without them keeps the folder it had: an edition's pictures come after, and none is picked by chance
  const areas = ['Design system', 'Website', 'Dashboard', 'Planning and team', 'Help centre', 'Feedback', 'Hiring', 'Billing', 'Legal', 'Onboarding', 'Accessibility', 'Other', 'Misc', 'General', 'Everything else', ...Array.from({ length: 600 }, (_, i) => `Zq${i} vx${i * 7}`)];
  const stickers = ['', '📁', '🐶', ...Object.values(PICTURES).flatMap(([, list]) => list.split(' '))];
  for (const area of areas) assert.equal(set.folderOf(area), folderOf(area), area);
  for (const sticker of stickers) for (const area of ['Somewhere', 'Other', 'Billing']) assert.equal(set.folderOf(area, sticker), folderOf(area, sticker), `${area} ${sticker}`);
  assert.ok(areas.every((a) => set.folderOf(a) < OWN) && OWN === PLAIN + 8 && OWN === MOTIF_NAMES.length + 8);
  // its colour: the pair it names, else a stable pick from its name; its path, drawn as the others are
  assert.deepEqual([set.pairOf(OWN), set.pairOf(OWN + 1), set.pairOf(3), set.pairOf(PLAIN + 3)], [hash('Rocketry') % 8, 5, 3, 3]);
  assert.ok(set.folder(OWN + 1).includes(`fill="${palette[5][1]}"`) && set.folder(OWN + 1).includes(`<path d="${TIDE.d}" fill="none"`) && set.jacket(OWN).front.includes(`<path d="${ROCKETRY.d}" fill="none"`));
  assert.equal(set.folder(OWN, '', 'plain').match(/<path/g).length, 1);
});

test('an edition\'s folder pictures reach the page through the build alone, and the instructions\' table lists them', () => {
  assert.deepEqual(editionFolders(undefined), []); assert.deepEqual(OWN_PICTURES, [], 'the open build has none');
  assert.equal(readFileSync(new URL('../app/folders.gen.mjs', import.meta.url), 'utf8'), foldersModule([]), 'app/folders.gen.mjs is the open build\'s');
  const own = editionFolders([ROCKETRY, TIDE]);
  assert.deepEqual(own, [{ ...ROCKETRY }, { ...TIDE }]);
  assert.match(foldersModule(own), /^\/\/ GENERATED[^]*export const EDITION_FOLDERS = \[\{"name":"Rocketry","d":"M4 20L12 3L20 20ZM8 14H16","words":\["rocketry"\]/);
  const lines = areaPictures(own).trim().split('\n');
  assert.deepEqual(lines.slice(-5, -1), ['- Rocketry: the rocketry team · an area named rocketry', '- Tide Pool: the tide pool team · 🦀 · an area named tidepool, tides', '- Plain folder: everything else, no picture · 📁 📂 🗂️ 🗃️ 📎 🖇️', '']);
  assert.equal(areaPictures([]), written(), 'with none, the committed table');
});

test('a bad folder stops the build, by its name', () => {
  const bad = (over, why) => assert.throws(() => editionFolders([{ ...ROCKETRY, ...over }]), why);
  bad({ d: 'M0 0"/><script>alert(1)</script>' }, /folder "Rocketry": its d must be path data/);
  bad({ d: 'url(#paint)' }, /"Rocketry": its d must be path data/); bad({ d: '' }, /its d must be path data/); bad({ d: 12 }, /its d must be path data/); bad({ d: '4 20L12 3' }, /a move first/);
  bad({ d: `M0 0${'L1 1'.repeat(200)}` }, /"Rocketry": its d is 804 characters, over the 600/);
  bad({ name: 'Chart' }, /folder "Chart": its name is already a picture's/); bad({ name: 'plain' }, /folder number 1: its name must be[^]*a capital first/); bad({ name: 'Plain' }, /already a picture's/); bad({ name: '<b>' }, /folder number 1: its name must be/);
  bad({ words: ['Rocketry'] }, /its word "Rocketry" must be one lower-case word/); bad({ words: ['rocket team'] }, /one lower-case word/); bad({ words: 'rocketry' }, /its words must be a list of text/);
  bad({ emoji: ['abc'] }, /its emoji must each be one emoji/); bad({ words: [] }, /no words and no emoji/); bad({ gloss: '' }, /its gloss must be/); bad({ gloss: 'a <b>bold</b> team' }, /its gloss must be/); bad({ pair: 8 }, /its pair must be a whole number from 0 to 7/);
  assert.throws(() => editionFolders([ROCKETRY, { ...TIDE, name: 'Rocketry' }]), /already a picture's/); assert.throws(() => editionFolders([ROCKETRY, { ...TIDE, words: ['rocketry'] }]), /"Tide Pool": its word "rocketry" is also "Rocketry"'s/);
  assert.throws(() => editionFolders({ Rocketry: ROCKETRY }), /not a list/);
  // the build itself: an adapter with a bad folder builds nothing; one with good folders builds only in a copy of the repository
  const dir = mkdtempSync(join(tmpdir(), 'fetch-brand-')), open = new URL('../brand/open/index.mjs', import.meta.url).href, script = new URL('../build/page.mjs', import.meta.url).pathname;
  const adapter = (name, folders) => { const file = join(dir, `${name}.mjs`); writeFileSync(file, `import open from ${JSON.stringify(open)};\nexport default { ...open, name: 'A made-up edition', folders: ${JSON.stringify(folders)} };\n`); return file; };
  const build = (file) => spawnSync(process.execPath, [script], { env: { ...process.env, FETCH_BRAND: file, FETCH_PEOPLE: '' }, encoding: 'utf8' });
  const before = readFileSync(new URL('../app/folders.gen.mjs', import.meta.url), 'utf8');
  const stopped = build(adapter('bad', [{ ...ROCKETRY, d: 'M0 0L9 9 javascript:alert(1)' }]));
  assert.notEqual(stopped.status, 0); assert.match(stopped.stderr, /folder "Rocketry": its d must be path data/); assert.equal(stopped.stdout, '', 'nothing was built');
  if (existsSync(new URL('../.git', import.meta.url))) {
    const kept = build(adapter('good', [ROCKETRY]));
    assert.notEqual(kept.status, 0); assert.match(kept.stderr, /brings folder pictures[^]*copy of the repository/); assert.equal(kept.stdout, '', 'nothing was built');
  }
  assert.equal(readFileSync(new URL('../app/folders.gen.mjs', import.meta.url), 'utf8'), before, 'the tracked module is as it was');
});
