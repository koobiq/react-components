/**
 * A simple (x, y) viewport coordinate. A plain literal, e.g. from a pointer
 * event, satisfies it without constructing a `DOMPoint` (not implemented in
 * jsdom).
 */
export type SafeAreaPoint = {
  x: number;
  y: number;
};

/** Three vertices of the pointer-protection triangle. */
export type SafeTriangle = readonly [
  SafeAreaPoint,
  SafeAreaPoint,
  SafeAreaPoint,
];

/**
 * Builds the triangle from `origin` — the point where the pointer left the
 * trigger — to the near vertical edge of the flyout. `side` is the flyout's
 * actual post-flip physical side: a right-side flyout is approached through
 * its left edge and a left-side one through its right edge.
 */
export const findSafeTriangle = (
  origin: SafeAreaPoint,
  panelRect: DOMRectReadOnly,
  side: 'left' | 'right'
): SafeTriangle => {
  const nearX = side === 'right' ? panelRect.left : panelRect.right;

  return [
    { x: origin.x, y: origin.y },
    { x: nearX, y: panelRect.top },
    { x: nearX, y: panelRect.bottom },
  ];
};

/**
 * Whether `point` lies within the triangle or on one of its edges, using the
 * sign of the cross product of each edge with the point.
 */
export const isInSafeTriangle = (
  point: SafeAreaPoint,
  triangle: SafeTriangle
): boolean => {
  const [a, b, c] = triangle;

  const sign = (
    p1: SafeAreaPoint,
    p2: SafeAreaPoint,
    p3: SafeAreaPoint
  ): number => (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);

  const d1 = sign(point, a, b);
  const d2 = sign(point, b, c);
  const d3 = sign(point, c, a);

  const hasNegative = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPositive = d1 > 0 || d2 > 0 || d3 > 0;

  return !(hasNegative && hasPositive);
};
