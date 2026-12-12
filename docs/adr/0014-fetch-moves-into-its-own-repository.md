---
status: accepted
---

# Fetch moves into its own repository, as a plugin marketplace

Fetch grew up inside a private design-kit repository, beside licensed fonts and icons, one person's private record and
the kit's own experiments, so it could not be shared outside the company that holds those licences. On 11 December
2026 it moved into a repository of its own, with a fresh history (none of the old commits, which hold private and
licensed material), to be opened once a licence is chosen.

The repository is a Claude Code plugin marketplace: `.claude-plugin/marketplace.json` at the root lists one plugin,
`fetch`, at `./plugins/fetch`. Claude Code copies only the plugin's folder to a person's machine, so the source, tests
and dev dependencies stay out of what people install, and the built page files are committed inside the plugin with
their hash list. The plugin's `version` pins what people get: a commit that does not raise it reaches nobody.

The plugin has two skills, `setup` and `update` (`/fetch:setup`, `/fetch:update`), with model invocation on and no
command wrappers: Claude Code prefers skills for new plugins, and a skill is already a command.

The design kit comes in as a vendored copy (`vendor/kit/`, with `VENDOR.json`), changed here only by the brand seam,
the open palette and neutral wording, each recorded with its reason. Fonts, icons and colours enter only through the
brand seam, whose one adapter here is openly licensed ([0012](0012-open-fonts-and-icons-through-a-brand-seam.md)).

## Considered Options

- Opening the kit as its own repository and depending on it: the kit carries a company's brand adapter and is not
  this project's to open. Vendoring a slice keeps Fetch buildable on its own.
- Keeping command wrappers (`commands/`) beside the skills: they duplicated the skills' names and descriptions.

## Consequences

- The kit changes upstream first and is re-vendored in a commit of its own; `pnpm check` fails on a vendored file
  edited by hand.
- Names that live in people's published pages and stored state keep their old spelling
  ([0011](0011-legacy-names-stay-recognised.md)).
- The landing page and the worst-case datasets stayed behind; each is an item in
  [OPEN.md](../OPEN.md).
