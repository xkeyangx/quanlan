import { useEffect, useRef, useState } from "react";
import { ArrowRight, ScanEye, RotateCcw, Lightbulb, CheckCircle2 } from "lucide-react";
import { challenge } from "@/lib/lesson/term-trail";
import { GRADE_LABEL } from "@/lib/math/chapters";
import type { LabId } from "@/lib/lesson/exploration-labs";
import type { Grade } from "@/lib/math/types";
import type { Term } from "@/lib/lesson/curriculum";
import { SciencePlate } from "./science-plate";
import "./term-trail.css";

const steps = ["先猜","动手","解释","换一题","完成"] as const;
type Props = {grade:Grade; term:Term; related:(id:LabId) => void; connected:string};
export function TermTrail({grade, term, related, connected}:Props) {
  const task=challenge(grade,term);
  const [prediction,setPrediction]=useState<number|null>(null);
  const [dial,setDial]=useState<0|1>(0);
  const [visited,setVisited]=useState(false);
  const [explained,setExplained]=useState(false);
  const [done,setDone]=useState(false);
  const [hint,setHint]=useState("");
  const step=done?4:explained?3:visited?2:prediction!==null?1:0;
  const prompt=useRef<HTMLHeadingElement>(null);
  const slider=useRef<HTMLButtonElement>(null);
  const first=useRef(true);
  const panel=useRef<HTMLElement>(null);
  useEffect(()=>{
    if(first.current){first.current=false;return;}
    if(step===1)slider.current?.focus({preventScroll:true});
    else if(step!==2)prompt.current?.focus({preventScroll:true});
    const top=panel.current?.getBoundingClientRect().top??0;
    if(top<50 || top>window.innerHeight*.23) panel.current?.scrollIntoView({block:"start",behavior:"instant"});
  },[step]);
  const ask=step===0?"你猜呢？":step===1?"只改一处，观察变化":step===2?"哪句话有证据？":step===3?task.transfer:"你会用证据判断了";
  const options=step===0?task.predict:step===2?task.why:task.choices;
  const choose=(n:number)=>{
    setHint("");
    if(step===0){setPrediction(n);return;}
    if(step===2){if(n===task.reason)setExplained(true);else setHint(task.hint);return;}
    if(step===3){if(n===task.answer)setDone(true);else setHint(task.testHint);}
  };
  const goAgain=()=>{
    setPrediction(null);setVisited(false);setExplained(false);setDial(0);setHint("");setDone(false);
  };
  return <section ref={panel} className="term-trail" aria-label={task.title} data-trail={task.id} data-stage={step}>
    <header>
      <div><small><ScanEye size={16} aria-hidden="true"/>{GRADE_LABEL[grade]}{term}册 · 分龄探究</small>
        <h2>{task.title}</h2></div>
      <div className="term-step"><span>{step===4?"✓":(step+1)+" / 4"}</span>{steps[step]}</div>
    </header>
    <div className="term-body">
      <div className="term-evidence">
        <SciencePlate id={task.id} changed={dial===1} description={task.observation[dial]}/>
        <p>{task.holds}</p>
        {step>0&&step<3&&<div className="term-knobs" role="group" aria-label="改变实验条件">
          {task.action.map((a,i)=><button key={i} ref={i===1?slider:undefined} type="button" aria-pressed={dial===i}
            onClick={()=>{setDial(i===0?0:1);if(i===1)setVisited(true);setHint("");}}>{a}{i===1&&!visited&&<ArrowRight size={14} aria-hidden="true"/>}</button>)}
        </div>}
      </div>
      <div className="term-question">
        {step===0&&<p className="term-robot"><strong>模拟小助手说</strong>“{task.robot}”</p>}
        {step>0&&step<3&&<div className="term-observe" aria-live="polite" aria-atomic="true">
          <p>{task.observation[dial]}</p>
          <small>你先猜：{task.predict[prediction??0]}{visited?(prediction===task.prediction?" · 有证据支持":" · 新发现！"):""}</small>
        </div>}
        {step>=3&&<p className="term-found"><CheckCircle2 size={17} aria-hidden="true"/>{task.why[task.reason]}</p>}
        <h3 ref={prompt} tabIndex={-1} id="term-question">{ask}</h3>
        {step===1&&<p>试试「{task.action[1]}」。</p>}
        {step!==1&&step!==4&&<div key={step} className="term-choices" role="group" aria-labelledby="term-question">
          {options.map((x,i)=><button key={x} type="button" onClick={()=>choose(i)}>{x}</button>)}
        </div>}
        {step===4&&<>
          <p className="term-result">{task.takeaway}</p>
          <div className="term-again">
            <button type="button" onClick={()=>related(task.link)}>接着玩 · {connected}<ArrowRight size={16} aria-hidden="true"/></button>
            <button type="button" onClick={goAgain}><RotateCcw size={15} aria-hidden="true"/>重试</button>
          </div>
        </>}
        <div role="status">{hint&&<p className="term-hint"><Lightbulb aria-hidden="true" size={17}/>{hint}</p>}</div>
      </div>
    </div>
    <footer>屏幕模拟 · 助手说法是预设的，可能有错。{grade>2?"请用观察结果判断。":""}</footer>
  </section>;
}
