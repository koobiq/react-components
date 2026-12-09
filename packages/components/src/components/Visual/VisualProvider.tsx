'use client';

import { createContext, useContext, type ReactNode } from 'react';

const VisualBasePathContext = createContext('assets/images');

/**
 * Sets the URL prefix `Visual` uses when a picture does not pass its own
 * `basePath`. The prefix contains `light/` and `dark/`.
 */
export const VisualProvider = ({
  basePath,
  children,
}: {
  /** Directory that contains `light/` and `dark/`. */
  basePath: string;
  children?: ReactNode;
}) => (
  <VisualBasePathContext.Provider value={basePath}>
    {children}
  </VisualBasePathContext.Provider>
);

VisualProvider.displayName = 'VisualProvider';

export const useVisualBasePath = (): string =>
  useContext(VisualBasePathContext);
