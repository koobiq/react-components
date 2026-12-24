/**
 * Toggles only the eligible members of `selected`: every eligible member is
 * removed when all of them are already selected, otherwise all are added.
 * Members outside `eligible` (e.g. locked rows) are left untouched.
 */
export function toggleAll<K>(
  selected: ReadonlySet<K>,
  eligible: ReadonlySet<K>
): Set<K> {
  const next = new Set(selected);

  if (eligible.size === 0) return next;

  const allSelected = [...eligible].every((key) => next.has(key));

  for (const key of eligible) {
    if (allSelected) {
      next.delete(key);
    } else {
      next.add(key);
    }
  }

  return next;
}

/** Counts how many selected members belong to `eligible`. */
export function countSelected<K>(
  selected: ReadonlySet<K>,
  eligible: ReadonlySet<K>
): number {
  let count = 0;

  for (const key of selected) {
    if (eligible.has(key)) count += 1;
  }

  return count;
}

export type SelectAllState = 'unchecked' | 'indeterminate' | 'checked';

/** Tri-state of the "select all" row; nothing eligible is always unchecked. */
export function getSelectAllState<K>(
  selected: ReadonlySet<K>,
  eligible: ReadonlySet<K>
): SelectAllState {
  if (eligible.size === 0) return 'unchecked';

  const count = countSelected(selected, eligible);

  if (count === 0) return 'unchecked';

  return count === eligible.size ? 'checked' : 'indeterminate';
}

/**
 * Appends any missing locked entries to `committed`, preserving its order.
 * Returns `committed` unchanged when nothing is missing so an empty value
 * keeps its `null` / `[]` representation.
 */
export function mergeLockedEntries<T>(
  committed: readonly T[] | null | undefined,
  locked: readonly T[],
  isSame: (a: T, b: T) => boolean
): T[] | null {
  const missing = locked.filter(
    (entry) => !committed?.some((item) => isSame(entry, item))
  );

  if (!missing.length) return (committed as T[] | null) ?? null;

  return [...(committed ?? []), ...missing];
}
