'use client';

import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ForwardRefExoticComponent,
  type ReactElement,
  type ReactNode,
  type RefAttributes,
} from 'react';

import { once } from '@koobiq/logger';
import {
  clsx,
  mergeProps,
  useControlledState,
  useId,
  useIsomorphicEffect,
  useLocalizedStringFormatter,
} from '@koobiq/react-core';
import { IconChevronDown16, IconChevronUp16 } from '@koobiq/react-icons';
import { composeRenderProps } from '@koobiq/react-primitives';

import { useCollapseAnimation } from '../../hooks/useCollapseAnimation';

import s from './ClampedList.module.css';
import { ClampedListContext } from './ClampedListContext';
import {
  ClampedListItem,
  ClampedListTrigger,
  type ClampedListItemProps,
} from './components';
import intlMessages from './intl';
import {
  itemPositionsInPageOrder,
  mapsEqual,
  overflowHostStyle,
} from './overflowFit';
import type { ClampedListProps, ClampedListState } from './types';
import {
  registeredItems,
  useClampedListOverflow,
} from './useClampedListOverflow';

const DEFAULT_COLLAPSED_VISIBLE_COUNT = 10;
const DEFAULT_HIDDEN_THRESHOLD = 6;

function ClampedListRoot<T>({
  items,
  children,
  mode = 'count',
  orientation = 'horizontal',
  wrap = 'nowrap',
  collapsedVisibleCount = DEFAULT_COLLAPSED_VISIBLE_COUNT,
  hiddenThreshold = DEFAULT_HIDDEN_THRESHOLD,
  isExpanded: isExpandedProp,
  defaultExpanded,
  onExpandedChange,
  moreText,
  lessText,
  duration,
  slotProps,
}: ClampedListProps<T>) {
  const allItems = useMemo(() => Array.from(items), [items]);
  const generatedContentId = useId();
  const contentId = slotProps?.content?.id ?? generatedContentId;
  const strings = useLocalizedStringFormatter(intlMessages);

  const normalizedCollapsedVisibleCount = Number.isFinite(collapsedVisibleCount)
    ? Math.max(0, Math.trunc(collapsedVisibleCount))
    : DEFAULT_COLLAPSED_VISIBLE_COUNT;

  const normalizedHiddenThreshold = Number.isFinite(hiddenThreshold)
    ? Math.max(1, Math.trunc(hiddenThreshold))
    : DEFAULT_HIDDEN_THRESHOLD;

  if (
    process.env.NODE_ENV !== 'production' &&
    (!Number.isInteger(collapsedVisibleCount) || collapsedVisibleCount < 0)
  ) {
    once.warn(
      'ClampedList: the "collapsedVisibleCount" prop must be a non-negative integer. The received value was normalized.'
    );
  }

  if (
    process.env.NODE_ENV !== 'production' &&
    (!Number.isInteger(hiddenThreshold) || hiddenThreshold < 1)
  ) {
    once.warn(
      'ClampedList: the "hiddenThreshold" prop must be a positive integer. The received value was normalized.'
    );
  }

  const [preferredExpanded, setPreferredExpanded] = useControlledState(
    isExpandedProp,
    defaultExpanded ?? false,
    onExpandedChange
  );

  // Keyed by element, not id: duplicate or missing ids must not lose an Item.
  const registeredItemsRef = useRef(new Map<HTMLElement, number>());
  const [itemRegistrationRevision, setItemRegistrationRevision] = useState(0);
  const resultRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const registerItem = useCallback((element: HTMLElement, id: number) => {
    registeredItemsRef.current.set(element, id);
    setItemRegistrationRevision((value) => value + 1);

    return () => {
      registeredItemsRef.current.delete(element);
      setItemRegistrationRevision((value) => value + 1);
    };
  }, []);

  const overflowUsesPositionalVisibility = useMemo(
    () =>
      mode === 'overflow' &&
      registeredItems(registeredItemsRef.current, allItems.length) === null,
    [allItems.length, itemRegistrationRevision, mode]
  );

  const [itemPositions, setItemPositions] = useState<ReadonlyMap<
    HTMLElement,
    number
  > | null>(null);

  // After commit, so that inserted and moved Items are already in place.
  useIsomorphicEffect(() => {
    setItemPositions((current) => {
      if (!overflowUsesPositionalVisibility) return null;

      const next = itemPositionsInPageOrder(registeredItemsRef.current.keys());

      return current && mapsEqual(current, next) ? current : next;
    });
  }, [allItems, itemRegistrationRevision, overflowUsesPositionalVisibility]);

  const { hiddenItemIDs: measuredHiddenIDs, placeTriggerInHost } =
    useClampedListOverflow({
      hostRef: contentRef,
      resultRef,
      registeredItemsRef,
      items: allItems,
      mode,
      orientation,
      wrap,
      hiddenThreshold: normalizedHiddenThreshold,
      isExpanded: preferredExpanded,
      itemRegistrationRevision,
    });

  const hiddenIDs = useMemo(() => {
    if (measuredHiddenIDs) return measuredHiddenIDs;

    const hidden = new Set<number>();

    for (
      let index = normalizedCollapsedVisibleCount;
      index < allItems.length;
      index++
    ) {
      hidden.add(index);
    }

    return hidden;
  }, [allItems.length, measuredHiddenIDs, normalizedCollapsedVisibleCount]);

  const hiddenItemCount = hiddenIDs.size;

  const hasToggle =
    hiddenItemCount > 0 && hiddenItemCount >= normalizedHiddenThreshold;

  const isExpanded = !hasToggle || preferredExpanded;

  const hostStyle =
    placeTriggerInHost && mode === 'overflow'
      ? overflowHostStyle(orientation, wrap, hasToggle && !isExpanded)
      : undefined;

  const visibleMap = useMemo(
    () => allItems.map((_, index) => isExpanded || !hiddenIDs.has(index)),
    [allItems, hiddenIDs, isExpanded]
  );

  const visibleItems = useMemo(
    () => allItems.filter((_, index) => visibleMap[index]),
    [allItems, visibleMap]
  );

  useCollapseAnimation(contentRef, preferredExpanded, duration);

  const state = useMemo<ClampedListState<T>>(
    () => ({ visibleItems, hiddenItemCount, isExpanded, visibleMap }),
    [visibleItems, hiddenItemCount, isExpanded, visibleMap]
  );

  const contextValue = useMemo(
    () => ({
      visibleMap,
      registerItem,
      itemPositions,
    }),
    [itemPositions, registerItem, visibleMap]
  );

  const onToggle = () => setPreferredExpanded((value) => !value);

  const contentProps = mergeProps(
    {
      className: clsx(s.content, placeTriggerInHost && s.overflow),
      ref: contentRef,
    },
    slotProps?.content,
    {
      id: contentId,
      role: 'group',
      style: {
        ...slotProps?.content?.style,
        ...hostStyle,
      },
      'data-overflow': placeTriggerInHost || undefined,
    }
  );

  const { icon: iconProp, ...toggleSlotProps } = slotProps?.toggle ?? {};

  let toggleIcon: ReactNode;

  if (iconProp === undefined) {
    toggleIcon = isExpanded ? <IconChevronUp16 /> : <IconChevronDown16 />;
  } else if (typeof iconProp === 'function') {
    toggleIcon = iconProp(isExpanded);
  } else {
    toggleIcon = iconProp;
  }

  let toggleContent: ReactNode;

  if (isExpanded) {
    toggleContent = lessText ?? strings.format('collapse');
  } else {
    toggleContent =
      moreText ??
      strings.format('show more', {
        count: hiddenItemCount,
      });
  }

  const showTrigger = hasToggle || placeTriggerInHost;

  const toggleProps = mergeProps(
    {
      onPress: onToggle,
    },
    toggleSlotProps,
    {
      ref: resultRef,
      'aria-controls': contentId,
      'aria-expanded': isExpanded,
      children: toggleContent,
      icon: toggleIcon,
      hidden: (placeTriggerInHost && !hasToggle) || undefined,
      // Composed, not spread: the toggle accepts render-prop className and style.
      className: placeTriggerInHost
        ? composeRenderProps(toggleSlotProps.className, (value) =>
            clsx(value, s.overflowTrigger)
          )
        : toggleSlotProps.className,
      style: placeTriggerInHost
        ? composeRenderProps(toggleSlotProps.style, (value) => ({
            ...value,
            marginBlockStart: 0,
            flexShrink: 0,
          }))
        : toggleSlotProps.style,
    }
  );

  const trigger = showTrigger ? <ClampedListTrigger {...toggleProps} /> : null;

  return (
    <ClampedListContext.Provider value={contextValue}>
      <div
        className={s.base}
        data-expanded={isExpanded || undefined}
        data-clamped={(hasToggle && !isExpanded) || undefined}
      >
        <div {...contentProps}>
          {children(state)}
          {placeTriggerInHost ? trigger : null}
        </div>
        {placeTriggerInHost ? null : trigger}
      </div>
    </ClampedListContext.Provider>
  );
}

ClampedListRoot.displayName = 'ClampedList';

/**
 * ClampedList limits the visible portion of a collection and lets the user
 * expand or collapse it without prescribing the collection markup.
 */
export const ClampedList = Object.assign(ClampedListRoot, {
  Item: ClampedListItem,
}) as (<T>(props: ClampedListProps<T>) => ReactElement) & {
  Item: ForwardRefExoticComponent<
    ClampedListItemProps & RefAttributes<HTMLSpanElement>
  >;
};
