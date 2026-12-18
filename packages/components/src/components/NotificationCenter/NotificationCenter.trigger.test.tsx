import { StrictMode, createRef, useEffect, useState } from 'react';
import type { ReactElement, RefObject } from 'react';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { Root } from 'react-dom/client';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Button } from '../Button';
import { IconButton } from '../IconButton';
import { Provider } from '../Provider';
import { SidePanel } from '../SidePanel';
import { ToastProvider, toast } from '../ToastProvider';

import { NotificationCenter } from './NotificationCenter';
import { createNotificationCenterStore } from './notificationToast';
import type {
  NotificationCenterControlProps,
  NotificationCenterProps,
  NotificationCenterStore,
} from './types';

const DATE = '2025-10-01T12:00:00.000Z';

type RectInit = {
  left: number;
  top: number;
  width: number;
  height: number;
};

const toDomRect = ({ left, top, width, height }: RectInit): DOMRect => ({
  x: left,
  y: top,
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
  toJSON: () => ({}),
});

const mockPanelGeometry = ({
  trigger: initialTrigger,
  panel: initialPanel,
}: {
  trigger: RectInit;
  panel: { width: number; height: number };
}) => {
  const geometry = {
    trigger: { ...initialTrigger },
    panel: { ...initialPanel },
  };

  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      if (this.dataset.testid === 'trigger') {
        return toDomRect(geometry.trigger);
      }

      if (this.getAttribute('role') === 'dialog') {
        return toDomRect({ left: 0, top: 0, ...geometry.panel });
      }

      return toDomRect({ left: 0, top: 0, width: 0, height: 0 });
    }
  );

  return geometry;
};

type ObserverRecord = {
  callback: ResizeObserverCallback;
  targets: Set<Element>;
  disconnected: boolean;
};

const installResizeObserver = () => {
  const records: ObserverRecord[] = [];

  class MockResizeObserver implements ResizeObserver {
    private readonly record: ObserverRecord;

    constructor(callback: ResizeObserverCallback) {
      this.record = { callback, targets: new Set(), disconnected: false };
      records.push(this.record);
    }

    observe(target: Element) {
      this.record.targets.add(target);
    }

    unobserve(target: Element) {
      this.record.targets.delete(target);
    }

    disconnect() {
      this.record.targets.clear();
      this.record.disconnected = true;
    }
  }

  vi.stubGlobal('ResizeObserver', MockResizeObserver);

  const emitResize = (predicate: (target: Element) => boolean) => {
    for (const record of records) {
      if (record.disconnected) {
        continue;
      }

      const entries = [...record.targets]
        .filter(predicate)
        .map((target) => ({ target }) as ResizeObserverEntry);

      if (entries.length > 0) {
        record.callback(
          entries,
          record as unknown as globalThis.ResizeObserver
        );
      }
    }
  };

  return { records, emitResize };
};

const bellControl = (
  controlProps: NotificationCenterControlProps,
  state: { isOpen: boolean; unreadCount: string }
) => (
  <button type="button" data-testid="trigger" {...controlProps}>
    Notifications {state.unreadCount}
  </button>
);

const renderCenter = (
  store: NotificationCenterStore,
  props: Partial<NotificationCenterProps> = {},
  strict = false
) => {
  const tree = (
    <Provider locale="en-US">
      <NotificationCenter
        store={store}
        timeZone="UTC"
        control={bellControl}
        {...props}
      />
    </Provider>
  );

  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
};

const openPanel = async (
  user: ReturnType<typeof userEvent.setup>
): Promise<HTMLElement> => {
  await user.click(screen.getByTestId('trigger'));

  return screen.getByRole('dialog', { name: 'Notifications' });
};

const flushAnimationFrame = () =>
  act(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      })
  );

