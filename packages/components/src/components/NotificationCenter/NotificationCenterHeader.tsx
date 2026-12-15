'use client';

import { useCallback } from 'react';
import type { Ref } from 'react';

import { mergeProps, mergeRefs } from '@koobiq/react-core';
import {
  IconBell16,
  IconBellSlash16,
  IconTrash16,
  IconXmark16,
} from '@koobiq/react-icons';

import { Divider } from '../Divider';
import { IconButton } from '../IconButton';
import { Menu } from '../Menu';
import type { MenuPropControl } from '../Menu';
import { Tooltip } from '../Tooltip';

import s from './NotificationCenter.module.css';
import type { NotificationCenterStrings } from './types';

export type NotificationCenterHeaderProps = {
  titleId: string;
  strings: NotificationCenterStrings;
  silentMode: boolean;
  hasItems: boolean;
  bellRef?: Ref<HTMLButtonElement>;
  onSilentModeChange(value: boolean): void;
  onRemoveAll(): void;
  onClose?: () => void;
};

const SHOW_KEY = 'show-notifications';
const SILENT_KEY = 'do-not-disturb';

export const NotificationCenterHeader = ({
  titleId,
  strings,
  silentMode,
  hasItems,
  bellRef,
  onSilentModeChange,
  onRemoveAll,
  onClose,
}: NotificationCenterHeaderProps) => {
  const modeLabel = silentMode
    ? strings.doNotDisturb
    : strings.showPopUpNotifications;

  const renderSilentModeControl: MenuPropControl = useCallback(
    ({ ref: menuRef, ...menuProps }) => (
      <Tooltip
        placement="end"
        offset={4}
        control={({ ref: tooltipRef, ...tooltipProps }) => (
          <IconButton
            {...mergeProps(menuProps, tooltipProps)}
            ref={mergeRefs(menuRef, tooltipRef, bellRef)}
            variant="theme-contrast"
            size="l"
            aria-label={modeLabel}
            data-testid="kbq-notification-center-silent-mode-toggle"
          >
            {silentMode ? <IconBellSlash16 /> : <IconBell16 />}
          </IconButton>
        )}
      >
        {modeLabel}
      </Tooltip>
    ),
    [bellRef, modeLabel, silentMode]
  );

  return (
    <div className={s.header}>
      <div className={s.title}>
        <div id={titleId} className={s.titleText}>
          {strings.notifications}
        </div>

        <Menu
          placement="end"
          selectionMode="single"
          selectedKeys={[silentMode ? SILENT_KEY : SHOW_KEY]}
          onAction={(key) => onSilentModeChange(key === SILENT_KEY)}
          control={renderSilentModeControl}
        >
          <Menu.Item
            key={SHOW_KEY}
            data-testid="kbq-notification-center-show-notifications-button"
          >
            {strings.showPopUpNotifications}
          </Menu.Item>
          <Menu.Item
            key={SILENT_KEY}
            data-testid="kbq-notification-center-do-not-disturb-button"
          >
            {strings.doNotDisturb}
          </Menu.Item>
        </Menu>
      </div>

      <div className={s.toolbar}>
        {hasItems && (
          <>
            <Tooltip
              placement="bottom"
              control={(tooltipProps) => (
                <IconButton
                  {...tooltipProps}
                  variant="theme-contrast"
                  size="l"
                  aria-label={strings.removeAllLabel}
                  data-testid="kbq-notification-center-remove-all-button"
                  onPress={onRemoveAll}
                >
                  <IconTrash16 />
                </IconButton>
              )}
            >
              {strings.removeAll}
            </Tooltip>

            {onClose && (
              <Divider
                orientation="vertical"
                disablePaddings
                className={s.toolbarDivider}
              />
            )}
          </>
        )}

        {onClose && (
          <IconButton
            variant="theme-contrast"
            size="l"
            aria-label={strings.close}
            data-testid="kbq-notification-center-close-button"
            onPress={onClose}
          >
            <IconXmark16 />
          </IconButton>
        )}
      </div>
    </div>
  );
};

NotificationCenterHeader.displayName = 'NotificationCenterHeader';
