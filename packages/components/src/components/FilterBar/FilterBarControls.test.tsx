import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Button } from '../Button';
import { Provider } from '../Provider';
import { SearchExpandable } from '../SearchExpandable';

import { FilterBar } from './FilterBar';
import { defaultFilterBarPipes, pipeFromTemplate } from './pipeRegistry';
import type {
  FilterBarCustomPipeTemplate,
  FilterBarFilter,
  FilterBarPipe,
  FilterBarPipeRegistry,
  FilterBarPipeRendererProps,
} from './types';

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
    type: 'readonly',
    name: 'Status',
    value: null,
    cleanable: false,
    removable: false,
    disabled: false,
    ...overrides,
  }) as FilterBarPipe;

const createTemplate = (
  overrides: Partial<FilterBarCustomPipeTemplate> = {}
): FilterBarCustomPipeTemplate =>
  ({
    type: 'color',
    name: 'PipeA',
    cleanable: false,
    removable: false,
    disabled: false,
    ...overrides,
  }) as FilterBarCustomPipeTemplate;

const domKeyOf = (pipe: { id?: string | number; name: string }): string => {
  const id = pipe.id ?? pipe.name;

  return typeof id === 'number' ? `n:${id}` : `s:${id}`;
};

const ProbePipe = ({
  pipe,
  label,
  isOpen,
  onOpenChange,
  onRemove,
}: FilterBarPipeRendererProps) => {
  const domKey = domKeyOf(pipe);

  return (
    <div
      data-testid={`pipe-${domKey}`}
      data-open={isOpen || undefined}
      data-pipe-value={pipe.value === null ? 'null' : String(pipe.value)}
    >
      <span>{label}</span>
      <Button onPress={() => onOpenChange(!isOpen)}>Toggle {label}</Button>
      <Button onPress={onRemove}>Remove {label}</Button>
    </div>
  );
};

const registry: FilterBarPipeRegistry = new Map(defaultFilterBarPipes).set(
  'color',
  ProbePipe
);

const renderBar = (
  ui: React.ReactElement,
  locale = 'en-US'
): ReturnType<typeof render> =>
  render(<Provider locale={locale}>{ui}</Provider>);

