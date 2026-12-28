'use client';

import type { ReactNode } from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'react';

import {
  AutocompleteStateContext,
  OverlayTriggerStateContext,
  RootMenuTriggerStateContext,
  type OverlayTriggerState,
} from '@koobiq/react-primitives';

export type AutocompleteResetHandle = {
  getInputValue: () => string;
  reset: () => void;
  sessionInputValue: string;
  wasOpen: boolean;
  isMounted: boolean;
};

export type DropdownMenuScope = {
  /** The exact OverlayTriggerState owned by this menu or submenu. */
  overlayState: OverlayTriggerState;
  /** Effective open state (for a submenu, also requires ancestor menus to be open). */
  isOpen: boolean;
  /**
   * Registers an inner autocomplete handle with this scope so close resets
   * still fire even if the popover unmounts in the close commit.
   */
  register: (handle: AutocompleteResetHandle) => () => void;
};

export type OuterAutocompleteBinding = {
  inputValue: string;
  getInputValue: () => string;
  reset: () => void;
};

/**
 * Menu-owned scope provided by `DropdownMenu` (root) and by
 * `DropdownMenu.Popover` when rendered for a `DropdownMenu.SubmenuTrigger`.
 */
export const DropdownMenuScopeContext = createContext<DropdownMenuScope | null>(
  null
);

/**
 * Provided only by an unclaimed (outer) `DropdownMenu.Autocomplete` wrapping a
 * `DropdownMenu`. Cleared inside `DropdownMenu` and `DropdownMenu.Footer` so
 * independent nested dropdowns never bind to a parent menu's autocomplete.
 */
export const OuterAutocompleteContext =
  createContext<OuterAutocompleteBinding | null>(null);

function resetAutocompleteHandle(handle: AutocompleteResetHandle) {
  if (!handle.wasOpen) return;

  const { sessionInputValue } = handle;

  handle.wasOpen = false;
  handle.sessionInputValue = '';

  if (sessionInputValue === '') return;

  // If the autocomplete is still mounted on the close commit, skip the reset
  // when the parent has already replaced the controlled query (e.g. inside
  // `onOpenChange(false)`).
  if (handle.isMounted && handle.getInputValue() !== sessionInputValue) {
    return;
  }

  handle.reset();
}

/**
 * Menu-level scope rendered inside `AriaMenuTrigger`. Owns close-reset
 * lifecycle for both an outer `DropdownMenu.Autocomplete` wrapping this menu
 * and any inner `DropdownMenu.Autocomplete` registered from its popovers.
 */
export function DropdownMenuRootScope({ children }: { children: ReactNode }) {
  const menuState = useContext(OverlayTriggerStateContext);
  const outerAutocomplete = useContext(OuterAutocompleteContext);

  const isOpen = Boolean(menuState?.isOpen);
  const isOpenRef = useRef(isOpen);

  isOpenRef.current = isOpen;

  const entriesRef = useRef<Set<AutocompleteResetHandle>>(new Set());
  const outerSessionRef = useRef<{ inputValue: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (outerAutocomplete) {
        outerSessionRef.current = {
          inputValue: outerAutocomplete.inputValue,
        };
      }

      return;
    }

    const outerSession = outerSessionRef.current;

    outerSessionRef.current = null;

    if (
      outerAutocomplete &&
      outerSession &&
      outerSession.inputValue !== '' &&
      outerAutocomplete.getInputValue() === outerSession.inputValue
    ) {
      outerAutocomplete.reset();
    }

    entriesRef.current.forEach((entry) => {
      resetAutocompleteHandle(entry);

      if (!entry.isMounted) {
        entriesRef.current.delete(entry);
      }
    });
  }, [isOpen, outerAutocomplete]);

  const register = useCallback((handle: AutocompleteResetHandle) => {
    entriesRef.current.add(handle);

    return () => {
      handle.isMounted = false;

      // If the menu is still open or the handle was already reset, clean up
      // right away. If the menu is closing in this commit, keep the handle
      // until the menu-level close effect runs and prunes it.
      if (isOpenRef.current || !handle.wasOpen) {
        entriesRef.current.delete(handle);
      }
    };
  }, []);

  const scope = useMemo<DropdownMenuScope | null>(
    () =>
      menuState
        ? {
            overlayState: menuState,
            isOpen,
            register,
          }
        : null,
    [menuState, isOpen, register]
  );

  return (
    <DropdownMenuScopeContext.Provider value={scope}>
      <OuterAutocompleteContext.Provider value={null}>
        {children}
      </OuterAutocompleteContext.Provider>
    </DropdownMenuScopeContext.Provider>
  );
}

