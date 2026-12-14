import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { e2eGotoStory, e2eScreenshotThemes } from '../../../e2e/utils';

type Point = { x: number; y: number };

type Box = { x: number; y: number; width: number; height: number };

const sign = (p1: Point, p2: Point, p3: Point): number =>
  (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);

const contains = (
  point: Point,
  triangle: readonly [Point, Point, Point]
): boolean => {
  const [a, b, c] = triangle;

  const d1 = sign(point, a, b);
  const d2 = sign(point, b, c);
  const d3 = sign(point, c, a);
  const hasNegative = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPositive = d1 > 0 || d2 > 0 || d3 > 0;

  return !(hasNegative && hasPositive);
};

const boxOf = async (locator: Locator): Promise<Box> => {
  const box = await locator.boundingBox();

  if (!box) {
    throw new Error(`No box for ${locator}`);
  }

  return box;
};

const openByName = async (
  page: Page,
  name: string,
  testId: string
): Promise<Locator> => {
  await page.getByRole('button', { name }).click();

  const panel = page.getByTestId(testId);

  await expect(panel).toBeVisible();

  return panel;
};

const siteFlyout = (page: Page): Locator =>
  page.locator('[data-slot="app-switcher-site-flyout"]');

const groupFlyout = (page: Page): Locator =>
  page.locator('[data-slot="app-switcher-group-flyout"]');

