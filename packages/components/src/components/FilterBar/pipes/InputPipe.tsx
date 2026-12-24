'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { useIsomorphicEffect } from '@koobiq/react-core';

import { Input } from '../../Input';
import s from '../FilterBar.module.css';
import { useFilterBarContext } from '../FilterBarContext';
import type { FilterBarPipeRendererProps } from '../types';
import { usePipeEditor } from '../usePipeEditor';

const toText = (value: unknown): string =>
  typeof value === 'string' ? value : value == null ? '' : String(value);

/** Bare text field pipe that commits the trimmed value after a debounce. */
export const InputPipe = (props: FilterBarPipeRendererProps) => {
  const { pipe, label, onChange, onClear } = props;
  const { triggerRef, isDisabled } = usePipeEditor(props);
  const context = useFilterBarContext();
  const registerOpenHandler = context?.registerOpenHandler;

  const debounceTime = pipe.debounceTime ?? 200;
  const minLength = pipe.minLength ?? 1;

  const [draft, setDraft] = useState(() => toText(pipe.value));
  const [seededPipe, setSeededPipe] = useState(pipe);

  if (seededPipe !== pipe) {
    setSeededPipe(pipe);
    setDraft(toText(pipe.value));
  }

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isComposingRef = useRef(false);

  const cancelPending = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Disabling cancels a pending commit even if the bar is re-enabled before
  // the original debounce deadline.
  useEffect(() => {
    cancelPending();
    isComposingRef.current = false;

    return cancelPending;
  }, [pipe, isDisabled, cancelPending]);

  const focusInput = useCallback(() => {
    triggerRef.current?.focus();
  }, [triggerRef]);

  useIsomorphicEffect(() => {
    if (isDisabled || !registerOpenHandler) return;

    return registerOpenHandler(pipe, focusInput);
  }, [registerOpenHandler, pipe, focusInput, isDisabled]);

  const scheduleCommit = useCallback(
    (raw: string) => {
      cancelPending();

      timerRef.current = setTimeout(() => {
        timerRef.current = null;

        if (pipe.disabled || context?.isDisabled) return;

        const trimmed = raw.trim();
        const nextValue = trimmed.length >= minLength ? trimmed : null;

        if ((pipe.value ?? null) === nextValue) return;

        onChange(nextValue);
      }, debounceTime);
    },
    [
      cancelPending,
      debounceTime,
      minLength,
      pipe,
      context?.isDisabled,
      onChange,
    ]
  );

  const handleClear = useCallback(() => {
    cancelPending();
    setDraft('');
    onClear(null);
  }, [cancelPending, onClear]);

  return (
    <div
      className={s.input}
      data-slot="filter-bar-input-pipe"
      data-empty={!draft || undefined}
      data-disabled={isDisabled || undefined}
    >
      <Input
        ref={(node) => {
          triggerRef.current = node;
        }}
        fullWidth
        aria-label={label}
        placeholder={label}
        value={draft}
        isDisabled={isDisabled}
        isClearable={pipe.cleanable && !isDisabled}
        onChange={(next) => {
          setDraft(next);
          if (!isComposingRef.current) scheduleCommit(next);
        }}
        onClear={handleClear}
        slotProps={{
          input: {
            onCompositionStart: () => {
              isComposingRef.current = true;
              cancelPending();
            },
            onCompositionEnd: (event) => {
              isComposingRef.current = false;
              scheduleCommit(event.currentTarget.value);
            },
          },
        }}
      />
    </div>
  );
};

InputPipe.displayName = 'InputPipe';
