import { describe, expect, it } from 'vitest';

import {
  filterAppSwitcherSites,
  getCurrentApps,
  hasAppSwitcherSearch,
  makeGroupsForApps,
  prepareAppSwitcherSites,
  splitAppSwitcherMatch,
} from './model';
import type {
  AppSwitcherApp,
  AppSwitcherGroupBy,
  AppSwitcherSite,
} from './types';

const makeApps = (count: number, prefix = 'App'): AppSwitcherApp[] =>
  Array.from({ length: count }, (_, id) => ({ id, name: `${prefix} ${id}` }));

describe('makeGroupsForApps', () => {
  it('groups only above the threshold and normalizes type keys', () => {
    const apps = [1, '1', 1, '1'].map((type, id) => ({
      id,
      name: `App ${id}`,
      type,
    }));

    const firstThree = apps.slice(0, 3);

    expect(makeGroupsForApps(firstThree, 3)).toEqual(firstThree);

    expect(makeGroupsForApps(apps, 3)).toMatchObject([
      { name: '1', aliases: apps },
    ]);
  });

  it('orders integer-key groups, string-key groups, untyped apps and small groups', () => {
    const apps: AppSwitcherApp[] = [
      ...makeApps(4, 'Two').map((app) => ({ ...app, type: 2 })),
      ...makeApps(4, 'One').map((app) => ({ ...app, type: 1 })),
      ...makeApps(4, 'Zed').map((app) => ({ ...app, type: 'Z' })),
      { id: 'small-a', name: 'Small A', type: 'small' },
      { id: 'small-b', name: 'Small B', type: 'small' },
      { id: 'untyped', name: 'Untyped' },
    ];

    expect(makeGroupsForApps(apps, 3).map((row) => row.name)).toEqual([
      '1',
      '2',
      'Z',
      'Untyped',
      'Small A',
      'Small B',
    ]);
  });

  it('inherits the first app icon on the synthetic header', () => {
    const apps: AppSwitcherApp[] = [
      { id: 1, name: 'First', type: 'mail', icon: '<svg />', iconSrc: 'a.svg' },
      {
        id: 2,
        name: 'Second',
        type: 'mail',
        icon: '<svg />',
        iconSrc: 'b.svg',
      },
    ];

    expect(makeGroupsForApps(apps, 1)).toEqual([
      {
        id: 'mail',
        name: 'mail',
        icon: '<svg />',
        iconSrc: 'a.svg',
        aliases: apps,
      },
    ]);
  });

  it('treats falsy types as untyped', () => {
    const apps: AppSwitcherApp[] = [
      ...makeApps(4, 'Zero').map((app) => ({ ...app, type: 0 })),
      ...makeApps(2, 'Empty').map((app) => ({ ...app, type: '' })),
    ];

    expect(makeGroupsForApps(apps, 3)).toEqual(apps);
  });

  it('calls a custom groupBy once per app with fresh collections', () => {
    const seen: Array<[number, number]> = [];

    const groupBy: AppSwitcherGroupBy = (app, groups, untyped) => {
      seen.push([Object.keys(groups).length, untyped.length]);

      if (app.type) {
        const key = String(app.type);
        const group = (groups[key] ??= { id: key, name: key, aliases: [] });

        group.aliases = [...(group.aliases ?? []), app];
      } else {
        untyped.push(app);
      }
    };

    const apps = makeApps(5);

    makeGroupsForApps(apps, 1, groupBy);
    makeGroupsForApps(apps, 1, groupBy);

    expect(seen).toHaveLength(10);

    expect(seen.slice(0, 5)).toEqual([
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
    ]);

    expect(seen.slice(5)).toEqual(seen.slice(0, 5));
  });

  it('flattens custom groups with missing or empty aliases into plain rows', () => {
    const plain: AppSwitcherApp = { id: 'plain', name: 'Plain' };
    const empty: AppSwitcherApp = { id: 'empty', name: 'Empty', aliases: [] };

    const big: AppSwitcherApp = {
      id: 'big',
      name: 'Big',
      aliases: makeApps(4, 'Nested'),
    };

    const groupBy: AppSwitcherGroupBy = (app, groups) => {
      const source =
        app.name === 'Row 0' ? plain : app.name === 'Row 1' ? empty : big;

      groups[app.name] = source;
    };

    expect(makeGroupsForApps(makeApps(3, 'Row'), 2, groupBy)).toEqual([
      { id: 'big', name: 'Big', aliases: big.aliases },
      plain,
      { id: 'empty', name: 'Empty', aliases: undefined },
    ]);
  });

  it('leaves deeply frozen inputs unchanged', () => {
    const apps: readonly AppSwitcherApp[] = Object.freeze([
      Object.freeze({
        id: 1,
        name: 'Frozen',
        type: 'a',
        aliases: Object.freeze([{ id: 2, name: 'Nested' }]),
      }),
      Object.freeze({ id: 3, name: 'Second', type: 'a' }),
    ]);

    const sites: readonly AppSwitcherSite[] = Object.freeze([
      Object.freeze({ id: 's', name: 'Site', apps }),
    ]);

    expect(() => makeGroupsForApps(apps, 1)).not.toThrow();
    expect(() => prepareAppSwitcherSites(sites)).not.toThrow();
    expect(() => filterAppSwitcherSites(sites, 'froz')).not.toThrow();
    expect(apps[0].aliases).toHaveLength(1);
  });
});

