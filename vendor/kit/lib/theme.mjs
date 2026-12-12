// THEME. The theme is named scales (kit/themes/app.json), every value typed. Two calls, for Node and the browser:
//   themeCss(theme, brand)       every scale as a CSS variable: light on :root, dark for the computer's setting and for
//                                data-theme="dark"
//   validateTheme(theme, brand)  everything wrong with a theme, in plain words, or []
// Shadows are one ladder by height above the page (s controls, m a card, l what pops over content, xl a dialog or a
// drawer), soft layers in one colour per mode. Materials (frost, glass…) are a fill, a hover fill, an outer ring and an
// inner rim (gradients), edge lines (hairlines drawn as inset shadows), the ladder step they sit at, and a blur; their
// colours name slots (or white and black) with an alpha, so Accent and Primary action reach them.
// `brand(name, mode)` returns a brand token's value or null (lib/brand-source.mjs, or a table built from it).
// No string from a theme reaches the stylesheet as written: colours are hex, fonts are ids of the stacks below, shadows
// are numbers, and every name is one of the kit's. THEME (the schema) says all of it; validateTheme only walks it.

import { PROFILE_NAMES } from './motion.mjs';
import { fontStack } from './brand-source.mjs'; // LOCAL PATCH (Fetch): the brand's stack

export const STEPS = {
  text: ['xxs', 'xs', 's', 'm', 'l', 'xl', 'xxl'],
  spacing: ['zero', 'xxs', 'xs', 's', 'm', 'l', 'xl', 'xxl'],
  radius: ['zero', 'xs', 's', 'm', 'l', 'xl', 'full'],
  borders: ['none', 's', 'm', 'l'],
  shadows: ['s', 'm', 'l', 'xl'],
  weights: ['regular', 'medium', 'heavy'],
  tracking: ['tight', 'normal', 'wide'],
  fonts: ['sans', 'mono'],
  materials: ['frost', 'float', 'tray', 'glass', 'glass-action', 'glass-accent', 'glass-danger'],
};
/** The colour slots every theme defines, no more and no fewer. */
export const SLOTS = ['accent', 'accent-soft', 'on-accent', ...Array.from({ length: 10 }, (_, i) => `neutral-${i + 1}`),
  ...['success', 'warning', 'danger', 'cat-1', 'cat-2'].flatMap((k) => [k, `${k}-soft`]), 'on-success'];
/** What a colour inside a material or a shadow may name: a slot, the primary action, or plain white and black. */
export const COLOUR_NAMES = [...SLOTS, 'action', 'white', 'black'];
/** The font stacks a theme may pick, by id. */
export const FONT_STACKS = {
  brand: fontStack, // LOCAL PATCH (Fetch): the brand adapter's sans
  'system-sans': 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
  'system-mono': 'ui-monospace, "SF Mono", Menlo, monospace',
};

