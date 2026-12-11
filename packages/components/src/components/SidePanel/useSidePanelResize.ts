'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';

import type {
  ResizableHandleDirection,
  ResizableSize,
  ResizableSizeConstraints,
} from '../Resizable';

const PRESET_WIDTH = {
  small: 400,
  medium: 640,
  large: 960,
} as const;

const UNMANAGED_SIZE: ResizableSizeConstraints = {};

type SidePanelSize = keyof typeof PRESET_WIDTH;

export type UseSidePanelResizeProps = {
  isResizable?: boolean;
  size?: SidePanelSize;
  edge?: 'start' | 'end';
  isRtl?: boolean;
  width?: number;
  defaultWidth?: number;
  minWidth?: number;
  maxWidth?: number;
  viewportWidth?: number;
  onResize?: (width: number) => void;
  onResizeStart?: (width: number) => void;
  onResizeEnd?: (width: number) => void;
  onResetResize?: (initialWidth: number) => number | null | undefined;
};

export type UseSidePanelResizeResult = {
  managed: boolean;
  width: number;
  minWidth: number;
  maxWidth: number;
  resizableProps: {
    size: ResizableSizeConstraints;
    minSize?: { width: number };
    maxSize?: { width: number };
    onResize: (size: ResizableSize) => void;
    onResizeStart: (size: ResizableSize) => void;
    onResizeEnd: (size: ResizableSize) => void;
  };
  handleProps: {
    direction: ResizableHandleDirection;
    onDoubleClick: () => void;
    style: CSSProperties;
  };
};

function resolveBounds(
  minWidth: number | undefined,
  maxWidth: number | undefined,
  viewportWidth: number | undefined
): { min: number; max: number } {
  const min = Number.isFinite(minWidth) ? minWidth! : 400;
  const maxBound = Number.isFinite(maxWidth) ? maxWidth! : 960;

  const viewportBound =
    Number.isFinite(viewportWidth) && viewportWidth! > 0
      ? viewportWidth!
      : Number.POSITIVE_INFINITY;

  const max = Math.max(min, Math.min(maxBound, viewportBound));

  return { min, max };
}

function clampToBounds(
  width: number,
  bounds: { min: number; max: number }
): number {
  const { min, max } = bounds;

  if (!Number.isFinite(width)) return min;

  return Math.min(max, Math.max(min, width));
}

function presetWidth(size: SidePanelSize | undefined): number {
  return PRESET_WIDTH[size ?? 'medium'];
}

function resizeHandleDirection(
  edge: 'start' | 'end' | undefined,
  isRtl: boolean | undefined
): ResizableHandleDirection {
  const rtl = isRtl ?? false;

  if (edge === 'end') {
    return rtl ? [1, 0] : [-1, 0];
  }

  return rtl ? [-1, 0] : [1, 0];
}

/**
 * Cursor for the remaining drag: `col-resize` while both ways are open,
 * `e-resize` / `w-resize` at a bound, `default` when min equals max.
 */
function sidePanelResizeCursor(
  direction: ResizableHandleDirection,
  width: number,
  minWidth: number,
  maxWidth: number
): CSSProperties['cursor'] {
  const atMin = width <= minWidth;
  const atMax = width >= maxWidth;

  if (atMin && atMax) return 'default';

  const growsLeft = direction[0] < 0;

  if (atMin) return growsLeft ? 'w-resize' : 'e-resize';
  if (atMax) return growsLeft ? 'e-resize' : 'w-resize';

  return 'col-resize';
}

