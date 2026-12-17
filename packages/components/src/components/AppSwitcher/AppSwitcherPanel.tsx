'use client';

import type {
  CSSProperties,
  HTMLAttributes,
  ReactNode,
  RefObject,
} from 'react';
import { useCallback, useEffect, useRef } from 'react';

import { clsx, useIsomorphicEffect, useLocale } from '@koobiq/react-core';
import type { FocusableElement } from '@koobiq/react-core';
import { useOverlayPosition } from '@koobiq/react-primitives';

import { utilClasses } from '../../styles/utility';
import type { PopoverPropPlacement } from '../Popover';

import s from './AppSwitcher.module.css';
import {
  parseAppSwitcherPlacement,
  readAppSwitcherPlacement,
} from './placement';
import type { AppSwitcherPlacementInfo } from './types';

type Side = AppSwitcherPlacementInfo['side'];

const { nativeScrollbar } = utilClasses;

export type AppSwitcherPanelKind = 'root' | 'site' | 'group';

export type AppSwitcherPanelProps = {
  kind: AppSwitcherPanelKind;
  panelRef: RefObject<HTMLDivElement | null>;
  anchorRef: RefObject<FocusableElement | null>;
  placement: PopoverPropPlacement;
  offset: number;
  onPlacementChange?: (info: AppSwitcherPlacementInfo) => void;
  onSideChange?: (side: Side) => void;
  children: ReactNode;
} & HTMLAttributes<HTMLDivElement>;

const slotByKind: Record<AppSwitcherPanelKind, string> = {
  root: 'app-switcher',
  site: 'app-switcher-site-flyout',
  group: 'app-switcher-group-flyout',
};

/**
 * Positioned surface shared by the root switcher panel and its flyouts.
 * Portaling and outside dismissal belong to the root `AppSwitcher`.
 */
