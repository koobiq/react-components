import type {
  ComponentPropsWithRef,
  CSSProperties,
  ReactElement,
  ReactNode,
  Ref,
  RefObject,
} from 'react';

import type { DataAttributeProps } from '@koobiq/react-core';
import type {
  OverlayTriggerState,
  ButtonOptions,
} from '@koobiq/react-primitives';
import type { TransitionProps } from 'react-transition-group/Transition';

import type {
  DialogBodyProps,
  DialogFooterProps,
  DialogHeaderProps,
  DialogProps,
} from '../Dialog';

export type PopoverHeaderProps = DialogHeaderProps;
export type PopoverBodyProps = DialogBodyProps;
export type PopoverFooterProps = DialogFooterProps;

export type PopoverPropContent =
  ReactNode | ((props: { close(): void }) => ReactElement);

export type PopoverPropControl = (
  props: ButtonOptions & { ref?: Ref<HTMLButtonElement> }
) => ReactElement;

export const popoverPropPlacement = [
  'bottom',
  'bottom start',
  'bottom end',
  'top',
  'top start',
  'top end',
  'start',
  'start top',
  'start bottom',
  'end',
  'end top',
  'end bottom',
] as const;

export type PopoverPropPlacement = (typeof popoverPropPlacement)[number];

export const popoverPropSize = ['small', 'medium', 'large'] as const;

export type PopoverPropSize =
  (typeof popoverPropSize)[number] | CSSProperties['inlineSize'];

export const popoverPropType = [
  'dialog',
  'menu',
  'listbox',
  'tree',
  'grid',
] as const;

export type PopoverPropType = (typeof popoverPropType)[number];

type PopoverDeprecatedProps = {
  /**
   * If `true`, the component is shown.
   * @deprecated
   * The "open" prop is deprecated. Use "isOpen" prop to replace it.
   */
  open?: boolean;
};

export type PopoverProps = {
  /** If `true`, the component is shown. */
  isOpen?: boolean;
  /** The default open state. Use when the component is not controlled. */
  defaultOpen?: boolean;
  /** The content of the component. */
  children?: PopoverPropContent;
  /** The render function of the control for displaying the popover. */
  control?: PopoverPropControl;
  /**
   * Component width size.
   * @default 'medium'
   */
  size?: PopoverPropSize;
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
   * If `true`, the modal window won't close when the ESC key is pressed.
   */
  disableExitOnEscapeKeyDown?: boolean;
  /** Additional CSS-classes. */
  className?: string;
  /** Inline styles. */
  style?: CSSProperties;
  /** Unique identifier for testing purposes. */
  'data-testid'?: string | number;
  /**
   * If `true`, the focus trap in modal window is disabled.
   */
  disableFocusManagement?: boolean;
  /**
   * The placement of the element with respect to its anchor element.
   * @default 'top'
   */
  placement?: PopoverPropPlacement;
  /**
   * Whether the popover should flip to the opposite side when it reaches the
   * viewport boundary.
   * @default true
   */
  shouldFlip?: boolean;
  /** The ref for the element which the popover positions itself with respect to. */
  anchorRef?: RefObject<HTMLElement | null>;
  /**
   * Overrides the element the popover is positioned against.
   * Return a viewport-coordinate rectangle, or a zero-size rectangle for a point
   * such as the mouse cursor. When it returns `null` or `undefined`, positioning
   * falls back to the `anchorRef` or `control` element.
   *
   * The rectangle is re-read on open, on placement/offset changes and on
   * window/overlay resize; it is not tracked continuously while the popover
   * stays open.
   */
  getTargetRect?: () => DOMRectReadOnly | null | undefined;
  /**
   * If `true`, the arrow isn't shown.
   */
  hideArrow?: boolean;
  /**
   * Whether the popover is non-modal, i.e. elements outside the popover may be
   * interacted with by assistive technologies.
   *
   * Most popovers should not use this option as it may negatively impact the screen
   * reader experience. Only use with components such as combobox, which are designed
   * to handle this situation carefully.
   */
  isNonModal?: boolean;
  /**
   * The minimum distance the arrow's edge should be from the edge of the overlay element.
   * @default 20
   */
  arrowBoundaryOffset?: number;
  /**
   * The placement padding that should be applied between the element and its
   * surrounding container.
   * @default 12
   */
  containerPadding?: number;
  /**
   * The additional offset applied along the main axis between the element and its
   * anchor element.
   * @default 0
   */
  offset?: number;
  /**
   * The additional offset applied along the cross axis between the element and its
   * anchor element.
   * @default 0
   */
  crossOffset?: number;
  /**
   * When user interacts with the argument element outside of the popover ref,
   * return true if onClose should be called. This gives you a chance to filter
   * out interaction with elements that should not dismiss the popover.
   * By default, onClose will always be called on interaction outside the popover ref.
   */
  shouldCloseOnInteractOutside?: (element: Element) => boolean;
  type?: PopoverPropType;
  /**
   * The maxBlockSize specified for the overlay element.
   * @default 480
   */
  maxBlockSize?: number;
  /** The props used for each slot inside. */
  slotProps?: {
    dialog?: DialogProps;
    arrow?: ComponentPropsWithRef<'div'>;
    backdrop?: ComponentPropsWithRef<'div'>;
    container?: ComponentPropsWithRef<'div'>;
    transition?: Partial<TransitionProps<HTMLElement>>;
  };
} & PopoverDeprecatedProps &
  DataAttributeProps;

export type PopoverInnerProps = {
  state: OverlayTriggerState;
  popoverRef?: Ref<HTMLDivElement>;
  /**
   * Same as in `PopoverProps`, but as wide as `usePopover` itself: React Aria
   * hands its overlays an `Element` ref.
   */
  anchorRef?: RefObject<Element | null>;
  /**
   * What opened the popover. React Aria reads it to tell a submenu from any
   * other overlay and treats it differently on outside clicks and scroll.
   */
  trigger?: string;
} & Omit<PopoverProps, 'ref' | 'anchorRef'>;
