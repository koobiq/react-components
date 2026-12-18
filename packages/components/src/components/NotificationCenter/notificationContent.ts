import type { ReactNode } from 'react';

import type {
  NotificationCenterContent,
  NotificationCenterEntry,
} from './types';

export const resolveNotificationContent = (
  content: NotificationCenterContent,
  item: NotificationCenterEntry
): ReactNode => (typeof content === 'function' ? content(item) : content);
