'use client';

import { useMemo } from 'react';

import { useLocalizedStringFormatter } from '@koobiq/react-core';

import intlMessages from './intl.json';
import type { FilterBarLocaleOverrides, FilterBarLocaleStrings } from './types';

type Messages = Record<string, FilterBarLocaleStrings>;
type GroupKey = keyof FilterBarLocaleStrings;
type StringVariables = Record<string, string | number | boolean>;

const flattenMessages = (messages: Messages) => {
  const flattened: Record<string, Record<string, string>> = {};

  for (const [locale, groups] of Object.entries(messages)) {
    const entries: Record<string, string> = {};

    for (const [group, values] of Object.entries(groups)) {
      for (const [key, value] of Object.entries(values)) {
        entries[`${group}.${key}`] = value;
      }
    }

    flattened[locale] = entries;
  }

  return flattened;
};

const flatMessages = flattenMessages(intlMessages);

const interpolate = (template: string, values?: StringVariables): string =>
  values
    ? template.replace(/\{(\w+)\}/g, (match, key: string) =>
        key in values ? String(values[key]) : match
      )
    : template;

/** Reads FilterBar strings for the active locale with per-key partial overrides. */
export function useFilterBarStrings(overrides?: FilterBarLocaleOverrides) {
  const strings = useLocalizedStringFormatter(flatMessages);

  return useMemo(
    () => ({
      format: <
        G extends GroupKey,
        K extends keyof Messages['en-US'][G] & string,
      >(
        group: G,
        key: K,
        values?: StringVariables
      ): string => {
        const override = overrides?.[group]?.[key] as string | undefined;

        if (override !== undefined) {
          return interpolate(override, values);
        }

        return interpolate(strings.format(`${group}.${key}`, values), values);
      },
    }),
    [strings, overrides]
  );
}
