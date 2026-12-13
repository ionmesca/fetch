// The drawn sets (app/sets.mjs): the number they are picked by, and the folder an area wears. Made-up names only.
//   node --test test/sets.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOTIF_NAMES, NEUTRAL, PICTURES, PLAIN, PLAIN_STICKERS, THEMES, doodle, doodlePaper, folder, folderOf, hash, jacket, palette } from '../app/sets.mjs';
import { areaPictures, written } from '../scripts/area-pictures.mjs';

/** The folder an area wears, by its picture's name; 'Plain' for the plain folder. */
const worn = (area, sticker = '') => { const i = folderOf(area, sticker); return i >= PLAIN ? 'Plain' : MOTIF_NAMES[i]; };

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

test('72 pictures in nine rows of eight and 8 plain folders: a folder\'s number is its picture, its column its colour', () => {
  assert.equal(MOTIF_NAMES.length, 72); assert.equal(THEMES.length * 8, MOTIF_NAMES.length); assert.equal(PLAIN, 72);
  assert.deepEqual(MOTIF_NAMES.slice(64), ['Robot', 'Megaphone', 'Magnifier', 'Flask', 'Bug', 'Gear', 'Coin', 'Scales']);
  assert.deepEqual(MOTIF_NAMES.slice(0, 8), ['Blocks', 'Chart', 'Globe', 'Compass', 'Ring', 'Chat', 'Case', 'Bolt'], 'the pictures before keep their numbers');
  const paths = (svg) => svg.match(/<path/g).length;
  assert.deepEqual([paths(folder(1)), paths(folder(71)), paths(folder(PLAIN)), paths(folder(PLAIN + 7)), paths(folder(1, '', 'plain'))], [2, 2, 1, 1, 1], 'a plain folder has no motif');
  assert.equal(folder(PLAIN + 3).match(/fill="(#\w+)"/)[1], folder(3).match(/fill="(#\w+)"/)[1], 'and its column\'s colour');
  assert.deepEqual([paths(jacket(70).front), paths(jacket(PLAIN + 2).front)], [2, 1]);
});

