'use client';

import {
  Children,
  isValidElement,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';

import {
  CalendarDate,
  CalendarDateTime,
  Time,
  ZonedDateTime,
} from '@internationalized/date';
import { useLocalizedStringFormatter } from '@koobiq/react-core';
import type { DateValue } from '@koobiq/react-primitives';

import { DatePicker } from '../../DatePicker';
import type { DatePickerProps } from '../../DatePicker';
import { TimePicker } from '../../TimePicker';
import type { TimePickerProps } from '../../TimePicker';
import { InlineEditPlaceholder } from '../InlineEditPlaceholder';
import intlMessages from '../intl.json';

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

  if (value instanceof CalendarDateTime || value instanceof ZonedDateTime) {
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

function sameDatePart(
  a: DateValue | null | undefined,
  b: DateValue | null | undefined
): boolean {
  if (a == null || b == null) return a === b;

  return a.year === b.year && a.month === b.month && a.day === b.day;
}

function sameTimePart(
  a: Time | null | undefined,
  b: Time | null | undefined
): boolean {
  if (a == null || b == null) return a === b;

  return (
    a.hour === b.hour &&
    a.minute === b.minute &&
    a.second === b.second &&
    a.millisecond === b.millisecond
  );
}

function sameDateTime(
  a: CalendarDateTime | null,
  b: CalendarDateTime | null
): boolean {
  if (a == null || b == null) return a === b;

  return (
    a.year === b.year &&
    a.month === b.month &&
    a.day === b.day &&
    a.hour === b.hour &&
    a.minute === b.minute &&
    a.second === b.second &&
    a.millisecond === b.millisecond
  );
}

function toDatePickerValue(
  original: DateValue | null | undefined,
  day: CalendarDate
): DateValue {
  if (original instanceof CalendarDateTime) {
    return original.set({ year: day.year, month: day.month, day: day.day });
  }

  if (original instanceof ZonedDateTime) {
    return original.set({ year: day.year, month: day.month, day: day.day });
  }

  return day;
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
  const stringFormatter = useLocalizedStringFormatter(intlMessages);
  const { formatter } = useAbsoluteDateFormatter();

  const [dateChild, timeChild] = useMemo(() => {
    const elements = Children.toArray(children).filter(isValidElement);

    const date = elements.find(isDatePickerElement);
    const time = elements.find(isTimePickerElement);

    if (!date || !time) {
      throw new Error(
        'InlineEdit.DateTime requires DatePicker and TimePicker children.'
      );
    }

    if (date.props.granularity && date.props.granularity !== 'day') {
      throw new Error(
        'InlineEdit.DateTime requires a DatePicker with day granularity.'
      );
    }

    return [date, time];
  }, [children]);

  const dateProps = dateChild.props;
  const timeProps = timeChild.props;

  const dateControlled = dateProps.value !== undefined;
  const timeControlled = timeProps.value !== undefined;

  const [internalDate, setInternalDate] = useState<DateValue | null>(
    () => (dateProps.defaultValue ?? null) as DateValue | null
  );

  const [internalTime, setInternalTime] = useState<Time | null>(
    () => (timeProps.defaultValue ?? null) as Time | null
  );

  const dateValue = dateControlled
    ? ((dateProps.value ?? null) as DateValue | null)
    : internalDate;

  const timeValue = timeControlled
    ? ((timeProps.value ?? null) as Time | null)
    : internalTime;

  const partsRef = useRef({ date: dateValue, time: timeValue });
  partsRef.current = { date: dateValue, time: timeValue };

  const combinedCacheRef = useRef<CalendarDateTime | null>(null);

  const getCombined = () => {
    const next = combineDateTime(partsRef.current.date, partsRef.current.time);
    const cached = combinedCacheRef.current;

    if (
      cached === next ||
      (cached != null && next != null && sameDateTime(cached, next))
    ) {
      return cached;
    }

    combinedCacheRef.current = next;

    return next;
  };

  const controlValue = getCombined();

  const openedPartsRef = useRef({
    date: dateValue,
    time: timeValue,
  });

  const rollbackPartsRef = useRef({
    date: dateValue,
    time: timeValue,
  });

  const dateOnChange = dateProps.onChange;
  const timeOnChange = timeProps.onChange;
  const dateRestProps = { ...dateProps };
  const timeRestProps = { ...timeProps };

  delete dateRestProps.value;
  delete dateRestProps.defaultValue;
  delete dateRestProps.onChange;
  delete timeRestProps.value;
  delete timeRestProps.defaultValue;
  delete timeRestProps.onChange;

  const applyParts = (
    nextDate: DateValue | null,
    nextTime: Time | null,
    notifyChild = true
  ) => {
    const prev = partsRef.current;

    partsRef.current = { date: nextDate, time: nextTime };

    if (!dateControlled && !sameDatePart(prev.date, nextDate)) {
      setInternalDate(nextDate);
    }

    if (!timeControlled && !sameTimePart(prev.time, nextTime)) {
      setInternalTime(nextTime);
    }

    if (notifyChild) {
      if (!sameDatePart(prev.date, nextDate)) {
        dateOnChange?.(nextDate as never);
      }

      if (!sameTimePart(prev.time, nextTime)) {
        timeOnChange?.(nextTime as never);
      }
    }
  };

  const setValue = (next: CalendarDateTime | null) => {
    const prev = partsRef.current;

    if (next == null) {
      // Keep a partially filled draft; only an explicit clear of a complete
      // value resets both pickers.
      if (prev.date == null || prev.time == null) return;

      applyParts(null, null);

      return;
    }

    const nextDay = new CalendarDate(next.year, next.month, next.day);

    const nextTime = new Time(
      next.hour,
      next.minute,
      next.second,
      next.millisecond
    );

    const nextDateValue = sameDatePart(prev.date, nextDay)
      ? prev.date
      : toDatePickerValue(prev.date, nextDay);

    applyParts(nextDateValue, nextTime);
  };

  const restoreOpened = () => {
    const opened = openedPartsRef.current;

    applyParts(opened.date, opened.time);
  };

  const partsForDateTime = (next: CalendarDateTime | null) => {
    if (next == null) {
      return { date: null as DateValue | null, time: null as Time | null };
    }

    const nextDay = new CalendarDate(next.year, next.month, next.day);

    const nextTime = new Time(
      next.hour,
      next.minute,
      next.second,
      next.millisecond
    );

    const prev = partsRef.current;

    const nextDateValue = sameDatePart(prev.date, nextDay)
      ? prev.date
      : toDatePickerValue(prev.date, nextDay);

    return { date: nextDateValue, time: nextTime };
  };

  const refreshRollbackSnapshot = () => {
    rollbackPartsRef.current = {
      date: partsRef.current.date,
      time: partsRef.current.time,
    };
  };

  const commitRollbackSnapshot = (submitted: CalendarDateTime | null) => {
    rollbackPartsRef.current = partsForDateTime(submitted);
  };

  const restoreRollback = () => {
    const snapshot = rollbackPartsRef.current;

    applyParts(snapshot.date, snapshot.time);
  };

  const handleDateChange = (nextDate: DateValue | null) => {
    applyParts(nextDate, partsRef.current.time);
  };

  const handleTimeChange = (nextTime: Time | null) => {
    applyParts(partsRef.current.date, nextTime);
  };

  type DateTimeMethods = {
    getValue: () => CalendarDateTime | null;
    setValue: (next: CalendarDateTime | null) => void;
    onEditOpen: () => void;
    restoreOpened: () => void;
    restoreRollback: () => void;
    refreshRollbackSnapshot: () => void;
    commitRollbackSnapshot: (submitted: CalendarDateTime | null) => void;
    validateDraft: () => ReactNode;
    renderDefaultView: (displayed: CalendarDateTime | null) => ReactNode;
    renderEdit: (props: {
      value: CalendarDateTime | null;
      onChange(value: CalendarDateTime | null): void;
    }) => ReactNode;
  };

  const methodsRef = useRef<DateTimeMethods>({
    getValue: () => null,
    setValue: () => undefined,
    onEditOpen: () => undefined,
    restoreOpened: () => undefined,
    restoreRollback: () => undefined,
    refreshRollbackSnapshot: () => undefined,
    commitRollbackSnapshot: () => undefined,
    validateDraft: () => null,
    renderDefaultView: () => null,
    renderEdit: () => null,
  });

  methodsRef.current = {
    getValue: () => getCombined(),
    setValue,
    onEditOpen: () => {
      openedPartsRef.current = {
        date: partsRef.current.date,
        time: partsRef.current.time,
      };
    },
    restoreOpened,
    restoreRollback,
    refreshRollbackSnapshot,
    commitRollbackSnapshot,
    validateDraft: () => {
      if (getCombined() == null) {
        return stringFormatter.format('incompleteDateTime');
      }

      return null;
    },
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
    renderEdit: ({
      onChange: onDraftChange,
    }: {
      value: CalendarDateTime | null;
      onChange(value: CalendarDateTime | null): void;
    }) => (
      <div className={presetStyles.dateTimeFields}>
        <div className={presetStyles.dateTimeDate}>
          <DatePicker
            {...dateRestProps}
            value={dateValue}
            onChange={(next) => {
              handleDateChange(next as DateValue | null);
              onDraftChange(getCombined());
            }}
            fullWidth
          />
        </div>
        <div className={presetStyles.dateTimeTime}>
          <TimePicker
            {...timeRestProps}
            value={timeValue}
            onChange={(next) => {
              handleTimeChange(next as Time | null);
              onDraftChange(getCombined());
            }}
            fullWidth
          />
        </div>
      </div>
    ),
  };

  const registration = useMemo(
    () => ({
      controlValue,
      getValue: () => methodsRef.current.getValue(),
      setValue: (next: CalendarDateTime | null) =>
        methodsRef.current.setValue(next),
      onEditOpen: () => methodsRef.current.onEditOpen(),
      restoreOpened: () => methodsRef.current.restoreOpened(),
      restoreRollback: () => methodsRef.current.restoreRollback(),
      refreshRollbackSnapshot: () =>
        methodsRef.current.refreshRollbackSnapshot(),
      commitRollbackSnapshot: (submitted: CalendarDateTime | null) =>
        methodsRef.current.commitRollbackSnapshot(submitted),
      validateDraft: () => methodsRef.current.validateDraft(),
      defaultShowActions: false,
      editorKind: 'default' as const,
      renderDefaultView: (displayed: CalendarDateTime | null) =>
        methodsRef.current.renderDefaultView(displayed),
      renderEdit: (props: {
        value: CalendarDateTime | null;
        onChange(value: CalendarDateTime | null): void;
      }) => methodsRef.current.renderEdit(props),
    }),
    [
      controlValue,
      dateValue,
      timeValue,
      emptyLabel,
      formatter,
      placeholder,
      stringFormatter,
    ]
  );

  usePresetRegistration(registration);

  return null;
}

InlineEditDateTime.displayName = 'InlineEdit.DateTime';
