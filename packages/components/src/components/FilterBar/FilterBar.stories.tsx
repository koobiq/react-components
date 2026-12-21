import { useRef, useState } from 'react';

import { useLocale } from '@koobiq/react-core';
import { IconSquare16 } from '@koobiq/react-icons';
import type { Meta, StoryObj } from '@storybook/react';

import { Badge } from '../Badge';
import { Button } from '../Button';
import { FlexBox } from '../FlexBox';
import { SearchInput } from '../SearchInput';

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

export const Base: Story = {
  render: function Render(args) {
    const statusOptions: FilterBarSelectOption<string>[] = [
      { id: 'open', name: 'Open', value: 'open' },
      { id: 'investigating', name: 'Investigating', value: 'investigating' },
      { id: 'resolved', name: 'Resolved', value: 'resolved' },
    ];

    const severityOptions: FilterBarSelectOption<number>[] = [
      { id: 1, name: 'Critical', value: 1 },
      { id: 2, name: 'High', value: 2 },
      { id: 3, name: 'Medium', value: 3 },
      { id: 4, name: 'Low', value: 4 },
    ];

    const pipeTemplates = [
      {
        id: 'status',
        name: 'Status',
        type: 'select',
        values: statusOptions,
        cleanable: true,
        removable: true,
        disabled: false,
      },
      {
        id: 'severity',
        name: 'Severity',
        type: 'multiselect',
        values: severityOptions,
        search: true,
        selectAll: true,
        cleanable: true,
        removable: true,
        disabled: false,
      },
      {
        id: 'assignee',
        name: 'Assignee',
        type: 'input',
        cleanable: true,
        removable: true,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    return (
      <FilterBar
        {...args}
        pipeTemplates={pipeTemplates}
        defaultFilter={createFilter([
          {
            id: 'status',
            name: 'Status',
            type: 'select',
            value: statusOptions[0] ?? null,
            cleanable: true,
            removable: true,
            disabled: false,
          },
        ])}
        add={{}}
        reset={{}}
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
    const statusOptions: FilterBarSelectOption<string>[] = [
      { id: 'open', name: 'Open', value: 'open' },
      { id: 'investigating', name: 'Investigating', value: 'investigating' },
      { id: 'resolved', name: 'Resolved', value: 'resolved' },
    ];

    const pipeTemplates = [
      {
        id: 'status',
        name: 'Status',
        type: 'select',
        values: statusOptions,
        cleanable: true,
        removable: false,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    const barRef = useRef<FilterBarRef>(null);

    const [filter, setFilter] = useState<FilterBarFilter | null>(() =>
      createFilter([
        {
          id: 'status',
          name: 'Status',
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
          filter={filter}
          onFilterChange={setFilter}
          pipeTemplates={pipeTemplates}
          reset={{}}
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
            onPress={() => barRef.current?.requestOpen('status')}
          >
            Open Status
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

export const SavedFilters: Story = {
  render: function Render() {
    const statusOptions: FilterBarSelectOption<string>[] = [
      { id: 'open', name: 'Open', value: 'open' },
      { id: 'resolved', name: 'Resolved', value: 'resolved' },
    ];

    const pipeTemplates = [
      {
        id: 'status',
        name: 'Status',
        type: 'select',
        values: statusOptions,
        cleanable: true,
        removable: true,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    const [savedItems, setSavedItems] = useState<FilterBarFilter[]>([
      createFilter(
        [
          {
            id: 'status',
            name: 'Status',
            type: 'select',
            value: statusOptions[0] ?? null,
            cleanable: true,
            removable: true,
            disabled: false,
          },
        ],
        { name: 'Open incidents', saved: true }
      ),
    ]);

    const [simulateError, setSimulateError] = useState(true);

    return (
      <FlexBox direction="column" gap="m" alignItems="flex-start">
        <FilterBar
          pipeTemplates={pipeTemplates}
          defaultFilter={createFilter([], {
            name: 'Open incidents',
            saved: true,
          })}
          filters={{
            items: savedItems,
            onSave: ({ filter, filterBar, status }) => {
              if (simulateError && status === 'newFilter') {
                filterBar.filterSavedUnsuccessfully({
                  nameAlreadyExists: true,
                  text: 'Choose a different filter name',
                });

                return;
              }

              setSavedItems((items) => {
                const exists = items.some((item) => item.name === filter.name);

                const next = exists
                  ? items.map((item) =>
                      item.name === filter.name ? filter : item
                    )
                  : [...items, filter];

                return next;
              });

              filterBar.filterSavedSuccessfully();
            },
            onSelectFilter: (selected) =>
              setSavedItems((items) =>
                items.some((item) => item.name === selected.name)
                  ? items
                  : [...items, selected]
              ),
            onResetFilterChanges: () => {},
            onRemoveFilter: (removed) =>
              setSavedItems((items) =>
                items.filter((item) => item.name !== removed.name)
              ),
          }}
          add={{}}
          reset={{}}
        />
        <label>
          <input
            type="checkbox"
            checked={simulateError}
            onChange={(event) => setSimulateError(event.target.checked)}
          />{' '}
          Reject &quot;Save as new&quot; with a name error
        </label>
      </FlexBox>
    );
  },
};

export const DateAndSelection: Story = {
  render: function Render() {
    const toneByCaption = {
      error: 'error',
      warning: 'warning',
      success: 'success',
    } as const;

    const hostOptions: FilterBarSelectOption<string>[] = [
      { id: 'h1', name: 'gw-01', value: 'h1', caption: 'error' },
      { id: 'h2', name: 'db-02', value: 'h2', caption: 'warning' },
      { id: 'h3', name: 'app-03', value: 'h3', caption: 'success' },
      { id: 'h4', name: 'cache-04', value: 'h4', caption: 'success' },
    ];

    const periodPresets: FilterBarDatePreset[] = [
      { name: 'Today', start: { days: 0 } },
      { name: 'Last 7 days', start: { days: -7 } },
      { name: 'Last 30 days', start: { days: -30 } },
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
              color={`var(--kbq-foreground-${toneByCaption[option.caption as keyof typeof toneByCaption] ?? 'theme'})`}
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
        values: periodPresets,
        maxInterval: { days: 90 },
        cleanable: true,
        removable: true,
        disabled: false,
      },
      {
        id: 'detected-at',
        name: 'Detected at',
        type: 'datetime',
        values: periodPresets,
        cleanable: true,
        removable: true,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    return (
      <FilterBar
        pipeTemplates={pipeTemplates}
        defaultFilter={createFilter([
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
            value: periodPresets[0] ?? null,
            cleanable: true,
            removable: true,
            disabled: false,
          },
        ])}
        add={{}}
        reset={{}}
      />
    );
  },
};

export const TreeSelection: Story = {
  render: function Render() {
    const categories = buildFilterBarTree({
      endpoints: {
        workstations: 'workstations',
        servers: 'servers',
      },
      network: {
        firewalls: 'firewalls',
        routers: 'routers',
      },
    });

    const pipeTemplates = [
      {
        id: 'category',
        name: 'Category',
        type: 'multi-tree-select',
        values: categories,
        defaultExpanded: false,
        selectionCount: 'leaves',
        selectAll: true,
        selectAllCounter: true,
        cleanable: true,
        removable: true,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    return (
      <FilterBar
        pipeTemplates={pipeTemplates}
        defaultFilter={createFilter([
          {
            id: 'category',
            name: 'Category',
            type: 'multi-tree-select',
            value: ['workstations', 'routers'],
            cleanable: true,
            removable: true,
            disabled: false,
          },
        ])}
        add={{}}
        reset={{}}
      />
    );
  },
};

export const Localization: Story = {
  render: function Render() {
    const { locale } = useLocale();

    const dictionary =
      locale === 'ru-RU'
        ? { severity: 'Критичность', critical: 'Критическая' }
        : { severity: 'Severity', critical: 'Critical' };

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
            caption: 'Highest priority',
          },
          { id: 2, name: 'Low', nameKey: 'low', value: 2 },
        ],
        cleanable: true,
        removable: true,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    return (
      <FilterBar
        pipeTemplates={pipeTemplates}
        defaultFilter={createFilter([
          {
            id: 'severity',
            name: 'Severity',
            nameKey: 'severity',
            type: 'multiselect',
            value: [pipeTemplates[0]?.values?.[0] ?? null],
            cleanable: true,
            removable: true,
            disabled: false,
          },
        ])}
        nameResolver={({ nameKey, fallback }) =>
          dictionary[nameKey as keyof typeof dictionary] ?? fallback
        }
        localeOverrides={{
          reset: { buttonName: 'Clear filters' },
          filters: { defaultName: 'My filters' },
        }}
        add={{}}
        reset={{}}
      />
    );
  },
};

export const Persistence: Story = {
  render: function Render() {
    const barRef = useRef<FilterBarRef>(null);
    const [disabled, setDisabled] = useState(false);

    return (
      <FlexBox direction="column" gap="m" alignItems="flex-start">
        <FilterBar
          ref={barRef}
          stateSavingKey="incidents-table"
          disableStateSaving={disabled}
          defaultFilter={createFilter([
            {
              id: 'query',
              name: 'Query',
              type: 'input',
              value: null,
              cleanable: true,
              removable: false,
              disabled: false,
            },
          ])}
          reset={{}}
        />
        <FlexBox gap="s" alignItems="center">
          <Button
            variant="fade-contrast-outline"
            onPress={() =>
              setDisabled((value) => {
                const next = !value;

                if (!next) barRef.current?.clearSavedState();

                return next;
              })
            }
          >
            {disabled ? 'Enable saving (remount to restore)' : 'Disable saving'}
          </Button>
          <span>
            Saved in localStorage:{' '}
            {String(barRef.current?.hasSavedState ?? false)}
          </span>
        </FlexBox>
      </FlexBox>
    );
  },
};

export const CustomPipe: Story = {
  render: function Render() {
    const ColorPipe = ({
      pipe,
      label,
      isOpen,
      onChange,
      onClear,
    }: FilterBarPipeRendererProps) => {
      const value = typeof pipe.value === 'string' ? pipe.value : null;

      return (
        <FilterBar.PipeControl
          label={label}
          valueLabel={value ?? undefined}
          isOpen={isOpen}
          action={value ? 'clear' : undefined}
          onAction={() => onClear(null)}
          control={(controlProps) => (
            <Button
              {...controlProps}
              variant={
                isOpen || value
                  ? 'fade-contrast-filled'
                  : 'fade-contrast-outline'
              }
              onPress={() => onChange(value ? null : '#ff0000')}
            >
              {controlProps.children}
            </Button>
          )}
        />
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

    return (
      <FilterBar
        pipeTemplates={pipeTemplates}
        pipeRegistry={pipeRegistry}
        defaultFilter={createFilter([
          {
            id: 'color',
            name: 'Color',
            type: 'color',
            value: '#ff0000',
            cleanable: true,
            removable: true,
            disabled: false,
          } satisfies FilterBarCustomPipe<'color', string | null>,
        ])}
        add={{}}
        reset={{}}
      />
    );
  },
};
