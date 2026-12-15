# React NotificationCenter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an experimental React notification center with a shared history, unread badge, transient toasts, accessible panel, and pagination.

**Architecture:** A Koobiq-owned store per center feeds React through `useSyncExternalStore` and writes transient messages to the existing toast queue. A shared inline panel owns rendering and paging; the triggered variant adds a React Aria portal, dismissal/focus handling, and component-specific positioning.

**Tech Stack:** React 18/19, TypeScript 6, React Aria via Koobiq re-exports, `@internationalized/date`, CSS Modules, Vitest/Testing Library, Storybook/Playwright.

**Spec:** [Approved React design](../specs/2026-12-14-notification-center-design.md). Behavioral references in the Angular checkout: `openspec/specs/notification-center/spec.md`, `packages/components/notification-center/`, `packages/components/core/common-behaviors/read-state.ts`, `packages/components/core/locales/{en-US,ru-RU}.ts`, and `packages/components/toast/toast.component.ts`. The React design governs deliberate differences; use Angular tests, templates and tokens for remaining details.

## Global Constraints

- Execute in an isolated worktree of `react-components`, not the Angular checkout. Use Node 24 and pnpm 11.28.5 per React `AGENTS.md`; no Angular changes, new overlay/date dependencies, or edits to shared overlay defaults. Do not commit unless authorized; each checkpoint is a proposed independently reviewable commit. Do not push by default.
- `components` imports React Aria only through `@koobiq/react-core` and `@koobiq/react-primitives`. Use `'use client'` for React components/hooks, CSS Modules with logical properties, Koobiq tokens, and the repository's existing package entry points. No independent toast queue or module-global notification state.
- One panel per store; any number of read-only subscribers. The app owns requests, server persistence, polling, error recovery and store retirement. No request on render or SSR.
- Defaults: `hasMore` true; silent mode off; status `info`; trigger placement `end`; `offset` 8 px; `scrolledToBottomOffset` 0 px; tolerance 2 px; dwell strictly greater than 500 ms; badge `''` for zero and `99+` above 99; panel width 400 px when space permits. No arrow or backdrop.
- Supply `en-US` and `ru-RU`. Keep stable Angular `kbq-notification-center-*` and `kbq-notification-item*` test IDs for equivalent parts; use caller `data-testid` on the panel, not Angular CSS selectors. Preserve public React `ToastProvider` behavior for ordinary toasts.
- Run all commands from the React checkout root. Use the repository Docker runner for visual verification and baseline updates; no native screenshot baseline changes. Keep build and Docker runs sequential. Never hand-edit API reports.

## Review Focus

- Data refreshed after local read: omitting `read` cannot reset the badge; explicit `false` can, without synthetic `onRead` (Task 1).
- A timed-out toast can still be animating when its notification ID is reused; late events must not touch the new row (Task 2).
- ISO wall time in a DST gap or fold must not silently land on an arbitrary instant or disagree between SSR and hydration (Task 3).
- Retry clearing bottom error and a scroll event in the same frame must not request the page twice; a successful short page can request again (Task 5).
- A portal whose anchor is clipped by a scroll ancestor must not inherit that ancestor's clipping bounds, and a toast resize must not behave like an external scroll (Tasks 6–7).

---

## File map

All short paths in tasks are relative to `packages/components/src/components/NotificationCenter/` unless identified as repo-relative.

