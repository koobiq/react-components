'use client';

import { type CSSProperties, forwardRef } from 'react';

import { clsx } from '@koobiq/react-core';
import { Form as FormPrimitive } from '@koobiq/react-primitives';

import { getResponsiveValue } from '../../utils';
import { useMatchedBreakpoints } from '../Provider';

import { FormGroup, FormCaption, FormActions } from './components';
import s from './Form.module.css';
import { FormContext } from './FormContext';
import type { FormProps, FormRef } from './types';
import { templatePresets } from './utils';

const FormComponent = forwardRef<FormRef, FormProps>((props, ref) => {
  const {
    labelPlacement: labelPlacementProp,
    labelAlign: labelAlignProp,
    labelInlineSize: labelInlineSizeProp,
    isReadOnly,
    isDisabled,
    showPlaceholder,
    className,
    style,
    ...other
  } = props;

  const breakpoints = useMatchedBreakpoints();

  const labelPlacement = getResponsiveValue(labelPlacementProp, breakpoints);
  const labelAlign = getResponsiveValue(labelAlignProp, breakpoints);
  const labelInlineSize = getResponsiveValue(labelInlineSizeProp, breakpoints);

  const orientation = labelPlacement === 'side' ? 'horizontal' : 'vertical';

  const formStyle = labelInlineSize
    ? ({
        '--label-inline-size': templatePresets[labelInlineSize],
      } as CSSProperties)
    : undefined;

  return (
    <FormContext.Provider
      value={{
        labelPlacement,
        labelAlign,
        isDisabled,
        isReadOnly,
        showPlaceholder,
      }}
    >
      <FormPrimitive
        data-label-align={labelAlign}
        data-orientation={orientation}
        data-label-placement={labelPlacement}
        data-readonly={isReadOnly || undefined}
        data-disabled={isDisabled || undefined}
        className={clsx(s.base, s[orientation], className)}
        style={{ ...style, ...formStyle }}
        {...other}
        ref={ref}
      />
    </FormContext.Provider>
  );
});

FormComponent.displayName = 'Form';

/**
 * Forms allow users to enter data that can be submitted while providing
 * alignment and styling for form controls.
 */
export const Form = Object.assign(FormComponent, {
  Group: FormGroup,
  Caption: FormCaption,
  Actions: FormActions,
});
