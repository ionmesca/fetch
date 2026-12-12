import "@ui-sdk/web/drawer";

// The sheet comes from the end of the line on a wide screen (the right, or the left in right-to-left) and from the
// bottom on a narrow one. UI SDK positions, drags and translates it from `side`; structure.css only sizes it per
// data-side. The direction is read again on each press of a trigger, so a page that switches it is followed.
// The page form (`data-phone="page"` on the ui-drawer): on a narrow screen it comes from the end too and fills the screen
// as a page of its own (its content gets data-form="page", which structure.css sizes). It closes as any drawer does:
// its Back button (a close part), a swipe toward its edge, Escape, and the phone's own back gesture, which UI SDK takes
// as a dismissal. It writes nothing to the browser's history: an artifact runs in a frame inside claude.ai, where a
// page's history steps are shared with the conversation around it.
const narrow = matchMedia('(max-width: 640px)');
const roots = new Set();
const page = (d) => d.dataset.phone === 'page';
const end = (d) => (getComputedStyle(d).direction === 'rtl' ? 'left' : 'right');
const side = (d) => (narrow.matches && !page(d) ? 'bottom' : end(d));
const adopt = (node) => {
  for (const d of [...(node.matches('ui-drawer') ? [node] : []), ...node.querySelectorAll('ui-drawer')]) {
    const content = d.querySelector('ui-drawer-content.k-drawer');
    if (!roots.has(d) && content) {
      roots.add(d); d.setAttribute('side', side(d));
      if (page(d)) content.dataset.form = 'page';
    }
  }
};
narrow.addEventListener('change', () => { for (const d of roots) if (d.isConnected) d.setAttribute('side', side(d)); else roots.delete(d); });
document.addEventListener('pointerdown', (e) => { const d = e.target.closest?.('ui-drawer'); if (d && roots.has(d)) d.setAttribute('side', side(d)); }, true);
document.addEventListener('keydown', (e) => { const d = e.target.closest?.('ui-drawer'); if (d && roots.has(d)) d.setAttribute('side', side(d)); }, true);
new MutationObserver((changes) => { for (const c of changes) for (const n of c.addedNodes) if (n.nodeType === 1) adopt(n); }).observe(document.documentElement, { childList: true, subtree: true });
adopt(document.documentElement);
