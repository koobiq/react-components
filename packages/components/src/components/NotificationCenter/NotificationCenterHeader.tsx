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

import { Button } from '../Button';
import { Divider } from '../Divider';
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
          <Button
            {...mergeProps(menuProps, tooltipProps)}
            ref={mergeRefs(menuRef, tooltipRef, bellRef)}
            variant="contrast-transparent"
            onlyIcon
            startIcon={silentMode ? <IconBellSlash16 /> : <IconBell16 />}
            aria-label={modeLabel}
            data-testid="kbq-notification-center-silent-mode-toggle"
          />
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
                <Button
                  {...tooltipProps}
                  variant="contrast-transparent"
                  onlyIcon
                  startIcon={<IconTrash16 />}
                  aria-label={strings.removeAllLabel}
                  data-testid="kbq-notification-center-remove-all-button"
                  onPress={onRemoveAll}
                />
              )}
            >
              {strings.removeAll}
            </Tooltip>

            {onClose && (
              <Divider orientation="vertical" className={s.toolbarDivider} />
            )}
          </>
        )}

        {onClose && (
          <Button
            variant="contrast-transparent"
            onlyIcon
            startIcon={<IconXmark16 />}
            aria-label={strings.close}
            data-testid="kbq-notification-center-close-button"
            onPress={onClose}
          />
        )}
      </div>
    </div>
  );
};

NotificationCenterHeader.displayName = 'NotificationCenterHeader';
