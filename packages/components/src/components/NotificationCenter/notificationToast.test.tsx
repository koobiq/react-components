import { StrictMode } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Button } from '../Button';
import * as ToastBarrel from '../ToastProvider';
import { getToastQueue, ToastProvider, toast } from '../ToastProvider';

import { createNotificationCenterStore } from './notificationToast';

const DATE = '2025-10-01';

describe('NotificationCenter toast integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    const originalJest = globalThis.jest;

    globalThis.jest = {
      ...globalThis.jest,
      advanceTimersByTime: vi.advanceTimersByTime.bind(vi),
    };

    return () => {
      globalThis.jest = originalJest;
    };
  });

  afterEach(() => {
    act(() => {
      toast.clear();
      vi.runAllTimers();
    });

    vi.useRealTimers();
  });

  const user = userEvent.setup({ delay: null });

  it('keeps a push in history without a toast when the queue is missing and never replays it', () => {
    const store = createNotificationCenterStore();

    act(() => {
      store.push({ id: 'early', date: DATE, title: 'Early push' });
    });

    expect(store.getSnapshot().items).toHaveLength(1);

    render(<ToastProvider />);

    expect(screen.queryByRole('alertdialog')).toBeNull();

    act(() => {
      store.dispose();
    });
  });

  it('does not evaluate toast content without a mounted provider, even after getToastQueue() or provider unmount', () => {
    const renderTitle = vi.fn(() => 'Rendered orphan');
    const store = createNotificationCenterStore();

    getToastQueue();

    act(() => {
      store.push({ id: 'no-provider', date: DATE, title: renderTitle });
    });

    expect(renderTitle).not.toHaveBeenCalled();
    expect(store.getSnapshot().items).toHaveLength(1);

    const view = render(<ToastProvider />);
    view.unmount();

    act(() => {
      store.push({ id: 'post-unmount', date: DATE, title: renderTitle });
    });

    expect(renderTitle).not.toHaveBeenCalled();
    expect(toast.getToasts() ?? []).toHaveLength(0);
    expect(store.getSnapshot().items).toHaveLength(2);

    render(<ToastProvider />);

    act(() => {
      store.push({ id: 'mounted', date: DATE, title: renderTitle });
    });

    expect(renderTitle).toHaveBeenCalledTimes(1);

    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'Rendered orphan'
    );

    act(() => {
      store.dispose();
    });
  });

  it('keeps the provider live across StrictMode effect replay and stops after unmount', () => {
    const view = render(
      <StrictMode>
        <ToastProvider />
      </StrictMode>
    );

    const renderTitle = vi.fn(() => 'Strict toast');
    const store = createNotificationCenterStore();

    act(() => {
      store.push({ id: 'strict', date: DATE, title: renderTitle });
    });

    expect(renderTitle).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Strict toast');

    view.unmount();

    act(() => {
      store.push({ id: 'late', date: DATE, title: renderTitle });
    });

    expect(renderTitle).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().items).toHaveLength(2);

    act(() => {
      store.dispose();
    });
  });

  it('does not toast initial or replaced items and honors silent mode for pushes', () => {
    render(<ToastProvider />);

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'initial', date: DATE, title: 'Initial' }],
    });

    act(() => {
      store.replaceItems([
        { id: 'initial', date: DATE, title: 'Replaced' },
        { id: 'second', date: DATE, title: 'Second' },
      ]);
    });

    expect(screen.queryByRole('alertdialog')).toBeNull();

    act(() => {
      store.setSilentMode(true);
      store.push({ id: 'quiet', date: DATE, title: 'Quiet' });
    });

    expect(store.getSnapshot().items).toHaveLength(3);
    expect(screen.queryByRole('alertdialog')).toBeNull();

    act(() => {
      store.setSilentMode(false);
      store.push({ id: 'live', date: DATE, title: 'Live', caption: 'Caption' });
    });

    expect(screen.getByRole('alertdialog')).toHaveTextContent('Live');
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Caption');

    act(() => {
      store.dispose();
    });
  });

  it('maps status, render content, actions and icon without center-only content', () => {
    render(<ToastProvider />);

    const store = createNotificationCenterStore();

    act(() => {
      store.push({
        id: 'custom',
        date: DATE,
        status: 'success',
        title: (item) => `Title ${item.id}`,
        caption: 'Custom caption',
        actions: <button type="button">Undo</button>,
        content: 'Center-only body',
        icon: <span data-testid="custom-icon" />,
      });
    });

    const toastElement = screen.getByRole('alertdialog');

    expect(toastElement).toHaveAttribute('data-status', 'success');
    expect(toastElement).toHaveTextContent('Title custom');
    expect(toastElement).toHaveTextContent('Custom caption');
    expect(toastElement).not.toHaveTextContent('Center-only body');
    expect(screen.getByTestId('custom-icon')).toBeInTheDocument();

    act(() => {
      store.hideToast('custom');
    });

    act(() => {
      vi.runAllTimers();
    });

    act(() => {
      store.push({
        id: 'no-icon',
        date: DATE,
        title: 'No icon',
        icon: false,
      });
    });

    const noIconToast = screen.getByRole('alertdialog');

    // Only the close button icon remains; the status icon is hidden.
    expect(noIconToast.querySelectorAll('svg')).toHaveLength(1);

    act(() => {
      store.dispose();
    });
  });

  it('marks only the clicked entry as read once', async () => {
    const onRead = vi.fn();

    render(<ToastProvider />);

    const store = createNotificationCenterStore({ onRead });

    act(() => {
      store.push({ id: 'n1', date: DATE, title: 'First toast' });
      store.push({ id: 'n2', date: DATE, title: 'Second toast' });
    });

    const firstToast = screen
      .getByText('First toast')
      .closest('[role="alertdialog"]');

    expect(firstToast).not.toBeNull();

    await user.click(firstToast as HTMLElement);
    await user.click(firstToast as HTMLElement);

    expect(onRead).toHaveBeenCalledTimes(1);

    expect(
      store.getSnapshot().items.find((item) => item.id === 'n1')?.read
    ).toBe(true);

    expect(
      store.getSnapshot().items.find((item) => item.id === 'n2')?.read
    ).toBe(false);

    act(() => {
      store.dispose();
    });
  });

  it('marks an entry read again when a visible toast becomes unread after replacement', async () => {
    const onRead = vi.fn();

    render(<ToastProvider />);

    const store = createNotificationCenterStore({ onRead });

    act(() => {
      store.push({ id: 'reopened', date: DATE, title: 'Reopened toast' });
    });

    const toastElement = screen.getByRole('alertdialog');

    await user.click(toastElement);
    expect(onRead).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().items[0]?.read).toBe(true);

    act(() => {
      store.replaceItems([
        { id: 'reopened', date: DATE, title: 'Reopened toast', read: false },
      ]);
    });

    expect(store.getSnapshot().items[0]?.read).toBe(false);
    expect(screen.getByRole('alertdialog')).toBe(toastElement);

    await user.click(toastElement);
    expect(onRead).toHaveBeenCalledTimes(2);
    expect(store.getSnapshot().items[0]?.read).toBe(true);

    act(() => {
      store.dispose();
    });
  });

  it('marks the entry read once when clicking or keyboard-activating a Koobiq Button in toast actions', async () => {
    const onRead = vi.fn();

    render(<ToastProvider />);

    const store = createNotificationCenterStore({ onRead });

    act(() => {
      store.push({
        id: 'action-1',
        date: DATE,
        title: 'With action',
        actions: <Button variant="theme-transparent">Undo</Button>,
      });
    });

    await user.click(screen.getByRole('button', { name: 'Undo' }));

    expect(onRead).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().items[0]?.read).toBe(true);

    act(() => {
      store.push({
        id: 'action-2',
        date: DATE,
        title: 'Keyboard action',
        actions: <Button variant="theme-transparent">Approve</Button>,
      });
    });

    const approve = screen.getByRole('button', { name: 'Approve' });

    act(() => approve.focus());
    await user.keyboard('{Enter}');

    expect(onRead).toHaveBeenCalledTimes(2);
    expect(store.getSnapshot().items[1]?.read).toBe(true);

    act(() => {
      store.dispose();
    });
  });

  it('marks an entry read before a keyboard-activated toast action clears the toast', async () => {
    const onRead = vi.fn();

    render(<ToastProvider />);

    const store = createNotificationCenterStore({ onRead });

    act(() => {
      store.push({
        id: 'dismiss-action',
        date: DATE,
        title: 'Keyboard dismiss',
        actions: (
          <Button variant="theme-transparent" onPress={() => toast.clear()}>
            Dismiss
          </Button>
        ),
      });
    });

    const dismiss = screen.getByRole('button', { name: 'Dismiss' });

    act(() => dismiss.focus());
    await user.keyboard(' ');

    act(() => {
      vi.advanceTimersByTime(0);
    });

    expect(onRead).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().items[0]?.read).toBe(true);

    expect(screen.getByRole('alertdialog')).toHaveAttribute(
      'data-transition',
      'exiting'
    );

    act(() => {
      vi.runAllTimers();
    });

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    act(() => {
      store.dispose();
    });
  });

  it('does not mark an entry read when its toast is dismissed before the action keyup', () => {
    const onRead = vi.fn();

    render(<ToastProvider />);

    const store = createNotificationCenterStore({ onRead });

    act(() => {
      store.push({
        id: 'dismissed-early',
        date: DATE,
        title: 'Dismissed before keyup',
        actions: <Button variant="theme-transparent">Review</Button>,
      });
    });

    const review = screen.getByRole('button', { name: 'Review' });

    act(() => review.focus());
    fireEvent.keyDown(review, { key: ' ' });

    act(() => {
      toast.clear();
    });

    fireEvent.keyUp(review, { key: ' ' });

    act(() => {
      vi.runAllTimers();
    });

    expect(onRead).not.toHaveBeenCalled();
    expect(store.getSnapshot().items[0]?.read).toBe(false);

    act(() => {
      store.dispose();
    });
  });

  it('marks an explicitly dismissed toast as read before closing it', async () => {
    const onRead = vi.fn();

    render(<ToastProvider />);

    const store = createNotificationCenterStore({ onRead });

    act(() => {
      store.push({ id: 'n1', date: DATE, title: 'Dismiss me' });
    });

    const toastElement = screen.getByRole('alertdialog');
    const closeButton = screen.getByRole('button', { name: 'Close' });

    await user.click(closeButton);

    expect(onRead).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().items[0]?.read).toBe(true);
    expect(toastElement).toHaveAttribute('data-transition', 'exiting');

    fireEvent.click(toastElement);
    expect(onRead).toHaveBeenCalledTimes(1);

    act(() => {
      store.dispose();
    });
  });

  it('leaves the entry unread and read count zero when the toast times out', () => {
    const onRead = vi.fn();

    render(<ToastProvider />);

    const store = createNotificationCenterStore({ onRead });

    act(() => {
      store.push({ id: 'n1', date: DATE, title: 'Expiring toast' });
    });

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(5100);
    });

    expect(onRead).not.toHaveBeenCalled();
    expect(store.getSnapshot().items[0]?.read).toBe(false);
    expect(store.getSnapshot().lastRead).toBeNull();
    expect(store.getSnapshot().unreadCount).toBe('1');

    act(() => {
      store.dispose();
    });
  });

  it('ignores a late click from an exiting toast after its ID is reused', async () => {
    const onRead = vi.fn();

    render(<ToastProvider />);

    const store = createNotificationCenterStore({ onRead });

    act(() => {
      store.push({ id: 'n1', date: DATE, title: 'Old toast' });
    });

    await user.click(screen.getByRole('button', { name: 'Close' }));
    onRead.mockClear();

    act(() => {
      store.remove('n1');
      store.push({ id: 'n1', date: DATE, title: 'New toast' });
    });

    const exitingToast = screen
      .getByText('Old toast')
      .closest('[role="alertdialog"]');

    expect(exitingToast).toHaveAttribute('data-transition', 'exiting');

    fireEvent.click(exitingToast as HTMLElement);

    expect(onRead).not.toHaveBeenCalled();
    expect(store.getSnapshot().items).toHaveLength(1);
    expect(store.getSnapshot().items[0]?.read).toBe(false);

    await user.click(screen.getByText('New toast'));
    expect(onRead).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().items[0]?.read).toBe(true);

    act(() => {
      store.dispose();
    });
  });

  it('dispose closes only its own toasts without marking them read', async () => {
    const onReadA = vi.fn();
    const onReadB = vi.fn();

    render(<ToastProvider />);

    const storeA = createNotificationCenterStore({ onRead: onReadA });
    const storeB = createNotificationCenterStore({ onRead: onReadB });

    act(() => {
      storeA.push({ id: 'shared', date: DATE, title: 'Toast A' });
      storeB.push({ id: 'shared', date: DATE, title: 'Toast B' });
    });

    expect(screen.getAllByRole('alertdialog')).toHaveLength(2);

    act(() => {
      storeA.dispose();
    });

    const toastA = screen.getByText('Toast A').closest('[role="alertdialog"]');
    const toastB = screen.getByText('Toast B').closest('[role="alertdialog"]');

    expect(toastA).toHaveAttribute('data-transition', 'exiting');
    expect(toastB).not.toHaveAttribute('data-transition', 'exiting');
    expect(onReadA).not.toHaveBeenCalled();
    expect(onReadB).not.toHaveBeenCalled();

    await user.click(toastB as HTMLElement);
    expect(onReadB).toHaveBeenCalledTimes(1);

    act(() => {
      storeB.dispose();
    });
  });

  it('keeps the queued toast content when history title and actions refresh', () => {
    render(<ToastProvider />);

    const store = createNotificationCenterStore();

    act(() => {
      store.push({
        id: 'n1',
        date: DATE,
        title: 'Original title',
        actions: <button type="button">Original action</button>,
      });
    });

    act(() => {
      store.replaceItems([
        {
          id: 'n1',
          date: DATE,
          title: 'Updated title',
          actions: <button type="button">Updated action</button>,
        },
      ]);
    });

    expect(store.getSnapshot().items[0]?.title).toBe('Updated title');
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Original title');

    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'Original action'
    );

    expect(screen.queryByText('Updated title')).toBeNull();

    act(() => {
      store.dispose();
    });
  });

  it('keeps the internal read seam out of the public ToastProvider barrel', () => {
    expect('addReadableToast' in ToastBarrel).toBe(false);
    expect(ToastBarrel.ToastProvider).toBe(ToastProvider);
    expect(ToastBarrel.toast).toBe(toast);
    expect(ToastBarrel.getToastQueue).toBeTypeOf('function');
  });
});
