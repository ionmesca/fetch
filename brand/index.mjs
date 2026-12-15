// THE BRAND SEAM. Where fonts, icon glyphs, colour values and tool marks enter a build. The kit reaches it through one
// module (vendor/kit/lib/brand-source.mjs); nothing else in a build names a font, a glyph set or a colour value.
//   FETCH_BRAND unset          the open adapter (./open/index.mjs), the only one in this repository
//   FETCH_BRAND=<path>         the adapter module at that path, for a build with another brand (it stays outside this
//                              repository, with whatever it is licensed to read)
// An adapter's default export is one object, its interface:
//   name                       shown in the build's report
//   font: { family, stack, file(weight) }
//                              the sans family's CSS name, its whole font stack, and its woff2 bytes for 400, 500, 700
//   colours                    { <theme slot>: { light, dark } } for every colour slot of the kit's theme (hex)
//   glyph(kitName)             { width, height, d, stroke? } for an icon the page asks for by its kit name; throws on
//                              a name it cannot draw. `stroke`, when given, is the width (in the glyph's units) of a
//                              line of currentColor drawn round the shape, round at joins and ends
//   logos                      [{ name, label, source, tone, dark, provenance }]: the tool marks it adds to the kit's own
//                              (kit/logos/); a name it has no mark for is left out, and the page shows no mark there
//   logo(source)               the SVG text of one of those marks, by its `source`
// Four more members are optional, for an edition (a build of this code with another brand, a colleague directory,
// its own mark on the pup, pictures for its own areas and its teams); the open adapter has none of them:
//   pup(sheet, text)           the pup's drawings before they are packed (pup/pup.mjs): `sheet` is 'marks'
//                              (pup/marks.html), 'scenes' (pup/scenes.html) or 'peek' (pup/peek-16.svg) and `text` that
//                              file's text; it returns the text to use in its place, for a bandana in another colour or
//                              a mark drawn on it. Every id, class and marker pup.mjs reads must still be there
//   css                        CSS that goes after the page's own (app/page.css), for what another font or icon set
//                              needs moved
//   folders                    [{ name, d, words, emoji, gloss, pair? }]: folder pictures for its own areas, after the
//                              page's own (app/sets.mjs). `d` is one stroked path on the 24 grid, drawn as the others
//                              are; `words` the lower-case whole words in an area's name that choose it (a team's
//                              name) and `emoji` the stickers that do (may be empty); `gloss` what it suits, for the
//                              instructions' table; `pair` which of the eight pairs of paper and ink it wears (0 to
//                              7), else a stable pick from its name. build/folders.mjs checks every entry and stops
//                              the build at a bad one, naming it; an edition's picture never changes which folder
//                              an area that names none of them wears
//   teams                      [{ name, cut, folder }]: its teams. `name` is the team as the record's `Area team`
//                              writes it; `cut` its colour cut, one small <svg> of shapes only (it heads the team's
//                              group in Work and stands on the big folders at the top of Track progress); `folder`
//                              its folder picture, the name of one of the page's own pictures or { d }, one stroked
//                              path on the 24 grid (every other folder of the team's areas wears it, in the area's
//                              own colour). build/folders.mjs (editionTeams) checks every entry and stops the build
//                              at a bad one. With none, the page has no Team grouping and no folder changes
// What else an edition gives a build is not the adapter's: FETCH_PEOPLE=<path> names its colleague directory
// (build/people.mjs). An edition builds with `node build/page.mjs --template` in a copy of the repository made by
// `git archive`, never in a checkout: build/plugin.mjs refuses to run with FETCH_BRAND or FETCH_PEOPLE set, and
// build/page.mjs refuses to write a redrawn pup, folder pictures or teams into a checkout, so that nothing an edition
// is licensed to read can reach a tracked file (the committed template, pup/scene-defs.gen.mjs, app/folders.gen.mjs).
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const where = process.env.FETCH_BRAND ? pathToFileURL(resolve(process.env.FETCH_BRAND)).href : new URL('./open/index.mjs', import.meta.url).href;
const brand = (await import(where)).default;
for (const k of ['name', 'font', 'colours', 'glyph', 'logos', 'logo']) if (brand?.[k] === undefined) throw new Error(`The brand adapter at ${where} has no "${k}".`);
if (brand.pup !== undefined && typeof brand.pup !== 'function') throw new Error(`The brand adapter at ${where} has a "pup" that is not a function.`);
if (brand.css !== undefined && typeof brand.css !== 'string') throw new Error(`The brand adapter at ${where} has a "css" that is not text.`);
if (brand.folders !== undefined && !Array.isArray(brand.folders)) throw new Error(`The brand adapter at ${where} has "folders" that is not a list.`);
if (brand.teams !== undefined && !Array.isArray(brand.teams)) throw new Error(`The brand adapter at ${where} has "teams" that is not a list.`);

export default brand;
