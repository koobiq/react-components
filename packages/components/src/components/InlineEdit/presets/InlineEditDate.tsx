'use client';

import { useMemo, useRef } from 'react';

import type { CalendarDate } from '@internationalized/date';
import { useControlledState } from '@koobiq/react-core';
import type { DateValue } from '@koobiq/react-primitives';

import { DatePicker } from '../../DatePicker';
import type { DatePickerProps } from '../../DatePicker';
import { InlineEditPlaceholder } from '../InlineEditPlaceholder';

import { isFormattableDateValue, toFormatterDateValue } from './dateValue';
import presetStyles from './preset.module.css';
import { useAbsoluteDateFormatter } from './useAbsoluteDateFormatter';
import { useEmptyLabel } from './useEmptyLabel';
import { usePresetRegistration } from './usePresetRegistration';

export type InlineEditDateProps<T extends DateValue = CalendarDate> =
  DatePickerProps<T> & {
    /** Placeholder shown when no date is selected. */
    placeholder?: string;
  };

export function InlineEditDate<T extends DateValue = CalendarDate>({
  value,
  defaultValue,
  onChange,
  placeholder,
  ...datePickerProps
}: InlineEditDateProps<T>) {
  const emptyLabel = useEmptyLabel();
  const { formatter } = useAbsoluteDateFormatter();

  const [controlValue, setControlValue] = useControlledState<T | null>(
    value as Exclude<T | null, undefined> | undefined,
    (defaultValue ?? null) as Exclude<T | null, undefined>,
    onChange as ((value: T | null) => void) | undefined
  );

  const latestRef = useRef({ datePickerProps, placeholder });
  latestRef.current = { datePickerProps, placeholder };

  const setControlValueRef = useRef(setControlValue);
  setControlValueRef.current = setControlValue;

  const registration = useMemo(
    () => ({
      controlValue,
      getValue: () => controlValue,
      setValue: (next: T | null) => {
        setControlValueRef.current(next);
      },
      defaultShowActions: false,
      editorKind: 'default' as const,
      renderDefaultView: (displayed: T | null) => {
        if (isFormattableDateValue(displayed)) {
          return (
            <span className={presetStyles.dateText}>
              {formatter.absoluteLongDate(toFormatterDateValue(displayed))}
            </span>
          );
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
        value: T | null;
        onChange(value: T | null): void;
      }) => (
        <DatePicker
          {...latestRef.current.datePickerProps}
          value={draft}
          onChange={onDraftChange as never}
          fullWidth
        />
      ),
    }),
    [controlValue, emptyLabel, formatter, placeholder]
  );

  usePresetRegistration(registration);

  return null;
}

InlineEditDate.displayName = 'InlineEdit.Date';
