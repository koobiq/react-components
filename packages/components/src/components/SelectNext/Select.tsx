'use client';

import type { Ref, RefObject } from 'react';
import { forwardRef, useCallback, useEffect, useRef } from 'react';

import {
  useDOMRef,
  useControlledState,
  mergeProps,
  useElementSize,
} from '@koobiq/react-core';
import { IconChevronDownS16 } from '@koobiq/react-icons';
import {
  useSelect,
  Collection,
  FormContext,
  getItemCount,
  useSelectState,
  useSlottedContext,
  CollectionBuilder,
  FieldErrorContext,
  removeDataAttributes,
  Provider,
  ButtonContext,
  DEFAULT_SLOT,
  useSelectionClear,
} from '@koobiq/react-primitives';
import type {
  SelectState,
  BaseCollection,
  SelectStateOptions,
} from '@koobiq/react-primitives';
import type { SelectionMode, ChangeValueType } from '@react-types/select';

import { Divider } from '../Divider';
import { useForm } from '../Form';
import type {
  FormFieldLabelProps,
  FormFieldErrorProps,
  FormFieldSelectProps,
  FormFieldCaptionProps,
  FormFieldControlGroupProps,
} from '../FormField';
import { FormField, FormFieldClearButton } from '../FormField';
import { List } from '../List';
import type { PopoverInnerProps, PopoverProps } from '../Popover';
import { PopoverInner } from '../Popover/PopoverInner';
import { SelectedTags } from '../SelectedTags';
import { Tag } from '../Tag';

import {
  SelectList,
  SelectOption,
  SelectSection,
  type SelectListProps,
} from './components';
import {
  type SelectNextRef,
  type SelectNextProps,
  type SelectNextComponent,
} from './index';
import s from './Select.module.css';

