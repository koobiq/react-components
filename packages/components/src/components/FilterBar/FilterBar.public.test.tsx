import { createRef, useRef, useState } from 'react';

import {
  Button,
  defaultFilterBarPipes,
  FilterBar,
  buildFilterBarTree,
  filterBarBuiltInPipeTypes,
  isFilterBarBuiltInPipe,
  Provider,
} from '@koobiq/react-components';
import type {
  FilterBarBuiltInPipe,
  FilterBarBuiltInPipeTemplate,
  FilterBarCustomPipe,
  FilterBarCustomPipeTemplate,
  FilterBarDerivedState,
  FilterBarFilter,
  FilterBarPipe,
  FilterBarPipeRegistry,
  FilterBarPipeRendererProps,
  FilterBarProps,
  FilterBarRef,
  FilterBarSelectOption,
  FilterBarTreeNode,
} from '@koobiq/react-components';
import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from 'vitest';

// eslint-disable-next-line @typescript-eslint/consistent-type-imports
type PublicExports = keyof typeof import('@koobiq/react-components');

const BUILT_IN_TYPES = [
  'readonly',
  'text',
  'input',
  'select',
  'multiselect',
  'tree-select',
  'multi-tree-select',
  'date',
  'datetime',
] as const;

const STATUS_OPTIONS: FilterBarSelectOption<string>[] = [
  { id: 'active', name: 'Active', value: 'active' },
  { id: 'blocked', name: 'Blocked', value: 'blocked' },
];

const CATEGORY_TREE: FilterBarTreeNode<string>[] = [
  {
    name: 'Endpoints',
    value: 'endpoints',
    children: [
      { name: 'Workstations', value: 'ws', children: null },
      { name: 'Servers', value: 'srv', children: null },
    ],
  },
];

const SELECT_TEMPLATE: FilterBarBuiltInPipeTemplate<'select'> = {
  id: 'status',
  name: 'Status',
  type: 'select',
  values: STATUS_OPTIONS,
  cleanable: true,
  removable: true,
  disabled: false,
  renderOption: (option, query) => {
    expectTypeOf(option).toEqualTypeOf<
      FilterBarSelectOption | FilterBarTreeNode
    >();

    expectTypeOf(query).toEqualTypeOf<string | null | undefined>();

    return (
      <span>
        {option.name}
        {query ? ` (${query})` : ''}
      </span>
    );
  },
  getOptionText: (option) => option.name,
};

const TREE_TEMPLATE: FilterBarBuiltInPipeTemplate<'multi-tree-select'> = {
  id: 'category',
  name: 'Category',
  type: 'multi-tree-select',
  values: CATEGORY_TREE,
  cleanable: true,
  removable: true,
  disabled: false,
  selectionCount: 'leaves',
  renderOption: (node, query) => {
    expectTypeOf(node).toEqualTypeOf<
      FilterBarSelectOption | FilterBarTreeNode
    >();

    expectTypeOf(query).toEqualTypeOf<string | null | undefined>();

    return (
      <span>
        {node.name}
        {query === null ? ' (null query)' : ''}
      </span>
    );
  },
};

const COLOR_TEMPLATE: FilterBarCustomPipeTemplate<'color'> = {
  id: 'color',
  name: 'Color',
  type: 'color',
  cleanable: true,
  removable: true,
  disabled: false,
};

const SELECT_PIPE: FilterBarBuiltInPipe<'select'> = {
  id: 'status',
  name: 'Status',
  type: 'select',
  value: STATUS_OPTIONS[0] ?? null,
  cleanable: true,
  removable: true,
  disabled: false,
};

const COLOR_PIPE: FilterBarCustomPipe<'color', string | null> = {
  id: 'color',
  name: 'Color',
  type: 'color',
  value: '#ff0000',
  cleanable: true,
  removable: true,
  disabled: false,
};

const ColorPipeRenderer = ({
  pipe,
  label,
  isOpen,
  onChange,
}: FilterBarPipeRendererProps) => (
  <FilterBar.PipeControl
    label={label}
    valueLabel={typeof pipe.value === 'string' ? pipe.value : undefined}
    isOpen={isOpen}
    action="clear"
    onAction={() => onChange(null)}
    control={(controlProps) => (
      <Button
        {...controlProps}
        variant={isOpen ? 'fade-contrast-filled' : 'fade-contrast-outline'}
        onPress={() => onChange('#00ff00')}
      >
        {controlProps.children}
      </Button>
    )}
  />
);