describe('getCurrentApps', () => {
  const siteA: AppSwitcherSite = { id: 1, name: 'A', apps: makeApps(4, 'A') };
  const siteB: AppSwitcherSite = { id: '2', name: 'B', apps: makeApps(2, 'B') };
  const sites = [siteA, siteB];
  const grouped = prepareAppSwitcherSites(sites);

  it('returns empty array when there are no sites', () => {
    expect(getCurrentApps([], new Map())).toEqual([]);
  });

  it('returns the first site grouped apps even with a wrong selection', () => {
    expect(getCurrentApps([siteA], grouped, siteB)).toBe(grouped.get(1));
    expect(getCurrentApps([siteA], grouped, null)).toBe(grouped.get(1));
  });

  it('resolves multi-site selection by strict ID for equal copies', () => {
    expect(getCurrentApps(sites, grouped, { ...siteB })).toBe(grouped.get('2'));
    expect(getCurrentApps(sites, grouped, { ...siteA })).toBe(grouped.get(1));
  });

  it('does not coerce numeric and string IDs', () => {
    const stale: AppSwitcherSite = {
      id: '1',
      name: 'String copy',
      apps: siteA.apps,
    };

    expect(getCurrentApps(sites, grouped, stale)).toBe(stale.apps);
  });

  it('uses raw apps for an unknown site ID and empty array for null selection', () => {
    const unknown: AppSwitcherSite = {
      id: 99,
      name: 'Unknown',
      apps: makeApps(4, 'Raw'),
    };

    expect(getCurrentApps(sites, grouped, unknown)).toBe(unknown.apps);
    expect(getCurrentApps(sites, grouped, null)).toEqual([]);
    expect(getCurrentApps(sites, grouped, undefined)).toEqual([]);
  });
});

describe('hasAppSwitcherSearch', () => {
  it('enables search only above seven original apps', () => {
    const seven: AppSwitcherSite[] = [
      { id: 1, name: 'A', apps: makeApps(5) },
      { id: 2, name: 'B', apps: makeApps(2) },
    ];

    const eight: AppSwitcherSite[] = [{ id: 1, name: 'A', apps: makeApps(8) }];

    expect(hasAppSwitcherSearch(seven)).toBe(false);
    expect(hasAppSwitcherSearch(eight)).toBe(true);
  });
});

