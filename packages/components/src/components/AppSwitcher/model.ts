import type {
  AppSwitcherApp,
  AppSwitcherGroupBy,
  AppSwitcherId,
  AppSwitcherSite,
} from './types';

const MIN_NUMBER_OF_APPS_TO_ENABLE_GROUPING = 3;
const MIN_NUMBER_OF_APPS_TO_ENABLE_SEARCH = 7;

const defaultGroupBy: AppSwitcherGroupBy = (app, groups, untyped) => {
  if (!app.type) {
    untyped.push(app);

    return;
  }

  const appType = String(app.type);
  const group = groups[appType];

  if (group) {
    (group.aliases as AppSwitcherApp[]).push(app);
  } else {
    groups[appType] = {
      id: appType,
      name: appType,
      icon: app.icon,
      iconSrc: app.iconSrc,
      aliases: [app],
    };
  }
};

/**
 * Runs `groupBy` over `apps` and returns the rendered order: synthetic groups
 * with more than `minAppsForGrouping` applications first (integer keys in
 * ascending order, then other keys by first occurrence), followed by untyped
 * apps and flattened small groups in input order.
 */
export const makeGroupsForApps = (
  apps: readonly AppSwitcherApp[],
  minAppsForGrouping: number = MIN_NUMBER_OF_APPS_TO_ENABLE_GROUPING,
  groupBy: AppSwitcherGroupBy = defaultGroupBy
): AppSwitcherApp[] => {
  const groups = Object.create(null) as Record<string, AppSwitcherApp>;
  const untyped: AppSwitcherApp[] = [];
  const groupedApps: AppSwitcherApp[] = [];

  apps.forEach((app) => groupBy(app, groups, untyped));

  Object.values(groups).forEach((group) => {
    const { aliases } = group;

    if (!aliases?.length) {
      untyped.push(aliases ? { ...group, aliases: undefined } : group);
    } else if (aliases.length > minAppsForGrouping) {
      groupedApps.push(group);
    } else {
      untyped.push(...aliases);
    }
  });

  return [...groupedApps, ...untyped];
};

/** Groups each site's applications once, keyed by the original site ID. */
export const prepareAppSwitcherSites = (
  sites: readonly AppSwitcherSite[],
  groupBy?: AppSwitcherGroupBy
): ReadonlyMap<AppSwitcherId, readonly AppSwitcherApp[]> =>
  new Map(
    sites.map((site) => [
      site.id,
      makeGroupsForApps(
        site.apps,
        MIN_NUMBER_OF_APPS_TO_ENABLE_GROUPING,
        groupBy
      ),
    ])
  );

/** Resolves the applications of the current site from the grouped view or raw fallback. */
export const getCurrentApps = (
  sites: readonly AppSwitcherSite[],
  grouped: ReadonlyMap<AppSwitcherId, readonly AppSwitcherApp[]>,
  selectedSite?: AppSwitcherSite | null
): readonly AppSwitcherApp[] => {
  if (sites.length > 1) {
    if (!selectedSite) return [];

    return grouped.get(selectedSite.id) ?? selectedSite.apps;
  }

  const firstSite = sites[0];

  return firstSite ? (grouped.get(firstSite.id) ?? []) : [];
};

const appContainsTarget = (
  app: AppSwitcherApp,
  target: AppSwitcherApp
): boolean =>
  app === target ||
  Boolean(app.aliases?.some((alias) => appContainsTarget(alias, target)));

const appContainsId = (app: AppSwitcherApp, id: AppSwitcherId): boolean =>
  app.id === id ||
  Boolean(app.aliases?.some((alias) => appContainsId(alias, id)));

/** Finds the site whose apps contain `selectedApp` by object identity. */
export const findExactAppOwnerSiteId = (
  sites: readonly AppSwitcherSite[],
  selectedSite: AppSwitcherSite | null | undefined,
  selectedApp: AppSwitcherApp
): AppSwitcherId | undefined => {
  const currentSite = selectedSite
    ? sites.find((site) => site.id === selectedSite.id)
    : undefined;

  if (currentSite?.apps.some((app) => appContainsTarget(app, selectedApp))) {
    return currentSite.id;
  }

  for (const site of sites) {
    if (site.apps.some((app) => appContainsTarget(app, selectedApp))) {
      return site.id;
    }
  }

  return undefined;
};

/**
 * Resolves the owner site of an app object that was refreshed since selection.
 * Uses a remembered owner when available and refuses ambiguous ID matches.
 */