| Owner                  | Files and responsibility                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Store                  | `types.ts` (public contracts), `store.ts` (entry identity, snapshots, commands), `useNotificationCenter.ts` (subscription), `store.test.ts` (state/identity)                                                                                                                                                                                                                                                                      |
| Toast/read integration | `notificationToast.ts` (projection and bridge), `notificationContent.ts` (node/render-function resolution), `notificationToast.test.tsx`; repo-relative `packages/components/src/hooks/useReadInteraction.ts` and `.test.tsx`, `packages/components/src/components/ToastProvider/toastReadHandlers.ts`, `ToastProvider.tsx`, `index.ts`, `components/Toast/Toast.tsx`, `components/ToastRegion/ToastRegion.tsx` in that component |
| Date model             | `notificationDates.ts` and `.test.ts` (parse, group, format), `useNotificationGroups.ts` (zone, locale and memoization)                                                                                                                                                                                                                                                                                                           |
| Shared panel           | `NotificationCenter.tsx`, `NotificationCenterPanel.tsx`, `NotificationCenterHeader.tsx`, `NotificationCenterRow.tsx`, `NotificationCenter.module.css`, `intl.json`, `NotificationCenter.test.tsx`                                                                                                                                                                                                                                 |
| Paging                 | `useNotificationPagination.ts` and `.test.tsx`; integrate into `NotificationCenterPanel.tsx`                                                                                                                                                                                                                                                                                                                                      |
| Trigger and overlay    | `notificationPlacement.ts` and `.test.ts`, `NotificationCenterOverlay.tsx`, `NotificationCenter.trigger.test.tsx`; reuse panel, add overlay integration to `NotificationCenter.tsx`                                                                                                                                                                                                                                               |
| Publication            | `index.ts`, `NotificationCenter.stories.tsx`, `NotificationCenter.mdx`, `NotificationCenter.e2e.stories.tsx`, `NotificationCenter.e2e.ts`, `__screenshots__/`; package component barrel, Storybook Roadmap and API guard config/report                                                                                                                                                                                            |

### Task 1: Immutable notification store and subscription

**Files:** Create `types.ts`, `store.ts`, `useNotificationCenter.ts`, `store.test.ts`.

**Interfaces:** Produces the following public types and functions. Use methods with stable identity suitable for passing directly to `useSyncExternalStore`.

```ts
type NotificationCenterContent =
  ReactNode | ((item: NotificationCenterEntry) => ReactNode);
type NotificationCenterItem = {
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
type NotificationCenterEntry = Readonly<
  NotificationCenterItem & { id: string; read: boolean }
>;
type NotificationCenterDeleteEvent = {
  type: 'item' | 'group' | 'all';
  items: readonly NotificationCenterEntry[];
};
type NotificationCenterStoreOptions = {
  initialItems?: readonly NotificationCenterItem[];
  onRead?: (item: NotificationCenterEntry) => void;
  onDelete?: (event: NotificationCenterDeleteEvent) => void;
  onReload?: () => void;
  onNextPage?: () => void;
};
type NotificationCenterSnapshot = Readonly<{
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
type NotificationCenterStore = {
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
// Public from Task 2; Task 1 implements the underlying store.
declare function createNotificationCenterStore(
  options?: NotificationCenterStoreOptions
): NotificationCenterStore;
declare function useNotificationCenter(
  store: NotificationCenterStore
): NotificationCenterSnapshot;
```

Private store construction: `createStore(options?: NotificationCenterStoreOptions, toast?: NotificationToastBridge): NotificationCenterStore`; `NotificationToastBridge` is `{ show(item: NotificationCenterEntry, lifecycle: { onRead(): void; onClose(): void }): string | null; close(key: string): void }`. Internal accessor `getStoreActions(store): { canRequestNextPage: boolean; requestNextPage(): void; requestReload(): void; readAndRemove(item: NotificationCenterEntry): void }`. The last action removes the captured entry, not whatever currently shares its ID; publish once and emit `onRead` (only on transition) then `onDelete`. For standalone `markRead` and delete commands, callbacks also run after snapshot publication.

