'use client';

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  CSSProperties,
  HTMLAttributes,
  KeyboardEvent,
  RefObject,
} from 'react';

import {
  clsx,
  mergeProps,
  mergeRefs,
  useDOMRef,
  useIsomorphicEffect,
  useLocale,
  useMutableRef,
} from '@koobiq/react-core';
import {
  Overlay,
  ariaHideOutside,
  useOverlay,
  useOverlayTriggerState,
} from '@koobiq/react-primitives';

import s from './NotificationCenter.module.css';
import { NotificationCenterPanel } from './NotificationCenterPanel';
import {
  getClippingRect,
  getFixedContainingBlockOrigin,
  resolveNotificationPlacement,
} from './notificationPlacement';
import type { Rect } from './notificationPlacement';
import type {
  NotificationCenterPlacementChange,
  NotificationCenterProps,
} from './types';
import { useNotificationCenter } from './useNotificationCenter';

const TOAST_REGION_SELECTOR = '[data-slot="toast-region"]';

const getViewportRect = (view: Window): Rect => ({
  left: 0,
  top: 0,
  right: view.innerWidth,
  bottom: view.innerHeight,
});

const isSamePlacement = (
  a: NotificationCenterPlacementChange,
  b: NotificationCenterPlacementChange
): boolean =>
  a.side === b.side &&
  a.alignment === b.alignment &&
  a.triggerClipped === b.triggerClipped &&
  a.triggerOutside === b.triggerOutside &&
  a.panelClipped === b.panelClipped &&
  a.panelOutside === b.panelOutside;

const containsToastRegion = (node: Node): boolean =>
  node instanceof Element &&
  (node.matches(TOAST_REGION_SELECTOR) ||
    node.querySelector(TOAST_REGION_SELECTOR) !== null);

type OverlayContentProps = NotificationCenterProps & {
  panelId: string;
  triggerRef: RefObject<HTMLElement | null>;
  onClose: () => void;
};

const NotificationCenterOverlayContent = forwardRef<
  HTMLDivElement,
  OverlayContentProps
