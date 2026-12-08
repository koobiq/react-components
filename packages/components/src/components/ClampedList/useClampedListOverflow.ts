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
  'ClampedList: overflow mode requires one ClampedList.Item per item, with unique indices from 0 to items.length - 1. Count-based collapse is used instead.';

export type UseClampedListOverflowOptions<T> = {
  hostRef: RefObject<HTMLElement | null>;
  resultRef: RefObject<HTMLElement | null>;
  itemsMapRef: RefObject<Map<number, HTMLElement>>;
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

const registeredItems = (
  itemsMap: Map<number, HTMLElement>,
  itemsLength: number
): OverflowFitItem[] | null => {
  if (itemsMap.size !== itemsLength) return null;

  const items: OverflowFitItem[] = [];

  for (let id = 0; id < itemsLength; id++) {
    const element = itemsMap.get(id);

    if (!element) return null;

    items.push({ id, element });
  }

  return items;
};

export function useClampedListOverflow<T>({
  hostRef,
  resultRef,
  itemsMapRef,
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

  const commitHiddenItemIDs = useCallback((next: Set<number> | null) => {
    if (setsEqual(hiddenItemIDsRef.current, next)) return;

    hiddenItemIDsRef.current = next;
    setHiddenItemIDs(next);
  }, []);

  const recalculate = useCallback(() => {
    const host = hostRef.current;

    if (mode !== 'overflow') {
      commitHiddenItemIDs(null);

      return;
    }

    const itemsForFit = registeredItems(itemsMapRef.current, itemsLength);

    if (!itemsForFit) {
      if (process.env.NODE_ENV !== 'production') {
        once.warn(INVALID_OVERFLOW_ITEMS_MESSAGE);
      }

      commitHiddenItemIDs(null);

      return;
    }

    if (!host) return;

    if (isExpandedRef.current) {
      for (const item of itemsForFit) {
        setElementHidden(item.element, false);
      }

      return;
    }

    const size =
      orientation === 'vertical'
        ? host.getBoundingClientRect().height
        : host.getBoundingClientRect().width;

    if (size <= 0) {
      commitHiddenItemIDs(null);

      return;
    }

    const result = resultRef.current;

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

    const hiddenIDs = new Set(hidden.map((item) => item.id));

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
    itemsLength,
    itemsMapRef,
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

    for (const element of itemsMapRef.current.values()) {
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
