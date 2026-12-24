'use client';

import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';

import { mergeProps } from '@koobiq/react-core';

import { Button } from '../../Button';
import { Popover } from '../../Popover';
import { Textarea } from '../../Textarea';
import s from '../FilterBar.module.css';
import { useFilterBarContext } from '../FilterBarContext';
import { PipeControl } from '../PipeControl';
import type { FilterBarPipeRendererProps } from '../types';
import { useFilterBarStrings } from '../useFilterBarStrings';
import { usePipeEditor } from '../usePipeEditor';

const isMacPlatform = (): boolean =>
  typeof navigator !== 'undefined' &&
  /(Macintosh|MacIntel|MacPPC|Mac68K|Mac)/i.test(
    navigator.platform || navigator.userAgent
  );

const toText = (value: unknown): string =>
  typeof value === 'string' ? value : value == null ? '' : String(value);

/** Text pipe with a popover textarea capped at five rows and a Ctrl/Cmd+Enter Apply action. */
export const TextPipe = (props: FilterBarPipeRendererProps) => {
  const { pipe, label, onChange, onClear, onRemove } = props;

  const { triggerRef, isOpen, isDisabled, onOpenChange, close } =
    usePipeEditor(props);

  const context = useFilterBarContext();
  const fallbackStrings = useFilterBarStrings();
  const strings = context?.strings ?? fallbackStrings;

  const value = toText(pipe.value);
  const isValueEmpty = pipe.value === null || pipe.value === undefined;

  const [draft, setDraft] = useState(() => value);
  const [seededPipe, setSeededPipe] = useState(pipe);
  const isComposingRef = useRef(false);

  if (seededPipe !== pipe) {
    setSeededPipe(pipe);
    setDraft(value);
  }

  const isDraftEmpty = draft === '';

  const action =
    pipe.removable || (pipe.cleanable && !isValueEmpty)
      ? pipe.cleanable
        ? 'clear'
        : 'remove'
      : undefined;

  const handleClear = () => {
    setDraft('');
    onClear(null);
  };

  const apply = () => {
    if (isDraftEmpty || isDisabled || isComposingRef.current) return;

    onChange(draft);
    close();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing || isComposingRef.current) return;
    if (event.key !== 'Enter' || (!event.ctrlKey && !event.metaKey)) return;

    if (isDraftEmpty || isDisabled) return;

    event.preventDefault();
    event.stopPropagation();
    apply();
  };

  const applyLabel = strings.format('pipe', 'applyButton');

  return (
    <Popover
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      placement="bottom start"
      offset={4}
      size={320}
      hideCloseButton
      hideArrow
      isNonModal
      slotProps={{ backdrop: { hidden: true } }}
      data-slot="filter-bar-text-popover"
      className={s.textPopover}
      control={(popoverProps) => (
        <PipeControl
          label={label}
          valueLabel={isValueEmpty ? undefined : value}
          isEmpty={isValueEmpty}
          isOpen={isOpen}
          isDisabled={isDisabled}
          action={action}
          onAction={action === 'clear' ? handleClear : onRemove}
          control={(controlProps) => (
            <Button
              {...mergeProps(popoverProps, controlProps)}
              ref={(node) => {
                triggerRef.current = node;

                if (typeof popoverProps.ref === 'function')
                  popoverProps.ref(node);
                else if (popoverProps.ref) popoverProps.ref.current = node;

                controlProps.ref?.(node);
              }}
              variant={
                isValueEmpty ? 'fade-contrast-outline' : 'fade-contrast-filled'
              }
              aria-haspopup="dialog"
            />
          )}
        />
      )}
    >
      <Popover.Body className={s.textBody}>
        <Textarea
          autoFocus
          fullWidth
          rows={1}
          expand="auto-size"
          aria-label={label}
          value={draft}
          isDisabled={isDisabled}
          onChange={setDraft}
          slotProps={{
            textarea: {
              className: s.textarea,
              onKeyDown: handleKeyDown,
              onCompositionStart: () => {
                isComposingRef.current = true;
              },
              onCompositionEnd: () => {
                isComposingRef.current = false;
              },
            },
          }}
        />
      </Popover.Body>
      <Popover.Footer className={s.textFooter}>
        <Button
          type="button"
          fullWidth
          variant="theme-transparent"
          className={s.applyButton}
          isDisabled={isDraftEmpty || isDisabled}
          onPress={apply}
        >
          <span>{applyLabel}</span>
          <span className={s.hotkey}>
            {isMacPlatform() ? '⌘ Enter' : 'Ctrl + Enter'}
          </span>
        </Button>
      </Popover.Footer>
    </Popover>
  );
};

TextPipe.displayName = 'TextPipe';
