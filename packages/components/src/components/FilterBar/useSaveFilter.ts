'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';

import type {
  FilterBarController,
  FilterBarFilter,
  FilterBarFiltersConfig,
  FilterBarPipeId,
  FilterBarRef,
  FilterBarSaveError,
  FilterBarSaveStatus,
} from './types';
import type { FilterBarPersistence } from './useFilterBarPersistence';

export type SaveFilterDraft = {
  mode: Extract<FilterBarSaveStatus, 'newFilter' | 'newName'>;
  name: string;
  edited: boolean;
  /**
   * Snapshot of the filter that was active when the dialog opened. For
   * `'newName'` the submission relabels this record, so a controlled
   * replacement while the dialog is open cannot redirect the rename onto
   * another filter's values.
   */
  source: FilterBarFilter | null;
};

export type SaveFilterErrorState = {
  text?: string;
  nameAlreadyExists: boolean;
};

export type SaveFilterController = {
  draft: SaveFilterDraft | null;
  isSaving: boolean;
  error: SaveFilterErrorState | null;
  isNameInvalid: boolean;
  openerRef: MutableRefObject<HTMLElement | null>;
  fallbackFocusRef: MutableRefObject<HTMLButtonElement | null>;
  open: (mode: SaveFilterDraft['mode'], opener?: HTMLElement | null) => void;
  close: (restoreFocus?: boolean) => void;
  setName: (name: string) => void;
  submit: () => void;
  filterSavedSuccessfully: () => void;
  filterSavedUnsuccessfully: (error?: FilterBarSaveError) => void;
  onClosed: () => void;
  filterBar: FilterBarRef;
};

const copyFilter = (filter: FilterBarFilter): FilterBarFilter => ({
  ...filter,
  pipes: filter.pipes.map((pipe) => ({ ...pipe })),
});

const createEmptyFilter = (name: string): FilterBarFilter => ({
  name,
  pipes: [],
  saved: true,
  changed: false,
  readonly: false,
  disabled: false,
});

/**
 * Owns the save/rename dialog draft, pending state and error, and exposes a
 * stable `FilterBarRef` so async outcomes resolve only the pending dialog.
 */
