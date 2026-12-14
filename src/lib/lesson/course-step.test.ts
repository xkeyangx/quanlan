import { test } from "node:test";
import assert from "node:assert/strict";
import { answerStep, advanceStep, attempts, firstStep, saveStep, restoreStep, readSeat, directoryEntry, practicePrompt, thinkingHint, type CourseStep, type SeatOrigin } from "./course-step.ts";
import { TAXONOMY_TOPICS, diagnosticPrompt, topicById, topicsByUnit } from "./taxonomy.ts";
import { PEP_MATH, PEP_MATH_2012, resolveUnits } from "./curriculum.ts";
import { loadTopicQuestions, checkTopicAnswer } from "./taxonomy-questions.ts";

const source: SeatOrigin = { grade: 3, term: "下", editionId: PEP_MATH.id, unitId: "pep24-3b-3", epoch: 2 };
const memory = () => ({
  raw: "", getItem() { return this.raw; }, setItem(_key: string, value: string) { this.raw = value; }, removeItem() { this.raw = ""; },
});

test("首答错、再错、订正、换题和重复点击的计数相互独立", () => {
  const miss = answerStep(firstStep, false);
  assert.equal(attempts(miss), 1);
  assert.equal(answerStep(miss, true), miss);
  const again = answerStep({ ...miss, phase: "retry" }, false);
  assert.deepEqual(again, miss);
  const fixed = answerStep({ ...again, phase: "retry" }, true);
  assert.equal(attempts(fixed), 1);
  assert.equal(fixed.first, 0);
  assert.equal(fixed.fixed, 1);
  const next = advanceStep(fixed);
  assert.equal(advanceStep(next), next);
  const hit = answerStep(next, true);
  assert.equal(hit.first, 1);
  assert.equal(hit.fixed, 1);
  assert.equal(attempts(hit), 2);
  assert.equal(advanceStep({ ...miss, phase: "retry" }).index, 0);
});

test("有效书签只存公开路径、进度与本组汇总，错题刷新不重复计为新题，损坏/跨册/归档更换/题号改变不恢复", async () => {
  const qs = await loadTopicQuestions("own_g3_035");
  const s = memory(), q = qs[0];
  const step = answerStep(firstStep, false);
  saveStep(source, q, step, s);
  const raw = s.raw;
  assert.doesNotMatch(raw, /答案|[黑板花圃]|given|draft|prompt|answer|name|user|time|uid/i);
  assert.deepEqual(restoreStep(source, q.topicId, qs, s), step);
  assert.equal(readSeat(3, 3, s), null);
  assert.equal(readSeat(2, 2, s), null);
  assert.equal(restoreStep(source, q.topicId, qs.slice().reverse(), s), firstStep);
  assert.equal(restoreStep({ ...source, unitId:"pep24-3b-2" }, q.topicId, qs, s), firstStep);
  assert.equal(restoreStep(source, "own_g3_038", qs, s), firstStep);
  for (const bad of [{term:"上"},{editionId:"bsd-math"},{unitId:"not-real"},{topicId:"own_g3_038"},
    {step:{...step,index:-1}},{step:{...step,index:0.1}},{step:{...step,first:1}},{step:{...step,phase:"fixed"}},
    {step:{...step,phase:"hit"}},{questionId:"bad"}]) {
    s.raw = JSON.stringify({...JSON.parse(raw),...bad});
    assert.equal(readSeat(3, 2, s), null, JSON.stringify(bad));
  }
  s.raw = "{";
  assert.equal(readSeat(3,2,s), null);
  const blocked = () => { throw Error("storage denied"); };
  const denied = {getItem:blocked, setItem:blocked, removeItem:blocked};
  assert.equal(readSeat(3, 2, denied), null);
  assert.doesNotThrow(() => saveStep(source, q, step, denied));
  assert.doesNotThrow(() => saveStep(source, undefined, step, denied));
  saveStep(source, undefined, step, s);
  assert.equal(s.raw, "");
});

test("上下册深链按实际目录匹配，跨年级无效参数不跳，实验与原 lesson 入口不被改道", () => {
  const args = "?view=class&unit=pep24-3b-3";
  assert.deepEqual(directoryEntry(3,2,args), {grade:3,term:"下",editionId:PEP_MATH.id,unitId:source.unitId});
  assert.equal(directoryEntry(6,2,args), null);
  assert.equal(directoryEntry(3,2,"?view=labs&unit=pep24-3b-3"), null);
  assert.equal(directoryEntry(3,2,"?lesson=fraction&grade=3"), null);
  assert.equal(directoryEntry(3,2,"?view=class&unit=__proto__"), null);
  assert.equal(directoryEntry(5,2,"?view=class&unit=pep-5b-2")?.term,"下");
});

test("三年级原题、判分与验算不动；展示含周长情境且诊断与练习一致，提示区分半圈和补边", async () => {
  const qs = await loadTopicQuestions("own_g3_035");
  const wordings = qs.map(q => practicePrompt(q.topicId,q.prompt));
  assert.equal(wordings[0],practicePrompt("own_g3_035",diagnosticPrompt(topicById("own_g3_035")!)));
  assert.match(wordings[0],/花圃宽 10 米，长 13 米/);
  assert.match(wordings[1],/菜地长 24 米，宽 17 米/);
  assert.match(wordings[2],/三条边共 20 分米，还差 4 分米/);
  assert.equal(qs[2].prompt,"20 + 4 = （ ）");
  assert.equal(wordings[3],qs[3].prompt);
  const expected = [2*(10+13), 2*(24+17), 8+4+8+4];
  expected.forEach((n,i) => {assert.ok(checkTopicAnswer(qs[i],String(n)));assert.ok(!checkTopicAnswer(qs[i],String(n/2)));});
  assert.match(thinkingHint(qs[0],"23"),/半圈/);
  assert.match(thinkingHint(qs[1],"41"),/半圈/);
  assert.match(thinkingHint(qs[2],"12"),/哪条边/);
  assert.equal(practicePrompt("own_g3_035","新题"),"新题");
  assert.equal(practicePrompt("own_g1_002", qs[2].prompt), qs[2].prompt);
  let changes=0;
  for (const topic of TAXONOMY_TOPICS) for (const q of await loadTopicQuestions(topic.id)) {
    if (practicePrompt(topic.id,q.prompt) !== q.prompt) changes++;
    assert.ok(thinkingHint(q,"").length);
  }
  assert.equal(changes,3);
});

test("所有可见教材目录题组的四个题号，首答与订正位置均能跨刷新原样复原", async () => {
  let n=0;
  const s=memory();
  for(const edition of [PEP_MATH,PEP_MATH_2012])
    for (const grade of [1,2,3,4,5,6] as const) for(const term of ["上","下"] as const)
      for(const unit of resolveUnits(edition,grade,term).units) for(const topic of topicsByUnit(unit.id)) {
        const batch = await loadTopicQuestions(topic.id);
        const origin = {grade,term,editionId:edition.id,unitId:unit.id,epoch:12};
        let step: CourseStep = firstStep;
        for(const q of batch) {
          for(const p of [step,answerStep(step,false),answerStep(step,true),answerStep({...step,phase:"retry"},true)]) {
            saveStep(origin,q,p,s);
            assert.deepEqual(restoreStep(origin,topic.id,batch,s),p,q.id); n++;
          }
          step = advanceStep(answerStep(step,true));
        }
      }
  assert.ok(n>10000);
  console.log("round-trip state checks:",n);
});
