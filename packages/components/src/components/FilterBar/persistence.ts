import { pipeFromTemplate } from './pipeRegistry';
import type {
  FilterBarFilter,
  FilterBarPipe,
  FilterBarPipeId,
  FilterBarPipeTemplate,
} from './types';
import { getPipeId } from './useFilterBarState';

/** Storage namespace of React FilterBar; never migrates Angular's raw keys. */
export const filterBarStoragePrefix = 'kbq.react.filter-bar:';

export type PersistedFilterBar = {
  name: string;
  changed: boolean;
  pipes: { id: FilterBarPipeId; value: unknown }[];
};

/** Projects a filter down to the JSON-safe fields persisted across visits. */
export const toPersistedFilter = (
  filter: FilterBarFilter
): PersistedFilterBar => ({
  name: filter.name,
  changed: filter.changed,
  pipes: filter.pipes.map((pipe) => ({
    id: getPipeId(pipe),
    value: pipe.value ?? null,
  })),
});

/**
 * Parses and validates user-writable web storage before anything is rebuilt.
 * Any unusable entry invalidates the whole payload rather than restoring a
 * filter the user never had.
 */
export const parsePersistedFilter = (
  raw: string | null
): PersistedFilterBar | null => {
  if (raw === null) return null;

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }

  const state = parsed as Record<string, unknown>;

  if (
    typeof state.name !== 'string' ||
    typeof state.changed !== 'boolean' ||
    !Array.isArray(state.pipes)
  ) {
    return null;
  }

  const pipes: PersistedFilterBar['pipes'] = [];

  for (const entry of state.pipes as unknown[]) {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
      return null;
    }

    const { id, value } = entry as { id?: unknown; value?: unknown };

    if (typeof id !== 'string' && typeof id !== 'number') {
      return null;
    }

    pipes.push({ id, value: value ?? null });
  }

  return { name: state.name, changed: state.changed, pipes };
};

const createUnnamedFilter = (): FilterBarFilter => ({
  name: '',
  pipes: [],
  saved: false,
  changed: false,
  readonly: false,
  disabled: false,
});

/**
 * Rebuilds a stored payload over the saved list or current filter without
 * mutating application records. `undefined` means "wait for data", never clear.
 */
export function rebuildPersistedFilter(
  payload: PersistedFilterBar,
  current: FilterBarFilter | null,
  items: readonly FilterBarFilter[] | undefined,
  templates: readonly FilterBarPipeTemplate[]
): FilterBarFilter | undefined {
  let base: FilterBarFilter | undefined;

  if (payload.name) {
    base = items?.find((item) => item.name === payload.name);

    // With no picker there is no list that could arrive later: the current
    // filter is the only base a named payload can ever resolve against.
    if (!base && items === undefined && current?.name === payload.name) {
      base = current;
    }
  } else {
    base = current ?? createUnnamedFilter();
  }

  if (!base) return undefined;

  const pipes: FilterBarPipe[] = [];

  for (const { id, value } of payload.pipes) {
    const existing = base.pipes.find((pipe) => getPipeId(pipe) === id);

    if (existing) {
      const restoredPipe: FilterBarPipe = { ...existing, value };

      delete restoredPipe.openOnAdd;
      pipes.push(restoredPipe);
      continue;
    }

    const template = templates.find((item) => getPipeId(item) === id);

    if (template) {
      pipes.push(pipeFromTemplate(template, value, false));
    }
  }

  if (payload.pipes.length > 0 && pipes.length === 0) return undefined;

  return { ...base, changed: payload.changed, pipes };
}

const generatedIdPattern =
  /^(?:(?:kbq|cdk|mat|ng|react)[-_]|:r[0-9a-z]+:|«r[0-9a-z]+»|_r_[0-9a-z]+_)/i;

const getSameTagIndex = (element: Element): number => {
  let index = 0;
  let sibling = element.previousElementSibling;

  while (sibling) {
    if (sibling.tagName === element.tagName) index += 1;

    sibling = sibling.previousElementSibling;
  }

  return index;
};

/**
 * Resolves the namespaced key from `stateSavingKey`, or from the host's path
 * to `<body>` (author `id` anchors the path, same-tag siblings get `:n`).
 * Returns `''` when no key can be identified.
 */
export function resolveFilterBarStorageKey(
  host: Element | null,
  stateSavingKey?: string
): string {
  if (stateSavingKey) return `${filterBarStoragePrefix}${stateSavingKey}`;

  const body = host?.ownerDocument?.body;

  if (!host || !body) return '';

  const segments: string[] = [];
  let element: Element | null = host;

  while (element && element !== body) {
    const id = element.getAttribute('id');

    if (id && !generatedIdPattern.test(id)) {
      segments.push(`#${id}`);

      return `${filterBarStoragePrefix}${segments.reverse().join('/')}`;
    }

    const tag = element.tagName.toLowerCase();
    const index = getSameTagIndex(element);

    segments.push(index ? `${tag}:${index}` : tag);
    element = element.parentElement;
  }

  return element === body
    ? `${filterBarStoragePrefix}${segments.reverse().join('/')}`
    : '';
}

export function readFilterBarStorage(key: string): PersistedFilterBar | null {
  if (!key || typeof window === 'undefined') return null;

  try {
    return parsePersistedFilter(window.localStorage.getItem(key));
  } catch {
    return null;
  }
}

export function writeFilterBarStorage(
  key: string,
  payload: PersistedFilterBar
): boolean {
  if (!key || typeof window === 'undefined') return false;

  try {
    window.localStorage.setItem(key, JSON.stringify(payload));

    return true;
  } catch {
    return false;
  }
}

export function removeFilterBarStorage(key: string): void {
  if (!key || typeof window === 'undefined') return;

  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage failures (private mode, quota, sandboxed iframe).
  }
}
