import { expect, test } from '@playwright/test';

import {
  e2eExpectSurface,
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
});
