import { expect, test } from '@playwright/test';

import {
  e2eExpectSurface,
  e2eExpectTokenColor,
  e2eGotoStory,
  e2eScreenshotThemes,
} from '../../../e2e/utils';

test.describe('SidePanel', () => {
  // The panel is as tall as the page, so a short viewport keeps the screenshot small.
  test.use({ viewport: { width: 600, height: 280 } });

  test('open', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-sidepanel--open');
    await e2eScreenshotThemes(page, '01');
  });

  test('lays the card out inside the shell', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-sidepanel--open');

    const card = page.getByTestId('card');

    await e2eExpectSurface(card, '14.8px');
    await e2eExpectTokenColor(card, 'background-color', '--kbq-background-bg');
    await e2eExpectTokenColor(card, 'box-shadow', '--kbq-shadow-overlay');

    const actual = await page.evaluate(() => {
      const px = (token: string) => {
        const probe = document.createElement('div');

        probe.style.paddingTop = `var(${token})`;
        document.body.append(probe);

        const value = getComputedStyle(probe).paddingTop;

        probe.remove();

        return value;
      };

      const read = (testid: string) =>
        getComputedStyle(document.querySelector(`[data-testid="${testid}"]`)!);

      const panel = read('e2eScreenshotTarget');
      const header = read('header');
      const body = read('body');
      const footer = read('footer');

      const wrapper = getComputedStyle(
        document.querySelector('[data-testid="card"]')!.lastElementChild!
      );

      const close = getComputedStyle(
        document.querySelector('[aria-label="Close"]')!.parentElement!
      );

      return {
        sizeS: px('--kbq-size-s'),
        sizeL: px('--kbq-size-l'),
        sizeXl: px('--kbq-size-xl'),
        sizeXxl: px('--kbq-size-xxl'),
        panel: {
          paddingTop: panel.paddingTop,
          paddingRight: panel.paddingRight,
          paddingBottom: panel.paddingBottom,
          paddingLeft: panel.paddingLeft,
          backgroundColor: panel.backgroundColor,
          boxShadow: panel.boxShadow,
          pointerEvents: panel.pointerEvents,
        },
        header: {
          paddingTop: header.paddingTop,
          paddingRight: header.paddingRight,
          paddingBottom: header.paddingBottom,
          paddingLeft: header.paddingLeft,
          textOverflow: header.textOverflow,
          whiteSpace: header.whiteSpace,
        },
        body: {
          paddingTop: body.paddingTop,
          paddingRight: body.paddingRight,
          paddingBottom: body.paddingBottom,
          paddingLeft: body.paddingLeft,
        },
        footer: {
          paddingTop: footer.paddingTop,
          paddingRight: footer.paddingRight,
          paddingBottom: footer.paddingBottom,
          paddingLeft: footer.paddingLeft,
          columnGap: footer.columnGap,
        },
        close: {
          position: close.position,
          top: close.top,
          right: close.right,
          marginLeft: close.marginLeft,
          marginRight: close.marginRight,
        },
        wrapperDisplay: wrapper.display,
        wrapperFlexDirection: wrapper.flexDirection,
      };
    });

    expect(actual.panel).toEqual({
      paddingTop: actual.sizeS,
      paddingRight: '0px',
      paddingBottom: actual.sizeS,
      paddingLeft: actual.sizeS,
      backgroundColor: 'rgba(0, 0, 0, 0)',
      boxShadow: 'none',
      pointerEvents: 'none',
    });

    expect(actual.header).toEqual({
      paddingTop: actual.sizeL,
      paddingRight: `${parseFloat(actual.sizeL) * 2 + parseFloat(actual.sizeXxl)}px`,
      paddingBottom: actual.sizeL,
      paddingLeft: actual.sizeXxl,
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    });

    expect(actual.body).toEqual({
      paddingTop: '1px',
      paddingRight: actual.sizeXxl,
      paddingBottom: actual.sizeXxl,
      paddingLeft: actual.sizeXxl,
    });

    expect(actual.footer).toEqual({
      paddingTop: actual.sizeXl,
      paddingRight: actual.sizeXxl,
      paddingBottom: actual.sizeXl,
      paddingLeft: actual.sizeXxl,
      columnGap: actual.sizeL,
    });

    expect(actual.close).toEqual({
      position: 'absolute',
      top: actual.sizeL,
      right: actual.sizeL,
      marginLeft: '0px',
      marginRight: '0px',
    });

    expect(actual.wrapperDisplay).toBe('flex');
    expect(actual.wrapperFlexDirection).toBe('column');
  });

  test('custom children scroll when mixed with sections', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-sidepanel--mixed-children');

    const metrics = await page.evaluate(() => {
      const card = document.querySelector('[data-testid="card"]')!;
      const header = document.querySelector('[data-testid="header"]')!;
      const custom = document.querySelector('[data-testid="custom"]')!;
      const wrapper = card.lastElementChild as HTMLElement;
      const scrollArea = custom.parentElement as HTMLElement;
      const style = getComputedStyle(scrollArea);

      return {
        headerIsDirectChild: header.parentElement === wrapper,
        scrollAreaIsDirectChild: scrollArea.parentElement === wrapper,
        overflow: style.overflow,
        minBlockSize: style.minBlockSize,
        clientHeight: scrollArea.clientHeight,
        scrollHeight: scrollArea.scrollHeight,
      };
    });

    expect(metrics.headerIsDirectChild).toBe(true);
    expect(metrics.scrollAreaIsDirectChild).toBe(true);
    expect(metrics.overflow).toMatch(/auto|scroll/);
    expect(metrics.minBlockSize).toBe('0px');
    expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);
  });

  test('custom children scroll inside the card', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-sidepanel--custom-children');

    const metrics = await page.evaluate(() => {
      const card = document.querySelector('[data-testid="card"]')!;
      const wrapper = card.lastElementChild as HTMLElement;
      const style = getComputedStyle(wrapper);

      return {
        display: style.display,
        overflow: style.overflow,
        minBlockSize: style.minBlockSize,
        clientHeight: wrapper.clientHeight,
        scrollHeight: wrapper.scrollHeight,
      };
    });

    expect(metrics.display).not.toBe('contents');
    expect(metrics.overflow).toMatch(/auto|scroll/);
    expect(metrics.minBlockSize).toBe('0px');
    expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);
  });

  test('a click on the gap closes the panel', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-sidepanel--open');

    const panel = page.getByTestId('e2eScreenshotTarget');
    const box = await panel.boundingBox();

    expect(box).toBeTruthy();

    await page.mouse.click(box!.x + 2, box!.y + box!.height / 2);

    await expect(panel).toHaveCount(0);
  });

  test('resizes from the inner edge', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-sidepanel--resizable');

    const panel = page.getByTestId('e2eScreenshotTarget');
    const handle = page.getByRole('separator');
    const box = await handle.boundingBox();

    expect(box).toBeTruthy();

    const before = await panel.evaluate(
      (element) => element.getBoundingClientRect().width
    );

    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();

    await page.mouse.move(
      box!.x + box!.width / 2 + 80,
      box!.y + box!.height / 2
    );

    await page.mouse.up();

    await expect(panel).toBeVisible();

    const after = await panel.evaluate(
      (element) => element.getBoundingClientRect().width
    );

    expect(after).toBeGreaterThan(before + 50);
  });
});
