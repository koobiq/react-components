import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  getClippingRect,
  getFixedContainingBlockOrigin,
  resolveNotificationPlacement,
  type Rect,
} from './notificationPlacement';
import type { NotificationCenterPlacementChange } from './types';

const viewport: Rect = { left: 0, top: 0, right: 1200, bottom: 720 };

const anchor: Rect = { left: 80, top: 350, right: 120, bottom: 370 };

const panel = { width: 400, height: 200 };

const baseOptions = {
  anchor,
  panel,
  viewport,
  triggerClip: viewport,
  panelClip: viewport,
  direction: 'ltr' as const,
  placement: 'end' as const,
  popoverMode: false,
  offset: 8,
};

const visibleChange = (
  side: NotificationCenterPlacementChange['side'],
  alignment: NotificationCenterPlacementChange['alignment']
): NotificationCenterPlacementChange => ({
  side,
  alignment,
  triggerClipped: false,
  triggerOutside: false,
  panelClipped: false,
  panelOutside: false,
});

describe('resolveNotificationPlacement', () => {
  it('places an end panel centered beside the trigger when it fits', () => {
    expect(resolveNotificationPlacement(baseOptions)).toEqual({
      left: 128,
      top: 260,
      change: visibleChange('end', 'center'),
    });
  });

  it('falls back to bottom then top alignment near viewport edges', () => {
    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        anchor: { left: 80, top: 700, right: 120, bottom: 720 },
      })
    ).toEqual({
      left: 128,
      top: 520,
      change: visibleChange('end', 'bottom'),
    });

    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        anchor: { left: 80, top: 0, right: 120, bottom: 20 },
      })
    ).toEqual({
      left: 128,
      top: 0,
      change: visibleChange('end', 'top'),
    });

    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        placement: 'start',
        anchor: { left: 600, top: 700, right: 640, bottom: 720 },
      })
    ).toEqual({
      left: 192,
      top: 520,
      change: visibleChange('start', 'bottom'),
    });
  });

  it('resolves logical start and end to physical sides in RTL', () => {
    const centeredAnchor: Rect = {
      left: 600,
      top: 350,
      right: 640,
      bottom: 370,
    };

    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        direction: 'rtl',
        placement: 'end',
        anchor: centeredAnchor,
      })
    ).toEqual({
      left: 192,
      top: 260,
      change: visibleChange('end', 'center'),
    });

    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        direction: 'rtl',
        placement: 'start',
        anchor: centeredAnchor,
      })
    ).toEqual({
      left: 648,
      top: 260,
      change: visibleChange('start', 'center'),
    });
  });

  it('picks the largest-visible candidate and clamps an oversized panel into the viewport', () => {
    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        panel: { width: 1300, height: 800 },
      })
    ).toEqual({
      left: 0,
      top: 0,
      change: {
        ...visibleChange('end', 'center'),
        panelClipped: true,
      },
    });
  });

  it('falls back to the candidate with the greatest viewport intersection and clamps it', () => {
    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        anchor: { left: 80, top: -50, right: 120, bottom: 30 },
        panel: { width: 400, height: 710 },
      })
    ).toEqual({
      left: 128,
      top: 0,
      change: {
        ...visibleChange('end', 'top'),
        triggerClipped: true,
      },
    });
  });

  it('forces bottom side in popover mode and tries center, start, then end alignment', () => {
    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        popoverMode: true,
        placement: 'start',
        anchor: { left: 580, top: 100, right: 620, bottom: 140 },
      })
    ).toEqual({
      left: 400,
      top: 148,
      change: visibleChange('bottom', 'center'),
    });

    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        popoverMode: true,
        placement: 'end',
        anchor: { left: 0, top: 100, right: 40, bottom: 140 },
      })
    ).toEqual({
      left: 0,
      top: 148,
      change: visibleChange('bottom', 'start'),
    });

    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        popoverMode: true,
        placement: 'start',
        anchor: { left: 1160, top: 100, right: 1200, bottom: 140 },
      })
    ).toEqual({
      left: 800,
      top: 148,
      change: visibleChange('bottom', 'end'),
    });

    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        direction: 'rtl',
        popoverMode: true,
        anchor: { left: 1160, top: 100, right: 1200, bottom: 140 },
      })
    ).toEqual({
      left: 800,
      top: 148,
      change: visibleChange('bottom', 'start'),
    });
  });

  it('pins only the requested physical axis to the boundary or viewport', () => {
    const boundary: Rect = {
      left: 100,
      top: 0,
      right: 800,
      bottom: 600,
    };

    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        stickToWindow: 'right',
        boundary,
      })
    ).toEqual({
      left: 400,
      top: 260,
      change: visibleChange('end', 'center'),
    });

    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        viewport: { left: 0, top: 0, right: 1600, bottom: 900 },
        stickToWindow: 'right',
        boundary,
      })
    ).toEqual({
      left: 400,
      top: 260,
      change: visibleChange('end', 'center'),
    });

    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        stickToWindow: 'left',
        boundary,
      })
    ).toEqual({
      left: 100,
      top: 260,
      change: visibleChange('end', 'center'),
    });

    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        stickToWindow: 'top',
      })
    ).toEqual({
      left: 128,
      top: 0,
      change: visibleChange('end', 'center'),
    });

    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        stickToWindow: 'bottom',
      })
    ).toEqual({
      left: 128,
      top: 520,
      change: visibleChange('end', 'center'),
    });
  });

  it('does not inherit anchor clipping', () => {
    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        triggerClip: { left: 100, top: 0, right: 800, bottom: 720 },
        panelClip: { left: 0, top: 0, right: 1000, bottom: 720 },
      })
    ).toEqual({
      left: 128,
      top: 260,
      change: {
        ...visibleChange('end', 'center'),
        triggerClipped: true,
      },
    });
  });

  it('treats an inverted clipping rectangle as outside on both axes', () => {
    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        stickToWindow: 'left',
        panelClip: { left: 200, top: 0, right: 100, bottom: 720 },
      }).change
    ).toEqual({
      ...visibleChange('end', 'center'),
      panelOutside: true,
    });

    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        triggerClip: { left: 200, top: 0, right: 100, bottom: 720 },
      }).change
    ).toEqual({
      ...visibleChange('end', 'center'),
      triggerOutside: true,
    });
  });

  it('reports outside and clipped flags against each rectangle own clip bounds', () => {
    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        triggerClip: { left: 200, top: 0, right: 800, bottom: 720 },
      }).change
    ).toEqual({
      ...visibleChange('end', 'center'),
      triggerOutside: true,
    });

    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        panelClip: { left: 0, top: 0, right: 900, bottom: 720 },
        stickToWindow: 'right',
      }).change
    ).toEqual({
      ...visibleChange('end', 'center'),
      panelClipped: true,
    });

    expect(
      resolveNotificationPlacement({
        ...baseOptions,
        panelClip: { left: 0, top: 0, right: 700, bottom: 720 },
        stickToWindow: 'right',
      }).change
    ).toEqual({
      ...visibleChange('end', 'center'),
      panelOutside: true,
    });
  });
});

