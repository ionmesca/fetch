// BUNDLE. Static byte and content breakdown of the built Fetch page (split stand-in and plugin template).
//   node checks/perf/bundle.mjs [--out=<path.json>]
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { appCss, customMedia } from '../../vendor/kit/lib/gen.mjs';
import { brandFor, fontCss, pieces, read, readTheme } from '../../vendor/kit/lib/kit.mjs';
import { pup } from '../../pup/pup.mjs';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '../..');
const sizes = (buf) => {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf, 'utf8');
  return { raw: b.length, gzip: gzipSync(b).length, brotli: brotliCompressSync(b).length };
};
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

function analyzeCss(css, usedSources) {
  const fonts = [];
  let fontBytes = 0;
  for (const m of css.matchAll(/@font-face\{[^}]*\}/g)) {
    const w = m[0].match(/font-weight:([^;}]+)/)?.[1] || '?';
    const b64 = m[0].match(/base64,([^)]+)/)?.[1] || '';
    fonts.push({ weight: w, cssBytes: m[0].length, decodedBytes: Math.floor(b64.length * 0.75) });
    fontBytes += m[0].length;
  }
  const stickers = [];
  let stickerBytes = 0;
  for (const m of css.matchAll(/\.art\[data-art="([^"]+)"\]\{[^}]*\}/g)) {
    const kind = m[0].includes('image/png') ? 'png' : 'svg';
    stickers.push({ name: m[1], kind, bytes: m[0].length });
    stickerBytes += m[0].length;
  }

  // Strip comments and data URIs to count selectors and expensive features accurately
  const stripped = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/url\((?:"data:[^"]*"|'data:[^']*'|data:[^)]*)\)/g, 'url(DATA)');

  // Rough rule & selector counter (handles nested @media / @container / @keyframes blocks)
  const rules = [...stripped.matchAll(/([^{}@]+)\{[^{}]*\}/g)];
  let selectorCount = 0;
  let maxDepth = 0;
  let hasCount = 0;
  for (const r of rules) {
    const header = r[1].trim();
    if (!header || /^(from|to|\d+%)$/.test(header)) continue;
    const sels = header.split(',').map((s) => s.trim()).filter(Boolean);
    selectorCount += sels.length;
    for (const s of sels) {
      if (s.includes(':has(')) hasCount++;
      const depth = s.split(/[\s>+~]+/).filter(Boolean).length;
      if (depth > maxDepth) maxDepth = depth;
    }
  }

  const count = (re) => (stripped.match(re) || []).length;
  const features = {
    rules: rules.length,
    selectors: selectorCount,
    maxSelectorDepth: maxDepth,
    hasSelectors: hasCount,
    containerQueries: count(/@container\b/g),
    mediaQueries: count(/@media\b/g),
    keyframes: count(/@keyframes\b/g),
    backdropFilter: count(/(?<!-webkit-)backdrop-filter\s*:/g),
    maskImage: count(/(?<!-webkit-)mask-image\s*:/g),
    dropShadowFilter: count(/drop-shadow\(/g),
    filterProp: count(/(?<![a-z-])filter\s*:/g),
    boxShadow: count(/box-shadow\s*:/g),
    colorMix: count(/color-mix\(/g),
    transitions: count(/(?<![a-z-])transition\s*:/g),
    customPropertiesDef: count(/--[a-z0-9-]+\s*:/gi),
    varUsages: count(/\bvar\(--/g),
  };

  // Unused kit pieces check (include pack()'s always-injected toast piece)
  const allPieces = pieces();
  const pieceUsage = allPieces.map((p) => {
    const cls = p.spec.root.replace(/^\./, '');
    const used = p.id === 'toast' || new RegExp(`(?<![\\w-])${cls}(?![\\w-])`).test(usedSources);
    return { id: p.id, root: p.spec.root, used };
  });

  // Breakdown by section
  const theme = readTheme();
  return brandFor(theme).then(({ lookup }) => {
    const fCss = fontCss();
    const kCss = appCss(theme, lookup);
    const pObj = pup();
    const pageCss = customMedia(readFileSync(join(ROOT, 'app/page.css'), 'utf8'));

    // Measure kit pieces CSS individually
    const kitParts = {};
    const sections = kCss.split(/\/\* ([^*]+) \*\//);
    for (let i = 1; i < sections.length; i += 2) {
      const label = sections[i].trim();
      const body = sections[i + 1] || '';
      kitParts[label] = (kitParts[label] || 0) + body.length;
    }
    const usedPieceIds = new Set(pieceUsage.filter((p) => p.used).map((p) => p.id));
    let usedPiecesBytes = 0, unusedPiecesBytes = 0;
    const unusedPieces = [];
    for (const p of pieceUsage) {
      const bytes = kitParts[p.id] || 0;
      if (usedPieceIds.has(p.id)) usedPiecesBytes += bytes;
      else { unusedPiecesBytes += bytes; unusedPieces.push({ id: p.id, root: p.root, bytes }); }
    }

    return {
      total: sizes(css),
      parts: {
        fontsBase64: { raw: fontBytes, count: fonts.length, fonts },
        kitThemeAndBase: { raw: kCss.length - usedPiecesBytes - unusedPiecesBytes },
        kitUsedPieces: { raw: usedPiecesBytes, count: usedPieceIds.size },
        kitUnusedPieces: { raw: unusedPiecesBytes, count: unusedPieces.length, pieces: unusedPieces.sort((a, b) => b.bytes - a.bytes) },
        pupAndSceneCss: { raw: pObj.css.length - stickerBytes },
        stickersInCss: { raw: stickerBytes, count: stickers.length, pngBytes: stickers.filter((s) => s.kind === 'png').reduce((a, s) => a + s.bytes, 0), svgBytes: stickers.filter((s) => s.kind === 'svg').reduce((a, s) => a + s.bytes, 0), stickers },
        appPageCss: { raw: pageCss.length },
      },
      features,
    };
  });
}

async function analyzeJs(entryRel, label) {
  // Replicate pack()'s entry to get exact esbuild metafile attribution
  const { uses } = await import('../../vendor/kit/lib/pack.mjs');
  const body = readFileSync(join(ROOT, 'app/body.html'), 'utf8');
  const entryAbs = join(ROOT, entryRel);
  const srcBuild = await build({ entryPoints: [entryAbs], bundle: true, write: false, metafile: true, format: 'esm', platform: 'browser', absWorkingDir: join(ROOT, 'vendor/kit'), logLevel: 'silent' });
  const source = Object.keys(srcBuild.metafile.inputs)
    .filter((p) => !/(^|\/)node_modules\//.test(p) && !/^(components|lib)\//.test(p))
    .map((p) => readFileSync(p.startsWith('/') ? p : join(ROOT, 'vendor/kit', p), 'utf8')).join('\n');
  const u = uses(body, source);
  u.modules = [...new Set([...u.modules, 'toast'])];
  const kitRoot = join(ROOT, 'vendor/kit');
  const contents = [
    ...u.behaviours.map((id) => `import ${JSON.stringify(`${kitRoot}/components/${id}/behaviour.js`)};`),
    ...u.modules.map((m) => `import "@ui-sdk/web/${m}";`),
    `import ${JSON.stringify(entryAbs)};`,
  ].join('\n');

  const out = await build({
    stdin: { contents, resolveDir: kitRoot, loader: 'js' },
    bundle: true, format: 'iife', minify: true, target: 'es2022', platform: 'browser',
    write: false, metafile: true, legalComments: 'none', logLevel: 'silent',
  });
  const text = out.outputFiles[0].text;
  const outputKey = Object.keys(out.metafile.outputs)[0];
  const inputs = out.metafile.outputs[outputKey].inputs;
  const groups = { uiSdk: 0, appMain: 0, appRecord: 0, appOther: 0, pupDefs: 0, kit: 0, host: 0, other: 0 };
  const topFiles = [];
  for (const [file, info] of Object.entries(inputs)) {
    const b = info.bytesInOutput;
    topFiles.push({ file, bytes: b });
    if (file.includes('@ui-sdk/')) groups.uiSdk += b;
    else if (file.endsWith('app/main.js')) groups.appMain += b;
    else if (file.includes('app/record/')) groups.appRecord += b;
    else if (file.includes('pup/scene-defs')) groups.pupDefs += b;
    else if (file.includes('/app/') || file.startsWith('app/')) groups.appOther += b;
    else if (file.includes('/host/') || file.startsWith('host/')) groups.host += b;
    else if (file.includes('vendor/kit') || file.startsWith('lib/') || file.startsWith('components/')) groups.kit += b;
    else groups.other += b;
  }
  topFiles.sort((a, b) => b.bytes - a.bytes);
  return { label, total: sizes(text), uiSdkModules: u.modules, behaviours: u.behaviours, groups, topFiles: topFiles.slice(0, 15) };
}

function analyzeKitAssets(jsText, usedSources) {
  const m = jsText.match(/s\.textContent=("(?:\\.|[^"\\])*")/);
  const data = m ? JSON.parse(JSON.parse(m[1])) : { icons: {}, logos: {}, labels: {} };
  const iconsEntries = Object.entries(data.icons || {});
  const logosEntries = Object.entries(data.logos || {});
  const iconBytes = iconsEntries.reduce((a, [, v]) => a + v.length, 0);
  const logoBytes = logosEntries.reduce((a, [, v]) => a + v.length, 0);
  const labelBytes = JSON.stringify(data.labels || {}).length;
  // Check which logos appear in app/ source
  const logoMatches = logosEntries.map(([k, v]) => ({
    name: k,
    bytes: v.length,
    referencedInApp: new RegExp(`['"\`]${k}['"\`]`).test(usedSources),
  }));
  return {
    total: sizes(jsText),
    iconCount: iconsEntries.length,
    iconBytes,
    logoCount: logosEntries.length,
    logoBytes,
    unusedLogos: logoMatches.filter((l) => !l.referencedInApp).sort((a, b) => b.bytes - a.bytes),
    usedLogos: logoMatches.filter((l) => l.referencedInApp).sort((a, b) => b.bytes - a.bytes),
    labelCount: Object.keys(data.labels || {}).length,
    labelBytes,
  };
}

function analyzeIndex(htmlText) {
  const pupDefs = htmlText.match(/<svg id="pup-defs"[\s\S]*?<\/svg>/)?.[0] || '';
  const config = htmlText.match(/<!-- TODAY_CONFIG_START -->[\s\S]*?<!-- TODAY_CONFIG_END -->/)?.[0] || '';
  return {
    total: sizes(htmlText),
    pupDefsBytes: pupDefs.length,
    configBytes: config.length,
    restBytes: htmlText.length - pupDefs.length - config.length,
  };
}

export async function runBundle() {
  const standInDir = join(ROOT, 'dist/fetch-stand-in');
  const templateDir = join(ROOT, 'plugins/fetch/skills/setup/assets/fetch-page');
  if (!existsSync(join(standInDir, 'index.html'))) {
    throw new Error('dist/fetch-stand-in/index.html missing. Run `node build/page.mjs --stub` first.');
  }

  const appFiles = [
    join(ROOT, 'app/body.html'),
    ...readdirSync(join(ROOT, 'app')).filter((f) => /\.(m?js)$/.test(f)).map((f) => join(ROOT, 'app', f)),
    ...readdirSync(join(ROOT, 'app/record')).filter((f) => /\.(m?js)$/.test(f)).map((f) => join(ROOT, 'app/record', f)),
  ];
  const usedSources = appFiles.map((f) => readFileSync(f, 'utf8')).join('\n');

  const files = ['index.html', 'app.css', 'app.js', 'kit-assets.js', 'today-people.js'];
  const standInFiles = Object.fromEntries(files.map((f) => [f, sizes(readFileSync(join(standInDir, f)))]));
  const templateFiles = existsSync(join(templateDir, 'index.html'))
    ? Object.fromEntries(files.map((f) => [f, sizes(readFileSync(join(templateDir, f)))]))
    : null;

  const css = await analyzeCss(readFileSync(join(standInDir, 'app.css'), 'utf8'), usedSources);
  const jsStandIn = await analyzeJs('host/stand-in-entry.mjs', 'stand-in');
  const jsLive = await analyzeJs('app/entry.mjs', 'live');
  const kitAssets = analyzeKitAssets(readFileSync(join(standInDir, 'kit-assets.js'), 'utf8'), usedSources);
  const index = analyzeIndex(readFileSync(join(standInDir, 'index.html'), 'utf8'));

  const standInTotal = Object.values(standInFiles).reduce((a, s) => ({ raw: a.raw + s.raw, gzip: a.gzip + s.gzip, brotli: a.brotli + s.brotli }), { raw: 0, gzip: 0, brotli: 0 });
  const templateTotal = templateFiles ? Object.values(templateFiles).reduce((a, s) => ({ raw: a.raw + s.raw, gzip: a.gzip + s.gzip, brotli: a.brotli + s.brotli }), { raw: 0, gzip: 0, brotli: 0 }) : null;

  return { standInFiles, standInTotal, templateFiles, templateTotal, index, css, jsStandIn, jsLive, kitAssets };
}

function printReport(r) {
  console.log('\n=== BUNDLE SIZES (Split Stand-in vs Published Template) ===');
  console.log('| File | Stand-in Raw | Stand-in Gzip | Template Raw | Template Gzip |');
  console.log('| --- | ---: | ---: | ---: | ---: |');
  for (const f of Object.keys(r.standInFiles)) {
    const s = r.standInFiles[f], t = r.templateFiles?.[f];
    console.log(`| ${f} | ${kb(s.raw)} | ${kb(s.gzip)} | ${t ? kb(t.raw) : '-'} | ${t ? kb(t.gzip) : '-'} |`);
  }
  console.log(`| **Total** | **${kb(r.standInTotal.raw)}** | **${kb(r.standInTotal.gzip)}** | **${r.templateTotal ? kb(r.templateTotal.raw) : '-'}** | **${r.templateTotal ? kb(r.templateTotal.gzip) : '-'}** |`);

  console.log('\n=== app.css BREAKDOWN ===');
  const p = r.css.parts;
  console.log(`- Embedded @font-face (base64 woff2, ${p.fontsBase64.count} weights): ${kb(p.fontsBase64.raw)} (${((p.fontsBase64.raw / r.css.total.raw) * 100).toFixed(1)}%)`);
  for (const f of p.fontsBase64.fonts) console.log(`    weight ${f.weight}: ${kb(f.cssBytes)} CSS (${kb(f.decodedBytes)} woff2)`);
  console.log(`- Stickers in CSS (${p.stickersInCss.count} rules: ${kb(p.stickersInCss.pngBytes)} base64 PNG + ${kb(p.stickersInCss.svgBytes)} SVG): ${kb(p.stickersInCss.raw)} (${((p.stickersInCss.raw / r.css.total.raw) * 100).toFixed(1)}%)`);
  console.log(`- app/page.css: ${kb(p.appPageCss.raw)} (${((p.appPageCss.raw / r.css.total.raw) * 100).toFixed(1)}%)`);
  console.log(`- Kit theme + base + materials: ${kb(p.kitThemeAndBase.raw)}`);
  console.log(`- Kit used pieces (${p.kitUsedPieces.count}): ${kb(p.kitUsedPieces.raw)}`);
  console.log(`- Kit UNUSED pieces (${p.kitUnusedPieces.count}): ${kb(p.kitUnusedPieces.raw)}`);
  console.log(`- Pup + scene CSS: ${kb(p.pupAndSceneCss.raw)}`);
  console.log('- CSS features:', JSON.stringify(r.css.features));

  console.log('\n=== app.js BREAKDOWN (Live vs Stand-in, minified output bytes) ===');
  for (const j of [r.jsLive, r.jsStandIn]) {
    console.log(`  [${j.label}] total ${kb(j.total.raw)} (gzip ${kb(j.total.gzip)}):`,
      Object.entries(j.groups).map(([k, v]) => `${k}=${kb(v)}`).join(', '));
    console.log(`    UI SDK modules (${j.uiSdkModules.length}): ${j.uiSdkModules.join(', ')}`);
  }

  console.log('\n=== kit-assets.js BREAKDOWN ===');
  console.log(`- Total: ${kb(r.kitAssets.total.raw)} (gzip ${kb(r.kitAssets.total.gzip)})`);
  console.log(`- Icons (${r.kitAssets.iconCount}): ${kb(r.kitAssets.iconBytes)}`);
  console.log(`- Logos (${r.kitAssets.logoCount}): ${kb(r.kitAssets.logoBytes)} (${r.kitAssets.unusedLogos.length} unreferenced by app/ = ${kb(r.kitAssets.unusedLogos.reduce((a, x) => a + x.bytes, 0))})`);
  console.log(`- Labels (${r.kitAssets.labelCount}): ${kb(r.kitAssets.labelBytes)}`);

  console.log('\n=== index.html BREAKDOWN ===');
  console.log(`- Total: ${kb(r.index.total.raw)} · #pup-defs SVG (immediately removed & re-inserted by app.js!): ${kb(r.index.pupDefsBytes)} · config: ${kb(r.index.configBytes)} · markup: ${kb(r.index.restBytes)}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const outArg = process.argv.find((a) => a.startsWith('--out='))?.slice(6);
  const result = await runBundle();
  printReport(result);
  if (outArg) {
    writeFileSync(outArg, JSON.stringify(result, null, 2));
    console.log(`\nWrote ${outArg}`);
  }
}
