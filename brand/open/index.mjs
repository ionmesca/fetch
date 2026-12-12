// THE OPEN BRAND ADAPTER. Everything it hands a build is openly licensed, from packages pinned in package.json:
//   font     Figtree (SIL OFL 1.1, @fontsource/figtree), the Latin subset: other characters fall back to the system font
//   glyphs   Phosphor (MIT, @phosphor-icons/core), by the kit's icon names mapped in icons.json: Regular, drawn a
//            little heavier ("medium") with a hairline of currentColor round each shape; a name mapped to fill/<file>
//            is Phosphor Fill (the open view's icon in the navigation), with the same hairline
//   colours  tokens.json: Fetch's own palette
//   marks    full-colour tool marks in logos/ (CC0 1.0 or public domain; sources, hashes and owners in logos/logos.json
//            and logos/NOTICE.md), plus Simple Icons' Google mark; a tool with no open mark (Granola) has none. The
//            marks stay their owners' trademarks.
// It reads nothing outside this repository's node_modules. See brand/index.mjs for the interface.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as simpleIcons from 'simple-icons';

const require = createRequire(import.meta.url);
const json = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const ICONS = json('./icons.json');
const { colours } = json('./tokens.json');

const FONT = { 400: 'figtree-latin-400-normal.woff2', 500: 'figtree-latin-500-normal.woff2', 700: 'figtree-latin-700-normal.woff2' };
function file(weight) {
  if (!FONT[weight]) throw new Error(`The open brand's Figtree comes in 400, 500 and 700, not ${weight}.`);
  return readFileSync(require.resolve(`@fontsource/figtree/files/${FONT[weight]}`));
}

// The hairline that makes Regular medium: its width on Phosphor's 256 grid (chosen 11 Dec 2026).
const HAIRLINE = 5;
function glyph(name) {
  const ph = ICONS[name];
  if (!ph) throw new Error(`no Phosphor icon is mapped for "${name}" in brand/open/icons.json`);
  const [weight, file] = ph.includes('/') ? ph.split('/') : ['regular', ph];
  const svg = readFileSync(require.resolve(`@phosphor-icons/core/assets/${weight}/${file}.svg`), 'utf8');
  const ds = [...svg.matchAll(/<path[^>]* d="([^"]+)"/g)].map((m) => m[1]);
  if (!ds.length || /<(circle|rect|line|polyline|polygon|ellipse)\b/.test(svg)) throw new Error(`Phosphor ${ph} is not paths only`);
  return { width: 256, height: 256, d: ds.join(' '), stroke: HAIRLINE };
}

// The marks it adds to the kit's own, which they replace by name. `dark: 'ink'` repaints a flat black mark (GitHub,
// Cursor) in the page's ink on a dark page (lib/logo.mjs); every other mark keeps its colours.
const OWN = json('./logos/logos.json').map(({ name, label, file, dark, provenance }) => ({ name, label, source: `open:${file}`, tone: 'original', dark, provenance }));
const google = { name: 'google', label: simpleIcons.siGoogle.title, source: 'simple-icons:siGoogle', tone: 'original', dark: 'original',
  provenance: `Simple Icons' Google (CC0 1.0), in its colour #${simpleIcons.siGoogle.hex}. The mark is Google's trademark.` };
const logos = [...OWN, google];
function logo(source) {
  if (source === google.source) return simpleIcons.siGoogle.svg.replace('<svg ', `<svg fill="#${simpleIcons.siGoogle.hex}" `);
  const file = source.replace(/^open:/, '');
  if (!source.startsWith('open:') || !OWN.some((l) => l.source === source) || /[\\/]|\.\./.test(file)) throw new Error(`The open brand has no mark ${source}.`);
  return readFileSync(new URL(`./logos/${file}`, import.meta.url), 'utf8');
}

export default {
  name: 'open',
  font: { family: 'Figtree', stack: '"Figtree", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif', file },
  colours, glyph, logos, logo,
};
