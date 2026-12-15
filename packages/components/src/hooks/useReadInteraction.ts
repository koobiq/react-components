'use client';

import { useEffect, useRef } from 'react';
import type { HTMLAttributes } from 'react';

import { useMutableRef } from '@koobiq/react-core';

const DWELL_TIME_TO_READ = 500;

type DwellChannel = 'pointer' | 'focus';

export type ReadInteractionOptions = {
  /** Selector for descendant controls handled separately (e.g. row delete). */
  ignoreSelector?: string;
};

const KEYBOARD_ACTIVATION_SELECTOR =
  'button, a[href], [role="button"], [role="link"], [role="menuitem"], [role="option"], [role="checkbox"], [role="switch"]';

const isIgnoredControl = (target: EventTarget, selector?: string): boolean =>
  Boolean(selector && target instanceof Element && target.closest(selector));

const isKeyboardActivatable = (target: EventTarget): boolean =>
  target instanceof Element &&
  target.closest(KEYBOARD_ACTIVATION_SELECTOR) !== null &&
  target.closest('input, textarea, select') === null;

/**
 * Marks an element as read on click or when the user dwells on it for more
 * than 500 ms. Hover and focus-within are tracked independently; the dwell is
 * measured from the start of the last channel still active when both leave.
 * Click, keydown and keyup are observed in capture so React Aria `usePress`
 * descendants that stop bubble propagation (or skip DOM click for keyboard)
 * still count; keydown runs before its document-capture keyup action handler.
 */
export function useReadInteraction(
  onRead?: () => void,
  { ignoreSelector }: ReadInteractionOptions = {}
): Pick<
  HTMLAttributes<HTMLElement>,
  | 'onClickCapture'
  | 'onKeyDownCapture'
  | 'onKeyUpCapture'
  | 'onPointerEnter'
  | 'onPointerLeave'
  | 'onFocus'
  | 'onBlur'
> {
  const onReadRef = useMutableRef(onRead);
  const ignoreSelectorRef = useMutableRef(ignoreSelector);
  const pointerStartedAt = useRef<number | undefined>(undefined);
  const focusStartedAt = useRef<number | undefined>(undefined);
  const keyboardClickRef = useRef(false);

  useEffect(() => {
    if (!onRead) {
      pointerStartedAt.current = undefined;
      focusStartedAt.current = undefined;
      keyboardClickRef.current = false;
    }
  }, [onRead]);

  if (!onRead) {
    return {};
  }

  const startDwell = (channel: DwellChannel) => {
    if (channel === 'pointer') {
      pointerStartedAt.current ??= Date.now();
    } else {
      focusStartedAt.current ??= Date.now();
    }
  };

  const endDwell = (channel: DwellChannel) => {
    const startedAt =
      pointerStartedAt.current === undefined
        ? focusStartedAt.current
        : focusStartedAt.current === undefined
          ? pointerStartedAt.current
          : Math.min(pointerStartedAt.current, focusStartedAt.current);

    if (channel === 'pointer') {
      pointerStartedAt.current = undefined;
    } else {
      focusStartedAt.current = undefined;
    }

    // The other channel is still active, so the user has not left yet.
    if (
      pointerStartedAt.current !== undefined ||
      focusStartedAt.current !== undefined
    ) {
      return;
    }

    if (
      startedAt !== undefined &&
      Date.now() - startedAt > DWELL_TIME_TO_READ
    ) {
      onReadRef.current?.();
    }
  };

  return {
    onClickCapture: (event) => {
      if (!isIgnoredControl(event.target, ignoreSelectorRef.current)) {
        keyboardClickRef.current = event.detail === 0;
        onReadRef.current?.();
      }
    },
    onKeyDownCapture: (event) => {
      if (
        event.repeat ||
        (event.key !== 'Enter' && event.key !== ' ') ||
        isIgnoredControl(event.target, ignoreSelectorRef.current) ||
        !isKeyboardActivatable(event.target)
      ) {
        return;
      }

      onReadRef.current?.();
    },
    onKeyUpCapture: (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') {
        return;
      }

      if (isIgnoredControl(event.target, ignoreSelectorRef.current)) {
        return;
      }

      if (keyboardClickRef.current) {
        keyboardClickRef.current = false;

        return;
      }

      if (isKeyboardActivatable(event.target)) {
        onReadRef.current?.();
      }
    },
    onPointerEnter: (event) => {
      if (event.pointerType === 'touch') {
        return;
      }

      startDwell('pointer');
    },
    onPointerLeave: (event) => {
      if (event.pointerType === 'touch') {
        return;
      }

      endDwell('pointer');
    },
    onFocus: () => {
      startDwell('focus');
    },
    onBlur: (event) => {
      const { currentTarget, relatedTarget } = event;

      if (
        relatedTarget instanceof Node &&
        currentTarget.contains(relatedTarget)
      ) {
        return;
      }

      endDwell('focus');
    },
  };
}
