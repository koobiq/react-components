'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';

import { useIsomorphicEffect, useMutableRef } from '@koobiq/react-core';

import { getStoreActions } from './store';
import type {
  NotificationCenterEntry,
  NotificationCenterSnapshot,
  NotificationCenterStore,
} from './types';

/** Absorbs sub-pixel rounding of `scrollHeight` / `clientHeight` at fractional zoom. */
const SCROLL_BOTTOM_TOLERANCE = 2;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export type UseNotificationPaginationOptions = {
  listRef: RefObject<HTMLDivElement | null>;
  store: NotificationCenterStore;
  snapshot: NotificationCenterSnapshot;
  offset: number;
  disableAnimations: boolean;
};

export type NotificationPaginationHandlers = {
  onScroll(): void;
  retry(): void;
};

export function isNearEnd(
  metrics: Pick<HTMLElement, 'scrollHeight' | 'scrollTop' | 'clientHeight'>,
  offset: number
): boolean {
  // An unlaid-out container has no bottom to reach.
  if (metrics.clientHeight <= 0) {
    return false;
  }

  return (
    metrics.scrollHeight - metrics.scrollTop - metrics.clientHeight <=
    offset + SCROLL_BOTTOM_TOLERANCE
  );
}

const getScrollBehavior = (disableAnimations: boolean): ScrollBehavior => {
  if (disableAnimations) {
    return 'instant';
  }

  return typeof window !== 'undefined' &&
    window.matchMedia?.(REDUCED_MOTION_QUERY).matches
    ? 'instant'
    : 'smooth';
};

/**
 * Measures the list viewport after mount, committed state updates, resizes and
 * scrolls, coalescing paired triggers into one animation-frame measurement.
 * Hook lifetime belongs to the mounted panel, not the store.
 */
const hasOnlyReadChanged = (
  previous: NotificationCenterEntry,
  next: NotificationCenterEntry
): boolean =>
  previous.id === next.id &&
  previous.date === next.date &&
  previous.status === next.status &&
  previous.icon === next.icon &&
  previous.title === next.title &&
  previous.caption === next.caption &&
  previous.content === next.content &&
  previous.actions === next.actions;

const hasOnlyReadChanges = (
  previous: readonly NotificationCenterEntry[],
  next: readonly NotificationCenterEntry[]
): boolean =>
  previous.length === next.length &&
  next.every((entry, index) => {
    const before = previous[index];

    return (
      before !== undefined &&
      (before === entry || hasOnlyReadChanged(before, entry))
    );
  });

const isSameClaimedSnapshot = (
  claimed: NotificationCenterSnapshot,
  current: NotificationCenterSnapshot
): boolean =>
  claimed === current ||
  (hasOnlyReadChanges(claimed.items, current.items) &&
    claimed.silentMode === current.silentMode &&
    claimed.loadingMode === current.loadingMode &&
    claimed.errorMode === current.errorMode &&
    claimed.loadingMore === current.loadingMore &&
    claimed.loadMoreErrorMode === current.loadMoreErrorMode &&
    claimed.hasMore === current.hasMore);

// Reading or toggling silent mode publishes a new snapshot without advancing
// the page; only item/loading progress or an eligibility-restoring flag change re-arms.
const hasPaginationProgress = (
  previous: NotificationCenterSnapshot | null,
  next: NotificationCenterSnapshot
): boolean => {
  if (!previous) {
    return true;
  }

  if (
    previous.items !== next.items &&
    !hasOnlyReadChanges(previous.items, next.items)
  ) {
    return true;
  }

  return (
    (previous.loadingMode && !next.loadingMode) ||
    (!previous.hasMore && next.hasMore) ||
    (previous.loadingMore && !next.loadingMore) ||
    (previous.loadMoreErrorMode && !next.loadMoreErrorMode) ||
    (previous.errorMode && !next.errorMode)
  );
};

