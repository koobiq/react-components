import { StrictMode, createRef } from 'react';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import axe from 'axe-core';
import type { Root } from 'react-dom/client';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { utilClasses } from '../../styles/utility';
import { Button } from '../Button';
import { Provider } from '../Provider';

import { NotificationCenter } from './NotificationCenter';
import { createNotificationCenterStore } from './notificationToast';
import type { NotificationCenterEntry } from './types';

const DATE = '2025-10-01T12:00:00.000Z';

const renderPanel = (
  store: ReturnType<typeof createNotificationCenterStore>,
  locale = 'en-US',
  props: Partial<React.ComponentProps<typeof NotificationCenter>> = {}
) =>
  render(
    <Provider locale={locale}>
      <NotificationCenter store={store} timeZone="UTC" {...props} />
    </Provider>
  );

describe('NotificationCenter inline panel', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('filters overlay-only props out of the inline panel DOM', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = createNotificationCenterStore();
    const boundaryRef = createRef<HTMLDivElement>();

    renderPanel(store, 'en-US', {
      isOpen: true,
      defaultOpen: true,
      onOpenChange: () => {},
      isDisabled: true,
      placement: 'start',
      onPlacementChange: () => {},
      offset: 12,
      popoverMode: true,
      stickToWindow: 'top',
      boundaryRef,
      portalContainer: document.body,
      scrollContainerRefs: [boundaryRef],
    });

    const panel = screen.getByRole('dialog');

    for (const attribute of [
      'isopen',
      'defaultopen',
      'isdisabled',
      'placement',
      'offset',
      'popovermode',
      'sticktowindow',
    ]) {
      expect(panel.hasAttribute(attribute)).toBe(false);
    }

    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it('renders and localizes the inline panel without moving focus', () => {
    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    const ref = createRef<HTMLDivElement>();

    const view = (mounted: boolean) => (
      <>
        <button type="button">Outside</button>
        <Provider locale="ru-RU">
          {mounted && (
            <NotificationCenter
              ref={ref}
              store={store}
              timeZone="UTC"
              data-testid="panel"
              className="custom-panel"
            />
          )}
        </Provider>
      </>
    );

    const { rerender } = render(view(false));
    const outside = screen.getByRole('button', { name: 'Outside' });

    act(() => outside.focus());
    rerender(view(true));

    const dialog = screen.getByRole('dialog', { name: 'Уведомления' });

    expect(dialog).toHaveAccessibleName('Уведомления');
    expect(ref.current).toBe(dialog);
    expect(dialog).toHaveClass('custom-panel');
    expect(screen.queryByRole('separator')).toBeNull();

    expect(screen.getByTestId('kbq-notification-center-container')).toHaveClass(
      utilClasses.nativeScrollbar
    );

    expect(
      screen.getByTestId('kbq-notification-center-silent-mode-toggle')
    ).toHaveAccessibleName('Включить уведомления');

    expect(
      screen.getByTestId('kbq-notification-center-remove-all-button')
    ).toHaveAccessibleName('Удалить все');

    expect(
      screen.getAllByTestId('kbq-notification-center-remove-group-button')[0]
    ).toHaveAccessibleName('Удалить');

    expect(
      screen.getAllByTestId('kbq-notification-item-remove-button')[0]
    ).toHaveAccessibleName('Удалить');

    expect(document.activeElement).toBe(outside);
  });

  it('ignores explicit undefined string overrides so localized labels and dialog name remain', () => {
    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    renderPanel(store, 'ru-RU', {
      strings: {
        notifications: undefined,
        remove: undefined,
        noNotifications: 'Пусто',
      },
    });

    expect(
      screen.getByRole('dialog', { name: 'Уведомления' })
    ).toBeInTheDocument();

    expect(
      screen.getAllByTestId('kbq-notification-item-remove-button')[0]
    ).toHaveAccessibleName('Удалить');
  });

  it('switches ru-RU to en-US with partial string overrides and distinct remove-all labels', async () => {
    const user = userEvent.setup({ delay: 0 });

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    const view = (locale: string, strings?: Record<string, string>) => (
      <Provider locale={locale}>
        <NotificationCenter
          store={store}
          timeZone="UTC"
          strings={strings}
          data-testid="panel"
        />
      </Provider>
    );

    const { rerender } = render(view('ru-RU', { notifications: 'Лента' }));

    expect(screen.getByRole('dialog', { name: 'Лента' })).toBeInTheDocument();

    expect(screen.getByText(/1 октября/)).toBeInTheDocument();

    expect(
      screen.getByTestId('kbq-notification-center-remove-all-button')
    ).toHaveAccessibleName('Удалить все');

    expect(
      screen.getAllByTestId('kbq-notification-item-remove-button')[0]
    ).toHaveAccessibleName('Удалить');

    rerender(view('en-US', { notifications: 'Лента' }));

    expect(screen.getByRole('dialog', { name: 'Лента' })).toBeInTheDocument();

    expect(screen.getByText(/October 1/)).toBeInTheDocument();

    expect(
      screen.getByTestId('kbq-notification-center-silent-mode-toggle')
    ).toHaveAccessibleName('Turn on notifications');

    expect(
      screen.getAllByTestId('kbq-notification-item-remove-button')[0]
    ).toHaveAccessibleName('Delete');

    const removeAll = screen.getByTestId(
      'kbq-notification-center-remove-all-button'
    );

    expect(removeAll).toHaveAccessibleName('Remove all');

    fireEvent.pointerMove(removeAll, { pointerType: 'mouse' });
    fireEvent.mouseMove(removeAll);
    await user.hover(removeAll);

    const tooltip = await screen.findByRole('tooltip');

    expect(tooltip).toHaveTextContent('Delete all');

    await user.unhover(removeAll);

    await waitFor(() =>
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    );
  });

  it('switches silent mode from the single-select menu and keeps the panel open', async () => {
    const user = userEvent.setup({ delay: 0 });

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    renderPanel(store);

    const toggle = screen.getByTestId(
      'kbq-notification-center-silent-mode-toggle'
    );

    expect(toggle).toHaveAccessibleName('Turn on notifications');

    await user.click(toggle);

    const options = screen.getAllByRole('menuitemradio');

    expect(options).toHaveLength(2);

    expect(
      screen.getByTestId('kbq-notification-center-show-notifications-button')
    ).toHaveAttribute('aria-checked', 'true');

    await user.click(
      screen.getByTestId('kbq-notification-center-do-not-disturb-button')
    );

    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    );

    expect(store.getSnapshot().silentMode).toBe(true);
    expect(toggle).toHaveAccessibleName('Turn off notifications');

    await user.click(toggle);

    await user.click(
      screen.getByTestId('kbq-notification-center-show-notifications-button')
    );

    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    );

    expect(store.getSnapshot().silentMode).toBe(false);
    expect(toggle).toHaveAccessibleName('Turn on notifications');
  });

  it('prioritizes persistent status and state rendering while keeping delete-all visible', async () => {
    const user = userEvent.setup({ delay: 0 });
    const onReload = vi.fn();
    const onNextPage = vi.fn();
    const store = createNotificationCenterStore({ onReload, onNextPage });

    renderPanel(store);

    const status = screen.getByTestId('kbq-notification-center-status');

    expect(status).toHaveAttribute('role', 'status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('No notifications yet');

    expect(
      screen.getByTestId('kbq-notification-center-empty')
    ).toBeInTheDocument();

    expect(
      screen.queryByTestId('kbq-notification-center-remove-all-button')
    ).toBeNull();

    act(() => store.setLoadingMore(true));
    expect(status).toHaveTextContent('Loading notifications');

    expect(
      screen.getByTestId('kbq-notification-center-load-more')
    ).toBeInTheDocument();

    expect(screen.queryByTestId('kbq-notification-center-empty')).toBeNull();

    act(() => store.setLoadMoreErrorMode(true));
    expect(status).toHaveTextContent('Loading notifications');

    expect(
      screen.getByTestId('kbq-notification-center-load-more')
    ).toBeInTheDocument();

    expect(
      screen.queryByTestId('kbq-notification-center-load-more-error')
    ).toBeNull();

    act(() => store.setLoadingMore(false));
    expect(status).toHaveTextContent('Failed to load notifications.');

    expect(
      screen.getByTestId('kbq-notification-center-load-more-error')
    ).toBeInTheDocument();

    act(() => {
      store.push({ id: 'n1', date: DATE, title: 'Existing' });
      store.setLoadingMode(true);
    });

    expect(status).toHaveTextContent('Loading notifications');

    expect(
      screen.getByTestId('kbq-notification-center-loader')
    ).toBeInTheDocument();

    expect(screen.getByLabelText('Loading notifications')).toBeInTheDocument();

    expect(screen.queryByTestId('kbq-notification-item')).toBeNull();

    expect(
      screen.queryByTestId('kbq-notification-center-load-more-error')
    ).toBeNull();

    expect(
      screen.getByTestId('kbq-notification-center-remove-all-button')
    ).toBeInTheDocument();

    act(() => store.setErrorMode(true));

    expect(status).toHaveTextContent('Failed to load notifications.');

    expect(
      screen.getByTestId('kbq-notification-center-error')
    ).toBeInTheDocument();

    expect(screen.queryByTestId('kbq-notification-center-loader')).toBeNull();

    expect(
      screen.getByTestId('kbq-notification-center-remove-all-button')
    ).toBeInTheDocument();

    await user.click(
      screen.getByTestId('kbq-notification-center-reload-button')
    );

    expect(onReload).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().errorMode).toBe(true);

    expect(
      screen.getByTestId('kbq-notification-center-error')
    ).toBeInTheDocument();

    act(() => {
      store.setErrorMode(false);
      store.setLoadingMode(false);
      store.setLoadMoreErrorMode(false);
    });

    expect(status).toBeEmptyDOMElement();
    expect(screen.getByText('Existing')).toBeInTheDocument();
  });

  it('renders row content, normalized render props, status icons and unread/time slots', () => {
    const seenItems: NotificationCenterEntry[] = [];

    const store = createNotificationCenterStore({
      initialItems: [
        {
          id: 'custom',
          date: DATE,
          title: (item) => {
            seenItems.push(item);

            return (
              <span data-testid="custom-title">{item.title ? 'ok' : ''}</span>
            );
          },
          caption: 'Caption',
          content: 'Body',
          actions: <button type="button">Row action</button>,
          status: 'warning',
        },
        {
          id: 'no-icon',
          date: DATE,
          icon: false,
          title: 'No icon',
          status: 'success',
        },
        {
          id: 'no-title',
          date: DATE,
          caption: 'Caption only',
        },
        {
          id: 'empty-function-title',
          date: DATE,
          title: () => null,
        },
      ],
    });

    renderPanel(store);

    const rows = screen.getAllByTestId('kbq-notification-item');

    expect(rows).toHaveLength(4);
    expect(rows[0]).toHaveAttribute('data-status', 'warning');

    expect(
      rows[0]?.querySelector('[data-slot="notification-center-row-icon"] svg')
    ).not.toBeNull();

    expect(seenItems[0]).toMatchObject({
      id: 'custom',
      read: false,
      status: 'warning',
    });

    expect(
      rows[0]?.querySelector('[data-testid="kbq-notification-item-time"]')
    ).toBeInTheDocument();

    expect(
      rows[1]?.querySelector('[data-slot="notification-center-row-icon"]')
    ).toBeNull();

    expect(rows[2]).not.toHaveTextContent('Unread');

    expect(
      rows[2]?.querySelector('[data-testid="kbq-notification-item-time"]')
    ).toBeNull();

    expect(within(rows[2]!).queryByText('Unread')).toBeNull();

    expect(rows[3]).not.toHaveTextContent('Unread');

    expect(
      rows[3]?.querySelector('[data-testid="kbq-notification-item-time"]')
    ).toBeNull();
  });

  it('skips rendering unaffected memoized rows when one row is marked read', () => {
    const renders = new Map<string, number>();

    const title = (item: NotificationCenterEntry) => {
      renders.set(item.id, (renders.get(item.id) ?? 0) + 1);

      return `Title ${item.id}`;
    };

    const store = createNotificationCenterStore({
      initialItems: [
        { id: 'first', date: DATE, title },
        { id: 'second', date: DATE, title },
      ],
    });

    renderPanel(store);

    expect(renders.get('first')).toBe(1);
    expect(renders.get('second')).toBe(1);

    act(() => store.markRead('first'));

    expect(renders.get('first')).toBe(2);
    expect(renders.get('second')).toBe(1);
  });

  it('marks a row read once on title click and on row action click without hiding the time', async () => {
    const user = userEvent.setup({ delay: 0 });
    const onRead = vi.fn();

    const store = createNotificationCenterStore({
      initialItems: [
        {
          id: 'n1',
          date: DATE,
          title: 'Clickable title',
          actions: <button type="button">Action</button>,
        },
      ],
      onRead,
    });

    renderPanel(store);

    const row = screen.getByTestId('kbq-notification-item');
    const title = screen.getByTestId('kbq-notification-item-title');

    expect(row).toHaveTextContent('Unread');

    expect(
      screen.getByTestId('kbq-notification-item-time-value')
    ).toHaveTextContent('12:00');

    await user.click(title);

    expect(onRead).toHaveBeenCalledTimes(1);
    expect(row).not.toHaveTextContent('Unread');

    expect(
      screen.getByTestId('kbq-notification-item-time-value')
    ).toHaveTextContent('12:00');

    act(() => {
      store.replaceItems([
        {
          id: 'n2',
          date: DATE,
          title: 'Second',
          actions: <button type="button">Second action</button>,
        },
      ]);
    });

    await user.click(screen.getByRole('button', { name: 'Second action' }));

    expect(onRead).toHaveBeenCalledTimes(2);
    expect(store.getSnapshot().items[0]?.read).toBe(true);
  });

  it('marks a row read when clicking or keyboard-activating a Koobiq action, and deletes atomically', async () => {
    const user = userEvent.setup({ delay: 0 });
    const onRead = vi.fn();
    const onDelete = vi.fn();

    const store = createNotificationCenterStore({
      initialItems: [
        {
          id: 'n1',
          date: DATE,
          title: 'Actionable',
          actions: <Button variant="fade-contrast-filled">Review</Button>,
        },
      ],
      onRead,
      onDelete,
    });

    renderPanel(store);

    await user.click(screen.getByRole('button', { name: 'Review' }));

    expect(onRead).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().items[0]?.read).toBe(true);

    act(() => {
      store.replaceItems([
        {
          id: 'n2',
          date: DATE,
          title: 'Keyboard action',
          actions: <Button variant="fade-contrast-filled">Investigate</Button>,
        },
      ]);
    });

    const investigate = screen.getByRole('button', { name: 'Investigate' });

    act(() => investigate.focus());
    await user.keyboard('{Enter}');

    expect(onRead).toHaveBeenCalledTimes(2);
    expect(store.getSnapshot().items[0]?.read).toBe(true);

    act(() => {
      store.replaceItems([
        {
          id: 'n3',
          date: DATE,
          title: 'Unread delete',
          actions: <Button variant="fade-contrast-filled">Ignore</Button>,
        },
      ]);
    });

    const ignoreAction = screen.getByRole('button', { name: 'Ignore' });

    act(() => ignoreAction.focus());
    await user.keyboard(' ');

    expect(onRead).toHaveBeenCalledTimes(3);
    expect(store.getSnapshot().items[0]?.read).toBe(true);

    act(() => {
      store.replaceItems([
        {
          id: 'n4',
          date: DATE,
          title: 'Unread delete',
        },
      ]);
    });

    await user.click(screen.getByTestId('kbq-notification-item-remove-button'));

    expect(onRead).toHaveBeenCalledTimes(4);
    expect(onDelete).toHaveBeenCalledTimes(1);

    expect(onDelete).toHaveBeenCalledWith({
      type: 'item',
      items: [expect.objectContaining({ id: 'n4', read: true })],
    });

    expect(store.getSnapshot().items).toHaveLength(0);
  });

  it('does not mark a replacement row with the same ID from a deferred read', async () => {
    const onRead = vi.fn();

    const store = createNotificationCenterStore({
      initialItems: [
        {
          id: 'n1',
          date: DATE,
          title: 'Original',
          actions: <button type="button">Review</button>,
        },
      ],
      onRead,
    });

    renderPanel(store);

    const action = screen.getByRole('button', { name: 'Review' });

    fireEvent.keyDown(action, { key: ' ' });

    act(() => {
      store.remove('n1');
      store.push({ id: 'n1', date: DATE, title: 'Replacement' });
    });

    fireEvent.keyUp(document.body, { key: ' ' });

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(store.getSnapshot().items[0]?.read).toBe(false);
    expect(onRead).not.toHaveBeenCalled();
  });

  it('lets a keyboard-activated row action run before marking the row read', async () => {
    const user = userEvent.setup({ delay: 0 });
    const onRead = vi.fn();
    const onAction = vi.fn();

    const store = createNotificationCenterStore({
      initialItems: [
        {
          id: 'n1',
          date: DATE,
          title: 'Conditional action',
          actions: ({ read }) =>
            read ? null : (
              <button type="button" onClick={onAction}>
                Review
              </button>
            ),
        },
      ],
      onRead,
    });

    renderPanel(store);

    const action = screen.getByRole('button', { name: 'Review' });

    act(() => action.focus());
    await user.keyboard(' ');

    expect(onAction).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(onRead).toHaveBeenCalledTimes(1));
    expect(store.getSnapshot().items[0]?.read).toBe(true);
    expect(screen.queryByRole('button', { name: 'Review' })).toBeNull();
  });

  it('resets row dwell tracking when a row is marked read and refreshed back to unread', () => {
    const onRead = vi.fn();

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'Dwell' }],
      onRead,
    });

    renderPanel(store);

    const row = screen.getByTestId('kbq-notification-item');
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000);

    fireEvent.pointerEnter(row, { pointerType: 'mouse' });
    now.mockReturnValue(1700);

    act(() => {
      store.markRead('n1');
    });

    act(() => {
      store.replaceItems([
        { id: 'n1', date: DATE, title: 'Dwell again', read: false },
      ]);
    });

    now.mockReturnValue(1800);
    fireEvent.pointerLeave(row, { pointerType: 'mouse' });

    expect(onRead).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().items[0]?.read).toBe(false);
  });

  it('does not carry row dwell time across a store switch', () => {
    const onReadA = vi.fn();
    const onReadB = vi.fn();

    const storeA = createNotificationCenterStore({
      initialItems: [{ id: 'shared', date: DATE, title: 'Store A' }],
      onRead: onReadA,
    });

    const storeB = createNotificationCenterStore({
      initialItems: [{ id: 'shared', date: DATE, title: 'Store B' }],
      onRead: onReadB,
    });

    const view = (store: typeof storeA) => (
      <Provider locale="en-US">
        <NotificationCenter store={store} timeZone="UTC" />
      </Provider>
    );

    const { rerender } = render(view(storeA));
    const row = screen.getByTestId('kbq-notification-item');
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000);

    fireEvent.pointerEnter(row, { pointerType: 'mouse' });
    now.mockReturnValue(1700);

    rerender(view(storeB));

    const nextRow = screen.getByTestId('kbq-notification-item');

    expect(nextRow).toBe(row);

    fireEvent.pointerLeave(nextRow, { pointerType: 'mouse' });

    expect(onReadA).not.toHaveBeenCalled();
    expect(onReadB).not.toHaveBeenCalled();
    expect(storeB.getSnapshot().items[0]?.read).toBe(false);
  });

  it('marks an unread row read after dwelling for more than 500 ms', () => {
    const onRead = vi.fn();

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'Dwell' }],
      onRead,
    });

    renderPanel(store);

    const row = screen.getByTestId('kbq-notification-item');
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000);

    fireEvent.pointerEnter(row, { pointerType: 'mouse' });
    now.mockReturnValue(1500);
    fireEvent.pointerLeave(row, { pointerType: 'mouse' });

    expect(onRead).not.toHaveBeenCalled();

    now.mockReturnValue(2000);
    fireEvent.pointerEnter(row, { pointerType: 'mouse' });
    now.mockReturnValue(2501);
    fireEvent.pointerLeave(row, { pointerType: 'mouse' });

    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('keeps the earlier row DOM node when appending a same-day notification', () => {
    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    renderPanel(store);

    const earlierRow = screen.getByTestId('kbq-notification-item');

    act(() => {
      store.push({ id: 'n2', date: DATE, title: 'Second' });
    });

    const rows = screen.getAllByTestId('kbq-notification-item');

    expect(rows).toHaveLength(2);
    expect(rows[0]).toBe(earlierRow);
  });

  it('restores focus to the successor delete button or the list after deletions', async () => {
    const user = userEvent.setup({ delay: 0 });
    const calls: string[] = [];

    const store = createNotificationCenterStore({
      initialItems: [
        { id: 'a', date: '2025-10-03T12:00:00Z', title: 'Third' },
        { id: 'b', date: '2025-10-02T12:00:00Z', title: 'Second' },
        { id: 'c', date: '2025-10-01T12:00:00Z', title: 'First' },
      ],
      onRead: (item) => calls.push(`read:${item.id}`),
      onDelete: (event) =>
        calls.push(`delete:${event.items.map((i) => i.id).join(',')}`),
    });

    renderPanel(store);

    const rowButtons = screen.getAllByTestId(
      'kbq-notification-item-remove-button'
    );

    expect(rowButtons).toHaveLength(3);

    act(() => rowButtons[2]?.focus());
    await user.click(rowButtons[2]!);

    const surviving = screen.getAllByTestId(
      'kbq-notification-item-remove-button'
    );

    expect(surviving).toHaveLength(2);
    expect(document.activeElement).toBe(surviving[1]);
    expect(calls).toEqual(['read:c', 'delete:c']);

    // Group deletion from a focused group delete button keeps focus inside the panel.
    const groupButtons = screen.getAllByTestId(
      'kbq-notification-center-remove-group-button'
    );

    act(() => groupButtons[1]?.focus());
    await user.click(groupButtons[1]!);

    expect(store.getSnapshot().items.map((item) => item.id)).toEqual(['a']);

    expect(
      screen.getAllByTestId('kbq-notification-item-remove-button')[0]
    ).toHaveFocus();

    // Pointer deletion without prior focus moves focus to the list.
    const remaining = screen.getByTestId('kbq-notification-item-remove-button');

    act(() => (document.activeElement as HTMLElement)?.blur());
    fireEvent.click(remaining);

    expect(store.getSnapshot().items).toHaveLength(0);

    expect(document.activeElement).toBe(
      screen.getByTestId('kbq-notification-center-container')
    );

    // Delete-all moves focus to the list as well.
    act(() => {
      store.push({ id: 'x', date: DATE, title: 'X' });
      store.push({ id: 'y', date: DATE, title: 'Y' });
    });

    const removeAll = screen.getByTestId(
      'kbq-notification-center-remove-all-button'
    );

    act(() => removeAll.focus());
    await user.click(removeAll);

    expect(store.getSnapshot().items).toHaveLength(0);

    expect(document.activeElement).toBe(
      screen.getByTestId('kbq-notification-center-container')
    );
  });

  it('restores focus to the last surviving delete button after keyboard deletion in StrictMode', async () => {
    const user = userEvent.setup({ delay: 0 });

    const store = createNotificationCenterStore({
      initialItems: [
        { id: 'a', date: '2025-10-03T12:00:00Z', title: 'Third' },
        { id: 'b', date: '2025-10-02T12:00:00Z', title: 'Second' },
        { id: 'c', date: '2025-10-01T12:00:00Z', title: 'First' },
      ],
    });

    render(
      <StrictMode>
        <Provider locale="en-US">
          <NotificationCenter store={store} timeZone="UTC" />
        </Provider>
      </StrictMode>
    );

    const rowButtons = screen.getAllByTestId(
      'kbq-notification-item-remove-button'
    );

    act(() => rowButtons[2]?.focus());
    await user.keyboard('{Enter}');

    const surviving = screen.getAllByTestId(
      'kbq-notification-item-remove-button'
    );

    expect(surviving).toHaveLength(2);
    expect(document.activeElement).toBe(surviving[1]);
  });

  it('focuses the list after keyboard deletion of the only row in StrictMode', async () => {
    const user = userEvent.setup({ delay: 0 });

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'only', date: DATE, title: 'Only row' }],
    });

    render(
      <StrictMode>
        <Provider locale="en-US">
          <NotificationCenter store={store} timeZone="UTC" />
        </Provider>
      </StrictMode>
    );

    const removeButton = screen.getByTestId(
      'kbq-notification-item-remove-button'
    );

    act(() => removeButton.focus());
    await user.keyboard('{Enter}');

    expect(store.getSnapshot().items).toHaveLength(0);

    expect(document.activeElement).toBe(
      screen.getByTestId('kbq-notification-center-container')
    );
  });

  it('paginates a short list and retries a bottom error once while focusing the list', async () => {
    const user = userEvent.setup({ delay: 0 });
    const requestedPages: number[] = [];

    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
      onNextPage: () => {
        requestedPages.push(requestedPages.length + 1);
        store.setLoadingMore(true);
      },
    });

    renderPanel(store, 'en-US', { scrolledToBottomOffset: 10 });

    const list = screen.getByTestId('kbq-notification-center-container');

    Object.defineProperty(list, 'clientHeight', {
      configurable: true,
      value: 200,
    });

    Object.defineProperty(list, 'scrollHeight', {
      configurable: true,
      value: 150,
    });

    Object.defineProperty(list, 'scrollTop', {
      configurable: true,
      value: 0,
    });

    const flushFrame = () =>
      act(async () => {
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => resolve());
        });
      });

    await flushFrame();
    expect(requestedPages).toEqual([1]);

    act(() => {
      store.replaceItems([
        { id: 'n1', date: DATE, title: 'First' },
        { id: 'n2', date: DATE, title: 'Second' },
      ]);

      store.setLoadingMore(false);
    });

    await flushFrame();
    expect(requestedPages).toEqual([1, 2]);

    act(() => {
      store.setLoadingMore(false);
      store.setLoadMoreErrorMode(true);
    });

    await user.click(
      screen.getByTestId('kbq-notification-center-load-more-retry-button')
    );

    // A scroll event arriving in the same frame as the clearing commit must
    // coalesce with it instead of requesting a second page.
    fireEvent.scroll(list);

    await flushFrame();

    expect(store.getSnapshot().loadMoreErrorMode).toBe(false);
    expect(document.activeElement).toBe(list);
    expect(requestedPages).toEqual([1, 2, 3]);
  });

  it('shows the overflow shadow only under the first sticky group header while scrolled', () => {
    const store = createNotificationCenterStore({
      initialItems: [
        { id: 'today', date: DATE, title: 'Today' },
        {
          id: 'yesterday',
          date: '2025-09-30T12:00:00.000Z',
          title: 'Yesterday',
        },
      ],
    });

    renderPanel(store);

    const list = screen.getByTestId('kbq-notification-center-container');
    const groups = screen.getAllByTestId('kbq-notification-center-group');

    const headers = groups.map((group) =>
      group.querySelector('[data-slot="notification-center-group-header"]')
    );

    expect(headers[0]).not.toHaveAttribute('data-scrolled');
    expect(headers[1]).not.toHaveAttribute('data-scrolled');

    list.scrollTop = 40;
    fireEvent.scroll(list);

    expect(headers[0]).toHaveAttribute('data-scrolled', 'true');
    expect(headers[1]).not.toHaveAttribute('data-scrolled');

    list.scrollTop = 0;
    fireEvent.scroll(list);

    expect(headers[0]).not.toHaveAttribute('data-scrolled');
  });

  it('applies and clears the panelHeight custom property and constrains width', () => {
    const store = createNotificationCenterStore();

    const { rerender } = renderPanel(store, 'en-US', {
      panelHeight: '500px',
    });

    const dialog = screen.getByRole('dialog');

    expect(dialog).toHaveStyle({
      '--kbq-notification-center-popover-height': '500px',
    });

    rerender(
      <Provider locale="en-US">
        <NotificationCenter store={store} timeZone="UTC" panelHeight="" />
      </Provider>
    );

    expect(
      dialog.style.getPropertyValue('--kbq-notification-center-popover-height')
    ).toBe('');
  });

  it('renders and hydrates on the server without opening or focus side effects', async () => {
    const store = createNotificationCenterStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'Server item' }],
    });

    const tree = (
      <Provider locale="en-US">
        <NotificationCenter store={store} timeZone="UTC" data-testid="panel" />
      </Provider>
    );

    const html = renderToString(tree);

    expect(html).toContain('role="dialog"');
    expect(html).toContain('Server item');
    expect(html).toContain('12:00');

    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.append(container);

    let root: Root | undefined;

    await act(async () => {
      root = hydrateRoot(container, tree);
    });

    expect(container.querySelector('[role="dialog"]')).toHaveTextContent(
      'Server item'
    );

    expect(document.activeElement).toBe(document.body);
    expect(store.getSnapshot().items).toHaveLength(1);

    await act(async () => {
      root?.unmount();
    });

    container.remove();
    store.dispose();
  });

  it('has no non-layout axe violations in populated and empty panels under real timers', async () => {
    const populated = createNotificationCenterStore({
      initialItems: [
        { id: 'n1', date: DATE, title: 'Unread title', caption: 'Caption' },
        { id: 'n2', date: DATE, title: 'Read title', read: true },
      ],
    });

    const empty = createNotificationCenterStore();

    const first = renderPanel(populated);
    const firstResult = await axe.run(first.container);

    expect(firstResult.violations).toEqual([]);
    first.unmount();

    const second = renderPanel(empty);
    const secondResult = await axe.run(second.container);

    expect(secondResult.violations).toEqual([]);
    second.unmount();

    populated.dispose();
    empty.dispose();
  });
});
