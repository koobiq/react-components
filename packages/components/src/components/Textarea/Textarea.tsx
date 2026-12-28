'use client';

import { forwardRef } from 'react';

import { deprecate } from '@koobiq/logger';
import { clsx, mergeProps } from '@koobiq/react-core';
import { TextField } from '@koobiq/react-primitives';

import { useForm } from '../Form';
import { FormField, type FormFieldProps } from '../FormField';

import { TextareaContextConsumer } from './components';
import type { TextareaProps, TextareaRef } from './index';
import s from './Textarea.module.css';

/**
 * Textarea is an input element that allows users to enter and edit multiline
 * text.
 */
export const Textarea = forwardRef<TextareaRef, TextareaProps>((props, ref) => {
  const {
    variant = 'filled',
    fullWidth,
    hiddenLabel,
    isLabelHidden: isLabelHiddenProp,
    disabled,
    isDisabled: isDisabledProp,
    error,
    isInvalid: isInvalidProp,
    required,
    isRequired: isRequiredProp,
    readonly,
    isReadOnly: isReadOnlyProp,
    labelPlacement,
    labelAlign,
    showPlaceholder,
    rows,
    cols,
    expand,
    errorMessage,
    slotProps,
    className,
    caption,
    label,
    ...other
  } = props;

  const { isDisabled: formIsDisabled, isReadOnly: formIsReadOnly } = useForm();

  const isDisabled = isDisabledProp ?? disabled ?? formIsDisabled;
  const isReadOnly = isReadOnlyProp ?? readonly ?? formIsReadOnly;
  const isRequired = isRequiredProp ?? required;
  const isInvalid = isInvalidProp ?? error;
  const isLabelHidden = isLabelHiddenProp ?? hiddenLabel;

  if (process.env.NODE_ENV !== 'production' && 'disabled' in props) {
    deprecate(
      'Textarea: the "disabled" prop is deprecated. Use "isDisabled" prop to replace it.'
    );
  }

  if (process.env.NODE_ENV !== 'production' && 'required' in props) {
    deprecate(
      'Textarea: the "required" prop is deprecated. Use "isRequired" prop to replace it.'
    );
  }

  if (process.env.NODE_ENV !== 'production' && 'error' in props) {
    deprecate(
      'Textarea: the "error" prop is deprecated. Use "isInvalid" prop to replace it.'
    );
  }

  if (process.env.NODE_ENV !== 'production' && 'readonly' in props) {
    deprecate(
      'Textarea: the "readonly" prop is deprecated. Use "isReadOnly" prop to replace it.'
    );
  }

  if (process.env.NODE_ENV !== 'production' && 'hiddenLabel' in props) {
    deprecate(
      'Textarea: the "hiddenLabel" prop is deprecated. Use "isLabelHidden" prop to replace it.'
    );
  }

  const rootProps = mergeProps<
    (FormFieldProps<typeof TextField<HTMLTextAreaElement>> | undefined)[]
  >(
    {
      label,
      fullWidth,
      isDisabled,
      isRequired,
      isReadOnly,
      isInvalid,
      errorMessage,
      labelPlacement,
      labelAlign,
      className: clsx(s.base, className),
      'data-variant': variant,
    },
    other
  );

  return (
    <FormField as={TextField} {...rootProps}>
      {(values) => (
        <TextareaContextConsumer
          {...values}
          rows={rows}
          cols={cols}
          label={label}
          expand={expand}
          variant={variant}
          caption={caption}
          slotProps={slotProps}
          isLabelHidden={isLabelHidden}
          showPlaceholder={showPlaceholder}
          errorMessage={errorMessage}
          ref={ref}
        />
      )}
    </FormField>
  );
});

Textarea.displayName = 'Textarea';
