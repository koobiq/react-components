import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

import { parseDateTime } from '@internationalized/date';
import { IconBell16 } from '@koobiq/react-icons';
import type { Meta, StoryObj } from '@storybook/react';

import { Badge } from '../Badge';
import { Button } from '../Button';
import { FlexBox } from '../FlexBox';
import { ToastProvider } from '../ToastProvider';

import { NotificationCenter } from './NotificationCenter';
import { createNotificationCenterStore } from './notificationToast';
import type { NotificationCenterProps, NotificationCenterStore } from './types';
import { useNotificationCenter } from './useNotificationCenter';

const meta = {
  title: 'Components/NotificationCenter',
  component: NotificationCenter,
  parameters: {
    layout: 'padded',
  },
  tags: ['status:new', 'date:2026-12-14'],
} satisfies Meta<typeof NotificationCenter>;

export default meta;

type Story = StoryObj<NotificationCenterProps>;

export const Base: Story = {
  parameters: {
    preventToastProvider: true,
  },
  render: function Render(args) {
    const createStoreRef = useRef(() =>
      createNotificationCenterStore({
        initialItems: [
          {
            id: 'sign-in',
            date: new Date('2026-12-14T09:30:00.000Z'),
            title: 'Suspicious sign-in',
            caption: 'admin@example.com',
            content: 'New session from an unrecognized device.',
          },
          {
            id: 'report',
            date: new Date('2026-12-13T16:10:00.000Z'),
            read: true,
            status: 'success',
            title: 'Weekly report is ready',
            caption: 'Security summary',
          },
        ],
        onRead: (item) => console.info('Read:', item.id),
        onDelete: (event) => console.info('Deleted:', event.type, event.items),
      })
    );

    const [store, setStore] = useState<NotificationCenterStore | null>(null);

    useEffect(() => {
      const instance = createStoreRef.current();

      setStore(instance);

      return () => {
        instance.dispose();
        setStore(null);
      };
    }, []);

    if (!store) {
      return <></>;
    }

    return (
      <FlexBox direction="column" gap="l" alignItems="flex-start">
        <ToastProvider />

        <FlexBox gap="m" alignItems="center">
          <NotificationCenter
            {...args}
            store={store}
            control={(controlProps, state) => (
              <Button
                {...controlProps}
                variant="fade-contrast-filled"
                startIcon={<IconBell16 />}
                endIcon={
                  state.unreadCount ? (
                    <Badge size="compact" variant="error">
                      {state.unreadCount}
                    </Badge>
                  ) : undefined
                }
              >
                Notifications
              </Button>
            )}
          />

          <Button
            variant="fade-contrast-outline"
            onPress={() =>
              store.push({
                date: new Date(),
                status: 'warning',
                title: 'New critical vulnerability',
                caption: 'CVE-2026-12345 affects 3 assets',
              })
            }
          >
            Push notification
          </Button>

          <Button
            variant="fade-contrast-outline"
            onPress={() => store.removeAll()}
          >
            Clear history
          </Button>
        </FlexBox>

        <p>
          Push adds a transient toast through the shared{' '}
          <code>ToastProvider</code> and keeps the item in the center history.
          The store is retired (and its toasts closed) when the story unmounts.
        </p>
      </FlexBox>
    );
  },
};

export const Inline: Story = {
  parameters: {
    // No ToastProvider is needed to browse a silent history.
    preventToastProvider: true,
  },
  render: function Render(args) {
    const createStoreRef = useRef(() =>
      createNotificationCenterStore({
        initialItems: [
          {
            id: 'scan',
            date: new Date('2026-12-14T10:15:00.000Z'),
            status: 'info',
            title: 'Scheduled scan finished',
            content: '1,240 hosts checked, no new findings.',
          },
          {
            id: 'token',
            date: new Date('2026-12-13T11:00:00.000Z'),
            read: true,
            status: 'success',
            title: 'API token rotated',
            caption: 'ci-bot',
          },
        ],
      })
    );

    const [store, setStore] = useState<NotificationCenterStore | null>(null);

    useEffect(() => {
      const instance = createStoreRef.current();

      setStore(instance);

      return () => {
        instance.dispose();
        setStore(null);
      };
    }, []);

    if (!store) {
      return <></>;
    }

    return <NotificationCenter {...args} store={store} panelHeight="420px" />;
  },
};