- [ ] **Write the failing tests:** `defaults and subscribes without mutating inputs` (`Object.freeze` inputs, initial `lastRead === null`, `hasMore === true`, no initial emission); `formats 0, 99 and 100 unread` (expect `['', '99', '99+']`); `isolates two stores even with equal IDs`; `keeps references and IDs through duplicate pushes, reordering and replacement` (include a new item claiming an existing generated ID). Assert original snapshots and unaffected entry references are unchanged. Test absent single/group/all removal emits nothing, stale group cannot delete a new `n1` but can delete a still-live group member, and callback payload/order survives a callback issuing another command. Test `dispose` only notifies an empty snapshot once, then ignores commands and removes subscriptions, without a delete event. Pin the refresh behavior with this case:

  ```ts
  it('preserves a read on ordinary refresh', () => {
    const item = { id: 'n1', date: '2025-10-01' };
    const onRead = vi.fn();
    const store = createStore({ initialItems: [item], onRead });
    store.markRead('n1');
    store.replaceItems([{ ...item }]);
    expect(store.getSnapshot().items[0]?.read).toBe(true);
    expect(store.getSnapshot().unreadCount).toBe('');
    store.replaceItems([{ ...item, read: false }]);
    expect(store.getSnapshot().unreadCount).toBe('1');
    expect(onRead).toHaveBeenCalledTimes(1);
  });
  ```

- [ ] **Verify red:** Run `pnpm exec vitest run NotificationCenter/store.test.ts`; expect missing store module or failed assertions.
- [ ] **Implement:** Implement `createStore`, `getStoreActions`, `useNotificationCenter` and the types above. Normalize reference matches before explicit-ID matches; reserve new explicit IDs before generation. Track entry lifetimes separately from public IDs (weak lookup from snapshots to entry tokens) and guard every toast callback against its specific lifetime and current handle. Close and detach removed entries' handles without marking them read; clear before any user callback can reenter. Never read a browser global to initialize a store or snapshot.
- [ ] **Verify green:** Run `pnpm exec vitest run NotificationCenter/store.test.ts`; expect PASS, including store creation with no DOM and a stable snapshot passed to the hook on the server.
- [ ] **Checkpoint:** Review state and subscription tests; if committing is authorized, `feat(components): add notification center store`.

### Task 2: Connect the existing toasts and share read interaction

**Files:** Create `notificationContent.ts`, `notificationToast.ts`, `notificationToast.test.tsx`. In `packages/components/src/`, create `hooks/useReadInteraction.ts` and `hooks/useReadInteraction.test.tsx`; add `components/ToastProvider/toastReadHandlers.ts` and update `components/ToastProvider/{ToastProvider.tsx,index.ts,components/Toast/Toast.tsx,components/ToastRegion/ToastRegion.tsx}`.

**Interfaces:** Consumes `createStore` and `NotificationToastBridge` (Task 1). Produces `createNotificationCenterStore(options?: NotificationCenterStoreOptions): NotificationCenterStore` in `notificationToast.ts`; `resolveNotificationContent(content: NotificationCenterContent, item: NotificationCenterEntry): ReactNode`; `useReadInteraction(onRead?: () => void): Pick<HTMLAttributes<HTMLElement>, 'onClick' | 'onPointerEnter' | 'onPointerLeave' | 'onFocus' | 'onBlur'>`. Internal seam: `addReadableToast(content: ToastContentProps & ToastOptions, onRead: () => void): string | null` in `ToastProvider.tsx`, not exported from its barrel. `getToastReadHandler(content: ToastContentProps): (() => void) | undefined` reads a private association on the exact queued content object. Mark the existing toast region `data-slot="toast-region"` for layout observation without coupling to generated CSS class names.

- [ ] **Red:** Test dwell at 500/501 ms, a pointer-to-focus handoff at 400 ms with blur at 600 ms (no read), and focus moving within descendants without ending dwell. With a real `ToastProvider`, assert initial/replaced items produce no toasts, silent push enters history without a toast, a regular push shows one toast, and clicking or explicitly dismissing it marks only that entry once. At the existing queue timeout, assert the entry remains unread and read count is zero. Retain an exiting toast, remove its entry and reuse the ID, dispatch a late click and assert the new entry stays unread. Test that `dispose()` never closes another store's toasts and that refreshing the history title/actions does not update the toast. Run `pnpm exec vitest run notificationToast.test.tsx useReadInteraction.test.tsx`; expect missing bridge or failing read assertions.
- [ ] **Green:** Map status, caption, title, action and icon to `toast.add` semantics; do not map center-only `content`. Register the optional read callback before enqueueing, without exposing it through `toast.add`'s public inferred type. Compose native/React Aria event props, ignore touch hover, explicitly handle the close control before its queue operation, and guard against duplicate delivery. A toast exit or missing queue never creates a read or a delayed replay. Keep the existing default timeout policy and `getToastQueue` / `ToastProvider` / `toast` exports. Run `pnpm exec vitest run notificationToast.test.tsx useReadInteraction.test.tsx NotificationCenter/store.test.ts ToastProvider`; expect all selected suites to pass.
- [ ] **Checkpoint:** Verify the public toast signature is unchanged; if authorized, `feat(components): connect notification history to toast interactions`.

