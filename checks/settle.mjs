// THE PAGE'S TIME, MOVED ON BY THE CHECKS. Every browser check installs Playwright's clock on its page (page.clock), so
// the page's timers and Date run on a clock the check owns. The stand-in lags the way Notion does (host/stand-in.mjs: a
// property change 15 to 20 s, a new row a minute) on that clock, so the page goes through every second of the lag;
// the check only does not sit through it in real time.
/** Installs Playwright's clock on `q` and pauses the 5-minute background poller (`setInterval` ≥ 60 s) so moving the
 * clock never races an unrequested background read. Every shorter timer (the 1 s Block this time countdown, the 5 s
 * hold, edit debounces, and Notion's lag) still runs on the clock in order. */
export async function installClock(q, opts) {
  await q.clock.install(opts);
  await q.addInitScript(() => {
    const orig = window.setInterval;
    window.setInterval = (fn, ms, ...a) => (Number(ms) >= 60e3 ? 0 : orig.call(window, fn, ms, ...a));
  });
}
/** `ms` of the page's time, at once: every timer due in it fires, in order (each one's promises settle before the
 * next), then a moment of real time for the browser to draw what they did. */
export const pass = async (q, ms) => { await q.clock.runFor(ms); await q.waitForTimeout(20); };
/** A pause after a press, for the page to settle: `ms` of its time (pass), then every transition or animation that
 * ends within `ms` is ended (the ones that loop, or run longer, go on), as `ms` of real time would have ended them. A
 * smooth scroll runs on real time alone: one asked for, or under way, is waited for in real time until it stops, before
 * the page's time moves on (as a person's pause would let it end first). Where a check looks at an animation itself,
 * it waits in real time (page.waitForTimeout) instead. */
export async function settle(q, ms = 350) {
  for (let round = 0; round < 3; round++) {
    if (round || await moving(q)) for (let i = 0; i < 60 && await moving(q); i++) await q.waitForTimeout(50); // 3 s at most
    await q.clock.runFor(ms);
    await q.evaluate((ms) => { for (const a of document.getAnimations()) { const t = a.effect?.getComputedTiming(); if (a.playState === 'running' && t && Number.isFinite(t.endTime) && t.endTime - (t.localTime ?? 0) <= ms) a.finish(); } }, ms);
    await q.waitForTimeout(30);
    if (!await moving(q)) return;
  }
}
/** Whether a scroll is under way: a smooth one asked for in the last 600 ms, or a scroll event in the last 200 ms (from
 * the first pause on, the page notes both). */
const moving = (q) => q.evaluate(() => {
  const now = () => document.timeline.currentTime;
  if (!window.__settle) {
    const s = (window.__settle = { scrolled: -1e9, smooth: -1e9 });
    addEventListener('scroll', () => { s.scrolled = now(); }, { capture: true, passive: true });
    for (const name of ['scrollTo', 'scrollBy', 'scrollIntoView']) {
      const f = Element.prototype[name];
      Element.prototype[name] = function (...a) { if (a.some((x) => x?.behavior === 'smooth')) s.smooth = now(); return f.apply(this, a); };
    }
  }
  return now() - window.__settle.smooth < 600 || now() - window.__settle.scrolled < 200;
});
