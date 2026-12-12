import "@ui-sdk/web/slider";

// The stepped form: data-steps="0 XS S M L" names the steps in order. The slider runs over their positions (0 to the
// last), shows and announces each by its name (UI SDK's `format`, read by an empty ui-slider-value inside the thumb and
// by the thumb's aria-valuetext), and draws one dot per step on the track. Sliders added later (a redrawn panel) are
// found by one observer on the document.
const seen = new WeakSet();
function steps(el) {
  if (seen.has(el)) return;
  seen.add(el);
  const names = el.dataset.steps.trim().split(/\s+/);
  const last = Math.max(1, names.length - 1);
  el.setAttribute("min", "0");
  el.setAttribute("max", String(last));
  el.setAttribute("step", "1");
  el.format = (v) => names[Math.round(v)] ?? "";
  const track = el.querySelector("ui-slider-track");
  track?.prepend(...names.map((_, i) => {
    const dot = Object.assign(document.createElement("span"), { className: "k-slider-dot" });
    dot.setAttribute("aria-hidden", "true");
    dot.style.insetInlineStart = `${(i / last) * 100}%`;
    return dot;
  }));
}
const scan = (node) => {
  if (node.matches?.(".k-slider[data-steps]")) steps(node);
  for (const el of node.querySelectorAll?.(".k-slider[data-steps]") ?? []) steps(el);
};
const start = () => {
  scan(document);
  new MutationObserver((records) => { for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1) scan(n); })
    .observe(document.documentElement, { childList: true, subtree: true });
};
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
