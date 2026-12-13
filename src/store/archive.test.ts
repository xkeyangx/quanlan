import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { LAB_BADGES_KEY, labIDs, readLabBadges, saveLabBadge } from "../lib/lesson/exploration-labs.ts";
import { ACTIVITY_KEY } from "../lib/activity.ts";
import { CLASS_LOG_KEY } from "../lib/lesson/class-log.ts";
import { todayStamp } from "../lib/math/progress.ts";
import { createPracticeBackup, readPracticeBackup } from "../lib/math/practice-backup.ts";
import { REVIEW_CONTENT_KEY, REVIEW_SCHEDULE_KEY } from "../lib/math/review.ts";
import { SAVE_KEY, TOPUP_KEY, emptyPersist } from "../lib/math/save.ts";
import { createMathStore } from "./math.ts";

let storage: Map<string, string>;
let attempted: string[];
let failKey: string | null;
const read = (key: string) => JSON.parse(storage.get(key) ?? "{}");

beforeEach(() => {
  storage = new Map([[SAVE_KEY, JSON.stringify(emptyPersist())]]);
  attempted = [];
  failKey = null;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      attempted.push(key);
      if (key === failKey) throw new DOMException("quota", "QuotaExceededError");
      storage.set(key, value);
    },
    removeItem: (key: string) => { attempted.push(key); storage.delete(key); },
  } });
});

function open() {
  const tab = createMathStore();
  tab.getState().hydrate();
  return tab;
}

function backup() {
  const save = { ...emptyPersist(), xp: 50, stats: { answered: 2, correct: 1 }, revision: 999, archiveEpoch: 999 };
  save.wishes = { ...save.wishes, balance: 4, pin: "9876" };
  const envelope = createPracticeBackup({
    [SAVE_KEY]: save,
    [CLASS_LOG_KEY]: { "make-ten": { attempts: 2, correct: 1, lastAt: 9 } },
    [ACTIVITY_KEY]: { [todayStamp()]: { n: 2, ok: 1 } },
    [REVIEW_CONTENT_KEY]: {},
    [REVIEW_SCHEDULE_KEY]: {},
    [TOPUP_KEY]: { balance: 200, orders: [] },
  }, "null");
  assert.equal(envelope.version, 2);
  assert.equal(Object.hasOwn(envelope.data[SAVE_KEY], "revision"), false);
  return readPracticeBackup(JSON.stringify(envelope));
}

test("旧页打开和切后台都不写，另一页恢复后的新代际留在磁盘", () => {
  const a = open(), b = open();
  assert.equal(a.getState().persist(), true);
  assert.equal(attempted.length, 0);
  const { data, extras } = backup();
  assert.equal(b.getState().restore(data, extras), true);
  const restored = new Map(storage);
  attempted.length = 0;
  assert.equal(a.getState().persist(), false);
  assert.equal(attempted.length, 0);
  assert.deepEqual(storage, restored);
  assert.equal(a.getState().storageBlocked, true);
  assert.equal(a.getState().storageError, "另一个页面更新了学习记录，请刷新后继续");
  const reopened = open().getState();
  assert.equal(reopened.xp, 50);
  assert.equal(reopened.revision, 1);
  assert.equal(reopened.archiveEpoch, 1);
});

test("旧页有未保存的主档与侧账时也不能覆盖已恢复的新代际", () => {
  const a = open(), b = open();
  failKey = SAVE_KEY;
  a.getState().startDaily();
  a.getState().submit("错");
  assert.equal(a.getState().stats.answered, 1);
  assert.equal(storage.has(ACTIVITY_KEY), false);
  failKey = null;
  const { data, extras } = backup();
  assert.equal(b.getState().restore(data, extras), true);
  const restored = new Map(storage);
  a.getState().checkArchive();
  assert.equal(a.getState().archiveStale, true);
  assert.equal(a.getState().persist(), false);
  assert.equal(a.getState().restore(data, extras), false);
  a.getState().recordPracticeAnswer(true, "make-ten");
  assert.deepEqual(storage, restored);
});

test("同代际发生修订时放弃旧页修改，刷新后的页面可继续追加", () => {
  const a = open(), b = open();
  b.getState().setGrade(5);
  assert.deepEqual([read(SAVE_KEY).revision, read(SAVE_KEY).archiveEpoch], [1, 0]);
  a.getState().setGrade(1);
  assert.equal(a.getState().archiveStale, true);
  assert.equal(read(SAVE_KEY).selectedGrade, 5);
  const reopened = open();
  reopened.getState().setMuted(true);
  assert.deepEqual([read(SAVE_KEY).revision, read(SAVE_KEY).archiveEpoch], [2, 0]);
  assert.equal(read(SAVE_KEY).selectedGrade, 5);
});

