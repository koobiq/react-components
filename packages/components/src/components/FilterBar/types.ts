import type {
  CSSProperties,
  ComponentType,
  DOMAttributes,
  HTMLAttributes,
  ReactElement,
  ReactNode,
} from 'react';

import type { DateTimeDuration, DateValue } from '@internationalized/date';
import type { DataAttributeProps, ExtendableProps } from '@koobiq/react-core';

/** Identity of a pipe or pipe template: `id ?? name`. */
export type FilterBarPipeId = string | number;

export const filterBarBuiltInPipeTypes = [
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

export type FilterBarBuiltInPipeType =
  (typeof filterBarBuiltInPipeTypes)[number];

export type FilterBarPipeType = FilterBarBuiltInPipeType | (string & {});

export type FilterBarPipeSelectionCount = 'leaves' | 'branches';

/** Option shape stored by the `select` and `multiselect` pipes. */
export type FilterBarSelectOption<V = unknown> = {
  name: string;
  value: V;
  id?: FilterBarPipeId;
  nameKey?: string;
  caption?: string;
};

/** @deprecated Use `FilterBarSelectOption` instead. */
export type FilterBarSelectValue = FilterBarSelectOption;

/** Compares two flat options; a nullish option never matches another option. */
export type FilterBarOptionComparator = (
  a: FilterBarSelectOption | null | undefined,
  b: FilterBarSelectOption | null | undefined
) => boolean;

/** Derives the trigger text of a flat option rendered by `renderOption`. */
export type FilterBarOptionTextResolver = (
  option: FilterBarSelectOption
) => string;

/** Preset shape stored by the `date` and `datetime` pipes. */
export type FilterBarDatePreset = {
  name?: string;
  nameKey?: string;
  start?: string | DateTimeDuration;
  end?: string;
};

/** Stored value of a `date` or `datetime` pipe: a preset or a custom ISO range. */
export type FilterBarDateTimeValue = FilterBarDatePreset;

/** Applied custom range of the `date` and `datetime` pipes. */
export type FilterBarDateRangeValue = {
  start: string;
  end: string;
};

/**
 * Node shape rendered by the `tree-select` and `multi-tree-select` pipes.
 * Persisted values are matched strictly (`===`) against `value`, so scalar
 * string/number/boolean values are recommended over object references.
 */
export type FilterBarTreeNode<V = unknown> = {
  name: string;
  value: V;
  children: FilterBarTreeNode<V>[] | null;
  nameKey?: string;
  caption?: string;
};

export type FilterBarTreeSelectNode = FilterBarTreeNode<unknown>;

type FilterBarPipeBase = {
  id?: FilterBarPipeId;
  name: string;
  nameKey?: string;
  cleanable: boolean;
  removable: boolean;
  disabled: boolean;
  openOnAdd?: boolean;
  openOnReset?: boolean;
  /** Adds a search field above the options of a select-family panel. */
  search?: boolean;
  /** Shows a "select all" row in a multiselect panel. */
  selectAll?: boolean;
  /** Shows how many unlocked options "select all" would toggle. */
  selectAllCounter?: boolean;
  defaultExpanded?: boolean;
  selectionCount?: FilterBarPipeSelectionCount;
  /**
   * Stores `[]` when every unlocked option is selected, while keeping the open
   * panel checked until it closes. Defaults to the inverse of the bar's
   * `retainAllSelectedValues` (`true` when neither is set).
   */
  selectedAllEqualsSelectedNothing?: boolean;
  /**
   * Debounce in milliseconds between the last keystroke and the typed value
   * being applied to the filter. Used by the `input` pipe.
   * @default 200
   */
  debounceTime?: number;
  /**
   * Minimum number of characters before typing applies the value to the filter.
   * Anything shorter, including an emptied field, is applied as `null`.
   * Used by the `input` pipe.
   * @default 1
   */
  minLength?: number;
};

export type FilterBarBuiltInPipeValues = {
  readonly: string | null;
  text: string | null;
  input: string | null;
  select: FilterBarSelectOption | null;
  multiselect: FilterBarSelectOption[] | null;
  'tree-select': unknown | null;
  'multi-tree-select': unknown[] | null;
  date: FilterBarDateTimeValue | null;
  datetime: FilterBarDateTimeValue | null;
};

export type FilterBarBuiltInPipe<
  TType extends FilterBarBuiltInPipeType = FilterBarBuiltInPipeType,
> = {
  [K in TType]: FilterBarPipeBase & {
    type: K;
    value: FilterBarBuiltInPipeValues[K];
  };
}[TType];

export type FilterBarCustomPipe<
  TType extends string = string,
  TValue = unknown,
> = FilterBarPipeBase & {
  type: TType;
  value: TValue;
};

export type FilterBarPipe = FilterBarBuiltInPipe | FilterBarCustomPipe;

/** Narrows a built-in pipe to its exact value contract. */
export function isFilterBarBuiltInPipe<TType extends FilterBarBuiltInPipeType>(
  pipe: FilterBarPipe,
  type: TType
): pipe is FilterBarBuiltInPipe<TType> {
  return pipe.type === type;
}

export type FilterBarSelectOptionConfig = {
  values?: FilterBarSelectOption[];
  renderOption?: (option: FilterBarSelectOption, query?: string) => ReactNode;
  compareWith?: FilterBarOptionComparator;
  lockedValues?: unknown[];
  panelMaxHeight?: number | null;
  multilineOptions?: boolean;
  noOptionsText?: string;
  getOptionText?: FilterBarOptionTextResolver;
};

/** Date and interval bounds shared by the `date` and `datetime` pipes. */
export type FilterBarDateLimits = {
  minDateTime?: string | Date | DateValue | null;
  maxDateTime?: string | Date | DateValue | null;
  minInterval?: DateTimeDuration;
  maxInterval?: DateTimeDuration;
};

export type FilterBarDateOptionConfig = FilterBarDateLimits & {
  values?: FilterBarDatePreset[];
};

export type FilterBarTreeOptionConfig = Omit<
  FilterBarSelectOptionConfig,
  'values' | 'renderOption'
> & {
  values?: FilterBarTreeNode[];
  renderOption?: (node: FilterBarTreeNode, query?: string | null) => ReactNode;
  defaultExpanded?: boolean;
  selectionCount?: FilterBarPipeSelectionCount;
};

type FilterBarPipeTemplateConfigFor<TType extends FilterBarBuiltInPipeType> =
  TType extends 'select' | 'multiselect'
    ? FilterBarSelectOptionConfig
    : TType extends 'tree-select' | 'multi-tree-select'
      ? FilterBarTreeOptionConfig
      : TType extends 'date' | 'datetime'
        ? FilterBarDateOptionConfig
        : FilterBarPipeTemplateOptions;

export type FilterBarPipeTemplateOptions = {
  values?:
    FilterBarSelectOption[] | FilterBarTreeSelectNode[] | FilterBarDatePreset[];
  renderOption?: (
    option: FilterBarSelectOption | FilterBarTreeSelectNode,
    query?: string | null
  ) => ReactNode;
  compareWith?: FilterBarOptionComparator;
  lockedValues?: unknown[];
  panelMaxHeight?: number | null;
  multilineOptions?: boolean;
  noOptionsText?: string;
  getOptionText?: FilterBarOptionTextResolver;
  minDateTime?: string | Date | DateValue | null;
  maxDateTime?: string | Date | DateValue | null;
  minInterval?: DateTimeDuration;
  maxInterval?: DateTimeDuration;
};

export type FilterBarBuiltInPipeTemplate<
  TType extends FilterBarBuiltInPipeType = FilterBarBuiltInPipeType,
> = {
  [K in TType]: FilterBarPipeBase & {
    type: K;
  } & FilterBarPipeTemplateConfigFor<K> &
    FilterBarPipeTemplateOptions;
}[TType];

export type FilterBarCustomPipeTemplate<
  TType extends string = string,
  TConfig extends object = FilterBarPipeTemplateOptions,
> = FilterBarPipeBase & {
  type: TType;
} & TConfig;

export type FilterBarPipeTemplate =
  FilterBarBuiltInPipeTemplate | FilterBarCustomPipeTemplate;

export type FilterBarFilter = {
  name: string;
  pipes: FilterBarPipe[];
  saved: boolean;
  changed: boolean;
  readonly: boolean;
  disabled: boolean;
};

export type FilterBarDerivedState = {
  isSaved: boolean;
  isChanged: boolean;
  isSavedAndChanged: boolean;
  isReadOnly: boolean;
  isDisabled: boolean;
};

export type FilterBarNameKind =
  'pipe' | 'pipe-template' | 'select-option' | 'date-preset' | 'tree-node';

export type FilterBarNameContext = {
  kind: FilterBarNameKind;
  source:
    | FilterBarPipe
    | FilterBarPipeTemplate
    | FilterBarSelectValue
    | FilterBarDateTimeValue
    | FilterBarTreeSelectNode;
  fallback: string;
  nameKey?: string;
  pipe?: FilterBarPipe | FilterBarPipeTemplate;
};

export type FilterBarNameResolver = (
  context: FilterBarNameContext
) => string | null | undefined;

/** Localizable user-facing strings of `FilterBar`, grouped by control. */
export type FilterBarLocaleStrings = {
  reset: {
    /** Reset button label. */
    buttonName: string;
  };
  search: {
    /** Accessible name of a pipe search field. */
    tooltip: string;
    /** Placeholder of a pipe search field. */
    placeholder: string;
  };
  filters: {
    /** Fallback trigger label when the current filter has no name. */
    defaultName: string;
    /** Tooltip of the save-as-new icon button. */
    saveNewFilterTooltip: string;
    /** Placeholder of the saved-filter picker search field. */
    searchPlaceholder: string;
    /** Empty state of the saved-filter picker search. */
    searchEmptyResult: string;
    /** Menu action that saves the current pipes as a new filter. */
    saveAsNewFilter: string;
    /** Title of the rename popover. */
    saveChangesHeader: string;
    /** Submit button of the rename popover. */
    saveChangesButton: string;
    /** Title of the save-as-new popover. */
    saveAsNewHeader: string;
    /** Submit button of the save-as-new popover. */
    saveAsNewButton: string;
    /** Menu action that opens the rename popover. */
    change: string;
    /** Menu action that resets unsaved changes of a saved filter. */
    resetChanges: string;
    /** Menu action that requests deletion of the saved filter. */
    remove: string;
    /** Error shown when the chosen filter name already exists. */
    errorHint: string;
    /** Submit button while a save request is pending. */
    saveButton: string;
    /** Cancel button of the save popover. */
    cancelButton: string;
    /** Tooltip of the saved-filter actions icon button. */
    actionsTooltip: string;
  };
  add: {
    /** Tooltip and accessible name of the add-pipe button. */
    tooltip: string;
    /** Polite live-region announcement after adding a pipe; `{name}` is the pipe name. */
    addedAnnouncement: string;
  };
  refresher: {
    /** Accessible name of the refresh icon button. */
    refresh: string;
    /** Accessible name of the refresh-settings icon button. */
    settings: string;
  };
  pipe: {
    /** Tooltip and accessible name of the clear-pipe action. */
    clearButtonTooltip: string;
    /** Tooltip and accessible name of the remove-pipe action. */
    removeButtonTooltip: string;
    /** Apply button of the text and custom period editors. */
    applyButton: string;
    /** Empty state of a pipe panel search. */
    emptySearchResult: string;
    /** Select-all row label in multiselect and multi-tree panels. */
    selectAll: string;
    /** Message shown when a select-family template has no options. */
    noOptions: string;
  };
  datePipe: {
    /** Custom period row label and default trigger label of a custom range. */
    customPeriod: string;
    /** Accessible name of the start date segment. */
    customPeriodFrom: string;
    /** Accessible name of the end date segment. */
    customPeriodTo: string;
    /** Error hint when the period starts after it ends. */
    customPeriodErrorHint: string;
    /** Error hint when the period is shorter than `minInterval`; `{value}` is the duration. */
    customPeriodMinIntervalErrorHint: string;
    /** Error hint when the period is longer than `maxInterval`; `{value}` is the duration. */
    customPeriodMaxIntervalErrorHint: string;
    /** Back button of the custom period editor. */
    backToPeriodSelection: string;
  };
};

/** Partial per-locale string overrides; unspecified keys keep the active locale. */
export type FilterBarLocaleOverrides = {
  [K in keyof FilterBarLocaleStrings]?: Partial<FilterBarLocaleStrings[K]>;
};

export type FilterBarPipeRendererProps<
  TPipe extends FilterBarPipe = FilterBarPipe,
  TTemplate extends FilterBarPipeTemplate = FilterBarPipeTemplate,
> = {
  pipe: TPipe;
  template: TTemplate | undefined;
  label: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onChange: (value: unknown) => void;
  onClear: (value?: unknown) => void;
  onRemove: () => void;
};

export type FilterBarPipeRegistry = ReadonlyMap<
  string,
  ComponentType<FilterBarPipeRendererProps>
>;

export type FilterBarPipeControlRenderProps = Omit<
  DOMAttributes<Element>,
  'aria-expanded'
> & {
  ref: ((node: HTMLElement | null) => void) | null;
  children: ReactNode;
  isDisabled?: boolean;
  'aria-label'?: string;
  'aria-expanded'?: boolean | 'true' | 'false';
};

export type FilterBarPipeControlProps = ExtendableProps<
  {
    label: string;
    valueLabel?: ReactNode;
    valueText?: string;
    isEmpty?: boolean;
    isOpen?: boolean;
    isDisabled?: boolean;
    action?: 'clear' | 'remove';
    onAction?: () => void;
    control?: (props: FilterBarPipeControlRenderProps) => ReactElement;
    'data-testid'?: string;
  } & DataAttributeProps,
  Omit<HTMLAttributes<HTMLDivElement>, 'onChange'>
>;

/** Saved-filter picker configuration. Omit `filters` on `FilterBar` to hide the picker. */
export type FilterBarFiltersConfig = {
  /** Saved filters offered by the picker; an empty list hides the search field. */
  items: readonly FilterBarFilter[];
  /** Fallback label of the trigger when the current filter has no name. */
  defaultName?: string;
  /** Custom trigger content used when the current filter has no name. */
  children?: ReactNode;
  /** Called with the original saved filter after a copy is applied to the bar. */
  onSelectFilter?: (filter: FilterBarFilter) => void;
  /** Called when the consumer should persist a save request and resolve it via `FilterBarRef`. */
  onSave?: (request: FilterBarSaveEvent) => void;
  /** Called after the `changed` flag is cleared; pipe values are left for the consumer to restore. */
  onResetFilterChanges?: (filter: FilterBarFilter) => void;
  /** Called with the current filter on Delete; the bar and `items` are left unchanged. */
  onRemoveFilter?: (filter: FilterBarFilter) => void;
};

export type FilterBarSaveStatus = 'onlyChanges' | 'newName' | 'newFilter';

export type FilterBarSaveEvent = {
  filter: FilterBarFilter;
  filterBar: FilterBarRef;
  status: FilterBarSaveStatus;
  /**
   * Snapshot of the filter that was active when the save dialog opened.
   * Present for `'newName'` — the saved record the application must rename.
   * It identifies the source even when a controlled filter replacement while
   * the dialog was open changed which filter is active.
   */
  source?: FilterBarFilter;
};

export type FilterBarSaveError = {
  text?: string;
  nameAlreadyExists?: boolean;
};

/** Add-pipe control configuration. */
export type FilterBarAddConfig = {
  /** Filter used as the base when a pipe is added while the current filter is `null`. */
  filterTemplate?: FilterBarFilter;
  /** Called with the chosen template after the new filter is published. */
  onAddPipe?: (template: FilterBarPipeTemplate) => void;
};

/** Reset control configuration. */
export type FilterBarResetConfig = {
  /** Custom button label; defaults to the localized `reset.buttonName`. */
  children?: ReactNode;
  /** Called with the current filter on reset; the filter itself is left unchanged. */
  onResetFilter?: (filter: FilterBarFilter | null) => void;
};

export type FilterBarBaseProps = ExtendableProps<
  {
    /** Controlled active filter. Use together with `onFilterChange`. */
    filter?: FilterBarFilter | null;
    /** Initial active filter for uncontrolled usage. */
    defaultFilter?: FilterBarFilter | null;
    /** Called with the next active filter whenever a pipe or filter changes. */
    onFilterChange?: (filter: FilterBarFilter | null) => void;
    /** Called with the pipe record after its value is edited. */
    onChangePipe?: (pipe: FilterBarPipe) => void;
    /** Called with the pipe record after its value is cleared. */
    onClearPipe?: (pipe: FilterBarPipe) => void;
    /** Called with the pipe record after it is removed from the bar. */
    onRemovePipe?: (pipe: FilterBarPipe) => void;
    /** Called with the pipe record after its popover closes. */
    onClosePipe?: (pipe: FilterBarPipe) => void;
    /** Available filter definitions offered by the add-pipe menu. */
    pipeTemplates?: readonly FilterBarPipeTemplate[];
    /** Maps pipe `type` values to renderers; replaces `defaultFilterBarPipes` whole. */
    pipeRegistry?: FilterBarPipeRegistry;
    /** Resolves `nameKey` on pipes, templates, options, presets and tree nodes. */
    nameResolver?: FilterBarNameResolver;
    /** Overrides individual built-in UI strings per group. */
    localeOverrides?: FilterBarLocaleOverrides;
    /**
     * Keeps the full option array when every option of a multiselect pipe is
     * selected, instead of collapsing it to `[]`. Overridden by the pipe's own
     * `selectedAllEqualsSelectedNothing`.
     * @default false
     */
    retainAllSelectedValues?: boolean;
    /**
     * Disables reading and writing the persisted filter. Evaluated on mount:
     * a bar that mounts disabled never starts persisting when re-enabled.
     * @default false
     */
    disableStateSaving?: boolean;
    /**
     * Key for the persisted filter. Defaults to the bar's structural path to
     * `<body>` (or its author `id`), scoped under `kbq.react.filter-bar:`.
     */
    stateSavingKey?: string;
    /** Saved-filter picker configuration; omit to hide the picker. */
    filters?: FilterBarFiltersConfig;
    /** Add-pipe button configuration; omit to hide the button. */
    add?: FilterBarAddConfig;
    /** Reset button configuration; omit to hide the button. */
    reset?: FilterBarResetConfig;
    /** Mounts the built-in refresh and refresh-settings buttons after `search`. */
    refresher?: boolean;
    /** Custom search control rendered at the right end of the bar. */
    search?: ReactNode;
    /** Extra controls between the pipes and `add`, or a render prop for `FilterBarDerivedState`. */
    children?: ReactNode | ((state: FilterBarDerivedState) => ReactNode);
    className?: string;
    style?: CSSProperties;
    'data-testid'?: string;
  } & DataAttributeProps,
  Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'children'>
>;

export type FilterBarRef = {
  removePipe: (pipe: FilterBarPipe) => void;
  saveFilterState: (filter?: FilterBarFilter) => void;
  restoreFilterState: (filter?: FilterBarFilter) => void;
  resetFilterChangedState: () => void;
  requestOpen: (id: FilterBarPipeId) => void;
  /** Whether a persisted state was restored or written under the active key. */
  readonly hasSavedState: boolean;
  /** Removes the persisted state and cancels a pending restore; the next edit is persisted again. */
  clearSavedState: () => void;
  /** Resolves the pending save dialog successfully, closes it and restores focus. */
  filterSavedSuccessfully: () => void;
  /** Re-enables the pending save dialog, shows an inline alert and focuses Save. */
  filterSavedUnsuccessfully: (error?: FilterBarSaveError) => void;
};

export type FilterBarController = Omit<
  FilterBarRef,
  | 'filterSavedSuccessfully'
  | 'filterSavedUnsuccessfully'
  | 'hasSavedState'
  | 'clearSavedState'
> & {
  filter: FilterBarFilter | null;
  state: FilterBarDerivedState;
  replaceFilter: (next: FilterBarFilter | null) => void;
  changePipe: (pipe: FilterBarPipe, value: unknown) => void;
  clearPipe: (pipe: FilterBarPipe, clearedValue: unknown) => void;
  openRequest: { id: FilterBarPipeId; seq: number } | null;
  /** Drains and returns queued open requests up to `upToSeq`. */
  drainOpenRequests: (
    upToSeq: number
  ) => { id: FilterBarPipeId; seq: number }[];
};