export function useSaveFilter(
  controller: FilterBarController,
  config: FilterBarFiltersConfig,
  persistence?: FilterBarPersistence
): SaveFilterController {
  const controllerRef = useRef(controller);
  controllerRef.current = controller;

  const configRef = useRef(config);
  configRef.current = config;

  const persistenceRef = useRef(persistence);
  persistenceRef.current = persistence;

  const [draft, setDraft] = useState<SaveFilterDraft | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<SaveFilterErrorState | null>(null);

  const draftRef = useRef(draft);
  draftRef.current = draft;

  const isSavingRef = useRef(isSaving);
  isSavingRef.current = isSaving;

  const openerRef = useRef<HTMLElement | null>(null);
  const fallbackFocusRef = useRef<HTMLButtonElement | null>(null);
  const restoreFocusOnCloseRef = useRef(true);

  // Updates the ref synchronously so outcomes emitted inside `onSave` are
  // observed immediately, before React re-renders.
  const setPending = (next: boolean) => {
    isSavingRef.current = next;
    setIsSaving(next);
  };

  const open = useCallback(
    (mode: SaveFilterDraft['mode'], opener?: HTMLElement | null) => {
      openerRef.current = opener ?? null;
      restoreFocusOnCloseRef.current = true;
      setError(null);
      isSavingRef.current = false;
      setIsSaving(false);

      setDraft({
        mode,
        name: controllerRef.current.filter?.name ?? '',
        edited: false,
        source: controllerRef.current.filter
          ? copyFilter(controllerRef.current.filter)
          : null,
      });
    },
    []
  );

  const close = useCallback((restoreFocus = true) => {
    if (isSavingRef.current) return;

    restoreFocusOnCloseRef.current = restoreFocus;
    setError(null);
    setDraft(null);
  }, []);

  const setName = useCallback((name: string) => {
    setDraft((current) =>
      current ? { ...current, name, edited: true } : current
    );

    setError(null);
  }, []);

  const filterSavedSuccessfully = useCallback(() => {
    if (!isSavingRef.current || !draftRef.current) return;

    restoreFocusOnCloseRef.current = true;
    setPending(false);
    setError(null);
    setDraft(null);
  }, []);

  const filterSavedUnsuccessfully = useCallback(
    (saveError?: FilterBarSaveError) => {
      if (!isSavingRef.current || !draftRef.current) return;

      setPending(false);

      setError({
        text: saveError?.text,
        nameAlreadyExists: Boolean(saveError?.nameAlreadyExists),
      });
    },
    []
  );

  const onClosed = useCallback(() => {
    if (!restoreFocusOnCloseRef.current) return;

    restoreFocusOnCloseRef.current = true;
    const target = openerRef.current ?? fallbackFocusRef.current;

    openerRef.current = null;

    if (
      target?.isConnected &&
      !target.hasAttribute('disabled') &&
      target.getAttribute('aria-disabled') !== 'true'
    ) {
      target.focus();
    } else {
      fallbackFocusRef.current?.focus();
    }
  }, []);

  const filterBar = useMemo<FilterBarRef>(
    () => ({
      removePipe: (pipe) => controllerRef.current.removePipe(pipe),
      saveFilterState: (source) =>
        controllerRef.current.saveFilterState(source),
      restoreFilterState: (source) =>
        controllerRef.current.restoreFilterState(source),
      resetFilterChangedState: () =>
        controllerRef.current.resetFilterChangedState(),
      requestOpen: (id: FilterBarPipeId) =>
        controllerRef.current.requestOpen(id),
      get hasSavedState() {
        return persistenceRef.current?.hasSavedState ?? false;
      },
      clearSavedState: () => persistenceRef.current?.clearSavedState(),
      filterSavedSuccessfully,
      filterSavedUnsuccessfully,
    }),
    [filterSavedSuccessfully, filterSavedUnsuccessfully]
  );

  const submit = useCallback(() => {
    const currentDraft = draftRef.current;

    if (!currentDraft || isSavingRef.current) return;
    if (currentDraft.edited && currentDraft.name.length === 0) return;

    const current = controllerRef.current.filter;

    // Shallow structural copy keeps non-cloneable custom pipe values intact
    // while isolating the emitted record from later in-place pipe edits. A
    // rename relabels the record the dialog opened on (see `draft.source`),
    // so a controlled replacement while the dialog is open cannot mix the
    // drafted name with another filter's values.
    const base: FilterBarFilter =
      currentDraft.mode === 'newName' && currentDraft.source
        ? copyFilter(currentDraft.source)
        : current
          ? copyFilter(current)
          : createEmptyFilter(currentDraft.name);

    const next: FilterBarFilter =
      currentDraft.mode === 'newFilter'
        ? { ...base, name: currentDraft.name, saved: true, changed: false }
        : { ...base, name: currentDraft.name };

    // Without a handler the dialog could never leave the pending state.
    const onSave = configRef.current.onSave;

    if (!onSave) return;

    setPending(true);

    onSave({
      filter: next,
      filterBar,
      status: currentDraft.mode,
      ...(currentDraft.mode === 'newName' && currentDraft.source
        ? { source: copyFilter(currentDraft.source) }
        : {}),
    });
  }, [filterBar]);

  return useMemo(
    () => ({
      draft,
      isSaving,
      error,
      isNameInvalid: Boolean(draft?.edited && draft.name.length === 0),
      openerRef,
      fallbackFocusRef,
      open,
      close,
      setName,
      submit,
      filterSavedSuccessfully,
      filterSavedUnsuccessfully,
      onClosed,
      filterBar,
    }),
    [
      draft,
      isSaving,
      error,
      open,
      close,
      setName,
      submit,
      filterSavedSuccessfully,
      filterSavedUnsuccessfully,
      onClosed,
      filterBar,
    ]
  );
}
