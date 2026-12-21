'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent, RefObject } from 'react';

import { getLocalTimeZone, now, today } from '@internationalized/date';
import {
  clsx,
  mergeProps,
  useDateFormatter,
  useHover,
  useIsomorphicEffect,
  useLocale,
  usePress,
} from '@koobiq/react-core';
import type { Key, Node } from '@koobiq/react-core';
import { IconChevronRight16 } from '@koobiq/react-icons';
import {
  Item,
  useListBox,
  useListState,
  useOption,
} from '@koobiq/react-primitives';
import type { ListState } from '@koobiq/react-primitives';

import { utilClasses } from '../../../styles/utility';
import { Button } from '../../Button';
import { Popover } from '../../Popover';
import s from '../FilterBar.module.css';
import { useFilterBarContext } from '../FilterBarContext';
import { PipeControl } from '../PipeControl';
import type {
  FilterBarBuiltInPipe,
  FilterBarDateLimits,
  FilterBarDatePreset,
  FilterBarNameResolver,
  FilterBarPipeRendererProps,
} from '../types';
import { resolveFilterBarName } from '../useFilterBarState';
import { useFilterBarStrings } from '../useFilterBarStrings';
import { usePipeEditor } from '../usePipeEditor';

import { DatePeriodEditor } from './DatePeriodEditor';
import {
  formatInterval,
  formatShortRange,
  parsePeriodRange,
  resolveDateBounds,
  seedPeriod,
  serializePeriod,
  validatePeriod,
} from './dateRanges';
import type { DatePeriodDraft, DatePeriodMode } from './dateRanges';

const CUSTOM_KEY = 'custom-period';

type PresetEntry = {
  key: string;
  custom?: boolean;
  preset?: FilterBarDatePreset;
};

type DatePresetItemProps = {
  node: Node<PresetEntry>;
  state: ListState<PresetEntry>;
  label: string;
};

const DatePresetItem = ({ node, state, label }: DatePresetItemProps) => {
  const ref = useRef<HTMLLIElement>(null);

  const { optionProps, isSelected, isDisabled, isFocusVisible } = useOption(
    { key: node.key },
    state,
    ref
  );

  const { hoverProps, isHovered } = useHover({ isDisabled });
  const { pressProps, isPressed } = usePress({ isDisabled });

  return (
    <li
      {...mergeProps(optionProps, hoverProps, pressProps)}
      ref={ref}
      data-slot={
        node.value?.custom ? 'filter-bar-date-custom' : 'filter-bar-date-preset'
      }
      data-hovered={isHovered || undefined}
      data-pressed={isPressed || undefined}
      data-selected={isSelected || undefined}
      data-disabled={isDisabled || undefined}
      data-focus-visible={isFocusVisible || undefined}
      className={clsx(
        utilClasses.listItem,
        utilClasses.typography['text-normal']
      )}
    >
      <span className={s.datePresetLabel}>{label}</span>
      {node.value?.custom && (
        <IconChevronRight16 className={s.datePresetChevron} />
      )}
    </li>
  );
};

type DatePresetListProps = {
  listRef: RefObject<HTMLUListElement | null>;
  label: string;
  entries: readonly PresetEntry[];
  selectedKeys: ReadonlySet<Key>;
  customLabel: string;
  getPresetLabel: (preset: FilterBarDatePreset) => string;
  isDisabled?: boolean;
  onSelectCustom: () => void;
  onSelectPreset: (preset: FilterBarDatePreset) => void;
};

