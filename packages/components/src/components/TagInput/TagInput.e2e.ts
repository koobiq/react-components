import { expect, test } from '@playwright/test';

import { e2eGotoStory, e2eScreenshotThemes } from '../../../e2e/utils';

test.describe('TagInput', () => {
  test('state and style', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-taginput--state-and-style');
    await e2eScreenshotThemes(page, '01');
  });

  test('placeholder hidden geometry', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-taginput--state-and-style');

    // The grid labels differ in length and the field stretches to the wider of the label and the
    // control, so the rendered width follows the label. Measure the input's intrinsic width instead:
    // the hidden placeholder must keep sizing it.
    const intrinsicInputSize = (label: string) =>
      page
        .getByLabel(label, { exact: true })
        .first()
        .evaluate((element) => {
          const input = element as HTMLInputElement;
          const { flex, width } = input.style;

          input.style.flex = 'none';
          input.style.width = 'max-content';

          const rect = input.getBoundingClientRect();

          input.style.flex = flex;
          input.style.width = width;

          return { width: rect.width, height: rect.height };
        });

    expect(await intrinsicInputSize('disabled')).toEqual(
      await intrinsicInputSize('disabled showPlaceholder')
    );

    expect(await intrinsicInputSize('readonly')).toEqual(
      await intrinsicInputSize('readonly showPlaceholder')
    );
  });
});
