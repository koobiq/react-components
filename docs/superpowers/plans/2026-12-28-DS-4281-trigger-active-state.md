# Expanded Trigger Active State â€” Implementation Plan (React)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Styled `Button` and `IconButton` keep the active look while they carry `aria-expanded="true"` (Menu, Popover, DropdownMenu, AppSwitcher, NotificationCenter, FilterBar, ActionsPanel More), with the local `[aria-expanded='true']` CSS hacks removed.

**Architecture:** Two CSS Modules rules keyed on the attribute React Aria already puts on triggers, no JS changes; remove the duplicate local rules in `ActionsPanelMoreAction` and `FilterBar`; visual coverage via the existing Docker Playwright screenshot suite plus computed-style assertions.

**Tech Stack:** React 19, TypeScript 6, CSS Modules (Lightning CSS + postcss-mixins), Vitest 4 + RTL, Playwright screenshots in Docker, Storybook 10.

**Spec:** [docs/superpowers/specs/2026-12-28-DS-4281-trigger-active-state-design.md](../specs/2026-12-28-DS-4281-trigger-active-state-design.md)

## Global Constraints

- Branch `fix/DS-4281`, worktree `C:/proj/react-components/.claude/worktrees/DS-4281`; commit subjects follow Conventional Commits with the component scope and `(DS-4281)`; no AI attribution anywhere; push/PR only after explicit user request.
- Toolchain: Node 24 (`.nvmrc`), pnpm 11.28.5 via corepack. `pnpm` is not on PATH: create shims once with
  `corepack enable --install-directory <scratch>/bin pnpm` and prepend `<scratch>/bin` to `PATH` for every
  `pnpm`/`turbo` command; run `pnpm install` in the worktree.
- CSS Modules only, logical properties only, `--kbq-*` design tokens only.
- Do not change the unstyled primitive `Button`, `Tooltip`, `Menu`, `Popover`, `DropdownMenu` JS, or any public API (`check-api` not needed).
- Keep `SplitButton`'s expanded rule (same tokens, no churn) and the `data-open` / `aria-expanded` control props of `AppSwitcher` / `NotificationCenter`.
- Screenshot baselines are generated only in Docker: `node tools/e2e/run.mjs ...`; never update them natively.
- ESLint/Stylelint run with `--max-warnings=0` in CI; Stylelint script uses single quotes and breaks in cmd â€” run `npx stylelint "**/*.css" "packages/components/src/**/*.css" --max-warnings=0` if `pnpm lint:css` fails on Windows.

## Review Focus

1. **Expanded enabled button uses the active palette, winning over forced hover / pressed states** â€” pinned by the computed-style `expanded state uses the active palette` / `... active color` e2e tests in Tasks 1 and 2.
2. **Expanded disabled and loading buttons keep disabled / loading-resting colors** â€” pinned by the same tests (`expanded-disabled` vs `disabled`, `expanded-loading` vs `normal-loading`).
3. **`ActionsPanelMoreAction` hover while its Menu is open does not override the active background after the local hack is removed** â€” the hover rule has higher specificity (0,4,0) than the Button rule (0,3,0) and loads later; pins: CSS exclusion in Task 3 and the `More` e2e story check.
4. **`FilterBar` pipe / action triggers keep the active look from the Button rule after removing the local selectors** â€” pinned by the `keeps a pipe trigger active while its popover is open` e2e test in Task 3.
5. **`aria-expanded` is really present on Menu / Popover / DropdownMenu / ActionsPanel triggers when open** (otherwise the attribute selector never matches) â€” pinned by the RTL contract tests in Task 3.

---

### Task 1: `Button` expanded state

**Files:**

- Modify: `packages/components/src/components/Button/Button.module.css` (after `.pressed:not(.loading)`)
- Modify: `packages/components/src/components/Button/Button.e2e.stories.tsx`
- Test: `packages/components/src/components/Button/Button.e2e.ts`

