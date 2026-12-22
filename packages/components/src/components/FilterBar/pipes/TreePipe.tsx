'use client';

import { useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode, RefObject } from 'react';

import {
  clsx,
  mergeProps,
  useElementSize,
  useIsomorphicEffect,
} from '@koobiq/react-core';
import type { Key } from '@koobiq/react-core';
import { IconChevronRightS16 } from '@koobiq/react-icons';
import {
  Collection,
  CollectionBuilder,
  TreeItemContent as AriaTreeItemContent,
  useTreeState,
} from '@koobiq/react-primitives';
import type {
  TreeItemContentRenderProps,
  TreeProps,
} from '@koobiq/react-primitives';

import { utilClasses } from '../../../styles/utility';
import { AnimatedIcon } from '../../AnimatedIcon';
import { Badge } from '../../Badge';
import { Button } from '../../Button';
import { Highlight } from '../../Highlight';
import { IconButton } from '../../IconButton';
import { ListItemText } from '../../List/components/ListItemText';
import { ListItemContext } from '../../List/components/ListItemText/ListItemContext';
import { Popover } from '../../Popover';
import { SearchInput } from '../../SearchInput';
import { Tree } from '../../Tree';
import {
  TreeCollection,
  TreeInner,
  useFilteredTreeState,
} from '../../TreeSelect/TreeInner';
import s from '../FilterBar.module.css';
import { useFilterBarContext } from '../FilterBarContext';
import { PipeControl } from '../PipeControl';
import type { FilterBarPipeRendererProps, FilterBarTreeNode } from '../types';
import { useFilterBarStrings } from '../useFilterBarStrings';
import { usePipeEditor } from '../usePipeEditor';

import {
  countSelected,
  getSelectAllState,
  mergeLockedEntries,
  toggleAll,
} from './multiSelection';
import type { SelectAllState } from './multiSelection';
import { OptionMark } from './OptionMark';
import { SelectPanel } from './SelectPanel';
import {
  filterTree,
  getInitialTreeExpandedKeys,
  getTreeLockedKeys,
  getTreeNodeCollectionKey,
  getTreeSelectAllCount,
  getTreeTriggerCount,
  indexTree,
  isFilterBarTreeNode,
  toggleTreeNode,
} from './treeOptions';
import type { TreeIndex } from './treeOptions';

const SELECT_ALL_KEY = 'tree-select-all';
const EMPTY_NODES: FilterBarTreeNode[] = [];

const seedTreeKeys = (
  value: unknown,
  index: TreeIndex,
  lockedKeys: ReadonlySet<Key>,
  isMultiple: boolean
): Set<Key> => {
  const committed = readCommittedValues(value, isMultiple);
  const keys = new Set<Key>(lockedKeys);

  for (const item of committed) {
    const [firstKey] = index.keysForStrictValue(item);

    if (firstKey !== undefined) keys.add(firstKey);
  }

  return keys;
};

const readCommittedValues = (
  value: unknown,
  isMultiple: boolean
): unknown[] => {
  if (isMultiple) return Array.isArray(value) ? value : [];

  return value === null || value === undefined ? [] : [value];
};

type FilterBarTreeItemContentProps = {
  isMultiple: boolean;
  isSelectAll?: boolean;
  isIndeterminate?: boolean;
  isSearchActive?: boolean;
  selectAllState?: SelectAllState;
  children: ReactNode;
};

