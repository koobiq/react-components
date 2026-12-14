'use client';

import { useMemo } from 'react';

import type { CalendarDate } from '@internationalized/date';
import type { DateValue } from '@koobiq/react-primitives';

import { DatePicker } from '../../DatePicker';
import type { DatePickerProps } from '../../DatePicker';
import { InlineEditPlaceholder } from '../InlineEditPlaceholder';

import { isFormattableCalendarDate, toFormatterDateValue } from './dateValue';
import presetStyles from './preset.module.css';
import { useAbsoluteDateFormatter } from './useAbsoluteDateFormatter';
import { useEmptyLabel } from './useEmptyLabel';
import { usePresetRegistration } from './usePresetRegistration';

export type InlineEditDateProps<T extends DateValue = CalendarDate> =
  DatePickerProps<T>;

export function InlineEditDate<T extends DateValue = CalendarDate>({
  value,
  defaultValue,
  onChange,
  ...datePickerProps
}: InlineEditDateProps<T>) {
  const placeholder =
    'placeholder' in datePickerProps
      ? (datePickerProps.placeholder as string | undefined)
      : undefined;

  const emptyLabel = useEmptyLabel();
  const { formatter } = useAbsoluteDateFormatter();
  const controlValue = (value ?? defaultValue ?? null) as T | null;

  const registration = useMemo(
    () => ({
      controlValue,
      getValue: () => controlValue,
      setValue: (next: T | null) => {
        onChange?.(next as never);
      },
      defaultShowActions: false,
      editorKind: 'default' as const,
      renderDefaultView: (displayed: T | null) => {
        if (isFormattableCalendarDate(displayed)) {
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
          {...datePickerProps}
          value={draft}
          onChange={onDraftChange as never}
          fullWidth
        />
      ),
    }),
    [
      controlValue,
      datePickerProps,
      emptyLabel,
      formatter,
      onChange,
      placeholder,
    ]
  );

  usePresetRegistration(registration);

  return null;
}

InlineEditDate.displayName = 'InlineEdit.Date';
