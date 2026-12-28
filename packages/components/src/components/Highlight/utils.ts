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

const isLowSurrogate = (codeUnit: number): boolean =>
  codeUnit >= 0xdc00 && codeUnit <= 0xdfff;

const nextCodePointIndex = (value: string, index: number): number => {
  const codePoint = value.codePointAt(index)!;

  return index + (codePoint > 0xffff ? 2 : 1);
};

const primaryCount = (value: string): number => {
  let count = 0;

  for (let index = 0; index < value.length;) {
    const codePoint = value.codePointAt(index)!;

    if (!COMBINING_MARK.test(String.fromCodePoint(codePoint))) count += 1;

    index = nextCodePointIndex(value, index);
  }

  return count;
};

/**
 * Normalizes `text` to NFC cluster-by-cluster while tracking how each normalized
 * UTF-16 boundary maps back to the original string, so matched ranges can be
 * sliced from `text` without altering the original Unicode representation.
 *
 * A cluster grows only while the next code point actually composes under NFC.
 * Extra Hangul jamo that stay separate after NFC keep their own source ranges,
 * so several matches cannot collapse onto the same original span.
 */
const buildNormalizedIndex = (text: string) => {
  let normalized = '';
  const normStartToOrig: number[] = [];
  const normEndToOrig: number[] = [0];

  let i = 0;

  while (i < text.length) {
    const origStart = i;
    let origEnd = nextCodePointIndex(text, i);
    let normSlice = text.slice(origStart, origEnd).normalize('NFC');

    while (origEnd < text.length) {
      const nextEnd = nextCodePointIndex(text, origEnd);
      const extendedNorm = text.slice(origStart, nextEnd).normalize('NFC');

      const appended =
        normSlice + text.slice(origEnd, nextEnd).normalize('NFC');

      if (extendedNorm === appended) break;

      origEnd = nextEnd;
      normSlice = extendedNorm;
    }

    const origSlice = text.slice(origStart, origEnd);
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

    i = origEnd;
  }

  return { normalized, normStartToOrig, normEndToOrig };
};

/**
 * Finds all non-overlapping match ranges of `query` in `text` using NFC
 * normalization and `Intl.Collator` semantics, returning UTF-16 `[start, end)`
 * ranges against the original `text`.
 *
 * A candidate may be longer than `query` when it contains combining marks that
 * NFC does not compose and that the collator ignores. Emitted ranges stay
 * ordered and non-overlapping.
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

  const queryPrimaries = primaryCount(normalizedQuery);
  const ranges: HighlightRange[] = [];

  let scan = 0;

  while (scan < normalized.length) {
    if (isLowSurrogate(normalized.charCodeAt(scan))) {
      scan += 1;
      continue;
    }

    let end = scan;
    let matchedEnd = -1;

    while (end < normalized.length) {
      const nextEnd = nextCodePointIndex(normalized, end);
      const candidate = normalized.slice(scan, nextEnd);

      if (activeCollator.compare(normalizedQuery, candidate) === 0) {
        matchedEnd = nextEnd;
        end = nextEnd;
        continue;
      }

      end = nextEnd;

      if (matchedEnd !== -1 || primaryCount(candidate) > queryPrimaries) break;
    }

    if (matchedEnd === -1) {
      scan = nextCodePointIndex(normalized, scan);
      continue;
    }

    let origStart = normStartToOrig[scan]!;
    const origEnd = normEndToOrig[matchedEnd]!;
    const previousEnd = ranges.at(-1)?.[1] ?? 0;

    if (origStart < previousEnd) origStart = previousEnd;

    if (origEnd > origStart) {
      ranges.push([origStart, origEnd]);
    }

    scan = matchedEnd;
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
