'use client';

import { useMemo, useRef } from 'react';

import { useControlledState } from '@koobiq/react-core';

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

  const [controlValue, setControlValue] = useControlledState<string>(
    value as Exclude<string, undefined> | undefined,
    (defaultValue ?? '') as Exclude<string, undefined>,
    onChange
  );

  const latestRef = useRef({ placeholder, textareaProps });
  latestRef.current = { placeholder, textareaProps };

  const setControlValueRef = useRef(setControlValue);
  setControlValueRef.current = setControlValue;

  const registration = useMemo(
    () => ({
      controlValue,
      getValue: () => controlValue,
      setValue: (next: string) => {
        setControlValueRef.current(next);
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
          {...latestRef.current.textareaProps}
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

InlineEditTextarea.displayName = 'InlineEdit.Textarea';