/** Resize bounds and inner-edge direction for a resizable Side Panel. */
export function useSidePanelResize(
  props: UseSidePanelResizeProps
): UseSidePanelResizeResult {
  const {
    isResizable = false,
    size,
    edge,
    isRtl,
    width: widthProp,
    defaultWidth,
    minWidth: minWidthProp,
    maxWidth: maxWidthProp,
    viewportWidth,
    onResize,
    onResizeStart,
    onResizeEnd,
    onResetResize,
  } = props;

  const bounds = resolveBounds(minWidthProp, maxWidthProp, viewportWidth);

  const frozenDefaultWidthRef = useRef(
    typeof defaultWidth === 'number' ? defaultWidth : undefined
  );

  const frozenPassedWidthRef = useRef(
    typeof widthProp === 'number' ? widthProp : undefined
  );

  if (
    typeof widthProp === 'number' &&
    frozenPassedWidthRef.current === undefined
  ) {
    frozenPassedWidthRef.current = widthProp;
  }

  const hasPassedWidth =
    typeof widthProp === 'number' ||
    typeof frozenDefaultWidthRef.current === 'number';

  const isControlled = typeof widthProp === 'number';

  const [managed, setManaged] = useState(
    () => isControlled || typeof frozenDefaultWidthRef.current === 'number'
  );

  const [panelWidth, setPanelWidth] = useState(() => {
    if (isControlled) return clampToBounds(widthProp, bounds);

    if (typeof frozenDefaultWidthRef.current === 'number') {
      return clampToBounds(frozenDefaultWidthRef.current, bounds);
    }

    return presetWidth(size);
  });

  const clamp = useCallback(
    (value: number) => clampToBounds(value, bounds),
    [bounds.min, bounds.max]
  );

  const resetTargetForCallback =
    frozenPassedWidthRef.current ??
    frozenDefaultWidthRef.current ??
    presetWidth(size);

  const publishedWidth = (() => {
    if (isControlled) return clamp(widthProp);
    if (managed) return clamp(panelWidth);

    return clamp(presetWidth(size));
  })();

  const previousViewportWidthRef = useRef(viewportWidth);
  const previousPublishedWidthRef = useRef(publishedWidth);

  useEffect(() => {
    const viewportChanged = previousViewportWidthRef.current !== viewportWidth;

    previousViewportWidthRef.current = viewportWidth;

    if (!viewportChanged) {
      previousPublishedWidthRef.current = publishedWidth;

      return;
    }

    if (!isResizable || !(isControlled || managed)) {
      previousPublishedWidthRef.current = publishedWidth;

      return;
    }

    if (previousPublishedWidthRef.current === publishedWidth) return;

    previousPublishedWidthRef.current = publishedWidth;
    onResize?.(publishedWidth);
  }, [
    isControlled,
    isResizable,
    managed,
    onResize,
    publishedWidth,
    viewportWidth,
  ]);

  const handleResizeStart = useCallback(
    (resizeSize: ResizableSize) => {
      const clamped = clamp(resizeSize.width);

      if (!managed && !isControlled) {
        setPanelWidth(clamped);
      }

      onResizeStart?.(clamped);
    },
    [clamp, isControlled, managed, onResizeStart]
  );

  const handleResize = useCallback(
    (resizeSize: ResizableSize) => {
      const clamped = clamp(resizeSize.width);

      if (!isControlled) {
        setManaged(true);
        setPanelWidth(clamped);
      }

      onResize?.(clamped);
    },
    [clamp, isControlled, onResize]
  );

  const handleResizeEnd = useCallback(
    (resizeSize: ResizableSize) => {
      onResizeEnd?.(clamp(resizeSize.width));
    },
    [clamp, onResizeEnd]
  );

  const handleDoubleClick = useCallback(() => {
    const resetTarget = resetTargetForCallback;
    const customWidth = onResetResize?.(resetTarget);

    if (typeof customWidth === 'number') {
      const clamped = clamp(customWidth);

      setManaged(true);
      setPanelWidth(clamped);
      onResize?.(clamped);

      return;
    }

    if (hasPassedWidth) {
      const restored = clamp(
        frozenPassedWidthRef.current ?? frozenDefaultWidthRef.current!
      );

      setManaged(true);
      setPanelWidth(restored);
      onResize?.(restored);

      return;
    }

    const unmanagedPreset = presetWidth(size);
    const preset = clamp(unmanagedPreset);

    if (preset !== unmanagedPreset) {
      setManaged(true);
      setPanelWidth(preset);
    } else {
      setManaged(false);
    }

    onResize?.(preset);
  }, [
    clamp,
    hasPassedWidth,
    onResetResize,
    onResize,
    resetTargetForCallback,
    size,
  ]);

  const direction = resizeHandleDirection(edge, isRtl);
  const effectiveManaged = isControlled || managed;
  const cursorWidth = effectiveManaged ? publishedWidth : presetWidth(size);

  const cursor = sidePanelResizeCursor(
    direction,
    cursorWidth,
    bounds.min,
    bounds.max
  );

  return {
    managed: effectiveManaged,
    width: publishedWidth,
    minWidth: bounds.min,
    maxWidth: bounds.max,
    resizableProps: {
      size:
        isResizable && effectiveManaged
          ? { width: publishedWidth }
          : UNMANAGED_SIZE,
      minSize: isResizable ? { width: bounds.min } : undefined,
      maxSize: isResizable ? { width: bounds.max } : undefined,
      onResize: handleResize,
      onResizeStart: handleResizeStart,
      onResizeEnd: handleResizeEnd,
    },
    handleProps: {
      direction,
      onDoubleClick: handleDoubleClick,
      style: { cursor },
    },
  };
}
