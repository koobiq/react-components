'use client';

import type {
  KeyboardEventHandler,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react';
import { Fragment, useEffect, useRef, useState } from 'react';

import { useIsomorphicEffect, useLocale } from '@koobiq/react-core';

import contentStyles from './AppSwitcherContent.module.css';
import { AppSwitcherPanel } from './AppSwitcherPanel';
import { AppSwitcherRow } from './AppSwitcherRow';
import type { AppSwitcherApp, AppSwitcherId } from './types';
import type {
  AppSwitcherGroupFlyoutOwner,
  AppSwitcherSiteFlyoutOwner,
  useAppSwitcherFlyouts,
} from './useAppSwitcherFlyouts';
import { useAppSwitcherMenu } from './useAppSwitcherMenu';

type AppSwitcherFlyoutsController = ReturnType<typeof useAppSwitcherFlyouts>;

type PanelSide = 'top' | 'right' | 'bottom' | 'left';

export type AppSwitcherFlyoutsProps = {
  controller: AppSwitcherFlyoutsController;
  grouped: ReadonlyMap<AppSwitcherId, readonly AppSwitcherApp[]>;
  onDismissRoot: () => void;
  onTabExit?: () => void;
};

const idKey = (id: AppSwitcherId): string => JSON.stringify([typeof id, id]);

const groupRowKey = (app: AppSwitcherApp): string =>
  `flyout-group:${idKey(app.id)}`;

const appRowKey = (app: AppSwitcherApp): string =>
  `flyout-app:${idKey(app.id)}`;

const findAppByRow = (
  row: HTMLElement,
  apps: readonly AppSwitcherApp[]
): AppSwitcherApp | undefined => {
  const key = row.dataset.appSwitcherRow;

  if (!key) return undefined;

  return apps.find((app) => groupRowKey(app) === key || appRowKey(app) === key);
};

type SiteFlyoutProps = {
  owner: AppSwitcherSiteFlyoutOwner;
  controller: AppSwitcherFlyoutsController;
  grouped: ReadonlyMap<AppSwitcherId, readonly AppSwitcherApp[]>;
  onDismissRoot: () => void;
  onTabExit?: () => void;
};

const SiteFlyout = ({
  owner,
  controller,
  grouped,
  onDismissRoot,
  onTabExit,
}: SiteFlyoutProps) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLElement | null>(owner.anchor);
  const mountedRef = useRef(false);
  const handledFocusRequestRef = useRef(controller.focusRequest.site);
  const [side, setSide] = useState<PanelSide>();

  anchorRef.current = owner.anchor;

  const { direction } = useLocale();
  const apps = grouped.get(owner.site.id) ?? owner.site.apps;

  const { onKeyDown, focusInitial, focusRow } = useAppSwitcherMenu({
    panelRef,
    menuRef,
    direction,
    onClose: onDismissRoot,
    onTabExit,
    onOpenByKey: (row) => {
      if (row.dataset.kind !== 'flyout-group') return false;

      const app = findAppByRow(row, apps);

      if (!app) return false;

      controller.openGroup(app, row, 'keyboard');

      return true;
    },
    onBackByKey: () => {
      controller.closeLevel(controller.group ? 'group' : 'site');

      return true;
    },
  });

  const { registerPanel } = controller;

  useIsomorphicEffect(() => {
    registerPanel('site', panelRef.current, side);
  }, [registerPanel, side]);

  useEffect(() => () => registerPanel('site', null), [registerPanel]);

  useIsomorphicEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;

      if (owner.activation === 'keyboard') focusInitial();

      return;
    }

    if (handledFocusRequestRef.current === controller.focusRequest.site) {
      return;
    }

    handledFocusRequestRef.current = controller.focusRequest.site;
    focusInitial();
  });

  const handleKeyDown: KeyboardEventHandler<HTMLDivElement> = (event) => {
    if (
      event.key === 'Escape' &&
      !event.defaultPrevented &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      event.stopPropagation();
      controller.closeLevel(controller.group ? 'group' : 'site');

      return;
    }

    onKeyDown(event);
  };

  const handlePointerOver = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    if (!(event.target instanceof Element)) return;

    const row = event.target.closest<HTMLElement>('[data-app-switcher-row]');

    if (!row || !menuRef.current?.contains(row)) return;

    if (row.ownerDocument.activeElement !== row) focusRow(row);

    if (row.dataset.kind !== 'flyout-group') return;

    const app = findAppByRow(row, apps);

    if (app) controller.openGroup(app, row, 'hover');
  };

  const handlePointerOut = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    if (!(event.target instanceof Element)) return;

    const row = event.target.closest<HTMLElement>('[data-app-switcher-row]');

    if (!row || row.dataset.kind !== 'flyout-group') return;

    if (
      event.relatedTarget instanceof Node &&
      row.contains(event.relatedTarget)
    ) {
      return;
    }

    controller.leaveTrigger('group', {
      x: event.clientX,
      y: event.clientY,
    });
  };

  return (
    <AppSwitcherPanel
      kind="site"
      panelRef={panelRef}
      anchorRef={anchorRef}
      placement="end top"
      offset={0}
      onSideChange={setSide}
      onKeyDown={handleKeyDown}
      onPointerOver={() => controller.enterPanel('site')}
    >
      <div
        ref={menuRef}
        role="menu"
        aria-orientation="vertical"
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        {apps.map((app) =>
          app.aliases?.length ? (
            <AppSwitcherRow
              key={groupRowKey(app)}
              kind="flyout-group"
              rowKey={groupRowKey(app)}
              app={app}
              expanded={controller.group?.app.id === app.id}
              onActivate={(event) =>
                controller.openGroup(
                  app,
                  event.currentTarget,
                  event.detail === 0 ? 'keyboard' : 'press'
                )
              }
            />
          ) : (
            <AppSwitcherRow
              key={appRowKey(app)}
              kind="app"
              rowKey={appRowKey(app)}
              app={app}
              onActivate={() => controller.pick(app)}
            />
          )
        )}
      </div>
    </AppSwitcherPanel>
  );
};

