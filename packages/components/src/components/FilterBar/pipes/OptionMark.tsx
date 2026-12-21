'use client';

import { clsx } from '@koobiq/react-core';
import { IconCheckS16, IconMinusS16 } from '@koobiq/react-icons';

import { AnimatedIcon } from '../../AnimatedIcon';
import s from '../FilterBar.module.css';

export type OptionMarkProps = {
  isSelected?: boolean;
  isIndeterminate?: boolean;
  isDisabled?: boolean;
  isHovered?: boolean;
  className?: string;
};

/** Presentational checkbox mark; the option row itself carries aria-selected / aria-checked. */
export const OptionMark = ({
  isSelected = false,
  isIndeterminate = false,
  isDisabled = false,
  isHovered = false,
  className,
}: OptionMarkProps) => (
  <span
    aria-hidden="true"
    data-slot="filter-bar-option-mark"
    data-selected={isSelected || isIndeterminate || undefined}
    data-indeterminate={isIndeterminate || undefined}
    data-disabled={isDisabled || undefined}
    data-hovered={isHovered || undefined}
    className={clsx(s.optionMark, className)}
  >
    <AnimatedIcon
      icons={[
        <IconCheckS16 key="checked" />,
        <IconMinusS16 key="indeterminate" />,
      ]}
      activeIndex={isIndeterminate ? 1 : Number(isSelected) - 1}
    />
  </span>
);
