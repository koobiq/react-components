import { createRef } from 'react';

import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Button } from '../Button';
import { Provider } from '../Provider';

import { FilterBar } from './FilterBar';
import { defaultFilterBarPipes } from './pipeRegistry';
import type {
  FilterBarFilter,
  FilterBarPipe,
  FilterBarPipeRegistry,
  FilterBarPipeRendererProps,
  FilterBarRef,
  FilterBarSaveEvent,
} from './types';

const createPipe = (overrides: Partial<FilterBarPipe> = {}): FilterBarPipe =>
  ({
    type: 'text',
    name: 'Status',
    value: 'Active',
    cleanable: false,
    removable: false,
    disabled: false,
    ...overrides,
  }) as FilterBarPipe;

const createFilter = (
  overrides: Partial<FilterBarFilter> = {}
): FilterBarFilter => ({
  name: 'Alpha',
  pipes: [createPipe()],
  saved: true,
  changed: false,
  readonly: false,
  disabled: false,
  ...overrides,
});

const EditPipe = ({ pipe, label, onChange }: FilterBarPipeRendererProps) => (
  <div data-testid={`edit-${String(pipe.id ?? pipe.name)}`}>
    <span>{label}</span>
    <span data-testid="pipe-value">{String(pipe.value ?? '')}</span>
    <Button onPress={() => onChange('Edited')}>Edit pipe</Button>
  </div>
);

const registry: FilterBarPipeRegistry = new Map(defaultFilterBarPipes).set(
  'custom-edit',
  EditPipe
);

const renderBar = (
  ui: React.ReactElement,
  locale = 'en-US'
): ReturnType<typeof render> =>
  render(<Provider locale={locale}>{ui}</Provider>);

const openPicker = async (
  user: ReturnType<typeof userEvent.setup>,
  name = 'Filters'
) => {
  await user.click(screen.getByRole('button', { name }));
};

const getMenuItems = (menu: HTMLElement): string[] =>
  within(menu)
    .queryAllByRole('menuitem')
    .map((item) => item.textContent ?? '');

