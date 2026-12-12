// INDICATOR. One selection mark that travels between items: the toggle group's thumb, the tabs' marker. For the browser.
//   indicate(root, { items, selected, mark, make })
//     root      selector of the element the mark moves in (it must be positioned; the mark is placed in it)
//     items     selector of the items inside it; selected: of the chosen one, read from UI SDK's data-* hooks
//     mark      selector of the mark inside root; make(): builds one when the markup leaves it out
// This only measures. It sets the mark's edges as custom properties (--k-mark-start, --k-mark-end, --k-mark-top,
// --k-mark-height, px from root's padding edge) and data-k-mark="forward" or "back"; kit/base.css does the moving: the
// leading edge on the travel motion, the trailing one a stretch later, instant under reduced motion.
// The first placement, and any after a size change (resize, a font arriving, the pad) or a redraw of the items, carry
// data-still: no motion. With nothing chosen the mark is hidden and its last place forgotten.
// UI SDK binds a microtask after insertion and its change events do not bubble, so the mark follows attribute
// changes, not events; roots added later (a redraw) are found by one observer on the document.

const seen = new WeakSet();

function attach(root, { items, selected, mark: markSel, make }) {
  if (seen.has(root)) return;
  seen.add(root);
  let mark = null, last = null;
  const sizes = new ResizeObserver(() => place(true));
  // The mark and the items, found again after a redraw replaced them: a lost mark is recreated, new items observed.
  const acquire = () => {
    if (!mark || !root.contains(mark)) {
      mark = root.querySelector(markSel);
      if (!mark && make) { mark = make(); mark.setAttribute('aria-hidden', 'true'); root.prepend(mark); }
      last = null;
    }
    for (const item of root.querySelectorAll(items)) sizes.observe(item);
  };
  function place(still) {
    if (!mark) return;
    const item = root.querySelector(selected);
    // Nothing chosen: no mark, and no memory of where it was, so the next choice shows in place.
    if (!item) { mark.hidden = true; last = null; return; }
    if (last === null || still) mark.dataset.still = '';
    else if (item.offsetLeft !== last) mark.dataset.kMark = item.offsetLeft < last ? 'back' : 'forward';
    mark.dataset.kMark ||= 'forward';
    mark.hidden = false;
    const start = item.offsetLeft;
    mark.style.setProperty('--k-mark-start', `${start}px`);
    mark.style.setProperty('--k-mark-end', `${start + item.offsetWidth}px`);
    mark.style.setProperty('--k-mark-top', `${item.offsetTop}px`);
    mark.style.setProperty('--k-mark-height', `${item.offsetHeight}px`);
    if ('still' in mark.dataset) { getComputedStyle(mark).getPropertyValue('--k-mark-start'); delete mark.dataset.still; }
    last = start;
  }
  new MutationObserver((records) => {
    // Our own insertion of the mark is not a redraw.
    const redrawn = records.some((r) => r.type === 'childList' && [...r.addedNodes, ...r.removedNodes].some((n) => n !== mark));
    if (redrawn) { acquire(); last = null; }
    place(redrawn);
  }).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-pressed', 'data-selected'] });
  sizes.observe(root);
  acquire();
  place(true);
}

export function indicate(rootSel, options) {
  const scan = (node) => {
    if (node.matches?.(rootSel)) attach(node, options);
    for (const root of node.querySelectorAll?.(rootSel) ?? []) attach(root, options);
  };
  const start = () => {
    scan(document);
    new MutationObserver((records) => { for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1) scan(n); })
      .observe(document.documentElement, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
}
