'use client';

import { useMemo, useRef } from 'react';

import { useControlledState } from '@koobiq/react-core';
import type { SelectionMode } from '@react-types/select';

import { Badge } from '../../Badge';
import { SelectNext } from '../../SelectNext';
import type { SelectNextProps } from '../../SelectNext';
import { InlineEditPlaceholder } from '../InlineEditPlaceholder';

import presetStyles from './preset.module.css';
import {
  collectSelectNextOptions,
  findSelectLabel,
  findSelectLabels,
} from './selectOptions';
import { useEmptyLabel } from './useEmptyLabel';
import { usePresetRegistration } from './usePresetRegistration';

export type InlineEditSelectProps<
  T extends object = object,
  M extends SelectionMode = 'single',
> = Omit<SelectNextProps<T, M>, 'renderValue' | 'children'> & {
  children?: SelectNextProps<T, M>['children'];
};

export function InlineEditSelect<
  T extends object = object,
  M extends SelectionMode = 'single',
>({
  value,
  defaultValue,
  onChange,
  placeholder,
  selectionMode,
  children,
  selectedTagsOverflow,
  items,
  ...selectProps
}: InlineEditSelectProps<T, M>) {
  const emptyLabel = useEmptyLabel();
  const isMultiple = (selectionMode ?? 'single') === 'multiple';

  const options = useMemo(
    () => collectSelectNextOptions(children, items),
    [children, items]
  );

  const optionsKey = useMemo(
    () =>
      options
        .map((option) => {
          const label =
            typeof option.label === 'string' || typeof option.label === 'number'
              ? String(option.label)
              : '';

          return `${typeof option.value}:${String(option.value)}:${label}`;
        })
        .join('|'),
    [options]
  );

  const fallbackValue = isMultiple ? [] : null;

  const [controlValue, setControlValue] = useControlledState<unknown>(
    value as Exclude<unknown, undefined> | undefined,
    (defaultValue !== undefined ? defaultValue : fallbackValue) as Exclude<
      unknown,
      undefined
    >,
    onChange as ((value: unknown) => void) | undefined
  );

  const latestRef = useRef({
    children,
    items,
    options,
    placeholder,
    selectProps,
    selectedTagsOverflow,
    selectionMode,
  });

  latestRef.current = {
    children,
    items,
    options,
    placeholder,
    selectProps,
    selectedTagsOverflow,
    selectionMode,
  };

  const setControlValueRef = useRef(setControlValue);
  setControlValueRef.current = setControlValue;

  const registration = useMemo(
    () => ({
      controlValue,
      getValue: () => controlValue,
      setValue: (next: unknown) => {
        setControlValueRef.current(next);
      },
      defaultShowActions: false,
      editorKind: isMultiple
        ? ('select-multiple' as const)
        : ('select-single' as const),
      renderDefaultView: (displayed: unknown) => {
        if (isMultiple) {
          const labels = findSelectLabels(latestRef.current.options, displayed);

          if (labels.length === 0) {
            return (
              <InlineEditPlaceholder>
                {placeholder || emptyLabel}
              </InlineEditPlaceholder>
            );
          }

          return (
            <div className={presetStyles.badges}>
              {labels.map((label, index) => (
                <Badge key={index}>{label}</Badge>
              ))}
            </div>
          );
        }

        const label = findSelectLabel(latestRef.current.options, displayed);

        if (label != null && label !== false) {
          return <span className={presetStyles.selectText}>{label}</span>;
        }

        return (
          <InlineEditPlaceholder>
            {placeholder || emptyLabel}
          </InlineEditPlaceholder>
        );
      },
      renderEdit: ({
        value: draft,
        onChange: onDraftChange,
        commit,
      }: {
        value: unknown;
        onChange(value: unknown): void;
        commit(value?: unknown): void;
      }) => (
        <SelectNext<T, M>
          {...latestRef.current.selectProps}
          items={latestRef.current.items}
          selectionMode={latestRef.current.selectionMode}
          selectedTagsOverflow={
            isMultiple
              ? (latestRef.current.selectedTagsOverflow ?? 'multiline')
              : latestRef.current.selectedTagsOverflow
          }
          placeholder={latestRef.current.placeholder}
          value={(isMultiple && !Array.isArray(draft) ? [] : draft) as never}
          onChange={(next) => {
            if (isMultiple) {
              onDraftChange(next as unknown);
            } else {
              commit(next as unknown);
            }
          }}
          fullWidth
        >
          {latestRef.current.children as SelectNextProps<T, M>['children']}
        </SelectNext>
      ),
    }),
    [controlValue, emptyLabel, isMultiple, optionsKey, placeholder]
  );

  usePresetRegistration(registration);

  return null;
}

InlineEditSelect.displayName = 'InlineEdit.Select';
