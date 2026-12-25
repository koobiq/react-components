'use client';

import { createElement, Fragment, isValidElement } from 'react';
import type { ReactElement, ReactNode } from 'react';

import { Highlight } from './Highlight';
import { useHighlightQuery } from './HighlightQueryContext';

const isTextPrimitive = (node: ReactNode): node is string | number =>
  typeof node === 'string' || typeof node === 'number';

const isIgnoredNode = (node: ReactNode): boolean =>
  node === null || node === undefined || typeof node === 'boolean';

const isFragment = (node: ReactNode) =>
  isValidElement<{ children?: ReactNode }>(node) && node.type === Fragment;

const wrapText = (text: string, query: string): ReactNode =>
  text.trim() === '' ? text : <Highlight text={text} query={query} />;

/**
 * Wraps plain text nodes inside `children` with `Highlight` for the active
 * search query while leaving custom React elements untouched. Adjacent string
 * and number children are merged before highlighting so interpolated labels
 * (e.g. `Item {id}`) match across boundaries and stay a single flex item.
 */
export function highlightChildren(
  children: ReactNode,
  query: string | undefined
): ReactNode {
  if (!query?.trim()) return children;

  if (isTextPrimitive(children)) {
    return wrapText(String(children), query);
  }

  if (isFragment(children)) {
    const { key, props } = children as ReactElement<{
      children?: ReactNode;
    }>;

    return createElement(
      Fragment,
      key != null ? { key } : null,
      highlightChildren(props.children, query)
    );
  }

  if (Array.isArray(children)) {
    const hasHighlightableChild = children.some(
      (child) =>
        isTextPrimitive(child) || isFragment(child) || Array.isArray(child)
    );

    if (!hasHighlightableChild) return children;

    const result: ReactNode[] = [];
    let buffer = '';

    const flush = () => {
      if (buffer === '') return;

      result.push(wrapText(buffer, query));
      buffer = '';
    };

    for (const child of children) {
      if (isTextPrimitive(child)) {
        buffer += String(child);
      } else if (isIgnoredNode(child)) {
        continue;
      } else {
        flush();

        if (isFragment(child) || Array.isArray(child)) {
          result.push(highlightChildren(child, query));
        } else {
          result.push(child);
        }
      }
    }

    flush();

    if (result.length === 1) return result[0];

    return createElement(Fragment, null, ...result);
  }

  return children;
}

/**
 * Subscribes to `HighlightQueryContext` inside the rendered item tree, which is
 * required for collection leaf wrappers (`AriaMenuItem`, `AriaTreeItemContent`)
 * whose outer render runs during collection building before context updates.
 */
export function HighlightedChildren({ children }: { children?: ReactNode }) {
  const query = useHighlightQuery();

  return <>{highlightChildren(children, query)}</>;
}
