// PACK. One self-contained page from the kit, in one call (kit/building.md).
//   await pack({ title, body, css, script, lang, icons })  → the whole HTML document, as a string
//     body    the page's markup; {{icon:name}}, {{logo:name}} and {{logo:name:named}} are filled (lib/kit.mjs)
//     css     the page's own CSS, after the kit's; `@media (--phone)` names the kit's phone width
//     script  the absolute path of the page's entry module, or none
//     icons   icons the script draws by a name it works out at run time (icon(name) with a literal is found alone)
// What it adds by itself, read from the markup and from every file of the page's own script:
//   - the behaviour of each kit piece whose class the page writes (k-menu, k-drawer…);
//   - the UI SDK module of each ui-* tag the page writes (<ui-command> imports @ui-sdk/web/command); a tag no module
//     defines stops the build, so every element on the page is defined;
//   - the toast region, unless the page writes its own (always: a few bytes, and every page can then raise a toast);
//   - for lib/page.mjs, the icons and logos the script draws at run time (icon('check'), logo('slack')).
// The page is as strict as an artifact: one file, nothing fetched, its own Content-Security-Policy.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { appCss, customMedia } from './gen.mjs';
import { brandFor, bundle, esc, fillIcons, fontCss, hash, icon, logo, logoNames, pieces, read, readTheme, ROOT } from './kit.mjs';

const root = new URL('.', ROOT).pathname;
const require = createRequire(new URL('package.json', ROOT));

// UI SDK's own manifest of its elements (custom-elements.json, for the pinned version): which module defines each tag.
// Exact, so a misspelt tag stops the build. A tag several modules define (ui-calendar-day: calendar and date-picker)
// goes to the module named like it.
const sdkDir = require.resolve('@ui-sdk/web/package.json').replace(/package\.json$/, '');
const sdk = (p) => JSON.parse(readFileSync(`${sdkDir}${p}`, 'utf8'));
const EXPORTS = new Set(Object.keys(sdk('package.json').exports).map((k) => k.replace(/^\.\/?/, '')));
const TAGS = new Map();
for (const m of sdk('custom-elements.json').modules) {
  const mod = m.path.match(/entries\/([\w-]+)\.js$/)?.[1];
  if (!mod || !EXPORTS.has(mod)) continue;
  for (const d of m.declarations ?? []) if (d.tagName) TAGS.set(d.tagName, [...(TAGS.get(d.tagName) ?? []), mod]);
}
/** The UI SDK module that defines a tag (without its ui- prefix), or null. */
export function moduleOf(tag) {
  const mods = TAGS.get(`ui-${tag}`);
  return mods ? (mods.find((m) => tag === m || tag.startsWith(`${m}-`)) ?? mods[0]) : null;
}

/** The names the page's script calls lib/page.mjs's exports by: import { logo as mark } → logo: ['mark'];
 * import * as page → logo: ['page.logo']. Comments inside the import are skipped. */
const HELPERS = ['icon', 'logo', 'hasLogo', 'logoLabel'];
function pageBindings(source) {
  const names = {};
  const add = (name, local) => (names[name] ??= []).push(local);
  for (const m of source.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"][^'"]*lib\/page\.mjs['"]/g)) {
    for (const part of m[1].replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').split(',')) {
      const [name, local = name] = part.trim().split(/\s+as\s+/).map((x) => x.trim());
      if (name) add(name, local);
    }
  }
  for (const m of source.matchAll(/import\s*\*\s*as\s+([\w$]+)\s+from\s*['"][^'"]*lib\/page\.mjs['"]/g)) for (const h of HELPERS) add(h, `${m[1]}.${h}`);
  return names;
}
const escRe = (s) => s.replace(/[$.]/g, '\\$&');

