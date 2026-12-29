import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';

import {
  SMALL_TRIGGER_ARROW_BOUNDARY_OFFSET,
  SMALL_TRIGGER_SIZE_THRESHOLD,
  getSmallTriggerOverlayOffset,
  useSmallTriggerOverlayOffset,
} from './useSmallTriggerOverlayOffset';

type MockResizeObserverRecord = {
  callback: ResizeObserverCallback;
  disconnect: Mock<() => void>;
  observe: Mock<(target: Element, options?: ResizeObserverOptions) => void>;
  observedNodes: Set<Element>;
  unobserve: Mock<(target: Element) => void>;
};

const createMockElement = (size: { height: number; width: number }) => {
  const currentSize = { ...size };

  const getBoundingClientRect = vi.fn(
    () =>
      ({
        bottom: currentSize.height,
        height: currentSize.height,
        left: 0,
        right: currentSize.width,
        top: 0,
        width: currentSize.width,
        x: 0,
        y: 0,
      }) as DOMRect
  );

  const element = {
    getBoundingClientRect,
  } as unknown as Element;

  return {
    element,
    getBoundingClientRect,
    setSize: (next: { height: number; width: number }) => {
      currentSize.width = next.width;
      currentSize.height = next.height;
    },
  };
};

const installResizeObserverMock = () => {
  const records: MockResizeObserverRecord[] = [];
  const OriginalResizeObserver = globalThis.ResizeObserver;

  class MockResizeObserver implements ResizeObserver {
    record: MockResizeObserverRecord;

    constructor(callback: ResizeObserverCallback) {
      const observedNodes = new Set<Element>();

      this.record = {
        callback,
        observedNodes,
        observe: vi.fn((target: Element) => {
          observedNodes.add(target);
        }),
        unobserve: vi.fn((target: Element) => {
          observedNodes.delete(target);
        }),
        disconnect: vi.fn(() => {
          observedNodes.clear();
        }),
      };

      records.push(this.record);
    }

    observe(target: Element, options?: ResizeObserverOptions) {
      this.record.observe(target, options);
    }

    unobserve(target: Element) {
      this.record.unobserve(target);
    }

    disconnect() {
      this.record.disconnect();
    }
  }

  vi.stubGlobal('ResizeObserver', MockResizeObserver);

  return {
    records,
    triggerAll: () => {
      for (const record of records) {
        if (record.observedNodes.size > 0) {
          record.callback([], record as unknown as ResizeObserver);
        }
      }
    },
    restore: () => {
      vi.stubGlobal('ResizeObserver', OriginalResizeObserver);
    },
  };
};

