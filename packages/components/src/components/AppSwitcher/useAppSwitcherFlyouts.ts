'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { useIsomorphicEffect } from '@koobiq/react-core';

import { findSafeTriangle, isInSafeTriangle } from './safeArea';
import type { SafeAreaPoint } from './safeArea';
import type { AppSwitcherApp, AppSwitcherId, AppSwitcherSite } from './types';
import { revealRowInMenu } from './useAppSwitcherMenu';

const NESTED_HOVER_SWITCH_DELAY = 50;

type FlyoutActivation = 'hover' | 'press' | 'keyboard';
type FlyoutLevel = 'site' | 'group';
type PanelSide = 'top' | 'right' | 'bottom' | 'left';

export type AppSwitcherSiteFlyoutOwner = {
  site: AppSwitcherSite;
  anchor: HTMLElement;
  activation: FlyoutActivation;
};

export type AppSwitcherGroupFlyoutOwner = {
  site: AppSwitcherSite;
  app: AppSwitcherApp;
  anchor: HTMLElement;
  activation: FlyoutActivation;
};

export type UseAppSwitcherFlyoutsOptions = {
  enabled: boolean;
  sites: readonly AppSwitcherSite[];
  grouped: ReadonlyMap<AppSwitcherId, readonly AppSwitcherApp[]>;
  onSelect: (site: AppSwitcherSite, app: AppSwitcherApp) => void;
};

type PanelRegistration = {
  element: HTMLElement | null;
  side?: PanelSide;
};

type PanelsState = Record<FlyoutLevel, PanelRegistration>;

type SafeAreaOrigins = Record<FlyoutLevel, SafeAreaPoint | null>;

type PendingSwitch = {
  level: FlyoutLevel;
  anchor: HTMLElement;
  timer: ReturnType<typeof setTimeout>;
};

type FocusRecovery = {
  root: HTMLElement | null;
  anchor: HTMLElement;
  siteId: AppSwitcherId;
  appId: AppSwitcherId;
  placed: boolean;
};

const idKey = (id: AppSwitcherId): string => JSON.stringify([typeof id, id]);

const resolveTriangleSide = (
  origin: SafeAreaPoint,
  panelRect: DOMRectReadOnly,
  side?: PanelSide
): 'left' | 'right' => {
  if (side === 'left' || side === 'right') return side;

  return Math.abs(panelRect.left - origin.x) <=
    Math.abs(panelRect.right - origin.x)
    ? 'right'
    : 'left';
};

const isInsideSafeArea = (
  panels: PanelsState,
  origins: SafeAreaOrigins,
  level: FlyoutLevel,
  pointer: SafeAreaPoint | null
): boolean => {
  const origin = origins[level];
  const panel = panels[level].element;

  if (!origin || !pointer || !panel) return false;

  const panelRect = panel.getBoundingClientRect();

  return isInSafeTriangle(
    pointer,
    findSafeTriangle(
      origin,
      panelRect,
      resolveTriangleSide(origin, panelRect, panels[level].side)
    )
  );
};

const focusElement = (element: HTMLElement | null | undefined) => {
  if (element?.isConnected) element.focus({ preventScroll: true });
};

const isRowVisible = (row: HTMLElement): boolean =>
  !row.hidden &&
  row.getAttribute('aria-hidden') !== 'true' &&
  row.getAttribute('aria-disabled') !== 'true' &&
  !(row as HTMLButtonElement).disabled;

const findNestedApp = (
  apps: readonly AppSwitcherApp[],
  predicate: (app: AppSwitcherApp) => boolean
): AppSwitcherApp | undefined => {
  for (const app of apps) {
    if (predicate(app)) return app;

    if (app.aliases?.length) {
      const nested = findNestedApp(app.aliases, predicate);

      if (nested) return nested;
    }
  }

  return undefined;
};

const findRootRow = (
  root: HTMLElement,
  predicate: (row: HTMLElement) => boolean
): HTMLElement | null =>
  Array.from(
    root.querySelectorAll<HTMLElement>('[data-app-switcher-row]')
  ).find((row) => isRowVisible(row) && predicate(row)) ?? null;

