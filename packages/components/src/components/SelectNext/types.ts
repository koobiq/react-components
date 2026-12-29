import type {
  ComponentRef,
  CSSProperties,
  ReactElement,
  ReactNode,
  Ref,
} from 'react';

import type { ExtendableProps, Node } from '@koobiq/react-core';
import type {
  AriaSelectProps,
  ClearPredicate,
  SelectState,
} from '@koobiq/react-primitives';
import type { SelectionMode } from '@react-types/select';

import type { DividerProps } from '../Divider';
import type { DropdownFooterProps } from '../DropdownFooter';
import type {
  FormFieldLabelProps,
  FormFieldErrorProps,
  FormFieldSelectProps,
  FormFieldCaptionProps,
  FormFieldPropLabelAlign,
  FormFieldControlGroupProps,
  FormFieldPropLabelPlacement,
} from '../FormField';
import {
  formFieldPropLabelAlign,
  formFieldPropLabelPlacement,
} from '../FormField';
import type { IconButtonProps } from '../IconButton';
import type { ListItemTextProps } from '../List';
import type { ListItemAddonProps } from '../List/components';
import type { PopoverProps } from '../Popover';
import type { SearchInputProps } from '../SearchInput';
import type { TagProps } from '../Tag';

import type {
  SelectListProps,
  SelectOptionProps,
  SelectSectionProps,
} from './components';

export const selectNextPropSelectedTagsOverflow = [
  'multiline',
  'responsive',
] as const;

export type SelectNextPropSelectedTagsOverflow =
  (typeof selectNextPropSelectedTagsOverflow)[number];

export const selectNextPropLabelPlacement = formFieldPropLabelPlacement;
export type SelectNextPropLabelPlacement = FormFieldPropLabelPlacement;

export const selectNextPropLabelAlign = formFieldPropLabelAlign;
export type SelectNextPropLabelAlign = FormFieldPropLabelAlign;

export type SelectNextTagProps = TagProps;

export type SelectNextItemProps<T extends object = object> =
  SelectOptionProps<T>;
export type SelectNextSectionProps<T extends object = object> =
  SelectSectionProps<T>;
export type SelectNextDividerProps = DividerProps;
export type SelectNextItemTextProps = ListItemTextProps;
export type SelectNextItemAddonProps = ListItemAddonProps;

export type SelectNextProps<
  T extends object,
  M extends SelectionMode = 'single',
> = ExtendableProps<
  {
    /**
     * Defines how selected tags are displayed when they exceed the available space.
     *
     *- `"multiline"` — tags wrap to multiple lines.
     *- `"responsive"` — tags collapse into a summary (e.g., "3 more").
     * @default 'responsive'
     */
    selectedTagsOverflow?: SelectNextPropSelectedTagsOverflow;
    /** Custom renderer for selected tags in multiple selection mode. */
    renderTag?: (item: Node<T>, tagProps: TagProps) => ReactNode;
    /** Handler that is called when the clear button is clicked. */
    onClear?: () => void;
    /** Sets the CSS [`className`](https://developer.mozilla.org/en-US/docs/Web/API/Element/className) for the element. */
    className?: string;
    /** Whether the field can be emptied. */
    isClearable?: boolean;
    /**
     * Decides which selected items the clear button removes: return `true` to
     * clear the item, `false` to keep it. The clear button is hidden when it
     * has nothing to remove. It runs during render, so keep it pure.
     * @default (item) => !item.isDisabled
     */
    clearPredicate?: ClearPredicate<T>;
    /** Whether the selection can be focused but not changed by the user. */
    isReadOnly?: boolean;
    /**
     * Whether the placeholder stays visible when the field is disabled or
     * read-only. Overrides the Form value.
     * @default false
     */
    showPlaceholder?: boolean;
    /** Addon placed before the children. */
    startAddon?: ReactNode;
    /** Addon placed after the children. */
    endAddon?: ReactNode;
    /** Inline styles. */
    style?: CSSProperties;
    /**
     * If `true`, the label is hidden. Be sure to add aria-label to the input element.
     */
    isLabelHidden?: boolean;
    /**
     * The label's overall position relative to the element it is labeling.
     * @default 'top'
     */
    labelPlacement?: SelectNextPropLabelPlacement;
    /**
     * The label's horizontal alignment relative to the element it is labeling.
     * @default 'start'
     */
    labelAlign?: SelectNextPropLabelAlign;
    /** The helper text content. */
    caption?: ReactNode;
    /**
     * If true, the input will take up the full width of its container.
     */
    fullWidth?: boolean;
    /** The load more spinner to render when loading additional items. */
    isLoading?: boolean;
    /** Handler that is called when more items should be loaded, e.g. while scrolling near the bottom. */
    onLoadMore?: () => void;
    /** Unique identifier for testing purposes. */
    'data-testid'?: string | number;
    /** Ref to the control */
    ref?: Ref<HTMLDivElement>;
    /** A render function for displaying the selected value. */
    renderValue?: (
      state: SelectState<T, M>,
      states: {
        isInvalid?: boolean;
        isDisabled?: boolean;
        isReadOnly?: boolean;
        isRequired?: boolean;
      }
    ) => ReactNode;
    /** Content to display when no items are available. */
    noItemsText?: ReactNode;
    /** Content to display when items are loading. */
    loadingText?: ReactNode;
    /** Content to display at the bottom of the dropdown. */
    dropdownFooter?: ReactNode;
    /** Enables search input for filtering items in the list. */
    isSearchable?: boolean;
    /** If `true`, disables automatic highlighting of search matches in items. */
    disableHighlight?: boolean;
    /**
     * The minimum number of options required for the search input to be rendered.
     * Used together with `isSearchable`.
     * @default 0
     */
    minOptionsThreshold?: number;
    /** The value of the Select search input (controlled). */
    inputValue?: string;
    /** The default value of the Select search input (uncontrolled). */
    defaultInputValue?: string;
    /** Handler that is called when the Select search input value changes. */
    onInputChange?: (value: string) => void;
    /**
     * Values the rendered items depend on. The collection caches an item by its
     * object identity, so a value used inside the render function — a search
     * query, for instance — has to be listed here for the items to re-render.
     * The array must keep the same length between renders; to depend on a
     * list, wrap it: `[filters]`.
     */
    dependencies?: ReadonlyArray<unknown>;
    /** The filter function used to determine if an option should be included in the Select list. */
    defaultFilter?: (textValue: string, inputValue: string) => boolean;
    /** The props used for each slot inside. */
    slotProps?: {
      popover?: PopoverProps;
      label?: FormFieldLabelProps;
      clearButton?: IconButtonProps;
      control?: FormFieldSelectProps;
      caption?: FormFieldCaptionProps;
      group?: FormFieldControlGroupProps;
      dropdownFooter?: DropdownFooterProps;
      errorMessage?: FormFieldErrorProps;
      list?: Omit<SelectListProps<T, M>, 'state'>;
      'search-input'?: SearchInputProps;
    };
  },
  Omit<
    AriaSelectProps<T, M>,
    | 'description'
    | 'validationState'
    | 'selectedKey'
    | 'onSelectionChange'
    | 'defaultSelectedKey'
  >
>;

export type SelectNextComponent = <
  T extends object,
  M extends SelectionMode = 'single',
>(
  props: SelectNextProps<T, M>
) => ReactElement | null;

export type SelectNextRef = ComponentRef<'div'>;
