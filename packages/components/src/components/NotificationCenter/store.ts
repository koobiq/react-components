import type {
  NotificationCenterEntry,
  NotificationCenterItem,
  NotificationCenterSnapshot,
  NotificationCenterStore,
  NotificationCenterStoreOptions,
} from './types';

export type NotificationToastBridge = {
  show(
    item: NotificationCenterEntry,
    lifecycle: { onRead(): void; onClose(): void }
  ): string | null;
  close(key: string): void;
};

export type NotificationCenterStoreActions = {
  canRequestNextPage: boolean;
  requestNextPage(): void;
  requestReload(): void;
  readItem(item: NotificationCenterEntry): void;
  readAndRemove(item: NotificationCenterEntry): void;
};

type EntryRecord = {
  entry: NotificationCenterEntry;
  live: boolean;
  toastKey: string | null;
  toastHandle: object | null;
};

type BooleanFlag =
  | 'silentMode'
  | 'loadingMode'
  | 'errorMode'
  | 'loadingMore'
  | 'loadMoreErrorMode'
  | 'hasMore';

const GENERATED_ID_PREFIX = 'kbq-notification-center-';

const storeActions = new WeakMap<
  NotificationCenterStore,
  NotificationCenterStoreActions
>();

const formatUnreadCount = (count: number): string => {
  if (count === 0) {
    return '';
  }

  return count > 99 ? '99+' : String(count);
};

const hasExplicitId = (
  item: NotificationCenterItem
): item is NotificationCenterItem & { id: string } =>
  typeof item.id === 'string' && item.id.length > 0;

const normalizeEntry = (
  item: NotificationCenterItem,
  id: string
): NotificationCenterEntry =>
  Object.freeze({
    ...item,
    id,
    read: item.read ?? false,
    status: item.status ?? 'info',
  });

const hasSameEntryData = (
  current: NotificationCenterEntry,
  next: NotificationCenterEntry
): boolean =>
  current.id === next.id &&
  current.read === next.read &&
  current.date === next.date &&
  current.status === next.status &&
  current.icon === next.icon &&
  current.title === next.title &&
  current.caption === next.caption &&
  current.content === next.content &&
  current.actions === next.actions;

const countUnread = (items: readonly NotificationCenterEntry[]): number =>
  items.reduce((count, item) => count + (item.read ? 0 : 1), 0);

const createSnapshot = (
  items: readonly NotificationCenterEntry[],
  lastRead: NotificationCenterEntry | null = null
): NotificationCenterSnapshot =>
  Object.freeze({
    items,
    lastRead,
    unreadCount: formatUnreadCount(countUnread(items)),
    silentMode: false,
    loadingMode: false,
    errorMode: false,
    loadingMore: false,
    loadMoreErrorMode: false,
    hasMore: true,
  });

const isLiveRecord = (
  sources: WeakMap<object, EntryRecord>,
  item: NotificationCenterItem
): EntryRecord | undefined => {
  const record = sources.get(item);

  return record?.live ? record : undefined;
};

