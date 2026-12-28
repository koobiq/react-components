import { expect, test } from '@playwright/test';

import {
  e2eExpectTokenColor,
  e2eGotoStory,
  e2eScreenshotThemes,
} from '../../../e2e/utils';

test.describe('ContentPanel', () => {
  test('open', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-contentpanel--open');
    await expect(page.getByTestId('body')).toHaveCSS('inline-size', '224px');
    await e2eScreenshotThemes(page, '01');
  });

  test('respects a custom margin instead of adding the default gap', async ({
    page,
  }) => {
    await e2eGotoStory(page, 'e2e-contentpanel--custom-margin');
    await expect(page.getByTestId('body')).toHaveCSS('inline-size', '232px');
  });

  test('respects a zero margin without docking', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-contentpanel--no-margin');
    await expect(page.getByTestId('body')).toHaveCSS('inline-size', '240px');
  });

  test('positions the open panel before the portal is available', async ({
    page,
  }) => {
    await e2eGotoStory(page, 'e2e-contentpanel--before-hydration');

    const panel = page.getByTestId('panel');

    await expect(panel).toHaveCSS('position', 'absolute');
    await expect(panel).toHaveCSS('inset-inline-end', '0px');
  });

  test('removes the standalone margin only while docked', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-contentpanel--standalone');

    const panel = page.getByTestId('panel');
    const toggle = page.getByRole('button', { name: 'Toggle docking' });

    await expect(panel).toHaveCSS('margin-inline-start', '16px');
    await toggle.click();
    await expect(panel).toHaveCSS('margin-inline-start', '0px');
    await toggle.click();
    await expect(panel).toHaveCSS('margin-inline-start', '16px');
  });

  test('docked', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-contentpanel--docked');

    const body = page.getByTestId('body');
    const toggle = page.getByRole('button', { name: 'Toggle docking' });

    await expect(body).toHaveCSS('inline-size', '240px');
    await e2eScreenshotThemes(page, '02');

    await toggle.click();
    await expect(body).toHaveCSS('inline-size', '224px');

    const handle = page.getByRole('separator');
    const box = await handle.boundingBox();
    expect(box).toBeTruthy();

    const x = box!.x + box!.width / 2;
    const y = box!.y + box!.height / 2;

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 40, y);
    await page.mouse.up();

    await expect(body).toHaveCSS('inline-size', '184px');
    await toggle.click();
    await expect(body).toHaveCSS('inline-size', '200px');
    await handle.dblclick();
    await expect(body).toHaveCSS('inline-size', '240px');
  });

  test('keeps the docked divider next to the main content in RTL', async ({
    page,
  }) => {
    await e2eGotoStory(page, 'e2e-contentpanel--docked');

    await page.getByTestId('e2eScreenshotTarget').evaluate((container) => {
      container.setAttribute('dir', 'rtl');
    });

    const dialog = page.getByRole('dialog');
    const body = page.getByTestId('body');

    await expect(body).toHaveCSS('inline-size', '240px');
    const panelBox = await dialog.boundingBox();
    const bodyBox = await body.boundingBox();

    expect(panelBox!.x + panelBox!.width).toBe(bodyBox!.x);
    await expect(dialog).not.toHaveCSS('box-shadow', 'none');

    await e2eExpectTokenColor(
      dialog,
      'box-shadow',
      '--kbq-shadow-overflow-compact-right'
    );

    await page.getByRole('button', { name: 'Toggle docking' }).click();
    await expect(dialog).toHaveCSS('box-shadow', 'none');
  });
});
