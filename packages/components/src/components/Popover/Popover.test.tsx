import { createRef } from 'react';
import type { RefObject } from 'react';

import type * as PrimitivesModule from '@koobiq/react-primitives';
import { act, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';

import type * as OverlayArrowStyleModule from '../../hooks/useOverlayArrowStyle';
import { Button } from '../Button';
import { Provider } from '../Provider';

import { Popover, popoverPropSize } from './index';
import { PopoverInner } from './PopoverInner';

const { useOverlayArrowStyleSpy, usePopoverSpy } = vi.hoisted(() => ({
  useOverlayArrowStyleSpy: vi.fn(),
  usePopoverSpy: vi.fn(),
}));

vi.mock('@koobiq/react-primitives', async (importOriginal) => {
  const actual = await importOriginal<typeof PrimitivesModule>();

  return {
    ...actual,
    usePopover: (...args: Parameters<typeof actual.usePopover>) => {
      usePopoverSpy(...args);

      return actual.usePopover(...args);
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

describe('Popover', () => {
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

  it('should forward a ref', () => {
    const ref = createRef<HTMLDivElement>();

    render(<Popover {...baseProps} ref={ref} isOpen />);

    expect(ref.current).toBe(getRoot());
  });

  it('should merge a custom class name with the default ones', () => {
    const className = 'foo';

    render(<Popover {...baseProps} className={className} isOpen />);

    const root = getRoot();
    expect(root?.className).toContain(className);
  });

  it('should set custom style', () => {
    const style = { padding: 20 };

    render(<Popover {...baseProps} style={style} isOpen />);

    const root = getRoot();

    expect(root).toHaveStyle({ padding: '20px' });
  });

  it('should not inline the react-aria z-index, so the CSS layer applies', () => {
    render(<Popover {...baseProps} isOpen />);

    expect(getRoot().style.zIndex).toBe('');
  });

  it('should let a custom z-index override the layer', () => {
    render(<Popover {...baseProps} style={{ zIndex: 5 }} isOpen />);

    expect(getRoot()).toHaveStyle({ zIndex: '5' });
  });

  describe('check the size prop', () => {
    it.each(popoverPropSize)('should apply the size as a "%s"', (size) => {
      render(<Popover {...baseProps} size={size} isOpen />);

      expect(getRoot()).toHaveAttribute('data-size', size);
    });
  });

  it('check the hideArrow prop', () => {
    const { rerender } = render(<Popover {...baseProps} isOpen />);

    expect(getRoot()).toHaveAttribute('data-arrow', 'true');

    rerender(<Popover {...baseProps} hideArrow isOpen />);

    expect(getRoot()).not.toHaveAttribute('data-arrow');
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
      <Popover
        {...baseProps}
        isOpen
        placement="top start"
        control={(props) => <Button {...props} />}
      />
    );

    await waitFor(() => {
      expect(getRoot().querySelector('[role="presentation"]')).toHaveStyle({
        left: '20px',
      });
    });

    rerender(
      <Popover
        {...baseProps}
        isOpen
        placement="top start"
        arrowBoundaryOffset={24}
        control={(props) => <Button {...props} />}
      />
    );

    await waitFor(() => {
      expect(getRoot().querySelector('[role="presentation"]')).toHaveStyle({
        left: '24px',
      });
    });
  });

  it('should keep arrow slot styles as the highest priority', async () => {
    render(
      <Popover
        {...baseProps}
        isOpen
        placement="top start"
        slotProps={{ arrow: { style: { left: 32 } } }}
        control={(props) => <Button {...props} />}
      />
    );

    await waitFor(() => {
      expect(getRoot().querySelector('[role="presentation"]')).toHaveStyle({
        left: '32px',
      });
    });
  });

  it('should apply the focus trap', async () => {
    render(
      <>
        <button />
        <Popover defaultOpen>
          <input data-testid="input" />
        </Popover>
      </>
    );

    await userEvent.tab();
    await userEvent.tab();

    expect(screen.getByTestId('input')).toHaveFocus();
  });

  it('should call the {onOpenChange} callback when the click outside is completed', async () => {
    const { rerender } = render(<Popover {...baseProps} isOpen={false} />);

    await userEvent.click(document.body);

    rerender(
      <>
        <button data-testid="button" />
        <Popover {...baseProps} isOpen />
      </>
    );

    await userEvent.click(screen.getByTestId('button'));

    expect(onOpenChange).toHaveBeenCalledTimes(1);
  });

  describe('control', () => {
    it('should open the component when the control is clicked', async () => {
      const onOpenChange = vi.fn((value) => value);

      render(
        <Popover
          {...baseProps}
          onOpenChange={onOpenChange}
          control={(props) => <Button data-testid="control" {...props} />}
        />
      );

      await userEvent.click(screen.getByTestId('control'));

      expect(onOpenChange).toHaveBeenCalledTimes(1);

      expect(onOpenChange.mock.results[0]?.value).toStrictEqual(true);
    });

    it('marks the control with aria-expanded while open', async () => {
      render(
        <Popover
          {...baseProps}
          control={(props) => <Button data-testid="control" {...props} />}
        >
          content
        </Popover>
      );

      const control = screen.getByTestId('control');

      expect(control).toHaveAttribute('aria-expanded', 'false');

      await userEvent.click(control);

      await waitFor(() =>
        expect(control).toHaveAttribute('aria-expanded', 'true')
      );
    });
  });

  describe('content', () => {
    it('should display the content as the string', () => {
      render(
        <Popover {...baseProps} defaultOpen>
          foo
        </Popover>
      );

      expect(screen.getByText('foo')).toBeInTheDocument();
    });

    it('should display the content as the render function', () => {
      render(
        <Popover {...baseProps} defaultOpen>
          {() => <>foo</>}
        </Popover>
      );

      expect(screen.getByText('foo')).toBeInTheDocument();
    });

    it('should close the component when the {close} is fired', async () => {
      const onOpenChange = vi.fn((value) => value);

      render(
        <Popover {...baseProps} onOpenChange={onOpenChange} defaultOpen>
          {({ close }) => <button onClick={close} data-testid="close" />}
        </Popover>
      );

      await userEvent.click(screen.getByTestId('close'));

      expect(onOpenChange).toHaveBeenCalledTimes(1);

      expect(onOpenChange.mock.results[0]?.value).toStrictEqual(false);
    });
  });

  describe('small trigger arrow alignment', () => {
    const getLastPopoverOptions = () => {
      const calls = usePopoverSpy.mock.calls;

      return calls[calls.length - 1]?.[0];
    };

    const getLastArrowStyleOptions = () => {
      const calls = useOverlayArrowStyleSpy.mock.calls;

      return calls[calls.length - 1]?.[0];
    };

    it('should apply small-trigger offset and shared 17px arrow boundary offset for control without anchorRef without leaking internal flag', () => {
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
        <Popover
          {...baseProps}
          isOpen
          placement="top start"
          control={(props) => <Button data-testid="control" {...props} />}
        >
          Popover
        </Popover>
      );

      const popoverOptions = getLastPopoverOptions();

      expect(popoverOptions).toMatchObject({
        crossOffset: -13,
        arrowBoundaryOffset: 17,
      });

      expect(popoverOptions).not.toHaveProperty('enableSmallTriggerOffset');

      expect(getLastArrowStyleOptions()).toMatchObject({
        arrowBoundaryOffset: 17,
      });

      expect(getRoot()).not.toHaveAttribute('enablesmalltriggeroffset');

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
          <Popover
            {...baseProps}
            isOpen
            placement="end bottom"
            anchorRef={anchorRef}
          >
            Popover
          </Popover>
        </Provider>
      );

      expect(getLastPopoverOptions()).toMatchObject({
        crossOffset: 13,
        arrowBoundaryOffset: 17,
      });

      expect(getLastArrowStyleOptions()).toMatchObject({
        arrowBoundaryOffset: 17,
      });

      rerender(
        <Provider locale="ar-AE">
          <span data-testid="anchor" ref={anchorRef} />
          <Popover
            {...baseProps}
            isOpen
            placement="top start"
            anchorRef={anchorRef}
          >
            Popover
          </Popover>
        </Provider>
      );

      expect(getLastPopoverOptions()).toMatchObject({
        crossOffset: 13,
        arrowBoundaryOffset: 17,
      });

      expect(getLastArrowStyleOptions()).toMatchObject({
        arrowBoundaryOffset: 17,
      });
    });

    it('should add explicit crossOffset and preserve explicit arrowBoundaryOffset (including 0 and 20)', () => {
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
        <Popover
          {...baseProps}
          isOpen
          placement="top start"
          crossOffset={6}
          control={(props) => <Button data-testid="control" {...props} />}
        >
          Popover
        </Popover>
      );

      expect(getLastPopoverOptions()).toMatchObject({
        crossOffset: -7,
        arrowBoundaryOffset: 17,
      });

      expect(getLastArrowStyleOptions()).toMatchObject({
        arrowBoundaryOffset: 17,
      });

      rerender(
        <Popover
          {...baseProps}
          isOpen
          placement="top start"
          arrowBoundaryOffset={0}
          control={(props) => <Button data-testid="control" {...props} />}
        >
          Popover
        </Popover>
      );

      expect(getLastPopoverOptions()).toMatchObject({
        crossOffset: -13,
        arrowBoundaryOffset: 0,
      });

      expect(getLastArrowStyleOptions()).toMatchObject({
        arrowBoundaryOffset: 0,
      });

      rerender(
        <Popover
          {...baseProps}
          isOpen
          placement="top start"
          arrowBoundaryOffset={20}
          control={(props) => <Button data-testid="control" {...props} />}
        >
          Popover
        </Popover>
      );

      expect(getLastPopoverOptions()).toMatchObject({
        crossOffset: -13,
        arrowBoundaryOffset: 20,
      });

      expect(getLastArrowStyleOptions()).toMatchObject({
        arrowBoundaryOffset: 20,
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
        <Popover
          {...baseProps}
          isOpen
          placement="top"
          control={(props) => <Button data-testid="control" {...props} />}
        >
          Popover
        </Popover>
      );

      expect(getLastPopoverOptions()).toMatchObject({
        crossOffset: 0,
        arrowBoundaryOffset: 20,
      });

      expect(getLastArrowStyleOptions().arrowBoundaryOffset).toBe(20);
      expect(observerSpy.getBorderBoxObservedNodes().size).toBe(0);

      rerender(
        <Popover
          {...baseProps}
          isOpen
          hideArrow
          placement="top start"
          control={(props) => <Button data-testid="control" {...props} />}
        >
          Popover
        </Popover>
      );

      expect(getLastPopoverOptions()).toMatchObject({
        crossOffset: 0,
        arrowBoundaryOffset: 20,
      });

      expect(observerSpy.getBorderBoxObservedNodes().size).toBe(0);

      const emptyRef = createRef<HTMLDivElement>();

      rerender(
        <Popover
          {...baseProps}
          isOpen
          placement="top start"
          anchorRef={emptyRef}
        >
          Popover
        </Popover>
      );

      expect(getLastPopoverOptions()).toMatchObject({
        crossOffset: 0,
        arrowBoundaryOffset: 20,
      });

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
          <Popover
            {...baseProps}
            isOpen
            placement="top start"
            anchorRef={anchorRef}
          >
            Popover
          </Popover>
        </>
      );

      const smallNode = screen.getByTestId('anchor-small');

      expect(getLastPopoverOptions()).toMatchObject({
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
          <Popover
            {...baseProps}
            isOpen
            placement="top start"
            anchorRef={anchorRef}
          >
            Popover
          </Popover>
        </>
      );

      const largeNode = screen.getByTestId('anchor-large');

      expect(getLastPopoverOptions()).toMatchObject({
        crossOffset: 0,
        arrowBoundaryOffset: 20,
      });

      expect(getLastArrowStyleOptions()).toMatchObject({
        arrowBoundaryOffset: 20,
      });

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
        <Popover
          {...baseProps}
          isOpen
          placement="top start"
          control={(props) => <Button data-testid="control" {...props} />}
        >
          Popover
        </Popover>
      );

      expect(getLastPopoverOptions()).toMatchObject({
        crossOffset: 0,
        arrowBoundaryOffset: 20,
      });

      expect(
        observerSpy
          .getBorderBoxObservedNodes()
          .has(screen.getByTestId('control'))
      ).toBe(true);

      controlWidth = 8;

      act(() => {
        observerSpy.triggerBorderBoxResize();
      });

      expect(getLastPopoverOptions()).toMatchObject({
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

      expect(getLastPopoverOptions()).toMatchObject({
        crossOffset: 0,
        arrowBoundaryOffset: 20,
      });

      expect(getLastArrowStyleOptions()).toMatchObject({
        arrowBoundaryOffset: 20,
      });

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
        <Popover
          {...baseProps}
          isOpen
          placement="top start"
          control={(props) => <Button data-testid="control" {...props} />}
        >
          Popover
        </Popover>
      );

      expect(getLastPopoverOptions()).toMatchObject({
        crossOffset: -13,
        arrowBoundaryOffset: 17,
      });

      rerender(
        <Popover
          {...baseProps}
          isOpen={false}
          placement="top start"
          control={(props) => <Button data-testid="control" {...props} />}
        >
          Popover
        </Popover>
      );

      expect(getRoot()).toHaveAttribute('data-transition', 'exiting');

      expect(getLastPopoverOptions()).toMatchObject({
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

    it('should not enable small-trigger alignment for direct PopoverInner consumers', () => {
      const observerSpy = installResizeObserverSpy();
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

      const state = {
        close: vi.fn(),
        isOpen: true,
        open: vi.fn(),
        setOpen: vi.fn(),
        toggle: vi.fn(),
      };

      render(
        <>
          <span data-testid="anchor" ref={anchorRef} />
          <PopoverInner
            data-testid="root"
            state={state}
            placement="top start"
            anchorRef={anchorRef}
          >
            Direct PopoverInner
          </PopoverInner>
        </>
      );

      expect(getLastPopoverOptions()).toMatchObject({
        crossOffset: 0,
        arrowBoundaryOffset: 20,
      });

      expect(getLastArrowStyleOptions()).toMatchObject({
        arrowBoundaryOffset: 20,
      });

      expect(observerSpy.getBorderBoxObservedNodes().size).toBe(0);

      observerSpy.restore();
    });
  });
});