**Interfaces:**

- Consumes: `aria-expanded="true"` set by the trigger components; `className` render prop classes `s.hovered` / `s.pressed` for forced states.
- Produces: `.base[aria-expanded='true']:not(.loading, .disabled)` rule; e2e story `e2e-button--expanded-states`; `expanded` column in the `StateAndStyle` grids.

- [ ] **Step 1: Add the e2e story, grid state and failing computed-style test**

In `Button.e2e.stories.tsx`:

- add `{ title: 'expanded', 'aria-expanded': true }` to `states` right after `{ title: 'active', className: s.pressed }`;
- add a story:

```tsx
export const ExpandedStates: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 8 }}>
      <Button data-testid="normal">normal</Button>
      <Button data-testid="pressed" className={s.pressed}>
        pressed
      </Button>
      <Button data-testid="expanded" aria-expanded="true">
        expanded
      </Button>
      <Button
        data-testid="expanded-hover"
        aria-expanded="true"
        className={s.hovered}
      >
        expanded hover
      </Button>
      <Button data-testid="disabled" isDisabled>
        disabled
      </Button>
      <Button data-testid="expanded-disabled" aria-expanded="true" isDisabled>
        expanded disabled
      </Button>
      <Button data-testid="normal-loading" isLoading>
        normal loading
      </Button>
      <Button data-testid="expanded-loading" aria-expanded="true" isLoading>
        expanded loading
      </Button>
    </div>
  ),
};
```

In `Button.e2e.ts` inside `test.describe('Button')` add:

```ts
test('expanded state uses the active palette', async ({ page }) => {
  await e2eGotoStory(page, 'e2e-button--expanded-states');
  const background = (testId: string) =>
    page
      .getByTestId(testId)
      .evaluate((el) => getComputedStyle(el).backgroundColor);

  const pressed = await background('pressed');
  expect(await background('expanded')).toBe(pressed);
  expect(await background('expanded-hover')).toBe(pressed);
  expect(await background('expanded-disabled')).toBe(
    await background('disabled')
  );
  expect(await background('expanded-loading')).toBe(
    await background('normal-loading')
  );
});
```

- [ ] **Step 2: Run the test, verify it fails**

Run: `node tools/e2e/run.mjs -g "expanded state uses the active palette"`
Expected: FAIL â€” `expanded` background equals `normal`, not `pressed`.

- [ ] **Step 3: Add the CSS rule**

In `Button.module.css`, right after `.pressed:not(.loading) { ... }`:

```css
.base[aria-expanded='true']:not(.loading, .disabled) {
  --button-border-color: var(--button-border-color-active);

  background-color: var(--button-bg-color-active);
}
```

- [ ] **Step 4: Run the test, verify it passes**

Run: `node tools/e2e/run.mjs -g "expanded state uses the active palette"`
Expected: PASS. (Screenshot tests for `StateAndStyle*` will fail their baselines until Task 4 â€” not part of this filtered run.)

- [ ] **Step 5: Commit**

```bash
git add packages/components/src/components/Button/Button.module.css packages/components/src/components/Button/Button.e2e.stories.tsx packages/components/src/components/Button/Button.e2e.ts
git commit -m "fix(Button): use active palette when aria-expanded (DS-4281)"
```

---

### Task 2: `IconButton` expanded state

**Files:**

- Modify: `packages/components/src/components/IconButton/IconButton.module.css` (after `.pressed`)
- Modify: `packages/components/src/components/IconButton/IconButton.e2e.stories.tsx`
- Test: `packages/components/src/components/IconButton/IconButton.e2e.ts`

**Interfaces:**

- Consumes: same `aria-expanded="true"` contract; `IconButton` variant token `--icon-button-color-active`.
- Produces: `.base[aria-expanded='true']:not(.disabled)` rule; e2e story `e2e-iconbutton--expanded-states`; `expanded` column in the `IconButton` state grid.

