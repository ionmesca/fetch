// ASSIGN. A piece is named values per variant, part and state (components/<name>/spec.json). This turns them into CSS.
//   pieceCss(spec, theme)  the rules for one piece; throws on a property or a name outside the vocabulary (a gap)
//   resolve(spec)          per variant, part and state, the names that apply (rest, then the state, merged)
// One property map, one state map. Values are names; the theme owns every literal. A material (frost, glass…) is drawn
// whole from one name: fill, blur, edge lines and height on the part, its ring and rim on the part's ::before and ::after.
// Height is one ladder (shadow s, m, l, xl): a material sits at its step, and a part's `shadow` sets another (a nested
// card one step down). It is kept as --k-shadow, with --k-raise beside it (that height one step up, from the theme), so a
// modifier can change the height alone and a hover can name `raise` without knowing the height. Neither inherits
// (@property in kit/base.css), so every composed box-shadow reads --k-shadow, empty where the part sets none.
import { CLEAR, SLOTS, STEPS } from './theme.mjs';

/** Where each state lives on an element, in the order rules are written: disabled last, so it wins over the others.
 * Hover and pressed never match a disabled element; hover only applies where the pointer can hover and is fine (a
 * touch screen that claims hover would keep it after a tap; press is what a finger gets). */
// The exclusion sits in :where(), so it adds no specificity: every state is one class-level step above rest.
const ENABLED = ':not(:where(:disabled,[data-disabled]))';
// Invalid comes before focus, so a focused invalid field shows the one focus treatment (the danger line returns on blur).
export const STATES = {
  rest: '', hover: `:hover${ENABLED}`, pressed: `:active${ENABLED}`, invalid: ':is([aria-invalid="true"],[data-invalid])', focus: ':focus-visible',
  checked: ':is([data-checked],[aria-checked="true"])',
  on: ':is([aria-pressed="true"],[data-pressed])', current: '[data-today]', selected: ':is([aria-selected="true"],[data-selected])',
  open: ':is([data-open],[open],[aria-expanded="true"])', highlighted: '[data-highlighted]',
  disabled: ':is(:disabled,[data-disabled])',
  // Disabled and checked at once, after disabled so it wins: a checked box that cannot be changed looks unlike one that
  // can. The disabled half sits in :where(), so this too weighs one class over rest.
  disabledChecked: ':is([data-checked],[aria-checked="true"]):where(:disabled,[data-disabled])',
};

// Derived names the theme writes from its values (lib/theme.mjs): colours. Corners add `pill`, `tag` and `control` (below), text
// adds `input` (s, m on a phone).
const derived = ['action', 'on-action', 'border', 'field-border', 'quiet', 'quiet-strong', 'raised', 'success-on-ink', 'danger-on-ink'];
const NAMES = {
  colour: new Set(['none', ...SLOTS, ...derived]),
  space: new Set(STEPS.spacing), radius: new Set([...STEPS.radius, 'pill', 'tag', 'control']), text: new Set([...STEPS.text, 'input']), font: new Set(STEPS.fonts),
  weight: new Set(STEPS.weights), shadow: new Set(['none', ...STEPS.shadows, 'raise']),
  border: new Set(STEPS.borders), tracking: new Set(STEPS.tracking), material: new Set(['none', ...STEPS.materials]),
};
const colour = (v) => (v === 'none' ? 'transparent' : v === 'border' ? 'var(--ls-border-color)' : `var(--ls-${v})`);
/** A pill: half the part's height (its line plus its top and bottom padding, read on the part itself) times Roundness's
 * share. `line`, `top` and `bottom` may instead be given as theme variables, for a corner worked out from another part. */
const pill = (line = 'var(--k-line)', top = 'var(--k-pad-top)', bottom = 'var(--k-pad-bottom)') => `calc((${line} + ${top} + ${bottom}) * var(--ls-pill-share) / 2)`;
/** A tag: the corner of a small mark beside text (a badge, a checkbox's box), the same share of its own height whatever
 * that height: the pill's, up to three tenths of the height, never rounder, so a box never turns into a circle (a radio)
 * and a badge stays a tag beside a pill. At the saved pill share (0.6) the two meet: 6 on a line of 20. */
