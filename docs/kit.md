# Building with the vendored kit

For interaction and layout rules, read [Designing the page](design.md). For a new control, start with
the [component demos](../vendor/kit/components/) and check whether existing pieces work together.

## Add or adapt a control

1. Use the component's `demo.html` markup in [app/body.html](../app/body.html) or render it from
   [app/main.js](../app/main.js). Use a UI SDK primitive for behaviour where one exists.
2. Style with the theme's `--ls-…` names. A control takes its size from text and padding. Only boxes
   without text need an explicit size from the spacing scale. The theme owns colour, size, corners,
   shadows and easing. The pup's drawing has its own colours.
3. Put Fetch-specific layout or a missing component in [app/page.css](../app/page.css).
   Use a complete material class (`k-material-float`, `k-material-frost` or `k-material-glass`),
   `k-pill` for a pill (one line plus `--k-pill-pad` above and below) and `k-pill-around` for a padded
   wrapper. Use `@media (--phone)` for phone layout.
   Mark missing theme names with `Kit gap:` so a workaround stays visible. Record reusable gaps
   such as the phone shell, sheet or swiping cards in [OPEN.md](OPEN.md) for the upstream kit.
4. Check light and dark states, focus after redraw, and reduced motion. Follow the
   [contributor checks](../CONTRIBUTING.md) for the full page and the split build.

## Behaviour and focus

- Use the UI SDK's `data-checked`, `data-highlighted` and `data-open` hooks. See the
  [state map](../vendor/kit/lib/assign.mjs). Popups need their full styling in the top layer in both themes.
- Listen in the capture phase with `addEventListener('valuechange', fn, true)` because change events
  don't bubble. A toggle group's value is a list even for one choice.
- Replacing `innerHTML` loses component state. An inserted piece may take a frame to become focusable.
  Use `focusSoon()` from the [page helpers](../vendor/kit/lib/page.mjs) after a redraw.
- Use the kit's `animate()` or its `duration()` and `easing()` for motion. Respect a zero duration
  when the owner prefers reduced motion.
- For to-do edits, follow `createItemChanges` in [app/main.js](../app/main.js). It keeps the changed
  to-dos in snapshots, shows [Undo in a toast](../vendor/kit/components/toast/behaviour.js) and routes
  undo and redo (⌘Z and ⌘⇧Z) through the same save path. A toast alone cannot reverse an external action.

## Build and publish

[build/page.mjs](../build/page.mjs) calls [pack()](../vendor/kit/lib/pack.mjs) with the title, language,
body, CSS and entry script. Page CSS follows the kit's. The packer reads markup and scripts to include
component behaviour, UI SDK modules, the toast region, icons and logos. An unknown `ui-*` tag or
unmapped icon stops the build. Supply names computed at runtime in `pack({ icons })`.
Check [package.json](../package.json) for the UI SDK version.

The standalone HTML includes its own content security policy. The Claude artifact uses a fragment
split into `index.html` and [four app files](architecture.md). It relies on the host's policy.
Keep the empty `<meta property="csp-nonce">` so UI SDK uses constructed stylesheets.

## Fonts, icons and tool marks

Use the [brand interface](../brand/index.mjs) for assets. The [open adapter](../brand/open/index.mjs)
provides Figtree (Latin, weights 400, 500 and 700, with system fallback), Phosphor icons and tool marks.
Add new icon names to [icons.json](../brand/open/icons.json). Use `{{icon:name}}` and `{{logo:name}}`
in markup, or `icon()`, `logo()` and `logoLabel()` in scripts. Use `hasLogo()` to check availability
when a tool needs a text fallback.

Use logos only to identify the source. Check the [mark sources and owners](../brand/open/logos/NOTICE.md)
and keep [NOTICE](../NOTICE) current. Another edition supplies its own adapter through `FETCH_BRAND`
outside the repository.

## Changing the kit

`pnpm check` verifies the copy against [VENDOR.json](../vendor/kit/VENDOR.json). Direct edits fail
that check. Make shared fixes upstream and import them in a separate `vendor kit @<short sha>` commit
with `pnpm vendor:kit <kit checkout>`. The [import script](../scripts/vendor-kit.mjs) applies data changes
and wording substitutions (`WORDS`). The [patch](../vendor/kit.patch) carries the brand interface
and design fixes pending upstream. Record every affected file and its reason in the manifest.
