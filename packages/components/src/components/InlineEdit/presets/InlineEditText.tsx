'use client';

import { useMemo } from 'react';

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
  const controlValue = (value ?? defaultValue ?? '') as string;

  const registration = useMemo(
    () => ({
      controlValue,
      getValue: () => controlValue,
      setValue: (next: string) => {
        onChange?.(next);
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
          {...inputProps}
          placeholder={placeholder}
          value={draft}
          onChange={onDraftChange}
          fullWidth
        />
      ),
    }),
    [controlValue, emptyLabel, inputProps, onChange, placeholder]
  );

  usePresetRegistration(registration);

  return null;
}

InlineEditText.displayName = 'InlineEdit.Text';
