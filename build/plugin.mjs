// THE PLUGIN'S PAGE. Builds the page template (build/page.mjs --template) and writes it into the plugin, where it is
// committed: plugins/fetch/skills/setup/assets/fetch-page/ (index.html and the four app files) and SHA256SUMS. It also
// writes the instructions' table of area pictures (scripts/area-pictures.mjs), which is committed beside them.
//   node build/plugin.mjs            (pnpm build)
// The template carries the open brand and an empty colleague directory (today-people.js is `{}`; faces fall back to
// initials), and nothing else: it is committed, so with FETCH_BRAND or FETCH_PEOPLE set this script stops before it
// builds. An edition's template is built with `node build/page.mjs --template` in a copy of the repository.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';

const here = (p) => new URL(p, import.meta.url).pathname;
const edition = ['FETCH_BRAND', 'FETCH_PEOPLE'].filter((k) => process.env[k]);
if (edition.length) { console.error(`build/plugin.mjs: ${edition.join(' and ')} set. This script writes the committed template, which holds the open brand and no directory; an edition builds with \`node build/page.mjs --template\` in a copy of the repository.`); process.exit(1); }
execFileSync('node', [here('page.mjs'), '--template'], { stdio: 'inherit' });
const page = here('../plugins/fetch/skills/setup/assets/fetch-page');
rmSync(page, { recursive: true, force: true });
mkdirSync(page, { recursive: true });
cpSync(here('../dist/fetch-template'), page, { recursive: true });
// The committed page is bound to nobody: every value of its config block is a __PLACEHOLDER__ token for set-up to fill,
// whatever private/settings.json holds on the machine that built it.
const block = readFileSync(`${page}/index.html`, 'utf8').match(/<script type="application\/json" id="today-config">([\s\S]*?)<\/script>/);
const values = (v) => (v && typeof v === 'object' ? Object.values(v).flatMap(values) : [v]);
const bound = block ? values(JSON.parse(block[1])).filter((v) => !/^__[A-Z_]+__$/.test(String(v))) : ['no config block'];
if (bound.length) throw new Error(`build/plugin.mjs: the template's config block holds values that are not placeholders (${bound.length}); it must be bound to nobody.`);
// The app's four files are published from this folder and from nowhere else (publish-page.md). Their hashes go beside
// them, so that the list changes in the same reviewed commit as the files, and a set-up or an update can prove the
// files it publishes, and the files its page then serves, are these (scripts/check-files.py).
const APP = ['app.css', 'app.js', 'kit-assets.js', 'today-people.js'];
writeFileSync(`${page}/SHA256SUMS`, APP.map((f) => `${createHash('sha256').update(readFileSync(`${page}/${f}`)).digest('hex')}  ${f}\n`).join(''));
execFileSync('node', [here('../scripts/area-pictures.mjs')], { stdio: 'inherit' });
console.log(`plugins/fetch/skills/setup/assets/fetch-page: a ${(statSync(`${page}/index.html`).size / 1024).toFixed(0)} KB page, four files beside it and the list of their hashes. Commit them with the source that made them.`);