test.describe('AppSwitcher interactions', () => {
  test.beforeEach(async ({ page }) => {
    await e2eGotoStory(page, 'e2e-appswitcher--interactions');
  });

  test('keeps a single active row', async ({ page }) => {
    const panel = await openByName(page, 'Rows', 'rows-panel');

    await expect(panel.locator('[data-app-switcher-row]:focus')).toHaveCount(1);
    await expect(panel.getByRole('menuitem')).toHaveCount(3);

    await page.keyboard.press('ArrowDown');

    await expect(panel.locator('[data-app-switcher-row]:focus')).toHaveCount(1);

    await expect(panel.locator('[data-app-switcher-row]:focus')).toHaveText(
      'Two'
    );
  });

  test('activates a same-document link and a no-link pick', async ({
    page,
  }) => {
    const panel = await openByName(page, 'Keys', 'keys-panel');

    await panel.getByRole('menuitem', { name: 'Monitor' }).press('Enter');
    await expect(page).toHaveURL(/#monitor/);
    await expect(panel).toBeVisible();

    await panel.getByRole('menuitem', { name: 'Disaster recovery' }).click();

    await expect(
      siteFlyout(page).getByRole('menuitem', { name: 'Backup' })
    ).toBeVisible();

    await siteFlyout(page).getByRole('menuitem', { name: 'Backup' }).click();

    await expect(page.getByTestId('pick-readout')).toHaveText('Backup');
    await expect(panel).toBeVisible();
    await expect(siteFlyout(page)).toHaveCount(0);
  });

  test('toggles a non-button trigger on Space and Enter once', async ({
    page,
  }) => {
    const trigger = page.getByRole('button', { name: 'Plain trigger' });
    const panel = page.getByTestId('plain-panel');

    await trigger.focus();
    await page.keyboard.press(' ');
    await expect(panel).toBeVisible();

    await trigger.click();
    await expect(panel).toBeHidden();

    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(panel).toBeVisible();

    // Three clicks and a cancelled press must never arm a stale toggle flag.
    await trigger.click();
    await expect(panel).toBeHidden();
    await trigger.click();
    await expect(panel).toBeVisible();

    const box = await boxOf(trigger);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x - 60, box.y);
    await page.mouse.up();
    await expect(panel).toBeHidden();

    await trigger.click();
    await expect(panel).toBeVisible();
  });

  test('Shift+Tab from a row closes, and native Tab from search stays inside', async ({
    page,
  }) => {
    const rows = await openByName(page, 'Rows', 'rows-panel');

    await page.keyboard.press('Shift+Tab');

    await expect(rows).toBeHidden();
    await expect(page.getByRole('button', { name: 'Rows' })).toBeFocused();

    const scroll = await openByName(page, 'Scroll', 'scroll-panel');
    const search = scroll.getByRole('searchbox');

    await expect(search).toBeFocused();
    await page.keyboard.press('Tab');

    await expect(
      scroll.getByRole('menuitem', { name: 'Scroll app 1', exact: true })
    ).toBeFocused();

    await expect(scroll).toBeVisible();

    await page.keyboard.press('Shift+Tab');
    await expect(scroll).toBeHidden();
    await expect(page.getByRole('button', { name: 'Scroll' })).toBeFocused();
  });

  test('scrolls inside the panel without closing and closes on document or registered scroll', async ({
    page,
  }) => {
    const panel = await openByName(page, 'Scroll', 'scroll-panel');
    const search = panel.getByRole('searchbox');

    await panel.evaluate((element) => {
      element.scrollTop = 240;
    });

    await expect(panel).toBeVisible();

    const searchBox = await boxOf(search);
    const panelBox = await boxOf(panel);

    expect(searchBox.y).toBeGreaterThanOrEqual(panelBox.y - 1);
    expect(searchBox.y).toBeLessThan(panelBox.y + 80);

    const menu = panel.getByRole('menu');
    await search.fill('Scroll app 1');
    await expect(menu).toBeVisible();

    const padding = await menu.evaluate(
      (element) => getComputedStyle(element).paddingTop
    );

    const wrapperPadding = await menu.evaluate((element) =>
      element.parentElement
        ? getComputedStyle(element.parentElement).paddingTop
        : ''
    );

    expect(padding).toBe('0px');
    expect(wrapperPadding).not.toBe('0px');
    expect(wrapperPadding).not.toBe(padding);

    await page.keyboard.press('Escape');
    await expect(search).toHaveValue('');
    await expect(panel).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();

    const registered = await openByName(page, 'Registered', 'registered-panel');

    await page.getByTestId('registered-scroll').evaluate((element) => {
      element.scrollTop = 80;
    });

    await expect(registered).toBeHidden();

    const staying = await openByName(page, 'Rows', 'rows-panel');

    await page.getByTestId('unregistered-scroll').evaluate((element) => {
      element.scrollTop = 80;
    });

    await expect(staying).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(staying).toBeHidden();

    const scrolled = await openByName(page, 'Scroll', 'scroll-panel');

    await page.evaluate(() => {
      window.scrollTo(0, 400);
    });

    await expect(scrolled).toBeHidden();
  });

  test('reports a flipped popup and a clipped trigger', async ({ page }) => {
    const flipped = await openByName(page, 'Flipped', 'flipped-panel');

    await expect(flipped).toHaveAttribute('data-placement', 'top');
    await page.keyboard.press('Escape');
    await expect(flipped).toBeHidden();

    await page.getByRole('button', { name: 'Placement' }).click();

    await expect(page.getByTestId('placement-readout')).toContainText(
      'trigger-clipped:true'
    );

    await expect(page.getByTestId('placement-panel')).toBeVisible();
  });

  test('chains Escape inside an enclosing popover', async ({ page }) => {
    await page.getByRole('button', { name: 'Host popover' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();

    const panel = await openByName(page, 'Escape switcher', 'escape-panel');

    await panel.getByRole('menuitem', { name: 'Site B' }).click();
    await expect(siteFlyout(page)).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(siteFlyout(page)).toHaveCount(0);
    await expect(panel).toBeVisible();

    await expect(
      page.getByRole('button', { name: 'Host popover' })
    ).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();

    await expect(
      page.getByRole('button', { name: 'Host popover' })
    ).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('leaves the root open when focus enters a newer overlay', async ({
    page,
  }) => {
    const panel = await openByName(page, 'Newer switcher', 'newer-panel');

    await page.evaluate(() =>
      window.dispatchEvent(new Event('e2e:open-newer-overlay'))
    );

    const action = page.getByRole('button', { name: 'Overlay action' });

    await action.focus();

    await expect(action).toBeFocused();
    await expect(panel).toBeVisible();
  });

  test('withholds a flyout switch for 49 ms and commits it at 50 ms', async ({
    page,
  }) => {
    await expectHoverSwitch(page, 'Timing', 'timing-panel', 'right');
    await expect(siteFlyout(page)).toBeVisible();
  });

  test('withholds a flipped flyout switch for 49 ms and commits it at 50 ms', async ({
    page,
  }) => {
    await expectHoverSwitch(page, 'Flipped', 'flipped-panel', 'left');
    await expect(siteFlyout(page)).toBeVisible();
  });

  test('hides the tooltip while open and shows it on a fresh entry', async ({
    page,
  }) => {
    const trigger = page.getByRole('button', { name: 'Tooltip apps' });

    await trigger.scrollIntoViewIfNeeded();
    const initialBox = await boxOf(trigger);

    await page.mouse.move(initialBox.x - 30, initialBox.y);

    await page.mouse.move(
      initialBox.x + initialBox.width / 2,
      initialBox.y + initialBox.height / 2,
      { steps: 5 }
    );

    await expect(page.getByRole('tooltip')).toHaveText('Applications');

    await trigger.click();
    await expect(page.getByRole('tooltip')).toHaveCount(0);
    await expect(page.getByTestId('tooltip-panel')).toBeVisible();

    const box = await boxOf(trigger);

    await page.mouse.move(box.x - 40, box.y);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByRole('tooltip')).toHaveCount(0);

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('tooltip-panel')).toBeHidden();
    await page.mouse.move(box.x - 40, box.y, { steps: 3 });

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
      steps: 3,
    });

    await expect(page.getByRole('tooltip')).toHaveText('Applications');
  });
});

