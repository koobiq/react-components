'use client';

import type {
  ComponentPropsWithRef,
  ComponentRef,
  CSSProperties,
  KeyboardEvent,
  MouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactElement,
  ReactNode,
  Ref,
} from 'react';
import {
  cloneElement,
  forwardRef,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  clsx,
  mergeRefs,
  useControlledState,
  useLocalizedStringFormatter,
  useResizeObserver,
} from '@koobiq/react-core';
import type { DataAttributeProps } from '@koobiq/react-core';
import { IconCheck16, IconXmark16 } from '@koobiq/react-icons';

import { utilClasses } from '../../styles/utility';
import { Button } from '../Button';
import { Popover } from '../Popover';
import type { PopoverProps } from '../Popover';
import { SelectNext } from '../SelectNext';
import { Tooltip } from '../Tooltip';

import { focusAdjacentTabStop, getTabStops } from './focus';
import s from './InlineEdit.module.css';
import { InlineEditPlaceholder } from './InlineEditPlaceholder';
import {
  InlineEditPresetProvider,
  type InlineEditPresetContextValue,
  type InlineEditPresetRegistration,
} from './InlineEditPresetContext';
import { InlineEditSaveErrorHandlerContext } from './InlineEditSaveErrorContext';
import intlMessages from './intl.json';
import { InlineEditDate } from './presets/InlineEditDate';
import { InlineEditDateTime } from './presets/InlineEditDateTime';
import { InlineEditSelect } from './presets/InlineEditSelect';
import { InlineEditText } from './presets/InlineEditText';
import { InlineEditTextarea } from './presets/InlineEditTextarea';
import type {
  InlineEditProps,
  InlineEditPropMode,
  InlineEditPropSaveStatus,
  InlineEditSaveErrorContext as InlineEditSaveErrorContextType,
} from './types';
import { isElementFullyVisible } from './validation';

type InlineEditComponent = <T>(
  props: InlineEditProps<T>
) => ReactElement | null;

type InlineEditRenderProps<T> = InlineEditProps<T>;

type InlineEditInnerProps<T> = InlineEditRenderProps<T> & {
  preset: InlineEditPresetRegistration<T> | null;
};

const focusableSelector =
  'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex="0"]';

const defaultInteractiveSelectors = ['a', 'button'];

const inlineEditRegistry = new WeakMap<HTMLElement, () => void>();

type SelectEditorProps = {
  selectionMode?: 'single' | 'multiple';
  selectedTagsOverflow?: 'responsive' | 'multiline';
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  dropdownFooter?: unknown;
  slotProps?: {
    popover?: PopoverProps & { popoverRef?: Ref<HTMLDivElement> };
  };
};

const hasValidationError = (error: ReactNode) =>
  error !== null && error !== undefined && error !== false;