### Task 3: Dates, grouping, and locale-ready formatting

**Files:** Create `notificationDates.ts`, `notificationDates.test.ts`, `useNotificationGroups.ts`; extend `types.ts` with `NotificationCenterDateParser = (raw: string, timeZone: string) => Date | null`.

**Interfaces:** `parseNotificationDate(value: string | Date, timeZone: string, parseDate?: NotificationCenterDateParser): ParsedNotificationDate` returns `{ dayKey: string; instant: number | null; raw: string }`. `groupNotifications(entries: readonly NotificationCenterEntry[], options: { locale: string; timeZone: string; parseDate?: NotificationCenterDateParser; now: Date }): readonly NotificationDayGroup[]`; each group has `{ id: string; title: string; rows: readonly { item: NotificationCenterEntry; time: string }[] }`. `useNotificationGroups(entries, options: { timeZone?: string; parseDate?: NotificationCenterDateParser }): readonly NotificationDayGroup[]` obtains the locale from React `Provider` and caches parser results separately from strings. Use the same parsed value for row time and sort/grouping.

- [ ] **Red:** Name a test `groups two scrambled days and sorts ties stably`: entries 2 Oct/15:00, 1 Oct/12:00, 2 Oct/12:00, 1 Oct/15:00, interleaved invalid `garbage`; expect `[2 Oct: 15:00, 12:00; 1 Oct: 15:00, 12:00; garbage: '']`, with seven-days-apart same weekdays in separate groups. `2025-10-01` stays Oct 1 in `America/Los_Angeles`; Oct 1 dates group consistently with zoned timestamps. For `America/New_York`, `2025-03-09T02:30` is invalid, and `2025-11-02T01:30` resolves to `2025-11-02T05:30:00Z`. Check invalid Gregorian date `2025-02-29`, `Invalid Date`, custom SQL parsing with explicit zone, `00:00` not `24:00`, and group headings changing ru→en with unchanged IDs. Fix `now` to `2025-10-08T12:00:00Z` for current/previous-year assertions. Run `pnpm exec vitest run notificationDates.test.ts`; expect failure before the helper exists.
- [ ] **Implement:** Use `@internationalized/date` to validate ISO and resolve wall time (compare round-trips for gap detection; choose earlier for a fold), and `Intl` for Gregorian day keys, long headings and `h23` time. Prefix valid and raw keys separately; use stable sort and put all invalid groups last. For omitted zone use UTC for server/first hydration render, then resolve the browser zone; explicit zone is deterministic at both stages. Recompute time zone dependent parsing and locale-dependent formatting separately.
- [ ] **Verify green:** Run `pnpm exec vitest run notificationDates.test.ts`; expect the complete matrix to pass.
- [ ] **Checkpoint:** If authorized, `feat(components): group notification history by local day`.

### Task 4: Inline panel, rows, header, and localizations

**Files:** Create `NotificationCenter.tsx`, `NotificationCenterPanel.tsx`, `NotificationCenterHeader.tsx`, `NotificationCenterRow.tsx`, `NotificationCenter.module.css`, `intl.json`, `NotificationCenter.test.tsx`; add `NotificationCenterStrings` and `NotificationCenterProps` base to `types.ts`.

