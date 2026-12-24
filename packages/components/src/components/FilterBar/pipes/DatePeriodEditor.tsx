'use client';

import { useId, useState } from 'react';
import type { KeyboardEvent, Ref } from 'react';

import {
  Time,
  toCalendarDate,
  toCalendarDateTime,
  toTime,
} from '@internationalized/date';
import type { DateValue } from '@internationalized/date';
import { clsx } from '@koobiq/react-core';
import { IconCalendarO16, IconChevronLeft16 } from '@koobiq/react-icons';

import { utilClasses } from '../../../styles/utility';
import { Button } from '../../Button';
import { Calendar } from '../../Calendar';
import { DateInput } from '../../DateInput';
import { Popover } from '../../Popover';
import { TimePicker } from '../../TimePicker';
import s from '../FilterBar.module.css';

import type {
  DatePeriodBounds,
  DatePeriodDraft,
  DatePeriodStatus,
} from './dateRanges';

export type DatePeriodField = 'from' | 'to';

export type DatePeriodCalendarFieldProps = {
  field: DatePeriodField;
  label: string;
  value: DateValue | null;
  withTime: boolean;
  isCalendarOpen: boolean;
  isInvalid: boolean;
  isDisabled?: boolean;
  minValue?: DateValue;
  maxValue?: DateValue;
  minTime?: Time;
  maxTime?: Time;
  onDateChange: (value: DateValue | null) => void;
  onTimeChange: (value: Time | null) => void;
  onFocusDate: () => void;
  onFocusTime: () => void;
  onTab: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;
};

/** One From/To row with a focus-opened inline calendar, kept free of hints and Apply. */
export const DatePeriodCalendarField = ({
  field,
  label,
  value,
  withTime,
  isCalendarOpen,
  isInvalid,
  isDisabled,
  minValue,
  maxValue,
  minTime,
  maxTime,
  onDateChange,
  onTimeChange,
  onFocusDate,
  onFocusTime,
  onTab,
  onKeyDown,
}: DatePeriodCalendarFieldProps) => {
  const labelId = useId();
  const dateValue = value ? toCalendarDate(value) : null;
  const minDateValue = minValue ? toCalendarDate(minValue) : undefined;
  const maxDateValue = maxValue ? toCalendarDate(maxValue) : undefined;
  const timeValue = value && 'hour' in value ? toTime(value) : null;

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Tab') onTab();
  };

  return (
    <>
      <span
        id={labelId}
        className={clsx(s.dateLabel, utilClasses.typography['text-normal'])}
      >
        {label}
      </span>
      <div className={clsx(s.dateFieldControls, withTime && s.withTime)}>
        <DateInput
          aria-labelledby={labelId}
          fullWidth
          className={s.dateFieldDate}
          value={dateValue}
          onChange={onDateChange}
          minValue={minDateValue}
          maxValue={maxDateValue}
          isInvalid={isInvalid}
          isDisabled={isDisabled}
          endAddon={<IconCalendarO16 />}
          data-testid={`date-${field}`}
          onKeyDown={onKeyDown}
          slotProps={{
            root: {
              onFocus: onFocusDate,
              'data-calendar-open': isCalendarOpen || undefined,
            },
            group: { onKeyDown: handleKeyDown },
          }}
        />
        {withTime && (
          <TimePicker
            aria-label={label}
            isLabelHidden
            className={s.dateFieldTime}
            value={timeValue}
            onChange={onTimeChange}
            minValue={minTime}
            maxValue={maxTime}
            isDisabled={isDisabled}
            data-testid={`time-${field}`}
            onKeyDown={onKeyDown}
            slotProps={{
              group: { onFocus: onFocusTime },
            }}
          />
        )}
      </div>
      {isCalendarOpen && !isDisabled && (
        <div className={s.dateFieldCalendar}>
          <Calendar
            aria-label={label}
            className={s.calendarGrid}
            value={dateValue}
            onChange={(date) =>
              onDateChange(
                withTime
                  ? toCalendarDateTime(date, timeValue ?? new Time(0, 0))
                  : date
              )
            }
            minValue={minDateValue}
            maxValue={maxDateValue}
          />
        </div>
      )}
    </>
  );
};

export type DatePeriodEditorProps = {
  draft: DatePeriodDraft;
  bounds: DatePeriodBounds;
  status: DatePeriodStatus;
  fromLabel: string;
  toLabel: string;
  applyLabel: string;
  isDisabled?: boolean;
  showBack: boolean;
  backLabel: string;
  backRef?: Ref<HTMLButtonElement>;
  onBack: () => void;
  onChange: (draft: DatePeriodDraft) => void;
  onApply: () => void;
  errorHint?: string;
};

const toOptionalTime = (value: DateValue | null): Time | undefined =>
  value && 'hour' in value ? toTime(value) : undefined;

const isMacPlatform = (): boolean =>
  typeof navigator !== 'undefined' &&
  /Macintosh|MacIntel|MacPPC|Mac68K/.test(navigator.userAgent);

