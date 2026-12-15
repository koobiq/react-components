# Koobiq plugin for Claude Code

Notes for maintainers. The user guide is [docs/13-claude-code-plugin.mdx](../../docs/13-claude-code-plugin.mdx), published at https://react.koobiq.io/?path=/docs/ai-claude-code-plugin--docs.

The plugin reviews **product code** that uses `@koobiq/react-components`; it is not a reviewer for this repository. The marketplace (`koobiq-react`) is [.claude-plugin/marketplace.json](../../.claude-plugin/marketplace.json) at the repository root.

## Layout

| Path                         | What it holds                                                                                                                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.claude-plugin/plugin.json` | The manifest, with the plugin's own `version` (see [Releases](#releases))                                                                                           |
| `.claude-plugin/icon.png`    | The listing icon: square PNG, 512–2048 px, rendered from the Koobiq mark in `.storybook/public/favicon.svg`                                                         |
| `agents/reviewer.md`         | `koobiq-react:reviewer`, the read-only agent that `/koobiq-react:review` delegates batches to                                                                       |
| `skills/`                    | `review`, `upgrade`, `setup-lint`, `init` (slash commands) and `guidelines` (model-invoked only) with its `references/`                                             |
| `lint/koobiq-core.mjs`       | Knowledge extraction from the installed `@koobiq/*` packages and every rule decision. The checker and both lint presets use it, and products get a copy             |
| `lint/*.koobiq.mjs`          | The ESLint and Stylelint presets that `/koobiq-react:setup-lint` copies into a product's `.koobiq/`                                                                 |
| `scripts/`                   | `koobiq-check` (the deterministic checker) with the JSON Schema of its report, `koobiq-review-prep`, `koobiq-upgrade`, `setup-lint`, `init-agents` and their `lib/` |

## Conventions

- **One rule registry.** Every finding id lives in `RULES` in `lint/koobiq-core.mjs`, with its category, default severity and detector (`script`, `agent` or `both`). Skills, references, the agent and the presets refer to these ids; `references.test.mjs` fails on an unknown id or an undocumented agent rule.
- **No dependencies.** Scripts are ESM on Node.js 18.17+ with `node:` built-ins only. TypeScript is borrowed from the product when it has one; without it the checker falls back to a regex parser.
- **Read the installed packages, not this repository.** Products run whatever version they installed, so knowledge comes from `node_modules` at run time.
- **Never crash a run.** A failing check lands in `meta.skipped` or `meta.errors` of the report.

## Contract with the design system

These details of the built `@koobiq/react-components` are parsed by the plugin. Changing one of them breaks it, and `real.test.mjs` catches that when `KOOBIQ_DS_DIR` points at a build:

- the `deprecate()` message format: `'<Component>: the "<prop>" prop is deprecated. Use "<replacement>" prop to replace it.'`;
- CSS Module class names `kbq-<file>-<class>-<hash>` in `dist/style.css`, and the global classes `kbq-light`, `kbq-dark`;
- enum props exported as `export declare const <component>Prop<Name>: readonly [...]`;
- field components typed with `label?: FormFieldLabelProps`;
- the d.ts re-export graph starting at `exports['.'].types`, and the `./markdown` and `./code-block` entries;
- Storybook docs ids (`components-<name>--docs` and the guide pages linked from `RULES`).

When the setup guidance in `docs/0-welcome.mdx` changes, update `skills/guidelines/references/setup.md` and `skills/init/agents-block.md`.

## Releases

The plugin is released by merging to `main`: the marketplace is this repository. Users receive a change only when `version` in `.claude-plugin/plugin.json` changes, so a pull request that changes what users get bumps it (semver) and adds a section to [CHANGELOG.md](CHANGELOG.md). Changes to the tests in `tools/plugin-tests/`, to `evals/`, this README and the changelog need no bump.

- `scripts/check-plugin-version.mjs` checks the bump and the changelog section in CI (`.github/workflows/plugin.yml`, which also runs the tests and the contract test against a build); run `node scripts/check-plugin-version.mjs origin/main` from the repository root before pushing.
- `koobiq-check --version` and the report's `tool.version` read the same `version`.
- Plugin changes stay out of the design system's `CHANGELOG.md`: `feat(plugin)` and `fix(plugin)` are hidden in the `commit-and-tag-version` config. Don't mark them breaking with `!`, which the design-system changelog would still show; a breaking plugin change is a major version here.
- The version has nothing to do with the design system's version: the plugin reads whatever `@koobiq/react-components` the product has installed.

Other versions inside the plugin, each bumped only when its own format changes:

| What              | Where                              | Bump when                                                                                                                                                                              |
| ----------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PRESET_VERSION`  | `lint/koobiq-core.mjs`             | Products should re-run `/koobiq-react:setup-lint`. The checker then reports `setup/lint-preset-outdated` for older copies (and `setup/lint-preset-modified` for copies edited by hand) |
| `schemaVersion`   | `scripts/koobiq-check.schema.json` | A report field is removed or changes meaning. New fields keep it, but go into the schema (`schema.test.mjs` fails otherwise)                                                           |
| `koobiq:begin v1` | `skills/init/agents-block.md`      | The block's markers change so that `/koobiq-react:init` can't update an old block in place                                                                                             |

## Test

```bash
pnpm test:plugin
claude plugin validate .
```

The contract test needs a build:

```bash
pnpm build
KOOBIQ_DS_DIR=packages/components pnpm test:plugin
```

The tests and their fixtures live outside the plugin, in [tools/plugin-tests/](../../tools/plugin-tests/), so the installed plugin doesn't carry them and a `--sparse .claude-plugin plugins` marketplace doesn't download them. The default marketplace clone still has the whole repository. Fixtures in `tools/plugin-tests/fixtures/` are excluded from ESLint, Stylelint and Prettier: their `expect:` annotations pin line numbers.

Try the plugin from a product folder without installing it:

```bash
claude --plugin-dir /path/to/react-components/plugins/koobiq-react
```

After editing the plugin, run `/reload-plugins` in the session.

Commits use the `plugin` scope, for example `fix(plugin): …`.
