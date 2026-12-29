import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { e2eGotoStory, e2eScreenshotThemes } from '../../../e2e/utils';

type Box = {
  bottom: number;
  height: number;
  left: number;
  right: number;
  top: number;
  width: number;
};

type GeometryMetrics = {
  arrowMarginLeft: number;
  arrowMarginRight: number;
  arrowRect: Box | null;
  dir: string;
  overlayPlacement: string | null;
  overlayRect: Box;
  triggerRect: Box;
  viewportHeight: number;
  viewportWidth: number;
};

const gotoGeometryCase = async (
  page: Page,
  params: Record<string, string | number | boolean>
) => {
  const query = new URLSearchParams(
    Object.entries(params).map(([key, value]) => [key, String(value)])
  ).toString();

  await e2eGotoStory(page, `e2e-popover--small-trigger-geometry&${query}`);

  await expect(page.getByTestId('overlay')).toBeVisible();
};

const readGeometry = async (
  page: Page,
  targetTestId = 'trigger'
): Promise<GeometryMetrics> => {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const overlay = document.querySelector('[data-testid="overlay"]');

        return overlay?.getAttribute('data-placement') ?? null;
      })
    )
    .not.toBeNull();

  return page.evaluate((testId) => {
    const target = document.querySelector(`[data-testid="${testId}"]`)!;
    const overlay = document.querySelector('[data-testid="overlay"]')!;
    const arrow = overlay.querySelector('[role="presentation"]');

    const toBox = (el: Element): Box => {
      const r = el.getBoundingClientRect();

      return {
        bottom: r.bottom,
        height: r.height,
        left: r.left,
        right: r.right,
        top: r.top,
        width: r.width,
      };
    };

    const overlayStyle = getComputedStyle(overlay);

    return {
      arrowMarginLeft: parseFloat(overlayStyle.marginLeft) || 0,
      arrowMarginRight: parseFloat(overlayStyle.marginRight) || 0,
      arrowRect: arrow ? toBox(arrow) : null,
      dir: document.documentElement.dir,
      overlayPlacement: overlay.getAttribute('data-placement'),
      overlayRect: toBox(overlay),
      triggerRect: toBox(target),
      viewportHeight: window.innerHeight,
      viewportWidth: window.innerWidth,
    };
  }, targetTestId);
};

const getHorizontalEdgeDiff = (m: GeometryMetrics, edge: 'left' | 'right') => {
  const expectedEdge =
    edge === 'left' ? m.triggerRect.left - 13 : m.triggerRect.right + 13;

  const actualEdge = edge === 'left' ? m.overlayRect.left : m.overlayRect.right;

  return Math.abs(actualEdge - expectedEdge);
};

const getVerticalEdgeDiff = (m: GeometryMetrics, edge: 'top' | 'bottom') => {
  const expectedEdge =
    edge === 'top' ? m.triggerRect.top - 13 : m.triggerRect.bottom + 13;

  const actualEdge = edge === 'top' ? m.overlayRect.top : m.overlayRect.bottom;

  return Math.abs(actualEdge - expectedEdge);
};

