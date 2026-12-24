'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import type { Key, KeyboardEvent, RefObject } from 'react';

import {
  clsx,
  mergeProps,
  mergeRefs,
  useHover,
  useIsomorphicEffect,
  usePress,
  useResizeObserver,
} from '@koobiq/react-core';
import type { Node } from '@koobiq/react-core';
import {
  IconChevronRightS16,
  IconCircleXmark16,
  IconEllipsisVertical16,
  IconFloppyDisk16,
  IconList16,
  IconPencil16,
  IconPlus16,
  IconTrash16,
} from '@koobiq/react-icons';
import {
  Item,
  useListBox,
  useListState,
  useOption,
} from '@koobiq/react-primitives';
import type { ListState } from '@koobiq/react-primitives';

import { utilClasses } from '../../styles/utility';
import { Button } from '../Button';
import { Divider } from '../Divider';
import { ListItemText } from '../List';
import { ListItemAddon } from '../List/components';
import { ListItemContext } from '../List/components/ListItemText/ListItemContext';
import { Menu } from '../Menu';
import { Popover } from '../Popover';
import { SearchInput } from '../SearchInput';
import { Tooltip } from '../Tooltip';

import s from './FilterBar.module.css';
import { useFilterBarContext } from './FilterBarContext';
import { SaveFilterPopover } from './SaveFilterPopover';
import type {
  FilterBarController,
  FilterBarFilter,
  FilterBarFiltersConfig,
} from './types';
import { useFilterBarStrings } from './useFilterBarStrings';
import type { SaveFilterController } from './useSaveFilter';

const SAVE_NEW_KEY = 'action:save-new';
const EMPTY_KEY = 'empty';

type PickerEntry = {
  key: string;
  filter?: FilterBarFilter;
  isEmpty?: boolean;
};

type PickerOptionProps = {
  node: Node<PickerEntry>;
  state: ListState<PickerEntry>;
  currentName?: string;
  saveNewText: string;
  emptyText: string;
};

const PickerOption = ({
  node,
  state,
  currentName,
  saveNewText,
  emptyText,
}: PickerOptionProps) => {
  const domRef = useRef<HTMLLIElement>(null);

  const { optionProps, isSelected, isDisabled, isFocusVisible } = useOption(
    { key: node.key },
    state,
    domRef
  );

  const { hoverProps, isHovered } = useHover({ isDisabled });
  const { pressProps, isPressed } = usePress({ isDisabled });

  const entry = node.value;
  const label = entry?.filter?.name ?? saveNewText;

  // Require an actual saved filter before matching the name: with no filter
  // published both sides would be `undefined`, marking e.g. the "save new"
  // row as the current filter.
  const matchesCurrent = Boolean(
    entry?.filter && entry.filter.name === currentName
  );

  return (
    <li
      {...mergeProps(optionProps, hoverProps, pressProps)}
      ref={domRef}
      data-slot={
        entry?.filter
          ? 'filter-bar-saved-filter'
          : entry?.isEmpty
            ? 'filter-bar-picker-empty'
            : 'filter-bar-picker-save-new'
      }
      data-hovered={isHovered || undefined}
      data-pressed={isPressed || undefined}
      data-disabled={isDisabled || undefined}
      data-selected={isSelected || matchesCurrent || undefined}
      data-focus-visible={isFocusVisible || undefined}
      className={clsx(
        utilClasses.listItem,
        utilClasses.typography['text-normal']
      )}
      role="option"
      aria-selected={isSelected || matchesCurrent}
    >
      <ListItemContext.Provider value={{ ref: domRef, isHovered }}>
        {entry?.filter ? (
          <ListItemText showOverflowTooltip>{label}</ListItemText>
        ) : entry?.isEmpty ? (
          <span>{emptyText}</span>
        ) : (
          <>
            <ListItemAddon>
              <IconPlus16 />
            </ListItemAddon>
            <ListItemText>{label}</ListItemText>
          </>
        )}
      </ListItemContext.Provider>
    </li>
  );
};

type PickerListProps = {
  listRef: RefObject<HTMLUListElement | null>;
  entries: readonly PickerEntry[];
  currentName?: string;
  label: string;
  saveNewText: string;
  emptyText: string;
  onSelectFilter: (filter: FilterBarFilter) => void;
  onSaveNew: () => void;
};

