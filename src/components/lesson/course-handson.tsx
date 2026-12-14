import type { FilmActivity } from "@/lib/lesson/videos";
import "./course-handson.css";

const sides = ["上","右","下","左"];
const places = ["十万","万","千","百","十","个"];
type Sequence = { phase: number; count: number; tap: (index: number) => void };
function Perimeter({ phase, count, tap }: Sequence) {
  const length = phase >= 3 ? 7 : 5;
  const reached = phase === 3 ? 0 : count;
  const click = phase === 1 && count < 4;
  return <div className={"garden"+(length===7?" pitch":"")}>
    <div className="grass" aria-hidden="true">{Array.from({length:3*length},(_,i)=>
      <i key={i}>{i%2 ? "ˇ" : "✿"}</i>)}</div>
    {[length,3,length,3].map((n,i)=>{
      const css = "edge e"+i+(i<reached?" done":"");
      const name = sides[i]+"边"+n+"米";
      return click ? <button type="button" key={i} className={css} aria-label={name}
        aria-pressed={i<reached} onClick={()=>tap(i)}>{n}米</button>
        : <span key={i} className={css}>{n}米</span>;
    })}
  </div>;
}

function PlaceValues({ phase, count, tap }: Sequence) {
  return <div className="digits">{Array.from(phase>=3?"650007":"320040",(v,i)=>{
    const picked = i >= 6-count;
    const css = "digit"+(picked?" low":"")+(i===2 && count===4?" barleft":"");
    const inner = <><b>{v}</b><small>{places[i]}</small></>;
    return phase === 1 && count < 4 ?
      <button key={i} type="button" className={css} aria-label={places[i]+"位 "+v}
        aria-pressed={picked} onClick={()=>tap(5-i)}>{inner}</button>
      : <span key={i} className={css}>{inner}</span>;
  })}</div>;
}

function Fruit({ phase, count }: Pick<Sequence,"phase"|"count">) {
  const n = phase>=3 ? 18 : 12, cols = n===18 ? 6 : count===2 ? 4 : 5;
  return <div className={"trays"+(n===18?" tomato":"")} role="img"
    aria-label={n+" 个，每行 "+cols+" 个，"+(n%cols?"余 "+n%cols+" 个":"正好 "+n/cols+" 行")}>
    {Array.from({length:Math.ceil(n/cols)},(_,row)=>
      <div key={row} className={"tray"+((row+1)*cols>n?" leftover":"")} style={{gridTemplateColumns:"repeat("+cols+",1fr)"}}>
        {Array.from({length:cols},(_,i)=><i key={i} className={row*cols+i<n?"apple":"empty"}/>)}
      </div>)}
  </div>;
}

