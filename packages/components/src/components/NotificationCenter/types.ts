import type {
  CSSProperties,
  KeyboardEvent,
  MouseEvent,
  ReactElement,
  ReactNode,
  RefObject,
} from 'react';

import type { ToastPropStatus } from '../ToastProvider/types';

export type NotificationCenterContent =
  ReactNode | ((item: NotificationCenterEntry) => ReactNode);

export type NotificationCenterItem = {
  id?: string;
  read?: boolean;
  date: string | Date;
  status?: ToastPropStatus;
  icon?: NotificationCenterContent;
  title?: NotificationCenterContent;
  caption?: NotificationCenterContent;
  content?: NotificationCenterContent;
  actions?: NotificationCenterContent;
};

export type NotificationCenterEntry = Readonly<
  NotificationCenterItem & { id: string; read: boolean }
>;

/**
 * Replaces the default ISO string parser for notification dates.
 * Receives the raw string and the effective IANA display time zone, and
 * returns an absolute `Date` or `null` when the value cannot be parsed.
 */
export type NotificationCenterDateParser = (
  raw: string,
  timeZone: string
) => Date | null;

export type ParsedNotificationDate = {
  /** Stable group key: `date:<yyyy-mm-dd>` for valid dates, `raw:<raw>` otherwise. */
  dayKey: string;
  /** Epoch milliseconds, or `null` when the value could not be parsed. */
  instant: number | null;
  /** Original string, or an ISO string for a valid `Date` (`"Invalid Date"` for an invalid one). */
  raw: string;
};

export type NotificationDayGroup = {
  id: string;
  title: string;
  rows: readonly {
    item: NotificationCenterEntry;
    time: string;
  }[];
};

export const notificationCenterPropPlacement = ['start', 'end'] as const;

/** Logical inline side of the notification panel relative to its trigger. */
export type NotificationCenterPlacement =
  (typeof notificationCenterPropPlacement)[number];

/** Resolved placement and clipping state reported by the notification overlay. */
export type NotificationCenterPlacementChange = {
  /** Resolved side of the panel (`bottom` in popover mode). */
  side: 'start' | 'end' | 'bottom';
  /** Resolved alignment along the cross axis. */
  alignment: 'center' | 'top' | 'bottom' | 'start' | 'end';
  /** Whether the trigger is partially clipped by its clipping bounds. */
  triggerClipped: boolean;
  /** Whether the trigger is completely outside its clipping bounds. */
  triggerOutside: boolean;
  /** Whether the panel is partially clipped by its own clipping bounds. */
  panelClipped: boolean;
  /** Whether the panel is completely outside its own clipping bounds. */
  panelOutside: boolean;
};

export type NotificationCenterDeleteEvent = {
  type: 'item' | 'group' | 'all';
  items: readonly NotificationCenterEntry[];
};

/** Props supplied to the caller-rendered notification trigger. */
export type NotificationCenterControlProps = {
  /** Click handler compatible with native buttons and Koobiq `Button`/`IconButton`. */
  onClick?: (event: MouseEvent<Element, globalThis.MouseEvent>) => void;
  /** Keyboard handler for non-button focusable triggers. */
  onKeyDown?: (event: KeyboardEvent<Element>) => void;
  /** Ref callback for the single focusable trigger element. */
  ref: (node: HTMLElement | null) => void;
  /** Whether the notification panel is currently open. */
  'aria-expanded': boolean;
  /** ID of the open panel, omitted while the panel is closed. */
  'aria-controls'?: string;
  /** Indicates that the trigger opens a dialog. */
  'aria-haspopup': 'dialog';
  /** Present when the notification center is disabled. */
  'aria-disabled'?: true;
  /** Present when the notification panel is open. */
  'data-open'?: true;
  /** Present when the notification center is disabled. */
  'data-disabled'?: true;
};

/** Render prop for a single focusable, labelled trigger element. */
export type NotificationCenterControl = (
  props: NotificationCenterControlProps,
  state: { isOpen: boolean; unreadCount: string }
) => ReactElement;

export type NotificationCenterStoreOptions = {
  initialItems?: readonly NotificationCenterItem[];
  onRead?: (item: NotificationCenterEntry) => void;
  onDelete?: (event: NotificationCenterDeleteEvent) => void;
  onReload?: () => void;
  onNextPage?: () => void;
};

export type NotificationCenterSnapshot = Readonly<{
  items: readonly NotificationCenterEntry[];
  lastRead: NotificationCenterEntry | null;
  unreadCount: string;
  silentMode: boolean;
  loadingMode: boolean;
  errorMode: boolean;
  loadingMore: boolean;
  loadMoreErrorMode: boolean;
  hasMore: boolean;
}>;

