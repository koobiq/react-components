'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Key } from 'react';

import { mergeProps, mergeRefs } from '@koobiq/react-core';
import { IconPlus16 } from '@koobiq/react-icons';

import { utilClasses } from '../../styles/utility';
import { Button } from '../Button';
import { Menu } from '../Menu';
import { Tooltip } from '../Tooltip';

import s from './FilterBar.module.css';
import { useFilterBarContext } from './FilterBarContext';
import { pipeFromTemplate } from './pipeRegistry';
import type {
  FilterBarAddConfig,
  FilterBarFilter,
  FilterBarPipeId,
} from './types';
import { getPipeId, getPipeKey } from './useFilterBarState';
import { useFilterBarStrings } from './useFilterBarStrings';

const defaultFilterTemplate: FilterBarFilter = {
  name: '',
  pipes: [],
  saved: false,
  changed: false,
  readonly: false,
  disabled: false,
};

export type FilterBarAddProps = {
  filter: FilterBarFilter | null;
  config: FilterBarAddConfig;
  onReplaceFilter: (next: FilterBarFilter) => void;
  requestOpen: (id: FilterBarPipeId) => void;
};

/** Plus button opening the pipe-template list, with a polite live region for additions. */
export const FilterBarAdd = ({
  filter,
  config,
  onReplaceFilter,
  requestOpen,
}: FilterBarAddProps) => {
  const context = useFilterBarContext();
  const fallbackStrings = useFilterBarStrings();
  const strings = context?.strings ?? fallbackStrings;
  const pipeTemplates = context?.pipeTemplates;

  const [isOpen, setIsOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const announceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const filterRef = useRef(filter);

  filterRef.current = filter;

  const addedKeys = useMemo(
    () => new Set((filter?.pipes ?? []).map((pipe) => getPipeKey(pipe))),
    [filter]
  );

  const announceAdded = useCallback(
    (name: string) => {
      if (announceTimerRef.current !== null) {
        clearTimeout(announceTimerRef.current);
      }

      const message = strings.format('add', 'addedAnnouncement', { name });

      setAnnouncement('');

      announceTimerRef.current = setTimeout(() => {
        announceTimerRef.current = null;
        setAnnouncement(message);
      }, 0);
    },
    [strings]
  );

  useEffect(
    () => () => {
      if (announceTimerRef.current !== null) {
        clearTimeout(announceTimerRef.current);
      }
    },
    []
  );

  const handleAction = useCallback(
    (key: Key) => {
      setIsOpen(false);

      const template = pipeTemplates?.find((item) => getPipeKey(item) === key);

      if (!template) return;

      const current = filterRef.current;
      const templateId = getPipeId(template);

      const isAdded = current?.pipes.some(
        (pipe) => getPipeId(pipe) === templateId
      );

      if (isAdded) {
        requestOpen(templateId);

        return;
      }

      const base =
        current ??
        structuredClone(config.filterTemplate ?? defaultFilterTemplate);

      onReplaceFilter({
        ...base,
        changed: true,
        pipes: [...base.pipes, pipeFromTemplate(template, null, true)],
      });

      config.onAddPipe?.(template);
      announceAdded(context?.resolveTemplateName(template) ?? template.name);
    },
    [
      pipeTemplates,
      requestOpen,
      onReplaceFilter,
      config,
      announceAdded,
      context,
    ]
  );

  const tooltip = strings.format('add', 'tooltip');
  const templates = pipeTemplates ?? [];

  return (
    <div className={s.add} data-slot="filter-bar-add">
      <Menu
        items={templates}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        selectionMode="multiple"
        selectedKeys={addedKeys}
        onSelectionChange={() => {}}
        onAction={handleAction}
        control={(menuControlProps) => (
          <Tooltip
            control={({ ref: tooltipRef, ...tooltipProps }) => (
              <Button
                {...mergeProps(menuControlProps, tooltipProps)}
                ref={mergeRefs(menuControlProps.ref, tooltipRef)}
                className={s.addButton}
                variant="fade-contrast-outline"
                onlyIcon
                startIcon={<IconPlus16 />}
                isDisabled={context?.isDisabled}
                aria-label={tooltip}
              />
            )}
          >
            {tooltip}
          </Tooltip>
        )}
      >
        {(template) => {
          const label = context?.resolveTemplateName(template) ?? template.name;

          return (
            <Menu.Item key={getPipeKey(template)} textValue={label}>
              {label}
            </Menu.Item>
          );
        }}
      </Menu>
      <span
        className={utilClasses.hideVisually}
        aria-live="polite"
        aria-atomic="true"
      >
        {announcement}
      </span>
    </div>
  );
};

FilterBarAdd.displayName = 'FilterBarAdd';
