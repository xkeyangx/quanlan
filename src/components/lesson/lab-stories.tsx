import { useEffect, useRef, useState } from "react";
import { Pause, Play, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { images, radius } from "@/lib/lesson/field-labs";
import type { LabId } from "@/lib/lesson/exploration-labs";
import { safeLocalStorage } from "@/lib/safe-storage";

const stories = {
 shape:["红三角、红三角、蓝方块。只有这些例子，能认出蓝三角吗？","试一试：这台机器把蓝三角认成了蓝方块。","补上蓝三角，再把红圆的错误标签改成“圆形”。","这三张卡都见过。换没见过的卡，也能认对吗？"],
 privacy:["画一张周末计划。喜欢的颜色和家庭住址，都要给吗？","画画用得上的颜色偏好，可以放进计划盒。","家庭住址留在自己手里。这里只是道具卡，不填真实信息。","只给完成任务用得上的信息。真名和电话也要收好。"],
 check:["分成两块就各是一半吗？看看这张纸。","把右边多出的部分标出来。两边并不一样大。","移动分界线，直到两块一样大。","把同一张纸平均分成两块，每块都是这张纸的一半。"],
 sample:["先收到 6 张票：足球 5 票，跳绳 1 票。谁会赢？","补 7 张跳绳票，跳绳暂时领先。","再补 1 张足球票和 7 张乒乓球票，合计 21 张。","全班最高是跳绳 8 票。没人改票，变的是看到了哪些票。"],
 next:["红的多，下一颗就一定是红的吗？","先数颜色：红 6 颗，蓝 2 颗。只看次数会猜红。","按“红、红、蓝”三个一组，看看第三组少什么。","如果继续同一规律，应补蓝色。出现次数和排列顺序是两条线索。"],
 parity:["这几张样例，两台机器都答对。它们按同一条规则判断吗？","一台看能不能两两分完，一台只看有没有达到 6。","换一个没出现过的数，两台机器可能就不同意了。","只用样例不能分清两条规则。到下面找一个让它们意见不同的数。"],
 turtle:["相同的八张图，达到门槛才提醒。高分就一定有海龟吗？","看 7 分的小鱼。它比 6 分的海龟得分还高。","海龟和海星同为 4 分。把门槛从 6 分降到 4 分，会怎样？","两张图都恰好达到 4 分。门槛改变了提醒结果，没改变图片或分数。"],
} as const;
type Story = keyof typeof stories;
const sea="#17675d", navy="#164348", sun="#efad40", coral="#c75833", blue="#296896", fog="#dfede6";
const ease=(n:number)=>{const a=Math.min(1,Math.max(0,n));return a*a*(3-2*a)};
function Text({x,y,label,size=13,tone=navy}:{x:number;y:number;label:string|number;size?:number;tone?:string}){
 return <text textAnchor="middle" x={x} y={y} fontSize={size} fontWeight="700" fill={tone}>{label}</text>;
}
export function Animal({name}:{name:string}){
  return <svg aria-hidden="true" viewBox="0 0 76 60" className="field-animal">
   {name==="海龟"?<g fill="#97d77c" stroke="#14634d" strokeWidth="2" strokeLinejoin="round">
     <path d="M39 21Q32 0 15 7L31 26M22 27Q4 15 4 27L21 36M41 42Q51 63 60 51L52 34M29 42L17 53Q10 43 21 35M46 25Q54 7 67 16Q79 32 62 34L48 36Z"/>
     <ellipse cx="35" cy="31" rx="21" ry="16" transform="rotate(-15 35 31)" fill="#348760"/>
     <path d="M23 29L32 20L45 25L44 36L33 42Z M23 29L16 28M32 20L31 16M45 25L51 20M44 36L53 36M33 42L31 47" stroke="#d6ee8b" fill="#569e5b"/>
     <circle cx="63" cy="21" r="3" fill="white" stroke="none"/><circle cx="64" cy="21" r="2" fill={navy} stroke="none"/>
    </g>:name==="海星"?<path d="M38 4L47 22L69 21L51 34L58 55L38 42L18 55L25 34L7 21L29 22Z" fill="#f88253" stroke="#9f4429" strokeLinejoin="round" strokeWidth="2"/>:name==="水母"?<g stroke="#68569a" strokeWidth="2.5" fill="none"><path d="M24 28q8 7 0 15t4 12M36 28q8 7 0 15t4 12M48 28q8 7 0 15t4 12"/><path d="M16 30Q17 6 39 6Q58 6 60 30Q54 34 47 29Q39 35 32 29Q24 35 16 30" fill="#c6a4ed"/></g>:<g>
      <path d="M20 31Q40 1 71 30Q52 60 20 35L5 48V14Z" fill="#ffae46" stroke="#a24d28" strokeWidth="2"/>
      <path d="M32 21Q26 32 32 42M48 17Q40 32 48 44" stroke="#fff9db" fill="none" strokeWidth="6"/><circle cx="58" cy="28" r="3" fill={navy}/></g>}
  </svg>;
}
function Drawing({id,t}:{id:Story;t:number}){
 const a=ease(t),b=ease(t-1),c=ease(t-2);
 if(id==="shape")return <>
  {[0,1,2,3,4].map((i)=><g key={i} transform={"translate("+(36+i*57)+" "+(i>=3?36+50*(1-b):36)+")"} opacity={i>=3?b:1}>
   <rect x="-24" y="-25" width="48" height="48" fill="white" rx="12"/>
   {i===2?<rect x="-12" y="-13" width="24" height="24" fill={blue} rx="3"/>:i===4?<circle r="14" fill={coral}/>:<path d="M0 -16L16 12H-16Z" fill={i===3?blue:coral}/>}
   </g>)}
   <path d="M49 83L62 106H36Z" fill={blue}/><Text x={93} y={100} label="→" size={19}/>
   {b<.5?<rect x="117" y="83" width="23" height="23" rx="3" fill={blue} opacity={a}/>:<path d="M128 83L141 106H115Z" fill={blue}/>}
   <Text x={219} y={101} label={c>.5?"旧卡 3 / 3":b>.5?"补例子，改标签":a>.5?"猜错了":"蓝色三角形？"} />
 </>;
 if(id==="privacy")return <>
  {["计划盒","自己收好"].map((label,i)=><g key={label} transform={"translate("+(75+150*i)+" 88)"}><path d="M-59 -21H59L52 27H-52Z" fill={i?blue:sea}/><Text label={label} tone="white" x={0} y={12}/></g>)}
  {["喜欢红色","家庭住址"].map((label,i)=>{const z=i?b:a;return <g key={label} transform={"translate("+(i?202+23*z:98-23*z)+" "+(19+48*z)+")"}><rect x="-44" y="-13" width="88" height="26" rx="8" fill={i?"#ffde96":"#fff"} stroke={i?coral:sea}/><Text x={0} y={5} label={label}/></g>})}
  {c>.1&&<g opacity={c}><Text x={227} y={27} label="真名、电话" tone={blue}/><Text x={72} y={27} label="只给需要的" tone={sea}/></g>}
 </>;
 if(id==="check"){
   const cut=84+36*b;
   return <g transform="translate(30 25)">
     <rect y="1" width="240" height="58" fill="#f6d591" stroke="#b98226"/>
     <rect y="1" width={cut} height="58" fill={sea}/>
     <rect x={cut} y="1" width={Math.max(0,240-2*cut)} height="58" opacity={.86*a} fill={coral}/>
     <path d={"M"+cut+" -9V69"} stroke={navy} strokeDasharray="4 3" strokeWidth="2"/>
     <Text x={cut/2} y={35} label={b>.99?"1/2":"左边"} size={16} tone="white"/>
     <Text x={240-cut/2} y={35} label={b>.99?"1/2":"右边"} size={16}/>
     <Text x={120} y={89} label={c>.6?"同一个整体，平均分成 2 份":b>.99?"两块一样大":a>.65?"多出来这一段":"两块一样大吗？"}/>
   </g>;
 }
 if(id==="sample"){
   const v=[5+Math.round(b),1+Math.round(a*7),Math.round(b*7)];
   return <>{v.map((n,i)=><g key={i} transform={"translate(0 "+(25+i*31)+")"}>
     <Text x={33} y={5} label={["足球","跳绳","乒乓球"][i]}/>
     {Array.from({length:8},(_,j)=><rect key={j} x={63+j*24} y="-10" width="21" height="20" rx="5" fill={j<n?[blue,sea,"#d78938"][i]:fog}/>)}
     <Text x={276} y={5} label={n+" 票"}/>
   </g>)}<Text x={150} y={119} label={"共 "+v.reduce((x,y)=>x+y,0)+" 票"+(c>.7?" · 每人只投一票":"")}/></>;
 }
 if(id==="next")return <>
   {[0,1,2].map(i=><rect key={i} x={11+94*i} y={25+4*(1-b)} width={89} height="50" rx="16" stroke={sea} strokeWidth="2" opacity={b} fill="#ddf2df"/>)}
   {Array.from({length:9},(_,i)=><g key={i} transform={"translate("+(27+31.25*i)+" 50)"}>
     <circle r="13" fill={i===8?(c>.5?blue:"#fff"):i%3===2?blue:coral}/>
     <Text label={i===8&&c<=.5?"?":i%3===2?"蓝":"红"} x={0} y={4} size={12} tone={i===8&&c<=.5?navy:"white"}/>
   </g>)}
   <Text x={150} y={105} size={15} label={c>.5?"红红蓝 · 红红蓝 · 红红蓝":b>.5?"每 3 个一组":a>.5?"红 6 个，蓝 2 个":"下一颗是什么颜色？"}/>
 </>;
 if(id==="parity")return <>
   {[1,3,5,6,8,10].map((n,i)=><g key={n}><circle cx={35+46*i} cy="24" r="17" fill={i<3?"#fbdfb7":"#98dcc4"}/><Text x={35+46*i} y={29} label={n} size={15}/></g>)}
   {[0,1].map(i=><g key={i} transform={"translate("+(78+i*144)+" 82)"}><rect x="-65" y="-30" width="130" height="59" fill={i?"#ffe3b6":"#d4efde"} rx="14"/>
     <Text x={0} y={-7} label={a>.65?(i?"达到 6":"两两分完"):(i?"小橘":"小青")}/><Text x={0} y={17} label={b>.45?"试一个新数？":"样例全对"} tone={i?"#87491e":sea}/></g>)}
    <circle cx="150" cy={55+26*c} r={b*12} fill={navy}/>{b>.8&&<Text label="?" x={150} y={59+26*c} tone="white"/>}
 </>;
 const cut=6-2*c, xs=images.map((_,i)=>27+i*35);
 return <>{images.map(([score,animal],i)=> <g key={i}>
   <rect x={xs[i]-11} y={93-score*8} width="22" height={score*8} rx="5" fill={animal==="海龟"?sea:coral}/>
   <Text label={score} x={xs[i]} y={88-score*8} size={12}/>
   <Text label={animal} x={xs[i]} y={112} size={12}/>
   {((a>.5&&b<.6&&i===2)||(b>.6&&i>=5&&i<=6))&&<rect x={xs[i]-15} y="4" width="31" height="115" fill="none" stroke="#98540b" strokeWidth="1.6" rx="8"/>}
  </g>)}
  <line x1="6" x2="294" y1={93-cut*8} y2={93-cut*8} stroke="#122e44" strokeDasharray="4 2" strokeWidth="2"/>
 </>;
}
export function StoryPanel({id}:{id:LabId}){
 const story=stories[id as Story];
 const [at,setAt]=useState(0);
 const [playing,setPlaying]=useState(false);
 const [quiet,setQuiet]=useState(false);
 const [opened,setOpened]=useState(false);
 const ref=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{
   const media=window.matchMedia?.("(prefers-reduced-motion: reduce)");
   const check=()=>{let reduce=!!media?.matches;try{reduce=reduce||safeLocalStorage()?.getItem("kaiqiao-reduce-motion")==="1";}catch{} setQuiet(reduce);if(reduce)setPlaying(false);};
   check();media?.addEventListener?.("change",check);return ()=>media?.removeEventListener?.("change",check);
 },[]);
 useEffect(()=>{
  if(!playing||!opened||quiet)return;
  const initial=at;let token=0;let last:number|undefined;let elapsed=0;
  const run=(time:number)=>{
   if(!document.hidden&&last!==undefined)elapsed+=Math.min(time-last,120);
   last=time;
   const value=Math.min(3,initial+elapsed/3400);
   setAt(value);
   if(value>=3)setPlaying(false);else token=requestAnimationFrame(run);
  };
  token=requestAnimationFrame(run);return ()=>cancelAnimationFrame(token);
 },[playing,opened,quiet]);
 if(!story)return null;
 const index=Math.round(at);
 const seek=(n:number)=>{setPlaying(false);setAt(n);};
 return <details className="field-movie" ref={ref} onToggle={()=>{const visible=!!ref.current?.open;setOpened(visible);if(!visible)setPlaying(false);}}>
   <summary>看动画 · {story.length} 步<span>{quiet?"逐步观察":"可暂停"}</span></summary>
   {opened&&<div className="field-inside">
    <svg role="img" aria-label={story[index]} viewBox="0 0 300 125"><Drawing id={id as Story} t={at}/></svg>
    <p aria-live={playing?"off":"polite"}><b>{index+1} / 4</b>　{story[index]}</p>
    <div><button type="button" onClick={()=>seek(Math.max(0,index-1))} disabled={at===0}><ChevronLeft size={16}/>上一步</button>
     {!quiet&&<button className="play" type="button" onClick={()=>{if(at>=3)setAt(0);setPlaying(!playing);}}>{playing?<Pause size={16}/>:at===3?<RotateCcw size={16}/>:<Play size={16}/>}{playing?"暂停":at===3?"重播":"播放"}</button>}
     <button type="button" onClick={()=>seek(Math.min(3,index+1))} disabled={at===3}>下一步<ChevronRight size={16}/></button></div>
   </div>}
 </details>;
}