**Interfaces:** Inline public base props: `{ store: NotificationCenterStore; panelHeight?: string; disableAnimations?: boolean; strings?: Partial<NotificationCenterStrings>; timeZone?: string; parseDate?: NotificationCenterDateParser; scrolledToBottomOffset?: number; className?: string; style?: CSSProperties; 'data-testid'?: string | number }`. Export a `forwardRef<HTMLDivElement, NotificationCenterProps>` with `.displayName`. `NotificationCenterPanel` is a private `forwardRef<HTMLDivElement, NotificationCenterPanelProps>`; its props are the base props plus `{ panelId?: string; onClose?: () => void; bellRef?: Ref<HTMLButtonElement> }`. It renders a labelled dialog and only shows the close button when `onClose` exists. `NotificationCenterHeader` receives `{ titleId: string; strings: NotificationCenterStrings; silentMode: boolean; hasItems: boolean; bellRef?: Ref<HTMLButtonElement>; onSilentModeChange(value: boolean): void; onRemoveAll(): void; onClose?: () => void }`. `NotificationCenterRow` receives `{ item: NotificationCenterEntry; time: string; strings: NotificationCenterStrings; onRead(): void; onRemove(): void }`. `useNotificationGroups`, `resolveNotificationContent`, `useReadInteraction` and `getStoreActions` come from Tasks 1–3.

- [ ] **Red:** `renders and localizes the inline panel without moving focus` (ru→en, override just heading, check delete labels, tooltip label distinct from accessible remove-all name, accessible named controls). Assert persistent status DOM element priority as flags are combined (`errorMode > loadingMode > loadingMore > loadMoreErrorMode > empty`), and delete-all stays visible over full errors/loader with existing entries. Click full retry: one `onReload`, still error. Assert `icon={false}` renders no wrapper, custom render content receives the normalized item and no-title row has no unread/time; title click and row action mark once. Append same-day notification and assert earlier row is the same DOM node. Delete the last row of three one-row groups and assert focus reaches the second row's delete action; delete all and assert focus on the list. Assert `axe.run` returns no non-layout violations against populated and empty panels under real timers. Run `pnpm exec vitest run 'NotificationCenter/NotificationCenter.test.tsx'`; expect the new panel assertions to fail.
- [ ] **Green:** Localize via `useLocalizedStringFormatter` with `en-US`/`ru-RU` copy from the referenced Angular sections. `NotificationCenterStrings` contains `notifications`, `remove`, `removeAll`, `doNotDisturb`, `showPopUpNotifications`, `noNotifications`, `failedToLoadNotifications`, `repeat`, `loadingMore`, `unread`, `close`, and `removeAllLabel` (a11y `removeAll`; en `Remove all`, vs tooltip `Delete all`). Compose `Menu` single selection, `Tooltip`, `IconButton`, `IconItem`, `Divider` and labelled `ProgressSpinner`; status icon choices match Angular. Use stable IDs from spec §Test ids, sticky day headers, one scroll viewport, and CSS opacity/pointer-events (not `display: none` or disabled) for hidden delete controls. Constrain the 400 px inline size to available space. Expose `--kbq-notification-center-popover-height` as a CSS override; a nonempty `panelHeight` sets it inline, clearing the prop removes the inline override, and the fallback is `100vh` (subtract `--kbq-size-5xl` in popover mode). Keep the unread announcement separate from hidden time and reserve a fixed end slot. Implement capture of deletion index before dispatch and restore focus after the committed deletion; `preventScroll` plus list-local scroll if a sticky header hides the target. For inline SSR, verify render and hydration of the same initial panel with no opening or focus side effects. Run the same suite; expect PASS.
- [ ] **Checkpoint:** If authorized, `feat(components): render inline notification history`.

### Task 5: Pagination without duplicate requests

**Files:** Create `useNotificationPagination.ts`, `useNotificationPagination.test.tsx`; update `NotificationCenterPanel.tsx` and `NotificationCenter.module.css`.

**Interfaces:** `isNearEnd(metrics: Pick<HTMLElement, 'scrollHeight' | 'scrollTop' | 'clientHeight'>, offset: number): boolean`. `useNotificationPagination(options: { listRef: RefObject<HTMLDivElement | null>; store: NotificationCenterStore; snapshot: NotificationCenterSnapshot; offset: number; disableAnimations: boolean }): { onScroll(): void; retry(): void }`. Hook lifetime is the mounted panel, not the store. Consumes Task 1 actions and Task 4 list.

