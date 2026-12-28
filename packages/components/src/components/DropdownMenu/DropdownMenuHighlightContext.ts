import { createContext } from 'react';

import type { HighlightContextValue } from '../Highlight/HighlightQueryContext';

/**
 * Carries `DropdownMenu.Autocomplete` highlight state exclusively to the
 * `DropdownMenu.Content` that consumes that search, so unrelated lists (e.g. in
 * `DropdownMenu.Footer`) and unsearchable submenus are never highlighted.
 */
export const DropdownMenuHighlightContext =
  createContext<HighlightContextValue | null>(null);
