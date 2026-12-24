import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Button } from '../Button';
import { Provider } from '../Provider';

import { FilterBar } from './FilterBar';
import { PipeControl } from './PipeControl';
import { defaultFilterBarPipes } from './pipeRegistry';
import type { FilterBarFilter, FilterBarPipe } from './types';

const renderControl = (ui: React.ReactElement) =>
  render(<Provider locale="en-US">{ui}</Provider>);

const createFilter = (pipes: FilterBarPipe[]): FilterBarFilter => ({
  name: 'Filter',
  pipes,
  saved: false,
  changed: false,
  readonly: false,
  disabled: false,
});

describe('PipeControl', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders a non-interactive readonly label when control is absent', () => {
    renderControl(
      <PipeControl label="Status" valueLabel="Active" isEmpty={false} />
    );

    expect(screen.getByText('Status')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    expect(screen.getByText('Status').parentElement?.className).toMatch(
      /(^|_)readonlyLabel(_|-)/
    );
  });

  it('disables the action button and suppresses its tooltip when disabled', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();

    renderControl(
      <PipeControl
        label="Status"
        valueLabel="Active"
        isDisabled
        action="clear"
        onAction={onAction}
        control={(props) => (
          <Button {...props} variant="fade-contrast-filled">
            Status Active
          </Button>
        )}
      />
    );

    const action = screen.getByRole('button', { name: 'Clear' });

    expect(action).toBeDisabled();

    await user.click(action);
    expect(onAction).not.toHaveBeenCalled();

    await user.hover(action);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('renders no action for an empty cleanable-only pipe', () => {
    const pipe: FilterBarPipe = {
      type: 'readonly',
      name: 'Status',
      value: null,
      cleanable: true,
      removable: false,
      disabled: false,
    };

    renderControl(<FilterBar defaultFilter={createFilter([pipe])} />);

    expect(screen.getByText('Status')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('uses Clear instead of Remove when both cleanable and removable are set, even when empty', async () => {
    const user = userEvent.setup();
    const onClearPipe = vi.fn();
    const onRemovePipe = vi.fn();

    const pipe: FilterBarPipe = {
      type: 'readonly',
      name: 'Status',
      value: 'Active',
      cleanable: true,
      removable: true,
      disabled: false,
    };

    renderControl(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        onClearPipe={onClearPipe}
        onRemovePipe={onRemovePipe}
      />
    );

    const clearButton = screen.getByRole('button', { name: 'Clear' });

    expect(
      screen.queryByRole('button', { name: 'Remove' })
    ).not.toBeInTheDocument();

    await user.click(clearButton);

    expect(onClearPipe).toHaveBeenCalledWith(pipe);
    expect(onRemovePipe).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Clear' })).toBeInTheDocument();
  });

  it('shows Remove only when removable is set without cleanable', () => {
    const pipe: FilterBarPipe = {
      type: 'readonly',
      name: 'Status',
      value: 'Active',
      cleanable: false,
      removable: true,
      disabled: true,
    };

    renderControl(<FilterBar defaultFilter={createFilter([pipe])} />);

    const remove = screen.getByRole('button', { name: 'Remove' });

    expect(remove).toBeDisabled();

    expect(
      screen.queryByRole('button', { name: 'Clear' })
    ).not.toBeInTheDocument();
  });

  it('shows a combined tooltip only when the label or value is clipped', async () => {
    const user = userEvent.setup();

    const scrollWidth = vi
      .spyOn(HTMLElement.prototype, 'scrollWidth', 'get')
      .mockReturnValue(200);

    const clientWidth = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(80);

    const { rerender } = renderControl(
      <PipeControl
        label="Very long status name"
        valueLabel="Very long status value"
        isOpen={false}
        isEmpty={false}
        control={(props) => (
          <Button {...props} variant="fade-contrast-filled">
            Very long status name Very long status value
          </Button>
        )}
      />
    );

    const trigger = screen.getByRole('button', {
      name: /Very long status name/,
    });

    await user.hover(trigger);

    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Very long status name'
    );

    expect(screen.getByRole('tooltip')).toHaveTextContent(
      'Very long status value'
    );

    scrollWidth.mockReturnValue(80);
    clientWidth.mockReturnValue(200);

    rerender(
      <Provider locale="en-US">
        <PipeControl
          label="Short"
          valueLabel="Ok"
          isOpen={false}
          isEmpty={false}
          control={(props) => (
            <Button {...props} variant="fade-contrast-outline">
              Short Ok
            </Button>
          )}
        />
      </Provider>
    );

    await user.unhover(trigger);
    await user.hover(screen.getByRole('button', { name: /Short/ }));

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('shows a localized action tooltip on hover and keyboard focus when enabled', async () => {
    const user = userEvent.setup();

    const view = renderControl(
      <PipeControl
        label="Status"
        valueLabel="Active"
        action="clear"
        onAction={vi.fn()}
        control={(props) => <Button {...props}>Status Active</Button>}
      />
    );

    const clearButton = screen.getByRole('button', { name: 'Clear' });

    await user.hover(clearButton);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Clear');

    await user.unhover(clearButton);

    await waitFor(() =>
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    );

    await user.tab();
    await user.tab();
    expect(clearButton).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Clear');

    view.rerender(
      <Provider locale="ru-RU">
        <PipeControl
          label="Status"
          valueLabel="Active"
          action="remove"
          onAction={vi.fn()}
          control={(props) => <Button {...props}>Status Active</Button>}
        />
      </Provider>
    );

    const removeButton = screen.getByRole('button', { name: 'Удалить' });

    await user.hover(removeButton);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Удалить');
  });

  it('exposes built-in readonly renderer in the default registry', () => {
    expect(defaultFilterBarPipes.get('readonly')).toBeDefined();
  });
});
