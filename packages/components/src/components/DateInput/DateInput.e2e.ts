import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';

import { e2eGotoStory, e2eScreenshotThemes } from '../../../e2e/utils';

test.describe('DateInput', () => {
  test('state and style', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-dateinput--state-and-style');
    await e2eScreenshotThemes(page, '01');
  });

  test('placeholder hidden state', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-dateinput--state-and-style');

    const row = (label: string) =>
      page.getByLabel(label, { exact: true }).first();

    const placeholderOpacities = (locator: Locator) =>
      locator
        .locator('[data-placeholder]')
        .evaluateAll((elements) =>
          elements.map((element) => getComputedStyle(element).opacity)
        );

    for (const label of ['disabled', 'readonly']) {
      const field = row(label);

      await expect(field.locator('..')).toHaveAttribute(
        'data-placeholder-hidden',
        'true'
      );

      const opacities = await placeholderOpacities(field);

      expect(opacities.length).toBeGreaterThan(0);
      expect(opacities.every((opacity) => opacity === '0')).toBe(true);
    }

    for (const label of [
      'disabled showPlaceholder',
      'readonly showPlaceholder',
    ]) {
      const field = row(label);

      await expect(field.locator('..')).not.toHaveAttribute(
        'data-placeholder-hidden'
      );

      const opacities = await placeholderOpacities(field);

      expect(opacities.length).toBeGreaterThan(0);
      expect(opacities.every((opacity) => opacity === '1')).toBe(true);
    }
  });
});
