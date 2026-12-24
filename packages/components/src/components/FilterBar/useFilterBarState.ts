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
  // The render filter the refs were last synced from: while `filterRef` still
  // holds exactly this value, no event-time commit has happened since the
  // last sync, so a missing pipe means the refs lag a controlled replacement
  // (descendant layout effects run before the sync below) rather than an
  // event-time removal that must stay final.
  const syncedFilterRef = useRef<FilterBarFilter | null>(filter);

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
    syncedFilterRef.current = filter;
  }, [filter]);

  useLayoutEffect(() => {
    callbacksRef.current = {
      onFilterChange,
      onChangePipe,
      onClearPipe,
      onRemovePipe,
    };
  }, [onFilterChange, onChangePipe, onClearPipe, onRemovePipe]);

  // Descendant layout effects run before the ref sync above, so during the
  // commit that replaces a controlled filter the refs are one commit behind.
  // The render scope already holds the committed value: fall back to it so a
  // custom renderer's layout-effect initialization is not rejected. The
  // fallback is gated on the refs still holding the last synced render
  // filter — after an event-time commit the ref has moved on, and an absent
  // pipe is a no-op instead of resurrecting removed pipes.
  const resolveCurrent = useCallback(
    (pipe: FilterBarPipe): FilterBarFilter | null => {
      const committed = filterRef.current;

      if (committed?.pipes.includes(pipe)) return committed;

      if (committed !== syncedFilterRef.current) return null;

      return filter?.pipes.includes(pipe) ? filter : null;
    },
    [filter]
  );

  const snapshotRef = useRef<FilterBarFilter | null>(null);
  const openSeqRef = useRef(0);
  const openQueueRef = useRef<{ id: FilterBarPipeId; seq: number }[]>([]);

  const [openRequest, setOpenRequest] = useState<{
    id: FilterBarPipeId;
    seq: number;
  } | null>(null);

  const commitFilter = useCallback(
    (next: FilterBarFilter | null, ...notifyArg: [typeof onFilterChange?]) => {
      filterRef.current = next;

      if (!isControlled) {
        setUncontrolledFilter(next);
      }

      // The pre-sync fallback path (a descendant layout effect running before
      // this hook's ref sync on a controlled replacement) passes the
      // render-scope callback — possibly `undefined` when the replacement
      // dropped it, which must silence the one-commit-behind mirror. Rest
      // arguments distinguish "no override" from an explicit `undefined`
      // (a default parameter would not).
      const resolved =
        notifyArg.length === 0
          ? callbacksRef.current.onFilterChange
          : notifyArg[0];

      resolved?.(next);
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
      const committed = filterRef.current;
      const current = resolveCurrent(pipe);

      if (!current || current.disabled || pipe.disabled) return;

      if (current !== committed) filterRef.current = current;

      // The fallback path above means the callback mirror is stale too.
      const onChange =
        current === committed
          ? callbacksRef.current.onChangePipe
          : onChangePipe;

      pipe.value = value;
      onChange?.(pipe);

      // The callback may have edited, removed or cleared pipes: commit the
      // latest filter, not the snapshot taken before the callback ran.
      const latest = filterRef.current;

      if (!latest) return;

      const next = { ...latest, changed: true, pipes: [...latest.pipes] };

      // The pre-sync fallback path notifies through the render scope: the
      // mirror is one commit behind there.
      if (current === committed) commitFilter(next);
      else commitFilter(next, onFilterChange);
    },
    [commitFilter, resolveCurrent, onChangePipe, onFilterChange]
  );

  const clearPipe = useCallback(
    (pipe: FilterBarPipe, clearedValue: unknown) => {
      const committed = filterRef.current;
      const current = resolveCurrent(pipe);

      if (!current || current.disabled || pipe.disabled) return;

      if (current !== committed) filterRef.current = current;

      const callbacks =
        current === committed
          ? callbacksRef.current
          : { onClearPipe, onChangePipe };

      pipe.value = clearedValue;
      callbacks.onClearPipe?.(pipe);
      callbacks.onChangePipe?.(pipe);

      const latest = filterRef.current;

      if (!latest) return;

      const next = { ...latest, changed: true, pipes: [...latest.pipes] };

      if (current === committed) commitFilter(next);
      else commitFilter(next, onFilterChange);
    },
    [commitFilter, resolveCurrent, onClearPipe, onChangePipe, onFilterChange]
  );

  const removePipe = useCallback(
    (pipe: FilterBarPipe) => {
      const committed = filterRef.current;
      const current = resolveCurrent(pipe);

      if (!current) return;

      if (current !== committed) filterRef.current = current;

      const next: FilterBarFilter = {
        ...current,
        changed: true,
        pipes: current.pipes.filter((item) => item !== pipe),
      };

      if (current === committed) commitFilter(next);
      else commitFilter(next, onFilterChange);

      const onRemove =
        current === committed
          ? callbacksRef.current.onRemovePipe
          : onRemovePipe;

      onRemove?.(pipe);
    },
    [commitFilter, resolveCurrent, onRemovePipe, onFilterChange]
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