test.describe('Popover', () => {
  test('open', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-popover--open');
    await e2eScreenshotThemes(page, '01');
  });

  test('small trigger screenshot', async ({ page }) => {
    await e2eGotoStory(page, 'e2e-popover--small-trigger');
    await e2eScreenshotThemes(page, '02');
  });

  test.describe('small trigger geometry', () => {
    const horizontalLtrCases = [
      { placement: 'top start', edge: 'left', expectedSide: 'top' },
      { placement: 'top end', edge: 'right', expectedSide: 'top' },
      { placement: 'bottom start', edge: 'left', expectedSide: 'bottom' },
      { placement: 'bottom end', edge: 'right', expectedSide: 'bottom' },
    ] as const;

    for (const { placement, edge, expectedSide } of horizontalLtrCases) {
      test(`aligns 8px trigger for "${placement}" in LTR`, async ({ page }) => {
        await gotoGeometryCase(page, { placement, width: 8, height: 8 });
        const m = await readGeometry(page);

        expect(m.overlayPlacement).toBe(expectedSide);
        expect(m.arrowRect).not.toBeNull();

        const triggerCenterX = m.triggerRect.left + m.triggerRect.width / 2;
        const arrowTipX = m.arrowRect!.left + m.arrowRect!.width / 2;

        expect(getHorizontalEdgeDiff(m, edge)).toBeLessThanOrEqual(1);
        expect(Math.abs(arrowTipX - triggerCenterX)).toBeLessThanOrEqual(1);
      });
    }

    const verticalLtrCases = [
      { placement: 'start top', edge: 'top', expectedSide: 'left' },
      { placement: 'start bottom', edge: 'bottom', expectedSide: 'left' },
      { placement: 'end top', edge: 'top', expectedSide: 'right' },
      { placement: 'end bottom', edge: 'bottom', expectedSide: 'right' },
    ] as const;

    for (const { placement, edge, expectedSide } of verticalLtrCases) {
      test(`aligns 8px trigger for "${placement}" in LTR`, async ({ page }) => {
        await gotoGeometryCase(page, { placement, width: 8, height: 8 });
        const m = await readGeometry(page);

        expect(m.overlayPlacement).toBe(expectedSide);
        expect(m.arrowRect).not.toBeNull();

        const triggerCenterY = m.triggerRect.top + m.triggerRect.height / 2;
        const arrowTipY = m.arrowRect!.top + m.arrowRect!.height / 2;

        expect(getVerticalEdgeDiff(m, edge)).toBeLessThanOrEqual(1);
        expect(Math.abs(arrowTipY - triggerCenterY)).toBeLessThanOrEqual(1);
      });
    }

    const horizontalRtlCases = [
      { placement: 'top start', edge: 'right', expectedSide: 'top' },
      { placement: 'top end', edge: 'left', expectedSide: 'top' },
    ] as const;

    for (const { placement, edge, expectedSide } of horizontalRtlCases) {
      test(`aligns 8px trigger for "${placement}" in RTL`, async ({ page }) => {
        await gotoGeometryCase(page, {
          placement,
          width: 8,
          height: 8,
          dir: 'rtl',
        });

        const m = await readGeometry(page);

        expect(m.dir).toBe('rtl');
        expect(m.overlayPlacement).toBe(expectedSide);
        expect(m.arrowRect).not.toBeNull();

        const triggerCenterX = m.triggerRect.left + m.triggerRect.width / 2;
        const arrowTipX = m.arrowRect!.left + m.arrowRect!.width / 2;

        expect(getHorizontalEdgeDiff(m, edge)).toBeLessThanOrEqual(1);
        expect(Math.abs(arrowTipX - triggerCenterX)).toBeLessThanOrEqual(1);
      });
    }

    test('aligns 8px trigger and physical left arrow for "start top" in RTL', async ({
      page,
    }) => {
      await gotoGeometryCase(page, {
        placement: 'start top',
        width: 8,
        height: 8,
        dir: 'rtl',
      });

      const m = await readGeometry(page);

      expect(m.dir).toBe('rtl');
      expect(m.overlayPlacement).toBe('right');
      expect(m.arrowRect).not.toBeNull();

      const triggerCenterY = m.triggerRect.top + m.triggerRect.height / 2;
      const arrowTipY = m.arrowRect!.top + m.arrowRect!.height / 2;

      expect(getVerticalEdgeDiff(m, 'top')).toBeLessThanOrEqual(1);
      expect(Math.abs(arrowTipY - triggerCenterY)).toBeLessThanOrEqual(1);
      expect(m.overlayRect.left).toBeGreaterThan(m.triggerRect.right);
      expect(m.arrowMarginLeft).toBeGreaterThan(0);
      expect(m.arrowMarginRight).toBe(0);
      expect(m.arrowRect!.left).toBeLessThan(m.overlayRect.left);
    });

    test('aligns 8px trigger and physical right arrow for "end bottom" in RTL', async ({
      page,
    }) => {
      await gotoGeometryCase(page, {
        placement: 'end bottom',
        width: 8,
        height: 8,
        dir: 'rtl',
      });

      const m = await readGeometry(page);

      expect(m.dir).toBe('rtl');
      expect(m.overlayPlacement).toBe('left');
      expect(m.arrowRect).not.toBeNull();

      const triggerCenterY = m.triggerRect.top + m.triggerRect.height / 2;
      const arrowTipY = m.arrowRect!.top + m.arrowRect!.height / 2;

      expect(getVerticalEdgeDiff(m, 'bottom')).toBeLessThanOrEqual(1);
      expect(Math.abs(arrowTipY - triggerCenterY)).toBeLessThanOrEqual(1);
      expect(m.overlayRect.right).toBeLessThan(m.triggerRect.left);
      expect(m.arrowMarginRight).toBeGreaterThan(0);
      expect(m.arrowMarginLeft).toBe(0);
      expect(m.arrowRect!.right).toBeGreaterThan(m.overlayRect.right);
    });

    test('preserves cross-axis alignment on main-axis flip (top start -> bottom)', async ({
      page,
    }) => {
      await gotoGeometryCase(page, {
        placement: 'top start',
        width: 8,
        height: 8,
        left: 560,
        top: 12,
      });

      const m = await readGeometry(page);

      expect(m.overlayPlacement).toBe('bottom');
      expect(m.arrowRect).not.toBeNull();

      const triggerCenterX = m.triggerRect.left + m.triggerRect.width / 2;
      const arrowTipX = m.arrowRect!.left + m.arrowRect!.width / 2;

      expect(getHorizontalEdgeDiff(m, 'left')).toBeLessThanOrEqual(1);
      expect(Math.abs(arrowTipX - triggerCenterX)).toBeLessThanOrEqual(1);
    });

    test('preserves cross-axis alignment on main-axis flip (start top -> right)', async ({
      page,
    }) => {
      await gotoGeometryCase(page, {
        placement: 'start top',
        width: 8,
        height: 8,
        left: 12,
        top: 340,
      });

      const m = await readGeometry(page);

      expect(m.overlayPlacement).toBe('right');
      expect(m.arrowRect).not.toBeNull();

      const triggerCenterY = m.triggerRect.top + m.triggerRect.height / 2;
      const arrowTipY = m.arrowRect!.top + m.arrowRect!.height / 2;

      expect(getVerticalEdgeDiff(m, 'top')).toBeLessThanOrEqual(1);
      expect(Math.abs(arrowTipY - triggerCenterY)).toBeLessThanOrEqual(1);
    });

    test('respects containerPadding at both horizontal and vertical viewport edges', async ({
      page,
    }) => {
      await gotoGeometryCase(page, {
        placement: 'top start',
        width: 8,
        height: 8,
        left: 4,
        top: 340,
      });

      const leftEdge = await readGeometry(page);

      expect(leftEdge.overlayRect.left).toBeGreaterThanOrEqual(11);
      expect(leftEdge.overlayRect.left).toBeLessThanOrEqual(13);

      await gotoGeometryCase(page, {
        placement: 'top end',
        width: 8,
        height: 8,
        right: 4,
        top: 340,
      });

      const rightEdge = await readGeometry(page);

      expect(rightEdge.overlayRect.right).toBeLessThanOrEqual(
        rightEdge.viewportWidth - 11
      );

      expect(rightEdge.overlayRect.right).toBeGreaterThanOrEqual(
        rightEdge.viewportWidth - 13
      );

      await gotoGeometryCase(page, {
        placement: 'end top',
        width: 8,
        height: 8,
        left: 560,
        top: 4,
      });

      const topEdge = await readGeometry(page);

      expect(topEdge.overlayRect.top).toBeGreaterThanOrEqual(11);
      expect(topEdge.overlayRect.top).toBeLessThanOrEqual(13);

      await gotoGeometryCase(page, {
        placement: 'end bottom',
        width: 8,
        height: 8,
        left: 560,
        bottom: 4,
      });

      const bottomEdge = await readGeometry(page);

      expect(bottomEdge.overlayRect.bottom).toBeLessThanOrEqual(
        bottomEdge.viewportHeight - 11
      );

      expect(bottomEdge.overlayRect.bottom).toBeGreaterThanOrEqual(
        bottomEdge.viewportHeight - 13
      );
    });

    test('keeps existing behavior for 34px, 100px, center placement, hidden arrow, and custom offsets', async ({
      page,
    }) => {
      await gotoGeometryCase(page, {
        placement: 'top start',
        width: 34,
        height: 34,
      });

      const size34 = await readGeometry(page);

      expect(
        Math.abs(size34.overlayRect.left - size34.triggerRect.left)
      ).toBeLessThanOrEqual(1);

      expect(
        Math.abs(
          size34.arrowRect!.left +
            size34.arrowRect!.width / 2 -
            (size34.overlayRect.left + 20)
        )
      ).toBeLessThanOrEqual(1);

      await gotoGeometryCase(page, {
        placement: 'top start',
        width: 100,
        height: 32,
      });

      const size100 = await readGeometry(page);

      expect(
        Math.abs(size100.overlayRect.left - size100.triggerRect.left)
      ).toBeLessThanOrEqual(1);

      expect(
        Math.abs(
          size100.arrowRect!.left +
            size100.arrowRect!.width / 2 -
            (size100.overlayRect.left + 20)
        )
      ).toBeLessThanOrEqual(1);

      await gotoGeometryCase(page, {
        placement: 'top',
        width: 8,
        height: 8,
      });

      const center = await readGeometry(page);

      const centerOverlayX =
        center.overlayRect.left + center.overlayRect.width / 2;

      const centerTriggerX =
        center.triggerRect.left + center.triggerRect.width / 2;

      expect(Math.abs(centerOverlayX - centerTriggerX)).toBeLessThanOrEqual(1);

      await gotoGeometryCase(page, {
        placement: 'top start',
        width: 8,
        height: 8,
        hideArrow: true,
      });

      const noArrow = await readGeometry(page);

      expect(noArrow.arrowRect).toBeNull();

      // Previous behavior preserved: no small-trigger shift; React Aria clamps
      // to trigger.left + width (8) - default arrowBoundaryOffset (20) = left - 12.
      expect(
        Math.abs(noArrow.overlayRect.left - (noArrow.triggerRect.left - 12))
      ).toBeLessThanOrEqual(1);

      await gotoGeometryCase(page, {
        placement: 'top start',
        width: 8,
        height: 8,
        crossOffset: -10,
      });

      const customCross = await readGeometry(page);

      expect(
        Math.abs(
          customCross.overlayRect.left - (customCross.triggerRect.left - 23)
        )
      ).toBeLessThanOrEqual(1);

      await gotoGeometryCase(page, {
        placement: 'top start',
        width: 8,
        height: 8,
        arrowBoundaryOffset: 20,
      });

      const explicitBoundary = await readGeometry(page);

      expect(
        Math.abs(
          explicitBoundary.overlayRect.left -
            (explicitBoundary.triggerRect.left - 13)
        )
      ).toBeLessThanOrEqual(1);

      expect(
        Math.abs(
          explicitBoundary.arrowRect!.left +
            explicitBoundary.arrowRect!.width / 2 -
            (explicitBoundary.overlayRect.left + 20)
        )
      ).toBeLessThanOrEqual(1);
    });
  });

  test.describe('virtual anchor geometry', () => {
    const gotoVirtualCase = async (
      page: Page,
      params: Record<string, string | number | boolean>
    ) => {
      const query = new URLSearchParams(
        Object.entries(params).map(([key, value]) => [key, String(value)])
      ).toString();

      await e2eGotoStory(page, `e2e-popover--virtual-anchor-geometry&${query}`);

      await expect(page.getByTestId('overlay')).toBeVisible();
    };

    const readVirtualGeometry = async (page: Page) => {
      const metrics = await readGeometry(page, 'virtual-anchor');

      return {
        metrics,
        arrowTipX:
          (metrics.arrowRect?.left ?? 0) + (metrics.arrowRect?.width ?? 0) / 2,
        arrowTipY:
          (metrics.arrowRect?.top ?? 0) + (metrics.arrowRect?.height ?? 0) / 2,
      };
    };

    test('positions a virtual point without a trigger element', async ({
      page,
    }) => {
      await gotoVirtualCase(page, {
        placement: 'bottom',
        x: 560,
        y: 340,
        width: 0,
        height: 0,
      });

      const { metrics, arrowTipX } = await readVirtualGeometry(page);

      expect(metrics.overlayPlacement).toBe('bottom');
      expect(metrics.triggerRect.width).toBe(0);
      expect(metrics.triggerRect.height).toBe(0);

      expect(
        Math.abs(
          metrics.overlayRect.left +
            metrics.overlayRect.width / 2 -
            metrics.triggerRect.left
        )
      ).toBeLessThanOrEqual(1);

      expect(
        Math.abs(arrowTipX - metrics.triggerRect.left)
      ).toBeLessThanOrEqual(1);
    });

    test('positions a virtual rectangle for compound placement', async ({
      page,
    }) => {
      await gotoVirtualCase(page, {
        placement: 'top start',
        x: 500,
        y: 340,
        width: 100,
        height: 32,
      });

      const { metrics, arrowTipX } = await readVirtualGeometry(page);

      expect(metrics.overlayPlacement).toBe('top');

      expect(
        Math.abs(metrics.overlayRect.left - metrics.triggerRect.left)
      ).toBeLessThanOrEqual(1);

      expect(
        Math.abs(arrowTipX - (metrics.overlayRect.left + 20))
      ).toBeLessThanOrEqual(1);
    });

    test('flips a virtual point away from the viewport edges', async ({
      page,
    }) => {
      await gotoVirtualCase(page, {
        placement: 'top start',
        x: 560,
        y: 12,
        width: 0,
        height: 0,
      });

      const vertical = await readVirtualGeometry(page);

      expect(vertical.metrics.overlayPlacement).toBe('bottom');

      expect(
        Math.abs(vertical.arrowTipX - vertical.metrics.triggerRect.left)
      ).toBeLessThanOrEqual(1);

      await gotoVirtualCase(page, {
        placement: 'start top',
        x: 12,
        y: 340,
        width: 0,
        height: 0,
      });

      const horizontal = await readVirtualGeometry(page);

      expect(horizontal.metrics.overlayPlacement).toBe('right');

      expect(
        Math.abs(horizontal.arrowTipY - horizontal.metrics.triggerRect.top)
      ).toBeLessThanOrEqual(1);
    });

    test('applies offset and crossOffset to a virtual rect', async ({
      page,
    }) => {
      const params = {
        placement: 'bottom',
        x: 560,
        y: 340,
        width: 0,
        height: 0,
      };

      await gotoVirtualCase(page, params);

      const base = (await readVirtualGeometry(page)).metrics;

      await gotoVirtualCase(page, {
        ...params,
        offset: 8,
        crossOffset: 16,
      });

      const shifted = (await readVirtualGeometry(page)).metrics;

      expect(
        Math.abs(shifted.overlayRect.top - base.overlayRect.top - 8)
      ).toBeLessThanOrEqual(1);

      expect(
        Math.abs(
          shifted.overlayRect.left +
            shifted.overlayRect.width / 2 -
            (base.overlayRect.left + base.overlayRect.width / 2) -
            16
        )
      ).toBeLessThanOrEqual(1);
    });

    test('aligns a virtual point to the physical right edge for "start" in RTL', async ({
      page,
    }) => {
      await gotoVirtualCase(page, {
        placement: 'bottom start',
        x: 560,
        y: 340,
        width: 0,
        height: 0,
        dir: 'rtl',
      });

      const { metrics, arrowTipX } = await readVirtualGeometry(page);

      expect(metrics.dir).toBe('rtl');
      expect(metrics.overlayPlacement).toBe('bottom');
      expect(metrics.arrowRect).not.toBeNull();

      // RTL maps "start" to the physical right edge, so the 17px small-trigger
      // shift lands on the right and the arrow sits 17px from that edge.
      expect(
        Math.abs(metrics.overlayRect.right - (metrics.triggerRect.right + 17))
      ).toBeLessThanOrEqual(1);

      expect(
        Math.abs(arrowTipX - metrics.triggerRect.left)
      ).toBeLessThanOrEqual(1);
    });

    test('aligns to the virtual rect inside a positioned portal container', async ({
      page,
    }) => {
      const params = {
        placement: 'bottom',
        x: 560,
        y: 340,
        width: 0,
        height: 0,
      };

      // Baseline with the default body portal.
      await gotoVirtualCase(page, params);
      const base = (await readVirtualGeometry(page)).metrics;

      // The portal container is `position: fixed` at (80, 60), so the
      // overlay's containing block is not the documentElement. Without
      // converting the virtual rect into container coordinates, the overlay
      // would be displaced by the container's viewport offset.
      await gotoVirtualCase(page, {
        ...params,
        portalLeft: 80,
        portalTop: 60,
      });

      const { metrics, arrowTipX } = await readVirtualGeometry(page);

      const isPortaled = await page.evaluate(() =>
        Boolean(
          document
            .querySelector('[data-testid="overlay"]')
            ?.closest('[data-testid="portal-container"]')
        )
      );

      expect(isPortaled).toBe(true);
      expect(metrics.overlayPlacement).toBe('bottom');
      expect(metrics.triggerRect.width).toBe(0);

      expect(
        Math.abs(metrics.overlayRect.top - base.overlayRect.top)
      ).toBeLessThanOrEqual(1);

      expect(
        Math.abs(metrics.overlayRect.left - base.overlayRect.left)
      ).toBeLessThanOrEqual(1);

      expect(
        Math.abs(arrowTipX - metrics.triggerRect.left)
      ).toBeLessThanOrEqual(1);
    });

    test('renders the virtual anchor hidden from pointer and assistive tech', async ({
      page,
    }) => {
      await gotoVirtualCase(page, {
        placement: 'bottom',
        x: 560,
        y: 340,
      });

      const style = await page.evaluate(() => {
        const anchor = document.querySelector('[data-slot="virtual-anchor"]');

        if (!anchor) {
          return null;
        }

        const computed = getComputedStyle(anchor);

        return {
          ariaHidden: anchor.getAttribute('aria-hidden'),
          pointerEvents: computed.pointerEvents,
          visibility: computed.visibility,
        };
      });

      expect(style).toEqual({
        ariaHidden: 'true',
        pointerEvents: 'none',
        visibility: 'hidden',
      });
    });
  });

  test.describe('RTL side placement', () => {
    test('positions arrow and margin on physical left for "start" in RTL', async ({
      page,
    }) => {
      await gotoGeometryCase(page, {
        placement: 'start',
        width: 100,
        height: 32,
        dir: 'rtl',
      });

      const m = await readGeometry(page);

      expect(m.dir).toBe('rtl');
      expect(m.overlayPlacement).toBe('right');
      expect(m.arrowRect).not.toBeNull();
      expect(m.overlayRect.left).toBeGreaterThan(m.triggerRect.right);
      expect(m.arrowMarginLeft).toBeGreaterThan(0);
      expect(m.arrowMarginRight).toBe(0);
      expect(m.arrowRect!.left).toBeLessThan(m.overlayRect.left);
    });

    test('positions arrow and margin on physical right for "end" in RTL', async ({
      page,
    }) => {
      await gotoGeometryCase(page, {
        placement: 'end',
        width: 100,
        height: 32,
        dir: 'rtl',
      });

      const m = await readGeometry(page);

      expect(m.dir).toBe('rtl');
      expect(m.overlayPlacement).toBe('left');
      expect(m.arrowRect).not.toBeNull();
      expect(m.overlayRect.right).toBeLessThan(m.triggerRect.left);
      expect(m.arrowMarginRight).toBeGreaterThan(0);
      expect(m.arrowMarginLeft).toBe(0);
      expect(m.arrowRect!.right).toBeGreaterThan(m.overlayRect.right);
    });
  });
});