for (const key of [SAVE_KEY, REVIEW_SCHEDULE_KEY, ACTIVITY_KEY]) {
  test(`答题存储写入 ${key} 失败时保留主档、复习和每日题数，重试只保存一次`, async () => {
    const tab = open();
    const before = new Map(storage);
    failKey = key;
    tab.getState().startDaily();
    tab.getState().submit("错");
    assert.deepEqual(storage, before);
    if (key === SAVE_KEY) assert.deepEqual(attempted, [SAVE_KEY]);
    assert.match(tab.getState().storageError ?? "", /未能保存/);
    assert.equal(tab.getState().stats.answered, 1);
    const exportable = await tab.getState().backupSnapshot();
    assert.equal(exportable.state.stats.answered, 1);
    assert.deepEqual(exportable.activity, { [todayStamp()]: { n: 1, ok: 0 } });
    failKey = null;
    assert.equal(tab.getState().persist(), true);
    assert.equal(read(SAVE_KEY).stats.answered, 1);
    assert.deepEqual(read(ACTIVITY_KEY)[todayStamp()], { n: 1, ok: 0 });
    assert.equal(Object.keys(read(REVIEW_SCHEDULE_KEY)).length, 1);
  });
}

test("课堂写入每日题数失败时，课堂和损坏原文的副本一同回滚", () => {
  storage.set(CLASS_LOG_KEY, "broken");
  const tab = open();
  const before = new Map(storage);
  failKey = ACTIVITY_KEY;
  tab.getState().recordPracticeAnswer(true, "make-ten");
  assert.deepEqual(storage, before);
  failKey = null;
  tab.getState().persist();
  assert.equal(read(CLASS_LOG_KEY)["make-ten"].attempts, 1);
  assert.equal(storage.get(CLASS_LOG_KEY + ".unreadable"), "broken");
  assert.equal(read(ACTIVITY_KEY)[todayStamp()].n, 1);
});

test("读入备份后不调用 restore 时存储不变，确认恢复才写入并保留本机愿望、口令、点数和订单", () => {
  const local = emptyPersist();
  local.wishes = { ...local.wishes, balance: 9, pin: "2580", wishes: [{ id: "local", text: "读一本书", price: 3, createdAt: 1 }] };
  storage.set(SAVE_KEY, JSON.stringify({ ...local, archiveEpoch: 2, revision: 7 }));
  const points = '{"balance":300,"orders":[{"id":"KQ2345","points":300,"payableFen":301,"createdAt":1,"redeemed":true}]}';
  storage.set(TOPUP_KEY, points);
  const tab = open();
  const before = new Map(storage);
  const preview = backup();
  assert.equal(preview.data.stats.answered, 2);
  assert.deepEqual(storage, before);
  assert.equal(attempted.length, 0);
  const { data, extras } = backup();
  assert.equal(tab.getState().restore(data, extras), true);
  assert.deepEqual(read(SAVE_KEY).wishes, local.wishes);
  assert.equal(storage.get(TOPUP_KEY), points);
  assert.equal(attempted.includes(TOPUP_KEY), false);
  assert.deepEqual([read(SAVE_KEY).revision, read(SAVE_KEY).archiveEpoch], [8, 3]);
  assert.equal(read(SAVE_KEY).stats.answered, 2);
});

test("恢复写入最后一个侧账失败后，五键和代际回滚", () => {
  const tab = open();
  tab.getState().startDaily();
  tab.getState().submit("错");
  const before = new Map(storage);
  failKey = ACTIVITY_KEY;
  const { data, extras } = backup();
  assert.equal(tab.getState().restore(data, extras), false);
  assert.deepEqual(storage, before);
  assert.equal(tab.getState().revision, 1);
  assert.equal(tab.getState().archiveEpoch, 0);
});

function useLocks(request: (name: string, callback: () => unknown) => Promise<unknown>) {
  const had = Object.prototype.hasOwnProperty.call(globalThis, "window");
  const previous = had ? Object.getOwnPropertyDescriptor(globalThis, "window") : undefined;
  Object.defineProperty(globalThis, "window", { configurable: true, writable: true, value: { navigator: { locks: { request } } } });
  return () => {
    if (previous) Object.defineProperty(globalThis, "window", previous);
    else delete (globalThis as { window?: unknown }).window;
  };
}

