'use client';

import { type ComponentRef, forwardRef, useCallback, useRef } from 'react';

import { deprecate } from '@koobiq/logger';
import {
  clsx,
  useDOMRef,
  useLocale,
  mergeProps,
  useBoolean,
  type FocusableElement,
} from '@koobiq/react-core';
import {
  Overlay,
  useTooltip,
  useTooltipTrigger,
  useOverlayPosition,
  useTooltipTriggerState,
} from '@koobiq/react-primitives';
import { Transition } from 'react-transition-group';

import { useOverlayArrowStyle } from '../../hooks/useOverlayArrowStyle';
import {
  SMALL_TRIGGER_ARROW_BOUNDARY_OFFSET,
  useSmallTriggerOverlayOffset,
} from '../../hooks/useSmallTriggerOverlayOffset';
import { utilClasses } from '../../styles/utility';

import s from './Tooltip.module.css';
import type { TooltipProps, TooltipRef } from './types';

/** Tooltips display informative text when users hover over or focus on. */
export const Tooltip = forwardRef<TooltipRef, TooltipProps>((props, ref) => {
  const {
    variant = 'contrast',
    // TODO: Replace `hideArrow` with an affirmative `showArrow` prop in the next major release.
    // Boolean props should default to `false`. This default is kept for compatibility.
    hideArrow = true,
    placement: placementProp = 'top',
    arrowBoundaryOffset: arrowBoundaryOffsetProp,
    closeDelay = 120,
    delay = 120,
    isDisabled: isDisabledProp,
    isOpen: isOpenProp,
    disabled,
    open,
    control,
    children,
    anchorRef,
    crossOffset: crossOffsetProp,
    defaultOpen,
    onOpenChange,
    portalContainer,
    offset: offsetProp,
    // Trigger behavior, not DOM attributes: `other` is spread onto the tooltip element below.
    trigger,
    shouldCloseOnPress,
    ...other
  } = props;

  const isOpen = isOpenProp ?? open;
  const isDisabled = isDisabledProp ?? disabled;

  if (process.env.NODE_ENV !== 'production' && 'open' in props) {
    deprecate(
      'Tooltip: the "open" prop is deprecated. Use "isOpen" prop to replace it.'
    );
  }

  if (process.env.NODE_ENV !== 'production' && 'disabled' in props) {
    deprecate(
      'Tooltip: the "disabled" prop is deprecated. Use "isDisabled" prop to replace it.'
    );
  }

  const showArrow = !hideArrow;

  const offset = showArrow || Number.isFinite(offsetProp) ? offsetProp : 4;

  const state = useTooltipTriggerState({
    delay,
    closeDelay,
    defaultOpen,
    onOpenChange,
    isOpen,
    isDisabled,
    trigger,
    shouldCloseOnPress,
    ...other,
  });

  const domRef = useDOMRef<ComponentRef<'div'>>(ref);
  const controlRef = useRef<FocusableElement>(null);
  const targetRef = anchorRef || controlRef;
  const { direction } = useLocale();

  const { triggerProps, tooltipProps: tooltipTriggerProps } = useTooltipTrigger(
    {
      delay,
      isOpen,
      isDisabled,
      closeDelay,
      defaultOpen,
      onOpenChange,
      trigger,
      shouldCloseOnPress,
      ...other,
    },
    state,
    controlRef
  );

  const openState = state.isOpen;

  const [opened, { on, off }] = useBoolean(openState);

  const {
    isActive: isSmallTriggerActive,
    smallTriggerOffset,
    notifyTargetNode,
  } = useSmallTriggerOverlayOffset({
    direction,
    isEnabled: showArrow,
    isOpen: openState || opened,
    placement: placementProp,
    targetRef,
  });

  const controlRefCallback = useCallback(
    (node: FocusableElement | null) => {
      controlRef.current = node;
      notifyTargetNode(node);
    },
    [notifyTargetNode]
  );

  const arrowBoundaryOffset = isSmallTriggerActive
    ? (arrowBoundaryOffsetProp ?? SMALL_TRIGGER_ARROW_BOUNDARY_OFFSET)
    : (arrowBoundaryOffsetProp ?? 16);

  const crossOffset = isSmallTriggerActive
    ? (crossOffsetProp ?? 0) + smallTriggerOffset
    : crossOffsetProp;

  const { overlayProps, arrowProps, placement } = useOverlayPosition({
    offset,
    crossOffset,
    isOpen: opened,
    maxHeight: 480,
    overlayRef: domRef,
    arrowBoundaryOffset,
    placement: placementProp,
    onClose: () => state.close(true),
    targetRef,
  });

  const { tooltipProps: tooltipCommonProps } = useTooltip(overlayProps, state);

  const arrowStyle = useOverlayArrowStyle({
    direction,
    placement: placementProp,
    arrowBoundaryOffset,
    arrowStyle: arrowProps.style,
    isEnabled: showArrow,
    overlayRef: domRef,
    targetRef,
  });

  const tooltipProps = mergeProps(
    {
      className: clsx(
        s.base,
        s[variant],
        isSmallTriggerActive && s.smallTrigger,
        utilClasses.typography['text-compact']
      ),
      ref: domRef,
    },
    other,
    tooltipCommonProps,
    tooltipTriggerProps
  );

  return (
    <>
      {control?.({
        ref: controlRefCallback,
        ...triggerProps,
      })}
      <Transition
        onEnter={on}
        timeout={120}
        onExited={off}
        in={openState}
        nodeRef={domRef}
        unmountOnExit
        appear
      >
        {(transition) => (
          <Overlay portalContainer={portalContainer}>
            <div
              {...tooltipProps}
              data-variant={variant}
              data-transition={transition}
              data-arrow={showArrow || undefined}
              data-placement={placement || undefined}
            >
              {showArrow && (
                <div
                  {...arrowProps}
                  style={arrowStyle}
                  className={s.arrow}
                  data-placement={placement}
                />
              )}
              <div className={s.container}>
                <div className={s.content}>{children}</div>
              </div>
            </div>
          </Overlay>
        )}
      </Transition>
    </>
  );
});

Tooltip.displayName = 'Tooltip';
