import type { PopoverPropPlacement } from '../Popover';

import type { AppSwitcherPlacementInfo } from './types';

type Side = AppSwitcherPlacementInfo['side'];
type Alignment = AppSwitcherPlacementInfo['alignment'];

const CLIPPING_OVERFLOW = new Set(['auto', 'clip', 'hidden', 'scroll']);

const parsePixels = (value: string): number => {
  const parsed = Number.parseFloat(value);

  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};

const getClippingBounds = (
  ancestor: Element,
  style: CSSStyleDeclaration
): { top: number; right: number; bottom: number; left: number } => {
  const rect = ancestor.getBoundingClientRect();
  const borderLeft = parsePixels(style.borderLeftWidth);
  const borderRight = parsePixels(style.borderRightWidth);
  const borderTop = parsePixels(style.borderTopWidth);
  const borderBottom = parsePixels(style.borderBottomWidth);

  const layoutWidth =
    ancestor instanceof HTMLElement ? ancestor.offsetWidth : 0;

  const layoutHeight =
    ancestor instanceof HTMLElement ? ancestor.offsetHeight : 0;

  const scaleX = layoutWidth > 0 ? rect.width / layoutWidth : 1;
  const scaleY = layoutHeight > 0 ? rect.height / layoutHeight : 1;

  let leftExtra = 0;
  let rightExtra = 0;
  let topExtra = 0;
  let bottomExtra = 0;

  if (ancestor instanceof HTMLElement && layoutWidth > 0) {
    leftExtra = Math.max(0, ancestor.clientLeft - borderLeft);

    rightExtra = Math.max(
      0,
      layoutWidth - ancestor.clientLeft - ancestor.clientWidth - borderRight
    );

    topExtra = Math.max(0, ancestor.clientTop - borderTop);

    bottomExtra = Math.max(
      0,
      layoutHeight - ancestor.clientTop - ancestor.clientHeight - borderBottom
    );

    const scrollbarGutter =
      style.scrollbarGutter || style.getPropertyValue('scrollbar-gutter');

    if (scrollbarGutter.includes('both-edges')) {
      const horizontalGutter = leftExtra + rightExtra;
      const verticalGutter = topExtra + bottomExtra;

      leftExtra = horizontalGutter / 2;
      rightExtra = horizontalGutter / 2;
      topExtra = verticalGutter / 2;
      bottomExtra = verticalGutter / 2;
    }
  }

  return {
    top: rect.top + (borderTop + topExtra) * scaleY,
    right: rect.right - (borderRight + rightExtra) * scaleX,
    bottom: rect.bottom - (borderBottom + bottomExtra) * scaleY,
    left: rect.left + (borderLeft + leftExtra) * scaleX,
  };
};

/** Splits a logical placement into a fallback physical side and cross-axis alignment. */
export const parseAppSwitcherPlacement = (
  placement: PopoverPropPlacement,
  direction: 'ltr' | 'rtl'
): { side: Side; alignment: Alignment } => {
  const [main, cross] = placement.split(' ');

  let side: Side;

  switch (main) {
    case 'top':
    case 'bottom':
      side = main;
      break;
    case 'start':
      side = direction === 'rtl' ? 'right' : 'left';
      break;
    case 'end':
      side = direction === 'rtl' ? 'left' : 'right';
      break;
    default:
      side = 'left';
  }

  let alignment: Alignment = 'center';

  if (cross === 'top' || cross === 'start') {
    alignment = 'start';
  } else if (cross === 'bottom' || cross === 'end') {
    alignment = 'end';
  } else if (cross === 'left') {
    alignment = direction === 'rtl' ? 'end' : 'start';
  } else if (cross === 'right') {
    alignment = direction === 'rtl' ? 'start' : 'end';
  }

  return { side, alignment };
};

const getVisibility = (
  element: Element,
  view: Window
): { isClipped: boolean; isOutside: boolean } => {
  const rect = element.getBoundingClientRect();
  const doc = element.ownerDocument;

  let top = Math.max(0, rect.top);
  let left = Math.max(0, rect.left);
  let right = Math.min(view.innerWidth, rect.right);
  let bottom = Math.min(view.innerHeight, rect.bottom);

  let ancestor = element.parentElement;

  while (ancestor && ancestor !== doc.documentElement) {
    const style = view.getComputedStyle(ancestor);
    const overflowX = style.overflowX || style.overflow;
    const overflowY = style.overflowY || style.overflow;
    const clipX = CLIPPING_OVERFLOW.has(overflowX);
    const clipY = CLIPPING_OVERFLOW.has(overflowY);

    if (clipX || clipY) {
      const clip = getClippingBounds(ancestor, style);

      if (clipX) {
        left = Math.max(left, clip.left);
        right = Math.min(right, clip.right);
      }

      if (clipY) {
        top = Math.max(top, clip.top);
        bottom = Math.min(bottom, clip.bottom);
      }
    }

    ancestor = ancestor.parentElement;
  }

  const isOutside = right <= left || bottom <= top;

  const isClipped =
    isOutside ||
    top > rect.top ||
    left > rect.left ||
    right < rect.right ||
    bottom < rect.bottom;

  return { isClipped, isOutside };
};

/**
 * Measures the trigger and the portaled panel independently against the
 * viewport and each element's overflow-clipping ancestors. CSS `clip-path`
 * shapes are outside this contract.
 */
export const readAppSwitcherPlacement = (
  trigger: Element,
  panel: Element,
  side: Side,
  alignment: Alignment
): AppSwitcherPlacementInfo => {
  const view = panel.ownerDocument.defaultView;

  if (!view) {
    return {
      side,
      alignment,
      isTriggerClipped: false,
      isTriggerOutside: false,
      isPanelClipped: false,
      isPanelOutside: false,
    };
  }

  const triggerVisibility = getVisibility(trigger, view);
  const panelVisibility = getVisibility(panel, view);

  return {
    side,
    alignment,
    isTriggerClipped: triggerVisibility.isClipped,
    isTriggerOutside: triggerVisibility.isOutside,
    isPanelClipped: panelVisibility.isClipped,
    isPanelOutside: panelVisibility.isOutside,
  };
};
