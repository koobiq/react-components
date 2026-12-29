import type { ReactNode } from 'react';
import { forwardRef, Children, isValidElement, cloneElement } from 'react';

import { clsx, useFocusRing, mergeProps, isNotNil } from '@koobiq/react-core';
import { Group } from '@koobiq/react-primitives';

import { useForm } from '../../Form';
import { FormFieldAddon } from '../FormFieldAddon';

import s from './FormFieldControlGroup.module.css';
import { FormFieldControlGroupContext } from './FormFieldControlGroupContext';
import type {
  FormFieldControlGroupProps,
  FormFieldControlGroupRef,
} from './index';

export const FormFieldControlGroup = forwardRef<
  FormFieldControlGroupRef,
  FormFieldControlGroupProps
>(function FieldContentGroup(
  {
    variant = 'filled',
    isInvalid,
    isDisabled,
    isReadOnly,
    showPlaceholder,
    isNativeDisabled,
    isNativeReadOnly,
    children,
    className,
    startAddon,
    endAddon,
    slotProps,
    ...other
  },
  ref
) {
  const hasStartAddon = isNotNil(startAddon);
  const hasEndAddon = isNotNil(endAddon);
  const { focusProps, isFocused } = useFocusRing({ within: true });

  const {
    isDisabled: formIsDisabled,
    isReadOnly: formIsReadOnly,
    showPlaceholder: formShowPlaceholder,
  } = useForm();

  const isPlaceholderHidden =
    Boolean(
      (isNativeDisabled ?? isDisabled ?? formIsDisabled) ||
      (isNativeReadOnly ?? isReadOnly ?? formIsReadOnly)
    ) && !(showPlaceholder ?? formShowPlaceholder ?? false);

  // Render-function children let the consumer place focusProps explicitly.
  const renderedChildren =
    typeof children === 'function'
      ? children({ focusProps })
      : Children.map(children, (child: ReactNode) => {
          if (!isValidElement<Record<string, unknown>>(child)) return child;

          const merged = mergeProps(focusProps, child.props);

          return cloneElement(child, merged);
        });

  return (
    <Group
      className={clsx(
        s.base,
        s[variant],
        isFocused && s.focused,
        isInvalid && s.invalid,
        isDisabled && s.disabled,
        hasEndAddon && s.hasEndAddon,
        hasStartAddon && s.hasStartAddon,
        className
      )}
      isInvalid={isInvalid}
      isDisabled={isDisabled}
      data-readonly={isReadOnly || undefined}
      data-placeholder-hidden={isPlaceholderHidden || undefined}
      data-slot="form-field-control-group"
      {...other}
      ref={ref}
    >
      {({ isHovered, isFocusWithin }) => (
        <FormFieldControlGroupContext.Provider
          value={{
            hasStartAddon,
            hasEndAddon,
            isHovered,
            isInvalid,
            isDisabled,
            isReadOnly,
            isFocusWithin,
          }}
        >
          <FormFieldAddon placement="start" {...slotProps?.startAddon}>
            {startAddon}
          </FormFieldAddon>
          {renderedChildren}
          <FormFieldAddon placement="end" {...slotProps?.endAddon}>
            {endAddon}
          </FormFieldAddon>
        </FormFieldControlGroupContext.Provider>
      )}
    </Group>
  );
});

FormFieldControlGroup.displayName = 'FormFieldControlGroup';
