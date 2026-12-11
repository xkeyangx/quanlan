// 郑州全览文化传媒有限公司 保留所有权利（All Rights Reserved）

import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createMathStore } from "./math.ts";
import { emptyPersist, exportBackup, SAVE_KEY } from "../lib/math/save.ts";
import { readPracticeBackup } from "../lib/math/practice-backup.ts";
import { addWish, checkPin } from "../lib/math/wishes.ts";

let useMath: ReturnType<typeof createMathStore>;
let storage: Map<string, string>;
let failWrite: boolean;
beforeEach(() => {
  storage = new Map();
  failWrite = false;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (failWrite && key === SAVE_KEY) throw new DOMException("quota", "QuotaExceededError");
      storage.set(key, value);
    },
    removeItem: (key: string) => storage.delete(key),
  } });
  useMath = createMathStore();
});
const state = () => useMath.getState();

function openArchive() {
  const tab = createMathStore();
  tab.getState().hydrate();
  return tab;
}

function seedWish() {
  const save = emptyPersist();
  save.wishes = addWish({ ...save.wishes, balance: 6, weeklyLimit: 2 }, "一起读书", 3);
  storage.set(SAVE_KEY, JSON.stringify(save));
  return save.wishes.wishes[0]!.id;
}

describe("愿望券存档", () => {
  it("另一页提交申请后，旧页申请返回失败并保留原余额、券和修订", async () => {
    const wishId = seedWish();
    state().hydrate();
    const writer = openArchive();
    const original = state();
    assert.equal(await writer.getState().requestWish(wishId), null);
    const committed = new Map(storage);

    assert.equal(state().archiveStale, false);
    assert.match(await state().requestWish(wishId) ?? "", /请刷新后继续/);
    assert.equal(state().wishes, original.wishes);
    assert.equal(state().revision, original.revision);
    assert.deepEqual(storage, committed);
  });

  it("两个旧页确认都返回失败，包括还没收到存储通知的页面", async () => {
    const wishId = seedWish();
    state().hydrate();
    assert.equal(await state().requestWish(wishId), null);
    const pendingId = state().wishes.pending[0]!.id;
    const notified = openArchive();
    const unnotified = openArchive();
    assert.equal(await state().confirmWish(pendingId), null);
    const committed = new Map(storage);

    await notified.getState().checkArchive();
    assert.equal(notified.getState().archiveStale, true);
    assert.equal(unnotified.getState().archiveStale, false);
    for (const oldTab of [notified, unnotified]) {
      const oldWishes = oldTab.getState().wishes;
      assert.match(await oldTab.getState().confirmWish(pendingId) ?? "", /请刷新后继续/);
      assert.equal(oldTab.getState().wishes, oldWishes);
    }
    assert.deepEqual(storage, committed);
    const reopened = openArchive().getState();
    assert.equal(reopened.wishes.balance, 3);
    assert.equal(reopened.wishes.redeemedThisWeek, 1);
    assert.equal(reopened.wishes.pending.length, 0);
  });

  it("申请和确认写入失败时保留原余额、券、周计数和修订，重试可以成功", async () => {
    const wishId = seedWish();
    state().hydrate();
    const beforeRequest = new Map(storage);
    const original = state();
    failWrite = true;
    assert.match(await state().requestWish(wishId) ?? "", /申请失败.*未能保存/);
    assert.equal(state().wishes, original.wishes);
    assert.equal(state().revision, original.revision);
    assert.deepEqual(storage, beforeRequest);

    failWrite = false;
    assert.equal(await state().requestWish(wishId), null);
    const beforeConfirm = new Map(storage);
    const frozen = state();
    const pendingId = frozen.wishes.pending[0]!.id;
    failWrite = true;
    assert.match(await state().confirmWish(pendingId) ?? "", /确认失败.*未能保存/);
    assert.equal(state().wishes, frozen.wishes);
    assert.equal(state().wishes.balance, 3);
    assert.equal(state().revision, frozen.revision);
    assert.deepEqual(storage, beforeConfirm);

    failWrite = false;
    assert.equal(await state().confirmWish(pendingId), null);
    assert.equal(state().wishes.redeemedThisWeek, 1);
    assert.equal(state().wishes.balance, 3);
  });

  it("另一页已处理的券在两个旧页都无法退回，包括还没收到存储通知的页面", async () => {
    const wishId = seedWish();
    state().hydrate();
    assert.equal(await state().requestWish(wishId), null);
    const pendingId = state().wishes.pending[0]!.id;
    const notified = openArchive();
    const unnotified = openArchive();
    assert.equal(await state().confirmWish(pendingId), null);
    const committed = new Map(storage);

    await notified.getState().checkArchive();
    assert.equal(notified.getState().archiveStale, true);
    assert.equal(unnotified.getState().archiveStale, false);
    for (const oldTab of [notified, unnotified]) {
      const original = oldTab.getState();
      assert.equal(original.wishes.pending[0]?.id, pendingId);
      assert.match(await original.declineWish(pendingId, "下次再去") ?? "", /请刷新后继续/);
      assert.equal(oldTab.getState().wishes, original.wishes);
      assert.equal(oldTab.getState().revision, original.revision);
      assert.deepEqual(storage, committed);
    }
  });

  it("退回写入失败时保留原余额、券、修订和存储，重试成功后退回余额", async () => {
    const wishId = seedWish();
    state().hydrate();
    assert.equal(await state().requestWish(wishId), null);
    const frozen = state();
    const pendingId = frozen.wishes.pending[0]!.id;
    const beforeDecline = new Map(storage);
    failWrite = true;
    assert.match(await state().declineWish(pendingId, "下次再去") ?? "", /退回失败.*未能保存/);
    assert.equal(state().wishes, frozen.wishes);
    assert.equal(state().wishes.balance, 3);
    assert.equal(state().wishes.pending[0]?.id, pendingId);
    assert.equal(state().revision, frozen.revision);
    assert.deepEqual(storage, beforeDecline);

    failWrite = false;
    assert.equal(await state().declineWish(pendingId, "下次再去"), null);
    assert.equal(state().wishes.balance, 6);
    assert.equal(state().wishes.pending.length, 0);
    assert.equal(state().wishes.parentNote, "下次再去");
    assert.equal(state().revision, frozen.revision + 1);
    const reopened = openArchive().getState();
    assert.deepEqual(reopened.wishes, state().wishes);
    assert.equal(reopened.revision, state().revision);
  });

  it("双击申请和确认都排队使用同一档案锁，各自只提交一次", async (t) => {
    const wishId = seedWish();
    state().hydrate();
    const windowBefore = Object.getOwnPropertyDescriptor(globalThis, "window");
    t.after(() => {
      if (windowBefore) Object.defineProperty(globalThis, "window", windowBefore);
      else Reflect.deleteProperty(globalThis, "window");
    });
    let release!: () => void;
    let queue = new Promise<void>((resolve) => { release = resolve; });
    const keys: string[] = [];
    Object.defineProperty(globalThis, "window", { configurable: true, value: {
      navigator: { locks: { request(key: string, callback: () => unknown) {
        keys.push(key);
        const result = queue.then(callback);
        queue = result.then(() => {});
        return result;
      } } },
    } });

    const beforeRequest = new Map(storage);
    const requests = [state().requestWish(wishId), state().requestWish(wishId)];
    assert.equal(state().wishes.balance, 6);
    assert.deepEqual(storage, beforeRequest);
    release();
    assert.deepEqual(await Promise.all(requests), [null, "这个愿望已申请，正在等家长确认。"]);
    assert.equal(state().wishes.balance, 3);
    assert.equal(state().wishes.pending.length, 1);
    assert.equal(state().revision, 1);

    const pendingId = state().wishes.pending[0]!.id;
    const confirmations = [state().confirmWish(pendingId), state().confirmWish(pendingId)];
    assert.equal(state().wishes.pending.length, 1);
    assert.deepEqual(await Promise.all(confirmations), [null, "找不到这张待确认的券。"]);
    assert.deepEqual(keys, [SAVE_KEY, SAVE_KEY, SAVE_KEY, SAVE_KEY]);
    assert.equal(state().revision, 2);
    assert.equal(state().wishes.balance, 3);
    assert.equal(state().wishes.redeemedThisWeek, 1);
    assert.equal(state().wishes.pending.length, 0);
    assert.deepEqual(JSON.parse(storage.get(SAVE_KEY)!).wishes, state().wishes);
  });

  it("没有 Web Locks 时，旧页不能再次申请、确认或退回，同步保存也不覆盖新存档", async (t) => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, "window", previous);
      else Reflect.deleteProperty(globalThis, "window");
    });
    Object.defineProperty(globalThis, "window", { configurable: true, value: { navigator: {} } });
    const wishId = seedWish();
    state().hydrate();
    const staleRequest = openArchive();
    assert.equal(await state().requestWish(wishId), null);
    const requested = storage.get(SAVE_KEY)!;
    assert.match(await staleRequest.getState().requestWish(wishId) ?? "", /请刷新后继续/);
    assert.equal(storage.get(SAVE_KEY), requested);
    assert.equal(staleRequest.getState().wishes.balance, 6);
    assert.equal(staleRequest.getState().wishes.pending.length, 0);

    const holder = openArchive();
    const staleConfirm = openArchive();
    const quiet = openArchive();
    const pendingId = holder.getState().wishes.pending[0]!.id;
    assert.equal(await holder.getState().confirmWish(pendingId), null);
    const confirmed = storage.get(SAVE_KEY)!;
    assert.match(await staleConfirm.getState().confirmWish(pendingId) ?? "", /请刷新后继续/);
    assert.equal(storage.get(SAVE_KEY), confirmed);
    quiet.setState({ xp: 99 });
    assert.equal(await quiet.getState().persist(undefined, true), false);
    assert.equal(storage.get(SAVE_KEY), confirmed);
    assert.notEqual(JSON.parse(confirmed).xp, 99);

    const again = openArchive();
    assert.equal(await again.getState().requestWish(wishId), null);
    const decliner = openArchive();
    const lateDecline = openArchive();
    const declineId = decliner.getState().wishes.pending[0]!.id;
    assert.equal(await decliner.getState().declineWish(declineId, "下次再去"), null);
    const declined = storage.get(SAVE_KEY)!;
    assert.match(await lateDecline.getState().declineWish(declineId, "再退一次") ?? "", /请刷新后继续/);
    assert.equal(storage.get(SAVE_KEY), declined);
    // 确认已扣掉第一张的 3 盏，第二张退回后应回到 3。再退一次会变成 6。
    assert.equal(JSON.parse(declined).wishes.balance, 3);
    assert.equal(JSON.parse(declined).wishes.pending.length, 0);
    assert.equal(JSON.parse(declined).wishes.parentNote, "下次再去");
  });

  for (const lockError of ["NotSupportedError", "SecurityError", "AbortError"]) {
    it(`加锁请求被 ${lockError} 拒绝时，并行申请只冻结一次，旧页同步保存不覆盖`, async (t) => {
      const previous = Object.getOwnPropertyDescriptor(globalThis, "window");
      t.after(() => {
        if (previous) Object.defineProperty(globalThis, "window", previous);
        else Reflect.deleteProperty(globalThis, "window");
      });
      Object.defineProperty(globalThis, "window", { configurable: true, value: {
        navigator: { locks: { request: () => Promise.reject(new DOMException("denied", lockError)) } },
      } });
      const wishId = seedWish();
      state().hydrate();
      const other = openArchive();
      const quiet = openArchive();
      const results = await Promise.all([state().requestWish(wishId), other.getState().requestWish(wishId)]);
      assert.deepEqual(results.filter((result) => result === null), [null]);
      assert.match(results.find((result) => result !== null) ?? "", /请刷新后继续/);
      const saved = JSON.parse(storage.get(SAVE_KEY)!);
      assert.equal(saved.wishes.pending.length, 1);
      assert.equal(saved.wishes.balance, 3);
      quiet.setState({ xp: 77 });
      assert.equal(await quiet.getState().persist(undefined, true), false);
      assert.equal(JSON.parse(storage.get(SAVE_KEY)!).wishes.balance, 3);
      assert.equal(JSON.parse(storage.get(SAVE_KEY)!).xp, saved.xp);
      assert.match(quiet.getState().storageError ?? "", /请刷新后继续/);
    });
  }

  it("写入前重读发现原文已变时放弃本次申请，不改余额和券", async () => {
    const wishId = seedWish();
    state().hydrate();
    const original = storage.get(SAVE_KEY)!;
    const newer = JSON.stringify({ ...JSON.parse(original), revision: 4, xp: 9 });
    let reads = 0;
    let wrote = false;
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
      getItem: (key: string) => {
        if (key === SAVE_KEY) {
          reads += 1;
          if (reads === 4) {
            storage.set(SAVE_KEY, newer);
            return newer;
          }
        }
        return storage.get(key) ?? null;
      },
      setItem: (key: string, value: string) => {
        if (key === SAVE_KEY) wrote = true;
        storage.set(key, value);
      },
      removeItem: (key: string) => storage.delete(key),
    } });
    assert.match(await state().requestWish(wishId) ?? "", /请刷新后继续/);
    assert.equal(wrote, false, `reads=${reads}`);
    assert.equal(storage.get(SAVE_KEY), newer);
    assert.equal(state().wishes.balance, 6);
    assert.equal(state().wishes.pending.length, 0);
    assert.equal(state().revision, 0);
  });
});
function answer(ok = true) {
  const s = state().session!;
  state().submit(ok ? s.questions[s.index].answer : "错误答案");
}

