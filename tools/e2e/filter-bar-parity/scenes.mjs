import { expect } from '@playwright/test';

export const FIXED_CLOCK_ISO = '2026-01-15T10:00:00Z';
export const VIEWPORT = { width: 1200, height: 720 };
export const LOCALE = 'ru-RU';
export const TIMEZONE = 'UTC';

const themes = ['light', 'dark'];

const applyTheme = async (page, theme) => {
  await page.evaluate((nextTheme) => {
    document.body.classList.toggle('kbq-light', nextTheme === 'light');
    document.body.classList.toggle('kbq-dark', nextTheme === 'dark');
  }, theme);
};

const openAngularPipe = async (page, pipeClass, pipeIndex = 0) => {
  const trigger = page
    .locator(`${pipeClass} .kbq-select__trigger`)
    .nth(pipeIndex);

  await trigger.click();
};

const openReactPipe = async (page, accessibleName, exact = true) => {
  await page
    .getByRole('button', { name: accessibleName, exact })
    .first()
    .click();
};

const settle = async (page) => {
  await page.evaluate(async () => {
    await document.fonts.ready;

    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );
  });
};

const fixtureTarget = {
  type: 'testId',
  testId: 'e2eScreenshotTarget',
  angularPaneSelector: '.cdk-overlay-pane',
};

