import type {
  FilterBarNameResolver,
  FilterBarOptionComparator,
  FilterBarOptionTextResolver,
  FilterBarPipe,
  FilterBarSelectOption,
} from '../types';

/** Narrows an unknown entry to a flat select option. */
export const isFilterBarSelectOption = (
  value: unknown
): value is FilterBarSelectOption =>
  Boolean(
    value &&
    typeof value === 'object' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'value' in value
  );

/** Diacritic-insensitive `id` equality by default; a nullish option never matches. */
export const compareOptions = (
  a: FilterBarSelectOption | null | undefined,
  b: FilterBarSelectOption | null | undefined,
  compareWith?: FilterBarOptionComparator
): boolean => {
  if (!a || !b) return false;

  return compareWith ? compareWith(a, b) : a.id === b.id;
};

const collectionKeys = new WeakMap<FilterBarSelectOption, string>();
let collectionKeySeq = 0;

/**
 * React collection key for an option object. Kept separate from consumer
 * equality (`compareWith` / `id`), which may collide or be absent.
 */
export const getOptionCollectionKey = (
  option: FilterBarSelectOption
): string => {
  const existing = collectionKeys.get(option);

  if (existing) return existing;

  collectionKeySeq += 1;

  const key = `option:${collectionKeySeq}`;

  collectionKeys.set(option, key);

  return key;
};

const COMBINING_MARKS = /[̀-ͯ]/g;
const CYRILLIC_I_BREVE = /[иИ]̆/g;
const SEARCH_QUERY_TOKEN = /"([^"]*)"|(\S+)/g;

/** Case- and diacritic-insensitive normalization for flat option search. */
export const normalizeSearchValue = (value: string): string =>
  value
    .trim()
    .normalize('NFKD')
    .replace(CYRILLIC_I_BREVE, (match) => (match[0] === 'И' ? 'Й' : 'й'))
    .replace(COMBINING_MARKS, '')
    .toLocaleLowerCase();

/** Splits a query into words, keeping `"quoted phrases"` together. */
export const tokenizeSearchQuery = (query: string): string[] => {
  if (!query.trim()) return [];

  const tokens: string[] = [];

  for (const match of query.matchAll(SEARCH_QUERY_TOKEN)) {
    const token = match[1] ?? match[2];

    if (token) tokens.push(token);
  }

  return tokens;
};

/** Value (not identity) equality of two key sets. */
export const areKeySetsEqual = (
  a: ReadonlySet<string | number>,
  b: ReadonlySet<string | number>
): boolean => a.size === b.size && [...a].every((key) => b.has(key));

/** Keeps options in which every query word occurs in the resolved name or, when enabled, the caption. */
export const filterFlatOptions = (
  options: readonly FilterBarSelectOption[],
  query: string,
  searchCaption: boolean,
  resolveName: (option: FilterBarSelectOption) => string = (option) =>
    option.name
): FilterBarSelectOption[] => {
  const tokens = tokenizeSearchQuery(query)
    .map(normalizeSearchValue)
    .filter(Boolean);

  if (!tokens.length) return [...options];

  return options.filter((option) => {
    const name = normalizeSearchValue(resolveName(option));

    const caption =
      searchCaption && option.caption
        ? normalizeSearchValue(option.caption)
        : '';

    return tokens.every(
      (token) => name.includes(token) || caption.includes(token)
    );
  });
};

/**
 * Stable translation key of a committed value: its own nonempty `nameKey`, or
 * the key borrowed from the single current option with the same `id`.
 */
export const findOptionNameKey = (
  value: FilterBarSelectOption,
  values: readonly FilterBarSelectOption[] | undefined
): string | undefined => {
  if (value.nameKey) return value.nameKey;

  if (value.id === undefined || value.id === null || !values) return undefined;

  const matches = values.filter((item) => item.id === value.id);

  return matches.length === 1 ? matches[0]?.nameKey || undefined : undefined;
};

/** Resolves an option's name in the panel and in search, without borrowing keys by id. */
export const resolveOptionName = (
  option: FilterBarSelectOption,
  pipe: FilterBarPipe,
  nameResolver?: FilterBarNameResolver
): string =>
  nameResolver && option.nameKey
    ? (nameResolver({
        kind: 'select-option',
        source: option,
        fallback: option.name,
        nameKey: option.nameKey,
        pipe,
      }) ?? option.name)
    : option.name;

/** Displayed values of a committed selection: keyed restored values plus matched current options. */
export const getDisplayValues = (
  committed: readonly FilterBarSelectOption[] | null | undefined,
  values: readonly FilterBarSelectOption[] | undefined,
  compareWith?: FilterBarOptionComparator
): FilterBarSelectOption[] => {
  if (!committed?.length) return [];

  if (committed.some((value) => value.nameKey)) {
    return committed.filter(
      (value) =>
        value.nameKey ||
        values?.some((option) => compareOptions(option, value, compareWith))
    );
  }

  return committed.filter((value) =>
    values?.some((option) => compareOptions(option, value, compareWith))
  );
};

/** Trigger text of a single selected option: resolved key, custom text, or the name alone. */
export const getOptionTriggerText = (
  value: FilterBarSelectOption,
  values: readonly FilterBarSelectOption[] | undefined,
  pipe: FilterBarPipe,
  nameResolver: FilterBarNameResolver | undefined,
  hasCustomRenderer: boolean,
  getOptionText?: FilterBarOptionTextResolver
): string => {
  const nameKey = findOptionNameKey(value, values);

  if (nameKey) {
    return (
      nameResolver?.({
        kind: 'select-option',
        source: value,
        fallback: value.name,
        nameKey,
        pipe,
      }) ?? value.name
    );
  }

  if (hasCustomRenderer && getOptionText) return getOptionText(value);

  return value.name;
};
