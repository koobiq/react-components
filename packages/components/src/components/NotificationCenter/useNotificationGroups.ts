'use client';

import { useMemo } from 'react';

import { fromDate, getLocalTimeZone } from '@internationalized/date';
import { useLocale, useSsr } from '@koobiq/react-core';

import {
  formatNotificationGroups,
  parseNotificationDate,
} from './notificationDates';
import type {
  NotificationCenterDateParser,
  NotificationCenterEntry,
  NotificationDayGroup,
} from './types';

export type UseNotificationGroupsOptions = {
  /** IANA display time zone. Defaults to UTC on the server and browser zone after mount. */
  timeZone?: string;
  /** Optional custom string parser replacing the built-in ISO parser. */
  parseDate?: NotificationCenterDateParser;
};

export function useNotificationGroups(
  entries: readonly NotificationCenterEntry[],
  options: UseNotificationGroupsOptions = {}
): readonly NotificationDayGroup[] {
  const { timeZone, parseDate } = options;
  const { locale } = useLocale();
  const { isBrowser } = useSsr();

  const effectiveTimeZone =
    timeZone ?? (isBrowser ? getLocalTimeZone() : 'UTC');

  const parsedEntries = useMemo(
    () =>
      entries.map((entry) => ({
        entry,
        parsed: parseNotificationDate(entry.date, effectiveTimeZone, parseDate),
      })),
    [entries, effectiveTimeZone, parseDate]
  );

  const currentYear = fromDate(new Date(), effectiveTimeZone).year;

  return useMemo(
    () =>
      formatNotificationGroups(parsedEntries, {
        locale,
        timeZone: effectiveTimeZone,
        now: new Date(),
      }),
    // `currentYear` refreshes the year-omission decision across a year boundary.
    [parsedEntries, locale, effectiveTimeZone, currentYear]
  );
}
