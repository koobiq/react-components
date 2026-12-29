# DS-4281 — Active state of Menu/Popover/DropdownMenu triggers (React)

## Intent

A trigger control (styled `Button` / `IconButton`) stays visually active while the overlay it opened is
open, with no local consumer logic. React Aria already exposes the state as `aria-expanded="true"` on the
trigger for `Menu` (`useMenuTrigger` via the `control` render prop), `Popover` (`useOverlayTrigger`),
`DropdownMenu` (RAC `MenuTrigger`), and the `AppSwitcher` / `NotificationCenter` control props.

## Goals

- `Button` and `IconButton` take their active tokens while they carry `aria-expanded="true"` and are not
  loading/disabled. This covers `Menu`, `Popover`, `DropdownMenu`, `AppSwitcher`, `NotificationCenter`.
- Remove the local `[aria-expanded='true']` hacks in `ActionsPanelMoreAction.module.css` and
  `FilterBar.module.css` (the latter added after the issue analysis on `main`).
- Visual coverage: add an `expanded` state to the `Button` / `IconButton` e2e state grids (all variants).
  The `Menu` / `Popover` / `DropdownMenu` `Open` stories screenshot only the overlay (the trigger is a
  sibling outside the screenshot target), so their baselines do not change; the active trigger look is
  pinned by the computed-style e2e assertions and the `expanded` grid columns.
- Unit coverage that the trigger actually carries `aria-expanded` in the open state for `Menu`/`Popover`
  and for `ActionsPanelMoreAction`, and that `Button` / `IconButton` forward `aria-expanded` to the host
  element (`Button.test.tsx`, `IconButton.test.tsx`).

## Non-goals

- Tooltip: untouched (React Aria tooltip trigger supports only `hover` / `focus`, no `aria-expanded`).
- No new `data-expanded` attribute and no JS changes to `Menu` / `Popover`.
- Do not change `DropdownMenu`'s `isPressed` behavior (RAC `PressResponder` keeps `isPressed` true while
  open; visual result matches and it is upstream behavior).
- Keep `data-open` / `aria-expanded` on `AppSwitcher` and `NotificationCenter` control props — public
  contract, not a styling hack.
- No changes to the unstyled primitive `Button` (`packages/primitives/.../Button`); its `className` stays
  state-driven. `NavbarToggleButton` uses the primitive with its own CSS module and is unaffected.
- No API changes (CSS modules only), no new public props.
- Leave `SplitButton.module.css` expanded rule as is (same tokens; no churn).

## Anti-goals

- Selector-keyed styles on arbitrary elements: the rule must be scoped to the styled `Button` /
  `IconButton` base class so `aria-expanded` on unrelated elements (e.g. InlineEdit view trigger) is not
  restyled.
- Highlighting disabled or loading triggers.

## Approaches

1. **CSS attribute selector `[aria-expanded='true']` (chosen).** The attribute is already in the DOM from
   React Aria; one rule per button module, no JS.
2. **New `data-expanded` attribute from `Menu` / `Popover` + matching styles.** Extra JS in every overlay
   and a duplicate of `aria-expanded`; rejected.
3. **`expanded` class from `Button`'s `className` render prop.** `Button` cannot see `aria-expanded`
   without threading a new prop through every `control` render prop; rejected.

## Design

- `packages/components/src/components/Button/Button.module.css`, right after `.pressed:not(.loading)`:

  ```css
  .base[aria-expanded='true']:not(.loading, .disabled) {
    --button-border-color: var(--button-border-color-active);

    background-color: var(--button-bg-color-active);
  }
  ```

  Specificity (0,3,0) — `.base`, `[aria-expanded='true']` and the single-class `:not(.loading, .disabled)` —
  beats `.hovered` / `.pressed` (0,2,0). Disabled / loading are excluded. The declaration mirrors `.pressed`.

- `packages/components/src/components/IconButton/IconButton.module.css`, right after `.pressed`:

  ```css
  .base[aria-expanded='true']:not(.disabled) {
    color: var(--icon-button-color-active);
  }
  ```

- `packages/components/src/components/ActionsPanel/components/ActionsPanelMoreAction/ActionsPanelMoreAction.module.css`:
  remove the `&[aria-expanded='true']` block together with its `/* depends on Button's internal ... */`
  comment, and add `[aria-expanded='true']` to the `:not(...)` lists of the `[data-hovered='true']` and
  `[data-pressed='true']` rules. Those nested rules are `.base[data-slot='more-action']` (0,2,0) plus
  `[data-hovered='true']:not([data-loading='true'], [aria-expanded='true'])`, i.e. (0,4,0) — higher than the
  new `Button.module.css` rule (0,3,0) — and live in a later-loaded module, so the exclusion is load-bearing:
  without it the hover / pressed rule would win while the menu is open and the pointer is over the trigger.

- `packages/components/src/components/FilterBar/FilterBar.module.css`: remove the combined rule at
  `.pipe > [data-slot='button'][aria-expanded='true']:not([data-disabled])` and its three sibling
  selectors (`.addButton`, `.filtersTrigger`, `.action`), which duplicate the Button active look; delete the
  now-orphaned `className={s.addButton}` in `FilterBarAdd.tsx`. Keep the `:has(... [aria-expanded='true'] ...)`
  divider rules and the readonly disabled rules.

- `packages/components/src/components/Calendar/components/CalendarMonthDropdown/CalendarMonthDropdown.module.css`
  and `CalendarYearDropdown.module.css`: remove both modules and their `className={s.trigger}` from the two
  components. Their local `.trigger[aria-expanded='true']` background rule duplicates the shared Button
  expanded rule (same `--button-bg-color-active` token, lower specificity).

- `packages/components/src/components/Button/Button.e2e.stories.tsx` and
  `.../IconButton/IconButton.e2e.stories.tsx`: add `{ title: 'expanded', 'aria-expanded': true }` to the
  forced `states` list (same pattern as the forced hover/active classes) so every variant shows the
  expanded look in the state grid.

## Tests and verification

- `Button.test.tsx` / `IconButton.test.tsx`: `aria-expanded` is forwarded to the host element.
- `Menu.test.tsx`: opening the menu through `control` sets `aria-expanded="true"` on the trigger and back
  to `"false"` on close.
- `Popover.test.tsx`: same for the popover trigger.
- `DropdownMenu.test.tsx`: trigger has `aria-expanded="true"` while open (guards the RAC path).
- `ActionsPanel.test.tsx`: the `more-action` trigger has `aria-expanded="true"` while its menu is open.
- Targeted Vitest run on the above files; `pnpm type-check`; ESLint / Stylelint with `--max-warnings=0`;
  Prettier `format:check`. No API change, so `check-api` is not required.
- Playwright: the `Menu` / `Popover` / `DropdownMenu` `Open` stories capture the overlay only (the trigger is
  a sibling outside the screenshot target), so their baselines do not change. Docker baselines are updated
  only for the `Button` / `IconButton` state grids (the new `expanded` column); review the diff to confirm no
  other PNG changed. The active trigger look is pinned by computed-style assertions (`Button.e2e.ts`,
  `IconButton.e2e.ts`, `ActionsPanel.e2e.ts`, `FilterBar.e2e.ts`).
