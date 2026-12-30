import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

import type { Meta, StoryObj } from '@storybook/react';

import { E2eGrid } from '../../../e2e/E2eGrid';
import { Button } from '../Button';
import { Provider } from '../Provider';

import { Popover, type PopoverPropPlacement } from './index.js';

const meta = {
  title: 'E2E/Popover',
  component: Popover,
  tags: ['!dev', '!manifest'],
} satisfies Meta<typeof Popover>;

export default meta;

type Story = StoryObj<typeof Popover>;

export const Open: Story = {
  render: () => (
    <Popover
      defaultOpen
      control={(props) => <Button {...props}>Block</Button>}
      data-testid="e2eScreenshotTarget"
    >
      <Popover.Header>Block the address?</Popover.Header>
      <Popover.Body>Requests from it will be rejected.</Popover.Body>
      <Popover.Footer>
        <Button>Block</Button>
        <Button variant="fade-contrast-filled">Cancel</Button>
      </Popover.Footer>
    </Popover>
  ),
};

const SmallTriggerCell = ({
  placement,
  triggerStyle,
}: {
  placement: PopoverPropPlacement;
  triggerStyle: CSSProperties;
}) => {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const anchorRef = useRef<HTMLButtonElement | null>(null);

  return (
    <div
      ref={setContainer}
      style={{
        position: 'relative',
        inlineSize: 240,
        blockSize: 130,
        border: '1px dashed var(--kbq-line-contrast-less)',
      }}
    >
      <button
        ref={anchorRef}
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
      {container && (
        <Popover
          isOpen
          isNonModal
          size="auto"
          hideCloseButton
          placement={placement}
          anchorRef={anchorRef}
          portalContainer={container}
          disableFocusManagement
          slotProps={{ backdrop: { hidden: true } }}
        >
          <Popover.Body>
            Small trigger
            <br />
            {placement}
          </Popover.Body>
        </Popover>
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
    'top start') as PopoverPropPlacement;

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
        <Popover
          isOpen
          size="auto"
          hideCloseButton
          hideArrow={hideArrow}
          placement={placement}
          anchorRef={anchorRef}
          crossOffset={crossOffset}
          arrowBoundaryOffset={arrowBoundaryOffset}
          data-testid="overlay"
        >
          <Popover.Body>
            Small trigger popover
            <br />
            Second line for height
          </Popover.Body>
        </Popover>
      )}
    </Provider>
  );
};

export const SmallTriggerGeometry: Story = {
  render: () => <SmallTriggerGeometryFixture />,
};

const VirtualAnchorGeometryFixture = () => {
  const params = new URLSearchParams(window.location.search);

  const placement = (params.get('placement') ||
    'top start') as PopoverPropPlacement;

  const x = parseNumberParam(params.get('x')) ?? 560;
  const y = parseNumberParam(params.get('y')) ?? 340;
  const width = parseNumberParam(params.get('width')) ?? 0;
  const height = parseNumberParam(params.get('height')) ?? 0;
  const offset = parseNumberParam(params.get('offset'));
  const crossOffset = parseNumberParam(params.get('crossOffset'));
  const dir = params.get('dir') === 'rtl' ? 'rtl' : 'ltr';

  // When either is set, the popover portals into a `fixed` container offset
  // from the viewport origin, so the overlay's containing block is not the
  // documentElement.
  const portalLeft = parseNumberParam(params.get('portalLeft'));
  const portalTop = parseNumberParam(params.get('portalTop'));

  const [ready, setReady] = useState(false);

  const [portalContainer, setPortalContainer] = useState<HTMLDivElement | null>(
    null
  );

  useLayoutEffect(() => {
    const previousDir = document.documentElement.dir;
    document.documentElement.dir = dir;
    setReady(true);

    return () => {
      document.documentElement.dir = previousDir;
    };
  }, [dir]);

  const rect = new DOMRect(x, y, width, height);

  const withPositionedPortal =
    portalLeft !== undefined || portalTop !== undefined;

  return (
    <Provider locale={dir === 'rtl' ? 'ar-AE' : 'en-US'}>
      <div
        data-testid="virtual-anchor"
        style={{
          position: 'fixed',
          left: x,
          top: y,
          width,
          height,
          pointerEvents: 'none',
        }}
      />
      {ready && withPositionedPortal && (
        <div
          ref={setPortalContainer}
          data-testid="portal-container"
          style={{
            position: 'fixed',
            left: portalLeft ?? 0,
            top: portalTop ?? 0,
            // Large enough not to constrain the overlay's max-height math;
            // only the offset from the viewport origin matters here.
            inlineSize: 800,
            blockSize: 600,
          }}
        />
      )}
      {ready && (!withPositionedPortal || portalContainer) && (
        <Popover
          isOpen
          size="auto"
          hideCloseButton
          placement={placement}
          offset={offset}
          crossOffset={crossOffset}
          getTargetRect={() => rect}
          portalContainer={portalContainer ?? undefined}
          data-testid="overlay"
        >
          <Popover.Body>
            Virtual anchor popover
            <br />
            Second line for height
          </Popover.Body>
        </Popover>
      )}
    </Provider>
  );
};

export const VirtualAnchorGeometry: Story = {
  render: () => <VirtualAnchorGeometryFixture />,
};
