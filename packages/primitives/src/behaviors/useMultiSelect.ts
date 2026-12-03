import type { FocusEvent, HTMLAttributes, RefObject } from 'react';
import { useMemo } from 'react';

import {
  useId,
  chain,
  mergeProps,
  useCollator,
  filterDOMProps,
  setInteractionModality,
} from '@koobiq/react-core';
import type { Key, ValidationResult } from '@koobiq/react-core';
import { useField } from '@react-aria/label';
import type { AriaListBoxOptions } from '@react-aria/listbox';
import { useMenuTrigger } from '@react-aria/menu';
import { ListKeyboardDelegate, useTypeSelect } from '@react-aria/selection';

import type { AriaSelectProps, AriaButtonProps } from '../index';

import type {
  MultiSelectProps as MultiSelectStateProps,
  MultiSelectState,
} from './useMultiSelectState';

type MultiSelectProps<T> = Omit<
  AriaSelectProps<T>,
  'onSelectionChange' | 'selectionMode'
> & {
  disallowEmptySelection?: boolean;
  selectionMode?: 'single' | 'multiple';
  onSelectionChange?: MultiSelectStateProps<T>['onSelectionChange'];
};

interface MultiSelectAria<T> extends ValidationResult {
  /** Props for the label element. */
  labelProps: HTMLAttributes<HTMLElement>;
  /** Props for the popup trigger element. */
  triggerProps: AriaButtonProps;
  /** Props for the element representing the selected value. */
  valueProps: HTMLAttributes<HTMLElement>;
  /** Props for the popup. */
  menuProps: AriaListBoxOptions<T>;
  /** Props for the select's description element, if any. */
  descriptionProps: HTMLAttributes<HTMLElement>;
  /** Props for the select's error message element, if any. */
  errorMessageProps: HTMLAttributes<HTMLElement>;
}

export function useMultiSelect<T>(
  props: MultiSelectProps<T>,
  state: MultiSelectState<T>,
  ref: RefObject<HTMLElement>
): MultiSelectAria<T> {
  const { disallowEmptySelection, isDisabled } = props;

  const collator = useCollator({ usage: 'search', sensitivity: 'base' });

  const delegate = useMemo(
    () =>
      new ListKeyboardDelegate(
        state.collection,
        state.disabledKeys,
        null as never,
        collator
      ),
    [state.collection, state.disabledKeys, collator]
  );

  const { menuTriggerProps, menuProps: menuTriggerListBoxProps } =
    useMenuTrigger<T>(
      {
        isDisabled,
        type: 'listbox',
      },
      state,
      ref
    );

  const { onAction: menuOnAction, ...menuProps } = menuTriggerListBoxProps;

  const triggerOnKeyDown = (e: KeyboardEvent) => {
    // Select items when trigger has focus - imitating default `<select>` behaviour.
    // In multi selection mode it does not make sense.
    if (state.selectionMode === 'single') {
      switch (e.key) {
        case 'ArrowLeft': {
          // prevent scrolling containers
          e.preventDefault();

          const key =
            state.selectedKeys.size > 0
              ? delegate.getKeyAbove(
                  state.selectedKeys.values().next().value as Key
                )
              : delegate.getFirstKey();

          if (key) {
            state.setSelectedKeys([key]);
          }

          break;
        }

        case 'ArrowRight': {
          // prevent scrolling containers
          e.preventDefault();

          const key =
            state.selectedKeys.size > 0
              ? delegate.getKeyBelow(
                  state.selectedKeys.values().next().value as Key
                )
              : delegate.getFirstKey();

          if (key) {
            state.setSelectedKeys([key]);
          }

          break;
        }

        // no default
      }
    }
  };

  // Typeahead functionality - imitating default `<select>` behaviour.
  const { typeSelectProps } = useTypeSelect({
    keyboardDelegate: delegate,
    selectionManager: state.selectionManager,
    onTypeSelect(key) {
      state.setSelectedKeys([key]);
    },
  });

  const { isInvalid, validationErrors, validationDetails } =
    state.displayValidation;

  const { labelProps, fieldProps, errorMessageProps, descriptionProps } =
    useField({
      ...props,
      isInvalid,
      labelElementType: 'span',
      errorMessage: props.errorMessage || validationErrors,
    });

  typeSelectProps.onKeyDown = typeSelectProps.onKeyDownCapture;
  delete typeSelectProps.onKeyDownCapture;

  const domProps = filterDOMProps(props, { labelable: true });

  const triggerProps = mergeProps(
    typeSelectProps,
    menuTriggerProps,
    fieldProps
  );

  const valueId = useId();

  return {
    labelProps: {
      ...labelProps,
      onClick: () => {
        if (!props.isDisabled) {
          ref.current?.focus();

          // Show the focus ring so the user knows where focus went
          setInteractionModality('keyboard');
        }
      },
    },
    isInvalid,
    validationErrors,
    validationDetails,
    errorMessageProps,
    descriptionProps,
    triggerProps: mergeProps(domProps, {
      ...triggerProps,
      onKeyDown: chain(
        triggerProps.onKeyDown,
        triggerOnKeyDown,
        props.onKeyDown
      ),
      onKeyUp: props.onKeyUp,
      'aria-labelledby': [
        triggerProps['aria-labelledby'],
        triggerProps['aria-label'] && !triggerProps['aria-labelledby']
          ? triggerProps.id
          : null,
        valueId,
      ]
        .filter(Boolean)
        .join(' '),
      onFocus(e: FocusEvent) {
        if (state.isFocused) {
          return;
        }

        if (props.onFocus) {
          props.onFocus(e);
        }

        state.setFocused(true);
      },
      onBlur(e: FocusEvent) {
        if (state.isOpen) {
          return;
        }

        if (props.onBlur) {
          props.onBlur(e);
        }

        state.setFocused(false);
      },
    }),
    valueProps: {
      id: valueId,
    },
    menuProps: {
      ...menuProps,
      onAction: menuOnAction
        ? (key) => {
            const item = state.collection.getItem(key);

            if (item) {
              menuOnAction(key, item.value as T);
            }
          }
        : undefined,
      disallowEmptySelection,
      autoFocus: state.focusStrategy || true,
      shouldSelectOnPressUp: true,
      shouldFocusOnHover: true,
      onBlur: (e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) {
          return;
        }

        if (props.onBlur) {
          props.onBlur(e);
        }

        state.setFocused(false);
      },
      'aria-labelledby': [
        fieldProps['aria-labelledby'],
        triggerProps['aria-label'] && !fieldProps['aria-labelledby']
          ? triggerProps.id
          : null,
      ]
        .filter(Boolean)
        .join(' '),
    },
  };
}
