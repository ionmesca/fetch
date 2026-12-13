// SETS. The page's drawn sets, beside the pup: an area's folder and a person's doodle, on one palette. (A kind of
// work's icon is main.js's typeIcon: the kit draws icons, and only names written out in the page's script are packed.)
//   palette            eight pairs of paper and ink; the papers also fill the ready stickers (pup/stickers/ready-*.svg)
//   folderOf(area, s)  the folder an area wears: the motif its record sticker names (s, one emoji), else a word in its
//                      name, else a stable pick from the name
//   folder(i, label, look)  one of the 64 folders, as markup; `look` 'plain' leaves its motif out
//   jacket(i)          the same folder standing open, large: { back, front }, a slip of paper's place between them
//   doodle(name)       a person's drawing, one of 24, picked from the name; nothing about a person is read from it
//   doodlePaper(name)  the paper behind that drawing: the person's colour where a person is drawn as one
//   hash(name, exact)  the stable number those picks are made from; with `exact`, of words as written
// Pure: no DOM, nothing read. A name is a seed only, so two people may share a drawing.

export const palette = [
  ['Iris', '#CDC4F6', '#55447F'], ['Apricot', '#FFC69D', '#90461F'], ['Sky', '#A9D6FA', '#255883'], ['Mint', '#A5E1C5', '#24634D'],
  ['Rose', '#F6B7C7', '#8F3857'], ['Lagoon', '#97DADB', '#175D65'], ['Honey', '#FFDA81', '#815518'], ['Heather', '#E4BDED', '#744381'],
];
/** A stable number for a name (FNV-1a over its letters, case and spacing ignored). With `exact`, case counts: for
 * words whose every letter matters (a meeting's prep, whose read mark a reworded one must not keep). */
export const hash = (name, exact = false) => {
  let n = 2166136261;
  const text = String(name || '').normalize().trim();
  for (const c of exact ? text : text.toLowerCase()) n = Math.imul(n ^ c.codePointAt(0), 16777619);
  return (n ^ (n >>> 16)) >>> 0;
};

