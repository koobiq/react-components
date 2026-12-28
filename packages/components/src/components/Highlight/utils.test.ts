import { describe, expect, it } from 'vitest';

import { findMatchRanges, splitByQuery } from './utils';

const collator = new Intl.Collator(undefined, {
  usage: 'search',
  sensitivity: 'base',
});

const joined = (text: string, query: string) =>
  splitByQuery(text, query, collator)
    .map((part) => part.text)
    .join('');

describe('findMatchRanges', () => {
  it('should keep Hangul source ranges ordered and non-overlapping', () => {
    const text = '\u1100\u1161\u1161\u1161';
    const ranges = findMatchRanges(text, '\u1161', collator);

    expect(ranges).toEqual([
      [2, 3],
      [3, 4],
    ]);

    for (let index = 1; index < ranges.length; index += 1) {
      expect(ranges[index]![0]).toBeGreaterThanOrEqual(ranges[index - 1]![1]);
    }

    expect(joined(text, '\u1161')).toBe(text);
  });

  it('should match across combining marks that NFC does not compose', () => {
    const text = 'q\u0301u';

    expect(findMatchRanges(text, 'qu', collator)).toEqual([[0, text.length]]);
    expect(joined(text, 'qu')).toBe(text);

    expect(
      splitByQuery(text, 'qu', collator).filter((part) => part.isMatch)
    ).toEqual([{ text, isMatch: true }]);
  });
});