- [ ] **Write the failing tests:** `measures only laid-out lists`: height 0 is false; with offset 0 a 2 px gap is true and 5 px false; a 50 px gap with 100 px offset is true. `requests a short first page and a short follow-up after loading settles`: one initial request; no additional request while loading, then one after a successful short page; no emissions for `hasMore=false`, full loader/error, bottom loading/error, missing handler, or a repeated measurement with no state/threshold change. `retries once despite same-frame scroll and commit`: error clears, focus is the list, request count increases by one. Test fresh bottom-flag transitions call `scrollTo` with the list's end; initial true, flag clearing, and unmasking error do not; reduced motion uses instant behavior. Unmount before queued measure and expect no callback.

  ```ts
  expect(isNearEnd({ clientHeight: 0, scrollHeight: 0, scrollTop: 0 }, 0)).toBe(
    false
  );
  expect(
    isNearEnd({ clientHeight: 200, scrollHeight: 300, scrollTop: 98 }, 0)
  ).toBe(true);
  expect(
    isNearEnd({ clientHeight: 200, scrollHeight: 300, scrollTop: 95 }, 0)
  ).toBe(false);
  expect(
    isNearEnd({ clientHeight: 200, scrollHeight: 300, scrollTop: 50 }, 100)
  ).toBe(true);
  ```

- [ ] **Verify red:** Run `pnpm exec vitest run useNotificationPagination.test.tsx`; expect failures before the hook exists.
- [ ] **Implement:** Coalesce layout/scroll work after commit and use a snapshot/threshold latch for requests (new relevant commit or leaving and reentering the threshold can rearm it). Retry claims the clearing commit before calling the callback. A synchronous callback that sets pending state must not race a second source. Handle new sizes after mount, target only the list for programmatic scroll, and cancel it all on unmount. Extend the panel suite with actual retry integration.
- [ ] **Verify green:** Run `pnpm exec vitest run useNotificationPagination.test.tsx 'NotificationCenter/NotificationCenter.test.tsx'`; expect PASS.
- [ ] **Checkpoint:** If authorized, `feat(components): paginate and retry notification history`.

### Task 6: Geometry for side, popover and pinned placement

**Files:** Create `notificationPlacement.ts`, `notificationPlacement.test.ts`; extend `types.ts` with `notificationCenterPropPlacement = ['start', 'end'] as const`, its derived `NotificationCenterPlacement` and `NotificationCenterPlacementChange`.

**Interfaces:** `resolveNotificationPlacement(options: { anchor: Rect; panel: { width: number; height: number }; viewport: Rect; triggerClip: Rect; panelClip: Rect; direction: 'ltr' | 'rtl'; placement: NotificationCenterPlacement; popoverMode: boolean; offset: number; stickToWindow?: 'top' | 'right' | 'bottom' | 'left'; boundary?: Rect }): { left: number; top: number; change: NotificationCenterPlacementChange }`. `Rect` is `{ left: number; top: number; right: number; bottom: number }`; the event is `{ side: 'start' | 'end' | 'bottom'; alignment: 'center' | 'top' | 'bottom' | 'start' | 'end'; triggerClipped: boolean; triggerOutside: boolean; panelClipped: boolean; panelOutside: boolean }`. `getClippingRect(element: HTMLElement, viewport: Rect): Rect` intersects overflow-clipping ancestors on the axes they clip, using viewport coordinates.