const FilterBarTreeItemContent = ({
  isMultiple,
  isSelectAll = false,
  isIndeterminate = false,
  isSearchActive = false,
  selectAllState,
  children,
}: FilterBarTreeItemContentProps) => {
  const { ref } = useContext(ListItemContext);

  return (
    <AriaTreeItemContent>
      {(renderProps: TreeItemContentRenderProps) => (
        <ListItemContext.Provider
          value={{ ref, isHovered: renderProps.isHovered }}
        >
          <IconButton
            slot="chevron"
            data-slot="chevron"
            variant="fade-contrast"
            size="l"
            isCompact
            isDisabled={renderProps.isDisabled || isSearchActive}
          >
            <AnimatedIcon
              icons={[<IconChevronRightS16 key="chevron" />]}
              directions={[0, 90]}
              activeIndex={+renderProps.isExpanded}
            />
          </IconButton>
          {isMultiple && (
            <OptionMark
              className={s.selectOptionMark}
              isSelected={
                isSelectAll
                  ? selectAllState !== 'unchecked'
                  : renderProps.isSelected
              }
              isIndeterminate={isIndeterminate}
              isDisabled={renderProps.isDisabled}
              isHovered={renderProps.isHovered}
            />
          )}
          {children}
        </ListItemContext.Provider>
      )}
    </AriaTreeItemContent>
  );
};

type TreeCollectionEntry = {
  node?: FilterBarTreeNode;
  isSelectAll?: boolean;
};

type TreeCollectionContentProps = {
  nodes: readonly FilterBarTreeNode[];
  showSelectAll: boolean;
  selectAllLabel: string;
  selectAllState: SelectAllState;
  selectAllCount?: number;
  isMultiple: boolean;
  isSearchActive: boolean;
  selectedKeys: ReadonlySet<Key>;
  indeterminateKeys: ReadonlySet<Key>;
  resolveNodeName: (node: FilterBarTreeNode) => string;
  renderOption?: (node: FilterBarTreeNode, query?: string | null) => ReactNode;
  query: string | null;
  multiline: boolean;
};

const TreeCollectionContent = ({
  nodes,
  showSelectAll,
  selectAllLabel,
  selectAllState,
  selectAllCount,
  isMultiple,
  isSearchActive,
  selectedKeys,
  indeterminateKeys,
  resolveNodeName,
  renderOption,
  query,
  multiline,
}: TreeCollectionContentProps) => {
  const highlightQuery = query && query.length > 0 ? query : '';

  const entries = useMemo<TreeCollectionEntry[]>(
    () => [
      ...(showSelectAll ? [{ isSelectAll: true }] : []),
      ...nodes.map((node) => ({ node })),
    ],
    [nodes, showSelectAll]
  );

  const renderTreeNode = (node: FilterBarTreeNode): ReactNode => {
    const key = getTreeNodeCollectionKey(node);
    const nodeLabel = resolveNodeName(node);
    const isIndeterminate = isMultiple && indeterminateKeys.has(key);

    return (
      <Tree.Item
        key={key}
        id={key}
        textValue={nodeLabel}
        align={
          multiline || Boolean(renderOption) || Boolean(node.caption)
            ? 'start'
            : 'center'
        }
        aria-checked={
          isMultiple
            ? isIndeterminate
              ? 'mixed'
              : selectedKeys.has(key)
            : undefined
        }
      >
        <FilterBarTreeItemContent
          isMultiple={isMultiple}
          isIndeterminate={isIndeterminate}
          isSearchActive={isSearchActive}
        >
          {renderOption ? (
            <div
              className={clsx(
                s.customTreeOption,
                !multiline && s.customTreeOptionNowrap
              )}
            >
              {renderOption(node, query)}
            </div>
          ) : (
            <ListItemText
              slotProps={{
                text: { ellipsis: !multiline },
                caption: { ellipsis: !multiline },
              }}
              caption={
                node.caption ? (
                  <Highlight text={node.caption} query={highlightQuery} />
                ) : undefined
              }
            >
              <Highlight text={nodeLabel} query={highlightQuery} />
            </ListItemText>
          )}
        </FilterBarTreeItemContent>
        {node.children?.map(renderTreeNode)}
      </Tree.Item>
    );
  };

  return (
    <Collection
      items={entries}
      dependencies={[
        query,
        selectAllLabel,
        selectAllState,
        selectAllCount,
        selectedKeys,
        indeterminateKeys,
        isMultiple,
        resolveNodeName,
        renderOption,
        multiline,
      ]}
    >
      {(entry) =>
        entry.isSelectAll ? (
          <Tree.Item
            id={SELECT_ALL_KEY}
            textValue={selectAllLabel}
            data-slot="tree-select-all"
            aria-checked={
              selectAllState === 'indeterminate'
                ? 'mixed'
                : selectAllState === 'checked'
            }
          >
            <FilterBarTreeItemContent
              isMultiple
              isSelectAll
              selectAllState={selectAllState}
              isIndeterminate={selectAllState === 'indeterminate'}
            >
              <ListItemText>
                <span>{selectAllLabel}</span>
                {selectAllCount !== undefined && (
                  <span
                    data-slot="filter-bar-select-all-counter"
                    className={s.selectAllCounter}
                  >
                    {selectAllCount}
                  </span>
                )}
              </ListItemText>
            </FilterBarTreeItemContent>
          </Tree.Item>
        ) : (
          renderTreeNode(entry.node!)
        )
      }
    </Collection>
  );
};