/* ---------- folders: 64 motifs in eight rows of eight; a folder's colour is its column's pair ---------- */
export const THEMES = ['Work', 'Outdoors', 'Making', 'Travel', 'Home', 'Play', 'Team', 'Studio'];
const MOTIFS = {
  Blocks: 'M2 12H10V20H2ZM14 12H22V20H14ZM8 2H16V9H8Z', Chart: 'M3 19V12H6V19ZM10 19V4H13V19ZM17 19V8H20V19Z', Globe: 'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12ZM2 12H22M12 2Q3 12 12 22Q21 12 12 2', Compass: 'M4 20L9 9L20 4L15 15ZM9 9L15 15',
  Ring: 'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12ZM16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12ZM5 5L9 9M15 15L19 19M5 19L9 15M15 9L19 5', Chat: 'M3 20L4 15Q-2 2 12 3Q22 3 22 11Q22 20 9 18ZM8 10H16', Case: 'M2 7H22V20H2ZM8 7V3H16V7M2 12H22M12 12V14', Bolt: 'M14 2L3 14H11L10 22L21 10H13Z',
  Moon: 'M19 18Q6 21 5 10Q5 5 11 2Q8 14 20 15ZM18 3V9M15 6H21', Sun: 'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12ZM12 1V3M12 21V23M1 12H3M21 12H23M4 4L6 6M18 18L20 20M4 20L6 18M18 6L20 4', Sprout: 'M12 21V14Q12 4 22 4Q22 14 12 14Q2 14 2 6Q12 6 12 14', Wave: 'M2 10Q7 6 12 10T22 10M2 16Q7 12 12 16T22 16',
  Pine: 'M12 2L4 12H8L3 18H21L16 12H20ZM12 18V22', Flower: 'M12 7C15-3 24 6 17 10C27 11 22 22 15 16C17 25 6 25 9 16C1 22-3 11 7 10C0 5 9-2 12 7ZM12 12H12.2', Cloud: 'M7 18Q-1 18 2 11Q3 9 6 9Q9-1 16 6Q18 7 18 10Q23 10 22 15Q21 18 17 18Z', Peaks: 'M1 20L10 4L15 12L18 8L23 20ZM6 12L10 14L14 12',
  Pencil: 'M3 21L5 14L17 2L22 7L10 19ZM14 5L19 10M5 14L10 19', Nib: 'M3 21L7 7L15 5L19 9L17 17ZM3 21L11 13M14 2L22 10', Code: 'M7 7L2 12L7 17M17 7L22 12L17 17M14 3L10 21', Layers: 'M2 8L12 3L22 8L12 13ZM2 13L12 18L22 13M2 17L12 22L22 17',
  Brush: 'M8 16L17 3Q23 0 21 6L12 18Q9 23 2 21Q4 14 8 16ZM8 16L12 18', Frame: 'M3 3H21V21H3ZM3 17L10 10L16 16L19 13L21 15M16 8H16.1', Scissors: 'M9 17A3.5 3.5 0 1 1 2 17A3.5 3.5 0 1 1 9 17L18 3M15 17A3.5 3.5 0 1 0 22 17A3.5 3.5 0 1 0 15 17L6 3', Wand: 'M3 21L15 9M18 3V6M18 13V16M12 4L10 2M21 10H23',
  Boat: 'M2 15H22L18 20H6ZM12 15V2L4 12H12M16 6L20 11H16Z', Rocket: 'M6 13Q9 3 22 2Q21 14 11 17ZM9 8L3 9L1 14L6 13M16 15L15 21L10 23L11 17M14 9L15 9M6 18L3 21', Map: 'M2 5L9 2L15 5L22 2V19L15 22L9 19L2 22ZM9 2V19M15 5V22', Tent: 'M2 20L14 2M22 20L10 2M2 20H22M8 20L12 13L16 20',
  Flag: 'M5 22V4Q9 2 13 4T21 4V14Q17 16 13 14T5 14', Plane: 'M2 10L22 2L14 22L11 13ZM11 13L22 2', Anchor: 'M15 5A3 3 0 1 1 9 5A3 3 0 1 1 15 5M12 8V21M3 14Q12 28 21 14M6 11H18', Pin: 'M12 22C-9 0 33 0 12 22ZM12 10H12.2',
  House: 'M2 11L12 2L22 11M5 9V21H19V9M10 21V14H14V21', Mug: 'M3 9H17V16Q17 21 10 21Q3 21 3 16ZM17 10Q26 10 20 16H17M7 3V5M13 3V5', Book: 'M2 4Q9 3 12 7Q15 3 22 4V19Q16 18 12 21Q8 18 2 19ZM12 7V21', Heart: 'M12 21C-10 7 9-2 12 8C16-2 34 7 12 21Z',
  Key: 'M13 11A6 6 0 1 1 4 3A6 6 0 0 1 13 11L22 20L19 22L17 20L15 21L10 15', Lamp: 'M5 13L8 3H16L19 13ZM12 13V21M7 21H17M17 13V17', Pear: 'M12 6C17 6 15 10 20 15C24 24 0 24 4 15C9 10 7 6 12 6L10 2M13 5L17 2', Cake: 'M3 10H21V21H3ZM3 15Q6 18 9 15T15 15T21 15M8 6V3M16 6V3',
  Note: 'M9 17V6L21 3V15M9 17C9 22 1 23 2 18Q3 15 9 17M21 15C21 20 13 21 14 16Q15 13 21 15', Star: 'M12 2L15 9L22 10L17 15L18 22L12 18L5 22L7 14L2 9L9 8Z', Crown: 'M2 6L7 12L12 3L17 12L22 6L19 19H5Z', Gift: 'M2 7H22V12H2ZM4 12V21H20V12M12 7V21M12 7C0 8 8-4 12 7C16-4 24 8 12 7',
  Gem: 'M2 9L7 3H17L22 9L12 22ZM2 9H22M12 22L8 9L12 3L16 9Z', Kite: 'M12 2L21 8L12 19L3 8ZM12 2V22M3 8H21', Camera: 'M2 7H7L9 4H15L17 7H22V20H2ZM16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13Z', Ticket: 'M2 5H22V10Q18 12 22 14V19H2V14Q6 12 2 10ZM15 5V8M15 16V19',
  Bell: 'M4 18L6 10A6 6 0 0 1 18 10L20 18ZM10 21H14', Calendar: 'M3 5H21V21H3ZM3 10H21M8 3V7M16 3V7M8 15H11', Target: 'M21 12a9 9 0 1 1-9-9M16 12a4 4 0 1 1-4-4M12 12L21 3M17 3V7H21', Tree: 'M8 3H16V9H8ZM12 9V14H4V20M12 14H20V20M9 20H15M2 20H6M18 20H22',
  Help: 'M3 16V12C3 0 21 0 21 12V16M3 12H7V18H3ZM21 12H17V18H21ZM17 18Q17 22 12 22', Mail: 'M2 5H22V19H2ZM2 6L12 14L22 6', People: 'M12 9a4 4 0 1 1-8 0a4 4 0 1 1 8 0M1 20q7-11 14 0M16 5a4 4 0 0 1 0 8M18 15q3 1 5 5', Shield: 'M12 22Q2 17 4 5L12 2L20 5Q22 17 12 22ZM9 12L11 14L16 9',
  Layout: 'M2 4H22V20H2ZM2 10H22M9 10V20', Type: 'M3 8V4H21V8M12 4V20M8 20H16', Palette: 'M16 20C14 17 14 14 20 14C26 14 22 3 12 3C-1 3-1 21 12 21Q16 22 16 20M7 12H7.2M10 8H10.2M16 8H16.2', Video: 'M2 6H15V18H2ZM15 11L22 7V17L15 13',
  Ruler: 'M2 7H22V17H2ZM7 7V11M12 7V13M17 7V11', Sound: 'M2 10V14M7 5V19M12 2V22M17 6V18M22 10V14', Screen: 'M2 3H22V17H2ZM7 21H17M12 17V21', Cursor: 'M3 2L21 11L14 13L11 21Z',
};
export const MOTIF_NAMES = Object.keys(MOTIFS);
/** The emoji an area's record sticker may hold, by motif: the folder keeps what the sticker meant. A life ring is help:
 * on the page the ring stands for the Rescued badge alone. */
