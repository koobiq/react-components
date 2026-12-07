'use client';

import { createContext } from 'react';

export type ClampedListContextValue = {
  visibleMap: readonly boolean[];
  registerItem: (id: number, element: HTMLElement | null) => void;
};

export const ClampedListContext = createContext<ClampedListContextValue | null>(
  null
);