export const AppSwitcherPanel = (props: AppSwitcherPanelProps) => {
  const {
    kind,
    panelRef,
    anchorRef,
    placement,
    offset,
    onPlacementChange,
    onSideChange,
    children,
    className,
    style,
    ...other
  } = props;

  const { direction } = useLocale();

  const { side: fallbackSide, alignment } = parseAppSwitcherPlacement(
    placement,
    direction
  );

  const {
    overlayProps,
    placement: resolvedSide,
    updatePosition,
  } = useOverlayPosition({
    targetRef: anchorRef,
    overlayRef: panelRef,
    placement,
    offset,
    isOpen: true,
    onClose: null,
    shouldFlip: true,
  });

  const isResolved = resolvedSide !== null && resolvedSide !== 'center';

  const side: Side =
    resolvedSide && resolvedSide !== 'center' ? resolvedSide : fallbackSide;

  const onPlacementChangeRef = useRef(onPlacementChange);
  const lastReportedRef = useRef<string | null>(null);

  onPlacementChangeRef.current = onPlacementChange;

  const reportPlacement = useCallback(() => {
    if (!isResolved) return;

    const trigger = anchorRef.current;
    const panel = panelRef.current;

    if (!trigger || !panel) return;

    const info = readAppSwitcherPlacement(trigger, panel, side, alignment);
    const key = JSON.stringify(info);

    if (key === lastReportedRef.current) return;

    lastReportedRef.current = key;
    onPlacementChangeRef.current?.(info);
  }, [anchorRef, panelRef, side, alignment, isResolved]);

  useIsomorphicEffect(() => {
    reportPlacement();
  });

  useEffect(() => {
    const doc = panelRef.current?.ownerDocument;
    const view = doc?.defaultView;

    if (!doc || !view) return undefined;

    let frame = 0;

    const syncGeometry = () => {
      if (frame) return;

      frame = view.requestAnimationFrame(() => {
        frame = 0;
        // setPosition inside updatePosition re-renders with matching geometry;
        // the post-commit layout effect reports placement without a stale side.
        updatePosition();
      });
    };

    // A CSS transform moves the anchor without scroll, resize, or React
    // renders, so track its rect every frame while the panel is open.
    const readAnchorGeometry = () => {
      const anchor = anchorRef.current;

      if (!anchor) return null;

      const anchorView = anchor.ownerDocument.defaultView;
      const display = anchorView?.getComputedStyle(anchor).display ?? '';

      return {
        rect: anchor.getBoundingClientRect(),
        offsetLeft: anchor instanceof HTMLElement ? anchor.offsetLeft : 0,
        offsetTop: anchor instanceof HTMLElement ? anchor.offsetTop : 0,
        isInline: display.startsWith('inline'),
      };
    };

    let anchorGeometry = readAnchorGeometry();
    let trackingFrame = 0;
    let isDisposed = false;
    let fontSwapPending = false;

    const fonts = doc.fonts;

    const handleFontsLoadingDone = () => {
      fontSwapPending = true;
    };

    fonts?.addEventListener('loadingdone', handleFontsLoadingDone);

    const trackAnchor = () => {
      if (isDisposed) return;

      trackingFrame = view.requestAnimationFrame(() => {
        trackingFrame = 0;

        if (isDisposed) return;

        const nextGeometry = readAnchorGeometry();

        if (nextGeometry) {
          const previousRect = anchorGeometry?.rect;

          const rectChanged =
            !previousRect ||
            nextGeometry.rect.top !== previousRect.top ||
            nextGeometry.rect.left !== previousRect.left ||
            nextGeometry.rect.width !== previousRect.width ||
            nextGeometry.rect.height !== previousRect.height;

          if (rectChanged) {
            const inlineLayoutShift =
              anchorGeometry !== null &&
              fontSwapPending &&
              nextGeometry.isInline &&
              nextGeometry.offsetTop === anchorGeometry.offsetTop &&
              nextGeometry.rect.top === anchorGeometry.rect.top &&
              nextGeometry.offsetLeft !== anchorGeometry.offsetLeft;

            anchorGeometry = nextGeometry;

            // Ignore horizontal layout shifts of an inline-level trigger
            // caused by a font swap inside its offset parent; other layout
            // moves, transforms, ancestor moves, and scrolls reposition the
            // panel.
            if (!inlineLayoutShift) {
              if (frame) {
                view.cancelAnimationFrame(frame);
                frame = 0;
              }

              updatePosition();
            }
          }
        }

        fontSwapPending = false;
        trackAnchor();
      });
    };

    trackAnchor();

    // Non-dismissing scrolls (inside the root panel or an unregistered
    // ancestor) still move the anchor or change clipping.
    doc.addEventListener('scroll', syncGeometry, true);
    view.addEventListener('resize', syncGeometry);

    let intersectionObserver: IntersectionObserver | undefined;

    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(syncGeometry, {
        threshold: [0, 1],
      });

      if (anchorRef.current) intersectionObserver.observe(anchorRef.current);
      if (panelRef.current) intersectionObserver.observe(panelRef.current);
    }

    return () => {
      isDisposed = true;

      if (frame) view.cancelAnimationFrame(frame);
      if (trackingFrame) view.cancelAnimationFrame(trackingFrame);

      fonts?.removeEventListener('loadingdone', handleFontsLoadingDone);
      intersectionObserver?.disconnect();
      doc.removeEventListener('scroll', syncGeometry, true);
      view.removeEventListener('resize', syncGeometry);
    };
  }, [anchorRef, panelRef, updatePosition, reportPlacement]);

  const onSideChangeRef = useRef(onSideChange);

  useEffect(() => {
    onSideChangeRef.current = onSideChange;
  }, [onSideChange]);

  useEffect(() => {
    onSideChangeRef.current?.(side);
  }, [side]);

  return (
    <div
      {...other}
      ref={panelRef}
      data-slot={slotByKind[kind]}
      data-placement={side}
      tabIndex={-1}
      className={clsx(s.base, nativeScrollbar, className)}
      style={
        {
          ...style,
          ...overlayProps.style,
          // Strip React Aria's hardcoded `z-index: 100000` so the CSS layer applies.
          zIndex: (style as CSSProperties | undefined)?.zIndex,
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
};
