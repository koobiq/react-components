'use client';

import { Button } from '../Button';

import { useFilterBarContext } from './FilterBarContext';
import type { FilterBarFilter, FilterBarResetConfig } from './types';
import { getPipeId } from './useFilterBarState';
import { useFilterBarStrings } from './useFilterBarStrings';

export type FilterBarResetProps = {
  filter: FilterBarFilter | null;
  config: FilterBarResetConfig;
};

/** Publishes the current filter through `onResetFilter` and opens pipes flagged with `openOnReset`. */
export const FilterBarReset = ({ filter, config }: FilterBarResetProps) => {
  const context = useFilterBarContext();
  const fallbackStrings = useFilterBarStrings();
  const strings = context?.strings ?? fallbackStrings;

  const handlePress = () => {
    config.onResetFilter?.(filter);

    if (context?.isDisabled) return;

    for (const pipe of filter?.pipes ?? []) {
      if (pipe.openOnReset && !pipe.disabled && pipe.type !== 'readonly') {
        context?.requestOpen(getPipeId(pipe));
      }
    }
  };

  return (
    <div data-slot="filter-bar-reset">
      <Button
        variant="theme-transparent"
        isDisabled={context?.isDisabled}
        onPress={handlePress}
      >
        {config.children ?? strings.format('reset', 'buttonName')}
      </Button>
    </div>
  );
};

FilterBarReset.displayName = 'FilterBarReset';
