'use client';

import type { Ref } from 'react';
import { forwardRef, useContext, useRef } from 'react';

import { deprecate } from '@koobiq/logger';
import { useDOMRef, Pressable, mergeProps, clsx } from '@koobiq/react-core';
import type { Key } from '@koobiq/react-core';
import { useMenuTriggerState, useMenuTrigger } from '@koobiq/react-primitives';

import { Divider, Item, Section, Header } from '../Collections';
import { DropdownFooter } from '../DropdownFooter';
import { ListItemText } from '../List';
import { ListItemAddon } from '../List/components';
import type { PopoverInnerProps } from '../Popover';
import { PopoverInner } from '../Popover/PopoverInner';

import { MenuList } from './components';
import type { MenuProps, MenuComponent, MenuRef } from './index';
import s from './Menu.module.css';
import { MenuPopoverContext } from './MenuPopoverContext';

function MenuRender<T>(props: Omit<MenuProps<T>, 'ref'>, ref: Ref<MenuRef>) {
  const defaults = useContext(MenuPopoverContext);

  const {
    placement = defaults?.placement ?? 'bottom start',
    'data-testid': testId,
    control,
    style,
    open,
    isOpen: isOpenProp,
    anchorRef,
    className,
    slotProps,
    dropdownFooter,
    ...other
  } = props;

  const isOpen = isOpenProp ?? open;

  if (process.env.NODE_ENV !== 'production' && 'open' in props) {
    deprecate(
      'Menu: the "open" prop is deprecated. Use "isOpen" prop to replace it.'
    );
  }

  const state = useMenuTriggerState({ ...props, isOpen });

  const domRef = useDOMRef<HTMLDivElement>(ref);

  const controlRef = useRef<HTMLButtonElement | null>(null);

  const { menuTriggerProps, menuProps } = useMenuTrigger<T>(
    {},
    state,
    controlRef
  );

  const popoverProps: PopoverInnerProps = mergeProps(
    {
      style,
      state,
      offset: defaults?.offset ?? 4,
      size: 'auto',
      hideArrow: true,
      popoverRef: domRef,
      'data-slot': 'menu',
      'data-testid': testId,
      anchorRef: anchorRef || controlRef,
      className: clsx(s.base, className),
      slotProps: {
        container: { className: s.container },
      },
    },
    slotProps?.popover
  );

  const { onAction, ...menuOptions } = other;

  // React Aria calls onAction with the item value as well. Callers still get only the key.
  const listProps = mergeProps(
    menuProps,
    menuOptions,
    onAction
      ? { onAction: (key: Key) => (onAction as (key: Key) => void)(key) }
      : undefined,
    slotProps?.list
  );

  const { elementType, ...menuControlProps } = menuTriggerProps;

  return (
    <>
      {control?.({
        as: elementType,
        ref: controlRef,
        ...menuControlProps,
      })}
      <PopoverInner type="menu" placement={placement} {...popoverProps}>
        <MenuList {...listProps} />
        <DropdownFooter {...slotProps?.dropdownFooter}>
          {dropdownFooter}
        </DropdownFooter>
      </PopoverInner>
    </>
  );
}

const MenuComponent = forwardRef(MenuRender) as MenuComponent;

/** A menu displays a list of actions or options that a user can choose. */
export const Menu = Object.assign(MenuComponent, {
  Item,
  Section,
  Header,
  Divider,
  ItemText: ListItemText,
  ItemAddon: ListItemAddon,
  Control: Pressable,
});