type FilterBarTreePanelProps = Omit<
  FilterBarTreeCollectionProps,
  'collection'
> & {
  id?: string;
  style?: CSSProperties;
};

const FilterBarTreePanel = ({ style, ...props }: FilterBarTreePanelProps) => (
  <CollectionBuilder
    createCollection={() => new TreeCollection<FilterBarTreeNode>()}
    content={
      <TreeCollectionContent
        nodes={props.nodes}
        showSelectAll={props.showSelectAll}
        selectAllLabel={props.selectAllLabel}
        selectAllState={props.selectAllState}
        selectAllCount={props.selectAllCount}
        isMultiple={props.isMultiple}
        isSearchActive={props.isSearchActive}
        selectedKeys={props.selectedKeys}
        indeterminateKeys={props.indeterminateKeys}
        resolveNodeName={props.resolveNodeName}
        renderOption={props.renderOption}
        query={props.query}
        multiline={props.multiline}
      />
    }
  >
    {(collection) => (
      <FilterBarTreeCollection
        {...props}
        collection={collection as TreeCollection<FilterBarTreeNode>}
        style={style}
      />
    )}
  </CollectionBuilder>
);

type FilterBarTreeCollectionProps = TreeCollectionContentProps & {
  collection: TreeCollection<FilterBarTreeNode>;
  treeRef: RefObject<HTMLDivElement | null>;
  label: string;
  selectedKeys: ReadonlySet<Key>;
  lockedKeys: ReadonlySet<Key>;
  expandedKeys: ReadonlySet<Key>;
  onExpandedChange: (keys: Set<Key>) => void;
  onSelectionChange: (keys: 'all' | Set<Key>) => void;
  filteredVisibleKeys: ReadonlySet<Key> | null;
  searchExpandedKeys: ReadonlySet<Key> | null;
  showSelectAll: boolean;
  showEmptyMessage: boolean;
  noItemsText: string;
  id?: string;
  style?: CSSProperties;
};

