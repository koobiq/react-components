'use client';

import {
  Children,
  Fragment,
  cloneElement,
  forwardRef,
  isValidElement,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

import { deprecate } from '@koobiq/logger';
import {
  clsx,
  mergeProps,
  useBoolean,
  useDOMRef,
  useLocale,
} from '@koobiq/react-core';
import {
  Overlay,
  useModalOverlay,
  useOverlayTrigger,
  useOverlayTriggerState,
} from '@koobiq/react-primitives';
import { Transition } from 'react-transition-group';

import { Backdrop, type BackdropProps } from '../Backdrop';
import {
  Dialog,
  DialogBody,
  DialogFooter,
  DialogHeader,
  type DialogBodyProps,
  type DialogBodyRef,
  type DialogFooterProps,
  type DialogFooterRef,
  type DialogHeaderProps,
  type DialogHeaderRef,
  type DialogProps,
} from '../Dialog';
import { Resizable } from '../Resizable';

import s from './SidePanel.module.css';
import type { SidePanelProps, SidePanelRef } from './types';
import { useSidePanelResize } from './useSidePanelResize';

const SidePanelHeader = forwardRef<DialogHeaderRef, DialogHeaderProps>(
  ({ className, ...other }, ref) => (
    <DialogHeader {...other} ref={ref} className={clsx(s.header, className)} />
  )
);

SidePanelHeader.displayName = 'SidePanelHeader';

const SidePanelBody = forwardRef<DialogBodyRef, DialogBodyProps>(
  ({ className, ...other }, ref) => (
    <DialogBody {...other} ref={ref} className={clsx(s.body, className)} />
  )
);

SidePanelBody.displayName = 'SidePanelBody';

const SidePanelFooter = forwardRef<DialogFooterRef, DialogFooterProps>(
  ({ className, ...other }, ref) => (
    <DialogFooter {...other} ref={ref} className={clsx(s.footer, className)} />
  )
);

SidePanelFooter.displayName = 'SidePanelFooter';

const isCompoundSection = (node: ReactNode) =>
  isValidElement(node) &&
  (node.type === SidePanelHeader ||
    node.type === SidePanelBody ||
    node.type === SidePanelFooter);

const flattenChildren = (nodes: ReactNode, prefix = ''): ReactNode[] => {
  const result: ReactNode[] = [];

  Children.toArray(nodes).forEach((child, index) => {
    if (isValidElement(child) && child.type === Fragment) {
      result.push(
        ...flattenChildren(
          (child.props as { children?: ReactNode }).children,
          `${prefix}${child.key ?? index}-`
        )
      );

      return;
    }

    if (prefix && isValidElement(child)) {
      result.push(
        cloneElement(child, { key: `${prefix}${child.key ?? index}` })
      );

      return;
    }

    result.push(child);
  });

  return result;
};

const wrapCustomChildren = (children: ReactNode): ReactNode => {
  const items = flattenChildren(children);
  const hasSection = items.some(isCompoundSection);
  const hasCustom = items.some((item) => !isCompoundSection(item));

  if (!hasSection || !hasCustom) return children;

  const result: ReactNode[] = [];
  let custom: ReactNode[] = [];
  let key = 0;

  const flushCustom = () => {
    if (custom.length === 0) return;

    result.push(
      <div className={s.customContent} key={`sidepanel-custom-${key}`}>
        {custom}
      </div>
    );

    key += 1;
    custom = [];
  };

  items.forEach((item) => {
    if (isCompoundSection(item)) {
      flushCustom();
      result.push(item);
    } else {
      custom.push(item);
    }
  });

  flushCustom();

  return result;
};

const SidePanelComponent = forwardRef<SidePanelRef, SidePanelProps>(
  (props, ref) => {
    const {
      size = 'medium',
      position = 'left',
      placement = 'start',
      hideCloseButton,
      control,
      children,
      slotProps,
      defaultOpen,
      onOpenChange,
      hideBackdrop,
      open,
      isOpen: isOpenProp,
      portalContainer,
      disableFocusManagement,
      disableExitOnClickOutside,
      disableExitOnEscapeKeyDown,
      shouldCloseOnInteractOutside,
      isResizable = false,
      width,
      defaultWidth,
      minWidth = 400,
      maxWidth = 960,
      onResize,
      onResizeStart,
      onResizeEnd,
      onResetResize,
      ...other
    } = props;

    const hasPlacementProp = 'placement' in props;

    const edge = hasPlacementProp
      ? placement
      : position === 'right'
        ? 'end'
        : 'start';

    const resolvedDataPlacement = hasPlacementProp
      ? placement
      : position === 'right'
        ? 'end'
        : 'start';

    const containerLayoutClass = hasPlacementProp ? s[placement] : s[position];

    const { direction } = useLocale();
    const isRtl = direction === 'rtl';

    const [viewportWidth, setViewportWidth] = useState(() =>
      typeof window === 'undefined' ? undefined : window.innerWidth
    );

    useEffect(() => {
      const update = () => setViewportWidth(window.innerWidth);

      update();
      window.addEventListener('resize', update);

      return () => window.removeEventListener('resize', update);
    }, []);

    const { managed, resizableProps, handleProps } = useSidePanelResize({
      isResizable,
      size,
      edge,
      isRtl,
      width,
      defaultWidth,
      minWidth,
      maxWidth,
      viewportWidth,
      onResize,
      onResizeStart,
      onResizeEnd,
      onResetResize,
    });

    const resizerProps = mergeProps(
      handleProps,
      { className: s.handle },
      slotProps?.resizer
    );

    const isOpen = isOpenProp ?? open;

    if (process.env.NODE_ENV !== 'production' && 'open' in props) {
      deprecate(
        'SidePanel: the "open" prop is deprecated. Use "isOpen" prop to replace it.'
      );
    }

    if (process.env.NODE_ENV !== 'production' && 'position' in props) {
      deprecate(
        'SidePanel: the "position" prop is deprecated. Use "placement" prop to replace it.'
      );
    }

    const state = useOverlayTriggerState({
      isOpen,
      onOpenChange,
      defaultOpen,
      ...other,
    });

    const { isOpen: isOpenState, close } = state;

    const [isOpened, { on, off }] = useBoolean(isOpenState);

    const modalRef = useDOMRef(null);
    const containerRef = useDOMRef(ref);

    const { triggerProps, overlayProps } = useOverlayTrigger(
      { type: 'dialog' },
      { ...state, isOpen: isOpenState }
    );

    const { modalProps: modalPropsAria, underlayProps } = useModalOverlay(
      {
        ...props,
        shouldCloseOnInteractOutside,
        isDismissable: !disableExitOnClickOutside,
        isKeyboardDismissDisabled: disableExitOnEscapeKeyDown,
      },
      { ...state, isOpen: isOpened },
      modalRef
    );

    const containerProps = mergeProps(
      {
        ref: containerRef,
        'data-size': size,
        'data-placement': resolvedDataPlacement,
        className: clsx(s.base, s[size], containerLayoutClass),
      },
      other
    );

    const backdropProps = mergeProps<
      [BackdropProps, BackdropProps, BackdropProps | undefined]
    >(
      { isOpen: isOpenState && !hideBackdrop },
      underlayProps,
      slotProps?.backdrop
    );

    const resolvedChildren =
      typeof children === 'function' ? children({ close }) : children;

    const dialogProps: DialogProps = mergeProps(
      {
        onClose: close,
        role: 'dialog',
        hideCloseButton,
        className: s.card,
        children: wrapCustomChildren(resolvedChildren),
      },
      overlayProps,
      slotProps?.dialog
    );

    const panelProps = mergeProps(
      modalPropsAria,
      {
        ref: modalRef,
        className: s.panel,
      },
      slotProps?.panel
    );

    const panelStyle = slotProps?.panel?.style;

    const resizablePanelStyle =
      isResizable && !managed
        ? {
            ...panelStyle,
            width: undefined,
            minWidth: undefined,
            maxWidth: undefined,
          }
        : panelStyle;

    return (
      <>
        {control?.(triggerProps)}
        <Transition
          onEnter={on}
          timeout={300}
          onExited={off}
          in={isOpenState}
          nodeRef={containerRef}
          unmountOnExit
          appear
        >
          {(transition) => (
            <Overlay
              portalContainer={portalContainer}
              disableFocusManagement={disableFocusManagement}
            >
              <div {...containerProps} data-transition={transition}>
                <Backdrop {...backdropProps} />
                <Resizable
                  {...panelProps}
                  {...resizableProps}
                  style={resizablePanelStyle}
                  data-managed-width={isResizable && managed ? true : undefined}
                >
                  <Dialog {...dialogProps} />
                  {isResizable && (
                    <Resizable.Handle disableKeyboardResize {...resizerProps} />
                  )}
                </Resizable>
              </div>
            </Overlay>
          )}
        </Transition>
      </>
    );
  }
);

SidePanelComponent.displayName = 'SidePanel';

/**
 * SidePanel is a panel that slides out from the edges of the screen. It's often
 * used for navigation, menus, or to display details about the page a user is on.
 */
export const SidePanel = Object.assign(SidePanelComponent, {
  Header: SidePanelHeader,
  Body: SidePanelBody,
  Footer: SidePanelFooter,
});