const PICTOGRAMS = ['🧩📦', '📊📈', '🌐🌍🌏🌎', '🧭', '🍩', '💬🗣', '💼🧾', '⚡', '🌙', '☀', '🌱🌿', '🌊', '🌲🌳', '🌼🌸', '☁', '🏔⛰', '✏📝', '✒', '💻', '📚', '🖌🎨', '🖼', '✂', '✨🪄',
  '⛵', '🚀', '🗺', '⛺', '🚩', '✈', '⚓', '📍', '🏠🏡', '☕', '📖', '❤', '🔑', '💡', '🍐', '🎂', '🎵🎶', '⭐🌟', '👑', '🎁', '💎', '🪁', '📷', '🎫🎟', '🔔', '📅', '🎯', '🗂', '🎧🛟', '📧✉', '👥🧑', '🛡', '🗃', '🔤', '🖍', '🎬', '📏', '🎙', '🖥', '🖱'];
export function folderOf(area, sticker = '') {
  const s = [...String(sticker || '')][0], byPic = s ? PICTOGRAMS.findIndex((set) => set.includes(s)) : -1;
  if (byPic >= 0) return byPic;
  const name = String(area || '').toLowerCase(), byWord = MOTIF_NAMES.findIndex((k) => k !== 'Ring' && name.includes(k.toLowerCase()));
  if (byWord >= 0) return byWord;
  const pick = hash(area) % (MOTIF_NAMES.length - 1); // never the ring (index 4) by chance
  return pick >= 4 ? pick + 1 : pick;
}
export function folder(i, label = '', look = '') {
  const [, paper, ink] = palette[i % 8];
  return `<svg class="folder" viewBox="0 0 40 40"${label ? ` role="img" aria-label="${label}"` : ' aria-hidden="true"'} fill="${paper}" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9Q2 5 6 5H13Q14 5 15 6L18 9H34Q38 9 38 13V31Q38 35 34 35H6Q2 35 2 31Z" stroke-width="1.7"/>${look === 'plain' ? '' : `<path d="${MOTIFS[MOTIF_NAMES[i]]}" fill="none" transform="translate(9.8 12) scale(.85)" stroke-width="2.65"/>`}</svg>`;
}
/** A folder standing open, large: its back with the tab, and its front pocket with the motif, as two drawings, so a
 * slip of paper can stand between them (Track progress's spotlight: the message a piece of work drew). */