- [ ] **Red:** For the 1200×720 viewport and `{ left: 80, top: 350, right: 120, bottom: 370 }` trigger, a 400×200 `end` panel at 8 px offset fits centered at `(128, 260)`. Move trigger near bottom and near top to assert bottom/top align, respectively; oversized panel takes the largest-visible candidate and clamps. Assert popover center→start→end order, RTL resolves `end` to physical left, and right pin with boundary right 800 resolves left 400 even after viewport resizing. `does not inherit anchor clipping` uses trigger clip narrower than portal clip: trigger clipped true, visible panel clipped false. Run `pnpm exec vitest run notificationPlacement.test.ts`; expect missing helper or assertion failures.
- [ ] **Green:** Implement pure ordered candidate geometry: choose first fully fitting rect, else greatest viewport intersection with order breaking ties, then push into viewport. Pin only the requested axis after computing that candidate. Compute the event from final rectangles and their separate clip bounds; the portal adapter, not this helper, converts viewport coordinates into its containing block if needed. Run the same suite; expect PASS.
- [ ] **Checkpoint:** If authorized, `feat(components): position notification center panels`.

### Task 7: Trigger, portal, nested interactions, and focus

**Files:** Create `NotificationCenterOverlay.tsx`, `NotificationCenter.trigger.test.tsx`; update `NotificationCenter.tsx`, `NotificationCenterPanel.tsx`, `NotificationCenter.module.css` and `types.ts`.

**Interfaces:** Add to `NotificationCenterProps` the overlay options `control?: NotificationCenterControl`, `isOpen?: boolean`, `defaultOpen?: boolean`, `onOpenChange?: (open: boolean) => void`, `isDisabled?: boolean`, `placement?: NotificationCenterPlacement`, `onPlacementChange?: (change: NotificationCenterPlacementChange) => void`, `offset?: number`, `popoverMode?: boolean`, `stickToWindow?: 'top' | 'right' | 'bottom' | 'left'`, `boundaryRef?: RefObject<HTMLElement | null>`, `portalContainer?: Element`, `scrollContainerRefs?: readonly RefObject<HTMLElement | null>[]`. `NotificationCenterControl` is `(props: NotificationCenterControlProps, state: { isOpen: boolean; unreadCount: string }) => ReactElement`; `NotificationCenterControlProps` supplies `Pick<HTMLAttributes<HTMLElement>, 'onClick' | 'onKeyDown'> & { ref: (node: HTMLElement | null) => void; 'aria-expanded': boolean; 'aria-controls'?: string; 'aria-haspopup': 'dialog'; 'aria-disabled'?: true; 'data-open'?: true; 'data-disabled'?: true }`. The consumer provides a single focusable, labelled element and forwards the props/ref; do not make a wrapper trigger. Consumes Task 6 placement and Task 4 panel interface; paging runs only while that panel is mounted.

- [ ] **Red:** `opens on native click but not a synthetic bare button keydown`, `defers Enter/Space on a non-button and cancels that task when disabled or unmounted`, `repeated activation leaves the open overlay unchanged`, and `controlled open prop changes do not emit requests`. Assert one close request on disabling, no stale re-open after re-enable, labelled dialog and matching trigger ARIA ID, focus lands on the bell, close restores focus only if the trigger is focusable, and standalone inline has no trap. Enable `popoverMode` then disable it; assert fallback to chosen `start`/`end`. Change `panelHeight` while open and clear it. Test re-observation of a resized toast: position recomputes but no close or duplicate placement event for unchanged tuple. Test registered external scroll closes, internal list scroll does not, and late observers after unmount never access detached elements. Run `pnpm exec vitest run NotificationCenter.trigger.test.tsx`; expect failures before triggered mode.
- [ ] **Green:** Use the existing React Aria `Overlay` / `useOverlay` / focus APIs through Koobiq re-exports. Keep the silent-mode menu in the parent focus/dismissal boundary even if portaled. Set initial focus in a layout phase with existing input-modality utilities. For Escape, honor `defaultPrevented` and topmost ownership before consuming it; compose with Koobiq `Tooltip`, `Menu` and the enclosing `SidePanel`. Separate document/explicit external scroll handlers from size observers; watch the toast region's mount/resize/unmount without broadcasting a fake scroll. Use the actual trigger and panel clipping ancestors, recalculate on resize/content change/internal scroll, and emit the placement tuple once per open and thereafter on tuple changes. Reuse an existing themed portal layer rather than forcing arbitrary z-index. Run `pnpm exec vitest run NotificationCenter ToastProvider Menu Popover SidePanel Tooltip`; expect changed and neighboring suites to pass.
- [ ] **Checkpoint:** If authorized, `feat(components): add notification center overlay and trigger`.

