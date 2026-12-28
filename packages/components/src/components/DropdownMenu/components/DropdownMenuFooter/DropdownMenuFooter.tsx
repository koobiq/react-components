'use client';

import { DropdownFooter } from '../../../DropdownFooter';
import {
  DropdownMenuScopeContext,
  OuterAutocompleteContext,
} from '../../DropdownMenuContext';
import { DropdownMenuHighlightContext } from '../../DropdownMenuHighlightContext';

import type { DropdownMenuFooterProps } from './types';

/** Text under the items of a dropdown menu. Stays put while the menu scrolls. */
export function DropdownMenuFooter(props: DropdownMenuFooterProps) {
  return (
    // A footer can host its own menu. Drop the parent search highlight so that
    // menu does not mark items the parent query does not filter. An autocomplete
    // wrapped around that menu provides its own highlight context inside.
    <DropdownMenuHighlightContext.Provider value={null}>
      <DropdownMenuScopeContext.Provider value={null}>
        <OuterAutocompleteContext.Provider value={null}>
          <DropdownFooter {...props} />
        </OuterAutocompleteContext.Provider>
      </DropdownMenuScopeContext.Provider>
    </DropdownMenuHighlightContext.Provider>
  );
}

DropdownMenuFooter.displayName = 'DropdownMenu.Footer';
