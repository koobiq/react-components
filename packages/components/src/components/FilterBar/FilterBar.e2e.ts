import { createRequire } from 'node:module';

import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { e2eGotoStory, e2eScreenshotThemes } from '../../../e2e/utils';

const STORY = {
  states: 'e2e-filterbar--states',
  filters: 'e2e-filterbar--filters',
  optionCaption: 'e2e-filterbar--option-caption',
  pipeFill: 'e2e-filterbar--pipe-fill',
  noOptions: 'e2e-filterbar--no-options',
  dateWithoutValues: 'e2e-filterbar--date-without-values',
  customTreeValue: 'e2e-filterbar--custom-tree-value',
  selectAllCounter: 'e2e-filterbar--select-all-counter',
  dateWithHint: 'e2e-filterbar--date-with-hint',
  pipeTruncation: 'e2e-filterbar--pipe-truncation',
  panelMaxHeight: 'e2e-filterbar--panel-max-height',
  resetHeight: 'e2e-filterbar--reset-height',
  interaction: 'e2e-filterbar--interaction',
} as const;

const LONG_OPTION_NAME =
  'Warning: additional information about the event that is far too long to be shown on a single line of the dropdown panel';

const goto = async (page: Page, story: string): Promise<void> => {
  await e2eGotoStory(page, story);
};

const requireBox = async (locator: Locator) => {
  const box = await locator.boundingBox();

  if (!box) {
    throw new Error('Expected a visible element with a bounding box');
  }

  return box;
};

const getWidths = (locator: Locator) =>
  locator.evaluate((element) => ({
    scroll: element.scrollWidth,
    client: element.clientWidth,
  }));

const pipe = (root: Locator, index = 0) =>
  root.locator('[data-slot="filter-bar-pipe"]').nth(index);

const pipeTrigger = (root: Locator, index = 0) =>
  pipe(root, index).locator(':scope > [data-slot="button"]');

const pipeName = (root: Locator, index = 0) =>
  pipeTrigger(root, index).locator('> span > span > span').first();

const pipeValue = (root: Locator, index = 0) =>
  pipeTrigger(root, index).locator('> span > span > span').nth(1);

const pipeAction = (root: Locator, index = 0) =>
  pipe(root, index).locator(
    '.kbq-filterbar-actionWrapper > [data-slot="button"], [class*="actionWrapper"] > [data-slot="button"]'
  );

const closeSelectWithPointer = async (page: Page): Promise<void> => {
  // Pointer outside the popover (not Escape, which would switch focus modality to keyboard).
  await page.mouse.click(1000, 600);

  await expect(
    page.locator('[data-slot="filter-bar-select-popover"]')
  ).toHaveCount(0);
};

const pickFlatOption = async (page: Page, name: string): Promise<void> => {
  await page.getByRole('option', { name, exact: true }).click();
  await closeSelectWithPointer(page);
};

const openDateEditorWithKeyboard = async (
  page: Page,
  story: string
): Promise<Locator> => {
  await goto(page, story);

  const trigger = page.getByRole('button', { name: /^Date/ });

  await trigger.focus();
  await page.keyboard.press('Enter');

  const popover = page.locator('[data-slot="filter-bar-date-popover"]');
  const from = popover.getByTestId('date-from');

  await expect(popover).toBeVisible();
  await expect(from.locator('[role="spinbutton"]').first()).toBeFocused();

  return popover;
};

const expectNoAxeViolations = async (page: Page): Promise<void> => {
  await page.addScriptTag({
    path: createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
  });

  const violations = await page.evaluate(async () => {
    // An isolated Storybook iframe is a fragment, not a full document with <main> and <h1>.
    const results = await (
      window as unknown as {
        axe: {
          run: (
            context: Document,
            opts: { rules: Record<string, { enabled: boolean }> }
          ) => Promise<{
            violations: Array<{
              id: string;
              nodes: Array<{ target: string[] }>;
            }>;
          }>;
        };
      }
    ).axe.run(document, {
      rules: {
        'landmark-one-main': { enabled: false },
        'page-has-heading-one': { enabled: false },
        region: { enabled: false },
      },
    });

    // Two upstream `@koobiq/design-tokens` v4 pairs mirrored from Angular
    // (`_filter-bar-theme.scss` and open `kbq-active` filled pipes) sit slightly
    // below 4.5:1 (`--kbq-foreground-theme` on `--kbq-states-background-theme-less-active`
    // is 4.25:1; `--kbq-foreground-contrast-secondary` on `--kbq-states-background-contrast-fade-active`
    // is 4.49:1). Keep color-contrast enforced everywhere else.
    return results.violations.filter((violation) => {
      if (violation.id !== 'color-contrast') return true;

      const remaining = violation.nodes.filter(
        (node) =>
          !node.target.some((selector) => {
            const el = document.querySelector(selector);

            return Boolean(
              el?.closest(
                '[data-changed-filter], [data-slot="button"][aria-expanded="true"][data-variant="fade-contrast-filled"]'
              )
            );
          })
      );

      return remaining.length > 0;
    });
  });

  expect(violations).toEqual([]);
};

