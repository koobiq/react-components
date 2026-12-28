'use client';

import { useContext, useMemo } from 'react';
import type { ReactNode } from 'react';

import { useFilter, useLocalizedStringFormatter } from '@koobiq/react-core';
import {
  Autocomplete as AriaAutocomplete,
  AutocompleteStateContext,
  Provider,
} from '@koobiq/react-primitives';

import type { HighlightContextValue } from '../../../Highlight/HighlightQueryContext';
import type { SearchInputProps } from '../../../SearchInput';
import { SearchInputContext } from '../../../SearchInput/SearchInputContext';
import { DropdownMenuAutocompleteBridge } from '../../DropdownMenuContext';
import { DropdownMenuHighlightContext } from '../../DropdownMenuHighlightContext';
import intlMessages from '../../intl';

import s from './DropdownMenuAutocomplete.module.css';
import type { DropdownMenuAutocompleteProps } from './types';

function HighlightQueryBridge({
  disableHighlight,
  children,
}: {
  disableHighlight?: boolean;
  children?: ReactNode;
}) {
  const autocomplete = useContext(AutocompleteStateContext);
  const query = autocomplete?.inputValue;

  const value = useMemo<HighlightContextValue>(
    () => ({
      query,
      autoHighlightDisabled: Boolean(disableHighlight),
    }),
    [query, disableHighlight]
  );

  return (
    <DropdownMenuHighlightContext.Provider value={value}>
      {children}
    </DropdownMenuHighlightContext.Provider>
  );
}

/**
 * Filters the items of a dropdown menu with a field. The field has to be a
 * sibling of the menu, not a child of it: the menu clears the field context for
 * its own subtree. The field may also live outside the popover, next to the
 * whole `DropdownMenu`.
 */
export function DropdownMenuAutocomplete({
  disableHighlight,
  children,
  ...props
}: DropdownMenuAutocompleteProps) {
  const { contains } = useFilter({ sensitivity: 'base' });
  const t = useLocalizedStringFormatter(intlMessages);

  const searchInputProps: SearchInputProps = {
    autoFocus: true,
    fullWidth: true,
    isLabelHidden: true,
    className: s.search,
    variant: 'transparent',
    placeholder: t.format('search'),
    'aria-label': t.format('search'),
  };

  return (
    <Provider values={[[SearchInputContext, searchInputProps]]}>
      <AriaAutocomplete filter={contains} {...props}>
        <DropdownMenuAutocompleteBridge>
          <HighlightQueryBridge disableHighlight={disableHighlight}>
            {children}
          </HighlightQueryBridge>
        </DropdownMenuAutocompleteBridge>
      </AriaAutocomplete>
    </Provider>
  );
}

DropdownMenuAutocomplete.displayName = 'DropdownMenu.Autocomplete';