test("基线未建立时先隐藏或先改年级，不会误报只读", () => {
  const saved = { ...emptyPersist(), xp: 40, selectedGrade: 2 as const };
  storage.set(SAVE_KEY, JSON.stringify(saved));
  const hidden = createMathStore();
  assert.equal(hidden.getState().persist(undefined, true), false);
  assert.equal(hidden.getState().archiveStale, false);
  assert.equal(hidden.getState().storageBlocked, false);
  assert.equal(hidden.getState().storageError, null);
  assert.equal(JSON.parse(storage.get(SAVE_KEY)!).xp, 40);
  hidden.getState().hydrate();
  assert.equal(hidden.getState().archiveStale, false);
  assert.equal(hidden.getState().storageBlocked, false);
  assert.equal(hidden.getState().xp, 40);
  assert.equal(hidden.getState().selectedGrade, 2);

  storage.set(SAVE_KEY, JSON.stringify(saved));
  const graded = createMathStore();
  graded.getState().setGrade(6);
  assert.equal(graded.getState().archiveStale, false);
  assert.equal(graded.getState().storageBlocked, false);
  assert.equal(graded.getState().storageError, null);
  assert.equal(JSON.parse(storage.get(SAVE_KEY)!).selectedGrade, 2);
  assert.equal(JSON.parse(storage.get(SAVE_KEY)!).xp, 40);
  graded.getState().hydrate();
  assert.equal(graded.getState().archiveStale, false);
  assert.equal(graded.getState().xp, 40);
  assert.equal(graded.getState().selectedGrade, 2);
});

test("切后台时锁回调延后，有修改同步写入，未修改不写", () => {
  const tab = open();
  const callbacks: Array<() => unknown> = [];
  const restore = useLocks((_name, callback) => {
    callbacks.push(callback);
    return new Promise(() => {});
  });
  try {
    assert.equal(tab.getState().persist(undefined, true), true);
    assert.equal(attempted.length, 0);
    tab.getState().recordPracticeAnswer(true, "make-ten");
    assert.equal(storage.has(ACTIVITY_KEY), false);
    assert.equal(storage.has(CLASS_LOG_KEY), false);
    assert.equal(tab.getState().persist(undefined, true), true);
    assert.equal(read(ACTIVITY_KEY)[todayStamp()].n, 1);
    assert.equal(read(CLASS_LOG_KEY)["make-ten"].attempts, 1);
    assert.equal(tab.getState().archiveStale, false);
    assert.equal(tab.getState().storageError, null);
    const writes = attempted.length;
    assert.ok(writes > 0);
    for (const callback of callbacks) callback();
    assert.equal(attempted.length, writes);
    assert.equal(read(ACTIVITY_KEY)[todayStamp()].n, 1);
  } finally { restore(); }
});

