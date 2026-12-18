import type { Meta, StoryObj } from '@storybook/react';

import { Button } from '../Button';

import { SidePanel } from './index.js';

const meta = {
  title: 'E2E/SidePanel',
  component: SidePanel,
  tags: ['!dev', '!manifest'],
} satisfies Meta<typeof SidePanel>;

export default meta;

type Story = StoryObj<typeof SidePanel>;

// The panel includes the card and the gap, so the screenshot shows the inset.
export const Open: Story = {
  render: () => (
    <SidePanel
      defaultOpen
      size="small"
      slotProps={{
        panel: { 'data-testid': 'e2eScreenshotTarget' },
        dialog: { 'data-testid': 'card' },
      }}
    >
      <SidePanel.Header data-testid="header">Rule details</SidePanel.Header>
      <SidePanel.Body data-testid="body">
        The rule applies to all sensors.
      </SidePanel.Body>
      <SidePanel.Footer data-testid="footer">
        <Button>Save</Button>
        <Button variant="fade-contrast-filled">Cancel</Button>
      </SidePanel.Footer>
    </SidePanel>
  ),
};

export const Resizable: Story = {
  render: () => (
    <SidePanel
      defaultOpen
      isResizable
      size="small"
      placement="start"
      slotProps={{
        panel: { 'data-testid': 'e2eScreenshotTarget' },
      }}
    >
      <SidePanel.Header>Rule details</SidePanel.Header>
      <SidePanel.Body>Drag the inner edge.</SidePanel.Body>
    </SidePanel>
  ),
};

export const MixedChildren: Story = {
  render: () => (
    <SidePanel
      defaultOpen
      size="small"
      slotProps={{
        dialog: { 'data-testid': 'card' },
      }}
    >
      <SidePanel.Header data-testid="header">Rule details</SidePanel.Header>
      <div data-testid="custom" style={{ minHeight: 800 }}>
        Tall custom content
      </div>
    </SidePanel>
  ),
};

export const CustomChildren: Story = {
  render: () => (
    <SidePanel
      defaultOpen
      size="small"
      slotProps={{
        dialog: { 'data-testid': 'card' },
      }}
    >
      <div data-testid="custom" style={{ minHeight: 800 }}>
        Tall custom content
      </div>
    </SidePanel>
  ),
};
