'use client';

import { Children, cloneElement, isValidElement } from 'react';
import type { ReactElement } from 'react';

import {
  isNotNil,
  isString,
  mergeProps,
  useHideOverflowItems,
  useLocalizedStringFormatter,
} from '@koobiq/react-core';
import { IconEllipsisHorizontal16 } from '@koobiq/react-icons';
import { Button } from '@koobiq/react-primitives';

import { Menu } from '../../../Menu';
import s from '../../Breadcrumbs.module.css';
import intlMessages from '../../intl.json';
import type {
  BreadcrumbsProps,
  BreadcrumbRenderItem,
  BreadcrumbsPropRenderEllipsis,
} from '../../types';
import { BreadcrumbItem, type BreadcrumbItemProps } from '../BreadcrumbItem';

import { clampEllipsisIndex, getSlotIndex } from './utils';

const renderEllipsisDefault: BreadcrumbsPropRenderEllipsis = ({
  ellipsisIcon,
  onAction,
  items,
  'aria-label': label,
}) => {
  if (items.length === 0) return null;

  return (
    <Menu
      onAction={onAction}
      control={(props) => (
        <BreadcrumbItem aria-label={label} {...props} as={Button}>
          {ellipsisIcon}
        </BreadcrumbItem>
      )}
    >
      {items.map((item, index) => {
        const { dropdownContent, ...menuItemProps } = item.props;
        const content = dropdownContent ?? item.children;
        const textValue = [content, item.children].find(isString) ?? `${index}`;

        return (
          <Menu.Item key={item.key} {...menuItemProps} textValue={textValue}>
            <Menu.ItemText showOverflowTooltip>{content}</Menu.ItemText>
          </Menu.Item>
        );
      })}
    </Menu>
  );
};

export const BreadcrumbsCollapse = (props: BreadcrumbsProps) => {
  const {
    renderEllipsis = renderEllipsisDefault,
    ellipsisIndex = 2,
    onAction,
    separator,
    slotProps,
    children,
  } = props;

  const t = useLocalizedStringFormatter(intlMessages);

  const ellipsisIcon = <IconEllipsisHorizontal16 />;

  const elements = Children.toArray(children) as Array<
    ReactElement<BreadcrumbItemProps>
  >;

  const { length } = elements;
  const slotsLength = length + 1;

  const items: BreadcrumbRenderItem[] = elements.map((element, index) => ({
    element,
    index,
    props: element.props,
    key: element.key ?? null,
    href: element.props.href,
    children: element.props.children,
  }));

  const moreIndex = clampEllipsisIndex(ellipsisIndex, length);

  const { parentRef, visibleMap, itemsRefs } = useHideOverflowItems<
    HTMLLIElement,
    HTMLOListElement
  >({
    length: slotsLength,
    pinnedIndex: length,
    moreIndex,
  });

  const listProps = mergeProps(
    { className: s.list, ref: parentRef },
    slotProps?.list
  );

  const separatorProps = mergeProps(
    { 'aria-hidden': 'true', className: s.divider },
    slotProps?.divider
  );

  const renderSeparator = (isLast: boolean) =>
    !isLast && isNotNil(separator) ? (
      <span {...separatorProps}>{separator}</span>
    ) : null;

  const collapsedItems = items.filter(
    ({ index }) => !visibleMap[getSlotIndex(index, moreIndex)]
  );

  return (
    <ol {...listProps}>
      {Array.from({ length: slotsLength }).map((_, slotIndex) => {
        const isEllipsis = slotIndex === moreIndex;
        const isLast = slotIndex === length;
        const separatorNode = renderSeparator(isLast);

        if (isEllipsis) {
          const defaultEllipsis = (
            <BreadcrumbItem as="span">{ellipsisIcon}</BreadcrumbItem>
          );

          const customEllipsis = renderEllipsis?.({
            onAction,
            ellipsisIcon,
            items: collapsedItems,
            ellipsisIndex: slotIndex,
            'aria-label': t.format('show more'),
          });

          return (
            <li
              className={s.ellipsis}
              ref={itemsRefs[slotIndex]}
              key={`ellipsis-${moreIndex}`}
              aria-hidden={!visibleMap[slotIndex] || undefined}
            >
              {customEllipsis ?? defaultEllipsis}
              {separatorNode}
            </li>
          );
        }

        const itemIndex = slotIndex < moreIndex ? slotIndex : slotIndex - 1;
        const child = items[itemIndex]?.element;

        if (!child) return null;
        if (!isValidElement(child)) return child;

        const isLastChild = itemIndex === length - 1;

        return (
          <li
            className={s.item}
            ref={itemsRefs[slotIndex]}
            key={child.key ?? itemIndex}
            aria-hidden={!visibleMap[slotIndex] || undefined}
          >
            {cloneElement(child, {
              isCurrent: child.props.isCurrent ?? isLastChild,
            })}
            {separatorNode}
          </li>
        );
      })}
    </ol>
  );
};
