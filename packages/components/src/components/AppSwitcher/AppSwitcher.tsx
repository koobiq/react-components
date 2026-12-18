'use client';

import type {
  ComponentPropsWithRef,
  FocusEventHandler,
  KeyboardEventHandler,
  MouseEventHandler,
} from 'react';
import { forwardRef, useCallback, useEffect, useMemo, useRef } from 'react';

import {
  isElementInChildOfActiveScope,
  useControlledState,
  useDOMRef,
  useIsomorphicEffect,
  type FocusableElement,
} from '@koobiq/react-core';
import { Overlay, useOverlay } from '@koobiq/react-primitives';

import { AppSwitcherContent } from './AppSwitcherContent';
import { AppSwitcherControl } from './AppSwitcherControl';
import { AppSwitcherFlyouts } from './AppSwitcherFlyouts';
import { AppSwitcherPanel } from './AppSwitcherPanel';
import {
  findExactAppOwnerSiteId,
  findKnownAppOwnerSiteId,
  prepareAppSwitcherSites,
} from './model';
import type {
  AppSwitcherApp,
  AppSwitcherBaseProps,
  AppSwitcherId,
  AppSwitcherSite,
} from './types';
import { useAppSwitcherFlyouts } from './useAppSwitcherFlyouts';
import { useAppSwitcherOpen } from './useAppSwitcherOpen';

const EMPTY_SITES: readonly AppSwitcherSite[] = [];

const NATIVE_ACTIVATION_INPUT_TYPES = new Set([
  'button',
  'submit',
  'reset',
  'checkbox',
  'radio',
]);

const hasNativeKeyboardActivation = (
  element: FocusableElement | null,
  key: string
): boolean => {
  if (!element) return false;

  if (element.tagName === 'BUTTON') return true;

  if (element.tagName === 'A' && element.hasAttribute('href')) {
    return key === 'Enter';
  }

  return (
    element.tagName === 'INPUT' &&
    NATIVE_ACTIVATION_INPUT_TYPES.has(
      (element as HTMLInputElement).type.toLowerCase()
    )
  );
};

const getEnclosingScopeStart = (element: Element): Element | null => {
  for (let node: Element | null = element; node; node = node.parentElement) {
    for (
      let sibling = node.previousElementSibling;
      sibling;
      sibling = sibling.previousElementSibling
    ) {
      if (sibling.hasAttribute('data-focus-scope-end')) break;
      if (sibling.hasAttribute('data-focus-scope-start')) return sibling;
    }
  }

  return null;
};

/** Whether the target lives in the same React Aria FocusScope as the trigger. */
const isInTriggerScope = (
  target: Element,
  trigger: FocusableElement | null
): boolean => {
  const triggerScopeStart = trigger ? getEnclosingScopeStart(trigger) : null;

  return Boolean(
    triggerScopeStart && getEnclosingScopeStart(target) === triggerScopeStart
  );
};

/** Whether an outside interaction belongs to a newer React Aria overlay scope. */
const isInNewerOverlay = (
  target: EventTarget | null,
  trigger: FocusableElement | null
): boolean => {
  if (!(target instanceof Element)) return false;

  if (target.closest('[data-react-aria-top-layer]')) return true;
  if (isInTriggerScope(target, trigger)) return false;

  return isElementInChildOfActiveScope(target);
};

const getActiveElement = (element: Element): Element | null => {
  const doc = element.ownerDocument;
  const root = element.getRootNode();

  let active =
    root instanceof ShadowRoot
      ? (root.activeElement ?? doc.activeElement)
      : doc.activeElement;

  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement;
  }

  return active;
};

