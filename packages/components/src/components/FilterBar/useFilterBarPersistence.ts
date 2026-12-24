'use client';

import { useCallback, useRef, useState } from 'react';
import type { RefObject } from 'react';

import { useIsomorphicEffect } from '@koobiq/react-core';

import {
  parsePersistedFilter,
  readFilterBarStorage,
  rebuildPersistedFilter,
  removeFilterBarStorage,
  resolveFilterBarStorageKey,
  toPersistedFilter,
  writeFilterBarStorage,
} from './persistence';
import type { PersistedFilterBar } from './persistence';
import type { FilterBarFilter, FilterBarPipeTemplate } from './types';

export type FilterBarPersistenceOptions = {
  hostRef: RefObject<HTMLElement | null>;
  disableStateSaving?: boolean;
  stateSavingKey?: string;
  filter: FilterBarFilter | null;
  items: readonly FilterBarFilter[] | undefined;
  pipeTemplates?: readonly FilterBarPipeTemplate[];
  replaceFilter: (next: FilterBarFilter | null) => void;
};

export type FilterBarPersistence = {
  hasSavedState: boolean;
  clearSavedState: () => void;
};

type PendingRestore = {
  payload: PersistedFilterBar;
  filterAtRead: FilterBarFilter | null;
};

type RestoreTransition = {
  from: FilterBarFilter | null;
  to: FilterBarFilter;
};

/**
 * Same-document notification dispatched after a clear so sibling FilterBars
 * waiting on the same storage key cancel their deferred restore. Cross-tab
 * clears surface through the native `storage` event instead.
 */
const STORAGE_CLEARED_EVENT = 'kbq-react-filter-bar-storage-cleared';

/**
 * Reads persisted state once after a connected mount and writes accepted filter
 * commits from then on. A bar that mounts disabled or detached never opts in.
 */