const FilterBarTreeCollection = ({
  collection,
  treeRef,
  isMultiple,
  label,
  selectedKeys,
  lockedKeys,
  expandedKeys,
  onExpandedChange,
  onSelectionChange,
  filteredVisibleKeys,
  searchExpandedKeys,
  showSelectAll,
  showEmptyMessage,
  noItemsText,
  id,
  style,
}: FilterBarTreeCollectionProps) => {
  const flattenedCollection = useMemo(
    () => collection.withExpandedKeys(new Set<Key>(), new Set(expandedKeys)),
    [collection, expandedKeys]
  );

  const treeState = useTreeState<FilterBarTreeNode>({
    collection: flattenedCollection,
    selectionMode: isMultiple ? 'multiple' : 'single',
    selectedKeys,
    disabledKeys: lockedKeys,
    disabledBehavior: 'all',
    expandedKeys,
    onExpandedChange: (keys) => {
      // Branch toggles are inert during search: never overwrite the
      // pre-search expansion snapshot while a filter is applied.
      if (!filteredVisibleKeys) onExpandedChange(keys);
    },
    onSelectionChange: (keys) => {
      onSelectionChange(keys === 'all' ? 'all' : new Set(keys));
    },
  });

  const filteredCollection = useMemo(() => {
    if (!filteredVisibleKeys) return null;

    const visibleKeys = new Set(filteredVisibleKeys);

    if (showSelectAll) visibleKeys.add(SELECT_ALL_KEY);

    return collection
      .filterByKeys(visibleKeys)
      .withExpandedKeys(new Set<Key>(), new Set(searchExpandedKeys ?? []));
  }, [collection, filteredVisibleKeys, searchExpandedKeys, showSelectAll]);

  const filteredTreeState = useFilteredTreeState(
    treeState,
    filteredCollection,
    searchExpandedKeys ? new Set(searchExpandedKeys) : null
  );

  return (
    <TreeInner
      treeRef={treeRef}
      state={filteredTreeState}
      props={
        {
          id,
          'aria-label': label,
          selectionMode: isMultiple ? 'multiple' : 'single',
          selectionBehavior: 'toggle',
          escapeKeyBehavior: 'none',
          style,
          'data-padded': true,
          className: clsx(
            'kbq-Tree',
            s.selectList,
            s.treeList,
            utilClasses.list
          ),
          renderEmptyState: () =>
            showEmptyMessage ? (
              <div role="status" className={s.selectEmpty}>
                {noItemsText}
              </div>
            ) : null,
        } as TreeProps<FilterBarTreeNode>
      }
    />
  );
};

