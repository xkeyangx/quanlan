import assert from "node:assert/strict";
import { test } from "node:test";
import { makeLevelSet } from "./generate.ts";
import { mulberry32 } from "./rng.ts";

test("统计比较先判相等，答案与讲解一致", () => {
  const q = makeLevelSet("stat", 4, 8, mulberry32(5))[0]!;
  assert.match(q.prompt, /一班 12 人，二班 12 人。哪班人更多/);
  assert.equal(q.answer, "一样多");
  assert.match(q.explain, /12 = 12.*一样多/);
  assert.ok(q.choices?.includes(q.answer));
});

test("种子 1 和连续 1000 组不退位减法、不进位加法逐位校验", () => {
  let sub = 0;
  for (let seed = 1; seed <= 1000; seed++) {
    for (const q of makeLevelSet("wan", seed % 2 ? 1 : 2, 8, mulberry32(seed))) {
      const m = /^(\d+) ([+−]) (\d+) = \?$/.exec(q.prompt);
      assert.ok(m, q.prompt);
      const a = Number(m[1]), b = Number(m[3]), minus = m[2] === "−";
      if (minus) sub++;
      assert.equal(Number(q.answer), minus ? a - b : a + b);
      assert.ok(q.explain.includes(minus ? "不退位" : "不进位"));
      for (let place = 1; place <= Math.max(a, b); place *= 10) {
        const x = Math.floor(a / place) % 10, y = Math.floor(b / place) % 10;
        assert.ok(minus ? x >= y : x + y < 10, q.prompt);
      }
    }
  }
  assert.ok(sub > 0 && sub < 8000);
});
