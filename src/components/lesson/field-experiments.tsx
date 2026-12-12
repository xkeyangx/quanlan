import { useEffect, useRef, useState } from "react";
import { answers, scan, images, labels } from "@/lib/lesson/field-labs";
import { Animal } from "./lab-stories";

type Props = {onComplete:()=>void};
function useFocus(stage:number){
 const ref=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(stage>0)ref.current?.focus();},[stage]);
 return ref;
}

export function Turtle({onComplete}:Props){
 const [stage,set]=useState(0);
 const [guess,predict]=useState("");
 const [cut,adjust]=useState(6);
 const focus=useFocus(stage);
 const {counts,states}=scan(cut);
 const ready=stage===1?cut===4:stage===2&&counts[2]===0&&counts[0]===2;
 const options=["找齐，误报不增加","找齐，但误报增加","还是会漏掉"];
 const headings=["门槛从 6 分降到 4 分，会怎样？","把提醒门槛调到 4 分","零误报，最多能找到几张？","只报海龟，不报海星，能做到吗？","同分的两张图，门槛分不开。"];
 return <div className="turtle-lab">
  <div className="dive">
   <p>同一组 8 张图　·　达到 {cut} 分就提醒</p>
   <ul>{images.map(([s,kind],i)=><li key={i} className={"mark-"+states[i]}>
    <b>{s}分</b><Animal name={kind}/><span>{kind}<br/>{labels[states[i]]}</span>
   </li>)}</ul>
   <div className="dive-count" aria-live="polite">{counts.map((n,i)=><div key={i}><b>{n}</b>{labels[i]}</div>)}</div>
  </div>
  <div className="field-task">
   <h2 tabIndex={-1} ref={focus}>{headings[stage]}</h2>
   {stage===0&&<><p>找出全部海龟图。没有海龟却提醒了，叫作误报。图片与分数预先设定，分数不是概率。</p><div className="explore-options">{options.map(v=><button type="button" key={v} className="explore-choice" onClick={()=>{predict(v);set(1);}}>{v}</button>)}</div></>}
   {(stage===1||stage===2)&&<>
    <p>{stage===1?"你猜“"+guess+"”。试一试，看哪些图的判断变了。":"尽量多找海龟，同时不能误报。先找出分数最高的非海龟图。"}</p>
    <div className="cutline"><button aria-label="降低门槛" type="button" className="explore-choice" disabled={cut<=1} onClick={()=>adjust(cut-1)}>−</button>
    <label>门槛：{cut} 分<input aria-label="提醒门槛" type="range" min="1" max="10" step="1" value={cut} onChange={e=>adjust(Number(e.target.value))}/></label>
    <button type="button" aria-label="提高门槛" className="explore-choice" disabled={cut>=10} onClick={()=>adjust(cut+1)}>+</button></div>
    <p role="status">{stage===1?ready?(guess===options[1]?"猜对了！":"和预测不同。")+"多找到 4 分的海龟，也多报了水母和海星。":cut>4?"往左拨，看看 4 分的两张图。":"把门槛调回 4 分。":ready?"最多 2 张。再低一分，7 分的小鱼就会被误报。":counts[2]>0?"还有误报，可以调高门槛。":"没有误报了，能再多找一张吗？"}</p>
   </>}
   {stage===3&&<p>观察第二排的两张 4 分图。假如机器只能根据这一道门槛判断，请先用自己的话说说：4 分时会怎样？调到 5 分呢？</p>}
   {stage===4&&<p>门槛不超过 4 分，两张都会触发提醒；从 5 分起，两张都不提醒。7 分的小鱼比 4 分的海龟分高，高分不保证判断正确。还要看图核实。</p>}
   {(ready||stage>=3)&&<table className="field-table"><caption>同样的图片，单位：张</caption><thead><tr><th>门槛</th>{labels.map(l=><th key={l}>{l}</th>)}</tr></thead>
     <tbody>{(stage===1?[6,4]:[4,8]).map(t=><tr key={t}><th>{t} 分</th>{scan(t).counts.map((n,i)=><td key={i}>{n}</td>)}</tr>)}</tbody></table>}
   {(ready||stage===3)&&<button type="button" className="explore-primary" onClick={()=>{if(stage===2)adjust(4);if(stage===3)onComplete();set(stage+1);}}>{stage===1?"挑战零误报":stage===2?"再看两张同分图":"我说好了，看看答案"}</button>}
   <small>离线模拟 · 只调提醒门槛，不重新训练机器。</small>
  </div>
 </div>;
}
export function Parity({onComplete}:Props){
 const [stage,set]=useState(0);
 const [n,choose]=useState<number|null>(null);
 const [tip,say]=useState("");
 const focus=useFocus(stage);
 const five=stage===2;
 const pair=n===null?null:answers(n,five);
 const split=pair!==null&&pair[0]!==pair[1];
 const go=(k:number)=>{set(k);choose(null);say("");if(k===4)onComplete();};
 return <>
  <h2 ref={focus} tabIndex={-1}>{["试哪个数，能让两台机器意见不同？","给小橘改一条规则","换一道题：谁认得 5 的倍数？","哪组数都是 5 的倍数，却会被只认末位 0 的机器全部漏掉？","换一组例子再验证"][stage]}</h2>
  {(stage===0||five)&&<>
   <p>下面 6 个例子，两台模拟机器都答对了。选个没见过的数来试试。</p>
   <div className="field-pairs">
    <div><b>{five?"是 5 的倍数":"是偶数"}</b><span>{five?"10、20、30":"6、8、10"}</span></div>
    <div><b>{five?"不是 5 的倍数":"不是偶数"}</b><span>{five?"1、2、3":"1、3、5"}</span></div>
   </div>
   <div className="explore-options">{(five?[40,17,15,8]:[4,14,12,7]).map(x=><button type="button" key={x} className="explore-choice" aria-pressed={n===x} onClick={()=>{
     choose(x);const [a,b]=answers(x,five);
     say(a===b?five?"答案相同。再试试末位是 5 的数。":"答案相同。试试小于 6 的偶数，或者大于 6 的奇数。":five?"15 ÷ 5 = 3。只认末位 0 的小青漏掉了 15。":x===4?"4 可以分成两对。小橘漏掉了它。":"7 分成三对余 1。小橘却把 7 当作偶数。");
   }}>{x}</button>)}</div>
   <div className="field-pairs">{["小青","小橘"].map((name,i)=><div key={name}><b>{name}</b><span>{pair?n+" "+(pair[i]?"是":"不是")+(five?" 5 的倍数":"偶数"):"样例全对"}</span></div>)}</div>
   {split&&<button type="button" className="explore-primary" onClick={()=>go(stage+1)}>{five?"换两个数独立判断":"看看它们的规则"}</button>}
  </>}
  {(stage===1||stage===3)&&<>
   {stage===1&&<p>小青：除以 2 没有余数。小橘：只要达到 6 就选。怎样修好小橘？</p>}
   <div className="explore-options">{(stage===1?["只选大于等于 4 的数","除以 2 没有余数就选","只记住 6、8、10"]:["20 和 35","12 和 22","25 和 45","50 和 60"]).map((x,i)=><button type="button" key={x} className="explore-choice" onClick={()=>{
    if(stage===1&&i===1||stage===3&&i===2)go(stage+1);
    else say(stage===1?i===0?"5 也会被选中，5 是偶数吗？":"这样会错过 12。":i===1?"12 除以 5 有余数。":"末位是 0 的数已经被它选中了。");
   }}>{x}</button>)}</div>
  </>}
  {stage===4&&<><p>25 = 5 × 5，45 = 5 × 9。它们的末位都是 5，会被只认末位 0 的机器漏掉。学过的例子全部答对，还要换新例子验证。</p>
    <details><summary>想一想：为什么 35 能区别两条规则，40 却不能？</summary><p>35 是 5 的倍数，末位却不是 0，所以两条规则给出不同答案。40 在两条规则下都通过。</p></details></>}
  <p role="status">{tip}</p><small>离线规则模拟 · 两台机器的判断规则是预设的。</small>
 </>;
}

