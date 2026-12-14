'use client';

import { useEffect, useRef, useState } from 'react';

import type { AppSwitcherBaseProps } from './types';

type AppSwitcherOpenProps = Pick<
  AppSwitcherBaseProps,
  'isOpen' | 'defaultOpen' | 'onOpenChange' | 'isDisabled'
>;

/**
 * Manages the open state of `AppSwitcher`. A controlled `isOpen` that stays
 * `true` after disabling is treated as dismissed until it goes through a real
 * `false → true` transition.
 */
export const useAppSwitcherOpen = ({
  isOpen: isOpenProp,
  defaultOpen = false,
  onOpenChange,
  isDisabled = false,
}: AppSwitcherOpenProps): {
  isOpen: boolean;
  requestOpen: (next: boolean) => void;
} => {
  const isControlled = isOpenProp !== undefined;

  const [uncontrolledOpen, setUncontrolledOpen] = useState(
    () => !isDisabled && defaultOpen
  );

  const [dismissedWhileDisabled, setDismissedWhileDisabled] = useState(false);
  const [previousIsOpenProp, setPreviousIsOpenProp] = useState(isOpenProp);
  const uncontrolledOpenRef = useRef(uncontrolledOpen);

  uncontrolledOpenRef.current = uncontrolledOpen;

  if (isControlled && previousIsOpenProp !== isOpenProp) {
    setPreviousIsOpenProp(isOpenProp);

    if (dismissedWhileDisabled && !isOpenProp) {
      setDismissedWhileDisabled(false);
    }
  }

  const isOpen = Boolean(
    !isDisabled &&
    (isControlled ? !dismissedWhileDisabled && isOpenProp : uncontrolledOpen)
  );

  const wasOpenRef = useRef(isOpen);
  const notifiedDisableRef = useRef(false);
  const onOpenChangeRef = useRef(onOpenChange);

  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  useEffect(() => {
    if (isDisabled) {
      if (wasOpenRef.current && !notifiedDisableRef.current) {
        notifiedDisableRef.current = true;
        onOpenChangeRef.current?.(false);
      }

      if (!isControlled) {
        setUncontrolledOpen(false);
      } else if (isOpenProp) {
        setDismissedWhileDisabled(true);
      }
    } else {
      notifiedDisableRef.current = false;
    }

    wasOpenRef.current = isOpen;
  }, [isControlled, isDisabled, isOpen, isOpenProp]);

  const requestOpen = (next: boolean) => {
    if (next && isDisabled) return;

    if (isControlled) {
      if (dismissedWhileDisabled) setDismissedWhileDisabled(false);
      if (next !== isOpenProp) onOpenChangeRef.current?.(next);
    } else {
      if (next !== uncontrolledOpenRef.current) {
        uncontrolledOpenRef.current = next;
        onOpenChangeRef.current?.(next);
      }

      setUncontrolledOpen(next);
    }
  };

  return { isOpen, requestOpen };
};
