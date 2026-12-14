import { CalendarDate, CalendarDateTime } from '@internationalized/date';

export function toFormatterDateValue(
  value: CalendarDate | CalendarDateTime
): CalendarDateTime {
  if (value instanceof CalendarDateTime) return value;

  return new CalendarDateTime(value.year, value.month, value.day);
}

export function isFormattableCalendarDate(
  value: unknown
): value is CalendarDate {
  return (
    value instanceof CalendarDate &&
    [value.year, value.month, value.day].every(Number.isFinite)
  );
}

export function isFormattableCalendarDateTime(
  value: unknown
): value is CalendarDateTime {
  return (
    value instanceof CalendarDateTime &&
    [value.year, value.month, value.day, value.hour, value.minute].every(
      Number.isFinite
    )
  );
}
