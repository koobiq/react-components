'use client';

import { useSyncExternalStore } from 'react';

const subscribe = (onStoreChange: () => void): (() => void) => {
  const observer = new MutationObserver(onStoreChange);

  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'style'],
  });

  if (document.body) {
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['class', 'style'],
    });
  }

  return () => observer.disconnect();
};

const readColorScheme = (): 'light' | 'dark' => {
  const body = document.body;

  if (
    body?.classList.contains('kbq-dark') ||
    document.documentElement.classList.contains('kbq-dark')
  ) {
    return 'dark';
  }

  if (
    body?.classList.contains('kbq-light') ||
    document.documentElement.classList.contains('kbq-light')
  ) {
    return 'light';
  }

  if (!body) return 'light';

  return getComputedStyle(body).colorScheme === 'dark' ? 'dark' : 'light';
};

/**
 * Color scheme of the document theme: the `kbq-dark` / `kbq-light` class on
 * `body`, then the computed `color-scheme`.
 */
export const useColorScheme = (
  override: 'light' | 'dark' | undefined
): 'light' | 'dark' => {
  const scheme = useSyncExternalStore(
    subscribe,
    readColorScheme,
    () => 'light' as const
  );

  return override ?? scheme;
};
