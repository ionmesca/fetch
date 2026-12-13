// PROFILE. Captures V8 CPU profiles (self & total ms per JS function) for Fetch's hottest paths
// on ?data=many (and normal), plus separates stand-in SQL CPU from app code CPU.
//   node checks/perf/profile.mjs [--throttle=4] [--out=<path.json>]
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { argNum, argStr, openApp, serveDir } from './lib.mjs';

function summarizeCpuProfile(profile, topN = 20) {
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);

  const selfUs = new Map();
  const totalUs = new Map();
  const samples = profile.samples || [];
  const deltas = profile.timeDeltas || [];
  let totalProfileUs = 0;

  for (let i = 0; i < samples.length; i++) {
    const id = samples[i];
    const dt = deltas[i] || 0;
    totalProfileUs += dt;
    selfUs.set(id, (selfUs.get(id) || 0) + dt);
    const seen = new Set();
    let cur = id;
    while (cur != null && !seen.has(cur)) {
      seen.add(cur);
      totalUs.set(cur, (totalUs.get(cur) || 0) + dt);
      cur = parent.get(cur);
    }
  }

  // Group by functionName + url:line
  const byFn = new Map();
  for (const [id, node] of nodes) {
    const cf = node.callFrame || {};
    const name = cf.functionName || '(anonymous)';
    const file = (cf.url || '').split('/').pop() || '(native)';
    const key = `${name} [${file}:${cf.lineNumber ?? 0}:${cf.columnNumber ?? 0}]`;
    const cur = byFn.get(key) || { name, file, line: cf.lineNumber ?? 0, col: cf.columnNumber ?? 0, selfUs: 0, totalUs: 0 };
    cur.selfUs += selfUs.get(id) || 0;
    cur.totalUs = Math.max(cur.totalUs, totalUs.get(id) || 0);
    byFn.set(key, cur);
  }

  const all = [...byFn.values()];
  const topSelf = all.filter((x) => !['(idle)', '(program)', '(root)'].includes(x.name))
    .sort((a, b) => b.selfUs - a.selfUs).slice(0, topN)
    .map((x) => ({ fn: x.name, loc: `${x.file}:${x.line}:${x.col}`, selfMs: +(x.selfUs / 1000).toFixed(1), totalMs: +(x.totalUs / 1000).toFixed(1) }));
  const topTotal = all.filter((x) => !['(idle)', '(program)', '(root)', '(garbage collector)'].includes(x.name))
    .sort((a, b) => b.totalUs - a.totalUs).slice(0, topN)
    .map((x) => ({ fn: x.name, loc: `${x.file}:${x.line}:${x.col}`, selfMs: +(x.selfUs / 1000).toFixed(1), totalMs: +(x.totalUs / 1000).toFixed(1) }));

  return { totalProfileMs: +(totalProfileUs / 1000).toFixed(1), topSelf, topTotal };
}

async function profileStep(cdp, fn) {
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
  await fn();
  const { profile } = await cdp.send('Profiler.stop');
  await cdp.send('Profiler.disable');
  return summarizeCpuProfile(profile, 15);
}

export async function runProfile({ throttle = 4 } = {}) {
  const srv = await serveDir();
  const browser = await chromium.launch();
  const results = {};

  try {
    // 1. Opening on ?data=many
    {
      const { ctx, page, cdp, url } = await openApp(browser, { baseUrl: srv.url, data: 'many', width: 1440, height: 900, throttle, notionDelay: 0 });
      results['open-many'] = await profileStep(cdp, async () => {
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#view .bands .row', { state: 'visible', timeout: 60_000 });
        await page.evaluate(() => window.__perf.waitNextPaint());
      });

      // 2. Mark done on ?data=many
      results['mark-done-many'] = await profileStep(cdp, async () => {
        await page.locator('.bands .row button.st').first().click();
        await page.evaluate(() => window.__perf.waitNextPaint());
      });
      await page.locator('ui-toast button', { hasText: 'Undo' }).first().click();
      await page.waitForTimeout(150);

      // 3. Command bar type 1st letter on ?data=many
      await page.keyboard.press('Meta+k');
      await page.waitForSelector('#cmdk-input', { state: 'visible' });
      await page.waitForTimeout(150);
      results['cmdk-type-1-many'] = await profileStep(cdp, async () => {
        await page.keyboard.type('r');
        await page.evaluate(() => window.__perf.waitNextPaint());
      });
      await page.evaluate(() => { document.getElementById('cmdk').open = false; });
      await page.waitForTimeout(200);

      // 4. Switch to Plan ahead on ?data=many
      results['view-calendar-many'] = await profileStep(cdp, async () => {
        await page.locator('.views .nav-i[data-arg="calendar"]').click();
        await page.evaluate(() => window.__perf.waitNextPaint());
      });

      // 5. Switch to Track progress on ?data=many
      results['view-progress-many'] = await profileStep(cdp, async () => {
        await page.locator('.views .nav-i[data-arg="progress"]').click();
        await page.evaluate(() => window.__perf.waitNextPaint());
      });

      // 6. Switch back to Work, then background re-read on ?data=many
      await page.locator('.views .nav-i[data-arg="work"]').click();
      await page.waitForTimeout(200);
      results['reread-many'] = await profileStep(cdp, async () => {
        const n = await page.evaluate(() => window.__perf.adopts);
        await page.evaluate(() => document.querySelector('[data-do="refresh"]')?.click());
        await page.waitForFunction((k) => window.__perf.adopts > k, n, { timeout: 60_000 });
        await page.evaluate(() => window.__perf.waitNextPaint());
      });

      await ctx.close();
    }
  } finally {
    await browser.close();
    await srv.close();
  }
  return results;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const throttle = argNum('throttle', 4);
  const out = argStr('out');
  const res = await runProfile({ throttle });
  for (const [k, v] of Object.entries(res)) {
    console.log(`\n=== CPU PROFILE: ${k} (window ${v.totalProfileMs} ms) ===`);
    console.log('Top self:', v.topSelf.slice(0, 8).map((x) => `${x.fn}(${x.selfMs}ms self / ${x.totalMs}ms tot @ ${x.loc})`).join(' | '));
  }
  if (out) {
    writeFileSync(out, JSON.stringify(res, null, 2));
    console.log(`\nWrote ${out}`);
  }
}
