'use client';

import { createContext } from 'react';

export type ClampedListContextValue = {
  visibleMap: readonly boolean[];
  /** Registers an Item's element under its id; returns the unregister call. */
  registerItem: (element: HTMLElement, id: number) => () => void;
  /**
   * When overflow registration is invalid, the position of each Item in page
   * order, which then replaces its id in `visibleMap`.
   */
  itemPositions: ReadonlyMap<HTMLElement, number> | null;
};

export const ClampedListContext = createContext<ClampedListContextValue | null>(
  null
);
