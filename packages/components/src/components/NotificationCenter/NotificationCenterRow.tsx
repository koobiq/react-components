'use client';

import { memo, useCallback } from 'react';
import type { ReactNode, SVGProps } from 'react';

import { clsx } from '@koobiq/react-core';
import {
  IconCircleCheck16,
  IconCircleInfo16,
  IconCircleXs16,
  IconTrash16,
  IconTriangleExclamation16,
} from '@koobiq/react-icons';

import { useReadInteraction } from '../../hooks/useReadInteraction';
import { utilClasses } from '../../styles/utility';
import { IconButton } from '../IconButton';
import type { ToastPropStatus } from '../ToastProvider/types';

import s from './NotificationCenter.module.css';
import { resolveNotificationContent } from './notificationContent';
import type {
  NotificationCenterEntry,
  NotificationCenterStrings,
} from './types';

const iconProps: SVGProps<SVGSVGElement> = {
  focusable: false,
  'aria-hidden': true,
};

const statusIcons: Record<ToastPropStatus, ReactNode> = {
  info: <IconCircleInfo16 {...iconProps} />,
  success: <IconCircleCheck16 {...iconProps} />,
  warning: <IconTriangleExclamation16 {...iconProps} />,
  error: <IconTriangleExclamation16 {...iconProps} />,
};

const statusClasses: Record<ToastPropStatus, string> = {
  info: s.statusInfo,
  success: s.statusSuccess,
  warning: s.statusWarning,
  error: s.statusError,
};

export type NotificationCenterRowProps = {
  item: NotificationCenterEntry;
  time: string;
  strings: NotificationCenterStrings;
  onRead(item: NotificationCenterEntry): void;
  onRemove(item: NotificationCenterEntry): void;
};

export const NotificationCenterRow = memo(function NotificationCenterRow({
  item,
  time,
  strings,
  onRead,
  onRemove,
}: NotificationCenterRowProps) {
  const {
    icon,
    title,
    caption,
    content,
    actions,
    read,
    status = 'info',
  } = item;

  const resolvedTitle = resolveNotificationContent(title, item);

  const hasTitle =
    resolvedTitle !== null &&
    resolvedTitle !== undefined &&
    resolvedTitle !== false &&
    resolvedTitle !== '';

  const hasCaption =
    typeof caption === 'function' ||
    (caption !== null &&
      caption !== undefined &&
      caption !== false &&
      caption !== '');

  const hasContent =
    typeof content === 'function' ||
    (content !== null &&
      content !== undefined &&
      content !== false &&
      content !== '');

  const hasActions =
    typeof actions === 'function' ||
    (actions !== null &&
      actions !== undefined &&
      actions !== false &&
      actions !== '');

  const handleRead = useCallback(() => {
    onRead(item);
  }, [item, onRead]);

  const handleRemove = useCallback(() => {
    onRemove(item);
  }, [item, onRemove]);

  const readHandlers = useReadInteraction(read ? undefined : handleRead, {
    ignoreSelector: '[data-testid="kbq-notification-item-remove-button"]',
  });

  const hasDefaultIcon = icon === undefined || icon === true;

  const customIcon =
    !hasDefaultIcon && icon !== false
      ? resolveNotificationContent(icon, item)
      : null;

  const showIcon = hasDefaultIcon || Boolean(customIcon);

  return (
    <div
      data-testid="kbq-notification-item"
      data-status={status}
      data-read={read || undefined}
      className={s.row}
      {...readHandlers}
    >
      {showIcon && (
        <div
          data-slot="notification-center-row-icon"
          className={clsx(s.rowIcon, hasDefaultIcon && statusClasses[status])}
        >
          {hasDefaultIcon ? statusIcons[status] : customIcon}
        </div>
      )}

      <div className={s.rowContent}>
        {hasTitle && (
          <div
            className={clsx(
              s.rowTitle,
              (hasCaption || hasContent) && s.rowTitleWithContent
            )}
          >
            {typeof resolvedTitle === 'string' ||
            typeof resolvedTitle === 'number' ? (
              <p
                data-testid="kbq-notification-item-title"
                className={s.rowTitleText}
              >
                {resolvedTitle}
              </p>
            ) : (
              resolvedTitle
            )}

            {!read && (
              <span className={utilClasses.hideVisually}>{strings.unread}</span>
            )}

            <div
              data-testid="kbq-notification-item-time"
              data-read={read || undefined}
              className={clsx(s.rowTime, read && s.rowTimeRead)}
            >
              <span
                data-testid="kbq-notification-item-time-value"
                className={s.rowTimeValue}
              >
                {time}
              </span>
              <IconCircleXs16
                {...iconProps}
                data-slot="notification-center-unread-dot"
                className={s.rowDot}
              />
            </div>
          </div>
        )}

        {hasCaption && (
          <div className={s.rowCaption}>
            {resolveNotificationContent(caption, item)}
          </div>
        )}

        {hasContent && (
          <div className={s.rowBody}>
            {resolveNotificationContent(content, item)}
          </div>
        )}

        {hasActions && (
          <div className={s.rowActions}>
            {resolveNotificationContent(actions, item)}
          </div>
        )}
      </div>

      <IconButton
        variant="fade-contrast"
        size="l"
        aria-label={strings.remove}
        data-testid="kbq-notification-item-remove-button"
        className={s.rowRemoveButton}
        onClick={(event) => event.stopPropagation()}
        onPress={handleRemove}
      >
        <IconTrash16 />
      </IconButton>
    </div>
  );
});
