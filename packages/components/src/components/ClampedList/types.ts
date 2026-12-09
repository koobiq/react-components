import type { ComponentPropsWithRef, ReactNode } from 'react';

import type { DataAttributeProps } from '@koobiq/react-core';

import type { ClampedListTriggerProps } from './components';

export const clampedListPropMode = ['count', 'overflow'] as const;

export type ClampedListPropMode = (typeof clampedListPropMode)[number];

export const clampedListPropOrientation = ['horizontal', 'vertical'] as const;

export type ClampedListPropOrientation =
  (typeof clampedListPropOrientation)[number];

export const clampedListPropWrap = ['nowrap', 'wrap'] as const;

export type ClampedListPropWrap = (typeof clampedListPropWrap)[number];

export type ClampedListState<T> = {
  /** Items currently exposed to the render function. */
  visibleItems: T[];
  /** Number of items that would be hidden in the collapsed state. */
  hiddenItemCount: number;
  /** Whether all items are currently visible. */
  isExpanded: boolean;
  /**
   * Whether each item of `items` is visible: all `true` when the list is
   * expanded or the toggle threshold is not met. Otherwise the inverse of
   * the hidden index set.
   */
  visibleMap: readonly boolean[];
};

export type ClampedListProps<T> = {
  /** Collection of items managed by the component. */
  items: Iterable<T>;
  /** Renders the visible portion of the collection. */
  children: (state: ClampedListState<T>) => ReactNode;
  /**
   * Algorithm used to choose the visible part of a collapsed list. Count keeps
   * the first `collapsedVisibleCount` items. Overflow measures the container
   * and hides what does not fit: render every entry of `items`, each wrapped
   * in `ClampedList.Item`, instead of `visibleItems`.
   * @default 'count'
   */
  mode?: ClampedListPropMode;
  /**
   * Orientation of the list layout. Used by overflow measurement.
   * @default 'horizontal'
   */
  orientation?: ClampedListPropOrientation;
  /**
   * Whether the list wraps onto multiple lines. Used by overflow measurement.
   * @default 'nowrap'
   */
  wrap?: ClampedListPropWrap;
  /**
   * Maximum number of visible items in the collapsed state.
   * @default 10
   */
  collapsedVisibleCount?: number;
  /**
   * Minimum number of hidden items required to render the toggle.
   * @default 6
   */
  hiddenThreshold?: number;
  /** Whether all items are visible. */
  isExpanded?: boolean;
  /**
   * Whether all items are visible by default.
   * @default false
   */
  defaultExpanded?: boolean;
  /** Handler called when the user toggles the expanded state. */
  onExpandedChange?: (isExpanded: boolean) => void;
  /** Content displayed in the toggle when the list is collapsed. */
  moreText?: ReactNode;
  /** Content displayed in the toggle when the list is expanded. */
  lessText?: ReactNode;
  /**
   * Duration of the expand and collapse animation in milliseconds.
   * @default 100
   */
  duration?: number;
  /** The props used for each slot inside. */
  slotProps?: {
    content?: Omit<ComponentPropsWithRef<'div'>, 'children'> &
      DataAttributeProps;
    toggle?: Omit<
      ClampedListTriggerProps,
      'children' | 'icon' | 'aria-controls' | 'aria-expanded'
    > & {
      /**
       * Icon displayed before the toggle content. Pass `null` to hide it or a
       * render function to use the current expanded state.
       */
      icon?: ReactNode | ((isExpanded: boolean) => ReactNode);
    };
  };
};
