'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode, RefObject } from 'react';

import {
  clsx,
  mergeProps,
  useCollator,
  useElementSize,
  useHover,
  useIsomorphicEffect,
  usePress,
} from '@koobiq/react-core';
import type { Key, Node } from '@koobiq/react-core';
import {
  Item,
  useListBox,
  useListState,
  useOption,
} from '@koobiq/react-primitives';
import type { ListState } from '@koobiq/react-primitives';

import { utilClasses } from '../../../styles/utility';
import { Badge } from '../../Badge';
import { Button } from '../../Button';
import { Highlight } from '../../Highlight';
import { splitByQuery } from '../../Highlight/utils';
import { ListEmptyState } from '../../List/components';
import { ListItemContext } from '../../List/components/ListItemText/ListItemContext';
import { Popover } from '../../Popover';
import { SearchInput } from '../../SearchInput';
import s from '../FilterBar.module.css';
import { useFilterBarContext } from '../FilterBarContext';
import { PipeControl } from '../PipeControl';
import type {
  FilterBarNameResolver,
  FilterBarOptionComparator,
  FilterBarPipe,
  FilterBarPipeRendererProps,
  FilterBarSelectOption,
} from '../types';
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
import { OptionText } from './OptionText';
import {
  areKeySetsEqual,
  compareOptions,
  filterFlatOptions,
  getDisplayValues,
  getOptionCollectionKey,
  getOptionTriggerText,
  isFilterBarSelectOption,
  resolveOptionName,
  tokenizeSearchQuery,
} from './selectOptions';
import { SelectPanel } from './SelectPanel';

const SELECT_ALL_KEY = 'select-all';
const EMPTY_OPTIONS: FilterBarSelectOption[] = [];

type FlatEntry = {
  option?: FilterBarSelectOption;
  isSelectAll?: boolean;
};

type TokenHighlightProps = {
  text: string;
  tokens: readonly string[];
};

/** Highlights every search token independently, reusing `Highlight` per pass. */
const TokenHighlight = ({ text, tokens }: TokenHighlightProps) => {
  const collator = useCollator({ usage: 'search', sensitivity: 'base' });
  const [first, ...rest] = tokens;

  if (!first) return <>{text}</>;

  if (rest.length === 0) return <Highlight text={text} query={first} />;

  return (
    <>
      {splitByQuery(text, first, collator).map((part, index) =>
        part.isMatch ? (
          <Highlight key={index} text={part.text} query={first} />
        ) : (
          <TokenHighlight key={index} text={part.text} tokens={rest} />
        )
      )}
    </>
  );
};

const seedKeys = (
  value: unknown,
  entries: readonly { option: FilterBarSelectOption; key: string }[],
  lockedKeys: ReadonlySet<Key>,
  compareWith?: FilterBarOptionComparator
): Set<Key> => {
  const committed = Array.isArray(value)
    ? value.filter(isFilterBarSelectOption)
    : isFilterBarSelectOption(value)
      ? [value]
      : [];

  return new Set(
    entries
      .filter(
        ({ option, key }) =>
          lockedKeys.has(key) ||
          committed.some((item) => compareOptions(item, option, compareWith))
      )
      .map(({ key }) => key)
  );
};

type FlatSelectOptionItemProps = {
  node: Node<FlatEntry>;
  state: ListState<FlatEntry>;
  pipe: FilterBarPipe;
  nameResolver?: FilterBarNameResolver;
  multiline: boolean;
  isMultiple: boolean;
  renderOption?: (option: FilterBarSelectOption, query?: string) => ReactNode;
  query: string;
  tokens: readonly string[];
  selectAllLabel: string;
  selectAllState: SelectAllState;
  selectAllCount?: number;
};

