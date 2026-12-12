// PAGE. What a page built with lib/pack.mjs uses in the browser, beside the pieces' own behaviour.
//   icon(name), logo(name, { named }), logoLabel, hasLogo  markup for what the script draws at run time (pack embeds it)
//   createChanges({ read, write, render })               every change undoable: one toast with Undo, ⌘Z and ⌘⇧Z
//   focusSoon(target)                                    focus after a redraw, once UI SDK pieces have set themselves up
//   duration(size), easing(size), animate(el, frames)    the theme's motion in a script, honouring reduced motion
// Import it from the page's script: import { createChanges, icon } from '<kit>/lib/page.mjs';
import { createUndoStack, matchesShortcut } from '@ui-sdk/core';
import { toast } from '../components/toast/behaviour.js';

/* ---------- icons and logos at run time ---------- */
let assets = null;
const read = () => (assets ??= JSON.parse(document.getElementById('kit-assets')?.textContent || '{"icons":{},"logos":{},"labels":{}}'));
/** An icon's markup. pack() embeds every icon the script names with a literal (icon('check')); a name worked out at run
 * time goes in pack({ icons }). */
export function icon(name) {
  const svg = read().icons[name];
  if (svg == null) throw new Error(`Icon "${name}" was not packed: name it as icon('${name}') in the script, or list it in pack({ icons }).`);
  return svg;
}
let copies = 0;
/** A tool's mark (kit/assets.md), alone and read as its label, or `named` with its label written after it. Each copy gets
 * its own ids, so each copy's gradients stay its own. */
export function logo(name, { named = false } = {}) {
  let svg = read().logos[name];
  if (svg == null) throw new Error(`Logo "${name}" is not in kit/logos.json.`);
  const n = ++copies;
  svg = svg.replace(/\bid="([^"]+)"/g, (_, id) => `id="${id}-p${n}"`).replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${id}-p${n})`).replace(/href="#([^"]+)"/g, (_, id) => `href="#${id}-p${n}"`);
  if (!named) return svg;
  return `<span class="logo-named">${svg.replace(/role="img" aria-label="[^"]*"/, 'aria-hidden="true"')}${escape(logoLabel(name))}</span>`;
}
export const logoLabel = (name) => read().labels[name] ?? name;
/** Whether the kit has a mark for this tool (kit/logos.json). A source with none shows no mark. */
export const hasLogo = (name) => Object.hasOwn(read().logos, name);
const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- every change undoable ---------- */
const clone = (v) => (v === undefined ? v : structuredClone(v));
const typing = (t) => t instanceof Element && !!t.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
/**
 * One undo history for a page's state (UI SDK's undo stack), and the kit's way of saying a change happened: one toast
 * whose Undo takes it back. Each new change updates that same toast in place (one id), so one toast shows the latest change and Undo
 * is always the latest change's. ⌘Z and ⌘⇧Z step back and forward anywhere but in a field.
 *   const changes = createChanges({ read: () => state.items, write: (items) => { state.items = items; }, render });
 *   changes.change('Marked done', (items) => { items[id].done = true; }, { tone: 'success' });
 * `mutate` changes the copy it is given, in place; its return value is ignored. `render` runs after every change,
 * undo and redo.
 */
export function createChanges({ read: get, write, render = () => {}, keys = true, limit = 60, id = 'k-change' }) {
  let stack = createUndoStack(clone(get()), { limit });
  const say = (message, options) => toast(message, { id, ...options });
  // Undo and Redo update this same toast, so pressing them must not dismiss it (UI SDK's default for an action).
  const undoAction = { label: 'Undo', onAction: () => api.undo(), dismiss: false };
  const api = {
    change(message, mutate, { tone, rerender = true } = {}) {
      const draft = clone(get());
      mutate(draft);
      write(draft);
      stack.record(clone(get()));
      if (rerender) render('change');
      say(message, { tone, action: undoAction });
    },
    undo() {
      if (!stack.canUndo()) { say('Nothing to undo', { duration: 2400, action: null }); return false; }
      write(clone(stack.undo())); render('undo');
      say('Undone', { duration: 4000, action: { label: 'Redo', onAction: () => api.redo(), dismiss: false } });
      return true;
    },
    redo() {
      if (!stack.canRedo()) return false;
      write(clone(stack.redo())); render('redo');
      say('Redone', { duration: 4000, action: undoAction });
      return true;
    },
    canUndo: () => stack.canUndo(),
    canRedo: () => stack.canRedo(),
    /** Start the history again from what the page shows now (new data loaded, another case). */
    reset() { stack = createUndoStack(clone(get()), { limit }); },
    dispose: () => document.removeEventListener('keydown', onKey),
  };
  function onKey(e) {
    if (e.defaultPrevented || typing(e.target)) return;
    if (matchesShortcut(e, 'mod+shift+z')) { e.preventDefault(); api.redo(); }
    else if (matchesShortcut(e, 'mod+z')) { e.preventDefault(); api.undo(); }
  }
  if (keys) document.addEventListener('keydown', onKey);
  return api;
}

/* ---------- focus after a redraw ---------- */
/** Focus an element (or the first match of a selector) once the page has drawn: a UI SDK piece set by innerHTML makes
 * itself focusable a frame after it is inserted, so focusing it at once is lost. Skips what is hidden. */
export function focusSoon(target, { preventScroll = true } = {}) {
  requestAnimationFrame(() => {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (el?.isConnected && (el.checkVisibility?.() ?? el.offsetParent !== null)) el.focus({ preventScroll });
  });
}

/* ---------- motion in a script ---------- */
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const toMs = (v) => (v.endsWith('ms') ? parseFloat(v) : (parseFloat(v) || 0) * 1000);
/** The theme's small or large duration in ms: 0 with reduced motion, as kit/base.css makes it for CSS. */
export const duration = (size = 'small') => (reduce.matches ? 0 : toMs(css(size === 'large' ? '--ls-duration-large' : '--ls-duration')));
/** The theme's small or large easing. */
export const easing = (size = 'small') => css(size === 'large' ? '--ls-ease-large' : '--ls-ease') || 'ease';
/** Element.animate on the theme's motion (`times` stretches it), skipped with reduced motion. Resolves when done. */
export function animate(el, keyframes, { size = 'large', times = 1, delay = 0 } = {}) {
  const d = duration(size) * times;
  if (!d || !el?.animate) return Promise.resolve();
  return el.animate(keyframes, { duration: d, easing: easing(size), delay }).finished.then(() => {}, () => {});
}
