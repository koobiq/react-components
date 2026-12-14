'use client';

import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from 'react';

import { SelectNext } from '../../SelectNext';

export type SelectOptionLabel = {
  value: string;
  label: ReactNode;
};

export function collectSelectNextOptions(
  children: ReactNode
): SelectOptionLabel[] {
  const options: SelectOptionLabel[] = [];

  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;

    const element = child as ReactElement<{
      id?: string;
      children?: ReactNode;
    }>;

    if (element.type === SelectNext.Item && element.props.id != null) {
      options.push({
        value: String(element.props.id),
        label: element.props.children,
      });
    }
  });

  return options;
}

export function findSelectLabel(
  options: SelectOptionLabel[],
  value: unknown,
  compareWith: (a: unknown, b: unknown) => boolean
): ReactNode | null {
  if (value == null || value === '') return null;

  const match = options.find((option) => compareWith(option.value, value));

  return match?.label ?? null;
}

export function findSelectLabels(
  options: SelectOptionLabel[],
  value: unknown,
  compareWith: (a: unknown, b: unknown) => boolean
): ReactNode[] {
  if (!Array.isArray(value) || value.length === 0) return [];

  return value
    .map((item) => findSelectLabel(options, item, compareWith))
    .filter((label): label is ReactNode => label != null && label !== false);
}
