import { createRef } from 'react';
import type { RefObject } from 'react';

import type * as PrimitivesModule from '@koobiq/react-primitives';
import { act, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';

import type * as OverlayArrowStyleModule from '../../hooks/useOverlayArrowStyle';
import { IconButton } from '../IconButton';
import { Provider } from '../Provider';

import { Tooltip, tooltipPropVariant } from './index';
import s from './Tooltip.module.css';

const { useOverlayArrowStyleSpy, useOverlayPositionSpy } = vi.hoisted(() => ({
  useOverlayArrowStyleSpy: vi.fn(),
  useOverlayPositionSpy: vi.fn(),
}));

vi.mock('@koobiq/react-primitives', async (importOriginal) => {
  const actual = await importOriginal<typeof PrimitivesModule>();

  return {
    ...actual,
    useOverlayPosition: (
      ...args: Parameters<typeof actual.useOverlayPosition>
    ) => {
      useOverlayPositionSpy(...args);

      return actual.useOverlayPosition(...args);
    },
  };
});

vi.mock('../../hooks/useOverlayArrowStyle', async (importOriginal) => {
  const actual = await importOriginal<typeof OverlayArrowStyleModule>();

  return {
    ...actual,
    useOverlayArrowStyle: (
      ...args: Parameters<typeof actual.useOverlayArrowStyle>
    ) => {
      useOverlayArrowStyleSpy(...args);

      return actual.useOverlayArrowStyle(...args);
    },
  };
});

type BorderBoxObserverRecord = {
  callback: ResizeObserverCallback;
  disconnect: Mock<() => void>;
  observe: Mock<(target: Element, options?: ResizeObserverOptions) => void>;
  observedNodes: Set<Element>;
  unobserve: Mock<(target: Element) => void>;
};

const installResizeObserverSpy = () => {
  const records: BorderBoxObserverRecord[] = [];
  const OriginalResizeObserver = globalThis.ResizeObserver;

  class MockResizeObserver implements ResizeObserver {
    record: BorderBoxObserverRecord;

    constructor(callback: ResizeObserverCallback) {
      const observedNodes = new Set<Element>();

      this.record = {
        callback,
        observedNodes,
        observe: vi.fn((target: Element, options?: ResizeObserverOptions) => {
          if (options?.box === 'border-box') {
            observedNodes.add(target);
          }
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

  const getBorderBoxObservedNodes = () => {
    const nodes = new Set<Element>();

    for (const record of records) {
      for (const node of record.observedNodes) {
        nodes.add(node);
      }
    }

    return nodes;
  };

  return {
    records,
    getBorderBoxObservedNodes,
    triggerBorderBoxResize: () => {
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

const createDOMRect = (width: number, height: number): DOMRect =>
  ({
    bottom: height,
    height,
    left: 0,
    right: width,
    top: 0,
    width,
    x: 0,
    y: 0,
  }) as DOMRect;

describe('Tooltip', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const onOpenChange = vi.fn();

  const baseProps = { 'data-testid': 'root', onOpenChange };

  const getRoot = () => screen.getByTestId('root');

  const getLastOverlayPositionOptions = () => {
    const calls = useOverlayPositionSpy.mock.calls;

    return calls[calls.length - 1]?.[0];
  };

  const user = userEvent.setup({ delay: 0 });

  it('should forward a ref', () => {
    const ref = createRef<HTMLDivElement>();

    render(<Tooltip {...baseProps} ref={ref} isOpen />);

    expect(ref.current).toBe(getRoot());
  });

  it('should merge a custom class name with the default ones', () => {
    const className = 'foo';

    render(<Tooltip {...baseProps} className={className} isOpen />);

    const root = getRoot();
    expect(root?.className).toContain(className);
    expect(root?.className).toContain(s.base);
  });

  it('should keep trigger behavior props out of the DOM', () => {
    render(
      <Tooltip
        {...baseProps}
        isOpen
        trigger="focus"
        shouldCloseOnPress={false}
      />
    );

    const root = getRoot();

    expect(root).not.toHaveAttribute('shouldcloseonpress');
    expect(root).not.toHaveAttribute('trigger');
  });

  it('should set a custom style', () => {
    const style = { padding: 20 };

    render(<Tooltip {...baseProps} style={style} isOpen />);

    expect(getRoot()).toHaveStyle({ padding: '20px' });
  });

  describe('check the variant prop', () => {
    it.each(tooltipPropVariant)(
      'should apply the size as a "%s"',
      (variant) => {
        render(<Tooltip {...baseProps} variant={variant} isOpen />);

        expect(getRoot()).toHaveAttribute('data-variant', variant);
      }
    );
  });

  it('check the hideArrow prop', () => {
    const { rerender } = render(<Tooltip {...baseProps} isOpen />);

    expect(getRoot()).not.toHaveAttribute('data-arrow');

    rerender(<Tooltip {...baseProps} hideArrow={false} isOpen />);

    expect(getRoot()).toHaveAttribute('data-arrow', 'true');
  });

  it('should align the arrow for a compound placement', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.dataset.testid === 'root') {
          return {
            bottom: 64,
            height: 64,
            left: 0,
            right: 200,
            top: 0,
            width: 200,
            x: 0,
            y: 0,
          } as DOMRect;
        }

        if (this.tagName === 'BUTTON') {
          return {
            bottom: 32,
            height: 32,
            left: 0,
            right: 100,
            top: 0,
            width: 100,
            x: 0,
            y: 0,
          } as DOMRect;
        }

        return {
          bottom: 0,
          height: 0,
          left: 0,
          right: 0,
          top: 0,
          width: 0,
          x: 0,
          y: 0,
        } as DOMRect;
      }
    );

    const { rerender } = render(
      <Tooltip
        {...baseProps}
        isOpen
        hideArrow={false}
        placement="top start"
        control={(props) => <button {...props} />}
      />
    );

    await waitFor(() => {
      expect(getRoot().querySelector('[role="presentation"]')).toHaveStyle({
        left: '16px',
      });
    });

    rerender(
      <Tooltip
        {...baseProps}
        isOpen
        hideArrow={false}
        placement="top start"
        arrowBoundaryOffset={24}
        control={(props) => <button {...props} />}
      />
    );

    await waitFor(() => {
      expect(getRoot().querySelector('[role="presentation"]')).toHaveStyle({
        left: '24px',
      });
    });
  });

  it('should apply the focus trap', async () => {
    render(
      <>
        <button />
        <Tooltip defaultOpen>
          <input data-testid="input" />
        </Tooltip>
      </>
    );

    await user.tab();
    await user.tab();

    expect(screen.getByTestId('input')).toHaveFocus();
  });

  describe('control', () => {
    it('should isOpen the component when the control is focused', async () => {
      const onOpenChange = vi.fn((value) => value);

      render(
        <Tooltip
          {...baseProps}
          trigger="focus"
          onOpenChange={onOpenChange}
          control={(props) => <button data-testid="control" {...props} />}
        >
          foo
        </Tooltip>
      );

      act(() => {
        screen.getByTestId('control').focus();
      });

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(screen.getByText('foo')).toBeVisible();
      expect(onOpenChange).toBeCalledWith(true);
    });

    it('should display tooltip on focus when Koobiq Button is used as control', async () => {
      const onOpenChange = vi.fn((value) => value);

      render(
        <Tooltip
          {...baseProps}
          trigger="focus"
          onOpenChange={onOpenChange}
          control={(props) => (
            <IconButton data-testid="control" {...props}></IconButton>
          )}
        >
          foo
        </Tooltip>
      );

      await user.tab();

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(screen.getByText('foo')).toBeVisible();
      expect(onOpenChange).toBeCalledWith(true);
    });
  });

  describe('content', () => {
    it('should display the content as the string', () => {
      render(
        <Tooltip {...baseProps} defaultOpen>
          foo
        </Tooltip>
      );

      expect(screen.getByText('foo')).toBeInTheDocument();
    });
  });

  describe('offset', () => {
    it('should default offset to 4 when the arrow is hidden', () => {
      render(<Tooltip {...baseProps} isOpen />);

      expect(getLastOverlayPositionOptions().offset).toBe(4);
    });

    it('should preserve offset={0} when the arrow is hidden', () => {
      render(<Tooltip {...baseProps} isOpen offset={0} />);

      expect(getLastOverlayPositionOptions().offset).toBe(0);
    });

    it('should fall back to 4 when offset is NaN and the arrow is hidden', () => {
      render(<Tooltip {...baseProps} isOpen offset={Number.NaN} />);

      expect(getLastOverlayPositionOptions().offset).toBe(4);
    });

    it('should pass custom offset values when the arrow is hidden', () => {
      const { rerender } = render(<Tooltip {...baseProps} isOpen offset={8} />);

      expect(getLastOverlayPositionOptions().offset).toBe(8);

      rerender(<Tooltip {...baseProps} isOpen offset={-4} />);

      expect(getLastOverlayPositionOptions().offset).toBe(-4);
    });

    it('should forward offset as-is when the arrow is shown', () => {
      const { rerender } = render(
        <Tooltip {...baseProps} isOpen hideArrow={false} />
      );

      expect(getLastOverlayPositionOptions().offset).toBeUndefined();

      rerender(<Tooltip {...baseProps} isOpen hideArrow={false} offset={0} />);

      expect(getLastOverlayPositionOptions().offset).toBe(0);

      rerender(<Tooltip {...baseProps} isOpen hideArrow={false} offset={12} />);

      expect(getLastOverlayPositionOptions().offset).toBe(12);
    });
  });

  describe('small trigger arrow alignment', () => {
    const getLastArrowStyleOptions = () => {
      const calls = useOverlayArrowStyleSpy.mock.calls;

      return calls[calls.length - 1]?.[0];
    };

    it('should apply small-trigger offset and shared 17px arrow boundary offset for control without anchorRef', () => {
      const observerSpy = installResizeObserverSpy();

      vi.spyOn(
        HTMLElement.prototype,
        'getBoundingClientRect'
      ).mockImplementation(function (this: HTMLElement) {
        if (this.dataset.testid === 'control') {
          return createDOMRect(8, 32);
        }

        return createDOMRect(200, 64);
      });

      render(
        <Tooltip
          {...baseProps}
          isOpen
          hideArrow={false}
          placement="top start"
          control={(props) => <button data-testid="control" {...props} />}
        >
          Tooltip
        </Tooltip>
      );

      expect(getLastOverlayPositionOptions()).toMatchObject({
        crossOffset: -13,
        arrowBoundaryOffset: 17,
      });

      expect(getLastArrowStyleOptions()).toMatchObject({
        arrowBoundaryOffset: 17,
      });

      expect(getRoot().className).toContain(s.smallTrigger);

      expect(
        observerSpy
          .getBorderBoxObservedNodes()
          .has(screen.getByTestId('control'))
      ).toBe(true);

      observerSpy.restore();
    });

    it('should apply small-trigger offset for external anchorRef on the vertical axis and in RTL', () => {
      const anchorRef = createRef<HTMLSpanElement>();

      vi.spyOn(
        HTMLElement.prototype,
        'getBoundingClientRect'
      ).mockImplementation(function (this: HTMLElement) {
        if (this.dataset.testid === 'anchor') {
          return createDOMRect(8, 8);
        }

        return createDOMRect(200, 64);
      });

      const { rerender } = render(
        <Provider locale="en-US">
          <span data-testid="anchor" ref={anchorRef} />
          <Tooltip
            {...baseProps}
            isOpen
            hideArrow={false}
            placement="start bottom"
            anchorRef={anchorRef}
          >
            Tooltip
          </Tooltip>
        </Provider>
      );

      expect(getLastOverlayPositionOptions()).toMatchObject({
        crossOffset: 13,
        arrowBoundaryOffset: 17,
      });

      expect(getLastArrowStyleOptions()).toMatchObject({
        arrowBoundaryOffset: 17,
      });

      rerender(
        <Provider locale="ar-AE">
          <span data-testid="anchor" ref={anchorRef} />
          <Tooltip
            {...baseProps}
            isOpen
            hideArrow={false}
            placement="top start"
            anchorRef={anchorRef}
          >
            Tooltip
          </Tooltip>
        </Provider>
      );

      expect(getLastOverlayPositionOptions()).toMatchObject({
        crossOffset: 13,
        arrowBoundaryOffset: 17,
      });

      expect(getLastArrowStyleOptions()).toMatchObject({
        arrowBoundaryOffset: 17,
      });
    });

    it('should add explicit crossOffset and preserve explicit arrowBoundaryOffset (including 0 and 16)', () => {
      vi.spyOn(
        HTMLElement.prototype,
        'getBoundingClientRect'
      ).mockImplementation(function (this: HTMLElement) {
        if (this.dataset.testid === 'control') {
          return createDOMRect(8, 32);
        }

        return createDOMRect(200, 64);
      });

      const { rerender } = render(
        <Tooltip
          {...baseProps}
          isOpen
          hideArrow={false}
          placement="top start"
          crossOffset={5}
          control={(props) => <button data-testid="control" {...props} />}
        >
          Tooltip
        </Tooltip>
      );

      expect(getLastOverlayPositionOptions()).toMatchObject({
        crossOffset: -8,
        arrowBoundaryOffset: 17,
      });

      expect(getLastArrowStyleOptions()).toMatchObject({
        arrowBoundaryOffset: 17,
      });

      rerender(
        <Tooltip
          {...baseProps}
          isOpen
          hideArrow={false}
          placement="top start"
          arrowBoundaryOffset={0}
          control={(props) => <button data-testid="control" {...props} />}
        >
          Tooltip
        </Tooltip>
      );

      expect(getLastOverlayPositionOptions()).toMatchObject({
        crossOffset: -13,
        arrowBoundaryOffset: 0,
      });

      expect(getLastArrowStyleOptions()).toMatchObject({
        arrowBoundaryOffset: 0,
      });

      rerender(
        <Tooltip
          {...baseProps}
          isOpen
          hideArrow={false}
          placement="top start"
          arrowBoundaryOffset={16}
          control={(props) => <button data-testid="control" {...props} />}
        >
          Tooltip
        </Tooltip>
      );

      expect(getLastOverlayPositionOptions()).toMatchObject({
        crossOffset: -13,
        arrowBoundaryOffset: 16,
      });

      expect(getLastArrowStyleOptions()).toMatchObject({
        arrowBoundaryOffset: 16,
      });
    });

    it('should preserve previous options unchanged outside the new branch', () => {
      const observerSpy = installResizeObserverSpy();

      vi.spyOn(
        HTMLElement.prototype,
        'getBoundingClientRect'
      ).mockImplementation(function (this: HTMLElement) {
        if (this.dataset.testid === 'control') {
          return createDOMRect(8, 8);
        }

        return createDOMRect(200, 64);
      });

      const { rerender } = render(
        <Tooltip
          {...baseProps}
          isOpen
          hideArrow={false}
          placement="top"
          control={(props) => <button data-testid="control" {...props} />}
        >
          Tooltip
        </Tooltip>
      );

      expect(getLastOverlayPositionOptions().crossOffset).toBeUndefined();
      expect(getLastOverlayPositionOptions().arrowBoundaryOffset).toBe(16);
      expect(getLastArrowStyleOptions().arrowBoundaryOffset).toBe(16);
      expect(getRoot().className).not.toContain(s.smallTrigger);
      expect(observerSpy.getBorderBoxObservedNodes().size).toBe(0);

      rerender(
        <Tooltip
          {...baseProps}
          isOpen
          hideArrow
          placement="top start"
          control={(props) => <button data-testid="control" {...props} />}
        >
          Tooltip
        </Tooltip>
      );

      expect(getLastOverlayPositionOptions().crossOffset).toBeUndefined();
      expect(getLastOverlayPositionOptions().arrowBoundaryOffset).toBe(16);
      expect(observerSpy.getBorderBoxObservedNodes().size).toBe(0);

      const emptyRef = createRef<HTMLDivElement>();

      rerender(
        <Tooltip
          {...baseProps}
          isOpen
          hideArrow={false}
          placement="top start"
          anchorRef={emptyRef}
        >
          Tooltip
        </Tooltip>
      );

      expect(getLastOverlayPositionOptions().crossOffset).toBeUndefined();
      expect(getLastOverlayPositionOptions().arrowBoundaryOffset).toBe(16);
      expect(observerSpy.getBorderBoxObservedNodes().size).toBe(0);

      observerSpy.restore();
    });

    it('should update without reopening when replacing anchor node on the same ref (8 -> 34 px)', () => {
      const observerSpy = installResizeObserverSpy();
      const anchorRef = createRef<HTMLElement>();

      vi.spyOn(
        HTMLElement.prototype,
        'getBoundingClientRect'
      ).mockImplementation(function (this: HTMLElement) {
        if (this.dataset.size === 'small') {
          return createDOMRect(8, 32);
        }

        if (this.dataset.size === 'large') {
          return createDOMRect(34, 32);
        }

        return createDOMRect(200, 64);
      });

      const { rerender } = render(
        <>
          <span
            key="small"
            data-testid="anchor-small"
            data-size="small"
            ref={anchorRef as RefObject<HTMLSpanElement>}
          />
          <Tooltip
            {...baseProps}
            isOpen
            hideArrow={false}
            placement="top start"
            anchorRef={anchorRef}
          >
            Tooltip
          </Tooltip>
        </>
      );

      const smallNode = screen.getByTestId('anchor-small');

      expect(getLastOverlayPositionOptions()).toMatchObject({
        crossOffset: -13,
        arrowBoundaryOffset: 17,
      });

      expect(observerSpy.getBorderBoxObservedNodes().has(smallNode)).toBe(true);

      rerender(
        <>
          <div
            key="large"
            data-testid="anchor-large"
            data-size="large"
            ref={anchorRef as RefObject<HTMLDivElement>}
          />
          <Tooltip
            {...baseProps}
            isOpen
            hideArrow={false}
            placement="top start"
            anchorRef={anchorRef}
          >
            Tooltip
          </Tooltip>
        </>
      );

      const largeNode = screen.getByTestId('anchor-large');

      expect(getLastOverlayPositionOptions().crossOffset).toBeUndefined();
      expect(getLastOverlayPositionOptions().arrowBoundaryOffset).toBe(16);
      expect(getLastArrowStyleOptions().arrowBoundaryOffset).toBe(16);

      expect(observerSpy.getBorderBoxObservedNodes().has(smallNode)).toBe(
        false
      );

      expect(observerSpy.getBorderBoxObservedNodes().has(largeNode)).toBe(true);

      observerSpy.restore();
    });

    it('should update without reopening when the same control node resizes (34 -> 8 -> 34 px)', () => {
      const observerSpy = installResizeObserverSpy();
      let controlWidth = 34;

      vi.spyOn(
        HTMLElement.prototype,
        'getBoundingClientRect'
      ).mockImplementation(function (this: HTMLElement) {
        if (this.dataset.testid === 'control') {
          return createDOMRect(controlWidth, 32);
        }

        return createDOMRect(200, 64);
      });

      render(
        <Tooltip
          {...baseProps}
          isOpen
          hideArrow={false}
          placement="top start"
          control={(props) => <button data-testid="control" {...props} />}
        >
          Tooltip
        </Tooltip>
      );

      expect(getLastOverlayPositionOptions().crossOffset).toBeUndefined();
      expect(getLastOverlayPositionOptions().arrowBoundaryOffset).toBe(16);

      expect(
        observerSpy
          .getBorderBoxObservedNodes()
          .has(screen.getByTestId('control'))
      ).toBe(true);

      controlWidth = 8;

      act(() => {
        observerSpy.triggerBorderBoxResize();
      });

      expect(getLastOverlayPositionOptions()).toMatchObject({
        crossOffset: -13,
        arrowBoundaryOffset: 17,
      });

      expect(getLastArrowStyleOptions()).toMatchObject({
        arrowBoundaryOffset: 17,
      });

      controlWidth = 34;

      act(() => {
        observerSpy.triggerBorderBoxResize();
      });

      expect(getLastOverlayPositionOptions().crossOffset).toBeUndefined();
      expect(getLastOverlayPositionOptions().arrowBoundaryOffset).toBe(16);
      expect(getLastArrowStyleOptions().arrowBoundaryOffset).toBe(16);

      observerSpy.restore();
    });

    it('should keep offset and observer until exit animation finishes', () => {
      vi.useFakeTimers();
      const observerSpy = installResizeObserverSpy();

      vi.spyOn(
        HTMLElement.prototype,
        'getBoundingClientRect'
      ).mockImplementation(function (this: HTMLElement) {
        if (this.dataset.testid === 'control') {
          return createDOMRect(8, 32);
        }

        return createDOMRect(200, 64);
      });

      const { rerender } = render(
        <Tooltip
          {...baseProps}
          isOpen
          hideArrow={false}
          placement="top start"
          control={(props) => <button data-testid="control" {...props} />}
        >
          Tooltip
        </Tooltip>
      );

      expect(getLastOverlayPositionOptions()).toMatchObject({
        crossOffset: -13,
        arrowBoundaryOffset: 17,
      });

      rerender(
        <Tooltip
          {...baseProps}
          isOpen={false}
          hideArrow={false}
          placement="top start"
          control={(props) => <button data-testid="control" {...props} />}
        >
          Tooltip
        </Tooltip>
      );

      expect(getRoot()).toHaveAttribute('data-transition', 'exiting');

      expect(getLastOverlayPositionOptions()).toMatchObject({
        crossOffset: -13,
        arrowBoundaryOffset: 17,
      });

      expect(observerSpy.getBorderBoxObservedNodes().size).toBe(1);

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(observerSpy.getBorderBoxObservedNodes().size).toBe(0);

      observerSpy.restore();
    });
  });
});
