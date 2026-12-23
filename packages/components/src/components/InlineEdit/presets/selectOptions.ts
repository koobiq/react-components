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

type CollectionProps<T = unknown> = {
  id?: unknown;
  children?: ReactNode | ((item: T) => ReactNode);
  textValue?: string;
  items?: Iterable<T>;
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

function collectFromRenderer<T>(
  render: (item: T) => ReactNode,
  items: Iterable<T> | undefined,
  options: SelectOptionLabel[]
) {
  if (items == null) return;

  for (const item of items) {
    collectNode(render(item), options);
  }
}

function collectNode<T>(
  node: ReactNode | ((item: T) => ReactNode),
  options: SelectOptionLabel[]
) {
  if (typeof node === 'function') return;

  Children.forEach(node, (child) => {
    if (!isValidElement(child)) return;

    const element = child as ReactElement<CollectionProps<T>>;

    if (element.type === SelectNext.Item) {
      const optionValue = element.key ?? element.props.id;

      if (optionValue != null) {
        const children = element.props.children;

        const text =
          element.props.textValue ??
          extractText(typeof children === 'function' ? undefined : children);

        options.push({
          value: optionValue,
          label:
            text ?? (typeof children === 'function' ? undefined : children),
        });
      }

      return;
    }

    if (element.type === SelectNext.Section || element.type === Fragment) {
      const { children, items } = element.props;

      if (typeof children === 'function') {
        collectFromRenderer(children, items, options);
      } else {
        collectNode(children ?? null, options);
      }
    }
  });
}

export function collectSelectNextOptions<T = unknown>(
  children: ReactNode | ((item: T) => ReactNode),
  items?: Iterable<T>
): SelectOptionLabel[] {
  const options: SelectOptionLabel[] = [];

  if (typeof children === 'function') {
    collectFromRenderer(children, items, options);
  } else {
    collectNode(children, options);
  }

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