export function useNotificationPagination({
  listRef,
  store,
  snapshot,
  offset,
  disableAnimations,
}: UseNotificationPaginationOptions): NotificationPaginationHandlers {
  const actions = getStoreActions(store);
  const offsetRef = useMutableRef(offset);
  const frameRef = useRef<number | null>(null);
  const mountedRef = useRef(false);
  const wasNearEndRef = useRef(false);
  const handledSnapshotRef = useRef<NotificationCenterSnapshot | null>(null);
  const claimedSnapshotRef = useRef<NotificationCenterSnapshot | null>(null);
  const previousStoreRef = useRef(store);

  const previousFooterRef = useRef({
    loadingMore: snapshot.loadingMore,
    loadMoreErrorMode: snapshot.loadMoreErrorMode,
  });

  const measure = useCallback(() => {
    frameRef.current = null;

    if (!mountedRef.current) {
      return;
    }

    const list = listRef.current;

    if (!list) {
      return;
    }

    const nearEnd = isNearEnd(list, offsetRef.current);
    const enteredThreshold = nearEnd && !wasNearEndRef.current;

    wasNearEndRef.current = nearEnd;

    const currentSnapshot = store.getSnapshot();

    const hasProgress = hasPaginationProgress(
      handledSnapshotRef.current,
      currentSnapshot
    );

    handledSnapshotRef.current = currentSnapshot;

    // Bottom retry already requested this page while clearing the error. Only
    // the clearing snapshot and read-only updates of it are claimed: a later
    // snapshot with pagination progress must re-arm.
    if (claimedSnapshotRef.current !== null) {
      const claimedSnapshot = claimedSnapshotRef.current;

      claimedSnapshotRef.current = null;

      if (isSameClaimedSnapshot(claimedSnapshot, currentSnapshot)) {
        return;
      }
    }

    if (!nearEnd || (!enteredThreshold && !hasProgress)) {
      return;
    }

    actions.requestNextPage();
  }, [actions, listRef, offsetRef, store]);

  const scheduleMeasure = useCallback(() => {
    if (!mountedRef.current || frameRef.current !== null) {
      return;
    }

    frameRef.current = requestAnimationFrame(measure);
  }, [measure]);

  // A store swap starts a fresh paging history for the new store.
  useIsomorphicEffect(() => {
    if (previousStoreRef.current === store) {
      return;
    }

    previousStoreRef.current = store;
    wasNearEndRef.current = false;
    handledSnapshotRef.current = null;
    claimedSnapshotRef.current = null;

    const current = store.getSnapshot();

    previousFooterRef.current = {
      loadingMore: current.loadingMore,
      loadMoreErrorMode: current.loadMoreErrorMode,
    };

    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    scheduleMeasure();
  }, [scheduleMeasure, store]);

  useEffect(() => {
    mountedRef.current = true;

    const list = listRef.current;

    const observer =
      list && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(scheduleMeasure)
        : null;

    if (list) {
      observer?.observe(list);
    }

    scheduleMeasure();

    return () => {
      mountedRef.current = false;
      observer?.disconnect();

      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, [listRef, scheduleMeasure]);

  // A freshly loaded short page can still sit at the bottom without a scroll
  // event, so each committed state update gets one coalesced re-measurement.
  useEffect(() => {
    scheduleMeasure();
  }, [snapshot, offset, scheduleMeasure]);

  // Reveal only a fresh false -> true bottom footer transition. Opening with
  // a pre-existing flag, clearing a flag, or unmasking an already-set error
  // while the spinner stops never scrolls away from the top.
  useIsomorphicEffect(() => {
    const previous = previousFooterRef.current;

    const appeared =
      (!previous.loadingMore && snapshot.loadingMore) ||
      (!previous.loadMoreErrorMode && snapshot.loadMoreErrorMode);

    previousFooterRef.current = {
      loadingMore: snapshot.loadingMore,
      loadMoreErrorMode: snapshot.loadMoreErrorMode,
    };

    const list = listRef.current;

    if (!appeared || !list || snapshot.errorMode || snapshot.loadingMode) {
      return;
    }

    list.scrollTo?.({
      top: list.scrollHeight,
      behavior: getScrollBehavior(disableAnimations),
    });
  }, [snapshot, listRef, disableAnimations]);

  const onScroll = useCallback(() => {
    scheduleMeasure();
  }, [scheduleMeasure]);

  const retry = useCallback(() => {
    const list = listRef.current;

    list?.focus({ preventScroll: true });

    const hadError = store.getSnapshot().loadMoreErrorMode;

    store.setLoadMoreErrorMode(false);

    if (hadError) {
      claimedSnapshotRef.current = store.getSnapshot();
    }

    actions.requestNextPage();
  }, [actions, listRef, store]);

  return { onScroll, retry };
}
