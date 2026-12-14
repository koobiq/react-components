import { useEffect, useRef, useState } from 'react';

import type { Meta, StoryObj } from '@storybook/react';

import { Button } from '../Button';
import { Popover } from '../Popover';

import { AppSwitcher } from './index';
import type { AppSwitcherApp, AppSwitcherSite } from './index';

const icon =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2" fill="currentColor"/></svg>';

const app = (
  id: string,
  name: string,
  extra: Partial<AppSwitcherApp> = {}
): AppSwitcherApp => ({ id, name, icon, ...extra });

const visualSites: AppSwitcherSite[] = [
  {
    id: 'hq',
    name: 'Headquarters',
    status: 'Online',
    apps: [
      app('monitor', 'Monitor', { caption: 'Events' }),
      app('incidents', 'Incidents'),
    ],
  },
  {
    id: 'dr',
    name: 'Disaster recovery',
    status: 'Standby',
    apps: [
      app('backup', 'Backup', { type: 'Ops' }),
      app('replica', 'Replica', { type: 'Ops' }),
      app('archive', 'Archive', { type: 'Ops' }),
      app('cold', 'Cold storage', { type: 'Ops' }),
      app('reports', 'Reports'),
      app('audit', 'Audit'),
    ],
  },
];

const timingSites: AppSwitcherSite[] = [
  { id: 'a', name: 'Site A', apps: [app('mail', 'Mail')] },
  {
    id: 'b',
    name: 'Site B',
    status: 'dev',
    apps: [
      app('shared-1', 'Shared B1'),
      app('shared-2', 'Shared B2'),
      app('shared-3', 'Shared B3'),
      app('shared-4', 'Shared B4'),
    ],
  },
  {
    id: 'c',
    name: 'Site C',
    status: 'prod',
    apps: [app('remote', 'Remote C')],
  },
];

const meta = {
  title: 'E2E/AppSwitcher',
  component: AppSwitcher,
  tags: ['!dev', '!manifest'],
} satisfies Meta<typeof AppSwitcher>;

export default meta;

type Story = StoryObj<typeof AppSwitcher>;

export const Open: Story = {
  render: () => (
    <div style={{ padding: 24 }}>
      <AppSwitcher
        defaultOpen
        data-testid="e2eScreenshotTarget"
        sites={visualSites}
        defaultSelectedSite={visualSites[0]}
        defaultSelectedApp={visualSites[0]?.apps[0]}
        control={(props) => (
          <button type="button" {...props} aria-label="Applications">
            Applications
          </button>
        )}
      />
    </div>
  ),
};

export const Flyouts: Story = {
  render: () => (
    <div style={{ padding: 24 }}>
      <AppSwitcher
        defaultOpen
        data-testid="flyout-root"
        sites={visualSites}
        defaultSelectedSite={visualSites[0]}
        control={(props) => (
          <button type="button" {...props} aria-label="Applications">
            Applications
          </button>
        )}
      />
    </div>
  ),
};