/**
 * Submenu-level scope rendered by `DropdownMenu.Popover` for a submenu.
 * Computes effective openness from both the submenu and root menu states so
 * programmatically closing a controlled root menu resets the submenu's query.
 */
export function DropdownMenuSubmenuScope({
  overlayState,
  children,
}: {
  overlayState: OverlayTriggerState;
  children: ReactNode;
}) {
  const rootMenuState = useContext(RootMenuTriggerStateContext);
  const parentScope = useContext(DropdownMenuScopeContext);

  const isOpen = Boolean(
    overlayState.isOpen &&
    (rootMenuState ? rootMenuState.isOpen : true) &&
    (parentScope ? parentScope.isOpen : true)
  );

  const isOpenRef = useRef(isOpen);

  isOpenRef.current = isOpen;

  const entriesRef = useRef<Set<AutocompleteResetHandle>>(new Set());

  useEffect(() => {
    if (isOpen) return;

    entriesRef.current.forEach((entry) => {
      resetAutocompleteHandle(entry);

      if (!entry.isMounted) {
        entriesRef.current.delete(entry);
      }
    });
  }, [isOpen]);

  const parentRegister = parentScope?.register;

  const register = useCallback(
    (handle: AutocompleteResetHandle) => {
      entriesRef.current.add(handle);

      const unregisterParent = parentRegister?.(handle);

      return () => {
        handle.isMounted = false;

        if (isOpenRef.current || !handle.wasOpen) {
          entriesRef.current.delete(handle);
        }

        unregisterParent?.();
      };
    },
    [parentRegister]
  );

  const scope = useMemo<DropdownMenuScope>(
    () => ({
      overlayState,
      isOpen,
      register,
    }),
    [overlayState, isOpen, register]
  );

  return (
    <DropdownMenuScopeContext.Provider value={scope}>
      <OuterAutocompleteContext.Provider value={null}>
        {children}
      </OuterAutocompleteContext.Provider>
    </DropdownMenuScopeContext.Provider>
  );
}

/**
 * Connects a `DropdownMenu.Autocomplete` to its owning menu/submenu scope
 * (when rendered directly inside one) or exposes it as an outer binding for a
 * wrapped `DropdownMenu`.
 */
export function DropdownMenuAutocompleteBridge({
  children,
}: {
  children: ReactNode;
}) {
  const autocomplete = useContext(AutocompleteStateContext);
  const menuScope = useContext(DropdownMenuScopeContext);
  const currentOverlayState = useContext(OverlayTriggerStateContext);

  const isOwnedByEnclosingMenu =
    menuScope !== null && menuScope.overlayState === currentOverlayState;

  const inputValue = autocomplete?.inputValue ?? '';
  const inputValueRef = useRef(inputValue);

  inputValueRef.current = inputValue;

  const setInputValueRef = useRef(autocomplete?.setInputValue);

  setInputValueRef.current = autocomplete?.setInputValue;

  const handleRef = useRef<AutocompleteResetHandle | null>(null);

  if (!handleRef.current) {
    handleRef.current = {
      getInputValue: () => inputValueRef.current,
      reset: () => setInputValueRef.current?.(''),
      sessionInputValue: '',
      wasOpen: false,
      isMounted: true,
    };
  }

  const registerWithScope = menuScope?.register;
  const isScopeOpen = menuScope?.isOpen ?? false;

  useEffect(() => {
    if (!isOwnedByEnclosingMenu || !registerWithScope || !handleRef.current) {
      return;
    }

    const handle = handleRef.current;

    handle.isMounted = true;

    return registerWithScope(handle);
  }, [isOwnedByEnclosingMenu, registerWithScope]);

  useEffect(() => {
    if (!isOwnedByEnclosingMenu || !handleRef.current) {
      return;
    }

    if (isScopeOpen) {
      handleRef.current.wasOpen = true;
      handleRef.current.sessionInputValue = inputValue;
    }
  }, [isOwnedByEnclosingMenu, isScopeOpen, inputValue]);

  const outerBinding = useMemo<OuterAutocompleteBinding | null>(
    () =>
      !isOwnedByEnclosingMenu && autocomplete
        ? {
            inputValue,
            getInputValue: () => inputValueRef.current,
            reset: () => setInputValueRef.current?.(''),
          }
        : null,
    [isOwnedByEnclosingMenu, autocomplete, inputValue]
  );

  return (
    <OuterAutocompleteContext.Provider value={outerBinding}>
      {children}
    </OuterAutocompleteContext.Provider>
  );
}
