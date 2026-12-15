import { act, createElement, type ReactNode } from 'react';

import { resetLocalTimeZone, setLocalTimeZone } from '@internationalized/date';
import { render, renderHook, screen } from '@testing-library/react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Provider } from '../Provider';

import {
  formatNotificationGroups,
  groupNotifications,
  parseNotificationDate,
} from './notificationDates';
import type {
  NotificationCenterDateParser,
  NotificationCenterEntry,
  NotificationDayGroup,
} from './types';
import { useNotificationGroups } from './useNotificationGroups';

const NOW = new Date('2025-10-08T12:00:00.000Z');

let nextId = 0;

const makeEntry = (
  date: string | Date,
  id?: string
): NotificationCenterEntry => {
  nextId += 1;

  return {
    id: id ?? `entry-${nextId}`,
    read: false,
    date,
  };
};

const toSummary = (groups: readonly NotificationDayGroup[]) =>
  groups.map((group) => ({
    id: group.id,
    title: group.title,
    rows: group.rows.map((row) => ({
      id: row.item.id,
      time: row.time,
    })),
  }));

const parseSqlDate: NotificationCenterDateParser = (raw, timeZone) => {
  const match = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(raw);

  if (!match) return null;

  const parsed = parseNotificationDate(`${match[1]}T${match[2]}`, timeZone);

  return parsed.instant === null ? null : new Date(parsed.instant);
};

