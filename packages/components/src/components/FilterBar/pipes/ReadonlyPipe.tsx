'use client';

import { clsx } from '@koobiq/react-core';

import s from '../FilterBar.module.css';
import { useFilterBarContext } from '../FilterBarContext';
import { PipeControl } from '../PipeControl';
import { isFilterBarBuiltInPipe } from '../types';
import type { FilterBarPipeRendererProps } from '../types';

/** Read-only pipe: plain text with no panel, plus an optional clear/remove action. */
export const ReadonlyPipe = ({
  pipe,
  label,
  onClear,
  onRemove,
}: FilterBarPipeRendererProps) => {
  const context = useFilterBarContext();
  const isDisabled = Boolean(context?.isDisabled || pipe.disabled);

  const value = isFilterBarBuiltInPipe(pipe, 'readonly')
    ? pipe.value
    : pipe.value == null
      ? null
      : String(pipe.value);

  const isEmpty = value === null || value === undefined;

  const action =
    pipe.removable || (pipe.cleanable && !isEmpty)
      ? pipe.cleanable
        ? 'clear'
        : 'remove'
      : undefined;

  return (
    <PipeControl
      className={clsx(s.readonly, pipe.cleanable && s.readonlyCleanable)}
      label={label}
      valueLabel={isEmpty ? undefined : String(value)}
      isEmpty={isEmpty}
      isOpen={false}
      isDisabled={isDisabled}
      action={action}
      onAction={action === 'clear' ? () => onClear(null) : onRemove}
    />
  );
};
