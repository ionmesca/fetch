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
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const where = process.env.FETCH_BRAND ? pathToFileURL(resolve(process.env.FETCH_BRAND)).href : new URL('./open/index.mjs', import.meta.url).href;
const brand = (await import(where)).default;
for (const k of ['name', 'font', 'colours', 'glyph', 'logos', 'logo']) if (brand?.[k] === undefined) throw new Error(`The brand adapter at ${where} has no "${k}".`);

export default brand;