describe('FilterBar controls', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('builds a live pipe from a template without template-only fields', () => {
    const values = [{ name: 'Red', value: 'red' }];

    const template = createTemplate({
      id: 'pipe-a',
      values,
      renderOption: (option) => option.name,
      selectionCount: 'leaves',
    });

    const pipe = pipeFromTemplate(template, null, true);

    expect(pipe).toEqual({
      id: 'pipe-a',
      type: 'color',
      name: 'PipeA',
      cleanable: false,
      removable: false,
      disabled: false,
      value: null,
      openOnAdd: true,
    });

    expect(pipe).not.toHaveProperty('values');
    expect(pipe).not.toHaveProperty('renderOption');
    expect(pipe).not.toHaveProperty('selectionCount');
    expect(pipeFromTemplate(template, 'preset', false).value).toBe('preset');
  });

  it('adds a template by Space to a null filter', async () => {
    const user = userEvent.setup();
    const filterTemplate = createFilter([], { name: 'Template filter' });

    const templateA = createTemplate({
      id: 'pipe-a',
      name: 'PipeA',
      values: [{ name: 'Red', value: 'red' }],
      renderOption: (option) => option.name,
      selectionCount: 'leaves',
    });

    const templateB = createTemplate({ id: 'pipe-b', name: 'PipeB' });

    const calls: string[] = [];
    let emittedOpenOnAdd: boolean | undefined;

    const onFilterChange = vi.fn((next: FilterBarFilter | null) => {
      emittedOpenOnAdd = next?.pipes[0]?.openOnAdd;
      calls.push('filter');
    });

    const onAddPipe = vi.fn(() => calls.push('add'));

    renderBar(
      <FilterBar
        defaultFilter={null}
        pipeTemplates={[templateA, templateB]}
        pipeRegistry={registry}
        add={{ filterTemplate, onAddPipe }}
        onFilterChange={onFilterChange}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Add filter' }));

    const options = screen.getAllByRole('menuitemcheckbox');

    expect(options.map((option) => option.textContent)).toEqual([
      'PipeA',
      'PipeB',
    ]);

    act(() => {
      options[0]?.focus();
    });

    await user.keyboard(' ');

    expect(calls).toEqual(['filter', 'add']);
    expect(filterTemplate.pipes).toEqual([]);
    expect(filterTemplate.changed).toBe(false);

    const next = onFilterChange.mock.calls[0]?.[0] as FilterBarFilter;

    expect(next).not.toBe(filterTemplate);
    expect(next.name).toBe('Template filter');
    expect(next.changed).toBe(true);
    expect(next.pipes).toHaveLength(1);
    expect(emittedOpenOnAdd).toBe(true);

    expect(next.pipes[0]).toMatchObject({
      id: 'pipe-a',
      name: 'PipeA',
      value: null,
    });

    expect(next.pipes[0]).not.toHaveProperty('values');
    expect(next.pipes[0]).not.toHaveProperty('renderOption');
    expect(next.pipes[0]).not.toHaveProperty('selectionCount');
    expect(onAddPipe).toHaveBeenCalledTimes(1);
    expect(onAddPipe).toHaveBeenCalledWith(templateA);

    await waitFor(() => {
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });

    expect(screen.getByTestId('pipe-s:pipe-a')).toHaveAttribute(
      'data-open',
      'true'
    );

    expect(next.pipes[0]?.openOnAdd).toBeUndefined();
  });

  it('opens a pipe already present in filterTemplate when no filter is published', async () => {
    const user = userEvent.setup();

    const template = createTemplate({ id: 'pipe-a', name: 'PipeA' });
    const existingPipe = pipeFromTemplate(template, null, false);

    const filterTemplate = createFilter([existingPipe], {
      name: 'Template filter',
    });

    const onFilterChange = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={null}
        pipeTemplates={[template]}
        pipeRegistry={registry}
        add={{ filterTemplate }}
        onFilterChange={onFilterChange}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Add filter' }));
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'PipeA' }));

    // The effective base already holds the pipe, but no filter is published
    // yet: the bar must adopt the base (as a clone, not the live template
    // record) and then open the pipe.
    const next = onFilterChange.mock.calls[0]?.[0] as FilterBarFilter;

    expect(next).not.toBe(filterTemplate);
    expect(next.pipes).toHaveLength(1);
    expect(next.pipes[0]).toMatchObject({ id: 'pipe-a', name: 'PipeA' });

    await waitFor(() => {
      expect(screen.getByTestId('pipe-s:pipe-a')).toHaveAttribute(
        'data-open',
        'true'
      );
    });
  });

  it('choosing the numeric zero opens only numeric zero', async () => {
    const user = userEvent.setup();

    const numericTemplate = createTemplate({
      id: 0,
      name: 'Numeric zero',
    });

    const stringTemplate = createTemplate({
      id: '0',
      name: 'String zero',
    });

    const numericPipe = createPipe({
      id: 0,
      type: 'color',
      name: 'Numeric zero',
      value: 'n',
    });

    const stringPipe = createPipe({
      id: '0',
      type: 'color',
      name: 'String zero',
      value: 's',
    });

    const onFilterChange = vi.fn();
    const onAddPipe = vi.fn();

    const { rerender } = renderBar(
      <FilterBar
        filter={createFilter([numericPipe, stringPipe])}
        pipeTemplates={[numericTemplate, stringTemplate]}
        pipeRegistry={registry}
        add={{ onAddPipe }}
        onFilterChange={onFilterChange}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Add filter' }));

    const options = screen.getAllByRole('menuitemcheckbox');

    expect(options).toHaveLength(2);
    expect(options[0]).toHaveAttribute('aria-checked', 'true');
    expect(options[1]).toHaveAttribute('aria-checked', 'true');

    await user.click(options[0] as HTMLElement);

    expect(onFilterChange).not.toHaveBeenCalled();
    expect(onAddPipe).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });

    expect(screen.getByTestId('pipe-n:0')).toHaveAttribute('data-open', 'true');
    expect(screen.getByTestId('pipe-s:0')).not.toHaveAttribute('data-open');

    // A one-shot open request must not replay when a fresh pipe mounts later.
    const reopenedPipe = createPipe({
      id: 0,
      type: 'color',
      name: 'Numeric zero',
      value: 'n',
    });

    rerender(
      <Provider locale="en-US">
        <FilterBar
          filter={createFilter([reopenedPipe, stringPipe])}
          pipeTemplates={[numericTemplate, stringTemplate]}
          pipeRegistry={registry}
          add={{ onAddPipe }}
          onFilterChange={onFilterChange}
        />
      </Provider>
    );

    expect(screen.getByTestId('pipe-n:0')).not.toHaveAttribute('data-open');
  });

  it('announces the same addition again', async () => {
    const templateA = createTemplate({ id: 'pipe-a', name: 'PipeA' });
    const onFilterChange = vi.fn();

    const { unmount } = renderBar(
      <FilterBar
        defaultFilter={null}
        pipeTemplates={[templateA]}
        pipeRegistry={registry}
        add={{ onAddPipe: () => {} }}
        onFilterChange={onFilterChange}
      />,
      'ru-RU'
    );

    const liveRegion = document.querySelector('[aria-live="polite"]');

    expect(liveRegion).not.toBeNull();
    expect(liveRegion).toBeEmptyDOMElement();

    const addAndFlush = async () => {
      act(() => {
        screen.getByRole('button', { name: 'Добавить фильтр' }).click();
      });

      act(() => {
        screen.getByRole('menuitemcheckbox', { name: 'PipeA' }).click();
      });

      expect(liveRegion).toBeEmptyDOMElement();

      await waitFor(() => {
        expect(liveRegion).toHaveTextContent('Фильтр «PipeA» добавлен');
      });

      await waitFor(() => {
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
      });
    };

    await addAndFlush();

    act(() => {
      screen.getByRole('button', { name: 'Remove PipeA' }).click();
    });

    await addAndFlush();

    unmount();
  });

  it('cancels a pending announcement on unmount', async () => {
    vi.useFakeTimers();
    const templateA = createTemplate({ id: 'pipe-a', name: 'PipeA' });

    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
    const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');

    const { unmount } = renderBar(
      <FilterBar
        defaultFilter={null}
        pipeTemplates={[templateA]}
        pipeRegistry={registry}
        add={{}}
      />,
      'ru-RU'
    );

    const liveRegion = document.querySelector('[aria-live="polite"]');

    act(() => {
      screen.getByRole('button', { name: 'Добавить фильтр' }).click();
    });

    setTimeoutSpy.mockClear();
    clearTimeoutSpy.mockClear();

    act(() => {
      screen.getByRole('menuitemcheckbox', { name: 'PipeA' }).click();
    });

    expect(liveRegion).toBeEmptyDOMElement();

    // The announcement is a zero-delay timer scheduled by the add action:
    // capture its handle so unmount cleanup is verified against that exact
    // timer, not just the global timer count.
    const announcementTimerIds = new Set(
      setTimeoutSpy.mock.calls
        .map((args, index) => ({
          delay: args[1],
          id: setTimeoutSpy.mock.results[index]?.value,
        }))
        .filter((entry) => entry.delay === 0 && entry.id !== undefined)
        .map((entry) => entry.id)
    );

    expect(announcementTimerIds.size).toBeGreaterThan(0);

    unmount();

    expect(
      clearTimeoutSpy.mock.calls.some(([id]) => announcementTimerIds.has(id))
    ).toBe(true);

    act(() => {
      vi.runAllTimers();
    });

    expect(vi.getTimerCount()).toBe(0);

    setTimeoutSpy.mockRestore();
    clearTimeoutSpy.mockRestore();
  });

  it('reset reports the same filter and opens flagged pipes', async () => {
    const user = userEvent.setup();

    const plainPipe = createPipe({
      id: 'plain',
      type: 'color',
      name: 'Plain',
    });

    const flaggedPipe = createPipe({
      id: 'flagged',
      type: 'color',
      name: 'Flagged',
      openOnReset: true,
    });

    const disabledPipe = createPipe({
      id: 'disabled',
      type: 'color',
      name: 'Disabled',
      openOnReset: true,
      disabled: true,
    });

    const filter = createFilter([plainPipe, flaggedPipe, disabledPipe], {
      changed: true,
    });

    const onFilterChange = vi.fn();
    const onResetFilter = vi.fn();

    renderBar(
      <FilterBar
        filter={filter}
        pipeRegistry={registry}
        reset={{ children: 'Reset all', onResetFilter }}
        onFilterChange={onFilterChange}
      />,
      'ru-RU'
    );

    expect(screen.queryByRole('button', { name: 'Сбросить' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Reset all' }));

    expect(onResetFilter).toHaveBeenCalledTimes(1);
    expect(onResetFilter).toHaveBeenCalledWith(filter);
    expect(onFilterChange).not.toHaveBeenCalled();

    expect(screen.getByTestId('pipe-s:plain')).not.toHaveAttribute('data-open');

    expect(screen.getByTestId('pipe-s:flagged')).toHaveAttribute(
      'data-open',
      'true'
    );

    expect(screen.getByTestId('pipe-s:disabled')).not.toHaveAttribute(
      'data-open'
    );
  });

  it('delivers batched reset open requests to every flagged pipe in source order', async () => {
    const user = userEvent.setup();
    const onClosePipe = vi.fn();

    const inputPipe = createPipe({
      id: 'query',
      type: 'input',
      name: 'Query',
      openOnReset: true,
    });

    const firstPopup = createPipe({
      id: 'first',
      type: 'color',
      name: 'First',
      openOnReset: true,
    });

    const secondPopup = createPipe({
      id: 'second',
      type: 'color',
      name: 'Second',
      openOnReset: true,
    });

    const view = renderBar(
      <FilterBar
        filter={createFilter([inputPipe, secondPopup])}
        pipeRegistry={registry}
        reset={{}}
        onClosePipe={onClosePipe}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Reset' }));

    expect(screen.getByRole('textbox', { name: 'Query' })).toHaveFocus();

    expect(screen.getByTestId('pipe-s:second')).toHaveAttribute(
      'data-open',
      'true'
    );

    view.rerender(
      <Provider locale="en-US">
        <FilterBar
          filter={createFilter([secondPopup, firstPopup])}
          pipeRegistry={registry}
          reset={{}}
          onClosePipe={onClosePipe}
        />
      </Provider>
    );

    await user.click(screen.getByRole('button', { name: 'Reset' }));

    expect(screen.getByTestId('pipe-s:second')).not.toHaveAttribute(
      'data-open'
    );

    expect(screen.getByTestId('pipe-s:first')).toHaveAttribute(
      'data-open',
      'true'
    );

    expect(onClosePipe).toHaveBeenCalledTimes(1);
    expect(onClosePipe).toHaveBeenCalledWith(secondPopup);
  });

  it('renders the default reset label and omits add and reset controls unless configured', async () => {
    const user = userEvent.setup();
    const onResetFilter = vi.fn();

    const { rerender } = renderBar(
      <FilterBar search={<SearchExpandable data-testid="search" />} refresher />
    );

    expect(screen.queryByRole('button', { name: 'Add filter' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull();

    rerender(
      <Provider locale="en-US">
        <FilterBar reset={{ onResetFilter }} />
      </Provider>
    );

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(onResetFilter).toHaveBeenCalledWith(null);
  });

  it('places the two-button refresher after the search slot with localized names', () => {
    const { rerender } = renderBar(
      <FilterBar refresher search={<SearchExpandable data-testid="search" />} />
    );

    const right = document.querySelector('[data-slot="filter-bar-right"]');

    expect(right).not.toBeNull();

    const refresher = within(right as HTMLElement).getByTestId(
      'filter-bar-refresher'
    );

    const rightButtons = within(refresher).getAllByRole('button');
    const searchInput = within(right as HTMLElement).getByTestId('search');

    expect(searchInput.compareDocumentPosition(refresher)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );

    expect(
      rightButtons.map((button) => button.getAttribute('aria-label'))
    ).toEqual(['Refresh', 'Refresh settings']);

    rerender(
      <Provider locale="ru-RU">
        <FilterBar refresher />
      </Provider>
    );

    expect(
      screen.getByRole('button', { name: 'Обновить' })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Настройки обновления' })
    ).toBeInTheDocument();
  });

  it('adds, opens, removes and re-adds a custom pipe from the bar', async () => {
    const user = userEvent.setup();

    const templateA = createTemplate({
      id: 'pipe-a',
      name: 'PipeA',
      removable: true,
    });

    renderBar(
      <FilterBar
        defaultFilter={null}
        pipeTemplates={[templateA]}
        pipeRegistry={registry}
        add={{}}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Add filter' }));
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'PipeA' }));

    expect(screen.getByTestId('pipe-s:pipe-a')).toHaveAttribute(
      'data-open',
      'true'
    );

    await waitFor(() => {
      expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Remove PipeA' }));

    expect(screen.queryByTestId('pipe-s:pipe-a')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add filter' }));
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'PipeA' }));

    expect(screen.getByTestId('pipe-s:pipe-a')).toHaveAttribute(
      'data-open',
      'true'
    );
  });
});