export const CustomContent: Story = {
  render: function Render(args) {
    const createStoreRef = useRef(() =>
      createNotificationCenterStore({
        initialItems: [
          {
            id: 'custom-1',
            date: new Date('2026-12-14T08:00:00.000Z'),
            status: 'error',
            icon: ({ status }) => (
              <span data-status={status} aria-hidden="true">
                ⚡
              </span>
            ),
            title: ({ id, read }) => (
              <strong>{`${read ? 'Resolved' : 'Active'} incident ${id}`}</strong>
            ),
            caption: 'Detection rule: lateral movement',
            content: 'Three hosts reported anomalous SMB traffic.',
            actions: ({ id }) => (
              <Button
                variant="theme-transparent"
                onPress={() => console.info('Investigate', id)}
              >
                Investigate
              </Button>
            ),
          },
          {
            id: 'no-icon',
            date: new Date('2026-12-14T07:45:00.000Z'),
            icon: false,
            title: 'Maintenance window',
            content: 'The asset inventory will be unavailable at 02:00 UTC.',
          },
        ],
      })
    );

    const [store, setStore] = useState<NotificationCenterStore | null>(null);

    useEffect(() => {
      const instance = createStoreRef.current();

      setStore(instance);

      return () => {
        instance.dispose();
        setStore(null);
      };
    }, []);

    const triggerStyle: CSSProperties = {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 'var(--kbq-size-xxs)',
      blockSize: 'var(--kbq-size-3xl)',
      padding: '0 var(--kbq-size-m)',
      border: '1px solid var(--kbq-line-contrast-less)',
      borderRadius: 'var(--kbq-size-s)',
      background: 'var(--kbq-background-card)',
      color: 'var(--kbq-foreground-contrast)',
      cursor: 'pointer',
      font: 'inherit',
    };

    if (!store) {
      return <></>;
    }

    return (
      <NotificationCenter
        {...args}
        store={store}
        popoverMode
        panelHeight="480px"
        control={(controlProps) => (
          <button type="button" {...controlProps} style={triggerStyle}>
            <IconBell16 />
            Custom content
          </button>
        )}
      />
    );
  },
};

export const LocaleAndTimeZone: Story = {
  render: function Render(args) {
    const createStoreRef = useRef(() =>
      createNotificationCenterStore({
        initialItems: [
          {
            id: 'legacy-date',
            // Legacy DD.MM.YYYY HH:mm wall time normalized below.
            date: '14.12.2026 09:00',
            title: 'Custom parser entry',
            caption: 'Grouped in Europe/Amsterdam',
          },
        ],
      })
    );

    const [store, setStore] = useState<NotificationCenterStore | null>(null);

    useEffect(() => {
      const instance = createStoreRef.current();

      setStore(instance);

      return () => {
        instance.dispose();
        setStore(null);
      };
    }, []);

    if (!store) {
      return <></>;
    }

    return (
      <NotificationCenter
        {...args}
        store={store}
        timeZone="Europe/Amsterdam"
        parseDate={(raw, timeZone) => {
          const match = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})$/.exec(raw);

          if (!match) {
            return null;
          }

          const [, day, month, year, hour, minute] = match;

          return parseDateTime(
            `${year}-${month}-${day}T${hour}:${minute}:00`
          ).toDate(timeZone, 'earlier');
        }}
        strings={{
          notifications: 'Security events',
          noNotifications: 'Nothing needs your attention',
        }}
        panelHeight="360px"
      />
    );
  },
};