describe("愿望券（store 集成）", () => {
  // 答题用时取自 performance.now：测试里把时钟钉住，每次慢答前进 3 秒。
  let fakeNow = 1_000_000;
  const realNow = globalThis.performance.now.bind(globalThis.performance);
  beforeEach(() => { fakeNow = 1_000_000; (globalThis.performance as { now: () => number }).now = () => fakeNow; });
  afterEach(() => { (globalThis.performance as { now: () => number }).now = realNow; });
  const answerSlow = (ok = true) => { fakeNow += 3000; answer(ok); };
  const lightByPractice = () => {
    state().startDaily();
    for (let i = 0; i < 10; i += 1) { answerSlow(); state().advance(); }
    assert.equal(state().lantern.today.lit, true);
  };
  /** 指定日期记 10 道慢答，点亮那天的灯笼、余额 +1。 */
  const lightOn = (dayOffset: number) => {
    const day = new Date();
    day.setDate(day.getDate() + dayOffset);
    for (let i = 0; i < 10; i += 1) state().recordLanternSubmission({ ms: 3000, now: day });
  };

  it("恢复第九题的备份、重开、换答题入口都不能重复发奖，次日正常发奖", () => {
    for (let i = 0; i < 9; i++) state().recordLanternSubmission({ ms: 3000 });
    const { data, extras } = readPracticeBackup(exportBackup(state()));
    state().recordLanternSubmission({ ms: 3000 });
    const today = state().lantern.today.date;
    assert.equal(state().wishes.creditedOn, today);
    for (let i = 0; i < 2; i++) {
      assert.equal(state().restore(data, extras), true);
      useMath = openArchive();
      assert.equal(state().wishes.creditedOn, today);
      assert.equal(state().lantern.today.counted, 9);
      if (i === 0) lightByPractice();
      else state().recordLanternSubmission({ ms: 3000 });
      assert.equal(state().wishes.balance, 1);
    }
    lightOn(1);
    assert.equal(openArchive().getState().wishes.balance, 2);
  });

  it("旧存档已点亮时恢复空白进度，同日不重发", () => {
    lightOn(0);
    const old = JSON.parse(storage.get(SAVE_KEY)!);
    delete old.wishes.creditedOn;
    storage.set(SAVE_KEY, JSON.stringify(old));
    useMath = openArchive();
    assert.equal(state().restore(emptyPersist()), true);
    lightOn(0);
    assert.equal(state().wishes.balance, 1);
  });

  it("练题点亮小灯笼，可兑换灯 +1；当天再练不多加", () => {
    assert.equal(state().wishes.balance, 0);
    lightByPractice();
    assert.equal(state().wishes.balance, 1);
    assert.equal(state().lantern.total, 1);
    state().startDaily();
    for (let i = 0; i < 10; i += 1) { answerSlow(); state().advance(); }
    assert.equal(state().lantern.total, 1);
    assert.equal(state().wishes.balance, 1);
  });

  it("微闯关点亮小灯笼，可兑换灯 +1；不点亮时不加", () => {
    state().recordMicroGameRound({ ms: 20_000 });
    assert.equal(state().lantern.today.counted, 3);
    assert.equal(state().wishes.balance, 0);
    state().recordMicroGameRound({ ms: 20_000 });
    state().recordMicroGameRound({ ms: 20_000 });
    assert.equal(state().wishes.balance, 0);
    state().recordMicroGameRound({ ms: 20_000 });
    assert.equal(state().lantern.today.lit, true);
    assert.equal(state().wishes.balance, 1);
    state().recordMicroGameRound({ ms: 20_000 });
    assert.equal(state().wishes.balance, 1);
  });

  it("申请、兑现走 store：冻结后确认不再扣灯", async () => {
    lightByPractice(); // 余额 1
    state().addWish("一起去公园玩", 5);
    state().addWish("多看一集动画", 3);
    const cheap = state().wishes.wishes[1]!;
    assert.equal(await state().requestWish(cheap.id), "还差 2 盏灯，点亮小灯笼再来。");
    assert.equal(state().wishes.pending.length, 0);
    // 再攒两天，每天点亮 +1
    lightOn(1);
    assert.equal(state().wishes.balance, 2);
    lightOn(2);
    assert.equal(state().wishes.balance, 3);
    assert.equal(await state().requestWish(cheap.id), null);
    assert.equal(state().wishes.balance, 0);
    assert.equal(state().wishes.pending.length, 1);
    assert.equal(await state().confirmWish(state().wishes.pending[0]!.id), null);
    assert.equal(state().wishes.balance, 0);
    assert.equal(state().wishes.pending.length, 0);
  });

  it("拒绝退回冻结余额，家长留的话孩子能看到", async () => {
    lightByPractice();
    state().addWish("多看一集动画", 3);
    const wish = state().wishes.wishes[0]!;
    lightOn(1);
    lightOn(2);
    assert.equal(state().wishes.balance, 3);
    assert.equal(await state().requestWish(wish.id), null);
    assert.equal(state().wishes.balance, 0);
    assert.equal(await state().declineWish(state().wishes.pending[0]!.id, "这周末就去"), null);
    assert.equal(state().wishes.balance, 3);
    assert.equal(state().wishes.pending.length, 0);
    assert.equal(state().wishes.parentNote, "这周末就去");
  });

  it("每周次数、暂停、改价、清空走 store", async () => {
    lightByPractice();
    state().addWish("多看一集动画", 3);
    const wish = state().wishes.wishes[0]!;
    state().setPausedWishes(true);
    assert.match(await state().requestWish(wish.id) ?? "", /暂停/);
    state().setPausedWishes(false);
    // 余额 1 不够：改价到 3 也不行，验证改价本身生效
    state().setWishPrice(wish.id, 5);
    assert.equal(state().wishes.wishes[0]!.price, 5);
    state().setWishPrice(wish.id, 3);
    assert.equal(state().wishes.wishes[0]!.price, 3);
    // 清空退回冻结余额：先攒够再申请再清空
    lightOn(1);
    lightOn(2);
    assert.equal(await state().requestWish(wish.id), null);
    assert.equal(state().wishes.balance, 0);
    state().clearWishes();
    assert.equal(state().wishes.balance, 3);
    assert.deepEqual(state().wishes.wishes, []);
    assert.deepEqual(state().wishes.pending, []);
    // 每周次数与口令
    state().setWeeklyLimit(2);
    assert.equal(state().wishes.weeklyLimit, 2);
    state().setWeeklyLimit(99);
    assert.equal(state().wishes.weeklyLimit, 2);
    state().setWishPin("123");
    assert.equal(state().wishes.pin, "");
    state().setWishPin("2580");
    assert.equal(state().wishes.pin, "2580");
  });

  it("愿望券进存档：hydrate 后保留，旧存档没有 wishes 时为空", () => {
    lightByPractice();
    state().addWish("多看一集动画", 3);
    state().setWishPin("2580");
    state().hydrate();
    assert.equal(state().wishes.balance, 1);
    assert.equal(state().wishes.wishes.length, 1);
    assert.equal(state().wishes.pin, "2580");
    const raw = JSON.parse(storage.get(SAVE_KEY)!);
    delete raw.wishes;
    storage.set(SAVE_KEY, JSON.stringify(raw));
    state().hydrate();
    assert.equal(state().wishes.balance, 0);
    assert.deepEqual(state().wishes.wishes, []);
    assert.equal(state().wishes.pin, "");
    // 灯笼本身不受影响
    assert.equal(state().lantern.total, 1);
  });

  it("恢复练习备份后本机的家长口令仍有效", () => {
    state().addWish("一起去公园玩", 3);
    state().setWishPin("2580");
    const { data, extras } = readPracticeBackup(exportBackup(state()));

    assert.equal(state().restore(data, extras), true);
    assert.equal(state().wishes.wishes[0]?.text, "一起去公园玩");
    assert.equal(checkPin(state().wishes, "2580"), true);
    assert.equal(JSON.parse(storage.get(SAVE_KEY)!).wishes.pin, "2580");

    state().setWishPin("7531");
    assert.equal(checkPin(state().wishes, "7531"), true);
  });
});
