// LOGO. A tool's real mark, made safe to inline on a page.
//   safeSvg(text, { name, ink })  the mark rebuilt from an allowlist: { viewBox, body }; throws on anything else
// The file is read as tags and rebuilt, never passed through: only drawing elements and drawing attributes survive,
// so no script, event handler, link, external reference, embedded picture or style attribute can reach the page.
// Classes a file styles in its own <style> (Figma's .st0{fill:…}) become fill attributes. Ids survive only where the
// mark refers to them (a gradient's url(#…)), renamed per copy, so two copies of a mark sit on one page. The viewBox
// is squared on the mark's centre, so every mark sizes in one square em, as an icon does. A fill on the root becomes a
// group's. With `ink`, the mark's flat black parts carry data-ink, which kit/base.css paints in the page's ink on a
// dark page.
const ELEMENTS = new Set(['svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'polygon', 'polyline', 'line', 'defs', 'linearGradient', 'radialGradient', 'stop', 'clipPath']);
// Dropped with everything inside them: they describe or style the file and draw nothing.
const DROPPED = new Set(['title', 'desc', 'metadata', 'style']);
const ATTRS = new Set(['d', 'fill', 'fill-rule', 'clip-rule', 'fill-opacity', 'opacity', 'transform', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'width', 'height',
  'points', 'x1', 'y1', 'x2', 'y2', 'fx', 'fy', 'offset', 'stop-color', 'stop-opacity', 'gradientUnits', 'gradientTransform', 'clip-path', 'stroke', 'stroke-width',
  'stroke-linecap', 'stroke-linejoin']);
// Attributes a file may carry that draw nothing: dropped quietly. Anything not in either list is refused.
const IGNORED = new Set(['xmlns', 'xmlns:xlink', 'version', 'role', 'data-name', 'xml:space', 'baseProfile']);
const PAINT = /^(#[0-9a-f]{3,8}|none|currentColor|url\(#[\w-]+\)|[a-z]+)$/i;
const GEOMETRY = /^[\d\s.,eE+\-a-zA-Z()%]*$/;
// Flat black or near it (GitHub's #181717): every channel under 0x30.
const BLACK = /^(black|#000|#[0-2][0-9a-f][0-2][0-9a-f][0-2][0-9a-f])$/i;
let copies = 0;

export function safeSvg(text, { name, ink = false } = {}) {
  const fail = (why) => { throw new Error(`Logo "${name}": ${why}.`); };
  const src = text.replace(/<!--[\s\S]*?-->/g, '').replace(/<\?[\s\S]*?\?>/g, '').replace(/<!DOCTYPE[^>]*>/i, '');
  if (/<!\[CDATA\[|<!ENTITY/i.test(src)) fail('CDATA and entities are not allowed');
  // A file's own class styles, one fill (or stop colour) per class, become attributes.
  const classes = {};
  for (const [, css] of src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
    for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      const decl = body.trim().replace(/;$/, '');
      const m = decl.match(/^fill\s*:\s*([^;]+)$/i);
      if (!m || !PAINT.test(m[1].trim())) fail(`its style "${sel.trim()}{${decl}}" is more than one fill`);
      for (const s of sel.split(',')) {
        if (!/^\s*\.[\w-]+\s*$/.test(s)) fail(`its style selector "${s.trim()}" is not one class`);
        classes[s.trim().slice(1)] = m[1].trim();
      }
    }
  }
  const tags = [...src.matchAll(/<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g)];
  if (tags.map((t) => t[0]).join('') !== src) fail('it is not well-formed');
  const parsed = [];
  let skip = 0;
  for (const [, close, tag, rawAttrs, self, textNode] of tags) {
    if (textNode !== undefined) { if (!skip && textNode.trim()) fail('it has text outside its drawing'); continue; }
    if (DROPPED.has(tag)) { if (!self) skip += close ? -1 : 1; continue; }
    if (skip) continue;
    if (!ELEMENTS.has(tag)) fail(`<${tag}> is not a drawing element`);
    const attrs = {};
    for (const [, k, v1, v2] of (rawAttrs ?? '').matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[k] = v1 ?? v2;
    parsed.push({ close: !!close, tag, attrs, self: !!self });
  }
  const roots = parsed.filter((t) => t.tag === 'svg' && !t.close);
  if (roots.length !== 1 || parsed[0] !== roots[0]) fail('it is not one <svg>');
  const svg = roots[0];
  const box = (svg.attrs.viewBox ?? '').trim().split(/[\s,]+/).map(Number);
  if (box.length !== 4 || box.some((n) => !Number.isFinite(n)) || box[2] <= 0 || box[3] <= 0) fail('it has no viewBox');
  const [x, y, w, h] = box;
  const side = Math.max(w, h);
  const viewBox = [x - (side - w) / 2, y - (side - h) / 2, side, side].map((n) => +n.toFixed(4)).join(' ');
  // Class fills resolve first, so a gradient a class points at counts as referred to.
  for (const t of parsed) {
    const { class: cls, ...rest } = t.attrs;
    if (cls && !rest.fill) {
      const fill = cls.split(/\s+/).map((c) => classes[c]).filter(Boolean).at(-1);
      if (fill) rest.fill = fill;
    }
    t.attrs = rest;
  }
  // Ids the drawing refers to, matched as the browser does (URL( is url(); every other id is dropped.
  const URL_REF = /url\(#([\w-]+)\)/gi;
  const refs = new Set();
  for (const t of parsed) for (const v of Object.values(t.attrs)) for (const [, id] of v.matchAll(URL_REF)) refs.add(id);
  const prefix = `k-logo-${name}-${++copies}-`;
  const out = [];
  for (const t of parsed) {
    if (t.tag === 'svg') continue;
    if (t.close) { out.push(`</${t.tag}>`); continue; }
    const kept = [];
    const { id, ...rest } = t.attrs;
    if (id && refs.has(id)) kept.push(`id="${prefix}${id}"`);
    for (const [k, v] of Object.entries(rest)) {
      if (IGNORED.has(k)) continue;
      if (!ATTRS.has(k)) fail(`<${t.tag} ${k}> is not a drawing attribute`);
      const paint = ['fill', 'stroke', 'stop-color', 'clip-path'].includes(k);
      if (paint ? !PAINT.test(v) : !GEOMETRY.test(v) || /url\(/i.test(v)) fail(`<${t.tag} ${k}="${v}"> is not a plain value`);
      kept.push(`${k}="${v.replace(URL_REF, (_, r) => `url(#${prefix}${r})`)}"`);
    }
    if (ink && BLACK.test(rest.fill ?? '')) kept.push('data-ink');
    out.push(`<${t.tag}${kept.length ? ` ${kept.join(' ')}` : ''}${t.self ? '/>' : '>'}`);
  }
  // A fill on the root (Simple Icons' files) is carried on a group around the drawing, so it stays the default it was.
  const rootFill = svg.attrs.fill;
  if (rootFill === undefined) return { viewBox, body: out.join('') };
  if (!PAINT.test(rootFill) || /url\(/i.test(rootFill)) fail(`its root fill "${rootFill}" is not a plain colour`);
  return { viewBox, body: `<g fill="${rootFill}"${ink && BLACK.test(rootFill) ? ' data-ink' : ''}>${out.join('')}</g>` };
}
