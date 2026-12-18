'use client';

import { useSyncExternalStore } from 'react';

import type {
  NotificationCenterSnapshot,
  NotificationCenterStore,
} from './types';

export function useNotificationCenter(
  store: NotificationCenterStore
): NotificationCenterSnapshot {
  return useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot
  );
}
