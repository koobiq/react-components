import { expect, test } from '@playwright/test';

import { e2eGotoStory, e2eScreenshotThemes } from '../../../e2e/utils';

test.describe('IconButton', () => {
  test('state and style', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-iconbutton--state-and-style');
    await e2eScreenshotThemes(page, '01');
  });

  test('expanded state uses the active color', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-iconbutton--expanded-states');

    const color = (testId: string) =>
      page.getByTestId(testId).evaluate((el) => getComputedStyle(el).color);

    expect(await color('expanded')).toBe(await color('pressed'));
    expect(await color('expanded-disabled')).toBe(await color('disabled'));
  });
});
