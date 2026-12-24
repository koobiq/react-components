import { useState } from 'react';
import type { ReactElement } from 'react';

import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Provider } from '../Provider';

import { FilterBar } from './FilterBar';
import { defaultFilterBarPipes } from './pipeRegistry';
import {
  buildFilterBarTree,
  filterTree,
  getTreeTriggerCount,
  indexTree,
  toggleTreeNode,
} from './pipes/treeOptions';
import type {
  FilterBarFilter,
  FilterBarPipe,
  FilterBarPipeTemplate,
  FilterBarSelectOption,
  FilterBarTreeNode,
} from './types';

const DEV_DATA_OBJECT = {
  'No roles': 'value 0',
  'Management and Configuration': {
    Administrator: 'value 1',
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

const createTree = (): FilterBarTreeNode[] =>
  buildFilterBarTree(DEV_DATA_OBJECT, 0);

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
    id: 'roles',
    type: 'multi-tree-select',
    name: 'Roles',
    value: null,
    cleanable: false,
    removable: false,
    disabled: false,
    ...overrides,
  }) as FilterBarPipe;

const createTemplate = (
  overrides: Partial<FilterBarPipeTemplate> = {}
): FilterBarPipeTemplate =>
  ({
    id: 'roles',
    type: 'multi-tree-select',
    name: 'Roles',
    cleanable: false,
    removable: false,
    disabled: false,
    values: createTree(),
    ...overrides,
  }) as FilterBarPipeTemplate;

const renderBar = (
  ui: ReactElement,
  locale = 'en-US'
): ReturnType<typeof render> =>
  render(<Provider locale={locale}>{ui}</Provider>);

const getTree = (): HTMLElement => screen.getByRole('treegrid');

const getRows = (): HTMLElement[] =>
  within(getTree())
    .getAllByRole('row')
    .filter((row) => row.hasAttribute('data-key'));

const getRow = (name: string | RegExp): HTMLElement =>
  within(getTree()).getByRole('row', { name });

const getFirstRow = (name: string | RegExp): HTMLElement =>
  within(getTree()).getAllByRole('row', { name })[0]!;

const queryRow = (name: string | RegExp): HTMLElement | null =>
  within(getTree()).queryByRole('row', { name });

const getRowMark = (row: HTMLElement): HTMLElement => {
  const mark = row.querySelector<HTMLElement>(
    '[data-slot="filter-bar-option-mark"]'
  );

  if (!mark) throw new Error('Row option mark not found');

  return mark;
};

