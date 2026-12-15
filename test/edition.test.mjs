// What an edition's build may change, and what it may not reach (brand/index.mjs, build/people.mjs,
// build/folders.mjs, pup/pup.mjs): the pup's drawings, the directory, folder pictures for its areas, and its teams.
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
import { editionFolders, editionTeams, foldersModule } from '../build/folders.mjs';
import { pup } from '../pup/pup.mjs';
import { MOTIF_NAMES, OWN, OWN_PICTURES, OWN_TEAMS, PICTURES, PLAIN, folder, folderOf, folderSet, hash, jacket, pairOf, palette, teamKey } from '../app/sets.mjs';
import { AREA_TEAMS, MADE_UP, TEAMS } from '../host/teams.mjs';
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
  assert.equal(readFileSync(new URL('../app/folders.gen.mjs', import.meta.url), 'utf8'), foldersModule([], []), 'app/folders.gen.mjs is the open build\'s');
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

/* ---------- an edition's teams ---------- */
const SVG = (shapes) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${shapes}</svg>`;
const HARBOUR = { name: 'Harbour', cut: SVG('<circle cx="12" cy="12" r="9" fill="#A9D6FA" stroke="#20283C"/>'), folder: 'Anchor' };
const LANTERN = { name: 'Lantern Makers', cut: SVG('<path d="M6 4H18V20H6Z" fill="#FFD878"/>'), folder: { d: 'M6 4H18V20H6ZM12 4V20' } };

test('an edition\'s teams, checked: a name, a colour cut made an image\'s address, and a folder picture by name or by path', () => {
  assert.deepEqual(editionTeams(undefined), []);
  const teams = editionTeams([HARBOUR, { ...LANTERN, name: '  Lantern Makers ', cut: `<!-- drawn by hand -->\n${LANTERN.cut}\n` }]);
  assert.deepEqual(teams.map((t) => [t.name, t.folder]), [['Harbour', 'Anchor'], ['Lantern Makers', { d: 'M6 4H18V20H6ZM12 4V20' }]]);
  assert.equal(teams[0].cut, `data:image/svg+xml,${encodeURIComponent(HARBOUR.cut)}`);
  assert.equal(decodeURIComponent(teams[1].cut.slice('data:image/svg+xml,'.length)), LANTERN.cut, 'comments and the space round it are left out');
  assert.ok(teams.every((t) => /^data:image\/svg\+xml,[A-Za-z0-9%.,;:!*'()~_-]+$/.test(t.cut)), 'an address that can stand in an attribute: no quote, bracket or space');
  assert.match(foldersModule([], teams), /^\/\/ GENERATED[^]*export const EDITION_FOLDERS = \[\];\nexport const EDITION_TEAMS = \[\{"name":"Harbour","cut":"data:image\/svg\+xml,%3Csvg[^"]*","folder":"Anchor"\},\{"name":"Lantern Makers"/);
  assert.deepEqual(OWN_TEAMS, [], 'the open build brings none');
});

test('a team\'s name may hold an ampersand, and it stays as written', () => {
  const [team] = editionTeams([{ ...HARBOUR, name: 'Boats & Kites' }]);
  assert.equal(team.name, 'Boats & Kites');
  assert.equal(folderSet([], [team]).cutOf('boats & kites'), team.cut);
});

test('a bad team stops the build, by its name', () => {
  const bad = (over, why) => assert.throws(() => editionTeams([{ ...HARBOUR, ...over }]), why);
  bad({ name: '' }, /team number 1: its name must be plain text/); bad({ name: '<b>' }, /team number 1: its name/); bad({ name: '!!!' }, /team number 1/); bad({ name: 'x'.repeat(61) }, /team number 1/); bad({ name: 7 }, /team number 1/);
  assert.throws(() => editionTeams([HARBOUR, { ...LANTERN, name: 'HARBOUR!' }]), /team "HARBOUR!": its name is also "Harbour"'s, case and marks aside/);
  bad({ cut: 12 }, /team "Harbour": its cut must be SVG text/); bad({ cut: SVG('<path d="M0 0"/>'.repeat(1200)) }, /its cut must be SVG text of 16000 characters at most/);
  bad({ cut: '<circle r="4"/>' }, /its cut must be one <svg>/); bad({ cut: `${HARBOUR.cut}${HARBOUR.cut}` }, /one <svg>/); bad({ cut: SVG(SVG('<path d="M0 0"/>')) }, /one <svg>/);
  bad({ cut: '<svg viewBox="0 0 24 24"><path d="M0 0"/></svg>' }, /must carry xmlns="http:\/\/www\.w3\.org\/2000\/svg" and a viewBox/); bad({ cut: '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>' }, /and a viewBox/);
  for (const [inner, tag] of [['<script>alert(1)</script>', 'script'], ['<image href="https://example.com/a.png"/>', 'image'], ['<text>Harbour</text>', 'text'], ['<style>*{fill:red}</style>', 'style'], ['<use href="#a"/>', 'use'], ['<foreignObject><b>x</b></foreignObject>', 'foreignObject'], ['<a href="https://example.com"><path d="M0 0"/></a>', 'a'], ['<linearGradient id="g"/>', 'linearGradient'], ['<animate attributeName="x"/>', 'animate']]) bad({ cut: SVG(inner) }, new RegExp(`team "Harbour": its cut holds <${tag}>: shapes only`));
  for (const inner of ['<path d="M0 0" onclick="alert(1)"/>', '<path d="M0 0" style="fill:red"/>', '<path d="M0 0" fill="url(#g)"/>', '<path d="M0 0" fill="&#x72;ed"/>', '<path d="M0 0" xlink:href="#a"/>', '<path d="M0 0" fill="\\72 ed"/>']) bad({ cut: SVG(inner) }, /its cut holds more than shapes and their paint/);
  bad({ cut: `<?xml version="1.0"?>${HARBOUR.cut}` }, /one <svg>/); bad({ cut: SVG('<![CDATA[x]]><path d="M0 0"/>') }, /more than shapes/);
  bad({ folder: 'Lighthouse' }, /team "Harbour": its folder must be the name of one of the page's pictures, or \{ d \}/); bad({ folder: undefined }, /its folder must be/); bad({ folder: 'anchor' }, /its folder must be/); bad({ folder: { d: 'M0 0"/><script>' } }, /its folder must be/); bad({ folder: { d: '4 20L12 3' } }, /a move first/); bad({ folder: { d: `M0 0${'L1 1'.repeat(200)}` } }, /its folder's d is 804 characters, over the 600/);
  assert.throws(() => editionTeams({ Harbour: HARBOUR }), /"teams" is not a list/);
  // the build itself: a bad team builds nothing, and good teams build only in a copy of the repository
  const dir = mkdtempSync(join(tmpdir(), 'fetch-teams-')), open = new URL('../brand/open/index.mjs', import.meta.url).href, script = new URL('../build/page.mjs', import.meta.url).pathname;
  const adapter = (name, teams) => { const file = join(dir, `${name}.mjs`); writeFileSync(file, `import open from ${JSON.stringify(open)};\nexport default { ...open, name: 'A made-up edition', teams: ${JSON.stringify(teams)} };\n`); return file; };
  const build = (file) => spawnSync(process.execPath, [script], { env: { ...process.env, FETCH_BRAND: file, FETCH_PEOPLE: '' }, encoding: 'utf8' });
  const before = readFileSync(new URL('../app/folders.gen.mjs', import.meta.url), 'utf8');
  const stopped = build(adapter('bad', [{ ...HARBOUR, cut: SVG('<script>alert(1)</script>') }]));
  assert.notEqual(stopped.status, 0); assert.match(stopped.stderr, /team "Harbour": its cut holds <script>/); assert.equal(stopped.stdout, '', 'nothing was built');
  const unlisted = build(adapter('unlisted', { Harbour: HARBOUR }));
  assert.notEqual(unlisted.status, 0); assert.match(unlisted.stderr, /has "teams" that is not a list/);
  if (existsSync(new URL('../.git', import.meta.url))) {
    const kept = build(adapter('good', [HARBOUR]));
    assert.notEqual(kept.status, 0); assert.match(kept.stderr, /brings folder pictures or teams[^]*copy of the repository/); assert.equal(kept.stdout, '', 'nothing was built');
  }
  assert.equal(readFileSync(new URL('../app/folders.gen.mjs', import.meta.url), 'utf8'), before, 'the tracked module is as it was');
});

test('an area with a team wears the team\'s folder picture in its own colour; without teams every folder is as it was', () => {
  const teams = editionTeams([HARBOUR, LANTERN]), set = folderSet([], teams), plain = folderSet([]);
  assert.equal(set.teams, 2); assert.equal(plain.teams, 0);
  const areas = ['Billing', 'Design system', 'Help centre', 'Other', 'Zq7 vx49', 'Harbour'];
  // no team, or a team the edition did not bring: the folder it had
  for (const area of areas) for (const sticker of ['', '💰', '📁']) for (const team of ['', undefined, null, 'Welcome Crew']) assert.equal(set.folderOf(area, sticker, team), folderOf(area, sticker), `${area} ${sticker} ${team}`);
  for (const area of areas) assert.equal(plain.folderOf(area, '', 'Harbour'), folderOf(area), 'a build with no teams ignores the record\'s team');
  // its team: the team's picture, drawn by the page from its own (Anchor) or from the path it brought, in the area's own colour
  const drawn = (i, s = set) => s.folder(i).match(/<path d="([^"]+)" fill="none"/)?.[1];
  for (const area of areas) {
    const base = folderOf(area), worn = set.folderOf(area, '', 'Harbour'), custom = set.folderOf(area, '', 'Lantern Makers');
    assert.ok(worn >= OWN && custom >= OWN && worn !== custom, area);
    assert.deepEqual([set.pairOf(worn), set.pairOf(custom)], [pairOf(base), pairOf(base)], `${area}: the colour it had`);
    assert.equal(drawn(worn), drawn(MOTIF_NAMES.indexOf('Anchor'), plain), `${area}: the page's own Anchor`);
    assert.equal(drawn(custom), 'M6 4H18V20H6ZM12 4V20');
    assert.ok(set.folder(worn).includes(`fill="${palette[pairOf(base)][1]}"`) && set.jacket(custom).front.includes('<path d="M6 4H18V20H6ZM12 4V20" fill="none"'));
    assert.equal(set.nameOf(worn), 'Harbour');
  }
  assert.notEqual(set.pairOf(set.folderOf('Billing', '', 'Harbour')), set.pairOf(set.folderOf('Design system', '', 'Harbour')), 'two areas of one team stay apart by colour');
  assert.equal(set.folderOf('Billing', '💰', 'harbour'), set.folderOf('Billing', '💰', '  HARBOUR '), 'a team is matched with case and marks aside');
  assert.deepEqual(['Night Owls', 'night-owls', ' NIGHT  OWLS ', 'Nîght Öwls'].map(teamKey), Array(4).fill('night owls'));
  // beside an edition's own pictures: a team's folders are numbered after them, and its team comes before an area's own picture
  const both = folderSet(editionFolders([ROCKETRY]), teams), rocket = both.folderOf('Rocketry', '', 'Harbour');
  assert.deepEqual([both.folderOf('Rocketry'), both.nameOf(both.folderOf('Rocketry')), rocket > OWN, both.nameOf(rocket), both.pairOf(rocket)], [OWN, 'Rocketry', true, 'Harbour', both.pairOf(OWN)]);
  // every folder a build without teams draws is the same markup in a build with them
  for (let i = 0; i < OWN; i++) assert.equal(set.folder(i), folder(i), `folder ${i}`);
  assert.deepEqual(set.jacket(3), jacket(3));
});