function SelectInner<T extends object, M extends SelectionMode = 'single'>({
  state: inState,
  props,
  listBoxRef,
}: {
  state: SelectState<T, M>;
  props: Omit<SelectNextProps<T, M>, 'items'>;
  listBoxRef: RefObject<HTMLDivElement>;
}) {
  const {
    selectedTagsOverflow = 'responsive',
    renderValue: renderValueProp,
    'data-testid': testId,
    minOptionsThreshold,
    defaultInputValue,
    labelPlacement,
    dropdownFooter,
    onInputChange,
    selectionMode,
    defaultFilter,
    isLabelHidden,
    isSearchable,
    disableHighlight,
    errorMessage,
    placeholder,
    showPlaceholder,
    loadingText,
    isClearable,
    clearPredicate,
    noItemsText,
    inputValue: inputValueProp,
    labelAlign,
    startAddon,
    isRequired,
    onLoadMore,
    isDisabled,
    isReadOnly,
    fullWidth,
    className,
    isLoading,
    slotProps,
    endAddon,
    caption,
    onClear,
    style,
    label,
    renderTag,
  } = props;

  const { validationBehavior: formValidationBehavior } =
    useSlottedContext(FormContext) || {};

  const validationBehavior =
    props.validationBehavior ?? formValidationBehavior ?? 'aria';

  const {
    slotProps: selectListSlotProps,
    inputValue: listInputValueProp,
    defaultInputValue: listDefaultInputValue,
    onInputChange: listOnInputChange,
    isSearchable: listIsSearchable,
    minOptionsThreshold: listMinOptionsThreshold,
    ...otherSelectListProps
  } = slotProps?.list || {};

  const effectiveIsSearchable = listIsSearchable ?? isSearchable;

  const effectiveMinOptionsThreshold =
    listMinOptionsThreshold ?? minOptionsThreshold ?? 0;

  const effectiveInputValueProp = listInputValueProp ?? inputValueProp;

  const effectiveDefaultInputValue =
    listDefaultInputValue ?? defaultInputValue ?? '';

  const effectiveOnInputChange = useCallback(
    (nextValue: string) => {
      onInputChange?.(nextValue);
      listOnInputChange?.(nextValue);
    },
    [onInputChange, listOnInputChange]
  );

  const [inputValue, setInputValue] = useControlledState(
    effectiveInputValueProp,
    effectiveDefaultInputValue,
    effectiveOnInputChange
  );

  const isSearchVisible =
    Boolean(effectiveIsSearchable) &&
    getItemCount(inState.collection) >= effectiveMinOptionsThreshold;

  const openSessionRef = useRef<{
    wasSearchActive: boolean;
    inputValue: string;
  } | null>(null);

  useEffect(() => {
    if (inState.isOpen) {
      openSessionRef.current = {
        wasSearchActive:
          (openSessionRef.current?.wasSearchActive ?? false) || isSearchVisible,
        inputValue,
      };

      return;
    }

    const session = openSessionRef.current;

    openSessionRef.current = null;

    if (
      !session ||
      !session.wasSearchActive ||
      session.inputValue === '' ||
      inputValue !== session.inputValue
    ) {
      return;
    }

    setInputValue('');
  }, [inState.isOpen, isSearchVisible, inputValue, setInputValue]);

  const { canClear, clear: handleClear } = useSelectionClear(inState, {
    isClearable,
    isReadOnly,
    clearPredicate,
    onClear,
  });

  const clearButtonIsHidden = !canClear;

  const {
    menuProps,
    valueProps,
    triggerProps,
    descriptionProps,
    errorMessageProps,
    labelProps: labelPropsAria,
    ...validation
  } = useSelect(
    removeDataAttributes({
      ...props,
      isDisabled,
      selectionMode,
      validationBehavior,
      allowsEmptyCollection: true,
    }),
    inState,
    listBoxRef
  );

  const { isInvalid } = validation;

  // Match the Popover width to the control element's width.
  const { ref: containerRef, width } = useElementSize();

  const rootProps = mergeProps({
    'data-testid': testId,
    'data-invalid': isInvalid || undefined,
    'data-disabled': isDisabled || undefined,
    'data-readonly': isReadOnly || undefined,
    'data-required': isRequired || undefined,
    className,
    fullWidth,
    labelPlacement,
    labelAlign,
    style,
  });

  const listProps = mergeProps<
    [
      SelectListProps<T, M>,
      Omit<SelectListProps<T, M>, 'state'> | undefined,
      typeof menuProps,
    ]
  >(
    {
      isLoading,
      inputValue,
      onLoadMore,
      noItemsText,
      loadingText,
      dropdownFooter,
      slotProps: mergeProps(
        {
          dropdownFooter: slotProps?.dropdownFooter,
        },
        selectListSlotProps
      ),
      isSearchable: effectiveIsSearchable,
      disableHighlight,
      defaultFilter,
      minOptionsThreshold: effectiveMinOptionsThreshold,
      state: inState,
      onInputChange: setInputValue,
      className: s.list,
      defaultInputValue: effectiveDefaultInputValue,
    },
    otherSelectListProps,
    menuProps
  );

  const labelProps = mergeProps<(FormFieldLabelProps | undefined)[]>(
    { isHidden: isLabelHidden, children: label, isRequired },
    labelPropsAria,
    slotProps?.label
  );

  const clearButtonProps = mergeProps(
    {
      isClearable,
      onPress: handleClear,
      className: s.clearButton,
      isHidden: clearButtonIsHidden,
    },
    slotProps?.clearButton
  );

  const { slotProps: groupSlotProps, ...otherGroup } = slotProps?.group || {};

  const groupProps = mergeProps<(FormFieldControlGroupProps | undefined)[]>(
    {
      slotProps: mergeProps(
        {
          endAddon: { className: s.addon },
          startAddon: { className: s.addon },
        },
        groupSlotProps
      ),
      startAddon,
      onMouseDown: (e) => {
        if (e.currentTarget !== e.target || isDisabled) return;

        e.preventDefault();
        listBoxRef?.current?.focus();

        if (isReadOnly) return;

        inState.open();
      },
      endAddon: (
        <>
          {endAddon}
          <FormFieldClearButton {...clearButtonProps} />
          <span className={s.chevron} data-readonly={isReadOnly || undefined}>
            <IconChevronDownS16 />
          </span>
        </>
      ),
      isInvalid,
      isDisabled,
      isReadOnly,
      showPlaceholder,
      ref: containerRef,
    },
    otherGroup
  );

  const controlProps = mergeProps<(FormFieldSelectProps | undefined)[]>(
    {
      ref: listBoxRef,
      placeholder,
    },
    valueProps,
    triggerProps,
    slotProps?.control
  );

  const popoverProps = mergeProps<
    [PopoverInnerProps, PopoverProps | undefined]
  >(
    {
      offset: 4,
      state: inState,
      hideArrow: true,
      type: 'listbox',
      maxBlockSize: 256,
      className: s.popover,
      anchorRef: containerRef,
      placement: 'bottom start',
      'data-slot': 'dropdown',
      size: Math.max(width, 200),
      slotProps: {
        container: { className: s.container },
      },
    },
    slotProps?.popover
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

  // renderTag is only consulted here; when renderValueProp is supplied, this
  // function — and therefore renderTag — is never called (see `renderValue` below).
  const renderDefaultValue: typeof renderValueProp = (state, states) => {
    if (!state.selectedItems?.length) return null;

    if (selectionMode === 'multiple')
      return (
        <SelectedTags
          state={state}
          states={states}
          renderTag={renderTag}
          selectedTagsOverflow={selectedTagsOverflow}
        />
      );

    return state.selectedItems[0].textValue;
  };

  const renderValue = renderValueProp || renderDefaultValue;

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
            <FormField.Select {...controlProps}>
              {renderValue(inState, {
                isInvalid,
                isDisabled,
                isReadOnly,
                isRequired: props.isRequired,
              })}
            </FormField.Select>
          </FormField.ControlGroup>
          <FieldErrorContext.Provider value={validation}>
            <FormField.Error {...errorProps} />
          </FieldErrorContext.Provider>
          <FormField.Caption {...captionProps} />
        </div>
      </FormField>
      <PopoverInner {...popoverProps}>
        <SelectList {...listProps} />
      </PopoverInner>
    </Provider>
  );
}

