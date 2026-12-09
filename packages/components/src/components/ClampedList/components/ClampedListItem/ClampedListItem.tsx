'use client';

import { forwardRef, useContext, useMemo, useRef } from 'react';

import { clsx, mergeRefs, useIsomorphicEffect } from '@koobiq/react-core';

import { ClampedListContext } from '../../ClampedListContext';

import s from './ClampedListItem.module.css';
import type { ClampedListItemProps } from './types';

export const ClampedListItem = forwardRef<
  HTMLSpanElement,
  ClampedListItemProps
>(({ id, children, className, ...other }, ref) => {
  const context = useContext(ClampedListContext);
  // Registration must not depend on the forwarded ref: an inline callback ref
  // changes on every render, and re-registering re-renders the root.
  const elementRef = useRef<HTMLSpanElement>(null);
  const mergedRef = useMemo(() => mergeRefs(elementRef, ref), [ref]);
  const registerItem = context?.registerItem;

  const position = elementRef.current
    ? context?.itemPositions?.get(elementRef.current)
    : undefined;

  const visibilityIndex = position ?? id;

  const isVisible = context?.visibleMap[visibilityIndex] !== false;

  useIsomorphicEffect(() => {
    const element = elementRef.current;

    if (!registerItem || !element) return;

    return registerItem(element, id);
  }, [id, registerItem]);

  return (
    <span
      {...other}
      ref={mergedRef}
      className={clsx(s.base, className)}
      data-slot="item"
      hidden={!isVisible || undefined}
      aria-hidden={!isVisible || undefined}
    >
      {children}
    </span>
  );
});

ClampedListItem.displayName = 'ClampedList.Item';
