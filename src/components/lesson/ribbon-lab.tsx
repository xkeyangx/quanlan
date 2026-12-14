import { useEffect, useRef, useState, type ReactNode } from "react";
import type { useFilmControls } from "./film-controls";
import "./ribbon-lab.css";
import type { FilmActivity } from "@/lib/lesson/videos";
import { activityNames, activityContent } from "./course-handson";

// 六上「分数乘整数」：把校样修订 3（b77fb70d）的图示和四步练习移到原生组件。
// 只在本标签页记步骤和已接的段数，不存选择、答案，不调用题库记分接口。
const checkpoint = (a: FilmActivity) => a==="ribbon"?"quanlan:ribbon6:step:v3":"quanlan:"+a+":step:v1";
type Step = { phase: number; count: number };
const initial: Step = { phase: 0, count: 0 };
function readStep(key: string, total: number): Step {
  try {
    const { phase, count } = JSON.parse(sessionStorage.getItem(key) ?? "{}");
    if (Number.isInteger(phase) && phase >= 0 && phase <= 4 && Number.isInteger(count)
      && (phase === 0 ? count === 0 : phase === 1 ? count >= 0 && count <= total : count === total)) return { phase, count };
  } catch { /* 禁用存储时仍可动手 */ }
  return initial;
}

const pieceCount = (activity: FilmActivity) => activity === "ribbon" ? 3 : activity === "factors" ? 2 : 4;
export function inProgress(activity: FilmActivity) {
  const { phase } = readStep(checkpoint(activity), pieceCount(activity));
  return phase > 0 && phase < 4;
}

function Fraction({ n, d }: { n: number | string; d: number }) {
  return <span className="ribbon-frac" aria-label={d + "分之" + n}>
    <span>{n}</span><span>{d}</span>
  </span>;
}

const marks = ["✦", "✿", "◆"];
function Strip({ divisions, fill, piece, animate = false }: {
  divisions: 5 | 6 | 7; fill: number; piece?: number; animate?: boolean;
}) {
  return <span className="ribbon-strip" aria-hidden="true" style={{ gridTemplateColumns: "repeat(" + divisions + ",1fr)" }}>
    {Array.from({ length: divisions }, (_, i) => {
      const index = piece ?? Math.floor(i / 2);
      const blank = i >= fill;
      const color = blank ? "" : index < 0 ? "used" : divisions === 7 ? "water" : "d" + index;
      return <span key={i} className={color + (animate && !blank && i >= fill - 2 ? " arriving" : "")}>
        {blank ? null : index < 0 ? "✓" : divisions === 7 ? 1 + index : marks[index]}
      </span>;
    })}
  </span>;
}

function Ruler({ water=false }: { water?: boolean }) {
  return <div className="ribbon-ruler">{water ? "1 升" : "1 米"}</div>;
}

type Player = ReturnType<typeof useFilmControls>;
export function RibbonPlayer({ film, activity, active, children, follow, resume = false }: { resume?: boolean; activity: FilmActivity; film: Player; active: boolean; children: ReactNode; follow?: ReactNode }) {
  const [selected, setHandsOn] = useState<boolean | null>(null);
  const handsOn = selected ?? resume;
  const enter = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!active) setHandsOn(null); }, [active]);
  return <>
    <div className="ribbon-player" hidden={active && handsOn}>
      {children}
      <button type="button" className="ribbon-enter" ref={enter} onClick={() => {
        film.pause();
        setHandsOn(true);
      }}>{activityNames[activity]}</button>
    </div>
    {active && handsOn && <RibbonLab activity={activity} film={film} follow={follow} back={() => {
      setHandsOn(false);
      film.open();
      requestAnimationFrame(() => enter.current?.focus({ preventScroll: true }));
    }} />}
  </>;
}

