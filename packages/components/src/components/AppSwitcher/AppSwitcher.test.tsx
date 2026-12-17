import { createRef, useLayoutEffect, useRef, useState } from 'react';

import { IconChevronRightS16 } from '@koobiq/react-icons';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { utilClasses } from '../../styles/utility';
import { Button } from '../Button';
import { IconButton } from '../IconButton';
import { Provider } from '../Provider';

import { AppSwitcher } from './AppSwitcher';
import contentStyles from './AppSwitcherContent.module.css';
import { AppSwitcherRow } from './AppSwitcherRow';
import {
  parseAppSwitcherPlacement,
  readAppSwitcherPlacement,
} from './placement';
import type {
  AppSwitcherApp,
  AppSwitcherBaseProps,
  AppSwitcherControlProps,
  AppSwitcherPlacementInfo,
  AppSwitcherSite,
} from './types';

const sites: readonly AppSwitcherSite[] = [
  {
    id: 'site-1',
    name: 'Site 1',
    apps: [{ id: 'app-1', name: 'App 1' }],
  },
];

const mockRect = (rect: Partial<DOMRect>): DOMRect =>
  ({
    bottom: 0,
    height: 0,
    left: 0,
    right: 0,
    top: 0,
    width: 0,
    x: 0,
    y: 0,
    ...rect,
  }) as DOMRect;

const stubPanelRects = (triggerRect: Partial<DOMRect> = {}) => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      if (this.tagName === 'BUTTON' || this.dataset.trigger === 'true') {
        return mockRect({
          bottom: 32,
          height: 32,
          left: 100,
          right: 200,
          top: 0,
          width: 100,
          ...triggerRect,
        });
      }

      if (this.dataset.slot === 'app-switcher') {
        return mockRect({
          bottom: 240,
          height: 200,
          left: 100,
          right: 420,
          top: 40,
          width: 320,
        });
      }

      return mockRect({});
    }
  );
};

const renderButton = (props: AppSwitcherControlProps) => (
  <Button
    ref={props.ref}
    onClick={props.onClick}
    onKeyDown={props.onKeyDown}
    data-open={props['data-open']}
    data-disabled={props['data-disabled']}
  >
    Apps
  </Button>
);

const ControlledSwitcher = (
  props: Omit<AppSwitcherBaseProps, 'control'> & {
    control?: AppSwitcherBaseProps['control'];
  }
) => {
  const [isOpen, setIsOpen] = useState(props.defaultOpen ?? false);

  return (
    <AppSwitcher
      {...props}
      isOpen={isOpen}
      onOpenChange={(next) => {
        setIsOpen(next);
        props.onOpenChange?.(next);
      }}
      control={(controlProps, state) => (
        <button type="button" {...controlProps}>
          Switcher {state.isOpen ? 'open' : 'closed'}
        </button>
      )}
    />
  );
};

describe('AppSwitcher', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('should forward a ref to the root panel and set styling props', async () => {
    const ref = createRef<HTMLDivElement>();

    render(
      <AppSwitcher
        ref={ref}
        defaultOpen
        sites={sites}
        className="custom-panel"
        style={{ zIndex: 7 }}
        data-testid="panel"
        control={renderButton}
      />
    );

    const panel = await screen.findByTestId('panel');

    expect(ref.current).toBe(panel);
    expect(panel).toHaveAttribute('data-slot', 'app-switcher');
    expect(panel).toHaveClass(utilClasses.nativeScrollbar);
    expect(panel).toHaveAttribute('tabindex', '-1');
    expect(panel.className).toContain('custom-panel');
    expect(panel).toHaveStyle({ zIndex: '7' });
  });

  it('should open a native button trigger on click, Enter and Space with expanded state and without extra ARIA attributes', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    render(
      <AppSwitcher
        sites={sites}
        onOpenChange={onOpenChange}
        control={(props, state) => (
          <button type="button" aria-label="Applications" {...props}>
            {state.isOpen ? 'Open' : 'Closed'}
          </button>
        )}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Applications' });

    expect(trigger).not.toHaveAttribute('aria-haspopup');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).not.toHaveAttribute('aria-controls');
    expect(trigger).not.toHaveAttribute('aria-disabled');
    expect(trigger).not.toHaveAttribute('data-open');

    await user.click(trigger);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(trigger).toHaveAttribute('data-open', 'true');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('button', { name: 'Applications' })).toBe(trigger);

    await user.click(trigger);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await waitFor(() => {
      expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
    });

    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'Enter' });
    expect(onOpenChange).toHaveBeenCalledTimes(2);

    await user.keyboard('{Enter}');
    expect(onOpenChange).toHaveBeenLastCalledWith(true);

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(onOpenChange).toHaveBeenLastCalledWith(false);
    });

    await waitFor(() => {
      expect(trigger).toHaveFocus();
    });

    await user.keyboard(' ');
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
  });

  it('marks native button and IconButton triggers disabled for assistive technology', async () => {
    const user = userEvent.setup();

    const { rerender } = render(
      <AppSwitcher
        isDisabled
        sites={sites}
        control={(props) => (
          <button type="button" {...props}>
            Native apps
          </button>
        )}
      />
    );

    const nativeTrigger = screen.getByRole('button', { name: 'Native apps' });

    expect(nativeTrigger).toHaveAttribute('aria-disabled', 'true');
    expect(nativeTrigger).toHaveAttribute('data-disabled', 'true');

    await user.click(nativeTrigger);

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    rerender(
      <Provider locale="en-US">
        <AppSwitcher
          isDisabled
          sites={sites}
          control={(props) => (
            <IconButton {...props} aria-label="Icon apps">
              <IconChevronRightS16 />
            </IconButton>
          )}
        />
      </Provider>
    );

    const iconTrigger = screen.getByRole('button', { name: 'Icon apps' });

    expect(iconTrigger).toHaveAttribute('aria-disabled', 'true');
    expect(iconTrigger).toHaveAttribute('data-disabled', 'true');
  });

  it('should open a non-button trigger on Enter or Space on the next task', async () => {
    const onOpenChange = vi.fn();

    const { rerender } = render(
      <AppSwitcher
        sites={sites}
        onOpenChange={onOpenChange}
        control={(props, state) => (
          <div role="button" tabIndex={0} data-trigger="true" {...props}>
            {state.isOpen ? 'Open' : 'Closed'}
          </div>
        )}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Closed' });

    fireEvent.keyDown(trigger, { key: 'Enter' });
    expect(onOpenChange).not.toHaveBeenCalled();

    expect(
      screen.queryByRole('button', { name: 'Open' })
    ).not.toBeInTheDocument();

    await waitFor(() => {
      expect(onOpenChange).toHaveBeenCalledTimes(1);
    });

    expect(onOpenChange).toHaveBeenCalledWith(true);

    rerender(
      <AppSwitcher
        isDisabled
        sites={sites}
        onOpenChange={onOpenChange}
        control={(props, state) => (
          <div role="button" tabIndex={0} data-trigger="true" {...props}>
            {state.isOpen ? 'Open' : 'Closed'}
          </div>
        )}
      />
    );

    onOpenChange.mockClear();

    fireEvent.keyDown(screen.getByRole('button', { name: 'Closed' }), {
      key: ' ',
    });

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('should cancel a scheduled non-button open when disabled or unmounted', async () => {
    vi.useFakeTimers();

    const onOpenChange = vi.fn();

    const renderNonButton = (isDisabled: boolean) => (
      <AppSwitcher
        isDisabled={isDisabled}
        sites={sites}
        onOpenChange={onOpenChange}
        control={(props) => (
          <div role="button" tabIndex={0} data-trigger="true" {...props}>
            Apps
          </div>
        )}
      />
    );

    const { rerender, unmount } = render(renderNonButton(false));
    const trigger = screen.getByRole('button', { name: 'Apps' });

    fireEvent.keyDown(trigger, { key: 'Enter' });
    expect(onOpenChange).not.toHaveBeenCalled();

    rerender(renderNonButton(true));

    act(() => {
      vi.advanceTimersByTime(10);
    });

    expect(onOpenChange).not.toHaveBeenCalled();

    rerender(renderNonButton(false));
    fireEvent.keyDown(trigger, { key: ' ' });
    unmount();

    act(() => {
      vi.advanceTimersByTime(10);
    });

    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('should close on Escape, notify once, and restore focus to the trigger', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    render(
      <ControlledSwitcher
        sites={sites}
        data-testid="panel"
        onOpenChange={onOpenChange}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Switcher closed' });

    await user.click(trigger);
    const panel = await screen.findByTestId('panel');

    expect(panel).toHaveAttribute('data-slot', 'app-switcher');

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: 'Switcher open' })
      ).not.toBeInTheDocument();
    });

    expect(onOpenChange).toHaveBeenCalledTimes(2);
    expect(onOpenChange).toHaveBeenNthCalledWith(1, true);
    expect(onOpenChange).toHaveBeenNthCalledWith(2, false);

    await waitFor(() => {
      expect(trigger).toHaveFocus();
    });
  });

  it('should close on a single click of an open trigger without reopening', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    render(
      <ControlledSwitcher
        sites={sites}
        defaultOpen
        onOpenChange={onOpenChange}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Switcher open' });

    await user.click(trigger);

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Switcher closed' })
      ).not.toHaveAttribute('data-open');
    });

    expect(
      screen.queryByRole('button', { name: 'Switcher open' })
    ).not.toBeInTheDocument();
  });

  it('should toggle across three consecutive clicks', async () => {
    const user = userEvent.setup();

    render(
      <AppSwitcher sites={sites} data-testid="panel" control={renderButton} />
    );

    const trigger = screen.getByRole('button', { name: 'Apps' });

    await user.click(trigger);
    expect(await screen.findByTestId('panel')).toBeInTheDocument();

    await user.click(trigger);

    await waitFor(() => {
      expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
    });

    await user.click(trigger);
    expect(await screen.findByTestId('panel')).toBeInTheDocument();
  });

  it('should not render a backdrop or add attributes to the caller trigger', async () => {
    const { container } = render(
      <AppSwitcher
        defaultOpen
        sites={sites}
        data-testid="panel"
        control={renderButton}
      />
    );

    const panel = await screen.findByTestId('panel');

    expect(container.querySelector('[class*="underlay"]')).toBeNull();
    expect(document.querySelector('[class*="underlay"]')).toBeNull();
    expect(panel.parentElement?.children).toHaveLength(1);
  });

  it('should not emit synthetic open requests when isOpen prop flips', async () => {
    const onOpenChange = vi.fn();

    const control = (
      props: Parameters<Parameters<typeof AppSwitcher>[0]['control']>[0]
    ) => (
      <button type="button" {...props}>
        Apps
      </button>
    );

    const { rerender } = render(
      <AppSwitcher
        isOpen={false}
        onOpenChange={onOpenChange}
        data-testid="panel"
        control={control}
      />
    );

    rerender(
      <AppSwitcher
        isOpen
        onOpenChange={onOpenChange}
        data-testid="panel"
        control={control}
      />
    );

    expect(await screen.findByTestId('panel')).toBeInTheDocument();

    rerender(
      <AppSwitcher
        isOpen={false}
        onOpenChange={onOpenChange}
        data-testid="panel"
        control={control}
      />
    );

    await waitFor(() => {
      expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
    });

    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('should request close once for a stubborn controlled parent when disabled', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    const renderSwitcher = (isDisabled: boolean) => (
      <AppSwitcher
        isOpen
        isDisabled={isDisabled}
        sites={sites}
        onOpenChange={onOpenChange}
        data-testid="panel"
        control={(props, state) => (
          <button type="button" {...props}>
            {state.isOpen ? 'Open' : 'Closed'}
          </button>
        )}
      />
    );

    const { rerender } = render(renderSwitcher(false));

    expect(await screen.findByTestId('panel')).toBeInTheDocument();

    rerender(renderSwitcher(true));

    await waitFor(() => {
      expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
    });

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);

    rerender(renderSwitcher(false));
    rerender(renderSwitcher(true));
    rerender(renderSwitcher(false));

    expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
    expect(onOpenChange).toHaveBeenCalledTimes(1);

    rerender(
      <AppSwitcher
        isOpen={false}
        sites={sites}
        onOpenChange={onOpenChange}
        data-testid="panel"
        control={(props) => (
          <button type="button" {...props}>
            Closed
          </button>
        )}
      />
    );

    rerender(renderSwitcher(false));

    expect(await screen.findByTestId('panel')).toBeInTheDocument();
    expect(onOpenChange).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(onOpenChange).toHaveBeenCalledTimes(2);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('should not auto-open a defaultOpen switcher when re-enabled', async () => {
    const onOpenChange = vi.fn();

    const control = (
      props: Parameters<Parameters<typeof AppSwitcher>[0]['control']>[0]
    ) => (
      <button type="button" {...props}>
        Apps
      </button>
    );

    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        isDisabled
        sites={sites}
        onOpenChange={onOpenChange}
        control={control}
      />
    );

    rerender(
      <AppSwitcher
        defaultOpen
        sites={sites}
        onOpenChange={onOpenChange}
        control={control}
      />
    );

    expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('should dismiss on document scroll and registered external scroll only', async () => {
    const onOpenChange = vi.fn();
    const externalRef = createRef<HTMLDivElement>();
    const unregisteredRef = createRef<HTMLDivElement>();

    render(
      <>
        <div ref={externalRef} data-testid="external">
          External
        </div>
        <div ref={unregisteredRef} data-testid="unregistered">
          Unregistered
        </div>
        <AppSwitcher
          defaultOpen
          sites={sites}
          scrollContainerRefs={[externalRef]}
          onOpenChange={onOpenChange}
          data-testid="panel"
          control={renderButton}
        />
      </>
    );

    const panel = await screen.findByTestId('panel');

    fireEvent.scroll(panel);
    fireEvent.scroll(unregisteredRef.current!);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('panel')).toBeInTheDocument();

    fireEvent.scroll(document);
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);

    await userEvent.click(screen.getByRole('button', { name: 'Apps' }));
    await screen.findByTestId('panel');

    fireEvent.scroll(externalRef.current!);
    expect(onOpenChange).toHaveBeenCalledTimes(3);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('should stay open when an unregistered ancestor of the trigger scrolls', async () => {
    const ancestorRef = createRef<HTMLDivElement>();
    const onOpenChange = vi.fn();

    render(
      <div ref={ancestorRef}>
        <AppSwitcher
          defaultOpen
          sites={sites}
          onOpenChange={onOpenChange}
          data-testid="panel"
          control={renderButton}
        />
      </div>
    );

    await screen.findByTestId('panel');

    fireEvent.scroll(ancestorRef.current!);

    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('panel')).toBeInTheDocument();
  });

  it('should not report a stale side when an unregistered scroll flips the panel', async () => {
    const ancestorRef = createRef<HTMLDivElement>();
    const onPlacementChange = vi.fn<(info: AppSwitcherPlacementInfo) => void>();
    let triggerTop = 708;
    const portalContainer = document.createElement('div');
    portalContainer.style.overflow = 'hidden';
    document.body.append(portalContainer);

    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(
      1024
    );

    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
      768
    );

    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.slot === 'app-switcher' ? 320 : 100;
      }
    );

    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.slot === 'app-switcher' ? 200 : 32;
      }
    );

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this === portalContainer) {
          return mockRect({
            bottom: 600,
            height: 600,
            left: 0,
            right: 1024,
            top: 0,
            width: 1024,
          });
        }

        if (this.tagName === 'BUTTON') {
          return mockRect({
            bottom: triggerTop + 32,
            height: 32,
            left: 100,
            right: 200,
            top: triggerTop,
            width: 100,
          });
        }

        if (this.dataset.slot === 'app-switcher') {
          const top = parseFloat(this.style.top) || 500;

          return mockRect({
            bottom: top + 200,
            height: 200,
            left: 100,
            right: 420,
            top,
            width: 320,
          });
        }

        return mockRect({});
      }
    );

    render(
      <div ref={ancestorRef}>
        <AppSwitcher
          defaultOpen
          sites={sites}
          placement="bottom start"
          offset={8}
          portalContainer={portalContainer}
          onPlacementChange={onPlacementChange}
          data-testid="panel"
          control={renderButton}
        />
      </div>
    );

    const panel = await screen.findByTestId('panel');

    await waitFor(() => {
      expect(panel).toHaveAttribute('data-placement', 'top');
    });

    onPlacementChange.mockClear();
    triggerTop = 100;

    fireEvent.scroll(ancestorRef.current!);

    await waitFor(() => {
      expect(panel).toHaveAttribute('data-placement', 'bottom');
    });

    await waitFor(() => {
      expect(onPlacementChange).toHaveBeenCalled();
    });

    const sides = onPlacementChange.mock.calls.map(([info]) => info.side);
    expect(sides).toEqual(['bottom']);

    onPlacementChange.mockClear();
    fireEvent.scroll(ancestorRef.current!);

    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    expect(onPlacementChange).not.toHaveBeenCalled();
    portalContainer.remove();
  });

  it('should report placement once per open and when side or clipping changes', async () => {
    const onPlacementChange = vi.fn<(info: AppSwitcherPlacementInfo) => void>();
    const clipRef = createRef<HTMLDivElement>();
    const triggerClipped = false;

    stubPanelRects();

    const { rerender } = render(
      <div
        ref={clipRef}
        style={triggerClipped ? { overflow: 'hidden' } : undefined}
      >
        <AppSwitcher
          defaultOpen
          sites={sites}
          placement="bottom start"
          offset={8}
          onPlacementChange={onPlacementChange}
          data-testid="panel"
          control={renderButton}
        />
      </div>
    );

    await waitFor(() => {
      expect(onPlacementChange).toHaveBeenCalledTimes(1);
    });

    expect(onPlacementChange).toHaveBeenLastCalledWith({
      side: 'bottom',
      alignment: 'start',
      isTriggerClipped: false,
      isTriggerOutside: false,
      isPanelClipped: false,
      isPanelOutside: false,
    });

    rerender(
      <div
        ref={clipRef}
        style={triggerClipped ? { overflow: 'hidden' } : undefined}
      >
        <AppSwitcher
          defaultOpen
          sites={sites}
          placement="bottom start"
          offset={8}
          onPlacementChange={onPlacementChange}
          data-testid="panel"
          control={renderButton}
        />
      </div>
    );

    fireEvent(window, new Event('resize'));
    expect(onPlacementChange).toHaveBeenCalledTimes(1);

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.tagName === 'BUTTON') {
          return mockRect({
            bottom: 32,
            height: 32,
            left: 100,
            right: 200,
            top: 0,
            width: 100,
          });
        }

        if (this.dataset.testid === 'clipper') {
          return mockRect({
            bottom: 20,
            height: 20,
            left: 90,
            right: 210,
            top: 0,
            width: 120,
          });
        }

        if (this.dataset.slot === 'app-switcher') {
          return mockRect({
            bottom: 240,
            height: 200,
            left: 100,
            right: 420,
            top: 40,
            width: 320,
          });
        }

        return mockRect({});
      }
    );

    rerender(
      <div ref={clipRef} data-testid="clipper" style={{ overflow: 'hidden' }}>
        <AppSwitcher
          defaultOpen
          sites={sites}
          placement="bottom start"
          offset={8}
          onPlacementChange={onPlacementChange}
          data-testid="panel"
          control={renderButton}
        />
      </div>
    );

    fireEvent(window, new Event('resize'));

    await waitFor(() => {
      expect(onPlacementChange).toHaveBeenCalledTimes(2);
    });

    expect(onPlacementChange).toHaveBeenLastCalledWith({
      side: 'bottom',
      alignment: 'start',
      isTriggerClipped: true,
      isTriggerOutside: false,
      isPanelClipped: false,
      isPanelOutside: false,
    });

    await userEvent.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: 'Apps' }));

    await waitFor(() => {
      expect(onPlacementChange).toHaveBeenCalledTimes(3);
    });
  });

  it('should report a flipped side and outside rects', async () => {
    const onPlacementChange = vi.fn<(info: AppSwitcherPlacementInfo) => void>();

    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(
      1024
    );

    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
      768
    );

    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.slot === 'app-switcher' ? 320 : 100;
      }
    );

    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.slot === 'app-switcher' ? 200 : 32;
      }
    );

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.tagName === 'BUTTON') {
          return mockRect({
            bottom: 740,
            height: 32,
            left: 100,
            right: 200,
            top: 708,
            width: 100,
          });
        }

        if (this.dataset.slot === 'app-switcher') {
          return mockRect({
            bottom: 700,
            height: 200,
            left: 100,
            right: 420,
            top: 500,
            width: 320,
          });
        }

        return mockRect({
          bottom: -50,
          height: 20,
          left: 100,
          right: 200,
          top: -70,
          width: 100,
        });
      }
    );

    render(
      <AppSwitcher
        defaultOpen
        sites={sites}
        placement="bottom start"
        offset={8}
        onPlacementChange={onPlacementChange}
        data-testid="panel"
        control={renderButton}
      />
    );

    const panel = await screen.findByTestId('panel');

    await waitFor(() => {
      expect(panel).toHaveAttribute('data-placement', 'top');
    });

    expect(onPlacementChange).toHaveBeenCalledTimes(1);

    expect(onPlacementChange).toHaveBeenCalledWith(
      expect.objectContaining({ side: 'top', alignment: 'start' })
    );
  });

  it('should detect outside and partially clipped rects per axis in readAppSwitcherPlacement', () => {
    const trigger = document.createElement('div');
    const clipper = document.createElement('div');
    const panel = document.createElement('div');
    const outsidePanel = document.createElement('div');

    clipper.style.overflowY = 'hidden';
    clipper.appendChild(trigger);
    document.body.append(clipper, panel, outsidePanel);

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this === clipper) {
          return mockRect({
            top: 100,
            bottom: 200,
            left: 0,
            right: 300,
            width: 300,
            height: 100,
          });
        }

        if (this === trigger) {
          return mockRect({
            top: 180,
            bottom: 220,
            left: 10,
            right: 110,
            width: 100,
            height: 40,
          });
        }

        if (this === panel) {
          return mockRect({
            top: 230,
            bottom: 430,
            left: 10,
            right: 330,
            width: 320,
            height: 200,
          });
        }

        if (this === outsidePanel) {
          return mockRect({
            top: -300,
            bottom: -100,
            left: 10,
            right: 330,
            width: 320,
            height: 200,
          });
        }

        return mockRect({});
      }
    );

    expect(readAppSwitcherPlacement(trigger, panel, 'bottom', 'start')).toEqual(
      {
        side: 'bottom',
        alignment: 'start',
        isTriggerClipped: true,
        isTriggerOutside: false,
        isPanelClipped: false,
        isPanelOutside: false,
      }
    );

    expect(
      readAppSwitcherPlacement(trigger, outsidePanel, 'top', 'center')
    ).toEqual({
      side: 'top',
      alignment: 'center',
      isTriggerClipped: true,
      isTriggerOutside: false,
      isPanelClipped: true,
      isPanelOutside: true,
    });

    expect(parseAppSwitcherPlacement('end top', 'rtl')).toEqual({
      side: 'left',
      alignment: 'start',
    });

    expect(parseAppSwitcherPlacement('bottom end', 'rtl')).toEqual({
      side: 'bottom',
      alignment: 'end',
    });

    clipper.remove();
    panel.remove();
    outsidePanel.remove();
  });

  it('should close once on an outside press and ignore a child-prevented Escape', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    render(
      <ControlledSwitcher
        sites={sites}
        data-testid="panel"
        onOpenChange={onOpenChange}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Switcher closed' }));
    await screen.findByTestId('panel');

    await user.click(document.body);

    await waitFor(() => {
      expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
    });

    expect(onOpenChange).toHaveBeenLastCalledWith(false);

    onOpenChange.mockClear();
    await user.click(screen.getByRole('button', { name: 'Switcher closed' }));
    const reopenedPanel = await screen.findByTestId('panel');
    onOpenChange.mockClear();

    reopenedPanel.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape') event.preventDefault();
      },
      { capture: true }
    );

    expect(
      within(reopenedPanel).getByRole('menuitem', { name: 'App 1' })
    ).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.getByTestId('panel')).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('should not pull focus back to the trigger when closing in favor of a newer overlay', () => {
    const NextOverlay = () => {
      const [isOpen, setIsOpen] = useState(false);
      const inputRef = useRef<HTMLInputElement>(null);

      useLayoutEffect(() => {
        if (isOpen) inputRef.current?.focus();
      }, [isOpen]);

      return (
        <>
          <button type="button" onClick={() => setIsOpen(true)}>
            Open newer overlay
          </button>
          {isOpen && <input aria-label="Newer overlay field" ref={inputRef} />}
        </>
      );
    };

    render(
      <>
        <NextOverlay />
        <ControlledSwitcher defaultOpen sites={sites} data-testid="panel" />
      </>
    );

    const trigger = screen.getByRole('button', { name: 'Switcher open' });
    const opener = screen.getByRole('button', { name: 'Open newer overlay' });

    act(() => {
      fireEvent.mouseDown(opener);
      opener.focus();
      fireEvent.click(opener);
    });

    const input = screen.getByLabelText('Newer overlay field');

    expect(input).toHaveFocus();
    expect(trigger).not.toHaveFocus();
  });
});

