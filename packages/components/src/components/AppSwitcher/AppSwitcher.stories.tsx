import { useRef, useState } from 'react';

import { IconGridSquares24 } from '@koobiq/react-icons';
import type { Meta, StoryObj } from '@storybook/react';

import { Button } from '../Button';
import { FlexBox } from '../FlexBox';
import { IconButton } from '../IconButton';
import { Popover } from '../Popover';
import { Typography } from '../Typography';

import { AppSwitcher } from './index';
import type { AppSwitcherProps, AppSwitcherSite } from './index';

const icon =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2" fill="currentColor"/></svg>';

const meta = {
  title: 'Components/AppSwitcher',
  component: AppSwitcher,
  parameters: {
    layout: 'centered',
  },
  tags: ['status:new', 'date:2026-12-11'],
} satisfies Meta<typeof AppSwitcher>;

export default meta;

type Story = StoryObj<AppSwitcherProps>;

export const Base: Story = {
  render: () => (
    <AppSwitcher
      sites={[
        {
          id: 'hq',
          name: 'Headquarters',
          apps: [
            {
              id: 'monitor',
              name: 'Monitor',
              caption: 'Events',
              link: '#monitor',
              icon,
            },
            { id: 'incidents', name: 'Incidents', icon },
          ],
        },
      ]}
      control={(props) => (
        <IconButton {...props} aria-label="Applications">
          <IconGridSquares24 />
        </IconButton>
      )}
    />
  ),
};

export const MultipleSites: Story = {
  render: () => {
    const sites: AppSwitcherSite[] = [
      {
        id: 'hq',
        name: 'Headquarters',
        status: 'Online',
        apps: [
          { id: 'monitor', name: 'Monitor', icon },
          { id: 'incidents', name: 'Incidents', icon },
        ],
      },
      {
        id: 'dr',
        name: 'Disaster recovery',
        status: 'Standby',
        apps: [
          { id: 'backup', name: 'Backup', icon },
          { id: 'archive', name: 'Archive', icon },
        ],
      },
    ];

    return (
      <AppSwitcher
        sites={sites}
        defaultSelectedSite={sites[0]}
        control={(props) => (
          <IconButton {...props} aria-label="Applications">
            <IconGridSquares24 />
          </IconButton>
        )}
      />
    );
  },
};

export const Search: Story = {
  render: () => (
    <AppSwitcher
      defaultOpen
      sites={[
        {
          id: 'hq',
          name: 'Headquarters',
          apps: Array.from({ length: 8 }, (_, index) => ({
            id: `app-${index + 1}`,
            name: `Application ${index + 1}`,
            caption: index === 2 ? 'Billing export' : undefined,
            icon,
          })),
        },
      ]}
      control={(props) => (
        <IconButton {...props} aria-label="Applications">
          <IconGridSquares24 />
        </IconButton>
      )}
    />
  ),
};

export const Controlled: Story = {
  render: function Render() {
    const sites: AppSwitcherSite[] = [
      {
        id: 'hq',
        name: 'Headquarters',
        apps: [
          { id: 'monitor', name: 'Monitor', icon },
          { id: 'incidents', name: 'Incidents', icon },
        ],
      },
      {
        id: 'dr',
        name: 'Disaster recovery',
        apps: [{ id: 'backup', name: 'Backup', icon }],
      },
    ];

    const [isOpen, setOpen] = useState(false);
    const [site, setSite] = useState(sites[0]);
    const [app, setApp] = useState(sites[0]?.apps[0]);

    return (
      <FlexBox direction="column" gap="m" alignItems="center">
        <AppSwitcher
          sites={sites}
          isOpen={isOpen}
          onOpenChange={setOpen}
          selectedSite={site}
          selectedApp={app}
          onSelectedSiteChange={setSite}
          onSelectedAppChange={setApp}
          control={(props) => (
            <IconButton {...props} aria-label="Applications">
              <IconGridSquares24 />
            </IconButton>
          )}
        />
        <Typography variant="text-compact">
          {isOpen ? 'Open' : 'Closed'}
          {site ? ` · ${site.name}` : ''}
          {app ? ` · ${app.name}` : ''}
        </Typography>
        <Button onPress={() => setOpen(true)}>Open from outside</Button>
      </FlexBox>
    );
  },
};

export const Tooltip: Story = {
  render: () => (
    <AppSwitcher
      tooltip="Applications"
      sites={[
        {
          id: 'hq',
          name: 'Headquarters',
          apps: [{ id: 'monitor', name: 'Monitor', icon }],
        },
      ]}
      control={(props) => (
        <IconButton {...props} aria-label="Applications">
          <IconGridSquares24 />
        </IconButton>
      )}
    />
  ),
};

export const Placement: Story = {
  render: () => (
    <FlexBox gap="xl" alignItems="center">
      <AppSwitcher
        placement="bottom start"
        sites={[
          {
            id: 'hq',
            name: 'Headquarters',
            apps: [{ id: 'monitor', name: 'Monitor', icon }],
          },
        ]}
        control={(props) => (
          <IconButton {...props} aria-label="Bottom start">
            <IconGridSquares24 />
          </IconButton>
        )}
      />
      <AppSwitcher
        placement="top end"
        offset={12}
        style={{ ['--kbq-app-switcher-inline-size' as string]: '240px' }}
        sites={[
          {
            id: 'hq',
            name: 'Headquarters',
            apps: [{ id: 'monitor', name: 'Monitor', icon }],
          },
        ]}
        control={(props) => (
          <IconButton {...props} aria-label="Top end, narrow">
            <IconGridSquares24 />
          </IconButton>
        )}
      />
    </FlexBox>
  ),
};

export const NativeTrigger: Story = {
  render: () => (
    <AppSwitcher
      sites={[
        {
          id: 'hq',
          name: 'Headquarters',
          apps: [{ id: 'monitor', name: 'Monitor', link: '#monitor', icon }],
        },
      ]}
      control={(props) => (
        <button type="button" {...props} aria-label="Applications">
          <IconGridSquares24 />
        </button>
      )}
    />
  ),
};

export const OuterScroll: Story = {
  render: function Render() {
    const scrollRef = useRef<HTMLDivElement>(null);

    return (
      <div
        ref={scrollRef}
        style={{ blockSize: 160, overflow: 'auto', padding: 24 }}
      >
        <AppSwitcher
          sites={[
            {
              id: 'hq',
              name: 'Headquarters',
              apps: [{ id: 'monitor', name: 'Monitor', icon }],
            },
          ]}
          scrollContainerRefs={[scrollRef]}
          control={(props) => (
            <IconButton {...props} aria-label="Applications">
              <IconGridSquares24 />
            </IconButton>
          )}
        />
        <div style={{ blockSize: 320 }} />
      </div>
    );
  },
};

export const InsidePopover: Story = {
  render: function Render() {
    const [portalNode, setPortalNode] = useState<HTMLDivElement | null>(null);

    return (
      <Popover control={(props) => <Button {...props}>Host popover</Button>}>
        <div ref={setPortalNode}>
          <AppSwitcher
            portalContainer={portalNode ?? undefined}
            sites={[
              {
                id: 'hq',
                name: 'Headquarters',
                apps: [{ id: 'monitor', name: 'Monitor', icon }],
              },
            ]}
            control={(props) => (
              <IconButton {...props} aria-label="Applications">
                <IconGridSquares24 />
              </IconButton>
            )}
          />
        </div>
      </Popover>
    );
  },
};
