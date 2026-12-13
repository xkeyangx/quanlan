import test from "node:test";
import assert from "node:assert/strict";
import { armMoment, challenge, shadowLength, trail, widthForWater } from "./term-trail.ts";
import { JK_SCIENCE } from "./curriculum.ts";
import { courses } from "./field-labs.ts";
import { labIDs } from "./exploration-labs.ts";

const grades = [1,2,3,4,5,6] as const;
const terms = ["上","下"] as const;
test("12 个分龄探究不覆盖原目录；原 5 个空册有独立拓展",()=>{
  const seen=new Set<string>(), gaps:string[]=[];
  for (const g of grades) for (const t of terms){
    const key=(g+t) as keyof typeof trail;
    const c=challenge(g,t);
    assert.equal(trail[key],c);
    assert.ok(labIDs.includes(c.link));
    assert.equal(courses(g,t).length,11);
    if(!JK_SCIENCE.catalog[key])gaps.push(key);
    assert.ok(!seen.has(c.id));
    seen.add(c.id);
    for(const xs of [c.predict,c.action,c.observation,c.why,c.choices])assert.equal(new Set(xs).size,2);
  }
  assert.equal(seen.size,12);
  assert.deepEqual(gaps,["1上","1下","2上","5下","6下"]);
  assert.equal(new Set(Object.values(trail).map(v=>v.title)).size,12);
});
test("逐课核对预测、观察解释和迁移题答案，不用同一答案模板",()=>{
  const expected=[
    ["蓝带更长","从同一头比，蓝带更长","一头对齐，摆直"],
    ["水会变矮","水会随盒子变形","回到原来的线"],
    ["只是看清了","只放大了图像","原图没变"],
    ["只吸住铁片","要看它用什么做的","还能吸住"],
    ["搅拌的更快","搅拌加快了溶解","只改水温"],
    ["光照得更陡时更短","照射角度变了","影长也变成两倍"],
    ["短的音调高","振动快，所以音调高","两段音调相同"],
    ["开关闭合才亮","电流有了完整的路","灯不亮"],
    ["孔还得对准光束","要看三个孔是否都在光路上","光束先被第一块板挡住"],
    ["套着的凉得慢","套子减慢向外传热","有隔热套的"],
    ["右边移远一点就能平衡","个数乘格数相同就行","3 格"],
    ["看见的亮面变少了","视角改变了亮面占比","可见圆面几乎全暗"]
  ];
  assert.deepEqual(Object.values(trail).map(c=>[c.predict[c.prediction],c.why[c.reason],c.choices[c.answer]]),expected);
});
test("同进深水盒：矩形液面剖面积守恒；等高杆影长随斜率改变；杠杆两边力矩相等",()=>{
  assert.equal(80*widthForWater(80),160*widthForWater(160));
  assert.equal(widthForWater(160),widthForWater(80)/2);
  assert.equal(shadowLength(59,1,2),118);
  assert.equal(shadowLength(59,1,1),59);
  assert.equal(shadowLength(59*2,1,1),118);
  assert.equal(armMoment(2,1),armMoment(1,2));
  assert.ok(armMoment(2,1)>armMoment(1,1));
  assert.equal(armMoment(3,1),armMoment(1,3));
});
