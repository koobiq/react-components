'use client';

import { createContext, type MutableRefObject } from 'react';

export type ClampedListContextValue = {
  visibleMap: readonly boolean[];
  registerItem: (id: number, element: HTMLElement | null) => void;
  /** When overflow registration is invalid, visibility follows mount order. */
  itemMountIndexRef: MutableRefObject<WeakMap<HTMLElement, number>>;
  overflowUsesPositionalVisibility: boolean;
};

export const ClampedListContext = createContext<ClampedListContextValue | null>(
  null
);
