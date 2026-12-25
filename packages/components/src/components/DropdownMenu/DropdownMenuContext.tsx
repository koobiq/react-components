'use client';

import { createContext, useContext, useEffect } from 'react';

import { usePrevious } from '@koobiq/react-core';
import {
  AutocompleteStateContext,
  OverlayTriggerStateContext,
} from '@koobiq/react-primitives';

/**
 * Signals to `DropdownMenu.Autocomplete` that it is rendered inside a
 * `DropdownMenu` and may observe the menu's `OverlayTriggerStateContext`
 * rather than an unrelated ancestor overlay (such as a `Modal` or `Popover`).
 */
export const DropdownMenuContext = createContext(false);

/**
 * Resets the enclosing `Autocomplete` search query when the enclosing
 * `DropdownMenu` (or submenu) transitions from open to closed.
 */
export function AutocompleteCloseReset() {
  const overlayState = useContext(OverlayTriggerStateContext);
  const autocomplete = useContext(AutocompleteStateContext);

  const isOpen = overlayState?.isOpen;
  const wasOpen = usePrevious(isOpen);

  useEffect(() => {
    if (
      !autocomplete ||
      wasOpen !== true ||
      isOpen ||
      autocomplete.inputValue === ''
    ) {
      return;
    }

    autocomplete.setInputValue('');
  }, [wasOpen, isOpen, autocomplete]);

  return null;
}
