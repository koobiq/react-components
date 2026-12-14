'use client';

import { useMemo, type ReactNode } from 'react';

import type { SelectionMode } from '@react-types/select';

import { Badge } from '../../Badge';
import { SelectNext } from '../../SelectNext';
import type { SelectNextProps } from '../../SelectNext';
import { InlineEditPlaceholder } from '../InlineEditPlaceholder';
import { useInlineEditPresetContext } from '../InlineEditPresetContext';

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
> = Omit<SelectNextProps<T, M>, 'renderValue'> & {
  children?: ReactNode;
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
  ...selectProps
}: InlineEditSelectProps<T, M>) {
  const emptyLabel = useEmptyLabel();
  const { compareWith } = useInlineEditPresetContext();

  const options = useMemo(() => collectSelectNextOptions(children), [children]);

  const isMultiple = (selectionMode ?? 'single') === 'multiple';

  const controlValue = (value ?? defaultValue ?? (isMultiple ? [] : '')) as
    string | string[];

  const registration = useMemo(
    () => ({
      controlValue,
      getValue: () => controlValue,
      setValue: (next: typeof controlValue) => {
        onChange?.(next as never);
      },
      defaultShowActions: false,
      editorKind: isMultiple
        ? ('select-multiple' as const)
        : ('select-single' as const),
      renderDefaultView: (displayed: typeof controlValue) => {
        if (isMultiple) {
          const labels = findSelectLabels(options, displayed, compareWith);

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

        const label = findSelectLabel(options, displayed, compareWith);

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
        value: typeof controlValue;
        onChange(value: typeof controlValue): void;
        commit(value?: typeof controlValue): void;
      }) => (
        <SelectNext<T, M>
          {...selectProps}
          selectionMode={selectionMode}
          selectedTagsOverflow={
            isMultiple
              ? (selectedTagsOverflow ?? 'multiline')
              : selectedTagsOverflow
          }
          placeholder={placeholder}
          value={draft as never}
          onChange={(next) => {
            if (isMultiple) {
              onDraftChange(next as typeof controlValue);
            } else {
              commit(next as typeof controlValue);
            }
          }}
          fullWidth
        >
          {children}
        </SelectNext>
      ),
    }),
    [
      children,
      compareWith,
      controlValue,
      emptyLabel,
      isMultiple,
      onChange,
      options,
      placeholder,
      selectedTagsOverflow,
      selectionMode,
      selectProps,
    ]
  );

  usePresetRegistration(registration);

  return null;
}

InlineEditSelect.displayName = 'InlineEdit.Select';
