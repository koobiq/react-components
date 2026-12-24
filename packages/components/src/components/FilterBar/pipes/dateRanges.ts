import {
  fromDate,
  parseAbsolute,
  parseDateTime,
  parseZonedDateTime,
  toCalendarDate,
  toCalendarDateTime,
  toTimeZone,
  toZoned,
} from '@internationalized/date';
import type {
  CalendarDate,
  DateTimeDuration,
  DateValue,
  ZonedDateTime,
} from '@internationalized/date';

import type { FilterBarDateLimits, FilterBarDatePreset } from '../types';

export type DatePeriodMode = 'date' | 'datetime';

/** Candidate endpoints of the custom period editor in a mounted local zone. */
export type DatePeriodDraft = {
  mode: DatePeriodMode;
  timeZone: string;
  start: DateValue | null;
  end: DateValue | null;
};

export type DatePeriodStatus =
  'valid' | 'invalid' | 'inverted' | 'too-short' | 'too-long';

export type DatePeriodBounds = {
  min: DateValue | null;
  max: DateValue | null;
  minInterval?: DateTimeDuration;
  maxInterval?: DateTimeDuration;
};

const INTERVAL_UNITS = [
  'years',
  'quarters',
  'months',
  'weeks',
  'days',
  'hours',
  'minutes',
  'seconds',
  'milliseconds',
] as const;

const toEndpoint = (
  value: ZonedDateTime,
  mode: DatePeriodMode
): CalendarDate | ZonedDateTime =>
  // `datetime` keeps the zoned endpoint so an unedited ambiguous local time
  // serializes with its original offset instead of a re-resolved one.
  mode === 'date' ? toCalendarDate(value) : value;

const parseInZone = (
  value: string | Date | DateValue | null | undefined,
  timeZone: string
): ZonedDateTime | null => {
  if (value == null) return null;

  try {
    if (value instanceof Date) {
      return Number.isNaN(value.getTime()) ? null : fromDate(value, timeZone);
    }

    if (typeof value === 'string') {
      if (!value.trim()) return null;

      try {
        return parseAbsolute(value, timeZone);
      } catch {
        try {
          // An absolute string carries its own zone: convert it like the
          // DateValue branch so bounds use the requested local day.
          return toTimeZone(parseZonedDateTime(value), timeZone);
        } catch {
          return toZoned(parseDateTime(value), timeZone);
        }
      }
    }

    return 'timeZone' in value
      ? toTimeZone(value, timeZone)
      : toZoned(value, timeZone);
  } catch {
    return null;
  }
};

const toValidInterval = (
  value: unknown,
  timeZone: string
): DateTimeDuration | undefined => {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) {
    return undefined;
  }

  const record = value as Record<string, unknown>;
  let hasUnit = false;

  for (const unit of INTERVAL_UNITS) {
    const raw = record[unit] ?? record[unit.slice(0, -1)];

    if (raw === undefined) continue;
    if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;

    hasUnit = true;
  }

  if (!hasUnit) return undefined;

  try {
    const probe = fromDate(new Date('2000-01-01T12:00:00.000Z'), timeZone);

    const elapsed =
      probe
        .add(value as DateTimeDuration)
        .toDate()
        .getTime() - probe.toDate().getTime();

    return Number.isFinite(elapsed) && Math.abs(elapsed) >= 1000
      ? (value as DateTimeDuration)
      : undefined;
  } catch {
    return undefined;
  }
};

/** Resolves template bounds for `mode`: `date` pins bounds to whole local days. */
export function resolveDateBounds(
  mode: DatePeriodMode,
  limits: FilterBarDateLimits,
  timeZone: string
): DatePeriodBounds {
  const min = parseInZone(limits.minDateTime, timeZone);
  const max = parseInZone(limits.maxDateTime, timeZone);

  return {
    min: min ? toEndpoint(min, mode) : null,
    max: max ? toEndpoint(max, mode) : null,
    minInterval: toValidInterval(limits.minInterval, timeZone),
    maxInterval: toValidInterval(limits.maxInterval, timeZone),
  };
}

const getDefaultStart = (
  mode: DatePeriodMode,
  now: ZonedDateTime
): DateValue =>
  mode === 'date'
    ? toCalendarDate(now)
    : toCalendarDateTime(now).set({
        hour: 0,
        minute: 0,
        second: 0,
        millisecond: 0,
      });

