import {
  CalendarDate,
  CalendarDateTime,
  ZonedDateTime,
} from '@internationalized/date';
import type { DateValue } from '@koobiq/react-primitives';

export function toFormatterDateValue(value: DateValue): CalendarDateTime {
  if (value instanceof CalendarDateTime) return value;

  if (value instanceof ZonedDateTime) {
    return new CalendarDateTime(
      value.year,
      value.month,
      value.day,
      value.hour,
      value.minute,
      value.second,
      value.millisecond
    );
  }

  return new CalendarDateTime(value.year, value.month, value.day);
}

export function isFormattableDateValue(value: unknown): value is DateValue {
  if (!(
    value instanceof CalendarDate ||
    value instanceof CalendarDateTime ||
    value instanceof ZonedDateTime
  )) {
    return false;
  }

  return [
    value.year,
    value.month,
    value.day,
    value instanceof CalendarDate ? 0 : value.hour,
    value instanceof CalendarDate ? 0 : value.minute,
  ].every(Number.isFinite);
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
