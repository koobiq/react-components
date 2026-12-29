import { useCallback, useRef, useState } from 'react';

import { useIsomorphicEffect } from '@koobiq/react-core';

export const SMALL_TRIGGER_SIZE_THRESHOLD = 34;
export const SMALL_TRIGGER_ARROW_BOUNDARY_OFFSET = 17;

type Direction = 'ltr' | 'rtl';

type CrossAxisEdge = 'bottom' | 'left' | 'right' | 'top';

type RectSize = Pick<DOMRect, 'height' | 'width'>;

type ElementRef = {
  readonly current: Element | null;
};

type GetSmallTriggerOverlayOffsetOptions = {
  direction: Direction;
  isEnabled?: boolean;
  placement: string;
  targetRect?: RectSize;
};

export type SmallTriggerOverlayOffset = {
  isActive: boolean;
  smallTriggerOffset: number;
};

type UseSmallTriggerOverlayOffsetOptions = {
  direction: Direction;
  isEnabled: boolean;
  isOpen: boolean;
  placement: string;
  targetRef: ElementRef;
};

type UseSmallTriggerOverlayOffsetResult = SmallTriggerOverlayOffset & {
  notifyTargetNode: (node: Element | null) => void;
};

const INACTIVE_RESULT: SmallTriggerOverlayOffset = {
  isActive: false,
  smallTriggerOffset: 0,
};

const getCrossAxisEdge = (
  placement: string,
  direction: Direction
): CrossAxisEdge | undefined => {
  const [side, alignment] = placement.split(' ');

  if (
    (side === 'top' || side === 'bottom') &&
    (alignment === 'start' || alignment === 'end')
  ) {
    const isStart = alignment === 'start';
    const isLeft = direction === 'ltr' ? isStart : !isStart;

    return isLeft ? 'left' : 'right';
  }

  if (
    (side === 'start' || side === 'end') &&
    (alignment === 'top' || alignment === 'bottom')
  ) {
    return alignment;
  }

  return undefined;
};

// `Object.is` treats two NaN measurements as equal, so a non-finite size
// settles the state instead of re-rendering on every effect pass.
const isSameSize = (current?: RectSize, next?: RectSize) =>
  Object.is(current?.width, next?.width) &&
  Object.is(current?.height, next?.height);

const measureBorderBox = (node: Element): RectSize => {
  const { height, width } = node.getBoundingClientRect();

  return { height, width };
};

export const getSmallTriggerOverlayOffset = ({
  direction,
  isEnabled = true,
  placement,
  targetRect,
}: GetSmallTriggerOverlayOffsetOptions): SmallTriggerOverlayOffset => {
  if (!isEnabled || !targetRect) {
    return INACTIVE_RESULT;
  }

  const edge = getCrossAxisEdge(placement, direction);

  if (!edge) {
    return INACTIVE_RESULT;
  }

  const isHorizontal = edge === 'left' || edge === 'right';
  const crossAxisSize = isHorizontal ? targetRect.width : targetRect.height;

  if (
    !Number.isFinite(crossAxisSize) ||
    crossAxisSize < 0 ||
    crossAxisSize >= SMALL_TRIGGER_SIZE_THRESHOLD
  ) {
    return INACTIVE_RESULT;
  }

  const shift = SMALL_TRIGGER_ARROW_BOUNDARY_OFFSET - crossAxisSize / 2;
  const sign = edge === 'left' || edge === 'top' ? -1 : 1;

  return {
    isActive: true,
    smallTriggerOffset: sign * shift,
  };
};

export const useSmallTriggerOverlayOffset = ({
  direction,
  isEnabled,
  isOpen,
  placement,
  targetRef,
}: UseSmallTriggerOverlayOffsetOptions): UseSmallTriggerOverlayOffsetResult => {
  const isCompoundPlacement =
    getCrossAxisEdge(placement, direction) !== undefined;

  const shouldTrack = isEnabled && isOpen && isCompoundPlacement;

  const [targetSize, setTargetSize] = useState<RectSize | undefined>(undefined);

  const shouldTrackRef = useRef(false);
  const pendingDetachSyncRef = useRef(false);
  const targetRefRef = useRef(targetRef);
  const observedNodeRef = useRef<Element | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);

  targetRefRef.current = targetRef;

  const updateMeasuredSize = useCallback((nextSize?: RectSize) => {
    setTargetSize((currentSize) =>
      isSameSize(currentSize, nextSize) ? currentSize : nextSize
    );
  }, []);

  const teardownObserver = useCallback(() => {
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }

    observedNodeRef.current = null;
  }, []);

  const syncTargetNode = useCallback(() => {
    if (!shouldTrackRef.current) {
      teardownObserver();
      updateMeasuredSize(undefined);

      return;
    }

    const nextNode = targetRefRef.current.current;
    const previousNode = observedNodeRef.current;

    if (nextNode === previousNode) {
      if (nextNode) {
        // Virtual anchors report new bounds through getBoundingClientRect
        // without changing CSS size, so ResizeObserver may stay silent.
        updateMeasuredSize(measureBorderBox(nextNode));
      }

      return;
    }

    if (previousNode && observerRef.current) {
      observerRef.current.unobserve(previousNode);
    }

    observedNodeRef.current = nextNode;

    if (!nextNode) {
      updateMeasuredSize(undefined);

      return;
    }

    if (typeof ResizeObserver !== 'undefined') {
      if (!observerRef.current) {
        observerRef.current = new ResizeObserver(() => {
          if (!shouldTrackRef.current || !observedNodeRef.current) {
            return;
          }

          updateMeasuredSize(measureBorderBox(observedNodeRef.current));
        });
      }

      observerRef.current.observe(nextNode, { box: 'border-box' });
    }

    updateMeasuredSize(measureBorderBox(nextNode));
  }, [teardownObserver, updateMeasuredSize]);

  const notifyTargetNode = useCallback(
    (node: Element | null) => {
      if (!shouldTrackRef.current) {
        return;
      }

      if (node) {
        pendingDetachSyncRef.current = false;
        syncTargetNode();

        return;
      }

      if (pendingDetachSyncRef.current) {
        return;
      }

      pendingDetachSyncRef.current = true;

      queueMicrotask(() => {
        if (!pendingDetachSyncRef.current) {
          return;
        }

        pendingDetachSyncRef.current = false;
        syncTargetNode();
      });
    },
    [syncTargetNode]
  );

  useIsomorphicEffect(() => {
    shouldTrackRef.current = shouldTrack;
    pendingDetachSyncRef.current = false;
    syncTargetNode();
  });

  useIsomorphicEffect(
    () => () => {
      shouldTrackRef.current = false;
      pendingDetachSyncRef.current = false;
      teardownObserver();
    },
    [teardownObserver]
  );

  const result = shouldTrack
    ? getSmallTriggerOverlayOffset({
        direction,
        isEnabled,
        placement,
        targetRect: targetSize,
      })
    : INACTIVE_RESULT;

  return {
    ...result,
    notifyTargetNode,
  };
};
