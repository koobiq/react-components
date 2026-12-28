import type { AutocompleteProps as AriaAutocompleteProps } from '@koobiq/react-primitives';

export type DropdownMenuAutocompleteProps = AriaAutocompleteProps & {
  /** If `true`, disables automatic highlighting of search matches in items. */
  disableHighlight?: boolean;
};
