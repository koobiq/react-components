import type { FilterBarBaseProps } from './types';

/** FilterBar-specific props that must not be forwarded to the root DOM element. */
export const filterBarOwnedPropKeys = [
  'filter',
  'defaultFilter',
  'onFilterChange',
  'onChangePipe',
  'onClearPipe',
  'onRemovePipe',
  'onClosePipe',
  'pipeTemplates',
  'pipeRegistry',
  'nameResolver',
  'localeOverrides',
  'retainAllSelectedValues',
  'disableStateSaving',
  'stateSavingKey',
  'filters',
  'add',
  'reset',
  'refresher',
  'search',
  'children',
] as const;

export function omitFilterBarOwnedProps(
  props: FilterBarBaseProps
): Omit<FilterBarBaseProps, (typeof filterBarOwnedPropKeys)[number]> {
  const result = { ...props } as Record<string, unknown>;

  for (const key of filterBarOwnedPropKeys) {
    delete result[key];
  }

  return result as Omit<
    FilterBarBaseProps,
    (typeof filterBarOwnedPropKeys)[number]
  >;
}