// The stickers a person or an agent would plausibly give a field of work, and the picture each must draw.
const STICKERS = {
  '🤖': 'Robot', '🧠': 'Robot', '💰': 'Coin', '💵': 'Coin', '💳': 'Coin', '🧾': 'Coin', '🏦': 'Coin', '🛒': 'Coin', '🐛': 'Bug', '🐞': 'Bug', '🔒': 'Shield', '🔐': 'Shield', '🛡️': 'Shield', '📣': 'Megaphone', '📢': 'Megaphone',
  '🧪': 'Flask', '🔬': 'Flask', '🧬': 'Flask', '⚖️': 'Scales', '🏛️': 'Scales', '📜': 'Scales', '⚙️': 'Gear', '🛠️': 'Gear', '🔧': 'Gear', '🧰': 'Gear', '🏭': 'Gear', '🔍': 'Magnifier', '🔎': 'Magnifier', '👀': 'Magnifier',
  '🤝': 'People', '👥': 'People', '👤': 'People', '📋': 'Pencil', '📝': 'Pencil', '✏️': 'Pencil', '📱': 'Screen', '🖥️': 'Screen', '💻': 'Code', '⌨️': 'Code', '📊': 'Chart', '📈': 'Chart', '📉': 'Chart', '🌐': 'Globe', '🌍': 'Globe',
  '🧭': 'Compass', '💬': 'Chat', '🗣️': 'Chat', '📞': 'Chat', '💼': 'Case', '⚡': 'Bolt', '🧩': 'Blocks', '📦': 'Blocks', '🎨': 'Palette', '🌈': 'Palette', '🖌️': 'Brush', '🖍️': 'Brush', '✒️': 'Nib', '🖼️': 'Frame', '✂️': 'Scissors',
  '✨': 'Wand', '🪄': 'Wand', '🚀': 'Rocket', '🗺️': 'Map', '🚩': 'Flag', '🏁': 'Flag', '✈️': 'Plane', '🧳': 'Plane', '📍': 'Pin', '📌': 'Pin', '🏠': 'House', '☕': 'Mug', '📖': 'Book', '📚': 'Book', '📄': 'Book', '🎓': 'Book',
  '❤️': 'Heart', '🏥': 'Heart', '🔑': 'Key', '💡': 'Lamp', '🎂': 'Cake', '🎉': 'Cake', '🎵': 'Note', '⭐': 'Star', '🏆': 'Star', '👑': 'Crown', '🎁': 'Gift', '💎': 'Gem', '📷': 'Camera', '🎫': 'Ticket', '🔔': 'Bell', '🚨': 'Bell',
  '📅': 'Calendar', '🗓️': 'Calendar', '⏰': 'Calendar', '🎯': 'Target', '🏢': 'Tree', '🎧': 'Help', '🛟': 'Help', '❓': 'Help', '📧': 'Mail', '✉️': 'Mail', '📥': 'Mail', '🪟': 'Layout', '🔤': 'Type', '🎬': 'Video', '🎥': 'Video',
  '📏': 'Ruler', '📐': 'Ruler', '🎙️': 'Sound', '🎤': 'Sound', '🖱️': 'Cursor', '🗄️': 'Layers', '💾': 'Layers', '🌱': 'Sprout', '♻️': 'Sprout', '☁️': 'Cloud', '🌊': 'Wave', '🌲': 'Pine', '🌸': 'Flower', '☀️': 'Sun', '🌙': 'Moon',
  '🏔️': 'Peaks', '⛵': 'Boat', '🚢': 'Boat', '⛺': 'Tent', '⚓': 'Anchor', '🍐': 'Pear', '🪁': 'Kite', '🍩': 'Ring',
};
// Considered, and no picture says it honestly: the plain folder, never a picture by chance.
const UNDRAWN = '🔥 💯 ✅ ❌ ⚠️ 🚗 🚕 🚌 🚆 🚲 🛴 🚚 🐶 🐱 🦊 🐻 🐼 🦁 🐸 🐵 🐔 🐧 🦄 🐝 🦋 🐢 🐟 🐬 🍕 🍔 🍟 🌮 🍣 🍎 🍌 🍇 🍺 🍷 ⚽ 🏀 🏈 🎾 🏓 🥊 🏋️ 🚴 🧘 🎮 🕹️ 🎲 🧸 🪀 😀 😎 🤔 🙂 👍 👎 👏 💪 🙏 🧹 🧺 🧼 🗑️ 🔗 🧲 🧯 🚒 🛏️ 🚪 🪑 🚽 🌡️ 🧊 🎭 🏰 ⛪ 🗽 🗿 🎒 👓 🕶️ 👟 👗 🧢 🌀 ♿ 🚫 ➕ ❗ 🔴 🟢 🔵 ⬛ 🆕 🔝 ♾️ 🧷 🪜 🧨 🎈'.split(' ');

test('a sticker draws the picture it names: the emoji a field of work is given, each on its folder', () => {
  assert.ok(Object.keys(STICKERS).length >= 120);
  for (const [sticker, picture] of Object.entries(STICKERS)) assert.equal(worn('Somewhere', sticker), picture, `${sticker} is ${picture}`);
  // the picture a sticker names comes before any word of the name
  assert.deepEqual([worn('Billing', '🤖'), worn('Other', '🧩'), worn('Marketing', '🍩')], ['Robot', 'Blocks', 'Ring']);
});

test('a sticker is read with or without its variation mark, in any skin tone, and in a woman\'s or a man\'s form', () => {
  assert.deepEqual(['⚙️', '⚙', '⚖', '🛠', '☀', '❤', '✏'].map((e) => worn('Somewhere', e)), ['Gear', 'Gear', 'Scales', 'Gear', 'Sun', 'Heart', 'Pencil']);
  assert.deepEqual(['👩‍💻', '👨🏽‍💻', '🧑‍💻', '👩🏿‍🔬', '👨‍⚖️', '🧑🏻‍🎨', '👩‍🏫', '👋🏽', '🙋🏾'].map((e) => worn('Somewhere', e)), ['Code', 'Code', 'Code', 'Flask', 'Scales', 'Palette', 'Book', 'People', 'Help']);
  assert.equal(worn('Somewhere', '👩‍🚒'), 'People', 'a person in a job the page has no picture for is still a person');
});

