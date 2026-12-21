'use client';

import { useCallback, useRef } from 'react';
import type { RefObject } from 'react';

import { useFilterBarContext } from './FilterBarContext';
import type { FilterBarPipeRendererProps } from './types';

export type PipeEditorState = {
  /** Focusable pipe control (trigger button or bare field) and popover anchor. */
  triggerRef: RefObject<HTMLElement | null>;
  /** Whether the pipe's popover is open. */
  isOpen: boolean;
  /** Whether the pipe is disabled by its own flag or by the bar. */
  isDisabled: boolean;
  /** Opens the pipe's popover unless disabled. */
  open: () => void;
  /** Closes the pipe's popover. */
  close: () => void;
  /** Controlled `Popover` open-state handler. */
  onOpenChange: (isOpen: boolean) => void;
};

/** Owns popover open/close state for a pipe through the root FilterBar context. */
export function usePipeEditor({
  pipe,
  isOpen,
  onOpenChange,
}: FilterBarPipeRendererProps): PipeEditorState {
  const context = useFilterBarContext();
  const triggerRef = useRef<HTMLElement | null>(null);
  const isDisabled = Boolean(context?.isDisabled || pipe.disabled);

  const open = useCallback(() => {
    if (!isDisabled) onOpenChange(true);
  }, [isDisabled, onOpenChange]);

  const close = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  return {
    triggerRef,
    isOpen: isOpen && !isDisabled,
    isDisabled,
    open,
    close,
    onOpenChange,
  };
}
