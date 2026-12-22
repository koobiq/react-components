import { useContext } from 'react';

import { useBoolean } from '@koobiq/react-core';
import type { Meta, StoryObj } from '@storybook/react';

import { Button } from '../Button';

import {
  ContentPanel,
  ContentPanelContainer,
  ContentPanelContainerContext,
} from './index.js';

const meta = {
  title: 'E2E/ContentPanel',
  component: ContentPanel,
  tags: ['!dev', '!manifest'],
} satisfies Meta<typeof ContentPanel>;

export default meta;

type Story = StoryObj<typeof ContentPanel>;

// The dialog fills the panel, so the test id on it covers the whole panel.
export const Open: Story = {
  render: (args) => (
    <ContentPanelContainer
      defaultOpen
      style={{ inlineSize: 480, blockSize: 240 }}
      slotProps={{ body: { 'data-testid': 'body' } }}
    >
      <ContentPanel
        {...args}
        slotProps={{ dialog: { 'data-testid': 'e2eScreenshotTarget' } }}
      >
        <ContentPanel.Header>Title</ContentPanel.Header>
        <ContentPanel.Body>The scan has finished.</ContentPanel.Body>
        <ContentPanel.Footer>
          <Button>Action</Button>
        </ContentPanel.Footer>
      </ContentPanel>
    </ContentPanelContainer>
  ),
};

export const CustomMargin: Story = {
  ...Open,
  args: { style: { marginInlineStart: 8 } },
};

export const NoMargin: Story = {
  ...Open,
  args: { style: { marginInlineStart: 0 } },
};

// Keep the initial server layout, before the container ref enables the portal.
function PrePortalPanel() {
  const context = useContext(ContentPanelContainerContext);

  return (
    <ContentPanelContainerContext.Provider
      value={{ ...context, portalContainer: null }}
    >
      <ContentPanel data-testid="panel">
        <ContentPanel.Header>Title</ContentPanel.Header>
      </ContentPanel>
    </ContentPanelContainerContext.Provider>
  );
}

export const BeforeHydration: Story = {
  render: () => (
    <ContentPanelContainer
      defaultOpen
      style={{ inlineSize: 480, blockSize: 240 }}
    >
      Main content
      <PrePortalPanel />
    </ContentPanelContainer>
  ),
};

export const Standalone: Story = {
  render: function Render() {
    const [isDocked, { toggle }] = useBoolean(false);

    return (
      <>
        <Button onPress={toggle}>Toggle docking</Button>
        <ContentPanel defaultOpen isDocked={isDocked} data-testid="panel">
          <ContentPanel.Header>Title</ContentPanel.Header>
        </ContentPanel>
      </>
    );
  },
};

export const Docked: Story = {
  render: function Render() {
    const [isDocked, { toggle }] = useBoolean(true);

    return (
      <ContentPanelContainer
        data-testid="e2eScreenshotTarget"
        defaultOpen
        style={{ inlineSize: 480, blockSize: 240 }}
        slotProps={{
          body: {
            'data-testid': 'body',
            style: { display: 'grid', placeItems: 'center' },
          },
        }}
      >
        <Button onPress={toggle}>Toggle docking</Button>
        <ContentPanel isDocked={isDocked} isResizable defaultWidth={240}>
          <ContentPanel.Header>Title</ContentPanel.Header>
          <ContentPanel.Body>The scan has finished.</ContentPanel.Body>
        </ContentPanel>
      </ContentPanelContainer>
    );
  },
};
