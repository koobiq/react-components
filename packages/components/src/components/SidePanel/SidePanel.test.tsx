import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createRef } from 'react';

import type * as ReactCore from '@koobiq/react-core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi, beforeEach } from 'vitest';

import { Button } from '../Button';
import { Provider } from '../Provider';

import { SidePanelContent, SidePanelFooter, SidePanelHeader } from './index';
import { SidePanel } from './SidePanel';
import panelStyles from './SidePanel.module.css';
import {
  sidePanelPropPlacement,
  type SidePanelProps,
  sidePanelPropSize,
} from './types';
import * as useSidePanelResizeModule from './useSidePanelResize';

const resizeMocks = vi.hoisted(() => ({
  observedSize: { width: 640, height: 400 },
}));

vi.mock('@koobiq/react-core', async () => {
  const React = await import('react');
  const actual = await vi.importActual<typeof ReactCore>('@koobiq/react-core');

  return {
    ...actual,
    useElementSize: () => ({
      ref: React.useRef<HTMLDivElement>(null),
      width: resizeMocks.observedSize.width,
      height: resizeMocks.observedSize.height,
    }),
  };
});

describe('SidePanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const onOpenChange = vi.fn();

  const baseProps: SidePanelProps = {
    'data-testid': 'root',
    onOpenChange,
    slotProps: {
      dialog: {
        'data-testid': 'dialog',
      },
    },
  };

  const getRoot = () => screen.getByTestId('root');
  const getDialog = () => screen.getByTestId('dialog');

  function getBackdrop(): HTMLDivElement | null {
    return screen.queryByTestId('backdrop');
  }

  const getCloseButton = () => screen.getByTestId('close-button');

  it('should forward a ref', () => {
    const ref = createRef<HTMLDivElement>();

    render(<SidePanel {...baseProps} ref={ref} isOpen />);

    expect(ref.current).toBe(getRoot());
  });

  it('should merge a custom class name with the default ones', () => {
    const className = 'foo';

    render(<SidePanel {...baseProps} className={className} isOpen />);

    const root = getRoot();
    expect(root?.className).toContain(className);
  });

  describe('check the size prop', () => {
    it.each(sidePanelPropSize)('should apply the size as a "%s"', (size) => {
      render(<SidePanel {...baseProps} size={size} isOpen />);

      expect(getRoot()).toHaveAttribute('data-size', size);
    });
  });

  describe('check the placement prop', () => {
    it.each(sidePanelPropPlacement)(
      'should apply the placement as a "%s"',
      (placement) => {
        render(<SidePanel {...baseProps} placement={placement} isOpen />);

        expect(getRoot()).toHaveAttribute('data-placement', placement);
      }
    );

    it('honors deprecated position="right" when placement is omitted', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

      render(<SidePanel {...baseProps} isOpen isResizable position="right" />);

      warn.mockRestore();

      const root = getRoot();

      expect(root).toHaveAttribute('data-placement', 'end');
      expect(root.className).toContain(panelStyles.right);
      expect(root.className).not.toContain(panelStyles.start);

      expect(screen.getByRole('separator')).toHaveAttribute(
        'data-direction-x',
        '-1'
      );
    });
  });

  describe('check slots', () => {
    const dialogRef = createRef<HTMLDivElement>();
    const backdropRef = createRef<HTMLDivElement>();

    describe('dialog', () => {
      it('should merge a custom props with the default ones', () => {
        render(
          <SidePanel
            slotProps={{
              dialog: {
                'data-testid': 'dialog',
                className: 'foo',
                ref: dialogRef,
              },
            }}
            defaultOpen
          />
        );

        const dialog = getDialog();
        expect(dialog).toHaveClass('foo');
        expect(dialog).toHaveClass(panelStyles.card);
        expect(dialogRef.current).toBe(dialog);
      });
    });

    describe('backdrop', () => {
      it('should merge a custom props with the default ones', () => {
        render(
          <SidePanel
            slotProps={{
              backdrop: {
                'data-testid': 'backdrop',
                className: 'bar',
                ref: backdropRef,
              },
            }}
            defaultOpen
          />
        );

        const backdrop = getBackdrop();
        expect(backdrop).toHaveClass('bar');
        expect(backdropRef.current).toBe(backdrop);
      });
    });
  });

  describe('close button', () => {
    it('check the hideCloseButton prop', () => {
      const { rerender } = render(<SidePanel {...baseProps} isOpen />);

      expect(getDialog()).toHaveAttribute('data-close-button', 'true');

      rerender(<SidePanel {...baseProps} hideCloseButton isOpen />);

      expect(getDialog()).not.toHaveAttribute('data-close-button');
    });

    it('should call the onOpenChange handler when clicked', async () => {
      const onOpenChange = vi.fn();
      const onPress = vi.fn();

      render(
        <SidePanel
          {...baseProps}
          slotProps={{
            dialog: {
              slotProps: {
                'close-button': {
                  'data-testid': 'close-button',
                  onPress,
                },
              },
            },
          }}
          onOpenChange={onOpenChange}
          defaultOpen
        />
      );

      const closeButton = getCloseButton();

      await userEvent.click(closeButton);

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onPress).toHaveBeenCalledTimes(1);
    });
  });

  it('should apply the focus trap', async () => {
    render(
      <>
        <button />
        <SidePanel defaultOpen hideCloseButton>
          <input data-testid="input" />
        </SidePanel>
      </>
    );

    await userEvent.tab();
    await userEvent.tab();

    expect(screen.getByTestId('input')).toHaveFocus();
  });

  it('should not apply the focus trap when {disableFocusManagement} is set', async () => {
    render(
      <>
        <button data-testid="button" />
        <SidePanel defaultOpen hideCloseButton disableFocusManagement>
          <input data-testid="input" />
        </SidePanel>
      </>
    );

    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();

    expect(screen.getByTestId('button')).toHaveFocus();
  });

  it('should call the {onOpenChange} callback when the click outside is completed', async () => {
    const { rerender } = render(<SidePanel {...baseProps} isOpen={false} />);

    await userEvent.click(document.body);

    rerender(
      <>
        <button data-testid="button" />
        <SidePanel {...baseProps} isOpen />
      </>
    );

    await userEvent.click(screen.getByTestId('button'));

    expect(onOpenChange).toHaveBeenCalledTimes(1);
  });

  it('should not call the {onOpenChange} callback when the click outside is completed and the {disableExitOnClickOutside} is set', async () => {
    render(
      <>
        <button data-testid="button" />
        <SidePanel {...baseProps} isOpen disableExitOnClickOutside />
      </>
    );

    await userEvent.click(screen.getByTestId('button'));

    expect(onOpenChange).toHaveBeenCalledTimes(0);
  });

  it('should call the {onOpenChange} callback when the {ESC} is pressed', async () => {
    const { rerender } = render(<SidePanel {...baseProps} isOpen />);

    await userEvent.keyboard('{Escape}');

    expect(onOpenChange).toHaveBeenCalledTimes(1);

    rerender(<SidePanel {...baseProps} isOpen={false} />);

    await userEvent.keyboard('{Escape}');

    expect(onOpenChange).toHaveBeenCalledTimes(1);
  });

  it('should call the {onOpenChange} callback when the {ESC} is pressed and the {disableExitOnEscapeKeyDown} is set', async () => {
    render(<SidePanel {...baseProps} isOpen disableExitOnEscapeKeyDown />);

    await userEvent.keyboard('{Escape}');

    expect(onOpenChange).toHaveBeenCalledTimes(0);
  });

  it('should hide the backdrop when {hideBackdrop} is set', async () => {
    render(<SidePanel {...baseProps} defaultOpen hideBackdrop />);

    expect(getBackdrop()).not.toBeInTheDocument();
  });

  describe('control', () => {
    it('should open the component when the control is clicked', async () => {
      const onOpenChange = vi.fn((value) => value);

      render(
        <SidePanel
          {...baseProps}
          onOpenChange={onOpenChange}
          control={(props) => (
            <Button as="button" data-testid="control" {...props} />
          )}
        />
      );

      await userEvent.click(screen.getByTestId('control'));

      expect(onOpenChange).toHaveBeenCalledTimes(1);

      expect(onOpenChange.mock.results[0]?.value).toStrictEqual(true);
    });
  });

  describe('card', () => {
    it('should render the header, body and footer inside the card', () => {
      render(
        <SidePanel {...baseProps} isOpen>
          <SidePanel.Header>Title</SidePanel.Header>
          <SidePanel.Body>Body</SidePanel.Body>
          <SidePanel.Footer>Footer</SidePanel.Footer>
        </SidePanel>
      );

      expect(getDialog()).toHaveClass(panelStyles.card);
      expect(screen.getByText('Title')).toHaveClass(panelStyles.header);
      expect(screen.getByText('Body')).toHaveClass(panelStyles.body);
      expect(screen.getByText('Footer')).toHaveClass(panelStyles.footer);
    });

    it('should keep deprecated aliases bound to the compound sections', () => {
      expect(SidePanelHeader).toBe(SidePanel.Header);
      expect(SidePanelContent).toBe(SidePanel.Body);
      expect(SidePanelFooter).toBe(SidePanel.Footer);
    });
  });

  describe('content', () => {
    it('should display the content as the string', () => {
      render(
        <SidePanel {...baseProps} defaultOpen>
          foo
        </SidePanel>
      );

      expect(screen.getByText('foo')).toBeInTheDocument();
    });

    it('should keep custom children inside the dialog scroll wrapper', () => {
      render(
        <SidePanel {...baseProps} isOpen>
          <div data-testid="custom">foo</div>
        </SidePanel>
      );

      const dialog = getDialog();
      const wrapper = dialog.lastElementChild as HTMLElement;

      expect(wrapper).toContainElement(screen.getByTestId('custom'));
      expect(wrapper).not.toHaveClass(panelStyles.header);
      expect(wrapper).not.toHaveClass(panelStyles.body);
      expect(wrapper).not.toHaveClass(panelStyles.footer);
    });

    it('should wrap custom children in a scroll area when mixed with sections', () => {
      render(
        <SidePanel {...baseProps} isOpen>
          <SidePanel.Header>Title</SidePanel.Header>
          <div data-testid="custom">Tall custom content</div>
          <SidePanel.Footer>Footer</SidePanel.Footer>
        </SidePanel>
      );

      const dialog = getDialog();
      const custom = screen.getByTestId('custom');
      const scrollArea = custom.parentElement as HTMLElement;

      expect(scrollArea).toHaveClass(panelStyles.customContent);
      expect(scrollArea.parentElement).toBe(dialog.lastElementChild);
      expect(screen.getByText('Title')).toHaveClass(panelStyles.header);
      expect(screen.getByText('Footer')).toHaveClass(panelStyles.footer);
    });

    it('should not treat a nested section as a direct compound section', () => {
      render(
        <SidePanel {...baseProps} isOpen>
          <div data-testid="custom">
            <SidePanel.Header>Nested title</SidePanel.Header>
          </div>
        </SidePanel>
      );

      const dialog = getDialog();
      const wrapper = dialog.lastElementChild as HTMLElement;

      expect(wrapper).toContainElement(screen.getByTestId('custom'));
      expect(screen.getByTestId('custom').parentElement).toBe(wrapper);
    });

    it('should display the content as the render function', () => {
      render(
        <SidePanel {...baseProps} defaultOpen>
          {() => <>foo</>}
        </SidePanel>
      );

      expect(screen.getByText('foo')).toBeInTheDocument();
    });

    it('should close the component when the {close} is fired', async () => {
      const onOpenChange = vi.fn((value) => value);

      render(
        <SidePanel {...baseProps} onOpenChange={onOpenChange} defaultOpen>
          {({ close }) => <button onClick={close} data-testid="close" />}
        </SidePanel>
      );

      await userEvent.click(screen.getByTestId('close'));

      expect(onOpenChange).toHaveBeenCalledTimes(1);

      expect(onOpenChange.mock.results[0]?.value).toStrictEqual(false);
    });
  });

  describe('resize', () => {
    beforeEach(() => {
      vi.stubGlobal('PointerEvent', undefined);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('renders no resize handle unless isResizable is set', () => {
      render(<SidePanel {...baseProps} isOpen />);

      expect(screen.queryByRole('separator')).not.toBeInTheDocument();
    });

    it('renders a separator on the inner edge', () => {
      render(<SidePanel {...baseProps} isOpen isResizable placement="end" />);

      const separator = screen.getByRole('separator');

      expect(separator).toHaveAttribute('data-direction-x', '-1');
      expect(separator).toHaveAttribute('aria-orientation', 'vertical');
      expect(separator).toHaveAttribute('aria-valuemin', '400');
      expect(separator).toHaveAttribute('aria-valuemax', '960');
    });

    it('changes the handle cursor at the width bounds', () => {
      const { rerender } = render(
        <SidePanel
          {...baseProps}
          isOpen
          isResizable
          placement="end"
          width={640}
        />
      );

      expect(screen.getByRole('separator')).toHaveStyle({
        cursor: 'col-resize',
      });

      rerender(
        <SidePanel
          {...baseProps}
          isOpen
          isResizable
          placement="end"
          width={400}
        />
      );

      expect(screen.getByRole('separator')).toHaveStyle({ cursor: 'w-resize' });

      rerender(
        <SidePanel
          {...baseProps}
          isOpen
          isResizable
          placement="end"
          width={960}
        />
      );

      expect(screen.getByRole('separator')).toHaveStyle({ cursor: 'e-resize' });
    });

    it('keeps the handle hit area on the panel', () => {
      render(<SidePanel {...baseProps} isOpen isResizable placement="end" />);

      expect(screen.getByRole('separator').className).toContain(
        panelStyles.handle
      );
    });

    it('flips the handle for placement start and for RTL', () => {
      const { rerender } = render(
        <SidePanel {...baseProps} isOpen isResizable placement="start" />
      );

      expect(screen.getByRole('separator')).toHaveAttribute(
        'data-direction-x',
        '1'
      );

      rerender(
        <Provider locale="he-IL">
          <SidePanel {...baseProps} isOpen isResizable placement="end" />
        </Provider>
      );

      expect(screen.getByRole('separator')).toHaveAttribute(
        'data-direction-x',
        '1'
      );
    });

    it('does not write an inline width until the user resizes', () => {
      render(
        <SidePanel
          {...baseProps}
          isOpen
          isResizable
          slotProps={{ panel: { 'data-testid': 'panel' } }}
        />
      );

      expect(screen.getByTestId('panel')).not.toHaveAttribute(
        'data-managed-width'
      );

      expect(screen.getByTestId('panel').style.width).toBe('');
    });

    it('does not write inline min or max width until the width is managed', () => {
      render(
        <SidePanel
          {...baseProps}
          isOpen
          isResizable
          slotProps={{ panel: { 'data-testid': 'panel' } }}
        />
      );

      const panel = screen.getByTestId('panel');

      expect(panel).not.toHaveAttribute('data-managed-width');
      expect(panel.style.width).toBe('');
      expect(panel.style.minWidth).toBe('');
      expect(panel.style.maxWidth).toBe('');

      const separator = screen.getByRole('separator');

      expect(separator).toHaveAttribute('aria-valuemin', '400');
      expect(separator).toHaveAttribute('aria-valuemax', '960');
    });

    it('keeps the handle out of the tab order and ignores arrow keys', () => {
      const onResize = vi.fn();

      render(
        <SidePanel
          {...baseProps}
          isOpen
          isResizable
          placement="end"
          onResize={onResize}
        />
      );

      const separator = screen.getByRole('separator');

      expect(separator).toHaveAttribute('tabindex', '-1');

      act(() => {
        fireEvent.keyDown(separator, { key: 'ArrowLeft' });
        fireEvent.keyDown(separator, { key: 'ArrowLeft', shiftKey: true });
      });

      expect(onResize).not.toHaveBeenCalled();
    });

    it('returns to the size preset on double-click', () => {
      const onResize = vi.fn();

      render(
        <SidePanel
          {...baseProps}
          isOpen
          isResizable
          placement="end"
          defaultWidth={700}
          onResize={onResize}
        />
      );

      act(() => {
        fireEvent.doubleClick(screen.getByRole('separator'));
      });

      expect(onResize).toHaveBeenLastCalledWith(700);
    });

    it('applies a controlled width and keeps the panel absolutely positioned', () => {
      render(
        <SidePanel
          {...baseProps}
          isOpen
          isResizable
          width={700}
          slotProps={{ panel: { 'data-testid': 'panel' } }}
        />
      );

      const panel = screen.getByTestId('panel');

      expect(panel).toHaveAttribute('data-managed-width', 'true');
      expect(panel).toHaveStyle({ width: '700px' });
      expect(panel.className).toContain(panelStyles.panel);
    });

    it('re-clamps a managed width when the viewport shrinks', () => {
      const onResize = vi.fn();

      vi.stubGlobal('innerWidth', 1200);

      render(
        <SidePanel
          {...baseProps}
          isOpen
          isResizable
          defaultWidth={900}
          onResize={onResize}
          slotProps={{ panel: { 'data-testid': 'panel' } }}
        />
      );

      expect(screen.getByTestId('panel')).toHaveStyle({ width: '900px' });
      expect(onResize).not.toHaveBeenCalled();

      act(() => {
        vi.stubGlobal('innerWidth', 500);
        fireEvent(window, new Event('resize'));
      });

      expect(screen.getByTestId('panel')).toHaveStyle({ width: '500px' });
      expect(onResize).toHaveBeenCalledTimes(1);
      expect(onResize).toHaveBeenCalledWith(500);
      vi.unstubAllGlobals();
    });

    it('keeps the size preset when width is set but the panel is not resizable', () => {
      render(
        <SidePanel
          {...baseProps}
          isOpen
          width={700}
          slotProps={{ panel: { 'data-testid': 'panel' } }}
        />
      );

      expect(screen.queryByRole('separator')).not.toBeInTheDocument();

      const panel = screen.getByTestId('panel');

      expect(panel).not.toHaveAttribute('data-managed-width');
      expect(panel.style.width).toBe('');
    });

    it('passes the current viewport width into the resize hook', () => {
      const hookSpy = vi.spyOn(useSidePanelResizeModule, 'useSidePanelResize');

      render(<SidePanel {...baseProps} />);

      try {
        expect(hookSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            viewportWidth: window.innerWidth,
          })
        );
      } finally {
        hookSpy.mockRestore();
      }
    });
  });
});

