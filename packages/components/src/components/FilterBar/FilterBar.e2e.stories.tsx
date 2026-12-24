import { Fragment, useMemo, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import {
  IconCheck16,
  IconSquare16,
  IconTriangleExclamation16,
} from '@koobiq/react-icons';
import type { Meta, StoryObj } from '@storybook/react';

import { Highlight } from '../Highlight';
import { Provider } from '../Provider';

import { FilterBar } from './FilterBar';
import { buildFilterBarTree } from './pipes/treeOptions';
import type {
  FilterBarCustomPipe,
  FilterBarDatePreset,
  FilterBarFilter,
  FilterBarPipe,
  FilterBarPipeRegistry,
  FilterBarPipeRendererProps,
  FilterBarPipeTemplate,
  FilterBarSelectOption,
  FilterBarTreeNode,
} from './types';

const meta = {
  title: 'E2E/FilterBar',
  component: FilterBar,
  tags: ['!dev', '!manifest'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof FilterBar>;

export default meta;

type Story = StoryObj<typeof FilterBar>;

const DEV_DATA_OBJECT = {
  'No roles': 'value 0',
  'Management and Configuration': {
    Administrator: { value: 'value 1' },
    Operator: 'value 2',
    User: 'value 3',
  },
  'MP 10': {
    Administrator: 'value 4',
    Operator: 'value 5',
    User: 'value 6',
  },
  'Knowledge Base': {
    Administrator: 'value 7',
    Operator: 'value 8',
    User: 'value 9',
  },
};

const E2E_LONG_VALUE = {
  name: 'Source code and deployed web service application',
  id: '1',
  value: '1',
};

const LONG_OPTION_NAME =
  'Warning: additional information about the event that is far too long to be shown on a single line of the dropdown panel';

const OPTION_COLORS: Record<string, string> = {
  error: 'var(--kbq-icon-error)',
  warning: 'var(--kbq-icon-warning)',
  success: 'var(--kbq-icon-success)',
};

const buildOptions = (count: number, prefix = 'Option') =>
  Array.from({ length: count }, (_, index) => ({
    name: `${prefix} ${index + 1}`,
    id: `${index + 1}`,
    value: `${index + 1}`,
  }));

const makeFilter = (
  name: string,
  pipes: FilterBarPipe[],
  flags: Partial<
    Pick<FilterBarFilter, 'saved' | 'changed' | 'readonly' | 'disabled'>
  > = {}
): FilterBarFilter => ({
  name,
  pipes,
  saved: false,
  changed: false,
  readonly: false,
  disabled: false,
  ...flags,
});

const textPipe = (
  name: string,
  value: string | null,
  flags: Partial<FilterBarPipe> = {}
): FilterBarPipe => ({
  name,
  type: 'text',
  value,
  cleanable: false,
  removable: false,
  disabled: false,
  ...flags,
});

const DATE_TIME = new Date(2025, 11, 12, 10, 10, 10, 10);
const DATE_ISO = '2025-12-12T10:10:10.010Z';
const THREE_DAYS_BEFORE_ISO = '2025-12-09T10:10:10.010Z';

const buildStatesFilters = (
  locale: 'en-US' | 'ru-RU' = 'en-US'
): FilterBarFilter[] => {
  const selectStates: Array<[string, unknown, Partial<FilterBarPipe>]> = [
    ['required', { name: 'Option 1', id: '1', value: '1' }, {}],
    [
      'cleanable',
      { name: 'Option 1', id: '1', value: '1' },
      { cleanable: true },
    ],
    ['cleanable empty', null, { cleanable: true }],
    [
      'removable',
      { name: 'Option 1', id: '1', value: '1' },
      { removable: true },
    ],
    ['removable empty', null, { removable: true }],
    ['disabled', { name: 'Option 1', id: '1', value: '1' }, { disabled: true }],
    ['disabled empty', null, { disabled: true }],
  ];

  const multiStates: Array<[string, unknown, Partial<FilterBarPipe>]> = [
    [
      'required',
      [
        { name: 'Option 1', id: '1', value: '1' },
        { name: 'Option 2', id: '2', value: '2' },
      ],
      {},
    ],
    [
      'cleanable',
      [
        { name: 'Option 1', id: '1', value: '1' },
        { name: 'Option 2', id: '2', value: '2' },
      ],
      { cleanable: true },
    ],
    ['cleanable empty', null, { cleanable: true }],
    [
      'removable',
      [
        { name: 'Option 1', id: '1', value: '1' },
        { name: 'Option 2', id: '2', value: '2' },
      ],
      { removable: true },
    ],
    ['removable empty', null, { removable: true }],
    [
      'disabled',
      [
        { name: 'Option 1', id: '1', value: '1' },
        { name: 'Option 2', id: '2', value: '2' },
      ],
      { disabled: true },
    ],
    ['disabled empty', null, { disabled: true }],
  ];

  const range = { start: DATE_ISO, end: THREE_DAYS_BEFORE_ISO };

  const preset = {
    name: locale === 'ru-RU' ? 'Последний день' : 'Last day',
    start: { days: -1 },
    end: null,
  };

  const dateStates: Array<[string, unknown, Partial<FilterBarPipe>]> = [
    ['required', range, {}],
    ['cleanable', range, { cleanable: true }],
    ['cleanable empty', null, { cleanable: true }],
    ['removable', preset, { removable: true }],
    ['removable empty', null, { removable: true }],
    ['disabled', preset, { disabled: true }],
    ['disabled empty', null, { disabled: true }],
  ];

  const longName =
    'long-name,long-name,long-name,long-name,long-name,long-name,long-name,long-name,long-name';

  const longValue =
    'long-value,long-value,long-value,long-value,long-value,long-value,long-value,long-value,';

  const mapStates = (
    type: FilterBarPipe['type'],
    entries: Array<[string, unknown, Partial<FilterBarPipe>]>,
    id?: string,
    extra?: Partial<FilterBarPipe>
  ): FilterBarPipe[] =>
    entries.map(([name, value, flags]) => ({
      name,
      id,
      type,
      value,
      cleanable: false,
      removable: false,
      disabled: false,
      ...extra,
      ...flags,
    }));

  return [
    makeFilter('select', mapStates('select', selectStates, 'E2ESelect')),
    makeFilter(
      'multiSelect',
      mapStates('multiselect', multiStates, 'E2EMultiSelect')
    ),
    makeFilter('text', [
      textPipe(longName, 'value'),
      textPipe('name', longValue),
      textPipe(longName, longValue),
      textPipe('cleanable', 'value,', { cleanable: true }),
      textPipe('cleanable empty', null, { cleanable: true }),
      textPipe('removable', 'value', { removable: true }),
      textPipe('removable empty', null, { removable: true }),
      textPipe('disabled', 'value', { disabled: true }),
      textPipe('disabled empty', null, { disabled: true }),
    ]),
    makeFilter(
      'date',
      dateStates.map(([name, value, flags]) => ({
        name,
        type: 'date',
        value:
          name === 'required'
            ? { start: DATE_TIME, end: THREE_DAYS_BEFORE_ISO }
            : value,
        cleanable: false,
        removable: false,
        disabled: false,
        ...flags,
      })) as FilterBarPipe[]
    ),
    makeFilter(
      'datetime',
      dateStates.map(([name, value, flags]) => ({
        name,
        type: 'datetime',
        value,
        cleanable: false,
        removable: false,
        disabled: false,
        ...flags,
      })) as FilterBarPipe[]
    ),
    makeFilter(
      'tree-select',
      mapStates(
        'tree-select',
        selectStates.map(([n, v, f]) => [n, v ? 'value 0' : null, f]),
        'E2ETreeSelect'
      )
    ),
    makeFilter('multi-tree-select', [
      {
        name: 'required',
        id: 'E2EMultiTreeSelect',
        type: 'multi-tree-select',
        value: ['value 0'],
        search: true,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'cleanable',
        id: 'E2EMultiTreeSelect',
        type: 'multi-tree-select',
        value: ['value 2', 'value 3'],
        search: true,
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        name: 'cleanable empty',
        id: 'E2EMultiTreeSelect',
        type: 'multi-tree-select',
        value: null,
        search: true,
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        name: 'removable',
        id: 'E2EMultiTreeSelect',
        type: 'multi-tree-select',
        value: ['value 2', 'value 3'],
        search: true,
        cleanable: false,
        removable: true,
        disabled: false,
      },
      {
        name: 'removable empty',
        id: 'E2EMultiTreeSelect',
        type: 'multi-tree-select',
        value: null,
        search: true,
        cleanable: false,
        removable: true,
        disabled: false,
      },
      {
        name: 'disabled',
        id: 'E2EMultiTreeSelect',
        type: 'multi-tree-select',
        value: ['value 2', 'value 3'],
        search: true,
        cleanable: false,
        removable: false,
        disabled: true,
      },
      {
        name: 'disabled empty',
        id: 'E2EMultiTreeSelect',
        type: 'multi-tree-select',
        value: [],
        search: true,
        cleanable: false,
        removable: false,
        disabled: true,
      },
    ]),
    makeFilter('input', [
      {
        name: longName,
        type: 'input',
        value: 'value',
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'name',
        type: 'input',
        value: longValue,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'cleanable',
        type: 'input',
        value: 'value,',
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        name: 'cleanable empty',
        type: 'input',
        value: null,
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        name: 'removable',
        type: 'input',
        value: 'value',
        cleanable: false,
        removable: true,
        disabled: false,
      },
      {
        name: 'disabled',
        type: 'input',
        value: 'value',
        cleanable: true,
        removable: false,
        disabled: true,
      },
      {
        name: 'disabled empty',
        type: 'input',
        value: null,
        cleanable: true,
        removable: false,
        disabled: true,
      },
    ]),
  ];
};

const STATES_FILTERS_EN = buildStatesFilters('en-US');
const STATES_FILTERS_RU = buildStatesFilters('ru-RU');

const STATES_TEMPLATES = [
  {
    name: 'Select',
    id: 'E2ESelect',
    type: 'select',
    values: [
      { name: 'Option 1', id: '1', value: '1', caption: 'error' },
      { name: 'Option 2', id: '2', value: '2', caption: 'warning' },
      { name: 'Option 3', id: '3', value: '3', caption: 'success' },
      { name: 'Option 4', id: '4', value: '4', caption: 'error' },
      { name: 'Option 5', id: '5', value: '5', caption: 'warning' },
      { name: 'Option 6', id: '6', value: '6', caption: 'success' },
      { name: 'Option 7', id: '7', value: '7', caption: 'error' },
      { name: 'Option 8', id: '8', value: '8', caption: 'warning' },
      { name: 'Option 9', id: '9', value: '9', caption: 'success' },
      { name: 'Option 10', id: '10', value: '10', caption: 'error' },
    ] satisfies FilterBarSelectOption[],
    renderOption: (option: FilterBarSelectOption) => {
      const tone = OPTION_COLORS[option.caption ?? 'error'];

      return (
        <>
          <IconSquare16 style={{ color: tone }} /> {option.name}
        </>
      );
    },
    cleanable: false,
    removable: false,
    disabled: false,
  },
  {
    name: 'MultiSelect',
    id: 'E2EMultiSelect',
    type: 'multiselect',
    values: buildOptions(10).map((option, index) => ({
      ...option,
      caption: (['error', 'warning', 'success'] as const)[index % 3],
    })),
    renderOption: (option: FilterBarSelectOption) => {
      const tone = OPTION_COLORS[option.caption ?? 'error'];

      return (
        <>
          <IconSquare16 style={{ color: tone }} /> {option.name}
        </>
      );
    },
    cleanable: false,
    removable: true,
    disabled: false,
  },
  {
    name: 'TreeSelect',
    id: 'E2ETreeSelect',
    type: 'tree-select',
    values: buildFilterBarTree(DEV_DATA_OBJECT),
    cleanable: false,
    removable: false,
    disabled: false,
  },
  {
    name: 'MultiTreeSelect',
    id: 'E2EMultiTreeSelect',
    type: 'multi-tree-select',
    values: buildFilterBarTree(DEV_DATA_OBJECT),
    cleanable: false,
    removable: false,
    disabled: false,
  },
  {
    name: 'Input',
    id: 'E2EInput',
    type: 'input',
    cleanable: true,
    removable: false,
    disabled: false,
  },
] satisfies FilterBarPipeTemplate[];

const CAPTION_VALUES = [
  {
    name: LONG_OPTION_NAME,
    id: 'warning',
    value: 'warning',
    caption:
      'A caption long enough to need a second line of its own once the panel stops growing',
  },
  { name: 'Event: Action', id: 'action', value: 'action', caption: 'action' },
  {
    name: 'Event: Threat type',
    id: 'threat',
    value: 'threat',
    caption: 'category.generic',
  },
];

const CAPTION_TREE: FilterBarTreeNode[] = [
  {
    name: 'Event fields',
    value: 'event',
    caption: 'event',
    children: [
      {
        name: LONG_OPTION_NAME,
        value: 'warning',
        caption:
          'A caption long enough to need a second line of its own once the panel stops growing',
        children: null,
      },
      {
        name: 'Event: Action',
        value: 'action',
        caption: 'action',
        children: null,
      },
    ],
  },
];

type CustomTreeNode = FilterBarTreeNode & {
  icon?: 'check' | 'error';
  color?: 'success' | 'error';
  count?: number;
  children: CustomTreeNode[] | null;
};

const CUSTOM_TREE_DATA: CustomTreeNode[] = [
  {
    name: 'Installed',
    value: 'installed',
    icon: 'check',
    color: 'success',
    children: [
      { name: '4.3.0.269', value: '4.3.0.269', count: 0, children: null },
      { name: '5.0.0.0', value: '5.0.0.0', count: 210, children: null },
    ],
  },
  {
    name: 'Error',
    value: 'error',
    icon: 'error',
    color: 'error',
    children: [
      {
        name: 'The operating system of the active host is incompatible with the current agent version',
        value: 'incompatible-os',
        count: 789,
        children: null,
      },
      {
        name: 'Unspecified errors',
        value: 'unknown-error',
        count: 12345,
        children: null,
      },
    ],
  },
];

const CUSTOM_TREE_DATA_RU: CustomTreeNode[] = [
  {
    name: 'Установлен',
    value: 'installed',
    icon: 'check',
    color: 'success',
    children: [
      { name: '4.3.0.269', value: '4.3.0.269', count: 0, children: null },
      { name: '5.0.0.0', value: '5.0.0.0', count: 210, children: null },
    ],
  },
  {
    name: 'Ошибка',
    value: 'error',
    icon: 'error',
    color: 'error',
    children: [
      {
        name: 'Операционная система активного узла несовместима с текущей версией агента',
        value: 'incompatible-os',
        count: 789,
        children: null,
      },
      {
        name: 'Ошибки неопределенного характера',
        value: 'unknown-error',
        count: 12345,
        children: null,
      },
    ],
  },
];

const readParams = () => new URLSearchParams(window.location.search);

const getFixtureLocale = (): 'en-US' | 'ru-RU' =>
  readParams().get('locale') === 'ru-RU' ? 'ru-RU' : 'en-US';

const Fixture = ({ children }: { children: ReactNode }) => (
  <Provider locale={getFixtureLocale()}>{children}</Provider>
);

const fixtureHostStyle: CSSProperties = { display: 'block', padding: 8 };

const targetStyle = (
  width: number | string,
  height?: number
): CSSProperties => ({
  ...(typeof width === 'number' ? { width } : { width }),
  ...(height === undefined ? {} : { height }),
});

export const States: Story = {
  render: () => {
    const filters =
      getFixtureLocale() === 'ru-RU' ? STATES_FILTERS_RU : STATES_FILTERS_EN;

    return (
      <Fixture>
        <div data-testid="e2eScreenshotTarget">
          {filters.map((filter, index) => (
            <Fragment key={filter.name}>
              <FilterBar
                disableStateSaving
                pipeTemplates={STATES_TEMPLATES}
                filter={filter}
                retainAllSelectedValues={
                  index === 1 || index === 5 ? false : undefined
                }
                add={{}}
                reset={{}}
              />
              {index < filters.length - 1 && <br />}
            </Fragment>
          ))}
        </div>
      </Fixture>
    );
  },
};

export const Filters: Story = {
  render: () => {
    const pipeTemplates = [
      {
        name: 'Text',
        type: 'text',
        cleanable: false,
        removable: false,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    const savedFilters: FilterBarFilter[] = [
      makeFilter('saved', [], { saved: true }),
    ];

    const states: Array<FilterBarFilter | null> = [
      null,
      makeFilter('changed', [textPipe('pipe', 'value')], { changed: true }),
      makeFilter('saved', [textPipe('pipe', 'value')], { saved: true }),
      makeFilter('saved and changed', [textPipe('pipe', 'value')], {
        saved: true,
        changed: true,
      }),
    ];

    return (
      <Fixture>
        <div data-testid="e2eScreenshotTarget">
          {states.map((filter) => (
            <Fragment key={filter?.name ?? 'empty'}>
              <FilterBar
                disableStateSaving
                pipeTemplates={pipeTemplates}
                filter={filter}
                filters={{ items: savedFilters }}
                add={{}}
              />
              <br />
            </Fragment>
          ))}
        </div>
      </Fixture>
    );
  },
};

export const OptionCaption: Story = {
  render: () => {
    const pipeTemplates = [
      {
        name: 'Truncated',
        id: 'E2eCaptionTruncated',
        type: 'multiselect',
        values: CAPTION_VALUES,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'Multiline',
        id: 'E2eCaptionMultiline',
        type: 'multiselect',
        values: CAPTION_VALUES,
        multilineOptions: true,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'Select',
        id: 'E2eCaptionSelect',
        type: 'select',
        values: CAPTION_VALUES,
        multilineOptions: true,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'Tree truncated',
        id: 'E2eCaptionTreeTruncated',
        type: 'tree-select',
        values: CAPTION_TREE,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'Tree custom',
        id: 'E2eCaptionTreeCustom',
        type: 'tree-select',
        values: CAPTION_TREE,
        multilineOptions: true,
        renderOption: (node: FilterBarSelectOption | FilterBarTreeNode) => (
          <>
            <div className="e2e-custom-tree-option">{node.name}</div>
            <div className="kbq-option-caption">{node.caption}</div>
          </>
        ),
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'Multi tree',
        id: 'E2eCaptionMultiTree',
        type: 'multi-tree-select',
        values: CAPTION_TREE,
        multilineOptions: true,
        cleanable: false,
        removable: false,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    const filter = makeFilter('', [
      {
        name: 'Truncated',
        id: 'E2eCaptionTruncated',
        type: 'multiselect',
        value: null,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'Multiline',
        id: 'E2eCaptionMultiline',
        type: 'multiselect',
        value: null,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'Select',
        id: 'E2eCaptionSelect',
        type: 'select',
        value: null,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'Tree truncated',
        id: 'E2eCaptionTreeTruncated',
        type: 'tree-select',
        value: null,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'Tree custom',
        id: 'E2eCaptionTreeCustom',
        type: 'tree-select',
        value: null,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'Multi tree',
        id: 'E2eCaptionMultiTree',
        type: 'multi-tree-select',
        value: null,
        cleanable: false,
        removable: false,
        disabled: false,
      },
    ]);

    return (
      <Fixture>
        <div data-testid="e2eFilterBarOptionCaption" style={fixtureHostStyle}>
          <div data-testid="e2eScreenshotTarget" style={targetStyle(1000, 240)}>
            <FilterBar
              disableStateSaving
              pipeTemplates={pipeTemplates}
              defaultFilter={filter}
            />
          </div>
        </div>
      </Fixture>
    );
  },
};

export const PipeFill: Story = {
  render: () => {
    const values = [
      { name: 'Option 1', id: '1', value: 'value1' },
      { name: 'Option 2', id: '2', value: 'value2' },
      { name: 'Option 3', id: '3', value: 'value3' },
    ];

    const pipeTemplates = [
      {
        name: 'Select',
        id: 'E2ePipeFillSelect',
        type: 'select',
        values,
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        name: 'MultiSelect',
        id: 'E2ePipeFillMultiSelect',
        type: 'multiselect',
        values,
        cleanable: true,
        removable: false,
        disabled: false,
      },
      {
        name: 'Persistent',
        id: 'E2ePipeFillPersistent',
        type: 'select',
        values,
        cleanable: true,
        removable: true,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    return (
      <Fixture>
        <div
          data-testid="e2eFilterBarPipeFill"
          style={{ display: 'block', padding: 8, minHeight: 200 }}
        >
          <div data-testid="e2eScreenshotTarget" style={{ width: 600 }}>
            <FilterBar
              disableStateSaving
              pipeTemplates={pipeTemplates}
              defaultFilter={makeFilter('', [
                {
                  name: 'Select',
                  id: 'E2ePipeFillSelect',
                  type: 'select',
                  value: values[0],
                  cleanable: true,
                  removable: false,
                  disabled: false,
                },
                {
                  name: 'MultiSelect',
                  id: 'E2ePipeFillMultiSelect',
                  type: 'multiselect',
                  value: null,
                  cleanable: true,
                  removable: false,
                  disabled: false,
                },
                {
                  name: 'Persistent',
                  id: 'E2ePipeFillPersistent',
                  type: 'select',
                  value: values[1],
                  cleanable: true,
                  removable: true,
                  disabled: false,
                },
              ])}
            />
          </div>
        </div>
      </Fixture>
    );
  },
};

export const NoOptions: Story = {
  render: () => {
    const pipeTemplates = [
      {
        name: 'Tenant',
        id: 'E2eNoOptionsSelect',
        type: 'select',
        values: [],
        cleanable: false,
        removable: true,
        disabled: false,
      },
      {
        name: 'MultiSelect',
        id: 'E2eNoOptionsMultiSelect',
        type: 'multiselect',
        values: [],
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'TreeSelect',
        id: 'E2eNoOptionsTreeSelect',
        type: 'tree-select',
        values: [],
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'MultiTreeSelect',
        id: 'E2eNoOptionsMultiTreeSelect',
        type: 'multi-tree-select',
        values: [],
        cleanable: false,
        removable: false,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    const filter = makeFilter('', [
      {
        name: 'Tenant',
        id: 'E2eNoOptionsSelect',
        type: 'select',
        value: null,
        search: true,
        cleanable: false,
        removable: true,
        disabled: false,
      },
      {
        name: 'MultiSelect',
        id: 'E2eNoOptionsMultiSelect',
        type: 'multiselect',
        value: null,
        search: true,
        selectAll: true,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'TreeSelect',
        id: 'E2eNoOptionsTreeSelect',
        type: 'tree-select',
        value: null,
        search: true,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'MultiTreeSelect',
        id: 'E2eNoOptionsMultiTreeSelect',
        type: 'multi-tree-select',
        value: null,
        search: true,
        selectAll: true,
        cleanable: false,
        removable: false,
        disabled: false,
      },
    ]);

    return (
      <Fixture>
        <div data-testid="e2eFilterBarNoOptions" style={fixtureHostStyle}>
          <div data-testid="e2eScreenshotTarget" style={targetStyle(720, 160)}>
            <FilterBar
              disableStateSaving
              pipeTemplates={pipeTemplates}
              defaultFilter={filter}
            />
          </div>
        </div>
      </Fixture>
    );
  },
};

export const DateWithoutValues: Story = {
  render: () => {
    const pipeTemplates = [
      {
        name: 'Date',
        id: 'E2eDateWithoutValues',
        type: 'date',
        cleanable: false,
        removable: false,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    return (
      <Fixture>
        <div
          data-testid="e2eFilterBarDateWithoutValues"
          style={fixtureHostStyle}
        >
          <div data-testid="e2eScreenshotTarget" style={targetStyle(360, 520)}>
            <FilterBar
              disableStateSaving
              pipeTemplates={pipeTemplates}
              defaultFilter={makeFilter('', [
                {
                  name: 'Date',
                  id: 'E2eDateWithoutValues',
                  type: 'date',
                  value: {
                    start: '2025-03-10T00:00:00',
                    end: '2025-03-14T00:00:00',
                  },
                  cleanable: false,
                  removable: false,
                  disabled: false,
                },
              ])}
            />
          </div>
        </div>
      </Fixture>
    );
  },
};

export const DateWithHint: Story = {
  render: () => {
    const pipeTemplates = [
      {
        name: 'Date',
        id: 'E2eDateWithHint',
        type: 'date',
        cleanable: false,
        removable: false,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    return (
      <Fixture>
        <div data-testid="e2eFilterBarDateWithHint" style={fixtureHostStyle}>
          <div data-testid="e2eScreenshotTarget" style={targetStyle(360, 560)}>
            <FilterBar
              disableStateSaving
              pipeTemplates={pipeTemplates}
              defaultFilter={makeFilter('', [
                {
                  name: 'Date',
                  id: 'E2eDateWithHint',
                  type: 'date',
                  value: {
                    start: '2025-03-14T00:00:00',
                    end: '2025-03-10T00:00:00',
                  },
                  cleanable: false,
                  removable: false,
                  disabled: false,
                },
              ])}
            />
          </div>
        </div>
      </Fixture>
    );
  },
};

export const CustomTreeValue: Story = {
  render: function Render() {
    const isRu = getFixtureLocale() === 'ru-RU';
    const pipeName = isRu ? 'Состояние' : 'Status';
    const treeData = isRu ? CUSTOM_TREE_DATA_RU : CUSTOM_TREE_DATA;
    const [multiline, setMultiline] = useState(true);

    const pipeTemplates = useMemo(
      () =>
        [
          {
            name: pipeName,
            id: 'E2eMultiTreeSelectValueTemplate',
            type: 'multi-tree-select',
            values: treeData,
            panelMaxHeight: 480,
            multilineOptions: multiline,
            renderOption: (
              node: FilterBarSelectOption | FilterBarTreeNode,
              query?: string | null
            ) => {
              const custom = node as CustomTreeNode;

              return (
                <div
                  className="e2e-custom-tree-node"
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 'var(--kbq-size-s)',
                    width: '100%',
                    minWidth: 0,
                  }}
                >
                  {custom.icon === 'check' && (
                    <IconCheck16
                      className="e2e-filter-bar-multi-tree-select-value-template__icon"
                      aria-hidden
                      style={{
                        flex: '0 0 auto',
                        color: 'var(--kbq-icon-success)',
                      }}
                    />
                  )}
                  {custom.icon === 'error' && (
                    <IconTriangleExclamation16
                      className="e2e-filter-bar-multi-tree-select-value-template__icon"
                      aria-hidden
                      style={{
                        flex: '0 0 auto',
                        color: 'var(--kbq-icon-error)',
                      }}
                    />
                  )}
                  <span
                    className="e2e-filter-bar-multi-tree-select-value-template__name"
                    style={{
                      flex: '1 1 auto',
                      minWidth: 0,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    <Highlight text={custom.name} query={query ?? ''} />
                  </span>
                  {custom.count !== undefined && (
                    <span
                      className="e2e-filter-bar-multi-tree-select-value-template__count"
                      style={{
                        flex: '0 0 auto',
                        marginInlineStart: 'auto',
                        color: 'var(--kbq-foreground-contrast-secondary)',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {custom.count}
                    </span>
                  )}
                </div>
              );
            },
            cleanable: false,
            removable: false,
            disabled: false,
          },
        ] satisfies FilterBarPipeTemplate[],
      [multiline, pipeName, treeData]
    );

    return (
      <Fixture>
        <div
          data-testid="e2eFilterBarMultiTreeSelectValueTemplate"
          style={{ padding: 8 }}
        >
          <div
            data-testid="e2eScreenshotTarget"
            style={{ width: 380, height: 600 }}
          >
            <FilterBar
              disableStateSaving
              style={{ width: 320 }}
              pipeTemplates={pipeTemplates}
              defaultFilter={makeFilter('', [
                {
                  name: pipeName,
                  id: 'E2eMultiTreeSelectValueTemplate',
                  type: 'multi-tree-select',
                  value: null,
                  search: true,
                  selectAll: true,
                  cleanable: false,
                  removable: false,
                  disabled: false,
                },
              ])}
            />
          </div>
          <button
            type="button"
            data-testid="e2eMultilineOptionsToggle"
            onClick={() => setMultiline((v) => !v)}
          >
            Toggle multiline options
          </button>
        </div>
      </Fixture>
    );
  },
};

export const SelectAllCounter: Story = {
  render: () => {
    const pipeTemplates = [
      {
        name: 'MultiSelect',
        id: 'E2eSelectAllCounterMultiSelect',
        type: 'multiselect',
        values: Array.from({ length: 8 }, (_, i) => ({
          name: `Option #${i}`,
          id: i.toString(),
          value: i.toString(),
        })),
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'MultiTreeSelect',
        id: 'E2eSelectAllCounterMultiTreeSelect',
        type: 'multi-tree-select',
        values: buildFilterBarTree(DEV_DATA_OBJECT),
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'Without Counter',
        id: 'E2eSelectAllCounterOff',
        type: 'multiselect',
        values: Array.from({ length: 8 }, (_, i) => ({
          name: `Item #${i}`,
          id: i.toString(),
          value: i.toString(),
        })),
        cleanable: false,
        removable: false,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    return (
      <Fixture>
        <div
          data-testid="e2eFilterBarSelectAllCounter"
          style={fixtureHostStyle}
        >
          <div data-testid="e2eScreenshotTarget" style={targetStyle(720, 560)}>
            <FilterBar
              disableStateSaving
              pipeTemplates={pipeTemplates}
              defaultFilter={makeFilter('', [
                {
                  name: 'MultiSelect',
                  id: 'E2eSelectAllCounterMultiSelect',
                  type: 'multiselect',
                  value: null,
                  search: true,
                  selectAll: true,
                  selectAllCounter: true,
                  cleanable: false,
                  removable: false,
                  disabled: false,
                },
                {
                  name: 'MultiTreeSelect',
                  id: 'E2eSelectAllCounterMultiTreeSelect',
                  type: 'multi-tree-select',
                  value: null,
                  search: true,
                  selectAll: true,
                  selectAllCounter: true,
                  cleanable: false,
                  removable: false,
                  disabled: false,
                },
                {
                  name: 'Without Counter',
                  id: 'E2eSelectAllCounterOff',
                  type: 'multiselect',
                  value: null,
                  search: true,
                  selectAll: true,
                  cleanable: false,
                  removable: false,
                  disabled: false,
                },
              ])}
            />
          </div>
        </div>
      </Fixture>
    );
  },
};

export const PipeTruncation: Story = {
  render: () => {
    const pipeTemplates = [
      {
        name: 'Text',
        type: 'text',
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'MultiSelect',
        id: 'E2ELongValue',
        type: 'multiselect',
        values: [E2E_LONG_VALUE],
        cleanable: false,
        removable: true,
        disabled: false,
      },
      {
        name: 'Input',
        id: 'E2EInput',
        type: 'input',
        cleanable: false,
        removable: false,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    return (
      <Fixture>
        <div data-testid="e2eFilterBarPipeTruncation">
          <div data-testid="e2eScreenshotTarget">
            <FilterBar
              disableStateSaving
              pipeTemplates={pipeTemplates}
              defaultFilter={makeFilter(
                'A very long name for the saved filter entry that definitely exceeds the maximum width',
                [
                  textPipe(
                    'Very long name of this filter',
                    'and an equally long filter value'
                  ),
                  {
                    name: 'Type',
                    id: 'E2ELongValue',
                    type: 'multiselect',
                    value: [E2E_LONG_VALUE],
                    cleanable: false,
                    removable: true,
                    disabled: false,
                  },
                  {
                    name: 'Search',
                    id: 'E2EInput',
                    type: 'input',
                    value: null,
                    cleanable: false,
                    removable: false,
                    disabled: false,
                  },
                ],
                { saved: true }
              )}
              filters={{ items: [] }}
            />
          </div>
        </div>
      </Fixture>
    );
  },
};

export const PanelMaxHeight: Story = {
  render: () => {
    const pipeTemplates = [
      {
        name: 'Select 8',
        id: 'E2ESelectEightOptions',
        type: 'select',
        values: buildOptions(8),
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'Select 9',
        id: 'E2ESelectNineOptions',
        type: 'select',
        values: buildOptions(9),
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'MultiSelect',
        id: 'E2EMultiSelectCappedHeight',
        type: 'multiselect',
        values: buildOptions(30),
        panelMaxHeight: 192,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'TreeSelect',
        id: 'E2ETreeSelectCappedHeight',
        type: 'tree-select',
        values: buildFilterBarTree(DEV_DATA_OBJECT),
        panelMaxHeight: 128,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'MultiTreeSelect',
        id: 'E2EMultiTreeSelectDefaultHeight',
        type: 'multi-tree-select',
        values: buildFilterBarTree(DEV_DATA_OBJECT),
        cleanable: false,
        removable: false,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    return (
      <Fixture>
        <div data-testid="e2eFilterBarPanelMaxHeight">
          <FilterBar
            disableStateSaving
            pipeTemplates={pipeTemplates}
            defaultFilter={makeFilter('panelMaxHeight', [
              {
                name: 'Select 8',
                id: 'E2ESelectEightOptions',
                type: 'select',
                value: null,
                cleanable: false,
                removable: false,
                disabled: false,
              },
              {
                name: 'Select 9',
                id: 'E2ESelectNineOptions',
                type: 'select',
                value: null,
                cleanable: false,
                removable: false,
                disabled: false,
              },
              {
                name: 'MultiSelect',
                id: 'E2EMultiSelectCappedHeight',
                type: 'multiselect',
                value: null,
                cleanable: false,
                removable: false,
                disabled: false,
              },
              {
                name: 'TreeSelect',
                id: 'E2ETreeSelectCappedHeight',
                type: 'tree-select',
                value: null,
                cleanable: false,
                removable: false,
                disabled: false,
              },
              {
                name: 'MultiTreeSelect',
                id: 'E2EMultiTreeSelectDefaultHeight',
                type: 'multi-tree-select',
                value: null,
                cleanable: false,
                removable: false,
                disabled: false,
              },
            ])}
          />
        </div>
      </Fixture>
    );
  },
};

export const ResetHeight: Story = {
  render: function Render() {
    const [showReset, setShowReset] = useState(false);
    const values = [{ name: 'Option 1', id: '1' }];

    const pipeTemplates = [
      {
        name: 'Select',
        id: 'E2ESelectResetHeight',
        type: 'select',
        values,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'MultiSelect',
        id: 'E2EMultiSelectResetHeight',
        type: 'multiselect',
        values,
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'TreeSelect',
        id: 'E2ETreeSelectResetHeight',
        type: 'tree-select',
        values: buildFilterBarTree(DEV_DATA_OBJECT),
        cleanable: false,
        removable: false,
        disabled: false,
      },
      {
        name: 'MultiTreeSelect',
        id: 'E2EMultiTreeSelectResetHeight',
        type: 'multi-tree-select',
        values: buildFilterBarTree(DEV_DATA_OBJECT),
        cleanable: false,
        removable: false,
        disabled: false,
      },
    ] satisfies FilterBarPipeTemplate[];

    return (
      <Fixture>
        <div data-testid="e2eFilterBarResetHeight">
          <FilterBar
            disableStateSaving
            data-testid="e2eFilterBarResetHeightBar"
            pipeTemplates={pipeTemplates}
            defaultFilter={makeFilter(
              'Filter',
              [
                {
                  name: 'Select',
                  id: 'E2ESelectResetHeight',
                  type: 'select',
                  value: values[0],
                  cleanable: false,
                  removable: false,
                  disabled: false,
                },
                {
                  name: 'MultiSelect',
                  id: 'E2EMultiSelectResetHeight',
                  type: 'multiselect',
                  value: null,
                  cleanable: false,
                  removable: false,
                  disabled: false,
                },
                {
                  name: 'TreeSelect',
                  id: 'E2ETreeSelectResetHeight',
                  type: 'tree-select',
                  value: null,
                  cleanable: false,
                  removable: false,
                  disabled: false,
                },
                {
                  name: 'MultiTreeSelect',
                  id: 'E2EMultiTreeSelectResetHeight',
                  type: 'multi-tree-select',
                  value: null,
                  cleanable: false,
                  removable: false,
                  disabled: false,
                },
              ],
              { changed: true }
            )}
            add={{}}
            reset={showReset ? {} : undefined}
          />
          <button
            type="button"
            data-testid="e2eShowReset"
            onClick={() => setShowReset(true)}
          >
            Show reset
          </button>
        </div>
      </Fixture>
    );
  },
};

const ColorPipe = ({ pipe, label, onChange }: FilterBarPipeRendererProps) => (
  <div data-slot="custom-color-pipe">
    <button
      type="button"
      aria-label={`Color: ${label}`}
      onClick={() => onChange('#ff0000')}
    >
      {label}: {String(pipe.value ?? 'none')}
    </button>
  </div>
);

export const Interaction: Story = {
  render: function Render() {
    const params = readParams();

    const [savedItems, setSavedItems] = useState<FilterBarFilter[]>([
      makeFilter('saved', [textPipe('pipe', 'value')], { saved: true }),
    ]);

    const [lastEvent, setLastEvent] = useState('');

    const [customFilter, setCustomFilter] = useState<FilterBarFilter>(
      makeFilter('custom', [
        {
          name: 'Color',
          type: 'color',
          value: null,
          cleanable: false,
          removable: false,
          disabled: false,
        } as FilterBarCustomPipe,
      ])
    );

    const pipeTemplates = useMemo(
      () =>
        [
          {
            name: 'Readonly',
            type: 'readonly',
            cleanable: true,
            removable: false,
            disabled: false,
          },
          {
            name: 'Text',
            id: 'text',
            type: 'text',
            cleanable: true,
            removable: true,
            disabled: false,
          },
          {
            name: 'Input',
            id: 'input',
            type: 'input',
            cleanable: true,
            removable: false,
            disabled: false,
            debounceTime: 50,
          },
          {
            name: 'Select',
            id: 'select',
            type: 'select',
            values: buildOptions(3),
            cleanable: true,
            removable: false,
            disabled: false,
          },
          {
            name: 'Multi',
            id: 'multi',
            type: 'multiselect',
            values: buildOptions(4),
            lockedValues: [{ name: 'Option 1', id: '1' }],
            selectAll: true,
            selectAllCounter: true,
            search: true,
            cleanable: true,
            removable: false,
            disabled: false,
          },
          {
            name: 'Tree',
            id: 'tree',
            type: 'tree-select',
            values: buildFilterBarTree(DEV_DATA_OBJECT),
            cleanable: true,
            removable: true,
            disabled: false,
          },
          {
            name: 'Date',
            id: 'date',
            type: 'date',
            values: [
              { name: 'Today', start: { days: 0 } },
            ] satisfies FilterBarDatePreset[],
            cleanable: true,
            removable: false,
            disabled: false,
          },
          {
            name: 'DateTime',
            id: 'datetime',
            type: 'datetime',
            cleanable: true,
            removable: false,
            disabled: false,
          },
        ] satisfies FilterBarPipeTemplate[],
      []
    );

    const registry: FilterBarPipeRegistry = useMemo(
      () => new Map([['color', ColorPipe]]),
      []
    );

    return (
      <Fixture>
        <div
          data-testid="interaction-harness"
          style={{
            position:
              params.get('transformPortal') === '1' ? 'relative' : undefined,
            transform:
              params.get('transformPortal') === '1'
                ? 'translateZ(0)'
                : undefined,
            padding: 24,
            minHeight: 900,
          }}
        >
          <FilterBar
            stateSavingKey={
              params.get('persist') === '1'
                ? 'e2e-filter-bar-interaction'
                : undefined
            }
            disableStateSaving={params.get('persist') !== '1'}
            pipeTemplates={pipeTemplates}
            defaultFilter={makeFilter('Interaction', [
              {
                name: 'Readonly',
                type: 'readonly',
                value: 'fixed',
                cleanable: true,
                removable: false,
                disabled: false,
              },
              {
                name: 'Text',
                id: 'text',
                type: 'text',
                value: 'initial text',
                cleanable: true,
                removable: true,
                disabled: false,
              },
              {
                name: 'Input',
                id: 'input',
                type: 'input',
                value: null,
                cleanable: true,
                removable: false,
                disabled: false,
                debounceTime: 50,
              },
              {
                name: 'Select',
                id: 'select',
                type: 'select',
                value: null,
                cleanable: true,
                removable: false,
                disabled: false,
              },
              {
                name: 'Multi',
                id: 'multi',
                type: 'multiselect',
                value: null,
                search: true,
                selectAll: true,
                selectAllCounter: true,
                cleanable: true,
                removable: false,
                disabled: false,
              },
              {
                name: 'Tree',
                id: 'tree',
                type: 'tree-select',
                value: null,
                cleanable: true,
                removable: true,
                disabled: false,
              },
              {
                name: 'Date',
                id: 'date',
                type: 'date',
                value: null,
                cleanable: true,
                removable: false,
                disabled: false,
              },
              {
                name: 'DateTime',
                id: 'datetime',
                type: 'datetime',
                value: {
                  start: '2025-03-10T10:30:00',
                  end: '2025-03-10T12:45:00',
                },
                cleanable: true,
                removable: false,
                disabled: false,
              },
            ])}
            filters={{
              items: savedItems,
              onSave: (event) => {
                setLastEvent(`save:${event.status}`);

                window.setTimeout(() => {
                  setSavedItems((items) =>
                    event.status === 'newFilter'
                      ? [
                          ...items,
                          { ...event.filter, saved: true, changed: false },
                        ]
                      : items.map((item) =>
                          item.name === event.filter.name
                            ? { ...event.filter, saved: true, changed: false }
                            : item
                        )
                  );

                  event.filterBar.filterSavedSuccessfully();
                }, 20);
              },
              onRemoveFilter: (filter) => {
                setSavedItems((items) =>
                  items.filter((item) => item.name !== filter.name)
                );

                setLastEvent(`remove:${filter.name}`);
              },
              onResetFilterChanges: () => setLastEvent('reset-changes'),
            }}
            add={{}}
            reset={{}}
            refresher
            search={
              <input
                type="search"
                aria-label="Bar search"
                data-testid="bar-search"
              />
            }
          />
          <output data-testid="last-event">{lastEvent}</output>
          <hr />
          <FilterBar
            disableStateSaving
            pipeRegistry={registry}
            defaultFilter={customFilter}
            onFilterChange={(next) => {
              if (next) setCustomFilter(next);
            }}
            add={{}}
          />
        </div>
      </Fixture>
    );
  },
};
