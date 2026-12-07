type StorageAccess = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Writes = Map<string, string | null>;

export class ArchiveRollbackError extends Error {}

/** 先在内存里准备侧账，连同损坏原文的副本一起提交。 */
export function stageRecords(storage: StorageAccess, update: (staged: StorageAccess) => void): Writes {
  const writes: Writes = new Map();
  let readFailed = false;
  update({
    getItem(key) {
      if (writes.has(key)) return writes.get(key) ?? null;
      try { return storage.getItem(key); } catch (error) { readFailed = true; throw error; }
    },
    setItem: (key, value) => { writes.set(key, value); },
    removeItem: (key) => { writes.set(key, null); },
  });
  if (readFailed) throw new Error("archive read failed");
  return writes;
}

export function writeArchive(storage: StorageAccess, writes: Writes): void {
  const previous = [...writes].map(([key, value]) => ({ key, value, old: storage.getItem(key) }));
  const changed: typeof previous = [];
  const write = (key: string, value: string | null) => {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  };
  try {
    for (const entry of previous) {
      if (entry.old === entry.value) continue;
      write(entry.key, entry.value);
      changed.push(entry);
      if (storage.getItem(entry.key) !== entry.value) throw new Error("archive readback failed");
    }
  } catch (error) {
    let reverted = true;
    for (const { key, old, value } of changed.reverse()) {
      try {
        const current = storage.getItem(key);
        if (current === value) write(key, old);
        if (storage.getItem(key) !== old) reverted = false;
      } catch { reverted = false; }
    }
    if (!reverted) throw new ArchiveRollbackError();
    throw error;
  }
}

export function withArchiveLock<T>(key: string, action: () => T, failed: (error: unknown) => T): T | Promise<T> {
  const locks = typeof window === "undefined" ? undefined : window.navigator.locks;
  if (!locks) return action();
  let entered = false;
  return locks.request(key, () => {
    entered = true;
    return action();
  }).catch((error: unknown) => {
    // 某些浏览器在本地文件或存储受限时提供接口，但拒绝加锁。
    if (!entered && error instanceof DOMException && ["SecurityError", "NotSupportedError"].includes(error.name)) return action();
    return failed(error);
  });
}
