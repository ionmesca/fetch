// BRAND SOURCE (Fetch's, at the path the kit imports its brand from). In the kit this module is the kit's own brand
// adapter and reads a private brand checkout; here it is never copied (scripts/vendor-kit.mjs) and only hands over to
// Fetch's brand seam, ../../../brand/index.mjs, which picks the adapter. LOCAL PATCH: should go back to the kit, as the
// kit's own brand seam (VENDOR.json, `local`).
//   brandTable(names)   the brand tokens a theme names; empty, since brandTheme() takes the colours from the adapter
//   brandTheme(theme)   the kit's theme with the adapter's colour values and its font stack ("brand")
//   fontFamily, fontStack, fontFile(weight)
//   glyph(name)         an icon by the kit's name: { width, height, d, stroke? } (stroke: a hairline's width in its units)
//   brandLogos()        the marks the adapter adds to kit/logos.json; logoFile(source) reads one
import brand from '../../../brand/index.mjs';

export const brandName = brand.name;
export const fontFamily = brand.font.family;
export const fontStack = brand.font.stack;
export const fontFile = (weight) => brand.font.file(weight);
export const glyph = (name) => brand.glyph(name);
export const brandLogos = () => brand.logos;
export const logoFile = (source) => brand.logo(source);
export async function brandTable() { return {}; }

/** The theme with every colour slot's light and dark from the adapter (no brand token named) and the adapter's sans. */
export function brandTheme(theme) {
  const colors = {};
  for (const [slot, c] of Object.entries(theme.colors)) {
    const own = brand.colours[slot];
    if (!own) throw new Error(`The brand adapter "${brand.name}" has no colour for the theme's slot ${slot}.`);
    colors[slot] = { light: own.light, dark: own.dark, status: c.status };
  }
  return { ...theme, colors, fonts: { ...theme.fonts, sans: 'brand' } };
}