describe('SavedFilters', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders no picker when the filters prop is undefined', () => {
    renderBar(<FilterBar defaultFilter={createFilter()} />);

    expect(
      screen.queryByRole('button', { name: 'Filter actions' })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', { name: 'Filters' })
    ).not.toBeInTheDocument();
  });

  it('selecting copies active records but reports the original saved filter', async () => {
    const user = userEvent.setup();

    const savedPipe = createPipe({
      id: 'status',
      type: 'custom-edit',
      value: 'Original',
    });

    const saved = createFilter({ name: 'Alpha', pipes: [savedPipe] });
    const beta = createFilter({ name: 'Beta' });
    const onFilterChange = vi.fn();
    const onSelectFilter = vi.fn();

    const { rerender } = renderBar(
      <FilterBar
        filter={null}
        filters={{ items: [saved, beta], onSelectFilter }}
        pipeRegistry={registry}
        onFilterChange={onFilterChange}
      />
    );

    await openPicker(user);

    const listbox = screen.getByRole('listbox');

    expect(
      listbox.querySelectorAll('[data-slot="filter-bar-saved-filter"]')
    ).toHaveLength(2);

    await user.click(within(listbox).getByRole('option', { name: 'Alpha' }));

    expect(onFilterChange).toHaveBeenCalledTimes(1);
    const active = onFilterChange.mock.calls[0]?.[0] as FilterBarFilter;

    expect(active).not.toBe(saved);
    expect(active.pipes).not.toBe(saved.pipes);
    expect(active.pipes[0]).not.toBe(savedPipe);
    expect(active.pipes[0]?.value).toBe('Original');
    expect(onSelectFilter).toHaveBeenCalledWith(saved);
    expect(onSelectFilter.mock.calls[0]?.[0]).toBe(saved);

    rerender(
      <Provider locale="en-US">
        <FilterBar
          filter={active}
          filters={{ items: [saved, beta], onSelectFilter }}
          pipeRegistry={registry}
          onFilterChange={onFilterChange}
        />
      </Provider>
    );

    await user.click(screen.getByRole('button', { name: 'Edit pipe' }));

    expect(active.pipes[0]?.value).toBe('Edited');
    expect(savedPipe.value).toBe('Original');
    expect(saved.pipes).toEqual([savedPipe]);
    expect(saved.name).toBe('Alpha');
  });

  it('picker focuses cleared search on reopen, filters case-insensitively and hides search for empty items', async () => {
    const user = userEvent.setup();
    const alpha = createFilter({ name: 'Alpha' });
    const beta = createFilter({ name: 'Beta' });

    const { rerender } = renderBar(
      <FilterBar defaultFilter={null} filters={{ items: [alpha, beta] }} />
    );

    await openPicker(user);

    const search = screen.getByRole('searchbox', { name: 'Search' });

    expect(search).toHaveFocus();

    await user.type(search, 'ALP');

    expect(
      screen
        .getByRole('listbox')
        .querySelectorAll('[data-slot="filter-bar-saved-filter"]')
    ).toHaveLength(1);

    await user.clear(search);
    await user.type(search, 'zzz');

    expect(
      screen
        .getByRole('listbox')
        .querySelectorAll('[data-slot="filter-bar-saved-filter"]')
    ).toHaveLength(0);

    expect(
      screen.getByRole('option', { name: 'Nothing found' })
    ).toHaveAttribute('aria-disabled', 'true');

    await user.keyboard('{Escape}');

    await waitFor(() =>
      expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    );

    await openPicker(user);

    const reopenedSearch = screen.getByRole('searchbox', { name: 'Search' });

    expect(reopenedSearch).toHaveValue('');
    expect(reopenedSearch).toHaveFocus();
    expect(screen.getAllByRole('option')).toHaveLength(3); // 2 filters + Save as new

    // Clicking the padding of the search surface focuses the input.
    await user.click(screen.getByRole('option', { name: 'Alpha' }));

    await waitFor(() =>
      expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    );

    await openPicker(user, 'Alpha');

    const surface = document.querySelector<HTMLElement>(
      '[data-slot="filter-bar-picker-search"]'
    ) as HTMLElement;

    const input = screen.getByRole('searchbox', { name: 'Search' });

    act(() => {
      input.blur();
    });

    expect(input).not.toHaveFocus();

    act(() => {
      const event = new MouseEvent('mousedown', { bubbles: true });
      surface.dispatchEvent(event);
    });

    expect(input).toHaveFocus();

    await user.keyboard('{Escape}');

    await waitFor(() =>
      expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    );

    rerender(
      <Provider locale="en-US">
        <FilterBar defaultFilter={null} filters={{ items: [] }} />
      </Provider>
    );

    await openPicker(user, 'Alpha');

    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(1);

    expect(
      screen.getByRole('option', { name: 'Save as new' })
    ).toBeInTheDocument();
  });

  it('actions use Angular order and readonly gating', async () => {
    const user = userEvent.setup();

    const scenarios: {
      filter: FilterBarFilter;
      items: string[];
      saveNew?: boolean;
      divider?: boolean;
      arrow?: boolean;
    }[] = [
      {
        filter: createFilter({ saved: true, changed: true }),
        items: ['Save', 'Save as new', 'Rename', 'Reset', 'Delete'],
        arrow: true,
      },
      {
        filter: createFilter({ saved: true, changed: true, readonly: true }),
        items: ['Save as new', 'Reset'],
        arrow: true,
      },
      {
        filter: createFilter({ saved: true, changed: false, readonly: true }),
        items: ['Save as new'],
        arrow: true,
      },
      {
        filter: createFilter({ saved: true, changed: false }),
        items: ['Save as new', 'Rename', 'Delete'],
        arrow: true,
      },
      {
        filter: createFilter({ saved: false, changed: true }),
        items: [],
        saveNew: true,
        divider: true,
      },
      {
        filter: createFilter({ saved: false, changed: false }),
        items: [],
        divider: true,
      },
    ];

    for (const scenario of scenarios) {
      const { unmount } = renderBar(
        <FilterBar
          defaultFilter={scenario.filter}
          filters={{ items: [scenario.filter] }}
        />
      );

      if (scenario.items.length > 0) {
        await user.click(
          screen.getByRole('button', { name: 'Filter actions' })
        );

        const menu = screen.getByRole('menu');

        expect(getMenuItems(menu)).toEqual(scenario.items);
      } else {
        expect(
          screen.queryByRole('button', { name: 'Filter actions' })
        ).not.toBeInTheDocument();
      }

      if (scenario.saveNew) {
        expect(
          screen.getByRole('button', { name: 'Save as new' })
        ).toBeInTheDocument();
      }

      if (scenario.divider) {
        expect(
          document.querySelector('[data-slot="filter-bar-filters-divider"]')
        ).toBeInTheDocument();

        expect(
          document.querySelector('[data-slot="filter-bar-filters-arrow"]')
        ).not.toBeInTheDocument();
      }

      if (scenario.arrow) {
        expect(
          document.querySelector('[data-slot="filter-bar-filters-arrow"]')
        ).toBeInTheDocument();

        expect(
          document.querySelector('[data-slot="filter-bar-filters-divider"]')
        ).not.toBeInTheDocument();
      }

      unmount();
    }
  });

  it('onlyChanges publishes saved and unchanged before the save callback', async () => {
    const user = userEvent.setup();

    const pipe = createPipe({
      id: 'status',
      type: 'custom-edit',
      value: 'Active',
    });

    const filter = createFilter({
      name: 'Alpha',
      saved: true,
      changed: true,
      pipes: [pipe],
    });

    const calls: string[] = [];
    const ref = createRef<FilterBarRef>();
    let published: FilterBarFilter | null = null;
    let event: FilterBarSaveEvent | undefined;

    renderBar(
      <FilterBar
        ref={ref}
        defaultFilter={filter}
        pipeRegistry={registry}
        filters={{
          items: [filter],
          onSave: (request) => {
            calls.push('save');
            event = request;
          },
        }}
        onFilterChange={(next) => {
          calls.push('filter');
          published = next;
        }}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Filter actions' }));
    await user.click(screen.getByRole('menuitem', { name: 'Save' }));

    expect(calls).toEqual(['filter', 'save']);

    expect(published).toMatchObject({
      name: 'Alpha',
      saved: true,
      changed: false,
    });

    expect(published).not.toBe(filter);

    // The installed filter and the submitted request are separate records,
    // both copied off the live template record. (`published` is narrowed by
    // the assertion above, so widen it back.)
    const installed = published as FilterBarFilter | null;
    const request = event as FilterBarSaveEvent | undefined;

    expect(installed?.pipes[0]).not.toBe(filter.pipes[0]);
    expect(request?.filter).not.toBe(installed);
    expect(request?.filter).not.toBe(filter);

    expect(request).toEqual({
      filter: installed,
      filterBar: ref.current,
      status: 'onlyChanges',
    });

    // A later edit of the active pipe must not change the retained request.
    await waitFor(() => {
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Edit pipe' }));

    expect((await screen.findByTestId('pipe-value')).textContent).toBe(
      'Edited'
    );

    expect(installed?.pipes[0]?.value).toBe('Edited');
    expect(request?.filter.pipes[0]?.value).toBe('Active');
  });

  it('activates the focused saved filter with Enter; arrow keys only navigate', async () => {
    const user = userEvent.setup();

    const saved = createFilter({ name: 'Alpha' });
    const beta = createFilter({ name: 'Beta' });
    const onSelectFilter = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={saved}
        filters={{ items: [saved, beta], onSelectFilter }}
      />
    );

    await openPicker(user, 'Alpha');
    await user.keyboard('{ArrowDown}{ArrowDown}');

    // Arrow keys must only move focus: activation waits for Enter, so the
    // picker stays open and nothing is selected yet.
    expect(onSelectFilter).not.toHaveBeenCalled();
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    // Interaction selection stays empty, but the current filter keeps its
    // accessible selected marker.
    expect(screen.getByRole('option', { name: 'Alpha' })).toHaveAttribute(
      'aria-selected',
      'true'
    );

    expect(screen.getByRole('option', { name: 'Beta' })).toHaveAttribute(
      'aria-selected',
      'false'
    );

    await user.keyboard('{Enter}');

    expect(onSelectFilter).toHaveBeenCalledTimes(1);
    expect(onSelectFilter).toHaveBeenCalledWith(beta);
  });

  it('marks no picker option selected when no filter is published', async () => {
    const user = userEvent.setup();

    const saved = createFilter({ name: 'Alpha' });

    renderBar(<FilterBar defaultFilter={null} filters={{ items: [saved] }} />);

    await openPicker(user);

    // Without a current filter the name match must not fall back to
    // `undefined === undefined` and mark e.g. the "Save as new" row.
    for (const option of screen.getAllByRole('option')) {
      expect(option).toHaveAttribute('aria-selected', 'false');
    }
  });

  it('rename renames the filter that was active when the dialog opened', async () => {
    const user = userEvent.setup();

    const original = createFilter({
      name: 'Existing',
      saved: true,
      changed: true,
      pipes: [
        createPipe({ id: 'status', type: 'custom-edit', value: 'Original' }),
      ],
    });

    const replacement = createFilter({
      name: 'Replacement',
      saved: true,
      changed: false,
      pipes: [
        createPipe({ id: 'status', type: 'custom-edit', value: 'Replacement' }),
      ],
    });

    const events: FilterBarSaveEvent[] = [];

    const Harness = ({ filter }: { filter: FilterBarFilter }) => (
      <FilterBar
        filter={filter}
        pipeRegistry={registry}
        filters={{ items: [original], onSave: (event) => events.push(event) }}
        onFilterChange={() => {}}
      />
    );

    const view = renderBar(<Harness filter={original} />);

    await user.click(screen.getByRole('button', { name: 'Filter actions' }));
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }));

    // A controlled replacement lands while the dialog is open.
    view.rerender(
      <Provider locale="en-US">
        <Harness filter={replacement} />
      </Provider>
    );

    const input = screen.getByRole('textbox', { name: 'New name' });

    await user.clear(input);
    await user.type(input, 'Renamed');
    await user.keyboard('{Enter}');

    expect(events).toHaveLength(1);
    expect(events[0]?.status).toBe('newName');
    expect(events[0]?.filter.name).toBe('Renamed');

    // Values come from the record the dialog opened on, not the replacement,
    // and the event identifies that record as the rename source.
    expect(events[0]?.filter.pipes[0]?.value).toBe('Original');
    expect(events[0]?.source?.name).toBe('Existing');
    expect(events[0]?.source?.pipes[0]?.value).toBe('Original');
  });

  it('save-as-new stays editable when no onSave handler exists', async () => {
    const user = userEvent.setup();

    renderBar(
      <FilterBar defaultFilter={createFilter()} filters={{ items: [] }} />
    );

    await openPicker(user, 'Alpha');
    await user.click(screen.getByRole('option', { name: 'Save as new' }));

    const dialog = await screen.findByRole('dialog', { name: 'New filter' });

    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    // Without a handler the dialog must not enter the endless pending state.
    expect(within(dialog).getByRole('textbox')).not.toBeDisabled();

    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
  });

  it('untouched empty save emits but edited empty does not, and newName keeps flags without committing', async () => {
    const user = userEvent.setup();
    const empty = createFilter({ name: '', saved: false, changed: false });

    const existing = createFilter({
      name: 'Existing',
      saved: true,
      changed: true,
    });

    const onFilterChange = vi.fn();
    const events: FilterBarSaveEvent[] = [];
    const ref = createRef<FilterBarRef>();

    const { rerender } = renderBar(
      <FilterBar
        ref={ref}
        filter={empty}
        filters={{ items: [], onSave: (e) => events.push(e) }}
        onFilterChange={onFilterChange}
      />
    );

    await openPicker(user);
    await user.click(screen.getByRole('option', { name: 'Save as new' }));

    const dialog = await screen.findByRole('dialog', { name: 'New filter' });

    const emptyInput = within(dialog).getByRole('textbox', {
      name: 'New filter',
    });

    expect(emptyInput).toHaveValue('');
    expect(emptyInput).not.toHaveAttribute('aria-invalid');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(events).toHaveLength(1);

    expect(events[0]?.filter).toMatchObject({
      name: '',
      saved: true,
      changed: false,
    });

    expect(events[0]?.status).toBe('newFilter');
    expect(onFilterChange).not.toHaveBeenCalled();

    act(() => {
      ref.current?.filterSavedSuccessfully();
    });

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );

    rerender(
      <Provider locale="en-US">
        <FilterBar
          filter={existing}
          filters={{ items: [existing], onSave: (e) => events.push(e) }}
          onFilterChange={onFilterChange}
        />
      </Provider>
    );

    await user.click(screen.getByRole('button', { name: 'Filter actions' }));
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }));

    const renameDialog = screen.getByRole('dialog', { name: 'New name' });

    const renameInput = within(renameDialog).getByRole('textbox', {
      name: 'New name',
    });

    expect(renameInput).toHaveValue('Existing');
    expect(renameInput).toHaveFocus();

    await user.clear(renameInput);
    expect(renameInput).toHaveAttribute('aria-invalid', 'true');

    await user.click(
      within(renameDialog).getByRole('button', { name: 'Save' })
    );

    expect(events).toHaveLength(1);

    await user.type(renameInput, 'Renamed');
    await user.keyboard('{Enter}');

    expect(events).toHaveLength(2);

    expect(events[1]?.filter).toMatchObject({
      name: 'Renamed',
      saved: true,
      changed: true,
    });

    expect(events[1]?.status).toBe('newName');
    expect(events[1]?.filter).not.toBe(existing);
    expect(onFilterChange).not.toHaveBeenCalled();
  });

  it('duplicate name failure focuses Save, hides on edit, ignores stale outcomes and restores focus on success', async () => {
    const user = userEvent.setup();

    const filter = createFilter({
      name: 'Existing',
      saved: true,
      changed: true,
    });

    const ref = createRef<FilterBarRef>();
    const onSave = vi.fn();

    renderBar(
      <FilterBar
        ref={ref}
        defaultFilter={filter}
        filters={{ items: [filter], onSave }}
      />
    );

    // Stale outcome outside a pending dialog is ignored.
    act(() => {
      ref.current?.filterSavedUnsuccessfully({ nameAlreadyExists: true });
    });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    const actionsButton = screen.getByRole('button', {
      name: 'Filter actions',
    });

    await user.click(actionsButton);
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }));

    const input = screen.getByRole('textbox', { name: 'New name' });

    await user.clear(input);
    await user.type(input, 'Duplicate');
    await user.keyboard('{Enter}');

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(input).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();

    // Escape and outside interactions must not close a pending dialog.
    await user.keyboard('{Escape}');

    expect(
      screen.getByRole('dialog', { name: 'New name' })
    ).toBeInTheDocument();

    act(() => {
      ref.current?.filterSavedUnsuccessfully({ nameAlreadyExists: true });
    });

    expect(input).toBeEnabled();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    const alert = screen.getByRole('alert');

    expect(alert).toHaveTextContent('A filter with this name already exists');

    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();

    // Another stale failure does not stack alerts.
    act(() => {
      ref.current?.filterSavedUnsuccessfully({ text: 'Stale' });
    });

    expect(screen.getAllByRole('alert')).toHaveLength(1);

    await user.type(input, '2');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute('aria-invalid');

    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledTimes(2);

    act(() => {
      ref.current?.filterSavedUnsuccessfully({ text: 'Server unavailable' });
    });

    expect(screen.getByRole('alert')).toHaveTextContent('Server unavailable');
    expect(input).not.toHaveAttribute('aria-invalid');

    // Without a pending save, a stale success neither closes the draft nor hides the alert.
    act(() => {
      ref.current?.filterSavedSuccessfully();
    });

    expect(
      screen.getByRole('dialog', { name: 'New name' })
    ).toBeInTheDocument();

    expect(screen.getByRole('alert')).toHaveTextContent('Server unavailable');
    expect(input).toHaveValue('Duplicate2');

    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledTimes(3);

    act(() => {
      ref.current?.filterSavedSuccessfully();
    });

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );

    await waitFor(() => expect(actionsButton).toHaveFocus());

    // Idle success is a no-op.
    act(() => {
      ref.current?.filterSavedSuccessfully();
    });

    expect(actionsButton).toHaveFocus();
  });

  it('accepts synchronous outcomes from onSave and blocks duplicate submissions while pending', async () => {
    const user = userEvent.setup();

    const filter = createFilter({
      name: 'Existing',
      saved: true,
      changed: true,
    });

    const ref = createRef<FilterBarRef>();
    const statuses: string[] = [];

    renderBar(
      <FilterBar
        ref={ref}
        defaultFilter={filter}
        filters={{
          items: [filter],
          onSave: ({ status, filterBar }) => {
            statuses.push(status);

            if (statuses.length === 1) {
              filterBar.filterSavedUnsuccessfully({ text: 'Sync failure' });
            } else {
              filterBar.filterSavedSuccessfully();
            }
          },
        }}
      />
    );

    const actionsButton = screen.getByRole('button', {
      name: 'Filter actions',
    });

    await user.click(actionsButton);
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }));

    const input = screen.getByRole('textbox', { name: 'New name' });

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(statuses).toEqual(['newName']);
    expect(screen.getByRole('alert')).toHaveTextContent('Sync failure');
    expect(input).toBeEnabled();

    // An unedited retry is allowed once the synchronous failure settles.
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(statuses).toEqual(['newName', 'newName']);

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );

    await waitFor(() => expect(actionsButton).toHaveFocus());
  });

  it('cancel restores focus to the opener and reset/delete match Angular contracts', async () => {
    const user = userEvent.setup();

    const filter = createFilter({
      name: 'Alpha',
      saved: true,
      changed: true,
      pipes: [createPipe({ value: 'Edited locally' })],
    });

    const onFilterChange = vi.fn();
    const onResetFilterChanges = vi.fn();
    const onRemoveFilter = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={filter}
        filters={{
          items: [filter],
          onResetFilterChanges,
          onRemoveFilter,
        }}
        onFilterChange={onFilterChange}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Filter actions' }));
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Filter actions' })
      ).toHaveFocus()
    );

    await user.click(screen.getByRole('button', { name: 'Filter actions' }));
    await user.click(screen.getByRole('menuitem', { name: 'Reset' }));

    expect(onResetFilterChanges).toHaveBeenCalledTimes(1);

    expect(onResetFilterChanges.mock.calls[0]?.[0]).toMatchObject({
      name: 'Alpha',
      saved: true,
      changed: false,
    });

    expect(
      (onResetFilterChanges.mock.calls[0]?.[0] as FilterBarFilter).pipes[0]
        ?.value
    ).toBe('Edited locally');

    expect(filter.changed).toBe(true); // immutable update leaves the old object untouched

    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    );

    await user.click(screen.getByRole('button', { name: 'Filter actions' }));
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));

    expect(onRemoveFilter).toHaveBeenCalledTimes(1);

    expect(onRemoveFilter).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Alpha' })
    );

    expect(filter.pipes[0]?.value).toBe('Edited locally');

    await waitFor(() =>
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    );

    const trigger = screen.getByRole('button', { name: 'Alpha' });

    await waitFor(() => expect(trigger).toHaveFocus());

    await user.click(trigger);

    expect(
      within(screen.getByRole('listbox')).getByRole('option', {
        name: 'Alpha',
      })
    ).toBeInTheDocument();
  });

  it('marks the save-new button expanded while SaveFilterPopover is open', async () => {
    const user = userEvent.setup();
    const filter = createFilter({ saved: false, changed: true });

    renderBar(
      <FilterBar
        defaultFilter={filter}
        filters={{ items: [filter], onSave: vi.fn() }}
      />
    );

    const saveNewButton = screen.getByRole('button', { name: 'Save as new' });

    expect(saveNewButton).not.toHaveAttribute('aria-expanded');

    await user.click(saveNewButton);
    expect(saveNewButton).toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => {
      expect(saveNewButton).not.toHaveAttribute('aria-expanded');
    });
  });
});