/** The text of every file of the page's own script (not the kit's, not UI SDK's), found by bundling it once. */
async function scriptSources(script) {
  if (!script) return '';
  const out = await build({ entryPoints: [script], bundle: true, write: false, metafile: true, format: 'esm', platform: 'browser', absWorkingDir: root, logLevel: 'silent' });
  return Object.keys(out.metafile.inputs).filter((p) => !/(^|\/)node_modules\//.test(p) && !/^(components|lib)\//.test(p))
    .map((p) => readFileSync(p.startsWith('/') ? p : `${root}${p}`, 'utf8')).join('\n');
}

const toastRegion = () => `<ui-toast-region class="k-toasts" aria-label="Notifications"><template><ui-toast class="k-toast"><span class="k-toast-icon" data-show="success" aria-hidden="true">${icon('check')}</span><span class="k-toast-icon" data-show="error" aria-hidden="true">${icon('exclamation')}</span><ui-toast-title class="k-toast-message"></ui-toast-title><ui-toast-action><button type="button" class="k-toast-action"></button></ui-toast-action><ui-toast-close><button type="button" class="k-toast-action"></button></ui-toast-close></ui-toast></template></ui-toast-region>`;

/** What a page uses, from its markup and its script's text: pieces with behaviour, UI SDK modules, run-time assets. */
export function uses(markup, source, extraIcons = []) {
  const text = `${markup}\n${source}`;
  const has = (cls) => new RegExp(`(?<![\\w-])${cls}(?![\\w-])`).test(text);
  const behaviours = pieces().filter((p) => p.behaviour && has(p.spec.root.replace(/^\./, ''))).map((p) => p.id);
  const tags = [...new Set([...text.matchAll(/<ui-([a-z0-9-]+)/g)].map((m) => m[1]))];
  const unknown = tags.filter((t) => !moduleOf(t));
  if (unknown.length) throw new Error(`No UI SDK module defines ${unknown.map((t) => `<ui-${t}>`).join(', ')}.`);
  const modules = [...new Set(tags.map(moduleOf))].sort();
  // Run-time assets follow the names the script imports them under: every literal name passed to its icon function,
  // and every logo once it imports one of the logo helpers. A name it works out at run time goes in pack({ icons }).
  const bound = pageBindings(source);
  const literal = (local) => [...source.matchAll(new RegExp(`(?<![\\w$.])${escRe(local)}\\s*\\(\\s*['"\`]([a-z0-9-]+)['"\`]`, 'g'))].map((m) => m[1]);
  const icons = [...new Set([...(bound.icon ?? []).flatMap(literal), ...extraIcons])].sort();
  const logos = HELPERS.slice(1).some((k) => bound[k]) ? logoNames() : [];
  return { behaviours, modules, icons, logos };
}

export async function pack({ title, body = '', css = '', script = null, lang = 'en', icons = [], theme = readTheme() } = {}) {
  if (!title) throw new Error('pack() needs a title.');
  const source = await scriptSources(script);
  let markup = fillIcons(body);
  const u = uses(markup, source, icons);
  if (!/<ui-toast-region/.test(markup)) markup += `\n${toastRegion()}`;
  u.modules = [...new Set([...u.modules, 'toast'])];
  const entry = [
    ...u.behaviours.map((id) => `import ${JSON.stringify(`${root}components/${id}/behaviour.js`)};`),
    ...u.modules.map((m) => `import "@ui-sdk/web/${m}";`),
    ...(script ? [`import ${JSON.stringify(script)};`] : []),
  ].join('\n');
  const js = await bundle(entry);
  const { lookup } = await brandFor(theme);
  const styles = [fontCss(), appCss(theme, lookup), customMedia(css)].join('\n');
  const labels = Object.fromEntries(JSON.parse(read('kit/logos.json')).map((l) => [l.name, l.label]));
  const assets = { icons: Object.fromEntries(u.icons.map((n) => [n, icon(n)])), logos: Object.fromEntries(u.logos.map((n) => [n, logo(n)])), labels };
  const policy = ["default-src 'none'", `script-src ${hash(js)}`, `style-src-elem ${hash(styles)}`, "style-src-attr 'unsafe-inline'", 'img-src data:', 'font-src data:', "base-uri 'none'", "form-action 'none'"].join('; ');
  return `<!doctype html>
<html lang="${esc(lang)}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta property="csp-nonce">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<style>${styles}</style>
</head><body>
${markup}
<script type="application/json" id="kit-assets">${JSON.stringify(assets).replace(/</g, '\\u003c')}</script>
<script>${js}</script>
</body></html>
`;
}
