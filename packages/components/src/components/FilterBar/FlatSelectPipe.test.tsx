import { useState } from 'react';
import type { ReactElement } from 'react';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Button } from '../Button';
import { Provider } from '../Provider';

import { FilterBar } from './FilterBar';
import { defaultFilterBarPipes } from './pipeRegistry';
import type {
  FilterBarBuiltInPipeTemplate,
  FilterBarFilter,
  FilterBarPipe,
  FilterBarSelectOption,
} from './types';

const createOptions = (count: number): FilterBarSelectOption[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `opt-${index + 1}`,
    name: `Option ${index + 1}`,
    value: index + 1,
  }));

const createFilter = (
  pipes: FilterBarPipe[],
  overrides: Partial<FilterBarFilter> = {}
): FilterBarFilter => ({
  name: 'My filter',
  pipes,
  saved: false,
  changed: false,
  readonly: false,
  disabled: false,
  ...overrides,
});

const createPipe = (overrides: Partial<FilterBarPipe> = {}): FilterBarPipe =>
  ({
    id: 'status',
    type: 'select',
    name: 'Status',
    value: null,
    cleanable: false,
    removable: false,
    disabled: false,
    ...overrides,
  }) as FilterBarPipe;

const createTemplate = (
  overrides: Partial<
    FilterBarBuiltInPipeTemplate<'select' | 'multiselect'>
  > = {}
): FilterBarBuiltInPipeTemplate<'select' | 'multiselect'> =>
  ({
    id: 'status',
    type: 'select',
    name: 'Status',
    cleanable: false,
    removable: false,
    disabled: false,
    values: createOptions(3),
    ...overrides,
  }) as FilterBarBuiltInPipeTemplate<'select' | 'multiselect'>;

const renderBar = (
  ui: ReactElement,
  locale = 'en-US'
): ReturnType<typeof render> =>
  render(<Provider locale={locale}>{ui}</Provider>);

const getOptions = (): HTMLElement[] =>
  within(screen.getByRole('listbox')).getAllByRole('option');

const getOption = (name: string | RegExp): HTMLElement =>
  within(screen.getByRole('listbox')).getByRole('option', { name });