>(function NotificationCenterOverlayContent(props, ref) {
  const {
    store,
    panelId,
    triggerRef,
    onClose,
    placement = 'end',
    onPlacementChange,
    offset = 8,
    popoverMode = false,
    stickToWindow,
    boundaryRef,
    portalContainer,
    scrollContainerRefs,
    panelHeight,
    disableAnimations,
    strings,
    timeZone,
    parseDate,
    scrolledToBottomOffset,
    'data-testid': testId,
    className,
    style,
  } = props;

  const { direction } = useLocale();
  const panelRef = useDOMRef<HTMLDivElement>(ref);
  const [panelNode, setPanelNode] = useState<HTMLDivElement | null>(null);

  const setPanelNodeRef = useCallback((node: HTMLDivElement | null) => {
    setPanelNode(node);
  }, []);

  const mergedPanelRef = useMemo(
    () => mergeRefs<HTMLDivElement>(panelRef, setPanelNodeRef),
    [panelRef, setPanelNodeRef]
  );

  const bellRef = useRef<HTMLButtonElement>(null);
  const mountedRef = useRef(false);
  const frameRef = useRef<number | null>(null);
  const positionRef = useRef<{ left: number; top: number } | null>(null);

  const lastPlacementRef = useRef<NotificationCenterPlacementChange | null>(
    null
  );

  const onPlacementChangeRef = useMutableRef(onPlacementChange);

  const [position, setPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);

  const updatePlacement = useCallback(() => {
    frameRef.current = null;

    if (!mountedRef.current) {
      return;
    }

    const trigger = triggerRef.current;
    const panel = panelRef.current;

    if (!trigger?.isConnected || !panel?.isConnected) {
      return;
    }

    const view = panel.ownerDocument.defaultView;

    if (!view) {
      return;
    }

    const viewport = getViewportRect(view);
    const panelRect = panel.getBoundingClientRect();
    const boundary = boundaryRef?.current?.getBoundingClientRect();
    const fixedOrigin = getFixedContainingBlockOrigin(panel);

    const { left, top, change } = resolveNotificationPlacement({
      anchor: trigger.getBoundingClientRect(),
      panel: { width: panelRect.width, height: panelRect.height },
      viewport,
      triggerClip: getClippingRect(trigger, viewport),
      panelClip: getClippingRect(panel, viewport, { fixed: true }),
      direction,
      placement,
      popoverMode,
      offset,
      stickToWindow,
      boundary,
    });

    const localLeft = left - fixedOrigin.left;
    const localTop = top - fixedOrigin.top;

    if (
      positionRef.current?.left !== localLeft ||
      positionRef.current?.top !== localTop
    ) {
      positionRef.current = { left: localLeft, top: localTop };
      setPosition({ left: localLeft, top: localTop });
    }

    const previous = lastPlacementRef.current;

    if (!previous || !isSamePlacement(previous, change)) {
      lastPlacementRef.current = change;
      onPlacementChangeRef.current?.(change);
    }
  }, [
    boundaryRef,
    direction,
    offset,
    onPlacementChangeRef,
    panelRef,
    placement,
    popoverMode,
    stickToWindow,
    triggerRef,
  ]);

  const updatePlacementRef = useMutableRef(updatePlacement);

  const cancelScheduledPlacement = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }, []);

  const scheduleUpdatePlacement = useCallback(() => {
    if (!mountedRef.current || frameRef.current !== null) {
      return;
    }

    const frameId = requestAnimationFrame(() => {
      // Ignore a frame that was cancelled or superseded by a sync measurement.
      if (frameRef.current !== frameId) {
        return;
      }

      frameRef.current = null;
      updatePlacementRef.current();
    });

    frameRef.current = frameId;
  }, [updatePlacementRef]);

  // Tie layout, initial focus and cleanup to the mounted portal panel node;
  // reactive placement changes below never steal focus from another control.
  useIsomorphicEffect(() => {
    if (!panelNode) {
      return;
    }

    mountedRef.current = true;
    cancelScheduledPlacement();
    updatePlacementRef.current();
    bellRef.current?.focus({ preventScroll: true });

    return () => {
      mountedRef.current = false;
      cancelScheduledPlacement();
    };
  }, [cancelScheduledPlacement, panelNode, updatePlacementRef]);

  useIsomorphicEffect(() => {
    cancelScheduledPlacement();
    updatePlacement();
  }, [cancelScheduledPlacement, updatePlacement]);

  // Re-measure when layout-affecting props or panel styles change while open.
  useIsomorphicEffect(() => {
    scheduleUpdatePlacement();
  }, [
    panelHeight,
    className,
    style,
    stickToWindow,
    boundaryRef,
    scheduleUpdatePlacement,
  ]);

  // Size observers only re-measure placement; external scroll dismissal is wired separately.
  useEffect(() => {
    const panel = panelNode;
    const trigger = triggerRef.current;

    if (!panel || !trigger) {
      return;
    }

    const doc = panel.ownerDocument;
    const view = doc.defaultView;

    if (!view) {
      return;
    }

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(scheduleUpdatePlacement)
        : null;

    const observedRegions = new Set<Element>();

    const observeRegion = (region: Element) => {
      if (!observedRegions.has(region)) {
        observedRegions.add(region);
        observer?.observe(region);
      }
    };

    const forgetRegion = (region: Element) => {
      if (observedRegions.delete(region)) {
        observer?.unobserve(region);
      }
    };

    observer?.observe(panel);
    observer?.observe(trigger);

    const boundary = boundaryRef?.current;

    if (boundary) {
      observer?.observe(boundary);
    }

    doc.querySelectorAll(TOAST_REGION_SELECTOR).forEach(observeRegion);

    const mutationObserver = new MutationObserver((records) => {
      let changed = false;

      for (const record of records) {
        record.addedNodes.forEach((node) => {
          if (containsToastRegion(node)) {
            changed = true;

            if (
              node instanceof Element &&
              node.matches(TOAST_REGION_SELECTOR)
            ) {
              observeRegion(node);
            }

            if (node instanceof Element) {
              node
                .querySelectorAll(TOAST_REGION_SELECTOR)
                .forEach(observeRegion);
            }
          }
        });

        record.removedNodes.forEach((node) => {
          if (containsToastRegion(node)) {
            changed = true;

            if (node instanceof Element) {
              if (node.matches(TOAST_REGION_SELECTOR)) forgetRegion(node);

              node
                .querySelectorAll(TOAST_REGION_SELECTOR)
                .forEach(forgetRegion);
            }
          }
        });
      }

      if (changed) {
        scheduleUpdatePlacement();
      }
    });

    mutationObserver.observe(doc.body, { childList: true, subtree: true });

    if (portalContainer && portalContainer !== doc.body) {
      mutationObserver.observe(portalContainer, {
        childList: true,
        subtree: true,
      });
    }

    view.addEventListener('resize', scheduleUpdatePlacement);

    return () => {
      observer?.disconnect();
      mutationObserver.disconnect();
      view.removeEventListener('resize', scheduleUpdatePlacement);
      observedRegions.clear();
    };
  }, [
    boundaryRef,
    panelNode,
    portalContainer,
    scheduleUpdatePlacement,
    triggerRef,
  ]);

  // External page and explicitly registered scrolls dismiss the panel; the
  // panel's own list scroll never does.
  useEffect(() => {
    const panel = panelNode;

    if (!panel) {
      return;
    }

    const doc = panel.ownerDocument;
    const view = doc.defaultView;

    if (!view) {
      return;
    }

    let lastScrollEvent: Event | null = null;

    const onViewportScroll = (event: Event) => {
      if (!mountedRef.current || event === lastScrollEvent) {
        return;
      }

      lastScrollEvent = event;

      if (event.target instanceof Node && panel.contains(event.target)) {
        scheduleUpdatePlacement();

        return;
      }

      if (
        event.target instanceof Element &&
        scrollContainerRefs?.some(
          (scrollRef) => scrollRef.current === event.target
        )
      ) {
        onClose();

        return;
      }

      if (
        !(event.target instanceof Element) ||
        event.target === doc.documentElement ||
        event.target === doc.body
      ) {
        onClose();
      }
    };

    // React Aria's useInteractOutside skips [data-react-aria-top-layer] (toasts),
    // while a toast click is an explicit outside dismissal for the panel.
    const onDocumentClick = (event: Event) => {
      if (!mountedRef.current || !(event.target instanceof Element)) {
        return;
      }

      if (
        !panel.contains(event.target) &&
        event.target.closest(TOAST_REGION_SELECTOR)
      ) {
        onClose();
      }
    };

    const shadowRoots = new Set<ShadowRoot>();

    // Scroll events do not cross shadow boundaries, so observe the root of
    // each registered container that lives inside a shadow tree.
    scrollContainerRefs?.forEach((scrollRef) => {
      const root = scrollRef.current?.getRootNode();

      if (root instanceof ShadowRoot && !shadowRoots.has(root)) {
        shadowRoots.add(root);
        root.addEventListener('scroll', onViewportScroll, true);
      }
    });

    view.addEventListener('scroll', onViewportScroll, true);
    doc.addEventListener('scroll', onViewportScroll, true);
    doc.addEventListener('click', onDocumentClick, true);

    return () => {
      shadowRoots.forEach((root) =>
        root.removeEventListener('scroll', onViewportScroll, true)
      );

      view.removeEventListener('scroll', onViewportScroll, true);
      doc.removeEventListener('scroll', onViewportScroll, true);
      doc.removeEventListener('click', onDocumentClick, true);
    };
  }, [onClose, panelNode, scheduleUpdatePlacement, scrollContainerRefs]);

  const { overlayProps } = useOverlay(
    {
      isOpen: true,
      isDismissable: true,
      onClose,
      // Activating the trigger while open is handled by the trigger itself.
      shouldCloseOnInteractOutside: (element) =>
        !triggerRef.current?.contains(element),
    },
    panelRef
  );

  // Compose with an enclosing modal's ariaHideOutside (e.g. SidePanel) without
  // making the background inert: outside pointer dismissal stays available.
  useIsomorphicEffect(() => {
    if (!panelNode) {
      return;
    }

    return ariaHideOutside([panelNode]);
  }, [panelNode]);

  const { onKeyDown: onOverlayKeyDown, ...restOverlayProps } =
    overlayProps as HTMLAttributes<HTMLDivElement>;

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      // Do not spend an Escape that a nested widget already handled.
      if (event.key === 'Escape' && event.defaultPrevented) {
        event.stopPropagation();

        return;
      }

      onOverlayKeyDown?.(event);
    },
    [onOverlayKeyDown]
  );

  const panelStyle = useMemo<CSSProperties>(
    () => ({
      ...style,
      ...(position
        ? { left: `${position.left}px`, top: `${position.top}px` }
        : undefined),
    }),
    [position, style]
  );

  return (
    <Overlay portalContainer={portalContainer} shouldContainFocus>
      <NotificationCenterPanel
        ref={mergedPanelRef}
        {...mergeProps(restOverlayProps, { onKeyDown })}
        store={store}
        panelHeight={panelHeight}
        disableAnimations={disableAnimations}
        strings={strings}
        timeZone={timeZone}
        parseDate={parseDate}
        scrolledToBottomOffset={scrolledToBottomOffset}
        data-testid={testId}
        panelId={panelId}
        bellRef={bellRef}
        onClose={onClose}
        className={clsx(s.overlay, popoverMode && s.popover, className)}
        style={panelStyle}
        data-open
        data-popover={popoverMode || undefined}
      />
    </Overlay>
  );
});