const tag = (line = 'var(--k-line)', top = 'var(--k-pad-top)', bottom = 'var(--k-pad-bottom)') => `min(${pill(line, top, bottom)}, calc((${line} + ${top} + ${bottom}) * 3 / 10))`;
/** A corner name as CSS. `control` is the theme's control corner, or the part's own pill when that is a pill. */
const corner = (v, p = pill()) => (v === 'pill' ? p : v === 'tag' ? tag() : v === 'control' ? `var(--ls-radius-control, ${p})` : `var(--ls-radius-${v})`);
/** The corner another part of the same piece draws, from its resting names: what `around` builds on. */
function cornerOf(tokens, where) {
  if (!tokens?.radius) throw new Error(`${where}: around names a part with no corner.`);
  const space = (k) => (tokens[k] ? `var(--ls-space-${tokens[k]})` : '0px');
  const line = tokens.lineHeight ?? tokens.textSize;
  if (['pill', 'control'].includes(tokens.radius) && !line && !tokens.controlSize) throw new Error(`${where}: around names a pill with no text and no size.`);
  return corner(tokens.radius, line ? pill(`var(--ls-leading-${line})`, space('paddingTop'), space('paddingBottom')) : tokens.controlSize && sizePill(`var(--ls-space-${tokens.controlSize})`));
}
/** A box with no text and a size (`controlSize`: a progress track) is a pill of that size: half of it times Roundness's
 * share. On the part itself it reads its own --k-size. */
const sizePill = (size = 'var(--k-size)') => `calc(${size} * var(--ls-pill-share) / 2)`;
const sized = (tokens) => tokens.controlSize && !tokens.textSize && !tokens.lineHeight;

/** The vocabulary: property → [scale it names, declarations]. Lines and the height are composed after, into box-shadow.
 * Focus is not here: one ring for every piece, drawn by kit/base.css. */
const PROPS = {
  background: ['colour', (v) => [['background-color', colour(v)]]],
  foreground: ['colour', (v) => [['color', colour(v)]]],
  // The corner and the side padding are also kept as --k-radius and --k-pad, so a piece nested inside can take
  // "outer corner minus padding".
  // A pill reads the part's own top and bottom padding, kept as --k-pad-top and --k-pad-bottom (never inherited).
  radius: ['radius', (v) => [['--k-radius', corner(v)], ['border-radius', 'var(--k-radius)']]],
  // A wrapper around pills is concentric: its corner is the named part's corner plus its own padding (the toggle track).
  around: ['part', null],
  paddingTop: ['space', (v) => [['--k-pad-top', `var(--ls-space-${v})`], ['padding-top', 'var(--k-pad-top)']]],
  paddingBottom: ['space', (v) => [['--k-pad-bottom', `var(--ls-space-${v})`], ['padding-bottom', 'var(--k-pad-bottom)']]],
  paddingX: ['space', (v) => [['--k-pad', `var(--ls-space-${v})`], ['padding-left', 'var(--k-pad)'], ['padding-right', 'var(--k-pad)']]],
  // The gap is also kept as --k-gap, so a child can sit closer than its siblings by the difference (a title over its text).
  gap: ['space', (v) => [['--k-gap', `var(--ls-space-${v})`], ['gap', 'var(--k-gap)']]],
  // A text step sets the size and the line, also kept as --k-font and --k-line: an icon takes its text's size, a box
  // beside one line of text (a checkbox) or an icon-only button its line. lineHeight overrides the step's line
  // wherever both are named, whatever the order.
  textSize: ['text', (v) => [['--k-font', `var(--ls-text-${v})`], ['font-size', 'var(--k-font)'], ['--k-line', `var(--ls-leading-${v})`], ['line-height', 'var(--k-line)']]],
  lineHeight: ['text', (v) => [['--k-line', `var(--ls-leading-${v})`], ['line-height', 'var(--k-line)']]],
  font: ['font', (v) => [['font-family', `var(--ls-font-${v})`]]],
  weight: ['weight', (v) => [['font-weight', `var(--ls-weight-${v})`]]],
  letterSpacing: ['tracking', (v) => [['letter-spacing', `var(--ls-tracking-${v})`]]],
  // A box with no text (a checkbox box, a switch track, an avatar, an icon) takes its size from the spacing scale, kept
  // as --k-size so structure can draw proportions from it (the switch: 1.75 wide). Text controls have no size: they
  // are their text's line plus their padding.
  controlSize: ['space', (v) => [['--k-size', `var(--ls-space-${v})`], ['inline-size', 'var(--k-size)'], ['block-size', 'var(--k-size)']]],
  borderColor: ['colour', null], borderWidth: ['border', null], shadow: ['shadow', null], material: ['material', null],
};
/** The vocabulary as lists, for tools that offer it (the viewer's Design tab): each property's scale, each scale's names
 * in order. `around` names a part, not a scale. */
export const VOCABULARY = Object.fromEntries(Object.entries(PROPS).map(([k, [scale]]) => [k, scale]));
export const NAMED = Object.fromEntries(Object.entries(NAMES).map(([k, set]) => [k, [...set]]));
const EDGE = ['borderColor', 'borderWidth', 'shadow', 'material'];
/** What a material draws, so a part that names one does not also name these at rest. Its height may be named: that
 * moves it on the ladder. */
