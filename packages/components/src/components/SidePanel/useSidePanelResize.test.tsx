import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useSidePanelResize } from './useSidePanelResize';

const sizeOf = (width: number) => ({ width, height: 100 });

describe('useSidePanelResize', () => {
  it('keeps the width unmanaged until a drag when no width was passed', () => {
    const { result } = renderHook(() =>
      useSidePanelResize({
        isResizable: true,
        size: 'medium',
        viewportWidth: 1200,
      })
    );

    expect(result.current.managed).toBe(false);
    expect(result.current.resizableProps.size).toEqual({});
  });

  it('manages a passed width from the first render and clamps it', () => {
    const { result } = renderHook(() =>
      useSidePanelResize({
        isResizable: true,
        width: 2000,
        maxWidth: 960,
        viewportWidth: 1200,
      })
    );

    expect(result.current.managed).toBe(true);
    expect(result.current.width).toBe(960);
    expect(result.current.resizableProps.size).toEqual({ width: 960 });
  });

  it('lets the minimum win over the maximum and the viewport', () => {
    const { result } = renderHook(() =>
      useSidePanelResize({
        isResizable: true,
        width: 100,
        minWidth: 800,
        maxWidth: 500,
        viewportWidth: 300,
      })
    );

    expect(result.current.width).toBe(800);
  });

  it('points the handle at the inner edge', () => {
    const end = renderHook(() =>
      useSidePanelResize({ isResizable: true, edge: 'end', isRtl: false })
    );

    const endRtl = renderHook(() =>
      useSidePanelResize({ isResizable: true, edge: 'end', isRtl: true })
    );

    const start = renderHook(() =>
      useSidePanelResize({ isResizable: true, edge: 'start', isRtl: false })
    );

    const startRtl = renderHook(() =>
      useSidePanelResize({ isResizable: true, edge: 'start', isRtl: true })
    );

    expect(end.result.current.handleProps.direction).toEqual([-1, 0]);
    expect(endRtl.result.current.handleProps.direction).toEqual([1, 0]);
    expect(start.result.current.handleProps.direction).toEqual([1, 0]);
    expect(startRtl.result.current.handleProps.direction).toEqual([-1, 0]);
  });

  it('advertises the remaining resize direction through the cursor', () => {
    const mid = renderHook(() =>
      useSidePanelResize({
        isResizable: true,
        edge: 'end',
        width: 640,
        viewportWidth: 1200,
      })
    );

    const atMin = renderHook(() =>
      useSidePanelResize({
        isResizable: true,
        edge: 'end',
        width: 400,
        viewportWidth: 1200,
      })
    );

    const atMax = renderHook(() =>
      useSidePanelResize({
        isResizable: true,
        edge: 'end',
        width: 960,
        viewportWidth: 1200,
      })
    );

    const startAtMin = renderHook(() =>
      useSidePanelResize({
        isResizable: true,
        edge: 'start',
        width: 400,
        viewportWidth: 1200,
      })
    );

    const startAtMax = renderHook(() =>
      useSidePanelResize({
        isResizable: true,
        edge: 'start',
        width: 960,
        viewportWidth: 1200,
      })
    );

    const locked = renderHook(() =>
      useSidePanelResize({
        isResizable: true,
        edge: 'end',
        width: 400,
        minWidth: 400,
        maxWidth: 400,
        viewportWidth: 1200,
      })
    );

    expect(mid.result.current.handleProps.style?.cursor).toBe('col-resize');
    expect(atMin.result.current.handleProps.style?.cursor).toBe('w-resize');
    expect(atMax.result.current.handleProps.style?.cursor).toBe('e-resize');

    expect(startAtMin.result.current.handleProps.style?.cursor).toBe(
      'e-resize'
    );

    expect(startAtMax.result.current.handleProps.style?.cursor).toBe(
      'w-resize'
    );

    expect(locked.result.current.handleProps.style?.cursor).toBe('default');
  });

  it('selects the cursor from the unclamped preset while unmanaged', () => {
    const { result } = renderHook(() =>
      useSidePanelResize({
        isResizable: true,
        edge: 'end',
        size: 'small',
        minWidth: 500,
        maxWidth: 500,
        viewportWidth: 1200,
      })
    );

    expect(result.current.managed).toBe(false);
    expect(result.current.handleProps.style?.cursor).toBe('w-resize');

    act(() => result.current.resizableProps.onResize(sizeOf(400)));

    expect(result.current.managed).toBe(true);
    expect(result.current.handleProps.style?.cursor).toBe('default');
  });

  it('takes the measured width on the first drag and reports later moves', () => {
    const onResize = vi.fn();

    const { result } = renderHook(() =>
      useSidePanelResize({
        isResizable: true,
        size: 'small',
        viewportWidth: 1200,
        onResize,
      })
    );

    act(() => result.current.resizableProps.onResizeStart(sizeOf(400)));
    act(() => result.current.resizableProps.onResize(sizeOf(450)));

    expect(result.current.managed).toBe(true);
    expect(result.current.width).toBe(450);
    expect(onResize).toHaveBeenLastCalledWith(450);
  });

  it('resets to the size preset and drops the inline width', () => {
    const onResize = vi.fn();

    const { result } = renderHook(() =>
      useSidePanelResize({
        isResizable: true,
        size: 'large',
        viewportWidth: 1200,
        onResize,
      })
    );

    act(() => result.current.resizableProps.onResize(sizeOf(700)));
    act(() => result.current.handleProps.onDoubleClick());

    expect(result.current.managed).toBe(false);
    expect(result.current.resizableProps.size).toEqual({});
    expect(onResize).toHaveBeenLastCalledWith(960);
  });

  it('resets a default width to that default and stays managed', () => {
    const onResize = vi.fn();

    const { result } = renderHook(() =>
      useSidePanelResize({
        isResizable: true,
        defaultWidth: 500,
        viewportWidth: 1200,
        onResize,
      })
    );

    act(() => result.current.resizableProps.onResize(sizeOf(700)));
    act(() => result.current.handleProps.onDoubleClick());

    expect(result.current.managed).toBe(true);
    expect(result.current.width).toBe(500);
    expect(onResize).toHaveBeenLastCalledWith(500);
  });

  it('reports onResize when onResetResize returns a number', () => {
    const onResize = vi.fn();
    const onResetResize = vi.fn(() => 520);

    const { result } = renderHook(() =>
      useSidePanelResize({
        isResizable: true,
        size: 'medium',
        viewportWidth: 1200,
        onResize,
        onResetResize,
      })
    );

    act(() => result.current.resizableProps.onResize(sizeOf(700)));
    act(() => result.current.handleProps.onDoubleClick());

    expect(onResize).toHaveBeenLastCalledWith(520);
    expect(result.current.width).toBe(520);
    expect(result.current.managed).toBe(true);
  });

  it('follows controlled width when the prop updates after mount', () => {
    const { result, rerender } = renderHook(
      (props: { width?: number }) =>
        useSidePanelResize({
          isResizable: true,
          viewportWidth: 1200,
          ...props,
        }),
      { initialProps: { width: undefined as number | undefined } }
    );

    act(() => result.current.resizableProps.onResize(sizeOf(450)));
    expect(result.current.width).toBe(450);

    rerender({ width: 600 });

    expect(result.current.managed).toBe(true);
    expect(result.current.width).toBe(600);
    expect(result.current.resizableProps.size).toEqual({ width: 600 });
  });

  it('re-clamps managed width when bounds shrink', () => {
    const onResize = vi.fn();

    const { result, rerender } = renderHook(
      (props: { viewportWidth: number }) =>
        useSidePanelResize({
          isResizable: true,
          size: 'medium',
          maxWidth: 960,
          onResize,
          ...props,
        }),
      { initialProps: { viewportWidth: 1200 } }
    );

    act(() => result.current.resizableProps.onResize(sizeOf(900)));
    expect(result.current.width).toBe(900);
    onResize.mockClear();

    rerender({ viewportWidth: 500 });

    expect(result.current.maxWidth).toBe(500);
    expect(result.current.width).toBe(500);
    expect(result.current.resizableProps.size).toEqual({ width: 500 });
    expect(onResize).toHaveBeenCalledTimes(1);
    expect(onResize).toHaveBeenCalledWith(500);

    onResize.mockClear();
    rerender({ viewportWidth: 300 });

    expect(result.current.width).toBe(400);
    expect(onResize).toHaveBeenCalledWith(400);

    onResize.mockClear();
    rerender({ viewportWidth: 200 });

    expect(result.current.width).toBe(400);
    expect(onResize).not.toHaveBeenCalled();
  });

  it('does not report onResize for an unmanaged preset when the viewport shrinks', () => {
    const onResize = vi.fn();

    const { rerender } = renderHook(
      (props: { viewportWidth: number }) =>
        useSidePanelResize({
          isResizable: true,
          size: 'medium',
          onResize,
          ...props,
        }),
      { initialProps: { viewportWidth: 1200 } }
    );

    rerender({ viewportWidth: 300 });

    expect(onResize).not.toHaveBeenCalled();
  });

  it('keeps a bounded reset width when the size preset is outside maxWidth', () => {
    const onResize = vi.fn();

    const { result } = renderHook(() =>
      useSidePanelResize({
        isResizable: true,
        size: 'large',
        maxWidth: 500,
        viewportWidth: 1200,
        onResize,
      })
    );

    act(() => result.current.resizableProps.onResize(sizeOf(450)));
    act(() => result.current.handleProps.onDoubleClick());

    expect(result.current.managed).toBe(true);
    expect(result.current.width).toBe(500);
    expect(result.current.resizableProps.size).toEqual({ width: 500 });
    expect(onResize).toHaveBeenLastCalledWith(500);
  });

  it('resets to the current size preset after size changes', () => {
    const onResize = vi.fn();

    const { result, rerender } = renderHook(
      (props: { size: 'small' | 'large' }) =>
        useSidePanelResize({
          isResizable: true,
          viewportWidth: 1200,
          onResize,
          ...props,
        }),
      { initialProps: { size: 'large' as 'small' | 'large' } }
    );

    act(() => result.current.resizableProps.onResize(sizeOf(700)));
    rerender({ size: 'small' });
    act(() => result.current.handleProps.onDoubleClick());

    expect(result.current.managed).toBe(false);
    expect(onResize).toHaveBeenLastCalledWith(400);
    expect(result.current.width).toBe(400);
  });

  it('does not follow defaultWidth changes after mount', () => {
    const { result, rerender } = renderHook(
      (props: { defaultWidth: number }) =>
        useSidePanelResize({
          isResizable: true,
          viewportWidth: 1200,
          ...props,
        }),
      { initialProps: { defaultWidth: 500 } }
    );

    act(() => result.current.resizableProps.onResize(sizeOf(700)));
    rerender({ defaultWidth: 800 });
    act(() => result.current.handleProps.onDoubleClick());

    expect(result.current.width).toBe(500);
  });
});