/**
 * Owns the site and group flyouts of one `AppSwitcher`: the row that opened
 * each level, the safe pointer triangle between a trigger and its flyout, the
 * 50 ms hover switch, closing one level with focus restoration, and selection
 * with focus recovery across the controlled update.
 */
export const useAppSwitcherFlyouts = ({
  enabled,
  sites,
  grouped,
  onSelect,
}: UseAppSwitcherFlyoutsOptions) => {
  const [site, setSite] = useState<AppSwitcherSiteFlyoutOwner>();
  const [group, setGroup] = useState<AppSwitcherGroupFlyoutOwner>();

  const [focusRequest, setFocusRequest] = useState<Record<FlyoutLevel, number>>(
    { site: 0, group: 0 }
  );

  const siteRef = useRef<AppSwitcherSiteFlyoutOwner | undefined>(undefined);
  const groupRef = useRef<AppSwitcherGroupFlyoutOwner | undefined>(undefined);
  const enabledRef = useRef(enabled);
  const onSelectRef = useRef(onSelect);
  const sitesRef = useRef(sites);
  const groupedRef = useRef(grouped);

  const panelsRef = useRef<PanelsState>({
    site: { element: null },
    group: { element: null },
  });

  const safeAreaRef = useRef<SafeAreaOrigins>({ site: null, group: null });
  const lastPointerRef = useRef<SafeAreaPoint | null>(null);
  const pendingRef = useRef<PendingSwitch | null>(null);
  const recoveryRef = useRef<FocusRecovery | null>(null);
  const lastFocusedInPanelsRef = useRef<HTMLElement | null>(null);

  useIsomorphicEffect(() => {
    enabledRef.current = enabled;
    onSelectRef.current = onSelect;
    sitesRef.current = sites;
    groupedRef.current = grouped;
  });

  const trackPanelFocus = useCallback((target: EventTarget | null) => {
    lastFocusedInPanelsRef.current =
      target instanceof HTMLElement ? target : null;
  }, []);

  const cancelPending = useCallback(() => {
    const pending = pendingRef.current;

    if (!pending) return;

    clearTimeout(pending.timer);
    pendingRef.current = null;
  }, []);

  const commitSite = useCallback((owner?: AppSwitcherSiteFlyoutOwner) => {
    siteRef.current = owner;
    setSite(owner);
  }, []);

  const commitGroup = useCallback((owner?: AppSwitcherGroupFlyoutOwner) => {
    groupRef.current = owner;
    setGroup(owner);
  }, []);

  const requestFocus = useCallback((level: FlyoutLevel) => {
    setFocusRequest((previous) => ({
      ...previous,
      [level]: previous[level] + 1,
    }));
  }, []);

  const resetOwners = useCallback(() => {
    cancelPending();
    safeAreaRef.current = { site: null, group: null };
    lastFocusedInPanelsRef.current = null;
    commitGroup(undefined);
    commitSite(undefined);
  }, [cancelPending, commitGroup, commitSite]);

  const applySite = useCallback(
    (owner: AppSwitcherSiteFlyoutOwner) => {
      cancelPending();
      safeAreaRef.current.site = null;
      safeAreaRef.current.group = null;
      commitGroup(undefined);
      commitSite(owner);
    },
    [cancelPending, commitGroup, commitSite]
  );

  const applyGroup = useCallback(
    (owner: AppSwitcherGroupFlyoutOwner) => {
      cancelPending();
      safeAreaRef.current.group = null;
      commitGroup(owner);
    },
    [cancelPending, commitGroup]
  );

  const openSite = useCallback(
    (
      nextSite: AppSwitcherSite,
      anchor: HTMLElement,
      activation: FlyoutActivation
    ) => {
      if (!enabledRef.current) return;

      const current = siteRef.current;

      if (current?.site.id === nextSite.id) {
        // Returning to the owner keeps it: drop a switch queued elsewhere.
        if (pendingRef.current?.level === 'site') cancelPending();

        // Inline-end on the open owner moves focus into its panel without
        // closing or recreating the level.
        if (activation === 'keyboard') {
          commitSite({ site: current.site, anchor, activation: 'keyboard' });
          requestFocus('site');
        }

        return;
      }

      const pending = pendingRef.current;

      if (pending?.level === 'site' && pending.anchor === anchor) {
        // Repeated pointerover inside the same pending row must not restart
        // its grace period; an explicit action supersedes the queued switch.
        if (activation === 'hover') return;

        cancelPending();
      }

      const shouldDelay =
        activation === 'hover' &&
        Boolean(current) &&
        isInsideSafeArea(
          panelsRef.current,
          safeAreaRef.current,
          'site',
          lastPointerRef.current
        );

      if (shouldDelay && current) {
        cancelPending();

        const timer = setTimeout(() => {
          pendingRef.current = null;

          if (!enabledRef.current) return;

          if (siteRef.current?.anchor !== current.anchor) return;

          if (!anchor.isConnected) return;

          const freshSite = sitesRef.current.find(
            (candidate) => candidate.id === nextSite.id
          );

          if (!freshSite) return;

          applySite({ site: freshSite, anchor, activation: 'hover' });
        }, NESTED_HOVER_SWITCH_DELAY);

        pendingRef.current = {
          level: 'site',
          anchor,
          timer,
        };

        return;
      }

      applySite({ site: nextSite, anchor, activation });
    },
    [applySite, cancelPending, commitSite, requestFocus]
  );

  const openGroup = useCallback(
    (
      nextApp: AppSwitcherApp,
      anchor: HTMLElement,
      activation: FlyoutActivation
    ) => {
      if (!enabledRef.current) return;

      const siteOwner = siteRef.current;

      if (!siteOwner) return;

      const current = groupRef.current;

      if (current?.app.id === nextApp.id) {
        if (pendingRef.current?.level === 'group') cancelPending();

        if (activation === 'keyboard') {
          commitGroup({
            site: current.site,
            app: current.app,
            anchor,
            activation: 'keyboard',
          });

          requestFocus('group');
        }

        return;
      }

      const pending = pendingRef.current;

      if (pending?.level === 'group' && pending.anchor === anchor) {
        if (activation === 'hover') return;

        cancelPending();
      }

      const shouldDelay =
        activation === 'hover' &&
        Boolean(current) &&
        isInsideSafeArea(
          panelsRef.current,
          safeAreaRef.current,
          'group',
          lastPointerRef.current
        );

      if (shouldDelay && current) {
        cancelPending();

        const timer = setTimeout(() => {
          pendingRef.current = null;

          if (!enabledRef.current) return;

          if (groupRef.current?.anchor !== current.anchor) return;

          if (!anchor.isConnected) return;

          const currentSiteOwner = siteRef.current;

          if (
            !currentSiteOwner ||
            currentSiteOwner.site.id !== siteOwner.site.id
          ) {
            return;
          }

          const freshSite = sitesRef.current.find(
            (candidate) => candidate.id === siteOwner.site.id
          );

          if (!freshSite) return;

          const freshApp = groupedRef.current
            .get(freshSite.id)
            ?.find((candidate) => candidate.id === nextApp.id);

          if (!freshApp?.aliases?.length) return;

          applyGroup({
            site: freshSite,
            app: freshApp,
            anchor,
            activation: 'hover',
          });
        }, NESTED_HOVER_SWITCH_DELAY);

        pendingRef.current = {
          level: 'group',
          anchor,
          timer,
        };

        return;
      }

      applyGroup({
        site: siteOwner.site,
        app: nextApp,
        anchor,
        activation,
      });
    },
    [applyGroup, cancelPending, commitGroup, requestFocus]
  );

  const registerPanel = useCallback(
    (level: FlyoutLevel, panel: HTMLElement | null, side?: PanelSide) => {
      if (panel === null) {
        // A replaced flyout unmounts after the new one has registered its
        // element; never clear a live panel from a stale cleanup.
        const current = panelsRef.current[level];

        if (current.element && !current.element.isConnected) {
          panelsRef.current[level] = { element: null };
        }

        return;
      }

      panelsRef.current[level] = { element: panel, side };
    },
    []
  );

  const leaveTrigger = useCallback(
    (level: FlyoutLevel, point: SafeAreaPoint) => {
      lastPointerRef.current = point;

      const pending = pendingRef.current;

      if (pending?.level === level) cancelPending();

      const hasOwner =
        level === 'site' ? Boolean(siteRef.current) : Boolean(groupRef.current);

      if (hasOwner && !safeAreaRef.current[level]) {
        safeAreaRef.current[level] = point;
      }
    },
    [cancelPending]
  );

  const enterPanel = useCallback(
    (level: FlyoutLevel) => {
      const pending = pendingRef.current;

      if (pending?.level === level) cancelPending();

      safeAreaRef.current[level] = null;
    },
    [cancelPending]
  );

  const closeLevel = useCallback(
    (level: FlyoutLevel) => {
      cancelPending();

      if (level === 'group') {
        const owner = groupRef.current;

        if (!owner) return;

        safeAreaRef.current.group = null;
        focusElement(owner.anchor);
        commitGroup(undefined);

        return;
      }

      const siteOwner = siteRef.current;

      safeAreaRef.current = { site: null, group: null };
      focusElement(siteOwner?.anchor);
      commitGroup(undefined);
      commitSite(undefined);
    },
    [cancelPending, commitGroup, commitSite]
  );

  const closeAll = useCallback(() => {
    const siteOwner = siteRef.current;
    const active = siteOwner?.anchor.ownerDocument.activeElement;

    const focusInsidePanels =
      active instanceof Node &&
      (Boolean(panelsRef.current.site.element?.contains(active)) ||
        Boolean(panelsRef.current.group.element?.contains(active)));

    resetOwners();

    if (focusInsidePanels) {
      const root = siteOwner?.anchor.closest<HTMLElement>(
        '[data-slot="app-switcher"]'
      );

      focusElement(root);
    }
  }, [resetOwners]);

  const pick = useCallback(
    (app: AppSwitcherApp) => {
      const siteOwner = siteRef.current;

      if (!siteOwner) return;

      const freshSite = sitesRef.current.find(
        (candidate) => candidate.id === siteOwner.site.id
      );

      if (!freshSite) return;

      const freshApps = groupedRef.current.get(freshSite.id) ?? freshSite.apps;

      const freshApp =
        findNestedApp(freshApps, (candidate) => candidate === app) ??
        findNestedApp(freshApps, (candidate) => candidate.id === app.id);

      if (!freshApp) return;

      onSelectRef.current(freshSite, freshApp);

      recoveryRef.current = {
        root: siteOwner.anchor.closest<HTMLElement>(
          '[data-slot="app-switcher"]'
        ),
        anchor: siteOwner.anchor,
        siteId: freshSite.id,
        appId: freshApp.id,
        placed: false,
      };

      cancelPending();
      safeAreaRef.current = { site: null, group: null };
      focusElement(siteOwner.anchor);
      commitGroup(undefined);
      commitSite(undefined);
    },
    [cancelPending, commitGroup, commitSite]
  );

  useIsomorphicEffect(() => {
    if (enabled) return;

    recoveryRef.current = null;
    resetOwners();
  }, [enabled, resetOwners]);

  useEffect(() => {
    if (!enabled) return;

    const currentSite = siteRef.current;

    if (currentSite) {
      const freshSite = sites.find(
        (candidate) => candidate.id === currentSite.site.id
      );

      const sitePanel = panelsRef.current.site.element;
      const groupPanel = panelsRef.current.group.element;

      const root =
        currentSite.anchor.closest<HTMLElement>('[data-slot="app-switcher"]') ??
        sitePanel?.parentElement?.querySelector<HTMLElement>(
          '[data-slot="app-switcher"]'
        ) ??
        groupPanel?.parentElement?.querySelector<HTMLElement>(
          '[data-slot="app-switcher"]'
        );

      if (
        !freshSite ||
        !root?.isConnected ||
        !currentSite.anchor.isConnected ||
        !root.contains(currentSite.anchor)
      ) {
        const doc = currentSite.anchor.ownerDocument;
        const active = doc.activeElement;

        const activeIsLost =
          !active ||
          active === doc.body ||
          (active instanceof Node && !active.isConnected);

        const lostOpenerFocus =
          lastFocusedInPanelsRef.current === currentSite.anchor && activeIsLost;

        const focusInRemovedPanels =
          active instanceof Node &&
          (Boolean(sitePanel?.contains(active)) ||
            Boolean(groupPanel?.contains(active)));

        cancelPending();
        safeAreaRef.current = { site: null, group: null };
        lastFocusedInPanelsRef.current = null;
        commitGroup(undefined);
        commitSite(undefined);

        if (lostOpenerFocus || focusInRemovedPanels) {
          const target = root?.isConnected
            ? (findRootRow(root, () => true) ?? root)
            : null;

          focusElement(target);
        }

        return;
      }

      if (freshSite !== currentSite.site) {
        const nextOwner = { ...currentSite, site: freshSite };

        siteRef.current = nextOwner;
        setSite(nextOwner);
      }

      const currentGroup = groupRef.current;

      if (currentGroup) {
        const freshGroup = grouped
          .get(freshSite.id)
          ?.find(
            (candidate) =>
              candidate.id === currentGroup.app.id &&
              Boolean(candidate.aliases?.length)
          );

        if (!freshGroup) {
          const doc = currentGroup.anchor.ownerDocument;
          const active = doc.activeElement;
          const sitePanel = panelsRef.current.site.element;
          const groupPanel = panelsRef.current.group.element;

          // Only reclaim focus when the removed opener actually lost focus or
          // focus was inside the group panel being closed. Surviving site rows
          // and newer overlays keep their focus.
          const lostOpenerFocus =
            lastFocusedInPanelsRef.current === currentGroup.anchor &&
            (active === doc.body ||
              (active instanceof Node && !active.isConnected));

          const focusInRemovedGroupPanel =
            active instanceof Node && Boolean(groupPanel?.contains(active));

          cancelPending();
          safeAreaRef.current.group = null;
          commitGroup(undefined);

          if (lostOpenerFocus || focusInRemovedGroupPanel) {
            const target =
              currentGroup.anchor.isConnected &&
              sitePanel?.contains(currentGroup.anchor)
                ? currentGroup.anchor
                : sitePanel
                  ? (findRootRow(sitePanel, () => true) ?? sitePanel)
                  : null;

            focusElement(target);
          }
        } else if (freshGroup !== currentGroup.app) {
          const nextGroup = {
            ...currentGroup,
            site: freshSite,
            app: freshGroup,
          };

          groupRef.current = nextGroup;
          setGroup(nextGroup);
        }
      }
    }
  });

  useEffect(() => {
    if (!enabled) return undefined;

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;

      lastPointerRef.current = { x: event.clientX, y: event.clientY };
    };

    document.addEventListener('pointermove', onPointerMove, {
      passive: true,
    });

    return () => document.removeEventListener('pointermove', onPointerMove);
  }, [enabled]);

  useEffect(() => cancelPending, [cancelPending]);

  useIsomorphicEffect(() => {
    const recovery = recoveryRef.current;

    if (!recovery?.root?.isConnected) {
      recoveryRef.current = null;

      return;
    }

    const { root, anchor } = recovery;
    const doc = root.ownerDocument;
    const active = doc.activeElement as HTMLElement | null;

    const insideRoot = Boolean(
      active && (active === root || root.contains(active))
    );

    if (!insideRoot && active && active !== doc.body) {
      recoveryRef.current = null;

      return;
    }

    const anchorAlive = anchor.isConnected && root.contains(anchor);

    if (recovery.placed) {
      // Waiting for a delayed controlled update to remove the opener; any
      // other focus destination means the user took over.
      if (anchorAlive) {
        if (active !== anchor) recoveryRef.current = null;

        return;
      }
    } else if (anchorAlive) {
      if (active !== anchor) anchor.focus({ preventScroll: true });

      recovery.placed = true;

      return;
    }

    const rowKey = `app:${idKey(recovery.siteId)}:${idKey(recovery.appId)}`;

    const target =
      findRootRow(root, (row) => row.dataset.appSwitcherRow === rowKey) ??
      findRootRow(root, () => true) ??
      root;

    if (active !== target) target.focus({ preventScroll: true });

    revealRowInMenu(target, root);

    recoveryRef.current = null;
  });

  return {
    site,
    group,
    focusRequest,
    openSite,
    openGroup,
    registerPanel,
    leaveTrigger,
    enterPanel,
    closeLevel,
    closeAll,
    pick,
    trackPanelFocus,
  };
};