export const activityNames = { perimeter:"动手走一圈", digits:"动手分级", factors:"动手排一排", ribbon:"动手接彩带" };
export function activityContent({ activity, phase, count, guess, setGuess, move, retry }: {
  activity: Exclude<FilmActivity,"ribbon">; phase: number; count: number; guess: string;
  setGuess:(g:string)=>void; move:(next:number,count:number,note?:number)=>void; retry:(hint:string)=>void;
}) {
  const pick = (a:string,b:string,c:string) => activity==="perimeter"?a:activity==="digits"?b:c;
  const feedback = guess==="yes"?"猜对了！":"对照一下：";
  const title = [
    pick("花圃围一圈，要几米？","三个 0，读几个零？","12 个苹果，能排满吗？"),
    pick("沿四条边走一圈","先把个级找出来","排一排，看有没有剩"),
    pick("为什么要乘 2？","哪个 0 不用读？","谁是谁的因数？"),
    pick("换到操场边","换一张里程卡","换成 18 颗小番茄"),
    pick("一圈正好 20 米","六十五万零七","18 是 6 的倍数"),
  ][phase];
  const prompt = phase<3 ? pick("长 5 米，宽 3 米。","看清 0 在哪一位。","12 个苹果，每行要一样多。")
    : pick("长方形跑道长 7 米，宽 3 米。","计数器显示 650007 千米。","18 颗小番茄，每行放 6 颗。");
  const sequence = {phase,count,tap:(i:number)=>{
    if(i===count) move(1,count+1,[392,440,494,523][count]);
    else retry(activity==="perimeter"?"跟着走一圈。现在要走"+sides[count]+"边。":"从右向左依次点。下一位是"+places[5-count]+"位。");
  }};
  const graphic = activity==="perimeter" ? <Perimeter {...sequence}/> :
    activity==="digits" ? <PlaceValues {...sequence}/> : <Fruit {...sequence}/>;
  const choose = (name:string,onClick:()=>void)=><button type="button" key={name} onClick={onClick}>{name}</button>;
  const predict = (name:string,yes:boolean)=>choose(name,()=>{setGuess(yes?"yes":"no");move(1,0);});
  const incorrect = (name:string,hint:string)=>choose(name,()=>retry(hint));
  const correct = (name:string)=>choose(name,()=>move(phase+1,count,phase===3?784:523));
  let ask="",hint="",stack=false;
  let choices: ReturnType<typeof choose>[]=[];
  if(phase===0) {
    ask=pick("花圃四周的总长是？","读 320040 时，读几次“零”？","每行放 5 个，能正好排完吗？");
    choices=activity==="digits"?[predict("1 次",true),predict("3 次",false)]:
      [predict(activity==="perimeter"?"8 米":"能",false),predict(activity==="perimeter"?"16 米":"不能",true)];
  } else if(phase===1) {
    if(activity==="perimeter") {
      ask=["点上边，从这里出发","沿右边向下走","沿下边向左走","还差左边，回到起点","四条边都走到了"][count];
      hint=["先从左上角顺时针走。","走了 5 米。","5 + 3 = 8 米，只走了半圈。","5 + 3 + 5 = 13 米。",feedback+"5 + 3 + 5 + 3 = 16 米。"][count];
    } else if(activity==="digits") {
      ask=count<4?"从右往左，点亮四位":"32 万和 40";
      hint=count<4?"已点亮 "+count+" 位。下一位是"+places[5-count]+"位。":feedback+"三十二万零四十，只读一个零。";
    } else {
      ask=count===2?"12 ÷ 4 = 3":"每行选几个才能排满？";
      hint=count===2?"正好 3 行，没有剩余。":feedback+"每行放 5 个会剩 2 个。";
      choices=[incorrect("每行 5 个","12 ÷ 5 = 2 余 2。最后 2 个凑不满一行，换一个数。"),choose("每行 4 个",()=>move(1,2))];
    }
    if(count===(activity==="factors"?2:4)) choices=[correct(pick("说说为什么","为什么只读一次？","看看因数和倍数"))];
  } else if(phase===2) {
    ask=pick("（5 + 3）× 2 = 16 米","读作：三十二万零四十","4 × 3 = 12");
    hint=pick("算式里的 2 表示什么？","这个数的千位、百位连续两个 0，合起来读一个零。哪一位的 0 不读？","12 能被 4 整除。4 和 12 是什么关系？");
    stack=activity==="factors";
    choices=[correct(pick("两个半圈","个位","4 是 12 的因数")),incorrect(pick("只有两条边","千位","4 是 12 的倍数"),
      pick("一圈有四条边。5 + 3 只算了半圈。","本例千位、百位的 0 在中间，要合起来读。找找末尾那个 0。","4 乘 3 才是 12。4 是乘法里的一个因数。"))];
    if(activity==="perimeter") choices.reverse();
  } else if(phase===3) {
    ask=pick("绕一圈跑了多少米？","650007 怎么读？","下面哪一句正确？");
    stack=activity!=="perimeter";
    choices=[
      incorrect(pick("10 米","六十五万七","6 是 18 的倍数"),pick("7 加 3 是半圈。对面的两条边也要走。","从万级跳到个位，不能漏掉中间的零。","每行 6 颗，3 行一共 18 颗。总数是谁的倍数？")),
      incorrect(pick("21 米","六十五万零零零七","18 是 6 的因数"),pick("长乘宽算的是面积。这里要算四条边的总长。","这个数中间的三个 0 只读一个零。再读一遍。","18 是乘积。6 和 3 是它的因数。")),
    ];
    choices.splice(activity==="digits"?1:2,0,correct(pick("20 米","六十五万零七","18 是 6 的倍数")));
  } else {
    ask=pick("（7 + 3）× 2 = 20 米","65 万和 7","6 × 3 = 18");
    hint=pick("长和宽各走两次，才回到起点。","7 在个位。这个数中间连续三个 0，只读一个零。","6 和 3 都是 18 的因数。18 也是 3 的倍数。");
  }
  return {title,prompt,graphic,ask,hint,choices,stack};
}