/** Single-select and multi-tree-select pipe with cascading, search and counts. */
export const TreePipe = (props: FilterBarPipeRendererProps) => {
  const { pipe, template, label, onChange, onClear, onRemove } = props;

  const { triggerRef, isOpen, isDisabled, close, onOpenChange } =
    usePipeEditor(props);

  const context = useFilterBarContext();
  const fallbackStrings = useFilterBarStrings();
  const strings = context?.strings ?? fallbackStrings;
  const nameResolver = context?.nameResolver;

  const isMultiple = pipe.type === 'multi-tree-select';

  const allEqualsNone =
    pipe.selectedAllEqualsSelectedNothing ??
    !(context?.retainAllSelectedValues ?? false);

  const rawValues: readonly unknown[] | undefined = template?.values;

  const nodes = useMemo(
    () =>
      Array.isArray(rawValues)
        ? rawValues.filter(isFilterBarTreeNode)
        : EMPTY_NODES,
    [rawValues]
  );

  const index = useMemo(() => indexTree(nodes), [nodes]);

  const lockedValues = template?.lockedValues;
  const multiline = Boolean(template?.multilineOptions);

  const customRenderer = template?.renderOption as
    ((node: FilterBarTreeNode, query?: string | null) => ReactNode) | undefined;

  const defaultExpanded = pipe.defaultExpanded ?? template?.defaultExpanded;
  const selectionCountMode = pipe.selectionCount ?? template?.selectionCount;

  const resolveNodeName = useCallback(
    (node: FilterBarTreeNode): string =>
      nameResolver && node.nameKey
        ? (nameResolver({
            kind: 'tree-node',
            source: node,
            fallback: node.name,
            nameKey: node.nameKey,
            pipe,
          }) ?? node.name)
        : node.name,
    [nameResolver, pipe]
  );

  const lockedKeys = useMemo<ReadonlySet<Key>>(
    () => getTreeLockedKeys(index, isMultiple ? lockedValues : undefined),
    [index, isMultiple, lockedValues]
  );

  const eligibleAllKeys = useMemo<ReadonlySet<Key>>(
    () =>
      new Set<Key>(
        index.entries
          .filter(({ key }) => !lockedKeys.has(key))
          .map(({ key }) => key)
      ),
    [index, lockedKeys]
  );

  const [query, setQuery] = useState<string | null>('');

  const [selection, setSelection] = useState(() => ({
    pipe,
    keys: seedTreeKeys(pipe.value, index, lockedKeys, isMultiple),
    sentinel: false,
  }));

  const [expandedKeys, setExpandedKeys] = useState<ReadonlySet<Key>>(() =>
    getInitialTreeExpandedKeys(index, defaultExpanded, selection.keys)
  );

  if (selection.pipe !== pipe) {
    const seeded = seedTreeKeys(pipe.value, index, lockedKeys, isMultiple);

    setSelection({ pipe, keys: seeded, sentinel: false });
    setQuery('');
    setExpandedKeys(getInitialTreeExpandedKeys(index, defaultExpanded, seeded));
  }

  const lastCommittedRef = useRef<unknown>(pipe.value);
  const lastInputsRef = useRef({ index, lockedKeys, defaultExpanded });
  const wasOpenRef = useRef(false);
  const treeRef = useRef<HTMLDivElement>(null);
  const { ref: sizeRef, width } = useElementSize<HTMLElement>();

  const [controlsId, setControlsId] = useState<string | undefined>(undefined);

  useIsomorphicEffect(() => {
    if (!isOpen) {
      setControlsId(undefined);

      return;
    }

    setControlsId(
      triggerRef.current?.getAttribute('aria-controls') ?? undefined
    );
  }, [isOpen, triggerRef]);

  useIsomorphicEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    const inputs = lastInputsRef.current;

    const inputsChanged =
      inputs.index !== index ||
      inputs.lockedKeys !== lockedKeys ||
      inputs.defaultExpanded !== defaultExpanded;

    wasOpenRef.current = isOpen;
    lastInputsRef.current = { index, lockedKeys, defaultExpanded };

    if (justOpened) {
      setQuery('');
      const seeded = seedTreeKeys(pipe.value, index, lockedKeys, isMultiple);

      setSelection({ pipe, keys: seeded, sentinel: false });

      setExpandedKeys(
        getInitialTreeExpandedKeys(index, defaultExpanded, seeded)
      );

      return;
    }

    if (
      !isOpen ||
      (!inputsChanged && pipe.value === lastCommittedRef.current)
    ) {
      return;
    }

    lastCommittedRef.current = pipe.value;
    const seeded = seedTreeKeys(pipe.value, index, lockedKeys, isMultiple);

    setSelection({ pipe, keys: seeded, sentinel: false });
    setExpandedKeys(getInitialTreeExpandedKeys(index, defaultExpanded, seeded));
  }, [isOpen, pipe, index, lockedKeys, isMultiple, defaultExpanded]);

  // Silently fold missing locked values into an incoming multiselect value.
  useIsomorphicEffect(() => {
    if (!isMultiple) return;

    if (
      allEqualsNone &&
      selection.sentinel &&
      Array.isArray(pipe.value) &&
      pipe.value.length === 0 &&
      eligibleAllKeys.size > 0
    ) {
      return;
    }

    const committed = Array.isArray(pipe.value) ? pipe.value : null;

    const lockedRawValues = [...lockedKeys]
      .map((key) => index.byKey.get(key)?.node.value)
      .filter((value) => value !== undefined);

    const merged = mergeLockedEntries(
      committed,
      lockedRawValues,
      (a, b) => a === b
    );

    if (merged !== pipe.value) {
      pipe.value = merged;
      lastCommittedRef.current = merged;
    }
  }, [
    isMultiple,
    pipe,
    index,
    lockedKeys,
    allEqualsNone,
    selection.sentinel,
    eligibleAllKeys.size,
  ]);

  const noOptions = nodes.length === 0;
  const searchCaption = !customRenderer;

  const searchResult = useMemo(
    () => filterTree(index, query, searchCaption, resolveNodeName),
    [index, query, searchCaption, resolveNodeName]
  );

  // Reproduced Angular edge case: erasing a no-match query on a collapsed
  // defaultExpanded:false tree keeps the list empty until the panel closes.
  const [collapsedEmptyAfterSearch, setCollapsedEmptyAfterSearch] =
    useState(false);

  useIsomorphicEffect(() => {
    if (!isOpen) {
      setCollapsedEmptyAfterSearch(false);
      setQuery(null);

      return;
    }

    if (
      searchResult.isSearching &&
      searchResult.matchedKeys.size === 0 &&
      defaultExpanded === false &&
      expandedKeys.size === 0
    ) {
      setCollapsedEmptyAfterSearch(true);
    }
  }, [isOpen, searchResult, defaultExpanded, expandedKeys.size]);

  const showStuckEmpty =
    !searchResult.isSearching &&
    query === '' &&
    collapsedEmptyAfterSearch &&
    defaultExpanded === false;

  const effectiveVisibleKeys = searchResult.isSearching
    ? searchResult.visibleKeys
    : showStuckEmpty
      ? new Set<Key>()
      : null;

  const showSelectAll = Boolean(
    isMultiple &&
    pipe.selectAll &&
    !noOptions &&
    (effectiveVisibleKeys === null || effectiveVisibleKeys.size > 0)
  );

  const selectAllState = getSelectAllState(selection.keys, eligibleAllKeys);

  const selectAllCount =
    pipe.selectAllCounter && showSelectAll
      ? getTreeSelectAllCount(
          index,
          searchResult.isSearching ? searchResult.visibleKeys : null,
          lockedKeys
        )
      : undefined;

  const treeSelectedKeys = useMemo(() => {
    const keys = new Set(selection.keys);

    if (selectAllState === 'checked') keys.add(SELECT_ALL_KEY);

    return keys;
  }, [selection.keys, selectAllState]);

  const indeterminateKeys = useMemo<ReadonlySet<Key>>(() => {
    const result = new Set<Key>();

    if (!isMultiple) return result;

    for (const key of index.branchKeys) {
      if (treeSelectedKeys.has(key)) continue;

      const descendants = index.descendantKeysByKey.get(key) ?? [];

      if (descendants.some((descendant) => treeSelectedKeys.has(descendant))) {
        result.add(key);
      }
    }

    return result;
  }, [isMultiple, index, treeSelectedKeys]);

  const commitSelection = useCallback(
    (nextKeys: Set<Key>) => {
      const selectedCount = countSelected(nextKeys, eligibleAllKeys);

      const sentinel =
        allEqualsNone &&
        eligibleAllKeys.size > 0 &&
        selectedCount === eligibleAllKeys.size;

      const nextValue = sentinel
        ? []
        : index.entries
            .filter(({ key }) => nextKeys.has(key))
            .map(({ node }) => node.value);

      setSelection({ pipe, keys: nextKeys, sentinel });
      lastCommittedRef.current = nextValue;
      onChange(nextValue);
    },
    [index, eligibleAllKeys, allEqualsNone, pipe, onChange]
  );

  const handleToggleAll = useCallback(() => {
    if (!isMultiple || eligibleAllKeys.size === 0) return;

    if (searchResult.isSearching) {
      const visibleEligible = new Set<Key>(
        [...(searchResult.visibleKeys ?? [])].filter(
          (key) => !lockedKeys.has(key)
        )
      );

      if (visibleEligible.size === 0) return;

      const allVisibleSelected = [...visibleEligible].every((key) =>
        selection.keys.has(key)
      );

      const nextKeys = new Set(selection.keys);

      for (const key of visibleEligible) {
        if (allVisibleSelected) nextKeys.delete(key);
        else nextKeys.add(key);
      }

      for (const lockedKey of lockedKeys) nextKeys.add(lockedKey);

      commitSelection(nextKeys);

      return;
    }

    commitSelection(toggleAll(selection.keys, eligibleAllKeys));
  }, [
    isMultiple,
    eligibleAllKeys,
    searchResult,
    lockedKeys,
    selection.keys,
    commitSelection,
  ]);

  const handleSelectKey = useCallback(
    (key: Key) => {
      if (key === SELECT_ALL_KEY) {
        handleToggleAll();

        return;
      }

      const entry = index.byKey.get(key);

      if (!entry) return;

      if (!isMultiple) {
        if (entry.isBranch || lockedKeys.has(key)) return;

        const nextKeys = new Set<Key>([key]);

        setSelection({ pipe, keys: nextKeys, sentinel: false });
        lastCommittedRef.current = entry.node.value;
        onChange(entry.node.value);
        close();

        return;
      }

      if (lockedKeys.has(key)) return;

      commitSelection(toggleTreeNode(index, selection.keys, lockedKeys, key));
    },
    [
      handleToggleAll,
      index,
      isMultiple,
      lockedKeys,
      pipe,
      onChange,
      close,
      selection.keys,
      commitSelection,
    ]
  );

  const handleCollectionSelectionChange = useCallback(
    (nextRaw: 'all' | Set<Key>) => {
      if (nextRaw === 'all') {
        handleToggleAll();

        return;
      }

      const next = new Set(nextRaw);

      if (next.has(SELECT_ALL_KEY)) {
        if (!treeSelectedKeys.has(SELECT_ALL_KEY)) {
          handleToggleAll();

          return;
        }

        next.delete(SELECT_ALL_KEY);
      }

      const added = [...next].find((key) => !selection.keys.has(key));

      if (added !== undefined) {
        handleSelectKey(added);

        return;
      }

      const removed = [...selection.keys].find((key) => !next.has(key));

      if (removed !== undefined) {
        handleSelectKey(removed);

        return;
      }

      // Real keys are unchanged: pressing the checked select-all row drops
      // only the synthetic key, which still means "toggle everything off".
      if (treeSelectedKeys.has(SELECT_ALL_KEY)) {
        handleToggleAll();
      }
    },
    [treeSelectedKeys, selection.keys, handleSelectKey, handleToggleAll]
  );

  const committedValues = useMemo(
    () => readCommittedValues(pipe.value, isMultiple),
    [pipe.value, isMultiple]
  );

  const isLockedValue = useCallback(
    (value: unknown) =>
      [...lockedKeys].some((key) => index.byKey.get(key)?.node.value === value),
    [index, lockedKeys]
  );

  const hasOnlyLockedValues =
    isMultiple &&
    committedValues.length > 0 &&
    committedValues.every(isLockedValue);

  const isEmpty =
    committedValues.length === 0 || (isMultiple && hasOnlyLockedValues);

  const committedEntries = useMemo(
    () =>
      committedValues
        .map((value) => {
          const [key] = index.keysForStrictValue(value);

          return key === undefined ? undefined : index.byKey.get(key);
        })
        .filter((entry) => entry !== undefined),
    [committedValues, index]
  );

  const triggerCount = useMemo(
    () =>
      getTreeTriggerCount(
        index,
        new Set(committedEntries.map(({ key }) => key)),
        lockedKeys,
        selectionCountMode
      ),
    [index, committedEntries, lockedKeys, selectionCountMode]
  );

  const triggerText = (() => {
    if (committedEntries.length !== 1) return '';
    if (selectionCountMode && triggerCount === 0) return '';

    return resolveNodeName(committedEntries[0]!.node);
  })();

  const searchLabel = strings.format('search', 'placeholder');
  const selectAllLabel = strings.format('pipe', 'selectAll');
  const noItemsText = strings.format('pipe', 'emptySearchResult');

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      close();
    }
  };

  useIsomorphicEffect(() => {
    if (!isOpen || noOptions || pipe.search) return;

    treeRef.current?.focus();
  }, [isOpen, noOptions, pipe.search]);

  const action =
    pipe.removable || (pipe.cleanable && !isEmpty)
      ? pipe.cleanable
        ? 'clear'
        : 'remove'
      : undefined;

  const handleClear = () => {
    const cleared = isMultiple
      ? [...lockedKeys]
          .map((key) => index.byKey.get(key)?.node.value)
          .filter((value) => value !== undefined)
      : null;

    const seeded = seedTreeKeys(cleared, index, lockedKeys, isMultiple);

    setSelection({ pipe, keys: seeded, sentinel: false });
    setExpandedKeys(getInitialTreeExpandedKeys(index, defaultExpanded, seeded));
    lastCommittedRef.current = cleared;
    onClear(cleared);
  };

  return (
    <Popover
      type="tree"
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      placement="bottom start"
      offset={4}
      size="auto"
      style={{
        minInlineSize: Math.max(width, 200),
        maxInlineSize: 'var(--kbq-panel-size-width-max, 640px)',
      }}
      hideCloseButton
      hideArrow
      isNonModal
      slotProps={{ backdrop: { hidden: true } }}
      data-slot="filter-bar-select-popover"
      className={s.selectPopover}
      control={(popoverProps) => (
        <PipeControl
          label={label}
          valueLabel={
            isMultiple && committedEntries.length > 1 && triggerCount > 0 ? (
              <Badge size="compact" variant="contrast">
                {triggerCount}
              </Badge>
            ) : (
              triggerText || undefined
            )
          }
          isEmpty={isEmpty}
          isOpen={isOpen}
          isDisabled={isDisabled}
          action={action}
          onAction={action === 'clear' ? handleClear : onRemove}
          control={(controlProps) => (
            <Button
              {...mergeProps(popoverProps, controlProps)}
              ref={(node) => {
                triggerRef.current = node;
                sizeRef.current = node;

                if (typeof popoverProps.ref === 'function')
                  popoverProps.ref(node);
                else if (popoverProps.ref) popoverProps.ref.current = node;

                controlProps.ref?.(node);
              }}
              variant={
                isEmpty ? 'fade-contrast-outline' : 'fade-contrast-filled'
              }
              onKeyDown={handleTriggerKeyDown}
            />
          )}
        />
      )}
    >
      <SelectPanel
        panelMaxHeight={template?.panelMaxHeight}
        multiline={multiline}
        emptyMessage={
          noOptions
            ? (template?.noOptionsText ?? strings.format('pipe', 'noOptions'))
            : undefined
        }
        search={
          pipe.search && !noOptions ? (
            <SearchInput
              autoFocus
              fullWidth
              variant="transparent"
              isLabelHidden
              label={searchLabel}
              placeholder={searchLabel}
              value={query ?? ''}
              onChange={setQuery}
              onClear={() => setQuery(null)}
              slotProps={{
                input: {
                  onKeyDown: (event) => {
                    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                      event.preventDefault();
                      treeRef.current?.focus();
                    } else if (
                      (event.ctrlKey || event.metaKey) &&
                      event.key.toLowerCase() === 'a'
                    ) {
                      event.preventDefault();
                      handleToggleAll();
                    } else if (
                      event.key === 'Enter' &&
                      isMultiple &&
                      pipe.selectAll
                    ) {
                      event.preventDefault();
                      handleToggleAll();
                    }
                  },
                },
              }}
            />
          ) : undefined
        }
      >
        <FilterBarTreePanel
          nodes={nodes}
          showSelectAll={showSelectAll}
          selectAllLabel={selectAllLabel}
          selectAllState={selectAllState}
          selectAllCount={selectAllCount}
          isMultiple={isMultiple}
          isSearchActive={effectiveVisibleKeys !== null}
          selectedKeys={treeSelectedKeys}
          indeterminateKeys={indeterminateKeys}
          resolveNodeName={resolveNodeName}
          renderOption={customRenderer}
          query={query}
          multiline={multiline}
          treeRef={treeRef}
          label={label}
          lockedKeys={lockedKeys}
          expandedKeys={expandedKeys}
          onExpandedChange={setExpandedKeys}
          onSelectionChange={handleCollectionSelectionChange}
          filteredVisibleKeys={effectiveVisibleKeys}
          searchExpandedKeys={searchResult.expandedKeys}
          showEmptyMessage={searchResult.isSearching && !showStuckEmpty}
          noItemsText={noItemsText}
          id={controlsId}
        />
      </SelectPanel>
    </Popover>
  );
};

TreePipe.displayName = 'TreePipe';
