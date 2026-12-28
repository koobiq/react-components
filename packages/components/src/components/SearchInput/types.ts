import type { ComponentRef, CSSProperties, ReactNode } from 'react';

import type { DataAttributeProps, ExtendableProps } from '@koobiq/react-core';
import type { AriaSearchFieldProps } from '@koobiq/react-primitives';

import type {
  FormFieldProps,
  FormFieldLabelProps,
  FormFieldInputProps,
  FormFieldErrorProps,
  FormFieldCaptionProps,
  FormFieldPropLabelAlign,
  FormFieldControlGroupProps,
  FormFieldPropLabelPlacement,
  FormFieldClearButtonProps,
  FormFieldControlGroupPropVariant,
} from '../FormField';
import {
  formFieldControlGroupPropVariant,
  formFieldPropLabelAlign,
  formFieldPropLabelPlacement,
} from '../FormField';

export const searchInputPropVariant = formFieldControlGroupPropVariant;
export type SearchInputPropVariant = FormFieldControlGroupPropVariant;

export const searchInputPropLabelPlacement = formFieldPropLabelPlacement;
export type SearchInputPropLabelPlacement = FormFieldPropLabelPlacement;
export const searchInputPropLabelAlign = formFieldPropLabelAlign;
export type SearchInputPropLabelAlign = FormFieldPropLabelAlign;

export type SearchInputProps = ExtendableProps<
  {
    /** Additional CSS-classes. */
    className?: string;
    /** Inline styles */
    style?: CSSProperties;
    /**
     * If `true`, the label is hidden. Be sure to add aria-label to the input element.
     */
    isLabelHidden?: boolean;
    /**
     * The label's overall position relative to the element it is labeling.
     * @default 'top'
     */
    labelPlacement?: SearchInputPropLabelPlacement;
    /**
     * The label's horizontal alignment relative to the element it is labeling.
     * @default 'start'
     */
    labelAlign?: SearchInputPropLabelAlign;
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
    /** The props used for each slot inside. */
    slotProps?: {
      root?: FormFieldProps;
      label?: FormFieldLabelProps;
      group?: FormFieldControlGroupProps;
      input?: FormFieldInputProps;
      caption?: FormFieldCaptionProps;
      errorMessage?: FormFieldErrorProps;
      clearButton?: FormFieldClearButtonProps;
    };
    /** The helper text content. */
    caption?: ReactNode;
    /**
     * The variant to use.
     * @default 'filled'
     */
    variant?: SearchInputPropVariant;
    /**
     * If `true`, the input will take up the full width of its container.
     */
    fullWidth?: boolean;
  } & DataAttributeProps,
  Omit<AriaSearchFieldProps, 'description' | 'validationState'>
>;

export type SearchInputRef = ComponentRef<'input'>;