const FlatSelectOptionItem = ({
  node,
  state,
  pipe,
  nameResolver,
  multiline,
  isMultiple,
  renderOption,
  query,
  tokens,
  selectAllLabel,
  selectAllState,
  selectAllCount,
}: FlatSelectOptionItemProps) => {
  const domRef = useRef<HTMLLIElement>(null);

  const { optionProps, isSelected, isDisabled, isFocusVisible } = useOption(
    { key: node.key },
    state,
    domRef
  );

  const { hoverProps, isHovered } = useHover({ isDisabled });
  const { isPressed, pressProps } = usePress({ isDisabled });

  const entry = node.value;
  const isSelectAll = Boolean(entry?.isSelectAll);
  const option = entry?.option;

  const label = option
    ? resolveOptionName(option, pipe, nameResolver)
    : selectAllLabel;

  const searchTokens = option?.caption && !renderOption ? tokens : [];

  return (
    <li
      {...mergeProps(optionProps, hoverProps, pressProps)}
      ref={domRef}
      data-slot={isSelectAll ? 'filter-bar-select-all' : 'filter-bar-option'}
      data-align={
        (option?.caption && !renderOption) || multiline ? 'start' : 'center'
      }
      data-hovered={isHovered || undefined}
      data-pressed={isPressed || undefined}
      data-disabled={isDisabled || undefined}
      data-selected={
        (isSelectAll ? selectAllState === 'checked' : isSelected) || undefined
      }
      data-focus-visible={isFocusVisible || undefined}
      aria-selected={isSelectAll ? selectAllState === 'checked' : isSelected}
      aria-checked={
        isSelectAll
          ? selectAllState === 'indeterminate'
            ? 'mixed'
            : selectAllState === 'checked'
          : undefined
      }
      className={clsx(
        utilClasses.listItem,
        utilClasses.typography['text-normal']
      )}
      role="option"
    >
      {isMultiple && (
        <OptionMark
          className={s.selectOptionMark}
          isSelected={isSelectAll ? selectAllState !== 'unchecked' : isSelected}
          isIndeterminate={isSelectAll && selectAllState === 'indeterminate'}
          isDisabled={isDisabled}
          isHovered={isHovered}
        />
      )}
      <ListItemContext.Provider value={{ ref: domRef, isHovered }}>
        {renderOption && option ? (
          renderOption(option, query || undefined)
        ) : (
          <OptionText
            multiline={multiline}
            tooltipText={label}
            caption={
              option?.caption ? (
                <TokenHighlight text={option.caption} tokens={searchTokens} />
              ) : undefined
            }
          >
            {option ? (
              <TokenHighlight text={label} tokens={searchTokens} />
            ) : (
              <>
                <span>{selectAllLabel}</span>
                {selectAllCount !== undefined && (
                  <span
                    data-slot="filter-bar-select-all-counter"
                    className={s.selectAllCounter}
                  >
                    {selectAllCount}
                  </span>
                )}
              </>
            )}
          </OptionText>
        )}
      </ListItemContext.Provider>
    </li>
  );
};

type FlatSelectListProps = {
  listRef: RefObject<HTMLUListElement | null>;
  style?: CSSProperties;
  pipe: FilterBarPipe;
  nameResolver?: FilterBarNameResolver;
  entries: readonly { option: FilterBarSelectOption; key: string }[];
  filteredOptions: readonly FilterBarSelectOption[];
  selectedKeys: ReadonlySet<Key>;
  disabledKeys: ReadonlySet<Key>;
  isMultiple: boolean;
  showSelectAll: boolean;
  selectAllState: SelectAllState;
  selectAllCount?: number;
  selectAllLabel: string;
  label: string;
  multiline: boolean;
  renderOption?: (option: FilterBarSelectOption, query?: string) => ReactNode;
  query: string;
  tokens: readonly string[];
  noItemsText: string;
  onToggleOption: (key: Key) => void;
  onToggleKeys: (keys: Set<Key>) => void;
  onToggleAll: () => void;
};

