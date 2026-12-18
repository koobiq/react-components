'use client';

import { forwardRef } from 'react';
import type { Ref } from 'react';

import { useIsomorphicEffect } from '@koobiq/react-core';
import { useToastQueue } from '@koobiq/react-primitives';

import { ToastRegion } from './components';
import type { ToastContentProps } from './components';
import type { ToastOptions } from './KbqToastQueue';
import { ToastQueue } from './KbqToastQueue';
import { registerToastReadHandler } from './toastReadHandlers';
import type { ToastProviderComponent, ToastProviderProps } from './types';

let globalToastQueue: ToastQueue<ToastContentProps> | null = null;
let mountedProviders = 0;

const MIN_TIMEOUT = 5000;

export const getToastQueue = () => {
  if (!globalToastQueue) {
    globalToastQueue = new ToastQueue();
  }

  return globalToastQueue;
};

/** Internal lifecycle check for NotificationCenter; not exported publicly. */
export const hasMountedToastProvider = () => mountedProviders > 0;

const enqueue = (props: ToastContentProps & ToastOptions): string | null => {
  if (!globalToastQueue) {
    return null;
  }

  return globalToastQueue.add(props, {
    timeout:
      props.timeout === Infinity
        ? undefined
        : Math.max(props.timeout || MIN_TIMEOUT, MIN_TIMEOUT),
    onClose: props.onClose,
    id: props.id,
  });
};

const add = ({ ...props }: ToastContentProps & ToastOptions) => enqueue(props);

/** Internal opt-in read seam for NotificationCenter; not exported publicly. */
export const addReadableToast = (
  content: ToastContentProps & ToastOptions,
  onRead: () => void
): string | null => {
  if (!globalToastQueue || !hasMountedToastProvider()) {
    return null;
  }

  const props = { ...content };

  registerToastReadHandler(props, onRead);

  return enqueue(props);
};

const close = (key: string) => {
  if (!globalToastQueue) {
    return;
  }

  globalToastQueue?.close(key);
};

const clear = () => {
  if (!globalToastQueue) {
    return;
  }

  globalToastQueue?.clear();
};

const resumeAll = () => {
  if (!globalToastQueue) {
    return;
  }

  globalToastQueue?.resumeAll();
};

const pauseAll = () => {
  if (!globalToastQueue) {
    return;
  }

  globalToastQueue?.pauseAll();
};

const closeAll = () => {
  if (!globalToastQueue) {
    return;
  }

  [...globalToastQueue.visibleToasts].forEach((toast) => {
    close(toast.key);
  });
};

const getToasts = () => {
  if (!globalToastQueue) {
    return null;
  }

  return globalToastQueue.visibleToasts;
};

export const toast = {
  add,
  close,
  clear,
  closeAll,
  resumeAll,
  pauseAll,
  getToasts,
};

function ToastProviderRender(
  props: ToastProviderProps,
  ref: Ref<HTMLDivElement>
) {
  const state = useToastQueue(getToastQueue());

  useIsomorphicEffect(() => {
    mountedProviders += 1;

    return () => {
      mountedProviders -= 1;
    };
  }, []);

  return <ToastRegion {...props} ref={ref} state={state} />;
}

/**
 * Toasts are temporary notifications that provide concise feedback about an
 * action or event.
 */
export const ToastProvider = forwardRef(
  ToastProviderRender
) as ToastProviderComponent;
