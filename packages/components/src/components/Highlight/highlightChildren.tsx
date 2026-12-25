'use client';

import { createElement, Fragment, isValidElement } from 'react';
import type { ReactElement, ReactNode } from 'react';

import { Highlight } from './Highlight';
import { useHighlightContext } from './HighlightQueryContext';

const isTextPrimitive = (node: ReactNode): node is string | number =>
  typeof node === 'string' || typeof node === 'number';

const isIgnoredNode = (node: ReactNode): boolean =>
  node === null || node === undefined || typeof node === 'boolean';

const isFragment = (
  node: ReactNode
): node is ReactElement<{ children?: ReactNode }> =>
  isValidElement<{ children?: ReactNode }>(node) && node.type === Fragment;

const hasHighlightableContent = (node: ReactNode): boolean => {
  if (isTextPrimitive(node)) return true;

  if (isFragment(node)) return hasHighlightableContent(node.props.children);

  if (Array.isArray(node)) return node.some(hasHighlightableContent);

  return false;
};

/**
 * Normalizes array containers into static `Fragment` elements with the same
 * child slot positions used during highlighting, so opaque custom children
 * never shift indices or lose local state when a search query starts or clears.
 */
const normalizeStructure = (node: ReactNode): ReactNode => {
  if (isFragment(node)) {
    return createElement(
      Fragment,
      node.key != null ? { key: node.key } : null,
      normalizeStructure(node.props.children)
    );
  }

  if (Array.isArray(node)) {
    return createElement(Fragment, null, ...node.map(normalizeStructure));
  }

  return node;
};

type TextRun = {
  leaderIndex: number;
  text: string;
};

/**
 * Walks transparent React child boundaries (`Array`, `Fragment`) to collect
 * contiguous runs of text primitives (`string | number`) broken only by opaque
 * React elements. Every text leaf receives a stable sequential index.
 */
const collectTextRuns = (root: ReactNode) => {
  const leafToRun = new Map<number, TextRun>();
  let leafIndex = 0;
  let currentRun: TextRun | null = null;

  const breakRun = () => {
    currentRun = null;
  };

  const walk = (node: ReactNode) => {
    if (isIgnoredNode(node)) return;

    if (isTextPrimitive(node)) {
      const text = String(node);

      if (!currentRun) {
        currentRun = { leaderIndex: leafIndex, text };
      } else {
        currentRun.text += text;
      }

      leafToRun.set(leafIndex, currentRun);
      leafIndex += 1;

      return;
    }

    if (isFragment(node)) {
      walk(node.props.children);

      return;
    }

    if (Array.isArray(node)) {
      for (const child of node) {
        walk(child);
      }

      return;
    }

    // Any non-Fragment React element breaks contiguous text runs.
    breakRun();
  };

  walk(root);

  return leafToRun;
};

/**
 * Wraps contiguous plain-text runs inside `children` with `Highlight` across
 * transparent boundaries (`Array`, `Fragment`) while preserving the exact slot
 * position and tree depth of every opaque React element across query changes.
 */
export function highlightChildren(
  children: ReactNode,
  query: string | undefined
): ReactNode {
  if (!hasHighlightableContent(children)) return children;

  if (!query) return normalizeStructure(children);

  const leafToRun = collectTextRuns(children);
  let leafIndex = 0;

  const renderNode = (node: ReactNode): ReactNode => {
    if (isTextPrimitive(node)) {
      const index = leafIndex;
      const run = leafToRun.get(index)!;

      leafIndex += 1;

      if (index !== run.leaderIndex) return null;

      if (run.text.trim() === '') return run.text;

      return <Highlight text={run.text} query={query} />;
    }

    if (isFragment(node)) {
      return createElement(
        Fragment,
        node.key != null ? { key: node.key } : null,
        renderNode(node.props.children)
      );
    }

    if (Array.isArray(node)) {
      return createElement(Fragment, null, ...node.map(renderNode));
    }

    return node;
  };

  return renderNode(children);
}

/**
 * Subscribes to `HighlightQueryContext` inside the rendered item tree, which is
 * required for collection leaf wrappers (`AriaMenuItem`, `AriaTreeItemContent`)
 * whose outer render runs during collection building before context updates.
 */
export function HighlightedChildren({ children }: { children?: ReactNode }) {
  const { query, autoHighlightDisabled } = useHighlightContext();

  return (
    <>
      {highlightChildren(children, autoHighlightDisabled ? undefined : query)}
    </>
  );
}
