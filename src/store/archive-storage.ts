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

function archiveLocks(): LockManager | undefined {
  const scope = globalThis as typeof globalThis & { window?: Window };
  return scope.window?.navigator?.locks;
}

function lockDenied(error: unknown): boolean {
  return error instanceof DOMException && ["SecurityError", "NotSupportedError", "AbortError"].includes(error.name);
}

/**
 * 锁只用于互斥。sync 为 true 时（切后台、关闭页面、建立基线），读-比较-写必须在本次调用里完成：
 * 回调延后、拿不到锁或被中止（含 AbortError）时，仍执行同一段 action，不把中止当成保存失败。
 */
export function withArchiveLock<T>(key: string, action: () => T, failed: (error: unknown) => T, sync = false): T | Promise<T> {
  const locks = archiveLocks();
  if (!locks) return action();
  if (sync) {
    let ran = false;
    let result = undefined as T;
    const once = () => {
      if (ran) return result;
      ran = true;
      result = action();
      return result;
    };
    try {
      const pending = locks.request(key, () => once());
      if (ran) return result;
      void Promise.resolve(pending).catch(() => { if (!ran) once(); });
      return once();
    } catch { return once(); }
  }
  let entered = false;
  return locks.request(key, () => {
    entered = true;
    return action();
  }).catch((error: unknown) => {
    // 某些浏览器在本地文件或存储受限时提供接口，但拒绝加锁。被中止时也要完成同一段写入。
    if (!entered && lockDenied(error)) return action();
    return failed(error);
  });
}
