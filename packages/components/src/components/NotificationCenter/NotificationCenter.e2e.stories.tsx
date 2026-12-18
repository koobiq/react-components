import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

import { IconBell16 } from '@koobiq/react-icons';
import type { Meta, StoryObj } from '@storybook/react';

import { Button } from '../Button';
import { Provider } from '../Provider';
import { SidePanel } from '../SidePanel';
import { Tooltip } from '../Tooltip';

import { NotificationCenter } from './NotificationCenter';
import { createNotificationCenterStore } from './notificationToast';
import type {
  NotificationCenterEntry,
  NotificationCenterItem,
  NotificationCenterPlacement,
  NotificationCenterProps,
  NotificationCenterStore,
} from './types';

const meta = {
  title: 'E2E/NotificationCenter',
  component: NotificationCenter,
  tags: ['!dev', '!manifest'],
} satisfies Meta<typeof NotificationCenter>;

export default meta;

type Story = StoryObj<typeof NotificationCenter>;

type PageMode = 'auto' | 'manual' | 'fail';

export type NotificationCenterHarness = {
  store: NotificationCenterStore;
  nextPageCalls: number;
  reloadCalls: number;
  readIds: string[];
  deletedIds: string[];
  pageMode: PageMode;
};

declare global {
  interface Window {
    __ncHarness?: NotificationCenterHarness;
  }
}

const NOW = '2026-01-15T09:30:00.000Z';
const YESTERDAY = '2026-01-14T18:45:00.000Z';

const makeItems = (
  count: number,
  prefix = 'initial'
): NotificationCenterItem[] =>
  Array.from({ length: count }, (_, index) => {
    const unread = index % 2 === 0;

    return {
      id: `${prefix}-${index}`,
      date: index < 2 ? NOW : YESTERDAY,
      read: !unread,
      status: (['info', 'success', 'warning', 'error'] as const)[index % 4],
      title: `${prefix === 'initial' ? 'Suspicious sign-in' : 'Page event'} ${index + 1}`,
      caption: `Account admin-${(index % 3) + 1}@example.com`,
      content: 'New session from an unrecognized device in Amsterdam, NL.',
      actions: ({ id }: NotificationCenterEntry) => (
        <>
          <Button variant="fade-contrast-filled">Review</Button>
          <Tooltip
            control={(tooltipProps) => (
              <Button
                variant="contrast-transparent"
                data-testid="row-tooltip-trigger"
                {...tooltipProps}
              >
                Why?
              </Button>
            )}
          >
            Details for {id}
          </Tooltip>
        </>
      ),
    };
  });

const readParams = () => {
  const params = new URLSearchParams(window.location.search);
  const pin = params.get('pin');

  return {
    state: params.get('state') ?? 'populated',
    sidePanel: params.get('sidePanel') === '1',
    externalScroll: params.get('externalScroll') === '1',
    pageScroll: params.get('pageScroll') === '1',
    rtl: params.get('rtl') === '1',
    popoverMode: params.get('popover') === '1',
    placement: (params.get('placement') ??
      'end') as NotificationCenterPlacement,
    pin: (pin === 'top' || pin === 'right' || pin === 'bottom' || pin === 'left'
      ? pin
      : undefined) as NotificationCenterProps['stickToWindow'],
    customPortal: params.get('customPortal') === '1',
    transformPortal: params.get('transformPortal') === '1',
    unregisteredScroll: params.get('unregisteredScroll') === '1',
    preFooter: params.get('preFooter') === '1',
    triggerLeft: Number(params.get('triggerLeft') ?? 24),
    triggerRight: params.get('triggerRight') === '1',
    triggerTop: Number(params.get('triggerTop') ?? 24),
  };
};

type FixtureProps = {
  defaultOpen?: boolean;
  screenshot?: boolean;
  popoverMode?: boolean;
};

