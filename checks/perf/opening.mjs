// OPENING. Measures Fetch's opening waterfall, parse/compile/style/layout costs, long tasks, and CLS.
//   node checks/perf/opening.mjs [--runs=5] [--throttle=4] [--out=<path.json>] [--trace-dir=<dir>]
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { argNum, argStr, openApp, parseTrace, serveDir, startTrace, stats } from './lib.mjs';

const PROFILES = [
  { id: 'desktop-normal', width: 1440, height: 900, data: null },
  { id: 'desktop-many', width: 1440, height: 900, data: 'many' },
  { id: 'phone-normal', width: 390, height: 844, data: null },
  { id: 'phone-many', width: 390, height: 844, data: 'many' },
];

async function measureOne(browser, baseUrl, profile, { throttle, notionDelay, network, saveTracePath }) {
  const { ctx, page, cdp, url, errors } = await openApp(browser, {
    baseUrl,
    data: profile.data,
    width: profile.width,
    height: profile.height,
    throttle,
    notionDelay,
  });

  if (network) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', network);
  }

  // Track exact timestamps for loading scene and first to-dos in-page
  await page.addInitScript(() => {
    window.__openMarks = { loadingSceneMs: null, firstTodosMs: null, adoptedMs: null, fontsReadyMs: null };
    let loadingQueued = false, todosQueued = false;
    const check = () => {
      if (!loadingQueued && document.querySelector('#view [data-reading], #view .scene')) {
        loadingQueued = true;
        requestAnimationFrame(() => {
          const ch = new MessageChannel();
          ch.port1.onmessage = () => {
            if (window.__openMarks.loadingSceneMs == null) window.__openMarks.loadingSceneMs = performance.now();
          };
          ch.port2.postMessage(null);
        });
      }
      if (!todosQueued && document.querySelector('#view .bands .row')) {
        todosQueued = true;
        requestAnimationFrame(() => {
          const ch = new MessageChannel();
          ch.port1.onmessage = () => {
            if (window.__openMarks.firstTodosMs == null) window.__openMarks.firstTodosMs = performance.now();
          };
          ch.port2.postMessage(null);
        });
      }
    };
    const mo = new MutationObserver(check);
    const startObs = () => {
      if (document.documentElement) {
        mo.observe(document.documentElement, { childList: true, subtree: true });
        check();
      } else requestAnimationFrame(startObs);
    };
    startObs();
    document.addEventListener('DOMContentLoaded', check);
    window.addEventListener('fetch:adopted', () => {
      if (window.__openMarks.adoptedMs == null) window.__openMarks.adoptedMs = performance.now();
      check();
    });
  });

  const stopTrace = await startTrace(cdp);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#today-data', { state: 'attached', timeout: 60_000 });
  await page.waitForSelector('#view .bands .row', { state: 'visible', timeout: 60_000 });

  // Wait for fonts + quiet period (250ms with no new long tasks / mutations)
  const metrics = await page.evaluate(async () => {
    await document.fonts.ready;
    window.__openMarks.fontsReadyMs = performance.now();
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 250)));
    const idleMs = Math.max(window.__openMarks.firstTodosMs || 0, window.__openMarks.fontsReadyMs || 0, ...(window.__perf.longTasks.map((t) => t.start + t.dur)));
    const nav = performance.getEntriesByType('navigation')[0];
    const res = performance.getEntriesByType('resource').map((r) => ({
      name: r.name.split('/').pop(),
      duration: +r.duration.toFixed(1),
      responseEnd: +r.responseEnd.toFixed(1),
    }));
    const data = JSON.parse(document.getElementById('today-data')?.textContent || '{}');
    return {
      fpMs: window.__perf.paints['first-paint'] ?? null,
      fcpMs: window.__perf.paints['first-contentful-paint'] ?? null,
      dclMs: nav?.domContentLoadedEventEnd ?? null,
      loadMs: nav?.loadEventEnd ?? null,
      loadingSceneMs: window.__openMarks.loadingSceneMs,
      adoptedMs: window.__openMarks.adoptedMs,
      firstTodosMs: window.__openMarks.firstTodosMs,
      fontsReadyMs: window.__openMarks.fontsReadyMs,
      idleMs,
      cls: +window.__perf.cls.toFixed(4),
      longTasksObs: window.__perf.longTasks.length,
      tbtObs: +window.__perf.longTasks.reduce((a, t) => a + Math.max(0, t.dur - 50), 0).toFixed(1),
      domNodes: document.querySelectorAll('*').length,
      viewNodes: document.getElementById('view')?.querySelectorAll('*').length || 0,
      svgCount: document.querySelectorAll('svg').length,
      useCount: document.querySelectorAll('svg use').length,
      rowCount: document.querySelectorAll('#view .bands .row').length,
      notionCalls: (window.__notionCalls || []).length,
      notionTookMs: data?.took?.ms ?? null,
      stubStorageMs: +window.__perf.stubStorageMs.toFixed(1),
      resources: res,
    };
  });

  const traceEvents = await stopTrace();
  if (saveTracePath) writeFileSync(saveTracePath, JSON.stringify(traceEvents));
  const trace = parseTrace(traceEvents);

  const findUrl = (map, needle) => {
    let sum = 0;
    for (const [u, ms] of Object.entries(map)) if (u.includes(needle)) sum += ms;
    return +sum.toFixed(1);
  };

  await ctx.close();
  return {
    ...metrics,
    appJsCompileMs: findUrl(trace.compileByUrl, 'app.js'),
    appJsEvalMs: findUrl(trace.evalByUrl, 'app.js'),
    kitAssetsCompileMs: findUrl(trace.compileByUrl, 'kit-assets.js'),
    kitAssetsEvalMs: findUrl(trace.evalByUrl, 'kit-assets.js'),
    appCssParseMs: findUrl(trace.parseCssByUrl, 'app.css'),
    totalCompileMs: trace.compileMs,
    totalScriptMs: trace.scriptMs,
    styleMs: trace.styleMs,
    styleElements: trace.styleElements,
    layoutMs: trace.layoutMs,
    layoutCount: trace.layoutCount,
    forcedLayouts: trace.forcedLayouts,
    paintMs: trace.paintMs,
    gcMs: trace.gcMs,
    longTaskCount: trace.longTaskCount,
    longTaskMaxMs: trace.longTaskMaxMs,
    tbtMs: trace.tbtMs,
    errors,
  };
}

