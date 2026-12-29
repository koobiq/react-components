'use client';

import { forwardRef } from 'react';
import type { Ref } from 'react';

import { createCalendar } from '@internationalized/date';
import { clsx, mergeProps, useDOMRef, useLocale } from '@koobiq/react-core';
import {
  useDateField,
  useDateFieldState,
  removeDataAttributes,
  FieldErrorContext,
  useSlottedContext,
  FormContext,
} from '@koobiq/react-primitives';
import type { DateValue } from '@koobiq/react-primitives';

import { DateSegment } from '../DateSegment';
import { useForm } from '../Form';
import type {
  FormFieldProps,
  FormFieldLabelProps,
  FormFieldErrorProps,
  FormFieldCaptionProps,
  FormFieldInputDateProps,
  FormFieldControlGroupProps,
} from '../FormField';
import { FormField } from '../FormField';

import s from './DateInput.module.css';
import type { DateInputRef, DateInputProps, DateInputComponent } from './types';

function resolveDateInputLocale(locale: string) {
  const intlLocale = new Intl.Locale(locale);

  if (intlLocale.language === 'en') {
    return new Intl.Locale(locale, { calendar: 'iso8601' }).toString();
  }

  return locale;
}

export function DateInputRender<T extends DateValue>(
  props: Omit<DateInputProps<T>, 'ref'>,
  ref: Ref<DateInputRef>
) {
  const { locale } = useLocale();
  // The spec requires YYYY-MM-DD formatting for English locale.
  const resolvedLocale = resolveDateInputLocale(locale);

  const {
    variant = 'filled',
    slotProps,
    caption,
    startAddon,
    errorMessage,
    endAddon,
    isLabelHidden,
    labelPlacement,
    labelAlign,
    showPlaceholder,
    label,
    className,
    style,
    fullWidth,
    isRequired,
    isDisabled: isDisabledProp,
    isReadOnly: isReadOnlyProp,
    'data-testid': testId,
  } = props;

  const { isDisabled: formIsDisabled, isReadOnly: formIsReadOnly } = useForm();

  const isDisabled = isDisabledProp ?? formIsDisabled;
  const isReadOnly = isReadOnlyProp ?? formIsReadOnly;

  const state = useDateFieldState({
    ...removeDataAttributes({ ...props, isDisabled, isReadOnly }),
    locale: resolvedLocale,
    createCalendar,
  });

  const domRef = useDOMRef(ref);

  const { validationBehavior: formValidationBehavior } =
    useSlottedContext(FormContext) || {};

  const validationBehavior =
    props.validationBehavior ?? formValidationBehavior ?? 'aria';

  const {
    labelProps: labelPropReactAria,
    fieldProps,
    descriptionProps,
    errorMessageProps,
    inputProps,
    ...validation
  } = useDateField(
    {
      ...removeDataAttributes({ ...props, isDisabled, isReadOnly }),
      validationBehavior,
    },
    state,
    domRef
  );

  const { isInvalid } = validation;

  const rootProps = mergeProps<(FormFieldProps | undefined)[]>(
    {
      style,
      fullWidth,
      labelPlacement,
      labelAlign,
      'data-testid': testId,
      'data-variant': variant,
      'data-invalid': isInvalid || undefined,
      'data-disabled': isDisabled || undefined,
      'data-required': isRequired || undefined,
      'data-readonly': isReadOnly || undefined,
      className: clsx(s.base, className),
    },
    slotProps?.root
  );

  const labelProps = mergeProps<(FormFieldLabelProps | undefined)[]>(
    { isHidden: isLabelHidden, children: label, isRequired },
    labelPropReactAria,
    slotProps?.label
  );

  const groupProps = mergeProps<(FormFieldControlGroupProps | undefined)[]>(
    {
      endAddon,
      isInvalid,
      isDisabled,
      isReadOnly,
      startAddon,
      variant,
      showPlaceholder,
      onMouseDown: (e) => {
        if (e.currentTarget !== e.target) return;
        e.preventDefault();
        labelPropReactAria?.onClick?.(e);
      },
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

  const controlProps = mergeProps<(FormFieldInputDateProps | undefined)[]>(
    { ref: domRef },
    fieldProps,
    slotProps?.inputDate
  );

  return (
    <FormField {...rootProps}>
      <FormField.Label {...labelProps} />
      <div className={s.body}>
        <FormField.ControlGroup {...groupProps}>
          <FormField.InputDate {...controlProps}>
            {state.segments.map((segment, i) => (
              <DateSegment key={i} segment={segment} state={state} />
            ))}
            <input {...inputProps} />
          </FormField.InputDate>
        </FormField.ControlGroup>
        <FieldErrorContext.Provider value={validation}>
          <FormField.Error {...errorProps} />
        </FieldErrorContext.Provider>
        <FormField.Caption {...captionProps} />
      </div>
    </FormField>
  );
}

/** The DateInput component lets users select a date with the keyboard. */
export const DateInput = forwardRef(DateInputRender) as DateInputComponent;
