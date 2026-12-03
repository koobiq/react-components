import type { DataAttributeProps, Key } from '@koobiq/react-core';
import type { MenuProps as AriaMenuProps } from '@koobiq/react-primitives';

export type DropdownMenuContentProps<T extends object = object> = Omit<
  AriaMenuProps<T>,
  'slot' | 'onAction'
> &
  DataAttributeProps & {
    /** Handler that is called when a menu item is selected. */
    onAction?: (key: Key) => void;
  };
