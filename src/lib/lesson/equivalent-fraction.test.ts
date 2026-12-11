import { test } from "node:test";
import assert from "node:assert/strict";
import { checkTopicAnswer } from "./taxonomy-questions.ts";

test("求值接受等值分数，形式受限题严格判分", () => {
  for (const [prompt, kind, answer, given, expected] of [
    ["计算 2/8 + 2/8", "frac_arith", "4/8", "1/2", true],
    ["计算 5/6 − 2/6", "frac_arith", "3/6", "２／４", true],
    ["计算", "fraction", "4/8", "1/3", false],
    ["计算", "fraction", "4/8", "1/0", false],
    ["计算", "fraction", "4/8", "0/0", false],
    ["计算", "fraction", "4/8", "9007199254740993/18014398509481984", false],
    ["化成最简分数", "fraction", "1/2", "2/4", false],
    ["写成分母为 8 的分数", "fraction", "4/8", "1/2", false],
    ["分子和分母同时乘 4", "frac_equal", "4/8", "1/2", false],
    ["约分", "frac_reduce", "1/2", "1/2", true],
  ] as const) {
    assert.equal(checkTopicAnswer({ id: "f", topicId: "f", difficulty: "basic", type: "numeric",
      prompt, kind, answer, verify: null, explanation: "" }, given), expected, prompt + given);
  }
});
