import { expect, test } from '@playwright/test';

import {
  e2eExpectSurface,
  e2eExpectTokenColor,
  e2eGotoStory,
  e2eScreenshotThemes,
} from '../../../e2e/utils';

test.describe('ActionsPanel', () => {
  test('open', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-actionspanel--open');
    await e2eScreenshotThemes(page, '01');
  });

  test('surface parity', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-actionspanel--open');
    await e2eExpectSurface(page.getByTestId('e2eScreenshotTarget'), '32px');
  });

  test('keeps the More trigger active while its menu is open', async ({
    page,
  }) => {
    await e2eGotoStory(page, 'e2e-actionspanel--more');
    const trigger = page.locator('[data-slot="more-action"]');

    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await e2eExpectTokenColor(
      trigger,
      'background-color',
      '--kbq-states-background-contrast-active'
    );
  });
});