export function useFilterBarPersistence(
  options: FilterBarPersistenceOptions
): FilterBarPersistence {
  const {
    hostRef,
    disableStateSaving = false,
    stateSavingKey,
    filter,
    items,
    pipeTemplates,
    replaceFilter,
  } = options;

  // Opt-in is decided once on mount: flipping `disableStateSaving` later or
  // attaching a detached host must not start persisting a bar that opted out.
  const optedInRef = useRef<boolean | null>(null);
  const readKeyRef = useRef<string | null>(null);
  const pendingRef = useRef<PendingRestore | null>(null);
  const transitionRef = useRef<RestoreTransition | null>(null);
  const lastFilterRef = useRef<FilterBarFilter | null | undefined>(undefined);
  // Bumped by clearSavedState so a clear issued from inside the restore
  // callback (via onFilterChange) cancels the "restored" status update.
  const restoreEpochRef = useRef(0);
  // Both sides of an in-flight restore transition, recorded when a clear
  // interrupts it: subsequent effect runs must not persist either filter
  // back, or the just-cleared entry would silently reappear. The set stands
  // until a filter outside it is written.
  const suppressedRef = useRef<ReadonlySet<FilterBarFilter> | null>(null);
  const [hasSavedState, setHasSavedState] = useState(false);

  const latestRef = useRef({ disableStateSaving, stateSavingKey, filter });
  latestRef.current = { disableStateSaving, stateSavingKey, filter };

  useIsomorphicEffect(() => {
    if (optedInRef.current === null) {
      optedInRef.current =
        !disableStateSaving && Boolean(hostRef.current?.isConnected);
    }

    if (!optedInRef.current) return;

    if (disableStateSaving) {
      pendingRef.current = null;
      transitionRef.current = null;
      lastFilterRef.current = filter;
      setHasSavedState(false);

      return;
    }

    const key = resolveFilterBarStorageKey(hostRef.current, stateSavingKey);

    if (readKeyRef.current !== key) {
      readKeyRef.current = key;
      pendingRef.current = null;
      transitionRef.current = null;
      suppressedRef.current = null;
      lastFilterRef.current = undefined;

      const payload = readFilterBarStorage(key);

      if (payload) {
        pendingRef.current = { payload, filterAtRead: filter };
      }

      setHasSavedState(payload !== null);
    }

    if (!key) return;

    const pending = pendingRef.current;

    if (pending) {
      if (filter !== pending.filterAtRead) {
        // A competing app or user update arrived first: the payload is stale.
        pendingRef.current = null;
      } else {
        const rebuilt = rebuildPersistedFilter(
          pending.payload,
          filter,
          items,
          pipeTemplates ?? []
        );

        // Never write while the base list or templates are still pending.
        if (!rebuilt) return;

        pendingRef.current = null;
        transitionRef.current = { from: filter, to: rebuilt };
        lastFilterRef.current = rebuilt;

        const epoch = restoreEpochRef.current;

        replaceFilter(rebuilt);

        // The restore callback may have cleared the saved state: honor it
        // instead of reporting the just-restored entry as present, and keep
        // the restored filter as the write baseline so adopting it back does
        // not persist the cleared payload again. A sibling clear arriving
        // through the notification listener cancels the transition without
        // bumping the epoch, so the transition itself is checked too.
        if (
          restoreEpochRef.current !== epoch ||
          transitionRef.current === null
        ) {
          lastFilterRef.current = rebuilt;

          return;
        }

        setHasSavedState(true);

        return;
      }
    }

    const transition = transitionRef.current;

    if (transition) {
      if (filter === transition.to) {
        transitionRef.current = null;
        lastFilterRef.current = filter;

        return;
      }

      // Strict Mode re-runs the mount effect before the restored render commits.
      if (filter === transition.from) return;

      transitionRef.current = null;
    }

    if (lastFilterRef.current === filter) return;

    lastFilterRef.current = filter;

    if (filter === null) {
      removeFilterBarStorage(key);
      setHasSavedState(false);

      return;
    }

    if (suppressedRef.current?.has(filter)) {
      // A clear interrupted a restore: adopting either side of the
      // transition back must not re-persist the removed entry. The
      // suppression stands until a filter outside the set — a state the
      // user actually edited — is written.
      return;
    }

    suppressedRef.current = null;

    if (writeFilterBarStorage(key, toPersistedFilter(filter))) {
      setHasSavedState(true);
    }
  }, [
    hostRef,
    disableStateSaving,
    stateSavingKey,
    filter,
    items,
    pipeTemplates,
    replaceFilter,
  ]);

  const clearSavedState = useCallback(() => {
    const transition = transitionRef.current;

    restoreEpochRef.current += 1;
    pendingRef.current = null;
    transitionRef.current = null;

    if (transition) {
      suppressedRef.current = new Set(
        [transition.from, transition.to].filter(
          (item): item is FilterBarFilter => item !== null
        )
      );
    }

    if (optedInRef.current && !latestRef.current.disableStateSaving) {
      const key =
        readKeyRef.current ??
        resolveFilterBarStorageKey(
          hostRef.current,
          latestRef.current.stateSavingKey
        );

      removeFilterBarStorage(key);
      lastFilterRef.current = latestRef.current.filter;

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent(STORAGE_CLEARED_EVENT, { detail: { key } })
        );
      }
    }

    setHasSavedState(false);
  }, [hostRef]);

  // A clear in a sibling bar (or another tab) must also cancel what this
  // instance has only read into memory: a deferred restore would otherwise
  // re-emit the deleted values once its list or templates arrive.
  const handleExternalClear = useCallback(
    (clearedKey: string, removedValue?: string | null) => {
      if (!clearedKey) return;

      const key =
        readKeyRef.current ??
        resolveFilterBarStorageKey(
          hostRef.current,
          latestRef.current.stateSavingKey
        );

      if (key !== clearedKey) return;

      // A cross-tab removal names the entry it deleted. When that entry is
      // not the one this bar has only read into memory, keep the pending
      // restore only while that pending payload is still stored on disk.
      // Both sides are compared in their canonical parsed form.
      const pending = pendingRef.current;

      if (pending && typeof removedValue === 'string') {
        const removed = parsePersistedFilter(removedValue);
        const current = readFilterBarStorage(key);

        if (
          removed &&
          current &&
          JSON.stringify(removed) !== JSON.stringify(pending.payload) &&
          JSON.stringify(current) === JSON.stringify(pending.payload)
        ) {
          return;
        }
      }

      // A clear that interrupts an in-flight restore must not let either side
      // of the transition be persisted back, or the just-cleared entry would
      // silently reappear. This mirrors clearSavedState; the existing
      // suppression set is left intact.
      const transition = transitionRef.current;

      if (transition) {
        suppressedRef.current = new Set(
          [transition.from, transition.to].filter(
            (item): item is FilterBarFilter => item !== null
          )
        );
      }

      pendingRef.current = null;
      transitionRef.current = null;
      lastFilterRef.current = latestRef.current.filter;
      setHasSavedState(false);
    },
    [hostRef]
  );

  useIsomorphicEffect(() => {
    if (typeof window === 'undefined') return;

    const onCleared = (event: Event) => {
      const key = (event as CustomEvent<{ key?: string }>).detail?.key;

      if (key) handleExternalClear(key);
    };

    const onStorage = (event: StorageEvent) => {
      if (event.newValue === null) {
        handleExternalClear(event.key ?? '', event.oldValue);
      }
    };

    window.addEventListener(STORAGE_CLEARED_EVENT, onCleared);
    window.addEventListener('storage', onStorage);

    return () => {
      window.removeEventListener(STORAGE_CLEARED_EVENT, onCleared);
      window.removeEventListener('storage', onStorage);
    };
  }, [handleExternalClear]);

  return { hasSavedState, clearSavedState };
}