const FlatSelectList = ({
  listRef,
  style,
  pipe,
  nameResolver,
  entries,
  filteredOptions,
  selectedKeys,
  disabledKeys,
  isMultiple,
  showSelectAll,
  selectAllState,
  selectAllCount,
  selectAllLabel,
  label,
  multiline,
  renderOption,
  query,
  tokens,
  noItemsText,
  onToggleOption,
  onToggleKeys,
  onToggleAll,
}: FlatSelectListProps) => {
  const items = useMemo<FlatEntry[]>(() => {
    const visible = new Set(filteredOptions.map(getOptionCollectionKey));

    return [
      ...(showSelectAll ? [{ isSelectAll: true }] : []),
      ...entries.filter(({ key }) => visible.has(key)),
    ];
  }, [entries, filteredOptions, showSelectAll]);

  const state = useListState<FlatEntry>({
    items,
    children: (entry) => {
      const option = entry.option;
      const isSelectAll = entry.isSelectAll || !option;

      const textValue = option
        ? resolveOptionName(option, pipe, nameResolver)
        : selectAllLabel;

      return (
        <Item
          key={isSelectAll ? SELECT_ALL_KEY : getOptionCollectionKey(option)}
          textValue={textValue}
        >
          {textValue}
        </Item>
      );
    },
    selectionMode: isMultiple ? 'multiple' : 'single',
    selectedKeys,
    disabledKeys,
    onSelectionChange: (keys) => {
      if (keys === 'all' || keys.has(SELECT_ALL_KEY)) {
        onToggleAll();

        return;
      }

      if (!isMultiple) {
        const [first] = keys;

        if (first !== undefined) {
          onToggleOption(first);
        } else {
          const [current] = selectedKeys;

          if (current !== undefined) onToggleOption(current);
        }
      } else {
        onToggleKeys(new Set(keys));
      }
    },
  });

  const { listBoxProps } = useListBox(
    {
      'aria-label': label,
      escapeKeyBehavior: 'none',
    },
    state,
    listRef
  );

  return (
    <ul
      {...listBoxProps}
      ref={listRef}
      style={style}
      data-padded
      className={clsx(s.selectList, utilClasses.list)}
    >
      {[...state.collection].map((node) => (
        <FlatSelectOptionItem
          key={node.key}
          node={node}
          state={state}
          pipe={pipe}
          nameResolver={nameResolver}
          multiline={multiline}
          isMultiple={isMultiple}
          renderOption={renderOption}
          query={query}
          tokens={tokens}
          selectAllLabel={selectAllLabel}
          selectAllState={selectAllState}
          selectAllCount={selectAllCount}
        />
      ))}
      <ListEmptyState
        isEmpty={state.collection.size === 0}
        noItemsText={noItemsText}
      />
    </ul>
  );
};