function StandaloneSelect<
  T extends object,
  M extends SelectionMode = 'single',
>({
  props: inProps,
  listBoxRef,
  collection,
}: {
  props: SelectNextProps<T, M>;
  listBoxRef: RefObject<HTMLDivElement>;
  collection: BaseCollection<T>;
}) {
  const props = { ...inProps, collection, children: null, items: null };

  const { isDisabled: formIsDisabled, isReadOnly: formIsReadOnly } = useForm();

  const isDisabled = inProps?.isDisabled ?? formIsDisabled;
  const isReadOnly = inProps?.isReadOnly ?? formIsReadOnly;

  const {
    value: valueProp,
    defaultValue: defaultValueProp,
    onChange,
  } = inProps as SelectNextProps<T, SelectionMode>;

  const defaultValue =
    defaultValueProp ?? (inProps.selectionMode === 'multiple' ? [] : null);

  // useSelectState has no isReadOnly support, so the value is lifted here and
  // always passed down as controlled — selection updates can then be dropped
  // in handleChange before they reach the state.
  const [value, setValue] = useControlledState(
    valueProp,
    defaultValue,
    onChange
  );

  const handleChange = useCallback(
    (value: ChangeValueType<SelectionMode>) => {
      if (isReadOnly) return;

      setValue(value);
    },
    [isReadOnly, setValue]
  );

  const state = useSelectState<T, M>(
    removeDataAttributes({
      ...props,
      value,
      onChange: handleChange,
      isDisabled,
    } as unknown as SelectStateOptions<T, M>)
  );

  const selectState = isReadOnly
    ? ({
        ...state,
        open() {
          return undefined;
        },
        toggle() {
          return undefined;
        },
      } satisfies SelectState<T, M>)
    : state;

  return (
    <SelectInner
      state={selectState}
      listBoxRef={listBoxRef}
      props={{ ...props, isDisabled, isReadOnly }}
    />
  );
}

function SelectRender<T extends object, M extends SelectionMode = 'single'>(
  props: Omit<SelectNextProps<T, M>, 'ref'>,
  ref: Ref<SelectNextRef>
) {
  const listBoxRef = useDOMRef<HTMLDivElement>(ref);

  return (
    <CollectionBuilder content={<Collection {...props} />}>
      {(collection: BaseCollection<T>) => (
        <StandaloneSelect
          props={props}
          collection={collection}
          listBoxRef={listBoxRef}
        />
      )}
    </CollectionBuilder>
  );
}

const SelectComponent = forwardRef(SelectRender) as SelectNextComponent;

/**
 * A select displays a collapsible list of options and allows a user to select
 * one or more of them.
 */
export const SelectNext = Object.assign(SelectComponent, {
  Item: SelectOption,
  Section: SelectSection,
  Divider,
  ItemText: List.ItemText,
  ItemAddon: List.ItemAddon,
  Tag,
});
