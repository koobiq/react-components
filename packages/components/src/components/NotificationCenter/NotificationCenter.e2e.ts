import { createRequire } from 'node:module';

import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { e2eGotoStory, e2eScreenshotThemes } from '../../../e2e/utils';

const INTERACTION_STORY = 'e2e-notificationcenter--interaction';
const PANEL_STATES_STORY = 'e2e-notificationcenter--panel-states';
const POPOVER_STORY = 'e2e-notificationcenter--popover';

const requireBox = async (locator: Locator) => {
  const box = await locator.boundingBox();

  if (!box) {
    throw new Error('Expected a visible element with a bounding box');
  }

  return box;
};

const gotoInteraction = async (
  page: Page,
  params: Record<string, string | number | boolean> = {}
): Promise<Locator> => {
  const query = new URLSearchParams(
    Object.entries(params).map(([key, value]) => [key, String(value)])
  ).toString();

  await e2eGotoStory(
    page,
    query ? `${INTERACTION_STORY}&${query}` : INTERACTION_STORY
  );

  return page.getByTestId('trigger');
};

const openWithKeyboard = async (page: Page, trigger: Locator) => {
  await trigger.focus();
  await page.keyboard.press('Enter');

  const panel = page.getByRole('dialog', { name: 'Notifications' });

  await expect(panel).toBeVisible();

  await expect(
    page.getByTestId('kbq-notification-center-silent-mode-toggle')
  ).toBeFocused();

  return panel;
};

const expectNoAxeViolations = async (page: Page) => {
  await page.addScriptTag({
    path: createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
  });

  const violations = await page.evaluate(async () => {
    const results = await (
      window as unknown as {
        axe: { run: (context: Document) => Promise<{ violations: unknown[] }> };
      }
    ).axe.run(document);

    return results.violations;
  });

  expect(violations).toEqual([]);
};

const readHarness = (page: Page) =>
  page.evaluate(() => {
    const harness = window.__ncHarness;

    if (!harness) {
      throw new Error('NotificationCenter harness is not mounted');
    }

    return {
      nextPageCalls: harness.nextPageCalls,
      reloadCalls: harness.reloadCalls,
      readIds: [...harness.readIds],
      deletedIds: [...harness.deletedIds],
      silentMode: harness.store.getSnapshot().silentMode,
      unreadCount: harness.store.getSnapshot().unreadCount,
    };
  });