export const findKnownAppOwnerSiteId = (
  sites: readonly AppSwitcherSite[],
  selectedApp: AppSwitcherApp,
  knownOwnerSiteId: AppSwitcherId | undefined
): AppSwitcherId | undefined => {
  if (knownOwnerSiteId !== undefined) {
    const ownerSite = sites.find((site) => site.id === knownOwnerSiteId);

    return ownerSite?.apps.some((app) => appContainsId(app, selectedApp.id))
      ? ownerSite.id
      : undefined;
  }

  const matchingSites = sites.filter((site) =>
    site.apps.some((app) => appContainsId(app, selectedApp.id))
  );

  return matchingSites.length === 1 ? matchingSites[0]?.id : undefined;
};

/** Whether the total number of original applications exceeds the search threshold. */
export const hasAppSwitcherSearch = (
  sites: readonly AppSwitcherSite[]
): boolean =>
  sites.reduce((count, site) => count + site.apps.length, 0) >
  MIN_NUMBER_OF_APPS_TO_ENABLE_SEARCH;

type MatchRange = {
  start: number;
  end: number;
};

/**
 * Finds non-overlapping case-insensitive occurrences of `query` in `text` and
 * maps them back to original UTF-16 boundaries, even when lowercasing a
 * character changes its code-unit length. Diacritics are not folded.
 */
const findMatches = (text: string, query: string): MatchRange[] => {
  const needle = query.toLowerCase();

  if (!text || !needle) return [];

  const lower = text.toLowerCase();
  let startBoundaries: number[] | undefined;
  let endBoundaries: number[] | undefined;

  if (lower.length !== text.length) {
    startBoundaries = [];
    endBoundaries = [0];

    let originalIndex = 0;
    let foldedIndex = 0;

    for (const char of text) {
      const start = originalIndex;

      originalIndex += char.length;

      const foldedLength = char.toLowerCase().length;

      for (let i = 0; i < foldedLength; i += 1) {
        startBoundaries[foldedIndex + i] = start;
        endBoundaries[foldedIndex + i + 1] = originalIndex;
      }

      foldedIndex += foldedLength;
    }
  }

  const ranges: MatchRange[] = [];
  let from = 0;

  while (from <= lower.length - needle.length) {
    const index = lower.indexOf(needle, from);

    if (index === -1) break;

    const end = index + needle.length;
    const start = startBoundaries?.[index] ?? index;
    const originalEnd = endBoundaries?.[end] ?? end;

    if (start < originalEnd) {
      const previous = ranges[ranges.length - 1];

      if (previous && start < previous.end) {
        previous.end = Math.max(previous.end, originalEnd);
      } else {
        ranges.push({ start, end: originalEnd });
      }
    }

    from = end;
  }

  return ranges;
};

const matchesQuery = (text: string, query: string): boolean =>
  findMatches(text, query).length > 0;

/** Splits `text` into alternating plain and matched chunks for `<mark>` rendering. */
export const splitAppSwitcherMatch = (
  text: string,
  query: string
): Array<{ text: string; isMatch: boolean }> => {
  if (!text) return [];

  const ranges = findMatches(text, query);

  if (!ranges.length) return [{ text, isMatch: false }];

  const parts: Array<{ text: string; isMatch: boolean }> = [];
  let cursor = 0;

  ranges.forEach(({ start, end }) => {
    if (start > cursor) {
      parts.push({ text: text.slice(cursor, start), isMatch: false });
    }

    parts.push({ text: text.slice(start, end), isMatch: true });
    cursor = end;
  });

  if (cursor < text.length) {
    parts.push({ text: text.slice(cursor), isMatch: false });
  }

  return parts;
};

const matchesApp = (app: AppSwitcherApp, query: string): boolean =>
  matchesQuery(app.name, query) ||
  (app.caption !== undefined && matchesQuery(app.caption, query));

const flattenLeafApps = (apps: readonly AppSwitcherApp[]): AppSwitcherApp[] =>
  apps.flatMap((app) =>
    app.aliases?.length ? flattenLeafApps(app.aliases) : [app]
  );

const filterApps = (
  apps: readonly AppSwitcherApp[],
  query: string
): AppSwitcherApp[] =>
  apps.flatMap((app) => {
    if (!app.aliases?.length) {
      return matchesApp(app, query) ? [app] : [];
    }

    if (matchesApp(app, query)) {
      return flattenLeafApps(app.aliases);
    }

    return filterApps(app.aliases, query);
  });

/** Filters original sites by a case-insensitive substring match on app name or caption, including apps nested in custom groups. */
export const filterAppSwitcherSites = (
  sites: readonly AppSwitcherSite[],
  query: string
): AppSwitcherSite[] => {
  if (!query) return [...sites];

  return sites
    .map((site) => ({
      ...site,
      apps: filterApps(site.apps, query),
    }))
    .filter((site) => site.apps.length > 0);
};