describe('search and highlighting', () => {
  const sites: AppSwitcherSite[] = [
    {
      id: 1,
      name: 'Site 1',
      apps: [
        { id: 1, name: 'App 1' },
        { id: 2, name: 'App 2', caption: 'Sentinel' },
        { id: 3, name: 'Café' },
        ...makeApps(4, 'Grouped').map((app) => ({ ...app, type: 'ZZZ' })),
      ],
    },
    {
      id: 2,
      name: 'Site 2',
      apps: [{ id: 7, name: 'App 1 Remote', type: 'T' }],
    },
    {
      id: 3,
      name: 'Site 3',
      apps: [{ id: 8, name: 'Other' }],
    },
  ];

  it('matches case-insensitive substrings of names and captions', () => {
    expect(
      filterAppSwitcherSites(sites, 'PP 1').map((site) => [
        site.id,
        site.apps.map((app) => app.name),
      ])
    ).toEqual([
      [1, ['App 1']],
      [2, ['App 1 Remote']],
    ]);

    expect(
      filterAppSwitcherSites(sites, 'sentinel').map((site) => site.id)
    ).toEqual([1]);

    expect(filterAppSwitcherSites(sites, 'cafe')).toEqual([]);
    expect(filterAppSwitcherSites(sites, '')).toEqual(sites);
  });

  it('does not search generated group names and returns ungrouped apps', () => {
    expect(filterAppSwitcherSites(sites, 'ZZZ')).toEqual([]);
    expect(filterAppSwitcherSites(sites, 'grouped')).toHaveLength(1);
    expect(filterAppSwitcherSites(sites, 'grouped')[0]?.apps).toHaveLength(4);
  });

  it('searches nested apps inside custom groups and returns matching leaves', () => {
    const groupedSites: AppSwitcherSite[] = [
      {
        id: 'custom',
        name: 'Custom',
        apps: [
          {
            id: 'workspace',
            name: 'Workspace',
            caption: 'Tools',
            aliases: [
              { id: 'alpha', name: 'Alpha' },
              {
                id: 'nested',
                name: 'Nested group',
                aliases: [{ id: 'beta', name: 'Beta', caption: 'Sentinel' }],
              },
            ],
          },
        ],
      },
    ];

    expect(
      filterAppSwitcherSites(groupedSites, 'alpha')[0]?.apps.map(
        (app) => app.id
      )
    ).toEqual(['alpha']);

    expect(
      filterAppSwitcherSites(groupedSites, 'sentinel')[0]?.apps.map(
        (app) => app.id
      )
    ).toEqual(['beta']);

    expect(
      filterAppSwitcherSites(groupedSites, 'workspace')[0]?.apps.map(
        (app) => app.id
      )
    ).toEqual(['alpha', 'beta']);

    expect(
      filterAppSwitcherSites(groupedSites, 'tools')[0]?.apps.map(
        (app) => app.id
      )
    ).toEqual(['alpha', 'beta']);

    expect(
      filterAppSwitcherSites(groupedSites, 'nested')[0]?.apps.map(
        (app) => app.id
      )
    ).toEqual(['beta']);

    expect(filterAppSwitcherSites(groupedSites, 'missing')).toEqual([]);
  });

  it('preserves site and app order and drops empty sites', () => {
    const result = filterAppSwitcherSites(sites, 'app');

    expect(result.map((site) => site.id)).toEqual([1, 2]);
    expect(result[0]?.apps.map((app) => app.id)).toEqual([1, 2]);
  });

  it('splits original text at case-insensitive match boundaries', () => {
    expect(splitAppSwitcherMatch('App 1', 'pp 1')).toEqual([
      { text: 'A', isMatch: false },
      { text: 'pp 1', isMatch: true },
    ]);

    expect(splitAppSwitcherMatch('Café', 'cafe')).toEqual([
      { text: 'Café', isMatch: false },
    ]);

    expect(splitAppSwitcherMatch('Café deployment', 'CAFÉ')).toEqual([
      { text: 'Café', isMatch: true },
      { text: ' deployment', isMatch: false },
    ]);
  });

  it('treats regular expression characters as literals', () => {
    expect(splitAppSwitcherMatch('a.b', '.')).toEqual([
      { text: 'a', isMatch: false },
      { text: '.', isMatch: true },
      { text: 'b', isMatch: false },
    ]);

    expect(splitAppSwitcherMatch('abc', '.')).toEqual([
      { text: 'abc', isMatch: false },
    ]);
  });

  it('handles empty queries and repeated matches without empty marks', () => {
    expect(splitAppSwitcherMatch('App 1', '')).toEqual([
      { text: 'App 1', isMatch: false },
    ]);

    expect(splitAppSwitcherMatch('', 'a')).toEqual([]);

    expect(splitAppSwitcherMatch('aaa', 'a')).toEqual([
      { text: 'a', isMatch: true },
      { text: 'a', isMatch: true },
      { text: 'a', isMatch: true },
    ]);
  });

  it('keeps original boundaries when Unicode case folding changes length', () => {
    expect(splitAppSwitcherMatch('aİb', 'İ')).toEqual([
      { text: 'a', isMatch: false },
      { text: 'İ', isMatch: true },
      { text: 'b', isMatch: false },
    ]);

    expect(splitAppSwitcherMatch('İstanbul', 'i')).toEqual([
      { text: 'İ', isMatch: true },
      { text: 'stanbul', isMatch: false },
    ]);

    expect(splitAppSwitcherMatch('İ', '̇')).toEqual([
      { text: 'İ', isMatch: true },
    ]);

    expect(splitAppSwitcherMatch('İb', '̇b')).toEqual([
      { text: 'İb', isMatch: true },
    ]);

    expect(splitAppSwitcherMatch('İİİ', '̇i')).toEqual([
      { text: 'İİİ', isMatch: true },
    ]);
  });
});
