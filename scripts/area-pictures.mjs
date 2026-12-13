// AREA PICTURES. The stickers the page can draw as an area's folder, written for the set-up instructions to quote:
// plugins/fetch/skills/setup/references/area-pictures.md, one line a picture, from app/sets.mjs (PICTURES).
//   node scripts/area-pictures.mjs      writes the file
// test/sets.test.mjs fails when the file and the code are out of step.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PICTURES, PLAIN_STICKERS } from '../app/sets.mjs';

export const FILE = fileURLToPath(new URL('../plugins/fetch/skills/setup/references/area-pictures.md', import.meta.url));
/** The file's text: a line of what it is, a line a picture (its name, what it suits, its stickers, the one to prefer
 * first), the plain folder's own stickers, and what any other sticker draws. A picture with no gloss has no line. */
export function areaPictures() {
  const lines = Object.entries(PICTURES).filter(([, [gloss]]) => gloss).map(([name, [gloss, stickers]]) => `- ${name}: ${gloss} · ${stickers}`);
  return `The stickers the page can draw as an area's folder, by picture.\n\n${lines.join('\n')}\n- Plain folder: everything else, no picture · ${PLAIN_STICKERS}\n\nAny other sticker: the plain folder.\n`;
}
export const written = () => { try { return readFileSync(FILE, 'utf8'); } catch { return null; } };

if (process.argv[1] === fileURLToPath(import.meta.url)) { writeFileSync(FILE, areaPictures()); console.log(`ok   ${FILE.split('/plugins/')[1]}: ${Object.keys(PICTURES).length - 1} pictures and the plain folder`); }
