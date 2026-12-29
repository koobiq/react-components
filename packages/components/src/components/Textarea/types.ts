import type { ComponentRef, CSSProperties, ReactNode } from 'react';

import type { ExtendableProps } from '@koobiq/react-core';
import type { TextFieldProps } from '@koobiq/react-primitives';

import type {
  FormFieldLabelProps,
  FormFieldInputProps,
  FormFieldErrorProps,
  FormFieldCaptionProps,
  FormFieldPropLabelAlign,
  FormFieldPropLabelPlacement,
  FormFieldControlGroupPropVariant,
} from '../FormField';
import {
  formFieldControlGroupPropVariant,
  formFieldPropLabelAlign,
  formFieldPropLabelPlacement,
} from '../FormField';

export const textareaPropVariant = formFieldControlGroupPropVariant;

export type TextareaPropVariant = FormFieldControlGroupPropVariant;

export const textareaPropExpand = ['auto-size', 'vertical-resize'] as const;
export type TextareaPropExpand = (typeof textareaPropExpand)[number];

export const textareaPropLabelPlacement = formFieldPropLabelPlacement;
export type TextareaPropLabelPlacement = FormFieldPropLabelPlacement;

export const textareaPropLabelAlign = formFieldPropLabelAlign;
export type TextareaPropLabelAlign = FormFieldPropLabelAlign;

type TextareaDeprecatedProps = {
  /**
   * If `true`, the component is disabled.
   * @deprecated
   * The "disabled" prop is deprecated. Use "isDisabled" prop to replace it.
   */
  disabled?: boolean;
  /**
   * If `true`, the input will indicate an error.
   * @deprecated
   * The "error" prop is deprecated. Use "isInvalid" prop to replace it.
   */
  error?: boolean;
  /**
   * If `true`, the label is displayed as required and the input element is required.
   * @deprecated
   * The "required" prop is deprecated. Use "isRequired" prop to replace it.
   */
  required?: boolean;
  /**
   * If `true`, the label is hidden. Be sure to add aria-label to the input element.
   * @deprecated
   * The "hiddenLabel" prop is deprecated. Use "isLabelHidden" prop to replace it.
   */
  hiddenLabel?: boolean;
  /**
   * If `true`, the input can be selected but not changed by the user.
   * @deprecated
   * The "readonly" prop is deprecated. Use "isReadOnly" prop to replace it.
   */
  readonly?: boolean;
};

export type TextareaProps = ExtendableProps<
  {
    /** Additional CSS-classes. */
    className?: string;
    /** Inline styles. */
    style?: CSSProperties;
    /**
     * The variant to use.
     * @default 'filled'
     */
    variant?: TextareaPropVariant;
    /**
     * If true, the input will take up the full width of its container.
     */
    fullWidth?: boolean;
    /**
     * If `true`, the label is hidden. Be sure to add aria-label to the input element.
     */
    isLabelHidden?: boolean;
    /**
     * The label's overall position relative to the element it is labeling.
     * @default 'top'
     */
    labelPlacement?: TextareaPropLabelPlacement;
    /**
     * The label's horizontal alignment relative to the element it is labeling.
     * @default 'start'
     */
    labelAlign?: TextareaPropLabelAlign;
    /**
     * Whether the placeholder stays visible when the field is disabled or
     * read-only. Overrides the Form value.
     * @default false
     */
    showPlaceholder?: boolean;
    /** The helper text content. */
    caption?: ReactNode;
    /** The rows property specifies the visible height of a text area, in lines. */
    rows?: number;
    /** The cols property specifies the visible width of a text area. */
    cols?: number;
    /**
     * The expand property determines how the block size (height) of the field will change:
     *
     * `autoSize` — auto-change the block size (height) of the field according to the entered value.
     * `verticalResize` — the ability to stretch the field vertically.
     */
    expand?: TextareaPropExpand;
    /** Unique identifier for testing purposes. */
    'data-testid'?: string | number;
    /** The props used for each slot inside. */
    slotProps?: {
      label?: FormFieldLabelProps;
      caption?: FormFieldCaptionProps;
      textarea?: FormFieldInputProps<'textarea'>;
      errorMessage?: FormFieldErrorProps;
    };
  },
  TextareaDeprecatedProps &
    Omit<
      TextFieldProps<HTMLTextAreaElement>,
      | 'description'
      | 'validationState'
      | 'children'
      | 'style'
      | 'className'
      | 'inputElementType'
      | 'isClearable'
    >
>;

export type TextareaRef = ComponentRef<'textarea'>;
