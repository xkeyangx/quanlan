/** 郑州全览文化传媒有限公司 保留所有权利（All Rights Reserved）。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkTopicAnswer, loadTopicQuestions, topicAnswerText } from "./taxonomy-questions.ts";
import { TAXONOMY_TOPICS } from "./taxonomy.ts";
import { clockHourDraft, isEarlyClock } from "./clock-reading.ts";
import raw from "./own/own-grade1-questions.json" with { type: "json" };

for (const [topicId, first, hours, mins] of [
  ["own_g1_030", 117, [4, 10, 1, 3], 0],
  ["own_g1_031", 121, [8, 1, 9, 7], 30],
] as const) {
  test(topicId + " 练习与诊断读完整时刻，不把单位重复塞进题干", async () => {
    const qs = await loadTopicQuestions(topicId);
    const topic = TAXONOMY_TOPICS.find((t) => t.id === topicId)!;
    assert.equal(qs.length, 4);
    assert.equal(topic.diagnostic_question.question, qs[0].prompt);
    assert.equal(topic.diagnostic_question.answer, qs[0].answer);
    for (const [i, q] of qs.entries()) {
      assert.equal(q.id, "own_g1_q" + (first + i));
      assert.equal(q.topicId, topicId);
      assert.equal(q.type, i === 2 ? "choice" : "numeric");
      assert.equal(q.prompt, raw.find(r => r.id === q.id)!.stem.replace("，是（ ）时。", "。现在是几点？"));
      assert.doesNotMatch(q.prompt, /（\s*）时/);
      assert.equal(topicAnswerText(q), hours[i] + (mins ? "时半" : "时"));
    }
  });
  test(topicId + " 不能用整时冒充半时，选择题只认选项键", async () => {
    const qs = await loadTopicQuestions(topicId);
    for (const [i, q] of qs.entries()) {
      const h = hours[i];
      if (i === 2) {
        assert.equal(q.answer, mins ? "B" : "C");
        for (const c of q.choices!) assert.equal(checkTopicAnswer(q, c.key), c.key === q.answer);
        assert.equal(checkTopicAnswer(q, topicAnswerText(q)), false);
        continue;
      }
      for (const v of mins ? [h+"时半",h+"半",h+"点半",h+"时30分",h+"：30"] : [""+h,h+"时",h+"点",h+":00"]) {
        assert.ok(checkTopicAnswer(q, v), q.id + " 拒收 " + v);
      }
      for (const v of ["", h+"时时", h+":60", h+"时半时", (h+1)+(mins ? "时半" : "时"),
          ...(mins ? [""+h,h+"时",h+"：00"] : [h+"时半",h+":30"])]) {
        assert.equal(checkTopicAnswer(q, v), false, q.id + " 误收 " + v);
      }
    }
  });
}

test("限定两组：同为 clock 的三上时间、普通算术与时长题不改", async () => {
  const q3 = await loadTopicQuestions("own_g3_002");
  assert.match(q3[0].prompt, /（\s*）时/);
  assert.equal(checkTopicAnswer(q3[2], "12:05"), true);
  assert.equal(checkTopicAnswer(q3[2], "12时半"), false);
  const simple = (await loadTopicQuestions("own_g1_001"))[0];
  assert.equal(checkTopicAnswer(simple, simple.answer+"时"), false);
  const duration = (await loadTopicQuestions("own_g2_034"))[0];
  assert.equal(checkTopicAnswer(duration, duration.answer+"时"), false);
});


test("读法按钮只使用孩子输入的小时，不猜错字或截掉分钟", () => {
  for (const d of ["8", "8时", "８点半", "8时半", "8半"]) assert.equal(clockHourDraft(d), "8");
  for (const d of ["", "0", "13", "8:30", "8时1分", "81", "8时半时", "-1", "8.5"]) assert.equal(clockHourDraft(d), "");
  assert.equal(isEarlyClock("own_g1_031", "clock"), true);
  assert.equal(isEarlyClock("own_g3_002", "clock"), false);
  assert.equal(isEarlyClock("own_g1_030", "time_diff"), false);
});
