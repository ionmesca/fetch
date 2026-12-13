// BACKGROUND, MEMORY & ANIMATIONS. Measures:
//   3. Background re-reads (no changes vs 3 changed to-dos, separating stand-in query cost from page cost)
//   4. Memory & leaks (heap, DOM nodes, detached nodes delta, listeners, active timers after open / 50 switches / 20 re-reads)
//   5. Animations (dropped frames across pup states, tray pill, popovers, sheet, walk, progress burst + CSS property audit)
//   node checks/perf/background.mjs [--runs=5] [--throttle=4] [--out=<path.json>]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { ROOT, argNum, argStr, openApp, parseTrace, serveDir, startTrace, stats } from './lib.mjs';

const PROFILES = [
  { id: 'desktop-normal', width: 1440, height: 900, data: null, phone: false },
  { id: 'desktop-many', width: 1440, height: 900, data: 'many', phone: false },
  { id: 'phone-normal', width: 390, height: 844, data: null, phone: true },
  { id: 'phone-many', width: 390, height: 844, data: 'many', phone: true },
];

async function waitIdle(page, ms = 120) {
  await page.evaluate(async (d) => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    if (d > 0) await new Promise((r) => setTimeout(r, d));
  }, ms);
}

/* ---------- 3. Background re-reads ---------- */
async function measureRereads(browser, baseUrl, { runs, throttle }) {
  const out = {};
  for (const p of PROFILES) {
    const noChangeRuns = [];
    const changedRuns = [];

    const { ctx, page, cdp, url, errors } = await openApp(browser, {
      baseUrl,
      data: p.data,
      width: p.width,
      height: p.height,
      throttle,
      notionDelay: 0,
    });
    await page.addInitScript(() => {
      window.__notionPropLag = [0, 0];
      window.__notionLag = 0;
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#today-data', { state: 'attached', timeout: 60_000 });
    await page.waitForSelector('#view .bands .row', { state: 'visible', timeout: 60_000 });
    await waitIdle(page, 250);

    // Helper: trigger visibilitychange re-read and time total + post-adopt paint
    async function doReread(mutateFn = null, mutateArg = undefined) {
      if (mutateFn) await page.evaluate(mutateFn, mutateArg);
      const prevAdopts = await page.evaluate(() => window.__perf.adopts);
      await page.evaluate(() => {
        window.__perf.stubStorageMs = 0;
        window.__rereadMarks = { start: performance.now(), adoptAt: null, paintAt: null };
        const onAdopt = () => {
          window.__rereadMarks.adoptAt = performance.now();
          window.removeEventListener('fetch:adopted', onAdopt);
        };
        window.addEventListener('fetch:adopted', onAdopt);
        window.__perf.startDomCount();
      });

      const stopTrace = await startTrace(cdp);
      await page.evaluate(() => document.querySelector('[data-do="refresh"]')?.click());
      await page.waitForFunction((n) => window.__perf.adopts > n, prevAdopts, { timeout: 60_000 });
      const info = await page.evaluate(async () => {
        const paintAt = await window.__perf.waitNextPaint();
        const dom = window.__perf.stopDomCount();
        const d = JSON.parse(document.getElementById('today-data')?.textContent || '{}');
        return {
          totalMs: +(paintAt - window.__rereadMarks.start).toFixed(1),
          stubStorageMs: +window.__perf.stubStorageMs.toFixed(1),
          adoptToPaintMs: +(paintAt - (window.__rereadMarks.adoptAt || window.__rereadMarks.start)).toFixed(1),
          tookMs: d?.took?.ms ?? 0,
          calls: d?.took?.calls ?? 0,
          domAdded: dom.added,
          domRemoved: dom.removed,
          domRebuiltPct: Math.round((Math.max(dom.added, dom.removed) / Math.max(1, dom.viewBefore || 1)) * 100),
        };
      });
      const traceEvents = await stopTrace();
      const trace = parseTrace(traceEvents);
      await waitIdle(page, 100);
      return {
        ...info,
        scriptMs: trace.scriptMs,
        styleMs: trace.styleMs,
        layoutMs: trace.layoutMs,
        paintMs: trace.paintMs,
        gcMs: trace.gcMs,
        forcedLayouts: trace.forcedLayouts,
        longTaskMaxMs: trace.longTaskMaxMs,
      };
    }

    for (let i = 0; i < runs; i++) {
      noChangeRuns.push(await doReread(null));
    }
    for (let i = 0; i < runs; i++) {
      changedRuns.push(await doReread((iter) => {
        const rows = Object.values(window.__notionRows)[0];
        let touched = 0;
        for (const r of rows) {
          if (r.Status === 'Not started' && touched < 3) {
            r.Title = r.Title.replace(/ \[v\d+\]$/, '') + ` [v${iter + 1}]`;
            touched++;
          }
        }
      }, i));
    }

    await ctx.close();

    const agg = (list) => ({
      totalMs: stats(list.map((x) => x.totalMs)),
      stubStorageMs: stats(list.map((x) => x.stubStorageMs)),
      adoptToPaintMs: stats(list.map((x) => x.adoptToPaintMs)),
      scriptMs: stats(list.map((x) => x.scriptMs)),
      styleMs: stats(list.map((x) => x.styleMs)),
      layoutMs: stats(list.map((x) => x.layoutMs)),
      paintMs: stats(list.map((x) => x.paintMs)),
      forcedLayouts: stats(list.map((x) => x.forcedLayouts)),
      longTaskMaxMs: stats(list.map((x) => x.longTaskMaxMs)),
      domAdded: stats(list.map((x) => x.domAdded)),
      domRemoved: stats(list.map((x) => x.domRemoved)),
      domRebuiltPct: stats(list.map((x) => x.domRebuiltPct)),
      calls: stats(list.map((x) => x.calls)),
    });
    out[p.id] = { noChanges: agg(noChangeRuns), threeChanged: agg(changedRuns), errors };
  }
  return out;
}

/* ---------- 4. Memory and leaks ---------- */
async function measureMemory(browser, baseUrl) {
  const out = {};
  for (const p of PROFILES) {
    const id = p.id;
    const { ctx, page, cdp, url, errors } = await openApp(browser, {
      baseUrl,
      data: p.data,
      width: p.width,
      height: p.height,
      throttle: 1, // GC/memory doesn't depend on CPU throttle; 1x runs 50 switches + 20 rereads cleanly
      notionDelay: 0,
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#today-data', { state: 'attached', timeout: 60_000 });
    await page.waitForSelector('#view .bands .row', { state: 'visible', timeout: 60_000 });
    await waitIdle(page, 300);

    async function sample(label) {
      await waitIdle(page, 150);
      await cdp.send('HeapProfiler.enable');
      await cdp.send('HeapProfiler.collectGarbage');
      await waitIdle(page, 80);
      await cdp.send('HeapProfiler.collectGarbage');
      const { metrics } = await cdp.send('Performance.getMetrics');
      const map = Object.fromEntries(metrics.map((m) => [m.name, m.value]));
      const inPage = await page.evaluate(() => ({
        liveNodes: document.querySelectorAll('*').length,
        intervals: window.__perf.timers.intervals.size,
        timeouts: window.__perf.timers.timeouts.size,
        rafs: window.__perf.timers.rafs.size,
        idleAnims: document.getAnimations().filter((a) => a.playState === 'running').length,
        notionCallsLogged: (window.__notionCalls || []).length,
      }));
      return {
        label,
        heapUsedMB: +(map.JSHeapUsedSize / (1024 * 1024)).toFixed(2),
        heapTotalMB: +(map.JSHeapTotalSize / (1024 * 1024)).toFixed(2),
        cdpNodes: map.Nodes,
        liveNodes: inPage.liveNodes,
        detachedApprox: Math.max(0, map.Nodes - inPage.liveNodes),
        listeners: map.JSEventListeners,
        documents: map.Documents,
        intervals: inPage.intervals,
        timeouts: inPage.timeouts,
        rafs: inPage.rafs,
        idleAnims: inPage.idleAnims,
        notionCallsLogged: inPage.notionCallsLogged,
      };
    }

    const afterOpen = await sample('after-open');

    // 50 view switches (Work -> Calendar -> Progress -> Work...)
    const order = ['calendar', 'progress', 'work'];
    for (let i = 0; i < 50; i++) {
      const target = order[i % order.length];
      await page.locator(`.views .nav-i[data-arg="${target}"]`).click();
      await waitIdle(page, 20);
    }
    // End on Work so liveNodes are apples-to-apples with afterOpen
    if (await page.locator('.views .nav-i[data-arg="work"][aria-current="page"]').count() === 0) {
      await page.locator('.views .nav-i[data-arg="work"]').click();
      await waitIdle(page, 50);
    }
    const after50Switches = await sample('after-50-switches');

    // 20 background re-reads
    for (let i = 0; i < 20; i++) {
      const prev = await page.evaluate(() => window.__perf.adopts);
      await page.evaluate(() => document.querySelector('[data-do="refresh"]')?.click());
      await page.waitForFunction((n) => window.__perf.adopts > n, prev, { timeout: 60_000 });
      await waitIdle(page, 20);
    }
    const after20Rereads = await sample('after-20-rereads');

    await ctx.close();
    out[id] = {
      afterOpen,
      after50Switches,
      after20Rereads,
      deltas: {
        switchesHeapMB: +(after50Switches.heapUsedMB - afterOpen.heapUsedMB).toFixed(2),
        switchesNodes: after50Switches.cdpNodes - afterOpen.cdpNodes,
        switchesListeners: after50Switches.listeners - afterOpen.listeners,
        rereadsHeapMB: +(after20Rereads.heapUsedMB - after50Switches.heapUsedMB).toFixed(2),
        rereadsNodes: after20Rereads.cdpNodes - after50Switches.cdpNodes,
        rereadsListeners: after20Rereads.listeners - after50Switches.listeners,
      },
      errors,
    };
  }
  return out;
}

/* ---------- 5. Animations ---------- */
async function measureAnimWindow(page, cdp, name, driveFn, holdMs = 500) {
  await page.evaluate(() => {
    window.__animFrames = [];
    window.__animRun = true;
    let last = performance.now();
    const step = (now) => {
      window.__animFrames.push(now - last);
      last = now;
      if (window.__animRun) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  const stopTrace = await startTrace(cdp);
  await driveFn();
  await page.waitForTimeout(holdMs);

  const f = await page.evaluate(() => {
    window.__animRun = false;
    const raw = window.__animFrames.slice(1);
    const dropped = raw.filter((d) => d > 20).length;
    const severe = raw.filter((d) => d > 34).length;
    const jank = raw.filter((d) => d > 50).length;
    const avg = raw.length ? raw.reduce((a, b) => a + b, 0) / raw.length : 0;
    const worst = raw.length ? Math.max(...raw) : 0;
    const fps = avg > 0 ? Math.min(60, 1000 / avg) : 0;
    return { frames: raw.length, dropped, severe, jank, avgMs: +avg.toFixed(1), worstMs: +worst.toFixed(1), fps: +fps.toFixed(1) };
  });
  const trace = parseTrace(await stopTrace());
  return {
    name,
    ...f,
    scriptMs: trace.scriptMs,
    styleMs: trace.styleMs,
    layoutMs: trace.layoutMs,
    paintMs: trace.paintMs,
    forcedLayouts: trace.forcedLayouts,
  };
}

function auditCssAnimations() {
  const kitCompDir = join(ROOT, 'vendor/kit/components');
  const kitFiles = [
    'vendor/kit/kit/base.css',
    ...readdirSync(kitCompDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `vendor/kit/components/${d.name}/structure.css`),
  ];
  const files = ['app/page.css', 'pup/marks.html', 'pup/scenes.html', ...kitFiles];
  const LAYOUT_PROPS = new Set(['width', 'height', 'inline-size', 'block-size', 'top', 'left', 'right', 'bottom', 'inset', 'inset-inline-start', 'inset-inline-end', 'inset-block-start', 'inset-block-end', 'margin', 'padding', 'border-width', 'font-size', 'flex', 'gap', 'grid-template-columns', 'grid-template-rows']);
  const PAINT_PROPS = new Set(['background', 'background-color', 'color', 'box-shadow', 'border-color', 'filter', 'backdrop-filter', 'clip-path', 'text-decoration-color', 'outline', 'stroke', 'fill']);
  const COMPOSITOR_PROPS = new Set(['transform', 'translate', 'scale', 'rotate', 'opacity']);

  const findings = { layoutAnimated: [], paintAnimated: [], compositorOnly: [], keyframesLayout: [] };

  for (const rel of files) {
    const text = readFileSync(join(ROOT, rel), 'utf8');
    const lines = text.split('\n');
    lines.forEach((line, idx) => {
      for (const m of line.matchAll(/(?<![a-z-])transition\s*:\s*([^;}]+)/g)) {
        const val = m[1].trim();
        if (val === 'none') continue;
        for (const part of val.split(',')) {
          const prop = part.trim().split(/\s+/)[0];
          if (!prop || prop === 'none') continue;
          const entry = { file: rel, line: idx + 1, prop, rule: line.trim().slice(0, 140) };
          if (LAYOUT_PROPS.has(prop) || prop === 'all') findings.layoutAnimated.push(entry);
          else if (PAINT_PROPS.has(prop)) findings.paintAnimated.push(entry);
          else if (COMPOSITOR_PROPS.has(prop)) findings.compositorOnly.push(entry);
        }
      }
    });
    for (const km of text.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)) {
      const name = km[1], body = km[2];
      const line = text.slice(0, km.index).split('\n').length;
      const props = [...new Set([...body.matchAll(/([a-z-]+)\s*:/gi)].map((x) => x[1].toLowerCase()))];
      const bad = props.filter((p) => LAYOUT_PROPS.has(p));
      if (bad.length) findings.keyframesLayout.push({ file: rel, line, name, props: bad });
    }
  }
  return findings;
}

async function measureAnimations(browser, baseUrl, { throttle }) {
  const desktop = {};
  const desktopDark = {};
  const phone = {};

  // Desktop light (normal)
  {
    const { ctx, page, cdp, url } = await openApp(browser, { baseUrl, data: null, width: 1440, height: 900, throttle, notionDelay: 0 });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#view .bands .row', { state: 'visible', timeout: 60_000 });
    await waitIdle(page, 300);

    desktop['pup-pointer-track'] = await measureAnimWindow(page, cdp, 'pup-pointer-track', async () => {
      for (let i = 0; i < 20; i++) {
        await page.mouse.move(400 + i * 35, 250 + (i % 4) * 60);
        await page.waitForTimeout(16);
      }
    }, 250);

    desktop['pup-ball-throw'] = await measureAnimWindow(page, cdp, 'pup-ball-throw', async () => {
      await page.locator('#view .play').click();
    }, 900);

    desktop['pup-theme-toggle'] = await measureAnimWindow(page, cdp, 'pup-theme-toggle', async () => {
      await page.locator('.sky').click();
    }, 350);
    // Switch back to light
    await page.locator('.sky').click(); await waitIdle(page, 250);

    desktop['sidebar-peek'] = await measureAnimWindow(page, cdp, 'sidebar-peek', async () => {
      await page.mouse.move(8, 300);
      await page.waitForTimeout(250);
      await page.mouse.move(700, 500);
    }, 300);

    desktop['popover-controls'] = await measureAnimWindow(page, cdp, 'popover-controls', async () => {
      await page.locator('[data-menu="controls"]').click();
      await page.waitForTimeout(250);
      await page.keyboard.press('Escape');
    }, 250);

    desktop['popover-glance'] = await measureAnimWindow(page, cdp, 'popover-glance', async () => {
      await page.locator('.glance-trigger').click();
      await page.waitForTimeout(250);
      await page.keyboard.press('Escape');
    }, 200);

    desktop['progress-landing'] = await measureAnimWindow(page, cdp, 'progress-landing', async () => {
      await page.locator('.views .nav-i[data-arg="progress"]').click();
      await page.waitForSelector('.shelf', { state: 'visible', timeout: 15_000 }).catch(() => {});
      await page.locator('.shelf').scrollIntoViewIfNeeded().catch(() => {});
    }, 1000);

    await ctx.close();
  }

  // Desktop dark (tests heavy SVG #sc-rim filter on pup tracking + throw!)
  {
    const { ctx, page, cdp, url } = await openApp(browser, { baseUrl, data: null, width: 1440, height: 900, throttle, notionDelay: 0, dark: true });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#view .bands .row', { state: 'visible', timeout: 60_000 });
    await waitIdle(page, 300);

    desktopDark['pup-pointer-track-dark'] = await measureAnimWindow(page, cdp, 'pup-pointer-track-dark', async () => {
      for (let i = 0; i < 20; i++) {
        await page.mouse.move(400 + i * 35, 250 + (i % 4) * 60);
        await page.waitForTimeout(16);
      }
    }, 250);

    desktopDark['pup-ball-throw-dark'] = await measureAnimWindow(page, cdp, 'pup-ball-throw-dark', async () => {
      await page.locator('#view .play').click();
    }, 900);

    await ctx.close();
  }

  // Phone (390x844, normal)
  {
    const { ctx, page, cdp, url } = await openApp(browser, { baseUrl, data: null, width: 390, height: 844, throttle, notionDelay: 0 });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#view .bands .row', { state: 'visible', timeout: 60_000 });
    await waitIdle(page, 300);

    phone['tray-pill-switch'] = await measureAnimWindow(page, cdp, 'tray-pill-switch', async () => {
      await page.locator('.views .nav-i[data-arg="calendar"]').click();
      await page.waitForTimeout(300);
      await page.locator('.views .nav-i[data-arg="work"]').click();
    }, 350);

    phone['sheet-open-close'] = await measureAnimWindow(page, cdp, 'sheet-open-close', async () => {
      await page.locator('.bands .row .row-t').first().click();
      await page.waitForTimeout(380);
      await page.locator('.scrim').click({ position: { x: 20, y: 20 } });
    }, 320);

    phone['walk-open-swipe'] = await measureAnimWindow(page, cdp, 'walk-open-swipe', async () => {
      await page.locator('[data-do="walkband"]').first().click();
      await page.waitForTimeout(380);
      await page.locator('.pager [data-arg="1"]').click();
    }, 450);

    await ctx.close();
  }

  // Phone (390x844, many)
  {
    const { ctx, page, cdp, url } = await openApp(browser, { baseUrl, data: 'many', width: 390, height: 844, throttle, notionDelay: 0 });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#view .bands .row', { state: 'visible', timeout: 60_000 });
    await waitIdle(page, 300);

    phone['tray-pill-switch-many'] = await measureAnimWindow(page, cdp, 'tray-pill-switch-many', async () => {
      await page.locator('.views .nav-i[data-arg="calendar"]').click();
      await page.waitForTimeout(350);
      await page.locator('.views .nav-i[data-arg="work"]').click();
    }, 350);

    phone['sheet-open-close-many'] = await measureAnimWindow(page, cdp, 'sheet-open-close-many', async () => {
      await page.locator('.bands .row .row-t').first().click();
      await page.waitForTimeout(420);
      await page.locator('.scrim').click({ position: { x: 20, y: 20 } });
    }, 320);

    await ctx.close();
  }

  return { desktop, desktopDark, phone, cssAudit: auditCssAnimations() };
}

export async function runBackground({ runs = 5, throttle = 4 } = {}) {
  const srv = await serveDir();
  const browser = await chromium.launch();
  try {
    const rereads = await measureRereads(browser, srv.url, { runs, throttle });
    const memory = await measureMemory(browser, srv.url);
    const animations = await measureAnimations(browser, srv.url, { throttle });
    return { meta: { runs, throttle }, rereads, memory, animations };
  } finally {
    await browser.close();
    await srv.close();
  }
}

function printReport(res) {
  console.log(`\n=== BACKGROUND RE-READS (${res.meta.throttle}x CPU, median of ${res.meta.runs} runs, 0ms Notion delay) ===`);
  console.log('| Profile | Case | Total | Adopt→Paint | Script | Style | Layout (forced) | Paint | Max task | DOM rebuilt% |');
  console.log('| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const [pid, d] of Object.entries(res.rereads)) {
    for (const [label, r] of [['no-changes', d.noChanges], ['3-changed', d.threeChanged]]) {
      console.log(`| ${pid} | ${label} | ${r.totalMs.median} ms | ${r.adoptToPaintMs.median} ms | ${r.scriptMs.median} | ${r.styleMs.median} | ${r.layoutMs.median} (${r.forcedLayouts.median}) | ${r.paintMs.median} | ${r.longTaskMaxMs.median} | ${r.domRebuiltPct.median}% (+${r.domAdded.median}/-${r.domRemoved.median}) |`);
    }
  }

  console.log('\n=== MEMORY & LEAKS ===');
  console.log('| Profile | Stage | Heap MB | CDP Nodes (live / detached~) | Listeners | Intervals / Timeouts / rAFs |');
  console.log('| --- | --- | ---: | ---: | ---: | ---: |');
  for (const [pid, m] of Object.entries(res.memory)) {
    for (const s of [m.afterOpen, m.after50Switches, m.after20Rereads]) {
      console.log(`| ${pid} | ${s.label} | ${s.heapUsedMB} | ${s.cdpNodes} (${s.liveNodes} / ~${s.detachedApprox}) | ${s.listeners} | ${s.intervals} / ${s.timeouts} / ${s.rafs} |`);
    }
    console.log(`  Deltas (${pid}): +50 switches: heap ${m.deltas.switchesHeapMB >= 0 ? '+' : ''}${m.deltas.switchesHeapMB} MB, nodes ${m.deltas.switchesNodes >= 0 ? '+' : ''}${m.deltas.switchesNodes}, listeners ${m.deltas.switchesListeners >= 0 ? '+' : ''}${m.deltas.switchesListeners} | +20 re-reads: heap ${m.deltas.rereadsHeapMB >= 0 ? '+' : ''}${m.deltas.rereadsHeapMB} MB, nodes ${m.deltas.rereadsNodes >= 0 ? '+' : ''}${m.deltas.rereadsNodes}, listeners ${m.deltas.rereadsListeners >= 0 ? '+' : ''}${m.deltas.rereadsListeners}`);
  }

  console.log(`\n=== ANIMATIONS (${res.meta.throttle}x CPU) ===`);
  console.log('| Group | Animation | Frames | Dropped (>20ms) | Severe (>34ms) | Worst ms | Eff FPS | Script / Style / Layout / Paint |');
  console.log('| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const [grp, map] of [['desktop', res.animations.desktop], ['desktop-dark', res.animations.desktopDark], ['phone', res.animations.phone]]) {
    for (const [k, a] of Object.entries(map)) {
      console.log(`| ${grp} | ${k} | ${a.frames} | ${a.dropped} | ${a.severe} | ${a.worstMs} | ${a.fps} | ${a.scriptMs} / ${a.styleMs} / ${a.layoutMs} / ${a.paintMs} |`);
    }
  }
  console.log(`CSS transition audit: ${res.animations.cssAudit.layoutAnimated.length} layout-animated, ${res.animations.cssAudit.paintAnimated.length} paint-animated, ${res.animations.cssAudit.compositorOnly.length} compositor-only, ${res.animations.cssAudit.keyframesLayout?.length || 0} layout-@keyframes.`);
  for (const x of res.animations.cssAudit.layoutAnimated) {
    console.log(`  LAYOUT-ANIMATED: ${x.file}:${x.line} (${x.prop}): ${x.rule}`);
  }
  for (const x of res.animations.cssAudit.keyframesLayout || []) {
    console.log(`  LAYOUT-KEYFRAME: ${x.file}:${x.line} (@keyframes ${x.name}): ${x.props.join(', ')}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const runs = argNum('runs', 5);
  const throttle = argNum('throttle', 4);
  const out = argStr('out');
  const res = await runBackground({ runs, throttle });
  printReport(res);
  if (out) {
    writeFileSync(out, JSON.stringify(res, null, 2));
    console.log(`\nWrote ${out}`);
  }
}