/** FilterBar custom period editor: optional Back header, From/To fields, hint and Apply footer. */
export const DatePeriodEditor = ({
  draft,
  bounds,
  status,
  fromLabel,
  toLabel,
  applyLabel,
  isDisabled,
  showBack,
  backLabel,
  backRef,
  onBack,
  onChange,
  onApply,
  errorHint,
}: DatePeriodEditorProps) => {
  const [activeCalendar, setActiveCalendar] = useState<DatePeriodField | null>(
    null
  );

  const withTime = draft.mode === 'datetime';
  const canApply = status === 'valid' && !isDisabled;

  const startMax =
    bounds.max && draft.end
      ? bounds.max.compare(draft.end) <= 0
        ? bounds.max
        : draft.end
      : (bounds.max ?? draft.end);

  const isOutOfBounds = (
    endpoint: DateValue | null,
    min: DateValue | null,
    max: DateValue | null
  ): boolean =>
    Boolean(
      endpoint &&
      ((min && endpoint.compare(min) < 0) || (max && endpoint.compare(max) > 0))
    );

  const updateEndpoint = (field: DatePeriodField, value: DateValue | null) => {
    const key = field === 'from' ? 'start' : 'end';

    if (withTime && value) {
      const previous = draft[key];

      const next =
        previous && 'hour' in previous
          ? toCalendarDateTime(toCalendarDate(value), toTime(previous))
          : toCalendarDateTime(value, new Time(0, 0));

      onChange({ ...draft, [key]: next });

      return;
    }

    onChange({ ...draft, [key]: value });
  };

  const updateTime = (field: DatePeriodField, time: Time | null) => {
    const key = field === 'from' ? 'start' : 'end';
    const previous = draft[key];

    if (!previous) return;

    const date = toCalendarDate(previous);

    onChange({
      ...draft,
      [key]: time ? toCalendarDateTime(date, time) : date,
    });
  };

  const sameDay = (a: DateValue | null, b: DateValue | null): boolean =>
    Boolean(a && b && toCalendarDate(a).compare(toCalendarDate(b)) === 0);

  const handleEditorKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key !== 'Enter') return;

    event.preventDefault();

    if (!(event.ctrlKey || event.metaKey) || !canApply) return;

    event.stopPropagation();
    onApply();
  };

  const applyHotkey = isMacPlatform() ? '⌘ Enter' : 'Ctrl + Enter';

  return (
    <div className={s.dateEditor} data-slot="filter-bar-date-editor">
      {showBack && (
        <div className={s.dateEditorHeader}>
          <Button
            ref={backRef}
            type="button"
            variant="theme-transparent"
            fullWidth
            className={s.dateBackButton}
            startIcon={<IconChevronLeft16 />}
            onPress={onBack}
            onKeyDownCapture={handleEditorKeyDown}
          >
            {backLabel}
          </Button>
        </div>
      )}
      <div className={s.dateEditorBody}>
        <DatePeriodCalendarField
          field="from"
          label={fromLabel}
          value={draft.start}
          withTime={withTime}
          isCalendarOpen={activeCalendar === 'from'}
          isInvalid={
            status === 'inverted' ||
            isOutOfBounds(draft.start, bounds.min, startMax)
          }
          isDisabled={isDisabled}
          minValue={bounds.min ?? undefined}
          maxValue={startMax ?? undefined}
          minTime={
            bounds.min && sameDay(draft.start, bounds.min)
              ? toOptionalTime(bounds.min)
              : undefined
          }
          maxTime={
            startMax && sameDay(draft.start, startMax)
              ? toOptionalTime(startMax)
              : undefined
          }
          onDateChange={(value) => updateEndpoint('from', value)}
          onTimeChange={(time) => updateTime('from', time)}
          onFocusDate={() => setActiveCalendar('from')}
          onFocusTime={() => setActiveCalendar(null)}
          onTab={() => setActiveCalendar(null)}
          onKeyDown={handleEditorKeyDown}
        />
        <DatePeriodCalendarField
          field="to"
          label={toLabel}
          value={draft.end}
          withTime={withTime}
          isCalendarOpen={activeCalendar === 'to'}
          isInvalid={isOutOfBounds(draft.end, bounds.min, bounds.max)}
          isDisabled={isDisabled}
          minValue={bounds.min ?? undefined}
          maxValue={bounds.max ?? undefined}
          minTime={
            bounds.min && sameDay(draft.end, bounds.min)
              ? toOptionalTime(bounds.min)
              : undefined
          }
          maxTime={
            bounds.max && sameDay(draft.end, bounds.max)
              ? toOptionalTime(bounds.max)
              : undefined
          }
          onDateChange={(value) => updateEndpoint('to', value)}
          onTimeChange={(time) => updateTime('to', time)}
          onFocusDate={() => setActiveCalendar('to')}
          onFocusTime={() => setActiveCalendar(null)}
          onTab={() => setActiveCalendar(null)}
          onKeyDown={handleEditorKeyDown}
        />
        {errorHint && (
          <div
            role="alert"
            className={clsx(
              s.dateErrorHint,
              utilClasses.typography['text-compact']
            )}
          >
            {errorHint}
          </div>
        )}
      </div>
      <Popover.Footer className={s.dateEditorFooter}>
        <Button
          type="button"
          fullWidth
          variant="theme-transparent"
          className={s.applyButton}
          isDisabled={!canApply}
          onPress={onApply}
        >
          <span>{applyLabel}</span>
          <span className={s.hotkey}>{applyHotkey}</span>
        </Button>
      </Popover.Footer>
    </div>
  );
};

DatePeriodEditor.displayName = 'DatePeriodEditor';