test.describe('NotificationCenter', () => {
  test('side placement screenshot', async ({ page }) => {
    await e2eGotoStory(page, PANEL_STATES_STORY);
    await expect(page.getByTestId('e2eScreenshotTarget')).toBeVisible();
    await e2eScreenshotThemes(page, '01');
  });

  test('popover placement screenshot', async ({ page }) => {
    await e2eGotoStory(page, POPOVER_STORY);
    await expect(page.getByTestId('e2eScreenshotTarget')).toBeVisible();
    await e2eScreenshotThemes(page, '02');
  });

  test('opens with a focus ring on keyboard and without it on pointer, returning focus on close', async ({
    page,
  }) => {
    const trigger = await gotoInteraction(page);

    await trigger.focus();
    await page.keyboard.press('Enter');

    const bell = page.getByTestId('kbq-notification-center-silent-mode-toggle');

    await expect(bell).toBeFocused();

    const keyboardOutline = await bell.evaluate(
      (el) => getComputedStyle(el, '::after').outlineColor
    );

    expect(keyboardOutline).not.toBe('rgba(0, 0, 0, 0)');

    // Keyboard focus on the bell opens its tooltip: the first Escape closes
    // only that tooltip, the second closes the panel and restores focus.
    await expect(page.locator('[role="tooltip"]')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('[role="tooltip"]')).toHaveCount(0);
    await expect(page.getByRole('dialog')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(bell).toBeFocused();

    const pointerOutline = await bell.evaluate(
      (el) => getComputedStyle(el, '::after').outlineColor
    );

    expect(pointerOutline).toBe('rgba(0, 0, 0, 0)');

    await page.getByTestId('kbq-notification-center-close-button').click();
    await expect(trigger).toBeFocused();
  });

  test('loops Tab and Shift+Tab within the panel and its portaled menu', async ({
    page,
  }) => {
    const trigger = await gotoInteraction(page);
    await openWithKeyboard(page, trigger);

    const panel = page.getByTestId('panel');

    await page.keyboard.press('Shift+Tab');

    const lastInsidePanel = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="panel"]');

      return root?.contains(document.activeElement) ?? false;
    });

    expect(lastInsidePanel).toBe(true);

    await page.keyboard.press('Tab');

    await expect(
      page.getByTestId('kbq-notification-center-silent-mode-toggle')
    ).toBeFocused();

    for (let step = 0; step < 14; step += 1) {
      await page.keyboard.press('Tab');

      const inside = await page.evaluate(() => {
        const root = document.querySelector('[data-testid="panel"]');

        return root?.contains(document.activeElement) ?? false;
      });

      expect(inside).toBe(true);
    }

    await page
      .getByTestId('kbq-notification-center-silent-mode-toggle')
      .focus();

    await page.keyboard.press('Enter');

    await expect(
      page.getByTestId('kbq-notification-center-do-not-disturb-button')
    ).toBeVisible();

    for (let step = 0; step < 4; step += 1) {
      await page.keyboard.press('Tab');

      const insideOverlay = await page.evaluate(() => {
        const panelEl = document.querySelector('[data-testid="panel"]');
        const menuEl = document.querySelector('[role="menu"]');

        return Boolean(
          panelEl?.contains(document.activeElement) ||
          menuEl?.contains(document.activeElement)
        );
      });

      expect(insideOverlay).toBe(true);
    }

    await expect(panel).toBeVisible();
  });

  test('Escape closes a nested tooltip first, then the panel, not an enclosing SidePanel', async ({
    page,
  }) => {
    const trigger = await gotoInteraction(page);

    await trigger.click();

    const panel = page.getByRole('dialog', { name: 'Notifications' });

    await expect(panel).toBeVisible();

    const tooltipTrigger = panel.getByTestId('row-tooltip-trigger').first();

    await tooltipTrigger.hover();

    // The portaled tooltip is visually shown, though React Aria's
    // ariaHideOutside currently marks its portal container aria-hidden.
    const rowTooltip = page.locator('[role="tooltip"]');

    await expect(rowTooltip).toHaveText('Details for initial-0');
    await expect(rowTooltip).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(rowTooltip).toHaveCount(0);
    await expect(panel).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(trigger).toBeFocused();

    const nestedTrigger = await gotoInteraction(page, { sidePanel: 1 });
    const sideDialog = page.getByTestId('side-panel-dialog');

    await expect(sideDialog).toBeVisible();
    await openWithKeyboard(page, nestedTrigger);

    // First Escape closes the bell tooltip, the second closes the panel only.
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');

    await expect(
      page.getByRole('dialog', { name: 'Notifications' })
    ).toBeHidden();

    await expect(sideDialog).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(sideDialog).toBeHidden();
  });

  test('menu selection keeps the panel open and toast click closes it', async ({
    page,
  }) => {
    const trigger = await gotoInteraction(page);
    const panel = await openWithKeyboard(page, trigger);

    await page.keyboard.press('Enter');

    await page
      .getByTestId('kbq-notification-center-do-not-disturb-button')
      .click();

    await expect(panel).toBeVisible();
    expect((await readHarness(page)).silentMode).toBe(true);

    const bell = page.getByTestId('kbq-notification-center-silent-mode-toggle');

    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(bell).toBeFocused();

    await page.keyboard.press('Enter');

    const showNotifications = page.getByTestId(
      'kbq-notification-center-show-notifications-button'
    );

    await expect(showNotifications).toBeVisible();
    await showNotifications.click();

    await expect(panel).toBeVisible();
    expect((await readHarness(page)).silentMode).toBe(false);

    await page.evaluate(() => {
      window.__ncHarness?.store.push({
        id: 'toast-entry',
        date: '2026-01-15T09:45:00.000Z',
        title: 'Critical alert',
      });
    });

    const toastRegion = page.locator('[data-slot="toast-region"]');

    await expect(toastRegion).toContainText('Critical alert');
    await toastRegion.getByText('Critical alert').click();

    await expect(panel).toBeHidden();
    await expect(trigger).toBeFocused();
    expect((await readHarness(page)).readIds).toContain('toast-entry');

    // Once the toast exits and unmounts (the story clock freezes Date.now(),
    // so auto-dismiss is not reliable), focus must stay on the live trigger.
    await toastRegion.getByRole('button', { name: 'Close' }).click();
    await expect(toastRegion).toHaveCount(0, { timeout: 5000 });
    await expect(trigger).toBeFocused();

    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe(
      'BUTTON'
    );
  });

  test('dismisses on page and registered scroll, while real list scroll requests pages', async ({
    page,
  }) => {
    const trigger = await gotoInteraction(page, {
      externalScroll: 1,
      pageScroll: 1,
      state: 'long',
      unregisteredScroll: 1,
    });

    const panel = await openWithKeyboard(page, trigger);
    const list = page.getByTestId('kbq-notification-center-container');

    await list.hover({ position: { x: 180, y: 400 } });
    await page.mouse.wheel(0, 6000);

    await expect
      .poll(async () => (await readHarness(page)).nextPageCalls)
      .toBe(1);

    await expect(panel).toBeVisible();

    const unregistered = page.getByTestId('unregistered-scroll');

    await unregistered.hover();
    await page.mouse.wheel(0, 200);

    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        })
    );

    await expect(panel).toBeVisible();

    const external = page.getByTestId('external-scroll');

    await external.hover();
    await page.mouse.wheel(0, 120);

    await expect(panel).toBeHidden();

    await openWithKeyboard(page, trigger);

    // Close the bell tooltip first so the outside wheel is not spent on it.
    await page.keyboard.press('Escape');
    await page.mouse.move(8, 360);
    await page.mouse.wheel(0, 300);

    await expect(panel).toBeHidden();
  });

  test('bottom retry requests a single page and keeps focus in the panel', async ({
    page,
  }) => {
    const trigger = await gotoInteraction(page, { state: 'long' });

    await page.evaluate(() => {
      if (window.__ncHarness) {
        window.__ncHarness.pageMode = 'fail';
      }
    });

    const panel = await openWithKeyboard(page, trigger);
    const list = page.getByTestId('kbq-notification-center-container');

    await list.hover({ position: { x: 180, y: 400 } });
    await page.mouse.wheel(0, 10000);

    await expect(
      page.getByTestId('kbq-notification-center-load-more-error')
    ).toBeVisible();

    expect((await readHarness(page)).nextPageCalls).toBe(1);

    await page
      .getByTestId('kbq-notification-center-load-more-retry-button')
      .click();

    await expect(list).toBeFocused();
    await expect(panel).toBeVisible();

    await expect
      .poll(async () => (await readHarness(page)).nextPageCalls)
      .toBe(2);

    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        })
    );

    expect((await readHarness(page)).nextPageCalls).toBe(2);
  });

  test('reopening with a pre-set footer does not jump from the top', async ({
    page,
  }) => {
    const trigger = await gotoInteraction(page, {
      preFooter: 1,
      state: 'long',
    });

    const panel = await openWithKeyboard(page, trigger);
    const list = page.getByTestId('kbq-notification-center-container');

    await expect(
      page.getByTestId('kbq-notification-center-load-more-error')
    ).toBeAttached();

    const firstScrollTop = await list.evaluate((el) => el.scrollTop);

    expect(firstScrollTop).toBe(0);

    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();

    await openWithKeyboard(page, trigger);

    const reopenedScrollTop = await list.evaluate((el) => el.scrollTop);

    expect(reopenedScrollTop).toBe(0);
  });

  test('reduced motion disables smooth scrolling', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });

    const trigger = await gotoInteraction(page, { state: 'long' });
    await openWithKeyboard(page, trigger);

    const list = page.getByTestId('kbq-notification-center-container');

    const smoothBehavior = await list.evaluate(
      (el) => getComputedStyle(el).scrollBehavior
    );

    expect(smoothBehavior).toBe('smooth');

    await list.evaluate((el) => {
      const win = window as Window & { __scrollCalls?: ScrollBehavior[] };

      win.__scrollCalls = [];

      el.scrollTo = ((options: ScrollToOptions) => {
        if (options.behavior) {
          win.__scrollCalls?.push(options.behavior);
        }
      }) as typeof el.scrollTo;

      window.__ncHarness?.store.setLoadingMore(true);
    });

    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as Window & { __scrollCalls?: ScrollBehavior[] })
              .__scrollCalls
        )
      )
      .toContain('smooth');

    await page.emulateMedia({ reducedMotion: 'reduce' });

    await expect
      .poll(() => list.evaluate((el) => getComputedStyle(el).scrollBehavior))
      .toBe('auto');

    await list.evaluate(() => {
      window.__ncHarness?.store.setLoadingMore(false);
    });

    await expect(
      page.getByTestId('kbq-notification-center-load-more')
    ).toBeHidden();

    await list.evaluate(() => {
      window.__ncHarness?.store.setLoadingMore(true);
    });

    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as Window & { __scrollCalls?: ScrollBehavior[] })
              .__scrollCalls
        )
      )
      .toContain('instant');
  });

  test('deletion retains focus on the successor clear of the sticky header', async ({
    page,
  }) => {
    const trigger = await gotoInteraction(page, { state: 'long' });
    const panel = await openWithKeyboard(page, trigger);
    const list = page.getByTestId('kbq-notification-center-container');

    const removeButtons = panel.getByTestId(
      'kbq-notification-item-remove-button'
    );

    const count = await removeButtons.count();

    const target = removeButtons.nth(count - 2);

    await target.focus();

    await list.evaluate((el) => {
      const header = el.querySelector<HTMLElement>(
        '[data-slot="notification-center-group-header"]'
      );

      el.scrollTop = el.scrollHeight - el.clientHeight - 60;
      header?.scrollIntoView({ block: 'start' });
    });

    await page.keyboard.press('Enter');

    await expect(removeButtons).toHaveCount(count - 1);
    await expect(removeButtons.nth(count - 2)).toBeFocused();

    const clearance = await page.evaluate(() => {
      const listEl = document.querySelector<HTMLElement>(
        '[data-testid="kbq-notification-center-container"]'
      );

      const header = listEl?.querySelector<HTMLElement>(
        '[data-slot="notification-center-group-header"]'
      );

      const active = document.activeElement;

      if (!listEl || !header || !active) {
        return -1;
      }

      return (
        active.getBoundingClientRect().top -
        (listEl.getBoundingClientRect().top +
          header.getBoundingClientRect().height)
      );
    });

    expect(clearance).toBeGreaterThanOrEqual(-1);

    await panel
      .getByTestId('kbq-notification-center-remove-all-button')
      .click();

    await expect(list).toBeFocused();

    await expect(
      page.getByTestId('kbq-notification-center-empty')
    ).toBeVisible();
  });

  test('reading keeps row and title bounds and moves time into the dot slot', async ({
    page,
  }) => {
    const trigger = await gotoInteraction(page);
    const panel = await openWithKeyboard(page, trigger);

    const unreadRow = panel
      .locator('[data-testid="kbq-notification-item"]')
      .first();

    const measure = async (row: Locator) => {
      const rowBox = await requireBox(row);

      const titleBox = await requireBox(
        row.getByTestId('kbq-notification-item-title')
      );

      const timeBox = await requireBox(
        row.getByTestId('kbq-notification-item-time-value')
      );

      const dotBox = await requireBox(
        row.locator('[data-slot="notification-center-unread-dot"]')
      );

      return {
        rowHeight: rowBox.height,
        titleWidth: titleBox.width,
        timeLeft: timeBox.x,
        timeRight: timeBox.x + timeBox.width,
        dotRight: dotBox.x + dotBox.width,
      };
    };

    const before = await measure(unreadRow);

    const id = await unreadRow.evaluate((row) => {
      const harness = window.__ncHarness;

      if (!harness) {
        throw new Error('NotificationCenter harness is not mounted');
      }

      const entry = harness.store
        .getSnapshot()
        .items.find(
          (item) => item.title === row.querySelector('p')?.textContent
        );

      if (!entry) {
        throw new Error('Unread entry not found');
      }

      harness.store.markRead(entry.id);

      return entry.id;
    });

    expect((await readHarness(page)).readIds).toContain(id);

    const after = await measure(unreadRow);

    expect(Math.abs(after.rowHeight - before.rowHeight)).toBeLessThanOrEqual(
      0.5
    );

    expect(Math.abs(after.titleWidth - before.titleWidth)).toBeLessThanOrEqual(
      0.5
    );

    // Unread rows render [time, dot]; read rows hide the dot with order: -1,
    // so reading shifts the time right into the dot's former slot at the end.
    expect(after.timeLeft).toBeGreaterThan(before.timeLeft + 4);

    expect(Math.abs(after.timeRight - before.dotRight)).toBeLessThanOrEqual(
      0.5
    );
  });

  test('stays inside left/right/top/bottom viewport edges', async ({
    page,
  }) => {
    const cases = [
      { triggerLeft: 0, triggerTop: 360, placement: 'start' },
      { triggerRight: 1, triggerTop: 360, placement: 'end' },
      { triggerLeft: 600, triggerTop: 0, popover: 1 },
      { triggerLeft: 600, triggerTop: 688, popover: 1 },
    ] as const;

    for (const params of cases) {
      const trigger = await gotoInteraction(page, params);
      await openWithKeyboard(page, trigger);

      const panel = page.getByTestId('panel');
      const box = await requireBox(panel);

      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(1200);
      expect(box.y + box.height).toBeLessThanOrEqual(720);
    }
  });

  test('places end to the physical left in RTL', async ({ page }) => {
    const trigger = await gotoInteraction(page, {
      rtl: 1,
      placement: 'end',
      triggerLeft: 500,
      triggerTop: 120,
    });

    await openWithKeyboard(page, trigger);

    const triggerBox = await requireBox(trigger);
    const panelBox = await requireBox(page.getByTestId('panel'));

    expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(triggerBox.x);
  });

  test('keeps a pinned panel on the window edge after resizing', async ({
    page,
  }) => {
    const trigger = await gotoInteraction(page, {
      pin: 'right',
      placement: 'start',
      triggerLeft: 100,
      triggerTop: 80,
    });

    await openWithKeyboard(page, trigger);

    const panel = page.getByTestId('panel');
    const before = await requireBox(panel);

    expect(Math.abs(before.x + before.width - 1200)).toBeLessThanOrEqual(1);

    await page.setViewportSize({ width: 900, height: 720 });

    await expect
      .poll(async () => {
        const box = await requireBox(panel);

        return Math.abs(box.x + box.width - 900);
      })
      .toBeLessThanOrEqual(1);
  });

  test('portals the panel into a custom container', async ({ page }) => {
    const trigger = await gotoInteraction(page, { customPortal: 1 });
    const panel = await openWithKeyboard(page, trigger);

    await expect(
      page.getByTestId('custom-portal').locator('[data-testid="panel"]')
    ).toBeVisible();

    const triggerBox = await requireBox(trigger);
    const panelBox = await requireBox(panel);

    expect(panelBox.x).toBeGreaterThan(triggerBox.x + triggerBox.width);
  });

  test('keeps viewport placement inside a displaced transformed custom portal', async ({
    page,
  }) => {
    const trigger = await gotoInteraction(page, {
      customPortal: 1,
      transformPortal: 1,
      triggerLeft: 40,
      triggerTop: 80,
    });

    const panel = await openWithKeyboard(page, trigger);
    const host = page.getByTestId('transformed-portal-host');

    await expect(host.locator('[data-testid="panel"]')).toBeVisible();

    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        })
    );

    const triggerBox = await requireBox(trigger);
    const hostBox = await requireBox(host);
    const panelBox = await requireBox(panel);

    const [resolved, origin] = await Promise.all([
      panel.evaluate((el) => ({
        left: Number.parseFloat(el.style.left),
        top: Number.parseFloat(el.style.top),
      })),
      host.evaluate((el) => ({
        clientLeft: el.clientLeft,
        clientTop: el.clientTop,
      })),
    ]);

    expect(resolved.left).toBeLessThan(0);
    expect(panelBox.x).toBeGreaterThan(triggerBox.x + triggerBox.width);
    expect(panelBox.x).toBeLessThan(triggerBox.x + triggerBox.width + 40);
    expect(panelBox.x).toBeGreaterThanOrEqual(0);
    expect(panelBox.y).toBeGreaterThanOrEqual(0);
    expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(1200);
    expect(panelBox.y + panelBox.height).toBeLessThanOrEqual(720);

    const expectedX = hostBox.x + origin.clientLeft + resolved.left;
    const expectedY = hostBox.y + origin.clientTop + resolved.top;

    expect(Math.abs(panelBox.x - expectedX)).toBeLessThanOrEqual(1);
    expect(Math.abs(panelBox.y - expectedY)).toBeLessThanOrEqual(1);

    const firstRow = panel.getByTestId('kbq-notification-item').first();

    await firstRow.hover();
    await firstRow.getByTestId('kbq-notification-item-remove-button').click();

    await expect(panel.getByTestId('kbq-notification-item')).toHaveCount(3);
  });

  test('has no axe violations in populated and empty states', async ({
    page,
  }) => {
    await e2eGotoStory(page, PANEL_STATES_STORY);
    await expect(page.getByTestId('e2eScreenshotTarget')).toBeVisible();
    await expectNoAxeViolations(page);

    await e2eGotoStory(page, `${PANEL_STATES_STORY}&state=empty`);

    await expect(
      page.getByTestId('kbq-notification-center-empty')
    ).toBeVisible();

    await expectNoAxeViolations(page);
  });
});