const expectHoverSwitch = async (
  page: Page,
  triggerName: string,
  testId: string,
  side: 'left' | 'right'
): Promise<void> => {
  const panel = await openByName(page, triggerName, testId);
  const owner = panel.getByRole('menuitem', { name: 'Site B' });

  const baseTime = new Date('2026-01-15T00:00:00.000Z');
  await page.clock.install({ time: baseTime });
  await owner.hover();
  const flyout = siteFlyout(page);

  await expect(
    flyout.getByRole('menuitem', { name: 'Shared B1' })
  ).toBeVisible();

  await expect(flyout).toHaveAttribute('data-placement', side);

  const ownerBox = await boxOf(owner);
  const flyoutBox = await boxOf(flyout);

  const origin: Point = {
    x: side === 'right' ? ownerBox.x + 16 : ownerBox.x + ownerBox.width - 16,
    y: ownerBox.y + ownerBox.height - 2,
  };

  const outside: Point = { x: origin.x, y: ownerBox.y + ownerBox.height };

  const nearX = side === 'right' ? flyoutBox.x : flyoutBox.x + flyoutBox.width;

  const triangle = [
    outside,
    { x: nearX, y: flyoutBox.y },
    { x: nearX, y: flyoutBox.y + flyoutBox.height },
  ] as const;

  const inside: Point = {
    x: side === 'right' ? ownerBox.x + 36 : ownerBox.x + ownerBox.width - 36,
    y: ownerBox.y + ownerBox.height,
  };

  expect(
    contains(inside, triangle),
    'sibling point inside the safe triangle'
  ).toBe(true);

  // Freeze time completely before hovering the sibling row so scheduling the
  // 50 ms switch is not affected by real-time CDP roundtrips or timer buckets.
  await page.mouse.move(origin.x, origin.y);
  // Aim slightly ahead of the live fake clock so its internal real-time tick
  // between roundtrips cannot make the target timestamp fall into the past.
  const pausedAt = await page.evaluate(() => Date.now() + 50);
  await page.clock.pauseAt(pausedAt);
  await page.mouse.move(outside.x, outside.y);
  await page.mouse.move(inside.x, inside.y);

  await page.clock.runFor(49);

  // Read synchronously: retrying web assertions wait in real time.
  const pendingText = await flyout.textContent();
  expect(pendingText).toContain('Shared B1');
  expect(pendingText).not.toContain('Remote C');

  await page.clock.runFor(1);

  const committedText = await flyout.textContent();
  expect(committedText).toContain('Remote C');
  expect(committedText).not.toContain('Shared B1');
};

test.describe('AppSwitcher visual', () => {
  test('open root panel', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-appswitcher--open');
    await expect(page.getByTestId('e2eScreenshotTarget')).toBeVisible();
    await e2eScreenshotThemes(page, '01');
  });

  test('positioned site and group flyouts', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-appswitcher--flyouts');

    const root = page.getByTestId('flyout-root');

    await root.getByRole('menuitem', { name: 'Disaster recovery' }).click();
    await expect(siteFlyout(page)).toBeVisible();
    await siteFlyout(page).getByRole('menuitem', { name: 'Ops' }).click();
    await expect(groupFlyout(page)).toBeVisible();

    await screenshotPanelUnion(page, '02');
  });
});

const screenshotPanelUnion = async (
  page: Page,
  name: string
): Promise<void> => {
  const clip = await unionClip(page);

  await expect(page).toHaveScreenshot(`${name}-light.png`, { clip });

  await page.evaluate(() => {
    document.body.classList.remove('kbq-light');
    document.body.classList.add('kbq-dark');
  });

  await expect(page).toHaveScreenshot(`${name}-dark.png`, { clip });

  await page.evaluate(() => {
    document.body.classList.remove('kbq-dark');
    document.body.classList.add('kbq-light');
  });
};

const unionClip = async (page: Page) => {
  const panels = page.locator(
    '[data-slot="app-switcher"], [data-slot="app-switcher-site-flyout"], [data-slot="app-switcher-group-flyout"]'
  );

  const count = await panels.count();
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = 0;
  let bottom = 0;

  for (let index = 0; index < count; index += 1) {
    const box = await panels.nth(index).boundingBox();

    if (!box) continue;

    left = Math.min(left, box.x);
    top = Math.min(top, box.y);
    right = Math.max(right, box.x + box.width);
    bottom = Math.max(bottom, box.y + box.height);
  }

  const pad = 28;

  return {
    x: Math.max(0, left - pad),
    y: Math.max(0, top - pad),
    width: right - left + pad * 2,
    height: bottom - top + pad * 2,
  };
};