const PickerList = ({
  listRef,
  entries,
  currentName,
  label,
  saveNewText,
  emptyText,
  onSelectFilter,
  onSaveNew,
}: PickerListProps) => {
  const activateKey = (key: Key) => {
    if (key === SAVE_NEW_KEY) {
      onSaveNew();

      return;
    }

    const entry = entries.find((item) => item.key === key);

    if (entry?.filter) onSelectFilter(entry.filter);
  };

  const state = useListState<PickerEntry>({
    items: entries,
    children: (entry) => {
      const textValue = entry.isEmpty
        ? emptyText
        : entry.filter
          ? entry.filter.name
          : saveNewText;

      return (
        <Item key={entry.key} textValue={textValue}>
          {textValue}
        </Item>
      );
    },
    selectionMode: 'single',
    // Selection stays empty: rows highlight the current filter by name match
    // (see PickerOption), so arrow keys only move focus and Enter/Space/click
    // activate the focused row through `onAction`.
    disabledKeys: new Set([EMPTY_KEY]),
    onSelectionChange: (keys) => {
      if (keys === 'all') return;

      const [key] = keys;

      if (key !== undefined) activateKey(key);
    },
  });

  const { listBoxProps } = useListBox(
    {
      'aria-label': label,
      escapeKeyBehavior: 'none',
      onAction: activateKey,
    },
    state,
    listRef
  );

  return (
    <ul
      {...listBoxProps}
      ref={listRef}
      className={clsx(s.selectList, s.filtersList, utilClasses.list)}
      data-padded
    >
      {[...state.collection].map((node) => (
        <PickerOption
          key={node.key}
          node={node}
          state={state}
          currentName={currentName}
          saveNewText={saveNewText}
          emptyText={emptyText}
        />
      ))}
    </ul>
  );
};

export type SavedFiltersProps = {
  controller: FilterBarController;
  config: FilterBarFiltersConfig;
  save: SaveFilterController;
};

