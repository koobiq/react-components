'use client';

import type {
  FocusEvent,
  KeyboardEventHandler,
  MouseEvent,
  MutableRefObject,
  PointerEvent,
  ReactNode,
  RefObject,
} from 'react';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';

import {
  clsx,
  useIsomorphicEffect,
  useLocale,
  useLocalizedStringFormatter,
} from '@koobiq/react-core';

import { Badge } from '../Badge';
import { Divider } from '../Divider';
import { SearchInput } from '../SearchInput';

import s from './AppSwitcherContent.module.css';
import { AppSwitcherRow } from './AppSwitcherRow';
import intlMessages from './intl.json';
import {
  filterAppSwitcherSites,
  getCurrentApps,
  hasAppSwitcherSearch,
} from './model';
import type {
  AppSwitcherApp,
  AppSwitcherId,
  AppSwitcherSite,
  AppSwitcherStrings,
} from './types';
import { getVisibleRows, useAppSwitcherMenu } from './useAppSwitcherMenu';

const classes = s as Record<string, string | undefined>;

/** Applies a CSS-module class whether the bundler exports the dashed or camelCase key. */
const cn = (...names: string[]): string =>
  clsx(
    ...names.flatMap((name) => {
      const camel = name.replace(/-([a-z])/g, (_, char: string) =>
        char.toUpperCase()
      );

      return [classes[name], classes[camel]];
    })
  );

type FlyoutActivation = 'hover' | 'press' | 'keyboard';

/** React keys must keep numeric and string IDs distinct (`1` vs `'1'`). */
const idKey = (id: AppSwitcherId): string => JSON.stringify([typeof id, id]);

const groupRowKey = (siteId: AppSwitcherId, path: readonly string[]): string =>
  `group:${idKey(siteId)}:${path.join(':')}`;

const appContainsTarget = (
  app: AppSwitcherApp,
  target: AppSwitcherApp
): boolean =>
  app === target ||
  Boolean(app.aliases?.some((alias) => appContainsTarget(alias, target)));

const appContainsId = (app: AppSwitcherApp, id: AppSwitcherId): boolean =>
  app.id === id ||
  Boolean(app.aliases?.some((alias) => appContainsId(alias, id)));

