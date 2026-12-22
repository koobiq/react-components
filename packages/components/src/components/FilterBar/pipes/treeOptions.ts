import type { Key } from '@koobiq/react-core';

import type { FilterBarPipeSelectionCount, FilterBarTreeNode } from '../types';

const REGEXP_SPECIAL_CHARS = /[.*+?^${}()|[\]\\]/g;

const escapeRegExp = (value: string): string =>
  value.replace(REGEXP_SPECIAL_CHARS, '\\$&');

/**
 * Turns each key of an object into a node named after the key. A non-null
 * object value without a truthy `value` property becomes a branch whose
 * `children` are built recursively; anything else is a leaf with `children: null`.
 */
export const buildFilterBarTree = (
  source: Record<string, unknown>,
  level = 0
): FilterBarTreeNode[] => {
  const nodes: FilterBarTreeNode[] = [];

  for (const [name, value] of Object.entries(source)) {
    const isBranch =
      typeof value === 'object' &&
      value !== null &&
      !(value as Record<string, unknown>).value;

    nodes.push({
      name,
      value,
      children: isBranch
        ? buildFilterBarTree(value as Record<string, unknown>, level + 1)
        : null,
    });
  }

  return nodes;
};

/** Narrows an unknown value to a tree node. */
export const isFilterBarTreeNode = (
  value: unknown
): value is FilterBarTreeNode =>
  Boolean(
    value &&
    typeof value === 'object' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'value' in value &&
    'children' in value
  );

const collectionKeys = new WeakMap<FilterBarTreeNode, string>();
let collectionKeySeq = 0;

/** React collection key for a tree node, kept separate from its raw `value`. */
export const getTreeNodeCollectionKey = (node: FilterBarTreeNode): string => {
  const existing = collectionKeys.get(node);

  if (existing) return existing;

  collectionKeySeq += 1;

  const key = `tree-node:${collectionKeySeq}`;

  collectionKeys.set(node, key);

  return key;
};

export type TreeIndexEntry = {
  key: Key;
  node: FilterBarTreeNode;
  parentKey: Key | null;
  level: number;
  /** A node is expandable when `children` is non-null, including an empty array. */
  isBranch: boolean;
};

export type TreeIndex = {
  /** Nodes in depth-first pre-order. */
  entries: readonly TreeIndexEntry[];
  byKey: ReadonlyMap<Key, TreeIndexEntry>;
  rootKeys: readonly Key[];
  branchKeys: ReadonlySet<Key>;
  leafKeys: ReadonlySet<Key>;
  childKeysByParent: ReadonlyMap<Key | null, readonly Key[]>;
  descendantKeysByKey: ReadonlyMap<Key, readonly Key[]>;
  /** Collection keys of every node whose raw `value` is strictly equal (`===`). */
  keysForStrictValue: (value: unknown) => readonly Key[];
};

/**
 * Flattens the tree into a pre-order index with parent links and precomputed
 * descendant sets so branch cascades and locked subtrees cover collapsed nodes.
 */
export const indexTree = (nodes: readonly FilterBarTreeNode[]): TreeIndex => {
  const entries: TreeIndexEntry[] = [];
  const byKey = new Map<Key, TreeIndexEntry>();
  const rootKeys: Key[] = [];
  const branchKeys = new Set<Key>();
  const leafKeys = new Set<Key>();
  const mutableChildren = new Map<Key | null, Key[]>();
  const descendantKeysByKey = new Map<Key, readonly Key[]>();
  const valueKeys = new Map<unknown, Key[]>();

  const visit = (
    node: FilterBarTreeNode,
    parentKey: Key | null,
    level: number
  ): Key => {
    const key = getTreeNodeCollectionKey(node);
    const isBranch = Boolean(node.children);
    const entry: TreeIndexEntry = { key, node, parentKey, level, isBranch };

    entries.push(entry);
    byKey.set(key, entry);

    const siblings = mutableChildren.get(parentKey) ?? [];

    siblings.push(key);
    mutableChildren.set(parentKey, siblings);

    if (isBranch) branchKeys.add(key);
    else leafKeys.add(key);

    const valueBucket = valueKeys.get(node.value) ?? [];

    valueBucket.push(key);
    valueKeys.set(node.value, valueBucket);

    const descendants: Key[] = [];

    for (const child of node.children ?? []) {
      const childKey = visit(child, key, level + 1);

      // Index the complete subtree, not only the direct children, so branch
      // cascades and locked subtrees cover collapsed nested nodes.
      descendants.push(childKey, ...(descendantKeysByKey.get(childKey) ?? []));
    }

    descendantKeysByKey.set(key, descendants);

    return key;
  };

  for (const node of nodes) {
    rootKeys.push(visit(node, null, 0));
  }

  const keysForStrictValue = (value: unknown): readonly Key[] => {
    const candidates = valueKeys.get(value) ?? [];

    // Map lookup uses SameValueZero; tree rebinding is strict `===`.
    return candidates.filter((key) => byKey.get(key)?.node.value === value);
  };

  return {
    entries,
    byKey,
    rootKeys,
    branchKeys,
    leafKeys,
    childKeysByParent: mutableChildren,
    descendantKeysByKey,
    keysForStrictValue,
  };
};

