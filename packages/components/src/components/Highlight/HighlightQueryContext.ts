import { createContext, useContext } from 'react';

/**
 * Active search query propagated from a searchable dropdown to its items so
 * matches are highlighted automatically without re-building the collection.
 */
export const HighlightQueryContext = createContext<string | undefined>(
  undefined
);

export const useHighlightQuery = () => useContext(HighlightQueryContext);