const DatePresetList = ({
  listRef,
  label,
  entries,
  selectedKeys,
  customLabel,
  getPresetLabel,
  isDisabled,
  onSelectCustom,
  onSelectPreset,
}: DatePresetListProps) => {
  const state = useListState<PresetEntry>({
    items: entries,
    children: (entry) => {
      const textValue =
        entry.custom || !entry.preset
          ? customLabel
          : getPresetLabel(entry.preset);

      return (
        <Item key={entry.key} textValue={textValue}>
          {textValue}
        </Item>
      );
    },
    selectionMode: 'single',
    selectedKeys,
    disabledKeys: isDisabled
      ? new Set(entries.map(({ key }) => key))
      : undefined,
    onSelectionChange: (keys) => {
      if (keys === 'all') return;

      const [first] = keys;
      const targetKey = first ?? [...selectedKeys][0];

      if (targetKey === CUSTOM_KEY) {
        onSelectCustom();

        return;
      }

      const entry = entries.find((item) => item.key === targetKey);

      if (entry?.preset) onSelectPreset(entry.preset);
    },
  });

  const { listBoxProps } = useListBox(
    { 'aria-label': label, escapeKeyBehavior: 'none' },
    state,
    listRef
  );

  return (
    <ul
      {...listBoxProps}
      ref={listRef}
      data-padded
      className={clsx(s.datePresetList, utilClasses.list)}
    >
      {[...state.collection].map((node) => (
        <DatePresetItem
          key={node.key}
          node={node}
          state={state}
          label={node.textValue}
        />
      ))}
    </ul>
  );
};

const findPresetNameKey = (
  preset: FilterBarDatePreset,
  presets: readonly FilterBarDatePreset[]
): string | undefined => {
  if (preset.nameKey) return preset.nameKey;
  if (!preset.name) return undefined;

  const matches = presets.filter((item) => item.name === preset.name);

  return matches.length === 1 ? matches[0]?.nameKey : undefined;
};

const resolvePresetLabel = (
  preset: FilterBarDatePreset,
  presets: readonly FilterBarDatePreset[],
  pipe: FilterBarBuiltInPipe<DatePeriodMode>,
  nameResolver?: FilterBarNameResolver
): string => {
  const fallback = preset.name ?? '';
  const nameKey = findPresetNameKey(preset, presets);

  return nameKey
    ? resolveFilterBarName(
        { kind: 'date-preset', source: preset, fallback, nameKey, pipe },
        nameResolver
      )
    : fallback;
};

