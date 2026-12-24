'use client';

import { createContext, useContext, type ReactNode } from 'react';

import type { InlineEditRenderEditProps } from './types';

export type InlineEditPresetRegistration<T = unknown> = {
  /** Latest control value; used to sync View Mode while idle. */
  controlValue: T;
  getValue: () => T;
  setValue?: (value: T) => void;
  renderDefaultView: (displayedValue: T) => ReactNode;
  renderEdit: (props: InlineEditRenderEditProps<T>) => ReactNode;
  defaultShowActions?: boolean;
  /** Called when Edit Mode opens with the value shown in View Mode. */
  onEditOpen?: (openedValue: T) => void;
  /** Restores the exact state captured when Edit Mode opened, if setValue cannot express it. */
  restoreOpened?: () => void;
  /** Restores the rollback baseline (initial value or last successful save). */
  restoreRollback?: () => void;
  /** Updates the rollback baseline after a successful save. */
  commitRollbackSnapshot?: (submittedValue: T) => void;
  /** Syncs the rollback baseline from the current control value while idle in View Mode. */
  refreshRollbackSnapshot?: () => void;
  /** Extra validation before close; runs after Inline Edit `validate`. */
  validateDraft?: () => ReactNode;
  /** Whether Edit Mode renders a single- or multiple-select editor. */
  editorKind?: 'default' | 'select-single' | 'select-multiple';
};

export type InlineEditPresetContextValue = {
  registerPreset<T>(registration: InlineEditPresetRegistration<T>): () => void;
  compareWith(a: unknown, b: unknown): boolean;
};

const InlineEditPresetContext =
  createContext<InlineEditPresetContextValue | null>(null);

export function InlineEditPresetProvider({
  value,
  children,
}: {
  value: InlineEditPresetContextValue;
  children: ReactNode;
}) {
  return (
    <InlineEditPresetContext.Provider value={value}>
      {children}
    </InlineEditPresetContext.Provider>
  );
}

export function useInlineEditPresetContext() {
  const context = useContext(InlineEditPresetContext);

  if (!context) {
    throw new Error('Inline Edit presets must be rendered inside InlineEdit.');
  }

  return context;
}

export function useOptionalInlineEditPresetContext() {
  return useContext(InlineEditPresetContext);
}