describe('SidePanel layout contract', () => {
  const css = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), 'SidePanel.module.css'),
    'utf8'
  );

  it('should inset the card by the shell gap without painting the shell', () => {
    expect(css).toMatch(/padding-block:\s*var\(--kbq-size-s\)/);
    expect(css).toMatch(/padding-inline:\s*var\(--kbq-size-s\) 0/);
    expect(css).toMatch(/padding-inline:\s*0 var\(--kbq-size-s\)/);
    expect(css).toMatch(/background-color:\s*transparent/);
    expect(css).toMatch(/box-shadow:\s*none/);
    expect(css).not.toMatch(/--kbq-background-card/);
    expect(css).not.toMatch(/--kbq-shadow-popup/);
    expect(css).not.toMatch(/--kbq-size-3xl/);
  });

  it('should let the resize handle receive pointer events on the shell', () => {
    expect(css).toMatch(/\.handle[\s\S]*pointer-events:\s*auto/);
  });

  it('should keep the dialog wrapper as a layout column for compound sections', () => {
    expect(css).toMatch(
      /\.card > :last-child \{[\s\S]*display:\s*flex[\s\S]*flex-direction:\s*column[\s\S]*min-block-size:\s*0[\s\S]*overflow:\s*hidden/
    );

    expect(css).toMatch(
      /\.card:not\([\s\S]*> :last-child > \.header,[\s\S]*> :last-child > \.body,[\s\S]*> :last-child > \.footer[\s\S]*> :last-child \{[\s\S]*overflow:\s*auto/
    );
  });

  it('should keep a constrained scroll area for custom children', () => {
    expect(css).toMatch(
      /\.customContent \{[\s\S]*flex:[\s\S]*min-block-size:\s*0[\s\S]*overflow:\s*auto/
    );
  });

  it('should keep the card surface and squircle', () => {
    expect(css).toMatch(/background-color:\s*var\(--kbq-background-bg\)/);
    expect(css).toMatch(/box-shadow:\s*var\(--kbq-shadow-overlay\)/);
    expect(css).toMatch(/@mixin squircle var\(--kbq-size-border-radius\)/);
  });

  it('should reserve header space for the close button', () => {
    expect(css).toMatch(
      /\.card\[data-close-button='true'\] \.header \{[\s\S]*line-height:\s*calc\(var\(--kbq-size-l\) \* 2\)[\s\S]*padding-inline-end:\s*calc\(var\(--kbq-size-l\) \* 2 \+ var\(--kbq-size-xxl\)\)/
    );

    expect(css).toMatch(/@mixin ellipsis/);
  });

  it('should map placement padding to the outer shell edge', () => {
    expect(css).toMatch(
      /\.base\.left \.panel \{[\s\S]*padding-inline:\s*var\(--kbq-size-s\) 0/
    );

    expect(css).toMatch(
      /\.base\.right \.panel \{[\s\S]*padding-inline:\s*0 var\(--kbq-size-s\)/
    );

    expect(css).toMatch(
      /\.base\.start \.panel \{[\s\S]*padding-inline:\s*var\(--kbq-size-s\) 0/
    );

    expect(css).toMatch(
      /\.base\.end \.panel \{[\s\S]*padding-inline:\s*0 var\(--kbq-size-s\)/
    );
  });

  it('should use inner and outer padding from the spec', () => {
    expect(css).toMatch(
      /\.card \.header \{[\s\S]*padding-inline:\s*var\(--kbq-size-xxl\) var\(--kbq-size-l\)/
    );

    expect(css).toMatch(
      /padding:\s*1px var\(--kbq-size-xxl\) var\(--kbq-size-xxl\)/
    );

    expect(css).toMatch(
      /padding:\s*var\(--kbq-size-xl\) var\(--kbq-size-xxl\)/
    );

    expect(css).toMatch(/gap:\s*var\(--kbq-size-l\)/);
  });
});