test('a sticker the page cannot draw gives the plain folder, never a picture by chance; so do the stickers that only say "a folder"', () => {
  for (const sticker of [...UNDRAWN, ...PLAIN_STICKERS.split(' ')]) assert.equal(worn('Somewhere', sticker), 'Plain', sticker);
  // … unless a word of the area's name says what it holds
  assert.deepEqual([worn('Billing', '📁'), worn('Marketing', '📂'), worn('Hiring', '🐶'), worn('Other', '📁'), worn('Operations', '🔥')], ['Coin', 'Megaphone', 'People', 'Plain', 'Gear']);
  const considered = new Set([...Object.values(PICTURES).flatMap(([, stickers]) => stickers.split(' ')), ...PLAIN_STICKERS.split(' '), ...UNDRAWN]);
  assert.ok(considered.size >= 400, `${considered.size} emoji considered`);
});

test('every picture has its stickers, no sticker names two, and each but the ring says what it suits in two to four words', () => {
  assert.deepEqual(Object.keys(PICTURES), MOTIF_NAMES);
  const all = [...Object.values(PICTURES).flatMap(([, stickers]) => stickers.split(' ')), ...PLAIN_STICKERS.split(' ')];
  assert.deepEqual(all.filter((e, i) => all.indexOf(e) !== i), [], 'a sticker in two places');
  for (const [name, [gloss, stickers]] of Object.entries(PICTURES)) {
    assert.ok(stickers.split(' ').filter(Boolean).length >= 1, `${name} has a sticker`);
    if (name !== 'Ring') assert.ok(gloss.split(', ').length >= 2 && gloss.split(', ').length <= 4, `${name}: ${gloss}`);
  }
  assert.equal(PICTURES.Ring[0], '', 'the ring is the Rescued badge\'s: the instructions do not offer it');
});

test('with no sticker, a whole word of the area\'s name names its picture: areas as people have them', () => {
  const AREAS = {
    'Design system': 'Blocks', 'Component library': 'Blocks', Website: 'Globe', 'Brand & Web': 'Palette', 'Brand and video': 'Palette', Video: 'Video', Dashboard: 'Chart', Dashboards: 'Chart', Reports: 'Chart', Analytics: 'Chart',
    'Year-end statements': 'Case', 'Statements & reports': 'Case', Sales: 'Case', Planning: 'Calendar', 'Planning and team': 'Calendar', 'Planning & Team': 'Calendar', Team: 'People', Hiring: 'People', People: 'People', Customers: 'People',
    Roadmap: 'Map', OKRs: 'Target', Strategy: 'Compass', 'Product strategy': 'Compass', Product: 'Blocks', 'Product reviews': 'Magnifier', Reviews: 'Magnifier', Research: 'Magnifier', 'User research': 'Magnifier', Feedback: 'Chat', 'Customer feedback': 'Chat',
    'Help centre': 'Help', 'Help center': 'Help', Support: 'Help', 'Customer support': 'Help', Docs: 'Book', Documentation: 'Book', Automations: 'Bolt', Automation: 'Bolt', Agents: 'Robot', AI: 'Robot', 'AI & automation': 'Robot', 'Automations and agents': 'Bolt',
    Billing: 'Coin', Finance: 'Coin', Pricing: 'Coin', 'Cap table': 'Coin', Marketing: 'Megaphone', 'Social media': 'Megaphone', Comms: 'Megaphone', Legal: 'Scales', 'Legal & compliance': 'Scales', Policies: 'Scales', Security: 'Shield', Privacy: 'Shield',
    Infra: 'Gear', Infrastructure: 'Gear', Operations: 'Gear', Ops: 'Gear', 'Internal tools': 'Gear', Admin: 'Gear', 'General admin': 'Gear', Bugs: 'Bug', Quality: 'Bug', QA: 'Bug', Testing: 'Bug', Experiments: 'Flask', 'R&D': 'Flask', Engineering: 'Code', Design: 'Nib',
    Data: 'Chart', 'Data warehouse': 'Layers', Platform: 'Layers', Launch: 'Rocket', 'Release notes': 'Rocket', Email: 'Mail', Newsletter: 'Mail', Events: 'Ticket', Travel: 'Plane', Accessibility: null, Onboarding: null,
  };
  for (const [area, picture] of Object.entries(AREAS)) { if (picture) assert.equal(worn(area), picture, area); else assert.ok(NEUTRAL.includes(worn(area)), `${area}: ${worn(area)}`); }
  assert.equal(worn('DESIGN SYSTEM'), 'Blocks'); assert.equal(worn('  help-centre  '), 'Help'); assert.equal(worn('Café menu', ''), worn('Cafe menu', ''), 'an accent does not hide a word');
});

