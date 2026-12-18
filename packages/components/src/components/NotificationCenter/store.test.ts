import { createElement } from 'react';

import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import {
  createStore,
  getStoreActions,
  type NotificationToastBridge,
} from './store';
import type {
  NotificationCenterDeleteEvent,
  NotificationCenterEntry,
  NotificationCenterItem,
} from './types';
import { useNotificationCenter } from './useNotificationCenter';

const DATE = '2025-10-01';

const makeItems = (count: number, prefix = 'n'): NotificationCenterItem[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `${prefix}${index + 1}`,
    date: DATE,
  }));

describe('NotificationCenter store', () => {
  it('has defaults and subscribes without mutating frozen inputs', () => {
    const first = Object.freeze({ id: 'n1', date: DATE });
    const second = Object.freeze({ date: DATE, read: true });
    const initialItems = Object.freeze([first, second]);
    const store = createStore({ initialItems });
    const listener = vi.fn();

    const snapshot = store.getSnapshot();

    expect(store.subscribe(listener)).toBeTypeOf('function');
    expect(listener).not.toHaveBeenCalled();
    expect(store.getSnapshot()).toBe(snapshot);
    expect(snapshot.lastRead).toBeNull();
    expect(snapshot.hasMore).toBe(true);
    expect(snapshot.silentMode).toBe(false);
    expect(snapshot.loadingMode).toBe(false);
    expect(snapshot.errorMode).toBe(false);
    expect(snapshot.loadingMore).toBe(false);
    expect(snapshot.loadMoreErrorMode).toBe(false);
    expect(snapshot.items).toHaveLength(2);
    expect(snapshot.items[0]).toMatchObject({ id: 'n1', read: false });
    expect(snapshot.items[1]).toMatchObject({ read: true });
    expect(snapshot.items[1]?.id).toBeTruthy();
    expect(snapshot.unreadCount).toBe('1');
    expect(first).toEqual({ id: 'n1', date: DATE });
    expect(second).toEqual({ date: DATE, read: true });
    expect(initialItems).toHaveLength(2);

    const unsubscribe = store.subscribe(listener);

    store.markRead('n1');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(snapshot.items[0]?.read).toBe(false);

    unsubscribe();
    store.markRead('n1');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('formats 0, 99 and 100 unread', () => {
    const store = createStore();

    expect(store.getSnapshot().unreadCount).toBe('');

    store.replaceItems(makeItems(99));
    expect(store.getSnapshot().unreadCount).toBe('99');

    store.push({ id: 'n100', date: DATE });
    expect(store.getSnapshot().unreadCount).toBe('99+');

    store.markRead('n100');
    expect(store.getSnapshot().unreadCount).toBe('99');
  });

  it('isolates two stores even with equal IDs', () => {
    const first = createStore({ initialItems: [{ id: 'n1', date: DATE }] });
    const second = createStore({ initialItems: [{ id: 'n1', date: DATE }] });

    first.markRead('n1');
    first.remove('n1');

    expect(first.getSnapshot().items).toHaveLength(0);
    expect(second.getSnapshot().items).toHaveLength(1);
    expect(second.getSnapshot().items[0]?.read).toBe(false);
    expect(second.getSnapshot().unreadCount).toBe('1');
  });

  it('keeps references and IDs through duplicate pushes, reordering and replacement', () => {
    const a = { id: 'a', date: DATE };
    const b = { date: '2025-10-02' };
    const store = createStore({ initialItems: [a, b] });
    const listener = vi.fn();

    store.subscribe(listener);

    const initial = store.getSnapshot();
    const [entryA, entryB] = initial.items;

    expect(entryA?.id).toBe('a');
    expect(entryB?.id).toBeTruthy();
    expect(entryB?.id).not.toBe('a');

    store.push(a);
    expect(store.getSnapshot()).toBe(initial);
    expect(listener).not.toHaveBeenCalled();

    store.replaceItems([b, b, a]);
    const reordered = store.getSnapshot();

    expect(reordered.items).toEqual([entryB, entryA]);
    expect(initial.items).toEqual([entryA, entryB]);

    store.push({ id: entryB?.id, date: '2025-10-03', title: 'Claiming ID' });
    const afterCollision = store.getSnapshot();

    expect(afterCollision.items).toHaveLength(3);
    expect(afterCollision.items[0]).toBe(entryB);
    expect(afterCollision.items[1]).toBe(entryA);
    expect(afterCollision.items[2]?.id).not.toBe(entryB?.id);

    store.replaceItems([{ date: '2025-10-04' }, b, { ...a, title: 'Updated' }]);
    const refreshed = store.getSnapshot();

    expect(refreshed.items[0]?.id).toBeTruthy();
    expect(refreshed.items[1]).toBe(entryB);
    expect(refreshed.items[2]).toMatchObject({ id: 'a', title: 'Updated' });
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('reserves explicit IDs before generating IDs for new entries', () => {
    const generated = createStore({ initialItems: [{ date: DATE }] });
    const candidate = generated.getSnapshot().items[0]?.id;

    const store = createStore();

    store.replaceItems([{ date: '2025-10-02' }, { id: candidate, date: DATE }]);

    expect(store.getSnapshot().items[0]?.id).not.toBe(candidate);
    expect(store.getSnapshot().items[1]?.id).toBe(candidate);
  });

  it('preserves a read on ordinary refresh', () => {
    const item = { id: 'n1', date: '2025-10-01' };
    const onRead = vi.fn();
    const store = createStore({ initialItems: [item], onRead });

    store.markRead('n1');
    store.replaceItems([{ ...item }]);
    expect(store.getSnapshot().items[0]?.read).toBe(true);
    expect(store.getSnapshot().unreadCount).toBe('');

    store.replaceItems([{ ...item, read: false }]);
    expect(store.getSnapshot().unreadCount).toBe('1');
    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('reads by live entry ownership rather than a reused ID', () => {
    const onRead = vi.fn();

    const store = createStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'Original' }],
      onRead,
    });

    const original = store.getSnapshot().items[0] as NotificationCenterEntry;

    store.remove('n1');
    store.push({ id: 'n1', date: DATE, title: 'Replacement' });

    const replacement = store.getSnapshot().items[0] as NotificationCenterEntry;

    expect(replacement).not.toBe(original);

    getStoreActions(store).readItem(original);
    expect(store.getSnapshot().items[0]?.read).toBe(false);
    expect(onRead).not.toHaveBeenCalled();

    getStoreActions(store).readItem(replacement);
    expect(store.getSnapshot().items[0]?.read).toBe(true);
    expect(onRead).toHaveBeenCalledTimes(1);
  });

  it('reads the live record when its captured entry was refreshed', () => {
    const store = createStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'Original' }],
    });

    const original = store.getSnapshot().items[0] as NotificationCenterEntry;

    store.replaceItems([{ id: 'n1', date: DATE, title: 'Updated' }]);

    expect(store.getSnapshot().items[0]).not.toBe(original);

    getStoreActions(store).readItem(original);
    expect(store.getSnapshot().items[0]?.read).toBe(true);
  });

  it('keeps snapshot and row identity when a refresh omits read after markRead', () => {
    const item = { id: 'n1', date: DATE, title: 'Title' };
    const store = createStore({ initialItems: [item] });
    const listener = vi.fn();

    store.markRead('n1');

    const readSnapshot = store.getSnapshot();
    const readEntry = readSnapshot.items[0] as NotificationCenterEntry;

    store.subscribe(listener);

    store.replaceItems([{ ...item }]);
    store.replaceItems([{ id: 'n1', date: DATE, title: 'Title' }]);

    expect(listener).not.toHaveBeenCalled();
    expect(store.getSnapshot()).toBe(readSnapshot);
    expect(store.getSnapshot().items[0]).toBe(readEntry);
    expect(store.getSnapshot().unreadCount).toBe('');

    store.replaceItems([{ ...item, read: false }]);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot()).not.toBe(readSnapshot);
    expect(store.getSnapshot().items[0]?.read).toBe(false);
    expect(store.getSnapshot().unreadCount).toBe('1');
  });

  it('emits nothing for absent single, group and all removal', () => {
    const onDelete = vi.fn();
    const store = createStore({ onDelete });
    const listener = vi.fn();

    store.subscribe(listener);

    const empty = store.getSnapshot();

    store.remove('missing');
    store.removeGroup([]);
    store.removeAll();

    expect(store.getSnapshot()).toBe(empty);
    expect(listener).not.toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();

    store.push({ id: 'n1', date: DATE });

    const live = store.getSnapshot();
    const removed = live.items[0] as NotificationCenterEntry;

    store.remove('n1');
    listener.mockClear();
    onDelete.mockClear();

    const afterRemoval = store.getSnapshot();

    store.remove('n1');
    store.removeGroup([removed]);
    store.removeAll();

    expect(store.getSnapshot()).toBe(afterRemoval);
    expect(listener).not.toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('closes detached toasts even when a subscriber throws during removal or replacement', () => {
    const bridge: NotificationToastBridge = {
      show: vi.fn((item) => `toast-${item.id}`),
      close: vi.fn(),
    };

    const store = createStore({}, bridge);

    const listener = () => {
      throw new Error('subscriber failed');
    };

    store.push({ id: 'a', date: DATE });
    const unsubscribeRemoval = store.subscribe(listener);

    expect(() => store.remove('a')).toThrow('subscriber failed');
    unsubscribeRemoval();

    expect(bridge.close).toHaveBeenCalledWith('toast-a');

    store.push({ id: 'b', date: DATE });
    const unsubscribeReplacement = store.subscribe(listener);

    expect(() => store.replaceItems([])).toThrow('subscriber failed');
    unsubscribeReplacement();

    expect(bridge.close).toHaveBeenCalledWith('toast-b');
  });

  it('still emits onDelete when onRead throws during readAndRemove', () => {
    const onRead = vi.fn(() => {
      throw new Error('read failed');
    });

    const onDelete = vi.fn();

    const store = createStore({
      initialItems: [{ id: 'n1', date: DATE }],
      onRead,
      onDelete,
    });

    const item = store.getSnapshot().items[0] as NotificationCenterEntry;

    expect(() => getStoreActions(store).readAndRemove(item)).toThrow(
      'read failed'
    );

    expect(onDelete).toHaveBeenCalledWith({
      type: 'item',
      items: [expect.objectContaining({ id: 'n1', read: true })],
    });

    expect(store.getSnapshot().items).toHaveLength(0);

    expect(store.getSnapshot().lastRead).toMatchObject({
      id: 'n1',
      read: true,
    });
  });

  it('does not let a stale group delete a reused ID but removes live members', () => {
    const onDelete = vi.fn();

    const store = createStore({
      initialItems: [
        { id: 'n1', date: DATE },
        { id: 'n2', date: DATE },
      ],
      onDelete,
    });

    const staleGroup = store.getSnapshot().items;
    const liveN2 = staleGroup[1] as NotificationCenterEntry;

    store.remove('n1');
    store.push({ id: 'n1', date: '2025-10-03' });

    const newN1 = store.getSnapshot().items[1] as NotificationCenterEntry;

    expect(newN1.id).toBe('n1');
    store.removeGroup(staleGroup);

    expect(store.getSnapshot().items).toEqual([newN1]);

    expect(onDelete).toHaveBeenLastCalledWith({
      type: 'group',
      items: [liveN2],
    });

    expect(onDelete).toHaveBeenCalledTimes(2);
  });

  it('does not let a stale normalized entry own a new lifetime', () => {
    const onDelete = vi.fn();

    const store = createStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
      onDelete,
    });

    const old = store.getSnapshot().items[0] as NotificationCenterEntry;

    store.remove('n1');
    onDelete.mockClear();
    store.push(old);

    const replacement = store.getSnapshot().items[0] as NotificationCenterEntry;

    expect(replacement).not.toBe(old);
    expect(replacement.id).toBe('n1');

    store.removeGroup([old]);
    expect(store.getSnapshot().items).toEqual([replacement]);
    expect(onDelete).not.toHaveBeenCalled();

    getStoreActions(store).readAndRemove(old);
    expect(store.getSnapshot().items).toEqual([replacement]);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('keeps canonical entry ownership when replaceItems reuses input and normalized references', () => {
    const onDelete = vi.fn();
    const original = { id: 'n1', date: DATE, title: 'First' };
    const store = createStore({ initialItems: [original], onDelete });
    const normalized = store.getSnapshot().items[0] as NotificationCenterEntry;

    store.replaceItems([original, normalized]);
    expect(store.getSnapshot().items.length).toBeGreaterThan(1);

    store.remove('n1');

    expect(store.getSnapshot().items.some((item) => item.id === 'n1')).toBe(
      false
    );

    expect(onDelete).toHaveBeenCalledWith({
      type: 'item',
      items: [normalized],
    });
  });

  it('publishes before callbacks so reentrant commands keep payloads and order', () => {
    const events: string[] = [];

    const store = createStore({
      initialItems: [
        { id: 'n1', date: DATE },
        { id: 'n2', date: DATE },
      ],
      onRead: (entry) => {
        events.push(`read:${entry.id}:${entry.read}`);
      },
      onDelete: (event: NotificationCenterDeleteEvent) => {
        events.push(
          `delete:${event.type}:${event.items.map((item) => item.id).join(',')}`
        );

        events.push(`remaining:${store.getSnapshot().items.length}`);

        if (event.items[0]?.id === 'n1') {
          store.remove('n2');
        }
      },
    });

    store.markRead('n1');
    store.remove('n1');

    expect(events).toEqual([
      'read:n1:true',
      'delete:item:n1',
      'remaining:1',
      'delete:item:n2',
      'remaining:0',
    ]);
  });

  it('notifies an empty snapshot once on dispose and ignores later commands', () => {
    const onRead = vi.fn();
    const onDelete = vi.fn();

    const store = createStore({
      initialItems: [{ id: 'n1', date: DATE }],
      onRead,
      onDelete,
    });

    const snapshots: unknown[] = [];

    store.subscribe(() => {
      snapshots.push(store.getSnapshot());
    });

    store.dispose();
    store.dispose();

    expect(snapshots).toHaveLength(1);

    expect(store.getSnapshot()).toMatchObject({
      items: [],
      lastRead: null,
      unreadCount: '',
      hasMore: true,
    });

    store.push({ id: 'n2', date: DATE });
    store.markRead('n1');
    store.removeAll();
    store.setLoadingMode(true);

    expect(snapshots).toHaveLength(1);
    expect(store.getSnapshot().loadingMode).toBe(false);
    expect(onRead).not.toHaveBeenCalled();
    expect(onDelete).not.toHaveBeenCalled();

    const lateListener = vi.fn();

    store.subscribe(lateListener)();
    store.markRead('n1');
    expect(lateListener).not.toHaveBeenCalled();
  });

  it('coordinates toast lifecycle without marking replacements read', () => {
    const lifecycles: Array<{
      onRead(): void;
      onClose(): void;
    }> = [];

    const bridge: NotificationToastBridge = {
      show: vi.fn((_, lifecycle) => {
        lifecycles.push(lifecycle);

        return `toast-${lifecycles.length}`;
      }),
      close: vi.fn(),
    };

    const onRead = vi.fn();

    const store = createStore(
      {
        initialItems: [{ id: 'existing', date: DATE }],
        onRead,
      },
      bridge
    );

    store.markRead('existing');
    expect(bridge.show).not.toHaveBeenCalled();
    onRead.mockClear();

    store.setSilentMode(true);
    store.push({ id: 'quiet', date: DATE });
    expect(bridge.show).not.toHaveBeenCalled();

    store.setSilentMode(false);
    store.push({ id: 'n1', date: DATE });
    expect(bridge.show).toHaveBeenCalledTimes(1);

    const firstToast = lifecycles[0] as {
      onRead(): void;
      onClose(): void;
    };

    firstToast.onRead();
    firstToast.onRead();
    expect(onRead).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().lastRead?.id).toBe('n1');

    firstToast.onClose();
    expect(bridge.close).not.toHaveBeenCalled();

    store.push({ id: 'n2', date: DATE });

    const secondToast = lifecycles[1] as {
      onRead(): void;
      onClose(): void;
    };

    store.hideToast('n2');
    expect(bridge.close).toHaveBeenCalledWith('toast-2');

    secondToast.onRead();
    expect(onRead).toHaveBeenCalledTimes(1);

    store.push({ id: 'n3', date: DATE });

    const thirdToast = lifecycles[2] as {
      onRead(): void;
      onClose(): void;
    };

    store.remove('n3');
    expect(bridge.close).toHaveBeenCalledWith('toast-3');

    thirdToast.onRead();
    expect(onRead).toHaveBeenCalledTimes(1);

    store.push({ id: 'n3', date: DATE });

    const replacementToast = lifecycles[3] as {
      onRead(): void;
      onClose(): void;
    };

    replacementToast.onRead();
    expect(onRead).toHaveBeenCalledTimes(2);
    expect(store.getSnapshot().lastRead?.read).toBe(true);
  });

  it('readAndRemove publishes once, updates lastRead before callbacks and orders events', () => {
    const calls: string[] = [];

    const store = createStore({
      initialItems: [
        { id: 'n1', date: DATE },
        { id: 'n2', date: DATE },
      ],
      onRead: (entry) => {
        expect(store.getSnapshot().lastRead).toBe(entry);
        calls.push(`read:${entry.id}`);
      },
      onDelete: (event) => {
        if (event.items[0]?.id !== 'n3') {
          expect(store.getSnapshot().lastRead?.id).toBe(event.items[0]?.id);
        }

        calls.push(`delete:${event.items.map((item) => item.id).join(',')}`);
      },
    });

    const actions = getStoreActions(store);
    const listener = vi.fn();

    store.subscribe(listener);

    const [n1, n2] = store.getSnapshot().items;

    actions.readAndRemove(n1 as NotificationCenterEntry);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(calls).toEqual(['read:n1', 'delete:n1']);
    expect(store.getSnapshot().items).toEqual([n2]);

    expect(store.getSnapshot().lastRead).toMatchObject({
      id: 'n1',
      read: true,
    });

    const lastReadAfterN1 = store.getSnapshot().lastRead;

    actions.readAndRemove(n2 as NotificationCenterEntry);

    expect(listener).toHaveBeenCalledTimes(2);

    expect(store.getSnapshot().lastRead).toMatchObject({
      id: 'n2',
      read: true,
    });

    expect(store.getSnapshot().lastRead).not.toBe(lastReadAfterN1);

    store.push({ id: 'n3', date: DATE, read: true });

    const readN3 = store.getSnapshot().items[0] as NotificationCenterEntry;

    actions.readAndRemove(readN3);

    expect(listener).toHaveBeenCalledTimes(4);
    expect(store.getSnapshot().lastRead?.id).toBe('n2');

    expect(calls).toEqual([
      'read:n1',
      'delete:n1',
      'read:n2',
      'delete:n2',
      'delete:n3',
    ]);

    store.remove('n3');
    actions.readAndRemove(n1 as NotificationCenterEntry);

    expect(calls).toEqual([
      'read:n1',
      'delete:n1',
      'read:n2',
      'delete:n2',
      'delete:n3',
    ]);

    expect(store.getSnapshot().items).toEqual([]);
  });

  it('publishes before closing toasts so reentrant pushes during replaceItems and removeAll are not lost', () => {
    const closedKeys: string[] = [];
    let reenter = false;

    const bridge: NotificationToastBridge = {
      show: vi.fn((item) => `toast-${item.id}`),
      close: vi.fn((key) => {
        closedKeys.push(key);

        if (reenter) {
          reenter = false;
          store.push({ id: `reentrant-${key}`, date: DATE });
        }
      }),
    };

    const store = createStore({}, bridge);

    store.push({ id: 'a', date: DATE });
    reenter = true;
    store.replaceItems([]);

    expect(closedKeys).toEqual(['toast-a']);

    expect(store.getSnapshot().items.map((item) => item.id)).toEqual([
      'reentrant-toast-a',
    ]);

    expect(store.getSnapshot().unreadCount).toBe('1');

    const survivor = store.getSnapshot().items[0];

    store.push(survivor!);
    expect(store.getSnapshot().items).toHaveLength(1);
    expect(bridge.show).toHaveBeenCalledTimes(2);

    reenter = true;
    store.removeAll();

    expect(closedKeys).toEqual(['toast-a', 'toast-reentrant-toast-a']);

    expect(store.getSnapshot().items.map((item) => item.id)).toEqual([
      'reentrant-toast-reentrant-toast-a',
    ]);

    expect(bridge.show).toHaveBeenCalledTimes(3);
  });

  it('closes a toast key allocated after its pending handle was hidden reentrantly', () => {
    const bridge: NotificationToastBridge = {
      show: vi.fn((item) => {
        store.hideToast(item.id);

        return 'toast-a';
      }),
      close: vi.fn(),
    };

    const store = createStore({}, bridge);

    store.push({ id: 'a', date: DATE });

    expect(bridge.show).toHaveBeenCalledTimes(1);
    expect(bridge.close).toHaveBeenCalledWith('toast-a');
  });

  it('maps ID-matched fresh objects to the live lifetime on unchanged and changed refreshes', () => {
    const bridge: NotificationToastBridge = {
      show: vi.fn(() => 'toast-a'),
      close: vi.fn(),
    };

    const initial = { id: 'a', date: DATE, title: 'Hello' };
    const store = createStore({ initialItems: [initial] }, bridge);

    const unchangedFresh = { id: 'a', date: DATE, title: 'Hello' };

    store.replaceItems([unchangedFresh]);
    const unchangedSnapshot = store.getSnapshot();

    store.push(unchangedFresh);

    expect(store.getSnapshot()).toBe(unchangedSnapshot);
    expect(store.getSnapshot().items).toHaveLength(1);
    expect(bridge.show).not.toHaveBeenCalled();

    const changedFresh = { id: 'a', date: DATE, title: 'Updated' };

    store.replaceItems([changedFresh]);
    const changedSnapshot = store.getSnapshot();

    expect(changedSnapshot.items[0]?.title).toBe('Updated');

    store.push(changedFresh);

    expect(store.getSnapshot()).toBe(changedSnapshot);
    expect(store.getSnapshot().items).toHaveLength(1);
    expect(bridge.show).not.toHaveBeenCalled();
  });

  it('exposes pagination availability and reload requests', () => {
    const onNextPage = vi.fn();
    const onReload = vi.fn();
    const store = createStore({ onNextPage, onReload });

    expect(getStoreActions(store).canRequestNextPage).toBe(true);

    getStoreActions(store).requestNextPage();
    getStoreActions(store).requestReload();
    expect(onNextPage).toHaveBeenCalledTimes(1);
    expect(onReload).toHaveBeenCalledTimes(1);

    store.setLoadingMore(true);
    expect(getStoreActions(store).canRequestNextPage).toBe(false);

    store.setLoadingMore(false);
    store.setHasMore(false);
    expect(getStoreActions(store).canRequestNextPage).toBe(false);

    store.setHasMore(true);
    store.setLoadMoreErrorMode(true);
    expect(getStoreActions(store).canRequestNextPage).toBe(false);

    store.setLoadMoreErrorMode(false);
    store.setErrorMode(true);
    expect(getStoreActions(store).canRequestNextPage).toBe(false);

    store.setErrorMode(false);
    store.setLoadingMode(true);
    expect(getStoreActions(store).canRequestNextPage).toBe(false);

    store.setLoadingMode(false);
    store.dispose();
    getStoreActions(store).requestNextPage();
    expect(onNextPage).toHaveBeenCalledTimes(1);

    const withoutNextPage = createStore();

    expect(getStoreActions(withoutNextPage).canRequestNextPage).toBe(false);
  });

  it('creates and reads a stable snapshot on the server without DOM globals', () => {
    const store = createStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'Server item' }],
    });

    function Badge() {
      const { unreadCount, items } = useNotificationCenter(store);

      return createElement('span', null, `${items.length}:${unreadCount}`);
    }

    expect(renderToString(createElement(Badge))).toBe('<span>1:1</span>');
  });
});
