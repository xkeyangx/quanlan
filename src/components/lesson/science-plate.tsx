import type { ReactNode } from "react";
import { armMoment, shadowLength, widthForWater, type TrailId } from "@/lib/lesson/term-trail";

const ink="#124c50", teal="#138472", sky="#6ebee5", blue="#2674b9", orange="#ec9541", brass="#f8c657", paper="#fffef8";
const seq=(n:number)=>Array.from({length:n},(_,i)=>i);
const text=(x:number,y:number,t:string,c=ink,size=13)=><text x={x} y={y} textAnchor="middle" fontSize={size} fill={c} fontWeight={700}>{t}</text>;
const line=(x:number,y:number,X:number,Y:number,color=ink,w=2,dotted=false)=>
  <line x1={x} y1={y} x2={X} y2={Y} stroke={color} strokeWidth={w} strokeLinecap="round" strokeDasharray={dotted?"3 5":undefined}/>;
const box=(x:number,y:number,w:number,h:number,c:string,r=4)=><rect x={x} y={y} width={w} height={h} fill={c} rx={r}/>;
const circle=(x:number,y:number,r:number,c:string)=><circle cx={x} cy={y} r={r} fill={c}/>;

function drawing(id:TrailId,b:boolean): ReactNode {
  switch(id) {
    case "ribbon": return <>
      {seq(11).map(i=><g key={i}>{line(34+25*i,18,34+25*i,118,"#c5e0d8",1,true)}</g>)}
      {line(34,13,34,123,ink,2,true)}
      {[0,1].map(i=><g key={i} transform={`translate(${i&&!b?134:34},${i?79:30})`}>
       {box(0,0,i?150:200,28,i?brass:blue,2)}
       {seq(i?6:8).map(j=><g key={j}>{line(j*25+13,10,j*25+13,18,i?"#966e13":"#a2ccf0",3)}</g>)}
      </g>)}
      {text(160,143,b?"从同一条虚线开始":"从不同位置开始")}
    </>;
    case "water": {
      const w=b?160:80,h=widthForWater(w),x=160-w/2;
      return <>{line(31,121,289,121,"#83b5ac",2)}
        {box(x,119-h,w,h,sky,0)}
        <path d={`M${x} 24V119h${w}V24`} stroke={ink} strokeWidth="4" fill="none" strokeLinejoin="round"/>
        {line(x+6,119-h,x+w-6,119-h,blue,2)}
        {line(47,63,270,63,ink,1.7,true)}
        {text(160,18,"窄盒原来的水面 ↓")}{text(160,143,b?"宽盒":"窄盒")}
      </>;
    }
    case "lens": return <>
      {box(47,27,225,96,"#cbd9bb",11)}{box(42,22,225,96,paper,11)}
      {[0,1].map(i=><g key={i}>{line(61,43+i*12,102,43+i*12,"#8fb7b1",4)}</g>)}
      {line(185,90,234,130,ink,13)}{circle(156,65,56,ink)}{circle(156,65,51,b?"#f7fcff":paper)}
      <g transform={`translate(156,65) scale(${b?2.8:1})`}>
        <circle r="16" stroke={teal} strokeWidth="1.5" strokeDasharray="2.5 2" fill="#fff1cc"/>
        {circle(-5,-4,3,ink)}{circle(5,-4,3,ink)}{circle(0,5,3,ink)}
      </g>{text(149,143,b?"放大同一块":"原来的大小")}
    </>;
    case "magnet": return <>
      {box(42,118,236,8,"#c19b66")}
      <path d="M125 60V46a35 30 0 0 1 70 0V60" fill="none" strokeWidth="22" stroke="#c8523b"/>
      {box(114,52,22,12,"#566b78",1)}{box(184,52,22,12,"#566b78",1)}
      <g transform={`translate(0,${b?92:64})`}>
        {box(102,0,116,26,"#81949b",3)}{box(105,2,110,21,"#dfebed",2)}
        {text(160,18,b?"铝片":"铁片")}
      </g>{text(160,144,"提起磁铁后")}
    </>;
    case "stir": return <>
      {[79,232].map((x,i)=><g key={x} transform={`translate(${x},0)`}>
        {box(-48,55,96,60,"#b4e4ee",0)}
        <path d="M-48 32v83h96V32" fill="none" stroke={ink} strokeWidth={3}/>
        {i===1&&<>{line(b?-20:21,18,5,91,"#8b633d",6)}
          <path d="M-28 71Q1 88 28 71l-7 -3m7 3l-4 7" stroke={blue} strokeWidth={2} fill="none"/> </>}
        {seq(!b?10:i?2:7).map(j=><g key={j}>{box(-35+j%5*15,102-13*Math.floor(j/5),10,10,"#a76d1d",2)}{box(-33+j%5*15,104-13*Math.floor(j/5),6,6,"#fff6d6",1)}</g>)}
        {text(0,139,i?"搅拌":"静置")}
      </g>)}{text(80,19,b?"过一会儿":"刚开始")}
    </>;
    case "shade": {
      const run=b?1:2,h=59,end=139+shadowLength(h,1,run);
      const x=139-42*run;
      return <>{box(28,121,265,8,"#a9d6a1")}{line(139,119,end,119,ink,8)}
        {circle(x,18,13,brass)}{line(x,18,end,119,orange,2.8)}
        {line(139,60,139,119,teal,8)}
        {line(139,59,end,59,"#678e8c",1,true)}{line(end,59,end,119,"#678e8c",1,true)}
        {text(84,111,"竖杆")}{text((139+end)/2,146,"影子")}{text(238,27,b?"光更陡":"光较斜")}
      </>;
    }
    case "ruler": {
      const l=b?85:120;
      const wave=seq(145).map(j=>`${83+j*1.39},${105+13*Math.sin((b?8:4)*Math.PI*j/144)}`).join(" ");
      return <>{box(21,47,115,27,"#ba936c")}{box(43,33,93+l,14,"#6c909f",2)}
        {seq(b?17:21).map(i=><g key={i}>{line(51+9*i,34,51+9*i,i%3?38:41,paper,1.5)}</g>)}
        {box(103,21,20,42,ink)}{line(136,12,136,78,ink,1.5,true)}{line(139,18,136+l,18,teal,2)}
        {text(263,66,b?"伸出短":"伸出长")}{text(41,109,"振动")}
        {line(79,105,288,105,"#9bbeb3",1,true)}
        <polyline points={wave} stroke={blue} strokeWidth="2.8" fill="none"/>
        {text(180,145,"同一段时间内的轨迹")}
      </>;
    }
    case "switch": return <>
      {b&&circle(207,54,38,"#ffe7a0")}
      <path d="M146 115H61V54H102 M155 54H248V115H171" stroke={ink} strokeWidth="4" fill="none"/>
      {line(146,100,146,130,teal,5)}{line(171,108,171,122,teal,5)}
      {circle(102,54,6,ink)}{circle(155,54,6,ink)}{line(102,54,b?155:143,b?54:19,"#ae5418",6)}
      <circle cx="207" cy="54" r="23" fill={b?brass:paper} stroke={ink} strokeWidth="3"/>
      {line(193,40,221,68)}{line(193,68,221,40)}
      {text(115,83,b?"闭合":"断开")}{text(161,148,"电池")}{text(207,100,"灯泡")}
    </>;
    case "aperture": return <>
      {box(12,20,296,100,"#154250",9)}{box(24,59,33,22,"#d2e3e5")}
      {[98,162,226].map((x,i)=>{
        const y=i===1&&b?39:70;
        return <g key={i}>{box(x-5,24,10,y-30,"#b9d1cf",2)}{box(x-5,y+6,10,109-y,"#b9d1cf",2)}</g>;
      })}
      {box(274,32,5,76,paper,2)}
      {line(57,70,b?157:273,70,brass,3)}
      {circle(b?157:273,70,6,"#ffefaa")}
      {text(37,141,"光源")}{text(162,141,"中板")}{text(275,141,"光屏")}
    </>;
    case "wrap": return <>
      {[92,229].map((x,i)=><g key={i} transform={`translate(${x},0)`}>
        {i===1&&box(-45,32,90,88,teal,8)}
        {box(-35,26,70,91,paper,6)}{box(-39,24,78,8,ink,3)}{box(-8,37,16,70,"#f3e5d1")}
        {box(-6,!b?41:i?51:68,12,!b?66:i?56:39,"#c45227")}
        {text(0,142,i?"有隔热套":"没有套")}
      </g>)}{line(62,88,277,88,blue,1.5,true)}{text(31,93,"室温",ink,12)}
      {text(160,16,b?"同样一会儿后":"起始温度")}
    </>;
    case "balance": {
      const r=b?2:1,deg=armMoment(2,1)>armMoment(1,r)?-11:0;
      return <><path d="M160 78L130 126H190Z" fill="#345963"/>
        {line(42,127,278,127,"#a9bfaa",3)}
        <g transform={`rotate(${deg} 160 78)`}>
          {box(28,66,264,12,"#ba7a3d")}
          {seq(7).map(i=><g key={i}>{circle(160+(i-3)*39,72,2.7,paper)}</g>)}
          {[121,160+r*39].map((x,i)=><g key={i}>
            {box(x-14,48,28,18,i?teal:blue,3)}
            {!i&&box(x-14,29,28,18,blue,3)}
            {text(x,94,i?r+"格":"1格")}
          </g>)}
        </g>{text(160,145,"支点")}</>;
    }
    case "orbit":return <>
      {box(10,9,300,116,"#143b4b",13)}
      {circle(89,68,34,"#42657b")}<path d="M89 34a34 34 0 0 0 0 68Z" fill="#fbd788"/>
      {[46,68,90].map(y=><g key={y}>{line(19,y,46,y,brass,1.9)}<path d={`M40 ${y-4}l6 4-6 4`} stroke={brass} strokeWidth="2" fill="none"/></g>)}
      {line(b?89:39,b?116:68,89,68,paper,1.4,true)}
      {circle(b?89:39,b?116:68,5,"#9ee8c9")}
      {line(155,26,155,110,"#77949b",1.2,true)}
      <circle cx="231" cy="68" r="40" fill={b?"#50738a":"#ffe8b1"} stroke={paper} strokeWidth="1.6"/>
      {b&&<path d="M231 28a40 40 0 0 0 0 80Z" fill="#ffe8b1"/>}
      {text(78,145,"绿点是观察者",ink,12)}{text(235,145,"眼前的圆面")}
    </>;
  }
}

export function SciencePlate({id,changed,description}:{id:TrailId;changed:boolean;description:string}){
  return <svg className="term-plate" viewBox="0 0 320 154" role="img" aria-label={description}>
    <g key={String(changed)} className="term-frame">{drawing(id,changed)}</g>
  </svg>;
}
