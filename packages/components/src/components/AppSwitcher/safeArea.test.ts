import { describe, expect, it } from 'vitest';

import { findSafeTriangle, isInSafeTriangle } from './safeArea';

const rect = (
  left: number,
  top: number,
  right: number,
  bottom: number
): DOMRectReadOnly => ({
  left,
  top,
  right,
  bottom,
  width: right - left,
  height: bottom - top,
  x: left,
  y: top,
  toJSON: () => ({}),
});

describe('findSafeTriangle', () => {
  it('should connect the origin to the left edge of a right-opening panel', () => {
    const origin = { x: 100, y: 40 };
    const triangle = findSafeTriangle(origin, rect(200, 0, 520, 100), 'right');

    expect(triangle).toEqual([
      { x: 100, y: 40 },
      { x: 200, y: 0 },
      { x: 200, y: 100 },
    ]);
  });

  it('should mirror the geometry for a left-opening panel', () => {
    const origin = { x: 300, y: 40 };
    const triangle = findSafeTriangle(origin, rect(0, 0, 200, 100), 'left');

    expect(triangle).toEqual([
      { x: 300, y: 40 },
      { x: 200, y: 0 },
      { x: 200, y: 100 },
    ]);
  });
});

describe('isInSafeTriangle', () => {
  it('should accept a point inside the right-opening triangle', () => {
    const triangle = findSafeTriangle(
      { x: 100, y: 40 },
      rect(200, 0, 520, 100),
      'right'
    );

    expect(isInSafeTriangle({ x: 150, y: 40 }, triangle)).toBe(true);
  });

  it('should reject a point outside the right-opening triangle', () => {
    const triangle = findSafeTriangle(
      { x: 100, y: 40 },
      rect(200, 0, 520, 100),
      'right'
    );

    expect(isInSafeTriangle({ x: 150, y: 90 }, triangle)).toBe(false);
  });

  it('should mirror the inside and outside checks for a left-opening panel', () => {
    const triangle = findSafeTriangle(
      { x: 300, y: 40 },
      rect(0, 0, 200, 100),
      'left'
    );

    expect(isInSafeTriangle({ x: 250, y: 40 }, triangle)).toBe(true);
    expect(isInSafeTriangle({ x: 250, y: 90 }, triangle)).toBe(false);
  });

  it('should include all vertices and edges', () => {
    const triangle = findSafeTriangle(
      { x: 100, y: 40 },
      rect(200, 0, 520, 100),
      'right'
    );

    expect(isInSafeTriangle({ x: 100, y: 40 }, triangle)).toBe(true);
    expect(isInSafeTriangle({ x: 200, y: 0 }, triangle)).toBe(true);
    expect(isInSafeTriangle({ x: 200, y: 100 }, triangle)).toBe(true);
    expect(isInSafeTriangle({ x: 150, y: 20 }, triangle)).toBe(true);
    expect(isInSafeTriangle({ x: 150, y: 70 }, triangle)).toBe(true);
    expect(isInSafeTriangle({ x: 150, y: 80 }, triangle)).toBe(false);
  });
});
