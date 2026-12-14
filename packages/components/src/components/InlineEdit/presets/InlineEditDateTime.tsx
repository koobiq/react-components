'use client';

import {
  Children,
  isValidElement,
  useMemo,
  useRef,
  type ReactElement,
} from 'react';

import { CalendarDate, CalendarDateTime, Time } from '@internationalized/date';
import type { DateValue } from '@koobiq/react-primitives';

import { DatePicker } from '../../DatePicker';
import type { DatePickerProps } from '../../DatePicker';
import { TimePicker } from '../../TimePicker';
import type { TimePickerProps } from '../../TimePicker';
import { InlineEditPlaceholder } from '../InlineEditPlaceholder';

import { isFormattableCalendarDateTime } from './dateValue';
import presetStyles from './preset.module.css';
import { useAbsoluteDateFormatter } from './useAbsoluteDateFormatter';
import { useEmptyLabel } from './useEmptyLabel';
import { usePresetRegistration } from './usePresetRegistration';

function isDatePickerElement(
  child: ReactElement
): child is ReactElement<DatePickerProps<DateValue>> {
  return child.type === DatePicker;
}

function isTimePickerElement(
  child: ReactElement
): child is ReactElement<TimePickerProps<Time>> {
  return child.type === TimePicker;
}

function toCalendarDatePart(
  value: DateValue | null | undefined
): CalendarDate | null {
  if (value == null) return null;

  if (value instanceof CalendarDate) return value;

  if (value instanceof CalendarDateTime) {
    return new CalendarDate(value.year, value.month, value.day);
  }

  return null;
}

function combineDateTime(
  date: DateValue | null | undefined,
  time: Time | null | undefined
): CalendarDateTime | null {
  const day = toCalendarDatePart(date);

  if (day == null || time == null) return null;

  return new CalendarDateTime(
    day.year,
    day.month,
    day.day,
    time.hour,
    time.minute,
    time.second,
    time.millisecond
  );
}

export type InlineEditDateTimeProps = {
  children: React.ReactNode;
  placeholder?: string;
};

export function InlineEditDateTime({
  children,
  placeholder,
}: InlineEditDateTimeProps) {
  const emptyLabel = useEmptyLabel();
  const { adapter, formatter } = useAbsoluteDateFormatter();
  const openedValueRef = useRef<CalendarDateTime | null>(null);

  const [dateChild, timeChild] = useMemo(() => {
    const elements = Children.toArray(children).filter(isValidElement);

    const date = elements.find(isDatePickerElement);
    const time = elements.find(isTimePickerElement);

    if (!date || !time) {
      throw new Error(
        'InlineEdit.DateTime requires DatePicker and TimePicker children.'
      );
    }

    return [date, time];
  }, [children]);

  const dateProps = dateChild.props;
  const timeProps = timeChild.props;

  const combined = combineDateTime(
    dateProps.value ?? dateProps.defaultValue ?? null,
    timeProps.value ?? timeProps.defaultValue ?? null
  );

  const controlValue = combined;

  const registration = useMemo(
    () => ({
      controlValue,
      getValue: () => {
        const date = dateProps.value ?? dateProps.defaultValue ?? null;
        const time = timeProps.value ?? timeProps.defaultValue ?? null;
        const next = combineDateTime(date, time);

        if (next == null) {
          return openedValueRef.current;
        }

        return next;
      },
      setValue: (next: CalendarDateTime | null) => {
        if (next == null) {
          dateProps.onChange?.(null);
          timeProps.onChange?.(null);

          return;
        }

        dateProps.onChange?.(new CalendarDate(next.year, next.month, next.day));

        timeProps.onChange?.(
          new Time(next.hour, next.minute, next.second, next.millisecond)
        );
      },
      onEditOpen: (opened: CalendarDateTime | null) => {
        openedValueRef.current = opened;
      },
      validateDraft: () => {
        const date = dateProps.value ?? dateProps.defaultValue ?? null;
        const time = timeProps.value ?? timeProps.defaultValue ?? null;

        if (date == null || time == null) {
          return ' ';
        }

        return null;
      },
      defaultShowActions: false,
      editorKind: 'default' as const,
      renderDefaultView: (displayed: CalendarDateTime | null) => {
        if (isFormattableCalendarDateTime(displayed)) {
          return (
            <span className={presetStyles.dateTimeText}>
              {formatter.absoluteLongDateTime(displayed)}
            </span>
          );
        }

        return (
          <InlineEditPlaceholder>
            {placeholder || emptyLabel}
          </InlineEditPlaceholder>
        );
      },
      renderEdit: () => (
        <div className={presetStyles.dateTimeFields}>
          <div className={presetStyles.dateTimeDate}>
            <DatePicker {...dateProps} fullWidth />
          </div>
          <div className={presetStyles.dateTimeTime}>
            <TimePicker {...timeProps} fullWidth />
          </div>
        </div>
      ),
    }),
    [
      adapter,
      controlValue,
      dateProps,
      emptyLabel,
      formatter,
      placeholder,
      timeProps,
    ]
  );

  usePresetRegistration(registration);

  return null;
}

InlineEditDateTime.displayName = 'InlineEdit.DateTime';
