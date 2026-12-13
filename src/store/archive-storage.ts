type StorageAccess = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Writes = Map<string, string | null>;

export class ArchiveRollbackError extends Error {}

/** 写入前重读发现主档原文已经变了：本页的内存是旧的，不能覆盖。 */
export class ArchiveConflictError extends Error {
  constructor() {
    super("另一个页面更新了学习记录");
    this.name = "ArchiveConflictError";
  }
}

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

export type ArchiveBaseline = { key: string; raw: string | null };
export function writeArchive(storage: StorageAccess, writes: Writes, expected?: ArchiveBaseline, sideBaseline?: ArchiveBaseline): void {
  const previous = [...writes].map(([key, value]) => ({ key, value, old: storage.getItem(key) }));
  // 同一次同步调用里、真正改存储之前再读一次。没有 Web Locks、加锁被拒绝，
  // 或 persist(sync=true) 不能等锁时，都靠这次比较挡住旧页覆盖。
  if (expected && storage.getItem(expected.key) !== expected.raw) throw new ArchiveConflictError();
  const changed: typeof previous = [];
  const write = (key: string, value: string | null) => {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  };
  try {
    for (const entry of previous) {
      // 独立写入的徽章不会提高主档修订号；合并后若另页又获徽章，回退本次写入，不覆盖它。
      if (entry.key === sideBaseline?.key && (entry.old !== sideBaseline.raw || storage.getItem(entry.key) !== sideBaseline.raw)) {
        throw new ArchiveConflictError();
      }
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
 * 锁只用于互斥。没有 navigator.locks，或加锁被拒绝时，仍执行同一段 action。
 * 防旧页覆盖不靠锁本身：action 写入前会重读主档原文（见 writeArchive 的 expected），
 * 和本页上次看到的文本不一致就放弃，不能把内存里的旧状态写回去。
 * sync 为 true 时（切后台、关闭页面、建立基线）读-比较-写必须在本次调用里完成，不能等锁回调；
 * 原文已经变了就放弃，不把「没拿到锁」当成可以覆盖新存档。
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
