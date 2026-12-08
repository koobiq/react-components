'use client';

import { forwardRef, useContext } from 'react';

import { clsx, useIsomorphicEffect, useObjectRef } from '@koobiq/react-core';

import { ClampedListContext } from '../../ClampedListContext';

import s from './ClampedListItem.module.css';
import type { ClampedListItemProps } from './types';

export const ClampedListItem = forwardRef<
  HTMLSpanElement,
  ClampedListItemProps
>(({ id, children, className, ...other }, ref) => {
  const context = useContext(ClampedListContext);
  const objectRef = useObjectRef(ref);
  const registerItem = context?.registerItem;

  const visibilityIndex =
    context?.overflowUsesPositionalVisibility && objectRef.current
      ? (context.itemMountIndexRef.current.get(objectRef.current) ?? id)
      : id;

  const isVisible = context?.visibleMap[visibilityIndex] !== false;

  useIsomorphicEffect(() => {
    const element = objectRef.current;

    if (!registerItem || !element) return;

    registerItem(id, element);

    return () => registerItem(id, null);
  }, [id, registerItem, objectRef]);

  return (
    <span
      {...other}
      ref={objectRef}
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
