'use client';

import { useEffect, useRef } from 'react';
import type { HTMLAttributes } from 'react';

import { useMutableRef } from '@koobiq/react-core';

const DWELL_TIME_TO_READ = 500;

type DwellChannel = 'pointer' | 'focus';

export type ReadInteractionOptions = {
  /** Selector for descendant controls handled separately (e.g. row delete). */
  ignoreSelector?: string;
  /**
   * Whether a keyboard read scheduled on keyup still belongs to a live
   * interaction. Checked before scheduling, so dismissals that happen before
   * keyup cancel the read while an action that completes on keyup still reads.
   */
  isReadValid?: () => boolean;
};

const KEYBOARD_ACTIVATION_SELECTOR =
  'button, a[href], [role="button"], [role="link"], [role="menuitem"], [role="option"], [role="checkbox"], [role="switch"]';

const isIgnoredControl = (target: EventTarget, selector?: string): boolean =>
  Boolean(selector && target instanceof Element && target.closest(selector));

const isKeyboardActivatable = (target: EventTarget): boolean =>
  target instanceof Element &&
  target.closest(KEYBOARD_ACTIVATION_SELECTOR) !== null &&
  target.closest('input, textarea, select') === null;

type PendingKeyboardRead = {
  key: string;
  read: () => void;
  timer: ReturnType<typeof setTimeout> | null;
  done: boolean;
  keyUpSeen: boolean;
  cancel: () => void;
};

/**
 * Marks an element as read on click or when the user dwells on it for more
 * than 500 ms. Hover and focus-within are tracked independently; the dwell is
 * measured from the start of the last channel still active when both leave.
 * Click, keydown and keyup are observed in capture so React Aria `usePress`
 * descendants that stop bubble propagation (or skip DOM click for keyboard)
 * still count. Keyboard reads are deferred until after the activation event so
 * an action that hides itself once read can still run.
 */
export function useReadInteraction(
  onRead?: () => void,
  { ignoreSelector, isReadValid }: ReadInteractionOptions = {}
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
  const isReadValidRef = useMutableRef(isReadValid);
  const pointerStartedAt = useRef<number | undefined>(undefined);
  const focusStartedAt = useRef<number | undefined>(undefined);
  const pendingKeyboardReadRef = useRef<PendingKeyboardRead | null>(null);

  useEffect(() => {
    pointerStartedAt.current = undefined;
    focusStartedAt.current = undefined;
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

  const createPendingKeyboardRead = (
    key: string,
    read: () => void,
    keyUpSeen: boolean
  ): PendingKeyboardRead => {
    const pending: PendingKeyboardRead = {
      key,
      read,
      timer: null,
      done: false,
      keyUpSeen,
      cancel: () => {
        if (pending.timer !== null) {
          clearTimeout(pending.timer);
          pending.timer = null;
        }

        if (pendingKeyboardReadRef.current === pending) {
          pendingKeyboardReadRef.current = null;
        }
      },
    };

    return pending;
  };

  const releaseKeyboardRead = (pending: PendingKeyboardRead) => {
    setTimeout(() => {
      if (pendingKeyboardReadRef.current === pending) {
        pendingKeyboardReadRef.current = null;
      }
    }, 0);
  };

  const scheduleKeyboardRead = (pending: PendingKeyboardRead) => {
    if (pending.timer !== null || pending.done) {
      return;
    }

    pending.timer = setTimeout(() => {
      pending.timer = null;

      if (pendingKeyboardReadRef.current !== pending) {
        return;
      }

      pending.done = true;

      if (pending.keyUpSeen) {
        pendingKeyboardReadRef.current = null;
      }

      pending.read();
    }, 0);
  };

  const replacePendingKeyboardRead = (
    pending: PendingKeyboardRead
  ): PendingKeyboardRead => {
    pendingKeyboardReadRef.current?.cancel();
    pendingKeyboardReadRef.current = pending;

    return pending;
  };

  return {
    onClickCapture: (event) => {
      if (isIgnoredControl(event.target, ignoreSelectorRef.current)) {
        return;
      }

      const pending = pendingKeyboardReadRef.current;

      if (pending && !pending.done) {
        scheduleKeyboardRead(pending);

        return;
      }

      onReadRef.current?.();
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

      const read = onReadRef.current;

      if (!read) {
        return;
      }

      const view = event.currentTarget.ownerDocument?.defaultView;

      if (!view) {
        return;
      }

      const key = event.key;

      const pending = replacePendingKeyboardRead(
        createPendingKeyboardRead(key, read, false)
      );

      const removeListeners = () => {
        view.removeEventListener('keyup', onKeyUp, true);
        view.removeEventListener('blur', onBlur);
      };

      const cancel = pending.cancel;

      pending.cancel = () => {
        removeListeners();
        cancel();
      };

      const onKeyUp = (upEvent: KeyboardEvent) => {
        if (upEvent.key !== key) {
          return;
        }

        removeListeners();

        if (
          upEvent.target &&
          isIgnoredControl(upEvent.target, ignoreSelectorRef.current)
        ) {
          pending.cancel();

          return;
        }

        pending.keyUpSeen = true;

        if (pending.done) {
          releaseKeyboardRead(pending);

          return;
        }

        if (isReadValidRef.current && !isReadValidRef.current()) {
          pending.cancel();

          return;
        }

        scheduleKeyboardRead(pending);
      };

      const onBlur = () => {
        pending.cancel();
      };

      view.addEventListener('keyup', onKeyUp, true);
      view.addEventListener('blur', onBlur);
    },
    onKeyUpCapture: (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') {
        return;
      }

      if (isIgnoredControl(event.target, ignoreSelectorRef.current)) {
        return;
      }

      if (pendingKeyboardReadRef.current) {
        return;
      }

      if (!isKeyboardActivatable(event.target)) {
        return;
      }

      const read = onReadRef.current;

      if (!read) {
        return;
      }

      if (isReadValidRef.current && !isReadValidRef.current()) {
        return;
      }

      const pending = replacePendingKeyboardRead(
        createPendingKeyboardRead(event.key, read, true)
      );

      scheduleKeyboardRead(pending);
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