type GroupFlyoutProps = {
  owner: AppSwitcherGroupFlyoutOwner;
  controller: AppSwitcherFlyoutsController;
  onDismissRoot: () => void;
  onTabExit?: () => void;
};

const GroupFlyout = ({
  owner,
  controller,
  onDismissRoot,
  onTabExit,
}: GroupFlyoutProps) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLElement | null>(owner.anchor);
  const mountedRef = useRef(false);
  const handledFocusRequestRef = useRef(controller.focusRequest.group);
  const focusRowRef = useRef<(row: HTMLElement) => void>(() => undefined);
  const [side, setSide] = useState<PanelSide>();

  const [collapsedGroups, setCollapsedGroups] = useState<ReadonlySet<string>>(
    () => new Set()
  );

  anchorRef.current = owner.anchor;

  const { direction } = useLocale();
  const apps = owner.app.aliases ?? [];

  const setGroupCollapsed = (key: string, collapsed: boolean) => {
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
  };

  const { onKeyDown, focusInitial, focusRow } = useAppSwitcherMenu({
    panelRef,
    menuRef,
    direction,
    onClose: onDismissRoot,
    onTabExit,
    onOpenByKey: (row) => {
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

      return false;
    },
    onBackByKey: (row) => {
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

      controller.closeLevel('group');

      return true;
    },
  });

  useIsomorphicEffect(() => {
    focusRowRef.current = focusRow;
  }, [focusRow]);

  const { registerPanel } = controller;

  useIsomorphicEffect(() => {
    registerPanel('group', panelRef.current, side);
  }, [registerPanel, side]);

  useEffect(() => () => registerPanel('group', null), [registerPanel]);

  useIsomorphicEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;

      if (owner.activation === 'keyboard') focusInitial();

      return;
    }

    if (handledFocusRequestRef.current === controller.focusRequest.group) {
      return;
    }

    handledFocusRequestRef.current = controller.focusRequest.group;
    focusInitial();
  });

  const handleKeyDown: KeyboardEventHandler<HTMLDivElement> = (event) => {
    if (
      event.key === 'Escape' &&
      !event.defaultPrevented &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      event.stopPropagation();
      controller.closeLevel('group');

      return;
    }

    onKeyDown(event);
  };

  const handlePointerOver = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    if (!(event.target instanceof Element)) return;

    const row = event.target.closest<HTMLElement>('[data-app-switcher-row]');

    if (!row || !menuRef.current?.contains(row)) return;

    if (row.ownerDocument.activeElement !== row) focusRow(row);
  };

  const renderApps = (
    list: readonly AppSwitcherApp[],
    parentPath: readonly string[] = []
  ): ReactNode =>
    list.map((app) => {
      if (!app.aliases?.length) {
        const rowKey = parentPath.length
          ? `flyout-app:${[...parentPath, idKey(app.id)].join(':')}`
          : appRowKey(app);

        return (
          <AppSwitcherRow
            key={rowKey}
            kind="app"
            rowKey={rowKey}
            app={app}
            onActivate={() => controller.pick(app)}
          />
        );
      }

      const path = [...parentPath, idKey(app.id)];
      const key = `flyout-inline-group:${path.join(':')}`;
      const expanded = !collapsedGroups.has(key);

      return (
        <Fragment key={`flyout-group-node:${path.join(':')}`}>
          <AppSwitcherRow
            kind="inline-group"
            rowKey={key}
            app={app}
            expanded={expanded}
            onActivate={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setGroupCollapsed(key, expanded);
            }}
          />
          {expanded && (
            <div
              role="none"
              data-slot="nested"
              className={contentStyles.nested}
            >
              {renderApps(app.aliases, path)}
            </div>
          )}
        </Fragment>
      );
    });

  return (
    <AppSwitcherPanel
      kind="group"
      panelRef={panelRef}
      anchorRef={anchorRef}
      placement="end top"
      offset={0}
      onSideChange={setSide}
      onKeyDown={handleKeyDown}
      onPointerOver={() => controller.enterPanel('group')}
    >
      <div
        ref={menuRef}
        role="menu"
        aria-orientation="vertical"
        onPointerOver={handlePointerOver}
      >
        {renderApps(apps)}
      </div>
    </AppSwitcherPanel>
  );
};

/**
 * Portal content of the site and group flyouts. Both panels live inside the
 * root switcher's focus and dismissal boundary; only one panel per level is
 * mounted and it is anchored to the row that opened it.
 */
export const AppSwitcherFlyouts = ({
  controller,
  grouped,
  onDismissRoot,
  onTabExit,
}: AppSwitcherFlyoutsProps) => {
  const siteOwner = controller.site;
  const groupOwner = controller.group;

  return (
    <>
      {siteOwner ? (
        <SiteFlyout
          key={`site:${idKey(siteOwner.site.id)}`}
          owner={siteOwner}
          controller={controller}
          grouped={grouped}
          onDismissRoot={onDismissRoot}
          onTabExit={onTabExit}
        />
      ) : null}
      {groupOwner ? (
        <GroupFlyout
          key={`group:${idKey(groupOwner.site.id)}:${idKey(groupOwner.app.id)}`}
          owner={groupOwner}
          controller={controller}
          onDismissRoot={onDismissRoot}
          onTabExit={onTabExit}
        />
      ) : null}
    </>
  );
};

AppSwitcherFlyouts.displayName = 'AppSwitcherFlyouts';