/* ---------- the schema ---------- */
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const join = (at, k) => (at ? `${at}.${k}` : k);
const T = {
  num: (min, max) => (v, at, e) => { if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) e.push(`${at} must be a number from ${min} to ${max}.`); },
  hex: (v, at, e) => { if (typeof v !== 'string' || !HEX.test(v)) e.push(`${at} must be a hex colour like #3446D4.`); },
  bool: (v, at, e) => { if (typeof v !== 'boolean') e.push(`${at} must be true or false.`); },
  oneOf: (list) => (v, at, e) => { if (!list.includes(v)) e.push(`${at} must be one of: ${list.join(', ')}.`); },
  match: (re, what) => (v, at, e) => { if (typeof v !== 'string' || !re.test(v)) e.push(`${at} must be ${what}.`); },
  list: (type, max, min = 0) => (v, at, e) => { if (!Array.isArray(v) || v.length > max || v.length < min) return e.push(`${at} must be a list of ${min ? `${min} to ${max}` : `at most ${max}`}.`); v.forEach((x, i) => type(x, `${at}.${i}`, e)); },
  tuple: (types) => (v, at, e) => { if (!Array.isArray(v) || v.length !== types.length) return e.push(`${at} must be ${types.length} numbers.`); types.forEach((t, i) => t(v[i], `${at}.${i}`, e)); },
  obj: (shape, optional = []) => (v, at, e) => {
    if (!isMap(v)) return e.push(`${at || 'The theme'} must be an object.`);
    for (const [k, t] of Object.entries(shape)) {
      if (Object.hasOwn(v, k)) t(v[k], join(at, k), e);
      else if (!optional.includes(k)) e.push(`${join(at, k)} is missing.`);
    }
    for (const k of Object.keys(v)) if (!Object.hasOwn(shape, k)) e.push(`${join(at, k)} is not part of a theme.`);
  },
};
const steps = (key, type) => T.obj(Object.fromEntries(STEPS[key].map((s) => [s, type])));
const STATUS = T.oneOf(['exploring', 'final']);
const NAMED = T.oneOf(COLOUR_NAMES);
/** A step of the ladder: layers outside the box, in the ladder's colour. */
const LIFT = T.obj({ x: T.num(-200, 200), y: T.num(-200, 200), blur: T.num(0, 400), spread: T.num(-200, 200), alpha: T.num(0, 1) });
/** A material's edge line: a hairline drawn as a shadow, usually inside the box, in a named colour. */
const LINE = T.obj({ x: T.num(-200, 200), y: T.num(-200, 200), blur: T.num(0, 400), spread: T.num(-200, 200), colour: NAMED, alpha: T.num(0, 1), inset: T.bool }, ['inset']);
/** What the control corner may be: a corner step, or a pill (half the control's height, moving with Roundness). */
export const CONTROL_CORNERS = [...STEPS.radius, 'pill'];
/** The step a material sits at: one of the ladder's, or none (flat). */
export const HEIGHTS = ['none', ...STEPS.shadows];
const EASING = T.tuple([T.num(0, 1), T.num(-2, 3), T.num(0, 1), T.num(-2, 3)]);
const MODES = (type) => T.obj({ light: type, dark: type });
/** A colour inside a material: a name at an alpha, optionally mixed over a second name (opaque, then). */
const REF = T.obj({ colour: NAMED, alpha: T.num(0, 1), over: NAMED }, ['over']);
const GRADIENT = T.obj({ angle: T.num(0, 360), stops: T.list(T.obj({ colour: NAMED, alpha: T.num(0, 1), at: T.num(-50, 150), over: NAMED }, ['over']), 6, 2) });
const MATERIAL = T.obj({ fill: MODES(REF), hover: MODES(REF), ring: MODES(GRADIENT), rim: MODES(GRADIENT), lines: MODES(T.list(LINE, 4)), edge: T.num(0, 200), shadow: T.oneOf(HEIGHTS), blur: T.num(0, 60) }, ['hover', 'ring', 'rim', 'lines']);
const SCALES = {
  text: steps('text', T.obj({ size: T.num(6, 200), line: T.num(6, 240) })),
  spacing: steps('spacing', T.num(0, 200)),
  radius: steps('radius', T.num(0, 9999)),
  borders: steps('borders', T.num(0, 16)),
  shadows: T.obj({ colour: MODES(NAMED), ...Object.fromEntries(STEPS.shadows.map((k) => [k, MODES(T.list(LIFT, 6))])) }),
  weight: T.num(100, 900),
  edge: T.num(0, 200),
};
const THEME = T.obj({
  id: T.match(/^[a-z][a-z0-9-]{0,40}$/, 'lower-case letters, digits and hyphens'),
  name: T.match(/^[\w .,'()-]{1,60}$/, 'a short plain name'),
  status: STATUS,
  colors: T.obj(Object.fromEntries(SLOTS.map((s) => [s, T.obj({ light: T.hex, dark: T.hex, status: STATUS, brand: T.match(/^--[a-z0-9-]+$/, 'a brand token name'), use: T.oneOf(['own', 'brand']) }, ['brand', 'use'])]))),
  fonts: steps('fonts', T.oneOf(Object.keys(FONT_STACKS))),
  weights: steps('weights', SCALES.weight),
  text: SCALES.text,
  tracking: steps('tracking', T.num(-0.2, 0.5)),
  spacing: SCALES.spacing,
  radius: SCALES.radius,
  // A pill's corner is half its height times this share (1 a pill, 0 square). It moves with Roundness like the corners,
  // and is saved in the baseline, so a saved Roundness keeps its pills.
  pillShare: T.num(0, 1),
  // Two line colours: `color` for hairlines between things (separators, table rows, cards' edges), `field` for the edge
  // of a field a person types into or picks from, which must reach 3:1 against its card.
  border: T.obj({ widths: SCALES.borders, color: T.oneOf(SLOTS), field: T.oneOf(SLOTS) }),
  // The backdrop behind a dialog or a drawer: per mode, the darkest neutral there at an alpha, so it always dims.
  scrim: MODES(REF),
  // Quiet fills for flat controls (hover, then press; the toggle thumb): per mode, a mid or light slate step at an alpha
  // strong enough to keep its hue, never the ink thinned out (kit/foundations.md, Colours).
  quiet: MODES(REF), quietStrong: MODES(REF),
  // The fill of a mark raised from a quiet track (the toggle group's thumb): per mode, lighter than the track it sits in,
  // so with its s shadow it reads as lifted: white in light, a light slate step in dark.
  raised: MODES(REF),
  shadows: SCALES.shadows,
  materials: steps('materials', MATERIAL),
  motion: T.obj({
    profile: T.oneOf([...PROFILE_NAMES, 'custom']), duration: T.num(0, 2000), durationLarge: T.num(0, 2000), easing: EASING, easingLarge: EASING,
    hoverIn: T.num(0, 2000), hoverOut: T.num(0, 2000), pressDistance: T.num(0, 4), popupScale: T.num(0.8, 1), hoverLift: T.bool,
    travel: T.num(0, 2000), travelEasing: EASING, travelStretch: T.num(0, 200),
  }),
  // The corner of every control that is a pill by choice (button, toggle group, toast): a corner step, a pill, or full.
  settings: T.obj({ primaryAction: T.oneOf(['ink', 'accent']), controlRadius: T.oneOf(CONTROL_CORNERS) }),
  character: T.obj({
    pad: T.obj({ x: T.num(-1, 1), y: T.num(-1, 1) }),
    roundness: T.num(0, 200),
    // The baseline mirrors the theme's own shape, key for key, for the values the pad and Roundness move.
    baseline: T.obj({ text: SCALES.text, spacing: SCALES.spacing, radius: SCALES.radius, pillShare: T.num(0, 1), border: T.obj({ widths: SCALES.borders }), weights: T.obj({ medium: SCALES.weight, heavy: SCALES.weight }), shadows: SCALES.shadows, materials: steps('materials', T.obj({ edge: SCALES.edge })) }),
  }),
});

/** A brand value the stylesheet may carry: a hex colour or a plain oklch() colour, nothing else. */
const BRAND_COLOUR = /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})|oklch\(\d+(?:\.\d+)?% \d+(?:\.\d+)? \d+(?:\.\d+)?\))$/i;

