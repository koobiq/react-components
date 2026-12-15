'use client';

import { forwardRef } from 'react';

import { NotificationCenterOverlay } from './NotificationCenterOverlay';
import { NotificationCenterPanel } from './NotificationCenterPanel';
import type { NotificationCenterProps } from './types';

/**
 * A notification history panel backed by a `NotificationCenterStore`.
 * With `control`, the panel opens from a trigger in a focus-trapped portal;
 * without `control`, the panel renders in place.
 */
export const NotificationCenter = forwardRef<
  HTMLDivElement,
  NotificationCenterProps
>(function NotificationCenter(props, ref) {
  if (props.control) {
    return <NotificationCenterOverlay {...props} ref={ref} />;
  }

  return <NotificationCenterPanel {...props} ref={ref} />;
});

NotificationCenter.displayName = 'NotificationCenter';
