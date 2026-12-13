/** 郑州全览文化传媒有限公司 保留所有权利（All Rights Reserved）。 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { explainOwnQuestion, loadTopicQuestions } from "./taxonomy-questions.ts";
import { topicById } from "./taxonomy.ts";

test("每一份与共取几份不能混写；单份、读写对照不变", async () => {
  for (const [point, id, n, d] of [
    ["own_g3_038", "own_g3_q149", 5, 8], ["own_g3_038", "own_g3_q150", 4, 5],
    ["own_g3_041", "own_g3_q163", 4, 7], ["own_g5_046", "own_g5_q181", 8, 9],
  ] as const) {
    const q = (await loadTopicQuestions(point)).find(q => q.id === id)!;
    assert.equal(q.answer, n + "/" + d);
    assert.ok(q.explanation.includes("每份是 1/" + d), id);
    assert.ok(q.explanation.includes("取 " + n + " 份就是 " + n + "/" + d), id);
    assert.ok(!q.explanation.includes("每份是 " + q.answer), id);
  }
  assert.equal((await loadTopicQuestions("own_g5_046"))[0].explanation, "平均分成 9 份，每份是 1/9 米，取 8 份就是 8/9 米");
  const [one,, read, write] = await loadTopicQuestions("own_g3_037");
  assert.equal(one.explanation, "平均分成 5 份，每份是 1/5");
  assert.equal(read.explanation, "1/5 读作 五分之一");
  assert.equal(write.explanation, "写作 1/5");
});

test("同月经过天数数间隔，不算首尾两个日期；钟点题仍然按分钟", async () => {
  const data = await Promise.all(["own_g3_005","own_g3_071","own_g3_072"].map(loadTopicQuestions));
  const qs = data.flat().filter(q => q.kind === "elapsed");
  assert.equal(qs.length, 9);
  let days = 0;
  for (const q of qs) {
    const dates = /从 (\d+) 月 (\d+) 日到 (\d+) 月 (\d+) 日，经过了（ ）天/.exec(q.prompt);
    if (!dates) { assert.match(q.explanation, /分钟/); continue; }
    days++;
    const [,m1,d1,m2,d2] = dates.map(Number);
    const span = (Date.UTC(2026,m2-1,d2) - Date.UTC(2026,m1-1,d1)) / 86400000;
    assert.equal(Number(q.answer), span);
    assert.ok(q.explanation.includes(d2+"－"+d1+"＝"+span+" 天"), q.id);
    assert.doesNotMatch(q.explanation, /时|分钟/);
  }
  assert.equal(days, 4);
  for (const stem of ["从 3 月 5 日到 4 月 15 日，经过了（ ）天。","从 3 月 5 日到 3 月 15 日，含首尾一共（ ）天。","从 3 月 6 日到 3 月 15 日，经过了（ ）天。"]) {
    assert.equal(explainOwnQuestion({id:"example",point_id:"example",kind:"elapsed",stem,answer:10,verify:{start:5,end:15}}), "");
  }
});

test("钟面大格与整时、钝角的上界、倍数和整份的说法准确", async () => {
  for (const id of ["own_g2_033", "own_g3_002"]) {
    const desc = topicById(id)!.description;
    assert.match(desc, /1 大格是 5 分/);
    assert.match(desc, /12.*0 分/);
    assert.doesNotMatch(desc, /分针指着几就是几分/);
  }
  assert.match(topicById("own_g2_016")!.description, /小于 180°/);
  assert.match((await loadTopicQuestions("own_g2_016"))[0].explanation, /小于 180°/);
  assert.match(topicById("own_g3_023")!.description, /作为一份的数/);
  assert.match(topicById("own_g3_039")!.description, /都不是 0/);
  assert.match(topicById("own_g3_040")!.description, /5\/5/);
});
