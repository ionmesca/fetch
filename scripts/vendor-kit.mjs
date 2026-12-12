// VENDOR THE KIT. Copies the slice of the upstream design kit that Fetch builds with into vendor/kit/, applies Fetch's
// local changes, and writes vendor/kit/VENDOR.json: the kit commit and the sha256 of every file.
//   node scripts/vendor-kit.mjs <path to a kit checkout>
//   node scripts/vendor-kit.mjs --verify      (pnpm check) vendor/kit/ holds exactly the files VENDOR.json lists, each
//                                             with its sha256: nothing was edited by hand, added or left out
// The kit is the upstream module; vendor/kit/ is its copy, never edited by hand. A change goes to the kit first, then
// comes here by running this script again in a commit of its own ("vendor kit @<short sha>").
// Fetch's local changes are the one exception, and each file they touch is listed in VENDOR.json under `local` with
// why: they carry the brand seam (fonts, glyphs, colour values and tool marks enter through brand/index.mjs, never from
// the kit's own private brand adapter) until the kit takes that seam itself. Every entry says it should go back to the kit.
//   code   vendor/kit.patch (git apply): lib/kit.mjs, lib/theme.mjs, and Fetch's own lib/brand-source.mjs; and design
//          fixes decided for Fetch that wait for the kit (the Chip, the menu's ring, the corners of one-line boxes,
//          hover for fine pointers only)
//   data   done here, so that no patch file carries the values it removes: the theme's colour values become the open
//          palette (brand/open/tokens.json), and kit/logos.json keeps only the marks in kit/logos/
//   words  done here, before the patch: WORDS rewords the names the kit carries of its company, its private
//          repositories, its maintainer and the licensed font and icon set it was first built with
// The kit's own adapter (lib/brand-source.mjs, which reads its private brand checkout) is never copied.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');
const OUT = join(ROOT, 'vendor/kit');
const PATCH = join(ROOT, 'vendor/kit.patch');

/** The slice a Fetch build reads (docs/plan: build-deps). pieces() reads every folder of components/, so all of it. */
export const SLICE = [
  'lib/pack.mjs', 'lib/kit.mjs', 'lib/gen.mjs', 'lib/theme.mjs', 'lib/assign.mjs', 'lib/motion.mjs', 'lib/logo.mjs',
  'lib/colour.mjs', 'lib/page.mjs', 'lib/indicator.mjs',
  'components',
  'kit/themes/app.json', 'kit/base.json', 'kit/base.css', 'kit/icons.json', 'kit/logos.json', 'kit/logos',
];

/** Why each file differs from the kit. Every one of them should go back to the kit: the brand seam, or a design fix. */
export const LOCAL = {
  'lib/brand-source.mjs': 'Fetch-owned file at the path the kit imports its brand from. In the kit it is the kit\'s private brand adapter; here it hands over to Fetch\'s brand seam, brand/index.mjs.',
  'lib/kit.mjs': 'The font family in fontCss(), the theme\'s colour values and font (readTheme) and the marks outside kit/logos/ come from the brand adapter instead of being written here. The brand adapter\'s icon function is named glyph, and an icon takes the hairline stroke the adapter gives it (icon()).',
  'lib/theme.mjs': 'FONT_STACKS gains a "brand" stack, taken from the brand adapter, so the stack is not written in the kit.',
  'lib/assign.mjs': 'Hover only where the pointer can hover and is fine (12 Dec 2026, the mobile-native pass): a touch screen that claims hover keeps a hover after a tap; a finger gets the press state instead. The rule the kit writes for every piece\'s hover state.',
  'kit/themes/app.json': 'Colour values replaced by the open palette (brand/open/tokens.json) and brand token names dropped, so the kit\'s licensed colour values are not carried. A build takes its colours from the adapter either way.',
  'kit/logos.json': 'The eight marks read from the kit\'s private brand checkout are left out; the brand adapter supplies the marks it has (brand/open: Simple Icons, CC0).',
  'components/chip/structure.css': 'Chip, round 3 (11 Dec 2026): a bigger pill (1.5 times the text) with the label trimmed to its cap height and centred in it; the plain sticker one icon step up, centred on the cap height and concentric with the pill; the sticker form 1.75 times the text, hung on the pill\'s edge, with a light die-cut edge in dark; punctuation outside the pill; .k-sentence for a sentence of stickers. The sticker\'s lift on hover only where the pointer can hover and is fine (12 Dec 2026, the mobile-native pass): a touch screen that claims hover keeps a hover after a tap; a finger gets the press state instead.',
  'components/button/structure.css': 'Hover only where the pointer can hover and is fine (12 Dec 2026, the mobile-native pass): a touch screen that claims hover keeps a hover after a tap; a finger gets the press state instead.',
  'components/chip/demo.html': 'Chip, round 3: punctuation sits outside the pill, so the demo drops the .k-chip-after span.',
  'components/chip/spec.json': 'Chip, round 3: the icon part reaches an inline drawing (svg) in the sticker, and the layout and states say round 3.',
  'components/menu/structure.css': 'The menu\'s popup draws no focus ring of its own: the highlighted item is the focus it shows (a click on its trigger after Escape or Tab left a ring on the popup).',
  'components/list/structure.css': 'Hover only where the pointer can hover and is fine (12 Dec 2026, the mobile-native pass): a touch screen that claims hover keeps a hover after a tap; a finger gets the press state instead.',
  'components/text-field/spec.json': 'Corners, fix A (decided 11 Dec 2026): a one-line box takes the control corner, as the button beside it does.',
  'components/select/spec.json': 'Corners, fix A (decided 11 Dec 2026): a one-line box takes the control corner, as the button beside it does.',
  'components/date-picker/spec.json': 'Corners, fix A (decided 11 Dec 2026): a one-line box takes the control corner, as the button beside it does.',
};

