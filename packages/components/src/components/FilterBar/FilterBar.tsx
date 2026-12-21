'use client';

import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ComponentPropsWithRef } from 'react';

import { clsx, useIsomorphicEffect } from '@koobiq/react-core';

import s from './FilterBar.module.css';
import { FilterBarAdd } from './FilterBarAdd';
import { FilterBarContext } from './FilterBarContext';
import type { FilterBarContextValue } from './FilterBarContext';
import { FilterBarRefresher } from './FilterBarRefresher';
import { FilterBarReset } from './FilterBarReset';
import { PipeControl } from './PipeControl';
import { defaultFilterBarPipes } from './pipeRegistry';
import { SavedFilters } from './SavedFilters';
import type {
  FilterBarBaseProps,
  FilterBarFiltersConfig,
  FilterBarPipe,
  FilterBarPipeTemplate,
  FilterBarRef,
} from './types';
import { useFilterBarPersistence } from './useFilterBarPersistence';
import {
  getPipeId,
  getPipeKey,
  resolveFilterBarName,
  useFilterBarState,
} from './useFilterBarState';
import { useFilterBarStrings } from './useFilterBarStrings';
import { useSaveFilter } from './useSaveFilter';
import { omitFilterBarOwnedProps } from './utils';

function useResolvedPipeTemplate(
  pipe: FilterBarPipe,
  templates?: readonly FilterBarPipeTemplate[]
): FilterBarPipeTemplate | undefined {
  const cacheRef = useRef<{
    pipe: FilterBarPipe;
    values?: FilterBarPipeTemplate['values'];
  } | null>(null);

  const template = templates?.find(
    (item) => getPipeId(item) === getPipeId(pipe)
  );

  const cachedValues =
    cacheRef.current?.pipe === pipe ? cacheRef.current.values : undefined;

  useIsomorphicEffect(() => {
    if (template?.values) {
      cacheRef.current = { pipe, values: template.values };
    }
  }, [pipe, template]);

  if (!template) return undefined;

  const values = template.values ?? cachedValues;

  return values === template.values ? template : { ...template, values };
}

type PipeHostProps = {
  pipe: FilterBarPipe;
  context: FilterBarContextValue;
};

const FilterBarPipeHost = ({ pipe, context }: PipeHostProps) => {
  const Renderer = context.pipeRegistry.get(pipe.type);

  if (!Renderer) {
    throw new Error(`Can't find component for this type: ${pipe.type}`);
  }

  const template = useResolvedPipeTemplate(pipe, context.pipeTemplates);
  const label = context.resolveLabel(pipe);
  const isOpen = context.openPipe === pipe;
  const isReadonly = pipe.type === 'readonly';
  const consumedOpenOnAddRef = useRef<FilterBarPipe | null>(null);

  const { requestOpen, onOpenChange } = context;

  useIsomorphicEffect(() => {
    if (consumedOpenOnAddRef.current === pipe || !pipe.openOnAdd) return;

    consumedOpenOnAddRef.current = pipe;
    delete pipe.openOnAdd;

    if (!isReadonly) requestOpen(getPipeId(pipe));
  }, [pipe, isReadonly, requestOpen]);

  return (
    <Renderer
      pipe={pipe}
      template={template}
      label={label}
      isOpen={isOpen}
      onOpenChange={(nextOpen) => onOpenChange(pipe, nextOpen)}
      onChange={(value) => context.onChange(pipe, value)}
      onClear={(value) => context.onClear(pipe, value)}
      onRemove={() => context.onRemove(pipe)}
    />
  );
};

const EMPTY_FILTERS_CONFIG: FilterBarFiltersConfig = { items: [] };

