'use client';

import type { KeyboardEventHandler, RefObject } from 'react';
import { useCallback, useEffect, useRef } from 'react';

const ROW_SELECTOR = '[data-app-switcher-row]';
const TYPEAHEAD_TIMEOUT_MS = 500;

export type UseAppSwitcherMenuOptions = {
  panelRef: RefObject<HTMLElement | null>;
  menuRef: RefObject<HTMLElement | null>;
  searchRef?: RefObject<HTMLInputElement | null>;
  direction: 'ltr' | 'rtl';
  onClose: () => void;
  onTabExit?: () => void;
  onOpenByKey?: (row: HTMLElement) => boolean;
  onBackByKey?: (row: HTMLElement) => boolean;
  onClearSearch?: () => boolean;
};

export type UseAppSwitcherMenuResult = {
  onKeyDown: KeyboardEventHandler<HTMLElement>;
  focusInitial: () => void;
  focusRow: (row: HTMLElement) => void;
};

export const getVisibleRows = (menu: HTMLElement | null): HTMLElement[] => {
  if (!menu) return [];

  return Array.from(menu.querySelectorAll<HTMLElement>(ROW_SELECTOR)).filter(
    (row) =>
      row.closest('[role="menu"]') === menu &&
      !row.hidden &&
      row.getAttribute('aria-hidden') !== 'true' &&
      row.getAttribute('aria-disabled') !== 'true' &&
      !(row as HTMLButtonElement).disabled
  );
};

const getRowLabel = (row: HTMLElement): string =>
  (
    row.querySelector('[data-slot="name"]')?.textContent ??
    row.textContent ??
    ''
  )
    .trim()
    .toLowerCase();

const findTypeAheadMatch = (
  rows: readonly HTMLElement[],
  activeIndex: number,
  query: string
): HTMLElement | undefined => {
  const count = rows.length;

  if (count === 0 || !query) return undefined;

  const start = query.length === 1 ? (activeIndex + 1) % count : activeIndex;

  for (let offset = 0; offset < count; offset += 1) {
    const candidate = rows[(start + offset) % count];

    if (candidate && getRowLabel(candidate).startsWith(query)) {
      return candidate;
    }
  }

  // Repeated same character cycles through items starting with that character.
  if (query.length > 1 && new Set(query).size === 1) {
    const single = query[0]!;
    const cycleStart = (activeIndex + 1) % count;

    for (let offset = 0; offset < count; offset += 1) {
      const candidate = rows[(cycleStart + offset) % count];

      if (candidate && getRowLabel(candidate).startsWith(single)) {
        return candidate;
      }
    }
  }

  return undefined;
};

/**
 * Scrolls only the nearest vertically scrollable container within `panel`
 * (inclusive) so `row` is visible, without touching `window` or outer ancestors.
 */
export const revealRowInMenu = (
  row: HTMLElement,
  panel: HTMLElement | null
): void => {
  if (!panel || !panel.contains(row)) return;

  const view = row.ownerDocument.defaultView;
  let scroller: HTMLElement | null = row.parentElement;

  while (scroller && panel.contains(scroller)) {
    if (scroller.scrollHeight > scroller.clientHeight) {
      const overflowY = view?.getComputedStyle(scroller).overflowY ?? '';

      const isScrollable =
        overflowY === 'auto' ||
        overflowY === 'scroll' ||
        overflowY === 'overlay' ||
        (scroller === panel && overflowY !== 'hidden' && overflowY !== 'clip');

      if (isScrollable) {
        const rowRect = row.getBoundingClientRect();
        const scrollerRect = scroller.getBoundingClientRect();

        // Keep focused rows below the sticky search bar inside the root panel.
        const stickyInset =
          scroller === panel
            ? (panel.querySelector<HTMLElement>('[data-slot="search-bar"]')
                ?.offsetHeight ?? 0)
            : 0;

        const visibleTop = scrollerRect.top + stickyInset;

        if (rowRect.height > 0 || scrollerRect.height > 0) {
          if (rowRect.top < visibleTop) {
            scroller.scrollTop = Math.max(
              0,
              scroller.scrollTop - (visibleTop - rowRect.top)
            );
          } else if (rowRect.bottom > scrollerRect.bottom) {
            scroller.scrollTop += rowRect.bottom - scrollerRect.bottom;
          }
        }

        return;
      }
    }

    if (scroller === panel) break;

    scroller = scroller.parentElement;
  }
};

/**
 * Shared keyboard, focus, type-ahead and RTL controller for one AppSwitcher
 * menu panel (root or flyout). Always derives navigation origin from live DOM
 * focus rather than a cached index.
 */
