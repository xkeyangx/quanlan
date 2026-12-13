import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { explainSubtract } from "./explain.ts";
import { feedbackExplanation } from "./feedback-explanation.ts";
import { makeQuestion } from "./generate.ts";
import { mulberry32 } from "./rng.ts";
import type { Question } from "./types.ts";

function subtraction(a: number, b: number): Question {
  return { id: "sample", chapterId: "g2add", mode: "keypad", keypad: "int",
    prompt: `${a} − ${b} = ?`, answer: String(a - b), explain: explainSubtract(a, b) };
}

describe("网页减法反馈：不改共享题目", () => {
  it("真实题干和技能保持不变，十以内、破十、整十各用有效步骤", () => {
    const q = Object.freeze(makeQuestion("g1add", 1, mulberry32(175)));
    assert.equal(q.prompt, "10 − 4 = ?");
    assert.equal(q.skill, "sub-borrow");
    assert.match(feedbackExplanation(q), /换成 10 个一，拿走 4 个，还剩 6 个。\n10 − 4 = 6。/);
    assert.equal(q.explain, explainSubtract(10, 4));
    const text = (a: number, b: number) => feedbackExplanation(subtraction(a, b));
    assert.match(text(3, 0), /数量不变。\n3 − 0 = 3。/);
    assert.match(text(10, 10), /一个也不剩。\n10 − 10 = 0。/);
    assert.match(text(9, 4), /4 \+ 5 = 9/);
    assert.match(text(17, 7), /7 − 7 = 0。\n十位不变/);
    assert.match(text(13, 7), /10 − 7 = 3。.*\n.*3 \+ 3 = 6。/);
    assert.match(text(20, 4), /10 − 4 = 6。.*\n.*6 \+ 10 = 16。/);
    assert.match(text(34, 10), /减去 1 个十，个位不变。\n34 − 10 = 24。/);
    assert.equal(text(43, 18), explainSubtract(43, 18));
  });

  it("同答案异题、其他章节、手写解析、旧错题与异常数据保持原文", () => {
    const q = subtraction(10, 4);
    for (const override of [
      { prompt: "13 − 7 = ?" }, { prompt: "6 + 0 = ?" }, { prompt: "10 - 4 = ?" },
      { prompt: "10 − 4 = ?\n" }, { prompt: "010 − 4 = ?" },
      { chapterId: "warmup" }, { skill: "sub" }, { fromWrong: true },
      { mode: "choice" }, { keypad: "dec" }, { keypad: undefined }, { answer: "5" },
      { explain: "10 颗糖果拿走 4 颗，还剩 6 颗。" }, { explain: q.explain + "备注" },
    ] satisfies Partial<Question>[]) {
      const item = { ...q, ...override };
      assert.equal(feedbackExplanation(item), item.explain);
    }
    for (const item of [subtraction(3, 6), subtraction(100, 1), { ...subtraction(34, 10), chapterId: "g1add" }]) {
      assert.equal(feedbackExplanation(item), item.explain);
    }
  });

  it("百以内 5050 对：只替换含冗余减零的模板，逐条复算每一步", () => {
    const noop = /(?:先减|再减) 0|拆成 0 和|和 0。/;
    for (let a = 0; a < 100; a++) for (let b = 0; b <= a; b++) {
      const q = Object.freeze(subtraction(a, b));
      const text = feedbackExplanation(q);
      assert.equal(text !== q.explain, noop.test(q.explain));
      assert.doesNotMatch(text, noop);
      assert.equal((text.match(/− 0 =/g) ?? []).length, b === 0 ? 1 : 0);
      const steps = [...text.matchAll(/(\d+) ([+−]) (\d+) = (\d+)/g)];
      for (const [, x, op, y, v] of steps) assert.equal(op === "+" ? +x + +y : +x - +y, +v);
      assert.equal(steps.at(-1)?.[4], q.answer);
    }
  });
});