describe('getSmallTriggerOverlayOffset', () => {
  it('should expose the threshold and boundary offset constants', () => {
    expect(SMALL_TRIGGER_SIZE_THRESHOLD).toBe(34);
    expect(SMALL_TRIGGER_ARROW_BOUNDARY_OFFSET).toBe(17);
  });

  it.each([
    // Horizontal cross-axis (width = 8, height = 100) in LTR
    ['top start', 'ltr', { width: 8, height: 100 }, -13],
    ['bottom start', 'ltr', { width: 8, height: 100 }, -13],
    ['top end', 'ltr', { width: 8, height: 100 }, 13],
    ['bottom end', 'ltr', { width: 8, height: 100 }, 13],
    // Vertical cross-axis (width = 100, height = 8) in LTR
    ['start top', 'ltr', { width: 100, height: 8 }, -13],
    ['end top', 'ltr', { width: 100, height: 8 }, -13],
    ['start bottom', 'ltr', { width: 100, height: 8 }, 13],
    ['end bottom', 'ltr', { width: 100, height: 8 }, 13],
    // Horizontal cross-axis (width = 8, height = 100) in RTL — start/end swap physical edges
    ['top start', 'rtl', { width: 8, height: 100 }, 13],
    ['bottom start', 'rtl', { width: 8, height: 100 }, 13],
    ['top end', 'rtl', { width: 8, height: 100 }, -13],
    ['bottom end', 'rtl', { width: 8, height: 100 }, -13],
    // Vertical cross-axis (width = 100, height = 8) in RTL — top/bottom do not swap
    ['start top', 'rtl', { width: 100, height: 8 }, -13],
    ['end top', 'rtl', { width: 100, height: 8 }, -13],
    ['start bottom', 'rtl', { width: 100, height: 8 }, 13],
    ['end bottom', 'rtl', { width: 100, height: 8 }, 13],
  ] as const)(
    'should calculate offset for "%s" in %s',
    (placement, direction, targetRect, expectedOffset) => {
      expect(
        getSmallTriggerOverlayOffset({
          direction,
          placement,
          targetRect,
        })
      ).toEqual({
        isActive: true,
        smallTriggerOffset: expectedOffset,
      });
    }
  );

  it.each([
    ['top start', { width: 33, height: 100 }, true, -0.5],
    ['top start', { width: 34, height: 100 }, false, 0],
    ['top start', { width: 100, height: 100 }, false, 0],
    ['top end', { width: 33, height: 100 }, true, 0.5],
    ['top end', { width: 34, height: 100 }, false, 0],
    ['start top', { width: 100, height: 33 }, true, -0.5],
    ['start top', { width: 100, height: 34 }, false, 0],
    ['start top', { width: 100, height: 100 }, false, 0],
    ['end bottom', { width: 100, height: 33 }, true, 0.5],
    ['end bottom', { width: 100, height: 34 }, false, 0],
  ] as const)(
    'should enforce strict < 34px threshold for "%s" with %o',
    (placement, targetRect, isActive, smallTriggerOffset) => {
      expect(
        getSmallTriggerOverlayOffset({
          direction: 'ltr',
          placement,
          targetRect,
        })
      ).toEqual({
        isActive,
        smallTriggerOffset,
      });
    }
  );

  it.each(['top', 'bottom', 'start', 'end'])(
    'should stay inactive for center placement "%s"',
    (placement) => {
      expect(
        getSmallTriggerOverlayOffset({
          direction: 'ltr',
          placement,
          targetRect: { width: 8, height: 8 },
        })
      ).toEqual({
        isActive: false,
        smallTriggerOffset: 0,
      });
    }
  );

  it('should stay inactive when disabled or targetRect is missing', () => {
    expect(
      getSmallTriggerOverlayOffset({
        direction: 'ltr',
        isEnabled: false,
        placement: 'top start',
        targetRect: { width: 8, height: 8 },
      })
    ).toEqual({
      isActive: false,
      smallTriggerOffset: 0,
    });

    expect(
      getSmallTriggerOverlayOffset({
        direction: 'ltr',
        isEnabled: true,
        placement: 'top start',
        targetRect: undefined,
      })
    ).toEqual({
      isActive: false,
      smallTriggerOffset: 0,
    });
  });
});