describe('Flat select and multiselect pipes', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('registers the built-in select and multiselect renderers', () => {
    expect(defaultFilterBarPipes.get('select')).toBeDefined();
    expect(defaultFilterBarPipes.get('multiselect')).toBeDefined();
  });

  it('matches an incoming option by id and falls back when compareWith is removed', async () => {
    const user = userEvent.setup();

    const byName = (
      a: FilterBarSelectOption | null | undefined,
      b: FilterBarSelectOption | null | undefined
    ) => Boolean(a && b && a.name === b.name);

    const keyedValues: FilterBarSelectOption[] = [
      { id: 'a1', name: 'Alpha', value: 1 },
      { id: 'b2', name: 'Beta', value: 2 },
    ];

    const sameNameValue: FilterBarSelectOption = {
      id: 'other-id',
      name: 'Alpha',
      value: 99,
    };

    const { rerender, unmount } = renderBar(
      <FilterBar
        defaultFilter={createFilter([createPipe({ value: sameNameValue })])}
        pipeTemplates={[
          createTemplate({ values: keyedValues, compareWith: byName }),
        ]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Status/ }));
    expect(getOption('Alpha')).toHaveAttribute('aria-selected', 'true');

    // A later template without compareWith resets to the default id comparator,
    // and omitting values keeps the previous list.
    rerender(
      <Provider locale="en-US">
        <FilterBar
          defaultFilter={createFilter([createPipe({ value: sameNameValue })])}
          pipeTemplates={[
            createTemplate({ compareWith: undefined, values: undefined }),
          ]}
        />
      </Provider>
    );

    expect(getOption('Alpha')).toHaveAttribute('aria-selected', 'false');
    unmount();

    const sameIdValue: FilterBarSelectOption = {
      id: 'a1',
      name: 'Renamed',
      value: 42,
    };

    renderBar(
      <FilterBar
        defaultFilter={createFilter([createPipe({ value: sameIdValue })])}
        pipeTemplates={[createTemplate({ values: keyedValues })]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Status/ }));
    expect(getOption('Alpha')).toHaveAttribute('aria-selected', 'true');
  });

  it('single selection closes with the source option and restores focus', async () => {
    const user = userEvent.setup();
    const values = createOptions(2);
    const pipe = createPipe();
    const onChangePipe = vi.fn();
    const onClosePipe = vi.fn();

    renderBar(
      <>
        <FilterBar
          defaultFilter={createFilter([pipe])}
          pipeTemplates={[createTemplate({ values })]}
          onChangePipe={onChangePipe}
          onClosePipe={onClosePipe}
        />
        <Button>Outside</Button>
      </>
    );

    const trigger = screen.getByRole('button', { name: /Status/ });

    await user.click(trigger);
    expect(onClosePipe).not.toHaveBeenCalled();

    await user.click(getOption('Option 2'));

    expect(pipe.value).toBe(values[1]);
    expect(onChangePipe).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    });

    expect(onClosePipe).toHaveBeenCalledTimes(1);

    expect(screen.getByRole('button', { name: /Status/ })).toHaveTextContent(
      'Option 2'
    );
  });

  it('chooses the active option with Enter in a single select', async () => {
    const user = userEvent.setup();
    const values = createOptions(2);
    const pipe = createPipe();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[createTemplate({ values })]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Status/ }));
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');

    expect(pipe.value).toBe(values[1]);

    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });
  });

  it('all selected persists [] but stays checked until reopen', async () => {
    const user = userEvent.setup();
    const values = createOptions(3);
    const pipe = createPipe({ type: 'multiselect', selectAll: true });
    const onChangePipe = vi.fn();
    const onClosePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[createTemplate({ type: 'multiselect', values })]}
        onChangePipe={onChangePipe}
        onClosePipe={onClosePipe}
      />
    );

    const trigger = screen.getByRole('button', { name: /Status/ });

    await user.click(trigger);
    await user.click(screen.getByRole('option', { name: /Select all/ }));

    expect(pipe.value).toEqual([]);
    expect(onChangePipe).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    for (const option of getOptions().slice(1)) {
      expect(option).toHaveAttribute('aria-selected', 'true');
    }

    // All selected reads as empty: no count badge on the trigger.
    expect(trigger).toHaveAccessibleName('Status');

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    });

    expect(onClosePipe).toHaveBeenCalledTimes(1);

    await user.click(trigger);

    for (const option of getOptions().slice(1)) {
      expect(option).toHaveAttribute('aria-selected', 'false');
    }

    // Reopening seeds before mount so option marks never briefly mount checked and animate out.
    expect(
      screen
        .getByRole('listbox')
        .querySelectorAll(
          '[data-slot="filter-bar-option-mark"] [data-transition="exiting"]'
        )
    ).toHaveLength(0);
  });

  it('shows the option name for one selection and a count badge for more', async () => {
    const user = userEvent.setup();
    const values = createOptions(3);
    const pipe = createPipe({ type: 'multiselect' });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[createTemplate({ type: 'multiselect', values })]}
        retainAllSelectedValues
      />
    );

    const trigger = screen.getByRole('button', { name: /Status/ });

    await user.click(trigger);
    await user.click(getOption('Option 1'));

    expect(pipe.value).toEqual([values[0]]);

    expect(screen.getByRole('button', { name: /Status/ })).toHaveTextContent(
      'Option 1'
    );

    await user.click(getOption('Option 3'));

    expect(pipe.value).toEqual([values[0], values[2]]);

    expect(screen.getByRole('button', { name: /Status/ })).toHaveTextContent(
      '2'
    );
  });

  it('retainAllSelectedValues on the bar keeps the full array while the pipe override wins', async () => {
    const user = userEvent.setup();
    const values = createOptions(2);

    const retained = createPipe({
      id: 'retained',
      name: 'Retained',
      type: 'multiselect',
      selectAll: true,
    });

    const collapsed = createPipe({
      id: 'collapsed',
      name: 'Collapsed',
      type: 'multiselect',
      selectAll: true,
      selectedAllEqualsSelectedNothing: true,
    });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([retained, collapsed])}
        pipeTemplates={[
          createTemplate({
            id: 'retained',
            name: 'Retained',
            type: 'multiselect',
            values,
          }),
          createTemplate({
            id: 'collapsed',
            name: 'Collapsed',
            type: 'multiselect',
            values,
          }),
        ]}
        retainAllSelectedValues
      />
    );

    await user.click(screen.getByRole('button', { name: /Retained/ }));
    await user.click(screen.getByRole('option', { name: /Select all/ }));

    expect(retained.value).toEqual(values);

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Collapsed/ }));
    await user.click(screen.getByRole('option', { name: /Select all/ }));

    expect(collapsed.value).toEqual([]);
  });

  it('locked values remain selected, normalize silently, and never count', async () => {
    const user = userEvent.setup();
    const values = createOptions(5);
    const lockedValues = [values[0]!, values[1]!];

    const pipe = createPipe({
      type: 'multiselect',
      selectAll: true,
      selectAllCounter: true,
      cleanable: true,
      value: [values[2]],
    });

    const onChangePipe = vi.fn();
    const onClearPipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[
          createTemplate({ type: 'multiselect', values, lockedValues }),
        ]}
        onChangePipe={onChangePipe}
        onClearPipe={onClearPipe}
      />
    );

    // Missing locked entries were appended without emitting a change.
    expect(pipe.value).toEqual([values[2], values[0], values[1]]);
    expect(onChangePipe).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Status/ }));

    const selectAll = screen.getByRole('option', { name: /Select all/ });

    expect(selectAll).toHaveTextContent('3');
    expect(selectAll).toHaveAttribute('aria-checked', 'mixed');
    expect(getOption('Option 1')).toHaveAttribute('aria-disabled', 'true');
    expect(getOption('Option 1')).toHaveAttribute('aria-selected', 'true');

    // Locked rows cannot be toggled by click.
    await user.click(getOption('Option 1'));
    expect(onChangePipe).not.toHaveBeenCalled();

    // Only the three unlocked rows are selected -> [] sentinel, still checked in the open panel.
    await user.click(selectAll);

    expect(pipe.value).toEqual([]);
    expect(selectAll).toHaveAttribute('aria-checked', 'true');
    expect(getOption('Option 4')).toHaveAttribute('aria-selected', 'true');
    expect(getOption('Option 1')).toHaveAttribute('aria-selected', 'true');

    expect(screen.getByRole('button', { name: /Status/ })).toHaveAccessibleName(
      'Status'
    );

    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: /Status/ }));

    // Reopening seeds only the locked rows.
    expect(selectAll).toHaveAttribute('aria-checked', 'false');
    expect(selectAll).toHaveTextContent('3');
    expect(getOption('Option 1')).toHaveAttribute('aria-selected', 'true');
    expect(getOption('Option 4')).toHaveAttribute('aria-selected', 'false');

    await user.keyboard('{Escape}');

    // Selecting an unlocked row makes the pipe non-empty; clearing keeps only locked values.
    await user.click(screen.getByRole('button', { name: /Status/ }));
    await user.click(getOption('Option 5'));
    await user.keyboard('{Escape}');

    expect(pipe.value).toEqual([values[0], values[1], values[4]]);

    expect(screen.getByRole('button', { name: /Status/ })).toHaveTextContent(
      'Option 5'
    );

    onChangePipe.mockClear();
    await user.click(screen.getByRole('button', { name: 'Clear' }));

    expect(onClearPipe).toHaveBeenCalledTimes(1);
    expect(onChangePipe).toHaveBeenCalledTimes(1);
    expect(pipe.value).toEqual([values[0], values[1]]);
  });

  it('select-all only affects current matches with counter, shortcut and Enter', async () => {
    const user = userEvent.setup();
    const values = createOptions(5);
    const lockedValues = [values[0]!, values[1]!];

    const pipe = createPipe({
      type: 'multiselect',
      search: true,
      selectAll: true,
      selectAllCounter: true,
    });

    const onChangePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[
          createTemplate({ type: 'multiselect', values, lockedValues }),
        ]}
        onChangePipe={onChangePipe}
      />
    );

    await user.click(screen.getByRole('button', { name: /Status/ }));

    const search = screen.getByRole('searchbox', { name: 'Search' });
    const selectAll = screen.getByRole('option', { name: /Select all/ });

    expect(search).toHaveFocus();
    expect(selectAll).toHaveTextContent('3');

    await user.type(search, 'Option 4');

    expect(getOptions()).toHaveLength(2);
    expect(selectAll).toHaveTextContent('1');

    // Ctrl+A toggles the matching unlocked row without selecting page text.
    await user.keyboard('{Control>}a{/Control}');

    expect(pipe.value).toEqual([values[0], values[1], values[3]]);
    expect(selectAll).toHaveAttribute('aria-checked', 'mixed');
    expect(onChangePipe).toHaveBeenCalledTimes(1);

    // Enter in the search field toggles the active select-all row back off.
    await user.keyboard('{Enter}');

    expect(pipe.value).toEqual([values[0], values[1]]);
    expect(selectAll).toHaveAttribute('aria-checked', 'false');
    expect(onChangePipe).toHaveBeenCalledTimes(2);

    // A no-match query hides the select-all row and shows the no-match message.
    await user.clear(search);
    await user.type(search, 'missing');

    expect(
      screen.queryByRole('option', { name: /Select all/ })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Nothing found')).toBeInTheDocument();

    await user.keyboard('{Control>}a{/Control}');
    expect(onChangePipe).toHaveBeenCalledTimes(2);
  });

  it('joins query words across name and caption and highlights Café for cafe', async () => {
    const user = userEvent.setup();

    const values: FilterBarSelectOption[] = [
      { id: '1', name: 'Café', caption: 'srv-01', value: 'cafe' },
      { id: '2', name: 'Alpha', caption: 'srv-02', value: 'alpha' },
      { id: '3', name: 'Plain', value: 'plain' },
    ];

    const { unmount } = renderBar(
      <FilterBar
        defaultFilter={createFilter([createPipe({ search: true })])}
        pipeTemplates={[createTemplate({ values })]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Status/ }));

    await user.type(
      screen.getByRole('searchbox', { name: 'Search' }),
      'cafe srv'
    );

    const options = getOptions();

    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent('Café');
    expect(options[0]).toHaveTextContent('srv-01');

    const marks = options[0]!.querySelectorAll('mark');

    expect(Array.from(marks).map((mark) => mark.textContent)).toEqual([
      'Café',
      'srv',
    ]);

    await user.clear(screen.getByRole('searchbox', { name: 'Search' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'Plain');

    expect(getOptions()).toHaveLength(1);
    expect(getOptions()[0]!.querySelector('mark')).toBeNull();
    unmount();

    // A custom renderOption suppresses captions in both rendering and search,
    // and the trigger text comes from getOptionText rather than DOM text.
    const customValues: FilterBarSelectOption[] = [
      { id: 'c1', name: 'Café', caption: 'srv-01', value: 'cafe' },
      { id: 'c2', name: 'Tea', caption: 'srv-02', value: 'tea' },
    ];

    renderBar(
      <FilterBar
        defaultFilter={createFilter([
          createPipe({ search: true, value: customValues[0] }),
        ])}
        pipeTemplates={[
          createTemplate({
            values: customValues,
            multilineOptions: true,
            renderOption: (option) => <span>Custom {option.name}</span>,
            getOptionText: (option) => `Custom ${option.name}`,
          }),
        ]}
      />
    );

    expect(screen.getByRole('button', { name: /Status/ })).toHaveTextContent(
      'Custom Café'
    );

    await user.click(screen.getByRole('button', { name: /Status/ }));

    const search = screen.getByRole('searchbox', { name: 'Search' });

    await user.clear(search);
    await user.type(search, 'srv');

    expect(
      screen.queryByRole('option', { name: /Custom/ })
    ).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, 'cafe');
    const customOption = getOption(/Custom Café/);

    expect(customOption.querySelector('mark')).toBeNull();
    expect(customOption).not.toHaveTextContent('srv-01');

    const panel = document.querySelector(
      '[data-slot="filter-bar-select-panel"]'
    );

    expect(panel).toHaveAttribute('data-multiline', 'true');
  });

  it('should highlight Turkish I and dotless ı with the Provider collator', async () => {
    const user = userEvent.setup();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([createPipe({ search: true })])}
        pipeTemplates={[
          createTemplate({
            values: [
              { id: '1', name: 'I ı i', caption: 'note', value: 'dots' },
              { id: '2', name: 'Gamma', caption: 'other', value: 'gamma' },
            ],
          }),
        ]}
      />,
      'tr-TR'
    );

    await user.click(screen.getByRole('button', { name: /Status/ }));
    await user.type(screen.getByRole('searchbox', { name: 'Search' }), 'i ı');

    const options = getOptions();

    expect(options).toHaveLength(1);

    expect(
      Array.from(options[0]!.querySelectorAll('mark')).map(
        (mark) => mark.textContent
      )
    ).toEqual(['I', 'ı', 'i']);
  });

  it('shows a title-only option tooltip on hover and keyboard focus when only the caption clips, and never in multiline', async () => {
    const user = userEvent.setup();
    const title = 'gw-01';

    const caption =
      'A very long caption that overflows its own line while the title fits';

    const values: FilterBarSelectOption[] = [
      { id: 'h1', name: title, value: 'h1', caption },
      { id: 'h2', name: 'db-02', value: 'h2', caption },
    ];

    const scrollWidth = vi
      .spyOn(HTMLElement.prototype, 'scrollWidth', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return this.textContent === caption ? 240 : 80;
      });

    const clientWidth = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(100);

    const view = renderBar(
      <FilterBar
        defaultFilter={createFilter([createPipe()])}
        pipeTemplates={[createTemplate({ values })]}
      />
    );

    const trigger = screen.getByRole('button', { name: /Status/ });

    await user.hover(trigger);
    await user.unhover(trigger);

    act(() => {
      trigger.focus();
    });

    await user.keyboard('{Enter}');

    const option = getOption(new RegExp(title));
    await user.hover(option);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(title);
    expect(screen.getByRole('tooltip')).not.toHaveTextContent('overflows');

    await user.unhover(option);

    await waitFor(() =>
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    );

    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toHaveRole('option');
    expect(document.activeElement).toHaveTextContent('db-02');
    expect(await screen.findByRole('tooltip')).toHaveTextContent('db-02');

    await user.keyboard('{Escape}');

    view.rerender(
      <Provider locale="en-US">
        <FilterBar
          defaultFilter={createFilter([createPipe()])}
          pipeTemplates={[createTemplate({ values, multilineOptions: true })]}
        />
      </Provider>
    );

    scrollWidth.mockReturnValue(240);
    clientWidth.mockReturnValue(100);

    await user.click(screen.getByRole('button', { name: /Status/ }));
    await user.hover(getOption(new RegExp(title)));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('no options keeps focus on trigger, hides search and rows, and closes on Escape', async () => {
    const user = userEvent.setup();
    const pipe = createPipe({ search: true, selectAll: true });
    const onClosePipe = vi.fn();

    const { rerender } = renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[
          createTemplate({ values: [], noOptionsText: 'No tenants available' }),
        ]}
        onClosePipe={onClosePipe}
      />
    );

    const trigger = screen.getByRole('button', { name: /Status/ });

    await user.click(trigger);

    expect(screen.getByText('No tenants available')).toBeInTheDocument();

    expect(
      screen.queryByRole('searchbox', { name: 'Search' })
    ).not.toBeInTheDocument();

    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    await user.keyboard('{Control>}a{/Control}');
    expect(pipe.value).toBeNull();

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(
        screen.queryByText('No tenants available')
      ).not.toBeInTheDocument();
    });

    expect(onClosePipe).toHaveBeenCalledTimes(1);

    // Default message in both locales, and late options replace the message.
    rerender(
      <Provider locale="ru-RU">
        <FilterBar
          defaultFilter={createFilter([pipe])}
          pipeTemplates={[createTemplate({ values: [] })]}
        />
      </Provider>
    );

    await user.click(trigger);
    expect(screen.getByText('Нет доступных опций')).toBeInTheDocument();

    rerender(
      <Provider locale="ru-RU">
        <FilterBar
          defaultFilter={createFilter([pipe])}
          pipeTemplates={[createTemplate({ values: createOptions(2) })]}
        />
      </Provider>
    );

    expect(screen.queryByText('Нет доступных опций')).not.toBeInTheDocument();
    expect(getOptions()).toHaveLength(2);
  });

  it('caps the scrollable list at 256px by default and honors panelMaxHeight', async () => {
    const user = userEvent.setup();
    const values = createOptions(10);

    const { rerender } = renderBar(
      <FilterBar
        defaultFilter={createFilter([createPipe()])}
        pipeTemplates={[createTemplate({ values })]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Status/ }));
    expect(screen.getByRole('listbox')).toHaveStyle({ maxBlockSize: '256px' });

    rerender(
      <Provider locale="en-US">
        <FilterBar
          defaultFilter={createFilter([createPipe()])}
          pipeTemplates={[createTemplate({ values, panelMaxHeight: 128 })]}
        />
      </Provider>
    );

    expect(screen.getByRole('listbox')).toHaveStyle({ maxBlockSize: '128px' });
  });

  it('emits on each real multiselect toggle without closing or refocusing the trigger', async () => {
    const user = userEvent.setup();
    const values = createOptions(3);
    const pipe = createPipe({ type: 'multiselect' });
    const onChangePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[createTemplate({ type: 'multiselect', values })]}
        onChangePipe={onChangePipe}
      />
    );

    const trigger = screen.getByRole('button', { name: /Status/ });

    await user.click(trigger);
    await user.click(getOption('Option 1'));

    expect(pipe.value).toEqual([values[0]]);
    expect(onChangePipe).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(trigger).not.toHaveFocus();

    // Synchronous controlled echo must not wipe the open panel's draft.
    await user.click(getOption('Option 2'));

    expect(pipe.value).toEqual([values[0], values[1]]);
    expect(onChangePipe).toHaveBeenCalledTimes(2);
    expect(getOption('Option 1')).toHaveAttribute('aria-selected', 'true');
    expect(getOption('Option 2')).toHaveAttribute('aria-selected', 'true');
  });

  it('closes an open multiselect panel on outside pointer interaction without swallowing it', async () => {
    const user = userEvent.setup();
    const pipe = createPipe({ type: 'multiselect' });
    const onOutsidePress = vi.fn();
    const onClosePipe = vi.fn();

    renderBar(
      <>
        <FilterBar
          defaultFilter={createFilter([pipe])}
          pipeTemplates={[
            createTemplate({ type: 'multiselect', values: createOptions(3) }),
          ]}
          onClosePipe={onClosePipe}
        />
        <Button onPress={onOutsidePress}>Outside</Button>
        <div data-testid="empty-outside" />
      </>
    );

    await user.click(screen.getByRole('button', { name: /Status/ }));
    await user.click(getOption('Option 1'));
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    const emptyOutside = screen.getByTestId('empty-outside');

    act(() => {
      fireEvent.pointerDown(emptyOutside);
      fireEvent.click(emptyOutside);
    });

    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });

    expect(onOutsidePress).not.toHaveBeenCalled();
    expect(onClosePipe).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Outside' }));
    expect(onOutsidePress).toHaveBeenCalledTimes(1);
  });

  it('re-seeds the open panel when a same-ID pipe record is replaced', async () => {
    const user = userEvent.setup();
    const values = createOptions(2);
    const first = createPipe({ type: 'multiselect', value: [values[0]] });

    const Controlled = () => {
      const [filter, setFilter] = useState<FilterBarFilter | null>(() =>
        createFilter([first])
      );

      return (
        <>
          <FilterBar
            filter={filter}
            pipeTemplates={[createTemplate({ type: 'multiselect', values })]}
            onFilterChange={setFilter}
          />
          <Button
            onPress={() =>
              setFilter(
                createFilter([
                  createPipe({ type: 'multiselect', value: [values[1]] }),
                ])
              )
            }
          >
            Replace
          </Button>
        </>
      );
    };

    renderBar(<Controlled />);

    await user.click(screen.getByRole('button', { name: /Status/ }));
    await user.click(getOption('Option 2'));
    expect(getOption('Option 1')).toHaveAttribute('aria-selected', 'true');

    act(() => {
      screen.getByRole('button', { name: 'Replace' }).click();
    });

    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });
  });

  it('closes single-select panel when clicking the already-selected option', async () => {
    const user = userEvent.setup();
    const values = createOptions(2);
    const pipe = createPipe({ value: values[0] });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[createTemplate({ values })]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Status/ }));
    await user.click(getOption('Option 1'));

    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });
  });

  it('re-seeds the open panel when locked values change', async () => {
    const user = userEvent.setup();
    const values = createOptions(5);

    const pipe = createPipe({
      type: 'multiselect',
      value: [values[2]],
    });

    const { rerender } = renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[
          createTemplate({
            type: 'multiselect',
            values,
            lockedValues: [values[0]!],
          }),
        ]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Status/ }));

    expect(getOption('Option 1')).toHaveAttribute('aria-selected', 'true');
    expect(getOption('Option 2')).toHaveAttribute('aria-selected', 'false');

    // Same pipe record, wider lock set: the open panel must adopt the new
    // locked row instead of waiting for a close/reopen.
    rerender(
      <Provider locale="en-US">
        <FilterBar
          defaultFilter={createFilter([pipe])}
          pipeTemplates={[
            createTemplate({
              type: 'multiselect',
              values,
              lockedValues: [values[0]!, values[1]!],
            }),
          ]}
        />
      </Provider>
    );

    expect(getOption('Option 2')).toHaveAttribute('aria-selected', 'true');
    expect(getOption('Option 2')).toHaveAttribute('aria-disabled', 'true');
  });

  it('keeps the all-selected sentinel when only locked values change', async () => {
    const user = userEvent.setup();
    const values = createOptions(5);

    const pipe = createPipe({
      type: 'multiselect',
      value: [],
      selectAll: true,
    });

    const { rerender } = renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[
          createTemplate({
            type: 'multiselect',
            values,
            selectAll: true,
            lockedValues: [values[0]!],
          }),
        ]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Status/ }));
    await user.click(getOption(/select all/i));

    // All selected collapses to the `[]` sentinel.
    expect(pipe.value).toEqual([]);

    // Same pipe record, wider lock set: the sentinel draft survives and every
    // row (including the newly locked one) stays checked.
    rerender(
      <Provider locale="en-US">
        <FilterBar
          defaultFilter={createFilter([pipe])}
          pipeTemplates={[
            createTemplate({
              type: 'multiselect',
              values,
              selectAll: true,
              lockedValues: [values[0]!, values[1]!],
            }),
          ]}
        />
      </Provider>
    );

    expect(pipe.value).toEqual([]);

    for (const index of [1, 2, 3, 4, 5]) {
      expect(getOption(`Option ${index}`)).toHaveAttribute(
        'aria-selected',
        'true'
      );
    }

    expect(getOption('Option 2')).toHaveAttribute('aria-disabled', 'true');

    // Locking every option empties the eligible set: the sentinel must
    // survive that too, without an edit callback rewriting the stored value.
    rerender(
      <Provider locale="en-US">
        <FilterBar
          defaultFilter={createFilter([pipe])}
          pipeTemplates={[
            createTemplate({
              type: 'multiselect',
              values,
              selectAll: true,
              lockedValues: values,
            }),
          ]}
        />
      </Provider>
    );

    expect(pipe.value).toEqual([]);

    for (const index of [1, 2, 3, 4, 5]) {
      expect(getOption(`Option ${index}`)).toHaveAttribute(
        'aria-selected',
        'true'
      );
    }
  });

  it('searches the resolved option name', async () => {
    const user = userEvent.setup();

    const values: FilterBarSelectOption[] = [
      { id: 'a', name: 'Open', nameKey: 'status.open', value: 'open' },
      { id: 'b', name: 'Closed', nameKey: 'status.closed', value: 'closed' },
    ];

    renderBar(
      <FilterBar
        defaultFilter={createFilter([createPipe({ search: true })])}
        pipeTemplates={[createTemplate({ values, search: true })]}
        nameResolver={({ nameKey, fallback }) =>
          nameKey === 'status.open' ? 'Открыто' : fallback
        }
      />
    );

    await user.click(screen.getByRole('button', { name: /Status/ }));

    const search = screen.getByRole('searchbox', { name: 'Search' });

    await user.type(search, 'Открыто');

    // Rows render the resolved name, so search must match it too.
    expect(getOption('Открыто')).toBeInTheDocument();

    expect(
      screen.queryByRole('option', { name: 'Closed' })
    ).not.toBeInTheDocument();
  });
});
