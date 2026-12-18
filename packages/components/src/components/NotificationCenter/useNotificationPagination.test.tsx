import { StrictMode, useRef } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Provider } from '../Provider';

import { NotificationCenter } from './NotificationCenter';
import { createStore } from './store';
import type {
  NotificationCenterSnapshot,
  NotificationCenterStore,
} from './types';
import { useNotificationCenter } from './useNotificationCenter';
import {
  isNearEnd,
  useNotificationPagination,
} from './useNotificationPagination';

const DATE = '2025-10-01T12:00:00.000Z';

type Geometry = {
  clientHeight: number;
  scrollHeight: number;
  scrollTop: number;
};

const SHORT_LIST: Geometry = {
  clientHeight: 200,
  scrollHeight: 150,
  scrollTop: 0,
};

const setGeometry = (element: HTMLElement, geometry: Geometry) => {
  Object.defineProperty(element, 'clientHeight', {
    configurable: true,
    value: geometry.clientHeight,
  });

  Object.defineProperty(element, 'scrollHeight', {
    configurable: true,
    value: geometry.scrollHeight,
  });

  Object.defineProperty(element, 'scrollTop', {
    configurable: true,
    value: geometry.scrollTop,
  });
};

type HarnessProps = {
  store: NotificationCenterStore;
  offset?: number;
  disableAnimations?: boolean;
  geometry?: Geometry;
};

const PaginationHarness = ({
  store,
  offset = 0,
  disableAnimations = false,
  geometry = SHORT_LIST,
}: HarnessProps) => {
  const snapshot: NotificationCenterSnapshot = useNotificationCenter(store);
  const listRef = useRef<HTMLDivElement | null>(null);

  const { onScroll } = useNotificationPagination({
    listRef,
    store,
    snapshot,
    offset,
    disableAnimations,
  });

  return (
    <div
      ref={(node) => {
        listRef.current = node;

        if (node && !node.dataset.geometryReady) {
          setGeometry(node, geometry);
          node.dataset.geometryReady = 'true';
        }
      }}
      data-testid="list"
      tabIndex={-1}
      onScroll={onScroll}
    />
  );
};

const flushFrames = () => {
  act(() => {
    vi.advanceTimersByTime(32);
  });
};

describe('isNearEnd', () => {
  it('measures only laid-out lists with a 2 px sub-pixel tolerance', () => {
    expect(
      isNearEnd({ clientHeight: 0, scrollHeight: 0, scrollTop: 0 }, 0)
    ).toBe(false);

    expect(
      isNearEnd({ clientHeight: 200, scrollHeight: 300, scrollTop: 98 }, 0)
    ).toBe(true);

    expect(
      isNearEnd({ clientHeight: 200, scrollHeight: 300, scrollTop: 95 }, 0)
    ).toBe(false);

    expect(
      isNearEnd({ clientHeight: 200, scrollHeight: 300, scrollTop: 50 }, 100)
    ).toBe(true);
  });
});

