'use client';

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { CSSProperties, HTMLAttributes, Ref, UIEvent } from 'react';

import {
  clsx,
  useDOMRef,
  useIsomorphicEffect,
  useLocalizedStringFormatter,
} from '@koobiq/react-core';
import { IconBell16, IconTrash16 } from '@koobiq/react-icons';

import { utilClasses } from '../../styles/utility';
import { Button } from '../Button';
import { IconItem } from '../IconItem';
import { ProgressSpinner } from '../ProgressSpinner';
import { Tooltip } from '../Tooltip';

import intlMessages from './intl.json';
import s from './NotificationCenter.module.css';
import { NotificationCenterHeader } from './NotificationCenterHeader';
import { NotificationCenterRow } from './NotificationCenterRow';
import { getStoreActions } from './store';
import type {
  NotificationCenterEntry,
  NotificationCenterProps,
  NotificationCenterStrings,
} from './types';
import { useNotificationCenter } from './useNotificationCenter';
import { useNotificationGroups } from './useNotificationGroups';
import { useNotificationPagination } from './useNotificationPagination';

const { hideVisually, nativeScrollbar } = utilClasses;

type PanelStyle = CSSProperties & {
  '--kbq-notification-center-popover-height'?: string;
};

export type NotificationCenterPanelProps = NotificationCenterProps &
  Omit<HTMLAttributes<HTMLDivElement>, keyof NotificationCenterProps> & {
    panelId?: string;
    onClose?: () => void;
    bellRef?: Ref<HTMLButtonElement>;
  };

const DELETE_BUTTON_SELECTOR =
  '[data-testid="kbq-notification-center-remove-group-button"], [data-testid="kbq-notification-item-remove-button"]';

const getDeleteButtons = (list: HTMLElement | null): HTMLButtonElement[] =>
  list
    ? Array.from(
        list.querySelectorAll<HTMLButtonElement>(DELETE_BUTTON_SELECTOR)
      )
    : [];

const keepClearOfStickyHeader = (list: HTMLElement, target: HTMLElement) => {
  const header = list.querySelector<HTMLElement>(
    '[data-slot="notification-center-group-header"]'
  );

  if (!header) {
    return;
  }

  const listTop = list.getBoundingClientRect().top;
  const headerBottom = listTop + header.getBoundingClientRect().height;
  const targetTop = target.getBoundingClientRect().top;

  if (targetTop < headerBottom) {
    list.scrollTop -= headerBottom - targetTop;
  }
};

export const NotificationCenterPanel = forwardRef<
  HTMLDivElement,
  NotificationCenterPanelProps
