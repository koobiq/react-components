'use client';

import { createContext, useContext } from 'react';

import type {
  FilterBarNameResolver,
  FilterBarPipe,
  FilterBarPipeId,
  FilterBarPipeRegistry,
  FilterBarPipeTemplate,
} from './types';
import type { useFilterBarStrings } from './useFilterBarStrings';

export type FilterBarContextValue = {
  pipeRegistry: FilterBarPipeRegistry;
  pipeTemplates?: readonly FilterBarPipeTemplate[];
  isDisabled: boolean;
  /** Bar-level inverse of "all selected equals nothing selected". */
  retainAllSelectedValues: boolean;
  openPipe: FilterBarPipe | null;
  requestOpen: (id: FilterBarPipeId) => void;
  onOpenChange: (pipe: FilterBarPipe, isOpen: boolean) => void;
  /** Registers a focus-only opener (e.g. an `input` pipe's field) that opens without an overlay. */
  registerOpenHandler: (pipe: FilterBarPipe, handler: () => void) => () => void;
  onChange: (pipe: FilterBarPipe, value: unknown) => void;
  onClear: (pipe: FilterBarPipe, value?: unknown) => void;
  onRemove: (pipe: FilterBarPipe) => void;
  resolveLabel: (pipe: FilterBarPipe) => string;
  resolveTemplateName: (template: FilterBarPipeTemplate) => string;
  nameResolver?: FilterBarNameResolver;
  strings: ReturnType<typeof useFilterBarStrings>;
};

export const FilterBarContext = createContext<FilterBarContextValue | null>(
  null
);

export const useFilterBarContext = (): FilterBarContextValue | null =>
  useContext(FilterBarContext);