const FilterBarComponent = forwardRef<FilterBarRef, FilterBarBaseProps>(
  (props, ref) => {
    const {
      onClosePipe,
      pipeTemplates,
      pipeRegistry = defaultFilterBarPipes,
      nameResolver,
      localeOverrides,
      retainAllSelectedValues = false,
      disableStateSaving,
      stateSavingKey,
      filters,
      add,
      reset,
      refresher,
      search,
      children,
      className,
      style,
      'data-testid': testId,
    } = props;

    const domProps = omitFilterBarOwnedProps(props);
    const hostRef = useRef<HTMLDivElement | null>(null);
    const controller = useFilterBarState(props);
    const strings = useFilterBarStrings(localeOverrides);
    const [openPipe, setOpenPipe] = useState<FilterBarPipe | null>(null);
    const openPipeRef = useRef<FilterBarPipe | null>(null);
    const openHandlersRef = useRef(new Map<FilterBarPipe, () => void>());
    const consumedOpenSeqRef = useRef(0);

    const {
      state,
      filter,
      replaceFilter,
      changePipe,
      clearPipe,
      removePipe,
      requestOpen,
      drainOpenRequests,
      openRequest,
    } = controller;

    const persistence = useFilterBarPersistence({
      hostRef,
      disableStateSaving,
      stateSavingKey,
      filter: controller.filter,
      items: filters?.items,
      pipeTemplates,
      replaceFilter: controller.replaceFilter,
    });

    const save = useSaveFilter(
      controller,
      filters ?? EMPTY_FILTERS_CONFIG,
      persistence
    );

    useImperativeHandle(ref, () => save.filterBar, [save.filterBar]);

    const resolveLabel = useCallback(
      (pipe: FilterBarPipe) => {
        let nameKey = pipe.nameKey;

        if (!nameKey) {
          const matches = (pipeTemplates ?? []).filter(
            (item) =>
              getPipeId(item) === getPipeId(pipe) && item.type === pipe.type
          );

          if (matches.length === 1) nameKey = matches[0]?.nameKey;
        }

        return resolveFilterBarName(
          { kind: 'pipe', source: pipe, fallback: pipe.name, nameKey, pipe },
          nameResolver
        );
      },
      [pipeTemplates, nameResolver]
    );

    const resolveTemplateName = useCallback(
      (template: FilterBarPipeTemplate): string =>
        resolveFilterBarName(
          {
            kind: 'pipe-template',
            source: template,
            fallback: template.name,
            nameKey: template.nameKey,
            pipe: template,
          },
          nameResolver
        ),
      [nameResolver]
    );

    // Requests queued in one event (e.g. Reset) run against the current pipes
    // in source order; only the last popup can stay open in the single slot.
    useIsomorphicEffect(() => {
      if (!openRequest || openRequest.seq === consumedOpenSeqRef.current) {
        return;
      }

      consumedOpenSeqRef.current = openRequest.seq;

      const batch = drainOpenRequests(openRequest.seq);

      if (state.isDisabled) return;

      let nextOpen: FilterBarPipe | null = openPipeRef.current;

      for (const item of batch) {
        const target = filter?.pipes.find(
          (pipe) =>
            pipe.type !== 'readonly' &&
            !pipe.disabled &&
            getPipeId(pipe) === item.id
        );

        if (!target) continue;

        const focusHandler = openHandlersRef.current.get(target);

        if (focusHandler) {
          nextOpen = null;
          focusHandler();
        } else {
          nextOpen = target;
        }
      }

      const previous = openPipeRef.current;

      if (previous && previous !== nextOpen) onClosePipe?.(previous);

      openPipeRef.current = nextOpen;
      setOpenPipe(nextOpen);
    }, [openRequest, filter, state.isDisabled, onClosePipe, drainOpenRequests]);

    // A replacement or restored filter carries new pipe objects, and disabling
    // a pipe hides its popover: end the open state once without a stale reopen.
    useIsomorphicEffect(() => {
      const current = openPipeRef.current;

      if (
        !current ||
        (filter?.pipes.includes(current) &&
          !state.isDisabled &&
          !current.disabled)
      ) {
        return;
      }

      openPipeRef.current = null;
      setOpenPipe(null);
      onClosePipe?.(current);
    }, [filter, state.isDisabled, onClosePipe]);

    const registerOpenHandler = useCallback(
      (pipe: FilterBarPipe, handler: () => void) => {
        openHandlersRef.current.set(pipe, handler);

        return () => {
          openHandlersRef.current.delete(pipe);
        };
      },
      []
    );

    const handleOpenChange = useCallback(
      (pipe: FilterBarPipe, isOpen: boolean) => {
        if (isOpen) {
          const previous = openPipeRef.current;

          if (previous && previous !== pipe) onClosePipe?.(previous);

          openPipeRef.current = pipe;
          setOpenPipe(pipe);

          return;
        }

        if (openPipeRef.current === pipe) {
          openPipeRef.current = null;
          setOpenPipe(null);
          onClosePipe?.(pipe);
        }
      },
      [onClosePipe]
    );

    // Non-modal popovers have no backdrop to catch clicks on non-focusable page areas.
    useIsomorphicEffect(() => {
      if (!openPipe) return;

      const handlePointerDown = (event: PointerEvent) => {
        const target = event.target;

        if (!(target instanceof Element)) return;

        if (
          target.closest('[data-slot="filter-bar-pipe"][data-open]') ||
          target.closest('[data-slot$="-popover"]')
        ) {
          return;
        }

        handleOpenChange(openPipe, false);
      };

      document.addEventListener('pointerdown', handlePointerDown, true);

      return () =>
        document.removeEventListener('pointerdown', handlePointerDown, true);
    }, [openPipe, handleOpenChange]);

    const handleClear = useCallback(
      (pipe: FilterBarPipe, value?: unknown) => {
        clearPipe(pipe, value ?? null);
      },
      [clearPipe]
    );

    const contextValue = useMemo<FilterBarContextValue>(
      () => ({
        pipeRegistry,
        pipeTemplates,
        isDisabled: state.isDisabled,
        retainAllSelectedValues,
        openPipe,
        requestOpen,
        onOpenChange: handleOpenChange,
        registerOpenHandler,
        onChange: changePipe,
        onClear: handleClear,
        onRemove: removePipe,
        resolveLabel,
        resolveTemplateName,
        nameResolver,
        strings,
      }),
      [
        pipeRegistry,
        pipeTemplates,
        state.isDisabled,
        retainAllSelectedValues,
        openPipe,
        requestOpen,
        handleOpenChange,
        registerOpenHandler,
        changePipe,
        handleClear,
        removePipe,
        resolveLabel,
        resolveTemplateName,
        nameResolver,
        strings,
      ]
    );

    return (
      <FilterBarContext.Provider value={contextValue}>
        <div
          {...domProps}
          ref={hostRef}
          data-testid={testId}
          data-slot="filter-bar"
          data-saved={state.isSaved || undefined}
          data-changed={state.isChanged || undefined}
          data-readonly={state.isReadOnly || undefined}
          data-disabled={state.isDisabled || undefined}
          className={clsx(s.base, className)}
          style={style}
        >
          <div className={s.left} data-slot="filter-bar-left">
            {filters && (
              <SavedFilters
                controller={controller}
                config={filters}
                save={save}
              />
            )}
            {filter?.pipes.map((pipe) => (
              <FilterBarPipeHost
                key={getPipeKey(pipe)}
                pipe={pipe}
                context={contextValue}
              />
            ))}
            {typeof children === 'function' ? children(state) : children}
            {add && (
              <FilterBarAdd
                filter={filter}
                config={add}
                onReplaceFilter={replaceFilter}
                requestOpen={requestOpen}
              />
            )}
            {reset && <FilterBarReset filter={filter} config={reset} />}
          </div>
          <div className={s.right} data-slot="filter-bar-right">
            {search}
            {refresher && <FilterBarRefresher />}
          </div>
        </div>
      </FilterBarContext.Provider>
    );
  }
);

FilterBarComponent.displayName = 'FilterBar';

export const FilterBar = Object.assign(FilterBarComponent, {
  PipeControl,
});

export type FilterBarProps = ComponentPropsWithRef<typeof FilterBar>;