test('a team\'s colour cut: on a folder and a jacket in the picture\'s place, and none for a team the edition did not bring', () => {
  const teams = editionTeams([HARBOUR, LANTERN]), set = folderSet([], teams), cut = set.cutOf('Harbour');
  assert.equal(cut, teams[0].cut); assert.equal(set.cutOf('LANTERN MAKERS'), teams[1].cut);
  assert.deepEqual(['', null, undefined, 'Welcome Crew', 'Harbours'].map(set.cutOf), ['', '', '', '', '']);
  assert.equal(folderSet([]).cutOf('Harbour'), '', 'a build with no teams has no cut');
  const worn = set.folderOf('Billing', '', 'Harbour'), on = set.folder(worn, '', '', cut);
  assert.ok(on.includes(`<image class="cut" href="${cut}" x="9.5" y="10" width="21" height="21"/>`), 'a square 21 wide at 9.5, 10 of the 40 drawing');
  assert.equal(on.match(/<path/g).length, 1, 'the cut stands in the line picture\'s place: the folder alone is drawn under it');
  assert.ok(!on.includes('foreignObject') && !set.folder(worn).includes('<image'), 'part of the drawing itself, and only where it is asked for');
  const big = set.jacket(worn, cut);
  assert.ok(big.front.includes(`<image class="cut" href="${cut}" x="75" y="55" width="70" height="70"/>`) && big.front.match(/<path/g).length === 1 && !big.back.includes('<image'));
  // the page writes a cut into its markup, so it draws only what is an SVG image's address
  for (const c of ['javascript:alert(1)', 'https://example.com/a.svg', 'data:text/html,<b>x</b>', 'data:image/svg+xml,"><script>alert(1)</script>', 'data:image/svg+xml,a b', '', 7]) assert.equal(folderSet([], [{ ...teams[0], cut: c }]).cutOf('Harbour'), '', String(c));
});

test('the stand-in\'s made-up teams pass the build\'s own check, and its record names them', () => {
  assert.equal(MADE_UP.length, 5);
  assert.deepEqual(TEAMS, editionTeams(MADE_UP));
  assert.deepEqual(TEAMS.map((t) => t.name), ['Lighthouse', 'Boats & Kites', 'Orchard', 'Night Owls', 'Hiring']);
  assert.ok(TEAMS.some((t) => typeof t.folder === 'string') && TEAMS.some((t) => typeof t.folder === 'object'), 'both ways of bringing a folder picture');
  const set = folderSet([], TEAMS), known = Object.values(AREA_TEAMS).filter((t) => set.cutOf(t));
  assert.equal(new Set(known).size, 5, 'every made-up team has an area');
  assert.deepEqual(Object.entries(AREA_TEAMS).filter(([, t]) => !set.cutOf(t)), [['Feedback', 'Welcome Crew']], 'and one area names a team no edition brings');
  assert.ok(Object.entries(AREA_TEAMS).some(([a, t]) => teamKey(a) === teamKey(t)) && new Set(known).size < known.length, 'an area named as its team, and two areas of one team');
});