export function validateTheme(t, brand) {
  const e = [];
  THEME(t, '', e);
  if (e.length) return e;
  for (const [name, c] of Object.entries(t.colors)) {
    const at = `colors.${name}`;
    if (c.brand !== undefined && !BRAND_COLOUR.test(brand(c.brand, 'light') ?? '')) e.push(`${at}: ${c.brand} is not a brand colour.`);
    if (c.use === 'brand' && !c.brand) e.push(`${at} uses the brand but names no brand token.`);
    // The brand's rule, kept here: a colour is hand-picked only while exploring; a final colour is the brand's.
    if (c.status === 'final' && c.use !== 'brand') e.push(`${at}: a final colour comes from the brand. Switch it to the brand's value, or keep it exploring.`);
  }
  return e;
}

/* ---------- CSS ---------- */
/** A lookup over a table of { name: { light, dark } }, for code that cannot read the brand checkout. */
export const brandLookup = (table) => (name, mode = 'light') => (Object.hasOwn(table, name) ? table[name][mode] ?? null : null);

/** A colour slot's value in a mode. In use "brand", the brand token's; where the brand's dark equals its light (a plain
 * ramp step), dark keeps the slot's own value rather than paint a light colour on a dark page. */
export function slotValue(slot, mode, brand) {
  const own = slot[mode];
  if (slot.use !== 'brand' || !slot.brand) return own;
  const ok = (v) => (v && BRAND_COLOUR.test(v) ? v : null);
  const light = ok(brand(slot.brand, 'light'));
  if (mode === 'light') return light ?? own;
  const dark = ok(brand(slot.brand, 'dark'));
  return dark && dark !== light ? dark : own;
}

