/** 郑州全览文化传媒有限公司 保留所有权利（All Rights Reserved）。 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { topicsByUnit, topicById, traceBack } from "./taxonomy.ts";
import { loadTopicQuestions } from "./taxonomy-questions.ts";

test("三上分数：从平均分、解释整体到换例，不把自评当作已掌握", async () => {
  const ids = ["own_g3_037", "own_g3_038", "own_g3_039", "own_g3_040", "own_g3_041"];
  const topics = topicsByUnit("pep24-3a-8");
  assert.deepEqual(topics.map(t => t.id), ids);
  const criteria = topics.map(t => t.mastery_criteria.join(""));
  assert.match(criteria[0], /平均分.*不一样大/);
  assert.match(criteria[1], /分母.*分子/);
  assert.match(criteria[2], /同样长.*1\/4.*1\/8/);
  assert.match(criteria[2], /同样大.*圆.*1\/3.*1\/6/);
  assert.match(criteria[3], /每一份.*不变/);
  assert.match(criteria[4], /整体.*剩下/);
  for (const topic of topics) {
    assert.equal(topicById(topic.id), topic);
    assert.ok(topic.mastery_criteria.length > 0);
    for (const item of topic.mastery_criteria) {
      assert.ok(item.length <= 44);
      assert.doesNotMatch(item, /已掌握|已完成|已学会|自动通过/);
    }
    assert.equal((await loadTopicQuestions(topic.id)).length, 4);
  }
  assert.ok(traceBack("own_g3_039").some(t => t.id === "own_g3_037"));
});
