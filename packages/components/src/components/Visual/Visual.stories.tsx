import type { Meta, StoryObj } from '@storybook/react';

import type { VisualProps } from './types';
import { Visual } from './Visual';
import { VisualProvider } from './VisualProvider';

const meta = {
  title: 'Components/Visual',
  component: Visual,
  parameters: {
    layout: 'centered',
  },
  decorators: [
    (Story) => (
      <VisualProvider basePath="/assets/images">
        <Story />
      </VisualProvider>
    ),
  ],
  tags: ['status:new'],
} satisfies Meta<typeof Visual>;

export default meta;
type Story = StoryObj<VisualProps>;

export const Base: Story = {
  args: {
    name: 'empty_192',
    alt: 'No data',
  },
};

export const Sizes: Story = {
  args: {
    name: 'empty_192',
    alt: 'No data',
    sizes: '80px',
  },
  render: (args) => (
    <div style={{ inlineSize: 80 }}>
      <Visual {...args} />
    </div>
  ),
};

export const Fallback: Story = {
  args: {
    name: 'empty_192',
    alt: 'No data',
    basePath: 'https://koobiq.io/assets/missing',
    fallback: 'The image failed to load, fallback content instead',
  },
};