/** Saved-filter picker, adjacent save/actions controls and async save dialog. */
export const SavedFilters = ({
  controller,
  config,
  save,
}: SavedFiltersProps) => {
  const context = useFilterBarContext();
  const fallbackStrings = useFilterBarStrings();
  const strings = context?.strings ?? fallbackStrings;

  const items = config.items;
  const isEmpty = items.length === 0;
  const { filter, state, replaceFilter, resetFilterChangedState } = controller;
  const isSaving = save.isSaving;

  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isActionsOpen, setIsActionsOpen] = useState(false);

  const [saveOpener, setSaveOpener] = useState<
    'main' | 'save-new' | 'actions' | null
  >(null);

  const [query, setQuery] = useState('');
  const [isNameClipped, setIsNameClipped] = useState(false);

  const [triggerSizeRef, triggerRect] = useResizeObserver<HTMLButtonElement>();
  const mainButtonRef = useRef<HTMLButtonElement | null>(null);
  const nameRef = useRef<HTMLSpanElement | null>(null);
  const saveNewButtonRef = useRef<HTMLButtonElement | null>(null);
  const actionsButtonRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);

  const isSaveDialogOpen = save.draft !== null;

  useIsomorphicEffect(() => {
    if (!isSaveDialogOpen) setSaveOpener(null);
  }, [isSaveDialogOpen]);

  useIsomorphicEffect(() => {
    const node = nameRef.current;

    setIsNameClipped(Boolean(node && node.scrollWidth > node.clientWidth));
  }, [filter?.name, triggerRect.width]);

  useIsomorphicEffect(() => {
    if (!isPickerOpen) return;

    setQuery('');
    searchInputRef.current?.focus();
  }, [isPickerOpen]);

  const filteredEntries = useMemo<PickerEntry[]>(() => {
    const normalized = query.toLowerCase();

    const matched = normalized
      ? items.filter((item) => item.name.toLowerCase().includes(normalized))
      : items;

    return [
      ...matched.map((item) => ({
        key: `filter:${items.indexOf(item)}`,
        filter: item,
      })),
      ...(matched.length === 0 ? [{ key: EMPTY_KEY, isEmpty: true }] : []),
      { key: SAVE_NEW_KEY },
    ];
  }, [items, query]);

  const selectFilter = useCallback(
    (source: FilterBarFilter) => {
      replaceFilter({
        ...source,
        pipes: source.pipes.map((pipe) => ({ ...pipe })),
      });

      config.onSelectFilter?.(source);
      setIsPickerOpen(false);
    },
    [replaceFilter, config]
  );

  // Opening the save dialog from the picker defers to the picker exit:
  // focus restored during the picker's teardown would otherwise blur-close
  // the dialog right after it opens.
  const pendingSaveOpenRef = useRef<(() => void) | null>(null);

  const openSaveDialog = useCallback(
    (
      mode: 'newFilter' | 'newName',
      opener: HTMLElement | null,
      openerKind: 'main' | 'save-new' | 'actions'
    ) => {
      const wasPickerOpen = isPickerOpen;

      setIsPickerOpen(false);
      setIsActionsOpen(false);
      setSaveOpener(openerKind);

      if (wasPickerOpen) {
        pendingSaveOpenRef.current = () => save.open(mode, opener);
      } else {
        save.open(mode, opener);
      }
    },
    [save, isPickerOpen]
  );

  const handlePickerExited = useCallback(() => {
    pendingSaveOpenRef.current?.();
    pendingSaveOpenRef.current = null;
  }, []);

  // A reopen inside the exit window cancels the pending exit callback while
  // the deferred save closure survives it: the reopened picker owns focus, so
  // the request ends with the reopen instead of firing on a later close.
  useIsomorphicEffect(() => {
    if (isPickerOpen) pendingSaveOpenRef.current = null;
  }, [isPickerOpen]);

  const handleAction = useCallback(
    (key: Key) => {
      setIsActionsOpen(false);

      const current = controller.filter;

      switch (key) {
        case 'save': {
          if (!current) return;

          // The installed filter and the submitted request are separate
          // records: later in-place edits or clears of the live pipes must
          // not mutate a submission the application retains.
          const copyPipes = () => current.pipes.map((pipe) => ({ ...pipe }));

          controller.replaceFilter({
            ...current,
            saved: true,
            changed: false,
            pipes: copyPipes(),
          });

          config.onSave?.({
            filter: {
              ...current,
              saved: true,
              changed: false,
              pipes: copyPipes(),
            },
            filterBar: save.filterBar,
            status: 'onlyChanges',
          });

          break;
        }

        case 'save-new':
          openSaveDialog('newFilter', actionsButtonRef.current, 'actions');
          break;
        case 'rename':
          openSaveDialog('newName', actionsButtonRef.current, 'actions');
          break;

        case 'reset': {
          if (!current) return;

          const updated = { ...current, changed: false };

          resetFilterChangedState();
          config.onResetFilterChanges?.(updated);
          break;
        }

        case 'delete':
          if (!current) return;

          config.onRemoveFilter?.(current);
          mainButtonRef.current?.focus();
          break;
        default:
          break;
      }
    },
    [
      controller,
      config,
      save.filterBar,
      openSaveDialog,
      resetFilterChangedState,
    ]
  );

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setIsPickerOpen(false);

      return;
    }

    event.stopPropagation();

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      listRef.current?.focus();
    }
  };

  const showSaveNew = state.isChanged && !state.isSaved;
  const showActions = state.isSaved;
  const hasAdjacentButton = showSaveNew || showActions;
  const isHighlightedFilter = Boolean(filter?.changed || filter?.saved);

  const triggerVariant = isHighlightedFilter
    ? 'fade-contrast-filled'
    : 'fade-contrast-outline';

  const defaultName =
    config.defaultName ?? strings.format('filters', 'defaultName');

  const showDefaultIcon = !filter?.name && !config.children;

  const triggerContent = filter?.name ? (
    <span ref={nameRef} className={s.filtersName}>
      {filter.name}
    </span>
  ) : (
    (config.children ?? (
      <span ref={nameRef} className={s.filtersName}>
        {defaultName}
      </span>
    ))
  );

  const isMainExpanded =
    isPickerOpen || (isSaveDialogOpen && saveOpener === 'main');

  const isSaveNewExpanded = isSaveDialogOpen && saveOpener === 'save-new';

  const isActionsExpanded =
    isActionsOpen || (isSaveDialogOpen && saveOpener === 'actions');

  const pickerLabel = filter?.name || defaultName;
  const saveNewLabel = strings.format('filters', 'saveNewFilterTooltip');
  const actionsLabel = strings.format('filters', 'actionsTooltip');

  const isSavedAndChanged = state.isSavedAndChanged;
  const isReadOnly = state.isReadOnly;

  return (
    <div className={s.filters} data-slot="filter-bar-filters">
      <Tooltip
        isDisabled={
          !isNameClipped || isSaving || isPickerOpen || isSaveDialogOpen
        }
        control={({ ref: tooltipRef, ...tooltipProps }) => (
          <Button
            {...tooltipProps}
            ref={(node) => {
              mainButtonRef.current = node;
              save.fallbackFocusRef.current = node;
              triggerSizeRef.current = node;
              tooltipRef?.(node);
            }}
            className={clsx(
              s.filtersTrigger,
              isHighlightedFilter && s.filtersChanged,
              hasAdjacentButton && s.filtersHasAction
            )}
            variant={triggerVariant}
            startIcon={showDefaultIcon ? <IconList16 /> : undefined}
            isDisabled={isSaving}
            data-changed-filter={isHighlightedFilter || undefined}
            aria-expanded={isMainExpanded || undefined}
            aria-haspopup="listbox"
            onPress={() => setIsPickerOpen((open) => !open)}
          >
            {triggerContent}
          </Button>
        )}
      >
        {pickerLabel}
      </Tooltip>

      <Popover
        type="listbox"
        isOpen={isPickerOpen}
        onOpenChange={setIsPickerOpen}
        anchorRef={mainButtonRef}
        placement="bottom start"
        offset={4}
        size="auto"
        style={{
          minInlineSize: Math.max(
            mainButtonRef.current?.offsetWidth ?? 200,
            200
          ),
          maxInlineSize: 'var(--kbq-panel-size-width-max, 640px)',
        }}
        hideArrow
        isNonModal
        data-slot="filter-bar-picker-popover"
        className={s.selectPopover}
        slotProps={{
          backdrop: { hidden: true },
          dialog: { 'aria-label': pickerLabel },
          transition: { onExited: handlePickerExited },
        }}
      >
        {isEmpty ? (
          <PickerList
            listRef={listRef}
            entries={[{ key: SAVE_NEW_KEY }]}
            label={pickerLabel}
            saveNewText={strings.format('filters', 'saveAsNewFilter')}
            emptyText={strings.format('filters', 'searchEmptyResult')}
            onSelectFilter={selectFilter}
            onSaveNew={() =>
              openSaveDialog('newFilter', mainButtonRef.current, 'main')
            }
          />
        ) : (
          <div className={s.filtersPicker}>
            <div
              role="none"
              data-slot="filter-bar-picker-search"
              className={s.filtersSearch}
              onMouseDown={(event) => {
                if (event.target !== event.currentTarget) return;

                event.preventDefault();
                searchInputRef.current?.focus();
              }}
            >
              <SearchInput
                ref={searchInputRef}
                autoFocus
                fullWidth
                variant="transparent"
                isLabelHidden
                label={strings.format('filters', 'searchPlaceholder')}
                placeholder={strings.format('filters', 'searchPlaceholder')}
                value={query}
                onChange={setQuery}
                slotProps={{
                  input: { onKeyDown: handleSearchKeyDown },
                }}
              />
            </div>
            <Divider orientation="horizontal" disablePaddings />
            <PickerList
              listRef={listRef}
              entries={filteredEntries}
              currentName={filter?.name}
              label={pickerLabel}
              saveNewText={strings.format('filters', 'saveAsNewFilter')}
              emptyText={strings.format('filters', 'searchEmptyResult')}
              onSelectFilter={selectFilter}
              onSaveNew={() =>
                openSaveDialog('newFilter', mainButtonRef.current, 'main')
              }
            />
          </div>
        )}
      </Popover>

      {showSaveNew && (
        <div className={s.actionWrapper}>
          <Tooltip
            isDisabled={isSaving || isSaveNewExpanded}
            control={({ ref: tooltipRef, ...tooltipProps }) => (
              <Button
                {...tooltipProps}
                ref={(node) => {
                  saveNewButtonRef.current = node;
                  tooltipRef?.(node);
                }}
                className={clsx(
                  s.action,
                  isHighlightedFilter && s.filtersChanged
                )}
                variant={triggerVariant}
                onlyIcon
                startIcon={<IconFloppyDisk16 />}
                isDisabled={isSaving}
                data-changed-filter={isHighlightedFilter || undefined}
                aria-expanded={isSaveNewExpanded || undefined}
                aria-label={saveNewLabel}
                onPress={() =>
                  openSaveDialog(
                    'newFilter',
                    saveNewButtonRef.current,
                    'save-new'
                  )
                }
              />
            )}
          >
            {saveNewLabel}
          </Tooltip>
          <span className={s.divider} aria-hidden="true" />
        </div>
      )}

      {showActions && (
        <Menu
          isOpen={isActionsOpen}
          onOpenChange={setIsActionsOpen}
          placement="bottom start"
          onAction={handleAction}
          control={(menuControlProps) => (
            <div className={s.actionWrapper}>
              <Button
                {...menuControlProps}
                ref={mergeRefs(actionsButtonRef, menuControlProps.ref)}
                className={clsx(
                  s.action,
                  isHighlightedFilter && s.filtersChanged
                )}
                variant={triggerVariant}
                onlyIcon
                startIcon={<IconEllipsisVertical16 />}
                isDisabled={isSaving}
                data-changed-filter={isHighlightedFilter || undefined}
                aria-expanded={isActionsExpanded || undefined}
                aria-label={actionsLabel}
              />
              {isSavedAndChanged && (
                <span
                  className={s.filtersChangedIndicator}
                  aria-hidden="true"
                />
              )}
              <span className={s.divider} aria-hidden="true" />
            </div>
          )}
        >
          {isSavedAndChanged && !isReadOnly ? (
            <Menu.Item
              key="save"
              textValue={strings.format('filters', 'saveChangesButton')}
            >
              <ListItemAddon>
                <IconFloppyDisk16 />
              </ListItemAddon>
              <ListItemText autoWidth>
                {strings.format('filters', 'saveChangesButton')}
              </ListItemText>
              <span
                className={s.filtersMenuChangeIndicator}
                aria-hidden="true"
              />
            </Menu.Item>
          ) : null}
          <Menu.Item
            key="save-new"
            textValue={strings.format('filters', 'saveAsNewButton')}
          >
            <ListItemAddon>
              <IconPlus16 />
            </ListItemAddon>
            <ListItemText>
              {strings.format('filters', 'saveAsNewButton')}
            </ListItemText>
          </Menu.Item>
          {!isReadOnly ? (
            <Menu.Item
              key="rename"
              textValue={strings.format('filters', 'change')}
            >
              <ListItemAddon>
                <IconPencil16 />
              </ListItemAddon>
              <ListItemText>{strings.format('filters', 'change')}</ListItemText>
            </Menu.Item>
          ) : null}
          {isSavedAndChanged || !isReadOnly ? <Menu.Divider /> : null}
          {isSavedAndChanged ? (
            <Menu.Item
              key="reset"
              textValue={strings.format('filters', 'resetChanges')}
            >
              <ListItemAddon>
                <IconCircleXmark16 />
              </ListItemAddon>
              <ListItemText>
                {strings.format('filters', 'resetChanges')}
              </ListItemText>
            </Menu.Item>
          ) : null}
          {!isReadOnly ? (
            <Menu.Item
              key="delete"
              textValue={strings.format('filters', 'remove')}
            >
              <ListItemAddon>
                <IconTrash16 />
              </ListItemAddon>
              <ListItemText>{strings.format('filters', 'remove')}</ListItemText>
            </Menu.Item>
          ) : null}
        </Menu>
      )}

      {showActions ? (
        <IconChevronRightS16
          aria-hidden="true"
          data-slot="filter-bar-filters-arrow"
          className={s.filtersArrow}
        />
      ) : (
        <Divider
          orientation="vertical"
          disablePaddings
          data-slot="filter-bar-filters-divider"
          className={s.filtersDivider}
        />
      )}

      <SaveFilterPopover save={save} anchorRef={mainButtonRef} />
    </div>
  );
};

SavedFilters.displayName = 'SavedFilters';
