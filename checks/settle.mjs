// THE PAGE'S TIME, MOVED ON BY THE CHECKS. Every browser check installs Playwright's clock on its page (page.clock), so
// the page's timers and Date run on a clock the check owns. The stand-in lags the way Notion does (host/stand-in.mjs: a
// property change 15 to 20 s, a new row a minute) on that clock, so the page goes through every second of the lag;
// the check only does not sit through it in real time.
// Page time is paused from the start: it moves only when a check moves it (`pass`, `settle`, `until`), never with the
// machine's speed, so a check lands at the same second of the page's minute on every machine.
const POLL = 5 * 60e3; // the record's background re-read (app/record/index.mjs, EVERY)
/** Installs Playwright's clock on `q`, paused at `opts.time` (or now). The 5-minute background re-read is off unless
 * `poll` is true, so moving the clock on never races a read nobody asked for; the case that checks the re-read turns it
 * on. Every other timer (the 1 s Block this time countdown, the 5 s hold, edit debounces, Notion's lag) runs on the
 * clock in order. */
export async function installClock(q, opts = {}, { poll = false } = {}) {
  const raw = opts.time ?? Date.now();
  const ms = raw instanceof Date ? raw.getTime() : typeof raw === 'string' ? Date.parse(raw) : Number(raw);
  // Install 60 s earlier, then pauseAt(ms) on the blank page: resets any reused context clock and avoids the
  // install->pauseAt race ("Cannot fast-forward to the past") when the host stalls under heavy concurrency.
  await q.clock.install({ ...opts, time: ms - 60_000 });
  await q.clock.pauseAt(ms);
  // a check never leaves the page: a link to a new Claude session is kept (window.__opened) instead of followed
  await q.addInitScript(() => { window.__opened = []; document.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="https://claude.ai/"]'); if (!a) return; e.preventDefault(); window.__opened.push(a.href); if (window.__blocked) return; window.__away(true); setTimeout(() => window.__away(false), 0); }, true);
    // the page gives way to the session (hidden) and comes back; with window.__blocked, nothing opens and it stays in view
    window.__away = (hidden) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden }); document.dispatchEvent(new Event('visibilitychange')); }; });
  await q.addInitScript(([every, keepPoll]) => {
    if (!keepPoll) {
      const orig = window.setInterval;
      window.setInterval = (fn, ms, ...a) => (Number(ms) === every ? 0 : orig.call(window, fn, ms, ...a));
    }
    const now = () => document.timeline.currentTime;
    const s = (window.__settle = { scrolled: -1e9, smooth: -1e9 });
    addEventListener('scroll', () => { s.scrolled = now(); }, { capture: true, passive: true });
    for (const name of ['scrollTo', 'scrollBy', 'scrollIntoView']) {
      const f = Element.prototype[name];
      Element.prototype[name] = function (...a) {
        if (a.some((x) => x?.behavior === 'smooth')) s.smooth = now();
        return f.apply(this, a);
      };
    }
  }, [POLL, poll]);
}
/** Moves the page's time on in steps of `step` until `what` holds (a selector, a locator, or a function run in the
 * page), as a wait in real time would have let the page's timers run; throws after `ms` of the page's time. `state`:
 * 'visible' (the default), 'attached' or 'detached', as in waitForSelector. */
export async function until(q, what, { ms = 60e3, step = 100, state = 'visible', arg } = {}) {
  const holds = typeof what === 'function' ? () => q.evaluate(what, arg)
    : async () => {
      const l = (typeof what === 'string' ? q.locator(what) : what).first();
      return state === 'detached' ? !(await l.count()) : state === 'attached' ? (await l.count()) > 0 : l.isVisible();
    };
  for (let t = 0; ; t += step) {
    if (await holds()) return;
    if (t >= ms) throw new Error(`until: ${typeof what === 'function' ? what.toString().slice(0, 120) : what} did not hold (${state}) within ${ms} ms of the page's time`);
    await q.clock.runFor(step); await q.waitForTimeout(2);
  }
}
/** `ms` of the page's time, at once: every timer due in it fires, in order (each one's promises settle before the
 * next), then a brief browser turn for paint/microtasks. */
export const pass = async (q, ms) => { await q.clock.runFor(ms); await q.waitForTimeout(2); };
/** A pause after a press, for the page to settle: `ms` of its time, then every transition or animation that ends
 * within `ms` is ended (the ones that loop, or run longer, go on), as `ms` of real time would have ended them. A
 * smooth scroll runs on real time alone: only a real `behavior: 'smooth'` scroll is waited for until it stops
 * (instant `scrollTop` / `scrollIntoView` finishes immediately and does not sleep). */
export async function settle(q, ms = 350) {
  for (let round = 0; round < 3; round++) {
    if (await smoothMoving(q)) {
      for (let i = 0; i < 60 && await smoothMoving(q); i++) await q.waitForTimeout(30);
    } else if (round === 0) {
      // One real compositor tick so any DOM scroll / IntersectionObserver queued before settle fires before fake timers run.
      await q.waitForTimeout(20);
    }
    await q.clock.runFor(ms);
    const stillSmooth = await q.evaluate((ms) => {
      for (const a of document.getAnimations()) {
        const t = a.effect?.getComputedTiming();
        if (a.playState === 'running' && t && Number.isFinite(t.endTime) && t.endTime - (t.localTime ?? 0) <= ms) a.finish();
      }
      const s = window.__settle;
      if (!s) return false;
      const t = document.timeline.currentTime;
      return t - s.smooth < 150 || (t - s.smooth < 2500 && t - s.scrolled < 100);
    }, ms);
    await q.waitForTimeout(4);
    if (!stillSmooth) return;
  }
}
/** Whether a `behavior: 'smooth'` scroll is currently under way (never triggered by instant scrolls). */
const smoothMoving = (q) => q.evaluate(() => {
  const s = window.__settle;
  if (!s) return false;
  const t = document.timeline.currentTime;
  return t - s.smooth < 150 || (t - s.smooth < 2500 && t - s.scrolled < 100);
});