/** Rewordings, applied after the data changes and before the patch (so vendor/kit.patch matches the reworded lines).
 * The upstream kit was made inside one company: these are the places it names that company, its private repositories,
 * its maintainer, or the licensed font and icon set it was first built with. Each is found by the words around the
 * name, so this file does not carry the names either. Each pattern must match; every match is replaced. No content of
 * theirs is carried, and none of these changes what a build makes. */
export const WORDS = {
  'components/chip/demo.html': [[new RegExp(`%23${'5A1E'}FF`, 'gi'), '%23E8A867'], [new RegExp(`%23${'A890'}F8`, 'gi'), '%23F9D94A']], // the company's purple in a demo sticker, recoloured to the pup's caramel and ball
  'components/popover/demo.html': [[/Anyone at \S+ with the link/g, 'Anyone at your company with the link']],
  'kit/base.css': [[/0\.1 px apart in [^)]+\)/g, "0.1 px apart in the kit's first sans)"], [/Glyphs share one em \([^)]+\)/g, "Glyphs share one em (the icon\n   set's own units, drawn optically balanced)"]],
  'kit/logos.json': [[/on \S+'s approval/g, "on the maintainer's approval"], [/at \S+’s request/g, 'at the maintainer’s request']],
  'kit/logos/README.md': [
    [/because \S+ has no file for them\. Every other mark in `kit\/logos\.json` is read\nfrom \S+ through/g, "because the kit's brand source has no file for them. Every other mark in `kit/logos.json` is\nread from the brand source through"],
    [/on \S+'s approval/g, "on the maintainer's approval"], [/on \S+’s request/g, 'on the maintainer’s request'], [/\(`kit\/assets\.md`, Logos\)/g, "(the kit's assets guide, Logos)"],
  ],
  'kit/themes/app.json': [[/"sans": "[^"]+"/g, '"sans": "brand"']], // the brand adapter's stack (lib/brand-source.mjs, brandTheme)
  'lib/kit.mjs': [
    [/\/\*\* [^*\n]+ from the brand checkout:/g, "/** The brand's sans from the brand checkout:"], [/font-family:"[^"$]+";font-style/g, 'font-family:"Brand Sans";font-style'],
    [/\/\*\* A [^*\n]+ glyph by its name \(kebab case[^)]*\), inlined\./g, "/** A glyph of the brand's icon set by its name (kebab case), inlined."],
    [/is not a [^.`]+ name\.`/g, 'is not a glyph name (kebab case).`'], [/is not in [^(`]+ \(\$\{e\.message/g, "is not in the brand's icon set (${e.message"],
    [/every other source is a \S+ path,/g, 'every other source is a brand path,'], [/\bfaG(?=lyph\b)/g, 'g'],
  ],
  'lib/motion.mjs': [[/in the spirit of \S+ motion\.md,/g, "in the spirit of the brand's motion guide,"]],
  'lib/theme.mjs': [[/^  '[^']+': '"[^"]+", ui-sans-serif[^\n]*\n(?=  'system-sans')/gm, ''], [/\/\/ \S+ rule 1, kept here:/g, "// The brand's rule, kept here:"]],
};
const WORDS_WHY = 'Names of the company the kit was made in, its private repositories, its maintainer and its licensed font and icon set, reworded or dropped (WORDS in scripts/vendor-kit.mjs).';

const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));
}
const filesOf = (base) => walk(base).filter((f) => !f.endsWith('/VENDOR.json') && !f.endsWith('.DS_Store')).map((f) => relative(base, f)).sort();

const main = import.meta.url === `file://${process.argv[1]}`;
if (main && process.argv[2] === '--verify') {
  const { files } = JSON.parse(readFileSync(join(OUT, 'VENDOR.json'), 'utf8'));
  const here = filesOf(OUT), listed = Object.keys(files).sort(), bad = [];
  for (const f of here) if (!files[f]) bad.push(`${f}: not in VENDOR.json`); else if (sha(join(OUT, f)) !== files[f]) bad.push(`${f}: differs from VENDOR.json`);
  for (const f of listed) if (!here.includes(f)) bad.push(`${f}: in VENDOR.json, missing here`);
  console.log(bad.length ? `FAIL vendor/kit/ against VENDOR.json:\n  ${bad.join('\n  ')}` : `ok   vendor/kit/ matches VENDOR.json (${listed.length} files)`);
  process.exit(bad.length ? 1 : 0);
}
if (main) {
  const kit = process.argv[2] && resolve(process.argv[2]);
  if (!kit || !existsSync(join(kit, 'lib/pack.mjs'))) { console.error('Usage: node scripts/vendor-kit.mjs <path to a checkout of the upstream design kit>'); process.exit(1); }
  const git = (...a) => execFileSync('git', ['-C', kit, ...a], { encoding: 'utf8' }).trim();
  const dirty = git('status', '--porcelain', '--', ...SLICE);
  if (dirty) { console.error(`The kit checkout has uncommitted changes in the slice; commit them first:\n${dirty}`); process.exit(1); }
  const commit = git('rev-parse', 'HEAD');

  rmSync(OUT, { recursive: true, force: true });
  for (const p of SLICE) {
    mkdirSync(dirname(join(OUT, p)), { recursive: true });
    cpSync(join(kit, p), join(OUT, p), { recursive: true, filter: (src) => !src.endsWith('.DS_Store') });
  }
  const upstream = Object.fromEntries(filesOf(OUT).map((f) => [f, sha(join(OUT, f))]));
  const theme = JSON.parse(readFileSync(join(OUT, 'kit/themes/app.json'), 'utf8'));
  const { colours } = JSON.parse(readFileSync(join(ROOT, 'brand/open/tokens.json'), 'utf8'));
  for (const [slot, c] of Object.entries(theme.colors)) theme.colors[slot] = { light: colours[slot].light, dark: colours[slot].dark, status: c.status };
  writeFileSync(join(OUT, 'kit/themes/app.json'), `${JSON.stringify(theme, null, 2)}\n`);
  const marks = JSON.parse(readFileSync(join(OUT, 'kit/logos.json'), 'utf8')).filter((l) => l.source.startsWith('kit/logos/'));
  writeFileSync(join(OUT, 'kit/logos.json'), `${JSON.stringify(marks, null, 2)}\n`);
  for (const [f, pairs] of Object.entries(WORDS)) {
    let text = readFileSync(join(OUT, f), 'utf8');
    for (const [from, to] of pairs) {
      if (!text.match(from)) { console.error(`WORDS: ${f} no longer matches ${from}; update WORDS in this script.`); process.exit(1); }
      text = text.replace(from, to);
    }
    writeFileSync(join(OUT, f), text);
  }
  if (existsSync(PATCH)) execFileSync('git', ['apply', '--unsafe-paths', `--directory=${relative(ROOT, OUT)}`, PATCH], { cwd: ROOT, stdio: 'inherit' });

  const files = {}, local = {};
  for (const f of filesOf(OUT)) {
    files[f] = sha(join(OUT, f));
    if (files[f] !== upstream[f]) {
      if (!LOCAL[f] && !WORDS[f]) { console.error(`The local changes touch ${f}, which LOCAL and WORDS in this script do not explain.`); process.exit(1); }
      local[f] = { kit: upstream[f] ?? null, why: [LOCAL[f], WORDS[f] && WORDS_WHY].filter(Boolean).join(' '), upstream: `Should go back to the kit${LOCAL[f] && !f.startsWith('components/') ? ' as its brand seam' : ''}; then drop the change here.` };
    }
  }
  for (const f of [...Object.keys(LOCAL), ...Object.keys(WORDS)]) if (!local[f]) console.warn(`LOCAL names ${f}, but the local changes leave it as the kit has it.`);
  const record = {
    kit: { repository: 'the upstream design kit (private)', commit },
    note: 'Copied by scripts/vendor-kit.mjs; never edited by hand. `files` is the sha256 of every file here; `local` lists the files that differ from the kit (vendor/kit.patch and the data changes in scripts/vendor-kit.mjs) and why.',
    files, local,
  };
  writeFileSync(join(OUT, 'VENDOR.json'), `${JSON.stringify(record, null, 2)}\n`);
  const kb = Object.keys(files).reduce((n, f) => n + statSync(join(OUT, f)).size, 0) / 1024;
  console.log(`vendor/kit: ${Object.keys(files).length} files (${kb.toFixed(0)} KB) from the kit at ${commit.slice(0, 7)}, ${Object.keys(local).length} patched locally (${Object.keys(local).join(', ')})`);
}
