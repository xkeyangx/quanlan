/** 郑州全览文化传媒有限公司 保留所有权利（All Rights Reserved）。 */
import assert from "node:assert/strict";
import { it } from "node:test";
import { makeTopicLoader } from "./question-loader.ts";
import { partitionGrade } from "./question-partition.ts";
import { questionSource } from "./question-source.ts";
import type { OwnQuestion } from "./taxonomy-questions.ts";

function byPoint(rows: OwnQuestion[]) {
  const points = new Map<string, OwnQuestion[]>();
  for (const q of rows) {
    const group = points.get(q.point_id) ?? [];
    group.push(q);
    points.set(q.point_id, group);
  }
  return points;
}

it("不读包也能判断可用性；未知 ID 不触发网络", async () => {
  const loader = makeTopicLoader(questionSource, byPoint, async () => assert.fail("不应读取"));
  assert.ok(loader.has("own_g1_001") && loader.has("own_g6_066"));
  for (const id of ["", "__proto__", "own_g5_999"]) {
    assert.equal(loader.has(id), false);
    assert.deepEqual(await loader.load(id), []);
  }
});

it("同级跨点只读一次，不同级互不阻塞；乱序到达仍保留原题 ID", async () => {
  let loads = 0;
  let release!: () => void;
  const hold = new Promise<void>(r => { release = r; });
  const loader = makeTopicLoader(questionSource, byPoint, async source => {
    loads++;
    assert.ok(Array.isArray(source));
    if (source === questionSource[0].remaining) await hold;
    return source;
  });
  const a = loader.load("own_g1_001"), b = loader.load("own_g1_002");
  assert.equal(loads, 1);
  assert.equal((await loader.load("own_g6_001"))[0].id, "own_g6_q001");
  release();
  assert.equal((await b)[0].id, "own_g1_q005");
  (await a).pop();
  assert.equal((await loader.load("own_g1_001")).length, 4);
  assert.equal(loads, 2);
});

it("拒绝结果不污染缓存；不完整题包进入错误态而非误报没题，重试合并", async () => {
  const retries: boolean[] = [];
  const loader = makeTopicLoader(questionSource, byPoint, async (source, retry) => {
    retries.push(retry);
    assert.ok(Array.isArray(source));
    if (retries.length === 1) throw new Error("连接已中断");
    return retries.length === 2 ? source.slice(1) : source;
  });
  const run = () => Promise.all([loader.load("own_g5_006"), loader.load("own_g5_007")]);
  await assert.rejects(run(), /连接已中断/);
  assert.ok(loader.has("own_g5_006"));
  await assert.rejects(run(), /不完整/);
  assert.deepEqual((await run()).map(q => q.length), [4, 4]);
  assert.deepEqual(retries, [false, true, true]);
});

it("单一输入派生分表，拒绝错级、孤题、漏题与重复 ID，保留点内原始顺序", () => {
  const source = questionSource[0];
  assert.ok(Array.isArray(source.remaining));
  const points = source.first.map(q => ({ id: q.point_id, grade: 1 }));
  const rows = [...source.first, ...source.remaining];
  assert.deepEqual(partitionGrade(1, points, rows), source);
  assert.throws(() => partitionGrade(2, points, rows));
  assert.throws(() => partitionGrade(1, points.slice(1), rows));
  assert.throws(() => partitionGrade(1, points, rows.slice(1)));
  assert.throws(() => partitionGrade(1, points, [...rows, rows[0]]));
  assert.throws(() => partitionGrade(1, [...points, points[0]], rows));
});
