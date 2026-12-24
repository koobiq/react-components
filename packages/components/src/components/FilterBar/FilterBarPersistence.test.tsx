import { StrictMode, createRef, useState } from 'react';
import type { ReactElement } from 'react';

import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Button } from '../Button';
import { Provider } from '../Provider';

import { FilterBar } from './FilterBar';
import { Persistence } from './FilterBar.stories';
import {
  parsePersistedFilter,
  rebuildPersistedFilter,
  toPersistedFilter,
} from './persistence';
import { defaultFilterBarPipes } from './pipeRegistry';
import type {
  FilterBarFilter,
  FilterBarPipe,
  FilterBarPipeRegistry,
  FilterBarPipeRendererProps,
  FilterBarPipeTemplate,
  FilterBarRef,
} from './types';

const STORAGE_PREFIX = 'kbq.react.filter-bar:';

const storageKey = (key: string): string => `${STORAGE_PREFIX}${key}`;

const createPipe = (overrides: Partial<FilterBarPipe> = {}): FilterBarPipe =>
  ({
    type: 'edit',
    name: 'Status',
    value: null,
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

const getPipeTestSuffix = (pipe: FilterBarPipe): string =>
  typeof pipe.id === 'number' ? `n:${pipe.id}` : String(pipe.id ?? pipe.name);

const EditPipe = ({ pipe, label, onChange }: FilterBarPipeRendererProps) => {
  const suffix = getPipeTestSuffix(pipe);

  return (
    <div data-testid={`edit-${suffix}`}>
      <span>{label}</span>
      <span data-testid={`value-${suffix}`}>{JSON.stringify(pipe.value)}</span>
      <Button onPress={() => onChange('Edited')}>Edit pipe</Button>
    </div>
  );
};

const registry: FilterBarPipeRegistry = new Map(defaultFilterBarPipes).set(
  'edit',
  EditPipe
);

const renderBar = (ui: React.ReactElement): ReturnType<typeof render> =>
  render(<Provider locale="en-US">{ui}</Provider>);

const readStored = (key: string): unknown => {
  const raw = window.localStorage.getItem(storageKey(key));

  return raw === null ? null : JSON.parse(raw);
};

const ControlledBar = ({
  initial,
  filters,
  pipeTemplates,
  stateSavingKey,
  disableStateSaving,
  onFilterChange,
  filterBarRef,
}: {
  initial: FilterBarFilter | null;
  filters?: { items: readonly FilterBarFilter[] };
  pipeTemplates?: readonly FilterBarPipeTemplate[];
  stateSavingKey?: string;
  disableStateSaving?: boolean;
  onFilterChange?: (filter: FilterBarFilter | null) => void;
  filterBarRef?: React.Ref<FilterBarRef>;
}) => {
  const [filter, setFilter] = useState<FilterBarFilter | null>(initial);

  return (
    <FilterBar
      ref={filterBarRef}
      filter={filter}
      pipeRegistry={registry}
      filters={filters}
      pipeTemplates={pipeTemplates}
      stateSavingKey={stateSavingKey}
      disableStateSaving={disableStateSaving}
      onFilterChange={(next) => {
        setFilter(next);
        onFilterChange?.(next);
      }}
    />
  );
};

describe('FilterBar persistence helpers', () => {
  it('projects only name, changed and ordered pipe id/value pairs, keeping numeric zero distinct', () => {
    const compareWith = vi.fn();

    const filter = createFilter({
      name: 'Saved',
      changed: true,
      pipes: [
        createPipe({ id: 0, value: 0, compareWith } as Partial<FilterBarPipe>),
        createPipe({ id: '0', value: 'zero' }),
        createPipe({ id: 'empty', value: undefined }),
      ],
    });

    expect(toPersistedFilter(filter)).toEqual({
      name: 'Saved',
      changed: true,
      pipes: [
        { id: 0, value: 0 },
        { id: '0', value: 'zero' },
        { id: 'empty', value: null },
      ],
    });
  });

  it.each([
    null,
    '',
    'nonsense',
    '42',
    '[]',
    '{"name":"Saved"}',
    '{"name":"Saved","changed":false,"pipes":[{"value":1}]}',
    '{"name":1,"changed":false,"pipes":[]}',
  ])('rejects malformed payload %p without throwing', (raw) => {
    expect(parsePersistedFilter(raw)).toBeNull();
  });

  it('parses a valid payload and fills missing pipe values with null', () => {
    expect(
      parsePersistedFilter(
        JSON.stringify({
          name: 'Saved',
          changed: true,
          pipes: [{ id: 0 }, { id: 'status', value: 'kept' }],
        })
      )
    ).toEqual({
      name: 'Saved',
      changed: true,
      pipes: [
        { id: 0, value: null },
        { id: 'status', value: 'kept' },
      ],
    });
  });

  it('waits when the named base is missing and rebuilds from copies without mutating sources', () => {
    const sourcePipe = createPipe({ id: 'status', value: 'Original' });
    const saved = createFilter({ name: 'Saved', pipes: [sourcePipe] });

    const template = {
      id: 'extra',
      type: 'edit',
      name: 'Extra',
      cleanable: false,
      removable: true,
      disabled: false,
      openOnAdd: true,
    } as FilterBarPipeTemplate;

    const payload = {
      name: 'Saved',
      changed: true,
      pipes: [
        { id: 'status', value: 'kept' },
        { id: 'extra', value: 'added' },
        { id: 'missing', value: 'gone' },
      ],
    };

    expect(
      rebuildPersistedFilter(payload, null, [], [template])
    ).toBeUndefined();

    expect(rebuildPersistedFilter(payload, null, [saved], [template])).toEqual({
      ...saved,
      changed: true,
      pipes: [
        { ...sourcePipe, value: 'kept' },
        expect.objectContaining({
          id: 'extra',
          value: 'added',
          openOnAdd: false,
        }),
      ],
    });

    expect(sourcePipe.value).toBe('Original');
    expect(saved.pipes).toHaveLength(1);

    const rebuilt = rebuildPersistedFilter(payload, null, undefined, [
      template,
    ]);

    expect(rebuilt).toBeUndefined();
  });

  it('waits when no stored pipe can be rebuilt yet, even with a base filter', () => {
    const saved = createFilter({ name: 'Saved', pipes: [] });

    const payload = {
      name: 'Saved',
      changed: false,
      pipes: [{ id: 'extra', value: 'added' }],
    };

    const template = {
      id: 'extra',
      type: 'edit',
      name: 'Extra',
      cleanable: false,
      removable: true,
      disabled: false,
    } as FilterBarPipeTemplate;

    expect(rebuildPersistedFilter(payload, null, [saved], [])).toBeUndefined();

    expect(rebuildPersistedFilter(payload, null, [saved], [template])).toEqual({
      ...saved,
      pipes: [expect.objectContaining({ id: 'extra', value: 'added' })],
    });
  });
});

describe('FilterBar state persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('reads once before writing in Strict Mode and emits onFilterChange once on restore', () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    const saved = createFilter({
      name: 'Saved',
      pipes: [createPipe({ id: 'status', value: 'Original' })],
    });

    const stored = JSON.stringify({
      name: 'Saved',
      changed: true,
      pipes: [{ id: 'status', value: 'kept' }],
    });

    window.localStorage.setItem(storageKey('strict'), stored);
    setItemSpy.mockClear();

    const onFilterChange = vi.fn();

    renderBar(
      <StrictMode>
        <FilterBar
          stateSavingKey="strict"
          defaultFilter={createFilter({ name: 'Default' })}
          filters={{ items: [saved] }}
          pipeRegistry={registry}
          onFilterChange={onFilterChange}
        />
      </StrictMode>
    );

    expect(screen.getByTestId('value-status')).toHaveTextContent('"kept"');
    expect(onFilterChange).toHaveBeenCalledTimes(1);

    expect(onFilterChange.mock.calls[0]?.[0]).toMatchObject({
      name: 'Saved',
      changed: true,
      pipes: [expect.objectContaining({ id: 'status', value: 'kept' })],
    });

    expect(setItemSpy).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(storageKey('strict'))).toBe(stored);
    expect(saved.pipes[0]?.value).toBe('Original');
  });

  it('does not overwrite storage with the pre-restore filter before a controlled parent adopts it', () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    const saved = createFilter({
      name: 'Saved',
      pipes: [createPipe({ id: 'status', value: 'Original' })],
    });

    const stored = JSON.stringify({
      name: 'Saved',
      changed: false,
      pipes: [{ id: 'status', value: 'kept' }],
    });

    window.localStorage.setItem(storageKey('deferred'), stored);
    setItemSpy.mockClear();

    const onFilterChange = vi.fn();
    const initial = createFilter({ name: 'Default' });

    const view = renderBar(
      <FilterBar
        filter={initial}
        stateSavingKey="deferred"
        filters={{ items: [saved] }}
        pipeRegistry={registry}
        onFilterChange={onFilterChange}
      />
    );

    expect(onFilterChange).toHaveBeenCalledTimes(1);
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(storageKey('deferred'))).toBe(stored);

    // A competing app-driven replacement still supersedes the unadopted restore.
    const adopted = onFilterChange.mock.calls[0]?.[0] as FilterBarFilter;

    view.rerender(
      <Provider locale="en-US">
        <FilterBar
          filter={adopted}
          stateSavingKey="deferred"
          filters={{ items: [saved] }}
          pipeRegistry={registry}
          onFilterChange={onFilterChange}
        />
      </Provider>
    );

    expect(onFilterChange).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('value-status')).toHaveTextContent('"kept"');
  });

  it('a clear issued during a deferred restore survives a later dependency change', () => {
    const key = 'restore-clear';

    // A named payload that can only resolve once the saved list arrives, so
    // the restore defers past the initial mount.
    window.localStorage.setItem(
      storageKey(key),
      JSON.stringify({
        name: 'Restored',
        changed: false,
        pipes: [{ id: 'status', value: 'restored-value' }],
      })
    );

    const ownFilter = createFilter({ name: 'Mine' });

    const restoredItem = createFilter({
      name: 'Restored',
      pipes: [createPipe({ id: 'status', value: 'original-value' })],
    });

    const ref = createRef<FilterBarRef>();
    let restored: FilterBarFilter | null = null;

    const Harness = ({
      items,
      active,
    }: {
      items: readonly FilterBarFilter[];
      active: FilterBarFilter;
    }) => (
      <FilterBar
        ref={ref}
        filter={active}
        pipeRegistry={registry}
        filters={items ? { items } : undefined}
        stateSavingKey={key}
        onFilterChange={(next) => {
          // The application clears the stored entry as soon as a restore
          // lands.
          if (next?.name === 'Restored') {
            restored = next;
            ref.current?.clearSavedState();
          }
        }}
      />
    );

    const view = renderBar(
      <Harness
        items={undefined as unknown as readonly FilterBarFilter[]}
        active={ownFilter}
      />
    );

    // The list arrives: the deferred restore rebuilds, and the clear inside
    // onFilterChange removes the entry again.
    view.rerender(
      <Provider locale="en-US">
        <Harness items={[restoredItem]} active={ownFilter} />
      </Provider>
    );

    expect(window.localStorage.getItem(storageKey(key))).toBeNull();
    expect(ref.current?.hasSavedState).toBe(false);

    // A later dependency change must not persist the still-active filter
    // back and resurrect the cleared entry.
    view.rerender(
      <Provider locale="en-US">
        <Harness
          items={[restoredItem, createFilter({ name: 'Other' })]}
          active={ownFilter}
        />
      </Provider>
    );

    expect(window.localStorage.getItem(storageKey(key))).toBeNull();
    expect(ref.current?.hasSavedState).toBe(false);

    // Nor may the parent adopt the restored filter afterwards: the clear
    // still stands.
    view.rerender(
      <Provider locale="en-US">
        <Harness
          items={[restoredItem, createFilter({ name: 'Other' })]}
          active={restored as unknown as FilterBarFilter}
        />
      </Provider>
    );

    expect(window.localStorage.getItem(storageKey(key))).toBeNull();
    expect(ref.current?.hasSavedState).toBe(false);
  });

  it('a clear in one bar cancels the deferred restore of a sibling bar on the same key', () => {
    const key = 'shared-clear';

    window.localStorage.setItem(
      storageKey(key),
      JSON.stringify({
        name: 'Restored',
        changed: false,
        pipes: [{ id: 'status', value: 'restored-value' }],
      })
    );

    const ownFilter = createFilter({ name: 'Mine' });

    const restoredItem = createFilter({
      name: 'Restored',
      pipes: [createPipe({ id: 'status', value: 'original-value' })],
    });

    const refA = createRef<FilterBarRef>();
    const refB = createRef<FilterBarRef>();
    const bChanges: (FilterBarFilter | null)[] = [];

    const DeferredBar = ({ items }: { items: readonly FilterBarFilter[] }) => {
      // The controlled parent keeps its own filter and never adopts the
      // restored one; without the saved list the restore stays deferred.
      const [filter] = useState(ownFilter);

      return (
        <FilterBar
          ref={refB}
          filter={filter}
          pipeRegistry={registry}
          filters={items ? { items } : undefined}
          stateSavingKey={key}
          onFilterChange={(next) => bChanges.push(next)}
        />
      );
    };

    const view = renderBar(
      <>
        <FilterBar
          ref={refA}
          defaultFilter={null}
          pipeRegistry={registry}
          filters={{ items: [restoredItem] }}
          stateSavingKey={key}
        />
        <DeferredBar
          items={undefined as unknown as readonly FilterBarFilter[]}
        />
      </>
    );

    // Both bars have read the payload; bar B waits for its saved list.
    act(() => {
      refA.current?.clearSavedState();
    });

    expect(window.localStorage.getItem(storageKey(key))).toBeNull();

    // The saved list arrives after the clear: the deleted values must not
    // reappear through bar B's deferred restore.
    view.rerender(
      <Provider locale="en-US">
        <>
          <FilterBar
            ref={refA}
            defaultFilter={null}
            pipeRegistry={registry}
            filters={{ items: [restoredItem] }}
            stateSavingKey={key}
          />
          <DeferredBar items={[restoredItem]} />
        </>
      </Provider>
    );

    expect(bChanges).toEqual([]);
    expect(refB.current?.hasSavedState).toBe(false);
    expect(window.localStorage.getItem(storageKey(key))).toBeNull();
  });

  it('a same-document clear through a sibling bar is not undone by adopting the restored filter', () => {
    const key = 'sibling-clear';

    window.localStorage.setItem(
      storageKey(key),
      JSON.stringify({
        name: 'Restored',
        changed: false,
        pipes: [{ id: 'status', value: 'restored-value' }],
      })
    );

    const ownFilter = createFilter({ name: 'Mine' });

    const restoredItem = createFilter({
      name: 'Restored',
      pipes: [createPipe({ id: 'status', value: 'original-value' })],
    });

    const siblingRef = createRef<FilterBarRef>();
    const restoringRef = createRef<FilterBarRef>();
    let restored: FilterBarFilter | null = null;

    const Harness = ({
      items,
      active,
    }: {
      items: readonly FilterBarFilter[];
      active: FilterBarFilter;
    }) => (
      <>
        <FilterBar
          ref={siblingRef}
          defaultFilter={null}
          pipeRegistry={registry}
          filters={{ items: [restoredItem] }}
          stateSavingKey={key}
        />
        <FilterBar
          ref={restoringRef}
          filter={active}
          pipeRegistry={registry}
          filters={items ? { items } : undefined}
          stateSavingKey={key}
          onFilterChange={(next) => {
            // The application clears through an already-mounted sibling bar
            // as soon as a restore lands.
            if (next?.name === 'Restored') {
              restored = next;
              siblingRef.current?.clearSavedState();
            }
          }}
        />
      </>
    );

    const view = renderBar(
      <Harness
        items={undefined as unknown as readonly FilterBarFilter[]}
        active={ownFilter}
      />
    );

    // The list arrives: the deferred restore rebuilds, and the clear through
    // the sibling removes the entry again.
    view.rerender(
      <Provider locale="en-US">
        <Harness items={[restoredItem]} active={ownFilter} />
      </Provider>
    );

    expect(window.localStorage.getItem(storageKey(key))).toBeNull();
    expect(restoringRef.current?.hasSavedState).toBe(false);

    // Adopting the restored filter afterwards must not recreate the cleared
    // entry: the clear interrupted this bar's in-flight restore.
    view.rerender(
      <Provider locale="en-US">
        <Harness
          items={[restoredItem]}
          active={restored as unknown as FilterBarFilter}
        />
      </Provider>
    );

    expect(window.localStorage.getItem(storageKey(key))).toBeNull();
    expect(restoringRef.current?.hasSavedState).toBe(false);
  });

  it('a delayed cross-tab clear of an older entry keeps a newer pending restore', () => {
    const key = 'stale-removal';

    const olderPayload = JSON.stringify({
      name: 'Older',
      changed: false,
      pipes: [{ id: 'status', value: 'older-value' }],
    });

    const newerPayload = JSON.stringify({
      name: 'Newer',
      changed: false,
      pipes: [{ id: 'status', value: 'newer-value' }],
    });

    // Another tab replaced the entry: the old one was removed, the new one is
    // on disk now.
    window.localStorage.setItem(storageKey(key), newerPayload);

    const ownFilter = createFilter({ name: 'Mine' });

    const newerItem = createFilter({
      name: 'Newer',
      pipes: [createPipe({ id: 'status', value: 'newer-value' })],
    });

    const changes: (FilterBarFilter | null)[] = [];

    const Harness = ({ items }: { items: readonly FilterBarFilter[] }) => (
      <FilterBar
        filter={ownFilter}
        pipeRegistry={registry}
        filters={items ? { items } : undefined}
        stateSavingKey={key}
        onFilterChange={(next) => changes.push(next)}
      />
    );

    const view = renderBar(
      <Harness items={undefined as unknown as readonly FilterBarFilter[]} />
    );

    // The delayed removal of the older entry arrives after this bar has read
    // the newer value into its pending restore.
    act(() => {
      window.dispatchEvent(
        Object.assign(new Event('storage'), {
          key: storageKey(key),
          oldValue: olderPayload,
          newValue: null,
        })
      );
    });

    // The saved list arrives: the pending restore of the newer entry
    // proceeds and is not cancelled by the stale removal event.
    view.rerender(
      <Provider locale="en-US">
        <Harness items={[newerItem]} />
      </Provider>
    );

    expect(changes).toHaveLength(1);
    expect(changes[0]?.name).toBe('Newer');
  });

  it('a cross-tab removal of a replacing payload cancels the pending restore when storage is empty', () => {
    const key = 'replaced-then-cleared';

    const pendingPayload = JSON.stringify({
      name: 'First',
      changed: false,
      pipes: [{ id: 'status', value: 'first-value' }],
    });

    const replacingPayload = JSON.stringify({
      name: 'Second',
      changed: false,
      pipes: [{ id: 'status', value: 'second-value' }],
    });

    window.localStorage.setItem(storageKey(key), pendingPayload);

    const ownFilter = createFilter({ name: 'Mine' });

    const firstItem = createFilter({
      name: 'First',
      pipes: [createPipe({ id: 'status', value: 'original-value' })],
    });

    const barRef = createRef<FilterBarRef>();
    const changes: (FilterBarFilter | null)[] = [];

    const Harness = ({ items }: { items: readonly FilterBarFilter[] }) => (
      <FilterBar
        ref={barRef}
        filter={ownFilter}
        pipeRegistry={registry}
        filters={items ? { items } : undefined}
        stateSavingKey={key}
        onFilterChange={(next) => changes.push(next)}
      />
    );

    const view = renderBar(
      <Harness items={undefined as unknown as readonly FilterBarFilter[]} />
    );

    // Another tab overwrites the entry with B and then clears it, leaving storage empty.
    window.localStorage.removeItem(storageKey(key));

    act(() => {
      window.dispatchEvent(
        Object.assign(new Event('storage'), {
          key: storageKey(key),
          oldValue: replacingPayload,
          newValue: null,
        })
      );
    });

    // When the saved list arrives, the cleared pending restore must not emit.
    view.rerender(
      <Provider locale="en-US">
        <Harness items={[firstItem]} />
      </Provider>
    );

    expect(changes).toEqual([]);
    expect(barRef.current?.hasSavedState).toBe(false);
    expect(window.localStorage.getItem(storageKey(key))).toBeNull();
  });

  it('Persistence story shows the indicator after the initial write on a fresh mount', async () => {
    const PersistenceRender =
      Persistence.render as unknown as () => ReactElement;

    renderBar(<PersistenceRender />);

    // The initial write never calls onFilterChange; the story defers its
    // read of the imperative flag until the persistence effects settle.
    await waitFor(() => {
      expect(
        screen.getByText('Saved in localStorage: true')
      ).toBeInTheDocument();
    });
  });

  it('persists edits in stored pipe order without an open flag', async () => {
    const user = userEvent.setup();

    const template = {
      id: 0,
      type: 'edit',
      name: 'Numeric',
      cleanable: false,
      removable: false,
      disabled: false,
      openOnAdd: true,
    } as FilterBarPipeTemplate;

    const saved = createFilter({
      name: 'Ordered',
      pipes: [
        createPipe({ id: '0', value: 'Original string' }),
        createPipe({ id: 0, value: null }),
      ],
    });

    window.localStorage.setItem(
      storageKey('order'),
      JSON.stringify({
        name: 'Ordered',
        changed: true,
        pipes: [
          { id: '0', value: 'string' },
          { id: 0, value: 0 },
        ],
      })
    );

    renderBar(
      <FilterBar
        stateSavingKey="order"
        filters={{ items: [saved] }}
        pipeTemplates={[template]}
        pipeRegistry={registry}
      />
    );

    expect(screen.getByTestId('value-n:0')).toHaveTextContent('0');
    expect(screen.getByTestId('edit-n:0')).toHaveTextContent('0');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'Edit pipe' })[0]!);

    expect(readStored('order')).toEqual({
      name: 'Ordered',
      changed: true,
      pipes: [
        { id: '0', value: 'Edited' },
        { id: 0, value: 0 },
      ],
    });
  });

  it('never applies an invalid payload and still writes subsequent edits', async () => {
    const user = userEvent.setup();
    const onFilterChange = vi.fn();

    window.localStorage.setItem(storageKey('broken'), '{"name":"Saved"}');

    renderBar(
      <FilterBar
        stateSavingKey="broken"
        defaultFilter={createFilter({ name: 'Default' })}
        filters={{ items: [createFilter({ name: 'Saved' })] }}
        pipeRegistry={registry}
        onFilterChange={onFilterChange}
      />
    );

    expect(onFilterChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('value-Status')).toHaveTextContent('null');

    await user.click(screen.getByRole('button', { name: 'Edit pipe' }));

    expect(readStored('broken')).toEqual({
      name: 'Default',
      changed: true,
      pipes: [{ id: 'Status', value: 'Edited' }],
    });
  });

  it('initially disabled bar never opts in when enabled later', async () => {
    const user = userEvent.setup();
    const onFilterChange = vi.fn();

    const original = JSON.stringify({
      name: 'Saved',
      changed: false,
      pipes: [{ id: 'status', value: 'kept' }],
    });

    window.localStorage.setItem(storageKey('off'), original);

    const view = renderBar(
      <ControlledBar
        initial={createFilter({ name: 'Default' })}
        filters={{ items: [createFilter({ name: 'Saved' })] }}
        stateSavingKey="off"
        disableStateSaving
        onFilterChange={onFilterChange}
      />
    );

    view.rerender(
      <Provider locale="en-US">
        <ControlledBar
          initial={createFilter({ name: 'Default' })}
          filters={{ items: [createFilter({ name: 'Saved' })] }}
          stateSavingKey="off"
          disableStateSaving={false}
          onFilterChange={onFilterChange}
        />
      </Provider>
    );

    await user.click(screen.getByRole('button', { name: 'Edit pipe' }));

    expect(onFilterChange).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem(storageKey('off'))).toBe(original);
  });

  it('initially detached bar never opts in after being attached', async () => {
    const user = userEvent.setup();
    const onFilterChange = vi.fn();
    const detached = document.createElement('div');

    const original = JSON.stringify({
      name: 'Saved',
      changed: false,
      pipes: [{ id: 'status', value: 'kept' }],
    });

    window.localStorage.setItem(storageKey('detached'), original);

    const view = render(
      <Provider locale="en-US">
        <ControlledBar
          initial={createFilter({ name: 'Default' })}
          filters={{ items: [createFilter({ name: 'Saved' })] }}
          stateSavingKey="detached"
          onFilterChange={onFilterChange}
        />
      </Provider>,
      { container: detached }
    );

    document.body.appendChild(detached);

    await user.click(screen.getByRole('button', { name: 'Edit pipe' }));

    expect(onFilterChange).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem(storageKey('detached'))).toBe(original);

    view.unmount();
    detached.remove();
  });

  it('key change restores only the new entry without overwriting unrelated keys', async () => {
    const user = userEvent.setup();

    const savedA = createFilter({
      name: 'Alpha',
      pipes: [createPipe({ id: 'status', value: 'A0' })],
    });

    const savedB = createFilter({
      name: 'Beta',
      pipes: [createPipe({ id: 'status', value: 'B0' })],
    });

    window.localStorage.setItem(
      storageKey('first'),
      JSON.stringify({
        name: 'Alpha',
        changed: false,
        pipes: [{ id: 'status', value: 'A1' }],
      })
    );

    window.localStorage.setItem(
      storageKey('second'),
      JSON.stringify({
        name: 'Beta',
        changed: true,
        pipes: [{ id: 'status', value: 'B1' }],
      })
    );

    window.localStorage.setItem(storageKey('other'), 'unrelated');
    window.localStorage.setItem('kbq.state.other', 'angular');

    const view = renderBar(
      <ControlledBar
        initial={createFilter({ name: 'Initial' })}
        filters={{ items: [savedA, savedB] }}
        stateSavingKey="first"
      />
    );

    expect(screen.getByTestId('value-status')).toHaveTextContent('"A1"');

    view.rerender(
      <Provider locale="en-US">
        <ControlledBar
          initial={createFilter({ name: 'Initial' })}
          filters={{ items: [savedA, savedB] }}
          stateSavingKey="second"
        />
      </Provider>
    );

    expect(screen.getByTestId('value-status')).toHaveTextContent('"B1"');

    await user.click(screen.getByRole('button', { name: 'Edit pipe' }));

    expect(readStored('second')).toMatchObject({ name: 'Beta' });

    expect(readStored('second')).toEqual({
      name: 'Beta',
      changed: true,
      pipes: [{ id: 'status', value: 'Edited' }],
    });

    expect(readStored('first')).toEqual({
      name: 'Alpha',
      changed: false,
      pipes: [{ id: 'status', value: 'A1' }],
    });

    expect(window.localStorage.getItem(storageKey('other'))).toBe('unrelated');
    expect(window.localStorage.getItem('kbq.state.other')).toBe('angular');
  });

  it('suppresses writes while restore inputs are pending and restores once when late list and templates arrive', () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    const basePipe = createPipe({ id: 'status', value: 'Original' });

    const lateFilter = createFilter({
      name: 'Late',
      pipes: [basePipe],
    });

    const lateTemplate = {
      id: 'extra',
      type: 'edit',
      name: 'Extra',
      cleanable: false,
      removable: true,
      disabled: false,
    } as FilterBarPipeTemplate;

    const onFilterChange = vi.fn();

    window.localStorage.setItem(
      storageKey('late'),
      JSON.stringify({
        name: 'Late',
        changed: true,
        pipes: [
          { id: 'status', value: 'kept' },
          { id: 'extra', value: 'added' },
        ],
      })
    );

    setItemSpy.mockClear();

    const view = renderBar(
      <FilterBar
        stateSavingKey="late"
        defaultFilter={createFilter({ name: 'Default' })}
        filters={{ items: [] }}
        pipeTemplates={[]}
        pipeRegistry={registry}
        onFilterChange={onFilterChange}
      />
    );

    expect(onFilterChange).not.toHaveBeenCalled();
    expect(setItemSpy).not.toHaveBeenCalled();

    expect(readStored('late')).toEqual({
      name: 'Late',
      changed: true,
      pipes: [
        { id: 'status', value: 'kept' },
        { id: 'extra', value: 'added' },
      ],
    });

    view.rerender(
      <Provider locale="en-US">
        <FilterBar
          stateSavingKey="late"
          defaultFilter={createFilter({ name: 'Default' })}
          filters={{ items: [lateFilter] }}
          pipeTemplates={[lateTemplate]}
          pipeRegistry={registry}
          onFilterChange={onFilterChange}
        />
      </Provider>
    );

    expect(onFilterChange).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('value-status')).toHaveTextContent('"kept"');
    expect(screen.getByTestId('value-extra')).toHaveTextContent('"added"');

    view.rerender(
      <Provider locale="en-US">
        <FilterBar
          stateSavingKey="late"
          defaultFilter={createFilter({ name: 'Default' })}
          filters={{ items: [lateFilter] }}
          pipeTemplates={[{ ...lateTemplate }]}
          pipeRegistry={registry}
          onFilterChange={onFilterChange}
        />
      </Provider>
    );

    expect(onFilterChange).toHaveBeenCalledTimes(1);
    expect(basePipe.value).toBe('Original');
  });

  it('drops a still-missing pipe once another pipe can rebuild, and does not resurrect it later', () => {
    const saved = createFilter({
      name: 'Partial',
      pipes: [createPipe({ id: 'status', value: 'Original' })],
    });

    const onFilterChange = vi.fn();

    window.localStorage.setItem(
      storageKey('partial'),
      JSON.stringify({
        name: 'Partial',
        changed: false,
        pipes: [
          { id: 'status', value: 'kept' },
          { id: 'gone', value: 'dropped' },
        ],
      })
    );

    const view = renderBar(
      <FilterBar
        stateSavingKey="partial"
        filters={{ items: [] }}
        pipeTemplates={[]}
        pipeRegistry={registry}
        onFilterChange={onFilterChange}
      />
    );

    view.rerender(
      <Provider locale="en-US">
        <FilterBar
          stateSavingKey="partial"
          filters={{ items: [saved] }}
          pipeTemplates={[]}
          pipeRegistry={registry}
          onFilterChange={onFilterChange}
        />
      </Provider>
    );

    expect(onFilterChange).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('value-status')).toHaveTextContent('"kept"');
    expect(screen.queryByTestId('edit-gone')).not.toBeInTheDocument();

    view.rerender(
      <Provider locale="en-US">
        <FilterBar
          stateSavingKey="partial"
          filters={{ items: [saved] }}
          pipeTemplates={[
            {
              id: 'gone',
              type: 'edit',
              name: 'Gone',
              cleanable: false,
              removable: true,
              disabled: false,
            },
          ]}
          pipeRegistry={registry}
          onFilterChange={onFilterChange}
        />
      </Provider>
    );

    expect(onFilterChange).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('edit-gone')).not.toBeInTheDocument();
  });

  it('user update cancels a stale pending restore and persists the user choice', async () => {
    const user = userEvent.setup();

    const saved = createFilter({
      name: 'Late',
      pipes: [createPipe({ id: 'status', value: 'Original' })],
    });

    const onFilterChange = vi.fn();

    window.localStorage.setItem(
      storageKey('stale'),
      JSON.stringify({
        name: 'Late',
        changed: false,
        pipes: [{ id: 'status', value: 'stale' }],
      })
    );

    const view = renderBar(
      <FilterBar
        stateSavingKey="stale"
        defaultFilter={createFilter({ name: 'Default' })}
        filters={{ items: [] }}
        pipeRegistry={registry}
        onFilterChange={onFilterChange}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Edit pipe' }));

    expect(onFilterChange).toHaveBeenCalledTimes(1);

    view.rerender(
      <Provider locale="en-US">
        <FilterBar
          stateSavingKey="stale"
          defaultFilter={createFilter({ name: 'Default' })}
          filters={{ items: [saved] }}
          pipeRegistry={registry}
          onFilterChange={onFilterChange}
        />
      </Provider>
    );

    expect(onFilterChange).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('value-Status')).toHaveTextContent('"Edited"');
    expect(readStored('stale')).toMatchObject({ name: 'Default' });
  });

  it('clearSavedState resets hasSavedState and resumes writes on next edit', async () => {
    const user = userEvent.setup();
    const ref = createRef<FilterBarRef>();
    const onFilterChange = vi.fn();

    renderBar(
      <ControlledBar
        filterBarRef={ref}
        initial={createFilter({ name: 'First' })}
        stateSavingKey="clear"
        onFilterChange={onFilterChange}
      />
    );

    expect(ref.current?.hasSavedState).toBe(true);
    const stableHandle = ref.current;

    act(() => ref.current?.clearSavedState());

    expect(ref.current).toBe(stableHandle);
    expect(ref.current?.clearSavedState).toBe(stableHandle?.clearSavedState);
    expect(window.localStorage.getItem(storageKey('clear'))).toBeNull();
    expect(ref.current?.hasSavedState).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Edit pipe' }));

    expect(ref.current?.hasSavedState).toBe(true);
    expect(readStored('clear')).toMatchObject({ name: 'First', changed: true });
  });

  it('clearSavedState cancels a pending restore for the active key', () => {
    const ref = createRef<FilterBarRef>();

    const saved = createFilter({
      name: 'Pending',
      pipes: [createPipe({ id: 'status', value: 'Original' })],
    });

    const onFilterChange = vi.fn();

    window.localStorage.setItem(
      storageKey('clear-pending'),
      JSON.stringify({
        name: 'Pending',
        changed: false,
        pipes: [{ id: 'status', value: 'kept' }],
      })
    );

    const view = renderBar(
      <ControlledBar
        filterBarRef={ref}
        initial={createFilter({ name: 'First' })}
        filters={{ items: [] }}
        stateSavingKey="clear-pending"
        onFilterChange={onFilterChange}
      />
    );

    expect(ref.current?.hasSavedState).toBe(true);

    act(() => ref.current?.clearSavedState());

    view.rerender(
      <Provider locale="en-US">
        <ControlledBar
          filterBarRef={ref}
          initial={createFilter({ name: 'First' })}
          filters={{ items: [saved] }}
          stateSavingKey="clear-pending"
          onFilterChange={onFilterChange}
        />
      </Provider>
    );

    expect(onFilterChange).not.toHaveBeenCalled();
    expect(ref.current?.hasSavedState).toBe(false);
    expect(window.localStorage.getItem(storageKey('clear-pending'))).toBeNull();
  });

  it('restores a named payload without a picker only over a matching current filter', () => {
    window.localStorage.setItem(
      storageKey('no-picker'),
      JSON.stringify({
        name: 'Owned',
        changed: true,
        pipes: [{ id: 'status', value: 'kept' }],
      })
    );

    const view = renderBar(
      <FilterBar
        stateSavingKey="no-picker"
        defaultFilter={createFilter({
          name: 'Owned',
          saved: false,
          pipes: [createPipe({ id: 'status' })],
        })}
        pipeRegistry={registry}
      />
    );

    expect(screen.getByTestId('value-status')).toHaveTextContent('"kept"');
    view.unmount();

    window.localStorage.setItem(
      storageKey('no-picker-mismatch'),
      JSON.stringify({
        name: 'Owned',
        changed: true,
        pipes: [{ id: 'status', value: 'kept' }],
      })
    );

    renderBar(
      <FilterBar
        stateSavingKey="no-picker-mismatch"
        defaultFilter={createFilter({
          name: 'Different',
          pipes: [createPipe({ id: 'status' })],
        })}
        pipeRegistry={registry}
      />
    );

    expect(screen.getByTestId('value-status')).toHaveTextContent('null');
  });

  it('strips the one-shot openOnAdd marker from restored saved pipes without mutating the source', () => {
    const notesPipe: FilterBarPipe = {
      id: 'notes',
      type: 'text',
      name: 'Notes',
      value: null,
      cleanable: true,
      removable: true,
      disabled: false,
      openOnAdd: true,
    };

    const saved = createFilter({
      name: 'Saved notes',
      pipes: [notesPipe],
    });

    window.localStorage.setItem(
      storageKey('strip-open-on-add'),
      JSON.stringify({
        name: 'Saved notes',
        changed: false,
        pipes: [{ id: 'notes', value: 'Draft note' }],
      })
    );

    renderBar(
      <ControlledBar
        initial={createFilter({ name: '', saved: false, pipes: [] })}
        filters={{ items: [saved] }}
        stateSavingKey="strip-open-on-add"
      />
    );

    expect(screen.getAllByText('Draft note').length).toBeGreaterThan(0);
    expect(screen.queryByRole('textbox', { name: 'Notes' })).toBeNull();
    expect(notesPipe.openOnAdd).toBe(true);
  });

  it('restores unnamed state around the current filter or an empty unnamed filter', () => {
    window.localStorage.setItem(
      storageKey('unnamed'),
      JSON.stringify({
        name: '',
        changed: true,
        pipes: [{ id: 'status', value: 'typed' }],
      })
    );

    const view = renderBar(
      <FilterBar
        stateSavingKey="unnamed"
        defaultFilter={null}
        pipeTemplates={[
          {
            id: 'status',
            type: 'edit',
            name: 'Status',
            cleanable: false,
            removable: true,
            disabled: false,
          },
        ]}
        pipeRegistry={registry}
      />
    );

    expect(screen.getByTestId('value-status')).toHaveTextContent('"typed"');

    view.unmount();

    window.localStorage.setItem(
      storageKey('unnamed-current'),
      JSON.stringify({
        name: '',
        changed: true,
        pipes: [{ id: 'status', value: 'typed' }],
      })
    );

    renderBar(
      <FilterBar
        stateSavingKey="unnamed-current"
        defaultFilter={createFilter({
          name: 'Current',
          pipes: [createPipe({ id: 'status' })],
        })}
        pipeRegistry={registry}
      />
    );

    expect(screen.getByTestId('value-status')).toHaveTextContent('"typed"');
  });

  it('removes the stored entry when the filter becomes null', async () => {
    const user = userEvent.setup();

    const Harness = () => {
      const [filter, setFilter] = useState<FilterBarFilter | null>(
        createFilter({ name: 'Removable' })
      );

      return (
        <>
          <FilterBar
            filter={filter}
            pipeRegistry={registry}
            stateSavingKey="null"
            onFilterChange={setFilter}
          />
          <Button onPress={() => setFilter(null)}>Clear selection</Button>
        </>
      );
    };

    renderBar(<Harness />);

    expect(readStored('null')).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Clear selection' }));

    expect(window.localStorage.getItem(storageKey('null'))).toBeNull();
  });

  it('keeps independent bars separate and survives inaccessible localStorage', async () => {
    const user = userEvent.setup();

    renderBar(
      <>
        <FilterBar
          stateSavingKey="left"
          defaultFilter={createFilter({ name: 'Left' })}
          pipeRegistry={registry}
        />
        <FilterBar
          stateSavingKey="right"
          defaultFilter={createFilter({ name: 'Right' })}
          pipeRegistry={registry}
        />
      </>
    );

    await user.click(screen.getAllByRole('button', { name: 'Edit pipe' })[0]!);

    expect(readStored('left')).toMatchObject({ name: 'Left', changed: true });

    expect(readStored('right')).toMatchObject({
      name: 'Right',
      changed: false,
    });

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });

    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });

    renderBar(
      <FilterBar
        stateSavingKey="blocked"
        defaultFilter={createFilter({ name: 'Blocked' })}
        pipeRegistry={registry}
      />
    );

    const blockedBar = screen
      .getAllByTestId('edit-Status')
      .at(-1)!
      .closest('[data-slot="filter-bar"]') as HTMLElement;

    await user.click(
      within(blockedBar).getByRole('button', { name: 'Edit pipe' })
    );

    expect(within(blockedBar).getByTestId('value-Status')).toHaveTextContent(
      '"Edited"'
    );

    vi.restoreAllMocks();
    expect(readStored('blocked')).toBeNull();
  });

  it('derives unkeyed identities from author id or same-tag sibling index', async () => {
    const user = userEvent.setup();

    renderBar(
      <>
        <FilterBar
          id="pinned-bar"
          defaultFilter={createFilter({ name: 'Pinned' })}
          pipeRegistry={registry}
        />
        <FilterBar
          defaultFilter={createFilter({ name: 'First auto' })}
          pipeRegistry={registry}
        />
        <FilterBar
          defaultFilter={createFilter({ name: 'Second auto' })}
          pipeRegistry={registry}
        />
      </>
    );

    await user.click(screen.getAllByRole('button', { name: 'Edit pipe' })[2]!);

    const keys = Object.keys(window.localStorage);

    expect(keys).toHaveLength(3);
    expect(keys.some((key) => key.endsWith(':1'))).toBe(true);
    expect(keys.some((key) => key.includes('#pinned-bar'))).toBe(true);
  });

  it('server rendering performs no storage access', () => {
    const storageGetter = vi.fn(() => {
      throw new Error('storage must not be touched on the server');
    });

    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get: storageGetter,
    });

    const html = renderToString(
      <Provider locale="en-US">
        <FilterBar
          defaultFilter={createFilter({ name: 'Server' })}
          pipeRegistry={registry}
        />
      </Provider>
    );

    expect(html).toContain('data-slot="filter-bar"');
    expect(html).toContain('data-testid="value-Status"');
    expect(storageGetter).not.toHaveBeenCalled();
  });
});
