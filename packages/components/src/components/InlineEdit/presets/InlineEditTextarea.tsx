'use client';

import { useMemo } from 'react';

import { Textarea } from '../../Textarea';
import type { TextareaProps } from '../../Textarea';
import { InlineEditPlaceholder } from '../InlineEditPlaceholder';

import presetStyles from './preset.module.css';
import { useEmptyLabel } from './useEmptyLabel';
import { usePresetRegistration } from './usePresetRegistration';

export type InlineEditTextareaProps = TextareaProps;

export function InlineEditTextarea({
  value,
  defaultValue,
  onChange,
  placeholder,
  ...textareaProps
}: InlineEditTextareaProps) {
  const emptyLabel = useEmptyLabel();
  const controlValue = (value ?? defaultValue ?? '') as string;

  const registration = useMemo(
    () => ({
      controlValue,
      getValue: () => controlValue,
      setValue: (next: string) => {
        onChange?.(next);
      },
      defaultShowActions: true,
      editorKind: 'default' as const,
      renderDefaultView: (displayed: string) => {
        if (typeof displayed === 'string' && displayed.length > 0) {
          return <span className={presetStyles.textareaText}>{displayed}</span>;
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
        <Textarea
          {...textareaProps}
          placeholder={placeholder}
          value={draft}
          onChange={onDraftChange}
          fullWidth
        />
      ),
    }),
    [controlValue, emptyLabel, onChange, placeholder, textareaProps]
  );

  usePresetRegistration(registration);

  return null;
}

InlineEditTextarea.displayName = 'InlineEdit.Textarea';
