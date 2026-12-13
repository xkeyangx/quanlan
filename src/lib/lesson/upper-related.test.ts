import test from "node:test";
import assert from "node:assert/strict";
import { landSizeOnly, upperOffer } from "./upper-related.ts";
import { EDITIONS, PEP_MATH } from "./curriculum.ts";
import { defaultParams, type Params } from "./demos.ts";
import { topicById, topicsByUnit } from "./taxonomy.ts";
import { loadTopicQuestions } from "./taxonomy-questions.ts";
import { makePractice } from "./practice.ts";
import { mulberry32 } from "../math/rng.ts";

const a = "pep24-5a-6", b = "pep24-6a-1";
const area = (p: Params = {shape:0}, unit = a) => upperOffer(unit,5,"poly-area",p,topicsByUnit(a));
const pair = (p: Params = {mode:0,x:6,y:5}, unit = b) => upperOffer(unit,6,"position",p,topicsByUnit(b));

test("全目录遍历：仅人教新版五上第六单元及六上第一单元两个明确演示能进入", () => {
  const hits: string[] = [];
  for (const ed of EDITIONS) for (const [book,units] of Object.entries(ed.catalog)) {
    for (const u of units) for (const d of u.demos ?? []) {
      const p = {...defaultParams(d), ...u.preset};
      if (upperOffer(u.id, +book[0], d, p, topicsByUnit(u.id))) hits.push(ed.id+"/"+book+"/"+u.id+"/"+d);
    }
  }
  assert.deepEqual(hits,["pep-math/5上/"+a+"/poly-area","pep-math/6上/"+b+"/position"]);
});

test("单位模型：只借用 009 和 010；027 已在原处且部分重合，不再挂 008", async () => {
  const land = area();
  assert.ok(land?.kind === "land");
  assert.deepEqual([land.size.id,land.convert.id],["own_g4_009","own_g4_010"]);
  for (const t of [land.size,land.convert]) {
    assert.equal(t.grade,4); assert.equal(t.kaiqiao_unit,null);
    const qs = await loadTopicQuestions(t.id);
    assert.equal(qs.length,4); assert.equal(qs.every(q=>q.topicId===t.id),true);
  }
  assert.deepEqual(topicsByUnit(a).map(t=>t.id),["023","024","025","026","027"].map(n=>"own_g5_"+n));
  const orig = await loadTopicQuestions(land.size.id);
  assert.deepEqual(landSizeOnly(orig).map(q=>q.id), ["034","035","036"].map(n=>"own_g4_q"+n));
  assert.deepEqual(orig.map(q=>q.id), ["033","034","035","036"].map(n=>"own_g4_q"+n));
  assert.deepEqual(landSizeOnly(await loadTopicQuestions(land.convert.id)),[]);
  const prior = await loadTopicQuestions("own_g5_027");
  assert.equal(prior.filter(q=>q.prompt.includes("公顷")).length,1);
  assert.equal(prior.filter(q=>q.prompt.includes("平方千米")).length,0);
  for(const shape of [1,2,-1,3,0.5])assert.equal(area({shape}),undefined);
  for(const u of ["pep24-5a-7","pep24-5a-8","pep24-5a-9","pep-5a-6","pep24-5b-6",""])assert.equal(area({shape:0},u),undefined);
  assert.equal(upperOffer(a,5,"poly-area",{shape:0},[]),undefined);
  assert.equal(upperOffer(a,4,"poly-area",{shape:0},topicsByUnit(a)),undefined);
});

test("数对正向：只开放 mode 0 的 48 个格点，不能替代一般位置混练", async () => {
  for(let x=1;x<=8;x++)for(let y=1;y<=6;y++){
    const offer = pair({mode:0,x,y});
    assert.ok(offer?.kind==="pair");
    assert.deepEqual([offer.pair.id,offer.pair.grade,offer.pair.kaiqiao_unit,offer.column,offer.row],["own_g5_006",5,null,x,y]);
  }
  const qs = await loadTopicQuestions("own_g5_006");
  assert.deepEqual(qs.map(q=>q.id),["021","022","023","024"].map(n=>"own_g5_q"+n));
  assert.ok(qs.every(q=>q.prompt.includes("列")&&q.prompt.includes("行")));
  assert.match(makePractice("position",6,1,mulberry32(5)).prompt,/数对/);
  assert.match(makePractice("position",6,2,mulberry32(5)).prompt,/方向/);
  assert.match(makePractice("position",6,3,mulberry32(5)).prompt,/平移/);
  const p={x:6,y:5,mode:0};
  for(const change of [{mode:1},{mode:2},{x:9},{x:0},{x:2.5},{y:7},{y:0},{y:NaN}])assert.equal(pair({...p,...change}),undefined);
  for(const u of ["pep24-6a-9","pep24-4a-8","pep-6a-2","pep24-6b-1",""])assert.equal(pair(p,u),undefined);
  assert.equal(upperOffer(undefined,6,"position",p,topicsByUnit(b)),undefined);
  assert.equal(upperOffer(b,5,"position",p,topicsByUnit(b)),undefined);
});

test("同 ID 或同名入口已在本页时不叠加；不改旧档和课内归属", () => {
  for(const id of ["own_g4_009","own_g4_010","own_g5_006"]) {
    const orig=topicById(id)!;
    const isPair=orig.grade===5;
    const unit=isPair?b:a;
    for(const existing of [orig,{...orig,id:"another"}]) {
      const visible=[...topicsByUnit(unit),existing];
      const old=JSON.stringify(visible);
      assert.equal(upperOffer(unit,isPair?6:5,isPair?"position":"poly-area",{mode:0,x:2,y:3,shape:0},visible),undefined);
      assert.equal(JSON.stringify(visible),old);
    }
    assert.equal(topicById(id)!.kaiqiao_unit,null);
  }
});

test("五上星号植树未有独立演示，保留原题四道但不计入必修", async () => {
  const tree=topicById("own_g5_028")!;
  assert.equal(tree.kaiqiao_unit,null);
  assert.equal((await loadTopicQuestions(tree.id)).length,4);
  const units=PEP_MATH.catalog["5上"]!;
  assert.equal(units.some(u=>u.title.includes("植树")),false);
  assert.match(units.find(u=>u.id==="pep24-5a-8")!.title,/可能性/);
  assert.match(units.find(u=>u.id==="pep24-5a-9")!.title,/复习/);
});
