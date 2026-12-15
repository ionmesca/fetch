// BUILD, THE PAGE. The Fetch page bound to a person's Notion record: the app (../app/), its record opened over the
// host (app/start.mjs: app/entry.mjs passes window.claude, host/stand-in-entry.mjs the stand-in).
//   node build/page.mjs [--template] [--stub]
// Writes to dist/ (git-ignored):
//   fetch.html                  the whole page, for reading; it only works inside a Claude artifact
//   fetch-artifact.html         the same as Claude's Artifact tool takes it (starts with <!DOCTYPE html>, no head/body wrapper or CSP of its own)
//   fetch-template/             with --template: the same page bound to nobody, its config slots left as __PLACEHOLDER__
//                               tokens, as a small index.html and four files beside it; build/plugin.mjs copies it
//                               into the plugin (plugins/fetch/skills/setup/assets/fetch-page/)
//   fetch-stand-in/             with --stub: the split page over the stand-in, which checks/look.mjs --file also runs on
//   fetch-stand-in.html         with --stub: the page over a stand-in for Notion (host/stand-in.mjs) holding made-up
//                               rows, for the browser checks (checks/look.mjs, checks/writes.mjs)
// Fonts, icons, colour values and tool marks come through the brand seam (brand/index.mjs): the open adapter unless
// FETCH_BRAND names another, which may also redraw the pup, add CSS after the page's own and bring folder pictures
// for its own areas and its teams (build/folders.mjs checks them; a bad one stops the build).
// The record's six data sources come from private/settings.json when it exists (git-ignored, never committed). Without
// it, the config block keeps the __PLACEHOLDER__ tokens, for /fetch:setup to fill (publish-page.md).
// It holds no to-dos: the page reads them when it opens. No colleague directory ships: today-people.js is an empty
// directory, so faces fall back to initials (the page reads the directory when it is there). FETCH_PEOPLE=<path> names
// a directory for an edition's build (build/people.mjs).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { transform } from 'esbuild';
import brand from '../brand/index.mjs';
import { pack } from '../vendor/kit/lib/pack.mjs';
import { pup } from '../pup/pup.mjs';
import { directory } from './people.mjs';
import { editionFolders, editionTeams, foldersModule } from './folders.mjs';

const here = (p) => new URL(p, import.meta.url);
const local = (p) => readFileSync(here(p), 'utf8');
const json = (id, v) => `\n<script type="application/json" id="${id}">${JSON.stringify(v, null, 1).replace(/</g, '\\u003c')}</script>\n`;
const SETTINGS = here('../private/settings.json'), set = existsSync(SETTINGS) ? JSON.parse(readFileSync(SETTINGS, 'utf8')) : null;
const KEYS = ['hubPageUrl', 'todosDsId', 'preparedDsId', 'sessionsDsId', 'eventsDsId', 'meetingsDsId', 'rollupDsId'];
const holder = (k) => `__${k.replace(/([A-Z])/g, '_$1').replace(/_Ds_Id$/, '_DS_ID').toUpperCase()}__`;
/** The handoff's config block (publish-page.md, Case B), filled from the settings or left for the setup to fill. */
const configOf = (s) => ({
  personName: s?.personName ?? '__PERSON_NAME__', timezone: s?.timezone ?? '__TIMEZONE__', workingHours: s?.workingHours ?? '__WORKING_HOURS__',
  notion: Object.fromEntries(KEYS.map((k) => [k, s?.[k] ?? holder(k)])),
});
const people = directory(); // {} unless FETCH_PEOPLE names one: no directory ships, faces are initials
// The pup's drawings: scene-defs.gen.mjs (imported by app/main.js) is written here, before any bundle, when the sheet
// changed it; defs and css go into each page below. The file is tracked, so drawings a brand adapter changed are
// written only into a copy of the repository, never into a checkout.
const PUP = pup(brand.pup), GEN = here('../pup/scene-defs.gen.mjs');
if (!existsSync(GEN) || readFileSync(GEN, 'utf8') !== PUP.scenes) {
  if (brand.pup && existsSync(here('../.git'))) throw new Error('build/page.mjs: this brand adapter redraws the pup, and its drawings would go into the tracked pup/scene-defs.gen.mjs. Build it in a copy of the repository (git archive HEAD), not in a checkout.');
  writeFileSync(GEN, PUP.scenes);
}
// An edition's folder pictures and teams: checked here, then written as the module the page's sets read
// (app/folders.gen.mjs), before any bundle. The file is tracked and holds neither, so an edition's are written only into
// a copy of the repository.
const FOLDERS = foldersModule(editionFolders(brand.folders), editionTeams(brand.teams)), FOLDERS_GEN = here('../app/folders.gen.mjs');
if (!existsSync(FOLDERS_GEN) || readFileSync(FOLDERS_GEN, 'utf8') !== FOLDERS) {
  if ((brand.folders?.length || brand.teams?.length) && existsSync(here('../.git'))) throw new Error('build/page.mjs: this brand adapter brings folder pictures or teams, and they would go into the tracked app/folders.gen.mjs. Build it in a copy of the repository (git archive HEAD), not in a checkout.');
  writeFileSync(FOLDERS_GEN, FOLDERS);
}
const configBlock = (c) => `\n<!-- TODAY_CONFIG_START -->${json('today-config', c).trimEnd()}\n<!-- TODAY_CONFIG_END -->\n`;

