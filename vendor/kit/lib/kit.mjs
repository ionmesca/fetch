// KIT. What every build reads: the theme, the pieces, the brand's values, fonts, icons and logos, and the bundler.
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import { brandLogos, brandTable, brandTheme, glyph, fontFamily, fontFile, logoFile } from './brand-source.mjs'; // LOCAL PATCH (Fetch): the brand seam
import { safeSvg } from './logo.mjs';
import { brandLookup } from './theme.mjs';

export const ROOT = new URL('../', import.meta.url);
export const read = (p) => readFileSync(new URL(p, ROOT), 'utf8');
export const readTheme = () => brandTheme(JSON.parse(read('kit/themes/app.json'))); // LOCAL PATCH (Fetch): colours and font from the brand adapter
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
export const hash = (text) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;

/** Every piece, by folder name, alphabetically: { id, spec, structure, demo, behaviour }. */
export const pieces = () => readdirSync(new URL('components/', ROOT), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort().map((id) => ({
  id, spec: JSON.parse(read(`components/${id}/spec.json`)), structure: read(`components/${id}/structure.css`), demo: read(`components/${id}/demo.html`),
  behaviour: (() => { try { return read(`components/${id}/behaviour.js`); } catch { return null; } })(),
}));

/** The brand tokens a theme names, light and dark, as a table and a lookup. */
export async function brandFor(theme) {
  const table = await brandTable([...new Set(Object.values(theme.colors).filter((c) => c.brand).map((c) => c.brand))]);
  return { table, lookup: brandLookup(table) };
}

/** The brand's sans (LOCAL PATCH (Fetch): its family from the brand adapter): 400, 500, and Bold for 600 and 700. */
export function fontCss() {
  const face = (w, weight) => `@font-face{font-family:"${fontFamily}";font-style:normal;font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${fontFile(w).toString('base64')}) format("woff2")}`;
  return [face(400, '400'), face(500, '500'), face(700, '600 700')].join('\n');
}

/** The icons the kit's pieces may use (kit/icons.json; a test checks every demo against it). A page may use any. */
export const PIECE_ICONS = new Set(JSON.parse(read('kit/icons.json')));
/** A glyph of the brand's icon set by its name (kebab case), inlined. Any glyph of the set; a
 * name the set does not have throws. */
export function icon(name) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) throw new Error(`Icon "${name}" is not a glyph name (kebab case).`);
  let g;
  try { g = glyph(name); } catch (e) { throw new Error(`Icon "${name}" is not in the brand's icon set (${e.message.split('\n')[0]}).`); }
  const line = g.stroke ? ` stroke="currentColor" stroke-width="${g.stroke}" stroke-linejoin="round" stroke-linecap="round"` : ''; // LOCAL PATCH (Fetch): the brand adapter's hairline
  return `<svg class="ico" viewBox="0 0 ${g.width} ${g.height}" aria-hidden="true"><path fill="currentColor"${line} d="${g.d}"/></svg>`;
}

const LOGOS = new Map([...JSON.parse(read('kit/logos.json')), ...brandLogos()].map((l) => [l.name, l])); // LOCAL PATCH (Fetch): the brand adapter's marks too
export const logoNames = () => [...LOGOS.keys()];
/** A tool's real mark, inlined, one step above its text as an icon is (kit/assets.md). Only marks in kit/logos.json.
 * Alone it is an image named by its label; with `named` the label is written beside it and the mark is hidden. */
export function logo(name, { named = false } = {}) {
  const l = LOGOS.get(name);
  if (!l) throw new Error(`Logo "${name}" is not in kit/logos.json.`);
  // The kit's own marks (kit/logos/) are read here; every other source is the brand adapter's, read through the doorway.
  const file = l.source.startsWith('kit/logos/') && !l.source.includes('..') ? read(l.source) : logoFile(l.source);
  const { viewBox, body } = safeSvg(file, { name, ink: l.dark === 'ink' });
  const a11y = named ? 'aria-hidden="true"' : `role="img" aria-label="${esc(l.label)}"`;
  const svg = `<svg class="logo" data-logo="${name}" viewBox="${viewBox}" ${a11y}>${body}</svg>`;
  return named ? `<span class="logo-named">${svg}${esc(l.label)}</span>` : svg;
}
/** Markup with {{icon:name}}, {{logo:name}} and {{logo:name:named}} filled in. */
export const fillIcons = (html) => html.replace(/\{\{icon:([\w-]+)\}\}/g, (_, k) => icon(k)).replace(/\{\{logo:([\w-]+)(:named)?\}\}/g, (_, k, n) => logo(k, { named: !!n }));

/** One minified browser script from an entry's source (UI SDK resolved from this folder), safe to inline in a
 * <script>: every `<!--`, `<script` and `</script` in it is written with its `<` as \x3C, which reads as the same `<`
 * in a string, a template literal and a regular expression, so the HTML parser never leaves the script early. */
export async function bundle(contents) {
  const out = await build({ stdin: { contents, resolveDir: new URL('.', ROOT).pathname, loader: 'js' }, bundle: true, format: 'iife', minify: true,
    target: 'es2022', platform: 'browser', write: false, legalComments: 'none', logLevel: 'warning' });
  return out.outputFiles[0].text.replace(/<(!--|\/?script)/gi, '\\x3C$1');
}