afterEach(() => {
  resetLocalTimeZone();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('parseNotificationDate', () => {
  it('parses a date-only value as a calendar date at the start of the display zone day', () => {
    expect(parseNotificationDate('2025-10-01', 'America/Los_Angeles')).toEqual({
      dayKey: 'date:2025-10-01',
      instant: Date.parse('2025-10-01T07:00:00.000Z'),
      raw: '2025-10-01',
    });
  });

  it('groups date-only values consistently with zoned and UTC timestamps', () => {
    expect(
      parseNotificationDate('2025-10-01T15:00:00-07:00', 'America/Los_Angeles')
    ).toEqual({
      dayKey: 'date:2025-10-01',
      instant: Date.parse('2025-10-01T22:00:00.000Z'),
      raw: '2025-10-01T15:00:00-07:00',
    });

    expect(
      parseNotificationDate('2025-10-01T12:00:00Z', 'America/New_York')
    ).toEqual({
      dayKey: 'date:2025-10-01',
      instant: Date.parse('2025-10-01T12:00:00.000Z'),
      raw: '2025-10-01T12:00:00Z',
    });
  });

  it('interprets local datetimes in the display zone', () => {
    expect(
      parseNotificationDate('2025-10-01T15:00', 'America/New_York')
    ).toEqual({
      dayKey: 'date:2025-10-01',
      instant: Date.parse('2025-10-01T19:00:00.000Z'),
      raw: '2025-10-01T15:00',
    });
  });

  it('rejects nonexistent local times in a DST spring-forward gap', () => {
    expect(
      parseNotificationDate('2025-03-09T02:30', 'America/New_York')
    ).toEqual({
      dayKey: 'raw:2025-03-09T02:30',
      instant: null,
      raw: '2025-03-09T02:30',
    });
  });

  it('resolves repeated wall times in a DST fall-back fold to the earlier instant', () => {
    expect(
      parseNotificationDate('2025-11-02T01:30', 'America/New_York')
    ).toEqual({
      dayKey: 'date:2025-11-02',
      instant: Date.parse('2025-11-02T05:30:00.000Z'),
      raw: '2025-11-02T01:30',
    });
  });

  it.each([
    '2025-02-29',
    '2025-02-29T12:00:00Z',
    '2025-04-31',
    '2025-13-01',
    '2025-10-01T24:00',
    '2025-10-01 15:00',
    'garbage',
  ])('rejects invalid ISO input %s', (raw) => {
    expect(parseNotificationDate(raw, 'UTC')).toEqual({
      dayKey: `raw:${raw}`,
      instant: null,
      raw,
    });
  });

  it('rejects a date-only calendar value that the parser normalizes', () => {
    expect(parseNotificationDate('0000-01-01', 'UTC')).toEqual({
      dayKey: 'raw:0000-01-01',
      instant: null,
      raw: '0000-01-01',
    });
  });

  it('preserves the full calendar year for Date instances beyond 9999', () => {
    expect(
      parseNotificationDate(new Date('+010000-06-15T12:00:00.000Z'), 'UTC')
    ).toEqual({
      dayKey: 'date:10000-06-15',
      instant: Date.parse('+010000-06-15T12:00:00.000Z'),
      raw: '+010000-06-15T12:00:00.000Z',
    });

    expect(
      groupNotifications(
        [makeEntry(new Date('+010000-06-15T12:00:00.000Z'), 'future')],
        { locale: 'en-US', timeZone: 'UTC', now: NOW }
      ).map((group) => [group.id, group.title])
    ).toEqual([['date:10000-06-15', 'June 15, 10000']]);
  });

  it('preserves the maximum Date value and formats its heading at the boundary', () => {
    const maxInstant = 8640000000000000;
    const maxDate = new Date(maxInstant);
    const previousDate = new Date(maxInstant - 86400000);

    expect(parseNotificationDate(maxDate, 'UTC')).toEqual({
      dayKey: 'date:275760-09-13',
      instant: maxInstant,
      raw: '+275760-09-13T00:00:00.000Z',
    });

    expect(
      groupNotifications(
        [makeEntry(previousDate, 'previous'), makeEntry(maxDate, 'maximum')],
        { locale: 'en-US', timeZone: 'UTC', now: NOW }
      ).map((group) => [
        group.id,
        group.title,
        group.rows.map((row) => row.item.id),
      ])
    ).toEqual([
      ['date:275760-09-13', 'September 13, 275760', ['maximum']],
      ['date:275760-09-12', 'September 12, 275760', ['previous']],
    ]);
  });

  it('sorts AD dates after BC dates using the signed calendar year', () => {
    const groups = groupNotifications(
      [
        makeEntry(new Date('-000001-06-15T12:00:00.000Z'), 'bc'),
        makeEntry(new Date('0001-06-15T12:00:00.000Z'), 'ad'),
      ],
      { locale: 'en-US', timeZone: 'UTC', now: NOW }
    );

    expect(
      groups.map((group) => [group.id, group.rows.map((row) => row.item.id)])
    ).toEqual([
      ['date:0001-06-15', ['ad']],
      ['date:-000001-06-15', ['bc']],
    ]);
  });

  it('accepts Date instances in the display zone and rejects Invalid Date', () => {
    expect(
      parseNotificationDate(new Date('2025-10-01T23:30:00.000Z'), 'Asia/Tokyo')
    ).toEqual({
      dayKey: 'date:2025-10-02',
      instant: Date.parse('2025-10-01T23:30:00.000Z'),
      raw: '2025-10-01T23:30:00.000Z',
    });

    expect(parseNotificationDate(new Date(NaN), 'UTC')).toEqual({
      dayKey: 'raw:Invalid Date',
      instant: null,
      raw: 'Invalid Date',
    });
  });

  it('uses a custom parser with an explicit time zone instead of the default parser', () => {
    expect(
      parseNotificationDate(
        '2025-10-01 15:00:00',
        'America/New_York',
        parseSqlDate
      )
    ).toEqual({
      dayKey: 'date:2025-10-01',
      instant: Date.parse('2025-10-01T19:00:00.000Z'),
      raw: '2025-10-01 15:00:00',
    });

    expect(
      parseNotificationDate('not-sql', 'America/New_York', parseSqlDate)
    ).toEqual({
      dayKey: 'raw:not-sql',
      instant: null,
      raw: 'not-sql',
    });

    expect(parseNotificationDate('2025-10-01', 'UTC', () => null)).toEqual({
      dayKey: 'raw:2025-10-01',
      instant: null,
      raw: '2025-10-01',
    });
  });
});

describe('groupNotifications', () => {
  it('groups two scrambled days and sorts ties stably', () => {
    const entries = [
      makeEntry('2025-10-02T15:00:00Z', 'oct2-15-first'),
      makeEntry('2025-10-01T12:00:00Z', 'oct1-12'),
      makeEntry('garbage', 'invalid'),
      makeEntry('2025-10-02T12:00:00Z', 'oct2-12'),
      makeEntry('2025-10-02T15:00:00Z', 'oct2-15-second'),
      makeEntry('2025-10-01T15:00:00Z', 'oct1-15'),
    ];

    expect(
      toSummary(
        groupNotifications(entries, {
          locale: 'en-US',
          timeZone: 'UTC',
          now: NOW,
        })
      )
    ).toEqual([
      {
        id: 'date:2025-10-02',
        title: 'October 2',
        rows: [
          { id: 'oct2-15-first', time: '15:00' },
          { id: 'oct2-15-second', time: '15:00' },
          { id: 'oct2-12', time: '12:00' },
        ],
      },
      {
        id: 'date:2025-10-01',
        title: 'October 1',
        rows: [
          { id: 'oct1-15', time: '15:00' },
          { id: 'oct1-12', time: '12:00' },
        ],
      },
      {
        id: 'raw:garbage',
        title: 'garbage',
        rows: [{ id: 'invalid', time: '' }],
      },
    ]);
  });

  it('keeps same-weekday dates seven days apart in separate groups', () => {
    const groups = groupNotifications(
      [
        makeEntry('2025-10-01T12:00:00Z', 'oct1'),
        makeEntry('2025-10-08T12:00:00Z', 'oct8'),
      ],
      { locale: 'en-US', timeZone: 'UTC', now: NOW }
    );

    expect(groups.map((group) => [group.id, group.title])).toEqual([
      ['date:2025-10-08', 'October 8'],
      ['date:2025-10-01', 'October 1'],
    ]);
  });

  it('omits or includes the year based on the current year in the display zone', () => {
    expect(
      groupNotifications([makeEntry('2025-01-01T02:00:00Z')], {
        locale: 'en-US',
        timeZone: 'America/New_York',
        now: NOW,
      })[0]?.title
    ).toBe('December 31, 2024');

    expect(
      groupNotifications([makeEntry('2024-12-31T23:30:00Z')], {
        locale: 'en-US',
        timeZone: 'Asia/Tokyo',
        now: NOW,
      })[0]?.title
    ).toBe('January 1');
  });

  it('groups date-only values and zoned timestamps on the same local day', () => {
    const groups = groupNotifications(
      [
        makeEntry('2025-10-01', 'date-only'),
        makeEntry('2025-10-01T12:00:00-07:00', 'zoned'),
      ],
      { locale: 'en-US', timeZone: 'America/Los_Angeles', now: NOW }
    );

    expect(groups).toHaveLength(1);
    expect(groups[0]?.id).toBe('date:2025-10-01');

    expect(groups[0]?.rows.map((row) => [row.item.id, row.time])).toEqual([
      ['zoned', '12:00'],
      ['date-only', '00:00'],
    ]);
  });

  it('rejects bracketed zone strings by default and groups offset timestamps on the UTC day', () => {
    const bracketed = '2025-10-01T23:30:00[America/New_York]';

    expect(parseNotificationDate(bracketed, 'UTC')).toEqual({
      dayKey: `raw:${bracketed}`,
      instant: null,
      raw: bracketed,
    });

    expect(
      toSummary(
        groupNotifications(
          [
            makeEntry('2025-10-01T12:00:00Z', 'oct1-utc'),
            makeEntry(bracketed, 'bracketed'),
            makeEntry('2025-10-01T23:30:00-04:00', 'offset-ny'),
          ],
          { locale: 'en-US', timeZone: 'UTC', now: NOW }
        )
      )
    ).toEqual([
      {
        id: 'date:2025-10-02',
        title: 'October 2',
        rows: [{ id: 'offset-ny', time: '03:30' }],
      },
      {
        id: 'date:2025-10-01',
        title: 'October 1',
        rows: [{ id: 'oct1-utc', time: '12:00' }],
      },
      {
        id: `raw:${bracketed}`,
        title: bracketed,
        rows: [{ id: 'bracketed', time: '' }],
      },
    ]);
  });

  it('keeps original calendar days and headings for a date skipped by the display zone', () => {
    expect(
      toSummary(
        groupNotifications(
          [makeEntry('2011-12-30', 'dec30'), makeEntry('2011-12-31', 'dec31')],
          {
            locale: 'en-US',
            timeZone: 'Pacific/Apia',
            now: new Date('2012-01-02T12:00:00.000Z'),
          }
        )
      )
    ).toEqual([
      {
        id: 'date:2011-12-31',
        title: 'December 31, 2011',
        rows: [{ id: 'dec31', time: '00:00' }],
      },
      {
        id: 'date:2011-12-30',
        title: 'December 30, 2011',
        rows: [{ id: 'dec30', time: '00:00' }],
      },
    ]);
  });

  it('formats midnight as 00:00 rather than 24:00', () => {
    for (const locale of ['en-US', 'ru-RU']) {
      const groups = groupNotifications([makeEntry('2025-10-01T00:00:00Z')], {
        locale,
        timeZone: 'UTC',
        now: NOW,
      });

      expect(groups[0]?.rows[0]?.time).toBe('00:00');
    }
  });

  it('changes headings between ru and en with unchanged group IDs', () => {
    const entries = [
      makeEntry('2025-10-01T12:00:00Z'),
      makeEntry('2025-10-02T12:00:00Z'),
    ];

    const ru = groupNotifications(entries, {
      locale: 'ru-RU',
      timeZone: 'UTC',
      now: NOW,
    });

    const en = groupNotifications(entries, {
      locale: 'en-US',
      timeZone: 'UTC',
      now: NOW,
    });

    expect(ru.map((group) => group.id)).toEqual(en.map((group) => group.id));
    expect(ru[0]?.title).toContain('октября');
    expect(en[0]?.title).toBe('October 2');
    expect(ru[0]?.title).not.toBe(en[0]?.title);
    expect(ru[0]?.rows[0]?.time).toBe(en[0]?.rows[0]?.time);
  });

  it('groups invalid values by raw value after valid dates without formatting a date', () => {
    const groups = groupNotifications(
      [
        makeEntry('2025-02-29', 'bad-gregorian'),
        makeEntry('2025-10-01T12:00:00Z', 'valid'),
        makeEntry(new Date(NaN), 'bad-date'),
      ],
      { locale: 'en-US', timeZone: 'UTC', now: NOW }
    );

    expect(groups.map((group) => [group.id, group.title])).toEqual([
      ['date:2025-10-01', 'October 1'],
      ['raw:2025-02-29', '2025-02-29'],
      ['raw:Invalid Date', 'Invalid Date'],
    ]);

    expect(groups[1]?.rows[0]?.time).toBe('');
    expect(groups[2]?.rows[0]?.time).toBe('');
  });

  it('does not mutate frozen input entries', () => {
    const entry = Object.freeze(makeEntry('2025-10-01T12:00:00Z'));
    const entries = Object.freeze([entry]);

    groupNotifications(entries, {
      locale: 'en-US',
      timeZone: 'UTC',
      now: NOW,
    });

    expect(entries[0]).toBe(entry);
  });

  it('reuses the same parsed values when formatting locale-specific groups', () => {
    const entries = [makeEntry('2025-10-01T12:00:00Z')];

    const parsedEntries = entries.map((entry) => ({
      entry,
      parsed: parseNotificationDate(entry.date, 'UTC'),
    }));

    expect(
      formatNotificationGroups(parsedEntries, {
        locale: 'ru-RU',
        timeZone: 'UTC',
        now: NOW,
      })
    ).toEqual(
      groupNotifications(entries, {
        locale: 'ru-RU',
        timeZone: 'UTC',
        now: NOW,
      })
    );
  });
});

describe('useNotificationGroups', () => {
  const wrapperFor = (locale: string) =>
    function Wrapper({ children }: { children: ReactNode }) {
      return createElement(Provider, { locale }, children);
    };

  it('recomputes zone-dependent parsing when timeZone changes', () => {
    const parseDate = vi.fn(parseSqlDate);
    const entries = [makeEntry('2025-10-01 12:00:00', 'sql')];

    const { result, rerender } = renderHook(
      ({ timeZone }) => useNotificationGroups(entries, { timeZone, parseDate }),
      {
        wrapper: wrapperFor('ru-RU'),
        initialProps: { timeZone: 'UTC' },
      }
    );

    expect(result.current[0]?.title).toContain('октября');
    expect(result.current[0]?.rows[0]?.time).toBe('12:00');
    expect(parseDate).toHaveBeenCalledTimes(1);
    expect(parseDate).toHaveBeenCalledWith('2025-10-01 12:00:00', 'UTC');

    rerender({ timeZone: 'UTC' });
    expect(parseDate).toHaveBeenCalledTimes(1);

    rerender({ timeZone: 'America/New_York' });
    expect(parseDate).toHaveBeenCalledTimes(2);

    expect(parseDate).toHaveBeenLastCalledWith(
      '2025-10-01 12:00:00',
      'America/New_York'
    );

    expect(result.current[0]?.id).toBe('date:2025-10-01');
  });

  it('updates headings when Provider locale changes without calling parseDate again', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(NOW);
    const parseDate = vi.fn(parseSqlDate);
    const entries = [makeEntry('2025-10-01 12:00:00', 'sql')];

    function HookHost() {
      const groups = useNotificationGroups(entries, {
        timeZone: 'UTC',
        parseDate,
      });

      return createElement(
        'div',
        { 'data-testid': 'heading' },
        groups[0]?.title
      );
    }

    const view = (locale: string) =>
      createElement(Provider, { locale }, createElement(HookHost));

    const { rerender } = render(view('ru-RU'));

    expect(screen.getByTestId('heading').textContent).toContain('октября');
    expect(parseDate).toHaveBeenCalledTimes(1);

    rerender(view('en-US'));

    expect(screen.getByTestId('heading').textContent).toBe('October 1');
    expect(parseDate).toHaveBeenCalledTimes(1);
  });

  it('refreshes the current-year heading decision after a year boundary on rerender', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-31T12:00:00.000Z'));

    const entries = [makeEntry('2026-12-31T10:00:00.000Z', 'new-year')];

    function HookHost() {
      const groups = useNotificationGroups(entries, { timeZone: 'UTC' });

      return createElement(
        'div',
        { 'data-testid': 'heading' },
        groups[0]?.title
      );
    }

    const view = () =>
      createElement(Provider, { locale: 'en-US' }, createElement(HookHost));

    const { rerender } = render(view());

    expect(screen.getByTestId('heading').textContent).toBe('December 31');

    vi.setSystemTime(new Date('2027-01-01T12:00:00.000Z'));
    rerender(view());

    expect(screen.getByTestId('heading').textContent).toBe('December 31, 2026');
  });

  it('uses UTC on the server and resolves the browser zone after hydration when timeZone is omitted', async () => {
    setLocalTimeZone('America/Los_Angeles');
    const entries = [makeEntry('2025-10-01T12:00:00Z', 'utc-noon')];

    function Probe({ timeZone }: { timeZone?: string }) {
      const groups = useNotificationGroups(entries, { timeZone });

      return createElement(
        'span',
        null,
        groups.map((group) => `${group.id}:${group.rows[0]?.time}`).join(',')
      );
    }

    const serverHtml = renderToString(
      createElement(Provider, null, createElement(Probe, null))
    );

    expect(serverHtml).toContain('date:2025-10-01:12:00');

    const container = document.createElement('div');
    container.innerHTML = serverHtml;
    document.body.append(container);
    let root: Root | undefined;

    await act(async () => {
      root = hydrateRoot(
        container,
        createElement(Provider, null, createElement(Probe, null))
      );
    });

    expect(container.textContent).toBe('date:2025-10-01:05:00');

    await act(async () => {
      root?.unmount();
    });

    container.remove();

    const explicitHtml = renderToString(
      createElement(
        Provider,
        null,
        createElement(Probe, { timeZone: 'America/New_York' })
      )
    );

    expect(explicitHtml).toContain('date:2025-10-01:08:00');
  });
});
