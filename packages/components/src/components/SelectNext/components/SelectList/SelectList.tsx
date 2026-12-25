'use client';

import type { ComponentPropsWithRef, CSSProperties, ReactNode } from 'react';
import { useMemo, useRef } from 'react';

import {
  clsx,
  useFilter,
  mergeProps,
  useMultiRef,
  useControlledState,
  useLocalizedStringFormatter,
} from '@koobiq/react-core';
import {
  useListBox,
  getItemCount,
  useAutocomplete,
  useAutocompleteState,
  // eslint-disable-next-line camelcase
  UNSTABLE_useFilteredListState,
} from '@koobiq/react-primitives';
import type {
  SelectState,
  AutocompleteAria,
  AriaListBoxProps,
} from '@koobiq/react-primitives';
import type { SelectionMode } from '@react-types/select';

import { utilClasses } from '../../../../styles/utility';
import { Divider, type DividerProps } from '../../../Divider';
import {
  DropdownFooter,
  type DropdownFooterProps,
} from '../../../DropdownFooter';
import { HighlightQueryContext } from '../../../Highlight/HighlightQueryContext';
import type { HighlightContextValue } from '../../../Highlight/HighlightQueryContext';
import { ListEmptyState, ListLoadingState } from '../../../List/components';
import { SearchInput, type SearchInputProps } from '../../../SearchInput';
import intlMessages from '../../intl';
import { SelectContext } from '../../SelectContext';
import { CollectionRoot } from '../../utils';

import s from './SelectList.module.css';

const { list } = utilClasses;

export type SelectListProps<
  T extends object,
  M extends SelectionMode = 'single',
> = {
  state: SelectState<T, M>;
  /** The filter function used to determine if a option should be included in the Select list. */
  defaultFilter?: (textValue: string, inputValue: string) => boolean;
  /** The value of the Select search input (controlled). */
  inputValue?: string;
  /** The default value of the Select search input (uncontrolled). */
  defaultInputValue?: string;
  /** Handler that is called when the Select search input value changes. */
  onInputChange?: (value: string) => void;
  /** Additional CSS-classes. */
  className?: string;
  /** Inline styles. */
  style?: CSSProperties;
  /** The load more spinner to render when loading additional items. */
  isLoading?: boolean;
  /** Handler that is called when more items should be loaded, e.g. while scrolling near the bottom. */
  onLoadMore?: () => void;
  /** Content to display when no items are available. */
  noItemsText?: ReactNode;
  /** Content to display when items are loading. */
  loadingText?: ReactNode;
  /** Enables search input for filtering items in the list. */
  isSearchable?: boolean;
  /** If `true`, disables automatic highlighting of search matches in items. */
  disableHighlight?: boolean;
  /** The minimum number of options required for the search input to be rendered. */
  minOptionsThreshold?: number;
  dropdownFooter?: ReactNode;
  /** The props used for each slot inside. */
  slotProps?: {
    divider?: DividerProps;
    /** The props used for the dropdown footer slot. */
    dropdownFooter?: DropdownFooterProps;
    root?: ComponentPropsWithRef<'div'>;
    'search-input'?: SearchInputProps;
  };
} & Omit<AriaListBoxProps<T>, 'children'>;

export function SelectList<
  T extends object,
  M extends SelectionMode = 'single',
>(props: SelectListProps<T, M>) {
  const {
    style,
    isLoading,
    className,
    onLoadMore,
    slotProps,
    inputValue,
    isSearchable,
    disableHighlight,
    onInputChange,
    defaultFilter,
    state: inState,
    defaultInputValue,
    dropdownFooter,
    minOptionsThreshold = 0,
    noItemsText: noItemsTextProp,
    loadingText: loadingTextProp,
  } = props;

  const t = useLocalizedStringFormatter(intlMessages);

  const domRef = useRef(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const collectionRef = useRef<HTMLElement>(null);

  // search
  const { contains } = useFilter({ sensitivity: 'base' });

  const [filterText, setFilterText] = useControlledState(
    inputValue,
    defaultInputValue ?? '',
    onInputChange
  );

  // The count comes from the unfiltered collection, so that narrowing the results
  // below the threshold doesn't unmount the search input while the user types.
  const isSearchVisible =
    Boolean(isSearchable) &&
    getItemCount(inState.collection) >= minOptionsThreshold;

  const noItemsText = (() => {
    if (noItemsTextProp !== undefined) return noItemsTextProp;

    const hasQuery = isSearchVisible && filterText.trim().length > 0;

    return hasQuery ? t.format('nothing found') : t.format('empty items');
  })();

  const autocompleteState = useAutocompleteState({
    inputValue: isSearchVisible ? filterText : '',
    onInputChange: isSearchVisible ? setFilterText : () => {},
  });

  const {
    inputProps,
    collectionProps,
    filter: filterFn,
    collectionRef: mergedCollectionRef,
  } = useAutocomplete(
    {
      inputRef,
      collectionRef,
      filter: defaultFilter || contains,
    },
    autocompleteState
  );

  const listRef = useMultiRef([mergedCollectionRef, domRef]);

  const state = UNSTABLE_useFilteredListState(
    inState,
    isSearchVisible ? filterFn : null
  );

  const isEmpty = state.collection.size === 0;

  const { listBoxProps } = useListBox(
    mergeProps(props, isSearchVisible ? collectionProps : null),
    state,
    domRef
  );

  const rootProps = mergeProps({ className: s.base }, slotProps?.root);

  const listProps = mergeProps(
    {
      style,
      ref: listRef,
      'data-padded': true,
      className: clsx(list, className),
    },
    listBoxProps
  );

  const searchInputProps = mergeProps<
    [
      SearchInputProps,
      SearchInputProps | undefined,
      AutocompleteAria<T>['inputProps'],
    ]
  >(
    {
      autoFocus: true,
      fullWidth: true,
      isLabelHidden: true,
      className: s.search,
      placeholder: t.format('search'),
      'aria-label': t.format('search'),
      variant: 'transparent',
    },
    slotProps?.['search-input'],
    inputProps
  );

  const loadingText = loadingTextProp ?? t.format('loading');

  const highlightContext = useMemo<HighlightContextValue>(
    () => ({
      query: isSearchVisible ? filterText : undefined,
      autoHighlightDisabled: Boolean(disableHighlight),
    }),
    [isSearchVisible, filterText, disableHighlight]
  );

  const { collection } = state;

  return (
    <div {...rootProps}>
      {isSearchVisible && (
        <>
          <SearchInput ref={inputRef} {...searchInputProps} />
          <Divider disablePaddings {...slotProps?.divider} />
        </>
      )}
      <ul {...listProps}>
        <SelectContext.Provider value={state}>
          <HighlightQueryContext.Provider value={highlightContext}>
            <CollectionRoot collection={collection} />
          </HighlightQueryContext.Provider>
        </SelectContext.Provider>
        <ListEmptyState
          isEmpty={isEmpty}
          isLoading={isLoading}
          noItemsText={noItemsText}
        />
        <ListLoadingState
          root={domRef.current}
          isLoading={isLoading}
          onLoadMore={onLoadMore}
          loadingText={loadingText}
          observeDeps={[state.collection]}
        />
      </ul>
      <DropdownFooter {...slotProps?.dropdownFooter}>
        {dropdownFooter}
      </DropdownFooter>
    </div>
  );
}