test('a word is matched whole, never inside another: no tent in Content, no pin in Shipping, no note in Release notes', () => {
  assert.deepEqual([worn('Content'), worn('Retention'), worn('Shipping'), worn('Release notes'), worn('Notes')], ['Pencil', 'Heart', 'Boat', 'Rocket', 'Pencil']);
  for (const [area, never] of [['Intent', 'Tent'], ['Spinning', 'Pin'], ['Keynote speakers', 'Key'], ['Starters', 'Star'], ['Booking', 'Book'], ['Flagship', 'Flag'], ['Chartreuse', 'Chart'], ['Codex', 'Code'], ['Caseload', 'Case'], ['Mapping', 'Map'], ['Boatload', 'Boat'], ['Stringent', 'Ring'], ['Ring', 'Ring']]) assert.notEqual(worn(area), never, area);
  assert.deepEqual([worn('Policies'), worn('Taxes'), worn('Processes'), worn('Agencies and partners'), worn('Bugs')], ['Scales', 'Coin', 'Gear', 'People', 'Bug'], 'a plural counts');
  assert.ok(NEUTRAL.includes(worn('News from nowhere')) === false && worn('News') === 'Megaphone' && NEUTRAL.includes(worn('New things')), 'a word that only looks like a plural is not cut');
});

test('a name that says "the rest" wears the plain folder; any other name with nothing to go by gets a neutral picture, the same each time', () => {
  for (const area of ['Other', 'other', 'Others', 'Misc', 'Misc.', 'Miscellaneous', 'General', 'Everything else', 'The rest', 'Other stuff', 'Other work', 'General tasks', 'Odds and ends, etc']) assert.equal(worn(area), 'Plain', area);
  assert.notEqual(worn('General ledger'), 'Plain'); assert.notEqual(worn('Other people\'s money'), 'Plain');
  assert.deepEqual(NEUTRAL, ['Blocks', 'Compass', 'Sun', 'Wave', 'Pine', 'Flower', 'Peaks', 'Layers', 'Flag', 'Pin', 'Lamp', 'Star', 'Gem', 'Target']);
  assert.ok(NEUTRAL.every((k) => MOTIF_NAMES.includes(k)) && !NEUTRAL.some((k) => ['Ring', 'Anchor', 'Cake', 'Pear', 'Crown', 'Gift', 'Tent', 'Boat', 'Moon', 'Kite'].includes(k)));
  const seen = new Set();
  for (let i = 0; i < 400; i++) { const area = `Zq${i} vx${i * 7}`, picture = worn(area); assert.ok(NEUTRAL.includes(picture), `${area}: ${picture}`); assert.equal(worn(area), picture); seen.add(picture); }
  assert.equal(seen.size, NEUTRAL.length, 'every neutral picture is reached');
  const plain = new Set(['Other', 'Misc', 'General', 'Everything else', 'The rest', 'Others', 'Unsorted', 'Various'].map((a) => folderOf(a)));
  assert.ok(plain.size > 1 && [...plain].every((i) => i >= PLAIN && i < PLAIN + 8), 'the plain folder comes in the eight colours, by the name');
});

test('the instructions\' table of pictures (area-pictures.md) is the one the code writes', () => {
  const text = areaPictures();
  assert.equal(written(), text, 'plugins/fetch/skills/setup/references/area-pictures.md is out of step: run node scripts/area-pictures.mjs');
  const lines = text.trim().split('\n');
  assert.equal(lines[0], 'The stickers the page can draw as an area\'s folder, by picture.');
  assert.equal(lines.filter((l) => l.startsWith('- ')).length, MOTIF_NAMES.length, 'a line a picture but the ring, and the plain folder');
  assert.ok(lines.includes('- Chart: numbers, dashboards, reporting · 📊 📈 📉 💹') && !text.includes('Ring') && lines.at(-1) === 'Any other sticker: the plain folder.');
});