/** Single-select and multiselect pipe sharing a searchable, capped flat option panel. */
export const FlatSelectPipe = (props: FilterBarPipeRendererProps) => {
  const { pipe, template, label, onChange, onClear, onRemove } = props;

  const { triggerRef, isOpen, isDisabled, close, onOpenChange } =
    usePipeEditor(props);

  const context = useFilterBarContext();
  const fallbackStrings = useFilterBarStrings();
  const strings = context?.strings ?? fallbackStrings;

  const isMultiple = pipe.type === 'multiselect';

  const allEqualsNone =
    pipe.selectedAllEqualsSelectedNothing ??
    !(context?.retainAllSelectedValues ?? false);

  const values = useMemo(() => {
    const rawValues: readonly unknown[] | undefined = template?.values;

    return Array.isArray(rawValues)
      ? rawValues.filter(isFilterBarSelectOption)
      : undefined;
  }, [template?.values]);

  const compareWith = template?.compareWith;
  const getOptionText = template?.getOptionText;
  const lockedValues = template?.lockedValues;
  const multiline = Boolean(template?.multilineOptions);

  const customRenderer = template?.renderOption;

  const renderOption = useMemo(
    () =>
      customRenderer
        ? (option: FilterBarSelectOption, query?: string) =>
            customRenderer(option, query)
        : undefined,
    [customRenderer]
  );

  const options = values ?? EMPTY_OPTIONS;
  const nameResolver = context?.nameResolver;

  const entries = useMemo(
    () =>
      options.map((option) => ({
        option,
        key: getOptionCollectionKey(option),
      })),
    [options]
  );

  const lockedOptions = useMemo(
    () =>
      isMultiple
        ? (lockedValues ?? []).filter(isFilterBarSelectOption)
        : EMPTY_OPTIONS,
    [isMultiple, lockedValues]
  );

  const lockedKeys = useMemo<ReadonlySet<Key>>(
    () =>
      new Set<Key>(
        entries
          .filter(({ option }) =>
            lockedOptions.some((locked) =>
              compareOptions(locked, option, compareWith)
            )
          )
          .map(({ key }) => key)
      ),
    [entries, lockedOptions, compareWith]
  );

  const eligibleAllKeys = useMemo<ReadonlySet<Key>>(
    () =>
      new Set<Key>(
        entries.filter(({ key }) => !lockedKeys.has(key)).map(({ key }) => key)
      ),
    [entries, lockedKeys]
  );

  const [query, setQuery] = useState('');

  const [selection, setSelection] = useState(() => ({
    pipe,
    keys: seedKeys(pipe.value, entries, lockedKeys, compareWith),
    sentinel: false,
  }));

  const [wasOpen, setWasOpen] = useState(isOpen);

  if (selection.pipe !== pipe || (isOpen && !wasOpen)) {
    setWasOpen(isOpen);

    if (isOpen && !wasOpen) {
      setQuery('');
    }

    setSelection({
      pipe,
      keys: seedKeys(pipe.value, entries, lockedKeys, compareWith),
      sentinel: false,
    });
  } else if (!isOpen && wasOpen) {
    setWasOpen(false);
  }

  const lastCommittedRef = useRef<unknown>(pipe.value);
  const lastInputsRef = useRef({ entries, compareWith, lockedKeys });
  const wasOpenRef = useRef(false);
  const listRef = useRef<HTMLUListElement>(null);
  const { ref: sizeRef, width } = useElementSize<HTMLElement>();

  // Re-seed the open panel on template option/comparator changes and external
  // value replacement, keeping the draft across synchronous echoes of our own
  // commits (where `[]` is the all-selected sentinel). Opening re-seeds during
  // render above so checkboxes never mount stale and animate out on reopen.
  useIsomorphicEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    const inputs = lastInputsRef.current;

    const lockedChanged = !areKeySetsEqual(inputs.lockedKeys, lockedKeys);

    const optionsChanged =
      inputs.entries !== entries || inputs.compareWith !== compareWith;

    wasOpenRef.current = isOpen;
    lastInputsRef.current = { entries, compareWith, lockedKeys };

    if (justOpened) {
      lastCommittedRef.current = pipe.value;

      return;
    }

    if (
      !isOpen ||
      (!optionsChanged &&
        !lockedChanged &&
        pipe.value === lastCommittedRef.current)
    ) {
      return;
    }

    lastCommittedRef.current = pipe.value;

    if (!optionsChanged && lockedChanged) {
      // A lock-only update keeps an active all-selected sentinel: reconcile
      // the draft with the new locked keys instead of reseeding from `[]`.
      setSelection((prev) =>
        prev.sentinel &&
        allEqualsNone &&
        Array.isArray(pipe.value) &&
        pipe.value.length === 0
          ? {
              pipe,
              keys: new Set(entries.map(({ key }) => key)),
              sentinel: true,
            }
          : {
              ...prev,
              sentinel: false,
              keys: seedKeys(pipe.value, entries, lockedKeys, compareWith),
            }
      );

      return;
    }

    setSelection((prev) => ({
      ...prev,
      sentinel: false,
      keys: seedKeys(pipe.value, entries, lockedKeys, compareWith),
    }));
  }, [isOpen, pipe, entries, lockedKeys, compareWith, allEqualsNone]);

  // Silently fold missing locked values into an incoming multiselect value,
  // never turning the "all selected -> []" sentinel into a locked-only value
  // (even when every option is locked).
  useIsomorphicEffect(() => {
    if (!isMultiple) return;

    if (
      allEqualsNone &&
      selection.sentinel &&
      Array.isArray(pipe.value) &&
      pipe.value.length === 0
    ) {
      return;
    }

    const committed = Array.isArray(pipe.value)
      ? pipe.value.filter(isFilterBarSelectOption)
      : null;

    const merged = mergeLockedEntries(committed, lockedOptions, (a, b) =>
      compareOptions(a, b, compareWith)
    );

    if (merged !== pipe.value) {
      pipe.value = merged;
      lastCommittedRef.current = merged;
    }
  }, [
    isMultiple,
    pipe,
    lockedOptions,
    compareWith,
    allEqualsNone,
    selection.sentinel,
    eligibleAllKeys.size,
  ]);

  const noOptions = options.length === 0;

  const filteredOptions = useMemo(
    () =>
      filterFlatOptions(options, query, !renderOption, (option) =>
        resolveOptionName(option, pipe, nameResolver)
      ),
    [options, query, renderOption, pipe, nameResolver]
  );

  const tokens = useMemo(() => tokenizeSearchQuery(query), [query]);

  const visibleEligibleKeys = useMemo<ReadonlySet<Key>>(
    () =>
      new Set<Key>(
        filteredOptions
          .map(getOptionCollectionKey)
          .filter((key) => !lockedKeys.has(key))
      ),
    [filteredOptions, lockedKeys]
  );

  const commitSelection = useCallback(
    (nextKeys: Set<Key>) => {
      const selectedOptions = entries
        .filter(({ key }) => nextKeys.has(key))
        .map(({ option }) => option);

      const selectedCount = countSelected(nextKeys, eligibleAllKeys);

      const sentinel =
        allEqualsNone &&
        eligibleAllKeys.size > 0 &&
        selectedCount === eligibleAllKeys.size;

      const nextValue = sentinel ? [] : selectedOptions;

      setSelection({ pipe, keys: nextKeys, sentinel });
      lastCommittedRef.current = nextValue;
      onChange(nextValue);
    },
    [entries, eligibleAllKeys, allEqualsNone, pipe, onChange]
  );

  const handleToggleAll = useCallback(() => {
    if (!isMultiple || visibleEligibleKeys.size === 0) return;

    commitSelection(toggleAll(selection.keys, visibleEligibleKeys));
  }, [isMultiple, visibleEligibleKeys, commitSelection, selection.keys]);

  const handleToggleOption = useCallback(
    (key: Key) => {
      const entry = entries.find((item) => item.key === key);

      if (!entry) return;

      if (!isMultiple) {
        setSelection({ pipe, keys: new Set([key]), sentinel: false });
        lastCommittedRef.current = entry.option;
        onChange(entry.option);
        close();

        return;
      }

      if (lockedKeys.has(key)) return;

      const nextKeys = new Set(selection.keys);

      if (nextKeys.has(key)) {
        nextKeys.delete(key);
      } else {
        nextKeys.add(key);
      }

      commitSelection(nextKeys);
    },
    [
      entries,
      isMultiple,
      pipe,
      onChange,
      close,
      selection.keys,
      lockedKeys,
      commitSelection,
    ]
  );

  const handleToggleKeys = useCallback(
    (keys: Set<Key>) => {
      keys.delete(SELECT_ALL_KEY);

      for (const key of lockedKeys) {
        keys.add(key);
      }

      commitSelection(keys);
    },
    [commitSelection, lockedKeys]
  );

  const committedOptions = useMemo(
    () =>
      isMultiple
        ? Array.isArray(pipe.value)
          ? pipe.value.filter(isFilterBarSelectOption)
          : []
        : isFilterBarSelectOption(pipe.value)
          ? [pipe.value]
          : [],
    [isMultiple, pipe.value]
  );

  const isLockedValue = useCallback(
    (value: FilterBarSelectOption) =>
      lockedOptions.some((locked) =>
        compareOptions(locked, value, compareWith)
      ),
    [lockedOptions, compareWith]
  );

  const hasOnlyLockedValues =
    isMultiple &&
    committedOptions.length > 0 &&
    committedOptions.every(isLockedValue);

  const isEmpty =
    committedOptions.length === 0 || (isMultiple && hasOnlyLockedValues);

  const displayValues = useMemo(() => {
    if (isEmpty) return [];

    const unlocked = committedOptions.filter((value) => !isLockedValue(value));

    return isMultiple
      ? getDisplayValues(unlocked, options, compareWith)
      : committedOptions;
  }, [
    isEmpty,
    isMultiple,
    committedOptions,
    isLockedValue,
    options,
    compareWith,
  ]);

  const triggerText = (() => {
    if (displayValues.length !== 1) return '';

    const value = displayValues[0]!;

    const matched = options.find((option) =>
      compareOptions(option, value, compareWith)
    );

    return getOptionTriggerText(
      matched ?? value,
      options,
      pipe,
      nameResolver,
      Boolean(renderOption),
      getOptionText
    );
  })();

  const selectAllState = getSelectAllState(selection.keys, eligibleAllKeys);

  const selectAllCount = pipe.selectAllCounter
    ? countSelected(visibleEligibleKeys, eligibleAllKeys)
    : undefined;

  const searchLabel = strings.format('search', 'placeholder');
  const selectAllLabel = strings.format('pipe', 'selectAll');

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      close();
    }
  };

  useIsomorphicEffect(() => {
    if (!isOpen || noOptions || pipe.search) return;

    listRef.current?.focus();
  }, [isOpen, noOptions, pipe.search]);

  const action =
    pipe.removable || (pipe.cleanable && !isEmpty)
      ? pipe.cleanable
        ? 'clear'
        : 'remove'
      : undefined;

  const handleClear = () => {
    const cleared = isMultiple ? [...lockedOptions] : null;

    setSelection({
      pipe,
      keys: seedKeys(cleared, entries, lockedKeys, compareWith),
      sentinel: false,
    });

    lastCommittedRef.current = cleared;
    onClear(cleared);
  };

  return (
    <Popover
      type="listbox"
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
            isMultiple && displayValues.length > 1 ? (
              <Badge size="compact" variant="contrast">
                {displayValues.length}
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
              value={query}
              onChange={setQuery}
              slotProps={{
                input: {
                  onKeyDown: (event) => {
                    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                      event.preventDefault();
                      listRef.current?.focus();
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
        <FlatSelectList
          listRef={listRef}
          pipe={pipe}
          nameResolver={nameResolver}
          entries={entries}
          filteredOptions={filteredOptions}
          selectedKeys={selection.keys}
          disabledKeys={lockedKeys}
          isMultiple={isMultiple}
          showSelectAll={Boolean(
            isMultiple && pipe.selectAll && visibleEligibleKeys.size > 0
          )}
          selectAllState={selectAllState}
          selectAllCount={selectAllCount}
          selectAllLabel={selectAllLabel}
          label={label}
          multiline={multiline}
          renderOption={renderOption}
          query={query}
          tokens={tokens}
          noItemsText={strings.format('pipe', 'emptySearchResult')}
          onToggleOption={handleToggleOption}
          onToggleKeys={handleToggleKeys}
          onToggleAll={handleToggleAll}
        />
      </SelectPanel>
    </Popover>
  );
};

FlatSelectPipe.displayName = 'FlatSelectPipe';