const len = (n) => (n === 0 ? '0' : `${n}px`);
const rem = (px) => `${Math.round((px / 16) * 100000) / 100000}rem`;
/** Phone widths, where a field's text steps up to m. The one breakpoint the theme writes. */
export const PHONE = '(max-width: 640px)';
const named = (n) => (n === 'white' ? '#fff' : n === 'black' ? '#000' : `var(--ls-${n})`);
const pct = (a) => `${Math.round(a * 10000) / 100}%`;
/** A named colour at an alpha (times `scale`, at most 1), or mixed over another name. */
export function refCss({ colour, alpha, over }, scale = 1) {
  const a = Math.min(1, alpha * scale);
  if (over) return `color-mix(in srgb, ${named(colour)} ${pct(a)}, ${named(over)})`;
  return a >= 1 ? named(colour) : a <= 0 ? 'transparent' : `color-mix(in srgb, ${named(colour)} ${pct(a)}, transparent)`;
}
const gradientCss = (g, scale) => (g ? `linear-gradient(${g.angle}deg, ${g.stops.map((s) => `${refCss(s, scale)} ${s.at}%`).join(', ')})` : 'none');

/** Shadow layers as CSS: a ladder step's (in the ladder's `colour`) or a material's lines (each naming its own, its
 * alpha times `scale`, the material's edge strength). Spread is left out when it is 0. No layers is a clear shadow
 * rather than `none`, so the value can stand inside a list (`var(--ls-material-x-lines), var(--k-shadow)`). */
export function shadowCss(layers, colour, scale = 1) {
  if (!layers?.length) return CLEAR;
  return layers.map((l) => `${l.inset ? 'inset ' : ''}${len(l.x)} ${len(l.y)} ${len(l.blur)}${l.spread ? ` ${len(l.spread)}` : ''} ${refCss({ colour: l.colour ?? colour, alpha: l.alpha }, scale)}`).join(', ');
}
/** The same ladder step as a filter: one drop-shadow per layer, for a shape that is not a box (a chip's sticker, whose
 * outline follows its emoji, icon or picture). Ladder layers have no spread, so nothing is lost. */
const dropCss = (layers, colour) => (layers?.length ? layers.map((l) => `drop-shadow(${len(l.x)} ${len(l.y)} ${len(l.blur)} ${refCss({ colour, alpha: l.alpha })})`).join(' ') : 'none');
/** A clear shadow: what "none" draws, so it can stand inside a list. */
export const CLEAR = '0 0 #0000';
/** A height on the ladder (or none) as the value that draws it. */
const heightCss = (h) => (h === 'none' ? CLEAR : `var(--ls-shadow-${h})`);