const getDefaultEnd = (mode: DatePeriodMode, now: ZonedDateTime): DateValue =>
  mode === 'date'
    ? toCalendarDate(now).add({ days: 1 })
    : toCalendarDateTime(now).set({
        hour: 23,
        minute: 59,
        second: 59,
        millisecond: 999,
      });

const toRelativeStart = (
  value: unknown,
  now: ZonedDateTime
): ZonedDateTime | null => {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }

  try {
    const result = now.add(value as DateTimeDuration);

    return Number.isNaN(result.year) ? null : result;
  } catch {
    return null;
  }
};

const addInterval = (
  endpoint: DateValue,
  interval: DateTimeDuration,
  mode: DatePeriodMode,
  timeZone: string
): DateValue => toEndpoint(toZoned(endpoint, timeZone).add(interval), mode);

const clampToBounds = (
  endpoint: DateValue,
  bounds: DatePeriodBounds
): DateValue => {
  if (bounds.min && endpoint.compare(bounds.min) < 0) return bounds.min;
  if (bounds.max && endpoint.compare(bounds.max) > 0) return bounds.max;

  return endpoint;
};

/**
 * Seeds the custom period editor from a stored range, a relative preset start,
 * or the mode defaults — reconciled with the template's date and interval limits.
 */
export function seedPeriod(
  mode: DatePeriodMode,
  value: FilterBarDatePreset | null,
  limits: FilterBarDateLimits,
  now: ZonedDateTime
): DatePeriodDraft {
  const timeZone = now.timeZone;
  const bounds = resolveDateBounds(mode, limits, timeZone);

  const storedStart =
    typeof value?.start === 'string'
      ? parseInZone(value.start, timeZone)
      : null;

  const storedEnd = parseInZone(value?.end, timeZone);

  if (storedStart && storedEnd) {
    return {
      mode,
      timeZone,
      start: toEndpoint(storedStart, mode),
      end: toEndpoint(storedEnd, mode),
    };
  }

  const relativeStart = toRelativeStart(value?.start, now);

  let start = clampToBounds(
    relativeStart
      ? toEndpoint(relativeStart, mode)
      : getDefaultStart(mode, now),
    bounds
  );

  let end = clampToBounds(
    relativeStart ? toEndpoint(now, mode) : getDefaultEnd(mode, now),
    bounds
  );

  if (bounds.minInterval) {
    // Compare against the full interval threshold: projecting it onto whole
    // days (as `addInterval` does for `date` mode) would skip the adjustment
    // for sub-day intervals like `{ hours: 36 }`.
    const minThreshold = toZoned(start, timeZone).add(bounds.minInterval);

    if (toZoned(end, timeZone).compare(minThreshold) < 0) {
      let minEnd = toEndpoint(minThreshold, mode);

      // A date endpoint covers whole days, so a threshold partway through a
      // day only satisfies the interval on the following day.
      if (toZoned(minEnd, timeZone).compare(minThreshold) < 0) {
        minEnd = minEnd.add({ days: 1 });
      }

      end = clampToBounds(minEnd, bounds);

      if (toZoned(end, timeZone).compare(minThreshold) < 0) {
        start = clampToBounds(
          toEndpoint(toZoned(end, timeZone).subtract(bounds.minInterval), mode),
          bounds
        );
      }
    }
  }

  if (
    bounds.maxInterval &&
    end.compare(addInterval(start, bounds.maxInterval, mode, timeZone)) > 0
  ) {
    end = clampToBounds(
      addInterval(start, bounds.maxInterval, mode, timeZone),
      bounds
    );
  }

  return { mode, timeZone, start, end };
}

/** Parses both endpoints of a stored value, or returns `null` if incomplete. */
export function parsePeriodRange(
  value: FilterBarDatePreset | null | undefined,
  mode: DatePeriodMode,
  timeZone: string
): { start: DateValue; end: DateValue } | null {
  const start =
    typeof value?.start === 'string'
      ? parseInZone(value.start, timeZone)
      : null;

  const end = parseInZone(value?.end, timeZone);

  if (!start || !end) return null;

  return { start: toEndpoint(start, mode), end: toEndpoint(end, mode) };
}

export type ShortRangeFormatters = {
  shortMonth: (date: Date) => string;
  time: (date: Date) => string;
};

const NBSP = '\u00A0';
const DASH = '\u2013';
const LONG_DASH = '\u202F\u2014\u2009';

/**
 * Mirrors @koobiq/date-formatter `rangeShortDate` / `rangeShortDateTime` for
 * `ru-RU`, where punctuation and dash spacing differ from ICU `formatRange`.
 */
