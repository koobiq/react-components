'use client';

import { type ComponentRef, forwardRef, useEffect, useState } from 'react';

import { deprecate } from '@koobiq/logger';
import { clsx, isNotNil, mergeProps } from '@koobiq/react-core';
import { Switch, type SwitchProps } from '@koobiq/react-primitives';

import type { ToggleProps } from './index';
import s from './Toggle.module.css';

/**
 * Toggle is a component that is used to quickly switch between two possible
 * states: "on" and "off".
 */
export const Toggle = forwardRef<ComponentRef<'label'>, ToggleProps>(
  (props, ref) => {
    const {
      size = 'normal',
      labelPlacement = 'end',
      isLoading,
      disabled,
      isDisabled: isDisabledProp,
      checked,
      isSelected: isSelectedProp,
      error,
      isInvalid: isInvalidProp,
      defaultChecked,
      defaultSelected: defaultSelectedProp,
      readonly,
      isReadOnly: isReadOnlyProp,
      isIndeterminate: isIndeterminateProp = false,
      onChange,
      children,
      slotProps,
      className,
      ...other
    } = props;

    const isDisabled = isDisabledProp ?? disabled;
    const isSelected = isSelectedProp ?? checked;
    const isInvalid = isInvalidProp ?? error;
    const defaultSelected = defaultSelectedProp ?? defaultChecked;
    const isReadOnly = isReadOnlyProp ?? readonly;
    const [isIndeterminate, setIsIndeterminate] = useState(isIndeterminateProp);

    useEffect(() => {
      setIsIndeterminate(isIndeterminateProp);
    }, [isIndeterminateProp]);

    if (process.env.NODE_ENV !== 'production' && 'disabled' in props) {
      deprecate(
        'Toggle: the "disabled" prop is deprecated. Use "isDisabled" prop to replace it.'
      );
    }

    if (process.env.NODE_ENV !== 'production' && 'checked' in props) {
      deprecate(
        'Toggle: the "checked" prop is deprecated. Use "isSelected" prop to replace it.'
      );
    }

    if (process.env.NODE_ENV !== 'production' && 'error' in props) {
      deprecate(
        'Toggle: the "error" prop is deprecated. Use "isInvalid" prop to replace it.'
      );
    }

    if (process.env.NODE_ENV !== 'production' && 'defaultChecked' in props) {
      deprecate(
        'Toggle: the "defaultChecked" prop is deprecated. Use "defaultSelected" prop to replace it.'
      );
    }

    if (process.env.NODE_ENV !== 'production' && 'readonly' in props) {
      deprecate(
        'Toggle: the "readonly" prop is deprecated. Use "isReadOnly" prop to replace it.'
      );
    }

    const commonProps: SwitchProps = {
      isDisabled,
      isLoading,
      isSelected,
      isInvalid,
      isReadOnly,
      isIndeterminate,
      defaultSelected,
      onChange: (value) => {
        if (isIndeterminate) {
          setIsIndeterminate(false);
          onChange?.(true);

          return;
        }

        onChange?.(value);
      },
      className: ({
        isInvalid,
        isHovered,
        isFocusVisible,
        isReadOnly,
        isDisabled,
        isSelected,
        isIndeterminate,
      }) =>
        clsx(
          s.base,
          s[size],
          s[labelPlacement],
          isInvalid && s.invalid,
          isReadOnly && s.readOnly,
          isHovered && s.hovered,
          isSelected && s.selected,
          isDisabled && s.disabled,
          isLoading && s.loading,
          isFocusVisible && s.focusVisible,
          isIndeterminate && s.indeterminate,
          className
        ),
      ...other,
    };

    const trackProps = mergeProps({ className: s.track }, slotProps?.track);
    const labelProps = slotProps?.label;

    return (
      <Switch
        data-size={size}
        data-indeterminate={isIndeterminate || undefined}
        data-label-placement={labelPlacement}
        {...commonProps}
        ref={ref}
      >
        <span {...trackProps}>
          {isLoading && <span aria-hidden="true" className={s.loader} />}
        </span>
        {isNotNil(children) && <span {...labelProps}>{children}</span>}
      </Switch>
    );
  }
);

Toggle.displayName = 'Toggle';
