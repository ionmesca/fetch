// LIB. Shared Playwright + CDP performance measurement primitives for checks/perf/*.mjs.
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';

export const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '../..');
export const DIST_SPLIT = join(ROOT, 'dist/fetch-stand-in');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

/** Serve a built directory over loopback HTTP so resource timing, headers, and caching behave like a host. */
export async function serveDir(dir = DIST_SPLIT) {
  const server = createServer((req, res) => {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
    const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const file = resolve(dir, rel);
    if (!file.startsWith(dir)) { res.writeHead(403).end(); return; }
    try {
      if (!statSync(file).isFile()) { res.writeHead(404).end(); return; }
      const body = readFileSync(file);
      res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}/index.html`,
    close: () => new Promise((r) => server.close(r)),
  };
}

/** Deterministic weekday morning clock (Fri 4 Dec 2026 09:40 CET, matching checks/look.mjs) without overriding timers or rAF. */
export const FIXED_EPOCH_MS = Date.parse('2026-12-04T09:40:00+01:00');

export function dateOffsetInitScript(targetEpochMs = FIXED_EPOCH_MS) {
  return `(() => {
    const RealDate = Date;
    const offset = ${targetEpochMs} - RealDate.now();
    class ShiftedDate extends RealDate {
      constructor(...args) {
        if (args.length === 0) super(RealDate.now() + offset);
        else super(...args);
      }
      static now() { return RealDate.now() + offset; }
    }
    ShiftedDate.UTC = RealDate.UTC;
    ShiftedDate.parse = RealDate.parse;
    window.Date = ShiftedDate;
  })();`;
}

/** In-page observers for paint, long tasks, CLS, event timing, and DOM mutation counting. */
export const PERF_OBSERVER_SCRIPT = `(() => {
  const perf = window.__perf = {
    paints: {},
    longTasks: [],
    cls: 0,
    clsEntries: [],
    events: [],
    adopts: 0,
    stubStorageMs: 0,
    dom: { added: 0, removed: 0, attrs: 0, active: false },
    timers: { intervals: new Set(), timeouts: new Set(), rafs: new Set() },
  };
  // Measure stand-in sessionStorage cache serialization time separately from real app code
  const origSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (typeof k === 'string' && k.startsWith('today-stub-cache')) {
      const t0 = performance.now();
      const r = origSetItem.call(this, k, v);
      perf.stubStorageMs += performance.now() - t0;
      return r;
    }
    return origSetItem.call(this, k, v);
  };
  // Track live timers & rAFs for leak detection
  const origSetInt = window.setInterval.bind(window), origClrInt = window.clearInterval.bind(window);
  window.setInterval = (...a) => { const id = origSetInt(...a); perf.timers.intervals.add(id); return id; };
  window.clearInterval = (id) => { perf.timers.intervals.delete(id); return origClrInt(id); };
  const origSetTo = window.setTimeout.bind(window), origClrTo = window.clearTimeout.bind(window);
  window.setTimeout = (fn, ms, ...rest) => {
    let id;
    id = origSetTo((...args) => { perf.timers.timeouts.delete(id); return typeof fn === 'function' ? fn(...args) : undefined; }, ms, ...rest);
    perf.timers.timeouts.add(id);
    return id;
  };
  window.clearTimeout = (id) => { perf.timers.timeouts.delete(id); return origClrTo(id); };
  const origRaf = window.requestAnimationFrame.bind(window), origCancelRaf = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = (fn) => {
    let id;
    id = origRaf((ts) => { perf.timers.rafs.delete(id); return fn(ts); });
    perf.timers.rafs.add(id);
    return id;
  };
  window.cancelAnimationFrame = (id) => { perf.timers.rafs.delete(id); return origCancelRaf(id); };

  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) perf.paints[e.name] = e.startTime;
    }).observe({ type: 'paint', buffered: true });
  } catch {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) perf.longTasks.push({ start: e.startTime, dur: e.duration });
    }).observe({ type: 'longtask', buffered: true });
  } catch {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (!e.hadRecentInput) {
          perf.cls += e.value;
          perf.clsEntries.push({ start: e.startTime, value: e.value });
        }
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (['click', 'keydown', 'pointerdown', 'pointerup', 'input'].includes(e.name)) {
          perf.events.push({ name: e.name, start: e.startTime, dur: e.duration, processingStart: e.processingStart, processingEnd: e.processingEnd });
        }
      }
    }).observe({ type: 'event', durationThreshold: 0, buffered: true });
  } catch {}

  window.addEventListener('fetch:adopted', () => { perf.adopts++; });

  function subtreeCount(node) {
    if (!node) return 0;
    if (node.nodeType !== 1) return 1;
    return 1 + node.querySelectorAll('*').length;
  }
  let mo = null;
  perf.startDomCount = () => {
    perf.dom = { added: 0, removed: 0, attrs: 0, viewBefore: document.getElementById('view')?.querySelectorAll('*').length || 0, navBefore: document.getElementById('nav')?.querySelectorAll('*').length || 0 };
    if (mo) mo.disconnect();
    mo = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'childList') {
          for (const n of m.addedNodes) perf.dom.added += subtreeCount(n);
          for (const n of m.removedNodes) perf.dom.removed += subtreeCount(n);
        } else if (m.type === 'attributes') perf.dom.attrs++;
      }
    });
    const app = document.querySelector('.app') || document.body;
    mo.observe(app, { childList: true, subtree: true, attributes: true });
    const cmdk = document.getElementById('cmdk');
    if (cmdk) mo.observe(cmdk, { childList: true, subtree: true, attributes: true });
    const planner = document.querySelector('dialog.planner');
    if (planner) mo.observe(planner, { childList: true, subtree: true, attributes: true });
  };
  perf.stopDomCount = () => {
    if (mo) { mo.disconnect(); mo = null; }
    perf.dom.viewAfter = document.getElementById('view')?.querySelectorAll('*').length || 0;
    perf.dom.navAfter = document.getElementById('nav')?.querySelectorAll('*').length || 0;
    return perf.dom;
  };
  perf.waitNextPaint = () => new Promise((resolve) => {
    origRaf(() => {
      const ch = new MessageChannel();
      ch.port1.onmessage = () => resolve(performance.now());
      ch.port2.postMessage(null);
    });
  });
})();`;

/** Start CDP tracing on a session. */
export async function startTrace(cdp, categories = [
  'devtools.timeline',
  'v8',
  'v8.execute',
  'disabled-by-default-devtools.timeline',
  'disabled-by-default-devtools.timeline.frame',
  'blink.user_timing',
  'toplevel',
]) {
  const chunks = [];
  const onData = ({ value }) => { if (value?.length) chunks.push(...value); };
  cdp.on('Tracing.dataCollected', onData);
  await cdp.send('Tracing.start', {
    traceConfig: { recordMode: 'recordAsMuchAsPossible', includedCategories: categories },
    transferMode: 'ReportEvents',
  });
  return async function stopTrace() {
    const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
    await cdp.send('Tracing.end');
    await done;
    cdp.off('Tracing.dataCollected', onData);
    return chunks;
  };
}

/** Merge overlapping [start, end] intervals and return total duration in microseconds. */
function unionDurationUs(intervals) {
  if (!intervals.length) return 0;
  intervals.sort((a, b) => a[0] - b[0]);
  let total = 0, [s, e] = intervals[0];
  for (let i = 1; i < intervals.length; i++) {
    const [ns, ne] = intervals[i];
    if (ns <= e) { if (ne > e) e = ne; }
    else { total += e - s; s = ns; e = ne; }
  }
  return total + (e - s);
}

/** Parse Renderer main-thread trace events into a clean performance breakdown (all times in ms). */
export function parseTrace(events) {
  // Find CrRendererMain thread (prefer the one with the most timeline events)
  const mainThreads = new Map();
  for (const e of events) {
    if (e.ph === 'M' && e.name === 'thread_name' && e.args?.name === 'CrRendererMain') {
      mainThreads.set(`${e.pid}:${e.tid}`, 0);
    }
  }
  for (const e of events) {
    const key = `${e.pid}:${e.tid}`;
    if (mainThreads.has(key)) mainThreads.set(key, mainThreads.get(key) + 1);
  }
  let targetKey = null, bestCount = -1;
  for (const [k, c] of mainThreads) if (c > bestCount) { bestCount = c; targetKey = k; }

  const main = targetKey ? events.filter((e) => `${e.pid}:${e.tid}` === targetKey) : events;

  // Pair B/E events and collect X (complete) events
  const complete = [];
  const stacks = new Map();
  for (const e of main) {
    if (e.ph === 'X' && typeof e.dur === 'number') {
      complete.push(e);
    } else if (e.ph === 'B') {
      const k = e.name;
      if (!stacks.has(k)) stacks.set(k, []);
      stacks.get(k).push(e);
    } else if (e.ph === 'E') {
      const st = stacks.get(e.name);
      if (st?.length) {
        const b = st.pop();
        complete.push({ ...b, ph: 'X', dur: Math.max(0, e.ts - b.ts), endArgs: e.args });
      }
    }
  }

  const byCat = {
    compile: [],
    script: [],
    parseCss: [],
    style: [],
    layout: [],
    paint: [],
    composite: [],
    gc: [],
  };
  const compileByUrl = {};
  const evalByUrl = {};
  const parseCssByUrl = {};
  let styleElements = 0;
  let styleCount = 0;
  let layoutCount = 0;
  let forcedLayouts = 0;
  const forcedLayoutStacks = [];
  const longTasks = [];
  const frames = [];

  const SCRIPT_NAMES = new Set(['EvaluateScript', 'FunctionCall', 'EventDispatch', 'TimerFire', 'FireAnimationFrame', 'v8.callFunction', 'RunMicrotasks', 'XHRReadyStateChange']);
  const COMPILE_NAMES = new Set(['v8.compile', 'v8.compileModule', 'V8.Compile', 'V8.CompileCode', 'V8.CompileScript', 'V8.ParseProgram', 'V8.ParseFunction', 'V8.PreParse', 'V8.CompileIgnition']);
  const STYLE_NAMES = new Set(['UpdateLayoutTree', 'RecalculateStyle']);
  const PAINT_NAMES = new Set(['PrePaint', 'Paint', 'PaintImage', 'Layerize', 'UpdateLayerTree', 'RecordPaint']);
  const COMP_NAMES = new Set(['CompositeLayers', 'Commit']);
  const GC_NAMES = new Set(['MinorGC', 'MajorGC', 'V8.GCScavenger', 'V8.GCMarkCompactor']);

  // Collect JS execution ranges and EvaluateScript ranges for URL attribution
  const jsRanges = [];
  const evalRanges = [];
  for (const e of complete) {
    if (SCRIPT_NAMES.has(e.name) && e.dur > 0) jsRanges.push([e.ts, e.ts + e.dur]);
    if (e.name === 'EvaluateScript' && e.dur > 0) {
      evalRanges.push({ s: e.ts, e: e.ts + e.dur, url: e.args?.data?.url || '(inline)', spans: [] });
    }
  }
  const insideJs = (ts) => jsRanges.some(([s, end]) => ts >= s && ts <= end);

  for (const e of complete) {
    const span = [e.ts, e.ts + e.dur];
    if (COMPILE_NAMES.has(e.name)) {
      byCat.compile.push(span);
      const url = e.args?.data?.url || e.args?.fileName;
      if (url) {
        let holder = evalRanges.find((r) => r.url === url);
        if (!holder) { holder = { s: -1, e: -1, url, spans: [] }; evalRanges.push(holder); }
        holder.spans.push(span);
      } else {
        const host = evalRanges.find((r) => e.ts >= r.s && e.ts <= r.e);
        if (host) host.spans.push(span);
      }
    } else if (e.name === 'ParseAuthorStyleSheet') {
      byCat.parseCss.push(span);
      const url = e.args?.data?.styleSheetUrl || '(inline)';
      parseCssByUrl[url] = (parseCssByUrl[url] || 0) + e.dur / 1000;
    } else if (STYLE_NAMES.has(e.name)) {
      byCat.style.push(span);
      styleCount++;
      styleElements += e.args?.elementCount || e.endArgs?.elementCount || 0;
    } else if (e.name === 'Layout') {
      byCat.layout.push(span);
      layoutCount++;
      const stack = e.args?.beginData?.stackTrace;
      if (stack?.length || insideJs(e.ts)) {
        forcedLayouts++;
        if (stack?.length && forcedLayoutStacks.length < 15) {
          forcedLayoutStacks.push({
            durMs: +(e.dur / 1000).toFixed(2),
            fn: stack[0]?.functionName || '(anon)',
            line: stack[0]?.lineNumber,
            col: stack[0]?.columnNumber,
          });
        }
      }
    } else if (PAINT_NAMES.has(e.name)) {
      byCat.paint.push(span);
    } else if (COMP_NAMES.has(e.name)) {
      byCat.composite.push(span);
    } else if (GC_NAMES.has(e.name)) {
      byCat.gc.push(span);
    } else if (SCRIPT_NAMES.has(e.name)) {
      byCat.script.push(span);
      if (e.name === 'EvaluateScript') {
        const url = e.args?.data?.url || '(inline)';
        evalByUrl[url] = (evalByUrl[url] || 0) + e.dur / 1000;
      }
    }

    if ((e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask') && e.dur >= 50_000) {
      longTasks.push(e.dur / 1000);
    }
    if (e.name === 'BeginMainFrame') {
      frames.push(e.ts / 1000);
    }
  }

  const bgCompileByUrl = {};
  for (const e of events) {
    if (e.name === 'v8.parseOnBackground' && e.ph === 'X' && typeof e.dur === 'number') {
      const url = e.args?.data?.url;
      if (url) bgCompileByUrl[url] = +((bgCompileByUrl[url] || 0) + e.dur / 1000).toFixed(2);
    }
  }
  for (const r of evalRanges) {
    if (r.spans.length) compileByUrl[r.url] = +((compileByUrl[r.url] || 0) + unionDurationUs(r.spans) / 1000).toFixed(2);
  }
  for (const [url, ms] of Object.entries(bgCompileByUrl)) {
    compileByUrl[url] = +((compileByUrl[url] || 0) + ms).toFixed(2);
  }
  // Subtract nested style/layout/paint/gc from script union to avoid double-counting forced reflows as script
  const nonScriptMs = (unionDurationUs(byCat.style) + unionDurationUs(byCat.layout) + unionDurationUs(byCat.paint) + unionDurationUs(byCat.composite)) / 1000;
  const rawScriptMs = unionDurationUs(byCat.script) / 1000;
  // Compute overlap between script and (style + layout) accurately
  const renderingAll = [...byCat.style, ...byCat.layout, ...byCat.paint, ...byCat.composite];
  const combinedScriptRender = unionDurationUs([...byCat.script, ...renderingAll]) / 1000;
  const pureScriptMs = Math.max(0, combinedScriptRender - (unionDurationUs(renderingAll) / 1000));

  return {
    compileMs: +(unionDurationUs(byCat.compile) / 1000).toFixed(2),
    scriptMs: +pureScriptMs.toFixed(2),
    rawScriptMs: +rawScriptMs.toFixed(2),
    parseCssMs: +(unionDurationUs(byCat.parseCss) / 1000).toFixed(2),
    styleMs: +(unionDurationUs(byCat.style) / 1000).toFixed(2),
    layoutMs: +(unionDurationUs(byCat.layout) / 1000).toFixed(2),
    paintMs: +((unionDurationUs(byCat.paint) + unionDurationUs(byCat.composite)) / 1000).toFixed(2),
    gcMs: +(unionDurationUs(byCat.gc) / 1000).toFixed(2),
    styleCount,
    styleElements,
    layoutCount,
    forcedLayouts,
    forcedLayoutStacks,
    compileByUrl,
    evalByUrl,
    parseCssByUrl,
    longTaskCount: longTasks.length,
    longTaskMaxMs: longTasks.length ? +Math.max(...longTasks).toFixed(1) : 0,
    tbtMs: +longTasks.reduce((a, d) => a + Math.max(0, d - 50), 0).toFixed(1),
    frameCount: frames.length,
    _nonScriptMs: +nonScriptMs.toFixed(2),
  };
}

export function stats(nums) {
  const clean = nums.filter((n) => typeof n === 'number' && Number.isFinite(n)).sort((a, b) => a - b);
  if (!clean.length) return { median: 0, min: 0, max: 0, mean: 0, n: 0 };
  const mid = Math.floor(clean.length / 2);
  const median = clean.length % 2 ? clean[mid] : (clean[mid - 1] + clean[mid]) / 2;
  const mean = clean.reduce((a, b) => a + b, 0) / clean.length;
  return {
    median: +median.toFixed(1),
    min: +clean[0].toFixed(1),
    max: +clean[clean.length - 1].toFixed(1),
    mean: +mean.toFixed(1),
    n: clean.length,
  };
}

export async function openApp(browser, { baseUrl, data = null, width = 1440, height = 900, throttle = 4, notionDelay = null, dark = false, keepSession = false } = {}) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    colorScheme: dark ? 'dark' : 'light',
    timezoneId: 'Europe/Berlin',
    locale: 'en-GB',
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.addInitScript(dateOffsetInitScript());
  await page.addInitScript(PERF_OBSERVER_SCRIPT);
  if (notionDelay !== null) {
    await page.addInitScript((d) => {
      window.__notionDelay = { 'query-data-sources': d, fetch: d, 'notion-update-page': d, 'notion-create-pages': d };
      window.__dbGetDelay = 0;
    }, notionDelay);
  }
  if (!keepSession) {
    await page.addInitScript(() => { try { sessionStorage.clear(); localStorage.clear(); } catch {} });
  }

  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });

  const url = data ? `${baseUrl}?data=${encodeURIComponent(data)}` : baseUrl;
  return { ctx, page, cdp, url, errors };
}

export function argNum(name, fallback) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? Number(hit.slice(name.length + 3)) : fallback;
}

export function argStr(name, fallback = null) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}
