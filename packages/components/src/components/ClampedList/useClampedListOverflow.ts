'use client';

import { useCallback, useRef, useState, type RefObject } from 'react';

import { once } from '@koobiq/logger';
import { useIsomorphicEffect } from '@koobiq/react-core';

import {
  hideOverflownItems,
  setElementHidden,
  type OverflowFitItem,
} from './overflowFit';
import type {
  ClampedListPropMode,
  ClampedListPropOrientation,
  ClampedListPropWrap,
} from './types';

const INVALID_OVERFLOW_ITEMS_MESSAGE =
  'ClampedList: overflow mode requires one ClampedList.Item per item, with unique indices from 0 to items.length - 1. Count-based collapse is used instead: it hides only ClampedList.Item elements, so render visibleItems for anything else.';

export type UseClampedListOverflowOptions<T> = {
  hostRef: RefObject<HTMLElement | null>;
  resultRef: RefObject<HTMLElement | null>;
  registeredItemsRef: RefObject<Map<HTMLElement, number>>;
  items: readonly T[];
  mode: ClampedListPropMode;
  orientation: ClampedListPropOrientation;
  wrap: ClampedListPropWrap;
  hiddenThreshold: number;
  isExpanded: boolean;
  itemRegistrationRevision: number;
};

const setsEqual = (left: Set<number> | null, right: Set<number> | null) => {
  if (left === right) return true;

  if (!left || !right || left.size !== right.size) return false;

  for (const value of left) {
    if (!right.has(value)) return false;
  }

  return true;
};

/**
 * The registered items ordered by id, or `null` unless every index from 0 to
 * `itemsLength - 1` is registered exactly once.
 */
export const registeredItems = (
  registered: ReadonlyMap<HTMLElement, number>,
  itemsLength: number
): OverflowFitItem[] | null => {
  if (registered.size !== itemsLength) return null;

  const items: OverflowFitItem[] = [];

  for (const [element, id] of registered) {
    if (!Number.isInteger(id) || id < 0 || id >= itemsLength || items[id]) {
      return null;
    }

    items[id] = { id, element };
  }

  return items;
};

export function useClampedListOverflow<T>({
  hostRef,
  resultRef,
  registeredItemsRef,
  items,
  mode,
  orientation,
  wrap,
  hiddenThreshold,
  isExpanded,
  itemRegistrationRevision,
}: UseClampedListOverflowOptions<T>) {
  const itemsLength = items.length;
  const [hiddenItemIDs, setHiddenItemIDs] = useState<Set<number> | null>(null);
  const hiddenItemIDsRef = useRef(hiddenItemIDs);
  const isExpandedRef = useRef(isExpanded);
  // The items the current measurement was taken for.
  const measuredItemsRef = useRef<readonly T[] | null>(null);

  const commitHiddenItemIDs = useCallback(
    (next: Set<number> | null) => {
      measuredItemsRef.current = next ? items : null;

      if (setsEqual(hiddenItemIDsRef.current, next)) return;

      hiddenItemIDsRef.current = next;
      setHiddenItemIDs(next);
    },
    [items]
  );

  /** Shows every item, then hides them from the end until the rest fit. */
  const fitItems = useCallback(
    (
      itemsForFit: readonly OverflowFitItem[],
      host: HTMLElement,
      result: HTMLElement | null
    ) => {
      for (const item of itemsForFit) {
        setElementHidden(item.element, false);
      }

      if (result) setElementHidden(result, true);

      const hidden = hideOverflownItems(
        [...itemsForFit].reverse(),
        host,
        result,
        orientation,
        wrap,
        window
      );

      return new Set(hidden.map((item) => item.id));
    },
    [orientation, wrap]
  );

  const recalculate = useCallback(() => {
    const host = hostRef.current;

    if (mode !== 'overflow') {
      commitHiddenItemIDs(null);

      return;
    }

    const itemsForFit = registeredItems(
      registeredItemsRef.current,
      itemsLength
    );

    if (!itemsForFit) {
      if (process.env.NODE_ENV !== 'production') {
        once.warn(INVALID_OVERFLOW_ITEMS_MESSAGE);
      }

      commitHiddenItemIDs(null);

      return;
    }

    if (!host) return;

    const size =
      orientation === 'vertical'
        ? host.getBoundingClientRect().height
        : host.getBoundingClientRect().width;

    const result = resultRef.current;

    if (isExpandedRef.current) {
      // Keep the collapsed measurement while it matches the items.
      if (size > 0 && measuredItemsRef.current !== items) {
        const isResultHidden = result?.hidden === true;
        const hiddenIDs = fitItems(itemsForFit, host, result);

        // React owns the trigger's `hidden` attribute while expanded.
        if (result) setElementHidden(result, isResultHidden);

        // The expanded layout can differ from the collapsed one (a list that
        // wraps only when expanded), so it only adds what does not fit.
        commitHiddenItemIDs(hiddenIDs.size > 0 ? hiddenIDs : null);
      }

      for (const item of itemsForFit) {
        setElementHidden(item.element, false);
      }

      return;
    }

    if (size <= 0) {
      commitHiddenItemIDs(null);

      return;
    }

    const hiddenIDs = fitItems(itemsForFit, host, result);

    if (hiddenIDs.size >= hiddenThreshold) {
      commitHiddenItemIDs(hiddenIDs);

      return;
    }

    for (const item of itemsForFit) {
      setElementHidden(item.element, false);
    }

    if (result) setElementHidden(result, true);

    commitHiddenItemIDs(new Set());
  }, [
    commitHiddenItemIDs,
    hiddenThreshold,
    hostRef,
    items,
    itemsLength,
    fitItems,
    registeredItemsRef,
    mode,
    orientation,
    resultRef,
    wrap,
  ]);

  useIsomorphicEffect(() => {
    hiddenItemIDsRef.current = hiddenItemIDs;
    isExpandedRef.current = isExpanded;
  }, [hiddenItemIDs, isExpanded]);

  useIsomorphicEffect(() => {
    recalculate();
  }, [recalculate, isExpanded, items, itemRegistrationRevision]);

  useIsomorphicEffect(() => {
    if (mode !== 'overflow' || typeof ResizeObserver === 'undefined') {
      return;
    }

    const host = hostRef.current;

    if (!host) return;

    const observer = new ResizeObserver(() => {
      recalculate();
    });

    observer.observe(host);

    const result = resultRef.current;

    if (result) observer.observe(result);

    for (const element of registeredItemsRef.current.keys()) {
      observer.observe(element);
    }

    return () => observer.disconnect();
  }, [
    hostRef,
    mode,
    recalculate,
    resultRef,
    itemsLength,
    items,
    hiddenItemIDs,
    itemRegistrationRevision,
  ]);

  return {
    hiddenItemIDs,
    placeTriggerInHost: mode === 'overflow',
  };
}
