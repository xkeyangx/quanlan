import assert from "node:assert/strict";
import { it } from "node:test";
import { catalogEntry, PEP_MATH, resolveUnits } from "./curriculum.ts";
import { lessonFromSearch } from "./today.ts";

it("年级目录全部 150 条数学演示保留单元、学期和预设，包括 2012 回退册", () => {
  const destinations = new Set<string>();
  for (const grade of [1, 2, 3, 4, 5, 6] as const) for (const term of ["上", "下"] as const) {
    for (const unit of resolveUnits(PEP_MATH, grade, term).units) for (const demo of unit.demos ?? []) {
      const url = "?lesson=" + demo + "&grade=" + grade + "&unit=" + unit.id;
      const link = lessonFromSearch(url);
      assert.ok(link);
      assert.deepEqual(catalogEntry(link.demo, link.grade, link.unitHint), {
        unitId: unit.id, unit: unit.title, term, preset: unit.preset,
      }, url);
      assert.ok(!destinations.has(url));
      destinations.add(url);
    }
  }
  assert.equal(destinations.size, 150);
});

it("推荐、旧链接和无效提示保持原行为，不冒用其他单元或年级", () => {
  assert.deepEqual(lessonFromSearch("?lesson=percent&grade=6"), { demo: "percent", grade: 6 });
  assert.deepEqual(lessonFromSearch("?lesson=fraction-mul&grade=3&unit=pep24-6a-2"), { demo: "fraction-mul", grade: 6 });
  assert.deepEqual(lessonFromSearch("?lesson=percent&grade=6&unit=bad%23hint"), { demo: "percent", grade: 6 });
  assert.equal(lessonFromSearch("?lesson=bad&grade=6&unit=pep24-6a-8"), null);
  assert.equal(catalogEntry("percent", 6), null);
  assert.equal(catalogEntry("percent", 6, "pep24-6a-2"), null);
  assert.equal(catalogEntry("percent", 6, "pep24-6a-99"), null);
  assert.equal(catalogEntry("percent", 5, "pep24-6a-8"), null);
  assert.equal(catalogEntry("clock", 2, "pep-2a-7"), null);
  assert.equal(catalogEntry("percent", 6, "pep24-6a-8")?.unit, "☆ 水是生命之源");
});