>(function NotificationCenterPanel(props, ref) {
  const {
    store,
    panelHeight,
    disableAnimations = false,
    strings: stringOverrides,
    timeZone,
    parseDate,
    scrolledToBottomOffset = 0,
    panelId: panelIdProp,
    onClose,
    bellRef,
    className,
    style,
    'data-testid': testId,
    /* eslint-disable @typescript-eslint/no-unused-vars -- overlay-only props are stripped from the inline DOM */
    control: _control,
    isOpen: _isOpen,
    defaultOpen: _defaultOpen,
    onOpenChange: _onOpenChange,
    isDisabled: _isDisabled,
    placement: _placement,
    onPlacementChange: _onPlacementChange,
    offset: _offset,
    popoverMode: _popoverMode,
    stickToWindow: _stickToWindow,
    boundaryRef: _boundaryRef,
    portalContainer: _portalContainer,
    scrollContainerRefs: _scrollContainerRefs,
    /* eslint-enable @typescript-eslint/no-unused-vars */
    ...other
  } = props;

  const snapshot = useNotificationCenter(store);
  const groups = useNotificationGroups(snapshot.items, { timeZone, parseDate });
  const formatter = useLocalizedStringFormatter(intlMessages);
  const generatedTitleId = useId();
  const generatedPanelId = useId();
  const titleId = generatedTitleId;
  const panelId = panelIdProp ?? generatedPanelId;

  const listRef = useRef<HTMLDivElement | null>(null);
  const pendingFocusIndexRef = useRef<number | null | undefined>(undefined);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      pendingFocusIndexRef.current = undefined;
    };
  }, []);

  const strings = useMemo<NotificationCenterStrings>(() => {
    const defaults: NotificationCenterStrings = {
      notifications: formatter.format('notifications'),
      remove: formatter.format('remove'),
      removeAll: formatter.format('removeAll'),
      doNotDisturb: formatter.format('doNotDisturb'),
      showPopUpNotifications: formatter.format('showPopUpNotifications'),
      noNotifications: formatter.format('noNotifications'),
      failedToLoadNotifications: formatter.format('failedToLoadNotifications'),
      repeat: formatter.format('repeat'),
      loadingMore: formatter.format('loadingMore'),
      unread: formatter.format('unread'),
      close: formatter.format('close'),
      removeAllLabel: formatter.format('removeAllLabel'),
    };

    if (!stringOverrides) {
      return defaults;
    }

    const merged = { ...defaults };

    for (const key of Object.keys(
      stringOverrides
    ) as (keyof NotificationCenterStrings)[]) {
      const value = stringOverrides[key];

      if (value !== undefined) {
        merged[key] = value;
      }
    }

    return merged;
  }, [formatter, stringOverrides]);

  const captureDeleteFocus = useCallback(() => {
    const active = document.activeElement;

    const index = getDeleteButtons(listRef.current).findIndex(
      (button) => button === active
    );

    pendingFocusIndexRef.current = index >= 0 ? index : null;
  }, []);

  const [hasTopOverflow, setHasTopOverflow] = useState(false);

  const { onScroll, retry } = useNotificationPagination({
    listRef,
    store,
    snapshot,
    offset: scrolledToBottomOffset,
    disableAnimations,
  });

  const handleScroll = useCallback(
    (event: UIEvent<HTMLDivElement>) => {
      setHasTopOverflow(event.currentTarget.scrollTop > 0);
      onScroll();
    },
    [onScroll]
  );

  useIsomorphicEffect(() => {
    const list = listRef.current;

    if (list) {
      setHasTopOverflow(list.scrollTop > 0);
    }
  }, [snapshot.items]);

  const handleReadItem = useCallback(
    (item: NotificationCenterEntry) => {
      getStoreActions(store).readItem(item);
    },
    [store]
  );

  const handleRemoveItem = useCallback(
    (item: NotificationCenterEntry) => {
      captureDeleteFocus();
      getStoreActions(store).readAndRemove(item);
    },
    [captureDeleteFocus, store]
  );

  const handleRemoveGroup = useCallback(
    (items: readonly NotificationCenterEntry[]) => {
      captureDeleteFocus();
      store.removeGroup(items);
    },
    [captureDeleteFocus, store]
  );

  const handleRemoveAll = useCallback(() => {
    pendingFocusIndexRef.current = null;
    store.removeAll();
  }, [store]);

  useIsomorphicEffect(() => {
    if (pendingFocusIndexRef.current === undefined) {
      return;
    }

    const index = pendingFocusIndexRef.current;

    pendingFocusIndexRef.current = undefined;

    if (!mountedRef.current) {
      return;
    }

    const list = listRef.current;

    if (!list) {
      return;
    }

    const buttons = getDeleteButtons(list);

    const target =
      index === null || buttons.length === 0
        ? null
        : buttons[Math.min(index, buttons.length - 1)];

    if (target) {
      target.focus({ preventScroll: true });
      keepClearOfStickyHeader(list, target);
    } else {
      list.focus({ preventScroll: true });
    }
  });

  const hasItems = snapshot.items.length > 0;

  const statusMessage = snapshot.errorMode
    ? strings.failedToLoadNotifications
    : snapshot.loadingMode || snapshot.loadingMore
      ? strings.loadingMore
      : snapshot.loadMoreErrorMode
        ? strings.failedToLoadNotifications
        : !hasItems
          ? strings.noNotifications
          : '';

  const panelStyle = useMemo<PanelStyle>(
    () => ({
      ...style,
      ...(panelHeight
        ? { '--kbq-notification-center-popover-height': panelHeight }
        : undefined),
    }),
    [panelHeight, style]
  );

  const showEmpty =
    !hasItems && !snapshot.loadingMore && !snapshot.loadMoreErrorMode;

  return (
    <div
      {...other}
      ref={useDOMRef(ref)}
      id={panelId}
      role="dialog"
      aria-labelledby={titleId}
      data-slot="notification-center"
      data-testid={testId}
      className={clsx(
        s.base,
        disableAnimations && s.animationsDisabled,
        className
      )}
      style={panelStyle}
    >
      <NotificationCenterHeader
        titleId={titleId}
        strings={strings}
        silentMode={snapshot.silentMode}
        hasItems={hasItems}
        bellRef={bellRef}
        onSilentModeChange={store.setSilentMode}
        onRemoveAll={handleRemoveAll}
        onClose={onClose}
      />

      <div
        className={hideVisually}
        data-testid="kbq-notification-center-status"
        role="status"
        aria-live="polite"
      >
        {statusMessage}
      </div>

      <div
        ref={listRef}
        className={clsx(s.list, nativeScrollbar)}
        data-testid="kbq-notification-center-container"
        tabIndex={-1}
        onScroll={handleScroll}
      >
        {snapshot.errorMode ? (
          <div className={s.error} data-testid="kbq-notification-center-error">
            <IconItem color="error" variant="fade" size="big">
              <IconBell16 />
            </IconItem>
            <div>{strings.failedToLoadNotifications}</div>
            <Button
              variant="theme-transparent"
              data-testid="kbq-notification-center-reload-button"
              onPress={() => getStoreActions(store).requestReload()}
            >
              {strings.repeat}
            </Button>
          </div>
        ) : snapshot.loadingMode ? (
          <div
            className={s.loader}
            data-testid="kbq-notification-center-loader"
          >
            <ProgressSpinner
              isIndeterminate
              size="big"
              aria-label={strings.loadingMore}
            />
          </div>
        ) : (
          <>
            {groups.map((group, index) => (
              <section
                key={group.id}
                className={s.group}
                data-testid="kbq-notification-center-group"
                data-group-id={group.id}
                aria-label={group.title}
              >
                <div
                  className={s.subHeader}
                  data-slot="notification-center-group-header"
                  data-scrolled={
                    index === 0 && hasTopOverflow ? 'true' : undefined
                  }
                >
                  <div>{group.title}</div>
                  <Tooltip
                    placement="end"
                    control={(tooltipProps) => (
                      <Button
                        {...tooltipProps}
                        variant="contrast-transparent"
                        onlyIcon
                        startIcon={<IconTrash16 />}
                        aria-label={strings.remove}
                        data-testid="kbq-notification-center-remove-group-button"
                        className={s.groupRemoveButton}
                        onPress={() =>
                          handleRemoveGroup(group.rows.map((row) => row.item))
                        }
                      />
                    )}
                  >
                    {strings.remove}
                  </Tooltip>
                </div>

                {group.rows.map(({ item, time }) => (
                  <NotificationCenterRow
                    key={item.id}
                    item={item}
                    time={time}
                    strings={strings}
                    onRead={handleReadItem}
                    onRemove={handleRemoveItem}
                  />
                ))}
              </section>
            ))}

            {showEmpty && (
              <div
                className={s.empty}
                data-testid="kbq-notification-center-empty"
              >
                <IconItem color="contrast" variant="fade" size="big">
                  <IconBell16 />
                </IconItem>
                <div>{strings.noNotifications}</div>
              </div>
            )}

            {snapshot.loadingMore ? (
              <div
                className={s.loadMore}
                data-testid="kbq-notification-center-load-more"
              >
                <ProgressSpinner
                  isIndeterminate
                  size="compact"
                  aria-label={strings.loadingMore}
                />
              </div>
            ) : snapshot.loadMoreErrorMode ? (
              <div
                className={s.loadMoreError}
                data-testid="kbq-notification-center-load-more-error"
              >
                <div>{strings.failedToLoadNotifications}</div>
                <Button
                  variant="theme-transparent"
                  data-testid="kbq-notification-center-load-more-retry-button"
                  onPress={retry}
                >
                  {strings.repeat}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
});
