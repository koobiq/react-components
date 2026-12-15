import {
  addReadableToast,
  hasMountedToastProvider,
  toast,
} from '../ToastProvider/ToastProvider';

import { resolveNotificationContent } from './notificationContent';
import type { NotificationToastBridge } from './store';
import { createStore } from './store';
import type {
  NotificationCenterStore,
  NotificationCenterStoreOptions,
} from './types';

const notificationToastBridge: NotificationToastBridge = {
  show(item, { onRead, onClose }) {
    if (!hasMountedToastProvider()) {
      return null;
    }

    let read = false;

    const hasCustomIcon =
      item.icon !== undefined && item.icon !== true && item.icon !== false;

    const icon = hasCustomIcon
      ? resolveNotificationContent(item.icon, item)
      : undefined;

    const hideIcon =
      item.icon === false ||
      (hasCustomIcon && (icon === null || icon === undefined));

    const content = {
      status: item.status,
      title: resolveNotificationContent(item.title, item),
      caption: resolveNotificationContent(item.caption, item),
      action: resolveNotificationContent(item.actions, item),
      ...(hideIcon || icon !== undefined
        ? {
            props: {
              ...(hideIcon ? { hideIcon: true } : undefined),
              ...(icon !== undefined ? { icon } : undefined),
            },
          }
        : undefined),
      onClose,
    };

    return addReadableToast(content, () => {
      if (read) {
        return;
      }

      read = true;
      onRead();
    });
  },
  close(key) {
    toast.close(key);
  },
};

export const createNotificationCenterStore = (
  options?: NotificationCenterStoreOptions
): NotificationCenterStore => createStore(options, notificationToastBridge);