export type TreeSearchResult = {
  /** False only for an empty string query (`''`), which ends the search. */
  isSearching: boolean;
  matchedKeys: ReadonlySet<Key>;
  /** Matched nodes plus their ancestors, or `null` when no search is active. */
  visibleKeys: ReadonlySet<Key> | null;
  /** Ancestors of matches that must stay expanded during search. */
  expandedKeys: ReadonlySet<Key> | null;
};

/**
 * Filters nodes by a whole-query, case-insensitive substring match on the
 * resolved name or (when `searchCaption`) the caption. `null` is matched as
 * the literal text `"null"`; only `''` resets the search. Unrelated descendants
 * of a matching branch are not listed.
 */
export const filterTree = (
  index: TreeIndex,
  query: string | null,
  searchCaption: boolean,
  resolveName: (node: FilterBarTreeNode) => string = (node) => node.name
): TreeSearchResult => {
  if (query === '') {
    return {
      isSearching: false,
      matchedKeys: new Set(),
      visibleKeys: null,
      expandedKeys: null,
    };
  }

  const regex = new RegExp(escapeRegExp(query ?? 'null'), 'i');
  const matchedKeys = new Set<Key>();
  const visibleKeys = new Set<Key>();
  const expandedKeys = new Set<Key>();

  for (const entry of index.entries) {
    const { node } = entry;

    const isMatch =
      regex.test(resolveName(node)) ||
      Boolean(searchCaption && node.caption && regex.test(node.caption));

    if (!isMatch) continue;

    matchedKeys.add(entry.key);
    visibleKeys.add(entry.key);

    let parentKey = entry.parentKey;

    while (parentKey !== null) {
      visibleKeys.add(parentKey);
      expandedKeys.add(parentKey);
      parentKey = index.byKey.get(parentKey)?.parentKey ?? null;
    }
  }

  return { isSearching: true, matchedKeys, visibleKeys, expandedKeys };
};

/**
 * Resolves template `lockedValues` to keys, expanding a locked branch to its
 * entire subtree (including collapsed nodes).
 */
export const getTreeLockedKeys = (
  index: TreeIndex,
  lockedValues: readonly unknown[] = []
): Set<Key> => {
  const locked = new Set<Key>();

  if (lockedValues.length === 0) return locked;

  for (const entry of index.entries) {
    if (locked.has(entry.key)) continue;

    if (lockedValues.some((value) => value === entry.node.value)) {
      locked.add(entry.key);

      for (const descendantKey of index.descendantKeysByKey.get(entry.key) ??
        []) {
        locked.add(descendantKey);
      }
    }
  }

  return locked;
};

/**
 * Toggles a node and its subtree, updates ancestor branches so a fully
 * selected subtree checks its parent, and always keeps locked keys selected.
 */
export const toggleTreeNode = (
  index: TreeIndex,
  selected: ReadonlySet<Key>,
  locked: ReadonlySet<Key>,
  key: Key
): Set<Key> => {
  const next = new Set(selected);
  const entry = index.byKey.get(key);

  if (!entry || locked.has(key)) return next;

  const turnOn = !next.has(key);

  const apply = (targetKey: Key) => {
    if (locked.has(targetKey)) return;

    if (turnOn) next.add(targetKey);
    else next.delete(targetKey);
  };

  apply(key);

  for (const descendantKey of index.descendantKeysByKey.get(key) ?? []) {
    apply(descendantKey);
  }

  let parentKey = entry.parentKey;

  while (parentKey !== null) {
    const parent = index.byKey.get(parentKey);

    if (!parent) break;

    const descendants = index.descendantKeysByKey.get(parentKey) ?? [];

    const allSelected =
      descendants.length > 0 && descendants.every((item) => next.has(item));

    if (allSelected) next.add(parentKey);
    else next.delete(parentKey);

    parentKey = parent.parentKey;
  }

  for (const lockedKey of locked) next.add(lockedKey);

  return next;
};

type BranchTally = {
  count: number;
  enabledLeaves: number;
  selectedEnabledLeaves: number;
};

const EMPTY_TALLY: BranchTally = {
  count: 0,
  enabledLeaves: 0,
  selectedEnabledLeaves: 0,
};

