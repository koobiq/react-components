type OverflowOrientation = 'horizontal' | 'vertical';
type OverflowWrap = 'nowrap' | 'wrap';

const MIN_OVERFLOW_IN_DEVICE_PIXELS = 0.5;

type AxisConfig = {
  size: 'width' | 'height';
  marginStart: 'marginLeft' | 'marginTop';
  marginEnd: 'marginRight' | 'marginBottom';
  paddingStart: 'paddingLeft' | 'paddingTop';
  paddingEnd: 'paddingRight' | 'paddingBottom';
  borderStart: 'borderLeftWidth' | 'borderTopWidth';
  borderEnd: 'borderRightWidth' | 'borderBottomWidth';
  gap: 'columnGap' | 'rowGap';
  flexDirection: 'row' | 'column';
  isCrossAxisExceeded: (element: HTMLElement) => boolean;
};

const orientationConfig: Record<OverflowOrientation, AxisConfig> = {
  horizontal: {
    size: 'width',
    marginStart: 'marginLeft',
    marginEnd: 'marginRight',
    paddingStart: 'paddingLeft',
    paddingEnd: 'paddingRight',
    borderStart: 'borderLeftWidth',
    borderEnd: 'borderRightWidth',
    gap: 'columnGap',
    flexDirection: 'row',
    isCrossAxisExceeded: ({ clientHeight, scrollHeight }) =>
      scrollHeight > clientHeight,
  },
  vertical: {
    size: 'height',
    marginStart: 'marginTop',
    marginEnd: 'marginBottom',
    paddingStart: 'paddingTop',
    paddingEnd: 'paddingBottom',
    borderStart: 'borderTopWidth',
    borderEnd: 'borderBottomWidth',
    gap: 'rowGap',
    flexDirection: 'column',
    isCrossAxisExceeded: ({ clientWidth, scrollWidth }) =>
      scrollWidth > clientWidth,
  },
};

export type OverflowFitItem = {
  id: number;
  element: HTMLElement;
};

const px = (value: string) => parseFloat(value) || 0;

export function deviceThreshold(win: Window): number {
  return MIN_OVERFLOW_IN_DEVICE_PIXELS / (win.devicePixelRatio || 1);
}

export function laidOutChildren(
  element: Element,
  win: Window
): Array<{ element: Element; style: CSSStyleDeclaration }> {
  return Array.from(element.children).flatMap((child) => {
    if (child instanceof HTMLElement && child.hidden) {
      return [];
    }

    const style = win.getComputedStyle(child);

    if (style.display === 'contents') {
      return laidOutChildren(child, win);
    }

    if (
      style.display === 'none' ||
      style.position === 'absolute' ||
      style.position === 'fixed'
    ) {
      return [];
    }

    return [{ element: child, style }];
  });
}

export function measureContainer(
  container: HTMLElement,
  orientation: OverflowOrientation,
  win: Window
): { overflow: number; sizes: ReadonlyMap<Element, number> } {
  const axis = orientationConfig[orientation];
  const style = win.getComputedStyle(container);
  const size = container.getBoundingClientRect()[axis.size];

  const edges =
    px(style[axis.borderStart]) +
    px(style[axis.paddingStart]) +
    px(style[axis.paddingEnd]) +
    px(style[axis.borderEnd]);

  const layoutSize = parseFloat(style[axis.size]);

  const scale =
    layoutSize > 0
      ? size / (layoutSize + (style.boxSizing === 'border-box' ? 0 : edges))
      : 1;

  const gap = px(style[axis.gap]) * scale;
  const sizes = new Map<Element, number>();
  let used = -gap;

  for (const { element, style: childStyle } of laidOutChildren(
    container,
    win
  )) {
    const margins =
      px(childStyle[axis.marginStart]) + px(childStyle[axis.marginEnd]);

    const childSize =
      element.getBoundingClientRect()[axis.size] + margins * scale + gap;

    sizes.set(element, childSize);
    used += childSize;
  }

  return { overflow: used - (size - edges * scale), sizes };
}

/**
 * Whether a laid-out child of a wrapping host crosses the inline end or the
 * block end of the host's content box. Both axes are checked for either
 * orientation: one is the main axis, the other the cross axis. The inline end
 * is the left edge in a right-to-left host.
 */
