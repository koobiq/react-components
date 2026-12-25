'use client';

import { useContext, useEffect } from 'react';

import {
  useControlledState,
  useFilter,
  useLocalizedStringFormatter,
  usePrevious,
} from '@koobiq/react-core';
import {
  Autocomplete as AriaAutocomplete,
  OverlayTriggerStateContext,
  Provider,
} from '@koobiq/react-primitives';

import type { SearchInputProps } from '../../../SearchInput';
import { SearchInputContext } from '../../../SearchInput/SearchInputContext';
import intlMessages from '../../intl';

import s from './DropdownMenuAutocomplete.module.css';
import type { DropdownMenuAutocompleteProps } from './types';

/**
 * Filters the items of a dropdown menu with a field. The field has to be a
 * sibling of the menu, not a child of it: the menu clears the field context for
 * its own subtree. The field may also live outside the popover, next to the
 * whole `DropdownMenu`.
 */
export function DropdownMenuAutocomplete(props: DropdownMenuAutocompleteProps) {
  const {
    inputValue: inputValueProp,
    defaultInputValue = '',
    onInputChange,
    ...otherProps
  } = props;

  const { contains } = useFilter({ sensitivity: 'base' });
  const t = useLocalizedStringFormatter(intlMessages);
  const overlayState = useContext(OverlayTriggerStateContext);

  const [inputValue, setInputValue] = useControlledState(
    inputValueProp,
    defaultInputValue,
    onInputChange
  );

  const isOpen = overlayState?.isOpen;
  const wasOpen = usePrevious(isOpen);

  useEffect(() => {
    if (wasOpen !== true || isOpen || inputValue === '') {
      return;
    }

    setInputValue('');
  }, [wasOpen, isOpen, inputValue, setInputValue]);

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
      <AriaAutocomplete
        filter={contains}
        {...otherProps}
        inputValue={inputValue}
        onInputChange={setInputValue}
      />
    </Provider>
  );
}

DropdownMenuAutocomplete.displayName = 'DropdownMenu.Autocomplete';