describe('AppSwitcherRow', () => {
  it('should render an app row as a native link with caption and sanitized inline SVG', () => {
    const { container } = render(
      <div role="menu">
        <AppSwitcherRow
          kind="app"
          rowKey="app:app-1"
          app={{
            id: 'app-1',
            name: 'App 1',
            caption: 'Console',
            link: '/app/1',
            icon: '<svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z" /></svg>',
          }}
        />
      </div>
    );

    const row = screen.getByRole('menuitem', { name: /App 1/ });

    expect(row.tagName).toBe('A');
    expect(row).toHaveAttribute('href', '/app/1');
    expect(row).toHaveAttribute('rel', 'noopener noreferrer');
    expect(row).toHaveAttribute('tabindex', '0');
    expect(row).toHaveAttribute('data-app-switcher-row', 'app:app-1');
    expect(row).toHaveTextContent('Console');
    expect(row.querySelector('svg')).toBeInTheDocument();
    expect(container.querySelector('img')).not.toBeInTheDocument();
    expect(row).not.toHaveAttribute('aria-current');
    expect(row).not.toHaveAttribute('data-selected');
  });

  it('should render an app row without link or caption without href and reject unsafe links', () => {
    render(
      <div role="menu">
        <AppSwitcherRow
          kind="app"
          rowKey="app:plain"
          app={{ id: 'plain', name: 'Plain' }}
        />
        <AppSwitcherRow
          kind="app"
          rowKey="app:unsafe"
          app={{ id: 'unsafe', name: 'Unsafe', link: 'javascript:alert(1)' }}
        />
      </div>
    );

    for (const name of ['Plain', 'Unsafe']) {
      const row = screen.getByRole('menuitem', { name });

      expect(row.tagName).toBe('A');
      expect(row).not.toHaveAttribute('href');
      expect(row).toHaveAttribute('rel', 'noopener noreferrer');
    }

    expect(
      document.querySelector('[data-slot="caption"]')
    ).not.toBeInTheDocument();
  });

  it('should fall back to a decorative 24x24 image for a bad icon and skip unsafe image URLs', () => {
    const { container, rerender } = render(
      <div role="menu">
        <AppSwitcherRow
          kind="app"
          rowKey="app:fallback"
          app={{
            id: 'fallback',
            name: 'Fallback',
            icon: '<svg onload="alert(1)"><script>alert(1)</script></svg>',
            iconSrc: '/icons/app.png',
          }}
        />
      </div>
    );

    const iconWrapper = container.querySelector('[data-slot="icon"]');
    const image = container.querySelector('img');

    expect(iconWrapper).toHaveAttribute('aria-hidden', 'true');
    expect(image).toHaveAttribute('alt', '');
    expect(image).toHaveAttribute('width', '24');
    expect(image).toHaveAttribute('height', '24');
    expect(image).toHaveAttribute('src', '/icons/app.png');

    rerender(
      <div role="menu">
        <AppSwitcherRow
          kind="app"
          rowKey="app:bad-src"
          app={{
            id: 'bad-src',
            name: 'Bad source',
            icon: '<svg><script>alert(1)</script></svg>',
            iconSrc: 'data:image/png;base64,AAAA',
          }}
        />
      </div>
    );

    expect(
      container.querySelector('[data-slot="icon"]')
    ).not.toBeInTheDocument();

    expect(container.querySelector('img')).not.toBeInTheDocument();
  });

  it('should apply aria-current and selected styling only to a selected app row', () => {
    render(
      <div role="menu">
        <AppSwitcherRow
          kind="app"
          rowKey="app:selected"
          app={{ id: 'selected', name: 'Selected' }}
          selected
        />
        <AppSwitcherRow
          kind="app"
          rowKey="app:unselected"
          app={{ id: 'unselected', name: 'Unselected' }}
        />
      </div>
    );

    const selected = screen.getByRole('menuitem', { name: 'Selected' });
    const unselected = screen.getByRole('menuitem', { name: 'Unselected' });

    expect(selected).toHaveAttribute('aria-current', 'true');
    expect(selected).toHaveAttribute('data-selected', 'true');
    expect(unselected).not.toHaveAttribute('aria-current');
    expect(unselected).not.toHaveAttribute('data-selected');
  });

  it('should highlight matching name fragments without marking the name on a caption match', () => {
    const { container, rerender } = render(
      <div role="menu">
        <AppSwitcherRow
          kind="app"
          rowKey="app:search"
          app={{ id: 'search', name: 'App 1', caption: 'Sentinel' }}
          query="pp 1"
        />
      </div>
    );

    const mark = container
      .querySelector('[data-app-switcher-row="app:search"]')
      ?.querySelector('mark');

    expect(mark).toHaveTextContent('pp 1');

    rerender(
      <div role="menu">
        <AppSwitcherRow
          kind="app"
          rowKey="app:search"
          app={{ id: 'search', name: 'App 1', caption: 'Sentinel' }}
          query="sentinel"
        />
      </div>
    );

    expect(
      container
        .querySelector('[data-app-switcher-row="app:search"]')
        ?.querySelector('mark')
    ).toBeNull();
  });

  it('should render an inline group as a button with aria-expanded and without aria-haspopup', async () => {
    const user = userEvent.setup();
    const onActivate = vi.fn();

    const group = {
      id: 'group',
      name: 'Group',
      aliases: [{ id: 'a', name: 'A' }],
    };

    render(
      <div role="menu">
        <AppSwitcherRow
          kind="inline-group"
          rowKey="group:group"
          app={group}
          expanded={false}
          onActivate={onActivate}
        />
      </div>
    );

    const row = screen.getByRole('menuitem', { name: 'Group' });

    expect(row.tagName).toBe('BUTTON');
    expect(row).toHaveAttribute('type', 'button');
    expect(row).toHaveAttribute('tabindex', '0');
    expect(row).toHaveAttribute('aria-expanded', 'false');
    expect(row).not.toHaveAttribute('aria-haspopup');

    await user.click(row);
    expect(onActivate).toHaveBeenCalledTimes(1);
  });

  it('should render site and flyout-group rows with haspopup, expanded, status badge and decorative chevron', () => {
    render(
      <div role="menu">
        <AppSwitcherRow
          kind="site"
          rowKey="site:site-a"
          site={{ id: 'site-a', name: 'Site A', status: 'prod', apps: [] }}
          expanded
        />
        <AppSwitcherRow
          kind="flyout-group"
          rowKey="group:group"
          app={{
            id: 'group',
            name: 'Group',
            aliases: [{ id: 'a', name: 'A' }],
          }}
          expanded={false}
        />
      </div>
    );

    const site = screen.getByRole('menuitem', { name: /Site A/ });
    const group = screen.getByRole('menuitem', { name: 'Group' });

    expect(site.tagName).toBe('BUTTON');
    expect(site).toHaveAttribute('aria-haspopup', 'menu');
    expect(site).toHaveAttribute('aria-expanded', 'true');

    expect(site.querySelector('[data-slot="status"]')).toHaveTextContent(
      'prod'
    );

    expect(site.querySelector('[data-slot="status"]')).toHaveAttribute(
      'data-size',
      'compact'
    );

    expect(group).toHaveAttribute('aria-haspopup', 'menu');
    expect(group).toHaveAttribute('aria-expanded', 'false');
    expect(group.querySelector('svg[aria-hidden="true"]')).toBeInTheDocument();
  });

  it('renders an inline group toggle instead of a right chevron and mirrors flyout chevrons in RTL', () => {
    const rows = (
      <div role="menu">
        <AppSwitcherRow
          kind="site"
          rowKey="site:site-a"
          site={{ id: 'site-a', name: 'Site A', apps: [] }}
        />
        <AppSwitcherRow
          kind="flyout-group"
          rowKey="group:group"
          app={{
            id: 'group',
            name: 'Group',
            aliases: [{ id: 'a', name: 'A' }],
          }}
        />
        <AppSwitcherRow
          kind="inline-group"
          rowKey="inline:inline"
          app={{
            id: 'inline',
            name: 'Inline',
            aliases: [{ id: 'b', name: 'B' }],
          }}
        />
      </div>
    );

    const getChevron = (name: string | RegExp) =>
      screen
        .getByRole('menuitem', { name })
        .querySelector('[data-slot="chevron"]');

    const { rerender } = render(<Provider locale="en-US">{rows}</Provider>);

    expect(getChevron(/Site A/)).toHaveAttribute('data-direction', 'ltr');
    expect(getChevron('Group')).toHaveAttribute('data-direction', 'ltr');

    const inlineRow = screen.getByRole('menuitem', { name: 'Inline' });

    expect(inlineRow.querySelector('[data-slot="chevron"]')).toBeNull();

    const inlineToggle = inlineRow.querySelector('[data-slot="toggle"]');

    expect(inlineToggle).toHaveAttribute('aria-hidden', 'true');
    expect(inlineToggle?.querySelector('svg')).toBeInTheDocument();

    rerender(<Provider locale="ar-AE">{rows}</Provider>);

    expect(getChevron(/Site A/)).toHaveAttribute('data-direction', 'rtl');
    expect(getChevron('Group')).toHaveAttribute('data-direction', 'rtl');
  });

  it('scopes inline SVG ids and local references per rendered icon instance', () => {
    const icon = (color: string) =>
      `<svg viewBox="0 0 24 24"><defs><linearGradient id="grad">` +
      `<stop offset="0" stop-color="${color}" /></linearGradient></defs>` +
      `<path d="M0 0h24v24H0z" fill="url(#grad)" /></svg>`;

    const { container } = render(
      <div role="menu">
        <AppSwitcherRow
          kind="app"
          rowKey="app:first"
          app={{ id: 'first', name: 'First', icon: icon('#ff0000') }}
        />
        <AppSwitcherRow
          kind="app"
          rowKey="app:second"
          app={{ id: 'second', name: 'Second', icon: icon('#0000ff') }}
        />
      </div>
    );

    const gradients = Array.from(container.querySelectorAll('linearGradient'));

    expect(gradients).toHaveLength(2);

    const ids = gradients.map((gradient) => gradient.getAttribute('id'));

    expect(ids[0]).toBeTruthy();
    expect(ids[1]).toBeTruthy();
    expect(ids[0]).not.toBe(ids[1]);

    const paths = Array.from(container.querySelectorAll('path'));

    expect(paths[0]).toHaveAttribute('fill', `url(#${ids[0]})`);
    expect(paths[1]).toHaveAttribute('fill', `url(#${ids[1]})`);
  });
});

