'use client';

import { useCallback, useRef, useState } from 'react';

import type { ResizableHandleDirection, ResizableSize } from '../Resizable';

const PRESET_WIDTH = {
  small: 400,
  medium: 640,
  large: 960,
} as const;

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
    size?: { width: number };
    minSize?: { width: number };
    maxSize?: { width: number };
    onResize: (size: ResizableSize) => void;
    onResizeStart: (size: ResizableSize) => void;
    onResizeEnd: (size: ResizableSize) => void;
  };
  handleProps: {
    direction: ResizableHandleDirection;
    onDoubleClick: () => void;
  };
};

export function clampSidePanelWidth(
  width: number,
  minWidth: number,
  maxWidth: number,
  viewport: number
): number {
  const min = Number.isFinite(minWidth) ? minWidth : 400;
  const maxBound = Number.isFinite(maxWidth) ? maxWidth : 960;

  const viewportBound =
    Number.isFinite(viewport) && viewport > 0
      ? viewport
      : Number.POSITIVE_INFINITY;

  const max = Math.max(min, Math.min(maxBound, viewportBound));

  if (!Number.isFinite(width)) return min;

  return Math.min(max, Math.max(min, width));
}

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

  const resetTargetRef = useRef(widthProp ?? defaultWidth ?? presetWidth(size));

  const hasPassedWidthRef = useRef(
    typeof widthProp === 'number' || typeof defaultWidth === 'number'
  );

  const { min: resolvedMin, max: resolvedMax } = resolveBounds(
    minWidthProp,
    maxWidthProp,
    viewportWidth
  );

  const clamp = useCallback(
    (value: number) =>
      clampSidePanelWidth(
        value,
        minWidthProp ?? 400,
        maxWidthProp ?? 960,
        viewportWidth ?? Number.NaN
      ),
    [maxWidthProp, minWidthProp, viewportWidth]
  );

  const [managed, setManaged] = useState(
    () => typeof widthProp === 'number' || typeof defaultWidth === 'number'
  );

  const [panelWidth, setPanelWidth] = useState(() => {
    if (typeof widthProp === 'number') return clamp(widthProp);
    if (typeof defaultWidth === 'number') return clamp(defaultWidth);

    return presetWidth(size);
  });

  const currentWidth = managed ? panelWidth : presetWidth(size);

  const handleResizeStart = useCallback(
    (resizeSize: ResizableSize) => {
      const clamped = clamp(resizeSize.width);

      if (!managed) {
        setPanelWidth(clamped);
      }

      onResizeStart?.(clamped);
    },
    [clamp, managed, onResizeStart]
  );

  const handleResize = useCallback(
    (resizeSize: ResizableSize) => {
      const clamped = clamp(resizeSize.width);

      setManaged(true);
      setPanelWidth(clamped);
      onResize?.(clamped);
    },
    [clamp, onResize]
  );

  const handleResizeEnd = useCallback(
    (resizeSize: ResizableSize) => {
      onResizeEnd?.(clamp(resizeSize.width));
    },
    [clamp, onResizeEnd]
  );

  const handleDoubleClick = useCallback(() => {
    const resetTarget = resetTargetRef.current;
    const customWidth = onResetResize?.(resetTarget);

    if (typeof customWidth === 'number') {
      const clamped = clamp(customWidth);

      setManaged(true);
      setPanelWidth(clamped);

      return;
    }

    if (hasPassedWidthRef.current) {
      const restored = clamp(resetTarget);

      setManaged(true);
      setPanelWidth(restored);

      return;
    }

    setManaged(false);
    onResize?.(clamp(resetTarget));
  }, [clamp, onResetResize, onResize]);

  const direction = resizeHandleDirection(edge, isRtl);

  return {
    managed,
    width: managed ? panelWidth : clamp(currentWidth),
    minWidth: resolvedMin,
    maxWidth: resolvedMax,
    resizableProps: {
      size: isResizable && managed ? { width: panelWidth } : undefined,
      minSize: isResizable ? { width: resolvedMin } : undefined,
      maxSize: isResizable ? { width: resolvedMax } : undefined,
      onResize: handleResize,
      onResizeStart: handleResizeStart,
      onResizeEnd: handleResizeEnd,
    },
    handleProps: {
      direction,
      onDoubleClick: handleDoubleClick,
    },
  };
}