describe('useSmallTriggerOverlayOffset', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('should not observe or measure while closed, disabled, or using center placement', () => {
    const mockRO = installResizeObserverMock();
    const target = createMockElement({ width: 8, height: 8 });
    const targetRef = { current: target.element };

    const { rerender, result } = renderHook(
      ({ isEnabled, isOpen, placement }) =>
        useSmallTriggerOverlayOffset({
          direction: 'ltr',
          isEnabled,
          isOpen,
          placement,
          targetRef,
        }),
      {
        initialProps: {
          isEnabled: true,
          isOpen: false,
          placement: 'top start',
        },
      }
    );

    expect(result.current.isActive).toBe(false);
    expect(result.current.smallTriggerOffset).toBe(0);
    expect(target.getBoundingClientRect).not.toHaveBeenCalled();
    expect(mockRO.records).toHaveLength(0);

    rerender({ isEnabled: false, isOpen: true, placement: 'top start' });
    expect(target.getBoundingClientRect).not.toHaveBeenCalled();
    expect(mockRO.records).toHaveLength(0);

    rerender({ isEnabled: true, isOpen: true, placement: 'top' });
    expect(target.getBoundingClientRect).not.toHaveBeenCalled();
    expect(mockRO.records).toHaveLength(0);

    mockRO.restore();
  });

  it('should stay inactive when the anchor node is missing', () => {
    const mockRO = installResizeObserverMock();
    const targetRef = { current: null as Element | null };

    const { result } = renderHook(() =>
      useSmallTriggerOverlayOffset({
        direction: 'ltr',
        isEnabled: true,
        isOpen: true,
        placement: 'top start',
        targetRef,
      })
    );

    expect(result.current.isActive).toBe(false);
    expect(result.current.smallTriggerOffset).toBe(0);
    expect(mockRO.records).toHaveLength(0);

    mockRO.restore();
  });

  it('should observe border-box even when initially >= 34px and react to resize in both directions', () => {
    const mockRO = installResizeObserverMock();
    const target = createMockElement({ width: 34, height: 34 });
    const targetRef = { current: target.element };

    const { result, unmount } = renderHook(() =>
      useSmallTriggerOverlayOffset({
        direction: 'ltr',
        isEnabled: true,
        isOpen: true,
        placement: 'top start',
        targetRef,
      })
    );

    expect(result.current.isActive).toBe(false);
    expect(result.current.smallTriggerOffset).toBe(0);
    expect(mockRO.records).toHaveLength(1);

    expect(mockRO.records[0]?.observe).toHaveBeenCalledWith(target.element, {
      box: 'border-box',
    });

    // Resize 34 -> 8
    target.setSize({ width: 8, height: 34 });

    act(() => {
      mockRO.triggerAll();
    });

    expect(result.current.isActive).toBe(true);
    expect(result.current.smallTriggerOffset).toBe(-13);

    // Resize 8 -> 34
    target.setSize({ width: 34, height: 34 });

    act(() => {
      mockRO.triggerAll();
    });

    expect(result.current.isActive).toBe(false);
    expect(result.current.smallTriggerOffset).toBe(0);

    unmount();
    expect(mockRO.records[0]?.disconnect).toHaveBeenCalledTimes(1);

    mockRO.restore();
  });

  it('should unobserve the old node and measure the new node when ref.current changes on the same ref', async () => {
    const mockRO = installResizeObserverMock();
    const smallTarget = createMockElement({ width: 8, height: 32 });
    const largeTarget = createMockElement({ width: 34, height: 32 });
    const targetRef = { current: smallTarget.element as Element | null };

    const { rerender, result } = renderHook(
      ({ placement }) =>
        useSmallTriggerOverlayOffset({
          direction: 'ltr',
          isEnabled: true,
          isOpen: true,
          placement,
          targetRef,
        }),
      { initialProps: { placement: 'top start' } }
    );

    expect(result.current.isActive).toBe(true);
    expect(result.current.smallTriggerOffset).toBe(-13);

    expect(mockRO.records[0]?.observedNodes.has(smallTarget.element)).toBe(
      true
    );

    // Replace node on the exact same ref object and commit
    targetRef.current = largeTarget.element;
    rerender({ placement: 'top start' });

    expect(mockRO.records[0]?.unobserve).toHaveBeenCalledWith(
      smallTarget.element
    );

    expect(mockRO.records[0]?.observedNodes.has(smallTarget.element)).toBe(
      false
    );

    expect(mockRO.records[0]?.observedNodes.has(largeTarget.element)).toBe(
      true
    );

    expect(result.current.isActive).toBe(false);
    expect(result.current.smallTriggerOffset).toBe(0);

    // Replace node via notifyTargetNode without rerendering the hook
    targetRef.current = smallTarget.element;

    act(() => {
      result.current.notifyTargetNode(null);
      result.current.notifyTargetNode(smallTarget.element);
    });

    expect(mockRO.records[0]?.unobserve).toHaveBeenCalledWith(
      largeTarget.element
    );

    expect(mockRO.records[0]?.observedNodes.has(smallTarget.element)).toBe(
      true
    );

    expect(result.current.isActive).toBe(true);
    expect(result.current.smallTriggerOffset).toBe(-13);

    // Detach node completely via notifyTargetNode(null)
    targetRef.current = null;

    await act(async () => {
      result.current.notifyTargetNode(null);
      await Promise.resolve();
    });

    expect(mockRO.records[0]?.unobserve).toHaveBeenCalledWith(
      smallTarget.element
    );

    expect(mockRO.records[0]?.observedNodes.size).toBe(0);
    expect(result.current.isActive).toBe(false);
    expect(result.current.smallTriggerOffset).toBe(0);

    mockRO.restore();
  });

  it('should settle when the target node reports NaN dimensions', () => {
    const mockRO = installResizeObserverMock();

    const target = createMockElement({
      width: Number.NaN,
      height: Number.NaN,
    });

    const targetRef = { current: target.element };

    const { result } = renderHook(() =>
      useSmallTriggerOverlayOffset({
        direction: 'ltr',
        isEnabled: true,
        isOpen: true,
        placement: 'top start',
        targetRef,
      })
    );

    expect(result.current.isActive).toBe(false);
    expect(result.current.smallTriggerOffset).toBe(0);
    expect(target.getBoundingClientRect).toHaveBeenCalled();

    mockRO.restore();
  });

  it('should disconnect and reset when closing', () => {
    const mockRO = installResizeObserverMock();
    const target = createMockElement({ width: 8, height: 8 });
    const targetRef = { current: target.element };

    const { rerender, result } = renderHook(
      ({ isOpen }) =>
        useSmallTriggerOverlayOffset({
          direction: 'ltr',
          isEnabled: true,
          isOpen,
          placement: 'top start',
          targetRef,
        }),
      { initialProps: { isOpen: true } }
    );

    expect(result.current.isActive).toBe(true);
    expect(result.current.smallTriggerOffset).toBe(-13);

    rerender({ isOpen: false });

    expect(result.current.isActive).toBe(false);
    expect(result.current.smallTriggerOffset).toBe(0);
    expect(mockRO.records[0]?.disconnect).toHaveBeenCalledTimes(1);

    mockRO.restore();
  });
});
