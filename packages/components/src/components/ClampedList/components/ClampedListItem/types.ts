import type { ComponentPropsWithRef, ReactNode } from 'react';

import type { DataAttributeProps } from '@koobiq/react-core';

export type ClampedListItemProps = Omit<ComponentPropsWithRef<'span'>, 'id'> &
  DataAttributeProps & {
    /**
     * Index of the item in `items`, from `0` to `items.length - 1`.
     */
    id: number;
    /** Content of the list item. */
    children?: ReactNode;
  };