export type NotificationCenterStore = {
  getSnapshot(): NotificationCenterSnapshot;
  subscribe(listener: () => void): () => void;
  replaceItems(items: readonly NotificationCenterItem[]): void;
  push(item: NotificationCenterItem): void;
  markRead(id: string): void;
  remove(id: string): void;
  removeGroup(items: readonly NotificationCenterEntry[]): void;
  removeAll(): void;
  hideToast(id: string): void;
  dispose(): void;
  setSilentMode(value: boolean): void;
  setLoadingMode(value: boolean): void;
  setErrorMode(value: boolean): void;
  setLoadingMore(value: boolean): void;
  setLoadMoreErrorMode(value: boolean): void;
  setHasMore(value: boolean): void;
};

/** Localized labels and announcements of the notification center panel. */
export type NotificationCenterStrings = {
  /** Panel heading and accessible dialog name. */
  notifications: string;
  /** Accessible label and tooltip of row and day-group delete buttons. */
  remove: string;
  /** Tooltip of the delete-all button. */
  removeAll: string;
  /** Accessible name and tooltip of the silent-mode switch while silent mode is on. */
  doNotDisturb: string;
  /** Accessible name and tooltip of the silent-mode switch while silent mode is off. */
  showPopUpNotifications: string;
  /** Text of the empty state. */
  noNotifications: string;
  /** Text announced and shown when loading notifications fails. */
  failedToLoadNotifications: string;
  /** Label of the full and bottom retry buttons. */
  repeat: string;
  /** Announcement and accessible spinner label while notifications are loading. */
  loadingMore: string;
  /** Visually hidden marker of an unread row. */
  unread: string;
  /** Accessible name of the close button in overlay mode. */
  close: string;
  /** Accessible name of the delete-all button. */
  removeAllLabel: string;
};

export type NotificationCenterProps = {
  /** Store that owns the notifications, read state and panel flags. */
  store: NotificationCenterStore;
  /**
   * Custom block size of the panel, exposed as
   * `--kbq-notification-center-popover-height`. Empty or undefined restores the default.
   */
  panelHeight?: string;
  /** Disables smooth scrolling and transitions. @default false */
  disableAnimations?: boolean;
  /** Partial string overrides; omitted keys keep following the active locale. */
  strings?: Partial<NotificationCenterStrings>;
  /** IANA time zone used to group and format notification dates. */
  timeZone?: string;
  /** Custom parser replacing the built-in ISO date parser. */
  parseDate?: NotificationCenterDateParser;
  /** Distance in pixels from the bottom of the list at which the next page is requested. @default 0 */
  scrolledToBottomOffset?: number;
  /**
   * Render prop for a single focusable, labelled trigger element.
   * When omitted, the panel renders in place without a portal or focus trap.
   */
  control?: NotificationCenterControl;
  /** Controlled open state of the trigger-attached panel. */
  isOpen?: boolean;
  /** Initial open state of the trigger-attached panel when uncontrolled. @default false */
  defaultOpen?: boolean;
  /** Called once when the user or a dismissal requests an open-state change. */
  onOpenChange?: (open: boolean) => void;
  /** Disables the trigger and closes an open panel. @default false */
  isDisabled?: boolean;
  /** Logical inline side of the panel relative to the trigger. @default 'end' */
  placement?: NotificationCenterPlacement;
  /** Called on first layout of each opening and when the resolved placement tuple changes. */
  onPlacementChange?: (change: NotificationCenterPlacementChange) => void;
  /** Gap in pixels between the trigger and the panel on the main axis. @default 8 */
  offset?: number;
  /** Places the panel below the trigger, ignoring `placement`. @default false */
  popoverMode?: boolean;
  /** Physical edge that pins one axis of the panel against `boundaryRef` or the viewport. */
  stickToWindow?: 'top' | 'right' | 'bottom' | 'left';
  /** Element whose bounds are used for edge pinning instead of the viewport. */
  boundaryRef?: RefObject<HTMLElement | null>;
  /** Container element for the panel portal. @default document.body */
  portalContainer?: Element;
  /** External scroll containers whose scrolling dismisses the open panel. */
  scrollContainerRefs?: readonly RefObject<HTMLElement | null>[];
  /** Additional CSS classes. */
  className?: string;
  /** Inline styles. */
  style?: CSSProperties;
  /** Unique identifier for testing purposes. */
  'data-testid'?: string | number;
};
