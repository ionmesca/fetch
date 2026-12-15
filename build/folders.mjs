// AN EDITION'S FOLDERS AND TEAMS. The pictures a brand adapter brings for its own areas (brand/index.mjs, `folders`)
// and its teams (`teams`), checked before any of them reaches a page, and written as the module the page's sets read
// (app/folders.gen.mjs).
//   editionFolders(list)   the list as the page takes it, or an error that names the entry and what is wrong with it
//   editionTeams(list)     the same for its teams: each colour cut checked to hold shapes alone, then made an image's
//                          data address
//   foldersModule(list, teams)  the text of app/folders.gen.mjs for a checked list and checked teams
// The page draws a picture's path data into its markup, so it takes path data from nowhere but here: `d` holds path
// commands and numbers only. A colour cut reaches the page as an image, never as markup.
// No Node module is imported here: the stand-in's made-up teams (host/teams.mjs) pass through editionTeams in the
// browser, so what the checks draw is what an edition's build would accept.
import { MOTIF_NAMES, palette, teamKey } from '../app/sets.mjs';

const MAX_D = 600; // the longest picture here is under 300
/** One stroked path's data: a move first, then path commands and numbers only. */
const PATH = /^[Mm][MmLlHhVvCcSsQqTtAaZz0-9\s,.+-]*$/;
/**
 * A brand adapter's `folders`, checked: [{ name, d, words, emoji, gloss, pair? }].
 *   name    the picture's name, a capital first: letters, digits and spaces, unlike any picture's here and any other's
 *   d       its path data on the 24 grid, drawn as the others are (one stroked path): commands and numbers only
 *   words   the lower-case whole words in an area's name that choose it (letters and digits), e.g. a team's name
 *   emoji   the stickers that choose it; may be empty when it has words
 *   gloss   what it suits, a few words, for the instructions' table (area-pictures.md)
 *   pair    optional: which of the eight pairs of paper and ink it wears (0 to 7); without it, a stable pick from its name
 * Nothing given is an empty list. A bad entry is an error with its name, so the build stops.
 */