describe('Tree option helpers', () => {
  it('builds branches from non-null objects without a truthy value and keeps raw leaves', () => {
    const nodes = buildFilterBarTree(
      {
        Group: { Leaf: 1, Zero: 0 },
        Flag: false,
        TruthyValue: { value: 'kept', nested: 2 },
        Nothing: null,
      },
      0
    );

    expect(nodes[0]).toEqual({
      name: 'Group',
      value: { Leaf: 1, Zero: 0 },
      children: [
        { name: 'Leaf', value: 1, children: null },
        { name: 'Zero', value: 0, children: null },
      ],
    });

    expect(nodes[1]).toEqual({ name: 'Flag', value: false, children: null });
    expect(nodes[2]?.children).toBeNull();
    expect(nodes[3]).toEqual({ name: 'Nothing', value: null, children: null });
  });

  it('indexes branches, leaves, parents and strict values, and filters whole queries without unrelated descendants', () => {
    const nodes: FilterBarTreeNode[] = [
      {
        name: 'Events',
        value: 'events',
        caption: 'category.events',
        children: [
          {
            name: 'Threat type',
            value: 'threat',
            caption: 'category.generic',
            children: null,
          },
          { name: 'Action', value: 'action', children: null },
        ],
      },
      {
        name: 'Nullable group',
        value: 'nullable',
        children: [{ name: 'Deep', value: 'deep', children: null }],
      },
    ];

    const index = indexTree(nodes);

    expect(index.entries).toHaveLength(5);
    expect(index.leafKeys.size).toBe(3);
    expect(index.branchKeys.size).toBe(2);

    // Whole query, case-insensitive, not word-by-word and not diacritic-folded.
    const byCaption = filterTree(index, 'CATEGORY.GENERIC', true);

    expect(byCaption.matchedKeys.size).toBe(1);
    expect(byCaption.visibleKeys?.size).toBe(2);
    expect(byCaption.expandedKeys?.size).toBe(1);

    expect(filterTree(index, 'category.generic', false).matchedKeys.size).toBe(
      0
    );

    expect(filterTree(index, 'Threat type', true).visibleKeys?.size).toBe(2);

    // A matching branch does not pull in non-matching descendants.
    const branchMatch = filterTree(index, 'events', true);

    expect(branchMatch.matchedKeys.size).toBe(1);
    expect(branchMatch.visibleKeys?.size).toBe(1);

    // null matches the literal text "null"; '' ends the search.
    const nullQuery = filterTree(index, null, true);

    expect(nullQuery.visibleKeys?.size).toBe(1);
    expect(filterTree(index, '', true).visibleKeys).toBeNull();

    // Trigger counts exclude locked nodes and collapse fully selected branches.
    const threatKey = index.keysForStrictValue('threat')[0]!;
    const actionKey = index.keysForStrictValue('action')[0]!;
    const eventsKey = index.keysForStrictValue('events')[0]!;

    expect(
      getTreeTriggerCount(
        index,
        new Set([eventsKey, threatKey, actionKey]),
        new Set(),
        'leaves'
      )
    ).toBe(2);

    expect(
      getTreeTriggerCount(
        index,
        new Set([eventsKey, threatKey, actionKey]),
        new Set(),
        'branches'
      )
    ).toBe(1);

    expect(
      getTreeTriggerCount(
        index,
        new Set([threatKey, actionKey]),
        new Set(),
        'branches'
      )
    ).toBe(1);

    expect(
      getTreeTriggerCount(index, new Set([eventsKey]), new Set(), 'branches')
    ).toBe(1);

    // A selected parent does not count again on top of a partially selected child.
    expect(
      getTreeTriggerCount(
        index,
        new Set([eventsKey, threatKey]),
        new Set(),
        'branches'
      )
    ).toBe(1);

    expect(
      getTreeTriggerCount(
        index,
        new Set([threatKey, actionKey]),
        new Set([threatKey]),
        'leaves'
      )
    ).toBe(1);
  });

  it('indexes and toggles the complete descendant set across nesting levels', () => {
    const nodes: FilterBarTreeNode[] = [
      {
        name: 'Root',
        value: 'root',
        children: [
          {
            name: 'Branch',
            value: 'branch',
            children: [{ name: 'Leaf', value: 'leaf', children: null }],
          },
        ],
      },
    ];

    const index = indexTree(nodes);

    const rootKey = index.keysForStrictValue('root')[0]!;
    const branchKey = index.keysForStrictValue('branch')[0]!;
    const leafKey = index.keysForStrictValue('leaf')[0]!;

    expect(index.descendantKeysByKey.get(rootKey)).toEqual([
      branchKey,
      leafKey,
    ]);

    const toggled = toggleTreeNode(index, new Set(), new Set(), rootKey);

    expect(toggled.has(branchKey)).toBe(true);
    expect(toggled.has(leafKey)).toBe(true);
  });

  it('excludes locked keys from the default trigger count', () => {
    const index = indexTree(createTree());

    const [firstKey, secondKey] = index.entries;

    expect(
      getTreeTriggerCount(
        index,
        new Set([firstKey?.key, secondKey?.key]),
        new Set([firstKey?.key])
      )
    ).toBe(1);
  });
});