const findExactAppOwnerSiteId = (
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

const findKnownAppOwnerSiteId = (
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

export type AppSwitcherContentProps = {
  sites: readonly AppSwitcherSite[];
  grouped: ReadonlyMap<AppSwitcherId, readonly AppSwitcherApp[]>;
  selectedSite?: AppSwitcherSite | null;
  selectedApp?: AppSwitcherApp | null;
  strings?: Partial<AppSwitcherStrings>;
  panelRef?: RefObject<HTMLElement | null>;
  searchRef: RefObject<HTMLInputElement | null>;
  panelKeyDownRef?: MutableRefObject<KeyboardEventHandler<HTMLElement> | null>;
  onClose?: () => void;
  onTabExit?: () => void;
  openSiteKey?: AppSwitcherId;
  onOpenSite?: (
    site: AppSwitcherSite,
    anchor: HTMLElement,
    activation: FlyoutActivation
  ) => void;
  onLeaveSiteTrigger?: (point: { x: number; y: number }) => void;
  onCloseFlyout?: () => boolean;
  onMainInteraction?: () => void;
};

/** Main switcher view: search field, grouped current apps, other sites and live status. */
export const AppSwitcherContent = (props: AppSwitcherContentProps) => {
  const {
    sites,
    grouped,
    selectedSite,
    selectedApp,
    strings,
    panelRef: panelRefProp,
    searchRef,
    panelKeyDownRef,
    onClose,
    onTabExit,
    openSiteKey,
    onOpenSite,
    onLeaveSiteTrigger,
    onCloseFlyout,
    onMainInteraction,
  } = props;

  const { direction } = useLocale();
  const t = useLocalizedStringFormatter(intlMessages);
  const [query, setQuery] = useState('');

  const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<string>>(
    () => new Set()
  );

  const menuRef = useRef<HTMLDivElement | null>(null);
  const fallbackPanelRef = useRef<HTMLElement | null>(null);
  const panelRef = panelRefProp ?? fallbackPanelRef;
  const focusRowRef = useRef<(row: HTMLElement) => void>(() => undefined);
  const didFocusInitialRef = useRef(false);
  const searchHadFocusRef = useRef(false);
  const focusedRowRef = useRef<{ key: string; index: number } | null>(null);

  const lastSelectedOwnerRef = useRef<{
    selectedApp: AppSwitcherApp;
    siteId: AppSwitcherId | undefined;
  } | null>(null);

  const searchPlaceholder =
    strings?.searchPlaceholder ?? t.format('searchPlaceholder');

  const searchEmptyResult =
    strings?.searchEmptyResult ?? t.format('searchEmptyResult');

  const sitesHeader = strings?.sitesHeader ?? t.format('sitesHeader');
  const clearSearch = strings?.clearSearch ?? t.format('clearSearch');

  const isMultiSite = sites.length > 1;
  const showSearch = hasAppSwitcherSearch(sites);
  const isSearching = showSearch && query.length > 0;

  const resolvedSelectedSite = selectedSite
    ? (sites.find((site) => site.id === selectedSite.id) ?? null)
    : null;

  const currentApps = getCurrentApps(sites, grouped, resolvedSelectedSite);

  const cachedSelectedOwner = lastSelectedOwnerRef.current;

  const knownOwnerSiteId =
    selectedApp && cachedSelectedOwner?.selectedApp === selectedApp
      ? cachedSelectedOwner.siteId
      : undefined;

  const exactOwnerSiteId = selectedApp
    ? findExactAppOwnerSiteId(sites, selectedSite, selectedApp)
    : undefined;

  const selectedAppOwnerSiteId = selectedApp
    ? (exactOwnerSiteId ??
      findKnownAppOwnerSiteId(sites, selectedApp, knownOwnerSiteId))
    : undefined;

  const isSelectedInSite = (
    siteId: AppSwitcherId,
    app: AppSwitcherApp
  ): boolean => selectedAppOwnerSiteId === siteId && app.id === selectedApp?.id;

  const otherSites = resolvedSelectedSite
    ? sites.filter((site) => site.id !== resolvedSelectedSite.id)
    : sites;

  const filteredSites = isSearching ? filterAppSwitcherSites(sites, query) : [];
  const hasResults = filteredSites.length > 0;

  const setGroupCollapsed = useCallback((key: string, collapsed: boolean) => {
    setCollapsedGroups((previous) => {
      if (previous.has(key) === collapsed) return previous;

      const next = new Set(previous);

      if (collapsed) {
        next.add(key);
      } else {
        next.delete(key);
      }

      return next;
    });
  }, []);

  const toggleGroup = useCallback((key: string) => {
    setCollapsedGroups((previous) => {
      const next = new Set(previous);

      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }

      return next;
    });
  }, []);

  const findSiteByRow = useCallback(
    (row: HTMLElement): AppSwitcherSite | undefined => {
      const key = row.dataset.appSwitcherRow;

      if (!key) return undefined;

      return sites.find((site) => `site:${idKey(site.id)}` === key);
    },
    [sites]
  );

  const onOpenByKey = useCallback(
    (row: HTMLElement): boolean => {
      if (
        row.dataset.kind === 'inline-group' &&
        row.getAttribute('aria-expanded') === 'false'
      ) {
        const key = row.dataset.appSwitcherRow;

        if (key) {
          setGroupCollapsed(key, false);

          return true;
        }
      }

      if (row.dataset.kind === 'site' && onOpenSite) {
        const site = findSiteByRow(row);

        if (site) {
          onOpenSite(site, row, 'keyboard');

          return true;
        }
      }

      return false;
    },
    [findSiteByRow, onOpenSite, setGroupCollapsed]
  );

  const onBackByKey = useCallback(
    (row: HTMLElement): boolean => {
      if (row.dataset.kind === 'site' && onCloseFlyout) {
        const site = findSiteByRow(row);

        if (site && openSiteKey === site.id && onCloseFlyout()) {
          return true;
        }
      }

      if (
        row.dataset.kind === 'inline-group' &&
        row.getAttribute('aria-expanded') === 'true'
      ) {
        const key = row.dataset.appSwitcherRow;

        if (key) {
          setGroupCollapsed(key, true);

          return true;
        }
      }

      const nested = row.closest('[data-slot="nested"]');
      const groupRow = nested?.previousElementSibling;

      if (
        groupRow instanceof HTMLElement &&
        groupRow.dataset.kind === 'inline-group'
      ) {
        focusRowRef.current(groupRow);

        return true;
      }

      return false;
    },
    [findSiteByRow, onCloseFlyout, openSiteKey, setGroupCollapsed]
  );

  const onClearSearch = useCallback((): boolean => {
    if (!query) return false;

    setQuery('');
    searchRef.current?.focus({ preventScroll: true });

    return true;
  }, [query, searchRef]);

  const handleClose = useCallback(() => {
    onClose?.();
  }, [onClose]);

  const {
    onKeyDown: onMenuKeyDown,
    focusInitial,
    focusRow,
  } = useAppSwitcherMenu({
    panelRef,
    menuRef,
    searchRef: showSearch ? searchRef : undefined,
    direction,
    onClose: handleClose,
    onTabExit,
    onOpenByKey,
    onBackByKey,
    onClearSearch,
  });

  const onKeyDown: KeyboardEventHandler<HTMLElement> = useCallback(
    (event) => {
      if (
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        !event.nativeEvent.isComposing &&
        !query &&
        onCloseFlyout?.()
      ) {
        event.preventDefault();
        event.stopPropagation();

        return;
      }

      onMenuKeyDown(event);
    },
    [onCloseFlyout, onMenuKeyDown, query]
  );

  useEffect(() => {
    if (query) onMainInteraction?.();
  }, [query, onMainInteraction]);

  useIsomorphicEffect(() => {
    if (!selectedApp) {
      lastSelectedOwnerRef.current = null;

      return;
    }

    const previous = lastSelectedOwnerRef.current;

    if (previous?.selectedApp !== selectedApp) {
      lastSelectedOwnerRef.current = {
        selectedApp,
        siteId: selectedAppOwnerSiteId,
      };

      return;
    }

    const nextSiteId =
      exactOwnerSiteId ?? previous.siteId ?? selectedAppOwnerSiteId;

    if (nextSiteId !== previous.siteId) {
      lastSelectedOwnerRef.current = {
        selectedApp,
        siteId: nextSiteId,
      };
    }
  }, [selectedApp, exactOwnerSiteId, selectedAppOwnerSiteId]);

  useIsomorphicEffect(() => {
    focusRowRef.current = focusRow;
  }, [focusRow]);

  useIsomorphicEffect(() => {
    if (!panelKeyDownRef) return undefined;

    panelKeyDownRef.current = onKeyDown;

    return () => {
      panelKeyDownRef.current = null;
    };
  }, [panelKeyDownRef, onKeyDown]);

  useIsomorphicEffect(() => {
    if (didFocusInitialRef.current) return;

    didFocusInitialRef.current = true;
    focusInitial();
  }, [focusInitial]);

  useIsomorphicEffect(() => {
    if (showSearch) return;

    const hadSearchFocus = searchHadFocusRef.current;

    searchHadFocusRef.current = false;

    if (query) setQuery('');

    if (!hadSearchFocus) return;

    const doc = panelRef.current?.ownerDocument ?? document;
    const active = doc.activeElement;

    if (!active || active === doc.body || active === doc.documentElement) {
      focusInitial();
    }
  }, [showSearch, query, focusInitial, panelRef]);

  useIsomorphicEffect(() => {
    const focused = focusedRowRef.current;

    if (!focused) return;

    const menu = menuRef.current;
    const panel = panelRef.current;

    if (!menu || !panel?.isConnected) {
      focusedRowRef.current = null;

      return;
    }

    const rows = getVisibleRows(menu);

    const existingIndex = rows.findIndex(
      (row) => row.dataset.appSwitcherRow === focused.key
    );

    if (existingIndex !== -1) {
      if (existingIndex !== focused.index) {
        focusedRowRef.current = { key: focused.key, index: existingIndex };
      }

      return;
    }

    const doc = panel.ownerDocument;
    const active = doc.activeElement;

    const focusLost =
      !active ||
      active === doc.body ||
      active === doc.documentElement ||
      (active instanceof Node && !active.isConnected);

    if (!focusLost) {
      focusedRowRef.current = null;

      return;
    }

    focusedRowRef.current = null;

    const nextIndex = Math.min(Math.max(focused.index, 0), rows.length - 1);
    const target = rows[nextIndex] ?? rows[0];

    if (target) {
      const key = target.dataset.appSwitcherRow;

      if (key) focusedRowRef.current = { key, index: rows.indexOf(target) };

      focusRow(target);

      return;
    }

    focusInitial();
  });

  const handleRootFocus = (event: FocusEvent<HTMLDivElement>) => {
    const target = event.target;

    if (!(target instanceof HTMLElement)) return;

    const row = target.closest<HTMLElement>('[data-app-switcher-row]');

    if (row && menuRef.current?.contains(row)) {
      const key = row.dataset.appSwitcherRow;
      const rows = getVisibleRows(menuRef.current);
      const index = rows.indexOf(row);

      if (key && index !== -1) {
        focusedRowRef.current = { key, index };

        return;
      }
    }

    focusedRowRef.current = null;
  };

  const handleRootBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;

    if (next instanceof Node && !event.currentTarget.contains(next)) {
      focusedRowRef.current = null;
    }
  };

  const handleMenuPointerOver = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;

    if (!(event.target instanceof Element)) return;

    const row = event.target.closest<HTMLElement>('[data-app-switcher-row]');

    if (!row || !menuRef.current?.contains(row)) {
      return;
    }

    if (row.ownerDocument.activeElement !== row) {
      focusRow(row);
    }

    if (row.dataset.kind === 'site' && onOpenSite) {
      const site = findSiteByRow(row);

      if (site) onOpenSite(site, row, 'hover');
    }
  };

  const handleMenuPointerOut = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;

    if (!(event.target instanceof Element)) return;

    const row = event.target.closest<HTMLElement>('[data-app-switcher-row]');

    if (!row || row.dataset.kind !== 'site') return;

    if (
      event.relatedTarget instanceof Node &&
      row.contains(event.relatedTarget)
    ) {
      return;
    }

    onLeaveSiteTrigger?.({
      x: event.clientX,
      y: event.clientY,
    });
  };

  const renderCurrentApps = (
    siteId: AppSwitcherId,
    apps: readonly AppSwitcherApp[] = currentApps,
    parentPath: readonly string[] = []
  ): ReactNode =>
    apps.map((app) => {
      if (!app.aliases?.length) {
        return (
          <AppSwitcherRow
            key={idKey(app.id)}
            kind="app"
            rowKey={`app:${idKey(siteId)}:${idKey(app.id)}`}
            app={app}
            selected={isSelectedInSite(siteId, app)}
          />
        );
      }

      const path = [...parentPath, idKey(app.id)];
      const key = groupRowKey(siteId, path);
      const expanded = !collapsedGroups.has(key);

      return (
        <Fragment key={`group-node:${path.join(':')}`}>
          <AppSwitcherRow
            kind="inline-group"
            rowKey={key}
            app={app}
            expanded={expanded}
            onActivate={(event: MouseEvent<HTMLElement>) => {
              event.preventDefault();
              event.stopPropagation();
              toggleGroup(key);
            }}
          />
          {expanded && (
            <div role="none" data-slot="nested" className={cn('nested')}>
              {renderCurrentApps(siteId, app.aliases, path)}
            </div>
          )}
        </Fragment>
      );
    });

  const currentSiteId = resolvedSelectedSite?.id ?? sites[0]?.id;

  return (
    <div
      className={s.base}
      onFocus={handleRootFocus}
      onBlur={handleRootBlur}
      onPointerOver={handleMenuPointerOver}
      onPointerOut={handleMenuPointerOut}
    >
      {showSearch && (
        <div
          className={cn('search-bar')}
          data-slot="search-bar"
          onFocus={() => {
            searchHadFocusRef.current = true;
          }}
          onBlur={(event) => {
            const nextTarget = event.relatedTarget;

            if (
              nextTarget instanceof Node &&
              event.currentTarget.contains(nextTarget)
            ) {
              return;
            }

            searchHadFocusRef.current = false;
          }}
        >
          <div
            className={s.search}
            role="none"
            onMouseEnter={onMainInteraction}
          >
            <SearchInput
              ref={searchRef}
              variant="transparent"
              fullWidth
              isLabelHidden
              value={query}
              onChange={setQuery}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.continuePropagation();
                }
              }}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              slotProps={{ clearButton: { 'aria-label': clearSearch } }}
            />
          </div>
          <Divider role="none" disablePaddings />
        </div>
      )}

      {isSearching ? (
        <div className={cn('search-result')}>
          {hasResults && (
            <div
              ref={menuRef}
              role="menu"
              aria-orientation="vertical"
              className={clsx(s.menu, cn('menu-flush'))}
            >
              <div role="none">
                {filteredSites.map((site) => (
                  <Fragment key={idKey(site.id)}>
                    {isMultiSite && (
                      <div className={cn('group-header')} role="none">
                        <span className={cn('group-header-text')}>
                          {site.name}
                        </span>
                      </div>
                    )}
                    {site.apps.map((app) => (
                      <AppSwitcherRow
                        key={idKey(app.id)}
                        kind="app"
                        rowKey={`search:${idKey(site.id)}:${idKey(app.id)}`}
                        app={app}
                        query={query}
                      />
                    ))}
                  </Fragment>
                ))}
              </div>
            </div>
          )}
          <div
            role="status"
            className={hasResults ? cn('status-hidden') : cn('empty-result')}
          >
            {hasResults ? null : searchEmptyResult}
          </div>
        </div>
      ) : (
        <div
          ref={menuRef}
          role="menu"
          aria-orientation="vertical"
          className={s.menu}
        >
          <div
            className={s.current}
            role="none"
            onMouseEnter={onMainInteraction}
          >
            {isMultiSite && resolvedSelectedSite && (
              <div className={cn('group-header')} role="none">
                <span className={cn('group-header-text')}>
                  {resolvedSelectedSite.name}
                </span>
                {resolvedSelectedSite.status ? (
                  <Badge size="compact" data-slot="status" className={s.status}>
                    {resolvedSelectedSite.status}
                  </Badge>
                ) : null}
              </div>
            )}
            {currentSiteId !== undefined && renderCurrentApps(currentSiteId)}
          </div>

          {isMultiSite && (
            <>
              <Divider role="none" disablePaddings />
              <div className={cn('sites')} role="none">
                <div className={cn('group-header')} role="none">
                  <span className={cn('group-header-text')}>{sitesHeader}</span>
                </div>
                <div role="none">
                  {otherSites.map((site) => (
                    <AppSwitcherRow
                      key={idKey(site.id)}
                      kind="site"
                      rowKey={`site:${idKey(site.id)}`}
                      site={site}
                      expanded={openSiteKey === site.id}
                      onActivate={(event) =>
                        onOpenSite?.(
                          site,
                          event.currentTarget,
                          event.detail === 0 ? 'keyboard' : 'press'
                        )
                      }
                    />
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

AppSwitcherContent.displayName = 'AppSwitcherContent';