/**
 * Number shown on the `multi-tree-select` trigger (distinct from the select-all
 * leaf counter). With no `mode`, every selected node outside `locked` counts.
 * `'leaves'` counts selected unlocked leaves. `'branches'` counts a fully selected branch as one,
 * a selected branch without selected leaves as one, and otherwise its selected
 * leaves and fully selected nested branches. Locked nodes never count; an
 * empty branch (`children: []`) counts as nothing.
 */
export const getTreeTriggerCount = (
  index: TreeIndex,
  selected: ReadonlySet<Key>,
  locked: ReadonlySet<Key>,
  mode?: FilterBarPipeSelectionCount
): number => {
  if (selected.size === 0) return 0;

  if (mode === 'leaves') {
    let count = 0;

    for (const key of selected) {
      if (index.leafKeys.has(key) && !locked.has(key)) count += 1;
    }

    return count;
  }

  if (mode === 'branches') {
    const tallies = new Map<Key, BranchTally>();

    // Pre-order guarantees every child is visited before its parent.
    for (let position = index.entries.length - 1; position >= 0; position--) {
      const entry = index.entries[position]!;

      if (locked.has(entry.key)) {
        tallies.set(
          entry.key,
          (index.childKeysByParent.get(entry.key) ?? []).reduce<BranchTally>(
            (sum, childKey) => {
              const child = tallies.get(childKey) ?? EMPTY_TALLY;

              return {
                count: sum.count + child.count,
                enabledLeaves: sum.enabledLeaves + child.enabledLeaves,
                selectedEnabledLeaves:
                  sum.selectedEnabledLeaves + child.selectedEnabledLeaves,
              };
            },
            EMPTY_TALLY
          )
        );

        continue;
      }

      if (!entry.isBranch) {
        const isSelected = selected.has(entry.key);

        tallies.set(entry.key, {
          count: isSelected ? 1 : 0,
          enabledLeaves: 1,
          selectedEnabledLeaves: isSelected ? 1 : 0,
        });

        continue;
      }

      const children = (
        index.childKeysByParent.get(entry.key) ?? []
      ).reduce<BranchTally>((sum, childKey) => {
        const child = tallies.get(childKey) ?? EMPTY_TALLY;

        return {
          count: sum.count + child.count,
          enabledLeaves: sum.enabledLeaves + child.enabledLeaves,
          selectedEnabledLeaves:
            sum.selectedEnabledLeaves + child.selectedEnabledLeaves,
        };
      }, EMPTY_TALLY);

      if (
        children.enabledLeaves > 0 &&
        children.selectedEnabledLeaves === children.enabledLeaves
      ) {
        tallies.set(entry.key, {
          count: 1,
          enabledLeaves: children.enabledLeaves,
          selectedEnabledLeaves: children.selectedEnabledLeaves,
        });
      } else if (
        selected.has(entry.key) &&
        children.enabledLeaves > 0 &&
        children.selectedEnabledLeaves === 0 &&
        children.count === 0
      ) {
        tallies.set(entry.key, {
          count: 1,
          enabledLeaves: children.enabledLeaves,
          selectedEnabledLeaves: 0,
        });
      } else {
        tallies.set(entry.key, children);
      }
    }

    return (index.childKeysByParent.get(null) ?? []).reduce<number>(
      (sum, key) => sum + (tallies.get(key)?.count ?? 0),
      0
    );
  }

  let count = 0;

  for (const key of selected) {
    if (!locked.has(key)) count += 1;
  }

  return count;
};

/**
 * Counts unlocked leaves "select all" would toggle: every leaf in the full
 * index (collapsed branches included) outside search, or only the matching
 * leaves among the visible nodes during search. Branches never count.
 */
export const getTreeSelectAllCount = (
  index: TreeIndex,
  visibleKeys: ReadonlySet<Key> | null,
  locked: ReadonlySet<Key>
): number => {
  let count = 0;

  for (const key of index.leafKeys) {
    if (locked.has(key)) continue;
    if (visibleKeys === null || visibleKeys.has(key)) count += 1;
  }

  return count;
};

/**
 * Initial expansion on open: every branch unless `defaultExpanded` is `false`,
 * in which case only the ancestors of strictly matched selected nodes expand.
 */
export const getInitialTreeExpandedKeys = (
  index: TreeIndex,
  defaultExpanded: boolean | undefined,
  selectedKeys: ReadonlySet<Key>
): Set<Key> => {
  if (defaultExpanded !== false) return new Set(index.branchKeys);

  const expanded = new Set<Key>();

  for (const key of selectedKeys) {
    let parentKey = index.byKey.get(key)?.parentKey ?? null;

    while (parentKey !== null) {
      expanded.add(parentKey);
      parentKey = index.byKey.get(parentKey)?.parentKey ?? null;
    }
  }

  return expanded;
};