- [ ] **Step 1: Add the e2e story, grid state and failing computed-style test**

In `IconButton.e2e.stories.tsx`:

- add `{ title: 'expanded', 'aria-expanded': true }` to `states` right after `{ title: 'active', className: s.pressed }`;
- add a story (import `IconPlus16` already present):

```tsx
export const ExpandedStates: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 8 }}>
      <IconButton data-testid="normal" aria-label="normal">
        <IconPlus16 />
      </IconButton>
      <IconButton
        data-testid="pressed"
        aria-label="pressed"
        className={s.pressed}
      >
        <IconPlus16 />
      </IconButton>
      <IconButton
        data-testid="expanded"
        aria-label="expanded"
        aria-expanded="true"
      >
        <IconPlus16 />
      </IconButton>
      <IconButton data-testid="disabled" aria-label="disabled" isDisabled>
        <IconPlus16 />
      </IconButton>
      <IconButton
        data-testid="expanded-disabled"
        aria-label="expanded disabled"
        aria-expanded="true"
        isDisabled
      >
        <IconPlus16 />
      </IconButton>
    </div>
  ),
};
```

In `IconButton.e2e.ts` inside `test.describe('IconButton')` add:

```ts
test('expanded state uses the active color', async ({ page }) => {
  await e2eGotoStory(page, 'e2e-iconbutton--expanded-states');
  const color = (testId: string) =>
    page.getByTestId(testId).evaluate((el) => getComputedStyle(el).color);

  expect(await color('expanded')).toBe(await color('pressed'));
  expect(await color('expanded-disabled')).toBe(await color('disabled'));
});
```

- [ ] **Step 2: Run the test, verify it fails**

Run: `node tools/e2e/run.mjs -g "expanded state uses the active color"`
Expected: FAIL â€” `expanded` color equals `normal`, not `pressed`.

- [ ] **Step 3: Add the CSS rule**

In `IconButton.module.css`, right after `.pressed { ... }`:

```css
.base[aria-expanded='true']:not(.disabled) {
  color: var(--icon-button-color-active);
}
```

- [ ] **Step 4: Run the test, verify it passes**

Run: `node tools/e2e/run.mjs -g "expanded state uses the active color"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/components/src/components/IconButton/IconButton.module.css packages/components/src/components/IconButton/IconButton.e2e.stories.tsx packages/components/src/components/IconButton/IconButton.e2e.ts
git commit -m "fix(IconButton): use active color when aria-expanded (DS-4281)"
```

---

### Task 3: Remove local expanded hacks and pin trigger contracts

**Files:**

- Modify: `packages/components/src/components/ActionsPanel/components/ActionsPanelMoreAction/ActionsPanelMoreAction.module.css`
- Modify: `packages/components/src/components/FilterBar/FilterBar.module.css` (remove the 123â€“130 block)
- Modify: `packages/components/src/components/FilterBar/FilterBarAdd.tsx` (remove the orphaned `className={s.addButton}`)
- Delete: `packages/components/src/components/Calendar/components/CalendarMonthDropdown/CalendarMonthDropdown.module.css` and `.../CalendarYearDropdown/CalendarYearDropdown.module.css`; drop their imports and `className={s.trigger}`
- Modify: `packages/components/src/components/ActionsPanel/ActionsPanel.e2e.stories.tsx` (add an overflow story)
- Test: `packages/components/src/components/ActionsPanel/ActionsPanel.e2e.ts`
- Test: `packages/components/src/components/Menu/Menu.test.tsx`
- Test: `packages/components/src/components/Popover/Popover.test.tsx`
- Test: `packages/components/src/components/DropdownMenu/DropdownMenu.test.tsx`
- Test: `packages/components/src/components/ActionsPanel/__test__/ActionsPanel.test.tsx`

**Interfaces:**