describe('getClippingRect', () => {
  const mockRect = (element: HTMLElement, rect: Rect) => {
    element.getBoundingClientRect = () =>
      ({
        ...rect,
        width: rect.right - rect.left,
        height: rect.bottom - rect.top,
        x: rect.left,
        y: rect.top,
        toJSON: () => ({}),
      }) as DOMRect;
  };

  it('returns the viewport when no ancestor clips overflow', () => {
    const container = document.createElement('div');
    const element = document.createElement('div');

    container.append(element);
    document.body.append(container);

    try {
      expect(getClippingRect(element, viewport)).toEqual(viewport);
    } finally {
      container.remove();
    }
  });

  it('intersects clipping ancestors only on the axes they clip', () => {
    const outer = document.createElement('div');
    const inner = document.createElement('div');
    const element = document.createElement('div');

    outer.style.overflow = 'hidden';
    inner.style.overflowX = 'auto';
    inner.style.overflowY = 'visible';
    element.style.overflow = 'hidden';

    mockRect(outer, { left: 10, top: 20, right: 900, bottom: 600 });
    mockRect(inner, { left: 0, top: 50, right: 700, bottom: 500 });

    inner.append(element);
    outer.append(inner);
    document.body.append(outer);

    try {
      expect(getClippingRect(element, viewport)).toEqual({
        left: 10,
        top: 20,
        right: 700,
        bottom: 600,
      });
    } finally {
      outer.remove();
    }
  });

  it('ignores overflow ancestors outside the fixed containing block chain', () => {
    const outer = document.createElement('div');
    const inner = document.createElement('div');
    const panel = document.createElement('div');

    outer.style.overflow = 'hidden';
    inner.style.overflow = 'hidden';

    mockRect(outer, { left: 10, top: 20, right: 900, bottom: 600 });
    mockRect(inner, { left: 30, top: 40, right: 700, bottom: 500 });

    inner.append(panel);
    outer.append(inner);
    document.body.append(outer);

    try {
      expect(getClippingRect(panel, viewport, { fixed: true })).toEqual(
        viewport
      );

      inner.style.transform = 'translateZ(0)';

      expect(getClippingRect(panel, viewport, { fixed: true })).toEqual({
        left: 30,
        top: 40,
        right: 700,
        bottom: 500,
      });
    } finally {
      outer.remove();
    }
  });

  it('ignores overflow on the element itself and on the document body', () => {
    const element = document.createElement('div');

    element.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    mockRect(document.body, { left: 50, top: 50, right: 200, bottom: 200 });
    document.body.append(element);

    try {
      expect(getClippingRect(element, viewport)).toEqual(viewport);
    } finally {
      element.remove();
      document.body.style.overflow = '';
    }
  });
});