export function formatShortRange(
  start: DateValue,
  end: DateValue,
  mode: DatePeriodMode,
  currentYear: number,
  timeZone: string,
  formatters: ShortRangeFormatters
): string {
  const startDate = start.toDate(timeZone);
  const endDate = end.toDate(timeZone);
  const sameMonth = start.year === end.year && start.month === end.month;
  const sameDay = sameMonth && start.day === end.day;

  const bothCurrentYear =
    start.year === currentYear && end.year === currentYear;

  const shortDate = (date: Date, day: number, year: number): string => {
    const month = formatters.shortMonth(date).replace(/\.$/, '');
    const datePart = `${day}${NBSP}${month}`;

    return bothCurrentYear ? datePart : `${datePart} ${year}`;
  };

  const time = (date: Date): string => formatters.time(date).replace(/\s/g, '');

  if (mode === 'date') {
    const startPart = sameMonth
      ? String(start.day)
      : shortDate(startDate, start.day, start.year);

    const endPart = shortDate(endDate, end.day, end.year);

    return sameMonth
      ? `${startPart}${DASH}${endPart}`
      : `${startPart}${LONG_DASH}${endPart}`;
  }

  const startPart = `${shortDate(startDate, start.day, start.year)}, ${time(startDate)}`;

  const endPart = sameDay
    ? time(endDate)
    : `${shortDate(endDate, end.day, end.year)}, ${time(endDate)}`;

  return sameDay
    ? `${startPart}${DASH}${endPart}`
    : `${startPart}${LONG_DASH}${endPart}`;
}

/** Validates candidate endpoints against order, date bounds and interval limits. */
export function validatePeriod(
  draft: DatePeriodDraft,
  limits: FilterBarDateLimits
): DatePeriodStatus {
  if (!draft.start || !draft.end) return 'invalid';

  const { mode, timeZone } = draft;

  if (
    mode === 'datetime' &&
    (!('hour' in draft.start) || !('hour' in draft.end))
  ) {
    return 'invalid';
  }

  if (Number.isNaN(draft.start.year) || Number.isNaN(draft.end.year)) {
    return 'invalid';
  }

  const bounds = resolveDateBounds(mode, limits, timeZone);
  const start = toZoned(draft.start, timeZone);
  const end = toZoned(draft.end, timeZone);

  if (start.compare(end) > 0) return 'inverted';

  if (
    (bounds.min && start.compare(toZoned(bounds.min, timeZone)) < 0) ||
    (bounds.max && start.compare(toZoned(bounds.max, timeZone)) > 0) ||
    (bounds.min && end.compare(toZoned(bounds.min, timeZone)) < 0) ||
    (bounds.max && end.compare(toZoned(bounds.max, timeZone)) > 0)
  ) {
    return 'invalid';
  }

  if (bounds.minInterval && end.compare(start.add(bounds.minInterval)) < 0) {
    return 'too-short';
  }

  if (bounds.maxInterval && end.compare(start.add(bounds.maxInterval)) > 0) {
    return 'too-long';
  }

  return 'valid';
}

/** Serializes a complete draft to ISO 8601 strings in the draft's local zone. */
export function serializePeriod(draft: DatePeriodDraft): {
  start: string;
  end: string;
} {
  if (!draft.start || !draft.end) {
    throw new Error('Cannot serialize an incomplete date period');
  }

  const toIso = (endpoint: DateValue): string =>
    toZoned(endpoint, draft.timeZone)
      .toString()
      .replace(/\[[^\]]+\]$/, '');

  return { start: toIso(draft.start), end: toIso(draft.end) };
}

/** Formats a duration-like interval limit for hints, e.g. "3 days" / "3 дня". */
export function formatInterval(
  interval: DateTimeDuration,
  locale: string
): string {
  const parts: string[] = [];

  const record = interval as Record<string, number | undefined>;

  for (const unit of INTERVAL_UNITS) {
    const amount = record[unit] ?? record[unit.slice(0, -1)];

    if (!amount) continue;

    const resolvedUnit = unit === 'quarters' ? 'month' : unit.slice(0, -1);

    try {
      parts.push(
        new Intl.NumberFormat(locale, {
          style: 'unit',
          unit: resolvedUnit,
          unitDisplay: 'long',
        }).format(unit === 'quarters' ? amount * 3 : amount)
      );
    } catch {
      // Unsupported Intl units are skipped.
    }
  }

  return parts.join(' ');
}