export function jacket(i) {
  const [, paper, ink] = palette[i % 8], svg = (cls, d) => `<svg class="${cls}" viewBox="0 0 220 160" aria-hidden="true" fill="${paper}" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  return { paper, ink, back: svg('jacket-b', '<path d="M2 14Q2 3 14 3H73Q79 3 84 9L93 20H207Q218 20 218 32V145Q218 157 204 157H16Q2 157 2 145Z"/>'), front: svg('jacket-f', `<path d="M2 55Q2 42 13 42H207Q218 42 218 55V145Q218 157 204 157H16Q2 157 2 145Z"/><path d="${MOTIFS[MOTIF_NAMES[i]]}" fill="none" transform="translate(73 63) scale(2.7)" stroke-width="1.8"/>`) };
}

/* ---------- doodles: 24 drawn people on a 48 grid, cropped to their circle by the page's styles ---------- */
const INK = '#20283C', CREAM = '#FFFCF1', GOLD = '#FFD878';
const SKIN = ['#FFDBC5', '#F6BB95', '#FFCEAB', '#FFE1B7', '#DE9164', '#B66E49', '#844632'];
const HAIR = ['#302437', '#894633', '#E7A949', '#42312D', '#272D42', '#BD552D', '#827888', '#E8CF9C'];
// skin, hair, background paper, shirt ink, detail
const CAST = [
  [2, 0, 6, 0], [1, 3, 2, 4, 'round'], [0, 4, 0, 3], [3, 0, 3, 1, 'beard'], [5, 3, 1, 6], [0, 5, 4, 2, 'round'], [1, 1, 2, 0], [4, 0, 6, 5],
  [2, 6, 3, 2, 'beard'], [0, 1, 3, 5, 'hoop'], [6, 4, 0, 4], [3, 0, 1, 0], [1, 2, 4, 2], [4, 0, 3, 1, 'beard'], [2, 4, 4, 0, 'round'], [0, 6, 5, 4],
  [2, 1, 6, 5, 'round'], [5, 0, 2, 6, 'hoop'], [0, 3, 7, 4], [1, 5, 1, 3, 'hoop'], [6, 0, 5, 1, 'round'], [3, 7, 2, 0], [1, 4, 6, 2, 'beard'], [2, 4, 4, 5],
];
export const DOODLES = CAST.length;
// each cut: the hair behind the head, then the fringe over it
const CUTS = [
  ['M7 39Q-2 2 24 3Q50 2 42 39L25 44Z', 'M9 23Q6 6 24 5Q42 4 39 23Q30 21 24 12Q17 22 9 23'],
  ['', 'M9 24Q4 19 7 11Q9 4 16 6Q22-1 29 5Q36 3 38 10Q46 15 39 23L36 16Q30 20 25 15Q20 21 15 16Z'],
  ['M7 39V20Q7 3 24 4Q42 4 41 21V39Z', 'M9 22Q7 4 24 5Q42 4 39 22L37 19H26L24 15L22 19H12V23Z'],
  ['', 'M9 23Q3 12 13 9L10 6Q15 6 19 7Q28-1 39 5L35 8Q44 13 39 23L34 14Q23 19 13 16Z'],
  ['M9 38C0 37 2 29 5 27Q-2 18 7 15Q4 7 14 7Q17-2 24 4Q33-1 35 7Q45 7 42 16Q50 19 43 27Q49 36 38 39Z', 'M10 24Q5 9 24 6Q44 10 38 24Q33 22 33 16Q27 18 23 12Q20 18 14 16Z'],
  ['M10 34Q4 19 10 12Q8 1 19 2Q25-1 30 5Q44 8 40 33Z', 'M9 24Q5 7 24 7Q41 6 39 23Q24 20 20 12Q17 20 9 24Z'],
  ['', 'M9 24Q5 8 24 7Q43 8 39 24L35 17H13Z'],
  ['M6 38Q4 16 10 12C5 9 7 2 13 3Q20 2 20 8H28Q30 0 37 4Q44 7 38 13Q44 20 42 38Z', 'M9 23Q5 7 24 7Q42 7 39 23Q34 22 30 14Q27 19 24 19Q20 19 17 14Q14 21 9 23'],
  ['', 'M10 24C5 10 12 4 24 4Q40 4 38 24L35 16Q26 10 14 16Z'],
  ['M6 42Q1 33 7 25Q4 4 23 4Q44 3 42 25Q48 34 41 42Z', 'M9 24Q4 9 20 5Q40 1 39 24Q32 17 31 12Q23 23 9 24'],
  ['', 'M9 24Q5 21 7 13Q14 2 24 5Q39 4 41 19L38 24L35 16Q26 12 13 18Z'],
  ['M4 42Q6 2 24 3Q43 2 44 42Z', 'M9 27Q2 6 24 4Q45 6 39 28L35 18Q29 15 24 11L13 19Z'],
];
const path = (d, fill = 'none', stroke = '', width = '') => `<path d="${d}" fill="${fill}"${stroke ? ` stroke="${stroke}"` : ''}${width ? ` stroke-width="${width}"` : ''}/>`;
const dot = (x, y, r, fill = INK, stroke = 'none') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}"/>`;
function drawn(n) {
  const [s, h, bg, shirt, detail] = CAST[n], skin = SKIN[s], hair = HAIR[h], tee = palette[shirt][1];
  const j = n % 12, [back, front] = CUTS[j], glass = detail === 'round', beard = detail === 'beard';
  const head = path('M10 22C4 18 4 30 11 29C13 40 35 40 37 29C44 30 44 18 38 22C38 1 10 1 10 22', skin) + path(front, hair)
    + (beard ? path('M11 26Q15 34 19 30Q24 28 29 30Q33 34 37 26Q36 39 24 39Q12 38 11 26', hair) : '')
    + (j === 6 || j === 10 ? path('M8 15Q9 3 24 3Q40 3 40 15Z', tee) + path(j === 6 ? 'M8 13Q24 10 40 13L41 18Q24 16 7 18Z' : 'M8 16Q23 10 40 15Q45 18 42 19L9 18Z', tee) : '')
    + (j === 2 || j === 9 ? path('M11 14L16 10M13 16L18 12', 'none', GOLD, 2.1) : '')
    + (glass ? dot(17.5, 24, 5.4, 'none', INK) + dot(30.5, 24, 5.4, 'none', INK) + path('M23 23H25') : '')
    + (n % 5 === 4 ? path('M16 24Q18 21 20 24M28 24Q30 21 32 24') : dot(18, 24, 1.65) + dot(30, 24, 1.65))
    + (!glass ? dot(15, 28, 2.3, '#F77D716E') + dot(33, 28, 2.3, '#F77D716E') : '')
    + path(n % 4 === 0 ? 'M20 30Q24 37 28 30Z' : 'M21 31Q24 34 27 31', n % 4 === 0 ? CREAM : 'none', beard ? CREAM : INK, 1.8);
  // The whole drawing sits a little in from the circle, so a head, its hair and its shoulders are cut by the circle
  // only below the shoulders; the paper fills the square without a line, so no edge shows at the crop.
  return `<rect width="48" height="48" fill="${palette[bg][1]}" stroke="none"/><g transform="translate(24 26) scale(.9) translate(-24 -26)">${back ? path(back, hair) : ''}${path('M4 51Q7 37 24 36Q41 37 44 51', tee)}${path('M19 32L18 38Q24 44 30 38L29 32', skin)}<g transform="rotate(${[-5, 4, -2, 2][n % 4]} 24 26)">${head}</g></g>`;
}
const doodleIndex = (name) => (hash(name) >>> 3) % DOODLES;
/** One of the 24, by its number. */
export const doodleAt = (n) => `<svg class="doodle" viewBox="0 0 48 48" aria-hidden="true" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${drawn(n)}</svg>`;
/** A person's doodle, picked from their name. */
export const doodle = (name) => doodleAt(doodleIndex(name));
/** The paper behind a person's doodle, picked from their name with it. */
export const doodlePaper = (name) => palette[CAST[doodleIndex(name)][2]][1];