describe('AppSwitcher content', () => {
  const makeApps = (count: number, prefix = 'App'): AppSwitcherApp[] =>
    Array.from({ length: count }, (_, index) => ({
      id: `${prefix}-${index + 1}`,
      name: `${prefix} ${index + 1}`,
    }));

  const siteA: AppSwitcherSite = {
    id: 1,
    name: 'Site A',
    status: 'dev',
    apps: [
      { id: 'shared', name: 'App A1', link: '#app-a1' },
      { id: 7, name: 'Numeric App' },
      ...makeApps(2, 'A extra'),
    ],
  };

  const siteB: AppSwitcherSite = {
    id: '1',
    name: 'Site B',
    status: 'prod',
    apps: [
      { id: 'shared', name: 'App B1', link: '#app-b1' },
      { id: 7, name: 'String-id Twin' },
      ...makeApps(4, 'Remote'),
    ],
  };

  const groupedSite: AppSwitcherSite = {
    id: 'grouped',
    name: 'Grouped site',
    apps: [
      ...makeApps(4, 'Mail').map((app) => ({ ...app, type: 'Mail' })),
      { id: 'solo', name: 'Solo' },
    ],
  };

  it('should open with no rows and no search when there are no sites', async () => {
    const { rerender } = render(
      <AppSwitcher defaultOpen sites={[]} control={renderButton} />
    );

    await screen.findByRole('menu');

    expect(screen.queryAllByRole('menuitem')).toHaveLength(0);
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();

    rerender(<AppSwitcher defaultOpen control={renderButton} />);

    expect(screen.queryAllByRole('menuitem')).toHaveLength(0);
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('should list a single site apps without site headings even when selectedSite is invalid', async () => {
    const single: AppSwitcherSite = {
      id: 1,
      name: 'Only site',
      status: 'prod',
      apps: [
        { id: 'alpha', name: 'Alpha' },
        { id: 'beta', name: 'Beta' },
      ],
    };

    render(
      <AppSwitcher
        defaultOpen
        sites={[single]}
        selectedSite={{ id: 999, name: 'Unknown', apps: [] }}
        control={renderButton}
      />
    );

    await screen.findByRole('menuitem', { name: 'Alpha' });

    expect(screen.getByRole('menuitem', { name: 'Beta' })).toBeInTheDocument();
    expect(screen.queryByText('Only site')).not.toBeInTheDocument();
    expect(screen.queryByText('Unknown')).not.toBeInTheDocument();
    expect(screen.queryByText('Other sites')).not.toBeInTheDocument();

    expect(
      within(screen.getByRole('menu')).queryByRole('button')
    ).not.toBeInTheDocument();
  });

  it('should render the selected site heading, status, current app and other sites with strict IDs', async () => {
    render(
      <AppSwitcher
        defaultOpen
        sites={[siteA, siteB]}
        selectedSite={{ ...siteB }}
        selectedApp={siteB.apps[0]}
        control={renderButton}
      />
    );

    const current = await screen.findByRole('menuitem', { name: 'App B1' });

    expect(current).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText('Site B')).toBeInTheDocument();
    expect(screen.getByText('prod')).toBeInTheDocument();
    expect(screen.getByText('Other sites')).toBeInTheDocument();

    const menu = screen.getByRole('menu');
    const siteRow = within(menu).getByRole('menuitem', { name: /Site A/ });

    expect(siteRow.tagName).toBe('BUTTON');
    expect(siteRow).toHaveAccessibleName(/Site A/);
    expect(siteRow).toHaveAccessibleName(/dev/);
    expect(siteRow).toHaveAttribute('aria-haspopup', 'menu');
    expect(siteRow).toHaveAttribute('aria-expanded', 'false');
    expect(within(menu).getAllByRole('menuitem')).toHaveLength(7);

    // Numeric 7 on site A must not match string '7' if a copy used strings.
    const twin = screen.getByRole('menuitem', { name: 'String-id Twin' });
    expect(twin).not.toHaveAttribute('aria-current');
  });

  it('should mark an app selected only when the ID matches strictly', async () => {
    const numericAppSite: AppSwitcherSite = {
      id: 'strict',
      name: 'Strict',
      apps: [{ id: 7, name: 'Numeric 7' }],
    };

    render(
      <AppSwitcher
        defaultOpen
        sites={[numericAppSite]}
        selectedApp={{ id: '7', name: 'String 7' }}
        control={renderButton}
      />
    );

    expect(
      await screen.findByRole('menuitem', { name: 'Numeric 7' })
    ).not.toHaveAttribute('aria-current');
  });

  it('should collapse and restore a four-app inline group on click', async () => {
    const user = userEvent.setup();

    render(
      <AppSwitcher defaultOpen sites={[groupedSite]} control={renderButton} />
    );

    const group = await screen.findByRole('menuitem', { name: 'Mail' });

    expect(group).toHaveAttribute('aria-expanded', 'true');
    expect(group).not.toHaveAttribute('aria-haspopup');
    expect(screen.getAllByRole('menuitem')).toHaveLength(6);

    await user.click(group);

    expect(group).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getAllByRole('menuitem')).toHaveLength(2);

    expect(
      screen.queryByRole('menuitem', { name: 'Mail 1' })
    ).not.toBeInTheDocument();

    expect(screen.getByRole('menuitem', { name: 'Solo' })).toBeInTheDocument();

    await user.click(group);

    expect(group).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('menuitem')).toHaveLength(6);
  });

  it('makes nested custom groups expandable and reachable in the current apps list', async () => {
    const user = userEvent.setup();

    const nestedSite: AppSwitcherSite = {
      id: 'custom',
      name: 'Custom',
      apps: [
        {
          id: 'workspace',
          name: 'Workspace',
          caption: 'Tools',
          aliases: [
            { id: 'alpha', name: 'Alpha' },
            {
              id: 'nested',
              name: 'Nested group',
              aliases: [{ id: 'beta', name: 'Beta', caption: 'Sentinel' }],
            },
          ],
        },
      ],
    };

    render(
      <AppSwitcher defaultOpen sites={[nestedSite]} control={renderButton} />
    );

    const workspace = await screen.findByRole('menuitem', {
      name: /Workspace/,
    });

    expect(workspace).toHaveAttribute('aria-expanded', 'true');

    const nested = screen.getByRole('menuitem', { name: 'Nested group' });

    expect(nested).toHaveAttribute('aria-expanded', 'true');

    expect(screen.getByRole('menuitem', { name: /Beta/ })).toBeInTheDocument();

    await user.click(nested);

    expect(nested).toHaveAttribute('aria-expanded', 'false');

    expect(
      screen.queryByRole('menuitem', { name: /Beta/ })
    ).not.toBeInTheDocument();

    await user.click(nested);

    const beta = screen.getByRole('menuitem', { name: /Beta/ });

    act(() => beta.focus());
    await user.keyboard('{ArrowLeft}');

    expect(nested).toHaveFocus();
  });

  it('should not fire selection callbacks when clicking a current app', async () => {
    const user = userEvent.setup();
    const onSelectedSiteChange = vi.fn();
    const onSelectedAppChange = vi.fn();

    render(
      <AppSwitcher
        defaultOpen
        sites={[siteA, siteB]}
        selectedSite={siteB}
        selectedApp={siteB.apps[0]}
        onSelectedSiteChange={onSelectedSiteChange}
        onSelectedAppChange={onSelectedAppChange}
        control={renderButton}
      />
    );

    await user.click(await screen.findByRole('menuitem', { name: 'App B1' }));

    expect(onSelectedSiteChange).not.toHaveBeenCalled();
    expect(onSelectedAppChange).not.toHaveBeenCalled();
  });

  it('should show search only above seven total apps and outside the menu', async () => {
    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        sites={[{ id: 1, name: 'One', apps: makeApps(7) }]}
        control={renderButton}
      />
    );

    await screen.findAllByRole('menuitem');
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[{ id: 1, name: 'One', apps: makeApps(8) }]}
        control={renderButton}
      />
    );

    const input = screen.getByRole('searchbox', { name: 'Search' });
    expect(input).toHaveAttribute('placeholder', 'Search');
    expect(screen.getByRole('menu')).not.toContainElement(input);
  });

  it('should keep search stuck above the list and not double-pad results', async () => {
    const user = userEvent.setup();

    render(
      <AppSwitcher
        defaultOpen
        sites={[{ id: 1, name: 'One', apps: makeApps(8) }]}
        control={renderButton}
      />
    );

    const input = await screen.findByRole('searchbox');
    const searchBar = input.closest(`.${contentStyles.searchBar}`);

    expect(searchBar).toBeInstanceOf(HTMLElement);

    expect(screen.getByRole('menu')).not.toContainElement(
      searchBar as HTMLElement
    );

    await user.type(input, 'App 1');

    const menu = screen.getByRole('menu');

    expect(menu).toHaveClass(contentStyles.menu);
    expect(menu.parentElement).toHaveClass(contentStyles.searchResult);
    expect(menu.parentElement).not.toHaveClass(contentStyles.menu);
  });

  it('should clear the search query when sites drop below the search threshold', async () => {
    const user = userEvent.setup();

    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        sites={[{ id: 1, name: 'One', apps: makeApps(8) }]}
        control={renderButton}
      />
    );

    const input = await screen.findByRole('searchbox');
    await user.type(input, 'App 1');
    expect(screen.getAllByRole('menuitem')).toHaveLength(1);

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[{ id: 1, name: 'One', apps: makeApps(7) }]}
        control={renderButton}
      />
    );

    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.getAllByRole('menuitem')).toHaveLength(7);

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[{ id: 1, name: 'One', apps: makeApps(8) }]}
        control={renderButton}
      />
    );

    expect(await screen.findByRole('searchbox')).toHaveValue('');
    expect(screen.getAllByRole('menuitem')).toHaveLength(8);
  });

  it('should highlight only name matches and keep original accessible names', async () => {
    const user = userEvent.setup();

    const searchSite: AppSwitcherSite = {
      id: 1,
      name: 'Search site',
      apps: [
        { id: 'a1', name: 'App 1' },
        { id: 'a2', name: 'App 2', caption: 'Sentinel' },
        { id: 'cafe', name: 'Café', caption: 'Cafe deployment' },
        ...makeApps(5, 'Other'),
      ],
    };

    const { container } = render(
      <AppSwitcher defaultOpen sites={[searchSite]} control={renderButton} />
    );

    const input = await screen.findByRole('searchbox');
    expect(container.querySelector('mark')).toBeNull();

    await user.type(input, 'pp 1');

    const appRow = screen.getByRole('menuitem', { name: 'App 1' });
    const marks = appRow.querySelectorAll('mark');

    expect(marks).toHaveLength(1);
    expect(marks[0]).toHaveTextContent('pp 1');
    expect(screen.getAllByRole('menuitem')).toHaveLength(1);

    await user.clear(input);
    await user.type(input, 'sentinel');

    expect(
      screen.getByRole('menuitem', { name: 'App 2 Sentinel' })
    ).toBeInTheDocument();

    expect(container.querySelector('mark')).toBeNull();

    await user.clear(input);
    await user.type(input, 'cafe');

    const cafeRow = screen.getByRole('menuitem', { name: /Café/ });
    expect(cafeRow).toHaveTextContent('Cafe deployment');
    expect(cafeRow.querySelector('mark')).toBeNull();

    await user.clear(input);
    await user.type(input, 'CAFÉ');

    expect(
      screen.getByRole('menuitem', { name: /Café/ }).querySelector('mark')
    ).toHaveTextContent('Café');
  });

  it('should render flat unselected search results, omit unmatched site headings and preserve the live region node', async () => {
    const user = userEvent.setup();
    const onSelectedSiteChange = vi.fn();
    const onSelectedAppChange = vi.fn();

    const alphaSite: AppSwitcherSite = {
      id: 'alpha',
      name: 'Alpha site',
      apps: [
        { id: 'alpha-1', name: 'Alpha console' },
        ...makeApps(4, 'Cluster').map((app) => ({ ...app, type: 'Cluster' })),
        ...makeApps(4, 'Filler'),
      ],
    };

    const betaSite: AppSwitcherSite = {
      id: 'beta',
      name: 'Beta site',
      apps: [{ id: 'beta-1', name: 'Alpha remote' }],
    };

    render(
      <AppSwitcher
        defaultOpen
        sites={[alphaSite, betaSite]}
        selectedSite={alphaSite}
        selectedApp={alphaSite.apps[0]}
        onSelectedSiteChange={onSelectedSiteChange}
        onSelectedAppChange={onSelectedAppChange}
        control={renderButton}
      />
    );

    const input = await screen.findByRole('searchbox');
    await user.type(input, 'cluster');

    expect(screen.getByText('Alpha site')).toBeInTheDocument();
    expect(screen.queryByText('Beta site')).not.toBeInTheDocument();

    expect(
      screen.queryByRole('menuitem', { name: 'Cluster' })
    ).not.toBeInTheDocument();

    const clusterRows = screen.getAllByRole('menuitem');
    expect(clusterRows).toHaveLength(4);
    expect(clusterRows.every((row) => row.tagName === 'A')).toBe(true);

    expect(clusterRows.every((row) => !row.hasAttribute('aria-current'))).toBe(
      true
    );

    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();

    fireEvent.change(input, { target: { value: 'no-match' } });

    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('Nothing found');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.queryAllByRole('menuitem')).toHaveLength(0);

    fireEvent.change(input, { target: { value: 'alpha' } });

    expect(screen.getByRole('status')).toBe(status);
    expect(status).toBeEmptyDOMElement();
    expect(screen.getByRole('menu').querySelectorAll('mark')).toHaveLength(2);

    const resultRow = screen.getByRole('menuitem', { name: 'Alpha remote' });
    await user.click(resultRow);

    expect(onSelectedSiteChange).not.toHaveBeenCalled();
    expect(onSelectedAppChange).not.toHaveBeenCalled();
  });

  it('should clear the query via the clear button and reset query and collapsed groups on reopen', async () => {
    const user = userEvent.setup();

    const eightGroupedApps: AppSwitcherSite = {
      id: 'eight',
      name: 'Eight',
      apps: [
        ...makeApps(4, 'Mail').map((app) => ({ ...app, type: 'Mail' })),
        ...makeApps(4, 'Docs'),
      ],
    };

    render(
      <AppSwitcher
        defaultOpen
        sites={[eightGroupedApps]}
        control={renderButton}
      />
    );

    const input = await screen.findByRole('searchbox');
    const group = screen.getByRole('menuitem', { name: 'Mail' });

    await user.click(group);
    expect(group).toHaveAttribute('aria-expanded', 'false');

    await user.type(input, 'docs');
    expect(screen.getAllByRole('menuitem')).toHaveLength(4);

    await user.click(screen.getByRole('button', { name: 'Clear search' }));

    expect(input).toHaveValue('');
    expect(screen.getAllByRole('menuitem')).toHaveLength(5);

    await user.click(group);
    expect(group).toHaveAttribute('aria-expanded', 'false');

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Apps' }));
    await screen.findByRole('searchbox');

    expect(screen.getByRole('searchbox')).toHaveValue('');

    expect(screen.getByRole('menuitem', { name: 'Mail' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );

    expect(screen.getAllByRole('menuitem')).toHaveLength(9);
  });

  it('should localize strings in ru-RU and update only non-overridden strings on locale change', async () => {
    const user = userEvent.setup();

    const renderWithLocale = (locale: 'ru-RU' | 'en-US') => (
      <Provider locale={locale}>
        <AppSwitcher
          defaultOpen
          sites={[siteA, siteB]}
          selectedSite={siteA}
          strings={{ sitesHeader: 'Custom sites' }}
          control={renderButton}
        />
      </Provider>
    );

    const { rerender } = render(renderWithLocale('ru-RU'));

    const input = await screen.findByRole('searchbox', { name: 'Поиск' });
    expect(input).toHaveAttribute('placeholder', 'Поиск');
    expect(screen.getByText('Custom sites')).toBeInTheDocument();
    expect(screen.queryByText('Другие площадки')).not.toBeInTheDocument();

    await user.type(input, 'no-match');
    expect(screen.getByRole('status')).toHaveTextContent('Ничего не найдено');
    await user.click(screen.getByRole('button', { name: 'Очистить поиск' }));
    expect(input).toHaveValue('');

    rerender(renderWithLocale('en-US'));

    expect(
      screen.getByRole('searchbox', { name: 'Search' })
    ).toBeInTheDocument();

    expect(screen.getByText('Custom sites')).toBeInTheDocument();
    expect(screen.queryByText('Other sites')).not.toBeInTheDocument();

    rerender(
      <Provider locale="ru-RU">
        <AppSwitcher
          defaultOpen
          sites={[siteA, siteB]}
          selectedSite={siteA}
          control={renderButton}
        />
      </Provider>
    );

    expect(screen.getByText('Другие площадки')).toBeInTheDocument();
  });
});