const isDatePreset = (value: unknown): value is FilterBarDatePreset =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** Date and datetime pipe with a preset list and a validated custom period editor. */
export const DatePipe = (props: FilterBarPipeRendererProps) => {
  const { pipe, template, label, onChange, onClear, onRemove } = props;

  const { triggerRef, isOpen, isDisabled, onOpenChange, close } =
    usePipeEditor(props);

  const context = useFilterBarContext();
  const fallbackStrings = useFilterBarStrings();
  const strings = context?.strings ?? fallbackStrings;
  const { locale } = useLocale();

  const mode: DatePeriodMode = pipe.type === 'datetime' ? 'datetime' : 'date';
  const datePipe = pipe as FilterBarBuiltInPipe<DatePeriodMode>;
  const value = pipe.value as FilterBarDatePreset | null;
  const nameResolver = context?.nameResolver;

  const dateFormatter = useDateFormatter(
    mode === 'date'
      ? { dateStyle: 'medium' }
      : { dateStyle: 'medium', timeStyle: 'short' }
  );

  const shortMonthFormatter = useDateFormatter({
    day: 'numeric',
    month: 'short',
  });

  const timeFormatter = useDateFormatter({
    hour: 'numeric',
    minute: '2-digit',
  });

  const shortRangeFormatters = useMemo(
    () => ({
      shortMonth: (date: Date) =>
        shortMonthFormatter
          .formatToParts(date)
          .find((part) => part.type === 'month')?.value ??
        shortMonthFormatter.format(date),
      time: (date: Date) => timeFormatter.format(date),
    }),
    [shortMonthFormatter, timeFormatter]
  );

  const presets = useMemo<readonly FilterBarDatePreset[]>(() => {
    const raw: readonly unknown[] | undefined = template?.values;

    return Array.isArray(raw) ? raw.filter(isDatePreset) : [];
  }, [template?.values]);

  const hasPresets = presets.length > 0;

  const limits = useMemo<FilterBarDateLimits>(
    () => ({
      minDateTime: template?.minDateTime,
      maxDateTime: template?.maxDateTime,
      minInterval: template?.minInterval,
      maxInterval: template?.maxInterval,
    }),
    [
      template?.minDateTime,
      template?.maxDateTime,
      template?.minInterval,
      template?.maxInterval,
    ]
  );

  // The local zone is captured only after mount so SSR never reads environment
  // timezone globals or seeds server markup with the server's clock.
  const [timeZone, setTimeZone] = useState<string | null>(null);

  useIsomorphicEffect(() => {
    if (!timeZone) setTimeZone(getLocalTimeZone());
  }, [timeZone]);

  const range = useMemo(
    () => (timeZone ? parsePeriodRange(value, mode, timeZone) : null),
    [value, mode, timeZone]
  );

  const isEmpty = !value || (!value.name && !value.nameKey && !range);

  const triggerText = (() => {
    if (range && timeZone) {
      if (locale === 'ru-RU') {
        return formatShortRange(
          range.start,
          range.end,
          mode,
          today(timeZone).year,
          timeZone,
          shortRangeFormatters
        );
      }

      return dateFormatter.formatRange(
        range.start.toDate(timeZone),
        range.end.toDate(timeZone)
      );
    }

    return value && (value.name || value.nameKey)
      ? resolvePresetLabel(value, presets, datePipe, nameResolver)
      : '';
  })();

  const [view, setView] = useState<'list' | 'editor'>('list');
  const [draft, setDraft] = useState<DatePeriodDraft | null>(null);
  const [seedSeq, setSeedSeq] = useState(0);
  const backRef = useRef<HTMLButtonElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const isTouchOpenRef = useRef(false);
  const wasOpenRef = useRef(false);

  const openEditor = useCallback(() => {
    if (!timeZone) return;

    setDraft(seedPeriod(mode, value, limits, now(timeZone)));
    setSeedSeq((seq) => seq + 1);
    setView('editor');
  }, [timeZone, mode, value, limits]);

  useIsomorphicEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      setView('list');

      return;
    }

    if (!wasOpenRef.current) {
      wasOpenRef.current = true;

      if (hasPresets) {
        setView('list');
      } else {
        openEditor();
      }
    } else if (!hasPresets && view === 'list') {
      openEditor();
    }
  }, [isOpen, hasPresets, view, openEditor]);

  useIsomorphicEffect(() => {
    if (!isOpen || view !== 'list' || !hasPresets) return;

    listRef.current?.focus();
  }, [isOpen, view, hasPresets]);

  useIsomorphicEffect(() => {
    if (!isOpen || view !== 'editor' || !draft) return;

    if (hasPresets) {
      backRef.current?.focus();
    } else if (!isTouchOpenRef.current) {
      editorRef.current
        ?.querySelector<HTMLElement>(
          '[data-testid="date-from"] [role="spinbutton"]'
        )
        ?.focus();
    }
  }, [isOpen, view, hasPresets, seedSeq]);

  const bounds = useMemo(
    () =>
      timeZone
        ? resolveDateBounds(mode, limits, timeZone)
        : { min: null, max: null },
    [mode, limits, timeZone]
  );

  const status = draft ? validatePeriod(draft, limits) : 'invalid';

  const errorHint = (() => {
    if (status === 'inverted') {
      return strings.format('datePipe', 'customPeriodErrorHint');
    }

    if (status === 'too-short' && bounds.minInterval) {
      return strings.format('datePipe', 'customPeriodMinIntervalErrorHint', {
        value: formatInterval(bounds.minInterval, locale),
      });
    }

    if (status === 'too-long' && bounds.maxInterval) {
      return strings.format('datePipe', 'customPeriodMaxIntervalErrorHint', {
        value: formatInterval(bounds.maxInterval, locale),
      });
    }

    return undefined;
  })();

  const entries = useMemo<PresetEntry[]>(
    () => [
      { key: CUSTOM_KEY, custom: true },
      ...presets.map((preset, index) => ({
        key: `preset-${index}`,
        preset,
      })),
    ],
    [presets]
  );

  const selectedKeys = useMemo<ReadonlySet<Key>>(() => {
    const index = presets.findIndex(
      (preset) =>
        preset === value || (value?.name && preset.name === value.name)
    );

    return index >= 0 ? new Set([`preset-${index}`]) : new Set();
  }, [presets, value]);

  const apply = useCallback(() => {
    if (!draft || validatePeriod(draft, limits) !== 'valid' || isDisabled) {
      return;
    }

    onChange(serializePeriod(draft));
    close();
  }, [draft, limits, isDisabled, onChange, close]);

  const action =
    pipe.removable || (pipe.cleanable && !isEmpty)
      ? pipe.cleanable
        ? 'clear'
        : 'remove'
      : undefined;

  const handleClear = () => {
    setDraft(null);
    onClear(null);
  };

  const handleTriggerPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    isTouchOpenRef.current = event.pointerType === 'touch';
  };

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      close();
    } else if (
      event.key === 'Enter' ||
      event.key === ' ' ||
      event.key === 'ArrowDown'
    ) {
      isTouchOpenRef.current = false;
    }
  };

  const customLabel = strings.format('datePipe', 'customPeriod');

  return (
    <Popover
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      placement="bottom start"
      offset={4}
      size="auto"
      maxBlockSize={9999}
      hideCloseButton
      hideArrow
      isNonModal
      aria-label={label}
      slotProps={{
        backdrop: { hidden: true },
        dialog: { 'aria-label': label },
      }}
      data-slot="filter-bar-date-popover"
      className={s.datePopover}
      control={(popoverProps) => (
        <PipeControl
          label={label}
          valueLabel={triggerText || undefined}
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

                if (typeof popoverProps.ref === 'function')
                  popoverProps.ref(node);
                else if (popoverProps.ref) popoverProps.ref.current = node;

                controlProps.ref?.(node);
              }}
              className={s.trigger}
              variant={
                isEmpty ? 'fade-contrast-outline' : 'fade-contrast-filled'
              }
              aria-haspopup="dialog"
              onPointerDown={handleTriggerPointerDown}
              onTouchStart={() => {
                isTouchOpenRef.current = true;
              }}
              onKeyDown={handleTriggerKeyDown}
            />
          )}
        />
      )}
    >
      {timeZone &&
        (view === 'list' && hasPresets ? (
          <DatePresetList
            listRef={listRef}
            label={label}
            entries={entries}
            selectedKeys={selectedKeys}
            customLabel={customLabel}
            getPresetLabel={(preset) =>
              resolvePresetLabel(preset, presets, datePipe, nameResolver)
            }
            isDisabled={isDisabled}
            onSelectCustom={openEditor}
            onSelectPreset={(preset) => {
              onChange(preset);
              close();
            }}
          />
        ) : draft ? (
          <div ref={editorRef}>
            <DatePeriodEditor
              draft={draft}
              bounds={bounds}
              status={status}
              fromLabel={strings.format('datePipe', 'customPeriodFrom')}
              toLabel={strings.format('datePipe', 'customPeriodTo')}
              applyLabel={strings.format('pipe', 'applyButton')}
              isDisabled={isDisabled}
              showBack={hasPresets}
              backLabel={strings.format('datePipe', 'backToPeriodSelection')}
              backRef={backRef}
              onBack={() => setView('list')}
              onChange={setDraft}
              onApply={apply}
              errorHint={errorHint}
            />
          </div>
        ) : null)}
    </Popover>
  );
};

DatePipe.displayName = 'DatePipe';
