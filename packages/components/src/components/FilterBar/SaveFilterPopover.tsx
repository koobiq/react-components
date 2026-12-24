'use client';

import { useRef } from 'react';
import type { RefObject } from 'react';

import { useIsomorphicEffect } from '@koobiq/react-core';

import { Alert } from '../Alert';
import { Button } from '../Button';
import { Input } from '../Input';
import { Popover } from '../Popover';

import s from './FilterBar.module.css';
import { useFilterBarContext } from './FilterBarContext';
import { useFilterBarStrings } from './useFilterBarStrings';
import type { SaveFilterController } from './useSaveFilter';

export type SaveFilterPopoverProps = {
  save: SaveFilterController;
  anchorRef: RefObject<HTMLElement | null>;
};

/** Controlled dialog popover for naming a new filter or renaming the current one. */
export const SaveFilterPopover = ({
  save,
  anchorRef,
}: SaveFilterPopoverProps) => {
  const context = useFilterBarContext();
  const fallbackStrings = useFilterBarStrings();
  const strings = context?.strings ?? fallbackStrings;

  const { draft, isSaving, error } = save;
  const isOpen = draft !== null;

  const inputRef = useRef<HTMLInputElement>(null);
  const saveButtonRef = useRef<HTMLButtonElement>(null);

  const title =
    draft?.mode === 'newName'
      ? strings.format('filters', 'saveChangesHeader')
      : strings.format('filters', 'saveAsNewHeader');

  useIsomorphicEffect(() => {
    if (!isOpen) return;

    inputRef.current?.focus();
  }, [isOpen]);

  // Focus Save when a failure lands, including a synchronous failure reported
  // during submit where `isSaving` never renders as true.
  useIsomorphicEffect(() => {
    if (isOpen && error) {
      saveButtonRef.current?.focus();
    }
  }, [error, isOpen]);

  const isInvalid = Boolean(error?.nameAlreadyExists || save.isNameInvalid);

  return (
    <Popover
      type="dialog"
      placement="bottom start"
      offset={4}
      size="medium"
      hideArrow
      hideCloseButton
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) save.close(false);
      }}
      anchorRef={anchorRef}
      disableExitOnEscapeKeyDown={isSaving}
      shouldCloseOnInteractOutside={() => !isSaving}
      data-slot="filter-bar-save-popover"
      className={s.savePopover}
      slotProps={{
        dialog: { 'aria-label': title },
        transition: {
          onExited: save.onClosed,
        },
      }}
    >
      <Popover.Header className={s.saveHeader}>{title}</Popover.Header>
      <Popover.Body className={s.saveBody}>
        {error && (
          <Alert status="error" isColored isCompact className={s.saveError}>
            {error.text ?? strings.format('filters', 'errorHint')}
          </Alert>
        )}
        <Input
          ref={inputRef}
          fullWidth
          isLabelHidden
          label={title}
          value={draft?.name ?? ''}
          onChange={save.setName}
          isDisabled={isSaving}
          isInvalid={isInvalid}
          slotProps={{
            input: {
              onKeyDown: (event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  save.submit();
                }
              },
            },
          }}
        />
      </Popover.Body>
      <Popover.Footer className={s.saveFooter}>
        <Button
          ref={saveButtonRef}
          variant="contrast-filled"
          isDisabled={isSaving || save.isNameInvalid}
          isLoading={isSaving}
          onPress={save.submit}
        >
          {strings.format('filters', 'saveButton')}
        </Button>
        <Button
          variant="fade-contrast-filled"
          isDisabled={isSaving}
          onPress={() => save.close(true)}
        >
          {strings.format('filters', 'cancelButton')}
        </Button>
      </Popover.Footer>
    </Popover>
  );
};

SaveFilterPopover.displayName = 'SaveFilterPopover';