export const useAppSwitcherMenu = (
  options: UseAppSwitcherMenuOptions
): UseAppSwitcherMenuResult => {
  const {
    panelRef,
    menuRef,
    searchRef,
    direction,
    onClose,
    onTabExit,
    onOpenByKey,
    onBackByKey,
    onClearSearch,
  } = options;

  const typeAheadBufferRef = useRef('');
  const typeAheadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTypeAheadTimer = useCallback(() => {
    if (typeAheadTimerRef.current !== null) {
      clearTimeout(typeAheadTimerRef.current);
      typeAheadTimerRef.current = null;
    }
  }, []);

  const resetTypeAhead = useCallback(() => {
    clearTypeAheadTimer();
    typeAheadBufferRef.current = '';
  }, [clearTypeAheadTimer]);

  useEffect(() => clearTypeAheadTimer, [clearTypeAheadTimer]);

  const focusRow = useCallback(
    (row: HTMLElement) => {
      row.focus({ preventScroll: true });
      revealRowInMenu(row, panelRef.current);
    },
    [panelRef]
  );

  const focusInitial = useCallback(() => {
    if (searchRef?.current) {
      searchRef.current.focus({ preventScroll: true });

      return;
    }

    const firstRow = getVisibleRows(menuRef.current)[0];

    if (firstRow) {
      focusRow(firstRow);

      return;
    }

    const panel =
      panelRef.current ??
      menuRef.current?.closest<HTMLElement>(
        '[data-slot="app-switcher"], [data-slot="app-switcher-site-flyout"], [data-slot="app-switcher-group-flyout"]'
      );

    panel?.focus({ preventScroll: true });
  }, [focusRow, menuRef, panelRef, searchRef]);

  const onKeyDown: KeyboardEventHandler<HTMLElement> = useCallback(
    (event) => {
      if (
        event.defaultPrevented ||
        event.nativeEvent.isComposing ||
        event.key === 'Process'
      ) {
        return;
      }

      if (event.key === 'Escape') {
        resetTypeAhead();
        event.preventDefault();
        event.stopPropagation();

        if (onClearSearch?.()) return;

        onClose();

        return;
      }

      const searchInput = searchRef?.current ?? null;
      const target = event.target as HTMLElement | null;

      const isFromSearchInput = Boolean(
        searchInput && (target === searchInput || searchInput.contains(target))
      );

      if (isFromSearchInput) {
        if (
          event.key === 'ArrowDown' &&
          !event.altKey &&
          !event.ctrlKey &&
          !event.metaKey
        ) {
          const firstRow = getVisibleRows(menuRef.current)[0];

          if (firstRow) {
            event.preventDefault();
            resetTypeAhead();
            focusRow(firstRow);
          }
        }

        return;
      }

      if (event.key === 'Tab') {
        event.preventDefault();
        event.stopPropagation();
        resetTypeAhead();
        onClose();
        onTabExit?.();

        return;
      }

      const rows = getVisibleRows(menuRef.current);
      const doc = panelRef.current?.ownerDocument ?? document;
      const activeElement = doc.activeElement as HTMLElement | null;

      const activeRow =
        activeElement?.closest<HTMLElement>(ROW_SELECTOR) ?? null;

      const activeIndex = activeRow ? rows.indexOf(activeRow) : -1;

      if (activeIndex === -1) {
        if (target === panelRef.current && rows.length > 0) {
          if (event.key === 'ArrowDown' || event.key === 'Home') {
            event.preventDefault();
            resetTypeAhead();
            focusRow(rows[0]!);
          } else if (event.key === 'End') {
            event.preventDefault();
            resetTypeAhead();
            focusRow(rows[rows.length - 1]!);
          }
        }

        return;
      }

      const currentRow = rows[activeIndex]!;
      const openKey = direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
      const backKey = direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft';

      if (event.key === openKey && onOpenByKey?.(currentRow)) {
        event.preventDefault();
        event.stopPropagation();
        resetTypeAhead();

        return;
      }

      if (event.key === backKey && onBackByKey?.(currentRow)) {
        event.preventDefault();
        event.stopPropagation();
        resetTypeAhead();

        return;
      }

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        resetTypeAhead();

        if (activeIndex < rows.length - 1) {
          focusRow(rows[activeIndex + 1]!);
        }

        return;
      }

      if (event.key === 'ArrowUp') {
        event.preventDefault();
        resetTypeAhead();

        if (activeIndex === 0) {
          if (searchInput) {
            searchInput.focus({ preventScroll: true });
          }
        } else {
          focusRow(rows[activeIndex - 1]!);
        }

        return;
      }

      if (event.key === 'Home') {
        event.preventDefault();
        resetTypeAhead();
        focusRow(rows[0]!);

        return;
      }

      if (event.key === 'End') {
        event.preventDefault();
        resetTypeAhead();
        focusRow(rows[rows.length - 1]!);

        return;
      }

      const isTyping = typeAheadBufferRef.current.length > 0;

      const isPrintable =
        event.key.length === 1 &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey;

      if (isPrintable && (event.key !== ' ' || isTyping)) {
        event.preventDefault();

        if (event.key === ' ' && currentRow.tagName === 'BUTTON') {
          // Prevent native/userEvent button click on the matching Space keyup.
          const keyUpTarget = panelRef.current ?? currentRow;

          const preventSpaceKeyUp = (keyUpEvent: KeyboardEvent) => {
            if (keyUpEvent.key === ' ') {
              keyUpEvent.preventDefault();
            }
          };

          keyUpTarget.addEventListener('keyup', preventSpaceKeyUp, {
            once: true,
            capture: true,
          });
        }

        typeAheadBufferRef.current += event.key.toLowerCase();
        clearTypeAheadTimer();

        typeAheadTimerRef.current = setTimeout(() => {
          typeAheadTimerRef.current = null;
          typeAheadBufferRef.current = '';
        }, TYPEAHEAD_TIMEOUT_MS);

        const match = findTypeAheadMatch(
          rows,
          activeIndex,
          typeAheadBufferRef.current
        );

        if (match && match !== currentRow) {
          focusRow(match);
        }

        return;
      }

      if (event.key === 'Enter' || event.key === ' ') {
        resetTypeAhead();

        // Native <button> rows activate once via browser defaults; never replay.
        if (currentRow.tagName === 'BUTTON') {
          return;
        }

        event.preventDefault();

        if (!event.repeat) {
          currentRow.click();
        }
      }
    },
    [
      clearTypeAheadTimer,
      direction,
      focusRow,
      menuRef,
      onBackByKey,
      onClearSearch,
      onClose,
      onOpenByKey,
      onTabExit,
      panelRef,
      resetTypeAhead,
      searchRef,
    ]
  );

  return { onKeyDown, focusInitial, focusRow };
};