// Orthographic oblique projection of a right circular cone, cut at h = level / 4.
// A horizontal circle projects to an ellipse, semi-axes r and r sin(view elevation).
export function Mountain({level}:{level:number}){
 const r=radius(level),y=122-level*23,foreshorten=.265;
 const surface=(x:number,yy:number,rr:number)=>"M"+(78-x)+" 122 A"+x+" "+(x*foreshorten)+" 0 0 0 "+(78+x)+" 122 L"+(78+rr)+" "+yy+" A"+rr+" "+(rr*foreshorten)+" 0 0 1 "+(78-rr)+" "+yy+"Z";
 return <figure className="mountain">
 <svg role="img" aria-label={"圆锥形山第 "+level+" 层水平截面，橙色截面和右侧俯视圆半径相同"} viewBox="0 0 312 166">
  <ellipse cx="78" cy="122" rx="58" ry={58*foreshorten} fill="#ccdfce" stroke="#2c6d59"/>
  <path d={surface(58,y,r)} fill="#639679" stroke="#285946"/>
  <path d={"M"+(78-r)+" "+y+" L78 30 "+(78+r)+" "+y} fill="#538867" fillOpacity=".18" stroke="#32755e" strokeDasharray="3 3"/>
  <ellipse cx="78" cy={y} rx={r} ry={r*foreshorten} stroke="#924118" fill="#ffbe63" strokeWidth="1.5"/>
  <path d={"M78 "+y+"h"+r} stroke="#663b17" strokeWidth="1.8"/>
  <path d="M145 78h20l-5 -5m5 5-5 5" fill="none" stroke={sea} strokeWidth="2"/>
  <circle cx="236" cy="80" r="58" fill="#edf4e2" stroke="#afc2b3"/>
  {[1,2,3].map(i=><circle key={i} cx="236" cy="80" r={radius(i)} fill={level===i?"#ffdeb1":"none"} stroke={level===i?"#924118":"#6e907d"} strokeWidth={level===i?2:1}/>)}
  <path d={"M236 80h"+r} stroke="#663b17" strokeWidth="1.8"/>
  <Text x={78} y={156} label="立体 · 水平切开"/><Text x={236} y={156} label="俯视 · 看同一圈"/>
 </svg>
 <figcaption>山高等分成 4 份。截面升高时，两个视图里标出的半径一起缩短。</figcaption></figure>;
}

