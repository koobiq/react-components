'use client';

import { type ForwardedRef, useContext, useRef } from 'react';

import {
  clsx,
  useHover,
  usePress,
  mergeProps,
  useMultiRef,
  filterDOMProps,
} from '@koobiq/react-core';
import type {
  Key,
  Node,
  ExtendableComponentPropsWithRef,
} from '@koobiq/react-core';
import {
  ItemNode,
  useOption,
  createLeafComponent,
} from '@koobiq/react-primitives';

import { utilClasses } from '../../../../styles/utility';
import { Checkbox } from '../../../Checkbox';
import { highlightChildren } from '../../../Highlight/highlightChildren';
import { useHighlightQuery } from '../../../Highlight/HighlightQueryContext';
import { ListItemContext } from '../../../List/components/ListItemText/ListItemContext';
import { SelectContext } from '../../SelectContext';

import s from './SelectOption.module.css';

const textVariant = utilClasses.typography;
const { listItem } = utilClasses;

export const selectOptionPropAlign = ['start', 'center'] as const;

export type SelectOptionPropAlign = (typeof selectOptionPropAlign)[number];

export type SelectOptionProps<T = object> = ExtendableComponentPropsWithRef<
  {
    className?: string;
    /** The unique id of the item. */
    id?: Key;
    /** The object value that this item represents. When using dynamic collections, this is set automatically. */
    value?: T;
    /** A string representation of the item's contents, used for features like typeahead. */
    textValue?: string;
    /** An accessibility label for this item. */
    'aria-label'?: string;
    /** Whether the item is disabled. */
    isDisabled?: boolean;
    /**
     * Handler that is called when a user performs an action on the item. The exact user event depends on
     * the collection's `selectionBehavior` prop and the interaction modality.
     */
    onAction?: () => void;
    /**
     * Vertical alignment of the item content.
     * @default 'center'
     */
    align?: SelectOptionPropAlign;
  },
  'a'
>;

export const SelectOption = createLeafComponent(ItemNode, function SelectItem<
  T extends object,
>(props: SelectOptionProps, forwardedRef: ForwardedRef<HTMLElement>, item: Node<T>) {
  const { href, className, style, align = 'center' } = props;

  const domRef = useRef<HTMLElement>(null);
  const ref = useMultiRef([forwardedRef, domRef]);
  const state = useContext(SelectContext)!;
  const highlightQuery = useHighlightQuery();

  const { optionProps, isSelected, isDisabled, isFocusVisible } = useOption(
    { key: item.key },
    state,
    domRef
  );

  const { hoverProps, isHovered } = useHover({ isDisabled });

  const { isPressed, pressProps } = usePress({ isDisabled });

  const Tag = href ? 'a' : 'li';

  const DOMProps = filterDOMProps(props as any, { global: true });
  delete DOMProps.id;
  delete DOMProps.onClick;

  return (
    <Tag
      ref={ref}
      style={style}
      data-align={align}
      data-hovered={isHovered || undefined}
      data-pressed={isPressed || undefined}
      data-disabled={isDisabled || undefined}
      data-selected={isSelected || undefined}
      data-focus-visible={isFocusVisible || undefined}
      {...mergeProps(optionProps, hoverProps, pressProps)}
      className={clsx(s.base, listItem, textVariant['text-normal'], className)}
    >
      {state.selectionManager.selectionMode === 'multiple' && (
        <Checkbox
          isDisabled={isDisabled}
          className={s.checkbox}
          isSelected={isSelected}
          isReadOnly
        />
      )}
      <ListItemContext.Provider value={{ ref: domRef, isHovered }}>
        {highlightChildren(item.rendered, highlightQuery)}
      </ListItemContext.Provider>
    </Tag>
  );
});
