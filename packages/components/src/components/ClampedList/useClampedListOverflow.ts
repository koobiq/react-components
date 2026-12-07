'use client';

import {
  useCallback,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react';

import { once } from '@koobiq/logger';
import { useIsomorphicEffect } from '@koobiq/react-core';

import {
  hideOverflownItems,
  overflowHostStyle,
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

export type UseClampedListOverflowOptions = {
  hostRef: RefObject<HTMLElement | null>;
  resultRef: RefObject<HTMLElement | null>;
  itemsMapRef: RefObject<Map<number, HTMLElement>>;
  itemsLength: number;
  mode: ClampedListPropMode;
  orientation: ClampedListPropOrientation;
  wrap: ClampedListPropWrap;
  hiddenThreshold: number;
  isExpanded: boolean;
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

export function useClampedListOverflow({
  hostRef,
  resultRef,
  itemsMapRef,
  itemsLength,
  mode,
  orientation,
  wrap,
  hiddenThreshold,
  isExpanded,
}: UseClampedListOverflowOptions) {
  const [hiddenItemIDs, setHiddenItemIDs] = useState<Set<number> | null>(null);
  const hiddenItemIDsRef = useRef(hiddenItemIDs);
  const isExpandedRef = useRef(isExpanded);

  hiddenItemIDsRef.current = hiddenItemIDs;
  isExpandedRef.current = isExpanded;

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

    const items = registeredItems(itemsMapRef.current, itemsLength);

    if (!items) {
      if (process.env.NODE_ENV !== 'production') {
        once.warn(INVALID_OVERFLOW_ITEMS_MESSAGE);
      }

      commitHiddenItemIDs(null);

      return;
    }

    if (!host) return;

    if (isExpandedRef.current) {
      for (const item of items) {
        setElementHidden(item.element, false);
      }

      const result = resultRef.current;

      if (result) setElementHidden(result, false);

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

    for (const item of items) {
      setElementHidden(item.element, false);
    }

    if (result) setElementHidden(result, true);

    const hidden = hideOverflownItems(
      [...items].reverse(),
      host,
      result,
      orientation,
      wrap,
      window
    );

    const hiddenIDs = new Set(hidden.map((item) => item.id));

    commitHiddenItemIDs(
      hiddenIDs.size >= hiddenThreshold ? hiddenIDs : new Set()
    );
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
    recalculate();
  }, [recalculate, isExpanded]);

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

    return () => observer.disconnect();
  }, [hostRef, mode, recalculate, resultRef, itemsLength, hiddenItemIDs]);

  const hostStyle: CSSProperties | undefined =
    mode === 'overflow' ? overflowHostStyle(orientation, wrap) : undefined;

  return {
    hiddenItemIDs,
    hostStyle,
    placeTriggerInHost: mode === 'overflow',
  };
}
