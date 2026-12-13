import test from "node:test";
import assert from "node:assert/strict";
import { TAXONOMY_TOPICS } from "./taxonomy.ts";
import { checkTopicAnswer, loadTopicQuestions } from "./taxonomy-questions.ts";

test("数对填空：手机中文成对括号也正确；不放宽缺括号、错序、错行和多项", async () => {
  const rows = (await Promise.all(TAXONOMY_TOPICS.map(t => loadTopicQuestions(t.id)))).flat();
  const pairs = rows.filter(q => q.type === "numeric" && q.kind === "pos_pair");
  assert.deepEqual(pairs.map(q => q.id), ["021","023","026","027","029","031"].map(s => "own_g5_q" + s));
  for (const q of pairs) {
    const [,x,y] = /^\((\d+)[，,](\d+)\)$/.exec(q.answer)!;
    for (const a of ["("+x+","+y+")", "（"+x+"，"+y+"）", "（ "+x+" , "+y+" ）"]) {
      assert.equal(checkTopicAnswer(q,a), true, q.id+" "+a);
    }
    for (const a of [x+","+y,"（"+x+","+y+")","("+x+","+y+"）","（"+x+","+y+",1）","（"+x+"，"+(+y+1)+"）","（"+x+"、"+y+"）"]) {
      assert.equal(checkTopicAnswer(q,a), false, q.id+" "+a);
    }
    if (x !== y) assert.equal(checkTopicAnswer(q,"（"+y+"，"+x+"）"),false);
    assert.equal(checkTopicAnswer({ ...q, kind: "other" },"（"+x+"，"+y+"）"),false);
  }
  assert.equal(checkTopicAnswer(pairs[0]!, "（２，３）"), true);
});
test("非数对：普通数字不接受带逗号的二元输入，选择题和因数列表不放宽", async () => {
  const rows = (await Promise.all(TAXONOMY_TOPICS.map(t => loadTopicQuestions(t.id)))).flat();
  for (const q of rows) {
    if (q.kind === "pos_pair") continue;
    if (q.type === "numeric" && /^\d+$/.test(q.answer))
      for (const a of [q.answer+",0", q.answer+"，0", "（"+q.answer+"，0）"]) assert.equal(checkTopicAnswer(q,a),false,q.id);
    assert.equal(checkTopicAnswer(q,"（"+q.answer+"）"),false,q.id);
  }
});