export function createStore(
  options: NotificationCenterStoreOptions = {},
  toast?: NotificationToastBridge
): NotificationCenterStore {
  const { initialItems = [], onRead, onDelete, onReload, onNextPage } = options;

  const inputSources = new WeakMap<object, EntryRecord>();
  const entryOwners = new WeakMap<object, EntryRecord>();
  const records = new Set<EntryRecord>();
  const listeners = new Set<() => void>();
  let sequence = 0;
  let disposed = false;

  const nextGeneratedId = (usedIds: Set<string>): string => {
    let id = `${GENERATED_ID_PREFIX}${(sequence += 1)}`;

    while (usedIds.has(id)) {
      id = `${GENERATED_ID_PREFIX}${(sequence += 1)}`;
    }

    usedIds.add(id);

    return id;
  };

  const registerRecord = (
    item: NotificationCenterItem,
    id: string
  ): EntryRecord => {
    const entry = normalizeEntry(item, id);

    const record: EntryRecord = {
      entry,
      live: true,
      toastKey: null,
      toastHandle: null,
    };

    records.add(record);
    inputSources.set(item, record);
    inputSources.set(entry, record);
    entryOwners.set(entry, record);

    return record;
  };

  let snapshot = createSnapshot([]);

  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  const detachToast = (record: EntryRecord): string | null => {
    const key = record.toastKey;

    record.toastKey = null;
    record.toastHandle = null;

    return key;
  };

  const closeToastKeys = (keys: readonly string[]) => {
    if (!toast) {
      return;
    }

    for (const key of keys) {
      toast.close(key);
    }
  };

  const closeToast = (record: EntryRecord) => {
    const key = detachToast(record);

    if (key !== null) {
      closeToastKeys([key]);
    }
  };

  const publish = (next: NotificationCenterSnapshot) => {
    snapshot = next;
    notify();
  };

  const markRecordRead = (record: EntryRecord) => {
    if (disposed || !record.live || record.entry.read) {
      return;
    }

    const entry = Object.freeze({ ...record.entry, read: true });

    const items = snapshot.items.map((item) =>
      item === record.entry ? entry : item
    );

    record.entry = entry;
    inputSources.set(entry, record);
    entryOwners.set(entry, record);

    publish(
      Object.freeze({
        ...snapshot,
        items,
        lastRead: entry,
        unreadCount: formatUnreadCount(countUnread(items)),
      })
    );

    onRead?.(entry);
  };

  const showToast = (record: EntryRecord) => {
    if (disposed || !record.live || snapshot.silentMode || !toast) {
      return;
    }

    const handle = {};

    record.toastHandle = handle;

    const key = toast.show(record.entry, {
      onRead: () => {
        if (disposed || !record.live || record.toastHandle !== handle) {
          return;
        }

        markRecordRead(record);
      },
      onClose: () => {
        if (disposed || record.toastHandle !== handle) {
          return;
        }

        // Keep the handle so a keyboard read deferred until after the action
        // that closed its toast can still mark the live entry read.
        record.toastKey = null;
      },
    });

    if (disposed || !record.live) {
      record.toastHandle = null;

      if (key !== null) {
        toast.close(key);
      }

      return;
    }

    if (record.toastHandle !== handle) {
      if (key !== null) {
        toast.close(key);
      }

      return;
    }

    record.toastKey = key;

    if (key === null) {
      record.toastHandle = null;
    }
  };

  const removeRecords = (
    candidates: Iterable<EntryRecord>,
    type: 'item' | 'group' | 'all',
    beforeDelete?: () => void,
    lastRead?: NotificationCenterEntry
  ) => {
    if (disposed) {
      return;
    }

    const removed: EntryRecord[] = [];
    const seen = new Set<EntryRecord>();

    for (const record of candidates) {
      if (record.live && !seen.has(record)) {
        seen.add(record);
        removed.push(record);
      }
    }

    if (removed.length === 0) {
      return;
    }

    const removedEntries = removed.map((record) => record.entry);
    const toastKeys: string[] = [];

    // Detach every record and its toast before notifying subscribers so a
    // reentrant push or replacement cannot overwrite the new snapshot.
    for (const record of removed) {
      record.live = false;
      records.delete(record);
      const key = detachToast(record);

      if (key !== null) {
        toastKeys.push(key);
      }
    }

    const removedRecords = new Set(removed);

    const items = snapshot.items.filter((item) => {
      const record = entryOwners.get(item);

      return !record || !removedRecords.has(record);
    });

    try {
      publish(
        Object.freeze({
          ...snapshot,
          items,
          lastRead: lastRead ?? snapshot.lastRead,
          unreadCount: formatUnreadCount(countUnread(items)),
        })
      );
    } finally {
      closeToastKeys(toastKeys);
    }

    try {
      beforeDelete?.();
    } finally {
      onDelete?.({ type, items: removedEntries });
    }
  };

  const findRecordById = (id: string): EntryRecord | undefined => {
    for (const record of records) {
      if (record.entry.id === id) {
        return record;
      }
    }

    return undefined;
  };

  const replaceItems = (items: readonly NotificationCenterItem[]) => {
    if (disposed) {
      return;
    }

    const uniqueItems: NotificationCenterItem[] = [];
    const seenInputs = new Set<NotificationCenterItem>();

    for (const item of items) {
      if (!seenInputs.has(item)) {
        seenInputs.add(item);
        uniqueItems.push(item);
      }
    }

    const matched = new Map<NotificationCenterItem, EntryRecord>();
    const usedRecords = new Set<EntryRecord>();

    // Retained input references win first so generated IDs survive refreshes.
    for (const item of uniqueItems) {
      const record = isLiveRecord(inputSources, item);

      if (record && !usedRecords.has(record)) {
        matched.set(item, record);
        usedRecords.add(record);
      }
    }

    const unmatchedById = new Map<string, EntryRecord>();

    for (const record of records) {
      if (!usedRecords.has(record)) {
        unmatchedById.set(record.entry.id, record);
      }
    }

    // Then fresh objects match an unambiguous prior ID.
    for (const item of uniqueItems) {
      if (matched.has(item) || !hasExplicitId(item)) {
        continue;
      }

      const record = unmatchedById.get(item.id);

      if (record) {
        matched.set(item, record);
        usedRecords.add(record);
        unmatchedById.delete(item.id);
      }
    }

    const retainedRecords = new Set(matched.values());

    const leavingRecords = [...records].filter(
      (record) => !retainedRecords.has(record)
    );

    const toastKeys: string[] = [];

    for (const record of leavingRecords) {
      record.live = false;
      records.delete(record);
      const key = detachToast(record);

      if (key !== null) {
        toastKeys.push(key);
      }
    }

    const usedIds = new Set<string>();

    for (const record of retainedRecords) {
      usedIds.add(record.entry.id);
    }

    // Reserve explicit IDs for new entries before generating any fallback IDs.
    for (const item of uniqueItems) {
      if (matched.has(item) || !hasExplicitId(item)) {
        continue;
      }

      if (!usedIds.has(item.id)) {
        usedIds.add(item.id);
        matched.set(item, registerRecord(item, item.id));
      }
    }

    const nextEntries = uniqueItems.map((item) => {
      const existing = matched.get(item);

      if (existing) {
        inputSources.set(item, existing);

        const read = item.read ?? existing.entry.read;

        const nextEntry = Object.freeze({
          ...normalizeEntry(item, existing.entry.id),
          read,
        });

        if (
          item === existing.entry ||
          hasSameEntryData(existing.entry, nextEntry)
        ) {
          return existing.entry;
        }

        existing.entry = nextEntry;
        inputSources.set(existing.entry, existing);
        entryOwners.set(existing.entry, existing);

        return existing.entry;
      }

      const record = registerRecord(item, nextGeneratedId(usedIds));

      matched.set(item, record);

      return record.entry;
    });

    const isUnchanged =
      leavingRecords.length === 0 &&
      nextEntries.length === snapshot.items.length &&
      nextEntries.every((entry, index) => entry === snapshot.items[index]);

    if (isUnchanged) {
      return;
    }

    try {
      publish(
        Object.freeze({
          ...snapshot,
          items: nextEntries,
          unreadCount: formatUnreadCount(countUnread(nextEntries)),
        })
      );
    } finally {
      closeToastKeys(toastKeys);
    }
  };

  const push = (item: NotificationCenterItem) => {
    if (disposed || isLiveRecord(inputSources, item)) {
      return;
    }

    const usedIds = new Set<string>();

    for (const record of records) {
      usedIds.add(record.entry.id);
    }

    const id =
      hasExplicitId(item) && !usedIds.has(item.id)
        ? item.id
        : nextGeneratedId(usedIds);

    const record = registerRecord(item, id);

    publish(
      Object.freeze({
        ...snapshot,
        items: [...snapshot.items, record.entry],
        unreadCount: formatUnreadCount(
          countUnread(snapshot.items) + (record.entry.read ? 0 : 1)
        ),
      })
    );

    showToast(record);
  };

  const markRead = (id: string) => {
    if (disposed) {
      return;
    }

    const record = findRecordById(id);

    if (record) {
      markRecordRead(record);
    }
  };

  const remove = (id: string) => {
    if (disposed) {
      return;
    }

    const record = findRecordById(id);

    if (record) {
      removeRecords([record], 'item');
    }
  };

  const removeGroup = (items: readonly NotificationCenterEntry[]) => {
    removeRecords(
      items.map((item) => entryOwners.get(item)).filter((r) => r !== undefined),
      'group'
    );
  };

  const removeAll = () => {
    removeRecords(records, 'all');
  };

  const hideToast = (id: string) => {
    if (disposed) {
      return;
    }

    const record = findRecordById(id);

    if (record) {
      closeToast(record);
    }
  };

  const dispose = () => {
    if (disposed) {
      return;
    }

    disposed = true;

    for (const record of records) {
      record.live = false;
      closeToast(record);
    }

    records.clear();
    snapshot = createSnapshot([]);
    notify();
    listeners.clear();
  };

  const setFlag = (flag: BooleanFlag, value: boolean) => {
    if (disposed || snapshot[flag] === value) {
      return;
    }

    publish(Object.freeze({ ...snapshot, [flag]: value }));
  };

  const store: NotificationCenterStore = {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      if (disposed) {
        return () => {};
      }

      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    replaceItems,
    push,
    markRead,
    remove,
    removeGroup,
    removeAll,
    hideToast,
    dispose,
    setSilentMode: (value) => setFlag('silentMode', value),
    setLoadingMode: (value) => setFlag('loadingMode', value),
    setErrorMode: (value) => setFlag('errorMode', value),
    setLoadingMore: (value) => setFlag('loadingMore', value),
    setLoadMoreErrorMode: (value) => setFlag('loadMoreErrorMode', value),
    setHasMore: (value) => setFlag('hasMore', value),
  };

  const actions: NotificationCenterStoreActions = {
    get canRequestNextPage() {
      return (
        !disposed &&
        Boolean(onNextPage) &&
        snapshot.hasMore &&
        !snapshot.loadingMode &&
        !snapshot.errorMode &&
        !snapshot.loadingMore &&
        !snapshot.loadMoreErrorMode
      );
    },
    requestNextPage() {
      if (actions.canRequestNextPage) {
        onNextPage?.();
      }
    },
    requestReload() {
      if (!disposed) {
        onReload?.();
      }
    },
    readItem(item) {
      const record = entryOwners.get(item);

      if (disposed || !record?.live) {
        return;
      }

      markRecordRead(record);
    },
    readAndRemove(item) {
      const record = entryOwners.get(item);

      if (disposed || !record?.live) {
        return;
      }

      const wasUnread = !record.entry.read;

      const readEntry = wasUnread
        ? Object.freeze({ ...record.entry, read: true })
        : record.entry;

      record.entry = readEntry;
      inputSources.set(readEntry, record);
      entryOwners.set(readEntry, record);

      removeRecords(
        [record],
        'item',
        () => {
          if (wasUnread) {
            onRead?.(readEntry);
          }
        },
        wasUnread ? readEntry : undefined
      );
    },
  };

  replaceItems(initialItems);
  storeActions.set(store, actions);

  return store;
}

export function getStoreActions(
  store: NotificationCenterStore
): NotificationCenterStoreActions {
  const actions = storeActions.get(store);

  if (!actions) {
    throw new Error('Unknown notification center store');
  }

  return actions;
}
