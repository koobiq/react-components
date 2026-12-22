import {
  CalendarDate,
  CalendarDateTime,
  fromDate,
  parseAbsolute,
} from '@internationalized/date';
import { describe, expect, it } from 'vitest';

import {
  seedPeriod,
  resolveDateBounds,
  serializePeriod,
  validatePeriod,
} from './pipes/dateRanges';
import type { FilterBarDateLimits } from './types';

const ZONE = 'America/New_York';

// 2026-03-08 10:30 EDT (14:30 UTC): the day DST springs forward in New York.
const NOW = fromDate(new Date('2026-03-08T14:30:00.000Z'), ZONE);

describe('dateRanges', () => {
  it('empty date starts today and tomorrow', () => {
    const draft = seedPeriod('date', null, {}, NOW);

    expect(draft.mode).toBe('date');
    expect(draft.start?.toString()).toBe('2026-03-08');
    expect(draft.end?.toString()).toBe('2026-03-09');
    expect(validatePeriod(draft, {})).toBe('valid');
  });

  it('datetime starts at day boundaries', () => {
    const draft = seedPeriod('datetime', null, {}, NOW);

    expect(draft.mode).toBe('datetime');
    expect(draft.start?.toString()).toBe('2026-03-08T00:00:00');
    expect(draft.end?.toString()).toBe('2026-03-08T23:59:59.999');
    expect(validatePeriod(draft, {})).toBe('valid');
  });

  it('builds defaults from a relative preset start against today', () => {
    const dateDraft = seedPeriod(
      'date',
      { name: 'Last 7 days', start: { days: -7 } },
      {},
      NOW
    );

    expect(dateDraft.start?.toString()).toBe('2026-03-01');
    expect(dateDraft.end?.toString()).toBe('2026-03-08');

    const datetimeDraft = seedPeriod(
      'datetime',
      { name: 'Last 2 hours', start: { hours: -2 } },
      {},
      NOW
    );

    expect(datetimeDraft.start?.toString()).toBe(
      '2026-03-08T08:30:00-04:00[America/New_York]'
    );

    expect(datetimeDraft.end?.toString()).toBe(
      '2026-03-08T10:30:00-04:00[America/New_York]'
    );
  });

  it('keeps a stored custom range that has both parseable endpoints', () => {
    const draft = seedPeriod(
      'date',
      { start: '2026-02-10', end: '2026-02-14' },
      {},
      NOW
    );

    expect(draft.start?.toString()).toBe('2026-02-10');
    expect(draft.end?.toString()).toBe('2026-02-14');
  });

  it('uses a calendar day across spring DST where midnight to midnight is 23 hours', () => {
    const midnight = parseAbsolute('2026-03-08T00:00:00-05:00', ZONE);
    const draft = seedPeriod('date', null, {}, midnight);

    // Adding a calendar day reaches local midnight on March 9 (EDT), not 24
    // elapsed hours (which would be 01:00 EDT).
    expect(draft.start?.toString()).toBe('2026-03-08');
    expect(draft.end?.toString()).toBe('2026-03-09');
    expect(validatePeriod(draft, { minInterval: { days: 1 } })).toBe('valid');

    // In absolute time the calendar day spans only 23 hours, so a 24-hour
    // minimum interval is not met.
    expect(validatePeriod(draft, { minInterval: { hours: 24 } })).toBe(
      'too-short'
    );

    // A datetime period stretched to a 24-hour minimum must land at 01:00 EDT.
    const datetimeDraft = seedPeriod(
      'datetime',
      null,
      { minInterval: { hours: 24 } },
      midnight
    );

    expect(datetimeDraft.start?.toString()).toBe('2026-03-08T00:00:00');

    expect(datetimeDraft.end?.toString()).toBe(
      '2026-03-09T01:00:00-04:00[America/New_York]'
    );

    expect(validatePeriod(datetimeDraft, { minInterval: { hours: 24 } })).toBe(
      'valid'
    );

    const serialized = serializePeriod(draft);

    expect(serialized.start).toBe('2026-03-08T00:00:00-05:00');
    expect(serialized.end).toBe('2026-03-09T00:00:00-04:00');
  });

  it('ignores a bare number and intervals under one second', () => {
    const invalidLimits = {
      minInterval: 5 as unknown as FilterBarDateLimits['minInterval'],
      maxInterval: { milliseconds: 500 },
    };

    const draft = seedPeriod('date', null, invalidLimits, NOW);

    expect(draft.start?.toString()).toBe('2026-03-08');
    expect(draft.end?.toString()).toBe('2026-03-09');
    expect(validatePeriod(draft, invalidLimits)).toBe('valid');

    const malformed = {
      minInterval: {
        days: true,
      } as unknown as FilterBarDateLimits['minInterval'],
      maxInterval: 'P1D' as unknown as FilterBarDateLimits['maxInterval'],
    };

    expect(validatePeriod(draft, malformed)).toBe('valid');

    expect(
      validatePeriod(seedPeriod('date', null, malformed, NOW), malformed)
    ).toBe('valid');
  });

  it('clamps defaults to both date and duration limits', () => {
    const limits: FilterBarDateLimits = {
      minDateTime: '2026-03-01T00:00:00',
      maxDateTime: '2026-03-08T10:00:00',
      minInterval: { days: 5 },
    };

    const draft = seedPeriod('date', null, limits, NOW);

    expect(draft.start?.toString()).toBe('2026-03-03');
    expect(draft.end?.toString()).toBe('2026-03-08');
    expect(validatePeriod(draft, limits)).toBe('valid');

    const capped = seedPeriod(
      'datetime',
      { start: { days: -20 } },
      { maxInterval: { days: 7 } },
      NOW
    );

    expect(capped.start?.toString()).toBe(
      '2026-02-16T10:30:00-05:00[America/New_York]'
    );

    expect(capped.end?.toString()).toBe(
      '2026-02-23T10:30:00-05:00[America/New_York]'
    );

    expect(validatePeriod(capped, { maxInterval: { days: 7 } })).toBe('valid');
  });

  it('day bounds include the complete last day', () => {
    const limits: FilterBarDateLimits = {
      maxDateTime: '2026-03-08T10:00:00',
    };

    const lastDay = {
      mode: 'date' as const,
      timeZone: ZONE,
      start: new CalendarDate(2026, 3, 1),
      end: new CalendarDate(2026, 3, 8),
    };

    expect(validatePeriod(lastDay, limits)).toBe('valid');

    expect(
      validatePeriod({ ...lastDay, end: new CalendarDate(2026, 3, 9) }, limits)
    ).toBe('invalid');

    // For datetime the bound stays the full instant, so 10:00 is the last
    // selectable instant and 10:01 is already out of range.
    const instantDraft = {
      mode: 'datetime' as const,
      timeZone: ZONE,
      start: new CalendarDateTime(2026, 3, 1, 0, 0),
      end: new CalendarDateTime(2026, 3, 8, 10, 0),
    };

    expect(validatePeriod(instantDraft, limits)).toBe('valid');

    expect(
      validatePeriod(
        { ...instantDraft, end: new CalendarDateTime(2026, 3, 8, 10, 1) },
        limits
      )
    ).toBe('invalid');
  });

  it('distinguishes inverted, out-of-bounds and incomplete periods', () => {
    const inverted = {
      mode: 'datetime' as const,
      timeZone: ZONE,
      start: new CalendarDateTime(2026, 3, 8, 14, 0),
      end: new CalendarDateTime(2026, 3, 8, 12, 0),
    };

    expect(validatePeriod(inverted, {})).toBe('inverted');

    const outOfBounds = {
      mode: 'date' as const,
      timeZone: ZONE,
      start: new CalendarDate(2026, 3, 1),
      end: new CalendarDate(2026, 3, 5),
    };

    expect(
      validatePeriod(outOfBounds, { minDateTime: '2026-03-03T15:00:00' })
    ).toBe('invalid');

    expect(validatePeriod({ ...outOfBounds, end: null }, {})).toBe('invalid');

    const twoDays = {
      mode: 'date' as const,
      timeZone: ZONE,
      start: new CalendarDate(2026, 3, 1),
      end: new CalendarDate(2026, 3, 3),
    };

    expect(validatePeriod(twoDays, { minInterval: { days: 3 } })).toBe(
      'too-short'
    );

    expect(validatePeriod(twoDays, { maxInterval: { days: 1 } })).toBe(
      'too-long'
    );
  });

  it('serializes datetime instants with their local offset', () => {
    const serialized = serializePeriod({
      mode: 'datetime',
      timeZone: ZONE,
      start: new CalendarDateTime(2026, 3, 8, 0, 0),
      end: new CalendarDateTime(2026, 3, 8, 17, 5),
    });

    expect(serialized).toEqual({
      start: '2026-03-08T00:00:00-05:00',
      end: '2026-03-08T17:05:00-04:00',
    });
  });

  it('keeps the stored offset of an unedited ambiguous datetime', () => {
    const draft = seedPeriod(
      'datetime',
      {
        start: '2026-11-01T01:30:00-05:00[America/New_York]',
        end: '2026-11-01T02:30:00-05:00[America/New_York]',
      },
      {},
      NOW
    );

    // 01:30 is ambiguous on the fall-back day; serializing must not
    // re-resolve it to the other occurrence.
    expect(serializePeriod(draft)).toEqual({
      start: '2026-11-01T01:30:00-05:00',
      end: '2026-11-01T02:30:00-05:00',
    });
  });

  it('converts a zoned string bound into the requested local zone day', () => {
    const bounds = resolveDateBounds(
      'date',
      { minDateTime: '2026-03-08T00:30:00+01:00[Europe/Berlin]' },
      ZONE
    );

    // 00:30 in Berlin is the evening of March 7 in New York.
    expect(bounds.min?.toString()).toBe('2026-03-07');
  });

  it('advances the date end across a sub-day minimum interval', () => {
    const noonUtc = fromDate(new Date('2026-03-08T12:00:00.000Z'), 'UTC');
    const limits: FilterBarDateLimits = { minInterval: { hours: 36 } };

    const draft = seedPeriod('date', null, limits, noonUtc);

    // March 8–10 satisfies 36 hours; truncated to whole days it would not.
    expect(draft.end?.toString()).toBe('2026-03-10');
    expect(validatePeriod(draft, limits)).toBe('valid');
  });
});
