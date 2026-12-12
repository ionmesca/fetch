import "@ui-sdk/web/toggle";
import { indicate } from "../../lib/indicator.mjs";

// The chosen day's tile: one mark under the pressed day, moved by lib/indicator.mjs and drawn by the kit's CSS.
indicate(".k-date-strip-days", { items: "button", selected: "button[data-pressed]", mark: ".k-date-strip-thumb", make: () => Object.assign(document.createElement("span"), { className: "k-date-strip-thumb" }) });

// Previous and Next scroll the days by most of a view; each is disabled at its end. Today picks the day marked today
// and brings it into view; it is disabled when the strip has no such day, or that day is disabled.
/** The day marked today, when it can be picked. */
const TODAY = "button[data-today]:not(:disabled):not([data-disabled])";
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const parts = (strip) => ({ days: strip.querySelector(".k-date-strip-days"), at: (k) => strip.querySelector(`[data-strip="${k}"]`) });
function ends(strip) {
  const { days, at } = parts(strip); if (!days) return;
  const x = Math.abs(days.scrollLeft), max = days.scrollWidth - days.clientWidth;
  const set = (k, off) => { const b = at(k); if (b && b.disabled !== off) b.disabled = off; };
  set("prev", x <= 1); set("next", x >= max - 1); set("today", !days.querySelector(TODAY));
}
document.addEventListener("click", (e) => {
  const b = e.target.closest?.(".k-date-strip [data-strip]"); if (!b || b.disabled) return;
  const strip = b.closest(".k-date-strip"), { days } = parts(strip); if (!days) return;
  const behavior = reduced() ? "auto" : "smooth";
  if (b.dataset.strip === "today") {
    const day = days.querySelector(TODAY); if (!day) return;
    if (!day.hasAttribute("data-pressed")) day.click();
    into(days, day, behavior);
    return;
  }
  const rtl = getComputedStyle(days).direction === "rtl" ? -1 : 1;
  days.scrollBy({ left: (b.dataset.strip === "next" ? 1 : -1) * rtl * days.clientWidth * 0.8, behavior });
});
document.addEventListener("scroll", (e) => { if (e.target.classList?.contains("k-date-strip-days")) ends(e.target.closest(".k-date-strip")); }, true);
// A strip that starts with its chosen day out of view scrolls to it once, without motion, when it first has a size (a
// strip drawn hidden is measured when it shows).
const shown = new WeakSet();
const sizes = new ResizeObserver((entries) => {
  for (const en of entries) {
    if (en.target.clientWidth && !shown.has(en.target)) { shown.add(en.target); reveal(en.target); }
    ends(en.target.closest(".k-date-strip"));
  }
});
const seen = new WeakSet();
function reveal(days, tries = 20) {
  const day = days.querySelector("button[data-pressed]");
  if (!day) { if (tries) requestAnimationFrame(() => reveal(days, tries - 1)); return; }
  into(days, day, "auto");
}
/** Scrolls the days the least that shows the whole of one, its padding included. */
function into(days, day, behavior) {
  const pad = days.querySelector("button").offsetLeft, l = day.offsetLeft - pad, r = day.offsetLeft + day.offsetWidth + pad;
  const left = l < days.scrollLeft ? l : r > days.scrollLeft + days.clientWidth ? r - days.clientWidth : null;
  if (left !== null) days.scrollTo({ left, behavior });
}
function scan() {
  for (const days of document.querySelectorAll(".k-date-strip .k-date-strip-days")) {
    if (!seen.has(days)) { seen.add(days); sizes.observe(days); }
    ends(days.closest(".k-date-strip"));
  }
}
const start = () => { scan(); new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "data-disabled"] }); };
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
