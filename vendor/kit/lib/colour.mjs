// COLOUR. Fits a brand colour run onto theme slots (fitSlots): for each slot, the run's colour whose OKLab lightness
// is closest to a reference's. Reads a brand oklch() value as hex (oklchHex). For Node and the browser.

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** OKLab lightness (L) of a #RRGGBB colour. */
function lightness(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => lin(v / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
}

/** From `options`, the colour whose OKLab lightness is closest to `target`'s. */
const nearestByLightness = (options, target) => {
  const t = lightness(target);
  return options.reduce((best, c) => (Math.abs(lightness(c) - t) < Math.abs(lightness(best) - t) ? c : best));
};

/** A plain oklch() colour, `oklch(L% C H)`, as #RRGGBB (clipped to sRGB). */
export function oklchHex(value) {
  const m = /^oklch\(([\d.]+)% ([\d.]+) ([\d.]+)\)$/.exec(value);
  if (!m) throw new Error(`Not a plain oklch() colour: ${value}`);
  const L = m[1] / 100, a = m[2] * Math.cos((m[3] * Math.PI) / 180), b = m[2] * Math.sin((m[3] * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s];
  const byte = (c) => Math.round((c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055) * 255);
  return `#${rgb.map((c) => byte(Math.max(0, Math.min(1, c))).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/** `colors` with each of `slots` fitted to `run`: for each slot and mode, the run's colour nearest `reference`'s. */
export function fitSlots(colors, slots, run, reference) {
  const out = structuredClone(colors);
  for (const s of slots) for (const mode of ['light', 'dark']) out[s][mode] = nearestByLightness(run, reference[s][mode]);
  return out;
}

const channels = (hex) => { const n = parseInt(hex.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => lin(v / 255)); };
/** WCAG contrast ratio of two #RRGGBB colours, 1 to 21. */
export function contrast(a, b) {
  const lum = (hex) => { const [r, g, bl] = channels(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** OKLCH hue of a #RRGGBB colour, in degrees. */
export function hue(hex) {
  const [r, g, b] = channels(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return ((Math.atan2(0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s) * 180) / Math.PI + 360) % 360;
}