export function editionFolders(list) {
  if (list === undefined) return [];
  if (!Array.isArray(list)) throw new Error('The brand adapter\'s "folders" is not a list.');
  const taken = new Set([...MOTIF_NAMES, 'Plain'].map((k) => k.toLowerCase())), words = new Map(), stickers = new Map();
  return list.map((x, n) => {
    const name = typeof x?.name === 'string' ? x.name : '', named = /^[A-Z][A-Za-z0-9 ]{1,23}$/.test(name) && name === name.trim();
    const bad = (why) => { throw new Error(`The brand adapter's folder ${named ? `"${name}"` : `number ${n + 1}`}: ${why}.`); };
    if (!named) bad('its name must be 2 to 24 letters, digits or spaces, a capital first');
    if (taken.has(name.toLowerCase())) bad('its name is already a picture\'s');
    taken.add(name.toLowerCase());
    if (typeof x.d !== 'string' || !PATH.test(x.d)) bad('its d must be path data: a move first, then path commands and numbers only');
    if (x.d.length > MAX_D) bad(`its d is ${x.d.length} characters, over the ${MAX_D} a picture may have`);
    const list = (v, what) => (v === undefined ? [] : Array.isArray(v) && v.every((w) => typeof w === 'string') ? v : bad(`its ${what} must be a list of text`));
    const own = list(x.words, 'words'), emoji = list(x.emoji, 'emoji').map((e) => e.trim());
    for (const w of own) { if (!/^[a-z0-9]+$/.test(w)) bad(`its word "${w}" must be one lower-case word of letters and digits`); if (words.has(w)) bad(`its word "${w}" is also "${words.get(w)}"'s`); words.set(w, name); }
    for (const e of emoji) { if (!/^[^\0-\x7F]{1,16}$/.test(e) || !/\p{Extended_Pictographic}/u.test(e)) bad(`its emoji must each be one emoji, not "${e}"`); if (stickers.has(e)) bad(`its emoji ${e} is also "${stickers.get(e)}"'s`); stickers.set(e, name); }
    if (!own.length && !emoji.length) bad('it has no words and no emoji, so no area could wear it');
    if (typeof x.gloss !== 'string' || !/^[^<>&"\n·]{2,60}$/.test(x.gloss.trim())) bad('its gloss must be a few plain words, 60 characters at most');
    if (x.pair !== undefined && !(Number.isInteger(x.pair) && x.pair >= 0 && x.pair < palette.length)) bad(`its pair must be a whole number from 0 to ${palette.length - 1}`);
    return { name, d: x.d.trim(), words: own, emoji, gloss: x.gloss.trim(), ...(x.pair === undefined ? {} : { pair: x.pair }) };
  });
}
const MAX_CUT = 16_000; // one cut's drawing: it is small on the page, and written into the markup wherever it stands
/**
 * A brand adapter's `teams`, checked: [{ name, cut, folder }]. A team is what the record's `Area team` names; an
 * area that has one wears its pictures (app/sets.mjs, folderSet).
 *   name    the team's name as the record writes it, 60 characters at most, with no < > or "; matched with case,
 *           accents and marks set aside (teamKey), so no two teams may differ by those alone
 *   cut     its colour cut: one <svg> with a viewBox and the SVG namespace, holding shapes and their paint only (svg,
 *           g, path, circle, ellipse, rect, line, polyline, polygon; no script, link, image, text, style or
 *           reference), drawn to read at 16 to 24 px
 *   folder  its folder picture, one colour, drawn as the page's own: the name of one of the page's pictures
 *           (MOTIF_NAMES: the page draws its own), or { d }, one stroked path on the 24 grid
 * Nothing given is no teams. A bad entry is an error with its name, so the build stops. A cut reaches the page as an
 * image's data address, where nothing in it can run or fetch; it is still checked to hold shapes alone.
 */
export function editionTeams(list) {
  if (list === undefined) return [];
  if (!Array.isArray(list)) throw new Error('The brand adapter\'s "teams" is not a list.');
  const taken = new Map();
  return list.map((x, n) => {
    const name = typeof x?.name === 'string' ? x.name.trim() : '', key = teamKey(name), named = !!key && name.length <= 60 && !/[<>"\n]/.test(name);
    const bad = (why) => { throw new Error(`The brand adapter's team ${named ? `"${name}"` : `number ${n + 1}`}: ${why}.`); };
    if (!named) bad('its name must be plain text with a letter or a digit, 60 characters at most');
    if (taken.has(key)) bad(`its name is also "${taken.get(key)}"'s, case and marks aside`);
    taken.set(key, name);
    if (typeof x.cut !== 'string' || x.cut.length > MAX_CUT) bad(`its cut must be SVG text of ${MAX_CUT} characters at most`);
    const cut = x.cut.replace(/<!--[^]*?-->/g, '').replace(/>\s+</g, '><').trim();
    if (!/^<svg[\s>][^]*<\/svg>$/.test(cut) || /<svg[\s>]/.test(cut.slice(4))) bad('its cut must be one <svg>');
    const root = cut.slice(0, cut.indexOf('>'));
    if (!/\sxmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(root) || !/\sviewBox="[\d\s.,-]+"/.test(root)) bad('its cut\'s <svg> must carry xmlns="http://www.w3.org/2000/svg" and a viewBox');
    for (const [, tag] of cut.matchAll(/<\s*([A-Za-z][\w:-]*)/g)) if (!/^(svg|g|path|circle|ellipse|rect|line|polyline|polygon)$/.test(tag)) bad(`its cut holds <${tag}>: shapes only`);
    if (/<[!?]|\son\w+\s*=|href\s*=|style\s*=|url\s*\(|&|\\/i.test(cut)) bad('its cut holds more than shapes and their paint');
    const f = x.folder, own = typeof f === 'string';
    if (own ? !MOTIF_NAMES.includes(f) : !(f && typeof f === 'object' && typeof f.d === 'string' && PATH.test(f.d))) bad('its folder must be the name of one of the page\'s pictures, or { d } with path data: a move first, then path commands and numbers only');
    if (!own && f.d.length > MAX_D) bad(`its folder's d is ${f.d.length} characters, over the ${MAX_D} a picture may have`);
    return { name, cut: `data:image/svg+xml,${encodeURIComponent(cut)}`, folder: own ? f : { d: f.d.trim() } };
  });
}
/** app/folders.gen.mjs for a checked list, and checked teams. */
export const foldersModule = (list, teams = []) => `// GENERATED by build/page.mjs (build/folders.mjs) from the brand adapter's \`folders\` and \`teams\`: the pictures an\n// edition brings for its own areas, and its teams. The open brand brings neither. Change the adapter, not this file.\nexport const EDITION_FOLDERS = ${JSON.stringify(list)};\nexport const EDITION_TEAMS = ${JSON.stringify(teams)};\n`;
