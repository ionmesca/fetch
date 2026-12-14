// INTERACTIONS. Measures every repeated user interaction on desktop (1440x900) and phone (390x844),
// for normal and ?data=many records, at 4x CPU throttling (median & worst of N runs).
//   node checks/perf/interactions.mjs [--runs=5] [--throttle=4] [--out=<path.json>] [--trace-dir=<dir>]
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { argNum, argStr, openApp, parseTrace, serveDir, startTrace, stats } from './lib.mjs';

const PROFILES = [
  { id: 'desktop-normal', width: 1440, height: 900, data: null, phone: false },
  { id: 'desktop-many', width: 1440, height: 900, data: 'many', phone: false },
  { id: 'phone-normal', width: 390, height: 844, data: null, phone: true },
  { id: 'phone-many', width: 390, height: 844, data: 'many', phone: true },
];

const INPUT_TRACKER_SCRIPT = `(() => {
  window.__perfInput = { ts: 0, type: '' };
  for (const ev of ['click', 'keydown', 'input', 'drop', 'pointerup']) {
    window.addEventListener(ev, (e) => {
      window.__perfInput = { ts: performance.now(), eventTs: e.timeStamp, type: ev };
    }, true);
  }
})();`;

async function waitSettled(page, ms = 120) {
  await page.evaluate(async (d) => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    if (d > 0) await new Promise((r) => setTimeout(r, d));
  }, ms);
}

/** Measure a single discrete interaction: input-to-next-paint, CDP split, forced layouts, DOM rebuilt. */
async function measureAction(page, cdp, name, actionFn, { saveTracePath = null, waitTick = false } = {}) {
  await page.evaluate(() => {
    window.__perf.events.length = 0;
    window.__perfInput = { ts: 0, type: '' };
    window.__perf.startDomCount();
  });

  const stopTrace = await startTrace(cdp);
  const tFallback = await page.evaluate(() => performance.now());
  await actionFn();

  const res = await page.evaluate(async ({ tFallback, waitTick }) => {
    if (waitTick) await new Promise((r) => setTimeout(r, 0));
    const paintDone = await window.__perf.waitNextPaint();
    // Wait one extra rAF so EventTiming entries flush
    await new Promise((r) => requestAnimationFrame(r));
    const dom = window.__perf.stopDomCount();
    const t0 = window.__perfInput.ts || tFallback;
    const nextPaintMs = Math.max(0, paintDone - t0);
    const evDurs = window.__perf.events.map((e) => e.dur);
    const eventTimingMs = evDurs.length ? Math.max(...evDurs) : null;
    const baseNodes = Math.max(1, dom.viewBefore || dom.viewAfter || 1);
    const rebuiltPct = Math.round((Math.max(dom.added, dom.removed) / baseNodes) * 100);
    return {
      nextPaintMs: +nextPaintMs.toFixed(1),
      eventTimingMs: eventTimingMs != null ? +eventTimingMs.toFixed(1) : null,
      domAdded: dom.added,
      domRemoved: dom.removed,
      domViewBefore: dom.viewBefore,
      domViewAfter: dom.viewAfter,
      domRebuiltPct: rebuiltPct,
    };
  }, { tFallback, waitTick });

  const traceEvents = await stopTrace();
  if (saveTracePath) writeFileSync(saveTracePath, JSON.stringify(traceEvents));
  const trace = parseTrace(traceEvents);

  return {
    name,
    nextPaintMs: res.nextPaintMs,
    eventTimingMs: res.eventTimingMs,
    scriptMs: trace.scriptMs,
    styleMs: trace.styleMs,
    layoutMs: trace.layoutMs,
    paintMs: trace.paintMs,
    gcMs: trace.gcMs,
    forcedLayouts: trace.forcedLayouts,
    styleElements: trace.styleElements,
    domAdded: res.domAdded,
    domRemoved: res.domRemoved,
    domViewBefore: res.domViewBefore,
    domViewAfter: res.domViewAfter,
    domRebuiltPct: res.domRebuiltPct,
  };
}