describe('Tree select and multi-tree-select pipes', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('registers the built-in tree-select and multi-tree-select renderers', () => {
    expect(defaultFilterBarPipes.get('tree-select')).toBeDefined();
    expect(defaultFilterBarPipes.get('multi-tree-select')).toBeDefined();
  });

  it('branch check cascades and partial selection is mixed', async () => {
    const user = userEvent.setup();
    const values = createTree();
    const pipe = createPipe({ selectAll: true });
    const onChangePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[createTemplate({ values })]}
        onChangePipe={onChangePipe}
      />
    );

    await user.click(screen.getByRole('button', { name: /Roles/ }));

    const branch = getRow('Management and Configuration');

    await user.click(branch);

    expect(pipe.value).toEqual(
      expect.arrayContaining([
        'value 1',
        'value 2',
        'value 3',
        DEV_DATA_OBJECT['Management and Configuration'],
      ])
    );

    expect(getRowMark(branch)).toHaveAttribute('data-selected');
    expect(getRowMark(branch)).not.toHaveAttribute('data-indeterminate');

    await user.click(getFirstRow('Operator'));

    expect(getRowMark(branch)).toHaveAttribute('data-indeterminate');
    expect(pipe.value).toEqual(['value 1', 'value 3']);
    expect(onChangePipe).toHaveBeenCalledTimes(2);
  });

  it('single select skips branches and saves raw leaf value', async () => {
    const user = userEvent.setup();
    const values = createTree();
    const pipe = createPipe({ type: 'tree-select' });
    const onChangePipe = vi.fn();
    const onClosePipe = vi.fn();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[createTemplate({ type: 'tree-select', values })]}
        onChangePipe={onChangePipe}
        onClosePipe={onClosePipe}
      />
    );

    const trigger = screen.getByRole('button', { name: /Roles/ });

    await user.click(trigger);

    const mgmtBranch = getRow('Management and Configuration');

    expect(mgmtBranch).toHaveAttribute('aria-expanded', 'true');

    await user.click(
      within(mgmtBranch).getByRole('button', { name: /collapse/i })
    );

    expect(onChangePipe).not.toHaveBeenCalled();
    expect(mgmtBranch).toHaveAttribute('aria-expanded', 'false');

    expect(
      within(getTree()).queryAllByRole('row', { name: 'Operator' })
    ).toHaveLength(2);

    expect(pipe.value).toBeNull();

    // Expand it again via the chevron and pick a leaf.
    await user.click(
      within(getRow('Management and Configuration')).getByRole('button', {
        name: /expand/i,
      })
    );

    await user.click(getFirstRow('Operator'));

    expect(pipe.value).toBe('value 2');
    expect(onChangePipe).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      expect(screen.queryByRole('treegrid')).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    });

    expect(onClosePipe).toHaveBeenCalledTimes(1);
    expect(trigger).toHaveTextContent('Operator');
  });

  it('locked collapsed subtree contributes zero to select-all counter', async () => {
    const user = userEvent.setup();

    const values = buildFilterBarTree({
      GroupA: { Operator: 'value 1', User: 'value 2' },
      GroupB: { Operator: 'value 3', User: 'value 4' },
      GroupC: { Operator: 'value 5', User: 'value 6' },
      LockedGroup: { Admin: 'value 7', Guest: 'value 8' },
      Extra: { First: 'value 9', Second: 'value 10' },
    });

    const pipe = createPipe({
      search: true,
      selectAll: true,
      selectAllCounter: true,
    });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[
          createTemplate({
            values,
            defaultExpanded: false,
            lockedValues: [values[3]!.value],
          }),
        ]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Roles/ }));

    // 10 leaves total, 2 under the locked and collapsed "MP 10" branch.
    const selectAll = screen.getByRole('row', { name: /Select all/ });

    expect(selectAll).toHaveTextContent('8');
    expect(queryRow('Administrator')).not.toBeInTheDocument();

    const search = screen.getByRole('searchbox', { name: 'Search' });

    // Matches three unlocked leaves; the collapsed locked branch stays out of the count.
    await user.type(search, 'Operator');

    expect(screen.getByRole('row', { name: /Select all/ })).toHaveTextContent(
      '3'
    );

    await user.clear(search);
    await user.type(search, 'User');

    expect(screen.getByRole('row', { name: /Select all/ })).toHaveTextContent(
      '3'
    );

    await user.clear(search);
    await user.type(search, 'missing');

    expect(
      screen.queryByRole('row', { name: /Select all/ })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Nothing found')).toBeInTheDocument();
  });

  it('checked all stays checked until reopen even when parent adopts []', async () => {
    const user = userEvent.setup();
    const values = createTree();
    const initialPipe = createPipe({ selectAll: true });

    const Controlled = () => {
      const [filter, setFilter] = useState<FilterBarFilter | null>(() =>
        createFilter([initialPipe])
      );

      return (
        <>
          <FilterBar
            filter={filter}
            pipeTemplates={[createTemplate({ values })]}
            onFilterChange={setFilter}
          />
          <button
            type="button"
            onClick={() => {
              // External echo shrinking the stored selection to `[]` on the same pipe record.
              if (!filter) return;

              initialPipe.value = [];
              setFilter({ ...filter, pipes: [...filter.pipes] });
            }}
          >
            Echo empty
          </button>
        </>
      );
    };

    renderBar(<Controlled />);

    const trigger = screen.getByRole('button', { name: /Roles/ });

    await user.click(trigger);
    await user.click(screen.getByRole('row', { name: /Select all/ }));

    expect(initialPipe.value).toEqual([]);

    act(() => {
      screen.getByRole('button', { name: 'Echo empty' }).click();
    });

    expect(initialPipe.value).toEqual([]);

    for (const row of getRows().slice(1)) {
      expect(row).toHaveAttribute('aria-selected', 'true');
    }

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('treegrid')).not.toBeInTheDocument();
    });

    await user.click(trigger);

    for (const row of getRows().slice(1)) {
      expect(row).toHaveAttribute('aria-selected', 'false');
    }

    // Reopening seeds before mount so option marks never briefly mount checked and animate out.
    expect(
      getTree().querySelectorAll(
        '[data-slot="filter-bar-option-mark"] [data-transition="exiting"]'
      )
    ).toHaveLength(0);
  });

  it('clicking the checked select-all row clears the selection', async () => {
    const user = userEvent.setup();
    const values = createTree();
    const pipe = createPipe({ selectAll: true });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([pipe])}
        pipeTemplates={[createTemplate({ values })]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Roles/ }));

    const selectAllRow = screen.getByRole('row', { name: /Select all/ });

    await user.click(selectAllRow);

    for (const row of getRows().slice(1)) {
      expect(row).toHaveAttribute('aria-selected', 'true');
    }

    // Pressing the checked select-all row drops only the synthetic key in the
    // collection selection; it must still clear the real selection.
    await user.click(selectAllRow);

    for (const row of getRows().slice(1)) {
      expect(row).toHaveAttribute('aria-selected', 'false');
    }
  });

  it('expands all by default, only selected ancestors when defaultExpanded is false, and keeps toggles inert during search', async () => {
    const user = userEvent.setup();
    const values = createTree();

    const { unmount } = renderBar(
      <FilterBar
        defaultFilter={createFilter([createPipe()])}
        pipeTemplates={[createTemplate({ values })]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Roles/ }));
    expect(getRows()).toHaveLength(13); // 3 branches + 9 leaves + "No roles" leaf, no select-all row.

    unmount();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([
          createPipe({ search: true, value: ['value 2'] }),
        ])}
        pipeTemplates={[createTemplate({ values, defaultExpanded: false })]}
      />
    );

    const trigger = screen.getByRole('button', { name: /Roles/ });

    await user.click(trigger);

    expect(getRow('Management and Configuration')).toHaveAttribute(
      'aria-expanded',
      'true'
    );

    expect(getRow('MP 10')).toHaveAttribute('aria-expanded', 'false');
    expect(getRow('Knowledge Base')).toHaveAttribute('aria-expanded', 'false');
    expect(queryRow('Operator')).toBeInTheDocument();

    const search = screen.getByRole('searchbox', { name: 'Search' });

    await user.type(search, 'Admin');

    expect(getRows()).toHaveLength(6); // 3 matching leaves + 3 branch ancestors.

    for (const branchName of [
      'Management and Configuration',
      'MP 10',
      'Knowledge Base',
    ]) {
      expect(getRow(branchName)).toHaveAttribute('aria-expanded', 'true');
    }

    // Branch toggles are inert during search.
    await user.click(
      within(getRow('MP 10')).getByRole('button', { name: /collapse/i })
    );

    expect(getRow('MP 10')).toHaveAttribute('aria-expanded', 'true');

    // Deleting the query restores the pre-search expansion.
    await user.clear(search);
    expect(getRow('MP 10')).toHaveAttribute('aria-expanded', 'false');
    expect(getRow('Knowledge Base')).toHaveAttribute('aria-expanded', 'false');

    expect(getRow('Management and Configuration')).toHaveAttribute(
      'aria-expanded',
      'true'
    );
  });

  it('distinguishes null from empty string after clearing, including Group nullable and collapsed no-results', async () => {
    const user = userEvent.setup();

    const values: FilterBarTreeNode[] = [
      {
        name: 'Group nullable',
        value: 'group-nullable',
        children: [{ name: 'Inner', value: 'inner', children: null }],
      },
      {
        name: 'Other',
        value: 'other',
        children: [{ name: 'Other leaf', value: 'other-leaf', children: null }],
      },
    ];

    const { rerender } = renderBar(
      <FilterBar
        defaultFilter={createFilter([createPipe({ search: true })])}
        pipeTemplates={[createTemplate({ values })]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Roles/ }));
    const search = screen.getByRole('searchbox', { name: 'Search' });

    await user.type(search, 'Other');
    expect(getRows()).toHaveLength(2);

    // Clearing with the field cleaner sets null, matched as the literal text "null".
    await user.click(screen.getByRole('button', { name: /Clear search/i }));

    expect(getRows()).toHaveLength(1);
    expect(getRow('Group nullable')).toBeInTheDocument();
    expect(queryRow('Inner')).not.toBeInTheDocument();

    // Escape inside the field also sets null rather than ''.
    await user.type(search, 'Group');
    await user.keyboard('{Escape}');
    expect(getRows()).toHaveLength(1);
    expect(getRow('Group nullable')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('treegrid')).not.toBeInTheDocument();
    });

    // A no-match query on a defaultExpanded: false pipe with nothing selected
    // leaves the list empty without the no-results message until reopen.
    rerender(
      <Provider locale="en-US">
        <FilterBar
          defaultFilter={createFilter([createPipe({ search: true })])}
          pipeTemplates={[createTemplate({ values, defaultExpanded: false })]}
        />
      </Provider>
    );

    await user.click(screen.getByRole('button', { name: /Roles/ }));
    const collapsedSearch = screen.getByRole('searchbox', { name: 'Search' });

    await user.type(collapsedSearch, 'zzz');
    expect(getRows()).toHaveLength(0);
    expect(screen.getByText('Nothing found')).toBeInTheDocument();

    await user.keyboard('{Backspace}{Backspace}{Backspace}');

    expect(getRows()).toHaveLength(0);
    expect(screen.queryByText('Nothing found')).not.toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('treegrid')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Roles/ }));
    expect(getRows()).toHaveLength(2);
  });

  it('rebinds persisted values strictly and recommends scalar values over deep comparison', async () => {
    const user = userEvent.setup();
    const objectValue = { id: 1 };

    const values: FilterBarTreeNode[] = [
      { name: 'Numeric', value: 1, children: null },
      { name: 'String', value: '1', children: null },
      { name: 'Object', value: objectValue, children: null },
    ];

    renderBar(
      <FilterBar
        defaultFilter={createFilter([
          createPipe({ type: 'tree-select', value: 1 }),
          createPipe({
            id: 'clone',
            name: 'Clone',
            type: 'tree-select',
            value: { id: 1 },
          }),
          createPipe({
            id: 'ref',
            name: 'Ref',
            type: 'tree-select',
            value: objectValue,
          }),
        ])}
        pipeTemplates={[
          createTemplate({ type: 'tree-select', values }),
          createTemplate({
            id: 'clone',
            name: 'Clone',
            type: 'tree-select',
            values,
          }),
          createTemplate({
            id: 'ref',
            name: 'Ref',
            type: 'tree-select',
            values,
          }),
        ]}
      />
    );

    expect(screen.getByRole('button', { name: /Roles/ })).toHaveTextContent(
      'Numeric'
    );

    await user.click(screen.getByRole('button', { name: /Roles/ }));
    expect(getRow('Numeric')).toHaveAttribute('aria-selected', 'true');
    expect(getRow('String')).toHaveAttribute('aria-selected', 'false');
    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('treegrid')).not.toBeInTheDocument();
    });

    // Deep-equal clones are not rebound; scalar values are the supported persisted form.
    expect(screen.getByRole('button', { name: /Clone/ })).not.toHaveTextContent(
      'Object'
    );

    await user.click(screen.getByRole('button', { name: /Ref/ }));
    expect(getRow('Object')).toHaveAttribute('aria-selected', 'true');
  });

  it('counts two-level leaves vs branches on the trigger, including a selected branch with zero selected leaves', async () => {
    const user = userEvent.setup();

    const shop: FilterBarTreeNode = {
      name: 'Shop 1',
      value: 'shop',
      children: [
        { name: 'Sausage', value: 'sausage', children: null },
        { name: 'Cheese', value: 'cheese', children: null },
      ],
    };

    const folder: FilterBarTreeNode = {
      name: 'Folder 1',
      value: 'folder',
      children: [
        { name: 'File 1', value: 'file-1', children: null },
        { name: 'File 2', value: 'file-2', children: null },
      ],
    };

    renderBar(
      <FilterBar
        defaultFilter={createFilter([
          createPipe({
            id: 'default',
            name: 'Default',
            value: ['shop', 'sausage', 'cheese'],
          }),
          createPipe({
            id: 'leaves',
            name: 'Leaves',
            value: ['shop', 'sausage', 'cheese'],
            selectionCount: 'leaves',
          }),
          createPipe({
            id: 'branches',
            name: 'Branches',
            value: ['shop', 'sausage', 'cheese'],
            selectionCount: 'branches',
          }),
          createPipe({
            id: 'bare-branch',
            name: 'Bare branch',
            value: ['folder'],
            selectionCount: 'branches',
          }),
          createPipe({
            id: 'override',
            name: 'Override',
            value: ['folder', 'file-1', 'file-2'],
          }),
        ])}
        pipeTemplates={[
          createTemplate({
            id: 'default',
            name: 'Default',
            values: [shop, folder],
          }),
          createTemplate({
            id: 'leaves',
            name: 'Leaves',
            values: [shop, folder],
          }),
          createTemplate({
            id: 'branches',
            name: 'Branches',
            values: [shop, folder],
          }),
          createTemplate({
            id: 'bare-branch',
            name: 'Bare branch',
            values: [shop, folder],
          }),
          createTemplate({
            id: 'override',
            name: 'Override',
            values: [shop, folder],
            selectionCount: 'leaves',
          }),
        ]}
        retainAllSelectedValues
      />
    );

    expect(screen.getByRole('button', { name: /Default/ })).toHaveTextContent(
      '3'
    );

    expect(screen.getByRole('button', { name: /Leaves/ })).toHaveTextContent(
      '2'
    );

    expect(screen.getByRole('button', { name: /Branches/ })).toHaveTextContent(
      '1'
    );

    // A single selected branch whose leaves are not selected shows its name alone in branches mode.
    const bareBranchTrigger = screen.getByRole('button', {
      name: /Bare branch/,
    });

    expect(bareBranchTrigger).toHaveTextContent('Folder 1');

    expect(
      bareBranchTrigger.querySelector('[data-variant="contrast"]')
    ).toBeNull();

    // Pipe selectionCount wins over the template.
    expect(screen.getByRole('button', { name: /Override/ })).toHaveTextContent(
      '2'
    );

    // Single selected branch with count zero (empty branch) renders no badge.
    const emptyPipe = createPipe({
      id: 'empty',
      name: 'Empty',
      value: ['empty-branch'],
      selectionCount: 'leaves',
    });

    renderBar(
      <FilterBar
        defaultFilter={createFilter([emptyPipe])}
        pipeTemplates={[
          createTemplate({
            id: 'empty',
            name: 'Empty',
            values: [
              { name: 'Empty branch', value: 'empty-branch', children: [] },
            ],
          }),
        ]}
      />
    );

    expect(screen.getByRole('button', { name: /Empty/ })).toHaveAccessibleName(
      'Empty'
    );

    await user.click(screen.getByRole('button', { name: /Empty/ }));
    expect(getRow('Empty branch')).toBeInTheDocument();
  });

  it('passes original node and exact nullable query to custom renderer while trigger shows resolved name alone', async () => {
    const user = userEvent.setup();

    const renderOption = vi.fn(
      (
        node: FilterBarTreeNode | FilterBarSelectOption,
        query?: string | null
      ) => (
        <span data-query={String(query)}>
          {node.name} ({'count' in node ? String(node.count) : ''})
        </span>
      )
    );

    interface CustomTreeNode extends FilterBarTreeNode {
      count?: number;
      children: CustomTreeNode[] | null;
    }

    const values: CustomTreeNode[] = [
      {
        name: 'Installed',
        nameKey: 'tree.installed',
        value: 'installed',
        caption: 'category.installed',
        children: [
          {
            name: 'Version 4.3.0.269',
            value: 'version-4',
            caption: 'category.version',
            children: null,
            count: 789,
          },
        ],
      },
    ];

    renderBar(
      <FilterBar
        defaultFilter={createFilter([
          createPipe({ type: 'tree-select', search: true, value: 'version-4' }),
        ])}
        pipeTemplates={[
          createTemplate({ type: 'tree-select', values, renderOption }),
        ]}
        nameResolver={({ nameKey }) =>
          nameKey === 'tree.installed' ? 'Установленные' : undefined
        }
      />
    );

    const trigger = screen.getByRole('button', { name: /Roles/ });

    // Custom renderer never changes the trigger text or borrows captions.
    expect(trigger).toHaveTextContent('Version 4.3.0.269');
    expect(trigger).not.toHaveTextContent('789');

    await user.click(trigger);

    const search = screen.getByRole('searchbox', { name: 'Search' });

    await user.type(search, 'Version');

    expect(renderOption).toHaveBeenLastCalledWith(
      expect.objectContaining({ value: 'version-4', count: 789 }),
      'Version'
    );

    // Rendered counter text is not searched.
    await user.clear(search);
    await user.type(search, '789');
    expect(screen.getByText('Nothing found')).toBeInTheDocument();

    // First Escape in a non-empty field clears the query to null.
    await user.keyboard('{Escape}');
    expect(renderOption.mock.lastCall?.[1]).toBeNull();

    // Second Escape closes the popover.
    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('treegrid')).not.toBeInTheDocument();
    });
  });

  it('caps tree panel height at 256px by default and supports multilineOptions in both modes', async () => {
    const user = userEvent.setup();
    const values = createTree();

    renderBar(
      <FilterBar
        defaultFilter={createFilter([
          createPipe({ id: 'single', name: 'Single', type: 'tree-select' }),
          createPipe({ id: 'multi', name: 'Multi' }),
        ])}
        pipeTemplates={[
          createTemplate({
            id: 'single',
            name: 'Single',
            type: 'tree-select',
            values,
            panelMaxHeight: null,
            multilineOptions: true,
          }),
          createTemplate({
            id: 'multi',
            name: 'Multi',
            values,
            panelMaxHeight: 128,
          }),
        ]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Single/ }));

    expect(getTree()).toHaveStyle({ maxBlockSize: '256px' });

    expect(
      document.querySelector('[data-slot="filter-bar-select-panel"]')
    ).toHaveAttribute('data-multiline', 'true');

    for (const row of getRows()) {
      expect(row).toHaveAttribute('data-align', 'start');
    }

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('treegrid')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Multi/ }));

    expect(getTree()).toHaveStyle({ maxBlockSize: '128px' });

    for (const row of getRows()) {
      expect(row).toHaveAttribute('data-align', 'center');
    }
  });

  it('keeps a custom tree option on one line unless multilineOptions is set', async () => {
    const user = userEvent.setup();

    const renderOption: NonNullable<FilterBarPipeTemplate['renderOption']> = (
      option
    ) => <span data-testid="custom-tree-label">{option.name}</span>;

    const view = renderBar(
      <FilterBar
        defaultFilter={createFilter([createPipe()])}
        pipeTemplates={[
          createTemplate({ multilineOptions: false, renderOption }),
        ]}
      />
    );

    await user.click(screen.getByRole('button', { name: /Roles/ }));

    expect(
      screen.getAllByTestId('custom-tree-label')[0]?.parentElement
    ).toHaveClass(/customTreeOptionNowrap/);

    view.rerender(
      <Provider locale="en-US">
        <FilterBar
          defaultFilter={createFilter([createPipe()])}
          pipeTemplates={[
            createTemplate({ multilineOptions: true, renderOption }),
          ]}
        />
      </Provider>
    );

    expect(
      screen.getAllByTestId('custom-tree-label')[0]?.parentElement
    ).not.toHaveClass(/customTreeOptionNowrap/);
  });
});
