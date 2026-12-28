'use client';

import { useContext, useMemo } from 'react';
import type { ReactNode } from 'react';

import { mergeProps } from '@koobiq/react-core';
import type { Key } from '@koobiq/react-core';
import { IconChevronRightS16 } from '@koobiq/react-icons';
import { TreeItemContent as AriaTreeItemContent } from '@koobiq/react-primitives';

import { AnimatedIcon } from '../../../AnimatedIcon';
import { Checkbox } from '../../../Checkbox';
import { HighlightedChildren } from '../../../Highlight/highlightChildren';
import {
  HighlightQueryContext,
  useHighlightContext,
} from '../../../Highlight/HighlightQueryContext';
import type { HighlightContextValue } from '../../../Highlight/HighlightQueryContext';
import { IconButton } from '../../../IconButton';
import { ListItemContext } from '../../../List/components/ListItemText/ListItemContext';

import type {
  TreeItemContentProps,
  TreeItemContentPropSlotProps,
} from './types';

function TreeItemHighlightScope({
  itemKey,
  children,
}: {
  itemKey: Key;
  children?: ReactNode;
}) {
  const context = useHighlightContext();

  const isAncestorOnly =
    context.matchedKeys != null && !context.matchedKeys.has(itemKey);

  const value = useMemo<HighlightContextValue>(
    () =>
      isAncestorOnly ? { ...context, autoHighlightDisabled: true } : context,
    [context, isAncestorOnly]
  );

  return (
    <HighlightQueryContext.Provider value={value}>
      <HighlightedChildren>{children}</HighlightedChildren>
    </HighlightQueryContext.Provider>
  );
}

export function TreeItemContent(props: TreeItemContentProps) {
  const { children, slotProps, ...other } = props;
  const { ref } = useContext(ListItemContext);

  return (
    <AriaTreeItemContent {...other}>
      {(renderProps) => {
        const {
          id,
          selectionBehavior,
          selectionMode,
          isDisabled,
          isExpanded,
          isHovered,
        } = renderProps;

        const chevronProps = mergeProps<
          (TreeItemContentPropSlotProps['chevron'] | undefined)[]
        >(
          { variant: 'fade-contrast', size: 'l', isCompact: true, isDisabled },
          slotProps?.chevron
        );

        const content =
          typeof children === 'function' ? children(renderProps) : children;

        return (
          <ListItemContext.Provider value={{ ref, isHovered }}>
            <IconButton slot="chevron" data-slot="chevron" {...chevronProps}>
              <AnimatedIcon
                icons={[<IconChevronRightS16 key="chevron" />]}
                directions={[0, 90]}
                activeIndex={+isExpanded}
              />
            </IconButton>
            {selectionBehavior === 'toggle' && selectionMode === 'multiple' && (
              <Checkbox
                data-slot="checkbox"
                slot="selection"
                {...slotProps?.checkbox}
              />
            )}
            <TreeItemHighlightScope itemKey={id}>
              {content}
            </TreeItemHighlightScope>
          </ListItemContext.Provider>
        );
      }}
    </AriaTreeItemContent>
  );
}
