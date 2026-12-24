import { useEffect, useRef, useState } from 'react';

import { mergeProps, useLocale } from '@koobiq/react-core';
import {
  IconCheck16,
  IconSquare16,
  IconTriangleExclamation16,
} from '@koobiq/react-icons';
import type { Meta, StoryObj } from '@storybook/react';

import { Badge } from '../Badge';
import { Button } from '../Button';
import { Checkbox } from '../Checkbox';
import { FlexBox } from '../FlexBox';
import { Highlight } from '../Highlight';
import { Popover } from '../Popover';
import { SearchInput } from '../SearchInput';
import { Typography } from '../Typography';

import { FilterBar } from './FilterBar';
import { defaultFilterBarPipes } from './pipeRegistry';
import { buildFilterBarTree } from './pipes/treeOptions';
import type {
  FilterBarCustomPipe,
  FilterBarDatePreset,
  FilterBarFilter,
  FilterBarPipe,
  FilterBarPipeRegistry,
  FilterBarPipeRendererProps,
  FilterBarPipeTemplate,
  FilterBarRef,
  FilterBarSelectOption,
} from './types';

const meta = {
  title: 'Components/FilterBar',
  component: FilterBar,
  parameters: {
    layout: 'padded',
  },
  tags: ['status:new', 'date:2026-12-19'],
} satisfies Meta<typeof FilterBar>;

export default meta;

type Story = StoryObj<typeof FilterBar>;

const createFilter = (
  pipes: FilterBarPipe[],
  overrides: Partial<FilterBarFilter> = {}
): FilterBarFilter => ({
  name: '',
  pipes,
  saved: false,
  changed: false,
  readonly: false,
  disabled: false,
  ...overrides,
});

const ROLE_OPTIONS: FilterBarSelectOption<string>[] = [
  { id: 'admin', name: 'Administrator', value: 'admin' },
  { id: 'operator', name: 'Operator', value: 'operator' },
  { id: 'auditor', name: 'Auditor', value: 'auditor' },
  { id: 'viewer', name: 'Viewer', value: 'viewer' },
];

const PERIOD_PRESETS: FilterBarDatePreset[] = [
  { name: 'Today', nameKey: 'today', start: { days: 0 } },
  { name: 'Last 7 days', nameKey: 'last7days', start: { days: -7 } },
  { name: 'Last 30 days', nameKey: 'last30days', start: { days: -30 } },
];

const ROLE_TREE = buildFilterBarTree({
  'No roles': 'no-roles',
  'Management and Configuration': {
    Administrator: 'mgmt-admin',
    Operator: 'mgmt-operator',
    User: 'mgmt-user',
  },
  'MP 10': {
    Administrator: 'mp10-admin',
    Operator: 'mp10-operator',
    User: 'mp10-user',
  },
  'Knowledge Base': {
    Administrator: 'kb-admin',
    Operator: 'kb-operator',
    User: 'kb-user',
  },
});