const DRAWN = ['background', 'borderColor', 'borderWidth'];
/** The ring (::before, on the edge) and the rim (::after, one pixel inside): 1 px boxes masked down to their padding,
 * so they work over a translucent fill. */
const RINGS = [['::before', '0', 'ring'], ['::after', '1px', 'rim']];
const ringBox = (inset) => [['content', '""'], ['position', 'absolute'], ['inset', inset], ['padding', '1px'], ['border-radius', 'inherit'], ['pointer-events', 'none'],
  ['mask', 'linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0)'], ['mask-composite', 'exclude']];

/** A declaration's identity: its property on its element or pseudo-element. */
const key = ([k, , p]) => `${p}|${k}`;

/** Declarations as [property, value, pseudo-element or ''] for one part in one state. `heightOnly`: a modifier that
 * names only a height changes --k-shadow (and --k-raise) and leaves the box-shadow its part already composes. `around`:
 * the resting names of another part of the piece, by name, for a corner built around it. */
function declarations(tokens, where, state, { heightOnly = false, around = () => null } = {}) {
  const out = [];
  for (const [prop, value] of Object.entries(tokens).sort(([a], [b]) => (a === 'lineHeight') - (b === 'lineHeight'))) {
    const entry = Object.hasOwn(PROPS, prop) ? PROPS[prop] : null;
    if (!entry) throw new Error(`${where}: "${prop}" is not in the vocabulary.`);
    if (prop === 'around') {
      const inner = around(value);
      if (!inner) throw new Error(`${where}: around "${value}" names no part of this piece.`);
      if ('radius' in tokens) throw new Error(`${where}: it names a corner and a part to go around; name one or the other.`);
      const base = cornerOf(inner, where);
      out.push(['--k-radius', tokens.paddingTop ? `calc(${base} + var(--ls-space-${tokens.paddingTop}))` : base, ''], ['border-radius', 'var(--k-radius)', '']);
      continue;
    }
    if (!NAMES[entry[0]].has(value)) throw new Error(`${where}: ${prop} "${value}" names nothing in the theme.`);
    if (prop === 'radius' && sized(tokens)) { out.push(['--k-radius', corner(value, sizePill()), ''], ['border-radius', 'var(--k-radius)', '']); continue; }
    if (entry[1]) out.push(...entry[1](value).map(([k, v]) => [k, v, '']));
  }
  const m = tokens.material;
  if (m && m !== 'none') {
    if (state === 'rest') for (const k of DRAWN) if (k in tokens) throw new Error(`${where}: it names the material "${m}", which draws its ${k}; name one or the other.`);
    const at = `--ls-material-${m}`;
    if (!('background' in tokens)) out.push(['background-color', `var(${at}-${state === 'hover' ? 'hover' : 'fill'})`, '']);
    out.push(['position', 'relative', ''], ['backdrop-filter', `var(${at}-blur)`, '']);
    for (const [pseudo, inset, layer] of RINGS) out.push(...ringBox(inset).map(([k, v]) => [k, v, pseudo]), ['background', `var(${at}-${layer})`, pseudo]);
  } else if (m === 'none') {
    out.push(['backdrop-filter', 'none', ''], ...RINGS.map(([pseudo]) => ['background', 'none', pseudo]));
    if (!('background' in tokens)) out.push(['background-color', 'transparent', '']);
  }
  // Lines are drawn inside the box with box-shadow, so they take no room; the material's lines and the height follow. The height is the part's shadow step, else its material's.
  // A raise is one step above the resting height, whatever set it (a step, a material, a modifier), and only where the
  // motion profile lifts; the theme's --ls-raise-<height> says which.
  const step = tokens.shadow;
  if (step === 'raise') {
    if (state === 'rest') throw new Error(`${where}: shadow "raise" is a state's, one step above the rest; name a step at rest.`);
    out.push(['--k-shadow', 'var(--k-raise, var(--ls-raise-none))', '']);
  } else if (step !== undefined || m) {
    const h = step ?? 'none';
    const [now, up] = step === undefined && m !== 'none' ? [`var(--ls-material-${m}-shadow)`, `var(--ls-material-${m}-raise)`]
      : [h === 'none' ? CLEAR : `var(--ls-shadow-${h})`, `var(--ls-raise-${h})`];
    out.push(['--k-shadow', now, ''], ['--k-raise', up, '']);
  }
  if (EDGE.some((k) => k in tokens) && !(heightOnly && EDGE.every((k) => k === 'shadow' || !(k in tokens)))) {
    const layers = [];
    if (tokens.borderWidth && tokens.borderWidth !== 'none') layers.push(`inset 0 0 0 var(--ls-border-${tokens.borderWidth}) ${colour(tokens.borderColor ?? 'border')}`);
    if (m && m !== 'none') layers.push(`var(--ls-material-${m}-lines)`);
    layers.push(`var(--k-shadow, ${CLEAR})`);
    out.push(['box-shadow', layers.join(', ') || 'none', '']);
  }
  // One declaration per property: the last named wins (lineHeight over the line of textSize).
  const last = new Map(out.map((d, i) => [key(d), i]));
  return out.filter((d, i) => last.get(key(d)) === i);
}

