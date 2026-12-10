import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

import type { Meta, StoryObj } from '@storybook/react';

import { E2eGrid } from '../../../e2e/E2eGrid';
import { Button } from '../Button';
import { Provider } from '../Provider';

import { Tooltip, type TooltipPropPlacement } from './index.js';

const meta = {
  title: 'E2E/Tooltip',
  component: Tooltip,
  tags: ['!dev', '!manifest'],
} satisfies Meta<typeof Tooltip>;

export default meta;

type Story = StoryObj<typeof Tooltip>;

export const Open: Story = {
  render: () => (
    <Tooltip
      defaultOpen
      control={(props) => <Button {...props}>Status</Button>}
      data-testid="e2eScreenshotTarget"
    >
      Blocked by the firewall
    </Tooltip>
  ),
};

const SmallTriggerCell = ({
  placement,
  triggerStyle,
}: {
  placement: TooltipPropPlacement;
  triggerStyle: CSSProperties;
}) => {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);

  return (
    <div
      ref={setContainer}
      style={{
        position: 'relative',
        inlineSize: 220,
        blockSize: 120,
        border: '1px dashed var(--kbq-line-contrast-less)',
      }}
    >
      {container && (
        <Tooltip
          isOpen
          hideArrow={false}
          placement={placement}
          portalContainer={container}
          control={(props) => (
            <button
              {...props}
              type="button"
              aria-label={placement}
              style={{
                position: 'absolute',
                inlineSize: 8,
                blockSize: 8,
                padding: 0,
                border: 0,
                borderRadius: '50%',
                backgroundColor: 'var(--kbq-background-theme)',
                ...triggerStyle,
              }}
            />
          )}
        >
          Small trigger
          <br />
          {placement}
        </Tooltip>
      )}
    </div>
  );
};

export const SmallTrigger: Story = {
  render: () => (
    <E2eGrid columns={2}>
      <SmallTriggerCell
        placement="top start"
        triggerStyle={{ insetInlineStart: 32, insetBlockEnd: 24 }}
      />
      <SmallTriggerCell
        placement="top end"
        triggerStyle={{ insetInlineEnd: 32, insetBlockEnd: 24 }}
      />
      <SmallTriggerCell
        placement="start top"
        triggerStyle={{ insetInlineEnd: 24, insetBlockStart: 32 }}
      />
      <SmallTriggerCell
        placement="end bottom"
        triggerStyle={{ insetInlineStart: 24, insetBlockEnd: 32 }}
      />
    </E2eGrid>
  ),
};

const parseNumberParam = (value: string | null): number | undefined => {
  if (value === null || value === '') {
    return undefined;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : undefined;
};

const SmallTriggerGeometryFixture = () => {
  const params = new URLSearchParams(window.location.search);

  const placement = (params.get('placement') ||
    'top start') as TooltipPropPlacement;

  const width = parseNumberParam(params.get('width')) ?? 8;
  const height = parseNumberParam(params.get('height')) ?? 8;
  const dir = params.get('dir') === 'rtl' ? 'rtl' : 'ltr';
  const hideArrow = params.get('hideArrow') === 'true';
  const crossOffset = parseNumberParam(params.get('crossOffset'));

  const arrowBoundaryOffset = parseNumberParam(
    params.get('arrowBoundaryOffset')
  );

  const left = parseNumberParam(params.get('left'));
  const right = parseNumberParam(params.get('right'));
  const top = parseNumberParam(params.get('top'));
  const bottom = parseNumberParam(params.get('bottom'));

  const anchorRef = useRef<HTMLButtonElement | null>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const previousDir = document.documentElement.dir;
    document.documentElement.dir = dir;
    setReady(true);

    return () => {
      document.documentElement.dir = previousDir;
    };
  }, [dir]);

  const triggerPositionStyle: CSSProperties = {
    position: 'fixed',
    boxSizing: 'border-box',
    width,
    height,
    padding: 0,
    border: 0,
    backgroundColor: 'var(--kbq-background-theme)',
    ...(left !== undefined
      ? { left }
      : right !== undefined
        ? { right }
        : { left: 560 }),
    ...(top !== undefined
      ? { top }
      : bottom !== undefined
        ? { bottom }
        : { top: 340 }),
  };

  return (
    <Provider locale={dir === 'rtl' ? 'ar-AE' : 'en-US'}>
      <button
        ref={anchorRef}
        type="button"
        data-testid="trigger"
        aria-label="Small trigger"
        style={triggerPositionStyle}
      />
      {ready && (
        <Tooltip
          isOpen
          hideArrow={hideArrow}
          placement={placement}
          anchorRef={anchorRef}
          crossOffset={crossOffset}
          arrowBoundaryOffset={arrowBoundaryOffset}
          data-testid="overlay"
        >
          Small trigger tooltip
          <br />
          Second line for height
        </Tooltip>
      )}
    </Provider>
  );
};

export const SmallTriggerGeometry: Story = {
  render: () => <SmallTriggerGeometryFixture />,
};