function InlineEditRender<T>(
  props: InlineEditInnerProps<T>,
  ref: Ref<ComponentRef<'div'>>
) {
  const {
    value: valueProp,
    defaultValue,
    onChange,
    mode: modeProp,
    defaultMode = 'view',
    onModeChange,
    label,
    menu,
    menuAriaLabel,
    interactiveSelectors = defaultInteractiveSelectors,
    renderView: renderViewProp,
    renderEdit: renderEditProp,
    preset,
    isDisabled = false,
    editModeWidth,
    showActions: showActionsProp,
    validate,
    hideTooltipOnError = false,
    validationTooltipPlacement = 'top start',
    onSave,
    compareWith = Object.is,
    onSaveError,
    renderSaveError,
    onSaved,
    onCanceled,
    className,
    onClick,
    'aria-label': ariaLabel,
    ...other
  } = props;

  const presetActive = Boolean(preset);
  const renderView = renderViewProp ?? preset?.renderDefaultView;
  const renderEdit = renderEditProp ?? preset?.renderEdit;
  const showActions = showActionsProp ?? preset?.defaultShowActions ?? false;

  if (!renderView || !renderEdit) {
    throw new Error(
      'InlineEdit requires renderView and renderEdit, or a preset child.'
    );
  }

  const stringFormatter = useLocalizedStringFormatter(intlMessages);
  const labelId = useId();
  const contextSaveErrorHandler = useContext(InlineEditSaveErrorHandlerContext);

  const [value, setValue] = useControlledState<T, T>(
    valueProp as Exclude<T, undefined> | undefined,
    defaultValue as Exclude<T, undefined>,
    onChange
  );

  const [presetDraft, setPresetDraft] = useState<T | undefined>(() =>
    presetActive ? (preset!.getValue() as T) : undefined
  );

  const [mode, setMode] = useControlledState<InlineEditPropMode>(
    modeProp,
    defaultMode,
    onModeChange
  );

  const [anchorRef, rect] = useResizeObserver<HTMLDivElement>();
  const [anchorSize, setAnchorSize] = useState({ width: 0, height: 0 });
  const [panelShadow, setPanelShadow] = useState<string>();
  const [selectOpen, setSelectOpen] = useState(true);
  const [validationAttempted, setValidationAttempted] = useState(false);

  const [validationTooltipVisible, setValidationTooltipVisible] =
    useState(false);

  const [saveStatus, setSaveStatus] =
    useState<InlineEditPropSaveStatus>('idle');

  // Set before a non-idle status update. A render can still close over `idle`
  // and copy `value` across the value this save already published.
  const displayedHoldRef = useRef(false);
  // Armed by rollback and cancel so the idle copy skips the `value` from
  // that moment until the prop actually changes.
  const rollbackGateRef = useRef(false);
  const rollbackValueRef = useRef(value);
  const initialPresetValue = presetActive ? preset!.controlValue : value;

  const [displayedValue, setDisplayedValue] = useState<T>(
    initialPresetValue as T
  );

  useEffect(() => {
    if (displayedHoldRef.current) return;

    if (rollbackGateRef.current) {
      const idleValue = presetActive ? preset!.controlValue : value;

      if (Object.is(idleValue, rollbackValueRef.current)) return;

      rollbackGateRef.current = false;
    }

    if (mode === 'view') {
      if (saveStatus === 'idle' && !rollbackGateRef.current) {
        const idleValue = presetActive ? preset!.controlValue : value;

        if (
          !rollbackSnapshotLockRef.current ||
          compareWith(idleValue as T, lastSavedValueRef.current)
        ) {
          preset?.refreshRollbackSnapshot?.();
          rollbackSnapshotLockRef.current = false;
        }
      }

      setDisplayedValue(presetActive ? preset!.controlValue : value);
    }
  }, [compareWith, mode, preset, presetActive, saveStatus, value]);

  const [saveErrorContext, setSaveErrorContext] =
    useState<InlineEditSaveErrorContextType | null>(null);

  const [hasInteractiveContent, setHasInteractiveContent] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const focusAnchorRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelElement, setPanelElement] = useState<HTMLDivElement | null>(null);
  const controlContainerRef = useRef<HTMLDivElement>(null);
  const selectPopoverRef = useRef<HTMLDivElement>(null);
  const initialValueRef = useRef(initialPresetValue);
  const displayedAtOpenRef = useRef(initialPresetValue);
  const previousModeRef = useRef<InlineEditPropMode | null>(null);
  const presetOpenedRef = useRef(false);
  const requestedModeRef = useRef<InlineEditPropMode | null>(null);
  const requestTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logicalPanelTargetRef = useRef<Element | null>(null);
  const touchOutsideTargetRef = useRef<Node | null>(null);
  const ignoreScrollCloseRef = useRef(false);
  const selectOpenRef = useRef(true);
  const selectActionRef = useRef(false);

  const selectOpenChangeRef =
    useRef<SelectEditorProps['onOpenChange']>(undefined);

  const validationErrorRef = useRef<ReactNode>(null);
  const validationCleanupRef = useRef<(() => void) | null>(null);
  const saveStatusRef = useRef<InlineEditPropSaveStatus>('idle');
  const saveRequestIdRef = useRef(0);
  const mountedRef = useRef(true);
  const saveTimersRef = useRef(new Set<ReturnType<typeof setTimeout>>());
  const lastSavedValueRef = useRef(initialPresetValue);
  const submittedValueRef = useRef(initialPresetValue);
  const rollbackSnapshotLockRef = useRef(false);

  const saveActionsRef = useRef<{
    retrySave(): void;
    rollback(): void;
    toggleMode(): void;
  } | null>(null);

  const selectTabTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const logicalTargetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const restoreFocusRef = useRef(false);
  const chainingRef = useRef(false);

  const pendingTabNavRef = useRef<{
    backwards: boolean;
    waitForSelect: boolean;
  } | null>(null);

  const tabTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusFrameRef = useRef<number | null>(null);
  const openRef = useRef<() => void>(() => undefined);

  const isEdit = mode === 'edit';

  const draftValue = (
    presetActive ? (isEdit ? presetDraft : preset!.controlValue) : value
  ) as T;

  const hasLabel = Boolean(label);

  const rootMergedRef = useMemo(
    () =>
      hasLabel ? mergeRefs(ref, rootRef) : mergeRefs(ref, rootRef, anchorRef),
    [anchorRef, hasLabel, ref]
  );

  const panelMergedRef = useMemo(
    () => mergeRefs<HTMLDivElement>(panelRef, setPanelElement),
    []
  );

  const interactiveSelector = interactiveSelectors.join(',');

  const getValidationError = useCallback(
    (nextValue: T) => {
      const userError = validate?.(nextValue);

      return hasValidationError(userError)
        ? userError
        : preset?.validateDraft?.();
    },
    [preset, validate]
  );

  const currentValidationError = validationAttempted
    ? getValidationError(draftValue)
    : null;

  const validationError = hasValidationError(currentValidationError)
    ? currentValidationError
    : null;

  const isInvalid = hasValidationError(validationError);
  validationErrorRef.current = validationError;

  const changeMode = useCallback(
    (nextMode: InlineEditPropMode) => {
      requestedModeRef.current = nextMode;

      if (modeProp !== undefined) {
        onModeChange?.(nextMode);
      } else {
        setMode(nextMode);
      }

      if (requestTimerRef.current !== null) {
        clearTimeout(requestTimerRef.current);
      }

      requestTimerRef.current = setTimeout(() => {
        requestedModeRef.current = null;
        requestTimerRef.current = null;
        presetOpenedRef.current = false;
      }, 0);
    },
    [modeProp, onModeChange, setMode]
  );

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      saveTimersRef.current.forEach((timer) => clearTimeout(timer));
      saveTimersRef.current.clear();
    };
  }, []);

  useEffect(
    () => () => {
      if (requestTimerRef.current !== null) {
        clearTimeout(requestTimerRef.current);
      }

      if (logicalTargetTimerRef.current !== null) {
        clearTimeout(logicalTargetTimerRef.current);
      }

      if (tabTimerRef.current !== null) {
        clearTimeout(tabTimerRef.current);
      }

      if (focusFrameRef.current !== null) {
        cancelAnimationFrame(focusFrameRef.current);
      }

      if (selectTabTimerRef.current !== null) {
        clearTimeout(selectTabTimerRef.current);
      }

      validationCleanupRef.current?.();
    },
    []
  );

  const updateSaveStatus = useCallback((status: InlineEditPropSaveStatus) => {
    displayedHoldRef.current =
      status === 'pending' || status === 'progress' || status === 'error';

    saveStatusRef.current = status;

    if (mountedRef.current) setSaveStatus(status);
  }, []);

  const scheduleSaveCallback = useCallback(
    (callback: () => void, delay: number) => {
      const timer = setTimeout(() => {
        saveTimersRef.current.delete(timer);

        if (mountedRef.current) callback();
      }, delay);

      saveTimersRef.current.add(timer);

      return timer;
    },
    []
  );

  const startSave = useCallback(
    (request: Promise<unknown>, submittedValue: T) => {
      saveRequestIdRef.current += 1;
      const requestId = saveRequestIdRef.current;
      submittedValueRef.current = submittedValue;
      setSaveErrorContext(null);
      updateSaveStatus('pending');

      let progressStarted: number | null = null;

      const progressTimer = scheduleSaveCallback(() => {
        if (requestId !== saveRequestIdRef.current) return;

        progressStarted = Date.now();
        updateSaveStatus('progress');
      }, 100);

      const complete = (callback: () => void) => {
        const remaining =
          progressStarted === null
            ? 0
            : Math.max(0, 300 - (Date.now() - progressStarted));

        if (remaining === 0) {
          callback();
        } else {
          scheduleSaveCallback(callback, remaining);
        }
      };

      const succeed = () => {
        if (!mountedRef.current) return;

        clearTimeout(progressTimer);
        saveTimersRef.current.delete(progressTimer);

        // A newer save owns the submission state now; drop this result.
        if (requestId !== saveRequestIdRef.current) return;

        complete(() => {
          if (requestId !== saveRequestIdRef.current) return;

          lastSavedValueRef.current = submittedValue;

          if (presetActive) {
            preset?.commitRollbackSnapshot?.(submittedValue);
            rollbackSnapshotLockRef.current = true;
          }

          setSaveErrorContext(null);
          updateSaveStatus('idle');
          onSaved?.(submittedValue);
        });
      };

      const fail = (error: unknown) => {
        if (!mountedRef.current) return;

        clearTimeout(progressTimer);
        saveTimersRef.current.delete(progressTimer);

        if (requestId !== saveRequestIdRef.current) return;

        complete(() => {
          if (requestId !== saveRequestIdRef.current) return;

          const context: InlineEditSaveErrorContextType = {
            error,
            retrySave: () => saveActionsRef.current?.retrySave(),
            open: () => openRef.current(),
            toggleMode: () => saveActionsRef.current?.toggleMode(),
            rollback: () => saveActionsRef.current?.rollback(),
          };

          setSaveErrorContext(context);
          updateSaveStatus('error');
          onSaveError?.(context);
          contextSaveErrorHandler?.(context);
        });
      };

      request.then(succeed, fail);
    },
    [
      contextSaveErrorHandler,
      onSaveError,
      onSaved,
      preset,
      presetActive,
      scheduleSaveCallback,
      updateSaveStatus,
    ]
  );

  const retrySave = useCallback(() => {
    if (saveStatusRef.current !== 'error' || !onSave) return;

    const value = submittedValueRef.current;

    updateSaveStatus('pending');

    let request: Promise<unknown>;

    try {
      request = Promise.resolve(onSave(value));
    } catch (error) {
      request = Promise.reject(error);
    }

    startSave(request, value);
  }, [onSave, startSave, updateSaveStatus]);

  const rollback = useCallback(() => {
    if (saveStatusRef.current !== 'error') return;

    const lastSavedValue = lastSavedValueRef.current;

    if (presetActive) {
      if (preset?.restoreRollback) {
        preset.restoreRollback();
      } else {
        preset?.setValue?.(lastSavedValue);
      }

      setPresetDraft(lastSavedValue);
    } else {
      setValue(lastSavedValue);
    }

    setDisplayedValue(lastSavedValue);
    initialValueRef.current = lastSavedValue;
    setSaveErrorContext(null);
    rollbackValueRef.current = presetActive ? preset!.controlValue : value;
    rollbackGateRef.current = true;
    updateSaveStatus('idle');

    if (rootRef.current?.dataset.mode === 'edit') {
      restoreFocusRef.current = true;
      changeMode('view');
    }
  }, [
    changeMode,
    preset,
    presetActive,
    setDisplayedValue,
    setValue,
    updateSaveStatus,
    value,
  ]);

  const toggleMode = useCallback(() => {
    if (rootRef.current?.dataset.mode === 'edit') {
      restoreFocusRef.current = true;
      changeMode('view');
    } else {
      openRef.current();
    }
  }, [changeMode]);

  saveActionsRef.current = { retrySave, rollback, toggleMode };

  const hideValidationTooltip = useCallback(() => {
    validationCleanupRef.current?.();
    validationCleanupRef.current = null;
    setValidationTooltipVisible(false);
  }, []);

  const showValidationTooltip = useCallback(
    (error: ReactNode) => {
      hideValidationTooltip();

      if (hideTooltipOnError || !hasValidationError(error)) return;

      const anchor = anchorRef.current;
      const window = anchor?.ownerDocument.defaultView;
      if (!anchor || !window) return;

      const finish = () => {
        if (
          rootRef.current?.dataset.mode !== 'edit' ||
          !hasValidationError(validationErrorRef.current)
        ) {
          return;
        }

        setValidationTooltipVisible(true);
      };

      if (isElementFullyVisible(anchor)) {
        finish();

        return;
      }

      let timer: ReturnType<typeof setTimeout> | null = null;

      const cleanup = () => {
        window.removeEventListener('scrollend', onScrollEnd, true);

        if (timer !== null) clearTimeout(timer);

        validationCleanupRef.current = null;
      };

      const onScrollEnd = () => {
        cleanup();
        finish();
      };

      window.addEventListener('scrollend', onScrollEnd, true);

      timer = setTimeout(() => {
        cleanup();
        finish();
      }, 800);

      validationCleanupRef.current = cleanup;

      anchor.scrollIntoView({
        block: 'center',
        inline: 'nearest',
        behavior: 'smooth',
      });
    },
    [anchorRef, hideTooltipOnError, hideValidationTooltip]
  );

  const open = useCallback(() => {
    if (
      isDisabled ||
      mode === 'edit' ||
      requestedModeRef.current === 'edit' ||
      saveStatusRef.current === 'pending' ||
      saveStatusRef.current === 'progress'
    ) {
      return;
    }

    const openedValue = presetActive ? preset!.getValue() : value;

    initialValueRef.current = openedValue;
    displayedAtOpenRef.current = displayedValue;

    if (presetActive) {
      presetOpenedRef.current = true;
      setPresetDraft(openedValue);
      preset?.onEditOpen?.(openedValue);
    }

    // The view may still show the opened text after a controlled rollback.
    if (saveStatusRef.current !== 'error') {
      lastSavedValueRef.current = displayedValue;
    }

    restoreFocusRef.current = false;
    pendingTabNavRef.current = null;
    setValidationAttempted(false);
    validationErrorRef.current = null;
    hideValidationTooltip();
    selectOpenRef.current = true;
    setSelectOpen(true);
    changeMode('edit');
  }, [
    changeMode,
    displayedValue,
    hideValidationTooltip,
    isDisabled,
    mode,
    preset,
    presetActive,
    value,
  ]);

  openRef.current = open;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const openFromKeyboard = () => openRef.current();
    inlineEditRegistry.set(root, openFromKeyboard);

    return () => {
      inlineEditRegistry.delete(root);
    };
  }, []);

  const handleDraftChange = useCallback(
    (nextValue: T) => {
      if (presetActive) {
        setPresetDraft(nextValue);
        preset?.setValue?.(nextValue);
      } else {
        setValue(nextValue);
      }
    },
    [preset, presetActive, setValue]
  );

  const save = useCallback(
    (nextValue: T = presetActive ? (preset!.getValue() as T) : value) => {
      if (mode !== 'edit' || requestedModeRef.current === 'view') return false;

      // Reserve the save slot until the attempt settles; an explicit retry
      // after a failure is still allowed (status 'error').
      if (
        saveStatusRef.current === 'pending' ||
        saveStatusRef.current === 'progress'
      ) {
        return false;
      }

      const error = getValidationError(nextValue);

      if (hasValidationError(error)) {
        restoreFocusRef.current = false;
        setValidationAttempted(true);
        validationErrorRef.current = error;
        showValidationTooltip(error);

        return false;
      }

      let request: Promise<unknown> | null = null;

      if (onSave) {
        const unchanged =
          saveStatusRef.current !== 'error' &&
          compareWith(nextValue, lastSavedValueRef.current);

        if (!unchanged) {
          updateSaveStatus('pending');

          try {
            request = Promise.resolve(onSave(nextValue));
          } catch (error) {
            request = Promise.reject(error);
          }
        }
      }

      setValidationAttempted(false);
      validationErrorRef.current = null;
      hideValidationTooltip();
      setDisplayedValue(nextValue);
      restoreFocusRef.current = true;
      changeMode('view');

      if (request) {
        startSave(request, nextValue);
      } else if (!onSave) {
        onSaved?.(nextValue);
      }

      return true;
    },
    [
      changeMode,
      compareWith,
      getValidationError,
      hideValidationTooltip,
      mode,
      onSave,
      onSaved,
      setDisplayedValue,
      showValidationTooltip,
      startSave,
      preset,
      presetActive,
      value,
    ]
  );

  const cancel = useCallback(() => {
    if (mode !== 'edit' || requestedModeRef.current === 'view') return;

    setDisplayedValue(displayedAtOpenRef.current);

    if (presetActive) {
      if (preset?.restoreOpened) {
        preset.restoreOpened();
      } else {
        preset?.setValue?.(initialValueRef.current);
      }

      setPresetDraft(initialValueRef.current);
    } else {
      setValue(initialValueRef.current);
    }

    rollbackValueRef.current = presetActive ? preset!.controlValue : value;
    rollbackGateRef.current = true;

    // Keep a failed save retryable from external error actions, but release
    // the display hold so the view can follow external value updates again.
    if (saveStatusRef.current === 'error') {
      displayedHoldRef.current = false;
    }

    setValidationAttempted(false);
    validationErrorRef.current = null;
    hideValidationTooltip();
    restoreFocusRef.current = true;
    changeMode('view');
    onCanceled?.();
  }, [
    changeMode,
    hideValidationTooltip,
    mode,
    onCanceled,
    setDisplayedValue,
    preset,
    presetActive,
    setValue,
    value,
  ]);

  const commit = useCallback(
    (nextValue?: T) => {
      if (nextValue === undefined) {
        save();

        return;
      }

      // Do not apply the value while a save is already in flight; otherwise the
      // optimistic value would persist if the pending guard rejects save().
      if (
        saveStatusRef.current === 'pending' ||
        saveStatusRef.current === 'progress'
      ) {
        return;
      }

      if (presetActive) {
        setPresetDraft(nextValue);
        preset?.setValue?.(nextValue);
      } else {
        setValue(nextValue);
      }

      save(nextValue);
    },
    [preset, presetActive, save, setValue]
  );

  const renderedEditor = isEdit
    ? renderEdit({
        value: draftValue,
        onChange: handleDraftChange,
        commit,
        isInvalid,
        validationError,
      })
    : null;

  const selectElement =
    isValidElement<SelectEditorProps>(renderedEditor) &&
    renderedEditor.type === SelectNext
      ? renderedEditor
      : null;

  const presetEditorKind = renderEditProp ? undefined : preset?.editorKind;

  const isSingleSelect = Boolean(
    presetEditorKind === 'select-single' ||
    (selectElement &&
      selectElement.props.selectionMode !== 'multiple' &&
      selectElement.props.selectedTagsOverflow !== 'multiline')
  );

  const isSelect = Boolean(
    presetEditorKind === 'select-single' ||
    presetEditorKind === 'select-multiple' ||
    selectElement
  );

  selectOpenChangeRef.current = selectElement?.props.onOpenChange;

  const hasSelectFooter = Boolean(selectElement?.props.dropdownFooter);

  // The Select dropdown is portaled; its own popover ref is what tells this
  // instance's events apart from another control's.
  const isOwnEditorTarget = useCallback((target: EventTarget | null) => {
    if (!(target instanceof Node)) return false;

    return Boolean(
      rootRef.current?.contains(target) ||
      panelRef.current?.contains(target) ||
      selectPopoverRef.current?.contains(target)
    );
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    const detect = () => {
      setHasInteractiveContent(
        Boolean(interactiveSelector && view.querySelector(interactiveSelector))
      );
    };

    detect();

    const observer = new MutationObserver(detect);
    observer.observe(view, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, [interactiveSelector]);

  useEffect(() => {
    if (isInvalid && isEdit) return;

    hideValidationTooltip();

    if (!isEdit) {
      setValidationAttempted(false);
      validationErrorRef.current = null;
    }
  }, [hideValidationTooltip, isEdit, isInvalid]);

  const focusAdjacentWhenReady = useCallback(() => {
    const nav = pendingTabNavRef.current;
    const root = rootRef.current;

    restoreFocusRef.current = false;
    chainingRef.current = false;
    pendingTabNavRef.current = null;

    if (!nav || !root || root.dataset.mode === 'edit') return;

    const { backwards, waitForSelect } = nav;

    const focusWhenReady = () => {
      focusFrameRef.current = null;

      const adjacent = focusAdjacentTabStop(root, backwards);

      if (
        !adjacent &&
        waitForSelect &&
        document.querySelector('[data-slot="dropdown"]')
      ) {
        focusFrameRef.current = requestAnimationFrame(focusWhenReady);

        return;
      }

      if (!adjacent) {
        (focusAnchorRef.current ?? viewRef.current)?.focus();

        return;
      }

      const nextRoot = adjacent.closest<HTMLElement>(
        '[data-slot="inline-edit"]'
      );

      if (
        nextRoot &&
        nextRoot !== root &&
        nextRoot.dataset.mode === 'view' &&
        nextRoot.dataset.disabled !== 'true' &&
        adjacent.matches('[data-edit-trigger]')
      ) {
        inlineEditRegistry.get(nextRoot)?.();
      }
    };

    focusWhenReady();
  }, []);

  const modeTransitionRef = useRef({
    displayedValue,
    preset,
    presetActive,
    value,
  });

  modeTransitionRef.current = { displayedValue, preset, presetActive, value };

  useEffect(() => {
    const wasEdit = previousModeRef.current === 'edit';
    const current = modeTransitionRef.current;

    if (isEdit && !wasEdit) {
      const openedValue = current.presetActive
        ? current.preset!.getValue()
        : current.value;

      initialValueRef.current = openedValue;
      displayedAtOpenRef.current = current.displayedValue;

      if (current.presetActive && !presetOpenedRef.current) {
        setPresetDraft(openedValue);
        current.preset?.onEditOpen?.(openedValue);
      }

      presetOpenedRef.current = false;

      // Keep the failed-save baseline when reopening to correct an error.
      if (saveStatusRef.current === 'idle') {
        lastSavedValueRef.current = current.displayedValue;
      }
    }

    if (!isEdit && wasEdit && restoreFocusRef.current) {
      restoreFocusRef.current = false;

      if (chainingRef.current) {
        previousModeRef.current = mode;

        // A controlled parent may commit the view mode after the Tab timer
        // has already fired; run the pending navigation on the actual close.
        if (pendingTabNavRef.current && tabTimerRef.current === null) {
          tabTimerRef.current = setTimeout(() => {
            tabTimerRef.current = null;
            focusAdjacentWhenReady();
          }, 0);
        }

        return;
      }

      const timer = setTimeout(() => {
        const activeElement = document.activeElement;

        if (
          activeElement === document.body ||
          (activeElement && panelRef.current?.contains(activeElement))
        ) {
          (focusAnchorRef.current ?? viewRef.current)?.focus();
        }
      }, 0);

      previousModeRef.current = mode;

      return () => clearTimeout(timer);
    }

    previousModeRef.current = mode;
  }, [focusAdjacentWhenReady, isEdit, mode]);

  useEffect(() => {
    if (!isEdit || !rootRef.current) return;

    const shadow = rootRef.current.ownerDocument.defaultView
      ?.getComputedStyle(rootRef.current)
      .getPropertyValue('--kbq-inline-edit-panel-shadow')
      .trim();

    setPanelShadow(shadow || undefined);
  }, [isEdit]);

  useEffect(() => {
    if (!isEdit || !isSelect) return;

    selectOpenRef.current = true;
    setSelectOpen(true);
  }, [isEdit, isSelect]);

  useEffect(() => {
    if (!isEdit || !isSelect || !selectOpen) return;

    const timer = setTimeout(() => {
      const dropdown = selectPopoverRef.current;

      const target =
        dropdown?.querySelector<HTMLElement>(
          '[role="option"][aria-selected="true"]'
        ) ??
        dropdown?.querySelector<HTMLElement>('[role="option"], [tabindex="0"]');

      target?.focus();
    }, 0);

    return () => clearTimeout(timer);
  }, [isEdit, isSelect, selectOpen]);

  useLayoutEffect(() => {
    if (!isEdit || isSelect || !panelElement) return;

    const input = panelElement.querySelector<
      HTMLInputElement | HTMLTextAreaElement
    >('input:not([type="file"]), textarea');

    const target =
      input ?? panelElement.querySelector<HTMLElement>(focusableSelector);

    target?.focus();
    if (input?.value) input.select();
  }, [isEdit, isSelect, panelElement]);

  useEffect(() => {
    if (!isEdit || !isInvalid) return;

    const control = controlContainerRef.current;

    const input = control?.querySelector<
      HTMLInputElement | HTMLTextAreaElement
    >('input:not([type="file"]), textarea');

    const target =
      input ?? control?.querySelector<HTMLElement>(focusableSelector);

    target?.focus();
  }, [isEdit, isInvalid]);

  useEffect(() => {
    if (!isEdit || !isSelect) return;

    const handleSelectEscape = (event: globalThis.KeyboardEvent) => {
      if (
        isSingleSelect &&
        (event.key === 'Enter' || event.key === ' ') &&
        event.target instanceof Element &&
        selectPopoverRef.current?.contains(event.target) &&
        event.target.closest('[role="option"]')
      ) {
        selectActionRef.current = true;
      }

      if (event.key !== 'Escape' || event.isComposing) return;

      // document.body means no control owns the focus (e.g. it was just lost
      // from this editor's closing dropdown), so the Escape is still ours.
      const isBodyTarget =
        event.target instanceof HTMLElement &&
        event.target === event.target.ownerDocument.body;

      if (!isBodyTarget && !isOwnEditorTarget(event.target)) return;

      selectActionRef.current = false;
      event.preventDefault();
      event.stopPropagation();

      if (!selectOpenRef.current) {
        cancel();

        return;
      }

      selectOpenChangeRef.current?.(false);
      selectOpenRef.current = false;

      setSelectOpen(false);
    };

    const handleSelectPointerDown = (event: PointerEvent) => {
      if (!isSingleSelect) return;

      selectActionRef.current = false;

      if (
        event.button === 0 &&
        event.target instanceof Element &&
        selectPopoverRef.current?.contains(event.target) &&
        event.target.closest('[role="option"]')
      ) {
        selectActionRef.current = true;
      }
    };

    const handleSelectPointerCancel = () => {
      selectActionRef.current = false;
    };

    document.addEventListener('keydown', handleSelectEscape, true);
    document.addEventListener('pointerdown', handleSelectPointerDown, true);
    document.addEventListener('pointercancel', handleSelectPointerCancel, true);

    return () => {
      document.removeEventListener('keydown', handleSelectEscape, true);

      document.removeEventListener(
        'pointerdown',
        handleSelectPointerDown,
        true
      );

      document.removeEventListener(
        'pointercancel',
        handleSelectPointerCancel,
        true
      );
    };
  }, [cancel, isEdit, isOwnEditorTarget, isSelect, isSingleSelect]);

  useEffect(() => {
    if (!isEdit || !isInvalid) return;

    const handleInvalidEscape = (event: globalThis.KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        event.isComposing ||
        event.defaultPrevented
      ) {
        return;
      }

      // A failed outside save can leave focus outside the panel, beyond the
      // reach of its keydown handler. Bubble handling still lets the editor
      // consume Escape locally first (for example, to clear a TextField).
      event.preventDefault();
      event.stopPropagation();
      cancel();
    };

    document.addEventListener('keydown', handleInvalidEscape);

    return () => document.removeEventListener('keydown', handleInvalidEscape);
  }, [cancel, isEdit, isInvalid]);

  useLayoutEffect(() => {
    if (!isEdit || !anchorRef.current) return;

    setAnchorSize({
      width: anchorRef.current.offsetWidth,
      height: anchorRef.current.offsetHeight,
    });
  }, [anchorRef, hasLabel, isEdit, rect.height, rect.width]);

  useLayoutEffect(() => {
    if (!isEdit) return;

    const handleScroll = (event: Event) => {
      const anchor = anchorRef.current;
      const panel = panelRef.current;
      const target = event.target;

      if (!anchor || !panel) return;

      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (target instanceof Node && !target.contains(anchor)) return;

      ignoreScrollCloseRef.current = true;

      const anchorRect = anchor.getBoundingClientRect();
      panel.style.left = `${anchorRect.left + window.scrollX}px`;
      panel.style.top = `${anchorRect.top + window.scrollY}px`;

      setTimeout(() => {
        ignoreScrollCloseRef.current = false;
      }, 0);
    };

    window.addEventListener('scroll', handleScroll, true);

    return () => window.removeEventListener('scroll', handleScroll, true);
  }, [anchorRef, isEdit]);

  // React events from a portal bubble through the editor's logical tree. The
  // capture handler below records those targets before this native document
  // listener runs, so a nested popup is not mistaken for an outside click.
  useEffect(() => {
    if (!isEdit) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;

      touchOutsideTargetRef.current = null;

      const target = event.target;
      if (!(target instanceof Node)) return;
      if (rootRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      if (logicalPanelTargetRef.current === target) return;

      if (event.pointerType === 'touch') {
        // A touch is not a tap until the browser emits click without a
        // preceding pointercancel. React Aria uses the same gesture boundary.
        touchOutsideTargetRef.current = target;

        return;
      }

      save();
    };

    const handlePointerCancel = () => {
      touchOutsideTargetRef.current = null;
    };

    const handleClick = () => {
      if (!touchOutsideTargetRef.current) return;

      touchOutsideTargetRef.current = null;
      save();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('pointercancel', handlePointerCancel);
    document.addEventListener('click', handleClick);

    return () => {
      touchOutsideTargetRef.current = null;
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('pointercancel', handlePointerCancel);
      document.removeEventListener('click', handleClick);
    };
  }, [isEdit, save]);

  const handlePanelPointerDownCapture = (
    event: ReactPointerEvent<HTMLElement>
  ) => {
    logicalPanelTargetRef.current =
      event.target instanceof Element ? event.target : null;

    if (logicalTargetTimerRef.current !== null) {
      clearTimeout(logicalTargetTimerRef.current);
    }

    logicalTargetTimerRef.current = setTimeout(() => {
      logicalPanelTargetRef.current = null;
      logicalTargetTimerRef.current = null;
    }, 0);
  };

  const shouldCloseOnInteractOutside = useCallback((element: Element) => {
    const target = logicalPanelTargetRef.current;

    return !(
      target &&
      (target === element ||
        target.contains(element) ||
        element.contains(target))
    );
  }, []);

  const isInteractiveViewTarget = (target: EventTarget | null) => {
    if (!(target instanceof Element) || !interactiveSelector) return false;

    const match = target.closest(interactiveSelector);
    const view = viewRef.current;

    return Boolean(match && match !== view && view?.contains(match));
  };

  const handleRootClick = (event: MouseEvent<HTMLDivElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || isDisabled) return;
    if (isInteractiveViewTarget(event.target)) return;

    if (mode === 'edit') {
      // The panel is portaled, so a click bubbling from inside it is not
      // hosted by the root element. Only a real click on the host saves.
      if (event.currentTarget.contains(event.target as Node)) save();

      return;
    }

    event.preventDefault();
    event.stopPropagation();
    open();
  };

  const handleViewKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;

    event.preventDefault();
    event.stopPropagation();
    open();
  };

  const saveAndFocusAdjacent = useCallback(
    (backwards: boolean, waitForSelect = false) => {
      chainingRef.current = true;

      try {
        // No navigation intent when validation (or a pending save) blocks
        // the transition to view mode.
        if (!save()) {
          chainingRef.current = false;

          return;
        }
      } catch (error) {
        chainingRef.current = false;

        throw error;
      }

      pendingTabNavRef.current = { backwards, waitForSelect };

      tabTimerRef.current = setTimeout(() => {
        tabTimerRef.current = null;

        // Controlled parent still holds edit mode: keep the intent, the
        // mode-change effect consumes it when view mode actually commits.
        if (rootRef.current?.dataset.mode === 'edit') return;

        focusAdjacentWhenReady();
      }, 0);
    },
    [focusAdjacentWhenReady, save]
  );

  const handlePanelTab = (event: KeyboardEvent<HTMLElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    const panel = panelRef.current;
    const target = event.target;
    if (!panel || !(target instanceof HTMLElement)) return;

    const tabStops = getTabStops(panel);
    const boundary = event.shiftKey ? tabStops.at(0) : tabStops.at(-1);
    if (!boundary || boundary !== target) return;

    if (event.defaultPrevented && document.activeElement !== boundary) return;

    event.preventDefault();
    event.stopPropagation();
    saveAndFocusAdjacent(event.shiftKey);
  };

  useEffect(() => {
    if (!isEdit || !isSingleSelect) return;

    const handleSelectTab = (event: globalThis.KeyboardEvent) => {
      if (
        event.key !== 'Tab' ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }

      const backwards = event.shiftKey;

      if (!isOwnEditorTarget(event.target)) return;

      if (!hasSelectFooter) {
        event.preventDefault();
        saveAndFocusAdjacent(backwards, true);

        return;
      }

      selectTabTimerRef.current = setTimeout(() => {
        selectTabTimerRef.current = setTimeout(() => {
          selectTabTimerRef.current = null;

          if (
            selectOpenRef.current ||
            rootRef.current?.dataset.mode !== 'edit'
          ) {
            return;
          }

          saveAndFocusAdjacent(backwards, true);
        }, 0);
      }, 0);
    };

    document.addEventListener('keydown', handleSelectTab, true);

    return () => {
      document.removeEventListener('keydown', handleSelectTab, true);

      if (selectTabTimerRef.current !== null) {
        clearTimeout(selectTabTimerRef.current);
        selectTabTimerRef.current = null;
      }
    };
  }, [
    hasSelectFooter,
    isEdit,
    isOwnEditorTarget,
    isSingleSelect,
    saveAndFocusAdjacent,
  ]);

  const handlePanelKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.nativeEvent.isComposing) return;

    if (event.key === 'Tab') {
      handlePanelTab(event);

      return;
    }

    if (event.defaultPrevented) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancel();

      return;
    }

    if (event.key !== 'Enter') return;

    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    if (
      target.closest(
        'button, input[type="button"], input[type="submit"], input[type="reset"], [role="button"]'
      )
    ) {
      return;
    }

    if (
      target instanceof HTMLTextAreaElement &&
      !event.ctrlKey &&
      !event.metaKey
    ) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    save();
  };

  const editor = selectElement
    ? cloneElement(selectElement, {
        isOpen: selectOpen,
        onOpenChange: (nextOpen) => {
          const hadSelectionAction = selectActionRef.current;
          selectActionRef.current = false;

          selectElement.props.onOpenChange?.(nextOpen);
          selectOpenRef.current = nextOpen;
          setSelectOpen(nextOpen);

          // Selecting an already selected option closes the dropdown without
          // onChange. Commit through the common path unless a selection or an
          // outside interaction has already requested the view mode.
          if (
            isSingleSelect &&
            !nextOpen &&
            hadSelectionAction &&
            requestedModeRef.current !== 'view'
          ) {
            commit();
          }
        },
        slotProps: {
          ...selectElement.props.slotProps,
          popover: {
            ...selectElement.props.slotProps?.popover,
            popoverRef: selectPopoverRef,
            ...(isSingleSelect && {
              anchorRef: rootRef,
              size:
                editModeWidth ??
                (rootRef.current?.offsetWidth || anchorSize.width || 'auto'),
            }),
          },
        },
      })
    : renderedEditor;

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the keyboard path lives on the inner role="button" view; the host handler only delegates clicks from the label and panel chrome
    <div
      data-slot="inline-edit"
      data-mode={mode}
      data-save-status={saveStatus}
      data-interactive={hasInteractiveContent || undefined}
      data-editor={isSingleSelect ? 'select' : undefined}
      data-disabled={isDisabled || undefined}
      className={clsx(s.base, label ? s.withLabel : undefined, className)}
      onClick={handleRootClick}
      {...other}
      ref={rootMergedRef}
    >
      <span
        className={utilClasses.hideVisually}
        role="status"
        aria-live="polite"
      >
        {saveStatus === 'pending' || saveStatus === 'progress'
          ? stringFormatter.format('saving')
          : saveStatus === 'error'
            ? stringFormatter.format('saveFailed')
            : ''}
      </span>
      {label && (
        <div className={s.label} id={labelId}>
          {label}
        </div>
      )}
      <div
        className={s.viewContainer}
        data-slot="inline-edit-view-container"
        ref={hasLabel ? anchorRef : undefined}
      >
        <div
          className={s.viewContent}
          data-edit-trigger=""
          role={hasInteractiveContent ? undefined : 'button'}
          tabIndex={
            hasInteractiveContent ? undefined : isEdit || isDisabled ? -1 : 0
          }
          aria-expanded={hasInteractiveContent ? undefined : isEdit}
          aria-disabled={!hasInteractiveContent && (isDisabled || undefined)}
          aria-label={
            hasInteractiveContent
              ? undefined
              : ariaLabel || stringFormatter.format('edit')
          }
          onKeyDown={hasInteractiveContent ? undefined : handleViewKeyDown}
          ref={viewRef}
        >
          {renderView(displayedValue)}
        </div>
        {hasInteractiveContent && !isEdit && !isDisabled && (
          <div
            aria-expanded="false"
            aria-label={ariaLabel || stringFormatter.format('edit')}
            className={clsx(s.focusAnchor, utilClasses.hideVisually)}
            data-slot="inline-edit-focus-anchor"
            data-edit-trigger=""
            role="button"
            tabIndex={0}
            onKeyDown={handleViewKeyDown}
            ref={focusAnchorRef}
          />
        )}
        {menu && !isEdit && (
          // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the group only isolates nested menu events from the root click delegate
          <div
            aria-label={menuAriaLabel}
            className={s.menuMask}
            data-slot="inline-edit-menu"
            role="group"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <div className={s.menuFade} />
            <div
              className={s.menuContainer}
              data-slot="inline-edit-menu-container"
            >
              <div className={s.menu} data-slot="inline-edit-menu-button">
                {menu}
              </div>
            </div>
          </div>
        )}
      </div>
      {saveStatus === 'progress' && (
        <span
          aria-label={stringFormatter.format('saving')}
          className={utilClasses.hideVisually}
          data-slot="inline-edit-save-progress"
          role="progressbar"
        />
      )}
      {saveStatus === 'error' && saveErrorContext && renderSaveError && (
        <div className={s.saveError} data-slot="inline-edit-save-error">
          {renderSaveError(saveErrorContext)}
        </div>
      )}
      <Popover
        ref={panelMergedRef}
        data-slot="inline-edit-panel"
        data-editor={isSingleSelect ? 'select' : undefined}
        isOpen={isEdit}
        onOpenChange={(open) => {
          if (!open && !ignoreScrollCloseRef.current) save();
        }}
        anchorRef={anchorRef}
        className={s.panel}
        style={
          {
            '--kbq-inline-edit-panel-shadow': panelShadow,
          } as CSSProperties
        }
        shouldCloseOnInteractOutside={shouldCloseOnInteractOutside}
        size={editModeWidth ?? (anchorSize.width || 'auto')}
        offset={-anchorSize.height}
        placement="bottom start"
        shouldFlip={false}
        containerPadding={0}
        hideArrow
        hideCloseButton
        isNonModal
        disableFocusManagement
        disableExitOnEscapeKeyDown
        slotProps={{
          backdrop: { hidden: true },
          container: {
            'data-slot': 'inline-edit-panel-container',
            className: s.panelContainer,
          } as ComponentPropsWithRef<'div'> & DataAttributeProps,
          dialog: {
            'aria-label':
              ariaLabel ||
              (hasLabel ? undefined : stringFormatter.format('edit')),
            'aria-labelledby': hasLabel && !ariaLabel ? labelId : undefined,
            'data-slot': 'inline-edit-dialog',
            className: s.panelDialog,
            onKeyDown: handlePanelKeyDown,
            onPointerDownCapture: handlePanelPointerDownCapture,
          },
        }}
      >
        <div
          className={s.controlContainer}
          data-slot="inline-edit-control"
          data-invalid={isInvalid || undefined}
          ref={controlContainerRef}
        >
          {editor}
        </div>
        {showActions && (
          <div
            className={s.actionButtons}
            data-slot="inline-edit-action-buttons"
            role="group"
          >
            <div
              className={s.actionButton}
              data-slot="inline-edit-action-button"
            >
              <Button
                aria-label={stringFormatter.format('save')}
                variant="contrast-filled"
                onlyIcon
                startIcon={<IconCheck16 />}
                onPress={() => save()}
              />
            </div>
            <div
              className={s.actionButton}
              data-slot="inline-edit-action-button"
            >
              <Button
                aria-label={stringFormatter.format('cancel')}
                variant="fade-contrast-filled"
                onlyIcon
                startIcon={<IconXmark16 />}
                onPress={cancel}
              />
            </div>
          </div>
        )}
      </Popover>
      {isEdit && isInvalid && !hideTooltipOnError && (
        <Tooltip
          data-slot="inline-edit-validation-tooltip"
          anchorRef={controlContainerRef}
          isOpen={validationTooltipVisible}
          placement={validationTooltipPlacement}
          variant="error"
          hideArrow
        >
          {validationError}
        </Tooltip>
      )}
    </div>
  );
}

