'use client';

import { useRef, useState } from 'react';

import {
  clsx,
  useIsomorphicEffect,
  useResizeObserver,
} from '@koobiq/react-core';
import type { FocusableElement } from '@koobiq/react-core';
import { IconXmarkS16 } from '@koobiq/react-icons';

import { Button } from '../Button';
import { Tooltip } from '../Tooltip';

import s from './FilterBar.module.css';
import { useFilterBarContext } from './FilterBarContext';
import type {
  FilterBarPipeControlProps,
  FilterBarPipeControlRenderProps,
} from './types';
import { useFilterBarStrings } from './useFilterBarStrings';

const isOverflowing = (element: HTMLElement | null): boolean =>
  Boolean(element && element.scrollWidth > element.clientWidth);

/**
 * Shared FilterBar pipe shell: ellipsized name/value tracks, clipping tooltip,
 * filled/outline state and the adjoining clear/remove action.
 */
export const PipeControl = (props: FilterBarPipeControlProps) => {
  const {
    label,
    valueLabel,
    valueText,
    isEmpty = false,
    isOpen = false,
    isDisabled: isDisabledProp = false,
    action,
    onAction,
    control,
    className,
    'data-testid': testId,
    ...other
  } = props;

  const context = useFilterBarContext();
  const fallbackStrings = useFilterBarStrings();
  const strings = context?.strings ?? fallbackStrings;

  // Parent context wins: a custom control that omits `isDisabled` still
  // follows the disabled root filter.
  const isDisabled = Boolean(isDisabledProp || context?.isDisabled);

  const hasValue =
    valueLabel !== undefined && valueLabel !== null && valueLabel !== '';

  const tooltipText =
    valueText ?? (typeof valueLabel === 'string' ? valueLabel : undefined);

  const [triggerRootRef, triggerRect] = useResizeObserver<HTMLElement>();
  const nameRef = useRef<HTMLSpanElement>(null);
  const valueRef = useRef<HTMLSpanElement>(null);
  const [isClipped, setIsClipped] = useState(false);

  useIsomorphicEffect(() => {
    const nextClipped =
      isOverflowing(nameRef.current) ||
      isOverflowing(valueRef.current) ||
      (!nameRef.current && isOverflowing(triggerRootRef.current));

    setIsClipped(nextClipped);
  }, [label, valueLabel, isEmpty, triggerRect.width, triggerRect.height]);

  const content = (
    <>
      <span ref={nameRef} className={s.name}>
        {label}
      </span>
      {hasValue && (
        <span ref={valueRef} className={clsx(s.value, isEmpty && s.valueEmpty)}>
          {valueLabel}
        </span>
      )}
    </>
  );

  const buildTriggerProps = (
    extra?: Partial<FilterBarPipeControlRenderProps>
  ): FilterBarPipeControlRenderProps => ({
    children: content,
    isDisabled,
    'aria-expanded': isOpen || undefined,
    ...extra,
    // Composed last so the interaction ref and the tooltip ref both receive
    // the trigger node.
    ref: (node) => {
      triggerRootRef.current = node;
      extra?.ref?.(node);
    },
  });

  const tooltipContent = (
    <>
      <div className={s.tooltipName}>{label}</div>
      {tooltipText && <div className={s.tooltipValue}>{tooltipText}</div>}
    </>
  );

  const setReadonlyTooltipRef = (
    node: HTMLSpanElement | null,
    ref: ((node: FocusableElement | null) => void) | null
  ) => {
    triggerRootRef.current = node;
    ref?.(node);
  };

  const trigger =
    isClipped && !isDisabled ? (
      <Tooltip
        control={({ ref, ...tooltipProps }) =>
          control ? (
            control(buildTriggerProps({ ...tooltipProps, ref }))
          ) : (
            <span
              {...tooltipProps}
              ref={(node) => setReadonlyTooltipRef(node, ref)}
              className={s.readonlyLabel}
            >
              {content}
            </span>
          )
        }
      >
        {tooltipContent}
      </Tooltip>
    ) : control ? (
      control(buildTriggerProps())
    ) : (
      <span className={s.readonlyLabel} ref={triggerRootRef}>
        {content}
      </span>
    );

  const actionLabel =
    action === 'clear'
      ? strings.format('pipe', 'clearButtonTooltip')
      : strings.format('pipe', 'removeButtonTooltip');

  return (
    <div
      {...other}
      data-testid={testId}
      data-slot="filter-bar-pipe"
      data-empty={isEmpty || undefined}
      data-open={isOpen || undefined}
      data-disabled={isDisabled || undefined}
      data-cleanable={action === 'clear' || undefined}
      data-removable={action === 'remove' || undefined}
      className={clsx(s.pipe, action && s.hasAction, className)}
    >
      {trigger}
      {action && (
        <div className={s.actionWrapper}>
          <Tooltip
            isDisabled={isDisabled}
            control={(tooltipProps) => (
              <Button
                {...tooltipProps}
                className={s.action}
                variant={
                  isEmpty ? 'fade-contrast-outline' : 'fade-contrast-filled'
                }
                onlyIcon
                startIcon={<IconXmarkS16 />}
                isDisabled={isDisabled}
                aria-label={actionLabel}
                onPress={onAction}
              />
            )}
          >
            {actionLabel}
          </Tooltip>
          <span className={s.divider} aria-hidden="true" />
        </div>
      )}
    </div>
  );
};

PipeControl.displayName = 'PipeControl';