const partOf = (spec, part) => (typeof spec.parts[part] === 'string' ? { sel: spec.parts[part] } : spec.parts[part]);
const variantSel = (spec, v) => (v === 'default' ? '' : spec.variants[v]);

/** Per variant, part and state, merged in this order: default rest, variant rest, default state, variant state. So a
 * state always beats rest, and a variant inherits every state the default defines. States come in STATES order. */
export function resolve(spec) {
  const out = {};
  const d = spec.assign.default ?? {};
  for (const v of ['default', ...Object.keys(spec.variants ?? {})]) {
    const own = v === 'default' ? {} : spec.assign[v] ?? {};
    out[v] = {};
    for (const part of Object.keys(spec.parts)) {
      out[v][part] = {};
      const named = new Set(['rest', ...Object.keys(d[part] ?? {}), ...Object.keys(own[part] ?? {})]);
      for (const s of named) if (!Object.hasOwn(STATES, s)) throw new Error(`${spec.name} ${v} ${part}: "${s}" is not a state.`);
      for (const s of Object.keys(STATES).filter((k) => named.has(k))) {
        out[v][part][s] = { ...d[part]?.rest, ...own[part]?.rest, ...(s === 'rest' ? {} : { ...d[part]?.[s], ...own[part]?.[s] }) };
      }
    }
  }
  return out;
}

function rule(selector, decls, state) {
  const body = ['', '::before', '::after'].map((pseudo) => {
    const own = decls.filter((d) => d[2] === pseudo);
    return own.length ? `${selector}${pseudo}{${own.map(([k, v]) => `${k}:${v}`).join(';')}}` : '';
  }).join('');
  if (!body) return '';
  return state === 'hover' ? `@media (hover:hover) and (pointer:fine){${body}}` : body;
}
/** What differs from `base`, plus every property in `also`. */
const changed = (decls, base, also = []) => {
  const was = new Map(base.map((d) => [key(d), d[1]]));
  const keep = new Set(also.map(key));
  return decls.filter((d) => was.get(key(d)) !== d[1] || keep.has(key(d)));
};

export function pieceCss(spec, theme) {
  const all = resolve(spec);
  const css = [];
  for (const [v, parts] of Object.entries(all)) {
    for (const [part, states] of Object.entries(parts)) {
      const p = partOf(spec, part);
      const where = (s) => `${spec.name} ${v} ${part} ${s}`;
      const opts = { around: (name) => (name !== part && parts[name]?.rest) || null };
      const parentOpts = { around: (name) => (name !== part && all.default[name]?.rest) || null };
      const rest = declarations(states.rest, where('rest'), 'rest', opts);
      const parentRest = v === 'default' ? [] : declarations(all.default[part].rest, where('rest'), 'rest', parentOpts);
      // A focused disabled element shows no focus: disabled rewrites whatever focus changed (an edge).
      const focus = states.focus ? changed(declarations(states.focus, where('focus'), 'focus', opts), rest) : [];
      for (const [s, tokens] of Object.entries(states)) {
        const decls = declarations(tokens, where(s), s, opts);
        const sel = p.own ? `${spec.root}${variantSel(spec, v)} ${p.sel}${STATES[s]}` : `${spec.root}${variantSel(spec, v)}${STATES[s]}${p.sel ? ` ${p.sel}` : ''}`;
        css.push(rule(sel, s === 'rest' ? changed(decls, parentRest) : changed(decls, rest, s === 'disabled' ? focus : []), s));
      }
    }
  }
  // Modifiers (sizes, shapes): rest only, after the variants.
  for (const [m, sel] of Object.entries(spec.modifiers ?? {})) {
    for (const [part, tokens] of Object.entries(spec.assignModifiers?.[m] ?? {})) {
      const p = partOf(spec, part);
      const decls = declarations(tokens, `${spec.name} ${m} ${part}`, 'rest', { heightOnly: true });
      css.push(rule(p.own ? `${spec.root}${sel} ${p.sel}` : `${spec.root}${sel}${p.sel ? ` ${p.sel}` : ''}`, decls, 'rest'));
    }
  }
  return css.filter(Boolean).join('\n');
}