const InlineEditRenderForward = forwardRef(InlineEditRender);

function InlineEditWithPreset<T>(
  props: InlineEditRenderProps<T>,
  ref: Ref<ComponentRef<'div'>>
) {
  const {
    children,
    compareWith = Object.is,
    renderView: renderViewProp,
    renderEdit: renderEditProp,
    ...rest
  } = props;

  const [preset, setPreset] = useState<InlineEditPresetRegistration<T> | null>(
    null
  );

  const [childrenSettled, setChildrenSettled] = useState(false);

  useLayoutEffect(() => {
    setChildrenSettled(true);
  }, [children]);

  const registerPresetImpl = useCallback(
    (registration: InlineEditPresetRegistration<T>) => {
      setPreset(registration);

      return () => {
        setPreset((current) => (current === registration ? null : current));
      };
    },
    []
  );

  const presetContext = useMemo(
    () => ({
      registerPreset(registration: InlineEditPresetRegistration<unknown>) {
        return registerPresetImpl(
          registration as InlineEditPresetRegistration<T>
        );
      },
      compareWith,
    }),
    [compareWith, registerPresetImpl]
  );

  const awaitingPreset = Boolean(children) && !preset && !childrenSettled;

  return (
    <InlineEditPresetProvider
      value={presetContext as InlineEditPresetContextValue}
    >
      {children}
      {!awaitingPreset && (
        <InlineEditRenderForward
          {...({
            ...rest,
            renderView: renderViewProp,
            renderEdit: renderEditProp,
            compareWith,
            preset,
          } as InlineEditInnerProps<unknown>)}
          ref={ref}
        />
      )}
    </InlineEditPresetProvider>
  );
}

const InlineEditRoot = forwardRef(InlineEditWithPreset);

InlineEditRoot.displayName = 'InlineEdit';

export const InlineEdit = Object.assign(InlineEditRoot as InlineEditComponent, {
  Placeholder: InlineEditPlaceholder,
  Text: InlineEditText,
  Textarea: InlineEditTextarea,
  Select: InlineEditSelect,
  Date: InlineEditDate,
  DateTime: InlineEditDateTime,
});