NotificationCenterOverlayContent.displayName =
  'NotificationCenterOverlayContent';

export const NotificationCenterOverlay = forwardRef<
  HTMLDivElement,
  NotificationCenterProps
>(function NotificationCenterOverlay(props, ref) {
  const {
    store,
    control,
    isOpen,
    defaultOpen,
    onOpenChange,
    isDisabled = false,
  } = props;

  const snapshot = useNotificationCenter(store);
  const state = useOverlayTriggerState({ isOpen, defaultOpen, onOpenChange });
  const openState = state.isOpen;
  const [dismissedWhileDisabled, setDismissedWhileDisabled] = useState(false);

  const visibleOpen = openState && !isDisabled && !dismissedWhileDisabled;

  const triggerRef = useRef<HTMLElement | null>(null);
  const panelId = useId();
  const pendingOpenRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasVisibleOpenRef = useRef(visibleOpen);

  const cancelPendingOpen = useCallback(() => {
    if (pendingOpenRef.current !== null) {
      clearTimeout(pendingOpenRef.current);
      pendingOpenRef.current = null;
    }
  }, []);

  // Disabling hides the panel immediately, cancels a queued keyboard open and
  // requests close once per open episode. If a controlled parent keeps a stale
  // `isOpen`, the latch holds until the parent clears it to `false`.
  useEffect(() => {
    if (isDisabled) {
      cancelPendingOpen();
    }

    if (!openState) {
      if (dismissedWhileDisabled) {
        setDismissedWhileDisabled(false);
      }

      return;
    }

    if (isDisabled && !dismissedWhileDisabled) {
      setDismissedWhileDisabled(true);
      state.close();
    }
  }, [
    cancelPendingOpen,
    dismissedWhileDisabled,
    isDisabled,
    openState,
    state.close,
  ]);

  useEffect(() => cancelPendingOpen, [cancelPendingOpen]);

  // On an accepted close (Escape, close button, scroll or toast click), return
  // focus to the live enabled trigger — even when opened programmatically.
  // Synchronous layout focus runs before FocusScope's RAF so a programmatic
  // opener is not restored instead, and never steals focus moved elsewhere.
  useIsomorphicEffect(() => {
    const wasOpen = wasVisibleOpenRef.current;

    wasVisibleOpenRef.current = visibleOpen;

    if (!wasOpen || visibleOpen || isDisabled) {
      return;
    }

    const doc = triggerRef.current?.ownerDocument ?? document;
    const active = doc.activeElement;

    if (
      active !== doc.body &&
      !(active instanceof Element && active.closest(TOAST_REGION_SELECTOR))
    ) {
      return;
    }

    const trigger = triggerRef.current;

    if (
      !trigger?.isConnected ||
      trigger.hasAttribute('disabled') ||
      trigger.getAttribute('aria-disabled') === 'true'
    ) {
      return;
    }

    trigger.focus({ preventScroll: true });
  }, [isDisabled, visibleOpen]);

  const setTriggerRef = useCallback((node: HTMLElement | null) => {
    triggerRef.current = node;
  }, []);

  const onClick = useCallback(
    (event: React.MouseEvent<Element>) => {
      if (isDisabled) {
        event.preventDefault();
        event.stopPropagation();

        return;
      }

      if (event.defaultPrevented || state.isOpen) {
        return;
      }

      state.open();
    },
    [isDisabled, state.isOpen, state.open]
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<Element>) => {
      if (
        isDisabled ||
        event.defaultPrevented ||
        event.repeat ||
        (event.key !== 'Enter' && event.key !== ' ')
      ) {
        return;
      }

      // Native buttons activate via their own synthesized click.
      if (
        event.currentTarget.tagName === 'BUTTON' ||
        event.target !== event.currentTarget
      ) {
        return;
      }

      event.preventDefault();

      if (pendingOpenRef.current !== null) {
        return;
      }

      pendingOpenRef.current = setTimeout(() => {
        pendingOpenRef.current = null;
        state.open();
      }, 0);
    },
    [isDisabled, state.open]
  );

  const controlProps = {
    ref: setTriggerRef,
    'aria-expanded': visibleOpen,
    'aria-controls': visibleOpen ? panelId : undefined,
    'aria-haspopup': 'dialog' as const,
    'aria-disabled': isDisabled || undefined,
    'data-open': visibleOpen || undefined,
    'data-disabled': isDisabled || undefined,
    onClick,
    onKeyDown,
  };

  return (
    <>
      {control?.(controlProps, {
        isOpen: visibleOpen,
        unreadCount: snapshot.unreadCount,
      })}
      {visibleOpen && (
        <NotificationCenterOverlayContent
          {...props}
          ref={ref}
          panelId={panelId}
          triggerRef={triggerRef}
          onClose={state.close}
        />
      )}
    </>
  );
});

NotificationCenterOverlay.displayName = 'NotificationCenterOverlay';