describe('AppSwitcher keyboard and focus', () => {
  const makeApps = (count: number, prefix = 'App'): AppSwitcherApp[] =>
    Array.from({ length: count }, (_, index) => ({
      id: `${prefix}-${index + 1}`,
      name: `${prefix} ${index + 1}`,
    }));

  const searchSites: readonly AppSwitcherSite[] = [
    {
      id: 'site-search',
      name: 'Main site',
      apps: [
        { id: 'alpha', name: 'Alpha', link: '#alpha' },
        { id: 'beta', name: 'Beta', link: '#beta' },
        { id: 'gamma', name: 'Gamma' },
        ...makeApps(5, 'Extra'),
      ],
    },
  ];

  const multiSitesNoSearch: readonly AppSwitcherSite[] = [
    {
      id: 'site-a',
      name: 'Site A',
      apps: [
        { id: 'a1', name: 'Alpha', link: '#a1' },
        { id: 'a2', name: 'Beta' },
        { id: 'a3', name: 'Gamma', link: '#a3' },
      ],
    },
    {
      id: 'site-b',
      name: 'Site B',
      apps: [{ id: 'b1', name: 'Remote 1' }],
    },
    {
      id: 'site-c',
      name: 'Site C',
      apps: [{ id: 'c1', name: 'Remote 2' }],
    },
  ];

  const groupedSite: AppSwitcherSite = {
    id: 'grouped',
    name: 'Grouped site',
    apps: [
      ...makeApps(4, 'Mail').map((app) => ({ ...app, type: 'Mail' })),
      { id: 'solo', name: 'Solo' },
    ],
  };

  it('should focus search initially, hand off Down/Up between field and first row, and keep Left native in input', async () => {
    const user = userEvent.setup();

    render(
      <AppSwitcher defaultOpen sites={searchSites} control={renderButton} />
    );

    const input = (await screen.findByRole('searchbox')) as HTMLInputElement;
    const rows = screen.getAllByRole('menuitem');

    expect(input).toHaveFocus();

    expect(rows.filter((row) => row === document.activeElement)).toHaveLength(
      0
    );

    await user.type(input, 'al');
    expect(input.selectionStart).toBe(2);

    await user.keyboard('{ArrowLeft}');
    expect(input).toHaveFocus();
    expect(input.selectionStart).toBe(1);

    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Alpha' })).toHaveFocus();

    await user.keyboard('{ArrowUp}');
    expect(input).toHaveFocus();
  });

  it('should focus the first row without search and the panel when there are no rows', async () => {
    const { unmount } = render(
      <AppSwitcher
        defaultOpen
        sites={multiSitesNoSearch}
        selectedSite={multiSitesNoSearch[0]}
        control={renderButton}
      />
    );

    expect(
      await screen.findByRole('menuitem', { name: 'Alpha' })
    ).toHaveFocus();

    unmount();

    render(
      <AppSwitcher
        defaultOpen
        sites={[]}
        data-testid="empty-panel"
        control={renderButton}
      />
    );

    expect(await screen.findByTestId('empty-panel')).toHaveFocus();
  });

  it('should navigate across current apps and other sites with Home/End and without wrapping', async () => {
    const user = userEvent.setup();

    render(
      <AppSwitcher
        defaultOpen
        sites={multiSitesNoSearch}
        selectedSite={multiSitesNoSearch[0]}
        control={renderButton}
      />
    );

    const alpha = await screen.findByRole('menuitem', { name: 'Alpha' });
    const beta = screen.getByRole('menuitem', { name: 'Beta' });
    const gamma = screen.getByRole('menuitem', { name: 'Gamma' });
    const siteB = screen.getByRole('menuitem', { name: 'Site B' });
    const siteC = screen.getByRole('menuitem', { name: 'Site C' });

    expect(alpha).toHaveFocus();

    await user.keyboard('{ArrowUp}');
    expect(alpha).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(beta).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(gamma).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(siteB).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(siteC).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(siteC).toHaveFocus();

    await user.keyboard('{Home}');
    expect(alpha).toHaveFocus();

    await user.keyboard('{End}');
    expect(siteC).toHaveFocus();
  });

  it('should derive arrow navigation origin from hover, programmatic focus and dynamic row removal', async () => {
    const user = userEvent.setup();

    render(
      <AppSwitcher defaultOpen sites={[groupedSite]} control={renderButton} />
    );

    const group = await screen.findByRole('menuitem', { name: 'Mail' });
    const mail1 = screen.getByRole('menuitem', { name: 'Mail 1' });
    const mail2 = screen.getByRole('menuitem', { name: 'Mail 2' });
    const mail3 = screen.getByRole('menuitem', { name: 'Mail 3' });
    const solo = screen.getByRole('menuitem', { name: 'Solo' });

    await user.hover(mail2);
    expect(mail2).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(mail3).toHaveFocus();

    act(() => {
      mail1.focus();
    });

    expect(mail1).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(mail2).toHaveFocus();

    await user.click(group);
    expect(group).toHaveAttribute('aria-expanded', 'false');

    act(() => {
      group.focus();
    });

    await user.keyboard('{ArrowDown}');
    expect(solo).toHaveFocus();
  });

  it('should not click any app row when Space is pressed on the focused clear button', async () => {
    const user = userEvent.setup();

    render(
      <AppSwitcher defaultOpen sites={searchSites} control={renderButton} />
    );

    const input = await screen.findByRole('searchbox');

    await user.type(input, 'alpha');

    const alphaRow = screen.getByRole('menuitem', { name: 'Alpha' });
    const alphaClick = vi.fn((event: Event) => event.preventDefault());

    alphaRow.addEventListener('click', alphaClick);

    await user.keyboard('{ArrowDown}');
    expect(alphaRow).toHaveFocus();

    const clearButton = screen.getByRole('button', { name: 'Clear search' });

    act(() => {
      clearButton.focus();
    });

    expect(clearButton).toHaveFocus();

    await user.keyboard(' ');

    expect(alphaRow).not.toHaveFocus();
    expect(alphaClick).not.toHaveBeenCalled();
  });

  it('should close and restore trigger on Tab and Shift+Tab from a row while leaving Tab in search unprevented', async () => {
    const user = userEvent.setup();

    render(
      <AppSwitcher
        sites={searchSites}
        data-testid="panel"
        control={(props) => (
          <button type="button" {...props}>
            Open switcher
          </button>
        )}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Open switcher' });

    await user.click(trigger);

    const input = await screen.findByRole('searchbox');

    expect(input).toHaveFocus();

    const tabEvent = new KeyboardEvent('keydown', {
      key: 'Tab',
      bubbles: true,
      cancelable: true,
    });

    fireEvent(input, tabEvent);
    expect(tabEvent.defaultPrevented).toBe(false);
    expect(screen.getByTestId('panel')).toBeInTheDocument();

    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Alpha' })).toHaveFocus();

    await user.keyboard('{Tab}');

    await waitFor(() => {
      expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
    });

    await waitFor(() => {
      expect(trigger).toHaveFocus();
    });

    await user.click(trigger);
    await screen.findByRole('searchbox');
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Alpha' })).toHaveFocus();

    await user.keyboard('{Shift>}{Tab}{/Shift}');

    await waitFor(() => {
      expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
    });

    await waitFor(() => {
      expect(trigger).toHaveFocus();
    });
  });

  it('should clear a nonempty query on first Escape, close on second Escape, and ignore child-prevented Escape', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    render(
      <ControlledSwitcher
        sites={searchSites}
        data-testid="panel"
        onOpenChange={onOpenChange}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Switcher closed' });

    await user.click(trigger);

    const input = await screen.findByRole('searchbox');

    await user.type(input, 'alpha');
    expect(screen.getAllByRole('menuitem')).toHaveLength(1);

    await user.keyboard('{Escape}');
    expect(input).toHaveValue('');
    expect(screen.getByTestId('panel')).toBeInTheDocument();
    expect(onOpenChange).toHaveBeenCalledTimes(1);

    await user.type(input, 'beta');
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Beta' })).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(input).toHaveValue('');
    expect(screen.getByTestId('panel')).toBeInTheDocument();
    expect(input).toHaveFocus();

    const panel = screen.getByTestId('panel');

    const blockOnce = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        panel.removeEventListener('keydown', blockOnce, true);
      }
    };

    panel.addEventListener('keydown', blockOnce, true);

    await user.keyboard('{Escape}');
    expect(screen.getByTestId('panel')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
    });

    await waitFor(() => {
      expect(trigger).toHaveFocus();
    });

    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('should dispatch one click each on Enter and Space for anchors with and without href, and toggle button rows once', async () => {
    const user = userEvent.setup();

    render(
      <AppSwitcher
        defaultOpen
        sites={[
          {
            id: 'links',
            name: 'Links',
            apps: [
              { id: 'with-href', name: 'With href', link: '#with-href' },
              { id: 'no-href', name: 'No href' },
              ...makeApps(4, 'Group').map((app) => ({ ...app, type: 'Group' })),
            ],
          },
        ]}
        control={renderButton}
      />
    );

    const withHref = await screen.findByRole('menuitem', { name: 'With href' });
    const noHref = screen.getByRole('menuitem', { name: 'No href' });
    const groupButton = screen.getByRole('menuitem', { name: 'Group' });

    const withHrefClicks = vi.fn((event: Event) => event.preventDefault());
    const noHrefClicks = vi.fn((event: Event) => event.preventDefault());

    withHref.addEventListener('click', withHrefClicks);
    noHref.addEventListener('click', noHrefClicks);

    act(() => {
      withHref.focus();
    });

    await user.keyboard('{Enter}');
    expect(withHrefClicks).toHaveBeenCalledTimes(1);

    await user.keyboard(' ');
    expect(withHrefClicks).toHaveBeenCalledTimes(2);

    act(() => {
      noHref.focus();
    });

    await user.keyboard('{Enter}');
    expect(noHrefClicks).toHaveBeenCalledTimes(1);

    await user.keyboard(' ');
    expect(noHrefClicks).toHaveBeenCalledTimes(2);

    act(() => {
      groupButton.focus();
    });

    expect(groupButton).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Enter}');
    expect(groupButton).toHaveAttribute('aria-expanded', 'false');

    await user.keyboard(' ');
    expect(groupButton).toHaveAttribute('aria-expanded', 'true');
  });

  it('should match rows via type-ahead and consume Space during type-ahead without clicking the row', async () => {
    const user = userEvent.setup();

    render(
      <AppSwitcher
        defaultOpen
        sites={multiSitesNoSearch}
        selectedSite={multiSitesNoSearch[0]}
        control={renderButton}
      />
    );

    const alpha = await screen.findByRole('menuitem', { name: 'Alpha' });
    const beta = screen.getByRole('menuitem', { name: 'Beta' });
    const betaClick = vi.fn((event: Event) => event.preventDefault());

    beta.addEventListener('click', betaClick);
    expect(alpha).toHaveFocus();

    await user.keyboard('b ');

    expect(beta).toHaveFocus();
    expect(betaClick).not.toHaveBeenCalled();
  });

  it('should collapse/expand inline groups and return from child to group header in LTR and swap keys in RTL', async () => {
    const user = userEvent.setup();

    const { unmount } = render(
      <Provider locale="en-US">
        <AppSwitcher defaultOpen sites={[groupedSite]} control={renderButton} />
      </Provider>
    );

    const groupLtr = await screen.findByRole('menuitem', { name: 'Mail' });

    expect(groupLtr).toHaveFocus();
    expect(groupLtr).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{ArrowLeft}');
    expect(groupLtr).toHaveAttribute('aria-expanded', 'false');
    expect(groupLtr).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    expect(groupLtr).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Mail 2' })).toHaveFocus();

    await user.keyboard('{ArrowLeft}');
    expect(groupLtr).toHaveFocus();

    unmount();

    render(
      <Provider locale="ar-AE">
        <AppSwitcher defaultOpen sites={[groupedSite]} control={renderButton} />
      </Provider>
    );

    const groupRtl = await screen.findByRole('menuitem', { name: 'Mail' });

    expect(groupRtl).toHaveFocus();
    expect(groupRtl).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{ArrowRight}');
    expect(groupRtl).toHaveAttribute('aria-expanded', 'false');

    await user.keyboard('{ArrowLeft}');
    expect(groupRtl).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Mail 2' })).toHaveFocus();

    await user.keyboard('{ArrowRight}');
    expect(groupRtl).toHaveFocus();
  });

  it('should keep a single active focused row across keyboard and pointer transitions', async () => {
    const user = userEvent.setup();

    render(
      <AppSwitcher
        defaultOpen
        sites={multiSitesNoSearch}
        selectedSite={multiSitesNoSearch[0]}
        control={renderButton}
      />
    );

    const alpha = await screen.findByRole('menuitem', { name: 'Alpha' });
    const beta = screen.getByRole('menuitem', { name: 'Beta' });
    const gamma = screen.getByRole('menuitem', { name: 'Gamma' });
    const allRows = () => screen.getAllByRole('menuitem');

    const focusedRows = () =>
      allRows().filter((row) => row === document.activeElement);

    expect(focusedRows()).toEqual([alpha]);

    await user.keyboard('{ArrowDown}');
    expect(focusedRows()).toEqual([beta]);

    await user.hover(gamma);
    expect(focusedRows()).toEqual([gamma]);

    await user.keyboard('{ArrowUp}');
    expect(focusedRows()).toEqual([beta]);
  });

  it('should reveal focused rows only through the nearest own menu scroller without scrolling outer ancestors or window', async () => {
    const user = userEvent.setup();
    const outerRef = createRef<HTMLDivElement>();
    const scrollIntoViewSpy = vi.fn();

    const windowScrollToSpy = vi
      .spyOn(window, 'scrollTo')
      .mockImplementation(() => undefined);

    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoViewSpy,
    });

    render(
      <div
        ref={outerRef}
        data-testid="outer"
        style={{ overflowY: 'auto', height: '100px' }}
      >
        <AppSwitcher
          defaultOpen
          sites={[
            {
              id: 'scroll',
              name: 'Scroll',
              apps: makeApps(5, 'Item'),
            },
          ]}
          data-testid="panel"
          control={renderButton}
        />
      </div>
    );

    const panel = await screen.findByTestId('panel');
    const item2 = screen.getByRole('menuitem', { name: 'Item 2' });
    const outer = outerRef.current!;

    Object.defineProperty(panel, 'scrollHeight', {
      configurable: true,
      value: 400,
    });

    Object.defineProperty(panel, 'clientHeight', {
      configurable: true,
      value: 100,
    });

    panel.style.overflowY = 'auto';
    panel.scrollTop = 0;
    outer.scrollTop = 0;

    vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue(
      mockRect({
        top: 0,
        bottom: 100,
        height: 100,
        left: 0,
        right: 320,
        width: 320,
      })
    );

    vi.spyOn(item2, 'getBoundingClientRect').mockReturnValue(
      mockRect({
        top: 120,
        bottom: 170,
        height: 50,
        left: 0,
        right: 320,
        width: 320,
      })
    );

    await user.keyboard('{ArrowDown}');

    expect(item2).toHaveFocus();
    expect(panel.scrollTop).toBe(70);
    expect(outer.scrollTop).toBe(0);
    expect(scrollIntoViewSpy).not.toHaveBeenCalled();
    expect(windowScrollToSpy).not.toHaveBeenCalled();
  });

  it('should ignore IME composing and defaultPrevented keydowns', async () => {
    render(
      <AppSwitcher
        defaultOpen
        sites={multiSitesNoSearch}
        selectedSite={multiSitesNoSearch[0]}
        data-testid="panel"
        control={renderButton}
      />
    );

    const alpha = await screen.findByRole('menuitem', { name: 'Alpha' });

    expect(alpha).toHaveFocus();

    const composingDown = new KeyboardEvent('keydown', {
      key: 'ArrowDown',
      bubbles: true,
      cancelable: true,
    });

    Object.defineProperty(composingDown, 'isComposing', { value: true });
    fireEvent(alpha, composingDown);
    expect(alpha).toHaveFocus();

    const preventedDown = new KeyboardEvent('keydown', {
      key: 'ArrowDown',
      bubbles: true,
      cancelable: true,
    });

    preventedDown.preventDefault();
    fireEvent(alpha, preventedDown);
    expect(alpha).toHaveFocus();
  });
});

