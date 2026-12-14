'use client';

import type {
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
import { useAppSwitcherMenu } from './useAppSwitcherMenu';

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

const groupRowKey = (siteId: AppSwitcherId, groupId: AppSwitcherId): string =>
  `group:${idKey(siteId)}:${idKey(groupId)}`;

export type AppSwitcherContentProps = {
  sites: readonly AppSwitcherSite[];
  grouped: ReadonlyMap<AppSwitcherId, readonly AppSwitcherApp[]>;
  selectedSite?: AppSwitcherSite | null;
  selectedApp?: AppSwitcherApp | null;
  strings?: Partial<AppSwitcherStrings>;
  panelRef?: RefObject<HTMLElement | null>;
  searchRef: RefObject<HTMLInputElement | null>;
  panelKeyDownRef?: MutableRefObject<KeyboardEventHandler<HTMLElement> | null>;
  focusInitialRef?: MutableRefObject<(() => void) | null>;
  onClose?: () => void;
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
    focusInitialRef,
    onClose,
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

  const searchPlaceholder =
    strings?.searchPlaceholder ?? t.format('searchPlaceholder');

  const searchEmptyResult =
    strings?.searchEmptyResult ?? t.format('searchEmptyResult');

  const sitesHeader = strings?.sitesHeader ?? t.format('sitesHeader');
  const clearSearch = strings?.clearSearch ?? t.format('clearSearch');

  const isMultiSite = sites.length > 1;
  const showSearch = hasAppSwitcherSearch(sites);
  const isSearching = showSearch && query.length > 0;
  const currentApps = getCurrentApps(sites, grouped, selectedSite);

  const resolvedSelectedSite = selectedSite
    ? (sites.find((site) => site.id === selectedSite.id) ?? selectedSite)
    : null;

  const otherSites = selectedSite
    ? sites.filter((site) => site.id !== selectedSite.id)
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
    if (!showSearch && query) setQuery('');
  }, [showSearch, query]);

  useEffect(() => {
    if (query) onMainInteraction?.();
  }, [query, onMainInteraction]);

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
    if (!focusInitialRef) return undefined;

    focusInitialRef.current = focusInitial;

    return () => {
      focusInitialRef.current = null;
    };
  }, [focusInitialRef, focusInitial]);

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

  const renderCurrentApps = (siteId: AppSwitcherId): ReactNode =>
    currentApps.map((app) => {
      if (!app.aliases?.length) {
        return (
          <AppSwitcherRow
            key={idKey(app.id)}
            kind="app"
            rowKey={`app:${idKey(siteId)}:${idKey(app.id)}`}
            app={app}
            selected={app.id === selectedApp?.id}
          />
        );
      }

      const key = groupRowKey(siteId, app.id);
      const expanded = !collapsedGroups.has(key);

      return (
        <Fragment key={`group:${idKey(app.id)}`}>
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
              {app.aliases.map((alias) => (
                <AppSwitcherRow
                  key={idKey(alias.id)}
                  kind="app"
                  rowKey={`app:${idKey(siteId)}:${idKey(alias.id)}`}
                  app={alias}
                  selected={alias.id === selectedApp?.id}
                />
              ))}
            </div>
          )}
        </Fragment>
      );
    });

  const currentSiteId = resolvedSelectedSite?.id ?? sites[0]?.id;

  return (
    <div
      className={s.base}
      onPointerOver={handleMenuPointerOver}
      onPointerOut={handleMenuPointerOut}
    >
      {showSearch && (
        <div className={cn('search-bar')} data-slot="search-bar">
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