export const AppSwitcher = forwardRef<HTMLDivElement, AppSwitcherBaseProps>(
  (props, ref) => {
    const {
      isOpen: isOpenProp,
      defaultOpen,
      isDisabled = false,
      onOpenChange,
      sites = EMPTY_SITES,
      groupBy,
      control,
      placement = 'bottom start',
      offset = 8,
      onPlacementChange,
      scrollContainerRefs,
      strings,
      tooltip,
      portalContainer,
      className,
      style,
      selectedSite: selectedSiteProp,
      defaultSelectedSite,
      onSelectedSiteChange,
      selectedApp: selectedAppProp,
      defaultSelectedApp,
      onSelectedAppChange,
      ...dataProps
    } = props;

    const { isOpen, requestOpen } = useAppSwitcherOpen({
      isOpen: isOpenProp,
      defaultOpen,
      onOpenChange,
      isDisabled,
    });

    const [selectedSite, setSelectedSite] = useControlledState(
      selectedSiteProp,
      defaultSelectedSite ?? null,
      onSelectedSiteChange
    );

    const [selectedApp, setSelectedApp] = useControlledState(
      selectedAppProp,
      defaultSelectedApp ?? null,
      onSelectedAppChange
    );

    const lastSelectedOwnerRef = useRef<{
      selectedApp: AppSwitcherApp;
      siteId: AppSwitcherId | undefined;
    } | null>(null);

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

    const grouped = useMemo(
      () => prepareAppSwitcherSites(sites, groupBy),
      [sites, groupBy]
    );

    const flyouts = useAppSwitcherFlyouts({
      enabled: isOpen,
      sites,
      grouped,
      onSelect: (site, app) => {
        if (site !== selectedSite) setSelectedSite(site);
        if (app !== selectedApp) setSelectedApp(app);
      },
    });

    const triggerRef = useRef<FocusableElement | null>(null);
    const searchRef = useRef<HTMLInputElement | null>(null);
    const panelRef = useDOMRef<HTMLDivElement>(ref);
    const groupRef = useRef<HTMLDivElement | null>(null);

    const panelKeyDownRef = useRef<KeyboardEventHandler<HTMLElement> | null>(
      null
    );

    const wasOpenRef = useRef(isOpen);
    const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const clearOpenTimer = () => {
      if (openTimerRef.current !== null) {
        clearTimeout(openTimerRef.current);
        openTimerRef.current = null;
      }
    };

    useEffect(() => {
      if (isDisabled) clearOpenTimer();
    }, [isDisabled]);

    useEffect(() => clearOpenTimer, []);

    const close = () => {
      requestOpen(false);
    };

    const closeFlyout = (): boolean => {
      if (flyouts.group) {
        flyouts.closeLevel('group');

        return true;
      }

      if (flyouts.site) {
        flyouts.closeLevel('site');

        return true;
      }

      return false;
    };

    useOverlay(
      {
        isOpen,
        onClose: close,
        isDismissable: true,
        shouldCloseOnBlur: false,
        isKeyboardDismissDisabled: true,
        shouldCloseOnInteractOutside: (element) => {
          // The trigger owns its own toggle, so an outside press on it must not
          // also dismiss here and arm a stale suppression flag.
          if (triggerRef.current?.contains(element)) return false;

          // Sibling controls inside the same dialog keep their own focus and
          // close the switcher through onGroupBlur without preventDefault.
          if (isInTriggerScope(element, triggerRef.current)) return false;

          return !isInNewerOverlay(element, triggerRef.current);
        },
      },
      groupRef
    );

    useIsomorphicEffect(() => {
      if (!isOpen && wasOpenRef.current) {
        const trigger = triggerRef.current;
        const active = trigger?.ownerDocument.activeElement;

        // Do not pull focus back when the close handed it to another control
        // or a newer overlay opened by the same interaction.
        const shouldRestoreFocus =
          !active ||
          active === trigger?.ownerDocument.body ||
          (active instanceof Node && groupRef.current?.contains(active));

        if (
          shouldRestoreFocus &&
          trigger instanceof HTMLElement &&
          trigger.isConnected &&
          active !== trigger
        ) {
          trigger.focus({ preventScroll: true });
        }
      }

      wasOpenRef.current = isOpen;
    }, [isOpen]);

    useEffect(() => {
      if (!isOpen) return undefined;

      const doc = triggerRef.current?.ownerDocument ?? document;
      const view = doc.defaultView ?? window;

      const onScroll = (event: Event) => {
        const target = event.target;

        if (
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement
        ) {
          return;
        }

        if (target instanceof Node && groupRef.current?.contains(target)) {
          return;
        }

        const containers = (scrollContainerRefs ?? [])
          .map((ref) => ref.current)
          .filter((element): element is HTMLElement => Boolean(element));

        const isScrollContainer =
          target instanceof HTMLElement && containers.includes(target);

        if (
          isScrollContainer ||
          target === doc ||
          target === view ||
          target === doc.documentElement ||
          target === doc.body
        ) {
          close();
        }
      };

      view.addEventListener('scroll', onScroll, true);

      return () => {
        view.removeEventListener('scroll', onScroll, true);
      };
    }, [isOpen, groupRef, scrollContainerRefs]);

    const onTriggerClick: MouseEventHandler<FocusableElement> = () => {
      requestOpen(!isOpen);
    };

    const focusTrigger = useCallback(() => {
      const trigger = triggerRef.current;

      if (!trigger?.isConnected) return;

      const doc = trigger.ownerDocument;
      const active = getActiveElement(trigger);

      const focusInsideSwitcher =
        !active ||
        active === doc.body ||
        active === doc.documentElement ||
        active === trigger ||
        trigger.contains(active) ||
        Boolean(groupRef.current?.contains(active)) ||
        (active instanceof Node && !active.isConnected);

      if (focusInsideSwitcher) trigger.focus({ preventScroll: true });
    }, []);

    const onPanelKeyDown: KeyboardEventHandler<HTMLElement> = (event) => {
      panelKeyDownRef.current?.(event);
    };

    const onTriggerKeyDown: KeyboardEventHandler<FocusableElement> = (
      event
    ) => {
      if (
        isOpen &&
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        !event.nativeEvent.isComposing
      ) {
        event.preventDefault();
        event.stopPropagation();
        close();

        return;
      }

      if (
        event.defaultPrevented ||
        event.repeat ||
        event.nativeEvent.isComposing ||
        (event.key !== 'Enter' && event.key !== ' ') ||
        hasNativeKeyboardActivation(event.currentTarget, event.key)
      ) {
        return;
      }

      event.preventDefault();
      clearOpenTimer();

      const next = !isOpen;

      openTimerRef.current = setTimeout(() => {
        openTimerRef.current = null;
        requestOpen(next);
      }, 0);
    };

    const onGroupBlur: FocusEventHandler<HTMLDivElement> = (event) => {
      if (!isOpen) return;

      const nextTarget = event.relatedTarget;

      if (nextTarget && groupRef.current?.contains(nextTarget)) return;

      // Moving focus to the trigger is handled by the trigger's own toggle.
      if (nextTarget && triggerRef.current?.contains(nextTarget)) return;

      // A remounted enclosing dialog may focus its own container; focus moving
      // to a sibling control inside the same dialog closes below.
      if (
        nextTarget instanceof HTMLElement &&
        nextTarget === triggerRef.current?.closest('[role="dialog"]')
      ) {
        return;
      }

      // A focused flyout row that this switcher unmounts itself, not an
      // external focus loss: the deliberate transfer is handled separately.
      if (
        nextTarget === null &&
        event.target instanceof Node &&
        !event.target.isConnected
      ) {
        return;
      }

      if (isInNewerOverlay(nextTarget, triggerRef.current)) return;

      close();
    };

    return (
      <>
        <AppSwitcherControl
          control={control}
          triggerProps={{
            ref: (element) => {
              triggerRef.current = element;
            },
            onClick: onTriggerClick,
            onKeyDown: onTriggerKeyDown,
            'aria-expanded': isOpen,
            'aria-disabled': isDisabled || undefined,
            'data-open': isOpen || undefined,
            'data-disabled': isDisabled || undefined,
          }}
          isOpen={isOpen}
          tooltip={tooltip}
        />
        {/* Focus is managed manually so an enclosing or newer Overlay's
            FocusScope does not fight over the active row. */}
        {isOpen && (
          <Overlay portalContainer={portalContainer} disableFocusManagement>
            <div
              ref={groupRef}
              style={{ display: 'contents' }}
              onBlur={onGroupBlur}
              onFocus={(event) => flyouts.trackPanelFocus(event.target)}
            >
              <AppSwitcherPanel
                kind="root"
                panelRef={panelRef}
                anchorRef={triggerRef}
                placement={placement}
                offset={offset}
                onPlacementChange={onPlacementChange}
                className={className}
                style={style}
                {...dataProps}
                onKeyDown={onPanelKeyDown}
              >
                <AppSwitcherContent
                  sites={sites}
                  grouped={grouped}
                  selectedSite={selectedSite}
                  selectedApp={selectedApp}
                  selectedAppOwnerSiteId={selectedAppOwnerSiteId}
                  strings={strings}
                  panelRef={panelRef}
                  searchRef={searchRef}
                  panelKeyDownRef={panelKeyDownRef}
                  openSiteKey={flyouts.site?.site.id}
                  onOpenSite={flyouts.openSite}
                  onLeaveSiteTrigger={(point) =>
                    flyouts.leaveTrigger('site', point)
                  }
                  onCloseFlyout={closeFlyout}
                  onMainInteraction={flyouts.closeAll}
                  onClose={close}
                  onTabExit={focusTrigger}
                />
              </AppSwitcherPanel>
              <AppSwitcherFlyouts
                controller={flyouts}
                grouped={grouped}
                onDismissRoot={close}
                onTabExit={focusTrigger}
              />
            </div>
          </Overlay>
        )}
      </>
    );
  }
);

AppSwitcher.displayName = 'AppSwitcher';

export type AppSwitcherProps = ComponentPropsWithRef<typeof AppSwitcher>;