function RibbonLab({ film, activity, back, follow }: { film: Player; activity: FilmActivity; back: () => void; follow?: ReactNode }) {
  const key = checkpoint(activity);
  const total = pieceCount(activity);
  const [{ phase, count }, setStep] = useState(()=>readStep(key,total));
  const [guess, setGuess] = useState("");
  const [wrong, setWrong] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const sound = useRef<AudioContext | null>(null);
  const muted = film.playback.muted;
  const done = phase === 4;
  useEffect(() => {
    try { sessionStorage.setItem(key, JSON.stringify({ phase, count })); } catch { /* 可无存储使用 */ }
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [phase, count, key]);
  useEffect(() => () => {
    const current = sound.current;
    if (current) void current.close().catch(() => {});
    sound.current = null;
  }, [muted]);

  function chime(note: number) {
    if (muted || typeof AudioContext === "undefined") return;
    try {
      const ctx = sound.current ??= new AudioContext();
      void ctx.resume().catch(() => {});
      const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime;
      osc.frequency.value = note;
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(.07,t+.018);
      gain.gain.exponentialRampToValueAtTime(.0002,t+.29);
      gain.gain.linearRampToValueAtTime(0,t+.31);
      osc.connect(gain).connect(ctx.destination); osc.start(); osc.stop(t+.33);
    } catch { /* 语义反馈完整保留 */ }
  }
  function move(next: number, pieces: number, note = 523) {
    setWrong(""); setStep({ phase: next, count: pieces }); chime(note);
  }
  function retry(hint: string) { setWrong(hint); chime(294); }
  function reset() { setGuess(""); move(0, 0); }
  const other = activity==="ribbon"?null:activityContent({ activity, phase, count, guess, setGuess, move, retry });
  const title = other?.title ?? ["三段彩带，够 1 米吗？","把彩带接起来","为什么分母还是 5？","换成三杯水","正好 6 格，还差 1 格"][phase];
  const prompt = other?.prompt ?? [
    <>每段长 <Fraction n={2} d={5}/> 米。先猜一猜，再动手验证。</>,
    "点彩带接起来。每段占 2 格。",
    <>1 米平均分成 5 格，每格都是 <Fraction n={1} d={5}/> 米。</>,
    <>每杯有 <Fraction n={2} d={7}/> 升水。三杯合起来有多少升？</>,
    "三杯水装不满 1 升的壶。",
  ][phase];
  const feedback = wrong || (other?.hint ?? ["", [
    (guess ? "你猜“" + guess + "”。" : "") + "咱们接起来量一量。",
    "2 格，离 1 米还差 3 格。",
    "4 格，离 1 米还差 1 格。",
    (guess === "足够" ? "猜对了！" : "再看：") + "5 格满 1 米，多 1 格。",
  ][count], "2 格 + 2 格 + 2 格 = 6 格。", "刚才每格是五分之一米。这次每格是七分之一升。",
  "每格还是七分之一升，三杯合起来是六个七分之一升。"][phase]);

  return <section className="ribbon-lab" aria-label={activityNames[activity]} data-activity={activity} data-phase={phase}>
    <nav aria-label="步骤">{["先猜","动手","解释","换个情境"].map((name, i) =>
      <span key={name} aria-current={Math.min(phase,3) === i ? "step" : undefined}>{name}</span>)}</nav>
    <h3 tabIndex={-1} ref={heading}>{title}</h3>
    <p>{prompt}</p>
    <div className="ribbon-card">
      {other ? <>{other.graphic}<b>{other.ask}</b></> : <>
      {phase < 2 && <div className="ribbon-length"><Ruler />
        {marks.map((mark,i) => {
          const strip = <Strip divisions={5} fill={2} piece={i<count?-1:i}/>;
          return phase===1 && i===count
            ? <button className="ribbon-piece" type="button" key={mark} aria-label={"接上第 " + (i+1) + " 段"}
                onClick={() => move(1,count+1,[392,494,659][i])}>{strip}<span aria-hidden="true">点我</span></button>
            : <div key={mark}>{strip}</div>;
        })}
      </div>}
      {(phase===1 || phase===2) && <>
        <div className="ribbon-measure"><b>接好 {count} 段</b><b>{count*2} 格</b></div>
        <Strip divisions={6} fill={count*2} animate={phase===1}/>
        <div className="ribbon-length"><Ruler /></div>
      </>}
      {phase===2 && <div className="ribbon-sum"><Fraction n={2} d={5}/> × 3 = <Fraction n="2 × 3" d={5}/> = <Fraction n={6} d={5}/></div>}
      {phase>=3 && <>
        <div className="ribbon-jars" aria-label="三杯水，每杯七分之二升">{marks.map(m =>
          <span key={m}><b><Fraction n={2} d={7}/> 升</b></span>)}</div>
        {(done || wrong) && <><Strip divisions={7} fill={6} animate={done}/><Ruler water /></>}
        {done && <div className="ribbon-sum"><Fraction n={2} d={7}/> 升 × 3 = <Fraction n={6} d={7}/> 升</div>}
      </>}
      {phase===0 && <b>你的猜测</b>}
      {phase===2 && <b>接好以后，什么没变？</b>}
      {phase===3 && <b>三杯合计</b>}
      </>}
      {feedback && <p role="status" className={wrong ? "ribbon-retry" : ""}>{feedback}</p>}
      <div className={"ribbon-actions"+(other?.stack?" vertical":"")}>
        {other ? other.choices : <>
        {phase===0 && ["足够","不够"].map((g,i) =>
          <button type="button" key={g} onClick={() => { setGuess(g); move(1,0); }}>{i===0 ? "够 1 米" : "不够 1 米"}</button>)}
        {phase===1 && count===3 && <button type="button" onClick={() => move(2,3)}>为什么是五分之六？</button>}
        {phase===2 && <>
          <button type="button" onClick={() => move(3,3)}>每格的长度</button>
          <button type="button" onClick={() => retry("总数从 2 格变成了 6 格。再想一想：每一格变长了吗？")}>格子的总数</button>
        </>}
        {phase===3 && <>
          <button type="button" aria-label="二十一分之六升" onClick={() => retry("把水倒在一起，每一格仍是七分之一升，分母不用乘 3。再试一次。")}><Fraction n={6} d={21}/> 升</button>
          <button type="button" aria-label="七分之六升" onClick={() => move(4,3,784)}><Fraction n={6} d={7}/> 升</button>
          <button type="button" aria-label="七分之五升" onClick={() => retry("不是 2 加 3。每杯都有 2 格，把三个 2 加起来试试。")}><Fraction n={5} d={7}/> 升</button>
        </>}
        </>}
        {done && <>{follow}<button type="button" onClick={reset}>再试一遍</button></>}
      </div>
    </div>
    <div className="ribbon-tools">
      <button type="button" onClick={back}>回看动画</button>
      <button type="button" aria-pressed={!muted} onClick={film.toggleMute}>{muted?"打开声音":"静音"}</button>
      {!done && phase!==0 && <button type="button" onClick={reset}>重新开始</button>}
    </div>
  </section>;
}
