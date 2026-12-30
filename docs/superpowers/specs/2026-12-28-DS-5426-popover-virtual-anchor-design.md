# DS-5426: Popover virtual anchor

## Intent

Let `Popover` position itself against an arbitrary viewport rectangle or point — for example the mouse cursor in a text field or a text selection — without a real trigger DOM element. Omitting the new option must keep today's trigger-based behavior unchanged.

## Scope

- Add one positioning prop to `Popover` and route it through the existing React Aria positioning pipeline.
- Keep `placement`, `offset`, `crossOffset`, flipping/pushing at viewport edges, arrow alignment, small-trigger alignment and RTL behavior working for the virtual rectangle.
- Add a Storybook story and MDX section, Vitest unit tests, Playwright geometry tests, and the updated API report.
- Out of scope: upgrading the pinned React Aria train, the `DropdownMenu` context menu (DS-5424), cursor-positioned `Tooltip` (DS-5382), and continuously tracking a changing rectangle while the popover stays open.

## Constraints

- The repository pins React Aria 1.16 (`react-aria-components` 1.16.0, `@react-aria/overlays` 3.31.2). `getTargetRect` appeared only in the 1.19 train (`react-aria` 3.50.0).
- In 1.16 `useOverlayPosition` requires a real `targetRef.current` element and measures it with `getBoundingClientRect()`. `useResizeObserver` and the small-trigger hook also require a real `Element`.
- Positioning math (flip, push, offsets, arrow, RTL) stays in React Aria and is not duplicated.
- `PopoverInner` is shared with `Autocomplete`, `DatePicker`, `DropdownMenu`, `InlineEdit` and `AppSwitcher`; the change must be additive for them.

## Approaches

### Upgrade React Aria to ≥ 1.19 and forward `getTargetRect` (not chosen)

Uses React Aria's native override, but bumps the whole pinned release train and needs adaptations in other components. A trial bump 1.16 → 1.22 (PR #521) did not build and broke tests/e2e. `useOverlayPosition` still requires a real target element, so a virtual anchor would remain necessary.

### Internal virtual anchor on current React Aria (chosen)

Render an invisible element that reports the virtual rectangle and feed it to `usePopover` through the existing `triggerRef` path. The public contract mirrors React Aria's `getTargetRect`, so the internals can be swapped to the native option after a future upgrade without changing the API.

## Design

### Public API

Add to `PopoverProps` in `packages/components/src/components/Popover/types.ts`:

```ts
getTargetRect?: () => DOMRectReadOnly | null | undefined;
```

- Overrides the positioning target of `anchorRef` / `control`. With it, a controlled popover can be opened with `isOpen` and neither `anchorRef` nor `control`.
- Returns a viewport-coordinate rectangle (`DOMRect` / `DOMRectReadOnly`), the same coordinate space as `clientX` / `clientY` and `Range.getBoundingClientRect()`. A zero-size rectangle is a point (`new DOMRect(x, y, 0, 0)`).
- Returning `null` or `undefined` falls back to the `anchorRef` or `control` element bounds, as React Aria does.
- The latest callback reference is read on every measurement (open, placement/offset changes, window or overlay resize).
- Not forwarded to the DOM.

### Internal mechanism

When `getTargetRect` is provided, `PopoverInner` renders a hidden `aria-hidden` zero-size `position: absolute` element with `pointer-events: none` inside the overlay portal and uses its ref as `triggerRef` (`targetRef`) for `usePopover` and the Koobiq overlay hooks. On attach, the element's `getBoundingClientRect` is replaced with a delegate that returns the callback result, falling back to `anchorRef` / `controlRef` bounds and finally a zero rectangle. The element exists only to satisfy React Aria's `Element` APIs; it is never painted and never receives pointer events.

The anchor must not be `position: fixed`: when `portalContainer` is a positioned (or transformed/filtered) container, React Aria's `calculatePosition` converts the target rect into container coordinates through the offset-parent chain, and its `fixed` fast path would skip that conversion and displace the overlay by the container's viewport offset. `absolute` keeps the default body portal path unchanged (`isViewportContainer` ignores the node's own position).

When `getTargetRect` is absent, no extra element is rendered and `targetRef` remains `anchorRef || controlRef`, so existing positioning is byte-for-byte on the old path.

Because React Aria and `useSmallTriggerOverlayOffset` / `useOverlayArrowStyle` keep reading `targetRef.current`, a point rectangle naturally goes through the existing small-trigger arrow alignment, and a larger selection rectangle behaves like a normal anchor. RTL and edge flipping require no extra code.

### Files

- `Popover/types.ts`: prop and JSDoc.
- `Popover/PopoverInner.tsx` (+ helper hook under `Popover/` if it keeps the component readable): virtual anchor element and ref delegation.
- `Popover/Popover.module.css`: hidden virtual-anchor class.
- `Popover/Popover.stories.tsx`, `Popover/Popover.mdx`: new "Virtual anchor" story and section; the story opens a controlled popover at a click point.
- `Popover/Popover.test.tsx` (Vitest), `Popover/Popover.e2e.stories.tsx` + `Popover/Popover.e2e.ts` (Playwright geometry tests).
- `tools/public_api_guard/components/Popover.api.md`: regenerated via `pnpm build && pnpm approve-api Popover`.

### Verification

- Unit: virtual point positioning without `anchorRef`/`control`; virtual rectangle alignment; `placement`, `offset`, `crossOffset`; flip at bottom/right edges; null fallback to `anchorRef`; `getTargetRect` wins over `control` positioning while `control` still opens; prop is absent from DOM attributes; existing trigger tests unchanged.
- E2E: assertion-based geometry specs (like the existing small-trigger geometry cases) for a virtual point and a virtual rectangle, including an edge flip and arrow alignment; existing trigger geometry tests stay green.
- Checks: `pnpm vitest run <Popover tests>`, `pnpm type-check`, ESLint/Stylelint/Prettier, relevant Playwright e2e, and API check.