### Task 8: Publish and prove the browser behavior

**Files:** Create `index.ts`, `NotificationCenter.mdx`, `NotificationCenter.stories.tsx`, `NotificationCenter.e2e.stories.tsx`, `NotificationCenter.e2e.ts`, generated `__screenshots__/{01,02}-{light,dark}.png`. Modify repo-relative `packages/components/src/components/index.ts`, `.storybook/components/Roadmap/data.ts`, `tools/api-extractor/config.json`; generate `tools/public_api_guard/components/NotificationCenter.api.md`.

**Interfaces:** Export `NotificationCenter`, `createNotificationCenterStore`, `useNotificationCenter`, `notificationCenterPropPlacement` and the named public types in earlier tasks (no private helpers, toast handles or entry tokens). Keep the existing three package entry points; use the main entry. Visible stories demonstrate connected trigger/badge/toasts, inline/custom content, locale override, paging/retry and independent stores. Show explicit store creation, silent history without `ToastProvider`, and ownership/`dispose()` outside component cleanup. Use documented React status `experimental`.

- [ ] **Red:** Add hidden `E2E/NotificationCenter` stories `Interaction`, `PanelStates`, and `Popover` with `['!dev', '!manifest']` tags. Import the new component and store locally in the hidden stories so they can run before the public barrel is registered. In `NotificationCenter.e2e.ts` add Playwright assertions: Tab and Shift+Tab loop; real keyboard opens with focus ring, pointer without it; Escape first closes a shown tooltip/menu, then the panel, not an enclosing `SidePanel`; menu item click leaves panel open and toast click closes it; focus returns to trigger; page and opted-in scroll dismiss, real list scroll requests pages; error retry is single and focus stays in panel; reopening with pre-set footer does not jump; reduced motion disables smooth scrolling; deletion retains focus and keeps a focused target clear of sticky headers. Compare actual row/title bounds before/after read and verify the time moves into the dot's slot. Exercise left/right/top/bottom viewport edges, RTL, resizing with a pin, and a custom portal container. With `axe-core`, assert no violations in the populated and empty states. Use `e2eGotoStory` and `e2eScreenshotThemes` for `01` side and `02` popover. Run `pnpm e2e:docker NotificationCenter.e2e.ts`; missing baselines should be the only failures if implementation meets all interactions. Fix any behavioral failure before accepting visuals.
- [ ] **Green:** Register the component in the barrel, the API Extractor components list and the roadmap as experimental. Add MDX/visible stories using the repository Meta/Story/Props/Status blocks. After inspecting the reference layout, run `pnpm e2e:docker NotificationCenter.e2e.ts --update-snapshots` then `pnpm e2e:docker NotificationCenter.e2e.ts`; expect four new baseline images and all filtered cases to pass. Use Storybook preview to check the examples and console; do not use it to create baselines.
- [ ] **API:** Run `pnpm build`, `pnpm approve-api NotificationCenter`, then `pnpm check-api`. Expect only a new NotificationCenter report. Do not approve a ToastProvider report diff to hide an accidental private-seam leak; fix the leak first. Run `pnpm build-storybook` and require that docs plus stories render; inspect any generated changes before staging.
- [ ] **Gates:** Run `pnpm type-check`, `pnpm format:check`, `pnpm lint:js --max-warnings=0`, `pnpm lint:css --max-warnings=0`, and `pnpm exec vitest run`. Expect zero lint warnings, type/test errors and undocumented tracked outputs; report any verified baseline failure separately. On Windows, if the CSS script forwards literal single quotes to Stylelint, use `pnpm exec stylelint "**/*.css" ".storybook/**/*.css" --max-warnings=0` instead. Re-run the filtered Docker suite after fixes affecting visuals or interactions.
- [ ] **Checkpoint:** Review tracked changes for package exports, generated API and screenshot baselines; if authorized, `feat(components): publish experimental notification center`. Stop before push/PR unless separately asked.