describe('AppSwitcher tooltip', () => {
  type GlobalWithJest = {
    jest?: Record<string, unknown>;
  };

  let originalJest: Record<string, unknown> | undefined;

  beforeEach(() => {
    vi.useFakeTimers();

    const globalWithJest = globalThis as unknown as GlobalWithJest;

    originalJest = globalWithJest.jest;

    globalWithJest.jest = {
      ...originalJest,
      advanceTimersByTime: vi.advanceTimersByTime.bind(vi),
    };
  });

  afterEach(() => {
    (globalThis as unknown as GlobalWithJest).jest = originalJest;
    vi.useRealTimers();
  });

  const user = userEvent.setup({
    advanceTimers: vi.advanceTimersByTime,
    delay: null,
  });

  const advance = (milliseconds: number) => {
    act(() => {
      vi.advanceTimersByTime(milliseconds);
    });
  };

  const renderSwitcher = (props: Partial<AppSwitcherBaseProps> = {}) =>
    render(
      <Provider locale="en-US">
        <button type="button" data-testid="outside">
          outside
        </button>
        <AppSwitcher
          sites={sites}
          data-testid="panel"
          control={(controlProps) => (
            <button type="button" {...controlProps}>
              Apps
            </button>
          )}
          {...props}
        />
      </Provider>
    );

  const getTrigger = () => screen.getByRole('button', { name: 'Apps' });

  it('hides the tooltip on open and keeps it hidden on pointer re-entry while open', async () => {
    renderSwitcher({ tooltip: 'Switch between apps' });

    const trigger = getTrigger();

    fireEvent.mouseMove(document.body);
    await user.hover(trigger);
    advance(200);

    expect(screen.getByRole('tooltip')).toHaveTextContent(
      'Switch between apps'
    );

    await user.click(trigger);

    await screen.findByTestId('panel');

    // The tooltip exit transition keeps the node mounted until its timeout.
    advance(200);

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    await user.hover(screen.getByTestId('outside'));
    await user.hover(trigger);
    advance(200);

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('keeps the tooltip hidden through focus restoration and shows it on a fresh entry', async () => {
    renderSwitcher({ tooltip: 'Switch between apps' });

    const trigger = getTrigger();

    fireEvent.mouseMove(document.body);
    await user.hover(trigger);
    advance(200);

    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    await user.click(trigger);

    await screen.findByTestId('panel');

    // The tooltip exit transition keeps the node mounted until its timeout.
    advance(200);

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(trigger).toHaveFocus();
    });

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    advance(200);

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    await user.hover(screen.getByTestId('outside'));
    await user.hover(trigger);
    advance(200);

    expect(screen.getByRole('tooltip')).toBeInTheDocument();
  });

  it('mounts no tooltip nodes without the tooltip prop', async () => {
    renderSwitcher();

    const trigger = getTrigger();

    fireEvent.mouseMove(document.body);
    await user.hover(trigger);
    advance(200);

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    expect(document.querySelector('[role="tooltip"]')).toBeNull();

    await user.click(trigger);

    await screen.findByTestId('panel');

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('works with a Koobiq IconButton trigger', async () => {
    render(
      <Provider locale="en-US">
        <AppSwitcher
          sites={sites}
          data-testid="panel"
          tooltip="Switch between apps"
          control={(controlProps) => (
            <IconButton {...controlProps} aria-label="Apps">
              <IconChevronRightS16 />
            </IconButton>
          )}
        />
      </Provider>
    );

    const trigger = screen.getByRole('button', { name: 'Apps' });

    fireEvent.mouseMove(document.body);
    await user.hover(trigger);
    advance(200);

    expect(screen.getByRole('tooltip')).toHaveTextContent(
      'Switch between apps'
    );

    await user.click(trigger);

    await screen.findByTestId('panel');

    // The tooltip exit transition keeps the node mounted until its timeout.
    advance(200);

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('never shows the tooltip on keyboard focus while the panel is open', async () => {
    render(
      <Provider locale="en-US">
        <AppSwitcher
          isOpen
          onOpenChange={() => undefined}
          sites={sites}
          data-testid="panel"
          tooltip="Switch between apps"
          control={(controlProps) => (
            <button type="button" {...controlProps}>
              Apps
            </button>
          )}
        />
      </Provider>
    );

    await screen.findByTestId('panel');

    const trigger = screen.getByRole('button', { name: 'Apps' });

    // Keyboard modality without moving focus, then focus the trigger: the
    // open overlay keeps focus inside the panel, so Tab cannot reach it.
    fireEvent.keyDown(document.body, { key: 'Tab' });

    act(() => {
      trigger.focus();
    });

    expect(trigger).toHaveFocus();

    advance(200);

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('closes a visible tooltip when the panel opens without a press', async () => {
    const tree = (isOpen: boolean) => (
      <Provider locale="en-US">
        <AppSwitcher
          isOpen={isOpen}
          onOpenChange={() => undefined}
          sites={sites}
          data-testid="panel"
          tooltip="Switch between apps"
          control={(controlProps) => (
            <button type="button" {...controlProps}>
              Apps
            </button>
          )}
        />
      </Provider>
    );

    const { rerender } = render(tree(false));

    const trigger = getTrigger();

    fireEvent.mouseMove(document.body);
    await user.hover(trigger);
    advance(200);

    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    rerender(tree(true));

    await screen.findByTestId('panel');

    advance(200);

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('does not resurrect a stale tooltip request after a controlled open', async () => {
    const tree = (isOpen: boolean) => (
      <Provider locale="en-US">
        <button type="button" data-testid="outside">
          outside
        </button>
        <AppSwitcher
          isOpen={isOpen}
          onOpenChange={() => undefined}
          sites={sites}
          data-testid="panel"
          tooltip="Switch between apps"
          control={(controlProps) => (
            <button type="button" {...controlProps}>
              Apps
            </button>
          )}
        />
      </Provider>
    );

    const { rerender } = render(tree(false));
    const trigger = getTrigger();

    fireEvent.mouseMove(document.body);
    await user.hover(trigger);
    advance(200);

    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    rerender(tree(true));

    await screen.findByTestId('panel');

    advance(200);

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    await user.hover(screen.getByTestId('outside'));

    rerender(tree(false));

    advance(200);

    act(() => {
      trigger.blur();
    });

    fireEvent.mouseMove(document.body);

    act(() => {
      trigger.focus();
    });

    advance(200);

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });
});

describe('AppSwitcher review regressions', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const buttonControl: AppSwitcherBaseProps['control'] = (props, state) => (
    <button type="button" {...props}>
      {state.isOpen ? 'Open' : 'Closed'}
    </button>
  );

  it('forwards supported data attributes to the root panel only', async () => {
    render(
      <AppSwitcher
        defaultOpen
        sites={sites}
        data-testid="panel"
        data-analytics-id="apps"
        control={renderButton}
      />
    );

    const panel = await screen.findByTestId('panel');

    expect(panel).toHaveAttribute('data-analytics-id', 'apps');
    expect(panel.hasAttribute('sites')).toBe(false);
    expect(panel.hasAttribute('isOpen')).toBe(false);
    expect(panel.hasAttribute('control')).toBe(false);
  });

  it('dismisses when a registered scroll container ref is replaced while open', async () => {
    const onOpenChange = vi.fn();
    const scrollRef = createRef<HTMLDivElement>();
    const scrollContainerRefs = [scrollRef];

    const tree = (first: boolean) => (
      <div>
        {first ? (
          <div key="first" ref={scrollRef} data-testid="first-scroller" />
        ) : (
          <div key="second" ref={scrollRef} data-testid="second-scroller" />
        )}
        <AppSwitcher
          defaultOpen
          sites={sites}
          scrollContainerRefs={scrollContainerRefs}
          onOpenChange={onOpenChange}
          control={renderButton}
        />
      </div>
    );

    const { rerender } = render(tree(true));

    const originalScroller = scrollRef.current;

    expect(originalScroller).not.toBeNull();

    await screen.findByRole('menuitem', { name: 'App 1' });

    rerender(tree(false));

    const replacementScroller = screen.getByTestId('second-scroller');

    expect(scrollRef.current).toBe(replacementScroller);
    expect(scrollRef.current).not.toBe(originalScroller);

    fireEvent.scroll(replacementScroller);

    await waitFor(() => {
      expect(onOpenChange).toHaveBeenLastCalledWith(false);
    });

    expect(screen.queryByRole('menuitem', { name: 'App 1' })).toBeNull();
  });

  it('handles Space on an anchor trigger while preserving native Enter', async () => {
    const onOpenChange = vi.fn();

    render(
      <AppSwitcher
        sites={sites}
        onOpenChange={onOpenChange}
        control={(props, state) => (
          <a href="#apps" role="button" {...props}>
            {state.isOpen ? 'Open' : 'Closed'}
          </a>
        )}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Closed' });

    const enterResult = fireEvent.keyDown(trigger, { key: 'Enter' });

    expect(enterResult).toBe(true);

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    expect(onOpenChange).not.toHaveBeenCalled();

    const spaceResult = fireEvent.keyDown(trigger, { key: ' ' });

    expect(spaceResult).toBe(false);

    await waitFor(() => {
      expect(onOpenChange).toHaveBeenLastCalledWith(true);
    });
  });

  it('focuses an initially open portal mounted after the root open effect', async () => {
    const tree = (portalContainer: Element | null) => (
      <AppSwitcher
        defaultOpen
        sites={sites}
        portalContainer={portalContainer as Element}
        control={renderButton}
      />
    );

    const { rerender } = render(tree(null));

    expect(screen.queryByRole('menuitem', { name: 'App 1' })).toBeNull();

    rerender(tree(document.body));

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'App 1' })).toHaveFocus();
    });
  });

  it('does not repeat initial focus on content updates', async () => {
    const tree = (appName: string) => (
      <AppSwitcher
        defaultOpen
        sites={[
          { id: 'site', name: 'Site', apps: [{ id: 'app', name: appName }] },
        ]}
        control={renderButton}
      />
    );

    const { rerender } = render(tree('Alpha'));

    const firstRow = await screen.findByRole('menuitem', { name: 'Alpha' });

    expect(firstRow).toHaveFocus();

    const trigger = screen.getByRole('button', { name: 'Apps' });

    act(() => {
      trigger.focus();
    });

    rerender(tree('Beta'));

    expect(trigger).toHaveFocus();
  });

  it('matches selected apps only within their owning site and across aliases', () => {
    const sharedA: AppSwitcherApp = { id: 'shared', name: 'Shared A' };
    const sharedB: AppSwitcherApp = { id: 'shared', name: 'Shared B' };

    const siteA: AppSwitcherSite = {
      id: 'site-a',
      name: 'Site A',
      apps: [sharedA],
    };

    const siteB: AppSwitcherSite = {
      id: 'site-b',
      name: 'Site B',
      apps: [sharedB],
    };

    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        sites={[siteA, siteB]}
        selectedSite={siteA}
        selectedApp={sharedB}
        control={renderButton}
      />
    );

    expect(
      screen.getByRole('menuitem', { name: 'Shared A' })
    ).not.toHaveAttribute('aria-current');

    const aliasSiteA: AppSwitcherSite = {
      id: 'site-a',
      name: 'Site A',
      apps: [{ id: 'group-a', name: 'Group A', aliases: [sharedA] }],
    };

    const aliasSiteB: AppSwitcherSite = {
      id: 'site-b',
      name: 'Site B',
      apps: [{ id: 'group-b', name: 'Group B', aliases: [sharedB] }],
    };

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[aliasSiteA, aliasSiteB]}
        selectedSite={aliasSiteA}
        selectedApp={sharedA}
        control={renderButton}
      />
    );

    expect(screen.getByRole('menuitem', { name: 'Shared A' })).toHaveAttribute(
      'aria-current',
      'true'
    );

    const refreshedSiteA: AppSwitcherSite = {
      id: 'site-a',
      name: 'Site A',
      apps: [
        {
          id: 'group-a',
          name: 'Group A',
          aliases: [{ id: 'shared', name: 'Shared A refreshed' }],
        },
      ],
    };

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[refreshedSiteA, aliasSiteB]}
        selectedSite={aliasSiteA}
        selectedApp={sharedA}
        control={renderButton}
      />
    );

    expect(
      screen.getByRole('menuitem', { name: 'Shared A refreshed' })
    ).toHaveAttribute('aria-current', 'true');

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[refreshedSiteA, aliasSiteB]}
        selectedSite={aliasSiteA}
        selectedApp={sharedB}
        control={renderButton}
      />
    );

    expect(
      screen.getByRole('menuitem', { name: 'Shared A refreshed' })
    ).not.toHaveAttribute('aria-current');
  });

  it('prefers the selected site when the same app object belongs to multiple sites', async () => {
    const shared: AppSwitcherApp = { id: 'shared', name: 'Shared' };

    const siteA: AppSwitcherSite = {
      id: 'site-a',
      name: 'Site A',
      apps: [shared],
    };

    const siteB: AppSwitcherSite = {
      id: 'site-b',
      name: 'Site B',
      apps: [shared],
    };

    render(
      <AppSwitcher
        defaultOpen
        sites={[siteA, siteB]}
        selectedSite={siteB}
        selectedApp={shared}
        control={renderButton}
      />
    );

    expect(
      await screen.findByRole('menuitem', { name: 'Shared' })
    ).toHaveAttribute('aria-current', 'true');
  });

  it('does not transfer selection after an immutable refresh of the owning site', async () => {
    const sharedA: AppSwitcherApp = { id: 'shared', name: 'Shared A' };
    const sharedB: AppSwitcherApp = { id: 'shared', name: 'Shared B' };

    const siteA: AppSwitcherSite = {
      id: 'site-a',
      name: 'Site A',
      apps: [sharedA],
    };

    const siteB: AppSwitcherSite = {
      id: 'site-b',
      name: 'Site B',
      apps: [sharedB],
    };

    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        sites={[siteA, siteB]}
        selectedSite={siteA}
        selectedApp={sharedB}
        control={renderButton}
      />
    );

    expect(
      await screen.findByRole('menuitem', { name: 'Shared A' })
    ).not.toHaveAttribute('aria-current');

    const refreshedSiteB: AppSwitcherSite = {
      id: 'site-b',
      name: 'Site B',
      apps: [{ id: 'shared', name: 'Shared B refreshed' }],
    };

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[siteA, refreshedSiteB]}
        selectedSite={siteA}
        selectedApp={sharedB}
        control={renderButton}
      />
    );

    expect(
      screen.getByRole('menuitem', { name: 'Shared A' })
    ).not.toHaveAttribute('aria-current');

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[siteA, refreshedSiteB]}
        selectedSite={refreshedSiteB}
        selectedApp={sharedB}
        control={renderButton}
      />
    );

    expect(
      await screen.findByRole('menuitem', { name: 'Shared B refreshed' })
    ).toHaveAttribute('aria-current', 'true');
  });

  it('does not infer an owner from the displayed site when an unknown app id matches multiple sites', async () => {
    const sharedA: AppSwitcherApp = { id: 'shared', name: 'Shared A' };
    const sharedB: AppSwitcherApp = { id: 'shared', name: 'Shared B' };

    const siteA: AppSwitcherSite = {
      id: 'site-a',
      name: 'Site A',
      apps: [sharedA],
    };

    const siteB: AppSwitcherSite = {
      id: 'site-b',
      name: 'Site B',
      apps: [sharedB],
    };

    render(
      <AppSwitcher
        defaultOpen
        sites={[siteA, siteB]}
        selectedSite={siteA}
        selectedApp={{ id: 'shared', name: 'External shared' }}
        control={renderButton}
      />
    );

    expect(
      await screen.findByRole('menuitem', { name: 'Shared A' })
    ).not.toHaveAttribute('aria-current');
  });

  it('retains the selected app owner across panel close and site refresh', async () => {
    const sharedA: AppSwitcherApp = { id: 'shared', name: 'Shared A' };
    const sharedB: AppSwitcherApp = { id: 'shared', name: 'Shared B' };

    const siteA: AppSwitcherSite = {
      id: 'site-a',
      name: 'Site A',
      apps: [sharedA],
    };

    const siteB: AppSwitcherSite = {
      id: 'site-b',
      name: 'Site B',
      apps: [sharedB],
    };

    const tree = (
      isOpen: boolean,
      currentSites: readonly AppSwitcherSite[]
    ) => (
      <AppSwitcher
        isOpen={isOpen}
        onOpenChange={() => undefined}
        sites={currentSites}
        selectedSite={siteB}
        selectedApp={sharedB}
        control={renderButton}
      />
    );

    const { rerender } = render(tree(true, [siteA, siteB]));

    expect(
      await screen.findByRole('menuitem', { name: 'Shared B' })
    ).toHaveAttribute('aria-current', 'true');

    rerender(tree(false, [siteA, siteB]));

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    const refreshedSiteB: AppSwitcherSite = {
      id: 'site-b',
      name: 'Site B',
      apps: [{ id: 'shared', name: 'Shared B refreshed' }],
    };

    rerender(tree(false, [siteA, refreshedSiteB]));
    rerender(tree(true, [siteA, refreshedSiteB]));

    expect(
      await screen.findByRole('menuitem', { name: 'Shared B refreshed' })
    ).toHaveAttribute('aria-current', 'true');
  });

  it('does not mark another site app current after the selected site leaves the list', async () => {
    const sharedA: AppSwitcherApp = { id: 'shared', name: 'Shared A' };
    const sharedB: AppSwitcherApp = { id: 'shared', name: 'Shared B' };

    const siteA: AppSwitcherSite = {
      id: 'site-a',
      name: 'Site A',
      apps: [sharedA],
    };

    const siteB: AppSwitcherSite = {
      id: 'site-b',
      name: 'Site B',
      apps: [sharedB],
    };

    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        sites={[siteA, siteB]}
        selectedSite={siteA}
        selectedApp={sharedA}
        control={renderButton}
      />
    );

    expect(
      await screen.findByRole('menuitem', { name: 'Shared A' })
    ).toHaveAttribute('aria-current', 'true');

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[siteB]}
        selectedSite={siteA}
        selectedApp={sharedA}
        control={renderButton}
      />
    );

    const sharedBRow = await screen.findByRole('menuitem', {
      name: 'Shared B',
    });

    expect(sharedBRow).not.toHaveAttribute('aria-current');
    expect(sharedBRow).not.toHaveAttribute('data-selected');
  });

  it('moves focus to a surviving row when a refresh removes the focused root app', async () => {
    const user = userEvent.setup();

    const makeSite = (names: string[]): AppSwitcherSite => ({
      id: 'site',
      name: 'Site',
      apps: names.map((name) => ({ id: name.toLowerCase(), name })),
    });

    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        data-testid="panel"
        sites={[makeSite(['Alpha', 'Beta', 'Gamma'])]}
        control={renderButton}
      />
    );

    expect(
      await screen.findByRole('menuitem', { name: 'Alpha' })
    ).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Beta' })).toHaveFocus();

    rerender(
      <AppSwitcher
        defaultOpen
        data-testid="panel"
        sites={[makeSite(['Alpha', 'Gamma'])]}
        control={renderButton}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Gamma' })).toHaveFocus();
    });

    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('menuitem', { name: 'Alpha' })).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Gamma' })).toHaveFocus();

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
    });
  });

  it('moves focus from a removed search input to the first surviving row', async () => {
    const makeApps = (count: number): AppSwitcherApp[] =>
      Array.from({ length: count }, (_, index) => ({
        id: `app-${index + 1}`,
        name: `App ${index + 1}`,
      }));

    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        sites={[{ id: 'site', name: 'Site', apps: makeApps(8) }]}
        control={renderButton}
      />
    );

    expect(await screen.findByRole('searchbox')).toHaveFocus();

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[{ id: 'site', name: 'Site', apps: makeApps(7) }]}
        control={renderButton}
      />
    );

    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'App 1' })).toHaveFocus();
    });

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[{ id: 'site', name: 'Site', apps: makeApps(8) }]}
        control={renderButton}
      />
    );

    const nextInput = await screen.findByRole('searchbox');

    expect(nextInput).not.toHaveFocus();
  });

  it('moves focus when the focused search clear button is removed', async () => {
    const user = userEvent.setup();

    const makeApps = (count: number): AppSwitcherApp[] =>
      Array.from({ length: count }, (_, index) => ({
        id: `app-${index + 1}`,
        name: `App ${index + 1}`,
      }));

    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        sites={[{ id: 'site', name: 'Site', apps: makeApps(8) }]}
        control={renderButton}
      />
    );

    const input = await screen.findByRole('searchbox');

    await user.type(input, 'App');

    const clearButton = await screen.findByRole('button', {
      name: 'Clear search',
    });

    act(() => {
      clearButton.focus();
    });

    expect(clearButton).toHaveFocus();

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[{ id: 'site', name: 'Site', apps: makeApps(7) }]}
        control={renderButton}
      />
    );

    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'App 1' })).toHaveFocus();
    });
  });

  it('preserves focus on another control when the search input is removed', async () => {
    const makeApps = (count: number): AppSwitcherApp[] =>
      Array.from({ length: count }, (_, index) => ({
        id: `app-${index + 1}`,
        name: `App ${index + 1}`,
      }));

    const tree = (count: number) => (
      <AppSwitcher
        defaultOpen
        sites={[{ id: 'site', name: 'Site', apps: makeApps(count) }]}
        control={renderButton}
      />
    );

    const { rerender } = render(tree(8));

    expect(await screen.findByRole('searchbox')).toHaveFocus();

    const chosenRow = screen.getByRole('menuitem', { name: 'App 3' });

    act(() => {
      chosenRow.focus();
    });

    expect(chosenRow).toHaveFocus();

    rerender(tree(7));

    expect(screen.getByRole('menuitem', { name: 'App 3' })).toHaveFocus();
  });

  it('returns focus to search when the last matching result disappears', async () => {
    const user = userEvent.setup();

    const makeSite = (names: readonly string[]): AppSwitcherSite => ({
      id: 'site',
      name: 'Site',
      apps: names.map((name) => ({ id: name.toLowerCase(), name })),
    });

    const { rerender } = render(
      <AppSwitcher
        defaultOpen
        sites={[
          makeSite([
            'Monitor',
            'App 2',
            'App 3',
            'App 4',
            'App 5',
            'App 6',
            'App 7',
            'App 8',
          ]),
        ]}
        control={renderButton}
      />
    );

    const input = await screen.findByRole('searchbox');

    await user.type(input, 'Monitor');
    await user.keyboard('{ArrowDown}');

    expect(screen.getByRole('menuitem', { name: 'Monitor' })).toHaveFocus();

    rerender(
      <AppSwitcher
        defaultOpen
        sites={[
          makeSite([
            'Other',
            'App 2',
            'App 3',
            'App 4',
            'App 5',
            'App 6',
            'App 7',
            'App 8',
          ]),
        ]}
        control={renderButton}
      />
    );

    await waitFor(() => {
      expect(input).toHaveFocus();
    });

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('restores focus when the focused row keeps its key but is remounted', async () => {
    const tree = (grouped: boolean) => (
      <AppSwitcher
        defaultOpen
        sites={[
          {
            id: 'site',
            name: 'Site',
            apps: grouped
              ? [
                  {
                    id: 'tools',
                    name: 'Tools',
                    aliases: [{ id: 'monitor', name: 'Monitor' }],
                  },
                ]
              : [{ id: 'monitor', name: 'Monitor' }],
          },
        ]}
        control={renderButton}
      />
    );

    const { rerender } = render(tree(false));

    expect(
      await screen.findByRole('menuitem', { name: 'Monitor' })
    ).toHaveFocus();

    rerender(tree(true));

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Monitor' })).toHaveFocus();
    });
  });

  it('keeps a controlled panel dismissed after disable until isOpen resets', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    const tree = (isOpen: boolean, isDisabled: boolean) => (
      <AppSwitcher
        isOpen={isOpen}
        isDisabled={isDisabled}
        sites={sites}
        onOpenChange={onOpenChange}
        data-testid="panel"
        control={buttonControl}
      />
    );

    const { rerender } = render(tree(true, false));

    await screen.findByTestId('panel');

    rerender(tree(true, true));

    await waitFor(() => {
      expect(screen.queryByTestId('panel')).not.toBeInTheDocument();
    });

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);

    rerender(tree(true, false));

    expect(screen.queryByTestId('panel')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Closed' }));

    expect(onOpenChange).toHaveBeenCalledTimes(2);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(screen.queryByTestId('panel')).not.toBeInTheDocument();

    rerender(tree(false, false));
    rerender(tree(true, false));

    expect(await screen.findByTestId('panel')).toBeInTheDocument();
  });

  it('lets Tab and Shift+Tab leave a controlled open switcher', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    render(
      <AppSwitcher
        isOpen
        onOpenChange={onOpenChange}
        sites={[
          {
            id: 'site',
            name: 'Site',
            apps: [
              { id: 'alpha', name: 'Alpha' },
              { id: 'beta', name: 'Beta' },
            ],
          },
        ]}
        control={buttonControl}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Open' });

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Alpha' })).toHaveFocus();
    });

    await user.tab();

    expect(trigger).toHaveFocus();
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);

    act(() => {
      screen.getByRole('menuitem', { name: 'Alpha' }).focus();
    });

    await user.tab({ shift: true });

    expect(trigger).toHaveFocus();
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  it('restores focus to the trigger on Tab exit inside an open shadow root', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const container = document.createElement('div');

    shadowRoot.append(container);

    try {
      render(
        <AppSwitcher
          isOpen
          onOpenChange={() => undefined}
          sites={sites}
          portalContainer={container}
          control={(props) => (
            <button type="button" data-testid="shadow-trigger" {...props}>
              Open in shadow
            </button>
          )}
        />,
        { container }
      );

      const trigger = container.querySelector<HTMLButtonElement>(
        '[data-testid="shadow-trigger"]'
      );

      expect(trigger).not.toBeNull();

      const getRow = () =>
        shadowRoot.querySelector<HTMLElement>('[data-app-switcher-row]');

      await waitFor(() => {
        expect(shadowRoot.activeElement).toBe(getRow());
      });

      fireEvent.keyDown(getRow()!, { key: 'Tab' });

      expect(shadowRoot.activeElement).toBe(trigger);
    } finally {
      host.remove();
    }
  });

  it('leaves focus outside a shadow root when Tab exit hands it off', async () => {
    const host = document.createElement('div');
    const outside = document.createElement('button');

    outside.type = 'button';
    outside.textContent = 'Outside action';
    document.body.append(host, outside);

    const shadowRoot = host.attachShadow({ mode: 'open' });
    const container = document.createElement('div');

    shadowRoot.append(container);

    try {
      render(
        <AppSwitcher
          isOpen
          onOpenChange={(open) => {
            if (!open) outside.focus();
          }}
          sites={sites}
          portalContainer={container}
          control={(props) => (
            <button type="button" data-testid="shadow-trigger" {...props}>
              Open in shadow
            </button>
          )}
        />,
        { container }
      );

      const trigger = container.querySelector<HTMLButtonElement>(
        '[data-testid="shadow-trigger"]'
      );

      expect(trigger).not.toBeNull();

      const getRow = () =>
        shadowRoot.querySelector<HTMLElement>('[data-app-switcher-row]');

      await waitFor(() => {
        expect(shadowRoot.activeElement).toBe(getRow());
      });

      fireEvent.keyDown(getRow()!, { key: 'Tab' });

      expect(outside).toHaveFocus();
      expect(trigger).not.toHaveFocus();
    } finally {
      host.remove();
      outside.remove();
    }
  });

  it('reports clipping changes to a replacement placement callback in the same commit', async () => {
    const first = vi.fn<(info: AppSwitcherPlacementInfo) => void>();
    const second = vi.fn<(info: AppSwitcherPlacementInfo) => void>();
    let clipperBottom = 60;

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.tagName === 'BUTTON') {
          return mockRect({
            bottom: 32,
            height: 32,
            left: 100,
            right: 200,
            top: 0,
            width: 100,
          });
        }

        if (this.dataset.testid === 'clipper') {
          return mockRect({
            bottom: clipperBottom,
            height: clipperBottom,
            left: 0,
            right: 300,
            top: 0,
            width: 300,
          });
        }

        if (this.dataset.slot === 'app-switcher') {
          return mockRect({
            bottom: 240,
            height: 200,
            left: 100,
            right: 420,
            top: 40,
            width: 320,
          });
        }

        return mockRect({});
      }
    );

    const tree = (
      onPlacementChange: (info: AppSwitcherPlacementInfo) => void
    ) => (
      <div data-testid="clipper" style={{ overflow: 'hidden' }}>
        <AppSwitcher
          defaultOpen
          sites={sites}
          placement="bottom start"
          offset={8}
          onPlacementChange={onPlacementChange}
          control={renderButton}
        />
      </div>
    );

    const { rerender } = render(tree(first));

    await waitFor(() => {
      expect(first).toHaveBeenCalledWith(
        expect.objectContaining({ isTriggerClipped: false })
      );
    });

    first.mockClear();
    clipperBottom = 20;

    rerender(tree(second));

    await waitFor(() => {
      expect(second).toHaveBeenCalledWith(
        expect.objectContaining({ isTriggerClipped: true })
      );
    });

    expect(first).not.toHaveBeenCalled();
  });

  it('resyncs clipping when an observed intersection changes without scroll or resize', async () => {
    const observerRecords: Array<{
      callback: IntersectionObserverCallback;
      targets: Element[];
    }> = [];

    class MockIntersectionObserver {
      root = null;
      rootMargin = '';
      thresholds = [0, 1];
      record: { callback: IntersectionObserverCallback; targets: Element[] };

      constructor(callback: IntersectionObserverCallback) {
        this.record = { callback, targets: [] };
        observerRecords.push(this.record);
      }

      observe(target: Element) {
        this.record.targets.push(target);
      }

      unobserve() {}

      disconnect() {}

      takeRecords() {
        return [];
      }
    }

    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);

    const onPlacementChange = vi.fn<(info: AppSwitcherPlacementInfo) => void>();
    let clipperBottom = 60;

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.tagName === 'BUTTON') {
          return mockRect({
            bottom: 32,
            height: 32,
            left: 100,
            right: 200,
            top: 0,
            width: 100,
          });
        }

        if (this.dataset.testid === 'clipper') {
          return mockRect({
            bottom: clipperBottom,
            height: clipperBottom,
            left: 0,
            right: 300,
            top: 0,
            width: 300,
          });
        }

        if (this.dataset.slot === 'app-switcher') {
          return mockRect({
            bottom: 240,
            height: 200,
            left: 100,
            right: 420,
            top: 40,
            width: 320,
          });
        }

        return mockRect({});
      }
    );

    render(
      <div data-testid="clipper" style={{ overflow: 'hidden' }}>
        <AppSwitcher
          defaultOpen
          sites={sites}
          placement="bottom start"
          offset={8}
          onPlacementChange={onPlacementChange}
          control={renderButton}
        />
      </div>
    );

    await waitFor(() => {
      expect(onPlacementChange).toHaveBeenCalledWith(
        expect.objectContaining({ isTriggerClipped: false })
      );
    });

    expect(observerRecords.length).toBeGreaterThan(0);

    const trigger = screen.getByRole('button', { name: 'Apps' });

    const panel = document.querySelector<HTMLElement>(
      '[data-slot="app-switcher"]'
    );

    expect(panel).not.toBeNull();

    const triggerObserver = observerRecords.find((record) =>
      record.targets.includes(trigger)
    );

    expect(triggerObserver).toBeDefined();
    expect(triggerObserver?.targets).toContain(panel);

    onPlacementChange.mockClear();
    clipperBottom = 20;

    act(() => {
      triggerObserver?.callback([], {} as IntersectionObserver);
    });

    await waitFor(() => {
      expect(onPlacementChange).toHaveBeenCalledWith(
        expect.objectContaining({ isTriggerClipped: true })
      );
    });
  });

  it('repositions an open panel when the trigger moves without scroll or resize', async () => {
    let triggerLeft = 100;

    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(
      1024
    );

    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
      768
    );

    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.slot === 'app-switcher' ? 320 : 100;
      }
    );

    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.slot === 'app-switcher' ? 200 : 32;
      }
    );

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.tagName === 'BUTTON') {
          return mockRect({
            bottom: 32,
            height: 32,
            left: triggerLeft,
            right: triggerLeft + 100,
            top: 0,
            width: 100,
          });
        }

        if (this.dataset.slot === 'app-switcher') {
          const left = parseFloat(this.style.left) || 0;
          const top = parseFloat(this.style.top) || 0;

          return mockRect({
            bottom: top + 200,
            height: 200,
            left,
            right: left + 320,
            top,
            width: 320,
          });
        }

        return mockRect({});
      }
    );

    render(
      <AppSwitcher
        defaultOpen
        sites={sites}
        placement="bottom start"
        offset={8}
        data-testid="panel"
        control={renderButton}
      />
    );

    const panel = await screen.findByTestId('panel');

    await waitFor(() => {
      expect(parseFloat(panel.style.left)).toBe(100);
    });

    triggerLeft = 300;

    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    await waitFor(() => {
      expect(parseFloat(panel.style.left)).toBe(300);
    });
  });

  it('repositions an open panel when the trigger moves vertically', async () => {
    let triggerTop = 0;
    let triggerOffsetTop = 0;

    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(
      1024
    );

    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
      768
    );

    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.slot === 'app-switcher' ? 320 : 100;
      }
    );

    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.slot === 'app-switcher' ? 200 : 32;
      }
    );

    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.tagName === 'BUTTON' ? triggerOffsetTop : 0;
      }
    );

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.tagName === 'BUTTON') {
          return mockRect({
            bottom: triggerTop + 32,
            height: 32,
            left: 100,
            right: 200,
            top: triggerTop,
            width: 100,
          });
        }

        if (this.dataset.slot === 'app-switcher') {
          const left = parseFloat(this.style.left) || 0;
          const top = parseFloat(this.style.top) || 0;

          return mockRect({
            bottom: top + 200,
            height: 200,
            left,
            right: left + 320,
            top,
            width: 320,
          });
        }

        return mockRect({});
      }
    );

    render(
      <AppSwitcher
        defaultOpen
        sites={sites}
        placement="bottom start"
        offset={8}
        data-testid="panel"
        control={renderButton}
      />
    );

    const panel = await screen.findByTestId('panel');

    await waitFor(() => {
      expect(parseFloat(panel.style.top)).toBe(40);
    });

    triggerTop = 80;
    triggerOffsetTop = 80;

    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    await waitFor(() => {
      expect(parseFloat(panel.style.top)).toBe(120);
    });
  });

  it('repositions an open panel when a block trigger moves horizontally', async () => {
    let triggerLeft = 100;
    let triggerOffsetLeft = 100;

    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(
      1024
    );

    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
      768
    );

    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.slot === 'app-switcher' ? 320 : 100;
      }
    );

    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.slot === 'app-switcher' ? 200 : 32;
      }
    );

    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.tagName === 'BUTTON' ? triggerOffsetLeft : 0;
      }
    );

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.tagName === 'BUTTON') {
          return mockRect({
            bottom: 32,
            height: 32,
            left: triggerLeft,
            right: triggerLeft + 100,
            top: 0,
            width: 100,
          });
        }

        if (this.dataset.slot === 'app-switcher') {
          const left = parseFloat(this.style.left) || 0;
          const top = parseFloat(this.style.top) || 0;

          return mockRect({
            bottom: top + 200,
            height: 200,
            left,
            right: left + 320,
            top,
            width: 320,
          });
        }

        return mockRect({});
      }
    );

    render(
      <AppSwitcher
        defaultOpen
        sites={sites}
        placement="bottom start"
        offset={8}
        data-testid="panel"
        control={(props) => (
          <button type="button" style={{ display: 'block' }} {...props}>
            Apps
          </button>
        )}
      />
    );

    const panel = await screen.findByTestId('panel');

    await waitFor(() => {
      expect(parseFloat(panel.style.left)).toBe(100);
    });

    triggerLeft = 300;
    triggerOffsetLeft = 300;

    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    await waitFor(() => {
      expect(parseFloat(panel.style.left)).toBe(300);
    });
  });

  it('ignores inline font-swap shifts but repositions for sibling layout growth', async () => {
    let triggerLeft = 100;
    let triggerOffsetLeft = 100;

    const fontListeners = new Set<EventListener>();

    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: {
        addEventListener: (_type: string, listener: EventListener) => {
          fontListeners.add(listener);
        },
        removeEventListener: (_type: string, listener: EventListener) => {
          fontListeners.delete(listener);
        },
      },
    });

    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(
      1024
    );

    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(
      768
    );

    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.slot === 'app-switcher' ? 320 : 100;
      }
    );

    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.slot === 'app-switcher' ? 200 : 32;
      }
    );

    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.tagName === 'BUTTON' ? triggerOffsetLeft : 0;
      }
    );

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this.tagName === 'BUTTON') {
          return mockRect({
            bottom: 32,
            height: 32,
            left: triggerLeft,
            right: triggerLeft + 100,
            top: 0,
            width: 100,
          });
        }

        if (this.dataset.slot === 'app-switcher') {
          const left = parseFloat(this.style.left) || 0;
          const top = parseFloat(this.style.top) || 0;

          return mockRect({
            bottom: top + 200,
            height: 200,
            left,
            right: left + 320,
            top,
            width: 320,
          });
        }

        return mockRect({});
      }
    );

    try {
      render(
        <AppSwitcher
          defaultOpen
          sites={sites}
          placement="bottom start"
          offset={8}
          data-testid="panel"
          control={(props) => (
            <button
              type="button"
              style={{ display: 'inline-block' }}
              {...props}
            >
              Apps
            </button>
          )}
        />
      );

      const panel = await screen.findByTestId('panel');

      await waitFor(() => {
        expect(parseFloat(panel.style.left)).toBe(100);
      });

      expect(fontListeners.size).toBe(1);

      act(() => {
        triggerLeft = 300;
        triggerOffsetLeft = 300;

        fontListeners.forEach((listener) => {
          listener(new Event('loadingdone'));
        });
      });

      await act(async () => {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        await new Promise((resolve) => requestAnimationFrame(resolve));
      });

      expect(parseFloat(panel.style.left)).toBe(100);

      triggerLeft = 400;
      triggerOffsetLeft = 400;

      await act(async () => {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        await new Promise((resolve) => requestAnimationFrame(resolve));
      });

      await waitFor(() => {
        expect(parseFloat(panel.style.left)).toBe(400);
      });
    } finally {
      Reflect.deleteProperty(document, 'fonts');
    }
  });

  it('uses ancestor padding boxes and scrollbars as clipping bounds', () => {
    const trigger = document.createElement('div');
    const bordered = document.createElement('div');
    const panel = document.createElement('div');

    bordered.style.overflow = 'hidden';
    bordered.style.borderWidth = '10px';
    bordered.style.borderStyle = 'solid';
    bordered.appendChild(trigger);
    document.body.append(bordered, panel);

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this === bordered) {
          return mockRect({
            top: 0,
            bottom: 100,
            left: 0,
            right: 100,
            width: 100,
            height: 100,
          });
        }

        if (this === trigger) {
          return mockRect({
            top: 2,
            bottom: 7,
            left: 2,
            right: 7,
            width: 5,
            height: 5,
          });
        }

        if (this === panel) {
          return mockRect({
            top: 200,
            bottom: 300,
            left: 100,
            right: 200,
            width: 100,
            height: 100,
          });
        }

        return mockRect({});
      }
    );

    const borderedInfo = readAppSwitcherPlacement(
      trigger,
      panel,
      'bottom',
      'start'
    );

    expect(borderedInfo.isTriggerClipped).toBe(true);
    expect(borderedInfo.isTriggerOutside).toBe(true);

    const scrollTrigger = document.createElement('div');
    const scroller = document.createElement('div');
    const scrollPanel = document.createElement('div');

    scroller.style.overflowX = 'auto';
    scroller.style.overflowY = 'auto';
    scroller.appendChild(scrollTrigger);
    document.body.append(scroller, scrollPanel);

    Object.defineProperty(scroller, 'offsetWidth', {
      configurable: true,
      value: 100,
    });

    Object.defineProperty(scroller, 'clientWidth', {
      configurable: true,
      value: 80,
    });

    Object.defineProperty(scroller, 'offsetHeight', {
      configurable: true,
      value: 100,
    });

    Object.defineProperty(scroller, 'clientHeight', {
      configurable: true,
      value: 100,
    });

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this === scroller) {
          return mockRect({
            top: 0,
            bottom: 100,
            left: 0,
            right: 100,
            width: 100,
            height: 100,
          });
        }

        if (this === scrollTrigger) {
          return mockRect({
            top: 10,
            bottom: 20,
            left: 85,
            right: 95,
            width: 10,
            height: 10,
          });
        }

        if (this === scrollPanel) {
          return mockRect({
            top: 200,
            bottom: 300,
            left: 100,
            right: 200,
            width: 100,
            height: 100,
          });
        }

        return mockRect({});
      }
    );

    const scrollerInfo = readAppSwitcherPlacement(
      scrollTrigger,
      scrollPanel,
      'bottom',
      'start'
    );

    expect(scrollerInfo.isTriggerClipped).toBe(true);
    expect(scrollerInfo.isTriggerOutside).toBe(true);

    bordered.remove();
    panel.remove();
    scroller.remove();
    scrollPanel.remove();
  });

  it('measures scrollbar gutters at each physical edge, including reserved hidden gutters', () => {
    const createClippingCase = (
      overflow: 'auto' | 'hidden',
      triggerRect: Partial<DOMRect>
    ) => {
      const trigger = document.createElement('div');
      const ancestor = document.createElement('div');
      const panel = document.createElement('div');

      ancestor.style.overflow = overflow;
      ancestor.style.scrollbarGutter = 'stable both-edges';
      ancestor.appendChild(trigger);
      document.body.append(ancestor, panel);

      for (const [property, value] of [
        ['offsetWidth', 100],
        ['clientWidth', 70],
        ['clientLeft', 0],
        ['offsetHeight', 100],
        ['clientHeight', 100],
        ['clientTop', 0],
      ] as const) {
        Object.defineProperty(ancestor, property, {
          configurable: true,
          value,
        });
      }

      vi.spyOn(
        HTMLElement.prototype,
        'getBoundingClientRect'
      ).mockImplementation(function (this: HTMLElement) {
        if (this === ancestor) {
          return mockRect({
            top: 0,
            bottom: 100,
            left: 0,
            right: 100,
            width: 100,
            height: 100,
          });
        }

        if (this === trigger) {
          return mockRect(triggerRect);
        }

        if (this === panel) {
          return mockRect({
            top: 200,
            bottom: 300,
            left: 100,
            right: 200,
            width: 100,
            height: 100,
          });
        }

        return mockRect({});
      });

      const info = readAppSwitcherPlacement(trigger, panel, 'bottom', 'start');

      ancestor.remove();
      panel.remove();

      return info;
    };

    const autoInfo = createClippingCase('auto', {
      top: 10,
      bottom: 20,
      left: 75,
      right: 80,
      width: 5,
      height: 10,
    });

    expect(autoInfo.isTriggerClipped).toBe(false);
    expect(autoInfo.isTriggerOutside).toBe(false);

    const hiddenInfo = createClippingCase('hidden', {
      top: 10,
      bottom: 20,
      left: 0,
      right: 10,
      width: 10,
      height: 10,
    });

    expect(hiddenInfo.isTriggerClipped).toBe(true);
    expect(hiddenInfo.isTriggerOutside).toBe(true);
  });

  it('does not mirror the bottom scrollbar gutter onto the top edge', () => {
    const trigger = document.createElement('div');
    const ancestor = document.createElement('div');
    const panel = document.createElement('div');

    ancestor.style.overflow = 'auto';
    ancestor.style.scrollbarGutter = 'stable both-edges';
    ancestor.appendChild(trigger);
    document.body.append(ancestor, panel);

    for (const [property, value] of [
      ['offsetWidth', 100],
      ['clientWidth', 70],
      ['clientLeft', 0],
      ['offsetHeight', 100],
      ['clientHeight', 85],
      ['clientTop', 0],
    ] as const) {
      Object.defineProperty(ancestor, property, {
        configurable: true,
        value,
      });
    }

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        if (this === ancestor) {
          return mockRect({
            top: 0,
            bottom: 100,
            left: 0,
            right: 100,
            width: 100,
            height: 100,
          });
        }

        if (this === trigger) {
          return mockRect({
            top: 3,
            bottom: 6,
            left: 20,
            right: 30,
            width: 10,
            height: 3,
          });
        }

        if (this === panel) {
          return mockRect({
            top: 200,
            bottom: 300,
            left: 100,
            right: 200,
            width: 100,
            height: 100,
          });
        }

        return mockRect({});
      }
    );

    const info = readAppSwitcherPlacement(trigger, panel, 'bottom', 'start');

    ancestor.remove();
    panel.remove();

    expect(info.isTriggerClipped).toBe(false);
    expect(info.isTriggerOutside).toBe(false);
  });
});
