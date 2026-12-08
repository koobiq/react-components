import type {
  ComponentPropsWithRef,
  ComponentRef,
  ReactElement,
  ReactNode,
} from 'react';

import type { DataAttributeProps } from '@koobiq/react-core';
import type { ButtonOptions } from '@koobiq/react-primitives';

import type { BackdropProps } from '../Backdrop';
import type {
  DialogBodyProps,
  DialogFooterProps,
  DialogHeaderProps,
  DialogProps,
} from '../Dialog';

export type SidePanelHeaderProps = DialogHeaderProps;
export type SidePanelBodyProps = DialogBodyProps;
export type SidePanelFooterProps = DialogFooterProps;

export const sidePanelPropSize = ['small', 'medium', 'large'] as const;

export type SidePanelPropSize = (typeof sidePanelPropSize)[number];

export const sidePanelPropPosition = ['left', 'right'] as const;

export type SidePanelPropPosition = (typeof sidePanelPropPosition)[number];

export const sidePanelPropPlacement = ['start', 'end'] as const;

export type SidePanelPropPlacement = (typeof sidePanelPropPlacement)[number];

export type SidePanelPropContent =
  ReactNode | ((props: { close(): void }) => ReactElement);

export type SidePanelPropControl = (props: ButtonOptions) => ReactElement;

type SidePanelDeprecatedProps = {
  /**
   * If `true`, the component is shown.
   * @deprecated
   * The "open" prop is deprecated. Use "isOpen" prop to replace it.
   */
  open?: boolean;
  /**
   * Side from which the side panel will appear.
   * @default 'left'
   * @deprecated
   * The "position" prop is deprecated. Use "placement" prop to replace it.
   */
  position?: SidePanelPropPosition;
};

export type SidePanelProps = {
  /**
   * Component width size.
   * @default 'medium'
   */
  size?: SidePanelPropSize;
  /**
   * Side from which the side panel will appear.
   * @default 'start'
   */
  placement?: SidePanelPropPlacement;
  /** If `true`, the component is shown. */
  isOpen?: boolean;
  /** The default open state. Use when the component is not controlled. */
  defaultOpen?: boolean;
  /** The content of the component. */
  children?: SidePanelPropContent;
  /** The render function of the control for displaying the modal window. */
  control?: SidePanelPropControl;
  /**
   * If `true`, the close button isn't shown.
   */
  hideCloseButton?: boolean;
  /** Handler that is called when the modal's open state changes. */
  onOpenChange?: (open: boolean) => void;
  /**
   * The container element in which the component portal will be placed.
   * @default document.body
   */
  portalContainer?: Element;
  /**
   * If `true`, the modal window won't close when clicked outside of it.
   */
  disableExitOnClickOutside?: boolean;
  /**
   * If `true`, the modal window won't close when the ESC key is pressed.
   */
  disableExitOnEscapeKeyDown?: boolean;
  /**
   * If `true`, the underlay (backdrop) under the modal window isn't shown.
   */
  hideBackdrop?: boolean;
  /** Additional CSS-classes. */
  className?: string;
  /** Unique identifier for testing purposes. */
  'data-testid'?: string | number;
  /**
   * If `true`, the focus trap in modal window is disabled.
   */
  disableFocusManagement?: boolean;
  /**
   * When user interacts with the argument element outside of the overlay ref,
   * return true if onClose should be called. This gives you a chance to filter
   * out interaction with elements that should not dismiss the overlay.
   * By default, onClose will always be called on interaction outside the overlay ref.
   */
  shouldCloseOnInteractOutside?: (element: Element) => boolean;
  /** The width of the panel. */
  width?: number;
  /** The minimum width of the panel. */
  minWidth?: number;
  /** The maximum width of the panel. */
  maxWidth?: number;
  /** The default width of the panel. */
  defaultWidth?: number;
  /**
   * If `true`, the panel can be resized by the user.
   * @default false
   */
  isResizable?: boolean;
  /** Handler that is called whenever the panel width changes. */
  onResize?: (width: number) => void;
  /** Handler that is called when the user starts resizing the panel. */
  onResizeStart?: (width: number) => void;
  /** Handler that is called when the user finishes resizing the panel. */
  onResizeEnd?: (width: number) => void;
  /**
   * Handler that is called when the panel width is reset (double-click on the resizer).
   * Receives the initial width and can return a new width.
   * If nothing is returned, the panel resets to the initial width.
   */
  onResetResize?: (initialWidth: number) => number | null | undefined;
  /** The props used for each slot inside. */
  slotProps?: {
    dialog?: DialogProps;
    backdrop?: BackdropProps;
    panel?: ComponentPropsWithRef<'div'> & DataAttributeProps;
    resizer?: ComponentPropsWithRef<'div'> & DataAttributeProps;
  };
} & SidePanelDeprecatedProps;

export type SidePanelRef = ComponentRef<'div'>;