test("切后台时锁请求以 AbortError 拒绝，有修改同步写入，未修改不写", async () => {
  const tab = open();
  const restore = useLocks(() => Promise.reject(new DOMException("The operation was aborted.", "AbortError")));
  try {
    const before = storage.get(SAVE_KEY);
    assert.equal(tab.getState().persist(undefined, true), true);
    assert.equal(storage.get(SAVE_KEY), before);
    assert.equal(attempted.length, 0);
    tab.setState({ muted: true });
    assert.equal(tab.getState().persist(undefined, true), true);
    assert.equal(JSON.parse(storage.get(SAVE_KEY)!).muted, true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(tab.getState().storageError, null);
    assert.equal(tab.getState().archiveStale, false);
    assert.equal(JSON.parse(storage.get(SAVE_KEY)!).muted, true);
    const writes = attempted.length;
    assert.equal(tab.getState().persist(undefined, true), true);
    assert.equal(attempted.length, writes);
  } finally { restore(); }
});

test("同题重复提交时主档与每日题数只记录一次", () => {
  const tab = open();
  tab.getState().startDaily();
  const answer = tab.getState().session!.questions[0].answer;
  assert.equal(tab.getState().submit(answer), true);
  assert.equal(tab.getState().submit(answer), false);
  assert.equal(read(SAVE_KEY).revision, 1);
  assert.deepEqual(read(SAVE_KEY).stats, { answered: 1, correct: 1 });
  assert.deepEqual(read(ACTIVITY_KEY)[todayStamp()], { n: 1, ok: 1 });
});

function badgeFile(ids: unknown = ["shape", "privacy"]) {
  return createPracticeBackup({
    [SAVE_KEY]: { ...emptyPersist(), stats: { answered: 7, correct: 5 } },
    [CLASS_LOG_KEY]: { "make-ten": { attempts: 3, correct: 2, lastAt: 1 } },
    [ACTIVITY_KEY]: {}, [REVIEW_CONTENT_KEY]: {}, [REVIEW_SCHEDULE_KEY]: {},
    [LAB_BADGES_KEY]: ids,
  }, "null");
}

test("徽章扩展独立版本化，五键不变，全量往返去重，刷新后仍在", async () => {
  storage.set(LAB_BADGES_KEY, JSON.stringify([...labIDs, "shape"]));
  const t = open();
  const snapshot = await t.getState().backupSnapshot();
  const file = badgeFile(snapshot.labBadges);
  assert.equal(file.version, 2);
  assert.equal(Object.keys(file.data).length, 5);
  assert.deepEqual(file.labBadges, { version: 1, ids: labIDs });
  storage = new Map();
  const { data, extras } = readPracticeBackup(JSON.stringify(file));
  assert.equal(await open().getState().restore(data, extras), true);
  assert.equal(open().getState().stats.answered, 7);
  assert.equal(read(CLASS_LOG_KEY)["make-ten"].attempts, 3);
  assert.deepEqual(readLabBadges(localStorage), labIDs);
});

test("读档预览不落盘，确认前另页新获徽章按最新并集保留；重复导入不写徽章", async () => {
  storage.set(LAB_BADGES_KEY, '["turtle"]');
  const tab = open();
  const before = new Map(storage);
  const { data, extras } = readPracticeBackup(JSON.stringify(badgeFile()));
  assert.deepEqual(storage, before);
  assert.equal(attempted.length, 0);
  saveLabBadge(localStorage, "heat");
  assert.equal(await tab.getState().restore(data, extras), true);
  assert.deepEqual(readLabBadges(localStorage), ["shape", "privacy", "heat", "turtle"]);
  attempted.length = 0;
  assert.equal(await tab.getState().restore(data, extras), true);
  assert.ok(!attempted.includes(LAB_BADGES_KEY));
});

test("无徽章旧档和空扩展不清空、不规范化本机已有字节", async () => {
  const raw = '[ "privacy", "shape" ]';
  storage.set(LAB_BADGES_KEY, raw);
  const file = badgeFile([]);
  assert.ok(!Object.hasOwn(file, "labBadges"));
  for (const candidate of [
    { app: "kaiqiao", format: 1, data: emptyPersist() },
    { ...file, version: 1 }, file, { ...file, labBadges: { version: 1, ids: [] } },
  ]) {
    const { data, extras } = readPracticeBackup(JSON.stringify(candidate));
    assert.equal(await open().getState().restore(data, extras), true);
    assert.equal(storage.get(LAB_BADGES_KEY), raw);
    assert.ok(!attempted.includes(LAB_BADGES_KEY));
  }
});

test("徽章扩展损坏、未知版本或夹带非白名单值时拒绝，练习与课堂不写入", () => {
  for (const labBadges of [null, [], {}, { version: 2, ids: [] }, { version: 1, ids: null },
    { version: 1, ids: ["shape", "unknown"] }, { version: 1, ids: [1] }, { version: 1, ids: [{}] }]) {
    assert.throws(() => readPracticeBackup(JSON.stringify({ ...badgeFile(), labBadges })), /徽章/);
  }
  assert.throws(() => badgeFile(["shape", "unknown"]), /徽章/);
  assert.equal(attempted.length, 0);
});

test("本机徽章损坏或来自更新版本，不能当空集覆盖", async () => {
  const { data, extras } = readPracticeBackup(JSON.stringify(badgeFile()));
  for (const raw of ["{", '["future-lab"]', "{}"]) {
    storage.set(LAB_BADGES_KEY, raw);
    const t = open();
    assert.throws(() => t.getState().backupSnapshot(), /徽章/);
    assert.equal(await t.getState().restore(data, extras), false);
    assert.equal(storage.get(LAB_BADGES_KEY), raw);
    assert.equal(attempted.length, 0);
  }
});

test("写徽章配额失败，练习、同代际和侧账整体回滚", async () => {
  const t = open();
  storage.set(LAB_BADGES_KEY, '["heat"]');
  const before = new Map(storage);
  const { data, extras } = readPracticeBackup(JSON.stringify(badgeFile()));
  failKey = LAB_BADGES_KEY;
  assert.equal(await t.getState().restore(data, extras), false);
  assert.ok(attempted.includes(LAB_BADGES_KEY));
  assert.deepEqual(storage, before);
  assert.equal(t.getState().archiveEpoch, 0);
});

test("恢复正在写侧账时另一页得到新徽章，主档与侧账回滚、并发徽章原样保留", async () => {
  const t = open();
  storage.set(LAB_BADGES_KEY, '["heat"]');
  const before = new Map(storage);
  const { data, extras } = readPracticeBackup(JSON.stringify(badgeFile()));
  const original = localStorage.setItem;
  localStorage.setItem = (k, v) => {
    original(k, v);
    if (k === CLASS_LOG_KEY) storage.set(LAB_BADGES_KEY, '["heat","parity"]');
  };
  assert.equal(await t.getState().restore(data, extras), false);
  assert.equal(t.getState().archiveStale, true);
  before.set(LAB_BADGES_KEY, '["heat","parity"]');
  assert.deepEqual(storage, before);
  assert.ok(!attempted.includes(LAB_BADGES_KEY));
});
