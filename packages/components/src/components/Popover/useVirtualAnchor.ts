import type { RefCallback, RefObject } from 'react';
import {
  useCallback,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useIsomorphicEffect } from '@koobiq/react-core';

type TargetKind = 'virtual' | 'fallback';

export type VirtualAnchorTarget = {
  isVirtual: boolean;
  virtualAnchorRef: RefCallback<HTMLDivElement>;
  targetRef: RefObject<Element | null>;
};

const isFiniteRect = (rect: DOMRectReadOnly) =>
  Number.isFinite(rect.x) &&
  Number.isFinite(rect.y) &&
  Number.isFinite(rect.width) &&
  Number.isFinite(rect.height);

/**
 * Feeds a virtual rectangle to the positioning pipeline through a hidden
 * element whose `getBoundingClientRect` delegates to `getTargetRect`. React
 * Aria requires a real target element, so the rectangle travels as the
 * element's bounds; a falsy or non-finite result falls back to the
 * `anchorRef`/`control` element, then to a zero rectangle.
 *
 * When a fallback element exists, a falsy result makes that real element the
 * target again so React Aria keeps its scroll-dismissal ancestry.
 */
export const useVirtualAnchor = (
  getTargetRect: (() => DOMRectReadOnly | null | undefined) | undefined,
  fallbackRef: RefObject<Element | null>,
  isOpen: boolean
): VirtualAnchorTarget => {
  const getTargetRectRef = useRef(getTargetRect);

  // Keep the latest callback without writing during render, so an aborted
  // concurrent render cannot leave the ref pointing at an uncommitted value.
  // An insertion effect runs before layout effects that measure the anchor.
  useInsertionEffect(() => {
    getTargetRectRef.current = getTargetRect;
  });

  const [targetKind, setTargetKind] = useState<TargetKind>('virtual');
  const targetKindRef = useRef<TargetKind>('virtual');

  const virtualAnchorNodeRef = useRef<HTMLDivElement | null>(null);

  const virtualAnchorRef = useCallback<RefCallback<HTMLDivElement>>(
    (node) => {
      virtualAnchorNodeRef.current = node;

      if (!node) {
        return;
      }

      node.getBoundingClientRect = () => {
        const rect = getTargetRectRef.current?.();

        if (rect && isFiniteRect(rect)) {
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

  useIsomorphicEffect(() => {
    if (!isVirtual || !isOpen) {
      return;
    }

    const rect = getTargetRectRef.current?.();
    const hasTargetRect = Boolean(rect && isFiniteRect(rect));

    const nextKind: TargetKind =
      hasTargetRect || !fallbackRef.current ? 'virtual' : 'fallback';

    if (targetKindRef.current !== nextKind) {
      targetKindRef.current = nextKind;
      setTargetKind(nextKind);
    }
  });

  const targetRef = useMemo<RefObject<Element | null>>(() => {
    if (!isVirtual) {
      return fallbackRef;
    }

    if (targetKind === 'fallback' && fallbackRef.current) {
      return fallbackRef;
    }

    return virtualAnchorNodeRef;
  }, [isVirtual, targetKind, fallbackRef]);

  return {
    isVirtual,
    virtualAnchorRef,
    targetRef,
  };
};
