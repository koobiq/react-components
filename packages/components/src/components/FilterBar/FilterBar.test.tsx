import {
  StrictMode,
  Suspense,
  createRef,
  startTransition,
  useEffect,
  useLayoutEffect,
  useState,
} from 'react';

import { act, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Button } from '../Button';
import { Provider } from '../Provider';
import { SearchExpandable } from '../SearchExpandable';

import { FilterBar } from './FilterBar';
import { defaultFilterBarPipes } from './pipeRegistry';
import type {
  FilterBarFilter,
  FilterBarPipe,
  FilterBarPipeRegistry,
  FilterBarPipeRendererProps,
  FilterBarPipeTemplate,
  FilterBarRef,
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

const EchoPipe = ({
  pipe,
  label,
  isOpen,
  onChange,
  onOpenChange,
}: FilterBarPipeRendererProps) => (
  <div
    data-testid={`custom-${String(pipe.id ?? pipe.name)}`}
    data-open={isOpen || undefined}
  >
    <span>{label}</span>
    <span data-testid={`value-${String(pipe.id ?? pipe.name)}`}>
      {JSON.stringify(pipe.value)}
    </span>
    <Button onPress={() => onChange('changed-value')}>Change</Button>
    <Button onPress={() => onOpenChange(!isOpen)}>Toggle</Button>
  </div>
);

const renderBar = (
  ui: React.ReactElement,
  locale = 'en-US'
): ReturnType<typeof render> =>
  render(<Provider locale={locale}>{ui}</Provider>);

describe('FilterBar', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders uncontrolled with null by default and ignores defaultFilter when controlled null is passed', () => {
    const defaultFilter = createFilter([
      createPipe({ name: 'Seeded', value: 'A' }),
    ]);

    const { rerender } = renderBar(
      <FilterBar data-testid="bar" defaultFilter={defaultFilter} />
    );

    expect(screen.getByText('Seeded')).toBeInTheDocument();

    rerender(
      <Provider locale="en-US">
        <FilterBar
          data-testid="bar"
          filter={null}
          defaultFilter={defaultFilter}
        />
      </Provider>
    );

    expect(screen.queryByText('Seeded')).not.toBeInTheDocument();
  });

  it('commits a fresh filter but preserves the edited pipe', async () => {
    const user = userEvent.setup();
    const pipe = createPipe({ type: 'color', name: 'Color', value: 'red' });
    const filter = createFilter([pipe]);
    const onFilterChange = vi.fn();
    const onChangePipe = vi.fn();

    const registry: FilterBarPipeRegistry = new Map(defaultFilterBarPipes).set(
      'color',
      EchoPipe
    );

    renderBar(
      <FilterBar
        filter={filter}
        pipeRegistry={registry}
        onFilterChange={onFilterChange}
        onChangePipe={onChangePipe}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Change' }));

    expect(onFilterChange).toHaveBeenCalledTimes(1);
    const next = onFilterChange.mock.calls[0]?.[0] as FilterBarFilter;

    expect(next).not.toBe(filter);
    expect(next.changed).toBe(true);
    expect(next.pipes[0]).toBe(pipe);
    expect(pipe.value).toBe('changed-value');
    expect(onChangePipe).toHaveBeenCalledWith(pipe);
  });

  it('stages clear before change and publishes one filter', async () => {
    const user = userEvent.setup();

    const pipe = createPipe({
      name: 'Status',
      value: 'Active',
      cleanable: true,
      removable: true,
    });

    const filter = createFilter([pipe]);
    const calls: string[] = [];
    const onFilterChange = vi.fn(() => calls.push('filter'));

    renderBar(
      <FilterBar
        defaultFilter={filter}
        onFilterChange={onFilterChange}
        onClearPipe={() => calls.push('clear')}
        onChangePipe={() => calls.push('change')}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Clear' }));

    expect(calls).toEqual(['clear', 'change', 'filter']);
    expect(pipe.value).toBeNull();
    expect(filter.pipes[0]).toBe(pipe);
  });

  it('ignores unknown pipe removal', () => {
    const pipe = createPipe({ name: 'Known', value: 'A' });
    const unknown = createPipe({ name: 'Unknown', value: 'B' });
    const onFilterChange = vi.fn();
    const onRemovePipe = vi.fn();
    const ref = createRef<FilterBarRef>();

    renderBar(
      <FilterBar
        ref={ref}
        defaultFilter={createFilter([pipe])}
        onFilterChange={onFilterChange}
        onRemovePipe={onRemovePipe}
      />
    );

    act(() => {
      ref.current?.removePipe(unknown);
    });

    expect(onFilterChange).not.toHaveBeenCalled();
    expect(onRemovePipe).not.toHaveBeenCalled();
  });

  it('emits onRemovePipe after filter publication on removal', async () => {
    const user = userEvent.setup();
    const pipe = createPipe({ name: 'Known', value: 'A', removable: true });
    const other = createPipe({ name: 'Other', value: 'B' });
    const onFilterChange = vi.fn();
    const onRemovePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe, other])}
        onFilterChange={onFilterChange}
        onRemovePipe={onRemovePipe}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Remove' }));

    expect(onFilterChange).toHaveBeenCalledTimes(1);

    expect(onFilterChange.mock.invocationCallOrder[0]).toBeLessThan(
      onRemovePipe.mock.invocationCallOrder[0] as number
    );

    const next = onFilterChange.mock.calls[0]?.[0] as FilterBarFilter;

    expect(next.changed).toBe(true);
    expect(next.pipes).toEqual([other]);
    expect(onRemovePipe).toHaveBeenCalledWith(pipe);
  });

  it('uses different identities for numeric and string zero', async () => {
    const numericPipe = createPipe({
      id: 0,
      type: 'color',
      name: 'Numeric',
      value: 'A',
    });

    const stringPipe = createPipe({
      id: '0',
      type: 'color',
      name: 'String',
      value: 'B',
    });

    const numericTemplate: FilterBarPipeTemplate = {
      id: 0,
      type: 'color',
      name: 'Numeric',
      cleanable: false,
      removable: false,
      disabled: false,
    };

    const stringTemplate: FilterBarPipeTemplate = {
      id: '0',
      type: 'color',
      name: 'String',
      cleanable: false,
      removable: false,
      disabled: false,
    };

    const registry = new Map(defaultFilterBarPipes).set('color', EchoPipe);
    const ref = createRef<FilterBarRef>();
    const onClosePipe = vi.fn();

    renderBar(
      <FilterBar
        ref={ref}
        defaultFilter={createFilter([numericPipe, stringPipe])}
        pipeTemplates={[numericTemplate, stringTemplate]}
        pipeRegistry={registry}
        onClosePipe={onClosePipe}
      />
    );

    expect(screen.getAllByTestId('custom-0')[0]).toHaveTextContent('Numeric');
    expect(screen.getAllByTestId('custom-0')[1]).toHaveTextContent('String');

    expect(screen.getAllByTestId('custom-0')[0]).not.toHaveAttribute(
      'data-open'
    );

    expect(screen.getAllByTestId('custom-0')[1]).not.toHaveAttribute(
      'data-open'
    );

    act(() => {
      ref.current?.requestOpen(0);
    });

    expect(screen.getAllByTestId('custom-0')[0]).toHaveAttribute(
      'data-open',
      'true'
    );

    expect(screen.getAllByTestId('custom-0')[1]).not.toHaveAttribute(
      'data-open'
    );

    act(() => {
      ref.current?.requestOpen('0');
    });

    expect(screen.getAllByTestId('custom-0')[0]).not.toHaveAttribute(
      'data-open'
    );

    expect(screen.getAllByTestId('custom-0')[1]).toHaveAttribute(
      'data-open',
      'true'
    );

    expect(onClosePipe).toHaveBeenCalledTimes(1);
    expect(onClosePipe).toHaveBeenCalledWith(numericPipe);

    const user = userEvent.setup();

    await user.click(
      within(screen.getAllByTestId('custom-0')[0] as HTMLElement).getByRole(
        'button',
        { name: 'Toggle' }
      )
    );

    expect(screen.getAllByTestId('custom-0')[0]).toHaveAttribute(
      'data-open',
      'true'
    );

    expect(screen.getAllByTestId('custom-0')[1]).not.toHaveAttribute(
      'data-open'
    );

    expect(onClosePipe).toHaveBeenCalledTimes(2);
    expect(onClosePipe).toHaveBeenLastCalledWith(stringPipe);
  });

  it('switches option metadata without discarding previous values', () => {
    const SelectProbe = ({ template }: FilterBarPipeRendererProps) => (
      <div data-testid="probe">
        <span data-testid="values">
          {JSON.stringify(template?.values ?? [])}
        </span>
        <span data-testid="has-renderer">
          {String(Boolean(template?.renderOption))}
        </span>
        <span data-testid="has-comparator">
          {String(Boolean(template?.compareWith))}
        </span>
      </div>
    );

    const registry: FilterBarPipeRegistry = new Map(defaultFilterBarPipes).set(
      'select',
      SelectProbe
    );

    const pipe = createPipe({
      id: 'status',
      type: 'select',
      name: 'Status',
      value: null,
    });

    const firstValues = [{ name: 'Active', value: 'active' }];

    const firstTemplate: FilterBarPipeTemplate = {
      id: 'status',
      type: 'select',
      name: 'Status',
      cleanable: false,
      removable: false,
      disabled: false,
      values: firstValues,
      renderOption: (option) => <span>{option.name}</span>,
      compareWith: (a, b) => a?.id === b?.id,
    };

    const { rerender } = renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[firstTemplate]}
        pipeRegistry={registry}
      />
    );

    expect(screen.getByTestId('values')).toHaveTextContent('Active');
    expect(screen.getByTestId('has-renderer')).toHaveTextContent('true');
    expect(screen.getByTestId('has-comparator')).toHaveTextContent('true');

    rerender(
      <Provider locale="en-US">
        <FilterBar
          defaultFilter={createFilter([pipe])}
          pipeTemplates={[
            {
              id: 'status',
              type: 'select',
              name: 'Status',
              cleanable: false,
              removable: false,
              disabled: false,
            },
          ]}
          pipeRegistry={registry}
        />
      </Provider>
    );

    expect(screen.getByTestId('values')).toHaveTextContent('Active');
    expect(screen.getByTestId('has-renderer')).toHaveTextContent('false');
    expect(screen.getByTestId('has-comparator')).toHaveTextContent('false');
  });

  it('keeps compareWith on the template instead of copying it into the live pipe', () => {
    const pipe = createPipe({
      id: 'status',
      type: 'select',
      name: 'Status',
      value: null,
    });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[
          {
            id: 'status',
            type: 'select',
            name: 'Status',
            cleanable: false,
            removable: false,
            disabled: false,
            values: [{ name: 'Active', value: 'active' }],
            compareWith: (a, b) => a?.id === b?.id,
          },
        ]}
      />
    );

    // The comparator stays on the template: a function on the live pipe would
    // break structuredClone when saving the filter state.
    expect('compareWith' in pipe).toBe(false);
  });

  it('commits the latest filter after edit callbacks remove other pipes', async () => {
    const user = userEvent.setup();
    const ref = createRef<FilterBarRef>();

    const edited = createPipe({ id: 'edited', type: 'color', name: 'Edited' });

    const dependent = createPipe({
      id: 'dependent',
      type: 'color',
      name: 'Dependent',
    });

    const published: (FilterBarFilter | null)[] = [];

    renderBar(
      <FilterBar
        ref={ref}
        defaultFilter={createFilter([edited, dependent])}
        pipeRegistry={new Map(defaultFilterBarPipes).set('color', EchoPipe)}
        onFilterChange={(next) => published.push(next)}
        onChangePipe={(pipe) => {
          if (pipe.id === 'edited') ref.current?.removePipe(dependent);
        }}
      />
    );

    const [changeEdited] = screen.getAllByRole('button', { name: 'Change' });

    await user.click(changeEdited!);

    const last = published.at(-1);

    expect(last?.pipes.map((item) => item.id)).toEqual(['edited']);
  });

  it('keeps event-time removals final when the same pipe is removed again', () => {
    const ref = createRef<FilterBarRef>();

    const pipeA = createPipe({ id: 'a', type: 'color', name: 'A' });
    const pipeB = createPipe({ id: 'b', type: 'color', name: 'B' });

    const published: (FilterBarFilter | null)[] = [];

    renderBar(
      <FilterBar
        ref={ref}
        defaultFilter={createFilter([pipeA, pipeB])}
        pipeRegistry={new Map(defaultFilterBarPipes).set('color', EchoPipe)}
        onFilterChange={(next) => published.push(next)}
      />
    );

    // One handler removes everything, then a stale caller asks for an
    // already-removed pipe: it must be a no-op, not a resurrection.
    act(() => {
      ref.current?.removePipe(pipeA);
      ref.current?.removePipe(pipeB);
      ref.current?.removePipe(pipeA);
    });

    const last = published.at(-1);

    expect(last?.pipes).toEqual([]);
    expect(published).toHaveLength(2);
  });

  it('applies a custom renderer layout-effect initialization after a controlled filter replacement', () => {
    const InitPipe = ({
      pipe,
      label,
      onChange,
    }: FilterBarPipeRendererProps) => {
      useLayoutEffect(() => {
        if (pipe.value === null) onChange('initialized');
      }, [pipe, onChange]);

      return <span>{label}</span>;
    };

    const initial = createFilter([
      createPipe({
        id: 'status',
        type: 'custom-init',
        name: 'Status',
        value: 'kept',
      }),
    ]);

    const nextPipe = createPipe({
      id: 'status',
      type: 'custom-init',
      name: 'Status',
      value: null,
    });

    const replacement = createFilter([nextPipe]);

    const initialCallbacks = {
      onChangePipe: vi.fn(),
      onFilterChange: vi.fn(),
    };

    const replacementCallbacks = {
      onChangePipe: vi.fn(),
      onFilterChange: vi.fn(),
    };

    const registry: FilterBarPipeRegistry = new Map(defaultFilterBarPipes).set(
      'custom-init',
      InitPipe
    );

    const { rerender } = renderBar(
      <FilterBar
        filter={initial}
        pipeRegistry={registry}
        onChangePipe={initialCallbacks.onChangePipe}
        onFilterChange={initialCallbacks.onFilterChange}
      />
    );

    // The initial value is set: no initialization call on mount.
    expect(initialCallbacks.onChangePipe).not.toHaveBeenCalled();

    rerender(
      <Provider locale="en-US">
        <FilterBar
          filter={replacement}
          pipeRegistry={registry}
          onChangePipe={replacementCallbacks.onChangePipe}
          onFilterChange={replacementCallbacks.onFilterChange}
        />
      </Provider>
    );

    // The renderer's layout effect runs before the state hook's ref sync, so
    // the initialization must resolve against the committed replacement and
    // its callbacks, not the ones from the previous render.
    expect(replacementCallbacks.onChangePipe).toHaveBeenCalledTimes(1);
    expect(replacementCallbacks.onChangePipe).toHaveBeenCalledWith(nextPipe);
    expect(initialCallbacks.onChangePipe).not.toHaveBeenCalled();
    expect(nextPipe.value).toBe('initialized');

    const published = replacementCallbacks.onFilterChange.mock.calls[0]?.[0];

    expect(replacementCallbacks.onFilterChange).toHaveBeenCalledTimes(1);

    expect(published).toMatchObject({
      changed: true,
      pipes: [{ id: 'status', value: 'initialized' }],
    });

    expect(initialCallbacks.onFilterChange).not.toHaveBeenCalled();
  });

  it('silences the previous onFilterChange when a replacement drops it', () => {
    const InitPipe = ({ pipe, onChange }: FilterBarPipeRendererProps) => {
      useLayoutEffect(() => {
        if (pipe.value === null) onChange('initialized');
      }, [pipe, onChange]);

      return null;
    };

    const initial = createFilter([
      createPipe({
        id: 'status',
        type: 'custom-init',
        name: 'Status',
        value: 'kept',
      }),
    ]);

    const nextPipe = createPipe({
      id: 'status',
      type: 'custom-init',
      name: 'Status',
      value: null,
    });

    const replacement = createFilter([nextPipe]);
    const onChangePipe = vi.fn();
    const onFilterChange = vi.fn();

    const registry: FilterBarPipeRegistry = new Map(defaultFilterBarPipes).set(
      'custom-init',
      InitPipe
    );

    const { rerender } = renderBar(
      <FilterBar
        filter={initial}
        pipeRegistry={registry}
        onChangePipe={onChangePipe}
        onFilterChange={onFilterChange}
      />
    );

    rerender(
      <Provider locale="en-US">
        <FilterBar
          filter={replacement}
          pipeRegistry={registry}
          onChangePipe={onChangePipe}
        />
      </Provider>
    );

    // The replacement carries no onFilterChange: the initialization still
    // applies, but the one-commit-behind mirror must not deliver the publish
    // to the removed callback.
    expect(onChangePipe).toHaveBeenCalledTimes(1);
    expect(onChangePipe).toHaveBeenCalledWith(nextPipe);
    expect(nextPipe.value).toBe('initialized');
    expect(onFilterChange).not.toHaveBeenCalled();
  });

  it('uses the committed filter and callbacks for edits during a suspended transition', async () => {
    const user = userEvent.setup();

    const initialPipe = createPipe({
      id: 'status',
      type: 'echo',
      name: 'Status',
      value: 'one',
    });

    const initial = createFilter([initialPipe]);
    const replacement = createFilter([{ ...initialPipe, value: 'two' }]);

    const committedCallbacks = {
      onChangePipe: vi.fn(),
      onFilterChange: vi.fn(),
    };

    const replacementCallbacks = {
      onChangePipe: vi.fn(),
      onFilterChange: vi.fn(),
    };

    let release = () => {};

    let settled = false;

    const blocker = new Promise<void>((resolve) => {
      release = resolve;
    });

    const Gate = () => {
      if (!settled) throw blocker;

      return null;
    };

    const Harness = () => {
      const [filter, setFilter] = useState(initial);
      const [callbacks, setCallbacks] = useState(committedCallbacks);
      const [gated, setGated] = useState(false);

      return (
        <>
          <Button
            onPress={() =>
              startTransition(() => {
                setGated(true);
                setFilter(replacement);
                setCallbacks(replacementCallbacks);
              })
            }
          >
            swap
          </Button>
          <Suspense fallback={null}>
            {gated ? <Gate /> : null}
            <FilterBar
              filter={filter}
              pipeRegistry={new Map(defaultFilterBarPipes).set(
                'echo',
                EchoPipe
              )}
              onChangePipe={callbacks.onChangePipe}
              onFilterChange={callbacks.onFilterChange}
            />
          </Suspense>
        </>
      );
    };

    renderBar(<Harness />);

    await user.click(screen.getByRole('button', { name: 'swap' }));

    // The transition is suspended: the previous tree stays interactive and
    // the committed callbacks receive the edit and the published filter.
    await user.click(screen.getByRole('button', { name: 'Change' }));

    expect(committedCallbacks.onChangePipe).toHaveBeenCalledTimes(1);

    expect(committedCallbacks.onChangePipe.mock.calls[0]?.[0]).toBe(
      initialPipe
    );

    expect(committedCallbacks.onFilterChange).toHaveBeenCalledTimes(1);

    expect(committedCallbacks.onFilterChange.mock.calls[0]?.[0]).toMatchObject({
      changed: true,
      pipes: [{ id: 'status', value: 'changed-value' }],
    });

    // The replacement callbacks must stay silent while it is pending.
    expect(replacementCallbacks.onChangePipe).not.toHaveBeenCalled();
    expect(replacementCallbacks.onFilterChange).not.toHaveBeenCalled();

    settled = true;

    await act(async () => {
      release();
      await blocker;
    });

    expect((await screen.findByTestId('value-status')).textContent).toBe(
      '"two"'
    );
  });

  it('throws for omitted registry entries', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const registry = new Map([['color', EchoPipe]]);
    const pipe = createPipe({ type: 'select', name: 'Status' });

    expect(() =>
      renderBar(
        <FilterBar
          defaultFilter={createFilter([pipe])}
          pipeRegistry={registry}
        />
      )
    ).toThrow("Can't find component for this type: select");

    error.mockRestore();
  });

  it('reads the latest active filter from a stable ref', () => {
    const firstPipe = createPipe({ name: 'First', value: 'A' });
    const secondPipe = createPipe({ name: 'Second', value: 'B' });
    const onFilterChange = vi.fn();
    const ref = createRef<FilterBarRef>();

    const Probe = () => {
      useEffect(() => {
        ref.current?.saveFilterState();
        ref.current?.resetFilterChangedState();
        // Intentionally no filter dependency: the handle must read the latest filter.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);

      return null;
    };

    renderBar(
      <>
        <FilterBar
          ref={ref}
          defaultFilter={createFilter([firstPipe, secondPipe], {
            changed: true,
          })}
          onFilterChange={onFilterChange}
        />
        <Probe />
      </>
    );

    act(() => {
      ref.current?.removePipe(secondPipe);
    });

    expect(onFilterChange).toHaveBeenCalledTimes(2);
    const removed = onFilterChange.mock.calls[1]?.[0] as FilterBarFilter;

    expect(removed.pipes).toEqual([firstPipe]);
  });

  it('restores an independent snapshot and throws on non-cloneable values', async () => {
    const user = userEvent.setup();
    const value = { tags: ['a'] };
    const pipe = createPipe({ type: 'color', name: 'Color', value });
    const filter = createFilter([pipe]);
    const ref = createRef<FilterBarRef>();
    const registry = new Map(defaultFilterBarPipes).set('color', EchoPipe);
    const onFilterChange = vi.fn();

    renderBar(
      <FilterBar
        ref={ref}
        defaultFilter={filter}
        pipeRegistry={registry}
        onFilterChange={onFilterChange}
      />
    );

    act(() => {
      ref.current?.restoreFilterState();
      ref.current?.saveFilterState();
    });

    await user.click(screen.getByRole('button', { name: 'Change' }));

    expect(pipe.value).toBe('changed-value');

    act(() => {
      ref.current?.restoreFilterState();
    });

    const restored = onFilterChange.mock.calls.at(-1)?.[0] as FilterBarFilter;

    expect(screen.getByTestId('value-Color')).toHaveTextContent(
      '{"tags":["a"]}'
    );

    expect(restored).not.toBe(filter);
    expect(restored.pipes[0]).not.toBe(pipe);
    expect(restored.pipes[0]?.value).toEqual({ tags: ['a'] });
    expect(restored.pipes[0]?.value).not.toBe(value);

    const badPipe = createPipe({
      type: 'color',
      name: 'Bad',
      value: { fn: () => 1 },
    });

    expect(() => {
      act(() => {
        ref.current?.saveFilterState(createFilter([badPipe]));
      });
    }).toThrow(/DataCloneError|could not be cloned/i);
  });

  it('resets changed state without clearing it on revert and exposes all derived flags as false for null', () => {
    const pipe = createPipe({ name: 'Status', value: 'A' });
    const states: boolean[] = [];

    const { rerender } = renderBar(
      <FilterBar filter={null}>
        {(state) => {
          states.push(
            state.isSaved,
            state.isChanged,
            state.isSavedAndChanged,
            state.isReadOnly,
            state.isDisabled
          );

          return null;
        }}
      </FilterBar>
    );

    expect(states).toEqual([false, false, false, false, false]);

    const onFilterChange = vi.fn();

    rerender(
      <Provider locale="en-US">
        <FilterBar
          filter={createFilter([pipe], {
            saved: true,
            changed: true,
            readonly: true,
            disabled: true,
          })}
          onFilterChange={onFilterChange}
        >
          {(state) => (
            <output data-testid="flags">
              {[
                state.isSaved,
                state.isChanged,
                state.isSavedAndChanged,
                state.isReadOnly,
                state.isDisabled,
              ].join(',')}
            </output>
          )}
        </FilterBar>
      </Provider>
    );

    expect(screen.getByTestId('flags')).toHaveTextContent(
      'true,true,true,true,true'
    );

    expect(onFilterChange).not.toHaveBeenCalled();

    rerender(
      <Provider locale="en-US">
        <FilterBar
          filter={createFilter([pipe], { saved: true, changed: false })}
        >
          {(state) => (
            <output data-testid="flags">
              {[
                state.isSaved,
                state.isChanged,
                state.isSavedAndChanged,
                state.isReadOnly,
                state.isDisabled,
              ].join(',')}
            </output>
          )}
        </FilterBar>
      </Provider>
    );

    expect(screen.getByTestId('flags')).toHaveTextContent(
      'true,false,false,false,false'
    );
  });

  it('orders left pipes before custom children and places search on the right', () => {
    const first = createPipe({ name: 'Alpha', value: '1' });
    const second = createPipe({ name: 'Beta', value: '2' });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([first, second])}
        search={<SearchExpandable data-testid="search" />}
      >
        <div data-testid="custom-slot">Custom</div>
      </FilterBar>
    );

    const left = document.querySelector('[data-slot="filter-bar-left"]');
    const right = document.querySelector('[data-slot="filter-bar-right"]');

    expect(left).not.toBeNull();
    expect(right).not.toBeNull();

    const leftTexts = within(left as HTMLElement)
      .queryAllByText(/Alpha|1|Beta|2|Custom/)
      .map((node) => node.textContent);

    expect(leftTexts).toEqual(['Alpha', '1', 'Beta', '2', 'Custom']);

    expect(
      within(right as HTMLElement).getByTestId('search')
    ).toBeInTheDocument();
  });

  it('closes an open pipe once when disabled and does not reopen it on re-enable', async () => {
    const user = userEvent.setup();
    const onClosePipe = vi.fn();
    const pipe = createPipe({ id: 'status', type: 'color', name: 'Status' });
    const base = createFilter([pipe]);

    const view = renderBar(
      <FilterBar
        filter={base}
        pipeRegistry={new Map(defaultFilterBarPipes).set('color', EchoPipe)}
        onClosePipe={onClosePipe}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Toggle' }));

    expect(screen.getByTestId('custom-status')).toHaveAttribute(
      'data-open',
      'true'
    );

    view.rerender(
      <Provider locale="en-US">
        <FilterBar
          filter={{ ...base, disabled: true }}
          pipeRegistry={new Map(defaultFilterBarPipes).set('color', EchoPipe)}
          onClosePipe={onClosePipe}
        />
      </Provider>
    );

    expect(screen.getByTestId('custom-status')).not.toHaveAttribute(
      'data-open'
    );

    expect(onClosePipe).toHaveBeenCalledTimes(1);
    expect(onClosePipe).toHaveBeenCalledWith(pipe);

    view.rerender(
      <Provider locale="en-US">
        <FilterBar
          filter={base}
          pipeRegistry={new Map(defaultFilterBarPipes).set('color', EchoPipe)}
          onClosePipe={onClosePipe}
        />
      </Provider>
    );

    expect(screen.getByTestId('custom-status')).not.toHaveAttribute(
      'data-open'
    );

    expect(onClosePipe).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Toggle' }));

    view.rerender(
      <Provider locale="en-US">
        <FilterBar
          filter={createFilter([{ ...pipe, disabled: true }])}
          pipeRegistry={new Map(defaultFilterBarPipes).set('color', EchoPipe)}
          onClosePipe={onClosePipe}
        />
      </Provider>
    );

    expect(onClosePipe).toHaveBeenCalledTimes(2);
  });

  it('opens a newly mounted pipe once with openOnAdd and resolves names through nameResolver', () => {
    const pipe = createPipe({
      id: 'status',
      type: 'color',
      name: 'Raw status',
      nameKey: 'filter.status',
      value: 'red',
      openOnAdd: true,
    });

    const registry = new Map(defaultFilterBarPipes).set('color', EchoPipe);

    const nameResolver = vi.fn(({ fallback, nameKey }) =>
      nameKey ? `Resolved ${nameKey}` : fallback
    );

    renderBar(
      <StrictMode>
        <FilterBar
          defaultFilter={createFilter([pipe])}
          pipeTemplates={[
            {
              id: 'status',
              type: 'color',
              name: 'Template status',
              cleanable: false,
              removable: false,
              disabled: false,
              nameKey: 'filter.status',
            },
          ]}
          pipeRegistry={registry}
          nameResolver={nameResolver}
        />
      </StrictMode>
    );

    expect(screen.getByTestId('custom-status')).toHaveAttribute(
      'data-open',
      'true'
    );

    expect(screen.getByText('Resolved filter.status')).toBeInTheDocument();
    expect(pipe.openOnAdd).toBeUndefined();
  });

  it('resolves partial nested locale overrides per key and falls back on nullish nameResolver', () => {
    const pipe = createPipe({
      name: 'Fallback name',
      nameKey: 'missing',
      value: 'A',
      cleanable: true,
    });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        nameResolver={() => null}
        localeOverrides={{ pipe: { clearButtonTooltip: 'Wipe' } }}
      />,
      'ru-RU'
    );

    expect(screen.getByText('Fallback name')).toBeInTheDocument();
    expect(screen.getByText('A')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Wipe' })).toBeInTheDocument();
  });
});
