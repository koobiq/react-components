import type { PopoverPropPlacement } from '../Popover';

import type { AppSwitcherPlacementInfo } from './types';

type Side = AppSwitcherPlacementInfo['side'];
type Alignment = AppSwitcherPlacementInfo['alignment'];

const CLIPPING_OVERFLOW = new Set(['auto', 'clip', 'hidden', 'scroll']);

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
    const clipX = CLIPPING_OVERFLOW.has(style.overflowX || style.overflow);
    const clipY = CLIPPING_OVERFLOW.has(style.overflowY || style.overflow);

    if (clipX || clipY) {
      const ancestorRect = ancestor.getBoundingClientRect();

      if (clipX) {
        left = Math.max(left, ancestorRect.left);
        right = Math.min(right, ancestorRect.right);
      }

      if (clipY) {
        top = Math.max(top, ancestorRect.top);
        bottom = Math.min(bottom, ancestorRect.bottom);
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
 * viewport and each element's own clipping ancestors.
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
