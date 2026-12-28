import type { RefCallback, RefObject } from 'react';
import { useCallback, useInsertionEffect, useRef } from 'react';

export type VirtualAnchorTarget = {
  isVirtual: boolean;
  virtualAnchorRef: RefCallback<HTMLDivElement>;
  targetRef: RefObject<Element | null>;
};

/**
 * Feeds a virtual rectangle to the positioning pipeline through a hidden
 * element whose `getBoundingClientRect` delegates to `getTargetRect`. React
 * Aria requires a real target element, so the rectangle travels as the
 * element's bounds; a falsy result falls back to the `anchorRef`/`control`
 * element, then to a zero rectangle.
 */
export const useVirtualAnchor = (
  getTargetRect: (() => DOMRectReadOnly | null | undefined) | undefined,
  fallbackRef: RefObject<Element | null>
): VirtualAnchorTarget => {
  const getTargetRectRef = useRef(getTargetRect);

  // Keep the latest callback without writing during render, so an aborted
  // concurrent render cannot leave the ref pointing at an uncommitted value.
  // An insertion effect runs before layout effects that measure the anchor.
  useInsertionEffect(() => {
    getTargetRectRef.current = getTargetRect;
  });

  const virtualAnchorNodeRef = useRef<HTMLDivElement | null>(null);

  const virtualAnchorRef = useCallback<RefCallback<HTMLDivElement>>(
    (node) => {
      virtualAnchorNodeRef.current = node;

      if (!node) {
        return;
      }

      node.getBoundingClientRect = () => {
        const rect = getTargetRectRef.current?.();

        if (rect) {
          return rect;
        }

        return (
          fallbackRef.current?.getBoundingClientRect() ??
          new DOMRect(0, 0, 0, 0)
        );
      };
    },
    [fallbackRef]
  );

  const isVirtual = getTargetRect !== undefined;

  return {
    isVirtual,
    virtualAnchorRef,
    targetRef: isVirtual ? virtualAnchorNodeRef : fallbackRef,
  };
};
