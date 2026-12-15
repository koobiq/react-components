import type {
  NotificationCenterPlacement,
  NotificationCenterPlacementChange,
} from './types';

/** Axis-aligned rectangle in viewport coordinates. */
export type Rect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

type Size = {
  width: number;
  height: number;
};

type PhysicalEdge = 'top' | 'right' | 'bottom' | 'left';

type Candidate = {
  left: number;
  top: number;
  side: NotificationCenterPlacementChange['side'];
  alignment: NotificationCenterPlacementChange['alignment'];
};

export type ResolveNotificationPlacementOptions = {
  /** Trigger rectangle in viewport coordinates. */
  anchor: Rect;
  /** Unconstrained panel dimensions. */
  panel: Size;
  /** Visible viewport bounds in viewport coordinates. */
  viewport: Rect;
  /** Clipping bounds of the trigger (`getClippingRect`). */
  triggerClip: Rect;
  /** Clipping bounds of the portaled panel (`getClippingRect`). */
  panelClip: Rect;
  /** Writing direction of the trigger. */
  direction: 'ltr' | 'rtl';
  /** Requested logical inline side (ignored while `popoverMode` is on). */
  placement: NotificationCenterPlacement;
  /** Forces placement below the trigger. */
  popoverMode: boolean;
  /** Gap between the trigger and the panel on the main axis. */
  offset: number;
  /** Physical edge to pin one axis of the resolved panel to. */
  stickToWindow?: PhysicalEdge;
  /** Bounds used for edge pinning instead of the viewport. */
  boundary?: Rect;
};

const CLIPPING_OVERFLOW = /^(auto|scroll|hidden|clip)$/;

const getOverflowAxes = (style: CSSStyleDeclaration) => {
  const [shorthandX, shorthandY = shorthandX] = style.overflow.split(/\s+/);

  return {
    x: style.overflowX || shorthandX || '',
    y: style.overflowY || shorthandY || '',
  };
};

const isFullyContained = (rect: Rect, bounds: Rect): boolean =>
  rect.left >= bounds.left &&
  rect.top >= bounds.top &&
  rect.right <= bounds.right &&
  rect.bottom <= bounds.bottom;

const intersects = (rect: Rect, bounds: Rect): boolean =>
  bounds.right > bounds.left &&
  bounds.bottom > bounds.top &&
  rect.right > bounds.left &&
  rect.left < bounds.right &&
  rect.bottom > bounds.top &&
  rect.top < bounds.bottom;

const toRect = (candidate: Candidate, panel: Size): Rect => ({
  left: candidate.left,
  top: candidate.top,
  right: candidate.left + panel.width,
  bottom: candidate.top + panel.height,
});

const getIntersectionArea = (rect: Rect, bounds: Rect): number => {
  const width =
    Math.min(rect.right, bounds.right) - Math.max(rect.left, bounds.left);

  const height =
    Math.min(rect.bottom, bounds.bottom) - Math.max(rect.top, bounds.top);

  return width > 0 && height > 0 ? width * height : 0;
};

const getClippingState = (rect: Rect, clip: Rect) => {
  const outside = !intersects(rect, clip);

  return {
    clipped: !outside && !isFullyContained(rect, clip),
    outside,
  };
};

const clampCoordinate = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), Math.max(min, max));

const getSideCandidate = (
  side: NotificationCenterPlacement,
  alignment: 'center' | 'bottom' | 'top',
  anchor: Rect,
  panel: Size,
  offset: number,
  direction: 'ltr' | 'rtl'
): Candidate => {
  const isRight = direction === 'ltr' ? side === 'end' : side === 'start';

  const left = isRight
    ? anchor.right + offset
    : anchor.left - offset - panel.width;

  const top =
    alignment === 'center'
      ? anchor.top + (anchor.bottom - anchor.top - panel.height) / 2
      : alignment === 'bottom'
        ? anchor.bottom - panel.height
        : anchor.top;

  return { left, top, side, alignment };
};

