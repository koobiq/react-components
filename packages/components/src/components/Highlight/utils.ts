/** A chunk of text produced by splitting a string on a search query. */
export type HighlightPart = {
  text: string;
  isMatch: boolean;
};

/** A half-open UTF-16 code unit range `[start, end)` in the original string. */
export type HighlightRange = readonly [start: number, end: number];

const COMBINING_MARK = /\p{M}/u;

let defaultCollator: Intl.Collator | undefined;

const getDefaultCollator = () => {
  if (!defaultCollator) {
    defaultCollator = new Intl.Collator(undefined, {
      usage: 'search',
      sensitivity: 'base',
    });
  }

  return defaultCollator;
};

const isClusterContinuation = (codePoint: number): boolean =>
  COMBINING_MARK.test(String.fromCodePoint(codePoint)) ||
  (codePoint >= 0x1160 && codePoint <= 0x11ff);

const isLowSurrogate = (codeUnit: number): boolean =>
  codeUnit >= 0xdc00 && codeUnit <= 0xdfff;

/**
 * Normalizes `text` to NFC cluster-by-cluster while tracking how each normalized
 * UTF-16 boundary maps back to the original string, so matched ranges can be
 * sliced from `text` without altering the original Unicode representation.
 */
const buildNormalizedIndex = (text: string) => {
  let normalized = '';
  const normStartToOrig: number[] = [];
  const normEndToOrig: number[] = [0];

  let i = 0;

  while (i < text.length) {
    const origStart = i;
    const firstCp = text.codePointAt(i)!;

    i += firstCp > 0xffff ? 2 : 1;

    while (i < text.length) {
      const nextCp = text.codePointAt(i)!;

      if (!isClusterContinuation(nextCp)) break;

      i += nextCp > 0xffff ? 2 : 1;
    }

    const origEnd = i;
    const origSlice = text.slice(origStart, origEnd);
    const normSlice = origSlice.normalize('NFC');
    const normStart = normalized.length;

    normalized += normSlice;

    if (origSlice === normSlice) {
      for (let k = 0; k < normSlice.length; k += 1) {
        normStartToOrig[normStart + k] = origStart + k;
        normEndToOrig[normStart + k + 1] = origStart + k + 1;
      }
    } else {
      for (let k = 0; k < normSlice.length; k += 1) {
        normStartToOrig[normStart + k] = origStart;
        normEndToOrig[normStart + k + 1] = origEnd;
      }
    }
  }

  return { normalized, normStartToOrig, normEndToOrig };
};

/**
 * Finds all non-overlapping match ranges of `query` in `text` using the same
 * NFC normalization and `Intl.Collator` semantics as React Aria's `useFilter`,
 * returning UTF-16 `[start, end)` ranges against the original `text`.
 */
export const findMatchRanges = (
  text?: string,
  query?: string,
  collator?: Intl.Collator
): HighlightRange[] => {
  if (!text || !query) return [];

  const activeCollator = collator ?? getDefaultCollator();
  const normalizedQuery = query.normalize('NFC');

  if (!normalizedQuery || activeCollator.compare(normalizedQuery, '') === 0) {
    return [];
  }

  const { normalized, normStartToOrig, normEndToOrig } =
    buildNormalizedIndex(text);

  const sliceLen = normalizedQuery.length;
  const ranges: HighlightRange[] = [];

  let scan = 0;

  while (scan + sliceLen <= normalized.length) {
    if (isLowSurrogate(normalized.charCodeAt(scan))) {
      scan += 1;
      continue;
    }

    if (
      activeCollator.compare(
        normalizedQuery,
        normalized.slice(scan, scan + sliceLen)
      ) === 0
    ) {
      let normEnd = scan + sliceLen;

      // Keep trailing combining marks attached to the matched base character.
      while (normEnd < normalized.length) {
        const nextCp = normalized.codePointAt(normEnd)!;

        if (!COMBINING_MARK.test(String.fromCodePoint(nextCp))) break;

        normEnd += nextCp > 0xffff ? 2 : 1;
      }

      const origStart = normStartToOrig[scan]!;
      const origEnd = normEndToOrig[normEnd]!;

      if (origEnd > origStart) {
        ranges.push([origStart, origEnd]);
      }

      scan = normEnd;
    } else {
      scan += 1;
    }
  }

  return ranges;
};

/**
 * Splits `text` into alternating plain and matched chunks while preserving the
 * original slices of `text` (never normalizing unmatched or matched text).
 */
export const splitByQuery = (
  text?: string,
  query?: string,
  collator?: Intl.Collator
): HighlightPart[] => {
  if (!text) return [];

  if (!query) return [{ text, isMatch: false }];

  const ranges = findMatchRanges(text, query, collator);

  if (ranges.length === 0) return [{ text, isMatch: false }];

  const parts: HighlightPart[] = [];
  let cursor = 0;

  for (const [start, end] of ranges) {
    if (start > cursor) {
      parts.push({ text: text.slice(cursor, start), isMatch: false });
    }

    parts.push({ text: text.slice(start, end), isMatch: true });
    cursor = end;
  }

  if (cursor < text.length) {
    parts.push({ text: text.slice(cursor), isMatch: false });
  }

  return parts;
};
