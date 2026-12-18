import type { ToastContentProps } from './components/Toast/types';

// Keyed by the exact queued content object so independent toasts never share
// a read callback and nothing leaks onto the DOM props.
const toastReadHandlers = new WeakMap<ToastContentProps, () => void>();

export const registerToastReadHandler = (
  content: ToastContentProps,
  onRead: () => void
): void => {
  toastReadHandlers.set(content, onRead);
};

export const getToastReadHandler = (
  content: ToastContentProps
): (() => void) | undefined => toastReadHandlers.get(content);