describe('useNotificationPagination', () => {
  class ResizeObserverMock implements ResizeObserver {
    callback: ResizeObserverCallback;
    observe = vi.fn<(target: Element) => void>();
    unobserve = vi.fn<(target: Element) => void>();
    disconnect = vi.fn<() => void>();

    constructor(callback: ResizeObserverCallback) {
      this.callback = callback;
      resizeObservers.add(this);
    }
  }

  const resizeObservers = new Set<ResizeObserverMock>();

  beforeEach(() => {
    vi.useFakeTimers();
    resizeObservers.clear();

    vi.stubGlobal('ResizeObserver', ResizeObserverMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('requests a short first page and a short follow-up after loading settles without duplicate measurements', () => {
    const onNextPage = vi.fn();

    const store = createStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
      onNextPage: () => {
        onNextPage();
        store.setLoadingMore(true);
      },
    });

    render(<PaginationHarness store={store} />);

    flushFrames();
    expect(onNextPage).toHaveBeenCalledTimes(1);
    expect(resizeObservers.size).toBeGreaterThan(0);

    // Scrolling while the first page is still loading must not emit again.
    fireEvent.scroll(screen.getByTestId('list'));
    flushFrames();
    expect(onNextPage).toHaveBeenCalledTimes(1);

    // A short follow-up page still leaves the list at the bottom: settling
    // the loading flag must measure once and request the next page.
    act(() => {
      store.replaceItems([
        { id: 'n1', date: DATE, title: 'First' },
        { id: 'n2', date: DATE, title: 'Second' },
      ]);

      store.setLoadingMore(false);
    });

    flushFrames();
    expect(onNextPage).toHaveBeenCalledTimes(2);

    // Repeated measurements without a new commit or threshold transition
    // (extra scroll events, resize notifications, re-renders) stay idle.
    fireEvent.scroll(screen.getByTestId('list'));
    fireEvent.scroll(screen.getByTestId('list'));

    for (const observer of resizeObservers) {
      observer.callback([], observer);
    }

    flushFrames();
    expect(onNextPage).toHaveBeenCalledTimes(2);
  });

  it('does not rearm a settled short page on read or silent-mode commits, but still chains page progress', () => {
    const onNextPage = vi.fn();

    const store = createStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
      onNextPage: () => {
        onNextPage();
      },
    });

    render(<PaginationHarness store={store} />);

    flushFrames();
    expect(onNextPage).toHaveBeenCalledTimes(1);

    act(() => store.markRead('n1'));
    flushFrames();

    act(() => store.setSilentMode(true));
    flushFrames();

    act(() => store.setSilentMode(false));
    flushFrames();

    fireEvent.scroll(screen.getByTestId('list'));
    flushFrames();

    expect(onNextPage).toHaveBeenCalledTimes(1);

    act(() => {
      store.setLoadingMore(true);

      store.replaceItems([
        { id: 'n1', date: DATE, title: 'First' },
        { id: 'n2', date: DATE, title: 'Second' },
      ]);

      store.setLoadingMore(false);
    });

    flushFrames();
    expect(onNextPage).toHaveBeenCalledTimes(2);
  });

  it('requests only when scrolled inside the threshold and rearms after leaving and reentering it', () => {
    const onNextPage = vi.fn();

    const store = createStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
      onNextPage,
    });

    render(
      <PaginationHarness
        store={store}
        offset={20}
        geometry={{ clientHeight: 200, scrollHeight: 600, scrollTop: 0 }}
      />
    );

    flushFrames();
    expect(onNextPage).not.toHaveBeenCalled();

    const list = screen.getByTestId('list');

    // 25 px gap exceeds offset (20) + tolerance (2).
    setGeometry(list, {
      clientHeight: 200,
      scrollHeight: 600,
      scrollTop: 375,
    });

    fireEvent.scroll(list);
    flushFrames();
    expect(onNextPage).not.toHaveBeenCalled();

    // 18 px gap is inside offset + tolerance.
    setGeometry(list, {
      clientHeight: 200,
      scrollHeight: 600,
      scrollTop: 382,
    });

    fireEvent.scroll(list);
    flushFrames();
    expect(onNextPage).toHaveBeenCalledTimes(1);

    // Leaving the threshold and coming back rearms the request even when
    // the callback made no store changes.
    setGeometry(list, {
      clientHeight: 200,
      scrollHeight: 600,
      scrollTop: 100,
    });

    fireEvent.scroll(list);
    flushFrames();

    // A commit while away from the bottom must not request a page.
    act(() => store.markRead('n1'));
    flushFrames();
    expect(onNextPage).toHaveBeenCalledTimes(1);

    setGeometry(list, {
      clientHeight: 200,
      scrollHeight: 600,
      scrollTop: 400,
    });

    fireEvent.scroll(list);
    flushFrames();
    expect(onNextPage).toHaveBeenCalledTimes(2);
  });

  it.each([
    [
      'hasMore=false',
      (store: NotificationCenterStore) => store.setHasMore(false),
    ],
    [
      'full loader',
      (store: NotificationCenterStore) => store.setLoadingMode(true),
    ],
    [
      'full error',
      (store: NotificationCenterStore) => store.setErrorMode(true),
    ],
    [
      'bottom loader',
      (store: NotificationCenterStore) => store.setLoadingMore(true),
    ],
    [
      'bottom error',
      (store: NotificationCenterStore) => store.setLoadMoreErrorMode(true),
    ],
  ])('does not request a page for %s', (_label, block) => {
    const onNextPage = vi.fn();

    const store = createStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
      onNextPage,
    });

    block(store);
    render(<PaginationHarness store={store} />);
    flushFrames();

    fireEvent.scroll(screen.getByTestId('list'));
    flushFrames();

    expect(onNextPage).not.toHaveBeenCalled();
  });

  it.each([
    [
      'loadingMode',
      (store: NotificationCenterStore) => store.setLoadingMode(true),
      (store: NotificationCenterStore) => store.setLoadingMode(false),
    ],
    [
      'hasMore',
      (store: NotificationCenterStore) => store.setHasMore(false),
      (store: NotificationCenterStore) => store.setHasMore(true),
    ],
    [
      'loadMoreErrorMode',
      (store: NotificationCenterStore) => store.setLoadMoreErrorMode(true),
      (store: NotificationCenterStore) => store.setLoadMoreErrorMode(false),
    ],
  ])(
    're-arms pagination when %s restores eligibility on a settled short list',
    (_label, block, clear) => {
      const onNextPage = vi.fn();

      const store = createStore({
        initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
        onNextPage,
      });

      block(store);
      render(<PaginationHarness store={store} />);
      flushFrames();
      expect(onNextPage).not.toHaveBeenCalled();

      act(() => clear(store));
      flushFrames();
      expect(onNextPage).toHaveBeenCalledTimes(1);
    }
  );

  it('resets pagination history and cancels a pending frame when the store changes', () => {
    const nextA = vi.fn();
    const nextB = vi.fn();
    const storeA = createStore({ onNextPage: nextA });
    const storeB = createStore({ onNextPage: nextB });

    const { rerender } = render(<PaginationHarness store={storeA} />);

    flushFrames();
    expect(nextA).toHaveBeenCalledTimes(1);

    rerender(<PaginationHarness store={storeB} />);
    flushFrames();

    expect(nextA).toHaveBeenCalledTimes(1);
    expect(nextB).toHaveBeenCalledTimes(1);
  });

  it('stays idle without an onNextPage handler or before the list is laid out', () => {
    const noHandlerStore = createStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    const first = render(<PaginationHarness store={noHandlerStore} />);
    flushFrames();
    fireEvent.scroll(screen.getByTestId('list'));
    flushFrames();
    first.unmount();

    const onNextPage = vi.fn();
    const zeroHeightStore = createStore({ onNextPage });

    render(
      <PaginationHarness
        store={zeroHeightStore}
        geometry={{ clientHeight: 0, scrollHeight: 0, scrollTop: 0 }}
      />
    );

    flushFrames();
    fireEvent.scroll(screen.getByTestId('list'));
    flushFrames();

    expect(onNextPage).not.toHaveBeenCalled();
  });

  it('measures again when the list receives a size after mount', () => {
    const onNextPage = vi.fn();
    const store = createStore({ onNextPage });

    render(
      <PaginationHarness
        store={store}
        geometry={{ clientHeight: 0, scrollHeight: 0, scrollTop: 0 }}
      />
    );

    flushFrames();
    expect(onNextPage).not.toHaveBeenCalled();

    const list = screen.getByTestId('list');

    setGeometry(list, SHORT_LIST);

    act(() => {
      for (const observer of resizeObservers) {
        observer.callback([], observer);
      }
    });

    flushFrames();
    expect(onNextPage).toHaveBeenCalledTimes(1);
  });

  it('cancels a queued measurement and disconnects observers on unmount', () => {
    const onNextPage = vi.fn();
    const store = createStore({ onNextPage });

    const view = render(<PaginationHarness store={store} />);

    expect(vi.getTimerCount()).toBeGreaterThan(0);
    view.unmount();
    flushFrames();

    expect(onNextPage).not.toHaveBeenCalled();

    for (const observer of resizeObservers) {
      expect(observer.disconnect).toHaveBeenCalled();
    }
  });

  it('requests once under StrictMode effect replay', () => {
    const onNextPage = vi.fn();
    const store = createStore({ onNextPage });

    render(
      <StrictMode>
        <PaginationHarness store={store} />
      </StrictMode>
    );

    flushFrames();
    expect(onNextPage).toHaveBeenCalledTimes(1);
  });

  it('requests the next page when retry synchronously settles a short cached page before the first frame', () => {
    const onNextPage = vi.fn();

    const store = createStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
      onNextPage: () => {
        onNextPage();

        if (onNextPage.mock.calls.length === 1) {
          store.setLoadingMore(true);

          store.replaceItems([
            { id: 'n1', date: DATE, title: 'First' },
            { id: 'n2', date: DATE, title: 'Second' },
          ]);

          store.setLoadingMore(false);
        }
      },
    });

    store.setLoadMoreErrorMode(true);

    render(
      <Provider locale="en-US">
        <NotificationCenter store={store} timeZone="UTC" />
      </Provider>
    );

    const list = screen.getByTestId('kbq-notification-center-container');
    setGeometry(list, SHORT_LIST);
    flushFrames();
    expect(onNextPage).not.toHaveBeenCalled();

    act(() => {
      fireEvent.click(
        screen.getByTestId('kbq-notification-center-load-more-retry-button')
      );

      fireEvent.scroll(list);
    });

    expect(store.getSnapshot().loadMoreErrorMode).toBe(false);
    expect(store.getSnapshot().loadingMore).toBe(false);
    expect(document.activeElement).toBe(list);

    flushFrames();
    expect(onNextPage).toHaveBeenCalledTimes(2);
  });

  it('does not request again when a read update lands between retry and measurement', () => {
    const onNextPage = vi.fn();

    const store = createStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
      onNextPage,
    });

    store.setLoadMoreErrorMode(true);

    render(
      <Provider locale="en-US">
        <NotificationCenter store={store} timeZone="UTC" />
      </Provider>
    );

    const list = screen.getByTestId('kbq-notification-center-container');
    setGeometry(list, SHORT_LIST);
    flushFrames();
    expect(onNextPage).not.toHaveBeenCalled();

    act(() => {
      fireEvent.click(
        screen.getByTestId('kbq-notification-center-load-more-retry-button')
      );

      fireEvent.scroll(list);
    });

    expect(onNextPage).toHaveBeenCalledTimes(1);

    act(() => store.markRead('n1'));
    flushFrames();

    expect(onNextPage).toHaveBeenCalledTimes(1);
  });

  it('reveals fresh bottom footer flags on the list only and respects reduced motion', () => {
    const scrollTo = vi.fn();

    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      writable: true,
      value: scrollTo,
    });

    const store = createStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    // An error flag left over before the panel mounts starts at the top.
    store.setLoadMoreErrorMode(true);

    const view = render(
      <Provider locale="en-US">
        <NotificationCenter store={store} timeZone="UTC" />
      </Provider>
    );

    const list = screen.getByTestId('kbq-notification-center-container');
    setGeometry(list, { clientHeight: 200, scrollHeight: 900, scrollTop: 0 });

    flushFrames();
    expect(scrollTo).not.toHaveBeenCalled();

    // Starting a fresh bottom load scrolls the list even when the error
    // flag underneath was already set.
    act(() => {
      store.setLoadingMore(true);
    });

    flushFrames();

    expect(scrollTo).toHaveBeenLastCalledWith({
      top: 900,
      behavior: 'smooth',
    });

    // Stopping the spinner only unmasks the already-set error: no scroll.
    scrollTo.mockClear();

    act(() => {
      store.setLoadingMore(false);
    });

    flushFrames();
    expect(scrollTo).not.toHaveBeenCalled();

    // Reduced motion switches programmatic scrolling to instant.
    scrollTo.mockClear();

    vi.mocked(window.matchMedia).mockImplementation((query) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    act(() => {
      store.setLoadMoreErrorMode(false);
    });

    flushFrames();

    act(() => {
      store.setLoadingMore(true);
    });

    flushFrames();

    expect(scrollTo).toHaveBeenLastCalledWith({
      top: 900,
      behavior: 'instant',
    });

    view.unmount();
  });

  it('uses instant scrolling when animations are disabled', () => {
    const scrollTo = vi.fn();

    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      writable: true,
      value: scrollTo,
    });

    const store = createStore({
      initialItems: [{ id: 'n1', date: DATE, title: 'First' }],
    });

    render(
      <Provider locale="en-US">
        <NotificationCenter store={store} timeZone="UTC" disableAnimations />
      </Provider>
    );

    const list = screen.getByTestId('kbq-notification-center-container');
    setGeometry(list, { clientHeight: 200, scrollHeight: 900, scrollTop: 0 });

    act(() => store.setLoadingMore(true));
    flushFrames();

    expect(scrollTo).toHaveBeenLastCalledWith({
      top: 900,
      behavior: 'instant',
    });
  });
});
