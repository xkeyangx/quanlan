import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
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
