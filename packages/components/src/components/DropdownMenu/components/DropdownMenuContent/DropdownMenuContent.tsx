'use client';

import { useContext } from 'react';

import { clsx, useLocalizedStringFormatter } from '@koobiq/react-core';
import {
  Menu as AriaMenu,
  composeRenderProps,
  AutocompleteStateContext,
} from '@koobiq/react-primitives';

import { utilClasses } from '../../../../styles/utility';
import {
  EMPTY_HIGHLIGHT_CONTEXT,
  HighlightQueryContext,
} from '../../../Highlight/HighlightQueryContext';
import { DropdownMenuHighlightContext } from '../../DropdownMenuHighlightContext';
import intlMessages from '../../intl';

import s from './DropdownMenuContent.module.css';
import type { DropdownMenuContentProps } from './types';

const textVariant = utilClasses.typography;
const { list } = utilClasses;

/** The list of items of a dropdown menu. */
export function DropdownMenuContent<T extends object = object>({
  className,
  renderEmptyState,
  ...props
}: DropdownMenuContentProps<T>) {
  const t = useLocalizedStringFormatter(intlMessages);

  // Set once the menu is wrapped in a `DropdownMenu.Autocomplete`.
  const autocomplete = useContext(AutocompleteStateContext);
  const menuHighlight = useContext(DropdownMenuHighlightContext);

  const query = autocomplete?.inputValue.trim();

  return (
    <DropdownMenuHighlightContext.Provider value={null}>
      <HighlightQueryContext.Provider
        value={menuHighlight ?? EMPTY_HIGHLIGHT_CONTEXT}
      >
        <AriaMenu<T>
          data-padded
          renderEmptyState={
            renderEmptyState ??
            (() => (
              <div className={clsx(s.empty, textVariant['text-normal'])}>
                {t.format(query ? 'nothing found' : 'empty items')}
              </div>
            ))
          }
          className={composeRenderProps(className, (className) =>
            clsx(s.base, list, className)
          )}
          {...props}
        />
      </HighlightQueryContext.Provider>
    </DropdownMenuHighlightContext.Provider>
  );
}

DropdownMenuContent.displayName = 'DropdownMenu.Content';
