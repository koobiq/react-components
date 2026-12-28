'use client';

import { DropdownFooter } from '../../../DropdownFooter';
import {
  DropdownMenuScopeContext,
  OuterAutocompleteContext,
} from '../../DropdownMenuContext';

import type { DropdownMenuFooterProps } from './types';

/** Text under the items of a dropdown menu. Stays put while the menu scrolls. */
export function DropdownMenuFooter(props: DropdownMenuFooterProps) {
  return (
    <DropdownMenuScopeContext.Provider value={null}>
      <OuterAutocompleteContext.Provider value={null}>
        <DropdownFooter {...props} />
      </OuterAutocompleteContext.Provider>
    </DropdownMenuScopeContext.Provider>
  );
}

DropdownMenuFooter.displayName = 'DropdownMenu.Footer';