const NotificationCenterFixture = ({
  defaultOpen = false,
  screenshot = false,
  popoverMode = false,
}: FixtureProps) => {
  const options = useMemo(() => readParams(), []);
  const [customPortal, setCustomPortal] = useState<HTMLDivElement | null>(null);
  const externalScrollRef = useRef<HTMLDivElement | null>(null);

  const harness = useMemo<NotificationCenterHarness>(() => {
    const state: NotificationCenterHarness = {
      store: undefined as unknown as NotificationCenterStore,
      nextPageCalls: 0,
      reloadCalls: 0,
      readIds: [],
      deletedIds: [],
      pageMode: 'auto',
    };

    const initialItems =
      options.state === 'empty'
        ? []
        : options.state === 'long'
          ? makeItems(30, 'long')
          : makeItems(4);

    state.store = createNotificationCenterStore({
      initialItems,
      onRead: (item) => {
        state.readIds.push(item.id);
      },
      onDelete: (event) => {
        state.deletedIds.push(
          `${event.type}:${event.items.map((i) => i.id).join(',')}`
        );
      },
      onReload: () => {
        state.reloadCalls += 1;
      },
      onNextPage: () => {
        state.nextPageCalls += 1;

        if (state.pageMode === 'fail') {
          state.pageMode = 'auto';
          state.store.setLoadingMore(false);
          state.store.setLoadMoreErrorMode(true);
        } else if (state.pageMode === 'auto') {
          state.store.setLoadingMore(false);
          state.store.setHasMore(false);
        }
      },
    });

    if (options.preFooter) {
      state.store.setLoadMoreErrorMode(true);
    }

    if (options.state === 'loading') {
      state.store.setLoadingMode(true);
    } else if (options.state === 'error') {
      state.store.setErrorMode(true);
    }

    return state;
  }, [options.preFooter, options.state]);

  window.__ncHarness = harness;

  useLayoutEffect(() => {
    const previousDir = document.documentElement.dir;
    const previousLang = document.documentElement.lang;

    if (options.rtl) {
      document.documentElement.dir = 'rtl';
      document.documentElement.lang = 'ar';
    }

    return () => {
      document.documentElement.dir = previousDir;
      document.documentElement.lang = previousLang;
      harness.store.dispose();
      delete window.__ncHarness;
    };
  }, [harness, options.rtl]);

  const triggerStyle: CSSProperties = {
    position: 'fixed',
    top: options.triggerTop,
    ...(options.triggerRight ? { right: 24 } : { left: options.triggerLeft }),
  };

  const center = (
    <NotificationCenter
      store={harness.store}
      timeZone="UTC"
      defaultOpen={defaultOpen}
      popoverMode={popoverMode || options.popoverMode}
      placement={options.placement}
      stickToWindow={options.pin}
      portalContainer={
        (options.customPortal || options.transformPortal) && customPortal
          ? customPortal
          : undefined
      }
      scrollContainerRefs={
        options.externalScroll ? [externalScrollRef] : undefined
      }
      data-testid={screenshot ? 'e2eScreenshotTarget' : 'panel'}
      control={(controlProps, state) => (
        <div style={triggerStyle}>
          <button
            type="button"
            {...controlProps}
            aria-label="Notifications"
            data-testid="trigger"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 'var(--kbq-size-xxs)',
              padding: 'var(--kbq-size-xs) var(--kbq-size-s)',
              border: '1px solid var(--kbq-line-contrast-less)',
              borderRadius: 'var(--kbq-size-s)',
              background: 'var(--kbq-background-card)',
              color: 'var(--kbq-icon-contrast)',
              cursor: 'pointer',
            }}
          >
            <IconBell16 />
            {state.unreadCount && (
              <span data-testid="trigger-badge">{state.unreadCount}</span>
            )}
          </button>
        </div>
      )}
    />
  );

  return (
    <Provider locale={options.rtl ? 'ar-AE' : 'en-US'}>
      {options.customPortal && (
        <div ref={setCustomPortal} data-testid="custom-portal" />
      )}

      {options.transformPortal && (
        <div
          data-testid="transformed-portal-host"
          style={{
            position: 'fixed',
            left: 220,
            top: 120,
            transform: 'translateZ(0)',
            padding: 12,
            border: '6px solid transparent',
            inlineSize: 260,
            blockSize: 180,
          }}
        >
          <div ref={setCustomPortal} data-testid="custom-portal" />
        </div>
      )}

      {options.unregisteredScroll && (
        <div
          data-testid="unregistered-scroll"
          style={{
            position: 'fixed',
            insetBlockStart: 200,
            insetInlineStart: 0,
            inlineSize: 120,
            blockSize: 160,
            overflow: 'auto',
          }}
        >
          <div style={{ blockSize: 500 }} />
        </div>
      )}

      {options.sidePanel ? (
        <SidePanel
          defaultOpen
          size="medium"
          slotProps={{ dialog: { 'data-testid': 'side-panel-dialog' } }}
        >
          <SidePanel.Header>Incident</SidePanel.Header>
          <SidePanel.Body>{center}</SidePanel.Body>
        </SidePanel>
      ) : (
        center
      )}

      {options.externalScroll && (
        <div
          ref={externalScrollRef}
          data-testid="external-scroll"
          style={{
            position: 'fixed',
            insetBlockStart: 0,
            insetInlineEnd: 0,
            inlineSize: 80,
            blockSize: 120,
            overflow: 'auto',
          }}
        >
          <div style={{ blockSize: 400 }} />
        </div>
      )}

      {options.pageScroll && <div style={{ blockSize: 1600 }} />}
    </Provider>
  );
};

export const Interaction: Story = {
  render: () => <NotificationCenterFixture />,
};

export const PanelStates: Story = {
  render: () => <NotificationCenterFixture defaultOpen screenshot />,
};

export const Popover: Story = {
  render: () => (
    <NotificationCenterFixture defaultOpen screenshot popoverMode />
  ),
};
