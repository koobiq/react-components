'use client';

import { useEffect, useState, type RefObject } from 'react';

import { mergeProps, useFocusRing, useHover } from '@koobiq/react-core';
import type { PressEvents } from '@koobiq/react-core';
import { useSwitch as useSwitchReactAria } from '@react-aria/switch';
import type { AriaSwitchProps } from '@react-aria/switch';
import { useToggleState } from '@react-stately/toggle';

export type UseSwitchProps = AriaSwitchProps & {
  isInvalid?: boolean;
  /** Whether this switch is loading. */
  isLoading?: boolean;
  /**
   * Whether the switch is in an indeterminate (mixed) state.
   * @default false
   */
  isIndeterminate?: boolean;
} & PressEvents;

export function useSwitch(
  props: UseSwitchProps,
  ref: RefObject<HTMLInputElement | null>
) {
  const { isInvalid, isDisabled, isLoading, isIndeterminate } = props;
  const [indeterminateDismissed, setIndeterminateDismissed] = useState(false);

  useEffect(() => {
    setIndeterminateDismissed(false);
  }, [isIndeterminate]);

  const effectiveIndeterminate =
    Boolean(isIndeterminate) && !indeterminateDismissed;

  const handleChange = (isSelected: boolean) => {
    if (effectiveIndeterminate) {
      setIndeterminateDismissed(true);

      if (!isSelected) {
        state.setSelected(true);

        return;
      }

      props.onChange?.(true);

      return;
    }

    props.onChange?.(isSelected);
  };

  const state = useToggleState({
    ...props,
    isReadOnly: props.isReadOnly || isLoading,
    onChange: handleChange,
  });

  const { focusProps, isFocused, isFocusVisible } = useFocusRing();

  const {
    labelProps: commonLabelProps,
    inputProps: commonInputProps,
    isReadOnly,
    ...other
  } = useSwitchReactAria(
    isLoading
      ? {
          ...props,
          onChange: handleChange,
          onPress: undefined,
          onPressStart: undefined,
          onPressEnd: undefined,
          onPressChange: undefined,
          onPressUp: undefined,
          onClick: undefined,
          onKeyDown: undefined,
          onKeyUp: undefined,
        }
      : { ...props, onChange: handleChange },
    state,
    ref
  );

  const { hoverProps, isHovered } = useHover({
    isDisabled: isDisabled || isReadOnly || isLoading,
  });

  const labelProps = mergeProps(hoverProps, commonLabelProps);

  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = effectiveIndeterminate;
    }
  }, [effectiveIndeterminate, ref]);

  const mergedInputProps = mergeProps(focusProps, commonInputProps, {
    ref,
  });

  // `aria-checked="mixed"` is invalid on `role="switch"`, so the mixed state
  // falls back to the native checkbox role. Determinate switches still need
  // an explicit true/false: React Aria only sets the `checked` property.
  const ariaChecked: 'true' | 'false' | 'mixed' = effectiveIndeterminate
    ? 'mixed'
    : state.isSelected
      ? 'true'
      : 'false';

  const inputProps = {
    ...mergedInputProps,
    role: effectiveIndeterminate ? undefined : 'switch',
    'aria-checked': ariaChecked,
  };

  return {
    labelProps,
    inputProps: { ...inputProps, 'aria-invalid': isInvalid },
    isInvalid,
    isHovered,
    isFocused,
    isReadOnly,
    isFocusVisible,
    ...other,
    isIndeterminate: effectiveIndeterminate,
  };
}

export type UseSwitchReturn = ReturnType<typeof useSwitch>;
