import assert from 'node:assert/strict';
import { test } from 'node:test';

import { compareRgba } from './compare.mjs';

const makeRgba = (width, height, fill = [255, 255, 255, 255]) => {
  const buffer = new Uint8Array(width * height * 4);

  for (let offset = 0; offset < buffer.length; offset += 4) {
    buffer[offset] = fill[0];
    buffer[offset + 1] = fill[1];
    buffer[offset + 2] = fill[2];
    buffer[offset + 3] = fill[3];
  }

  return buffer;
};

const setPixel = (buffer, width, x, y, rgba) => {
  const offset = (y * width + x) * 4;

  buffer.set(rgba, offset);
};

test('identical RGBA buffers pass with zero changed pixels', () => {
  const width = 4;
  const height = 3;
  const angular = makeRgba(width, height, [12, 34, 56, 255]);
  const react = makeRgba(width, height, [12, 34, 56, 255]);

  const result = compareRgba(angular, react, width, height, []);

  assert.equal(result.width, width);
  assert.equal(result.height, height);
  assert.equal(result.totalPixels, 12);
  assert.equal(result.totalChangedPixels, 0);
  assert.equal(result.unreviewedChangedPixels, 0);
  assert.equal(result.diff.length, width * height * 4);
});

test('a one-byte difference outside reviewed regions fails with one changed pixel', () => {
  const width = 4;
  const height = 3;
  const angular = makeRgba(width, height);
  const react = makeRgba(width, height);

  setPixel(react, width, 2, 1, [254, 255, 255, 255]);

  const result = compareRgba(angular, react, width, height, [
    { name: 'header', x: 0, y: 0, width: 2, height: 1 },
  ]);

  assert.equal(result.totalChangedPixels, 1);
  assert.equal(result.unreviewedChangedPixels, 1);

  assert.deepEqual(result.changedPixelOffsets, [(1 * width + 2) * 4]);
});

test('a difference inside a reviewed region is counted in the total and diff, but not unreviewed', () => {
  const width = 4;
  const height = 4;
  const angular = makeRgba(width, height);
  const react = makeRgba(width, height);

  setPixel(react, width, 1, 1, [10, 20, 30, 255]);
  setPixel(react, width, 3, 3, [10, 20, 30, 255]);

  const reviewed = [{ name: 'badge', x: 1, y: 1, width: 2, height: 2 }];
  const result = compareRgba(angular, react, width, height, reviewed);

  assert.equal(result.totalChangedPixels, 2);
  assert.equal(result.unreviewedChangedPixels, 1);

  assert.deepEqual(result.regions, [
    {
      name: 'badge',
      x: 1,
      y: 1,
      width: 2,
      height: 2,
      totalChangedPixels: 1,
    },
  ]);

  const reviewedOffset = (1 * width + 1) * 4;
  const unreviewedOffset = (3 * width + 3) * 4;

  assert.notDeepEqual(
    Array.from(result.diff.slice(reviewedOffset, reviewedOffset + 4)),
    [0, 0, 0, 0]
  );

  assert.deepEqual(
    Array.from(result.diff.slice(unreviewedOffset, unreviewedOffset + 4)),
    [255, 0, 128, 255]
  );
});

test('overlapping regions each count a pixel inside the overlap', () => {
  const width = 4;
  const height = 4;
  const angular = makeRgba(width, height);
  const react = makeRgba(width, height);

  setPixel(react, width, 1, 1, [10, 20, 30, 255]);
  setPixel(react, width, 3, 3, [10, 20, 30, 255]);

  const result = compareRgba(angular, react, width, height, [
    { name: 'left', x: 0, y: 0, width: 3, height: 3 },
    { name: 'right', x: 1, y: 1, width: 3, height: 3 },
  ]);

  assert.equal(result.totalChangedPixels, 2);
  assert.equal(result.unreviewedChangedPixels, 0);

  // The pixel at (1,1) lies in both regions; the pixel at (3,3) only in the
  // second one.
  assert.deepEqual(
    result.regions.map((region) => region.totalChangedPixels),
    [1, 2]
  );
});

test('more than 255 regions keep their membership counts', () => {
  const width = 320;
  const height = 2;
  const angular = makeRgba(width, height);
  const react = makeRgba(width, height);

  // Changed pixels in the 200th and the 300th (last) region.
  setPixel(react, width, 199, 0, [10, 20, 30, 255]);
  setPixel(react, width, 299, 0, [10, 20, 30, 255]);

  const reviewed = Array.from({ length: 300 }, (_, index) => ({
    name: `region-${index}`,
    x: index,
    y: 0,
    width: 1,
    height: 1,
  }));

  const result = compareRgba(angular, react, width, height, reviewed);

  assert.equal(result.totalChangedPixels, 2);
  assert.equal(result.unreviewedChangedPixels, 0);
  assert.equal(result.regions.length, 300);
  assert.equal(result.regions[199].totalChangedPixels, 1);
  assert.equal(result.regions[299].totalChangedPixels, 1);
});

test('invalid region coordinates throw', () => {
  const width = 4;
  const height = 4;
  const angular = makeRgba(width, height);
  const react = makeRgba(width, height);

  const invalidRegions = [
    [{ name: 'out-of-bounds', x: 3, y: 0, width: 2, height: 1 }],
    [{ name: 'negative-origin', x: -1, y: 0, width: 1, height: 1 }],
    [{ name: 'empty-width', x: 0, y: 0, width: 0, height: 1 }],
    [{ name: 'empty-height', x: 0, y: 0, width: 1, height: 0 }],
    [{ name: 'fractional', x: 0.5, y: 0, width: 1, height: 1 }],
    [{ name: '', x: 0, y: 0, width: 1, height: 1 }],
  ];

  for (const reviewed of invalidRegions) {
    assert.throws(
      () => compareRgba(angular, react, width, height, reviewed),
      /region/i
    );
  }
});

test('dimension mismatch fails separately from pixel comparison', () => {
  const angular = makeRgba(4, 4);
  const react = makeRgba(5, 4);

  assert.throws(() => compareRgba(angular, react, 4, 4, []), /dimension/i);

  assert.throws(
    () => compareRgba(angular, angular.subarray(4), 4, 4, []),
    /length/i
  );
});
