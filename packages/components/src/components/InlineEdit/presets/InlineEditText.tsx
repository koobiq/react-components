'use client';

import { useMemo, useRef } from 'react';

import { useControlledState } from '@koobiq/react-core';

import { Input } from '../../Input';
import type { InputProps } from '../../Input';
import { InlineEditPlaceholder } from '../InlineEditPlaceholder';

import presetStyles from './preset.module.css';
import { useEmptyLabel } from './useEmptyLabel';
import { usePresetRegistration } from './usePresetRegistration';

export type InlineEditTextProps = InputProps;

export function InlineEditText({
  value,
  defaultValue,
  onChange,
  placeholder,
  ...inputProps
}: InlineEditTextProps) {
  const emptyLabel = useEmptyLabel();

  const [controlValue, setControlValue] = useControlledState<string>(
    value as Exclude<string, undefined> | undefined,
    (defaultValue ?? '') as Exclude<string, undefined>,
    onChange
  );

  const latestRef = useRef({ inputProps, placeholder });
  latestRef.current = { inputProps, placeholder };

  const setControlValueRef = useRef(setControlValue);
  setControlValueRef.current = setControlValue;

  const registration = useMemo(
    () => ({
      controlValue,
      getValue: () => controlValue,
      setValue: (next: string) => {
        setControlValueRef.current(next);
      },
      defaultShowActions: false,
      editorKind: 'default' as const,
      renderDefaultView: (displayed: string) => {
        if (typeof displayed === 'string' && displayed.length > 0) {
          return <span className={presetStyles.text}>{displayed}</span>;
        }

        return (
          <InlineEditPlaceholder>
            {placeholder || emptyLabel}
          </InlineEditPlaceholder>
        );
      },
      renderEdit: ({
        value: draft,
        onChange: onDraftChange,
      }: {
        value: string;
        onChange(value: string): void;
      }) => (
        <Input
          {...latestRef.current.inputProps}
          placeholder={latestRef.current.placeholder}
          value={draft}
          onChange={onDraftChange}
          fullWidth
        />
      ),
    }),
    [controlValue, emptyLabel, placeholder]
  );

  usePresetRegistration(registration);

  return null;
}

InlineEditText.displayName = 'InlineEdit.Text';