- Consumes: `aria-expanded` contract from React Aria / `useOverlayTrigger` / `useMenuTrigger` and the `Menu`/`Popover` control render props; the Button rule from Task 1.
- Produces: `.pipe`, `.filtersTrigger`, `.action` rely on the Button rule; `ActionsPanelMoreAction` hover/pressed rules exclude `[aria-expanded='true']`; the Calendar month/year dropdown triggers rely on the Button rule; e2e story `e2e-actionspanel--more`.

- [ ] **Step 1: Add the RTL contract tests**

`Menu.test.tsx`:

```tsx
it('marks the control with aria-expanded while open', async () => {
  const user = userEvent.setup();
  render(
    <Menu
      {...baseProps}
      control={(props) => (
        <Button data-testid="control" {...props}>
          Actions
        </Button>
      )}
    >
      <Menu.Item key="a">A</Menu.Item>
    </Menu>
  );
  const control = screen.getByTestId('control');
  expect(control).toHaveAttribute('aria-expanded', 'false');
  await user.click(control);
  await waitFor(() => expect(control).toHaveAttribute('aria-expanded', 'true'));
  await user.keyboard('{Escape}');
  await waitFor(() =>
    expect(control).toHaveAttribute('aria-expanded', 'false')
  );
});
```

`Popover.test.tsx`:

```tsx
it('marks the control with aria-expanded while open', async () => {
  render(
    <Popover
      {...baseProps}
      control={(props) => <Button data-testid="control" {...props} />}
    >
      content
    </Popover>
  );
  const control = screen.getByTestId('control');
  expect(control).toHaveAttribute('aria-expanded', 'false');
  await userEvent.click(control);
  expect(control).toHaveAttribute('aria-expanded', 'true');
});
```

`DropdownMenu.test.tsx`:

```tsx
it('marks the trigger with aria-expanded while open', async () => {
  render(<Fixture />);
  expect(getControl()).toHaveAttribute('aria-expanded', 'false');
  await open();
  expect(getControl()).toHaveAttribute('aria-expanded', 'true');
});
```

`ActionsPanel.test.tsx`: in the existing `should call onAction with collapsed item key when selected from More menu` test, after `await user.click(moreButton)` add
`await waitFor(() => expect(moreButton).toHaveAttribute('aria-expanded', 'true'));`.

- [ ] **Step 2: Run the tests**

Run: `pnpm vitest run Menu.test.tsx Popover.test.tsx DropdownMenu.test.tsx ActionsPanel.test.tsx`
Expected: PASS (contract tests; if any fails, the overlay does not expose `aria-expanded` â€” fix that before continuing).

- [ ] **Step 3: Remove the local hacks**

- `ActionsPanelMoreAction.module.css`: delete the `/* depends on Button's internal ... */ &[aria-expanded='true'] { ... }` block; change the hover and pressed conditions to exclude expanded:

```css
  &[data-hovered='true']:not([data-loading='true'], [aria-expanded='true']) { ... }

  &[data-pressed='true']:not([data-loading='true'], [aria-expanded='true']) { ... }
```

- `FilterBar.module.css`: delete the `:not([data-disabled])` expanded block (`.pipe`, `.addButton`, `.filtersTrigger`, `.action` selectors), and delete the orphaned `className={s.addButton}` in `FilterBarAdd.tsx`.

- `CalendarMonthDropdown` / `CalendarYearDropdown`: delete the local `.trigger[aria-expanded='true']` CSS modules, their imports and `className={s.trigger}`.

- [ ] **Step 4: Add the ActionsPanel More e2e check and run it**

In `ActionsPanel.e2e.stories.tsx` add an overflow story `More` with enough actions (e.g. 16 `ActionsPanel.Action` items) to force the More button at the 1200px viewport; in `ActionsPanel.e2e.ts` add:

```ts
test('keeps the More trigger active while its menu is open', async ({
  page,
}) => {
  await e2eGotoStory(page, 'e2e-actionspanel--more');
  const trigger = page.locator('[data-slot="more-action"]');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await trigger.hover();
  await expect(trigger).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
});
```

