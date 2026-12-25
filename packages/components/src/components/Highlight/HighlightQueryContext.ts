import { createContext, useContext } from 'react';

import type { Key } from '@koobiq/react-core';

export type HighlightContextValue = {
  /** Active search query propagated from a searchable dropdown. */
  query?: string;
  /**
   * Disables automatic wrapping of plain item text while keeping `query`
   * available to explicit `<Highlight />` elements.
   */
  autoHighlightDisabled?: boolean;
  /**
   * When set (e.g. in `TreeSelect`), only items whose key is in this set
   * receive automatic highlighting; ancestor rows kept only for context do not.
   */
  matchedKeys?: ReadonlySet<Key> | null;
};

export const EMPTY_HIGHLIGHT_CONTEXT: HighlightContextValue = {};

/**
 * Active search query and automatic highlighting configuration propagated from
 * a searchable dropdown to its items without re-building the collection.
 */
export const HighlightQueryContext = createContext<HighlightContextValue>(
  EMPTY_HIGHLIGHT_CONTEXT
);

export const useHighlightContext = () => useContext(HighlightQueryContext);

export const useHighlightQuery = () => useContext(HighlightQueryContext).query;
