'use client';

import { cloneElement, isValidElement } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import { Divider } from '../../Divider';
import s from '../FilterBar.module.css';

export const DEFAULT_SELECT_PANEL_MAX_HEIGHT = 256;

export type SelectPanelProps = {
  /** Search field rendered above the scrolling list. */
  search?: ReactNode;
  /** The listbox or tree collection; receives the resolved max-block-size. */
  children?: ReactNode;
  /** Caps the scrollable list's content box; list padding is added on top. */
  panelMaxHeight?: number | null;
  /** Replaces the list entirely (used when the pipe has no options). */
  emptyMessage?: string;
  /** Allows option names and captions to wrap instead of truncating. */
  multiline?: boolean;
  'data-testid'?: string;
};

/** Shared select-family panel shell: fixed search header above a capped scrolling collection. */
export const SelectPanel = ({
  search,
  children,
  panelMaxHeight = DEFAULT_SELECT_PANEL_MAX_HEIGHT,
  emptyMessage,
  multiline = false,
  'data-testid': testId,
}: SelectPanelProps) => (
  <div
    data-slot="filter-bar-select-panel"
    data-multiline={multiline || undefined}
    data-testid={testId}
    className={s.selectPanel}
  >
    {search && (
      <>
        <div className={s.selectSearch}>{search}</div>
        <Divider orientation="horizontal" disablePaddings />
      </>
    )}
    {emptyMessage !== undefined ? (
      <div className={s.selectEmpty} role="status">
        {emptyMessage}
      </div>
    ) : isValidElement<{ style?: CSSProperties }>(children) ? (
      cloneElement(children, {
        style: {
          ...children.props.style,
          maxBlockSize: panelMaxHeight ?? DEFAULT_SELECT_PANEL_MAX_HEIGHT,
        },
      })
    ) : (
      children
    )}
  </div>
);

SelectPanel.displayName = 'SelectPanel';
