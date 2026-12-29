'use client';

import { forwardRef, useCallback, useMemo, useRef, useState } from 'react';
import type { Ref } from 'react';

import {
  clsx,
  mergeProps,
  useDOMRef,
  useElementSize,
  useFilter,
} from '@koobiq/react-core';
import { IconChevronDownS16 } from '@koobiq/react-icons';
import {
  useComboBox,
  useComboBoxState,
  FieldErrorContext,
  removeDataAttributes,
  useSlottedContext,
  FormContext,
  ButtonContext,
  DEFAULT_SLOT,
  Provider,
} from '@koobiq/react-primitives';

import { Section, Item } from '../Collections';
import { DropdownFooter } from '../DropdownFooter';
import { useForm } from '../Form';
import type {
  FormFieldProps,
  FormFieldErrorProps,
  FormFieldInputProps,
  FormFieldLabelProps,
  FormFieldCaptionProps,
  FormFieldControlGroupProps,
} from '../FormField';
import { FormField, FormFieldClearButton } from '../FormField';
import { HighlightQueryContext } from '../Highlight/HighlightQueryContext';
import type { HighlightContextValue } from '../Highlight/HighlightQueryContext';
import { IconButton } from '../IconButton';
import { List, ListInner } from '../List';
import type { ListInnerProps } from '../List';
import type { PopoverInnerProps, PopoverProps } from '../Popover';
import { PopoverInner } from '../Popover/PopoverInner';

import s from './Autocomplete.module.css';
import type {
  AutocompleteRef,
  AutocompleteProps,
  AutocompleteComponent,
} from './index';