export const Pagination: Story = {
  render: function Render(args) {
    const pageRef = useRef(1);
    const requestRef = useRef(0);

    const createStoreRef = useRef(() => {
      const instance = createNotificationCenterStore({
        initialItems: Array.from({ length: 12 }, (_, index) => ({
          id: `page-1-${index}`,
          date: new Date(2026, 11, 14, 9, index),
          read: index % 2 !== 0,
          title: `Notification ${index + 1}`,
        })),
        onReload: () => console.info('Reload the first page'),
        onNextPage: () => {
          const requestId = requestRef.current + 1;
          const page = pageRef.current + 1;

          requestRef.current = requestId;
          instance.setLoadingMore(true);

          window.setTimeout(() => {
            if (
              requestRef.current === requestId &&
              instance.getSnapshot().loadingMore
            ) {
              pageRef.current = page;

              instance.replaceItems([
                ...instance.getSnapshot().items,
                ...Array.from({ length: 8 }, (_, index) => ({
                  id: `page-${page}-${index}`,
                  date: new Date(2026, 11, 13, 18, index),
                  title: `Page ${page} notification ${index + 1}`,
                })),
              ]);

              instance.setLoadingMore(false);
              instance.setHasMore(page < 2);
            }
          }, 600);
        },
      });

      return instance;
    });

    const [store, setStore] = useState<NotificationCenterStore | null>(null);

    useEffect(() => {
      const instance = createStoreRef.current();

      setStore(instance);

      return () => {
        instance.dispose();
        setStore(null);
      };
    }, []);

    if (!store) {
      return <></>;
    }

    return (
      <FlexBox direction="column" gap="l" alignItems="flex-start">
        <FlexBox gap="m">
          <Button
            variant="fade-contrast-outline"
            onPress={() => {
              requestRef.current += 1;
              store.setHasMore(true);
              store.setLoadingMore(false);
              store.setLoadMoreErrorMode(true);
            }}
          >
            Show load-more error
          </Button>

          <Button
            variant="fade-contrast-outline"
            onPress={() => store.setErrorMode(true)}
          >
            Show full error
          </Button>

          <Button
            variant="fade-contrast-outline"
            onPress={() => store.setErrorMode(false)}
          >
            Back to list
          </Button>
        </FlexBox>

        <NotificationCenter {...args} store={store} panelHeight="420px" />
      </FlexBox>
    );
  },
};

export const IndependentStores: Story = {
  render: function Render() {
    const createLeftStoreRef = useRef(() =>
      createNotificationCenterStore({
        initialItems: [
          {
            id: 'left-1',
            date: new Date('2026-12-14T09:00:00.000Z'),
            title: 'Production alert',
          },
        ],
      })
    );

    const createRightStoreRef = useRef(() =>
      createNotificationCenterStore({
        initialItems: [
          {
            id: 'right-1',
            date: new Date('2026-12-14T09:05:00.000Z'),
            title: 'Staging alert',
            read: true,
          },
        ],
      })
    );

    const [leftStore, setLeftStore] = useState<NotificationCenterStore | null>(
      null
    );

    const [rightStore, setRightStore] =
      useState<NotificationCenterStore | null>(null);

    useEffect(() => {
      const leftInstance = createLeftStoreRef.current();
      const rightInstance = createRightStoreRef.current();

      setLeftStore(leftInstance);
      setRightStore(rightInstance);

      return () => {
        leftInstance.dispose();
        rightInstance.dispose();
        setLeftStore(null);
        setRightStore(null);
      };
    }, []);

    if (!leftStore || !rightStore) {
      return <></>;
    }

    const StoreSummary = ({ store }: { store: NotificationCenterStore }) => {
      const snapshot = useNotificationCenter(store);

      return (
        <Badge variant="fade-theme">
          Unread: {snapshot.unreadCount || '0'}
        </Badge>
      );
    };

    return (
      <FlexBox gap="xl" alignItems="flex-start" wrap="wrap">
        {[leftStore, rightStore].map((store, index) => (
          <FlexBox
            key={index}
            direction="column"
            gap="m"
            alignItems="flex-start"
          >
            <FlexBox gap="m" alignItems="center">
              <Button
                variant="fade-contrast-filled"
                onPress={() =>
                  store.push({
                    date: new Date(),
                    title: `Alert for store ${index + 1}`,
                  })
                }
              >
                Push to store {index + 1}
              </Button>
              <StoreSummary store={store} />
            </FlexBox>
            <NotificationCenter store={store} panelHeight="360px" />
          </FlexBox>
        ))}
      </FlexBox>
    );
  },
};