Run: `node tools/e2e/run.mjs -g "keeps the More trigger active"` â†’ PASS. (Import `expect` from `@playwright/test` if the file does not already.)

- [ ] **Step 5: Add the FilterBar active-trigger e2e check and run it**

In `FilterBar.e2e.ts` add:

```ts
test('keeps a pipe trigger active while its popover is open', async ({
  page,
}) => {
  await goto(page, STORY.interaction);
  const trigger = page.getByRole('button', { name: /^Text/ });
  await trigger.click();
  await expect(page.getByRole('textbox', { name: 'Text' })).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');

  await e2eExpectTokenColor(
    trigger,
    'background-color',
    '--kbq-states-background-contrast-fade-active'
  );
});
```

Run: `node tools/e2e/run.mjs -g "FilterBar"` â†’ PASS except screenshot baselines that legitimately changed (handled in Task 4). Any functional failure means a FilterBar trigger lost its active look â€” inspect before proceeding.

- [ ] **Step 6: Commit**

```bash
git add packages/components/src/components/ActionsPanel packages/components/src/components/FilterBar packages/components/src/components/Menu/Menu.test.tsx packages/components/src/components/Popover/Popover.test.tsx packages/components/src/components/DropdownMenu/DropdownMenu.test.tsx
git commit -m "refactor(Button): rely on shared aria-expanded styles for triggers (DS-4281)"
```

---

### Task 4: Refresh baselines and run gates

**Files:** `**/__screenshots__/*.png` that changed for `Button` / `IconButton` state grids; unit tests `Button.test.tsx` / `IconButton.test.tsx` (`aria-expanded` forwarding).

- [ ] **Step 1: Update the affected baselines in Docker**

Run:
`node tools/e2e/run.mjs --update-snapshots -g "Button|IconButton|Menu|Popover|DropdownMenu|ActionsPanel|FilterBar|AppSwitcher|NotificationCenter|SplitButton"`

- [ ] **Step 2: Review every changed PNG**

Run `git status --short` and inspect the changed baselines (`git diff --stat` plus the images in the diff). Expected changes only:

- new `expanded` column in the `Button` / `IconButton` state grids;
- no other PNG changes: the `Open` stories of `Menu`, `Popover`, `DropdownMenu` (and the `AppSwitcher` /
  `NotificationCenter` / `ActionsPanel` overlays) screenshot only the overlay, with the trigger a sibling
  outside the screenshot target;
- no change in `SplitButton` (same tokens).
  If a component outside that list changed, inspect why before continuing.

- [ ] **Step 3: Re-run the affected e2e without `--update-snapshots`**

Run the same `-g` filter without `--update-snapshots`.
Expected: all PASS.

- [ ] **Step 4: Run unit tests, type-check, lint and format gates**

Run:

- `pnpm vitest run packages/components/src/components/Button packages/components/src/components/IconButton packages/components/src/components/Menu packages/components/src/components/Popover packages/components/src/components/DropdownMenu packages/components/src/components/ActionsPanel packages/components/src/components/FilterBar`
- `pnpm type-check`
- `pnpm lint:js --max-warnings=0` and `pnpm lint:css --max-warnings=0` (use `npx stylelint ...` if the script quoting breaks on Windows)
- `pnpm format:check`

Expected: all exit 0; auto-fix with `pnpm lint:js:fix` / `pnpm lint:css:fix` / `pnpm format:write` and re-run.

- [ ] **Step 5: Commit the baselines**

```bash
git add packages/components/src/components/**/__screenshots__
git commit -m "test(Button, IconButton): update e2e snapshots for expanded trigger (DS-4281)"
```

- [ ] **Step 6: Report**

Report test counts, changed baseline files, and anything that could not be verified. Do not push or open a PR without an explicit request.
