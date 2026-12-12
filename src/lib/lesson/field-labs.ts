// Fixed teaching samples. No network, inference, randomness or personal data.
import type { Grade } from "../math/types.ts";
import { JK_SCIENCE, type Term } from "./curriculum.ts";
import type { DemoId } from "./demo-defs.ts";

export const images = [[9,"海龟"],[8,"海龟"],[7,"小鱼"],[6,"海龟"],[5,"水母"],[4,"海龟"],[4,"海星"],[3,"小鱼"]] as const;
export const labels = ["找到","漏掉","误报","跳过"] as const;
export function scan(cut:number) {
  const states = images.map(([n,kind])=>kind==="海龟" ? n>=cut ? 0:1 : n>=cut ? 2:3);
  return {states, counts:labels.map((_,i)=>states.filter(s=>s===i).length)};
}
export function answers(n:number, five:boolean) {
  return five ? [n%10===0,n%5===0] : [n%2===0,n>=6];
}
export function radius(level:number) { return 58*(1-level/4); }
export function courses(grade:Grade,term:Term){
  const found = new Map<DemoId,{demo:DemoId;unit:string;unitId:string;grade:Grade;term:Term;here:boolean}>();
  const key = (grade+term) as `${Grade}${Term}`;
  for(const [slot,units] of Object.entries(JK_SCIENCE.catalog)){
    for(const unit of units??[]) for(const demo of unit.demos??[]){
      // The plant stage is in two books. Prefer the selected book and mark transfer honestly.
      if(!found.has(demo)||slot===key)
        found.set(demo,{demo,unit:unit.title,unitId:unit.id,grade:Number(slot[0]) as Grade,term:slot[1] as Term,here:slot===key});
    }
  }
  return [...found.values()].sort((a,b)=>Number(b.here)-Number(a.here));
}

