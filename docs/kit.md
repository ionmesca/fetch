# Building with the vendored kit

For contributors changing how the page is drawn. The page is built from a design kit that lives upstream and is copied
into `vendor/kit/` ([architecture.md](architecture.md), the vendored kit). This file says how the page uses it. How the
page should look and behave: [design.md](design.md).

## The kit as a module

The page reaches the kit through a small interface:

| Where | What the page uses |
| --- | --- |
| `vendor/kit/lib/pack.mjs` | `pack({ title, lang, body, css, script, icons })`: one self-contained page (used by `build/page.mjs` only) |
| `vendor/kit/lib/page.mjs` | `createChanges`, `icon`, `logo`, `hasLogo`, `focusSoon`, `animate`, `duration`, `easing` (imported by `app/main.js`) |
| `vendor/kit/components/toast/behaviour.js` | `toast()` |
| `vendor/kit/components/<name>/demo.html` | each piece's markup, copied into `app/body.html` or drawn by `app/main.js` as written |
| the theme's names | `var(--ls-…)` custom properties for every colour, size, corner, shadow and timing |

What it hides is most of the page's weight: the theme and its generated CSS, each piece's styles and behaviour, the UI
SDK modules a page's `ui-*` tags need, the icons and marks the page draws, and the page's Content-Security-Policy.

## Rules for building

- **A piece names, the theme decides.** A piece assigns scale names (`background: neutral-1`, `radius: m`); literal
  values exist only in the theme. The page's own CSS (`app/page.css`) follows the same rule: no literal colour, size,
  corner, shadow or easing. The pup's colours are the one exception, since they belong to a drawing.
- **A missing name is a gap.** Say so where the CSS works around it (`app/page.css` marks each one `Kit gap:`); do not
  invent a value or grow the vocabulary quietly.
- **A control is its text plus its padding.** Only boxes with no text name a size, on the spacing scale.
- **Brand values come through the brand seam** (`brand/index.mjs`). Never copy in a hex, a font file or an icon path by
  hand.
- **Pieces that behave run on UI SDK** (`@ui-sdk/web@0.1.0-beta.20`, pinned in `package.json`). Plain pieces are HTML
  and CSS.

## Packing the page

`build/page.mjs` calls `pack()` once per page it writes:

```js
const html = await pack({ title: 'Fetch', lang: 'en-GB', body, css, script: '/abs/path/to/entry.mjs' });
```

`body` is the page's markup (`{{icon:name}}` and `{{logo:name}}` filled), `css` its own CSS (it comes after the kit's;
`@media (--phone)` is the kit's phone width), `script` its entry module. `pack()` reads the markup and the script and
adds each piece's behaviour (by its class), the UI SDK module of each `ui-*` tag, the toast region, the icons and logos
the script draws, and the CSP. It stops, naming the cause, on a `ui-*` tag no UI SDK module defines or an icon the brand
cannot draw. A name the script works out at run time goes in `pack({ icons })`.

`build/page.mjs` then splits the packed page into `index.html` and four files ([architecture.md](architecture.md), the
page bundle).

## The page's script

From `vendor/kit/lib/page.mjs`:

- `createChanges({ read, write, render })` for every change a person makes: Undo in one toast, with ⌘Z and ⌘⇧Z.
- `icon(name)`, `logo(name)` and `hasLogo(name)` for markup the script draws.
- `focusSoon(target)` to put focus back after a redraw.
- `animate()`, `duration()` and `easing()` for motion the script runs; they follow the theme's timings and return no
  motion when the person asked for reduced motion.

## Drawing what the kit lacks (a quirk)

1. Look for a piece or a composition of pieces first (`vendor/kit/components/`).
2. If nothing fits, write its CSS in `app/page.css` with theme names only. A surface takes a material whole with its
   class (`k-material-float`, `k-material-frost`, `k-material-glass`). A layout that changes on a phone uses
   `@media (--phone)`. A pill is `k-pill` (its line plus `--k-pill-pad` above and below); a box that wraps pills with
   padding is `k-pill-around`.
3. Behaviour comes from a UI SDK primitive where one exists.
4. A quirk the kit should hold (the phone shell, the sheet, the swiping cards) is listed in [OPEN.md](OPEN.md) as a kit
   gap and goes upstream.

## UI SDK, in practice

- Style from the `data-*` hooks UI SDK sets (`data-checked`, `data-highlighted`, `data-open`); the state map is in
  `vendor/kit/lib/assign.mjs`.
- Change events do not bubble. Listen in the capture phase: `addEventListener('valuechange', fn, true)`.
- Setting `innerHTML` on a component loses its state. A piece inserted by `innerHTML` makes itself focusable a frame
  later: put focus back with `focusSoon()`.
- Popups (menu, select, popover, tooltip) render in the top layer and need their full styling there, light and dark.
- A toggle group's `value` is a list, even with one choice.
- Under the page's strict CSP, the empty `<meta property="csp-nonce">` makes UI SDK use constructed stylesheets.

## Fonts, icons and tool marks

All of them come through the brand seam; the open adapter in `brand/open/` is the only one in this repository, and
every work it hands a build is listed in [NOTICE](../NOTICE).

- **Text:** Figtree (SIL OFL 1.1), Latin subset, weights 400, 500 and 700. Other characters fall back to the system
  font.
- **Icons:** Phosphor Regular (MIT). The page asks for an icon by the kit's name; `brand/open/icons.json` maps each name
  to a Phosphor glyph. A new icon name needs a line there, or `pack()` stops.
- **Tool marks:** Simple Icons (CC0 1.0) and the kit's own CC0 marks in `vendor/kit/kit/logos/`. A tool with no mark
  (Slack, today) shows its name alone. The marks stay their owners' trademarks: show one only to say which tool a
  thing came from.

A build with another brand points `FETCH_BRAND` at an adapter module outside this repository.

## Changing the kit

`vendor/kit/` is never edited by hand: `pnpm check` runs `node scripts/vendor-kit.mjs --verify`, which fails when a
file differs from `VENDOR.json`. A change goes to the upstream kit first and comes here with
`pnpm vendor:kit <kit checkout>`, in a commit of its own titled `vendor kit @<short sha>`. Fetch's local changes are
recorded in three places in `scripts/vendor-kit.mjs` and `vendor/kit.patch`: the data changes (the open palette, the
marks it keeps), the rewordings (`WORDS`), and the patch: the brand seam's code, and design fixes decided for Fetch that
wait for the kit (the Chip, the menu's focus ring, the control corner on fields). `VENDOR.json` lists every file they
touch, with why.