export const Interactions: Story = {
  render: function Render() {
    const registeredRef = useRef<HTMLDivElement>(null);
    const [picked, setPicked] = useState('');
    const [placement, setPlacement] = useState('');
    const [popoverBody, setPopoverBody] = useState<HTMLDivElement | null>(null);
    const [newerOpen, setNewerOpen] = useState(false);

    useEffect(() => {
      const open = () => setNewerOpen(true);

      window.addEventListener('e2e:open-newer-overlay', open);

      return () => window.removeEventListener('e2e:open-newer-overlay', open);
    }, []);

    const headquarters = {
      id: 'hq',
      name: 'Headquarters',
      apps: [
        app('linked', 'Monitor', { link: '#monitor' }),
        app('plain', 'Incidents'),
      ],
    } satisfies AppSwitcherSite;

    return (
      <div style={{ display: 'grid', gap: 24, padding: 16 }}>
        <AppSwitcher
          data-testid="rows-panel"
          sites={[
            {
              id: 'rows',
              name: 'Rows',
              apps: [
                app('one', 'One'),
                app('two', 'Two'),
                app('three', 'Three'),
              ],
            },
          ]}
          control={(props) => (
            <button type="button" {...props} aria-label="Rows">
              Rows
            </button>
          )}
        />

        <div
          data-testid="registered-scroll"
          ref={registeredRef}
          style={{ blockSize: 80, overflow: 'auto' }}
        >
          <AppSwitcher
            data-testid="registered-panel"
            sites={[
              {
                id: 'reg',
                name: 'Registered',
                apps: [app('reg', 'Registered app')],
              },
            ]}
            scrollContainerRefs={[registeredRef]}
            control={(props) => (
              <button type="button" {...props} aria-label="Registered">
                Registered
              </button>
            )}
          />
          <div style={{ blockSize: 240 }} />
        </div>

        <div
          data-testid="unregistered-scroll"
          style={{ blockSize: 80, overflow: 'auto' }}
        >
          <div style={{ blockSize: 240 }}>Unregistered scroller</div>
        </div>

        <AppSwitcher
          data-testid="scroll-panel"
          sites={[
            {
              id: 'scroll',
              name: 'Scroll',
              apps: Array.from({ length: 20 }, (_, index) =>
                app(`scroll-${index + 1}`, `Scroll app ${index + 1}`)
              ),
            },
          ]}
          control={(props) => (
            <button type="button" {...props} aria-label="Scroll">
              Scroll
            </button>
          )}
        />

        <output data-testid="pick-readout">{picked}</output>
        <AppSwitcher
          data-testid="keys-panel"
          sites={[
            headquarters,
            {
              id: 'dr',
              name: 'Disaster recovery',
              apps: [app('backup', 'Backup')],
            },
          ]}
          defaultSelectedSite={headquarters}
          onSelectedAppChange={(next) => setPicked(next.name)}
          control={(props) => (
            <button type="button" {...props} aria-label="Keys">
              Keys
            </button>
          )}
        />

        <AppSwitcher
          data-testid="plain-panel"
          sites={[{ id: 'plain', name: 'Plain', apps: [app('one', 'One')] }]}
          control={(props) => (
            <div
              {...props}
              tabIndex={0}
              role="button"
              aria-label="Plain trigger"
            >
              Plain trigger
            </div>
          )}
        />

        <Popover control={(props) => <Button {...props}>Host popover</Button>}>
          <div ref={setPopoverBody}>
            <AppSwitcher
              portalContainer={popoverBody ?? undefined}
              data-testid="escape-panel"
              sites={timingSites}
              defaultSelectedSite={timingSites[0]}
              control={(props) => (
                <button type="button" {...props} aria-label="Escape switcher">
                  Escape switcher
                </button>
              )}
            />
          </div>
        </Popover>

        <Popover
          isOpen={newerOpen}
          onOpenChange={setNewerOpen}
          control={(props) => <Button {...props}>Newer overlay</Button>}
        >
          <Button>Overlay action</Button>
        </Popover>
        <AppSwitcher
          data-testid="newer-panel"
          sites={[{ id: 'newer', name: 'Newer', apps: [app('one', 'One')] }]}
          control={(props) => (
            <button type="button" {...props} aria-label="Newer switcher">
              Newer switcher
            </button>
          )}
        />

        <AppSwitcher
          data-testid="timing-panel"
          sites={timingSites}
          defaultSelectedSite={timingSites[0]}
          control={(props) => (
            <button type="button" {...props} aria-label="Timing">
              Timing
            </button>
          )}
        />

        <div style={{ position: 'fixed', insetInlineEnd: 8, insetBlockEnd: 8 }}>
          <AppSwitcher
            data-testid="flipped-panel"
            sites={timingSites}
            defaultSelectedSite={timingSites[0]}
            control={(props) => (
              <button type="button" {...props} aria-label="Flipped">
                Flipped
              </button>
            )}
          />
        </div>

        <AppSwitcher
          data-testid="tooltip-panel"
          tooltip="Applications"
          sites={[{ id: 'tip', name: 'Tip', apps: [app('one', 'One')] }]}
          control={(props) => (
            <button type="button" {...props} aria-label="Tooltip apps">
              Tooltip apps
            </button>
          )}
        />

        <div
          data-testid="clip-host"
          style={{ overflow: 'hidden', blockSize: 48, inlineSize: 56 }}
        >
          <div>
            <AppSwitcher
              data-testid="placement-panel"
              sites={[{ id: 'clip', name: 'Clip', apps: [app('one', 'One')] }]}
              onPlacementChange={(info) => {
                setPlacement(
                  `${info.side}|trigger-clipped:${info.isTriggerClipped}|panel-clipped:${info.isPanelClipped}`
                );
              }}
              control={(props) => (
                <button type="button" {...props} aria-label="Placement">
                  Placement
                </button>
              )}
            />
          </div>
        </div>
        <output data-testid="placement-readout">{placement}</output>
        <div style={{ blockSize: 1600 }} />
      </div>
    );
  },
};
