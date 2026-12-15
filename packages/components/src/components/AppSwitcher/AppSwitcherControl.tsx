'use client';

import type { FocusEvent, MouseEvent, PointerEvent, ReactNode } from 'react';
import { useRef, useState } from 'react';

import { useIsomorphicEffect, type FocusableElement } from '@koobiq/react-core';

import { Tooltip } from '../Tooltip';

import type { AppSwitcherControlProps, AppSwitcherPropControl } from './types';

export type AppSwitcherControlComponentProps = {
  /** Render function of the focusable trigger element. */
  control: AppSwitcherPropControl;
  /** Props that bind the switcher to the trigger element. */
  triggerProps: AppSwitcherControlProps;
  /** Whether the panel is open. */
  isOpen: boolean;
  /** Tooltip content composed on the same trigger. */
  tooltip?: ReactNode;
};

/**
 * Renders the caller's trigger control, optionally wrapped in `Tooltip`.
 * This is the only module that integrates `Tooltip`; the root `AppSwitcher`
 * keeps the trigger open/close semantics.
 */
export const AppSwitcherControl = (
  props: AppSwitcherControlComponentProps
): ReactNode => {
  const { control, triggerProps, isOpen, tooltip } = props;

  if (tooltip === undefined) {
    return control(triggerProps, { isOpen });
  }

  return <TooltipOnControl {...props} />;
};

AppSwitcherControl.displayName = 'AppSwitcherControl';

/**
 * Composes the caller's control with `Tooltip` on one element and suppresses
 * the tooltip while the panel is open and across the focus restoration that
 * follows a close. Suppression lifts on the next fresh pointer entry or a
 * later independent keyboard focus, never on the restoring focus event.
 */
const TooltipOnControl = (
  props: AppSwitcherControlComponentProps
): ReactNode => {
  const { control, triggerProps, isOpen, tooltip } = props;

  const [isSuppressed, setIsSuppressed] = useState(isOpen);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  const restorationFocusPendingRef = useRef(false);
  const previousIsOpenRef = useRef(isOpen);

  useIsomorphicEffect(() => {
    const previousIsOpen = previousIsOpenRef.current;

    if (isOpen && !previousIsOpen) {
      // A press closes the tooltip through React Aria's own handler, but an
      // external controlled open has no press: the suppressed overlay prop
      // closes a hover-opened tooltip that nothing else would dismiss and
      // clears any stored open request so it cannot resurface after closing.
      setIsSuppressed(true);
      setTooltipOpen(false);
    }

    if (!isOpen && previousIsOpen) {
      // The root returns focus to the trigger on close; the restoring focus
      // event must neither show the tooltip nor lift the suppression. The
      // microtask clears the marker when no restoring focus event fired
      // (the trigger already had focus), so a later independent focus works.
      restorationFocusPendingRef.current = true;

      queueMicrotask(() => {
        restorationFocusPendingRef.current = false;
      });
    }

    previousIsOpenRef.current = isOpen;
  }, [isOpen]);

  return (
    <Tooltip
      isOpen={tooltipOpen && !isSuppressed}
      onOpenChange={setTooltipOpen}
      control={(tooltipTriggerProps) => {
        const { ref: tooltipRef, ...tooltipTrigger } = tooltipTriggerProps;

        const gatedTooltipTrigger = {
          ...tooltipTrigger,
          onFocus: (event: FocusEvent<Element>) => {
            // While the panel is open the tooltip stays suppressed; the
            // restoring focus event is consumed below without forwarding.
            if (isOpen) return;

            if (restorationFocusPendingRef.current) {
              restorationFocusPendingRef.current = false;

              return;
            }

            if (isSuppressed) {
              setIsSuppressed(false);
            }

            tooltipTrigger.onFocus?.(event);
          },
          // `useHover` attaches pointer handlers where `PointerEvent` exists
          // and mouse handlers in test environments, so gate both entries.
          onPointerEnter: (event: PointerEvent<Element>) => {
            if (isOpen) return;

            if (isSuppressed) {
              setIsSuppressed(false);
            }

            tooltipTrigger.onPointerEnter?.(event);
          },
          onMouseEnter: (event: MouseEvent<Element>) => {
            if (isOpen) return;

            if (isSuppressed) {
              setIsSuppressed(false);
            }

            tooltipTrigger.onMouseEnter?.(event);
          },
        };

        return control(
          {
            ...triggerProps,
            ...gatedTooltipTrigger,
            'aria-expanded': triggerProps['aria-expanded'],
            'aria-disabled': triggerProps['aria-disabled'],
            ref: (element: FocusableElement | null) => {
              tooltipRef?.(element);
              triggerProps.ref(element);
            },
            onClick: (event) => {
              setIsSuppressed(true);
              setTooltipOpen(false);

              gatedTooltipTrigger.onClick?.(event);
              triggerProps.onClick?.(event);
            },
            onKeyDown: (event) => {
              setIsSuppressed(true);
              setTooltipOpen(false);

              gatedTooltipTrigger.onKeyDown?.(event);
              triggerProps.onKeyDown?.(event);
            },
          },
          { isOpen }
        );
      }}
    >
      {tooltip}
    </Tooltip>
  );
};

TooltipOnControl.displayName = 'TooltipOnControl';
