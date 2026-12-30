# Popover Virtual Anchor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let `Popover` position against an arbitrary viewport `DOMRect` through a new `getTargetRect` prop, without a trigger element, while keeping current trigger behavior unchanged.

**Architecture:** A small `useVirtualAnchor` hook renders nothing when the prop is absent. When the prop is present, it renders one hidden fixed element whose `getBoundingClientRect` delegates to the latest `getTargetRect()` (falling back to `anchorRef` / `control`, then a zero rect) and passes that element's ref to React Aria's existing `triggerRef`. Placement, flip, offsets, arrow, small-trigger alignment and RTL remain in React Aria 1.16.

**Tech Stack:** React 19, TypeScript 6, React Aria 1.16 (pinned), Vitest 4 + Testing Library, Storybook 10, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-28-DS-5426-popover-virtual-anchor-design.md`

## Global Constraints

- Exact public prop on `PopoverProps`: `getTargetRect?: () => DOMRectReadOnly | null | undefined;` — viewport coordinates, zero-size rect is a point; `null`/`undefined` falls back to `anchorRef` or `control`.
- Do not bump React Aria packages or add dependencies.
- When `getTargetRect` is omitted, render no extra DOM and keep `triggerRef` as `anchorRef || controlRef`.
- `getTargetRect` must not be forwarded to the DOM as an attribute.
- Follow repo conventions: single quotes, 80-column Prettier, logical CSS properties, ESLint/Stylelint zero warnings, no physical style properties in CSS.
- Commands run from `C:\proj\react-components\.claude\worktrees\DS-5426`; dependencies are already installed.
- Commit format: `type(Scope): subject (DS-5426)`.

## Review Focus

- Hidden virtual anchor must never intercept pointer input or be exposed to assistive tech: unit test checks `aria-hidden` and `data-slot`, e2e test checks computed `pointer-events: none` and `visibility: hidden`.
- `getTargetRect` returns `null`/`undefined` (data not ready): falls back to `anchorRef` bounds, and to a zero rect when no anchor or control exists, without throwing — Task 1 unit tests.
- `getTargetRect` combined with `control`: virtual rect positions the overlay while the control still opens it — Task 1 unit test.
- Latest callback is read on each measurement, not a stale first closure — Task 1 rerender unit test.
- Point vs rectangle alignment: zero-size point activates small-trigger alignment (`crossOffset: -17`, `arrowBoundaryOffset: 17`), wide rect does not, and RTL keeps the arrow on the point — Task 1 and Task 3 tests.

---

### Task 1: `getTargetRect` prop, virtual anchor hook, unit tests, API report

**Files:**

- Modify: `packages/components/src/components/Popover/types.ts`
- Create: `packages/components/src/components/Popover/useVirtualAnchor.ts`
- Modify: `packages/components/src/components/Popover/PopoverInner.tsx`
- Modify: `packages/components/src/components/Popover/Popover.module.css`
- Modify: `packages/components/src/components/Popover/Popover.test.tsx`
- Regenerate: `tools/public_api_guard/components/Popover.api.md`

**Interfaces:**

- Produces in `useVirtualAnchor.ts`:
  `useVirtualAnchor(getTargetRect: (() => DOMRectReadOnly | null | undefined) | undefined, fallbackRef: RefObject<Element | null>): { isVirtual: boolean; virtualAnchorRef: RefCallback<HTMLDivElement>; targetRef: RefObject<Element | null> }`.
- Produces internal DOM node `<div data-slot="virtual-anchor" aria-hidden="true" />` rendered inside the overlay portal only when `getTargetRect` is defined.

- [ ] **Step 1: Write failing unit tests**

Append this `describe` inside `describe('Popover', ...)` in `packages/components/src/components/Popover/Popover.test.tsx`:

```tsx
describe('virtual anchor', () => {
  const getLastPopoverOptions = () => {
    const calls = usePopoverSpy.mock.calls;

    return calls[calls.length - 1]?.[0];
  };

  const mockViewport = (width: number, height: number) => {
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(width);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(height);
  };

  const mockRootSize = (width: number, height: number) => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.testid === 'root' ? width : 0;
      }
    );

    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.testid === 'root' ? height : 0;
      }
    );
  };

  it('should position against getTargetRect without anchorRef or control', () => {
    mockViewport(1024, 768);
    mockRootSize(200, 64);
    const rect = new DOMRect(100, 200, 0, 0);

    render(
      <Popover
        {...baseProps}
        isOpen
        placement="bottom"
        getTargetRect={() => rect}
      >
        Popover
      </Popover>
    );

    const target = getLastPopoverOptions().triggerRef.current as Element;

    expect(target).toBeInstanceOf(HTMLElement);
    expect(target).toHaveAttribute('aria-hidden', 'true');
    expect(target).toHaveAttribute('data-slot', 'virtual-anchor');
    expect(target.getBoundingClientRect()).toBe(rect);
    expect(getRoot()).not.toHaveAttribute('gettargetrect');
    expect(getRoot()).toHaveAttribute('data-placement', 'bottom');
    expect(getRoot()).toHaveStyle({ left: '0px', top: '200px' });
  });

  it('should apply placement, offset and crossOffset to the virtual rect', () => {
    mockViewport(1024, 768);
    mockRootSize(200, 64);

    render(
      <Popover
        {...baseProps}
        isOpen
        placement="bottom"
        offset={8}
        crossOffset={16}
        getTargetRect={() => new DOMRect(100, 200, 0, 0)}
      >
        Popover
      </Popover>
    );

    expect(getRoot()).toHaveStyle({ left: '16px', top: '208px' });
  });

  it('should flip away from the viewport edge using the virtual rect', () => {
    mockViewport(1024, 768);
    mockRootSize(200, 64);

    render(
      <Popover
        {...baseProps}
        isOpen
        placement="bottom"
        getTargetRect={() => new DOMRect(560, 750, 0, 0)}
      >
        Popover
      </Popover>
    );

    expect(getRoot()).toHaveAttribute('data-placement', 'top');
    expect(getRoot()).toHaveStyle({ left: '460px', top: '686px' });
  });

  it.each([null, undefined])(
    'should fall back to anchorRef when getTargetRect returns %s',
    (value) => {
      const anchorRef = createRef<HTMLSpanElement>();
      const anchorRect = new DOMRect(40, 60, 80, 24);

      vi.spyOn(
        HTMLElement.prototype,
        'getBoundingClientRect'
      ).mockImplementation(function (this: HTMLElement) {
        if (this.dataset.testid === 'anchor') {
          return anchorRect;
        }

        return createDOMRect(200, 64);
      });

      render(
        <>
          <span data-testid="anchor" ref={anchorRef} />
          <Popover
            {...baseProps}
            isOpen
            anchorRef={anchorRef}
            getTargetRect={() => value}
          >
            Popover
          </Popover>
        </>
      );

      const target = getLastPopoverOptions().triggerRef.current as Element;

      expect(target).not.toBe(anchorRef.current);
      expect(target.getBoundingClientRect()).toBe(anchorRect);
    }
  );

  it('should use a zero rectangle when getTargetRect returns null and no anchor exists', () => {
    render(
      <Popover {...baseProps} isOpen getTargetRect={() => null}>
        Popover
      </Popover>
    );

    const target = getLastPopoverOptions().triggerRef.current as Element;
    const rect = target.getBoundingClientRect();

    expect([rect.x, rect.y, rect.width, rect.height]).toEqual([0, 0, 0, 0]);
  });

  it('should position from getTargetRect while control still opens the popover', async () => {
    const onOpenChange = vi.fn((value) => value);
    const rect = new DOMRect(100, 200, 0, 0);

    render(
      <Popover
        {...baseProps}
        onOpenChange={onOpenChange}
        control={(props) => (
          <Button data-testid="control" {...props}>
            Open
          </Button>
        )}
        getTargetRect={() => rect}
      >
        Popover
      </Popover>
    );

    const control = screen.getByTestId('control');

    await userEvent.click(control);

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(getLastPopoverOptions().triggerRef.current).not.toBe(control);
    expect(
      getLastPopoverOptions().triggerRef.current.getBoundingClientRect()
    ).toBe(rect);
  });

  it('should read the latest getTargetRect callback on every measurement', () => {
    const first = new DOMRect(10, 20, 0, 0);
    const second = new DOMRect(30, 40, 0, 0);
    const { rerender } = render(
      <Popover {...baseProps} isOpen getTargetRect={() => first}>
        Popover
      </Popover>
    );
    const target = getLastPopoverOptions().triggerRef.current as Element;

    expect(target.getBoundingClientRect()).toBe(first);

    rerender(
      <Popover {...baseProps} isOpen getTargetRect={() => second}>
        Popover
      </Popover>
    );

    expect(target.getBoundingClientRect()).toBe(second);
  });

  it('should treat a zero-size virtual rect as a small trigger', () => {
    render(
      <Popover
        {...baseProps}
        isOpen
        placement="top start"
        getTargetRect={() => new DOMRect(100, 200, 0, 0)}
      >
        Popover
      </Popover>
    );

    expect(getLastPopoverOptions()).toMatchObject({
      crossOffset: -17,
      arrowBoundaryOffset: 17,
    });
  });

  it('should not apply small-trigger alignment to a regular virtual rect', () => {
    render(
      <Popover
        {...baseProps}
        isOpen
        placement="top start"
        getTargetRect={() => new DOMRect(100, 200, 100, 32)}
      >
        Popover
      </Popover>
    );

    expect(getLastPopoverOptions()).toMatchObject({
      crossOffset: 0,
      arrowBoundaryOffset: 20,
    });
  });

  it('should keep the anchor element as the positioning target when getTargetRect is omitted', () => {
    const anchorRef = createRef<HTMLSpanElement>();

    render(
      <>
        <span data-testid="anchor" ref={anchorRef} />
        <Popover {...baseProps} isOpen anchorRef={anchorRef}>
          Popover
        </Popover>
      </>
    );

    expect(getLastPopoverOptions().triggerRef.current).toBe(anchorRef.current);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm vitest run packages/components/src/components/Popover/Popover.test.tsx -t "virtual anchor"`
Expected: FAIL — the new cases fail (unknown `getTargetRect` prop / no virtual anchor element).

- [ ] **Step 3: Implement the prop, hook, wiring and CSS**

In `Popover/types.ts`, after `anchorRef`, add:

```ts
  /**
   * Overrides the element the popover is positioned against.
   * Return a viewport-coordinate rectangle, or a zero-size rectangle for a point
   * such as the mouse cursor. When it returns `null` or `undefined`, positioning
   * falls back to the `anchorRef` or `control` element.
   */
  getTargetRect?: () => DOMRectReadOnly | null | undefined;
```

Create `Popover/useVirtualAnchor.ts` with the signature from Interfaces. Inside:

- keep `getTargetRect` in a ref updated every render;
- create a `RefCallback<HTMLDivElement>` that stores the node in an internal `useRef<HTMLDivElement | null>(null)` and, when the node attaches, assigns `node.getBoundingClientRect` to a function that returns the latest `getTargetRect()` result; if that is falsy, returns `fallbackRef.current?.getBoundingClientRect()`; if that is absent, returns `new DOMRect(0, 0, 0, 0)`;
- return `isVirtual: getTargetRect !== undefined`, the callback as `virtualAnchorRef`, and `targetRef: isVirtual ? internalRef : fallbackRef`.

In `PopoverInner.tsx`:

- import `useVirtualAnchor` and destructure `getTargetRect` from `popoverInnerProps` (so it never lands in `...other`);
- after `controlRef`, replace `const targetRef = anchorRef || controlRef;` with:

```ts
const fallbackTargetRef = anchorRef || controlRef;
const { isVirtual, virtualAnchorRef, targetRef } = useVirtualAnchor(
  getTargetRect,
  fallbackTargetRef
);
```

- in `renderPopover`, return a fragment wrapping the existing popover root and, before it:

```tsx
{
  isVirtual && (
    <div
      ref={virtualAnchorRef}
      className={s.virtualAnchor}
      data-slot="virtual-anchor"
      aria-hidden="true"
    />
  );
}
```

In `Popover.module.css`, add before the `/* transition */` block:

```css
/* virtual anchor */
.virtualAnchor {
  position: fixed;
  inset-block-start: 0;
  inset-inline-start: 0;
  inline-size: 0;
  block-size: 0;
  visibility: hidden;
  pointer-events: none;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm vitest run packages/components/src/components/Popover/Popover.test.tsx`
Expected: PASS — all existing Popover tests plus the new `virtual anchor` block. If jsdom getter spies reject `Element.prototype.clientWidth` or `HTMLElement.prototype.offsetWidth`, scope the spy to `document.documentElement` / the rendered root via `Object.defineProperty` in the same helpers and still restore in `afterEach`.

- [ ] **Step 5: Regenerate the public API report**

Run: `pnpm build && pnpm approve-api Popover`
Expected: build succeeds, `tools/public_api_guard/components/Popover.api.md` now contains `getTargetRect?: () => DOMRectReadOnly | null | undefined;` under `PopoverProps`.
Run: `pnpm check-api`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/components/src/components/Popover/types.ts packages/components/src/components/Popover/useVirtualAnchor.ts packages/components/src/components/Popover/PopoverInner.tsx packages/components/src/components/Popover/Popover.module.css packages/components/src/components/Popover/Popover.test.tsx tools/public_api_guard/components/Popover.api.md
git commit -m "feat(Popover): support virtual anchor via getTargetRect (DS-5426)"
```

---

### Task 2: Storybook story and MDX documentation

**Files:**

- Modify: `packages/components/src/components/Popover/Popover.stories.tsx`
- Modify: `packages/components/src/components/Popover/Popover.mdx`

**Interfaces:**

- Consumes `PopoverProps.getTargetRect` from Task 1.
- Produces story export `VirtualAnchor` (title `Components/Popover`, name `Virtual anchor`).

- [ ] **Step 1: Add the story**

Add `useState` to the `react` import and export below `ControlledOpen`:

```tsx
export const VirtualAnchor: Story = {
  name: 'Virtual anchor',
  render: function Render(args) {
    const [point, setPoint] = useState<DOMRectReadOnly | null>(null);

    return (
      <>
        <textarea
          aria-label="Click to open the popover at the cursor"
          placeholder="Click anywhere in this field"
          style={{ inlineSize: 320, blockSize: 120, padding: 12 }}
          onClick={(event) => {
            setPoint(new DOMRect(event.clientX, event.clientY, 0, 0));
          }}
        />
        <Popover
          size="auto"
          placement="bottom"
          hideCloseButton
          isOpen={point !== null}
          onOpenChange={(open) => {
            if (!open) {
              setPoint(null);
            }
          }}
          getTargetRect={() => point}
          {...args}
        >
          <Popover.Header>Cursor position</Popover.Header>
          <Popover.Body>
            This popover is anchored to the click point.
          </Popover.Body>
        </Popover>
      </>
    );
  },
};
```

- [ ] **Step 2: Document the feature in MDX**

In `Popover.mdx`, after the Placement section (before Offsets), add:

```mdx
## Virtual anchor

Use `getTargetRect` when the popover should anchor to an arbitrary rectangle in viewport coordinates,
such as the mouse cursor or a text selection. A zero-size rectangle is treated as a point.
With `getTargetRect`, `anchorRef` and `control` are not required — open the popover with `isOpen`
and `onOpenChange`. Returning `null` or `undefined` falls back to `anchorRef` or `control`.

<Story of={Stories.VirtualAnchor} />
```

- [ ] **Step 3: Verify types and lint**

Run: `pnpm type-check`
Run: `pnpm exec eslint packages/components/src/components/Popover/Popover.stories.tsx`
Run: `pnpm exec prettier --check packages/components/src/components/Popover/Popover.stories.tsx packages/components/src/components/Popover/Popover.mdx`
Expected: all pass.

- [ ] **Step 4: Commit**

```bash
git add packages/components/src/components/Popover/Popover.stories.tsx packages/components/src/components/Popover/Popover.mdx
git commit -m "docs(Popover): add virtual anchor story and docs (DS-5426)"
```

---

### Task 3: Playwright geometry tests

**Files:**

- Modify: `packages/components/src/components/Popover/Popover.e2e.stories.tsx`
- Modify: `packages/components/src/components/Popover/Popover.e2e.ts`

**Interfaces:**

- Consumes `getTargetRect` from Task 1 and `parseNumberParam` already in `Popover.e2e.stories.tsx`.
- Produces hidden e2e story `VirtualAnchorGeometry` at story id `e2e-popover--virtual-anchor-geometry`.

- [ ] **Step 1: Add the e2e story fixture**

Append to `Popover.e2e.stories.tsx`:

```tsx
const VirtualAnchorGeometryFixture = () => {
  const params = new URLSearchParams(window.location.search);

  const placement = (params.get('placement') ||
    'top start') as PopoverPropPlacement;

  const x = parseNumberParam(params.get('x')) ?? 560;
  const y = parseNumberParam(params.get('y')) ?? 340;
  const width = parseNumberParam(params.get('width')) ?? 0;
  const height = parseNumberParam(params.get('height')) ?? 0;
  const offset = parseNumberParam(params.get('offset'));
  const crossOffset = parseNumberParam(params.get('crossOffset'));
  const dir = params.get('dir') === 'rtl' ? 'rtl' : 'ltr';

  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const previousDir = document.documentElement.dir;
    document.documentElement.dir = dir;
    setReady(true);

    return () => {
      document.documentElement.dir = previousDir;
    };
  }, [dir]);

  const rect = new DOMRect(x, y, width, height);

  return (
    <Provider locale={dir === 'rtl' ? 'ar-AE' : 'en-US'}>
      <div
        data-testid="virtual-anchor"
        style={{
          position: 'fixed',
          left: x,
          top: y,
          width,
          height,
          pointerEvents: 'none',
        }}
      />
      {ready && (
        <Popover
          isOpen
          size="auto"
          hideCloseButton
          placement={placement}
          offset={offset}
          crossOffset={crossOffset}
          getTargetRect={() => rect}
          data-testid="overlay"
        >
          <Popover.Body>
            Virtual anchor popover
            <br />
            Second line for height
          </Popover.Body>
        </Popover>
      )}
    </Provider>
  );
};

export const VirtualAnchorGeometry: Story = {
  render: () => <VirtualAnchorGeometryFixture />,
};
```

- [ ] **Step 2: Generalize the geometry reader and add tests**

In `Popover.e2e.ts`, add an optional `targetTestId` argument to `readGeometry` (`readGeometry(page: Page, targetTestId = 'trigger')`) and inside `page.evaluate` resolve that selector from the argument (`document.querySelector(\`[data-testid="${testId}"]\`)!`) so existing calls keep working unchanged.

Add inside `Popover.e2e.ts` (after the existing small-trigger geometry describe):

```ts
test.describe('virtual anchor geometry', () => {
  const gotoVirtualCase = async (
    page: Page,
    params: Record<string, string | number | boolean>
  ) => {
    const query = new URLSearchParams(
      Object.entries(params).map(([key, value]) => [key, String(value)])
    ).toString();

    await e2eGotoStory(page, `e2e-popover--virtual-anchor-geometry&${query}`);

    await expect(page.getByTestId('overlay')).toBeVisible();
  };

  const readVirtualGeometry = async (page: Page) => {
    const metrics = await readGeometry(page, 'virtual-anchor');

    return {
      metrics,
      arrowTipX:
        (metrics.arrowRect?.left ?? 0) + (metrics.arrowRect?.width ?? 0) / 2,
      arrowTipY:
        (metrics.arrowRect?.top ?? 0) + (metrics.arrowRect?.height ?? 0) / 2,
    };
  };

  test('positions a virtual point without a trigger element', async ({
    page,
  }) => {
    await gotoVirtualCase(page, {
      placement: 'bottom',
      x: 560,
      y: 340,
      width: 0,
      height: 0,
    });

    const { metrics, arrowTipX } = await readVirtualGeometry(page);

    expect(metrics.overlayPlacement).toBe('bottom');
    expect(metrics.triggerRect.width).toBe(0);
    expect(metrics.triggerRect.height).toBe(0);
    expect(
      Math.abs(
        metrics.overlayRect.left +
          metrics.overlayRect.width / 2 -
          metrics.triggerRect.left
      )
    ).toBeLessThanOrEqual(1);
    expect(Math.abs(arrowTipX - metrics.triggerRect.left)).toBeLessThanOrEqual(
      1
    );
  });

  test('positions a virtual rectangle for compound placement', async ({
    page,
  }) => {
    await gotoVirtualCase(page, {
      placement: 'top start',
      x: 500,
      y: 340,
      width: 100,
      height: 32,
    });

    const { metrics, arrowTipX } = await readVirtualGeometry(page);

    expect(metrics.overlayPlacement).toBe('top');
    expect(
      Math.abs(metrics.overlayRect.left - metrics.triggerRect.left)
    ).toBeLessThanOrEqual(1);
    expect(
      Math.abs(arrowTipX - (metrics.overlayRect.left + 20))
    ).toBeLessThanOrEqual(1);
  });

  test('flips a virtual point away from the viewport edges', async ({
    page,
  }) => {
    await gotoVirtualCase(page, {
      placement: 'top start',
      x: 560,
      y: 12,
      width: 0,
      height: 0,
    });

    const vertical = await readVirtualGeometry(page);

    expect(vertical.metrics.overlayPlacement).toBe('bottom');
    expect(
      Math.abs(vertical.arrowTipX - vertical.metrics.triggerRect.left)
    ).toBeLessThanOrEqual(1);

    await gotoVirtualCase(page, {
      placement: 'start top',
      x: 12,
      y: 340,
      width: 0,
      height: 0,
    });

    const horizontal = await readVirtualGeometry(page);

    expect(horizontal.metrics.overlayPlacement).toBe('right');
    expect(
      Math.abs(horizontal.arrowTipY - horizontal.metrics.triggerRect.top)
    ).toBeLessThanOrEqual(1);
  });

  test('applies offset and crossOffset to a virtual rect', async ({ page }) => {
    const params = {
      placement: 'bottom',
      x: 560,
      y: 340,
      width: 0,
      height: 0,
    };

    await gotoVirtualCase(page, params);

    const base = (await readVirtualGeometry(page)).metrics;

    await gotoVirtualCase(page, {
      ...params,
      offset: 8,
      crossOffset: 16,
    });

    const shifted = (await readVirtualGeometry(page)).metrics;

    expect(
      Math.abs(shifted.overlayRect.top - base.overlayRect.top - 8)
    ).toBeLessThanOrEqual(1);
    expect(
      Math.abs(
        shifted.overlayRect.left +
          shifted.overlayRect.width / 2 -
          (base.overlayRect.left + base.overlayRect.width / 2) -
          16
      )
    ).toBeLessThanOrEqual(1);
  });

  test('keeps arrow alignment for a virtual point in RTL', async ({ page }) => {
    await gotoVirtualCase(page, {
      placement: 'bottom start',
      x: 560,
      y: 340,
      width: 0,
      height: 0,
      dir: 'rtl',
    });

    const { metrics, arrowTipX } = await readVirtualGeometry(page);

    expect(metrics.overlayPlacement).toBe('bottom');
    expect(Math.abs(arrowTipX - metrics.triggerRect.left)).toBeLessThanOrEqual(
      1
    );
  });

  test('renders the virtual anchor hidden from pointer and assistive tech', async ({
    page,
  }) => {
    await gotoVirtualCase(page, {
      placement: 'bottom',
      x: 560,
      y: 340,
    });

    const style = await page.evaluate(() => {
      const anchor = document.querySelector('[data-slot="virtual-anchor"]');

      if (!anchor) {
        return null;
      }

      const computed = getComputedStyle(anchor);

      return {
        ariaHidden: anchor.getAttribute('aria-hidden'),
        pointerEvents: computed.pointerEvents,
        visibility: computed.visibility,
      };
    });

    expect(style).toEqual({
      ariaHidden: 'true',
      pointerEvents: 'none',
      visibility: 'hidden',
    });
  });
});
```

- [ ] **Step 3: Run the new e2e tests and the existing Popover e2e spec**

Run: `pnpm e2e:docker packages/components/src/components/Popover/Popover.e2e.ts`
Expected: PASS — new virtual anchor geometry tests plus existing screenshot/geometry tests.

- [ ] **Step 4: Commit**

```bash
git add packages/components/src/components/Popover/Popover.e2e.stories.tsx packages/components/src/components/Popover/Popover.e2e.ts
git commit -m "test(Popover): cover virtual anchor geometry in e2e (DS-5426)"
```

---

### Task 4: Final verification

**Files:** none (verification only).

- [ ] **Step 1: Run type-check, lint, format, unit tests, API check**

Run:
`pnpm type-check && pnpm lint && pnpm format:check && pnpm vitest run packages/components/src/components/Popover/Popover.test.tsx && pnpm check-api`
Expected: every command passes.

- [ ] **Step 2: Inspect the branch diff**

Run: `git status --short && git log --oneline origin/main..HEAD`
Expected: clean status; commits for the design doc, feature, docs and e2e tests only; no stray files.

- [ ] **Step 3: Report**

Summarize changed files, test commands run and their results, and note the known limitation: a changing rect while the popover stays open is only re-read on React Aria's normal measurement triggers (open, resize, placement/offset changes).