const getPopoverCandidate = (
  alignment: 'center' | 'start' | 'end',
  anchor: Rect,
  panel: Size,
  offset: number,
  direction: 'ltr' | 'rtl'
): Candidate => {
  const alignsStart =
    direction === 'ltr' ? alignment === 'start' : alignment === 'end';

  const left =
    alignment === 'center'
      ? anchor.left + (anchor.right - anchor.left - panel.width) / 2
      : alignsStart
        ? anchor.left
        : anchor.right - panel.width;

  return {
    left,
    top: anchor.bottom + offset,
    side: 'bottom',
    alignment,
  };
};

const applyPin = (
  position: { left: number; top: number },
  stickToWindow: PhysicalEdge | undefined,
  bounds: Rect,
  panel: Size
): { left: number; top: number } => {
  switch (stickToWindow) {
    case 'left':
      return { left: bounds.left, top: position.top };
    case 'right':
      return { left: bounds.right - panel.width, top: position.top };
    case 'top':
      return { left: position.left, top: bounds.top };
    case 'bottom':
      return { left: position.left, top: bounds.bottom - panel.height };
    default:
      return position;
  }
};

/**
 * Resolves a panel position from ordered candidates in viewport coordinates.
 * The first candidate fully inside the viewport wins; otherwise the candidate
 * with the largest viewport intersection (breaking ties by order) is clamped
 * into the viewport before the requested physical axis is pinned. The portal
 * adapter converts the returned coordinates into its containing block.
 */
export const resolveNotificationPlacement = ({
  anchor,
  panel,
  viewport,
  triggerClip,
  panelClip,
  direction,
  placement,
  popoverMode,
  offset,
  stickToWindow,
  boundary,
}: ResolveNotificationPlacementOptions): {
  left: number;
  top: number;
  change: NotificationCenterPlacementChange;
} => {
  const candidates: readonly Candidate[] = popoverMode
    ? [
        getPopoverCandidate('center', anchor, panel, offset, direction),
        getPopoverCandidate('start', anchor, panel, offset, direction),
        getPopoverCandidate('end', anchor, panel, offset, direction),
      ]
    : [
        getSideCandidate(placement, 'center', anchor, panel, offset, direction),
        getSideCandidate(placement, 'bottom', anchor, panel, offset, direction),
        getSideCandidate(placement, 'top', anchor, panel, offset, direction),
      ];

  let best: Candidate | undefined;
  let bestArea = -1;

  for (const candidate of candidates) {
    const rect = toRect(candidate, panel);

    if (isFullyContained(rect, viewport)) {
      best = candidate;
      break;
    }

    const area = getIntersectionArea(rect, viewport);

    if (!best || area > bestArea) {
      best = candidate;
      bestArea = area;
    }
  }

  if (!best) {
    throw new Error('Notification placement requires at least one candidate');
  }

  const position = applyPin(
    {
      left: clampCoordinate(
        best.left,
        viewport.left,
        viewport.right - panel.width
      ),
      top: clampCoordinate(
        best.top,
        viewport.top,
        viewport.bottom - panel.height
      ),
    },
    stickToWindow,
    boundary ?? viewport,
    panel
  );

  const triggerState = getClippingState(anchor, triggerClip);

  const panelState = getClippingState(
    toRect({ ...best, left: position.left, top: position.top }, panel),
    panelClip
  );

  return {
    left: position.left,
    top: position.top,
    change: {
      side: best.side,
      alignment: best.alignment,
      triggerClipped: triggerState.clipped,
      triggerOutside: triggerState.outside,
      panelClipped: panelState.clipped,
      panelOutside: panelState.outside,
    },
  };
};

