'use client';

import { IconArrowRotateRight16, IconChevronDown16 } from '@koobiq/react-icons';

import { Button } from '../Button';

import s from './FilterBar.module.css';
import { useFilterBarContext } from './FilterBarContext';
import { useFilterBarStrings } from './useFilterBarStrings';

/** Built-in refresh and refresh-settings buttons; behavior is left to the consumer. */
export const FilterBarRefresher = () => {
  const context = useFilterBarContext();
  const fallbackStrings = useFilterBarStrings();
  const strings = context?.strings ?? fallbackStrings;

  return (
    <div
      className={s.refresher}
      data-slot="filter-bar-refresher"
      data-testid="filter-bar-refresher"
    >
      <Button
        variant="contrast-transparent"
        onlyIcon
        startIcon={<IconArrowRotateRight16 />}
        isDisabled={context?.isDisabled}
        aria-label={strings.format('refresher', 'refresh')}
      />
      <Button
        variant="contrast-transparent"
        onlyIcon
        startIcon={<IconChevronDown16 />}
        isDisabled={context?.isDisabled}
        aria-label={strings.format('refresher', 'settings')}
      />
    </div>
  );
};

FilterBarRefresher.displayName = 'FilterBarRefresher';