const sha256 = (s) => createHash('sha256').update(s).digest('base64');
async function page(config, entry, title) {
  const packed = await pack({ title: 'Fetch', lang: 'en-GB', body: local('../app/body.html') + configBlock(config) + json('today-people', people), css: PUP.css + local('../app/page.css') + (brand.css ? `\n${brand.css}` : ''), script: here(entry).pathname });
  const rawStyle = packed.match(/<style>([\s\S]*?)<\/style>\n<\/head>/)[1], body = packed.match(/<body>\n([\s\S]*)\n<\/body><\/html>/)[1];
  const { code: style } = await transform(rawStyle, { loader: 'css', minify: true });
  const html = packed
    .replace(`'sha256-${sha256(rawStyle)}'`, () => `'sha256-${sha256(style)}'`)
    .replace(`<style>${rawStyle}</style>\n</head>`, () => `<style>${style}</style>\n</head>`);
  return { html, fragment: `<title>${title}</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n<meta property="csp-nonce">\n<style>${style}</style>\n${body}\n` };
}
/** The same page as a small page and its heavy parts beside it (the fonts and styles, the faces, the kit's icons, the
 *  script). The publish tool reads a page before it publishes it, and 1.7 MB does not fit a chat; 10 KB does. Each JSON
 *  block comes back through a script that puts the block where it was, so the page's code finds it as before. */
function split(fragment) {
  const files = {};
  let index = fragment.replace(/<style>([\s\S]*?)<\/style>/, (_, css) => { files['app.css'] = css; return '<link rel="stylesheet" href="app.css">'; });
  for (const id of ['today-people', 'kit-assets']) {
    index = index.replace(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`), (_, text) => {
      files[`${id}.js`] = `{const s=document.createElement('script');s.type='application/json';s.id=${JSON.stringify(id)};s.textContent=${JSON.stringify(text)};document.currentScript.replaceWith(s);}\n`;
      return `<script src="${id}.js"></script>`;
    });
  }
  index = index.replace(/<script>([\s\S]*?)<\/script>/, (_, js) => { files['app.js'] = js; return '<script src="app.js"></script>'; });
  if (Object.keys(files).length !== 4 || /<style|<script>/.test(index)) throw new Error(`split: expected four parts, got ${Object.keys(files)}`);
  return { index, files };
}
function writeSplit(dir, fragment, wrap = (x) => x) {
  const { index, files } = split(fragment);
  mkdirSync(here(dir), { recursive: true });
  writeFileSync(here(`${dir}index.html`), wrap(index));
  for (const [name, text] of Object.entries(files)) writeFileSync(here(`${dir}${name}`), text);
  return `${dir.replace('../', '')}: index.html ${(index.length / 1024).toFixed(0)} KB + ${Object.entries(files).map(([n, t]) => `${n} ${(t.length / 1024).toFixed(0)} KB`).join(', ')}`;
}
mkdirSync(here('../dist/'), { recursive: true });
const artifact = (x) => `<!DOCTYPE html>\n${x}`;
const config = configOf(set), live = await page(config, '../app/entry.mjs', 'Fetch');
const liveArtifact = artifact(live.fragment);
writeFileSync(here('../dist/fetch.html'), live.html);
writeFileSync(here('../dist/fetch-artifact.html'), liveArtifact);
const open = JSON.stringify(config).match(/__[A-Z_]+__/g) || [];
console.log(`dist/fetch-artifact.html ${(liveArtifact.length / 1024).toFixed(0)} KB · ${Object.keys(people).length} faces · ${set ? `bound to ${set.personName}'s record` : `not bound: ${open.length} placeholders for the setup to fill`}`);

if (process.argv.includes('--template')) { // the page with every slot left open, for /fetch:setup to fill and publish for one person
  const t = await page(configOf(null), '../app/entry.mjs', 'Fetch');
  console.log(`${writeSplit('../dist/fetch-template/', t.fragment, artifact)} · the template: ${(JSON.stringify(configOf(null)).match(/__[A-Z_]+__/g) || []).length} placeholders for the setup to fill`);
}

if (process.argv.includes('--stub')) {
  const fake = (n) => `collection://00000000-0000-4000-8000-00000000000${n}`;
  const stub = await page({ ...configOf({ personName: 'Robin Example', timezone: 'Europe/Berlin', workingHours: '09:00-18:00', hubPageUrl: 'https://www.notion.so/0123456789abcdef0123456789abcdef', ...Object.fromEntries(KEYS.slice(1).map((k, i) => [k, fake(i + 1)])) }) }, '../host/stand-in-entry.mjs', 'Fetch Stand-in');
  writeFileSync(here('../dist/fetch-stand-in.html'), stub.html);
  console.log(writeSplit('../dist/fetch-stand-in/', stub.fragment, (x) => `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>\n${x}</body></html>`), '· the split page over the stand-in, for look.mjs --file');
  console.log('dist/fetch-stand-in.html · over the stand-in for Notion');
}
