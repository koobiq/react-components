'use client';

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type {
  FilterBarBaseProps,
  FilterBarController,
  FilterBarDerivedState,
  FilterBarFilter,
  FilterBarNameContext,
  FilterBarNameResolver,
  FilterBarPipe,
  FilterBarPipeId,
} from './types';

export const getPipeId = (pipe: {
  id?: FilterBarPipeId;
  name: string;
}): FilterBarPipeId => pipe.id ?? pipe.name;

/** React key that keeps numeric `0` and string `'0'` distinct. */
export const getPipeKey = (pipe: {
  id?: FilterBarPipeId;
  name: string;
}): string => {
  const id = getPipeId(pipe);

  return typeof id === 'number' ? `n:${id}` : `s:${id}`;
};

export const resolveFilterBarName = (
  context: FilterBarNameContext,
  resolver?: FilterBarNameResolver
): string => {
  if (!context.nameKey || !resolver) return context.fallback;

  return resolver(context) ?? context.fallback;
};

export function useFilterBarState(
  props: FilterBarBaseProps
): FilterBarController {
  const {
    filter: filterProp,
    defaultFilter,
    onFilterChange,
    onChangePipe,
    onClearPipe,
    onRemovePipe,
  } = props;

  const isControlled = filterProp !== undefined;

  const [uncontrolledFilter, setUncontrolledFilter] =
    useState<FilterBarFilter | null>(() =>
      isControlled ? null : (defaultFilter ?? null)
    );

  const filter = isControlled ? filterProp : uncontrolledFilter;
  const filterRef = useRef<FilterBarFilter | null>(filter);

  const callbacksRef = useRef({
    onFilterChange,
    onChangePipe,
    onClearPipe,
    onRemovePipe,
  });

  // Refs mirror committed props: a render React discards must not leak into
  // the next event handler.
  useLayoutEffect(() => {
    filterRef.current = filter;
  }, [filter]);

  useLayoutEffect(() => {
    callbacksRef.current = {
      onFilterChange,
      onChangePipe,
      onClearPipe,
      onRemovePipe,
    };
  }, [onFilterChange, onChangePipe, onClearPipe, onRemovePipe]);

  const snapshotRef = useRef<FilterBarFilter | null>(null);
  const openSeqRef = useRef(0);
  const openQueueRef = useRef<{ id: FilterBarPipeId; seq: number }[]>([]);

  const [openRequest, setOpenRequest] = useState<{
    id: FilterBarPipeId;
    seq: number;
  } | null>(null);

  const commitFilter = useCallback(
    (next: FilterBarFilter | null) => {
      filterRef.current = next;

      if (!isControlled) {
        setUncontrolledFilter(next);
      }

      callbacksRef.current.onFilterChange?.(next);
    },
    [isControlled]
  );

  const replaceFilter = useCallback(
    (next: FilterBarFilter | null) => {
      commitFilter(next);
    },
    [commitFilter]
  );

  const changePipe = useCallback(
    (pipe: FilterBarPipe, value: unknown) => {
      const current = filterRef.current;

      if (
        !current ||
        current.disabled ||
        pipe.disabled ||
        !current.pipes.includes(pipe)
      ) {
        return;
      }

      pipe.value = value;
      callbacksRef.current.onChangePipe?.(pipe);

      // The callback may have edited, removed or cleared pipes: commit the
      // latest filter, not the snapshot taken before the callback ran.
      const latest = filterRef.current;

      if (!latest) return;

      commitFilter({ ...latest, changed: true, pipes: [...latest.pipes] });
    },
    [commitFilter]
  );

  const clearPipe = useCallback(
    (pipe: FilterBarPipe, clearedValue: unknown) => {
      const current = filterRef.current;

      if (
        !current ||
        current.disabled ||
        pipe.disabled ||
        !current.pipes.includes(pipe)
      ) {
        return;
      }

      pipe.value = clearedValue;
      callbacksRef.current.onClearPipe?.(pipe);
      callbacksRef.current.onChangePipe?.(pipe);

      const latest = filterRef.current;

      if (!latest) return;

      commitFilter({ ...latest, changed: true, pipes: [...latest.pipes] });
    },
    [commitFilter]
  );

  const removePipe = useCallback(
    (pipe: FilterBarPipe) => {
      const current = filterRef.current;

      if (!current || !current.pipes.includes(pipe)) return;

      const next: FilterBarFilter = {
        ...current,
        changed: true,
        pipes: current.pipes.filter((item) => item !== pipe),
      };

      commitFilter(next);
      callbacksRef.current.onRemovePipe?.(pipe);
    },
    [commitFilter]
  );

  const resetFilterChangedState = useCallback(() => {
    const current = filterRef.current;

    if (!current) return;

    commitFilter({ ...current, changed: false });
  }, [commitFilter]);

  const saveFilterState = useCallback((source?: FilterBarFilter) => {
    snapshotRef.current = structuredClone(source ?? filterRef.current);
  }, []);

  const restoreFilterState = useCallback(
    (source?: FilterBarFilter) => {
      const state = source ?? snapshotRef.current;

      if (!state) return;

      commitFilter(structuredClone(state));
    },
    [commitFilter]
  );

  const requestOpen = useCallback((id: FilterBarPipeId) => {
    openSeqRef.current += 1;
    const request = { id, seq: openSeqRef.current };

    openQueueRef.current = [...openQueueRef.current, request];
    setOpenRequest(request);
  }, []);

  const drainOpenRequests = useCallback((upToSeq: number) => {
    const drained = openQueueRef.current.filter((item) => item.seq <= upToSeq);

    openQueueRef.current = openQueueRef.current.filter(
      (item) => item.seq > upToSeq
    );

    return drained;
  }, []);

  const state = useMemo<FilterBarDerivedState>(
    () => ({
      isSaved: Boolean(filter?.saved),
      isChanged: Boolean(filter?.changed),
      isSavedAndChanged: Boolean(filter?.saved && filter?.changed),
      isReadOnly: Boolean(filter?.readonly),
      isDisabled: Boolean(filter?.disabled),
    }),
    [filter]
  );

  return useMemo(
    () => ({
      filter,
      state,
      replaceFilter,
      changePipe,
      clearPipe,
      removePipe,
      resetFilterChangedState,
      saveFilterState,
      restoreFilterState,
      requestOpen,
      drainOpenRequests,
      openRequest,
    }),
    [
      filter,
      state,
      replaceFilter,
      changePipe,
      clearPipe,
      removePipe,
      resetFilterChangedState,
      saveFilterState,
      restoreFilterState,
      requestOpen,
      drainOpenRequests,
      openRequest,
    ]
  );
}
