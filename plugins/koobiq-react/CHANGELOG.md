# Changelog

Releases of the `koobiq-react` Claude Code plugin. The plugin is versioned on its own, apart from `@koobiq/react-components`: users receive a change only when `version` in `.claude-plugin/plugin.json` changes.

A pull request that changes what users get (skills, the agent, scripts, the lint preset) bumps `version` and adds a section here; CI checks both. Tests, fixtures, the README and this file don't need a bump.

- **Patch**: fixes, fewer false positives, wording.
- **Minor**: new checks, options or references.
- **Major**: removed or renamed commands, options or rule ids, and incompatible changes to the report schema or the lint preset.

## 2.0.0

The plugin is renamed from `koobiq` to `koobiq-react`, so its name no longer clashes with the Koobiq MCP server in plugin and skill galleries. The marketplace keeps the name `koobiq-react`. Every command and agent moves to the new prefix: `/koobiq-react:review`, `/koobiq-react:upgrade`, `/koobiq-react:setup-lint`, `/koobiq-react:init`, `koobiq-react:reviewer` and `koobiq-react:guidelines`.

Claude Code rewrites an enabled `koobiq@koobiq-react` entry to `koobiq-react@koobiq-react` when the marketplace refreshes; if it reports that the plugin isn't cached, run `/plugin install koobiq-react@koobiq-react` once. A team that shares the plugin in `.claude/settings.json` re-runs `/koobiq-react:init --share`, which replaces the old plugin entry when the marketplace is not pinned. It keeps an existing marketplace source and `autoUpdate`; with a pinned `source.ref` it also keeps the legacy `koobiq@koobiq-react` entry and only enables `koobiq-react@koobiq-react`. A different catalog registered under `koobiq-react`, or a pinned marketplace where the new plugin entry is not configured, is reported as a conflict instead of writing settings. The `.koobiq/` lint preset keeps working.

- The plugin has a listing icon, `.claude-plugin/icon.png`.
- Tests and fixtures moved out of the plugin to `tools/plugin-tests/` in the repository. The installed plugin no longer carries them, and a marketplace added with `--sparse .claude-plugin plugins` no longer downloads them; the default marketplace clone still has the whole repository.

## 1.0.0

First release.

- `/koobiq:review`: reviews product code against the design system with the `koobiq-check` checker and `koobiq:reviewer` agents; `--fix`, `--deep`, `--all`, `--base`, `--offline`.
- `/koobiq:upgrade`: migration checklist for an upgrade of `@koobiq/react-components`.
- `/koobiq:setup-lint`: the ESLint and Stylelint preset (preset version 1).
- `/koobiq:init`: Koobiq rules in the product's `AGENTS.md` or `CLAUDE.md`; `--share` registers the marketplace for the team.
- `koobiq:guidelines`: the rules Claude follows when it writes UI with Koobiq.
- The `koobiq-check` report follows `scripts/koobiq-check.schema.json` (schema version 1).
