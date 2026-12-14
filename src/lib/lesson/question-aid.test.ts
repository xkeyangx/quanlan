import { test } from "node:test";
import assert from "node:assert/strict";
import { questionAid, fruit } from "./question-aid.ts";
import { TAXONOMY_TOPICS, topicById, diagnosticPrompt } from "./taxonomy.ts";
import { loadTopicQuestions, checkTopicAnswer } from "./taxonomy-questions.ts";

test("只补核准的 9 个题面；改题、跨知识点、未核过的新数字或空题干不挂旧图", async () => {
  const updated: string[] = [];
  let count = 0;
  for (const t of TAXONOMY_TOPICS) {
    const qs = await loadTopicQuestions(t.id);
    for (const q of qs) {
      count++;
      const aid = questionAid(t.id, q.prompt);
      if (!aid) continue;
      updated.push(q.id);
      assert.equal(questionAid(t.id, q.prompt + "新题"), undefined);
      assert.equal(questionAid("own_g3_001", q.prompt), undefined);
      assert.equal(questionAid(t.id, ""), undefined);
      if (/\d/.test(q.prompt)) assert.equal(questionAid(t.id, q.prompt.replace(/\d+/, "789")), undefined);
    }
  }
  assert.equal(count, 1712);
  assert.deepEqual(updated.sort(), ["own_g3_q221","own_g3_q222","own_g3_q223","own_g3_q224","own_g5_q101",
    "own_g6_q097","own_g6_q098","own_g6_q099","own_g6_q100"]);
  for (const id of ["own_g3_056","own_g5_026","own_g6_025"]) {
    const [q] = await loadTopicQuestions(id);
    const diag = diagnosticPrompt(topicById(id)!);
    assert.equal(diag, q.prompt);assert.deepEqual(questionAid(id, diag), questionAid(id, q.prompt));
  }
});

test("表内六个数能回查原题，葡萄两行合计而非苹果单行", async () => {
  const qs = await loadTopicQuestions("own_g3_056");
  for (const q of qs.slice(0,3)) {
    for (const [group,a,b,c] of fruit) assert.ok(q.prompt.includes(group+"：苹果 "+a+" 人，香蕉 "+b+" 人，葡萄 "+c+" 人。"));
  }
  const values = [fruit[0][1],fruit[1][1],fruit[1][2]];
  values.forEach((n,i)=>assert.ok(checkTopicAnswer(qs[i],n)));
  const grapes = +fruit[0][3] + +fruit[1][3];
  assert.equal(grapes,14);
  const right = qs[3].choices!.filter(c=>+c.text===grapes);
  assert.equal(right.length,1);assert.ok(checkTopicAnswer(qs[3], right[0].key));
  for(const other of qs[3].choices!.filter(c=>c!==right[0]))assert.ok(!checkTopicAnswer(qs[3],other.key));
});

test("组合图形共边不重叠；圆外四题以短边为直径，按分精确重算", async () => {
  const [joined] = await loadTopicQuestions("own_g5_026");
  assert.equal(questionAid(joined.topicId,joined.prompt)?.kind,"joined");
  assert.ok(checkTopicAnswer(joined,String(4*2+2*5/2)));
  assert.ok(!checkTopicAnswer(joined,String(4*2+2*5)));
  const qs = await loadTopicQuestions("own_g6_025");
  const expect = [21.5,43.74,13.76,19.44];
  qs.forEach((q,i)=>{
    const aid = questionAid(q.topicId,q.prompt);
    assert.ok(aid?.kind==="circle");assert.match(aid.text,/π 取 3\.14/);
    const radius = Math.min(aid.width,aid.height)/2;
    const total = (100*aid.width*aid.height-314*radius*radius)/100;
    assert.equal(total,expect[i]); assert.ok(checkTopicAnswer(q,String(total)));
    assert.ok(!checkTopicAnswer(q,String(314*radius*radius/100)));
  });
});