test.describe('FilterBar', () => {
  test.describe('States', () => {
    test('states', async ({ page }) => {
      await goto(page, STORY.states);
      const target = page.getByTestId('e2eScreenshotTarget');

      await expect(target).toBeVisible();
      await e2eScreenshotThemes(page, '01');
    });
  });

  test('keeps a pipe trigger active while its popover is open', async ({
    page,
  }) => {
    await goto(page, STORY.interaction);
    const trigger = page.getByRole('button', { name: /^Text/ }).first();

    await trigger.click();
    await expect(page.getByRole('textbox', { name: 'Text' })).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');

    const activeBackground = await trigger.evaluate((el) => {
      const probe = document.createElement('div');

      probe.style.backgroundColor = getComputedStyle(el).getPropertyValue(
        '--button-bg-color-active'
      );

      document.body.appendChild(probe);
      const color = getComputedStyle(probe).backgroundColor;
      probe.remove();

      return color;
    });

    await expect(trigger).toHaveCSS('background-color', activeBackground);
  });

  test.describe('PipeTruncation', () => {
    test('truncates the pipe name and value independently', async ({
      page,
    }) => {
      await goto(page, STORY.pipeTruncation);

      const root = page.getByTestId('e2eFilterBarPipeTruncation');
      const firstPipe = pipe(root, 0);
      const name = pipeName(root, 0);
      const value = pipeValue(root, 0);

      for (const part of [name, value]) {
        const widths = await getWidths(part);

        // Both parts stay block-level grid tracks inside the button label so their own ellipsis applies.
        expect(widths.client).toBeGreaterThan(0);
        expect(widths.scroll).toBeGreaterThan(widths.client);
      }

      const pipeBox = await requireBox(firstPipe);
      const valueBox = await requireBox(value);

      expect(valueBox.x + valueBox.width).toBeLessThanOrEqual(
        pipeBox.x + pipeBox.width + 1
      );
    });

    test('splits the width evenly when both parts are too long', async ({
      page,
    }) => {
      await goto(page, STORY.pipeTruncation);

      const root = page.getByTestId('e2eFilterBarPipeTruncation');
      const name = await getWidths(pipeName(root, 0));
      const value = await getWidths(pipeValue(root, 0));

      // Two shrinkable max-content tracks split the leftover width evenly apart from the value's 4px margin.
      expect(Math.abs(name.client - value.client)).toBeLessThanOrEqual(8);
    });

    test('keeps a short name at full width next to a long value', async ({
      page,
    }) => {
      await goto(page, STORY.pipeTruncation);

      const root = page.getByTestId('e2eFilterBarPipeTruncation');
      const name = await getWidths(pipeName(root, 1));
      const value = await getWidths(pipeValue(root, 1));

      expect(name.client).toBeGreaterThan(0);
      expect(name.scroll).toBeLessThanOrEqual(name.client);
      expect(value.scroll).toBeGreaterThan(value.client);
    });

    test('shows the tooltip when the neighbour clips a part that would fit on its own', async ({
      page,
    }) => {
      await goto(page, STORY.pipeTruncation);

      const root = page.getByTestId('e2eFilterBarPipeTruncation');
      const trigger = pipeTrigger(root, 0);

      const contentWidth = await trigger
        .locator('> span')
        .evaluate((el) => (el as HTMLElement).offsetWidth);

      for (const part of [pipeName(root, 0), pipeValue(root, 0)]) {
        const widths = await getWidths(part);

        expect(widths.scroll).toBeGreaterThan(widths.client);
        expect(widths.scroll).toBeLessThan(contentWidth);
      }

      await page.mouse.move(0, 0);
      await trigger.hover();

      const tooltip = page.getByRole('tooltip');

      await expect(tooltip).toBeVisible();

      await expect(tooltip).toContainText('and an equally long filter value');
    });

    test('caps every pipe but the input one at --kbq-filter-bar-pipe-max-width', async ({
      page,
    }) => {
      await goto(page, STORY.pipeTruncation);

      const root = page.getByTestId('e2eFilterBarPipeTruncation');
      const bar = root.locator('[data-slot="filter-bar"]');

      await bar.evaluate((el) =>
        el.style.setProperty('--kbq-filter-bar-pipe-max-width', '200px')
      );

      const pipes = root.locator(
        '[data-slot="filter-bar-pipe"]:not([data-slot="filter-bar-input-pipe"])'
      );

      expect(await pipes.count()).toBeGreaterThan(0);

      for (const item of await pipes.all()) {
        const pipeBox = await requireBox(item);
        const lastBox = await requireBox(item.locator(':scope > :last-child'));

        expect(pipeBox.width).toBeLessThanOrEqual(200);

        expect(lastBox.x + lastBox.width).toBeLessThanOrEqual(
          pipeBox.x + pipeBox.width + 1
        );
      }

      const inputBox = await requireBox(
        root.locator('[data-slot="filter-bar-input-pipe"]')
      );

      expect(inputBox.width).toBe(240);
    });

    test('truncates the saved filter name', async ({ page }) => {
      await goto(page, STORY.pipeTruncation);

      const root = page.getByTestId('e2eFilterBarPipeTruncation');

      const name = root.locator(
        '[data-slot="filter-bar-filters"] > [data-slot="button"] > span > span > span'
      );

      const widths = await getWidths(name);

      expect(widths.client).toBeGreaterThan(0);
      expect(widths.scroll).toBeGreaterThan(widths.client);
    });
  });

  test.describe('Filters', () => {
    test('states', async ({ page }) => {
      await goto(page, STORY.filters);
      const target = page.getByTestId('e2eScreenshotTarget');

      await expect(target).toBeVisible();
      await e2eScreenshotThemes(page, '02-filters');
    });

    test('panel search above divider absorbs outer padding and divider gap and stays open on edge clicks', async ({
      page,
    }) => {
      await goto(page, STORY.filters);

      const trigger = page.getByRole('button', { name: 'Filters' }).first();

      await trigger.click();

      const panel = page.locator('[data-slot="filter-bar-picker-popover"]');

      const searchSurface = panel.locator(
        '[data-slot="filter-bar-picker-search"]'
      );

      const group = searchSurface.locator('[role="group"]');
      const input = searchSurface.getByRole('searchbox', { name: 'Search' });

      const divider = panel.locator(
        '[role="separator"][data-orientation="horizontal"]'
      );

      await expect(panel).toBeVisible();
      await expect(divider).toBeVisible();

      const triggerBox = await requireBox(trigger);
      const panelBox = await requireBox(panel);

      // Popover uses default containerPadding=12, so a trigger at x=0 clamps the panel to x=12.
      expect(
        Math.abs(panelBox.x - Math.max(triggerBox.x, 12))
      ).toBeLessThanOrEqual(1);

      expect(
        Math.abs(panelBox.y - (triggerBox.y + triggerBox.height + 4))
      ).toBeLessThanOrEqual(1);

      // React's equivalent of Angular's negative-margin form-field: the 4px search wrapper owns the
      // transparent surface padding above and below the divider.
      await expect(searchSurface).toHaveCSS('padding-top', '4px');
      await expect(searchSurface).toHaveCSS('padding-bottom', '4px');
      await expect(group).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

      const surfaceBox = await requireBox(searchSurface);
      const dividerBox = await requireBox(divider);

      expect(
        Math.abs(dividerBox.y - (surfaceBox.y + surfaceBox.height))
      ).toBeLessThanOrEqual(0.5);

      const clickAndExpectFocused = async (y: number) => {
        await input.blur();
        await expect(input).not.toBeFocused();

        await searchSurface.click({ position: { x: 2, y } });

        await expect(panel).toBeVisible();
        await expect(input).toBeFocused();
      };

      await clickAndExpectFocused(1);
      await clickAndExpectFocused(Math.max(1, surfaceBox.height - 2));
    });
  });

  test.describe('PanelMaxHeight', () => {
    const openPipe = async (page: Page, name: string): Promise<Locator> => {
      await goto(page, STORY.panelMaxHeight);
      await page.getByRole('button', { name, exact: true }).click();

      const panel = page.locator('[data-slot="filter-bar-select-popover"]');

      await expect(panel).toBeVisible();

      return panel;
    };

    const scrolls = (locator: Locator) =>
      locator.evaluate((el) => el.scrollHeight > el.clientHeight);

    test('should keep the 256px default when the pipe template omits panelMaxHeight', async ({
      page,
    }) => {
      const panel = await openPipe(page, 'Select 8');
      const list = panel.getByRole('listbox', { name: 'Select 8' });

      await expect(list).toHaveCSS('max-height', '256px');
      await expect(list.getByRole('option')).toHaveCount(8);
    });

    test('should not scroll a list of eight options at the default height', async ({
      page,
    }) => {
      const panel = await openPipe(page, 'Select 8');
      const list = panel.getByRole('listbox', { name: 'Select 8' });

      await expect(list.getByRole('option')).toHaveCount(8);
      expect(await scrolls(list)).toBe(false);
    });

    test('should scroll once a list exceeds the default height', async ({
      page,
    }) => {
      const panel = await openPipe(page, 'Select 9');
      const list = panel.getByRole('listbox', { name: 'Select 9' });

      await expect(list).toHaveCSS('max-height', '256px');
      await expect(list.getByRole('option')).toHaveCount(9);
      await expect.poll(() => scrolls(list)).toBe(true);
    });

    test('should apply panelMaxHeight from the pipe template to a select pipe', async ({
      page,
    }) => {
      const panel = await openPipe(page, 'MultiSelect');
      const list = panel.getByRole('listbox', { name: 'MultiSelect' });

      await expect(list).toHaveCSS('max-height', '192px');
      await expect(list.getByRole('option')).toHaveCount(30);
    });

    test('should apply panelMaxHeight from the pipe template to a tree-select pipe', async ({
      page,
    }) => {
      const panel = await openPipe(page, 'TreeSelect');
      const tree = panel.getByRole('treegrid', { name: 'TreeSelect' });

      await expect(tree).toHaveCSS('max-height', '128px');
    });

    test('should keep the 256px default for a multi-tree-select pipe', async ({
      page,
    }) => {
      const panel = await openPipe(page, 'MultiTreeSelect');
      const tree = panel.getByRole('treegrid', { name: 'MultiTreeSelect' });

      await expect(tree).toHaveCSS('max-height', '256px');
    });
  });

  test.describe('OptionCaption', () => {
    const openFlatPipe = async (page: Page, name: string): Promise<Locator> => {
      await goto(page, STORY.optionCaption);
      await page.getByRole('button', { name, exact: true }).click();

      const option = page.getByRole('option').first();

      await expect(option).toBeVisible();

      return option;
    };

    const openTreePipe = async (page: Page, name: string): Promise<Locator> => {
      await goto(page, STORY.optionCaption);
      await page.getByRole('button', { name, exact: true }).click();

      const rows = page.getByRole('row');

      await expect(rows).toHaveCount(3);

      return rows.nth(1);
    };

    test('should wrap the option text only under multilineOptions', async ({
      page,
    }) => {
      const truncated = await openFlatPipe(page, 'Truncated');

      await expect(truncated.locator('[data-variant="text-normal"]')).toHaveCSS(
        'white-space',
        'nowrap'
      );

      const multiline = await openFlatPipe(page, 'Multiline');

      await expect(multiline.locator('[data-variant="text-normal"]')).toHaveCSS(
        'white-space',
        'normal'
      );
    });

    test('should truncate the long option with an ellipsis without multilineOptions', async ({
      page,
    }) => {
      const option = await openFlatPipe(page, 'Truncated');
      const name = option.locator('[data-variant="text-normal"]');
      const widths = await getWidths(name);

      expect(widths.client).toBeGreaterThan(0);
      expect(widths.scroll).toBeGreaterThan(widths.client);
      await expect(name).toHaveCSS('overflow-x', 'hidden');
      await expect(name).toHaveCSS('text-overflow', 'ellipsis');
    });

    test('should wrap the long option under multilineOptions instead of clipping it', async ({
      page,
    }) => {
      const option = await openFlatPipe(page, 'Multiline');

      await expect
        .poll(async () => (await option.boundingBox())?.height)
        .toBeGreaterThan(48);

      const widths = await getWidths(
        option.locator('[data-variant="text-normal"]')
      );

      expect(widths.scroll).toBeLessThanOrEqual(widths.client);
    });

    test('should show the truncation tooltip on a clipped two-line option', async ({
      page,
    }) => {
      const option = await openFlatPipe(page, 'Truncated');

      await option.hover();

      const tooltip = page.getByRole('tooltip');

      await expect(tooltip).toBeVisible();
      await expect(tooltip).toHaveText(LONG_OPTION_NAME);
    });

    test('should render the caption at the compact size', async ({ page }) => {
      const option = await openFlatPipe(page, 'Multiline');

      await expect(option.locator('[data-variant="text-compact"]')).toHaveCSS(
        'font-size',
        '12px'
      );
    });

    test('should caption and wrap tree options according to multilineOptions', async ({
      page,
    }) => {
      const truncated = await openTreePipe(page, 'Tree truncated');

      await expect(
        truncated.locator('[data-variant="text-compact"]')
      ).toHaveText(
        'A caption long enough to need a second line of its own once the panel stops growing'
      );

      await expect(truncated.locator('[data-variant="text-normal"]')).toHaveCSS(
        'white-space',
        'nowrap'
      );

      const widths = await getWidths(
        truncated.locator('[data-variant="text-normal"]')
      );

      expect(widths.scroll).toBeGreaterThan(widths.client);

      const multiline = await openTreePipe(page, 'Multi tree');

      await expect(multiline.locator('[data-variant="text-normal"]')).toHaveCSS(
        'white-space',
        'normal'
      );
    });

    test('should render a custom tree option and keep its caption out of the trigger', async ({
      page,
    }) => {
      const option = await openTreePipe(page, 'Tree custom');

      await expect(option.locator('.e2e-custom-tree-option')).toHaveText(
        LONG_OPTION_NAME
      );

      await option.click();

      const triggerValue = pipeValue(
        page.getByTestId('e2eFilterBarOptionCaption'),
        4
      );

      await expect(triggerValue).toHaveText(LONG_OPTION_NAME);
    });

    test('states', async ({ page }) => {
      await openFlatPipe(page, 'Multiline');
      const target = page.getByTestId('e2eScreenshotTarget');

      await expect(target).toBeVisible();
      await e2eScreenshotThemes(page, '03-option-caption');
    });
  });

  test.describe('PipeFill', () => {
    test('should fill both halves of a pipe that receives a value after initialization', async ({
      page,
    }) => {
      await goto(page, STORY.pipeFill);

      const root = page.getByTestId('e2eFilterBarPipeFill');
      const trigger = pipeTrigger(root, 1);
      const clear = pipeAction(root, 1);

      await expect(trigger).toHaveAttribute(
        'data-variant',
        'fade-contrast-outline'
      );

      await expect(clear).toHaveCount(0);

      await trigger.click();
      await pickFlatOption(page, 'Option 2');

      await expect(clear).toHaveAttribute(
        'data-variant',
        'fade-contrast-filled'
      );

      await expect(trigger).toHaveAttribute(
        'data-variant',
        'fade-contrast-filled'
      );
    });

    test('should outline the trigger of a pipe cleared after initialization', async ({
      page,
    }) => {
      await goto(page, STORY.pipeFill);

      const root = page.getByTestId('e2eFilterBarPipeFill');
      const trigger = pipeTrigger(root, 0);
      const clear = pipeAction(root, 0);

      await expect(trigger).toHaveAttribute(
        'data-variant',
        'fade-contrast-filled'
      );

      await clear.click();

      await expect(clear).toHaveCount(0);

      await expect(trigger).toHaveAttribute(
        'data-variant',
        'fade-contrast-outline'
      );
    });

    test('should outline both halves of a pipe cleared by its own clear button', async ({
      page,
    }) => {
      await goto(page, STORY.pipeFill);

      const root = page.getByTestId('e2eFilterBarPipeFill');
      const trigger = pipeTrigger(root, 2);
      const clear = pipeAction(root, 2);

      await expect(trigger).toHaveAttribute(
        'data-variant',
        'fade-contrast-filled'
      );

      await expect(clear).toHaveAttribute(
        'data-variant',
        'fade-contrast-filled'
      );

      await clear.click();

      await expect(trigger).toHaveAttribute(
        'data-variant',
        'fade-contrast-outline'
      );

      await expect(clear).toHaveAttribute(
        'data-variant',
        'fade-contrast-outline'
      );
    });

    test('states', async ({ page }) => {
      await goto(page, STORY.pipeFill);

      const root = page.getByTestId('e2eFilterBarPipeFill');

      await pipeTrigger(root, 1).click();
      await pickFlatOption(page, 'Option 2');

      await expect(pipeAction(root, 1)).toHaveAttribute(
        'data-variant',
        'fade-contrast-filled'
      );

      const target = page.getByTestId('e2eScreenshotTarget');

      await expect(target).toBeVisible();
      await e2eScreenshotThemes(page, '04-pipe-fill');
    });
  });

  test.describe('NoOptions', () => {
    for (const pipeName of [
      'Tenant',
      'MultiSelect',
      'TreeSelect',
      'MultiTreeSelect',
    ]) {
      test(`should show the message in place of the list of ${pipeName}`, async ({
        page,
      }) => {
        await goto(page, STORY.noOptions);

        await page.getByRole('button', { name: pipeName, exact: true }).click();

        const panel = page.locator('[data-slot="filter-bar-select-popover"]');

        await expect(panel).toBeVisible();

        await expect(panel.getByRole('status')).toHaveText('No options');

        await expect(panel.getByRole('searchbox')).toHaveCount(0);
        await expect(panel.getByRole('textbox')).toHaveCount(0);
        await expect(panel.getByRole('option')).toHaveCount(0);
        await expect(panel.getByRole('row')).toHaveCount(0);
      });
    }

    test('states', async ({ page }) => {
      await goto(page, STORY.noOptions);
      await page.getByRole('button', { name: 'Tenant' }).click();

      await expect(
        page.locator('[data-slot="filter-bar-select-popover"]')
      ).toBeVisible();

      const target = page.getByTestId('e2eScreenshotTarget');

      await expect(target).toBeVisible();
      await e2eScreenshotThemes(page, '05-no-options');
    });

    test('tree states', async ({ page }) => {
      await goto(page, STORY.noOptions);

      await page
        .getByRole('button', { name: 'TreeSelect', exact: true })
        .click();

      await expect(
        page.locator('[data-slot="filter-bar-select-popover"]')
      ).toBeVisible();

      const target = page.getByTestId('e2eScreenshotTarget');

      await expect(target).toBeVisible();
      await e2eScreenshotThemes(page, '06-no-options-tree');
    });
  });

  test.describe('DateWithoutValues', () => {
    test('should open on the period editor and keep Tab out of the calendars', async ({
      page,
    }) => {
      const popover = await openDateEditorWithKeyboard(
        page,
        STORY.dateWithoutValues
      );

      const from = popover.getByTestId('date-from');
      const to = popover.getByTestId('date-to');
      const fromSegments = from.locator('[role="spinbutton"]');
      const toSegments = to.locator('[role="spinbutton"]');
      const apply = popover.getByRole('button', { name: /Apply/ });

      const calendars = popover.locator(
        '[data-slot="calendar"], [role="grid"]'
      );

      await expect(popover.locator('[class*="dateEditorHeader"]')).toHaveCount(
        0
      );

      await expect(calendars.first()).toBeVisible();

      // jsdom performs no sequential focus navigation: Tab crosses the 3 segments of From,
      // closes its calendar and lands on To without ever entering a calendar grid.
      for (let i = 1; i < 3; i += 1) {
        await page.keyboard.press('Tab');
        await expect(fromSegments.nth(i)).toBeFocused();
      }

      await page.keyboard.press('Tab');
      await expect(toSegments.first()).toBeFocused();
      // The single inline calendar moved to To; it never received focus or left a second grid behind.
      await expect(calendars).toHaveCount(1);

      for (let i = 1; i < 3; i += 1) {
        await page.keyboard.press('Tab');
        await expect(toSegments.nth(i)).toBeFocused();
      }

      await page.keyboard.press('Tab');
      await expect(apply).toBeFocused();
      await expect(calendars).toHaveCount(0);

      await page.keyboard.press('Shift+Tab');
      await expect(toSegments.last()).toBeFocused();

      await page.keyboard.press('Shift+Tab');

      await expect(popover.locator('[role="spinbutton"]:focus')).toHaveCount(1);

      await expect(calendars).toHaveCount(1);
    });

    test('states', async ({ page }) => {
      await openDateEditorWithKeyboard(page, STORY.dateWithoutValues);

      const target = page.getByTestId('e2eScreenshotTarget');

      await expect(target).toBeVisible();
      await e2eScreenshotThemes(page, '07-date-without-values');
    });
  });

  test.describe('CustomTreeValue', () => {
    test('custom node values', async ({ page }) => {
      await goto(page, STORY.customTreeValue);

      const root = page.getByTestId('e2eFilterBarMultiTreeSelectValueTemplate');
      const trigger = page.getByRole('button', { name: 'Status' });

      await trigger.click();

      const panel = page.locator('[data-slot="filter-bar-select-popover"]');

      const longOption = panel.getByRole('row', {
        name: /The operating system/,
      });

      await expect(panel).toBeVisible();

      await expect(
        panel.locator('.e2e-filter-bar-multi-tree-select-value-template__icon')
      ).toHaveCount(2);

      await expect(panel.locator('[data-slot="chevron"]:visible')).toHaveCount(
        2
      );

      await expect(
        panel
          .getByRole('row')
          .first()
          .locator('[data-slot="filter-bar-option-mark"]')
      ).toBeVisible();

      await expect(
        panel.locator(
          '.e2e-filter-bar-multi-tree-select-value-template__count',
          {
            hasText: /^0$/,
          }
        )
      ).toBeVisible();

      await expect(longOption).toBeVisible();

      const longBox = await requireBox(longOption);

      const nameBox = longOption.locator(
        '.e2e-filter-bar-multi-tree-select-value-template__name'
      );

      const widths = await getWidths(nameBox);

      expect(longBox.height).toBeGreaterThan(32);
      expect(widths.scroll).toBeLessThanOrEqual(widths.client + 1);

      const viewport = page.viewportSize() ?? { width: 1200, height: 720 };

      await page.mouse.move(viewport.width - 1, viewport.height - 1);

      const target = page.getByTestId('e2eScreenshotTarget');

      await expect(target).toBeVisible();
      await e2eScreenshotThemes(page, '08-custom-tree-value');

      const nameSpan = nameBox.locator('> span');

      await expect(nameSpan).toHaveCSS('white-space', 'normal');
      await page.getByTestId('e2eMultilineOptionsToggle').click();
      await trigger.click();
      await expect(nameSpan).toHaveCSS('white-space', 'nowrap');
      await page.getByTestId('e2eMultilineOptionsToggle').click();
      await trigger.click();
      await expect(nameSpan).toHaveCSS('white-space', 'normal');

      const search = panel.getByRole('searchbox', { name: 'Search' });

      await search.fill('incompatible');
      await expect(longOption).toBeVisible();
      await expect(longOption.locator('mark')).toHaveText('incompatible');

      await expect(
        panel.getByRole('row', { name: /4\.3\.0\.269/ })
      ).toBeHidden();

      await search.fill('');
      await panel.getByRole('row', { name: /4\.3\.0\.269/ }).click();
      await page.keyboard.press('Escape');
      await expect(pipeValue(root, 0)).toHaveText('4.3.0.269');
    });
  });

  test.describe('SelectAllCounter', () => {
    const openCounterPipe = async (
      page: Page,
      name: 'MultiSelect' | 'MultiTreeSelect' | 'Without Counter'
    ): Promise<Locator> => {
      await goto(page, STORY.selectAllCounter);
      await page.getByRole('button', { name, exact: true }).click();

      const panel = page.locator('[data-slot="filter-bar-select-popover"]');

      await expect(panel).toBeVisible();

      return panel;
    };

    test('should show the counter with the number of selectable options', async ({
      page,
    }) => {
      const multiselect = await openCounterPipe(page, 'MultiSelect');

      await expect(
        multiselect.locator('[data-slot="filter-bar-select-all-counter"]')
      ).toHaveText('8');

      const tree = await openCounterPipe(page, 'MultiTreeSelect');

      await expect(
        tree.locator('[data-slot="filter-bar-select-all-counter"]')
      ).toHaveText('10');
    });

    test('should recalculate the counter while searching', async ({ page }) => {
      const tree = await openCounterPipe(page, 'MultiTreeSelect');

      await tree.getByRole('searchbox', { name: 'Search' }).fill('Admin');

      await expect(
        tree.locator('[data-slot="filter-bar-select-all-counter"]')
      ).toHaveText('3');

      const multiselect = await openCounterPipe(page, 'MultiSelect');

      await multiselect.getByRole('searchbox', { name: 'Search' }).fill('1');

      await expect(
        multiselect.locator('[data-slot="filter-bar-select-all-counter"]')
      ).toHaveText('1');
    });

    test('should keep a gap between the label and the counter', async ({
      page,
    }) => {
      const tree = await openCounterPipe(page, 'MultiTreeSelect');

      await expect(
        tree.locator('[data-slot="filter-bar-select-all-counter"]')
      ).toHaveCSS('margin-inline-start', '4px');
    });

    test('should not render the counter when the option is off', async ({
      page,
    }) => {
      const multiselect = await openCounterPipe(page, 'Without Counter');

      await expect(
        multiselect.locator('[data-slot="filter-bar-select-all-counter"]')
      ).toHaveCount(0);

      await expect(multiselect.getByRole('option').first()).toContainText(
        'Select all'
      );
    });

    test('panel', async ({ page }) => {
      const panel = await openCounterPipe(page, 'MultiTreeSelect');

      await expect(panel).toBeVisible();
      await e2eScreenshotThemes(page, '09-select-all-counter', panel);
    });
  });

  test.describe('DateWithHint', () => {
    test('states', async ({ page }) => {
      const popover = await openDateEditorWithKeyboard(
        page,
        STORY.dateWithHint
      );

      await expect(popover.locator('[role="grid"]').first()).toBeVisible();
      await expect(popover.getByRole('alert')).toBeVisible();

      await expect(popover.getByRole('alert')).toContainText(
        'The period cannot start later than it ends'
      );

      const target = page.getByTestId('e2eScreenshotTarget');

      await expect(target).toBeVisible();
      await e2eScreenshotThemes(page, '10-hint');
    });
  });

  test.describe('ResetHeight', () => {
    const triggerHosts = [
      '[data-slot="filter-bar-pipe"]',
      '[data-slot="filter-bar-add"]',
    ];

    const expectTriggersAre32px = async (bar: Locator) => {
      for (const host of triggerHosts) {
        const triggers = bar.locator(
          `${host} > [data-slot="button"], ${host} [data-slot="button"]`
        );

        for (const trigger of await triggers.all()) {
          await expect(trigger).toHaveCSS('height', '32px');
        }
      }
    };

    test('sizes every select trigger to 32px', async ({ page }) => {
      await goto(page, STORY.resetHeight);

      const bar = page.getByTestId('e2eFilterBarResetHeightBar');

      await expect(
        bar.locator('[data-slot="filter-bar-pipe"] > [data-slot="button"]')
      ).toHaveCount(4);

      await expectTriggersAre32px(bar);
    });

    test('does not grow when the reset button appears', async ({ page }) => {
      await goto(page, STORY.resetHeight);

      const bar = page.getByTestId('e2eFilterBarResetHeightBar');
      const reset = bar.locator('[data-slot="filter-bar-reset"]');

      await expect(reset).toHaveCount(0);
      await expectTriggersAre32px(bar);

      const before = await requireBox(bar);

      expect(before.height).toBe(32);

      await page.getByTestId('e2eShowReset').click();
      await expect(reset).toBeVisible();

      const after = await requireBox(bar);

      expect(after.height).toBe(before.height);
      expect(after.height).toBe(32);
      await expectTriggersAre32px(bar);
    });
  });

  test.describe('Browser-only checks', () => {
    test('uses keyboard focus modality with a focus ring and pointer without it', async ({
      page,
    }) => {
      await goto(page, STORY.interaction);

      const selectTrigger = page.getByRole('button', { name: 'Select' });

      await selectTrigger.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('listbox', { name: 'Select' })).toBeVisible();
      await page.keyboard.press('Escape');

      await expect(page.getByRole('listbox', { name: 'Select' })).toHaveCount(
        0
      );

      await expect(selectTrigger).toBeFocused();

      const keyboardOutline = await selectTrigger.evaluate(
        (el) => getComputedStyle(el, '::after').outlineColor
      );

      expect(keyboardOutline).not.toBe('rgba(0, 0, 0, 0)');

      await selectTrigger.click();
      await expect(page.getByRole('listbox', { name: 'Select' })).toBeVisible();

      await expect
        .poll(() =>
          selectTrigger.evaluate(
            (el) => getComputedStyle(el, '::after').outlineColor
          )
        )
        .toBe('rgba(0, 0, 0, 0)');
    });

    test('portals the panel outside the bar and restores trigger focus on Escape', async ({
      page,
    }) => {
      await goto(page, STORY.interaction);

      const bar = page.locator('[data-slot="filter-bar"]').first();
      const trigger = page.getByRole('button', { name: 'Select' });

      await trigger.click();

      const listbox = page.getByRole('listbox', { name: 'Select' });

      await expect(listbox).toBeVisible();

      const isPortaledOutsideBar = await listbox.evaluate(
        (el, barEl) => !barEl?.contains(el),
        await bar.elementHandle()
      );

      expect(isPortaledOutsideBar).toBe(true);

      const triggerBox = await requireBox(trigger);

      const popoverBox = await requireBox(
        page.locator('[data-slot="filter-bar-select-popover"]')
      );

      expect(Math.abs(popoverBox.x - triggerBox.x)).toBeLessThanOrEqual(1);

      expect(popoverBox.y).toBeGreaterThanOrEqual(
        triggerBox.y + triggerBox.height
      );

      await page.keyboard.press('Escape');
      await expect(listbox).toHaveCount(0);
      await expect(trigger).toBeFocused();
    });

    test.describe('touch input', () => {
      test.use({ hasTouch: true });

      test('opens the date editor on touch without focusing a date segment', async ({
        page,
      }) => {
        await goto(page, STORY.interaction);

        const dateTrigger = page.getByRole('button', {
          name: 'Date',
          exact: true,
        });

        await dateTrigger.tap();

        const popover = page.locator('[data-slot="filter-bar-date-popover"]');

        await expect(popover).toBeVisible();

        const focusedTestId = await page.evaluate(
          () =>
            (document.activeElement as HTMLElement | null)
              ?.closest('[data-testid]')
              ?.getAttribute('data-testid') ?? null
        );

        expect(focusedTestId).not.toBe('date-from');
      });
    });

    test('covers readonly, text editor, saved-filter actions, save dialog and add-open flow', async ({
      page,
    }) => {
      await goto(page, STORY.interaction);

      const bar = page.locator('[data-slot="filter-bar"]').first();

      // Readonly pipe has no popover; its clear button empties it in place.
      const readonlyPipe = bar.locator('[data-slot="filter-bar-pipe"]').first();

      await expect(readonlyPipe).toContainText('fixed');
      await readonlyPipe.getByRole('button', { name: 'Clear' }).click();
      await expect(readonlyPipe).toHaveAttribute('data-empty', 'true');

      await expect(
        page.locator('[data-slot="filter-bar-date-popover"]')
      ).toHaveCount(0);

      // Text pipe applies a draft with Ctrl+Enter and restores focus to its trigger.
      const textTrigger = page.getByRole('button', { name: /^Text/ });

      await textTrigger.click();

      const textarea = page.getByRole('textbox', { name: 'Text' });

      await expect(textarea).toBeVisible();
      await textarea.fill('updated text');
      await textarea.press('Control+Enter');
      await expect(textTrigger).toContainText('updated text');
      await expect(textTrigger).toBeFocused();

      // Saved filter actions menu exposes Save, Rename and Reset for a saved+changed filter.
      const savedTrigger = bar.getByRole('button', {
        name: 'Interaction',
        exact: true,
      });

      await savedTrigger.click();
      await page.getByRole('option', { name: 'saved', exact: true }).click();
      await page.getByRole('button', { name: /^pipe/ }).click();

      const savedPipeTextarea = page.getByRole('textbox', { name: 'pipe' });

      await savedPipeTextarea.fill('changed text');
      await savedPipeTextarea.press('Control+Enter');

      const actionsTrigger = bar.getByRole('button', {
        name: 'Filter actions',
      });

      await actionsTrigger.click();

      await page.getByRole('menuitem', { name: 'Save', exact: true }).click();

      await expect(page.getByTestId('last-event')).toHaveText(
        'save:onlyChanges'
      );

      await actionsTrigger.click();
      await page.getByRole('menuitem', { name: 'Rename' }).click();

      const nameInput = page.getByRole('textbox', { name: /New name/ });

      await nameInput.fill('renamed');

      await page.getByRole('button', { name: 'Save', exact: true }).click();

      await expect(page.getByTestId('last-event')).toHaveText('save:newName');

      // Adding a pipe from the Add menu opens its editor immediately.
      await bar.getByRole('button', { name: 'Add filter' }).click();
      await page.getByRole('menuitemcheckbox', { name: 'DateTime' }).click();

      await expect(
        page.locator('[data-slot="filter-bar-date-popover"]')
      ).toBeVisible();
    });

    test.describe('America/New_York timezone', () => {
      test.use({ timezoneId: 'America/New_York' });

      test('renders date and datetime values in local New York time', async ({
        page,
      }) => {
        await goto(page, STORY.interaction);

        const datetimeTrigger = page.getByRole('button', { name: /^DateTime/ });

        // 10:30–12:45 local New York time stays 10:30–12:45 in New York (14:30–16:45 in UTC).
        await expect(datetimeTrigger).toContainText('10:30');
        await expect(datetimeTrigger).toContainText('12:45');

        await datetimeTrigger.click();

        const popover = page.locator('[data-slot="filter-bar-date-popover"]');

        await expect(popover.getByTestId('date-from')).toContainText(
          '2025-03-10'
        );

        await expect(popover.getByTestId('time-from')).toContainText('10:30');
      });
    });

    test('has no axe violations across closed states and open panels', async ({
      page,
    }) => {
      const cases: Array<{
        story: string;
        open?: (p: Page) => Promise<void>;
      }> = [
        { story: STORY.states },
        { story: STORY.filters },
        {
          story: STORY.optionCaption,
          open: async (p) => {
            await p
              .getByRole('button', { name: 'Multiline', exact: true })
              .click();

            await expect(p.getByRole('listbox')).toBeVisible();
          },
        },
        {
          story: STORY.customTreeValue,
          open: async (p) => {
            await p.getByRole('button', { name: 'Status' }).click();
            await expect(p.getByRole('treegrid')).toBeVisible();
          },
        },
        {
          story: STORY.dateWithHint,
          open: async (p) => {
            const trigger = p.getByRole('button', { name: /^Date/ });

            await trigger.focus();
            await p.keyboard.press('Enter');

            await expect(
              p.locator('[data-slot="filter-bar-date-popover"]')
            ).toBeVisible();
          },
        },
      ];

      for (const { story, open } of cases) {
        await goto(page, story);
        await open?.(page);

        await expectNoAxeViolations(page);
      }
    });

    test('renders clean pipe seam, hides divider on hover, indents tree children and fits date footer', async ({
      page,
    }) => {
      // 1. Removable empty pipe has no inner seam border and hides its divider on hover.
      await goto(page, STORY.states);

      const removableEmpty = page
        .locator('[data-slot="filter-bar-pipe"][data-removable][data-empty]')
        .first();

      const trigger = removableEmpty.locator(':scope > [data-slot="button"]');

      const action = removableEmpty.locator(
        '[class*="actionWrapper"] > [data-slot="button"]'
      );

      const divider = removableEmpty.locator('[class*="divider"]');

      expect(
        await trigger.evaluate(
          (el) => getComputedStyle(el, '::before').borderRightStyle
        )
      ).toBe('none');

      expect(
        await action.evaluate(
          (el) => getComputedStyle(el, '::before').borderLeftStyle
        )
      ).toBe('none');

      await expect(divider).toBeVisible();
      await trigger.hover();
      await expect(divider).toBeHidden();
      await action.hover();
      await expect(divider).toBeHidden();

      // 2. Date editor footer fits inside the popover without clipping even with an error hint.
      const popover = await openDateEditorWithKeyboard(
        page,
        STORY.dateWithHint
      );

      const popoverBox = await requireBox(popover);

      const applyBox = await requireBox(
        popover.getByRole('button', { name: /Apply/ })
      );

      expect(applyBox.y + applyBox.height).toBeLessThanOrEqual(
        popoverBox.y + popoverBox.height + 1
      );

      // 3. Tree pipe indents nested child rows deeper than root rows.
      await goto(page, STORY.selectAllCounter);

      await page
        .getByRole('button', { name: 'MultiTreeSelect', exact: true })
        .click();

      const parentRow = page.getByRole('row', {
        name: 'Management and Configuration',
      });

      const childRow = page.getByRole('row', { name: 'Administrator' }).first();

      const parentPadding = await parentRow.evaluate((el) =>
        parseFloat(getComputedStyle(el).paddingInlineStart)
      );

      const childPadding = await childRow.evaluate((el) =>
        parseFloat(getComputedStyle(el).paddingInlineStart)
      );

      expect(childPadding).toBeGreaterThan(parentPadding);
    });
  });
});