export const scenes = {
  '01': {
    title: 'E2eFilterBarStates: full closed state matrix',
    angular: {
      component: 'E2eFilterBarStates',
      path: '/E2eFilterBarStates',
      steps: async () => {},
    },
    react: {
      storyId: 'e2e-filterbar--states',
      steps: async () => {},
    },
    capture: fixtureTarget,
    locale: LOCALE,
    clock: FIXED_CLOCK_ISO,
    themes,
    reviewedRegions: [],
  },
  '02-filters': {
    title: 'E2eFilterBarFilters: saved picker trigger states',
    angular: {
      component: 'E2eFilterBarFilters',
      path: '/E2eFilterBarFilters',
      steps: async () => {},
    },
    react: {
      storyId: 'e2e-filterbar--filters',
      steps: async () => {},
    },
    capture: fixtureTarget,
    locale: LOCALE,
    clock: FIXED_CLOCK_ISO,
    themes,
    reviewedRegions: [],
  },
  '03-option-caption': {
    title: 'E2eFilterBarOptionCaption: caption and wrapping fixture',
    angular: {
      component: 'E2eFilterBarOptionCaption',
      path: '/E2eFilterBarOptionCaption',
      steps: async () => {},
    },
    react: {
      storyId: 'e2e-filterbar--option-caption',
      steps: async () => {},
    },
    capture: fixtureTarget,
    locale: LOCALE,
    clock: FIXED_CLOCK_ISO,
    themes,
    reviewedRegions: [],
  },
  '04-pipe-fill': {
    title: 'E2eFilterBarPipeFill: second trigger filled with Option 2',
    angular: {
      component: 'E2eFilterBarPipeFill',
      path: '/E2eFilterBarPipeFill',
      steps: async (page) => {
        await openAngularPipe(page, '.kbq-pipe__multiselect', 1);

        await page
          .locator('.cdk-overlay-pane .kbq-option', { hasText: 'Option 2' })
          .click();

        await page.mouse.click(1000, 150);
        await expect(page.locator('.cdk-overlay-pane')).toHaveCount(0);

        await expect(
          page.locator('.kbq-pipe__multiselect .kbq-button_filled')
        ).toHaveCount(2);
      },
    },
    react: {
      storyId: 'e2e-filterbar--pipe-fill',
      steps: async (page) => {
        const root = page.getByTestId('e2eFilterBarPipeFill');

        await openReactPipe(page, /^MultiSelect/);

        await page
          .getByRole('option', { name: 'Option 2', exact: true })
          .click();

        await page.mouse.click(1000, 150);

        await expect(
          page.locator('[data-slot="filter-bar-select-popover"]')
        ).toHaveCount(0);

        await expect(
          root.locator(
            '[data-slot="filter-bar-pipe"] > [data-slot="button"][data-variant="fade-contrast-filled"]'
          )
        ).toHaveCount(2);
      },
    },
    capture: fixtureTarget,
    locale: LOCALE,
    clock: FIXED_CLOCK_ISO,
    themes,
    reviewedRegions: [],
  },
  '05-no-options': {
    title: 'E2eFilterBarNoOptions: open empty flat select',
    angular: {
      component: 'E2eFilterBarNoOptions',
      path: '/E2eFilterBarNoOptions',
      steps: async (page) => {
        await openAngularPipe(page, '.kbq-pipe__select');

        await expect(
          page.locator('.cdk-overlay-pane .kbq-select-no-options')
        ).toBeVisible();
      },
    },
    react: {
      storyId: 'e2e-filterbar--no-options',
      steps: async (page) => {
        await openReactPipe(page, 'Tenant');

        await expect(page.getByRole('status')).toHaveText(
          'Нет доступных опций'
        );
      },
    },
    capture: fixtureTarget,
    locale: LOCALE,
    clock: FIXED_CLOCK_ISO,
    themes,
    reviewedRegions: [],
  },
  '06-no-options-tree': {
    title: 'E2eFilterBarNoOptions: open empty tree select',
    angular: {
      component: 'E2eFilterBarNoOptions',
      path: '/E2eFilterBarNoOptions',
      steps: async (page) => {
        await openAngularPipe(page, '.kbq-pipe__tree-select');

        await expect(
          page.locator('.cdk-overlay-pane .kbq-select-no-options')
        ).toBeVisible();
      },
    },
    react: {
      storyId: 'e2e-filterbar--no-options',
      steps: async (page) => {
        await openReactPipe(page, 'TreeSelect');

        await expect(page.getByRole('status')).toHaveText(
          'Нет доступных опций'
        );
      },
    },
    capture: fixtureTarget,
    locale: LOCALE,
    clock: FIXED_CLOCK_ISO,
    themes,
    reviewedRegions: [],
  },
  '07-date-without-values': {
    title:
      'E2eFilterBarDateWithoutValues: opened via Enter on custom period editor',
    angular: {
      component: 'E2eFilterBarDateWithoutValues',
      path: '/E2eFilterBarDateWithoutValues',
      steps: async (page) => {
        await page.locator('.kbq-pipe__date button').first().focus();
        await page.keyboard.press('Enter');

        await expect(
          page.locator('.kbq-pipe-date__popover kbq-calendar').first()
        ).toBeVisible();
      },
    },
    react: {
      storyId: 'e2e-filterbar--date-without-values',
      steps: async (page) => {
        await page.getByRole('button', { name: /^Date/ }).first().focus();

        await page.keyboard.press('Enter');

        await expect(
          page
            .locator('[data-slot="filter-bar-date-popover"] [role="grid"]')
            .first()
        ).toBeVisible();
      },
    },
    capture: fixtureTarget,
    locale: LOCALE,
    clock: FIXED_CLOCK_ISO,
    themes,
    reviewedRegions: [],
  },
  '08-custom-tree-value': {
    title:
      'E2eFilterBarMultiTreeSelectValueTemplate: custom icons, counts and wrapping',
    angular: {
      component: 'E2eFilterBarMultiTreeSelectValueTemplate',
      path: '/E2eFilterBarMultiTreeSelectValueTemplate',
      steps: async (page) => {
        await openAngularPipe(page, '.kbq-pipe__multi-tree-select');

        await expect(
          page.locator('.kbq-pipe-multi-tree-select__panel_custom-value')
        ).toBeVisible();

        await page.mouse.move(VIEWPORT.width - 1, VIEWPORT.height - 1);
      },
    },
    react: {
      storyId: 'e2e-filterbar--custom-tree-value',
      steps: async (page) => {
        await openReactPipe(page, 'Состояние');
        await expect(page.getByRole('treegrid')).toBeVisible();
        await page.mouse.move(VIEWPORT.width - 1, VIEWPORT.height - 1);
      },
    },
    capture: fixtureTarget,
    locale: LOCALE,
    clock: FIXED_CLOCK_ISO,
    themes,
    reviewedRegions: [],
  },
  '09-select-all-counter': {
    title:
      'E2eFilterBarSelectAllCounter: portaled multi-tree-select panel with counter',
    angular: {
      component: 'E2eFilterBarSelectAllCounter',
      path: '/E2eFilterBarSelectAllCounter',
      steps: async (page) => {
        await openAngularPipe(page, '.kbq-pipe__multi-tree-select', 0);

        await expect(
          page.locator('.cdk-overlay-pane .kbq-pipe-select-all__counter')
        ).toHaveText('10');
      },
    },
    react: {
      storyId: 'e2e-filterbar--select-all-counter',
      steps: async (page) => {
        await openReactPipe(page, 'MultiTreeSelect');

        await expect(
          page.locator('[data-slot="filter-bar-select-all-counter"]')
        ).toHaveText('10');
      },
    },
    capture: {
      type: 'overlay',
      angularSelector: '.cdk-overlay-pane',
      reactSelector: '[data-slot="filter-bar-select-popover"]',
    },
    locale: LOCALE,
    clock: FIXED_CLOCK_ISO,
    themes,
    reviewedRegions: [],
  },
  '10-hint': {
    title:
      'E2eFilterBarDateWithHint: inverted range error hint and disabled Apply',
    angular: {
      component: 'E2eFilterBarDateWithHint',
      path: '/E2eFilterBarDateWithHint',
      steps: async (page) => {
        await page.locator('.kbq-pipe__date button').first().focus();
        await page.keyboard.press('Enter');

        await expect(
          page.locator('.kbq-pipe-date__popover .kbq-date-period__hint')
        ).toBeVisible();
      },
    },
    react: {
      storyId: 'e2e-filterbar--date-with-hint',
      steps: async (page) => {
        await page.getByRole('button', { name: /^Date/ }).first().focus();

        await page.keyboard.press('Enter');

        await expect(page.getByRole('alert')).toBeVisible();
      },
    },
    capture: fixtureTarget,
    locale: LOCALE,
    clock: FIXED_CLOCK_ISO,
    themes,
    reviewedRegions: [],
  },
};

export const sceneHelpers = { applyTheme, settle };
