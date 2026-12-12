import test from "node:test";
import assert from "node:assert/strict";
import { images, scan, answers, radius, courses } from "./field-labs.ts";
import { readLabBadges } from "./exploration-labs.ts";
import { DEMOS } from "./demo-defs.ts";

test("12 个册次都能找到 11 项科学课；教材标签不串册",()=>{
  for(const g of [1,2,3,4,5,6] as const)for(const t of ["上","下"] as const){
    const a=courses(g,t);
    assert.equal(new Set(a.map(x=>x.demo)).size,11);
    assert.equal(a.length,11);
    for(const row of a){
      assert.equal(DEMOS[row.demo].subject,"science");
      assert.equal(row.here,row.grade===g&&row.term===t);
    }
  }
  assert.equal(courses(1,"上").some(x=>x.here),false);
  assert.equal(courses(3,"下").find(x=>x.demo==="plant")!.grade,3);
  assert.equal(courses(4,"下").find(x=>x.demo==="plant")!.grade,4);
});
test("10 道门槛，四种计数守恒，同分判定相同",()=>{
  assert.equal(images.length,8);
  const best:number[]=[];
  for(let k=1;k<=10;k++){
    const {states,counts:[a,b,c,d]}=scan(k);
    assert.deepEqual([a+b,c+d],[4,4]);
    assert.equal(states[5]===0,states[6]===2);
    assert.equal(a,[9,8,6,4].filter(n=>n>=k).length);
    assert.equal(c,[7,5,4,3].filter(n=>n>=k).length);
    if(c===0&&a>=2)best.push(k);
  }
  assert.deepEqual(best,[8]);
  assert.deepEqual(scan(4).counts,[4,0,3,1]);
  assert.deepEqual(scan(6).counts,[3,1,1,3]);
  assert.deepEqual(scan(8).counts,[2,2,0,4]);
});
test("找出两个判别规则的反例与换题验证",()=>{
  const differs=(n:number,five:boolean)=>new Set(answers(n,five)).size>1;
  assert.deepEqual([4,14,12,7].filter(n=>differs(n,false)),[4,7]);
  assert.deepEqual([40,17,15,8].filter(n=>differs(n,true)),[15]);
  for(const n of [25,35,45])assert.deepEqual(answers(n,true),[false,true]);
  for(const n of [1,3,5,6,8,10])assert.equal(differs(n,false),false);
});
test("圆锥同高截面：1/4、1/2、3/4 处半径成 3:2:1",()=>{
  assert.deepEqual([0,1,2,3,4].map(radius),[58,43.5,29,14.5,0]);
});
test("旧徽章兼容；新两枚一并保留；无效 ID 不计",()=>{
  assert.deepEqual(readLabBadges({getItem:()=>JSON.stringify(["shape","next","float","parity","turtle","turtle","?"]),setItem:()=>{}}),["shape","next","float","parity","turtle"]);
});

