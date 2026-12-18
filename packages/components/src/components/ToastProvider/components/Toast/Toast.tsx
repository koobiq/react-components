'use client';

import { useCallback, useEffect, useRef } from 'react';

import {
  clsx,
  isNotNil,
  useDOMRef,
  mergeProps,
  useMultiRef,
} from '@koobiq/react-core';
import { IconXmarkS16 } from '@koobiq/react-icons';
import { useToast } from '@koobiq/react-primitives';

import { useReadInteraction } from '../../../../hooks/useReadInteraction';
import { utilClasses } from '../../../../styles/utility';
import { IconButton } from '../../../IconButton';
import { Typography } from '../../../Typography';
import { getToastReadHandler } from '../../toastReadHandlers';

import s from './Toast.module.css';
import { ToastStatusIcon } from './ToastStatusIcon';
import type { ToastProps } from './types';

const { typography } = utilClasses;

export function Toast({
  state,
  style,
  innerRef,
  'data-transition': transition,
  'data-placement': placement,
  ...props
}: ToastProps) {
  const domRef = useDOMRef<HTMLDivElement>(innerRef);

  const {
    titleProps,
    descriptionProps,
    toastProps: toastPropsAria,
    contentProps: contentPropsAria,
    closeButtonProps: closeButtonPropsAria,
  } = useToast(props, state, domRef);

  const {
    status = 'info',
    title,
    caption,
    action,
    ref,
    props: {
      slotProps,
      icon,
      hideIcon,
      hideCloseButton,
      style: componentStyle,
      ...componentProps
    } = {},
  } = props.toast.content;

  const toastRef = useMultiRef([domRef, ref]);
  const onRead = getToastReadHandler(props.toast.content);

  const readToast = useCallback(() => {
    onRead?.();
  }, [onRead]);

  const transitionRef = useRef(transition);
  const mountedRef = useRef(true);

  useEffect(() => {
    transitionRef.current = transition;
  }, [transition]);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  const isReadValid = useCallback(
    () =>
      mountedRef.current &&
      transitionRef.current !== 'exiting' &&
      transitionRef.current !== 'exited',
    []
  );

  const readHandlers = useReadInteraction(onRead ? readToast : undefined, {
    isReadValid,
  });

  const toastProps = mergeProps(toastPropsAria, componentProps, readHandlers, {
    style: { ...componentStyle, ...style },
    ref: toastRef,
    'data-status': status,
    'data-transition': transition,
    'data-placement': placement,
    className: clsx(s.base, s[status], typography['text-normal']),
  });

  const contentProps = mergeProps(
    contentPropsAria,
    { className: s.content },
    slotProps?.content
  );

  const closeButtonProps = mergeProps(
    // Read before state.close detaches the toast from its owner.
    onRead ? { onPress: readToast } : undefined,
    closeButtonPropsAria,
    { variant: 'theme-contrast', className: s.closeIcon },
    slotProps?.closeIcon
  );

  return (
    <div {...toastProps} tabIndex={undefined}>
      <div className={s.wrapper}>
        {!hideCloseButton && (
          <IconButton {...closeButtonProps}>
            <IconXmarkS16 />
          </IconButton>
        )}
        {!hideIcon && (
          <ToastStatusIcon
            icon={icon}
            status={status}
            {...slotProps?.statusIcon}
          />
        )}
        <div {...contentProps}>
          {isNotNil(title) && (
            <Typography as="span" {...titleProps}>
              {title}
            </Typography>
          )}
          {isNotNil(caption) && (
            <Typography
              as="span"
              color="contrast-secondary"
              {...descriptionProps}
            >
              {caption}
            </Typography>
          )}
          {isNotNil(action) && <span className={s.action}>{action}</span>}
        </div>
      </div>
    </div>
  );
}
