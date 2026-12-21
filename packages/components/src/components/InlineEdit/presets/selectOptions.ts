'use client';

import {
  Children,
  Fragment,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from 'react';

import { SelectNext } from '../../SelectNext';

export type SelectOptionLabel = {
  value: unknown;
  label: ReactNode;
};

function extractText(node: ReactNode): string | undefined {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }

  if (Array.isArray(node)) {
    const parts = node
      .map((item) => extractText(item))
      .filter((part): part is string => Boolean(part));

    return parts.length > 0 ? parts.join(' ') : undefined;
  }

  if (isValidElement(node)) {
    return extractText((node.props as { children?: ReactNode }).children);
  }

  return undefined;
}

function collectOptions(node: ReactNode, options: SelectOptionLabel[]) {
  Children.forEach(node, (child) => {
    if (!isValidElement(child)) return;

    const element = child as ReactElement<{
      id?: unknown;
      children?: ReactNode;
      textValue?: string;
    }>;

    if (element.type === SelectNext.Item) {
      const optionValue = element.key ?? element.props.id;

      if (optionValue != null) {
        const text =
          element.props.textValue ?? extractText(element.props.children);

        options.push({
          value: optionValue,
          label: text ?? element.props.children,
        });
      }

      return;
    }

    if (element.type === SelectNext.Section || element.type === Fragment) {
      collectOptions(element.props.children, options);
    }
  });
}

export function collectSelectNextOptions(
  children: ReactNode
): SelectOptionLabel[] {
  const options: SelectOptionLabel[] = [];

  collectOptions(children, options);

  return options;
}

export function findSelectLabel(
  options: SelectOptionLabel[],
  value: unknown
): ReactNode | null {
  if (value == null) return null;

  const match = options.find((option) => Object.is(option.value, value));

  if (match) return match.label;

  if (value === '') return null;

  return String(value);
}

export function findSelectLabels(
  options: SelectOptionLabel[],
  value: unknown
): ReactNode[] {
  if (!Array.isArray(value) || value.length === 0) return [];

  return value
    .map((item) => findSelectLabel(options, item))
    .filter((label): label is ReactNode => label != null && label !== false);
}
