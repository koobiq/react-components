import type {
  ComponentRef,
  CSSProperties,
  ReactElement,
  ReactNode,
  Ref,
} from 'react';

import type { DataAttributeProps } from '@koobiq/react-core';
import type { AriaComboBoxProps } from '@koobiq/react-primitives';

import type { ItemProps, SectionProps } from '../Collections';
import type { DropdownFooterProps } from '../DropdownFooter';
import {
  formFieldControlGroupPropVariant,
  formFieldPropLabelAlign,
  formFieldPropLabelPlacement,
} from '../FormField';
import type {
  FormFieldCaptionProps,
  FormFieldControlGroupProps,
  FormFieldControlGroupPropVariant,
  FormFieldErrorProps,
  FormFieldInputProps,
  FormFieldLabelProps,
  FormFieldPropLabelAlign,
  FormFieldPropLabelPlacement,
  FormFieldProps,
} from '../FormField';
import type { IconButtonProps } from '../IconButton';
import type { ListInnerProps, ListItemTextProps } from '../List';
import type { ListItemAddonProps } from '../List/components';
import type { PopoverProps } from '../Popover';

export const autocompletePropLabelPlacement = formFieldPropLabelPlacement;
export type AutocompletePropLabelPlacement = FormFieldPropLabelPlacement;

export const autocompletePropLabelAlign = formFieldPropLabelAlign;
export type AutocompletePropLabelAlign = FormFieldPropLabelAlign;

export const autocompletePropVariant = formFieldControlGroupPropVariant;
export type AutocompleteInputPropVariant = FormFieldControlGroupPropVariant;

export type AutocompleteItemProps<T extends object = object> = ItemProps<T>;
export type AutocompleteSectionProps<T extends object = object> =
  SectionProps<T>;
export type AutocompleteItemTextProps = ListItemTextProps;
export type AutocompleteItemAddonProps = ListItemAddonProps;

export type AutocompleteProps<T extends object = object> = {
  /** Additional CSS-classes. */
  className?: string;
  /** Inline styles */
  style?: CSSProperties;
  /** If `true`, the label is hidden. Be sure to add aria-label to the input element. */
  isLabelHidden?: boolean;
  /** The helper text content. */
  caption?: ReactNode;
  /** Addon placed before the children. */
  startAddon?: ReactNode;
  /** Addon placed after the children. */
  endAddon?: ReactNode;
  /**
   * The label's overall position relative to the element it is labeling.
   * @default 'top'
   */
  labelPlacement?: AutocompletePropLabelPlacement;
  /**
   * The label's horizontal alignment relative to the element it is labeling.
   * @default 'start'
   */
  labelAlign?: AutocompletePropLabelAlign;
  /**
   * Whether the placeholder stays visible when the field is disabled or
   * read-only. Overrides the Form value.
   * @default false
   */
  showPlaceholder?: boolean;
  /**
   * The variant to use.
   * @default 'filled'
   */
  variant?: AutocompleteInputPropVariant;
  /** If `true`, the input will take up the full width of its container. */
  fullWidth?: boolean;
  /** If `true`, it hides the chevron that opens and closes the menu list. */
  disableShowChevron?: boolean;
  /** If `true`, disables automatic highlighting of search matches in items. */
  disableHighlight?: boolean;
  /** The filter function used to determine if a option should be included in the Autocomplete list. */
  defaultFilter?: (textValue: string, inputValue: string) => boolean;
  /** Ref to the input */
  ref?: Ref<HTMLInputElement>;
  /** The props used for each slot inside. */
  slotProps?: {
    root?: FormFieldProps;
    popover?: PopoverProps;
    label?: FormFieldLabelProps;
    input?: FormFieldInputProps;
    clearButton?: IconButtonProps;
    caption?: FormFieldCaptionProps;
    group?: FormFieldControlGroupProps;
    errorMessage?: FormFieldErrorProps;
    dropdownFooter?: DropdownFooterProps;
    list?: Omit<ListInnerProps<object>, 'state'>;
  };
  /**
   * Whether the autocomplete allows the menu to be open when the collection is empty.
   * @default true
   */
  allowsEmptyCollection?: boolean;
  /** Content to display when no items are available. */
  noItemsText?: ReactNode;
  /** Whether the field can be emptied. */
  isClearable?: boolean;
  /** Handler that is called when the clear button is clicked. */
  onClear?: () => void;
  /** The load more spinner to render when loading additional items. */
  isLoading?: boolean;
  /** Handler that is called when more items should be loaded, e.g. while scrolling near the bottom. */
  onLoadMore?: () => void;
  /** Content to display when items are loading. */
  loadingText?: ReactNode;
  /** Content to display at the bottom of the dropdown. */
  dropdownFooter?: ReactNode;
} & DataAttributeProps &
  Omit<AriaComboBoxProps<T>, 'description' | 'validationState'>;

export type AutocompleteComponent = <T extends object = object>(
  props: AutocompleteProps<T>
) => ReactElement | null;

export type AutocompleteRef = ComponentRef<'input'>;
