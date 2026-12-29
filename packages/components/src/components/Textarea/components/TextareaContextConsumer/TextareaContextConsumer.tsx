import { type ComponentRef, forwardRef } from 'react';

import { mergeProps, useDOMRef } from '@koobiq/react-core';
import { useTextareaContext } from '@koobiq/react-primitives';

import type {
  FormFieldLabelProps,
  FormFieldInputProps,
  FormFieldErrorProps,
  FormFieldCaptionProps,
  FormFieldControlGroupProps,
} from '../../../FormField';
import { FormField } from '../../../FormField';
import s from '../../Textarea.module.css';
import type { TextareaProps } from '../../types';
import { useTextareaAutosize } from '../../utils';

type TextareaContextConsumerProps = {
  isRequired?: boolean;
  isInvalid?: boolean;
  isDisabled?: boolean;
  isReadOnly?: boolean;
} & Pick<
  TextareaProps,
  | 'slotProps'
  | 'caption'
  | 'label'
  | 'rows'
  | 'cols'
  | 'variant'
  | 'expand'
  | 'isLabelHidden'
  | 'showPlaceholder'
  | 'errorMessage'
  | 'labelPlacement'
>;

export const TextareaContextConsumer = forwardRef<
  ComponentRef<'textarea'>,
  TextareaContextConsumerProps
>((props, ref) => {
  const {
    rows,
    cols,
    label,
    isInvalid,
    expand,
    caption,
    variant,
    isDisabled,
    isReadOnly,
    isRequired,
    slotProps,
    isLabelHidden,
    showPlaceholder,
    errorMessage,
  } = props;

  const { value } = useTextareaContext();

  const textareaRef = useDOMRef<ComponentRef<'textarea'>>(ref);

  useTextareaAutosize(textareaRef, value, expand === 'auto-size', rows);

  const textareaProps = mergeProps<
    (FormFieldInputProps<'textarea'> | undefined)[]
  >(
    {
      rows,
      cols,
      value,
      ...(expand && { className: s[expand] }),
      ref: textareaRef,
    },
    slotProps?.textarea
  );

  const captionProps = mergeProps<(FormFieldCaptionProps | undefined)[]>(
    { children: caption },
    slotProps?.caption
  );

  const errorProps = mergeProps<(FormFieldErrorProps | undefined)[]>(
    { children: errorMessage },
    slotProps?.errorMessage
  );

  const groupProps: FormFieldControlGroupProps = {
    variant,
    isInvalid,
    className: s.group,
    onMouseDown: (e) => {
      if (e.currentTarget !== e.target) return;
      e.preventDefault();
      textareaRef.current?.focus();
    },
    isDisabled,
    isReadOnly,
    showPlaceholder,
    isNativeDisabled: slotProps?.textarea?.disabled,
    isNativeReadOnly: slotProps?.textarea?.readOnly,
  };

  const labelProps = mergeProps<(FormFieldLabelProps | undefined)[]>(
    { isHidden: isLabelHidden, children: label, isRequired },
    slotProps?.label
  );

  return (
    <>
      <FormField.Label {...labelProps} />
      <div className={s.body}>
        <FormField.ControlGroup {...groupProps}>
          <FormField.Input as="textarea" {...textareaProps} />
        </FormField.ControlGroup>
        <FormField.Error {...errorProps} />
        <FormField.Caption {...captionProps} />
      </div>
    </>
  );
});

TextareaContextConsumer.displayName = 'TextareaContextConsumer';
