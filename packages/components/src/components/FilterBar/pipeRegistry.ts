import type { ComponentType } from 'react';

import { DatePipe } from './pipes/DatePipe';
import { FlatSelectPipe } from './pipes/FlatSelectPipe';
import { InputPipe } from './pipes/InputPipe';
import { ReadonlyPipe } from './pipes/ReadonlyPipe';
import { TextPipe } from './pipes/TextPipe';
import { TreePipe } from './pipes/TreePipe';
import type {
  FilterBarPipe,
  FilterBarPipeRegistry,
  FilterBarPipeRendererProps,
  FilterBarPipeTemplate,
} from './types';

/**
 * Default pipe registry. Later tasks register the remaining built-in types;
 * a custom registry passed to `pipeRegistry` replaces this map whole.
 */
export const defaultFilterBarPipes: FilterBarPipeRegistry = new Map<
  string,
  ComponentType<FilterBarPipeRendererProps>
>([
  ['readonly', ReadonlyPipe],
  ['text', TextPipe],
  ['input', InputPipe],
  ['select', FlatSelectPipe],
  ['multiselect', FlatSelectPipe],
  ['tree-select', TreePipe],
  ['multi-tree-select', TreePipe],
  ['date', DatePipe],
  ['datetime', DatePipe],
]);

const templateOnlyKeys = new Set([
  'value',
  'values',
  'renderOption',
  'getOptionText',
  'compareWith',
  'selectionCount',
]);

/** Creates a live pipe record from a template without copying template-only options. */
export function pipeFromTemplate(
  template: FilterBarPipeTemplate,
  value: unknown,
  openOnAdd: boolean
): FilterBarPipe {
  const entries = Object.entries(template).filter(
    ([key]) => !templateOnlyKeys.has(key)
  );

  return { ...Object.fromEntries(entries), value, openOnAdd } as FilterBarPipe;
}
