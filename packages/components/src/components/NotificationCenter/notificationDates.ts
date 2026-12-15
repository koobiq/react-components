import {
  type CalendarDateTime,
  type ZonedDateTime,
  fromDate,
  parseAbsolute,
  parseDate,
  parseDateTime,
} from '@internationalized/date';

import type {
  NotificationCenterDateParser,
  NotificationCenterEntry,
  NotificationDayGroup,
  ParsedNotificationDate,
} from './types';

const DATE_ONLY_RE = /^([+-]\d{6}|\d{4})-\d{2}-\d{2}$/;
const ABSOLUTE_DATE_TIME_RE = /(?:Z|[+-]\d{2}(?::?\d{2})?(?::?\d{2})?)$/;

export type ParsedNotificationEntry = {
  entry: NotificationCenterEntry;
  parsed: ParsedNotificationDate;
};

type NotificationGroupOptions = {
  locale: string;
  timeZone: string;
  parseDate?: NotificationCenterDateParser;
  now: Date;
};

type MutableGroup = {
  id: string;
  raw: string;
  instant: number | null;
  rows: Array<{ entry: NotificationCenterEntry; instant: number | null }>;
};

const invalidDate = (raw: string): ParsedNotificationDate => ({
  dayKey: `raw:${raw}`,
  instant: null,
  raw,
});

const dayKeyFromParts = (date: {
  year: number;
  month: number;
  day: number;
}): string =>
  `date:${String(date.year).padStart(4, '0')}-${String(date.month).padStart(
    2,
    '0'
  )}-${String(date.day).padStart(2, '0')}`;

const validDate = (
  instant: number,
  raw: string,
  timeZone: string
): ParsedNotificationDate => ({
  dayKey: dayKeyFromParts(fromDate(new Date(instant), timeZone)),
  instant,
  raw,
});

const toRaw = (value: string | Date): string => {
  if (typeof value === 'string') return value;

  return Number.isNaN(value.getTime()) ? String(value) : value.toISOString();
};

const isSameWallTime = (
  expected: CalendarDateTime,
  actual: CalendarDateTime | ZonedDateTime
): boolean =>
  expected.era === actual.era &&
  expected.year === actual.year &&
  expected.month === actual.month &&
  expected.day === actual.day &&
  expected.hour === actual.hour &&
  expected.minute === actual.minute &&
  expected.second === actual.second &&
  Math.trunc(expected.millisecond) === actual.millisecond;

const parseIsoString = (
  raw: string,
  timeZone: string
): { dayKey: string; instant: number } | null => {
  if (DATE_ONLY_RE.test(raw)) {
    const calendarDate = parseDate(raw);

    return {
      dayKey: dayKeyFromParts(calendarDate),
      instant: calendarDate.toDate(timeZone).getTime(),
    };
  }

  if (ABSOLUTE_DATE_TIME_RE.test(raw)) {
    const zoned = parseAbsolute(raw, timeZone);

    return {
      dayKey: dayKeyFromParts(zoned),
      instant: zoned.toDate().getTime(),
    };
  }

  const localDateTime = parseDateTime(raw);
  const jsDate = localDateTime.toDate(timeZone, 'earlier');
  const zoned = fromDate(jsDate, timeZone);

  // A DST spring-forward gap shifts a nonexistent wall time to another time
  // of day (or the previous/next day); comparing the round-trip rejects it.
  if (!isSameWallTime(localDateTime, zoned)) {
    return null;
  }

  return { dayKey: dayKeyFromParts(zoned), instant: jsDate.getTime() };
};

export function parseNotificationDate(
  value: string | Date,
  timeZone: string,
  parseDate?: NotificationCenterDateParser
): ParsedNotificationDate {
  const raw = toRaw(value);

  if (typeof value !== 'string') {
    const instant = value.getTime();

    return Number.isNaN(instant)
      ? invalidDate(raw)
      : validDate(instant, raw, timeZone);
  }

  if (parseDate) {
    let parsed: Date | null;

    try {
      parsed = parseDate(raw, timeZone);
    } catch {
      parsed = null;
    }

    const instant = parsed instanceof Date ? parsed.getTime() : NaN;

    return Number.isNaN(instant)
      ? invalidDate(raw)
      : validDate(instant, raw, timeZone);
  }

  try {
    const parsed = parseIsoString(raw, timeZone);

    return parsed
      ? { dayKey: parsed.dayKey, instant: parsed.instant, raw }
      : invalidDate(raw);
  } catch {
    return invalidDate(raw);
  }
}

export function formatNotificationGroups(
  parsedEntries: readonly ParsedNotificationEntry[],
  options: Pick<NotificationGroupOptions, 'locale' | 'timeZone' | 'now'>
): NotificationDayGroup[] {
  const { locale, timeZone, now } = options;
  const groups = new Map<string, MutableGroup>();

  parsedEntries.forEach(({ entry, parsed }) => {
    const group = groups.get(parsed.dayKey);

    if (group) {
      group.rows.push({ entry, instant: parsed.instant });

      if (parsed.instant !== null) {
        group.instant = Math.max(group.instant ?? -Infinity, parsed.instant);
      }
    } else {
      groups.set(parsed.dayKey, {
        id: parsed.dayKey,
        raw: parsed.raw,
        instant: parsed.instant,
        rows: [{ entry, instant: parsed.instant }],
      });
    }
  });

  const sorted = Array.from(groups.values()).sort((a, b) => {
    if (a.instant === null || b.instant === null) {
      return Number(a.instant === null) - Number(b.instant === null);
    }

    return b.instant - a.instant;
  });

  const currentYear = fromDate(now, timeZone).year;

  const createHeadingFormatter = (withYear: boolean) =>
    new Intl.DateTimeFormat(locale, {
      calendar: 'gregory',
      day: 'numeric',
      month: 'long',
      ...(withYear ? { year: 'numeric' } : {}),
      timeZone,
    });

  const currentYearHeading = createHeadingFormatter(false);
  const otherYearHeading = createHeadingFormatter(true);

  const timeFormatter = new Intl.DateTimeFormat(locale, {
    calendar: 'gregory',
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
    timeZone,
  });

  return sorted.map((group) => {
    if (group.instant === null) {
      return {
        id: group.id,
        title: group.raw,
        rows: group.rows.map(({ entry }) => ({ item: entry, time: '' })),
      };
    }

    const headingDate = new Date(group.instant);

    const headingFormatter =
      fromDate(headingDate, timeZone).year === currentYear
        ? currentYearHeading
        : otherYearHeading;

    return {
      id: group.id,
      title: headingFormatter.format(headingDate),
      rows: group.rows
        .map(({ entry, instant }, index) => ({ entry, index, instant }))
        .sort(
          (a, b) =>
            (b.instant ?? -Infinity) - (a.instant ?? -Infinity) ||
            a.index - b.index
        )
        .map(({ entry, instant }) => ({
          item: entry,
          time: instant === null ? '' : timeFormatter.format(new Date(instant)),
        })),
    };
  });
}

export function groupNotifications(
  entries: readonly NotificationCenterEntry[],
  options: NotificationGroupOptions
): NotificationDayGroup[] {
  const { locale, timeZone, parseDate, now } = options;

  return formatNotificationGroups(
    entries.map((entry) => ({
      entry,
      parsed: parseNotificationDate(entry.date, timeZone, parseDate),
    })),
    { locale, timeZone, now }
  );
}