export function AutocompleteRender<T extends object = object>(
  props: Omit<AutocompleteProps<T>, 'ref'>,
  ref: Ref<AutocompleteRef>
) {
  const inputRef = useDOMRef<HTMLInputElement>(ref);

  const {
    variant = 'filled',
    disableShowChevron = false,
    disableHighlight = false,
    allowsEmptyCollection = true,
    label,
    style,
    caption,
    onClear,
    endAddon,
    slotProps,
    className,
    isLoading,
    fullWidth,
    isRequired,
    labelAlign,
    showPlaceholder,
    startAddon,
    onLoadMore,
    noItemsText,
    loadingText,
    isClearable,
    errorMessage,
    isLabelHidden,
    labelPlacement,
    allowsCustomValue,
    dropdownFooter,
    'data-testid': testId,
    onOpenChange: onOpenChangeProp,
    isDisabled: isDisabledProp,
    isReadOnly: isReadOnlyProp,
    defaultFilter: defaultFilterProp,
  } = props;

  const { isDisabled: formIsDisabled, isReadOnly: formIsReadOnly } = useForm();

  const isDisabled = isDisabledProp ?? formIsDisabled;
  const isReadOnly = isReadOnlyProp ?? formIsReadOnly;

  const { contains } = useFilter({ sensitivity: 'base' });

  // Opening a combobox via focus or the chevron shows all options while the
  // input holds the committed selection's label; wait for an edit before
  // highlighting, while allowing input-triggered opens to highlight immediately.
  const [isUnfilteredOpen, setIsUnfilteredOpen] = useState(false);

  const handleOpenChange = useCallback<
    NonNullable<AutocompleteProps<T>['onOpenChange']>
  >(
    (isOpen, menuTrigger) => {
      setIsUnfilteredOpen(
        isOpen && (menuTrigger === 'focus' || menuTrigger === 'manual')
      );

      onOpenChangeProp?.(isOpen, menuTrigger);
    },
    [onOpenChangeProp]
  );

  const state = useComboBoxState(
    removeDataAttributes({
      ...props,
      isDisabled,
      isReadOnly,
      allowsEmptyCollection,
      onOpenChange: handleOpenChange,
      defaultFilter: defaultFilterProp || contains,
    })
  );

  const [prevInputValue, setPrevInputValue] = useState(state.inputValue);

  if (state.inputValue !== prevInputValue) {
    setPrevInputValue(state.inputValue);

    if (isUnfilteredOpen) {
      setIsUnfilteredOpen(false);
    }
  }

  const isSelectedText =
    state.selectedItem != null &&
    state.inputValue === state.selectedItem.textValue;

  const highlightQuery =
    isUnfilteredOpen && isSelectedText ? undefined : state.inputValue;

  const highlightContext = useMemo<HighlightContextValue>(
    () => ({
      query: highlightQuery,
      autoHighlightDisabled: Boolean(disableHighlight),
    }),
    [highlightQuery, disableHighlight]
  );

  const { validationBehavior: formValidationBehavior } =
    useSlottedContext(FormContext) || {};

  const validationBehavior =
    props.validationBehavior ?? formValidationBehavior ?? 'aria';

  // Setup refs
  const buttonRef = useRef(null);
  const listBoxRef = useRef(null);
  const popoverRef = useRef(null);

  const {
    buttonProps,
    listBoxProps,
    descriptionProps,
    errorMessageProps,
    inputProps: inputPropsAria,
    labelProps: labelPropsAria,
    ...validation
  } = useComboBox(
    removeDataAttributes({
      ...props,
      inputRef,
      buttonRef,
      listBoxRef,
      popoverRef,
      isDisabled,
      isReadOnly,
      validationBehavior,
    }),
    state
  );

  const clearButtonIsHidden = allowsCustomValue
    ? !state.inputValue
    : !state.selectedItem;

  const handleClear = useCallback(() => {
    if (isReadOnly) return;

    state.selectionManager.setSelectedKeys(new Set());
    onClear?.();
  }, [isReadOnly, onClear, state]);

  const { isInvalid } = validation;

  // Match the Popover width to the control element's width.
  const { ref: containerRef, width } = useElementSize();

  const labelProps = mergeProps<(FormFieldLabelProps | undefined)[]>(
    { isHidden: isLabelHidden, isRequired, children: label },
    labelPropsAria,
    slotProps?.label
  );

  const rootProps = mergeProps<(FormFieldProps | undefined)[]>(
    {
      style,
      fullWidth,
      labelAlign,
      labelPlacement,
      'data-testid': testId,
      'data-variant': variant,
      className: clsx(s.base, className),
      'data-invalid': isInvalid || undefined,
      'data-readonly': isReadOnly || undefined,
      'data-disabled': isDisabled || undefined,
      'data-required': isRequired || undefined,
      'data-show-chevron': !disableShowChevron || undefined,
    },
    slotProps?.root
  );

  const popoverProps = mergeProps<
    [PopoverInnerProps, PopoverProps | undefined]
  >(
    {
      state,
      offset: 4,
      popoverRef,
      type: 'listbox',
      hideArrow: true,
      isNonModal: true,
      maxBlockSize: 256,
      className: s.popover,
      'data-slot': 'dropdown',
      anchorRef: containerRef,
      placement: 'bottom start',
      size: Math.max(width, 200),
      slotProps: {
        backdrop: { hidden: true },
        container: { className: s.container },
      },
    },
    slotProps?.popover
  );

  const listProps = mergeProps<
    [
      ListInnerProps<object>,
      typeof listBoxProps,
      Omit<ListInnerProps<object>, 'state'> | undefined,
    ]
  >(
    {
      state,
      isLoading,
      onLoadMore,
      loadingText,
      isPadded: true,
      className: s.list,
      listRef: listBoxRef,
      noItemsText: !allowsEmptyCollection ? null : noItemsText,
    },
    listBoxProps,
    slotProps?.list
  );

  const clearButtonProps = mergeProps(
    {
      onPress: handleClear,
      isHidden: clearButtonIsHidden,
      isClearable,
    },
    slotProps?.clearButton
  );

  const groupProps = mergeProps<(FormFieldControlGroupProps | undefined)[]>(
    {
      slotProps: {
        endAddon: { className: s.addon },
        startAddon: { className: s.addon },
      },
      startAddon,
      onMouseDown: (e) => {
        if (e.currentTarget !== e.target || isDisabled) return;
        e.preventDefault();
        inputRef?.current?.focus();
      },
      endAddon: (isClearable ||
        endAddon ||
        !disableShowChevron ||
        undefined) && (
        <>
          <FormFieldClearButton {...clearButtonProps} />
          {endAddon}
          {!disableShowChevron && (
            <IconButton
              {...buttonProps}
              variant={isInvalid ? 'error' : 'fade-contrast'}
              ref={buttonRef}
            >
              <IconChevronDownS16 className={s.chevron} />
            </IconButton>
          )}
        </>
      ),
      variant,
      isInvalid,
      isDisabled,
      isReadOnly,
      showPlaceholder,
      isNativeDisabled: slotProps?.input?.disabled,
      isNativeReadOnly: slotProps?.input?.readOnly,
      ref: containerRef,
    },
    slotProps?.group
  );

  const captionProps = mergeProps<(FormFieldCaptionProps | undefined)[]>(
    { children: caption },
    descriptionProps,
    slotProps?.caption
  );

  const errorProps = mergeProps<(FormFieldErrorProps | undefined)[]>(
    { children: errorMessage },
    errorMessageProps,
    slotProps?.errorMessage
  );

  const inputProps = mergeProps<(FormFieldInputProps | undefined)[]>(
    {
      ...inputPropsAria,
      ref: inputRef,
    },
    slotProps?.input
  );

  return (
    <Provider
      values={[
        [
          ButtonContext,
          {
            slots: {
              [DEFAULT_SLOT]: {},
              'clear-button': {},
            },
          },
        ],
      ]}
    >
      <FormField {...rootProps}>
        <FormField.Label {...labelProps} />
        <div className={s.body}>
          <FormField.ControlGroup {...groupProps}>
            <FormField.Input {...inputProps} />
          </FormField.ControlGroup>
          <FieldErrorContext.Provider value={validation}>
            <FormField.Error {...errorProps} />
          </FieldErrorContext.Provider>
          <FormField.Caption {...captionProps} />
        </div>
        <PopoverInner {...popoverProps}>
          <HighlightQueryContext.Provider value={highlightContext}>
            <ListInner {...listProps} />
          </HighlightQueryContext.Provider>
          <DropdownFooter {...slotProps?.dropdownFooter}>
            {dropdownFooter}
          </DropdownFooter>
        </PopoverInner>
      </FormField>
    </Provider>
  );
}

const AutocompleteComponent = forwardRef(
  AutocompleteRender
) as AutocompleteComponent;

/**
 * An autocomplete combines a text input with a listbox, allowing users to filter
 * a list of options to items matching a query.
 */
export const Autocomplete = Object.assign(AutocompleteComponent, {
  Item,
  Section,
  ItemText: List.ItemText,
  ItemAddon: List.ItemAddon,
});