const customRegistry: FilterBarPipeRegistry = new Map(
  defaultFilterBarPipes
).set('color', ColorPipeRenderer);

const createFilter = (
  pipes: FilterBarPipe[],
  overrides: Partial<FilterBarFilter> = {}
): FilterBarFilter => ({
  name: 'Incidents',
  pipes,
  saved: true,
  changed: false,
  readonly: false,
  disabled: false,
  ...overrides,
});

describe('FilterBar public API', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps built-in implementations, internal hooks and storage adapters private', () => {
    expectTypeOf<
      Extract<PublicExports, 'FlatSelectPipe' | 'DatePipe' | 'TreePipe'>
    >().toEqualTypeOf<never>();

    expectTypeOf<
      Extract<
        PublicExports,
        'useFilterBarState' | 'useFilterBarPersistence' | 'useSaveFilter'
      >
    >().toEqualTypeOf<never>();

    expectTypeOf<
      Extract<
        PublicExports,
        | 'rebuildPersistedFilter'
        | 'filterBarStoragePrefix'
        | 'parsePersistedFilter'
        | 'pipeFromTemplate'
      >
    >().toEqualTypeOf<never>();
  });

  it('exports the nine built-in pipe types in the default registry', () => {
    expect(filterBarBuiltInPipeTypes).toEqual(BUILT_IN_TYPES);
    expect([...defaultFilterBarPipes.keys()]).toEqual(BUILT_IN_TYPES);

    for (const type of BUILT_IN_TYPES) {
      expect(defaultFilterBarPipes.get(type)).toBeTypeOf('function');
    }
  });

  it('contextually types inline JSX built-in and custom pipeTemplates', () => {
    const flags = { cleanable: true, removable: true, disabled: false };

    render(
      <Provider locale="en-US">
        <FilterBar
          defaultFilter={createFilter([
            {
              id: 'tree',
              name: 'Tree',
              type: 'tree-select',
              value: 'a',
              ...flags,
            },
          ])}
          pipeTemplates={[
            {
              ...flags,
              name: 'Tree',
              id: 'tree',
              type: 'tree-select',
              values: [{ name: 'Alpha', value: 'a', children: null }],
              renderOption: (node, query) => {
                expectTypeOf(node).toEqualTypeOf<
                  FilterBarSelectOption | FilterBarTreeNode
                >();

                expectTypeOf(query).toEqualTypeOf<string | null | undefined>();

                return <span>{node.name + (query ?? '')}</span>;
              },
            },
            {
              ...flags,
              name: 'Select',
              id: 'select',
              type: 'select',
              values: [{ name: 'One', value: '1' }],
              renderOption: (option, query) => {
                expectTypeOf(option).toEqualTypeOf<
                  FilterBarSelectOption | FilterBarTreeNode
                >();

                expectTypeOf(query).toEqualTypeOf<string | null | undefined>();

                return <span>{option.name + (query ?? '')}</span>;
              },
            },
            {
              ...flags,
              name: 'Color',
              id: 'color',
              type: 'color',
              renderOption: (option) => {
                expectTypeOf(option).toEqualTypeOf<
                  FilterBarSelectOption | FilterBarTreeNode
                >();

                return <span>{option.name}</span>;
              },
            },
          ]}
        />
      </Provider>
    );

    expect(screen.getByRole('button', { name: /Tree/ })).toBeInTheDocument();
  });

  it('builds tree nodes from raw object values while keeping scalar values', () => {
    const tree = buildFilterBarTree({
      endpoints: { ws: 'workstations', srv: 'servers' },
    });

    expect(tree).toEqual([
      {
        name: 'endpoints',
        value: { ws: 'workstations', srv: 'servers' },
        children: [
          { name: 'ws', value: 'workstations', children: null },
          { name: 'srv', value: 'servers', children: null },
        ],
      },
    ]);
  });

  it('renders FilterBar.PipeControl inside a custom pipe renderer and narrows built-in pipes', async () => {
    const user = userEvent.setup();
    const onChangePipe = vi.fn();

    render(
      <Provider locale="en-US">
        <FilterBar
          defaultFilter={createFilter([SELECT_PIPE, COLOR_PIPE])}
          pipeRegistry={customRegistry}
          onChangePipe={onChangePipe}
        />
      </Provider>
    );

    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(isFilterBarBuiltInPipe(SELECT_PIPE, 'select')).toBe(true);

    if (isFilterBarBuiltInPipe(SELECT_PIPE, 'select')) {
      const selected: FilterBarSelectOption | null = SELECT_PIPE.value;

      expect(selected?.value).toBe('active');
    }

    await user.click(screen.getByRole('button', { name: /Color/ }));

    expect(onChangePipe).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'color', value: '#00ff00' })
    );
  });

  it('types controlled filters, derived state children and ref save/restore outcomes', () => {
    function ControlledExample() {
      const barRef = useRef<FilterBarRef>(null);
      const [savedFilters, setSavedFilters] = useState<FilterBarFilter[]>([]);

      const [filter, setFilter] = useState<FilterBarFilter | null>(() =>
        createFilter([SELECT_PIPE])
      );

      const props: FilterBarProps = {
        ref: barRef,
        filter,
        onFilterChange: (next) => setFilter(next),
        pipeTemplates: [SELECT_TEMPLATE, TREE_TEMPLATE, COLOR_TEMPLATE],
        pipeRegistry: customRegistry,
        filters: {
          items: savedFilters,
          onSave: ({ filter: next, filterBar, status }) => {
            if (status === 'newFilter') {
              setSavedFilters((items) => [...items, next]);
              filterBar.filterSavedSuccessfully();

              return;
            }

            filterBar.filterSavedUnsuccessfully({
              nameAlreadyExists: true,
              text: 'Already saved',
            });
          },
        },
        add: {},
        reset: {},
        children: (state: FilterBarDerivedState) => (
          <output data-testid="derived-state">
            {String(state.isSavedAndChanged)}
          </output>
        ),
      };

      return <FilterBar {...props} />;
    }

    render(
      <Provider locale="en-US">
        <ControlledExample />
      </Provider>
    );

    expect(screen.getByTestId('derived-state')).toHaveTextContent('false');
    expect(screen.getByRole('button', { name: /Status/ })).toBeEnabled();
  });

  it('persists controlled edits under the linked kbq.react.filter-bar: namespace', async () => {
    const user = userEvent.setup();

    function ControlledPersistenceExample() {
      const [filter, setFilter] = useState<FilterBarFilter | null>(() =>
        createFilter([COLOR_PIPE])
      );

      return (
        <FilterBar
          stateSavingKey="incidents"
          filter={filter}
          onFilterChange={setFilter}
          pipeRegistry={customRegistry}
        />
      );
    }

    render(
      <Provider locale="en-US">
        <ControlledPersistenceExample />
      </Provider>
    );

    await user.click(screen.getByRole('button', { name: /Color/ }));

    const raw = window.localStorage.getItem('kbq.react.filter-bar:incidents');

    expect(raw).not.toBeNull();

    expect(JSON.parse(raw as string)).toMatchObject({
      name: 'Incidents',
      changed: true,
      pipes: [{ id: 'color', value: '#00ff00' }],
    });

    expect(window.localStorage.getItem('incidents')).toBeNull();
  });

  it('exposes a typed ref for snapshots, persistence and pending save outcomes', () => {
    const ref = createRef<FilterBarRef>();

    render(
      <Provider locale="en-US">
        <FilterBar ref={ref} defaultFilter={createFilter([SELECT_PIPE])} />
      </Provider>
    );

    const bar = ref.current;

    expect(bar).not.toBeNull();

    if (!bar) return;

    const restore: FilterBarFilter = createFilter([SELECT_PIPE]);

    act(() => {
      bar.saveFilterState(restore);
      bar.restoreFilterState(restore);
    });

    act(() => {
      bar.resetFilterChangedState();
      bar.requestOpen('status');
      bar.clearSavedState();
    });

    expect(typeof bar.hasSavedState).toBe('boolean');
    expect(typeof bar.filterSavedSuccessfully).toBe('function');
    expect(typeof bar.filterSavedUnsuccessfully).toBe('function');
  });
});