/** A material's variables in one mode: fill, hover fill, ring, rim and lines (and, once, its blur and its step). The
 * edge strength scales the ring's, rim's and lines' alphas. Its shadow is a ladder step, never layers of its own; -raise is
 * that step raised by a hover. */
function materialVars(theme, mode, out) {
  for (const k of STEPS.materials) {
    const m = theme.materials[k], at = `--ls-material-${k}`, edge = m.edge / 100;
    out.push([`${at}-fill`, refCss(m.fill[mode])], [`${at}-hover`, refCss((m.hover ?? m.fill)[mode])], [`${at}-ring`, gradientCss(m.ring?.[mode], edge)],
      [`${at}-rim`, gradientCss(m.rim?.[mode], edge)], [`${at}-lines`, shadowCss(m.lines?.[mode], undefined, edge)]);
    if (mode === 'light') out.push([`${at}-blur`, m.blur > 0 ? `blur(${m.blur}px)` : 'none'], [`${at}-shadow`, heightCss(m.shadow)], [`${at}-raise`, `var(--ls-raise-${m.shadow})`]);
  }
}

function vars(theme, mode, brand) {
  const out = [];
  // The schema's names, never the object's own keys: nothing outside the contract reaches the stylesheet.
  for (const name of SLOTS) out.push([`--ls-${name}`, slotValue(theme.colors[name], mode, brand)]);
  out.push(['--ls-scrim', refCss(theme.scrim[mode])], ['--ls-quiet', refCss(theme.quiet[mode])], ['--ls-quiet-strong', refCss(theme.quietStrong[mode])], ['--ls-raised', refCss(theme.raised[mode])]);
  const shadows = () => {
    for (const k of STEPS.shadows) out.push([`--ls-shadow-${k}`, shadowCss(theme.shadows[k][mode], theme.shadows.colour[mode])], [`--ls-drop-${k}`, dropCss(theme.shadows[k][mode], theme.shadows.colour[mode])]);
    materialVars(theme, mode, out);
  };
  // The focus ring on an ink surface (the toast, whose fill is the other mode's ground): the accent made for that ground,
  // the other mode's, so the one ring keeps 3:1 there. A piece sets it as its ring's colour; nothing else changes.
  const other = mode === 'light' ? 'dark' : 'light';
  out.push(['--ls-focus-on-ink', slotValue(theme.colors.accent, other, brand)]);
  // The same for a status mark on that surface (the toast's success and error icons): the other mode's green and red.
  for (const k of ['success', 'danger']) out.push([`--ls-${k}-on-ink`, slotValue(theme.colors[k], other, brand)]);
  if (mode === 'dark') { shadows(); return out; }
  // Derived colours: the primary action and its ink, the accent line on focus and open (its strength moves with Bold), the line colour.
  const accent = theme.settings.primaryAction === 'accent';
  out.push(['--ls-action', `var(--ls-${accent ? 'accent' : 'neutral-10'})`], ['--ls-on-action', `var(--ls-${accent ? 'on-accent' : 'neutral-1'})`]);
  out.push(['--ls-border-color', `var(--ls-${theme.border.color})`], ['--ls-field-border', `var(--ls-${theme.border.field})`]);
  // The focus ring, one treatment everywhere: a solid line of the accent, as wide as the large border, that far outside
  // the box (or inside it, for an item that sits in a track). kit/base.css draws it on :focus-visible.
  out.push(['--ls-focus-ring', 'var(--ls-border-l) solid var(--ls-accent)'], ['--ls-focus-offset', 'var(--ls-border-l)']);
  // Pills: a pill's corner is half its own height times the theme's pill share (1 a pill, 0 square), which Roundness moves.
  // The control corner is a step, or, as a pill, left unset (initial), so each control falls back to its own pill.
  out.push(['--ls-pill-share', `${theme.pillShare}`]);
  out.push(['--ls-radius-control', theme.settings.controlRadius === 'pill' ? 'initial' : `var(--ls-radius-${theme.settings.controlRadius})`]);
  shadows();
  for (const k of STEPS.fonts) out.push([`--ls-font-${k}`, FONT_STACKS[theme.fonts[k]]]);
  for (const k of STEPS.weights) out.push([`--ls-weight-${k}`, theme.weights[k]]);
  // Text sizes and line heights in rem (16 px to one), so a reader's larger browser text grows them; spacing stays px.
  for (const k of STEPS.text) out.push([`--ls-text-${k}`, rem(theme.text[k].size)], [`--ls-leading-${k}`, rem(theme.text[k].line)]);
  // The text a person types into or picks in (a field, a select's value, a date): s, and m on a phone (PHONE), since
  // iOS zooms the page into any field under 16 px.
  out.push(['--ls-text-input', 'var(--ls-text-s)'], ['--ls-leading-input', 'var(--ls-leading-s)']);
  for (const k of STEPS.tracking) out.push([`--ls-tracking-${k}`, `${theme.tracking[k]}em`]);
  for (const k of STEPS.spacing) out.push([`--ls-space-${k}`, `${theme.spacing[k]}px`]);
  for (const k of STEPS.radius) out.push([`--ls-radius-${k}`, `${theme.radius[k]}px`]);
  for (const k of STEPS.borders) out.push([`--ls-border-${k}`, `${theme.border.widths[k]}px`]);
  // Motion: small and large, hover in and out, the press, the popup's opening scale, and travel: a selection mark moving
  // to its new place, the trailing edge a stretch behind the leading one. Spinners stop when motion is off.
  // A hover raises a part one step above its resting height: --ls-raise-<height> is the step above where the profile
  // lifts (the top step stays the top), and the same height where it does not (the hover is a colour shift only).
  const m = theme.motion;
  out.push(['--ls-duration', `${m.duration}ms`], ['--ls-duration-large', `${m.durationLarge}ms`], ['--ls-ease', `cubic-bezier(${m.easing.join(',')})`],
    ['--ls-ease-large', `cubic-bezier(${m.easingLarge.join(',')})`], ['--ls-hover-in', `${m.hoverIn}ms`], ['--ls-hover-out', `${m.hoverOut}ms`],
    ['--ls-press', `${m.pressDistance}px`], ['--ls-popup-scale', `${m.popupScale}`],
    ...HEIGHTS.map((h, i) => [`--ls-raise-${h}`, heightCss(m.hoverLift ? HEIGHTS[Math.min(i + 1, HEIGHTS.length - 1)] : h)]),
    ['--ls-travel', `${m.travel}ms`], ['--ls-travel-ease', `cubic-bezier(${m.travelEasing.join(',')})`], ['--ls-travel-stretch', `${m.travelStretch}ms`],
    ['--ls-spin', m.durationLarge > 0 ? 'k-spin' : 'none']);
  return out;
}

const block = (list) => list.map(([k, v]) => `${k}:${v}`).join(';');

export function themeCss(theme, brand) {
  const dark = block(vars(theme, 'dark', brand));
  return [
    `:root{${block(vars(theme, 'light', brand))}}`,
    `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){${dark};color-scheme:dark}}`,
    `:root[data-theme="dark"]{${dark};color-scheme:dark}`,
    `@media ${PHONE}{:root{--ls-text-input:var(--ls-text-m);--ls-leading-input:var(--ls-leading-m)}}`,
    // Last, so it wins wherever this sheet is laid (a page, or the viewer's repaint over the saved sheet).
    '@media (prefers-reduced-motion:reduce){:root{--ls-press:0px;--ls-popup-scale:1;--ls-spin:none;--ls-travel:0ms;--ls-travel-stretch:0ms}}',
  ].join('\n');
}

/** Every CSS variable a theme defines. */
export const themeVarNames = (theme) => vars(theme, 'light', () => null).map(([k]) => k);