export const Base: Story = {
  render: function Render(args) {
    const pipeTemplates = [
      {
        id: 'role',
        name: 'Role',
        type: 'select',
        values: ROLE_OPTIONS,
        search: true,
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        id: 'roles',
        name: 'Roles',
        type: 'multiselect',
        values: ROLE_OPTIONS,
        search: true,
        selectAll: true,
        selectAllCounter: true,
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        id: 'scope',
        name: 'Scope',
        type: 'tree-select',
        values: ROLE_TREE,
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        id: 'scopes',
        name: 'Scopes',
        type: 'multi-tree-select',
        values: ROLE_TREE,
        search: true,
        selectAll: true,
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        id: 'note',
        name: 'Note',
        type: 'text',
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        id: 'date',
        name: 'Date',
        type: 'date',
        values: PERIOD_PRESETS,
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        id: 'detected-at',
        name: 'Detected at',
        type: 'datetime',
        values: PERIOD_PRESETS,
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        id: 'query',
        name: 'Query',
        type: 'input',
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        id: 'source',
        name: 'Source',
        type: 'readonly',
        cleanable: false,
        removable: false,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    const [filter, setFilter] = useState<FilterBarFilter | null>(() =>
      createFilter([
        {
          id: 'role',
          name: 'Role',
          type: 'select',
          value: ROLE_OPTIONS[0] ?? null,
          cleanable: true,
          removable: false,
          disabled: false,
        },
        {
          id: 'roles',
          name: 'Roles',
          type: 'multiselect',
          value: [ROLE_OPTIONS[1] ?? null, ROLE_OPTIONS[2] ?? null],
          search: true,
          selectAll: true,
          selectAllCounter: true,
          cleanable: true,
          removable: false,
          disabled: false,
        },
        {
          id: 'source',
          name: 'Source',
          type: 'readonly',
          value: 'Production',
          cleanable: false,
          removable: false,
          disabled: false,
        },
      ])
    );

    const handleReset = (current: FilterBarFilter | null) => {
      if (!current) return;

      setFilter(
        createFilter(
          current.pipes.map((pipe) =>
            pipe.cleanable && !pipe.disabled ? { ...pipe, value: null } : pipe
          )
        )
      );
    };

    return (
      <FilterBar
        {...args}
        stateSavingKey="filter-bar-base"
        pipeTemplates={pipeTemplates}
        filter={args.filter ?? filter}
        onFilterChange={(next) => {
          setFilter(next);
          args.onFilterChange?.(next);
        }}
        add={{}}
        reset={{ onResetFilter: handleReset }}
        refresher
        search={
          <SearchInput
            aria-label="Search incidents"
            placeholder="Search incidents"
            variant="transparent"
          />
        }
      />
    );
  },
};

export const Controlled: Story = {
  render: function Render() {
    const pipeTemplates = [
      {
        id: 'role',
        name: 'Role',
        type: 'select',
        values: ROLE_OPTIONS,
        cleanable: true,
        removable: false,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    const barRef = useRef<FilterBarRef>(null);

    const [filter, setFilter] = useState<FilterBarFilter | null>(() =>
      createFilter([
        {
          id: 'role',
          name: 'Role',
          type: 'select',
          value: null,
          cleanable: true,
          removable: false,
          disabled: false,
        },
      ])
    );

    return (
      <FlexBox direction="column" gap="m" alignItems="flex-start">
        <FilterBar
          ref={barRef}
          stateSavingKey="filter-bar-controlled"
          filter={filter}
          onFilterChange={setFilter}
          pipeTemplates={pipeTemplates}
          reset={{
            onResetFilter: (current) => {
              if (!current) return;

              setFilter(
                createFilter(
                  current.pipes.map((pipe) =>
                    pipe.cleanable && !pipe.disabled
                      ? { ...pipe, value: null }
                      : pipe
                  )
                )
              );
            },
          }}
        >
          {(state) => (
            <Badge variant={state.isChanged ? 'fade-warning' : 'fade-success'}>
              {state.isChanged ? 'Unsaved changes' : 'No unsaved changes'}
            </Badge>
          )}
        </FilterBar>
        <FlexBox gap="s">
          <Button
            variant="fade-contrast-outline"
            onPress={() => barRef.current?.requestOpen('role')}
          >
            Open Role
          </Button>
          <Button
            variant="fade-contrast-outline"
            onPress={() => barRef.current?.saveFilterState()}
          >
            Snapshot
          </Button>
          <Button
            variant="fade-contrast-outline"
            onPress={() => barRef.current?.restoreFilterState()}
          >
            Restore snapshot
          </Button>
        </FlexBox>
      </FlexBox>
    );
  },
};

export const PipeModes: Story = {
  render: function Render() {
    const pipeTemplates = [
      {
        id: 'mode-select',
        name: 'Select',
        type: 'select',
        values: ROLE_OPTIONS,
        cleanable: true,
        removable: true,
        disabled: false,
      },
      // Every rendered selector resolves its options by an exact template id.
      ...(
        [
          'required',
          'cleanable',
          'cleanable-empty',
          'removable',
          'removable-empty',
          'inactive-filled',
          'inactive-empty',
        ] as const
      ).map((id) => ({
        id,
        name: id,
        type: 'select' as const,
        values: ROLE_OPTIONS,
        cleanable: true,
        removable: true,
        disabled: false,
      })),
    ] satisfies FilterBarPipeTemplate[];

    const option = ROLE_OPTIONS[0] ?? null;

    return (
      <FilterBar
        disableStateSaving
        pipeTemplates={pipeTemplates}
        defaultFilter={createFilter([
          {
            id: 'required',
            name: 'Required',
            type: 'select',
            value: option,
            cleanable: false,
            removable: false,
            disabled: false,
          },
          {
            id: 'cleanable',
            name: 'Cleanable',
            type: 'select',
            value: option,
            cleanable: true,
            removable: false,
            disabled: false,
          },
          {
            id: 'cleanable-empty',
            name: 'Cleanable empty',
            type: 'select',
            value: null,
            cleanable: true,
            removable: false,
            disabled: false,
          },
          {
            id: 'removable',
            name: 'Removable',
            type: 'select',
            value: option,
            cleanable: false,
            removable: true,
            disabled: false,
          },
          {
            id: 'removable-empty',
            name: 'Removable empty',
            type: 'select',
            value: null,
            cleanable: false,
            removable: true,
            disabled: false,
          },
          {
            id: 'readonly-removable',
            name: 'Readonly',
            type: 'readonly',
            value: 'Production',
            cleanable: false,
            removable: true,
            disabled: false,
          },
          {
            id: 'readonly-locked',
            name: 'Readonly fixed',
            type: 'readonly',
            value: 'Audit',
            cleanable: false,
            removable: false,
            disabled: false,
          },
          {
            id: 'inactive-filled',
            name: 'Inactive',
            type: 'select',
            value: option,
            cleanable: true,
            removable: true,
            disabled: true,
          },
          {
            id: 'inactive-empty',
            name: 'Inactive empty',
            type: 'select',
            value: null,
            cleanable: true,
            removable: true,
            disabled: true,
          },
        ])}
        add={{}}
      />
    );
  },
};

export const SavedFilters: Story = {
  render: function Render() {
    const pipeTemplates = [
      {
        id: 'role',
        name: 'Role',
        type: 'select',
        values: ROLE_OPTIONS,
        cleanable: true,
        removable: true,
        disabled: false,
      },
      {
        id: 'note',
        name: 'Note',
        type: 'text',
        cleanable: true,
        removable: true,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    const pristineFilter = createFilter(
      [
        {
          id: 'role',
          name: 'Role',
          type: 'select',
          value: ROLE_OPTIONS[0] ?? null,
          cleanable: true,
          removable: false,
          disabled: false,
        },
        {
          id: 'note',
          name: 'Note',
          type: 'text',
          value: 'Security alert',
          cleanable: true,
          removable: false,
          disabled: false,
        },
      ],
      { name: 'Saved Filter 1', saved: true }
    );

    const [savedItems, setSavedItems] = useState<FilterBarFilter[]>([
      pristineFilter,
      createFilter(
        [
          {
            id: 'role',
            name: 'Role',
            type: 'select',
            value: ROLE_OPTIONS[3] ?? null,
            cleanable: true,
            removable: true,
            disabled: false,
          },
        ],
        { name: 'Saved Filter 2', saved: true }
      ),
    ]);

    const [activeFilter, setActiveFilter] = useState<FilterBarFilter>(() => ({
      ...pristineFilter,
      changed: true,
      pipes: [
        ...(pristineFilter.pipes[0]
          ? [{ ...pristineFilter.pipes[0], value: ROLE_OPTIONS[1] ?? null }]
          : []),
        ...(pristineFilter.pipes[1] ? [{ ...pristineFilter.pipes[1] }] : []),
      ],
    }));

    const [simulateError, setSimulateError] = useState(true);

    return (
      <FlexBox direction="column" gap="m" alignItems="flex-start">
        <FilterBar
          disableStateSaving
          filter={activeFilter}
          onFilterChange={(next) => {
            if (next) setActiveFilter(next);
          }}
          pipeTemplates={pipeTemplates}
          filters={{
            items: savedItems,
            onSave: ({ filter, filterBar, status, source }) => {
              if (
                simulateError &&
                (status === 'newFilter' || status === 'newName')
              ) {
                filterBar.filterSavedUnsuccessfully({
                  nameAlreadyExists: true,
                  text: 'Choose a different filter name',
                });

                return;
              }

              setSavedItems((items) => {
                // A rename targets the record the dialog opened on, never a
                // destination that happens to carry the drafted name.
                if (status === 'newName' && source) {
                  return items.some((item) => item.name === source.name)
                    ? items.map((item) =>
                        item.name === source.name ? filter : item
                      )
                    : [...items, filter];
                }

                const exists = items.some((item) => item.name === filter.name);

                return exists
                  ? items.map((item) =>
                      item.name === filter.name ? filter : item
                    )
                  : [...items, filter];
              });

              // Keep the saved record and the active filter on separate pipe
              // objects: editing a pipe mutates its record in place.
              setActiveFilter({
                ...filter,
                pipes: filter.pipes.map((pipe) => ({ ...pipe })),
              });

              filterBar.filterSavedSuccessfully();
            },
            onResetFilterChanges: (reset) =>
              setSavedItems((items) =>
                items.map((item) => (item.name === reset.name ? reset : item))
              ),
            onRemoveFilter: (removed) => {
              setSavedItems((items) =>
                items.filter((item) => item.name !== removed.name)
              );

              setActiveFilter(createFilter([]));
            },
          }}
          add={{}}
          reset={{
            onResetFilter: () => setActiveFilter(createFilter([])),
          }}
        />
        <Checkbox isSelected={simulateError} onChange={setSimulateError}>
          Reject &quot;Save as new&quot; and &quot;Rename&quot; with a name
          error
        </Checkbox>
      </FlexBox>
    );
  },
};

export const CustomOptions: Story = {
  render: function Render() {
    const statusById = {
      '4.3.0.269': 'success',
      '5.0.0.0': 'success',
      'incompatible-os': 'error',
      'unknown-error': 'error',
    } as const;

    const countById: Record<string, number> = {
      '4.3.0.269': 0,
      '5.0.0.0': 210,
      'incompatible-os': 789,
      'unknown-error': 12345,
    };

    const agentVersions: FilterBarSelectOption<string>[] = [
      { id: 'v1', name: '4.3.0.269', value: '4.3.0.269' },
      { id: 'v2', name: '5.0.0.0', value: '5.0.0.0' },
      { id: 'v3', name: 'Incompatible OS', value: 'incompatible-os' },
      { id: 'v4', name: 'Unknown error', value: 'unknown-error' },
    ];

    const longValues: FilterBarSelectOption[] = [
      {
        id: 'warning',
        name: 'Warning: additional information about the event that is far too long to be shown on a single line of the dropdown panel',
        value: 'warning',
        caption:
          'A caption long enough to need a second line of its own once the panel stops growing',
      },
      {
        id: 'action',
        name: 'Event: Action',
        value: 'action',
        caption: 'action',
      },
    ];

    const renderAgentOption = (
      option: FilterBarSelectOption | { name: string; value: unknown },
      query?: string | null
    ) => {
      const statusKey = 'id' in option ? String(option.value) : '';
      const tone = statusById[statusKey as keyof typeof statusById];

      return (
        <FlexBox alignItems="center" gap="s" style={{ inlineSize: '100%' }}>
          {tone === 'success' ? (
            <IconCheck16
              aria-hidden
              style={{ color: 'var(--kbq-icon-success)' }}
            />
          ) : (
            <IconTriangleExclamation16
              aria-hidden
              style={{ color: 'var(--kbq-icon-error)' }}
            />
          )}
          <span style={{ flex: '1 1 auto', minInlineSize: 0 }}>
            <Highlight text={option.name} query={query ?? ''} />
          </span>
          <Typography
            variant="text-compact"
            color="contrast-secondary"
            style={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}
          >
            {countById[statusKey]}
          </Typography>
        </FlexBox>
      );
    };

    const pipeTemplates = [
      {
        id: 'agent-version',
        name: 'Agent version',
        type: 'multiselect',
        values: agentVersions,
        search: true,
        selectAll: true,
        selectAllCounter: true,
        renderOption: renderAgentOption,
        getOptionText: (option) => option.name,
        lockedValues: [agentVersions[0]],
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        id: 'compare-by-value',
        name: 'Compare by value',
        type: 'select',
        values: ROLE_OPTIONS.map(({ name, value }) => ({ name, value })),
        compareWith: (a, b) => Boolean(a && b && a.value === b.value),
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        id: 'event-field',
        name: 'Event field',
        type: 'select',
        values: longValues,
        multilineOptions: true,
        panelMaxHeight: 160,
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        id: 'empty-tenant',
        name: 'Tenant',
        type: 'select',
        values: [],
        noOptionsText: 'No tenants are available for this account',
        cleanable: true,
        removable: false,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    return (
      <FilterBar
        disableStateSaving
        pipeTemplates={pipeTemplates}
        defaultFilter={createFilter([
          {
            id: 'agent-version',
            name: 'Agent version',
            type: 'multiselect',
            value: [agentVersions[1] ?? null],
            search: true,
            selectAll: true,
            selectAllCounter: true,
            cleanable: true,
            removable: false,
            disabled: false,
          },
          {
            id: 'compare-by-value',
            name: 'Compare by value',
            type: 'select',
            value: { name: 'Operator', value: 'operator' },
            cleanable: true,
            removable: false,
            disabled: false,
          },
        ])}
        add={{}}
      />
    );
  },
};

export const DateAndSelection: Story = {
  render: function Render() {
    const toneById: Record<string, string> = {
      'gw-01': 'var(--kbq-icon-error)',
      'db-02': 'var(--kbq-icon-warning)',
      'app-03': 'var(--kbq-icon-success)',
      'cache-04': 'var(--kbq-icon-success)',
    };

    const hostOptions: FilterBarSelectOption<string>[] = [
      { id: 'gw-01', name: 'gw-01', value: 'h1', caption: 'Gateway' },
      { id: 'db-02', name: 'db-02', value: 'h2', caption: 'PostgreSQL' },
      { id: 'app-03', name: 'app-03', value: 'h3', caption: 'API server' },
      { id: 'cache-04', name: 'cache-04', value: 'h4', caption: 'Redis' },
    ];

    const pipeTemplates = [
      {
        id: 'host',
        name: 'Host',
        type: 'select',
        values: hostOptions,
        renderOption: (option) => (
          <>
            <IconSquare16
              style={{
                color:
                  toneById['id' in option ? String(option.id) : ''] ??
                  'var(--kbq-icon-theme)',
              }}
            />{' '}
            {option.name}
          </>
        ),
        getOptionText: (option) => option.name,
        cleanable: true,
        removable: true,
        disabled: false,
      },
      {
        id: 'period',
        name: 'Period',
        type: 'date',
        values: PERIOD_PRESETS,
        minInterval: { days: 1 },
        maxInterval: { days: 90 },
        cleanable: true,
        removable: true,
        disabled: false,
      },
      {
        id: 'detected-at',
        name: 'Detected at',
        type: 'datetime',
        values: PERIOD_PRESETS,
        maxInterval: { days: 7 },
        cleanable: true,
        removable: true,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    const [filter, setFilter] = useState<FilterBarFilter | null>(() =>
      createFilter([
        {
          id: 'host',
          name: 'Host',
          type: 'select',
          value: hostOptions[0] ?? null,
          cleanable: true,
          removable: true,
          disabled: false,
        },
        {
          id: 'period',
          name: 'Period',
          type: 'date',
          value: {
            start: '2026-12-12T00:00:00',
            end: '2026-12-19T00:00:00',
          },
          cleanable: true,
          removable: true,
          disabled: false,
        },
      ])
    );

    return (
      <FilterBar
        disableStateSaving
        pipeTemplates={pipeTemplates}
        filter={filter}
        onFilterChange={setFilter}
        add={{}}
        reset={{
          onResetFilter: (current) => {
            if (!current) return;

            setFilter(
              createFilter(
                current.pipes.map((pipe) =>
                  pipe.cleanable && !pipe.disabled
                    ? { ...pipe, value: null }
                    : pipe
                )
              )
            );
          },
        }}
      />
    );
  },
};

export const TreeSelection: Story = {
  render: function Render() {
    const pipeTemplates = [
      {
        id: 'category',
        name: 'Category',
        type: 'multi-tree-select',
        values: ROLE_TREE,
        defaultExpanded: false,
        cleanable: true,
        removable: true,
        disabled: false,
      },
      {
        id: 'teams',
        name: 'Teams',
        type: 'multi-tree-select',
        values: ROLE_TREE,
        defaultExpanded: false,
        cleanable: true,
        removable: true,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    const [filter, setFilter] = useState<FilterBarFilter | null>(() =>
      createFilter([
        {
          id: 'category',
          name: 'Category',
          type: 'multi-tree-select',
          value: ['mgmt-admin', 'mgmt-operator', 'mp10-admin'],
          search: true,
          selectAll: true,
          selectAllCounter: true,
          selectionCount: 'leaves',
          cleanable: true,
          removable: true,
          disabled: false,
        },
        {
          id: 'teams',
          name: 'Teams',
          type: 'multi-tree-select',
          value: ['kb-admin', 'kb-operator', 'kb-user'],
          selectAll: true,
          selectAllCounter: true,
          selectionCount: 'branches',
          cleanable: true,
          removable: true,
          disabled: false,
        },
      ])
    );

    return (
      <FilterBar
        disableStateSaving
        pipeTemplates={pipeTemplates}
        filter={filter}
        onFilterChange={setFilter}
        add={{}}
        reset={{
          onResetFilter: (current) => {
            if (!current) return;

            setFilter(
              createFilter(
                current.pipes.map((pipe) =>
                  pipe.cleanable && !pipe.disabled
                    ? { ...pipe, value: null }
                    : pipe
                )
              )
            );
          },
        }}
      />
    );
  },
};

export const Localization: Story = {
  render: function Render() {
    const { locale } = useLocale();

    const dictionary: Record<string, Record<string, string>> = {
      'en-US': {
        severity: 'Severity',
        critical: 'Critical',
        low: 'Low',
        clearFilters: 'Clear filters',
        myFilters: 'My filters',
        today: 'Today',
        last7days: 'Last 7 days',
      },
      'ru-RU': {
        severity: 'Критичность',
        critical: 'Критическая',
        low: 'Низкая',
        clearFilters: 'Сбросить фильтры',
        myFilters: 'Мои фильтры',
        today: 'Сегодня',
        last7days: 'Последние 7 дней',
      },
    };

    const dictionaryForLocale = dictionary[locale] ?? dictionary['en-US']!;

    const pipeTemplates = [
      {
        id: 'severity',
        name: 'Severity',
        nameKey: 'severity',
        type: 'multiselect',
        values: [
          {
            id: 1,
            name: 'Critical',
            nameKey: 'critical',
            value: 1,
          },
          { id: 2, name: 'Low', nameKey: 'low', value: 2 },
        ],
        search: true,
        selectAll: true,
        cleanable: true,
        removable: true,
        disabled: false,
      },
      {
        id: 'period',
        name: 'Period',
        type: 'date',
        values: PERIOD_PRESETS,
        cleanable: true,
        removable: false,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    const [filter, setFilter] = useState<FilterBarFilter | null>(() =>
      createFilter([
        {
          id: 'severity',
          name: 'Severity',
          nameKey: 'severity',
          type: 'multiselect',
          value: [pipeTemplates[0]?.values?.[0] ?? null],
          search: true,
          selectAll: true,
          cleanable: true,
          removable: true,
          disabled: false,
        },
      ])
    );

    return (
      <FilterBar
        disableStateSaving
        pipeTemplates={pipeTemplates}
        filter={filter}
        onFilterChange={setFilter}
        nameResolver={({ nameKey, fallback }) =>
          dictionaryForLocale[nameKey ?? ''] ?? fallback
        }
        localeOverrides={{
          reset: { buttonName: dictionaryForLocale.clearFilters },
          filters: { defaultName: dictionaryForLocale.myFilters },
        }}
        add={{}}
        reset={{
          onResetFilter: (current) => {
            if (!current) return;

            setFilter(
              createFilter(
                current.pipes.map((pipe) =>
                  pipe.cleanable && !pipe.disabled
                    ? { ...pipe, value: null }
                    : pipe
                )
              )
            );
          },
        }}
      />
    );
  },
};

export const Persistence: Story = {
  render: function Render() {
    const barRef = useRef<FilterBarRef>(null);
    const [disabled, setDisabled] = useState(false);
    const [hasSavedState, setHasSavedState] = useState(false);

    const [filter, setFilter] = useState<FilterBarFilter | null>(() =>
      createFilter([
        {
          id: 'query',
          name: 'Query',
          type: 'input',
          value: null,
          cleanable: true,
          removable: false,
          disabled: false,
        },
      ])
    );

    // The bar's persistence state schedules a child-only render, so the
    // imperative handle updates a commit later than this story's effects —
    // on mount there is no onFilterChange to defer from. Read the flag after
    // the current commit's effects have settled instead.
    useEffect(() => {
      const id = setTimeout(() => {
        setHasSavedState(Boolean(barRef.current?.hasSavedState));
      }, 0);

      return () => clearTimeout(id);
    });

    return (
      <FlexBox direction="column" gap="m" alignItems="flex-start">
        <FilterBar
          ref={barRef}
          stateSavingKey="incidents-table"
          disableStateSaving={disabled}
          filter={filter}
          reset={{
            onResetFilter: (current) => {
              if (!current) return;

              setFilter(
                createFilter(
                  current.pipes.map((pipe) =>
                    pipe.cleanable && !pipe.disabled
                      ? { ...pipe, value: null }
                      : pipe
                  )
                )
              );
            },
          }}
          onFilterChange={(next) => {
            setFilter(next);

            setTimeout(() => {
              setHasSavedState(Boolean(barRef.current?.hasSavedState));
            }, 0);
          }}
        />
        <FlexBox gap="s" alignItems="center">
          <Button
            variant="fade-contrast-outline"
            onPress={() =>
              setDisabled((value) => {
                const next = !value;

                if (!next) {
                  barRef.current?.clearSavedState();
                  setHasSavedState(false);
                }

                return next;
              })
            }
          >
            {disabled ? 'Enable saving (remount to restore)' : 'Disable saving'}
          </Button>
          <span>
            Saved in localStorage: {String(!disabled && hasSavedState)}
          </span>
        </FlexBox>
      </FlexBox>
    );
  },
};

export const CustomPipe: Story = {
  render: function Render() {
    const swatches = ['#ff0000', '#f5a623', '#2e7d32', '#1976d2'];

    const ColorPipe = ({
      pipe,
      label,
      isOpen,
      onOpenChange,
      onChange,
      onClear,
      onRemove,
    }: FilterBarPipeRendererProps) => {
      const value = typeof pipe.value === 'string' ? pipe.value : null;

      return (
        <Popover
          isOpen={isOpen}
          onOpenChange={onOpenChange}
          placement="bottom start"
          offset={4}
          size="auto"
          hideCloseButton
          hideArrow
          isNonModal
          aria-label={label}
          slotProps={{ backdrop: { hidden: true } }}
          control={(popoverProps) => (
            <FilterBar.PipeControl
              label={label}
              valueLabel={
                value ? (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 'var(--kbq-size-xxs)',
                    }}
                  >
                    <span
                      aria-hidden
                      style={{
                        inlineSize: 12,
                        blockSize: 12,
                        borderRadius: 2,
                        backgroundColor: value,
                      }}
                    />
                    {value}
                  </span>
                ) : undefined
              }
              valueText={value ?? undefined}
              isEmpty={!value}
              isOpen={isOpen}
              action={value ? 'clear' : undefined}
              onAction={() => onClear(null)}
              control={(controlProps) => (
                <Button
                  {...mergeProps(popoverProps, controlProps)}
                  ref={(node) => {
                    if (typeof popoverProps.ref === 'function')
                      popoverProps.ref(node);
                    else if (popoverProps.ref) popoverProps.ref.current = node;

                    controlProps.ref?.(node);
                  }}
                  variant={
                    isOpen || value
                      ? 'fade-contrast-filled'
                      : 'fade-contrast-outline'
                  }
                  aria-haspopup="dialog"
                />
              )}
            />
          )}
        >
          <FlexBox
            gap="xs"
            alignItems="center"
            style={{ padding: 'var(--kbq-size-xs)' }}
          >
            {swatches.map((color) => (
              <Button
                key={color}
                onlyIcon
                variant={
                  value === color
                    ? 'fade-contrast-filled'
                    : 'contrast-transparent'
                }
                aria-label={color}
                onPress={() => {
                  onChange(color);
                  onOpenChange(false);
                }}
              >
                <span
                  aria-hidden
                  style={{
                    display: 'block',
                    inlineSize: 16,
                    blockSize: 16,
                    borderRadius: 2,
                    backgroundColor: color,
                  }}
                />
              </Button>
            ))}
            <Button
              variant="fade-contrast-outline"
              onPress={() => {
                onRemove();
                onOpenChange(false);
              }}
            >
              Remove
            </Button>
          </FlexBox>
        </Popover>
      );
    };

    const pipeTemplates = [
      {
        id: 'color',
        name: 'Color',
        type: 'color',
        cleanable: true,
        removable: true,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    const pipeRegistry: FilterBarPipeRegistry = new Map(
      defaultFilterBarPipes
    ).set('color', ColorPipe);

    const [filter, setFilter] = useState<FilterBarFilter | null>(() =>
      createFilter([
        {
          id: 'color',
          name: 'Color',
          type: 'color',
          value: '#ff0000',
          cleanable: true,
          removable: true,
          disabled: false,
        } satisfies FilterBarCustomPipe<'color', string | null>,
      ])
    );

    return (
      <FilterBar
        disableStateSaving
        pipeTemplates={pipeTemplates}
        pipeRegistry={pipeRegistry}
        filter={filter}
        onFilterChange={setFilter}
        add={{}}
        reset={{
          onResetFilter: (current) => {
            if (!current) return;

            setFilter(
              createFilter(
                current.pipes.map((pipe) =>
                  pipe.cleanable && !pipe.disabled
                    ? { ...pipe, value: null }
                    : pipe
                )
              )
            );
          },
        }}
      />
    );
  },
};