/** Measure continuous frame performance (scrolling or hovering sweeps). */
async function measureContinuous(page, cdp, name, driveFn, { saveTracePath = null } = {}) {
  await page.evaluate(() => {
    window.__perf.startDomCount();
    window.__frameTimes = [];
    window.__frameRun = true;
    let prev = performance.now();
    const tick = (now) => {
      window.__frameTimes.push(now - prev);
      prev = now;
      if (window.__frameRun) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  const stopTrace = await startTrace(cdp);
  await driveFn();
  await waitSettled(page, 60);

  const frameData = await page.evaluate(() => {
    window.__frameRun = false;
    const dom = window.__perf.stopDomCount();
    const fs = window.__frameTimes.slice(1); // drop initial startup delta
    const dropped = fs.filter((d) => d > 20).length; // missed 60fps budget (16.7ms + slack)
    const severe = fs.filter((d) => d > 50).length;
    const worst = fs.length ? Math.max(...fs) : 0;
    const avg = fs.length ? fs.reduce((a, b) => a + b, 0) / fs.length : 0;
    return {
      frames: fs.length,
      dropped,
      severe,
      nextPaintMs: +avg.toFixed(1),
      worstFrameMs: +worst.toFixed(1),
      domAdded: dom.added,
      domRemoved: dom.removed,
      domViewBefore: dom.viewBefore,
      domViewAfter: dom.viewAfter,
      domRebuiltPct: Math.round((Math.max(dom.added, dom.removed) / Math.max(1, dom.viewBefore || 1)) * 100),
    };
  });

  const traceEvents = await stopTrace();
  if (saveTracePath) writeFileSync(saveTracePath, JSON.stringify(traceEvents));
  const trace = parseTrace(traceEvents);

  return {
    name,
    nextPaintMs: frameData.nextPaintMs,
    worstFrameMs: frameData.worstFrameMs,
    frames: frameData.frames,
    dropped: frameData.dropped,
    severe: frameData.severe,
    scriptMs: trace.scriptMs,
    styleMs: trace.styleMs,
    layoutMs: trace.layoutMs,
    paintMs: trace.paintMs,
    gcMs: trace.gcMs,
    forcedLayouts: trace.forcedLayouts,
    styleElements: trace.styleElements,
    domAdded: frameData.domAdded,
    domRemoved: frameData.domRemoved,
    domViewBefore: frameData.domViewBefore,
    domViewAfter: frameData.domViewAfter,
    domRebuiltPct: frameData.domRebuiltPct,
  };
}

async function runSuiteOnce(browser, baseUrl, profile, { throttle, traceDir }) {
  const { ctx, page, cdp, url, errors } = await openApp(browser, {
    baseUrl,
    data: profile.data,
    width: profile.width,
    height: profile.height,
    throttle,
    notionDelay: 0,
  });
  await page.addInitScript(INPUT_TRACKER_SCRIPT);

  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#today-data', { state: 'attached', timeout: 60_000 });
  await page.waitForSelector('#view .bands .row', { state: 'visible', timeout: 60_000 });
  await waitSettled(page, 250);

  const phone = profile.phone;
  const out = {};
  const traceFor = (k) => (traceDir ? join(traceDir, `trace-${profile.id}-${k}.json`) : null);
  const rec = async (key, fn, opts = {}) => {
    const { settleAfterMs = 80, ...mOpts } = opts;
    out[key] = await measureAction(page, cdp, key, fn, mOpts);
    await waitSettled(page, settleAfterMs);
  };
  const recCont = async (key, fn, opts) => {
    out[key] = await measureContinuous(page, cdp, key, fn, opts);
    await waitSettled(page, 80);
  };

  // --- 1. Grouping pills ---
  await rec('pill-area', () => page.locator('.pills button[data-arg="area"]').click(), { saveTracePath: traceFor('pill-area') });
  await rec('pill-person', () => page.locator('.pills button[data-arg="person"]').click());
  await rec('pill-priority', () => page.locator('.pills button[data-arg="priority"]').click());
  await rec('pill-focus', () => page.locator('.pills button[data-arg="focus"]').click());

  // --- 2. Fold / unfold group ---
  await rec('fold-close', () => page.locator('.bands > .band .bh-fold[aria-expanded="true"]').first().click(), { saveTracePath: traceFor('fold-close') });
  await rec('fold-open', () => page.locator('.bands > .band .bh-fold[aria-expanded="false"]').first().click());

  // --- 3. Fetched filter on and off ---
  if (await page.locator('.work-head [data-do="fetched"]').count()) {
    await rec('fetched-on', () => page.locator('.work-head [data-do="fetched"]').click());
    await rec('fetched-off', () => page.locator('.work-head [data-do="fetched"]').click());
  }

  // --- 4. Open and close a to-do (desktop panel / phone sheet) ---
  await rec(phone ? 'sheet-open' : 'todo-open', () => page.locator('.bands .row .row-t').first().click(), { saveTracePath: traceFor(phone ? 'sheet-open' : 'todo-open') });
  if (phone) await waitSettled(page, 350); // let sheet slide animation complete
  // --- 5. Plan sheet (open, pick day, pick length, close) ---
  if (await page.locator('#card [data-do="plan"]').count()) {
    await rec('plan-open', () => page.locator('#card [data-do="plan"]').click());
    await rec('plan-day', () => page.locator('.planner [name="day"]').nth(2).click({ force: true }));
    await rec('plan-length', () => page.locator('.planner [name="length"]').nth(1).click({ force: true }));
    await rec('plan-confirm', () => page.locator('.planner [data-confirm]').click());
    // Undo the plan to leave clean state
    if (await page.locator('ui-toast button', { hasText: 'Undo' }).count()) {
      await page.locator('ui-toast button', { hasText: 'Undo' }).first().click();
      await waitSettled(page, 150);
    }
  }
  // --- 6. Snooze from opened to-do ---
  if (await page.locator('#card [data-snooze-for]').count()) {
    await rec('snooze-open', () => page.locator('#card [data-snooze-for]').click());
    await rec('snooze-pick', () => page.locator('.snz-pick').first().click());
    if (phone) await waitSettled(page, 300);
    // Undo snooze
    if (await page.locator('ui-toast button', { hasText: 'Undo' }).count()) {
      await page.locator('ui-toast button', { hasText: 'Undo' }).first().click();
      await waitSettled(page, 150);
    }
  }
  // Ensure card is open before testing close
  if (!(await page.locator('#card').count())) {
    await page.locator('.bands .row .row-t').first().click();
    await waitSettled(page, phone ? 350 : 100);
  }
  if (phone) {
    await rec('sheet-close', () => page.locator('.scrim').click({ position: { x: 20, y: 20 } }), { settleAfterMs: 320 });
  } else {
    await rec('todo-close', () => page.keyboard.press('Escape'));
  }

  // --- 7. Mark done and Undo ---
  await rec('mark-done', () => page.locator('.bands .row button.st').first().click(), { saveTracePath: traceFor('mark-done') });
  await rec('undo', () => page.locator('ui-toast button', { hasText: 'Undo' }).first().click());

  // --- 8. Scroll Work end to end ---
  await recCont('scroll-work', async () => {
    const box = await page.locator('.bands').boundingBox();
    if (!box) return;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const total = await page.evaluate(() => { const el = document.querySelector('.bands'); return el ? el.scrollHeight - el.clientHeight : 0; });
    const steps = 16;
    const delta = Math.max(80, Math.ceil(total / steps));
    for (let i = 0; i < steps; i++) {
      await page.mouse.wheel(0, delta);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
    }
    // scroll back to top
    await page.evaluate(() => { const el = document.querySelector('.bands'); if (el) el.scrollTop = 0; });
  }, { saveTracePath: traceFor('scroll-work') });

  // --- 9. Hover along rows (desktop only) ---
  if (!phone) {
    await recCont('hover-rows', async () => {
      const rows = page.locator('.bands .row');
      const count = Math.min(15, await rows.count());
      for (let i = 0; i < count; i++) {
        const b = await rows.nth(i).boundingBox();
        if (b) await page.mouse.move(b.x + b.width * 0.4, b.y + b.height / 2, { steps: 3 });
      }
      await page.mouse.move(700, 500);
    }, { saveTracePath: traceFor('hover-rows') });
  }

  // --- 10. Go through (walk): start, next, leave ---
  const walkBtn = page.locator('[data-do="walkband"]').first();
  if (await walkBtn.count()) {
    await rec('walk-start', () => walkBtn.click(), { settleAfterMs: phone ? 350 : 80 });
    if (phone) {
      await rec('walk-next', () => page.locator('.pager [data-arg="1"]').click(), { settleAfterMs: 300 });
      await rec('walk-leave', () => page.locator('.walk-head .back').click());
    } else {
      await rec('walk-next', () => page.locator('.walkbar [data-do="step"][data-arg="1"]').click());
      await rec('walk-leave', () => page.locator('.hello.chunk .back').click());
    }
  }

  // --- 11. Command bar: open, type 3 letters, arrow down 10 times, Enter ---
  await rec('cmdk-open', () => (phone ? page.locator('.tray-search').click() : page.keyboard.press('Meta+k')));
  await rec('cmdk-type-1', () => page.keyboard.type('r'), { saveTracePath: traceFor('cmdk-type-1') });
  await rec('cmdk-type-2', () => page.keyboard.type('e'));
  await rec('cmdk-type-3', () => page.keyboard.type('v'));
  // ArrowDown 10 times, capture median and worst
  const arrowRuns = [];
  for (let i = 0; i < 10; i++) {
    arrowRuns.push(await measureAction(page, cdp, `cmdk-down-${i}`, () => page.keyboard.press('ArrowDown')));
  }
  out['cmdk-arrow10'] = {
    name: 'cmdk-arrow10',
    nextPaintMs: stats(arrowRuns.map((x) => x.nextPaintMs)).median,
    worstStepMs: stats(arrowRuns.map((x) => x.nextPaintMs)).max,
    scriptMs: stats(arrowRuns.map((x) => x.scriptMs)).median,
    styleMs: stats(arrowRuns.map((x) => x.styleMs)).median,
    layoutMs: stats(arrowRuns.map((x) => x.layoutMs)).median,
    paintMs: stats(arrowRuns.map((x) => x.paintMs)).median,
    forcedLayouts: stats(arrowRuns.map((x) => x.forcedLayouts)).median,
    domAdded: stats(arrowRuns.map((x) => x.domAdded)).median,
    domRemoved: stats(arrowRuns.map((x) => x.domRemoved)).median,
    domRebuiltPct: 0,
  };
  await rec('cmdk-enter', () => page.keyboard.press('Enter'), { waitTick: true, settleAfterMs: phone ? 350 : 80 });
  // Close opened card if any
  if (await page.locator('#card').count()) {
    if (phone) { await page.locator('.scrim').click({ position: { x: 20, y: 20 } }); await waitSettled(page, 300); }
    else { await page.keyboard.press('Escape'); await waitSettled(page, 100); }
  }

  // --- 12. Switch views (and phone tray tabs) ---
  const viewKey = (to) => (phone ? `tray-to-${to}` : `view-to-${to}`);
  await rec(viewKey('calendar'), () => page.locator('.views .nav-i[data-arg="calendar"]').click(), { saveTracePath: traceFor(viewKey('calendar')) });

  // --- 13. Drag a to-do to a day in Plan ahead (desktop only) ---
  if (!phone && (await page.locator('.pool .poolrow').count()) > 0) {
    await rec('cal-drag', () => page.locator('.pool .poolrow').first().dragTo(page.locator('.col').nth(2), { targetPosition: { x: 40, y: 200 } }), { saveTracePath: traceFor('cal-drag') });
    if (await page.locator('ui-toast button', { hasText: 'Undo' }).count()) {
      await page.locator('ui-toast button', { hasText: 'Undo' }).first().click();
      await waitSettled(page, 150);
    }
  }

  // --- 14. Switch to Track progress (first visit with animations, then steady-state) ---
  await rec(`${viewKey('progress')}-first`, () => page.locator('.views .nav-i[data-arg="progress"]').click(), { saveTracePath: traceFor(`${viewKey('progress')}-first`) });
  await waitSettled(page, 400);

  // --- 15. Change range in Track progress ---
  const pickRange = async (r) => {
    await page.locator('[data-menu="ranges"]').click();
    await page.locator(`[data-options="ranges"] [data-do="range"][data-arg="${r}"]`).click();
  };
  await rec('progress-range-14', () => pickRange('14'), { saveTracePath: traceFor('progress-range-14') });
  await rec('progress-range-weeks', () => pickRange('weeks'));
  await rec('progress-range-7', () => pickRange('7'));

  // --- 15b. Open a Track progress detail card on press ---
  if (await page.locator('.prog [data-card]').count()) {
    await rec('progress-card-press', () => page.locator('.prog [data-card]').first().click(), { saveTracePath: traceFor('progress-card-press') });
    if (await page.locator('#pcard [data-do="prcard"]').count()) {
      await page.locator('#pcard [data-do="prcard"]').click();
      await waitSettled(page, 80);
    }
  }

  // --- 16. Scroll Track progress end to end ---
  await recCont('scroll-progress', async () => {
    const box = await page.locator('.report>.prog').boundingBox();
    if (!box) return;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const total = await page.evaluate(() => { const el = document.querySelector('.report>.prog'); return el ? el.scrollHeight - el.clientHeight : 0; });
    const steps = 16;
    const delta = Math.max(80, Math.ceil(total / steps));
    for (let i = 0; i < steps; i++) {
      await page.mouse.wheel(0, delta);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
    }
    await page.evaluate(() => { const el = document.querySelector('.report>.prog'); if (el) el.scrollTop = 0; });
  }, { saveTracePath: traceFor('scroll-progress') });

  // --- 17. Hover along chart marks in Track progress (desktop only) ---
  if (!phone) {
    await recCont('hover-charts', async () => {
      for (const sel of ['.rack .pk-art', '.shelf .stk', '.times .time', '.wing .wg-row', '.stacks button.pt']) {
        const loc = page.locator(sel);
        const cnt = Math.min(5, await loc.count());
        for (let i = 0; i < cnt; i++) {
          try {
            await loc.nth(i).scrollIntoViewIfNeeded({ timeout: 1000 });
            const b = await loc.nth(i).boundingBox();
            if (b) await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 2 });
          } catch {}
        }
      }
      await page.mouse.move(10, 10);
    }, { saveTracePath: traceFor('hover-charts') });
  }

  // --- 18. Return to Work & revisit Progress (steady state) ---
  await rec(viewKey('work'), () => page.locator('.views .nav-i[data-arg="work"]').click(), { saveTracePath: traceFor(viewKey('work')) });
  await rec(viewKey('progress'), () => page.locator('.views .nav-i[data-arg="progress"]').click());
  await rec(`${viewKey('work')}-2`, () => page.locator('.views .nav-i[data-arg="work"]').click());

  await ctx.close();
  return { interactions: out, errors };
}

function aggregateRuns(runs) {
  const keys = Object.keys(runs[0].interactions);
  const summary = {};
  for (const k of keys) {
    const items = runs.map((r) => r.interactions[k]).filter(Boolean);
    const np = stats(items.map((x) => x.nextPaintMs));
    const worstMetric = items[0]?.worstFrameMs != null ? stats(items.map((x) => x.worstFrameMs)).max
      : items[0]?.worstStepMs != null ? stats(items.map((x) => x.worstStepMs)).max
      : np.max;
    summary[k] = {
      nextPaintMedian: np.median,
      nextPaintWorst: worstMetric,
      eventTimingMedian: stats(items.map((x) => x.eventTimingMs)).median,
      scriptMs: stats(items.map((x) => x.scriptMs)).median,
      styleMs: stats(items.map((x) => x.styleMs)).median,
      layoutMs: stats(items.map((x) => x.layoutMs)).median,
      paintMs: stats(items.map((x) => x.paintMs)).median,
      gcMs: stats(items.map((x) => x.gcMs)).median,
      forcedLayouts: stats(items.map((x) => x.forcedLayouts)).median,
      styleElements: stats(items.map((x) => x.styleElements)).median,
      domAdded: stats(items.map((x) => x.domAdded)).median,
      domRemoved: stats(items.map((x) => x.domRemoved)).median,
      domRebuiltPct: stats(items.map((x) => x.domRebuiltPct)).median,
      ...(items[0]?.frames != null ? { frames: stats(items.map((x) => x.frames)).median, dropped: stats(items.map((x) => x.dropped)).median, severe: stats(items.map((x) => x.severe)).median } : {}),
    };
  }
  return { summary, errors: runs.flatMap((r) => r.errors) };
}

export async function runInteractions({ runs = 5, throttle = 4, traceDir = null, profileFilter = null } = {}) {
  const srv = await serveDir();
  const browser = await chromium.launch();
  const results = { meta: { runs, throttle }, profiles: {} };
  const list = profileFilter ? PROFILES.filter((p) => profileFilter.includes(p.id)) : PROFILES;
  try {
    for (const p of list) {
      const runList = [];
      for (let i = 0; i < runs; i++) {
        runList.push(await runSuiteOnce(browser, srv.url, p, { throttle, traceDir: i === 0 ? traceDir : null }));
      }
      results.profiles[p.id] = aggregateRuns(runList);
    }
  } finally {
    await browser.close();
    await srv.close();
  }
  return results;
}

function printTables(res) {
  for (const [pid, data] of Object.entries(res.profiles)) {
    console.log(`\n=== INTERACTIONS: ${pid} (${res.meta.throttle}x CPU, median of ${res.meta.runs} runs) ===`);
    console.log('| Interaction | Next paint (med / worst) | Script | Style | Layout (forced) | Paint | DOM + / - (rebuilt%) |');
    console.log('| --- | ---: | ---: | ---: | ---: | ---: | ---: |');
    for (const [k, v] of Object.entries(data.summary)) {
      const extra = v.frames != null ? ` [${v.dropped}/${v.frames} drop]` : '';
      console.log(`| ${k} | ${v.nextPaintMedian} / ${v.nextPaintWorst} ms${extra} | ${v.scriptMs} | ${v.styleMs} | ${v.layoutMs} (${v.forcedLayouts}) | ${v.paintMs} | +${v.domAdded} / -${v.domRemoved} (${v.domRebuiltPct}%) |`);
    }
    if (data.errors.length) console.log(`  ERRORS: ${data.errors.join(' ; ')}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const runs = argNum('runs', 5);
  const throttle = argNum('throttle', 4);
  const out = argStr('out');
  const traceDir = argStr('trace-dir');
  const only = argStr('profiles')?.split(',').filter(Boolean) || null;
  const res = await runInteractions({ runs, throttle, traceDir, profileFilter: only });
  printTables(res);
  if (out) {
    writeFileSync(out, JSON.stringify(res, null, 2));
    console.log(`\nWrote ${out}`);
  }
}