describe('getFixedContainingBlockOrigin', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('uses viewport origin by default and a transformed ancestor padding box when present', () => {
    const host = document.createElement('div');
    const portal = document.createElement('div');
    const panel = document.createElement('div');

    host.append(portal);
    portal.append(panel);
    document.body.append(host);

    expect(getFixedContainingBlockOrigin(panel)).toEqual({
      left: 0,
      top: 0,
    });

    host.style.transform = 'translateZ(0)';
    host.style.border = '2px solid transparent';

    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue({
      x: 220,
      y: 140,
      left: 220,
      top: 140,
      right: 700,
      bottom: 500,
      width: 480,
      height: 360,
      toJSON: () => ({}),
    });

    Object.defineProperty(host, 'clientLeft', {
      configurable: true,
      value: 2,
    });

    Object.defineProperty(host, 'clientTop', {
      configurable: true,
      value: 4,
    });

    expect(getFixedContainingBlockOrigin(panel)).toEqual({
      left: 222,
      top: 144,
    });

    Object.defineProperty(host, 'scrollLeft', {
      configurable: true,
      value: 100,
    });

    Object.defineProperty(host, 'scrollTop', {
      configurable: true,
      value: 40,
    });

    expect(getFixedContainingBlockOrigin(panel)).toEqual({
      left: 122,
      top: 104,
    });
  });

  it('treats individual transform properties as fixed containing blocks', () => {
    const host = document.createElement('div');
    const panel = document.createElement('div');

    host.append(panel);
    document.body.append(host);

    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue({
      x: 80,
      y: 10,
      left: 80,
      top: 10,
      right: 680,
      bottom: 410,
      width: 600,
      height: 400,
      toJSON: () => ({}),
    });

    for (const [property, value] of [
      ['translate', '80px 0'],
      ['rotate', '45deg'],
      ['scale', '2'],
    ] as const) {
      host.style[property] = value;

      expect(getFixedContainingBlockOrigin(panel)).toEqual({
        left: 80,
        top: 10,
      });

      host.style[property] = '';
    }

    host.style.willChange = 'translate';

    expect(getFixedContainingBlockOrigin(panel)).toEqual({
      left: 80,
      top: 10,
    });
  });

  it('inspects body and root when they establish the fixed containing block', () => {
    const panel = document.createElement('div');

    document.body.append(panel);
    document.body.style.transform = 'translateX(80px)';

    try {
      vi.spyOn(document.body, 'getBoundingClientRect').mockReturnValue({
        x: 80,
        y: 10,
        left: 80,
        top: 10,
        right: 1080,
        bottom: 810,
        width: 1000,
        height: 800,
        toJSON: () => ({}),
      });

      expect(getFixedContainingBlockOrigin(panel)).toEqual({
        left: 80,
        top: 10,
      });
    } finally {
      document.body.style.transform = '';
    }
  });
});
