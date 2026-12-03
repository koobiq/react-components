'use client';

import { forwardRef, useEffect } from 'react';

import {
  useDOMRef,
  mergeProps,
  clsx,
  useBoolean,
  useElementSize,
  useEventListener,
  useLocalizedStringFormatter,
} from '@koobiq/react-core';
import {
  Provider,
  useDialog,
  DEFAULT_SLOT,
  ButtonContext,
} from '@koobiq/react-primitives';

import { utilClasses } from '../../styles/utility';

import {
  DialogBody,
  DialogFooter,
  DialogHeader,
  DialogCloseButton,
  DialogBodyContext,
} from './components';
import s from './Dialog.module.css';
import intlMessages from './intl.json';
import type { DialogProps, DialogRef } from './types';

const DialogComponent = forwardRef<DialogRef, DialogProps>(
  ({ onClose, children, slotProps, hideCloseButton, ...other }, ref) => {
    const t = useLocalizedStringFormatter(intlMessages);
    const [topOverflow, { set: setTopOverflow }] = useBoolean();
    const [bottomOverflow, { set: setBottomOverflow }] = useBoolean();
    const domRef = useDOMRef<DialogRef>(ref);

    const needsAriaLabel =
      other['aria-label'] == null && other['aria-labelledby'] == null;

    const { dialogProps } = useDialog(
      needsAriaLabel ? { ...other, 'aria-label': t.format('title') } : other,
      domRef
    );

    const showCloseButton = !hideCloseButton;

    const rootProps = mergeProps(
      {
        className: clsx(s.base, utilClasses.typography['text-normal']),
        'data-close-button': showCloseButton || undefined,
        'data-top-overflow': topOverflow,
        'data-bottom-overflow': bottomOverflow,
      },
      other,
      dialogProps
    );

    const containerProps = mergeProps({
      className: clsx(s.container, utilClasses.nativeScrollbar),
    });

    const updateOverflow = (element: HTMLElement | null) => {
      if (!element) return;

      setTopOverflow(element.scrollTop > 0);

      setBottomOverflow(
        element.scrollTop + element.clientHeight < element.scrollHeight
      );
    };

    const { ref: bodyRef, height } = useElementSize();

    useEffect(() => {
      updateOverflow(bodyRef.current);
    }, [height]);

    useEventListener({
      element: bodyRef,
      eventName: 'scroll',
      handler: () => {
        updateOverflow(bodyRef.current);
      },
    });

    return (
      <Provider
        values={[
          [DialogBodyContext, { ref: bodyRef }],
          [
            ButtonContext,
            {
              slots: {
                [DEFAULT_SLOT]: {},
                close: {
                  onPress: onClose,
                },
              },
            },
          ],
        ]}
      >
        <section {...rootProps} ref={domRef}>
          {showCloseButton && (
            <DialogCloseButton {...slotProps?.['close-button']} />
          )}
          <div {...containerProps}>{children}</div>
        </section>
      </Provider>
    );
  }
);

DialogComponent.displayName = 'Dialog';

/** Dialog presents important information and actions in a focused modal surface. */
export const Dialog = Object.assign(DialogComponent, {
  Header: DialogHeader,
  Body: DialogBody,
  Footer: DialogFooter,
});