function summarizeRuns(runs) {
  const keys = [
    'fpMs', 'fcpMs', 'loadingSceneMs', 'adoptedMs', 'firstTodosMs', 'idleMs',
    'appJsCompileMs', 'appJsEvalMs', 'kitAssetsCompileMs', 'kitAssetsEvalMs', 'appCssParseMs', 'totalCompileMs',
    'totalScriptMs', 'styleMs', 'styleElements', 'layoutMs', 'layoutCount', 'forcedLayouts', 'paintMs', 'gcMs',
    'longTaskCount', 'longTaskMaxMs', 'tbtMs', 'cls', 'domNodes', 'viewNodes', 'svgCount', 'useCount', 'rowCount',
    'notionCalls', 'notionTookMs', 'stubStorageMs',
  ];
  const out = {};
  for (const k of keys) out[k] = stats(runs.map((r) => r[k]));
  out.errors = runs.flatMap((r) => r.errors);
  return out;
}

export async function runOpening({ runs = 5, throttle = 4, traceDir = null, includeNetwork = true } = {}) {
  const srv = await serveDir();
  const browser = await chromium.launch();
  const results = { meta: { runs, throttle, url: srv.url }, pageOnly: {}, standInDefault: {}, fast4g: {} };

  try {
    // 1. Page-only (notionDelay = 0ms): isolates pure page & JS/CSS/DOM cost
    for (const p of PROFILES) {
      const list = [];
      for (let i = 0; i < runs; i++) {
        const saveTracePath = traceDir && i === 0 ? join(traceDir, `trace-open-${p.id}.json`) : null;
        list.push(await measureOne(browser, srv.url, p, { throttle, notionDelay: 0, saveTracePath }));
      }
      results.pageOnly[p.id] = summarizeRuns(list);
    }

    // 2. Stand-in default delay (40ms/call): shows page + Notion call wait separation
    for (const p of PROFILES) {
      const list = [];
      for (let i = 0; i < runs; i++) {
        list.push(await measureOne(browser, srv.url, p, { throttle, notionDelay: null }));
      }
      results.standInDefault[p.id] = summarizeRuns(list);
    }

    // 3. Fast 4G network emulation (10 Mbps down, 1.5 Mbps up, 40ms RTT) on normal desktop & phone (3 runs)
    if (includeNetwork) {
      const net = { offline: false, latency: 40, downloadThroughput: (10 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 };
      for (const p of PROFILES.filter((x) => !x.data)) {
        const list = [];
        for (let i = 0; i < runs; i++) {
          list.push(await measureOne(browser, srv.url, p, { throttle, notionDelay: 0, network: net }));
        }
        results.fast4g[p.id] = summarizeRuns(list);
      }
    }
  } finally {
    await browser.close();
    await srv.close();
  }
  return results;
}

function printTable(title, map) {
  console.log(`\n=== ${title} (median of N runs, ms) ===`);
  console.log('| Profile | FP | Loading | First to-dos | Idle | app.js eval | app.css parse | Style | Layout (forced) | Paint | Long tasks (max / TBT) | CLS | DOM / SVG |');
  console.log('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const [id, r] of Object.entries(map)) {
    console.log(`| ${id} | ${r.fpMs.median} | ${r.loadingSceneMs.median} | ${r.firstTodosMs.median} | ${r.idleMs.median} | ${r.appJsEvalMs.median} (${r.appJsCompileMs.median} comp) | ${r.appCssParseMs.median} | ${r.styleMs.median} | ${r.layoutMs.median} (${r.forcedLayouts.median}) | ${r.paintMs.median} | ${r.longTaskCount.median} (${r.longTaskMaxMs.median} / ${r.tbtMs.median}) | ${r.cls.median} | ${r.domNodes.median} / ${r.svgCount.median} |`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const runs = argNum('runs', 5);
  const throttle = argNum('throttle', 4);
  const out = argStr('out');
  const traceDir = argStr('trace-dir');
  const res = await runOpening({ runs, throttle, traceDir });
  printTable(`OPENING: Page-only (0ms Notion delay, ${throttle}x CPU)`, res.pageOnly);
  printTable(`OPENING: Stand-in default (40ms/call Notion delay, ${throttle}x CPU)`, res.standInDefault);
  if (Object.keys(res.fast4g).length) printTable(`OPENING: Fast 4G network (10 Mbps / 40ms RTT, 0ms Notion delay, ${throttle}x CPU)`, res.fast4g);
  if (out) {
    writeFileSync(out, JSON.stringify(res, null, 2));
    console.log(`\nWrote ${out}`);
  }
}