const isFixedContainingBlock = (style: CSSStyleDeclaration): boolean => {
  if (
    (style.transform && style.transform !== 'none') ||
    (style.translate && style.translate !== 'none') ||
    (style.rotate && style.rotate !== 'none') ||
    (style.scale && style.scale !== 'none') ||
    (style.perspective && style.perspective !== 'none') ||
    (style.filter && style.filter !== 'none') ||
    (style.backdropFilter && style.backdropFilter !== 'none')
  ) {
    return true;
  }

  if (
    style.willChange
      .split(',')
      .some((value) =>
        [
          'transform',
          'translate',
          'rotate',
          'scale',
          'perspective',
          'filter',
          'backdrop-filter',
        ].includes(value.trim())
      )
  ) {
    return true;
  }

  return style.contain
    .split(/\s+/)
    .some((value) => ['paint', 'layout', 'strict', 'content'].includes(value));
};

const findFixedContainingBlock = (
  element: HTMLElement,
  view: Window
): HTMLElement | null => {
  for (
    let parent = element.parentElement;
    parent;
    parent = parent.parentElement
  ) {
    if (isFixedContainingBlock(view.getComputedStyle(parent))) {
      return parent;
    }
  }

  return null;
};

/**
 * Returns the viewport origin of the padding box of the ancestor that
 * establishes the fixed containing block for `element`, or `(0, 0)` when the
 * panel is fixed to the viewport. Supports translated (including 3D-translated)
 * ancestors; rotated, skewed or perspective-projected blocks are not decomposed.
 */
export const getFixedContainingBlockOrigin = (
  element: HTMLElement
): { left: number; top: number } => {
  const view = element.ownerDocument.defaultView;

  if (!view) {
    return { left: 0, top: 0 };
  }

  const parent = findFixedContainingBlock(element, view);

  if (!parent) {
    return { left: 0, top: 0 };
  }

  const rect = parent.getBoundingClientRect();

  return {
    left: rect.left + parent.clientLeft - parent.scrollLeft,
    top: rect.top + parent.clientTop - parent.scrollTop,
  };
};

/**
 * Intersects `viewport` with the border boxes of overflow-clipping ancestors
 * of `element` on the axes they clip, in viewport coordinates. The element's
 * own overflow and the document body do not shrink the returned rectangle.
 * Fixed-positioned elements are clipped only by ancestors in their containing
 * block chain.
 */
export const getClippingRect = (
  element: HTMLElement,
  viewport: Rect,
  options: { fixed?: boolean } = {}
): Rect => {
  const view = element.ownerDocument.defaultView;

  if (!view) {
    return { ...viewport };
  }

  const body = element.ownerDocument.body;
  const root = element.ownerDocument.documentElement;
  let fixedBlock: HTMLElement | null = null;

  if (options.fixed) {
    fixedBlock = findFixedContainingBlock(element, view);

    if (!fixedBlock || fixedBlock === body || fixedBlock === root) {
      return { ...viewport };
    }
  }

  const clip: Rect = { ...viewport };
  let reachedContainingBlock = !options.fixed;

  for (
    let parent = element.parentElement;
    parent && parent !== body;
    parent = parent.parentElement
  ) {
    if (!reachedContainingBlock) {
      if (parent !== fixedBlock) {
        continue;
      }

      reachedContainingBlock = true;
    }

    const overflow = getOverflowAxes(view.getComputedStyle(parent));
    const clipsX = CLIPPING_OVERFLOW.test(overflow.x);
    const clipsY = CLIPPING_OVERFLOW.test(overflow.y);

    if (!clipsX && !clipsY) {
      continue;
    }

    const parentRect = parent.getBoundingClientRect();

    if (clipsX) {
      clip.left = Math.max(clip.left, parentRect.left);
      clip.right = Math.min(clip.right, parentRect.right);
    }

    if (clipsY) {
      clip.top = Math.max(clip.top, parentRect.top);
      clip.bottom = Math.min(clip.bottom, parentRect.bottom);
    }
  }

  return clip;
};