export function hasWrappedOverflow(host: HTMLElement, win: Window): boolean {
  const containerStyle = win.getComputedStyle(host);
  const containerRect = host.getBoundingClientRect();
  const isRtl = containerStyle.direction === 'rtl';

  const contentBlockEnd =
    containerRect.bottom -
    px(containerStyle.borderBottomWidth) -
    px(containerStyle.paddingBottom);

  const contentInlineEnd = isRtl
    ? containerRect.left +
      px(containerStyle.borderLeftWidth) +
      px(containerStyle.paddingLeft)
    : containerRect.right -
      px(containerStyle.borderRightWidth) -
      px(containerStyle.paddingRight);

  const threshold = deviceThreshold(win);

  return laidOutChildren(host, win).some(({ element, style }) => {
    const rect = element.getBoundingClientRect();

    const blockOverflow =
      rect.bottom + px(style.marginBottom) - contentBlockEnd;

    const inlineOverflow = isRtl
      ? contentInlineEnd - (rect.left - px(style.marginLeft))
      : rect.right + px(style.marginRight) - contentInlineEnd;

    return blockOverflow > threshold || inlineOverflow > threshold;
  });
}

export function hasContainerOverflown(
  container: HTMLElement,
  orientation: OverflowOrientation,
  wrap: OverflowWrap,
  win: Window
): boolean {
  if (wrap === 'wrap') {
    return orientationConfig[orientation].isCrossAxisExceeded(container);
  }

  return (
    measureContainer(container, orientation, win).overflow >=
    deviceThreshold(win)
  );
}

export function setElementHidden(element: HTMLElement, hidden: boolean) {
  element.hidden = hidden;
}

export function hideOverflownItems(
  items: readonly OverflowFitItem[],
  host: HTMLElement,
  result: HTMLElement | null,
  orientation: OverflowOrientation,
  wrap: OverflowWrap,
  win: Window
): OverflowFitItem[] {
  const threshold = deviceThreshold(win);
  let hiddenCount = 0;

  const hasOverflown = () =>
    wrap === 'wrap'
      ? hasWrappedOverflow(host, win)
      : hasContainerOverflown(host, orientation, wrap, win);

  if (wrap !== 'wrap') {
    const { overflow, sizes } = measureContainer(host, orientation, win);
    let excess = overflow;

    while (hiddenCount < items.length && excess >= threshold) {
      const item = items[hiddenCount];
      // An item nested in a wrapper has no measured size of its own: leave it
      // to the loop below, which measures after every hidden item.
      const itemSize = item && sizes.get(item.element);

      if (!item || itemSize === undefined) break;

      hiddenCount += 1;
      excess -= itemSize;
      setElementHidden(item.element, true);
    }

    if (hiddenCount) {
      if (result) setElementHidden(result, false);
    }
  }

  while (hiddenCount < items.length && hasOverflown()) {
    const item = items[hiddenCount];

    if (!item) break;

    hiddenCount += 1;
    setElementHidden(item.element, true);

    if (result) setElementHidden(result, false);
  }

  return items.filter((item) => item.element.hidden);
}

export function overflowHostStyle(
  orientation: OverflowOrientation,
  wrap: OverflowWrap,
  isCollapsed: boolean
): {
  position: 'relative';
  overflow: 'hidden' | 'visible';
  display: 'flex';
  flexGrow: number;
  flexDirection: 'row' | 'column';
  flexWrap: OverflowWrap;
} {
  return {
    position: 'relative',
    // Only a wrapping list needs clipping: in a single line the fit already
    // hides what does not fit, and clipping there cuts off focus rings.
    overflow: isCollapsed && wrap === 'wrap' ? 'hidden' : 'visible',
    display: 'flex',
    flexGrow: 1,
    flexDirection: orientationConfig[orientation].flexDirection,
    flexWrap: wrap,
  };
}

/** The position of each element in document order. */
export function itemPositionsInPageOrder(
  elements: Iterable<HTMLElement>
): Map<HTMLElement, number> {
  const ordered = [...elements].sort((left, right) =>
    left.compareDocumentPosition(right) & Node.DOCUMENT_POSITION_FOLLOWING
      ? -1
      : 1
  );

  return new Map(ordered.map((element, index) => [element, index]));
}

export function mapsEqual<K, V>(
  left: ReadonlyMap<K, V>,
  right: ReadonlyMap<K, V>
): boolean {
  if (left.size !== right.size) return false;

  for (const [key, value] of left) {
    if (right.get(key) !== value) return false;
  }

  return true;
}