describe('NotificationCenter overlay and trigger', () => {
  afterEach(() => {
    act(() => {
      toast.clear();
    });

    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();

    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 1024,
    });

    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: 768,
    });
  });

  it('opens on native click but not a synthetic bare button keydown', async () => {
    const user = userEvent.setup({ delay: 0 });

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    renderCenter(store);

    const trigger = screen.getByTestId('trigger');

    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).not.toHaveAttribute('aria-controls');

    fireEvent.keyDown(trigger, { key: 'Enter' });
    fireEvent.keyDown(trigger, { key: ' ' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const dialog = await openPanel(user);

    expect(dialog).toHaveAccessibleName('Notifications');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(dialog.id).toBeTruthy();
    expect(trigger).toHaveAttribute('aria-controls', dialog.id);
  });

  it('defers Enter/Space on a non-button and cancels that task when disabled or unmounted', () => {
    vi.useFakeTimers();

    const store = createNotificationCenterStore();
    const onOpenChange = vi.fn();

    const nonButtonControl = (
      controlProps: NotificationCenterControlProps,
      state: { isOpen: boolean }
    ): ReactElement => (
      <div role="button" tabIndex={0} data-testid="trigger" {...controlProps}>
        Alerts {String(state.isOpen)}
      </div>
    );

    const view = (isDisabled = false) => (
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          isDisabled={isDisabled}
          onOpenChange={onOpenChange}
          control={nonButtonControl}
        />
      </Provider>
    );

    const { rerender, unmount } = render(view());
    const trigger = screen.getByTestId('trigger');

    const enter = fireEvent.keyDown(trigger, {
      key: 'Enter',
      cancelable: true,
    });

    expect(enter).toBe(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Repeated keydown before the deferred task must not queue another open.
    fireEvent.keyDown(trigger, { key: 'Enter' });

    act(() => {
      vi.runAllTimers();
    });

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('kbq-notification-center-close-button'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const space = fireEvent.keyDown(trigger, {
      key: ' ',
      cancelable: true,
    });

    expect(space).toBe(false);

    rerender(view(true));

    act(() => {
      vi.runAllTimers();
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onOpenChange).toHaveBeenCalledTimes(2);

    rerender(view(false));
    fireEvent.keyDown(trigger, { key: ' ', cancelable: true });
    unmount();

    expect(() => {
      act(() => {
        vi.runAllTimers();
      });
    }).not.toThrow();

    expect(onOpenChange).toHaveBeenCalledTimes(2);
  });

  it('repeated activation leaves the open overlay unchanged', async () => {
    const user = userEvent.setup({ delay: 0 });
    const store = createNotificationCenterStore();
    const onOpenChange = vi.fn();

    renderCenter(store, { onOpenChange });

    const dialog = await openPanel(user);

    expect(onOpenChange).toHaveBeenCalledTimes(1);

    await user.click(screen.getByTestId('trigger'));

    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(onOpenChange).toHaveBeenCalledTimes(1);

    expect(
      screen.getByTestId('kbq-notification-center-silent-mode-toggle')
    ).toHaveFocus();
  });

  it('marks an entry read when a keyboard action closes the controlled panel', async () => {
    const user = userEvent.setup({ delay: 0 });
    const onRead = vi.fn();

    function Controlled() {
      const [open, setOpen] = useState(true);

      const [store] = useState(() =>
        createNotificationCenterStore({
          initialItems: [
            {
              id: 'closing-action',
              date: DATE,
              title: 'Action closes panel',
              actions: (
                <Button
                  variant="fade-contrast-filled"
                  onPress={() => setOpen(false)}
                >
                  Review
                </Button>
              ),
            },
          ],
          onRead,
        })
      );

      useEffect(
        () => () => {
          store.dispose();
        },
        [store]
      );

      return (
        <Provider locale="en-US">
          <NotificationCenter
            store={store}
            timeZone="UTC"
            isOpen={open}
            onOpenChange={setOpen}
            control={bellControl}
          />
        </Provider>
      );
    }

    render(<Controlled />);

    const review = screen.getByRole('button', { name: 'Review' });

    act(() => review.focus());
    await user.keyboard(' ');

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );

    await waitFor(() => expect(onRead).toHaveBeenCalledTimes(1));
  });

  it('controlled open prop changes do not emit requests', () => {
    const store = createNotificationCenterStore();
    const onOpenChange = vi.fn();

    const view = (isOpen: boolean) => (
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          isOpen={isOpen}
          onOpenChange={onOpenChange}
          control={bellControl}
        />
      </Provider>
    );

    const { rerender } = render(view(false));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(view(true));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    rerender(view(false));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('emits one close request on disabling and does not reopen on re-enable', async () => {
    const user = userEvent.setup({ delay: 0 });
    const store = createNotificationCenterStore();
    const onOpenChange = vi.fn();

    const view = (isDisabled: boolean) => (
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          isDisabled={isDisabled}
          onOpenChange={onOpenChange}
          control={bellControl}
        />
      </Provider>
    );

    const { rerender } = render(view(false));

    await openPanel(user);
    expect(onOpenChange).toHaveBeenCalledTimes(1);

    rerender(view(true));

    expect(onOpenChange).toHaveBeenCalledTimes(2);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const trigger = screen.getByTestId('trigger');

    expect(trigger).toHaveAttribute('aria-disabled', 'true');
    expect(trigger).toHaveAttribute('data-disabled', 'true');
    expect(trigger).not.toHaveAttribute('data-open');

    await user.click(trigger);
    expect(onOpenChange).toHaveBeenCalledTimes(2);

    rerender(view(false));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onOpenChange).toHaveBeenCalledTimes(2);
  });

  it('keeps focus on a non-bell control when placement props change while open', async () => {
    const user = userEvent.setup({ delay: 0 });

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    mockPanelGeometry({
      trigger: { left: 300, top: 100, width: 24, height: 24 },
      panel: { width: 400, height: 300 },
    });

    const view = (offset: number, placement: 'start' | 'end') => (
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          offset={offset}
          placement={placement}
          control={bellControl}
        />
      </Provider>
    );

    const { rerender } = render(view(8, 'end'));

    const panel = await openPanel(user);
    const closeButton = screen.getByRole('button', { name: 'Close' });

    act(() => closeButton.focus());

    expect(closeButton).toHaveFocus();
    expect(panel.style.left).toBe('332px');

    rerender(view(24, 'end'));

    await waitFor(() => expect(panel.style.left).toBe('348px'));
    expect(closeButton).toHaveFocus();

    rerender(view(24, 'start'));

    await waitFor(() => expect(panel.style.left).toBe('0px'));
    expect(closeButton).toHaveFocus();
  });

  it('cancels a queued placement frame before a synchronous prop update so stale tuples never emit', async () => {
    const user = userEvent.setup({ delay: 0 });

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    let nextFrameId = 1;
    const allFrames: FrameRequestCallback[] = [];
    const liveFrames = new Map<number, FrameRequestCallback>();

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(
      (callback: FrameRequestCallback) => {
        const id = nextFrameId;

        nextFrameId += 1;

        allFrames.push(callback);
        liveFrames.set(id, callback);

        return id;
      }
    );

    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(
      (id: number) => {
        liveFrames.delete(id);
      }
    );

    mockPanelGeometry({
      trigger: { left: 300, top: 100, width: 24, height: 24 },
      panel: { width: 400, height: 300 },
    });

    const onPlacementChange = vi.fn();

    const view = (placement: 'start' | 'end', offset: number) => (
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          placement={placement}
          offset={offset}
          onPlacementChange={onPlacementChange}
          control={bellControl}
        />
      </Provider>
    );

    const { rerender } = render(view('end', 8));

    const panel = await openPanel(user);
    const closeButton = screen.getByRole('button', { name: 'Close' });

    act(() => closeButton.focus());

    expect(panel.style.left).toBe('332px');
    expect(onPlacementChange).toHaveBeenCalledTimes(1);

    // Queue a frame while `end` is active, then switch to `start` before it runs.
    fireEvent.scroll(screen.getByTestId('kbq-notification-center-container'));
    rerender(view('start', 24));

    expect(panel.style.left).toBe('0px');
    expect(onPlacementChange).toHaveBeenCalledTimes(2);

    // Even if an already-cancelled callback were invoked late, it must not emit.
    act(() => {
      for (const frame of allFrames) {
        frame(performance.now());
      }
    });

    expect(onPlacementChange.mock.calls.map(([change]) => change.side)).toEqual(
      ['end', 'start']
    );

    expect(panel.style.left).toBe('0px');
    expect(closeButton).toHaveFocus();
  });

  it('visibly closes once on disable while a controlled parent holds isOpen and ignores stale true on re-enable', () => {
    const store = createNotificationCenterStore();

    const view = (
      isOpen: boolean,
      isDisabled: boolean,
      onOpenChange: (open: boolean) => void
    ) => (
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          isOpen={isOpen}
          isDisabled={isDisabled}
          onOpenChange={onOpenChange}
          control={bellControl}
        />
      </Provider>
    );

    const firstClose = vi.fn();
    const secondClose = vi.fn();
    const thirdClose = vi.fn();
    const fourthClose = vi.fn();

    const { rerender } = render(view(true, false, firstClose));

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    expect(screen.getByTestId('trigger')).toHaveAttribute(
      'aria-expanded',
      'true'
    );

    // Parent postpones accepting false while callback identity changes.
    rerender(view(true, true, firstClose));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    expect(screen.getByTestId('trigger')).toHaveAttribute(
      'aria-expanded',
      'false'
    );

    expect(screen.getByTestId('trigger')).not.toHaveAttribute('aria-controls');
    expect(firstClose).toHaveBeenCalledTimes(1);
    expect(firstClose).toHaveBeenCalledWith(false);

    rerender(view(true, true, secondClose));
    rerender(view(true, true, thirdClose));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(secondClose).not.toHaveBeenCalled();
    expect(thirdClose).not.toHaveBeenCalled();

    // Re-enabling with a stale controlled true must not reopen the panel.
    rerender(view(true, false, fourthClose));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    expect(screen.getByTestId('trigger')).toHaveAttribute(
      'aria-expanded',
      'false'
    );

    expect(fourthClose).not.toHaveBeenCalled();

    // An explicit parent false -> true transition restores controlled opening.
    rerender(view(false, false, fourthClose));
    rerender(view(true, false, fourthClose));

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    expect(screen.getByTestId('trigger')).toHaveAttribute(
      'aria-expanded',
      'true'
    );

    expect(fourthClose).not.toHaveBeenCalled();
  });

  it('stays closed when initially disabled with defaultOpen or controlled isOpen', () => {
    const store = createNotificationCenterStore();
    const uncontrolledClose = vi.fn();

    const uncontrolled = render(
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          defaultOpen
          isDisabled
          onOpenChange={uncontrolledClose}
          control={bellControl}
        />
      </Provider>
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    uncontrolled.rerender(
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          defaultOpen
          isDisabled={false}
          onOpenChange={uncontrolledClose}
          control={bellControl}
        />
      </Provider>
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    uncontrolled.unmount();

    const controlledClose = vi.fn();

    const controlled = render(
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          isOpen
          isDisabled
          onOpenChange={controlledClose}
          control={bellControl}
        />
      </Provider>
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    controlled.rerender(
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          isOpen
          isDisabled={false}
          onOpenChange={controlledClose}
          control={bellControl}
        />
      </Provider>
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(controlledClose).toHaveBeenCalledTimes(1);
  });

  it('focuses the bell with keyboard ring only for keyboard activation and traps focus including the menu', async () => {
    const user = userEvent.setup({ delay: 0 });

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    render(
      <Provider locale="en-US">
        <Button data-testid="before">Before</Button>
        <NotificationCenter
          store={store}
          timeZone="UTC"
          control={({ ref, ...controlProps }) => (
            <div
              role="button"
              tabIndex={0}
              data-testid="trigger"
              ref={ref}
              {...controlProps}
            >
              Alerts
            </div>
          )}
        />
        <Button data-testid="after">After</Button>
      </Provider>
    );

    const trigger = screen.getByTestId('trigger');

    act(() => trigger.focus());
    await user.keyboard('{Enter}');

    const bell = screen.getByTestId(
      'kbq-notification-center-silent-mode-toggle'
    );

    expect(bell).toHaveFocus();
    expect(bell).toHaveAttribute('data-focus-visible', 'true');

    // Shift+Tab from the first control wraps to the last tabbable control in
    // the panel (the row delete button stays in the tab order).
    await user.tab({ shift: true });

    expect(
      screen.getByTestId('kbq-notification-item-remove-button')
    ).toHaveFocus();

    // Tab from the last control wraps back to the bell.
    await user.tab();
    expect(bell).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(await screen.findByRole('menu')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await waitFor(() => expect(bell).toHaveFocus());

    // Pointer opening focuses the bell without a keyboard focus ring.
    await user.click(
      screen.getByTestId('kbq-notification-center-close-button')
    );

    await waitFor(() => expect(trigger).toHaveFocus());

    await user.click(trigger);

    const reopenedBell = screen.getByTestId(
      'kbq-notification-center-silent-mode-toggle'
    );

    expect(reopenedBell).toHaveFocus();
    expect(reopenedBell).not.toHaveAttribute('data-focus-visible');
  });

  it('renders standalone inline without a trap, portal or close button', () => {
    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'Inline' }],
    });

    const view = (mounted: boolean) => (
      <Provider locale="en-US">
        <button type="button" data-testid="outside">
          Outside
        </button>
        {mounted && <NotificationCenter store={store} timeZone="UTC" />}
      </Provider>
    );

    const { rerender } = render(view(false));
    const outside = screen.getByTestId('outside');

    act(() => outside.focus());
    rerender(view(true));

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    expect(
      screen.queryByTestId('kbq-notification-center-close-button')
    ).not.toBeInTheDocument();

    expect(document.activeElement).toBe(outside);
  });

  it('restores focus on close only when the trigger is focusable and attached', async () => {
    const user = userEvent.setup({ delay: 0 });
    const store = createNotificationCenterStore();

    const { unmount } = renderCenter(store);

    const trigger = screen.getByTestId('trigger');

    await openPanel(user);
    await user.keyboard('{Escape}');

    await waitFor(() => expect(trigger).toHaveFocus());

    // A disabled trigger must not receive focus back.
    await openPanel(user);

    await user.click(
      screen.getByTestId('kbq-notification-center-close-button')
    );

    await waitFor(() => expect(trigger).toHaveFocus());

    unmount();

    const disabledStore = createNotificationCenterStore();

    const second = render(
      <Provider locale="en-US">
        <NotificationCenter
          store={disabledStore}
          timeZone="UTC"
          defaultOpen
          control={(props) => (
            <button type="button" disabled data-testid="trigger" {...props}>
              Disabled
            </button>
          )}
        />
      </Provider>
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('trigger')).not.toHaveFocus();

    second.unmount();
  });

  it('does not restore focus to a detached trigger', async () => {
    const user = userEvent.setup({ delay: 0 });
    const detachedStore = createNotificationCenterStore();

    const Detachable = ({ attached }: { attached: boolean }) => (
      <Provider locale="en-US">
        <NotificationCenter
          store={detachedStore}
          timeZone="UTC"
          control={(props) =>
            attached ? (
              <button type="button" data-testid="trigger" {...props}>
                Alerts
              </button>
            ) : (
              <span>Detached</span>
            )
          }
        />
      </Provider>
    );

    const third = render(<Detachable attached />);

    await openPanel(user);

    third.rerender(<Detachable attached={false} />);
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(document.body);
    third.unmount();
  });

  it('keeps Escape in the panel when already prevented or owned by a child menu, tooltip or SidePanel', async () => {
    const user = userEvent.setup({ delay: 0 });

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    const onSidePanelChange = vi.fn();

    render(
      <Provider locale="en-US">
        <SidePanel
          defaultOpen
          hideCloseButton
          data-testid="side-panel"
          onOpenChange={onSidePanelChange}
        >
          <NotificationCenter
            store={store}
            timeZone="UTC"
            control={bellControl}
          />
        </SidePanel>
      </Provider>
    );

    await openPanel(user);

    const bell = screen.getByTestId(
      'kbq-notification-center-silent-mode-toggle'
    );

    // Open the silent-mode menu: first Escape closes only the menu.
    await user.click(bell);
    expect(await screen.findByRole('menu')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    );

    expect(
      screen.getByRole('dialog', { name: 'Notifications' })
    ).toBeInTheDocument();

    expect(screen.getByTestId('side-panel')).toBeInTheDocument();

    // Open the tooltip on the bell: Escape dismisses the tooltip, not the panel.
    // React Aria's Tooltip does not opt out of an open dialog's ariaHideOutside,
    // so it is queried with `hidden: true` just like inside a Koobiq Popover.
    await user.unhover(bell);
    await user.hover(bell);

    expect(
      await screen.findByRole('tooltip', { hidden: true })
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() =>
      expect(
        screen.queryByRole('tooltip', { hidden: true })
      ).not.toBeInTheDocument()
    );

    expect(
      screen.getByRole('dialog', { name: 'Notifications' })
    ).toBeInTheDocument();

    // An inner element that already prevented Escape keeps the panel open.
    const inner = screen.getByTestId('kbq-notification-center-container');

    const preventEscape = (event: React.KeyboardEvent) =>
      event.preventDefault();

    inner.addEventListener(
      'keydown',
      preventEscape as unknown as EventListener
    );

    act(() => inner.focus());
    await user.keyboard('{Escape}');

    expect(
      screen.getByRole('dialog', { name: 'Notifications' })
    ).toBeInTheDocument();

    inner.removeEventListener(
      'keydown',
      preventEscape as unknown as EventListener
    );

    // Otherwise Escape closes the panel and leaves the enclosing SidePanel open.
    await user.keyboard('{Escape}');

    expect(
      screen.queryByRole('dialog', { name: 'Notifications' })
    ).not.toBeInTheDocument();

    expect(onSidePanelChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('side-panel')).toBeInTheDocument();
  });

  it('dismisses on outside click and toast click, but not on menu item click', async () => {
    const user = userEvent.setup({ delay: 0 });

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    render(
      <Provider locale="en-US">
        <Button data-testid="outside">Outside</Button>
        <NotificationCenter
          store={store}
          timeZone="UTC"
          control={bellControl}
        />
        <ToastProvider />
      </Provider>
    );

    await openPanel(user);

    await user.click(
      screen.getByTestId('kbq-notification-center-silent-mode-toggle')
    );

    await user.click(
      await screen.findByTestId('kbq-notification-center-do-not-disturb-button')
    );

    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    );

    expect(
      screen.getByRole('dialog', { name: 'Notifications' })
    ).toBeInTheDocument();

    act(() => {
      toast.add({ title: 'Saved' });
    });

    const toastElement = await screen.findByRole('alertdialog');
    await user.click(toastElement);

    expect(
      screen.queryByRole('dialog', { name: 'Notifications' })
    ).not.toBeInTheDocument();

    await openPanel(user);
    await user.click(screen.getByTestId('outside'));

    expect(
      screen.queryByRole('dialog', { name: 'Notifications' })
    ).not.toBeInTheDocument();
  });

  it('restores focus to the trigger after a toast click closes the panel, even once the toast unmounts', async () => {
    const user = userEvent.setup({ delay: 0 });

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    render(
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          control={bellControl}
        />
        <ToastProvider />
      </Provider>
    );

    await openPanel(user);

    act(() => {
      toast.add({ title: 'Saved' });
    });

    await screen.findByRole('alertdialog');
    const toastElement = screen.getByRole('alertdialog');

    // Browsers focus the nearest focusable ancestor of a toast body (the
    // toast region itself has tabIndex=-1), outside the panel's FocusScope.
    await user.click(toastElement);

    expect(
      screen.queryByRole('dialog', { name: 'Notifications' })
    ).not.toBeInTheDocument();

    await waitFor(() => expect(screen.getByTestId('trigger')).toHaveFocus());

    act(() => {
      toast.clear();
    });

    await waitFor(() =>
      expect(
        document.querySelector('[data-slot="toast-region"]')
      ).not.toBeInTheDocument()
    );

    expect(document.activeElement).not.toBe(document.body);
    expect(screen.getByTestId('trigger')).toHaveFocus();
  });

  it('does not move focus to the trigger when a controlled parent rejects a toast-click close', async () => {
    const user = userEvent.setup({ delay: 0 });
    const store = createNotificationCenterStore();
    const onOpenChange = vi.fn();

    render(
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          isOpen
          onOpenChange={onOpenChange}
          control={bellControl}
        />
        <ToastProvider />
      </Provider>
    );

    await flushAnimationFrame();

    act(() => {
      toast.add({ title: 'Saved' });
    });

    const region = await screen.findByRole('region', {
      name: /notification/i,
    });

    await user.click(screen.getByRole('alertdialog'));

    expect(region).toHaveFocus();
    expect(onOpenChange).toHaveBeenCalledWith(false);

    expect(
      screen.getByRole('dialog', { name: 'Notifications' })
    ).toBeInTheDocument();

    await flushAnimationFrame();

    expect(screen.getByTestId('trigger')).not.toHaveFocus();
  });

  it('does not move focus after a toast-click dismissal when the trigger is detached or disabled', async () => {
    const user = userEvent.setup({ delay: 0 });
    const store = createNotificationCenterStore();

    const Detachable = ({
      attached,
      isDisabled = false,
    }: {
      attached: boolean;
      isDisabled?: boolean;
    }) => (
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          isDisabled={isDisabled}
          control={(props) =>
            attached ? (
              <button type="button" data-testid="trigger" {...props}>
                Alerts
              </button>
            ) : (
              <span>Detached</span>
            )
          }
        />
        <ToastProvider />
      </Provider>
    );

    const view = render(<Detachable attached />);

    await openPanel(user);
    view.rerender(<Detachable attached={false} />);

    act(() => {
      toast.add({ title: 'Detached' });
    });

    await user.click(await screen.findByRole('alertdialog'));
    await flushAnimationFrame();

    expect(
      screen.queryByRole('dialog', { name: 'Notifications' })
    ).not.toBeInTheDocument();

    expect(screen.getByRole('region', { name: /notification/i })).toHaveFocus();

    view.unmount();

    act(() => {
      toast.clear();
    });

    await waitFor(() =>
      expect(
        document.querySelector('[data-slot="toast-region"]')
      ).not.toBeInTheDocument()
    );

    const disabledStore = createNotificationCenterStore();

    const DisableableButton = ({ disabled }: { disabled: boolean }) => (
      <Provider locale="en-US">
        <NotificationCenter
          store={disabledStore}
          timeZone="UTC"
          defaultOpen
          control={(props) => (
            <button
              type="button"
              disabled={disabled}
              data-testid="trigger"
              {...props}
            >
              Alerts
            </button>
          )}
        />
        <ToastProvider />
      </Provider>
    );

    const disabledView = render(<DisableableButton disabled={false} />);

    await flushAnimationFrame();
    disabledView.rerender(<DisableableButton disabled />);

    act(() => {
      toast.add({ title: 'Disabled' });
    });

    await user.click(await screen.findByRole('alertdialog'));
    await flushAnimationFrame();

    expect(
      screen.queryByRole('dialog', { name: 'Notifications' })
    ).not.toBeInTheDocument();

    expect(disabledView.getByTestId('trigger')).not.toHaveFocus();

    disabledView.unmount();
  });

  it('recomputes on toast resize without closing or emitting duplicate placement tuples', async () => {
    const user = userEvent.setup({ delay: 0 });
    const { emitResize } = installResizeObserver();
    const store = createNotificationCenterStore();
    const onPlacementChange = vi.fn();
    const onOpenChange = vi.fn();

    const geometry = mockPanelGeometry({
      trigger: { left: 100, top: 100, width: 24, height: 24 },
      panel: { width: 400, height: 500 },
    });

    render(
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          onPlacementChange={onPlacementChange}
          onOpenChange={onOpenChange}
          control={bellControl}
        />
        <ToastProvider />
      </Provider>
    );

    const panel = await openPanel(user);
    await flushAnimationFrame();

    expect(onPlacementChange).toHaveBeenCalledTimes(1);
    expect(panel.style.left).toBe('132px');

    act(() => {
      toast.add({ title: 'First toast' });
    });

    const region = await screen.findByRole('region');

    // Drain the placement frame queued by the toast mutation first.
    await flushAnimationFrame();
    expect(panel.style.left).toBe('132px');

    // Trigger moved, so the panel repositions on toast resize without
    // closing or emitting a new placement tuple.
    geometry.trigger.left = 200;

    act(() => {
      emitResize((target) => target === region);
    });

    await flushAnimationFrame();

    expect(panel.style.left).toBe('232px');
    expect(onOpenChange).toHaveBeenCalledTimes(1);

    expect(
      screen.getByRole('dialog', { name: 'Notifications' })
    ).toBeInTheDocument();

    expect(onPlacementChange).toHaveBeenCalledTimes(1);

    // A fresh opening emits the placement tuple again.
    await user.click(
      screen.getByTestId('kbq-notification-center-close-button')
    );

    await openPanel(user);
    await flushAnimationFrame();
    expect(onPlacementChange).toHaveBeenCalledTimes(2);

    // Late resize after unmount never touches detached nodes.
    const unmountSpy = vi.fn();

    const view = render(
      <Provider locale="en-US">
        <NotificationCenter
          store={createNotificationCenterStore()}
          timeZone="UTC"
          defaultOpen
          onPlacementChange={unmountSpy}
          control={bellControl}
        />
      </Provider>
    );

    await flushAnimationFrame();
    view.unmount();

    expect(() => emitResize(() => true)).not.toThrow();
  });

  it('dismisses on document and registered external scroll, but not on internal list scroll', async () => {
    const user = userEvent.setup({ delay: 0 });

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    const externalRef = createRef<HTMLDivElement>();

    render(
      <Provider locale="en-US">
        <div ref={externalRef} data-testid="external-scroll" />
        <NotificationCenter
          store={store}
          timeZone="UTC"
          scrollContainerRefs={[externalRef as RefObject<HTMLElement | null>]}
          control={bellControl}
        />
      </Provider>
    );

    await openPanel(user);
    fireEvent.scroll(screen.getByTestId('kbq-notification-center-container'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.scroll(externalRef.current!);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await openPanel(user);
    fireEvent.scroll(document);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await openPanel(user);
    fireEvent.scroll(window);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('updates popoverMode fallback, panelHeight and reactive panel props while open', async () => {
    const user = userEvent.setup({ delay: 0 });
    const store = createNotificationCenterStore();

    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 1280,
    });

    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: 800,
    });

    const { records, emitResize } = installResizeObserver();

    const geometry = mockPanelGeometry({
      trigger: { left: 40, top: 700, width: 24, height: 24 },
      panel: { width: 400, height: 400 },
    });

    const view = (
      popoverMode: boolean,
      panelHeight?: string,
      className = 'first-class',
      placement: 'start' | 'end' = 'start'
    ) => (
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          popoverMode={popoverMode}
          placement={placement}
          panelHeight={panelHeight}
          className={className}
          style={{ opacity: 0.9 }}
          data-testid="custom-panel"
          control={bellControl}
        />
      </Provider>
    );

    const { rerender } = render(view(true, '500px'));

    const panel = await openPanel(user);
    await flushAnimationFrame();

    expect(panel).toHaveClass('first-class');

    expect(panel).toHaveStyle({
      opacity: '0.9',
      '--kbq-notification-center-popover-height': '500px',
    });

    expect(panel).toHaveAttribute('data-testid', 'custom-panel');
    expect(panel.style.left).toBe('40px');
    // Candidate top 732px overflows the 800px viewport, so it clamps to 800 - 400.
    expect(panel.style.top).toBe('400px');

    rerender(view(false, '500px'));

    await waitFor(() => {
      expect(panel.style.left).toBe('0px');
      expect(panel.style.top).toBe('324px');
    });

    // Changing panelHeight while open re-measures via ResizeObserver.
    geometry.panel.height = 300;
    rerender(view(false, '300px', 'second-class', 'end'));

    act(() => {
      emitResize((target) => target.getAttribute('role') === 'dialog');
    });

    await waitFor(() => {
      expect(panel).toHaveClass('second-class');

      expect(panel).toHaveStyle({
        '--kbq-notification-center-popover-height': '300px',
      });

      expect(panel.style.left).toBe('72px');
      expect(panel.style.top).toBe('424px');
    });

    // Clearing panelHeight restores the default height and remeasures.
    geometry.panel.height = 400;
    rerender(view(false, undefined, 'second-class', 'end'));

    act(() => {
      emitResize((target) => target.getAttribute('role') === 'dialog');
    });

    await waitFor(() => {
      expect(
        panel.style.getPropertyValue('--kbq-notification-center-popover-height')
      ).toBe('');

      expect(panel.style.top).toBe('324px');
    });

    expect(records.length).toBeGreaterThan(0);
  });

  it('runs panel-tied setup when a deferred portal panel mounts during hydration', async () => {
    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    const onPlacementChange = vi.fn();

    const tree = (
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          defaultOpen
          onPlacementChange={onPlacementChange}
          control={bellControl}
        />
      </Provider>
    );

    const html = renderToString(tree);

    expect(html).not.toContain('role="dialog"');

    const container = document.createElement('div');

    container.innerHTML = html;
    document.body.append(container);

    let root: Root | undefined;

    await act(async () => {
      root = hydrateRoot(container, tree);
    });

    const dialog = await screen.findByRole('dialog', {
      name: 'Notifications',
    });

    expect(dialog).toBeInTheDocument();

    const bell = screen.getByTestId(
      'kbq-notification-center-silent-mode-toggle'
    );

    await waitFor(() => expect(bell).toHaveFocus());
    expect(onPlacementChange).toHaveBeenCalledTimes(1);

    await act(async () => {
      root?.unmount();
    });

    container.remove();
    store.dispose();
  });

  it('reattaches panel setup when portalContainer changes while open', async () => {
    const user = userEvent.setup({ delay: 0 });

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    const firstPortal = document.createElement('div');
    const secondPortal = document.createElement('div');

    document.body.append(firstPortal, secondPortal);

    const geometry = mockPanelGeometry({
      trigger: { left: 300, top: 100, width: 24, height: 24 },
      panel: { width: 400, height: 300 },
    });

    const onPlacementChange = vi.fn();

    const view = (portalContainer: HTMLElement) => (
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          portalContainer={portalContainer}
          onPlacementChange={onPlacementChange}
          control={bellControl}
        />
      </Provider>
    );

    const { rerender, unmount } = render(view(firstPortal));
    const oldPanel = await openPanel(user);

    expect(firstPortal.contains(oldPanel)).toBe(true);
    expect(onPlacementChange).toHaveBeenCalledTimes(1);

    geometry.trigger.left = 200;
    rerender(view(secondPortal));

    const newPanel = await screen.findByRole('dialog', {
      name: 'Notifications',
    });

    expect(newPanel).not.toBe(oldPanel);
    expect(secondPortal.contains(newPanel)).toBe(true);
    expect(newPanel.style.left).toBe('232px');
    expect(secondPortal).not.toHaveAttribute('aria-hidden');

    const newBell = screen.getByTestId(
      'kbq-notification-center-silent-mode-toggle'
    );

    await waitFor(() => expect(newBell).toHaveFocus());
    expect(onPlacementChange).toHaveBeenCalledTimes(1);

    unmount();
    firstPortal.remove();
    secondPortal.remove();
    store.dispose();
  });

  it('pins to the boundary edge independently of portalContainer and recalculates on resize', async () => {
    const user = userEvent.setup({ delay: 0 });
    const store = createNotificationCenterStore();
    const portalContainer = document.createElement('div');
    const boundaryRef = createRef<HTMLDivElement>();

    document.body.append(portalContainer);

    mockPanelGeometry({
      trigger: { left: 300, top: 100, width: 24, height: 24 },
      panel: { width: 400, height: 300 },
    });

    const { unmount } = render(
      <Provider locale="en-US">
        <div ref={boundaryRef} />
        <NotificationCenter
          store={store}
          timeZone="UTC"
          stickToWindow="right"
          boundaryRef={boundaryRef as RefObject<HTMLElement | null>}
          portalContainer={portalContainer}
          control={bellControl}
        />
      </Provider>
    );

    boundaryRef.current!.getBoundingClientRect = () =>
      toDomRect({ left: 0, top: 0, width: 900, height: 600 });

    const panel = await openPanel(user);
    await flushAnimationFrame();

    expect(portalContainer.contains(panel)).toBe(true);
    expect(panel.style.left).toBe('500px');

    unmount();
    portalContainer.remove();
  });

  it('ignores unregistered element and menu scrolls, and closes once for a registered scroller or page scroll', async () => {
    const user = userEvent.setup({ delay: 0 });

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    const onOpenChange = vi.fn();
    const scrollRef = createRef<HTMLDivElement>();

    render(
      <Provider locale="en-US">
        <div data-testid="unrelated-scroll" />
        <div ref={scrollRef} data-testid="registered-scroll" />
        <NotificationCenter
          store={store}
          timeZone="UTC"
          onOpenChange={onOpenChange}
          scrollContainerRefs={[scrollRef as RefObject<HTMLElement | null>]}
          control={bellControl}
        />
      </Provider>
    );

    await openPanel(user);

    fireEvent.scroll(screen.getByTestId('unrelated-scroll'));

    expect(
      screen.getByRole('dialog', { name: 'Notifications' })
    ).toBeInTheDocument();

    await user.click(
      screen.getByTestId('kbq-notification-center-silent-mode-toggle')
    );

    const menu = await screen.findByRole('menu');

    fireEvent.scroll(menu);

    // While the portaled menu is open, ariaHideOutside hides the panel and
    // its label from AT, so only the menu dialog keeps an accessible name.
    expect(screen.getByRole('dialog', { hidden: true })).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() =>
      expect(
        screen.getByRole('dialog', { name: 'Notifications' })
      ).toBeInTheDocument()
    );

    fireEvent.scroll(scrollRef.current!);

    expect(
      screen.queryByRole('dialog', { name: 'Notifications' })
    ).not.toBeInTheDocument();

    expect(onOpenChange).toHaveBeenCalledTimes(2);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);

    await openPanel(user);
    expect(onOpenChange).toHaveBeenCalledTimes(3);

    fireEvent.scroll(document);
    expect(onOpenChange).toHaveBeenCalledTimes(4);
  });

  it('dismisses on scroll from a replacement element assigned to a registered ref', async () => {
    const user = userEvent.setup({ delay: 0 });
    const store = createNotificationCenterStore();
    const onOpenChange = vi.fn();
    const scrollRef = createRef<HTMLDivElement>();
    const scrollRefs = [scrollRef as RefObject<HTMLElement | null>];

    const view = (version: number) => (
      <Provider locale="en-US">
        <div key={version} ref={scrollRef} data-testid="registered-scroll" />
        <NotificationCenter
          store={store}
          timeZone="UTC"
          onOpenChange={onOpenChange}
          scrollContainerRefs={scrollRefs}
          control={bellControl}
        />
      </Provider>
    );

    const { rerender } = render(view(1));

    await openPanel(user);

    const oldElement = screen.getByTestId('registered-scroll');

    rerender(view(2));

    const replacement = screen.getByTestId('registered-scroll');

    expect(replacement).not.toBe(oldElement);

    fireEvent.scroll(replacement);

    expect(
      screen.queryByRole('dialog', { name: 'Notifications' })
    ).not.toBeInTheDocument();

    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('dismisses on scroll inside a registered container within a shadow root', async () => {
    const user = userEvent.setup({ delay: 0 });

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    const onOpenChange = vi.fn();
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const scroller = document.createElement('div');

    shadow.append(scroller);
    document.body.append(host);

    const scrollRef: RefObject<HTMLDivElement | null> = { current: scroller };

    try {
      render(
        <Provider locale="en-US">
          <NotificationCenter
            store={store}
            timeZone="UTC"
            onOpenChange={onOpenChange}
            scrollContainerRefs={[scrollRef as RefObject<HTMLElement | null>]}
            control={bellControl}
          />
        </Provider>
      );

      await openPanel(user);

      fireEvent.scroll(scroller);

      expect(
        screen.queryByRole('dialog', { name: 'Notifications' })
      ).not.toBeInTheDocument();

      expect(onOpenChange).toHaveBeenLastCalledWith(false);
    } finally {
      host.remove();
    }
  });

  it('restores focus to the live trigger when closed after a programmatic open from a sibling', async () => {
    const user = userEvent.setup({ delay: 0 });
    const store = createNotificationCenterStore();

    const Programmatic = () => {
      const [open, setOpen] = useState(false);

      return (
        <Provider locale="en-US">
          <button
            type="button"
            data-testid="sibling"
            onClick={() => setOpen(true)}
          >
            Sibling
          </button>
          <NotificationCenter
            store={store}
            timeZone="UTC"
            isOpen={open}
            onOpenChange={setOpen}
            control={bellControl}
          />
        </Provider>
      );
    };

    const view = render(<Programmatic />);
    const sibling = screen.getByTestId('sibling');

    await user.click(sibling);

    await waitFor(() =>
      expect(
        screen.getByTestId('kbq-notification-center-silent-mode-toggle')
      ).toHaveFocus()
    );

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByTestId('trigger')).toHaveFocus());
    expect(sibling).not.toHaveFocus();

    view.rerender(
      <Provider locale="en-US">
        <button type="button" data-testid="sibling">
          Sibling
        </button>
        <NotificationCenter
          store={store}
          timeZone="UTC"
          defaultOpen
          control={bellControl}
        />
      </Provider>
    );

    await waitFor(() =>
      expect(
        screen.getByTestId('kbq-notification-center-silent-mode-toggle')
      ).toHaveFocus()
    );

    await user.click(
      screen.getByTestId('kbq-notification-center-close-button')
    );

    await waitFor(() => expect(screen.getByTestId('trigger')).toHaveFocus());

    // A rejected controlled close must not move focus to the trigger.
    const onOpenChange = vi.fn();

    view.rerender(
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          isOpen
          onOpenChange={onOpenChange}
          control={bellControl}
        />
      </Provider>
    );

    await waitFor(() =>
      expect(
        screen.getByTestId('kbq-notification-center-silent-mode-toggle')
      ).toHaveFocus()
    );

    await user.keyboard('{Escape}');

    expect(onOpenChange).toHaveBeenLastCalledWith(false);

    expect(
      screen.getByRole('dialog', { name: 'Notifications' })
    ).toBeInTheDocument();

    expect(
      screen.getByTestId('kbq-notification-center-silent-mode-toggle')
    ).toHaveFocus();
  });

  it('works with Koobiq Button and IconButton triggers without double-opening or weakening disabled state', async () => {
    const user = userEvent.setup({ delay: 0 });
    const store = createNotificationCenterStore();
    const onOpenChange = vi.fn();

    const buttonView = (disabled = false) => (
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          isDisabled={disabled}
          onOpenChange={onOpenChange}
          control={(controlProps) => (
            <Button
              {...controlProps}
              variant="fade-contrast-filled"
              data-testid="koobiq-trigger"
            >
              Alerts
            </Button>
          )}
        />
      </Provider>
    );

    const first = render(buttonView());
    const trigger = screen.getByTestId('koobiq-trigger');

    await user.click(trigger);
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);

    await user.click(
      screen.getByTestId('kbq-notification-center-close-button')
    );

    await waitFor(() => expect(trigger).toHaveFocus());

    act(() => trigger.focus());
    await user.keyboard('{Enter}');
    expect(onOpenChange).toHaveBeenCalledTimes(3);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);

    await user.click(
      screen.getByTestId('kbq-notification-center-close-button')
    );

    await waitFor(() => expect(trigger).toHaveFocus());

    first.rerender(buttonView(true));
    await user.click(trigger);
    expect(onOpenChange).toHaveBeenCalledTimes(4);

    expect(
      screen.queryByRole('dialog', { name: 'Notifications' })
    ).not.toBeInTheDocument();

    first.unmount();

    render(
      <Provider locale="en-US">
        <NotificationCenter
          store={store}
          timeZone="UTC"
          onOpenChange={onOpenChange}
          control={(controlProps) => (
            <IconButton
              {...controlProps}
              variant="theme-contrast"
              aria-label="Alerts icon"
              data-testid="koobiq-icon-trigger"
            >
              <svg viewBox="0 0 16 16" />
            </IconButton>
          )}
        />
      </Provider>
    );

    const iconTrigger = screen.getByTestId('koobiq-icon-trigger');

    await user.click(iconTrigger);
    expect(onOpenChange).toHaveBeenCalledTimes(5);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);

    await user.click(
      screen.getByTestId('kbq-notification-center-close-button')
    );

    await waitFor(() => expect(iconTrigger).toHaveFocus());
  });
});
