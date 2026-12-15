import type {
  CSSProperties,
  KeyboardEventHandler,
  MouseEventHandler,
  ReactElement,
  ReactNode,
  RefObject,
} from 'react';

import type { DataAttributeProps, FocusableElement } from '@koobiq/react-core';

import type { PopoverPropPlacement } from '../Popover';

/** Unique identifier of an application or a site. Compared strictly. */
export type AppSwitcherId = string | number;

/** An application row or a synthetic group of applications in `AppSwitcher`. */
export type AppSwitcherApp = {
  /** Unique identifier of the application or synthetic group. */
  id: AppSwitcherId;
  /** Displayed name of the application or group. */
  name: string;
  /** Groups applications with the same truthy type when their count exceeds the grouping threshold. */
  type?: string | number;
  /** Secondary text displayed under the name; participates in search. */
  caption?: string;
  /** URL opened when the application row is activated. */
  link?: string;
  /** Inline SVG markup of the icon. */
  icon?: string;
  /** Path or URL of the fallback icon image. */
  iconSrc?: string;
  /** Applications nested inside a synthetic or custom group. */
  aliases?: readonly AppSwitcherApp[];
};

/** A deployment site with its applications in `AppSwitcher`. */
export type AppSwitcherSite = {
  /** Unique identifier of the site. */
  id: AppSwitcherId;
  /** Displayed name of the site. */
  name: string;
  /** Status label rendered as a badge next to the site name. */
  status?: string;
  /** Original applications belonging to the site. */
  apps: readonly AppSwitcherApp[];
};

/**
 * Reducer that assigns an application to a group.
 * Called once per application with fresh working collections.
 */
export type AppSwitcherGroupBy = (
  app: AppSwitcherApp,
  groups: Record<string, AppSwitcherApp>,
  untyped: AppSwitcherApp[]
) => void;

/** Localizable user-facing strings of `AppSwitcher`. */
export type AppSwitcherStrings = {
  /** Placeholder of the search input. */
  searchPlaceholder: string;
  /** Message shown when no application matches the query. */
  searchEmptyResult: string;
  /** Heading above the other sites in multi-site mode. */
  sitesHeader: string;
  /** Accessible name of the search clear button. */
  clearSearch: string;
};

/** Resolved placement and viewport/overflow-clipping state of an `AppSwitcher` panel. */
export type AppSwitcherPlacementInfo = {
  /** Resolved physical side of the panel relative to its anchor. */
  side: 'top' | 'right' | 'bottom' | 'left';
  /** Logical cross-axis alignment policy before any cross-axis fit shift. */
  alignment: 'start' | 'center' | 'end';
  /** Whether the trigger's border box is partially or fully clipped by the viewport or an overflow-clipping ancestor. CSS `clip-path` shapes are not measured. */
  isTriggerClipped: boolean;
  /** Whether the trigger's border box does not intersect the viewport or an overflow-clipping ancestor. */
  isTriggerOutside: boolean;
  /** Whether the panel's border box is partially or fully clipped by the viewport or an overflow-clipping ancestor. CSS `clip-path` shapes are not measured. */
  isPanelClipped: boolean;
  /** Whether the panel's border box does not intersect the viewport or an overflow-clipping ancestor. */
  isPanelOutside: boolean;
};

/** Props passed to the `control` render function to bind the trigger element. */
export type AppSwitcherControlProps = {
  /** Ref callback that must be attached to the focusable trigger element. */
  ref: (element: FocusableElement | null) => void;
  /** Click handler that toggles the panel. */
  onClick: MouseEventHandler<FocusableElement>;
  /** Keyboard handler for trigger activation. */
  onKeyDown: KeyboardEventHandler<FocusableElement>;
  /** Set to the panel's expanded state. */
  'aria-expanded'?: boolean;
  /** Set when the switcher is disabled. */
  'aria-disabled'?: boolean;
  /** Set when the panel is open. */
  'data-open'?: boolean;
  /** Set when the switcher is disabled. */
  'data-disabled'?: boolean;
};

/** Render function for the switcher trigger. */
export type AppSwitcherPropControl = (
  props: AppSwitcherControlProps,
  state: { isOpen: boolean }
) => ReactElement;

/** Input props of the `AppSwitcher` component. */
export type AppSwitcherBaseProps = {
  /** If `true`, the panel is shown. */
  isOpen?: boolean;
  /** The initial open state when uncontrolled. */
  defaultOpen?: boolean;
  /** If `true`, the switcher is disabled and the panel is closed. */
  isDisabled?: boolean;
  /** Handler called when the open state is requested to change. */
  onOpenChange?: (isOpen: boolean) => void;
  /** Deployment sites with their original applications. */
  sites?: readonly AppSwitcherSite[];
  /** Custom reducer used to group applications instead of grouping by `type`. */
  groupBy?: AppSwitcherGroupBy;
  /** Render function of the focusable trigger element. */
  control: AppSwitcherPropControl;
  /**
   * Placement of the root panel relative to the trigger.
   * @default 'bottom start'
   */
  placement?: PopoverPropPlacement;
  /**
   * Distance in pixels between the trigger and the panel.
   * @default 8
   */
  offset?: number;
  /** Handler called with the resolved placement and viewport/overflow-clipping info on first layout per open and when it changes. CSS `clip-path` shapes are not measured. */
  onPlacementChange?: (info: AppSwitcherPlacementInfo) => void;
  /** External scroll containers that close the switcher when scrolled. */
  scrollContainerRefs?: readonly RefObject<HTMLElement | null>[];
  /** Partial overrides for the localized strings. */
  strings?: Partial<AppSwitcherStrings>;
  /** Tooltip content composed on the same trigger. */
  tooltip?: ReactNode;
  /**
   * Container element for the panel portal.
   * @default document.body
   */
  portalContainer?: Element;
  /** Additional CSS class for the root panel. */
  className?: string;
  /** Inline styles for the root panel. */
  style?: CSSProperties;
  /** Unique identifier for testing purposes. */
  'data-testid'?: string | number;
  /** Controlled selected site. `null` represents an explicit empty selection. */
  selectedSite?: AppSwitcherSite | null;
  /** Initial selected site when uncontrolled. */
  defaultSelectedSite?: AppSwitcherSite;
  /** Handler called with the original site when a site is picked in a flyout. */
  onSelectedSiteChange?: (site: AppSwitcherSite) => void;
  /** Controlled selected application. `null` represents an explicit empty selection. */
  selectedApp?: AppSwitcherApp | null;
  /** Initial selected application when uncontrolled. */
  defaultSelectedApp?: AppSwitcherApp;
  /** Handler called with the picked application when an application is picked in a flyout. */
  onSelectedAppChange?: (app: AppSwitcherApp) => void;
} & DataAttributeProps;
