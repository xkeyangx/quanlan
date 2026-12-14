import { AidedPrompt } from "./question-support";
import "./classroom.css";
import { track } from "@/lib/telemetry";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { useEffect, useMemo, useReducer, useRef, useState, type ComponentType, type ReactNode } from "react";
import { ArrowLeft, BarChart3, BookOpen, ChevronDown, Lightbulb, FlaskConical, Hand, MessageCircle, Play, Presentation, ShieldAlert, X } from "lucide-react";
import { DEMOS, defaultParams, displayParam, lessonScript, normalizeParams, type DemoId, type Params, type Subject } from "@/lib/lesson/demos";
import { catalogEntry, EDITIONS, PEP_MATH, SUBJECT_LABEL, editionsFor, resolveUnits, type CourseUnit, type Term } from "@/lib/lesson/curriculum";
import { checkpointFor } from "@/lib/lesson/unit-checkpoints";
import { diagnosticPrompt, modelSteps, modelTopic, topicsByUnit, topoSortTopics, traceBack, type TaxonomyTopic } from "@/lib/lesson/taxonomy";
import { hasTopicQuestions } from "@/lib/lesson/taxonomy-questions";
import { gradeStyle } from "@/lib/lesson/grade-style";
import { initialPlayer, reducePlayer, sceneAt, type PlayerAction, type PlayerState } from "@/lib/lesson/timeline";
import { TUTOR_ACTIONS, initialTutor, tutorRespond, type TutorIntent } from "@/lib/lesson/tutor";
import { GRADE_LABEL } from "@/lib/math/chapters";
import type { Grade } from "@/lib/math/types";
import { useMath } from "@/store/math";
import { hushSpeak, speakPrompt } from "@/lib/math/speak";
import { cn } from "@/lib/utils";
import { PageHeading } from "@/components/math/shell";
import { Board, PlayerControls } from "./board";
import { ImportPanel } from "./import-panel";
import { AiPanel, useAiConfig } from "./ai-panel";
import { createAiRequests } from "@/lib/lesson/ai";
import { loadClassLog, masteryOf, type ClassLog } from "@/lib/lesson/class-log";
import { boardAt } from "@/lib/lesson/timeline";
import { clearLabs, peekLabs, LABS_TITLE, clearLesson, peekLesson } from "@/lib/lesson/today";
import { Quiz, type QuizRecord } from "./quiz";
import { TopicPractice } from "./topic-practice";
import { directoryEntry, readSeat } from "@/lib/lesson/course-step";
import { upperOffer } from "@/lib/lesson/upper-related";
import { UpperRelatedPractice } from "./upper-related";
import { courses } from "@/lib/lesson/field-labs";
import { TermTrail } from "./term-trail";
import { challenge } from "@/lib/lesson/term-trail";
import { ExplorationLabs, aiLabs, scienceLabs } from "./exploration-labs";
import type { LabId } from "@/lib/lesson/exploration-labs";
import { MicroGameButton, MicroGamePanel } from "./micro-games";
import { useFilmControls } from "./film-controls";
import { activityNames } from "./course-handson";
import { inProgress, RibbonPlayer } from "./ribbon-lab";
import { LESSON_VIDEOS, alternateVideosForTopic, videoForLab, videosForTopics, videoForTopic, videoPoster, videoUrl, type LessonVideo } from "@/lib/lesson/videos";

export { MicroGameRoom } from "./micro-games";
import { AddSubStage, AngleStage, BalanceStage, CircleStage, CylinderStage, DecimalMulStage, FractionStage, GroupShareStage, LawStage, PerimeterAreaStage, type StageProps } from "./stages-math";
import { CircuitStage, MagnetStage, PendulumStage, ShadowStage } from "./stages-science";
import { BarChartStage, MakeTenStage, PolyAreaStage } from "./stages-v10";
import { DecimalDivStage, FractionMulStage } from "./stages-v12";
import { EarthStage, FrictionStage, LeverStage, PlantStage, SlopeStage, SoundStage } from "./stages-lab";
import { ChanceStage, ClockStage, NumberLineStage, ParallelStage, PercentStage, PigeonholeStage, RmbStage, RulerStage, ScaleStage, ShapesStage, WaterStage } from "./stages-more";
import { SticksStage, AbacusStage, ColumnAddStage, ColumnMulStage, LongDivStage, MixedOpsStage, BarModelStage, UnitsStage, CalendarStage, ViewsStage, PositionStage, TransformStage, TriangleStage, DecimalStage, TallyStage, LineChartStage, FactorsStage, CuboidStage, FractionAddStage, FractionDivStage, CombosStage, ChickenRabbitStage, TreePlantStage, OddOneStage, VennStage, IdCodeStage, SquareNumbersStage, OptimizeStage, PatternStage, LogicStage } from "./stages-plus";
import { safeLocalStorage } from "@/lib/safe-storage";

const STAGES: Record<DemoId, ComponentType<StageProps>> = {
  "add-sub": AddSubStage, "group-share": GroupShareStage, fraction: FractionStage, "perimeter-area": PerimeterAreaStage, angle: AngleStage, law: LawStage,
  "decimal-mul": DecimalMulStage, balance: BalanceStage, circle: CircleStage, cylinder: CylinderStage,
  shapes: ShapesStage, rmb: RmbStage, ruler: RulerStage, clock: ClockStage, parallel: ParallelStage, chance: ChanceStage, "number-line": NumberLineStage, percent: PercentStage, pigeonhole: PigeonholeStage, scale: ScaleStage,
  magnet: MagnetStage, shadow: ShadowStage, circuit: CircuitStage, pendulum: PendulumStage, water: WaterStage,
  "make-ten": MakeTenStage, "bar-chart": BarChartStage, "poly-area": PolyAreaStage,
  "decimal-div": DecimalDivStage, "fraction-mul": FractionMulStage,
  lever: LeverStage, slope: SlopeStage, sound: SoundStage, earth: EarthStage, friction: FrictionStage, plant: PlantStage,
  sticks: SticksStage, abacus: AbacusStage, "column-add": ColumnAddStage, "column-mul": ColumnMulStage, "long-div": LongDivStage, "mixed-ops": MixedOpsStage, "bar-model": BarModelStage, units: UnitsStage, calendar: CalendarStage, views: ViewsStage, position: PositionStage, transform: TransformStage, triangle: TriangleStage, decimal: DecimalStage, tally: TallyStage, "line-chart": LineChartStage, factors: FactorsStage, cuboid: CuboidStage, "fraction-add": FractionAddStage, "fraction-div": FractionDivStage, combos: CombosStage, "chicken-rabbit": ChickenRabbitStage, "tree-plant": TreePlantStage, "odd-one": OddOneStage, venn: VennStage, "id-code": IdCodeStage, "square-numbers": SquareNumbersStage, optimize: OptimizeStage, pattern: PatternStage, logic: LogicStage,
};

const MOTION_KEY = "kaiqiao-reduce-motion";
const NARRATE_KEY = "kaiqiao-narrate";
const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

function useNarrate(): [boolean, (v: boolean) => void] {
  const [value, setValue] = useState(() => { try { return canSpeak() && localStorage.getItem(NARRATE_KEY) === "1"; } catch { return false; } });
  const set = (v: boolean) => { setValue(v); try { localStorage.setItem(NARRATE_KEY, v ? "1" : "0"); } catch { /* 忽略 */ } };
  return [value, set];
}

function useReduceMotion(): [boolean, (v: boolean) => void] {
  const [value, setValue] = useState(() => {
    if (typeof window === "undefined") return false;
    try { const saved = localStorage.getItem(MOTION_KEY); if (saved !== null) return saved === "1"; } catch { /* 隐私模式下忽略 */ }
    return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  });
  const set = (v: boolean) => { setValue(v); try { localStorage.setItem(MOTION_KEY, v ? "1" : "0"); } catch { /* 忽略 */ } };
  return [value, set];
}

// 已有活动步骤只存在当前标签。只有确有该课的目录能给出继续入口，绝不自动播放。
function pendingTerm(grade: Grade) {
  const film = LESSON_VIDEOS.find(v => v.grade === grade && v.activity && inProgress(v.activity));
  if (!film) return;
  return (["上", "下"] as const).find(term => resolveUnits(PEP_MATH, grade, term).units
    .some(u => topicsByUnit(u.id).some(t => film.topics.includes(t.id))));
}

export function Classroom() {
  const storeGrade = useMath((s) => s.selectedGrade);
  const [grade, setGrade] = useState<Grade>(storeGrade);
  const [entry] = useState(() => {
    const req = peekLesson();
    const hit = req && catalogEntry(req.demo, req.grade, req.unitHint);
    return req && hit ? { ...hit, demo: req.demo, grade: req.grade } : null;
  });
  const epoch = useMath(s => s.archiveEpoch);
  const [landing] = useState(() => entry || peekLabs() ? null :
    directoryEntry(grade, epoch, typeof window === "undefined" ? "" : window.location.search));
  const [term, setTerm] = useState<Term>(() => entry?.term ?? landing?.term ??
    (peekLabs() || peekLesson() || import.meta.env.VITE_EXPERIMENT_PREVIEW === "1" ? undefined : pendingTerm(grade)) ?? "上");
  const [subject, setSubject] = useState<Subject>(() => {
    const req = peekLesson();
    return req ? DEMOS[req.demo].subject : peekLabs() || import.meta.env.VITE_EXPERIMENT_PREVIEW === "1" ? "science" : "math";
  });
  const [lab, setLab] = useState<LabId | null>(null);
  const opener = useRef<string | null>(entry ? '[data-unit="' + entry.unitId + '-' + entry.demo + '"]' : null);
  const [editionId, setEditionId] = useState(landing?.editionId ?? "pep-math");
  const [open, setOpen] = useState<{ demo: DemoId; unit: string; unitId?: string; grade?: Grade; preset?: Params } | null>(() => entry ?? peekLesson());
  useEffect(() => { clearLesson(); clearLabs(); }, []);
  useEffect(() => { setGrade(storeGrade); }, [storeGrade]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const editions = editionsFor(subject);
  const edition = EDITIONS.find((e) => e.id === editionId && e.subject === subject) ?? editions[0];
  const { units, fallbackNote } = resolveUnits(edition, grade, term);
  const filmCounts = useMemo(() => {
    if (subject !== "math" || !edition.ready) return;
    const count = (volume: Term) => {
      const { units } = resolveUnits(edition, grade, volume);
      return videosForTopics(units.flatMap(u => topicsByUnit(u.id).map(t => t.id))).length;
    };
    return { 上: count("上"), 下: count("下") };
  }, [edition, grade, subject]);
  const style = gradeStyle(grade);
  const go = useMath((s) => s.go);
  const navNonce = useMath((s) => s.navNonce);
  // 同一页内再点导航（例如在某节课里点左侧“课堂”）也要回到课堂目录：
  // go 会把 navNonce 加一，这里听到就收起正在上的课。
  const firstNav = useRef(true);
  useEffect(() => { if (firstNav.current) { firstNav.current = false; return; } setOpen(null); setLab(null); }, [navNonce]);
  const setStoreGrade = useMath((s) => s.setGrade);
  const setStoreGradeQuiet = useMath((s) => s.setGradeQuiet);

  const revision = useMath((s) => s.revision);
  const [log, setLog] = useState<ClassLog>({});
  useEffect(() => { setLog(loadClassLog(safeLocalStorage())); }, [open, revision]);

  useEffect(() => {
    if (opener.current && !lab && !open) {
      const el = document.querySelector<HTMLButtonElement>(opener.current);
      const container = el?.closest("details");
      if (container) container.open = true;
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "center", behavior: "instant" });
      opener.current = null;
    }
  }, [lab, open]);

  if (open) return <LessonView demo={open.demo} grade={open.grade ?? grade} unitTitle={open.unit} unitId={open.unitId} preset={open.preset} onBack={() => { setOpen(null); window.scrollTo({ top: 0, behavior: "instant" }); }} />;

  if (lab) {
    const guide = videoForLab(lab);
    return <ExplorationLabs guide={guide && <Watch key={guide.id} video={guide} />} kind={aiLabs.some(x => x.id === lab) ? "ai" : "science"} active={lab} onSelect={setLab} grade={grade} />;
  }
  const chooseSubject = (s: Subject) => {
    setSubject(s);
    setEditionId(editionsFor(s)[0].id);
  };
  return <div className="page-enter classroom">
    <div className="directory-head">
      <h1 className="lesson-directory-title">{subject === "science" ? LABS_TITLE : "互动课堂"}</h1>
      <button type="button" aria-label="家长 · 学情、打印和设置" onClick={() => go("report")}>家长</button>
    </div>
    <section className="class-picker" aria-label="选择课程">
      <div role="group" aria-label="学科" className="class-seg">{(["math", "science"] as const).map(s =>
        <button key={s} type="button" aria-pressed={subject === s} onClick={() => chooseSubject(s)}>{s === "science" ? LABS_TITLE : SUBJECT_LABEL[s]}</button>)}</div>
      <div className="class-row grade-row" role="group" aria-label="年级">
        {([1, 2, 3, 4, 5, 6] as Grade[]).map(g =>
          <button key={g} type="button" aria-pressed={grade === g} onClick={() => { track("grade_select", g); setGrade(g); setStoreGradeQuiet(g); }}>{GRADE_LABEL[g]}</button>)}
      </div>
      <div role="group" aria-label="学期" className="class-seg term-row">
        {(["上", "下"] as Term[]).map(t => <button key={t} type="button" aria-pressed={term === t} onClick={() => setTerm(t)}>
          {t + "册"}{filmCounts?.[t] ? <small> · {filmCounts[t]} 条讲解</small> : null}
        </button>)}
      </div>
      <details className="book-options" open={filtersOpen} onToggle={e => setFiltersOpen(e.currentTarget.open)}>
        <summary><span>{GRADE_LABEL[grade]}{term}册 · {edition.name}</span><b>{filtersOpen ? "收起" : subject === "math" ? "换教材" : "说明"}</b></summary>
        {subject === "math" && <>
          <label className="class-edition">教材<select value={edition.id} onChange={e => setEditionId(e.target.value)}>{editions.map(e => <option key={e.id} value={e.id}>{e.name}{e.ready ? "" : "（暂未录入）"}</option>)}</select></label>
          <p className="class-note">{style.label}：{style.tone}</p>
        </>}
        <p className="class-source">{edition.note}</p>
      </details>
    </section>
    {subject === "science" ? <FieldHub grade={grade} term={term} note={edition.note}
      pick={id => { if (id) opener.current = '[data-lab="' + id + '"]'; setLab(id); }}
      start={d => { opener.current = '[data-course="' + d.demo + '"]'; setOpen(d); window.scrollTo({ top: 0, behavior: "instant" }); }}
    /> : <>
    {fallbackNote ? <p className="class-fallback" role="note">{fallbackNote}</p> : null}
    {!edition.ready ? <div className="class-empty"><BookOpen size={22} /><p>{edition.name}目录还没有录入。为避免把不同版本的内容混在一起，这里暂不显示课程。</p></div>
      : units.length === 0 ? <div className="class-empty"><BookOpen size={22} /><p>{GRADE_LABEL[grade]}{term}册暂未录入单元，请换册或选其他教材。</p></div>
      : <MathDirectory key={grade + term + edition.id + ":" + navNonce + ":" + epoch} units={units}
          grade={grade} term={term} editionId={edition.id} epoch={epoch}
          initialUnit={landing?.grade === grade && landing.term === term && landing.editionId === edition.id ? landing.unitId : ""}
          practiceGrade={() => { setStoreGrade(grade); go("map"); }}
          start={(u, demo) => {
            opener.current = '[data-unit="' + u.id + '-' + demo + '"]';
            setOpen({ demo, unit: u.title, unitId: u.id, preset: u.preset });
            window.scrollTo({ top: 0, behavior: "instant" });
          }} />}
    {grade === 3 && subject === "math" ? <section className="class-lab-entry"><Lightbulb size={20} /><div><strong>三年级理解实验室</strong><small>18 个知识单元，配分步讲解、动手小实验和单元小测</small></div><button type="button" onClick={() => { setStoreGrade(3); go("learn"); }}>进入理解实验室</button></section> : null}
    </>}
    <ClassLogCard log={log} onClear={() => { useMath.getState().clearClassRecords(); }} />
    <ImportPanel grade={grade} onOpen={(demo) => { const g = DEMOS[demo].grades.includes(grade) ? grade : DEMOS[demo].grades[0]; setOpen({ demo, unit: "导入资料", grade: g }); window.scrollTo({ top: 0, behavior: "instant" }); }} />
  </div>;
}

function FieldHub({grade, term, note, pick, start}: {
  grade: Grade; term: Term; note: string;
  pick: (id: LabId | null) => void; start: (d: ReturnType<typeof courses>[number]) => void;
}) {
  const rows = courses(grade, term);
  const inBook = rows.filter(row => row.here).length;
  const groups = [["ai", "AI 小实验", aiLabs.length], ["extra", "科学拓展", scienceLabs.length], ["course", "科学课", rows.length]] as const;
  return <div className="field-hub">
    <TermTrail key={grade+term} grade={grade} term={term} related={pick}
      connected={aiLabs.find(x=>x.id===challenge(grade,term).link)!.title}/>
    <div className="field-banner field-links">
      <nav aria-label="实验分组">{groups.map(([id, name, count]) => <button key={id} type="button" onClick={() => {
        const el = document.getElementById("field-" + id);
        el?.focus({ preventScroll: true }); el?.scrollIntoView({ block: "start", behavior: "instant" });
      }}>{name} <b>{count}</b></button>)}</nav>
    </div>
    <div id="field-ai" tabIndex={-1} role="region" aria-label="人工智能实验"><ExplorationLabs active={null} onSelect={pick} kind="ai" grade={grade}/></div>
    <div id="field-extra" tabIndex={-1} role="region" aria-label="拓展实验"><ExplorationLabs active={null} onSelect={pick} kind="science" grade={grade}/></div>
    <div id="field-course" tabIndex={-1} role="region" aria-label="教材科学课">
      <header className="explore-head"><h2>科学课</h2>
        <span>{GRADE_LABEL[grade]}{term}册{inBook?"收录 "+inBook+" 项，排在前面。":"先试上方分龄探究，以下均为跨册演示。"}</span>
        <span>{note}</span></header>
      <ol className="class-units">{rows.map((d, i) =>
        <li className="class-unit has-demo" key={d.demo}>
          <span className="class-unit-no">{i + 1}</span>
          <div><strong>{d.unit}</strong><small>{d.here ? "本册" : GRADE_LABEL[d.grade] + d.term + "册"} · {DEMOS[d.demo].title}</small></div>
          <div className="class-unit-actions"><button type="button" className="class-open" data-course={d.demo} onClick={() => start(d)}><Presentation size={16}/>上课</button></div>
        </li>)}</ol>
    </div>
  </div>;
}

function ClassLogCard({ log, onClear }: { log: ClassLog; onClear: () => void }) {
  const entries = (Object.entries(log) as [DemoId, NonNullable<ClassLog[DemoId]>][]).sort((a, b) => b[1].lastAt - a[1].lastAt);
  return <section className="class-log" aria-label="课堂练习记录">
    <header><BarChart3 size={18} /><strong>课堂练习记录</strong><small>只记录各课做了几题、对了几题，保存在本浏览器</small></header>
    {entries.length === 0 ? <p className="class-log-empty">还没有课堂练习记录。上完课做几道随堂练习，这里会显示掌握情况。</p>
      : <><ul>{entries.map(([id, e]) => { const m = masteryOf(e); return <li key={id}><span>{DEMOS[id].title}</span><div className="class-log-bar" aria-hidden="true"><i style={{ width: `${Math.round((m.rate ?? 0) * 100)}%` }} /></div><small>{e.correct}/{e.attempts} · {m.label}</small></li>; })}</ul>
        <ConfirmAction title="清除所有课堂练习记录？" description="原来的练习和学情不受影响。" confirmLabel="清除记录" onConfirm={onClear}><button type="button" className="class-log-clear">清除课堂记录</button></ConfirmAction></>}
  </section>;
}

type LessonProps = { demo: DemoId; grade: Grade; unitTitle: string; unitId?: string; onBack: () => void; preset?: Params };

/** 练一练入口：有题才可点；没题的知识点只显示置灰的“暂无题目”，
 *  不给可点但一按就进空面板的按钮。 */
function PracticeButton({ topic, onPractice }: { topic: TaxonomyTopic; onPractice: (t: TaxonomyTopic) => void }) {
  if (!hasTopicQuestions(topic.id)) return <button type="button" className="topic-practice-btn" disabled>暂无题目</button>;
  return <button type="button" className="topic-practice-btn" onClick={() => onPractice(topic)}>练一练 · 4 题</button>;
}

/** 讲解视频入口：有视频的知识点才渲染；没视频的不显示。
 *  视频是竖屏 9:16（杨哥 2026-12-07 定直接挂站），播放器按竖屏处理。 */
function WatchVideoButton({ topic, onWatch }: { topic: TaxonomyTopic; onWatch: (t: TaxonomyTopic) => void }) {
  const video = videoForTopic(topic.id);
  if (!video) return null;
  return <button type="button" className="topic-practice-btn micro-game-entry" onClick={() => onWatch(topic)}><Play size={14} aria-hidden="true" />看讲解 · {video.title}</button>;
}

function FilmBody({ video, film, active, inline = false, follow, resume }: {
  video: LessonVideo; film: ReturnType<typeof useFilmControls>; active: boolean; inline?: boolean; follow?: ReactNode; resume?: boolean;
}) {
  const content = <>
    <video aria-label={video.title} {...film.playback}
      {...(inline ? { className: "lesson-video-player", poster: videoPoster(video), src: videoUrl(video) } : {})} />
    {film.controls}
  </>;
  return video.activity ? <RibbonPlayer key={video.id} activity={video.activity} film={film} active={active} resume={resume} follow={follow}>{content}</RibbonPlayer> : content;
}

function InlineFilm({ video, follow }: { video: LessonVideo; follow: ReactNode }) {
  const film = useFilmControls(video);
  return <><FilmBody video={video} film={film} active inline follow={follow} />{!video.activity && follow}</>;
}

function LessonVideoPanel({ topic, onClose, onPractice }: {
  topic: TaxonomyTopic; onClose: () => void; onPractice: (t: TaxonomyTopic) => void;
}) {
  const options = [...videosForTopics([topic.id]), ...alternateVideosForTopic(topic.id)];
  const [choice, setChoice] = useState("");
  const video = options.find(v => v.id === choice) ?? options[0];
  const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  if (!video) return null;
  return <section className="lesson-video" aria-label={`讲解视频：${video.title}`}>
    <div className="micro-game-head"><strong>看讲解 · {video.title}</strong><button type="button" className="micro-game-close" aria-label="关闭视频" onClick={onClose}><X size={20} /></button></div>
    <p className="micro-game-note">{topic.name} · {video.grade} 年级 · 约 {Math.round(video.durationSeconds)} 秒 · 竖屏</p>
    {options.length > 1 && <details className="more-films">
      <summary>换个讲法</summary>
      {options.filter(v => v.id !== video.id).map(v => <button key={v.id} type="button" onClick={e => {
        setChoice(v.id);
        const section = e.currentTarget.closest("details");
        if (section) { section.open = false; section.querySelector("summary")?.focus(); }
      }}>{v.title} · {v.durationSeconds} 秒</button>)}
    </details>}
    {offline ? <p className="lesson-video-offline" role="status">现在没有网络，联网后观看。</p>
      : <InlineFilm key={video.id} video={video}
          follow={<FilmPractice topics={[topic]} start={t => { onClose(); onPractice(t); }} />} />}
  </section>;
}

/** 只认所选册的单元映射。没有挂到该册的题、实验和宣传片均不补位。 */
function MathDirectory({ units, grade, term, editionId, epoch, initialUnit, practiceGrade, start }: {
  units: CourseUnit[]; grade: Grade; term: Term; editionId: string; epoch: number; initialUnit: string;
  practiceGrade: () => void; start: (unit: CourseUnit, demo: DemoId) => void;
}) {
  const rows = useMemo(() => units.map(unit => {
    const topics = topicsByUnit(unit.id);
    // 两个知识点共用主片时合在一组，讲解只出现一次，练习仍按知识点独立。
    const groups = new Map<string, { film?: LessonVideo; topics: TaxonomyTopic[] }>();
    for (const topic of topics) {
      const film = videoForTopic(topic.id);
      const key = film?.id ?? topic.id;
      const group = groups.get(key);
      if (group) group.topics.push(topic);
      else groups.set(key, { film, topics: [topic] });
    }
    return { unit, topics, groups: [...groups.values()], films: videosForTopics(topics.map(t => t.id)) };
  }), [units]);
  const films = new Set(rows.flatMap(row => row.films.map(f => f.id)));
  const [videosOnly, setVideosOnly] = useState(false);
  const [expanded, setExpanded] = useState(initialUnit);
  const anchor = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (initialUnit && anchor.current) {
      anchor.current.querySelector<HTMLButtonElement>(".unit-summary")?.focus({ preventScroll: true });
      anchor.current.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [initialUnit]);
  const [practice, setPractice] = useState<{ id: string; collapsed: boolean } | null>(null);
  const unitId = practice && rows.find(r => r.topics.some(t => t.id === practice.id))?.unit.id;
  const origin = useMemo(() => unitId ? { grade, term, editionId, epoch, unitId } : undefined,
    [grade, term, editionId, epoch, unitId]);
  const recent = !practice && !videosOnly ? readSeat(grade, epoch) : null;
  const resume = recent && recent.editionId === editionId && recent.term === term &&
    (!initialUnit || recent.unitId === initialUnit) ? recent : null;
  const resumeTopic = resume && rows.find(r => r.unit.id === resume.unitId)?.topics.find(t => t.id === resume.topicId);
  const [resumeFilm, setResumeFilm] = useState("");
  const pending = !practice && !videosOnly && !resume && !resumeFilm
    ? rows.find(r => (!initialUnit || initialUnit === r.unit.id) && r.films.some(f => f.activity && inProgress(f.activity))) : null;
  const pendingFilm = pending?.films.find(f => f.activity && inProgress(f.activity));
  const practiceBox = useRef<HTMLDivElement>(null);
  const lastPractice = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (practice && !practice.collapsed)
      lastPractice.current = practiceBox.current?.closest("[data-directory-topic]")?.querySelector(".directory-practice") ?? null;
    const target = practice && !practice.collapsed ? practiceBox.current : lastPractice.current;
    if (target?.isConnected) {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "center", behavior: "instant" });
    }
    if (!practice) lastPractice.current = null;
  }, [practice]);

  const practicing = (id: string) => practice?.id === id && !practice.collapsed;
  return <>
    {resume && resumeTopic && <button type="button" className="course-resume" onClick={() => {
      setExpanded(resume.unitId); setPractice({ id: resume.topicId, collapsed: false });
    }}><span><strong>{resumeTopic.name}</strong><small>{GRADE_LABEL[grade]}{term}册 · 第 {resume.step.index + 1} 题</small></span>
      <b>接着学</b>
    </button>}
    {pending && pendingFilm && <button type="button" className="course-resume" onClick={() => {
      setExpanded(pending.unit.id); setResumeFilm(pendingFilm.id);
    }}><span><strong>{pendingFilm.title}</strong><small>{GRADE_LABEL[grade]}{term}册 · 继续动手</small></span>
      <b>接着学</b>
    </button>}
    <div className="directory-tools">
      <h2>{videosOnly ? "有讲解的知识点" : "选单元"}</h2>
      {films.size > 0 && <button type="button" aria-pressed={videosOnly}
        onClick={() => { setVideosOnly(!videosOnly); setPractice(null); }}>
        {videosOnly ? "返回全部单元" : "只看视频讲解 · " + films.size + " 条"}
      </button>}
    </div>
    <ol className="class-units math-units">
      {rows.map(({ unit, topics, groups, films }) => {
        if (videosOnly && !films.length) return null;
        const demos = unit.demos ?? [];
        const show = videosOnly || expanded === unit.id;
        const label = <strong>{unit.title}</strong>;
        const actions = demos.map(d => <button key={d} type="button" className="class-open" data-unit={unit.id + "-" + d}
          onClick={() => start(unit, d)}><Presentation size={16} aria-hidden="true" />{demos.length > 1 ? DEMOS[d].title.split("：")[0] : "上课"}</button>);
        return <li key={unit.id} className="class-unit" data-directory-unit={unit.id} ref={initialUnit === unit.id ? anchor : undefined}>
          <div className="unit-heading">
            {!videosOnly && topics.length > 0
              ? <button type="button" className="unit-summary" aria-expanded={show} aria-controls={"topics-" + unit.id}
                  onClick={event => {
                    const row = event.currentTarget.closest("li");
                    setPractice(null); setExpanded(show ? "" : unit.id);
                    if (!show) requestAnimationFrame(() => row?.scrollIntoView({ block: "start", behavior: "instant" }));
                  }}>
                  {label}
                  <small>{topics.length} 个知识点{films.length > 0 && <span> · {films.length} 条讲解</span>}<ChevronDown size={16} aria-hidden="true" /></small>
                </button>
              : label}
            {!videosOnly && (demos.length > 1
              ? <details className="unit-demos"><summary>{demos.length} 节互动课</summary><div className="class-unit-actions">{actions}</div></details>
              : actions.length ? actions : !topics.length ? <button type="button" className="class-practice" onClick={practiceGrade}>去题库</button> : null)}
          </div>
          {topics.length > 0 && <div className="unit-topics" id={"topics-" + unit.id} hidden={!show}>
            {show && groups.map(({ film, topics: group }) => {
              if (videosOnly && !film) return null;
              const extras = film ? alternateVideosForTopic(group[0].id) : [];
              return <div className="directory-group" key={group[0].id}>
                {film && <Watch video={film} topics={group} resume={resumeFilm === film.id}
                  endResume={() => setResumeFilm("")} start={t => setPractice({ id: t.id, collapsed: false })} />}
                {group.map(t => <div key={t.id} data-directory-topic={t.id}>
                  <div className="topic-row"><span>{practicing(t.id) ? GRADE_LABEL[grade] + term + "册 · 练习" : t.name}</span>
                    {hasTopicQuestions(t.id) && <button type="button" className="directory-practice"
                      aria-expanded={practicing(t.id)} aria-label={(practicing(t.id) ? "收起练习：" : "练一题：") + t.name}
                      onClick={() => setPractice({ id: t.id, collapsed: practicing(t.id) })}>
                      {practicing(t.id) ? "收起" : "练一题"}
                    </button>}
                  </div>
                  {/* 收起仅隐藏，不重挂题组，保留题号、反馈和未提交输入。 */}
                  {practice?.id === t.id && <div className="directory-quiz" hidden={practice.collapsed} ref={practiceBox} tabIndex={-1}>
                    <TopicPractice origin={origin} topicId={t.id} topicName={t.name} onClose={() => setPractice(null)}
                      onRecord={ok => useMath.getState().recordPracticeAnswer(ok)} />
                  </div>}
                </div>)}
                {extras.length > 0 && <details className="more-films">
                  <summary>换个讲法</summary>
                  {extras.map(extra => <Watch key={extra.id} video={extra} secondary topics={group} start={t => setPractice({ id: t.id, collapsed: false })} />)}
                </details>}
              </div>;
            })}
          </div>}
        </li>;
      })}
    </ol>
  </>;
}

/** 主片共用时由孩子点明要练哪一个点，不能默认把第一个点当成所选点。 */
function FilmPractice({ topics, start }: { topics: TaxonomyTopic[]; start: (t: TaxonomyTopic) => void }) {
  const choices = topics.filter(t => hasTopicQuestions(t.id));
  if (!choices.length) return null;
  if (choices.length === 1) return <button type="button" className="film-practice" onClick={() => start(choices[0])}>练一题</button>;
  return <details className="film-choices" onToggle={e => {
    if (e.currentTarget.open) e.currentTarget.scrollIntoView({ block: "nearest", behavior: "instant" });
  }}><summary>练一题</summary>
    {choices.map(t => <button key={t.id} type="button" onClick={() => start(t)}>{t.name}</button>)}
  </details>;
}

function Watch({ video, secondary = false, topics, start, resume, endResume }: {
  resume?: boolean; endResume?: () => void;
  video: LessonVideo; secondary?: boolean; topics?: TaxonomyTopic[]; start?: (t: TaxonomyTopic) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const film = useFilmControls(video);
  const [opened, setOpened] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const transferring = useRef(false);
  useEffect(() => {
    if (!resume || !dialog.current || dialog.current.open) return;
    dialog.current.showModal();
    setOpened(true);
    film.prepare();
  }, [resume]);
  const follow = opened && topics && start && <FilmPractice topics={topics} start={topic => {
    transferring.current = true;
    film.pause();
    dialog.current?.close();
    start(topic);
  }} />;
  function watch() {
    if (!dialog.current || dialog.current.open) return;
    dialog.current.showModal();
    setOpened(true);
    film.open();
  }
  return <>
    <button type="button" ref={launcher} className={secondary ? "film-extra" : "watch-now"} data-lesson-film={video.id} onClick={watch} aria-haspopup="dialog">
      <Play aria-hidden="true" /><span><strong>{!secondary && "看讲解 · "}{video.title}</strong><small>约 {video.durationSeconds} 秒{video.id === "V6" ? " · 看完试一题" : video.activity ? " · " + activityNames[video.activity] : ""}</small></span>
    </button>
    <dialog className="lesson-spotlight" aria-label={video.title} ref={dialog} onClose={() => {
      if (dialog.current?.open) return;
      film.close();
      setOpened(false);
      if (resume) {
        endResume?.();
        if (!transferring.current) launcher.current?.focus();
      }
      transferring.current = false;
    }}>
      <header><strong>{video.title}</strong><button type="button" aria-label="关闭视频" onClick={() => dialog.current?.close()}><X aria-hidden="true" /></button></header>
      <FilmBody video={video} film={film} active={opened} follow={follow} resume={resume} />
      {opened && video.id === "V6" && <FractionCheck />}
      {!video.activity && follow}
    </dialog>
  </>;
}

function FractionCheck() {
  const [choice, setChoice] = useState("");
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (choice) feedback.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [choice]);
  return <section className="fraction-check" aria-label="换一种图形试一试">
    <strong>换个图形试一试</strong>
    <p>两个同样大的圆，一个平均分成 3 份，另一个平均分成 6 份。各取一份，哪个大？</p>
    <div>{["1/3", "1/6", "一样大"].map(x => <button key={x} type="button" aria-pressed={choice === x} onClick={() => setChoice(x)}>{x}</button>)}</div>
    <div className="transfer-feedback" ref={feedback}>
      <p role="status" aria-live="polite" aria-atomic="true">{choice && <>{choice === "1/3" ? "答对了！" : "看看两块绿色的部分。" }同样大的圆，平均分的份数越多，每份越小。所以 1/3 大于 1/6。</>}</p>
      {choice && <svg viewBox="0 0 208 118" role="img" aria-label="左圆的三分之一大于右圆的六分之一">
        {[3, 6].map((n, i) => <g key={n} transform={"translate(" + (i * 108) + ",0)"}>
          <circle cx="50" cy="50" r="40" fill="#e5f2e2" stroke="#254f40" />
          <path d={"M50 50 L50 10 A40 40 0 0 1 84.641 " + (i ? "30" : "70") + "Z"} fill="#2e825d" />
          {Array.from({ length: n }, (_, k) => <line key={k} x1="50" y1="50" x2="50" y2="10" stroke="#254f40" transform={"rotate(" + k * 360 / n + " 50 50)"} />)}
          <text x="50" y="110" textAnchor="middle" fill="#173c2d">1/{n}</text>
        </g>)}
      </svg>}
    </div>
  </section>;
}


/** 诊断题交互自测：展开答案后自己判断对错（不做文本自动比对）；答错沿先修边回溯，列出要先补的知识点。 */
function DiagnosticSelfCheck({ topic, onPractice, onPlay, onWatch }: { topic: TaxonomyTopic; onPractice: (t: TaxonomyTopic) => void; onPlay: (t: TaxonomyTopic) => void; onWatch: (t: TaxonomyTopic) => void }) {
  const [showAnswer, setShowAnswer] = useState(false);
  const [result, setResult] = useState<"ok" | "no" | null>(null);
  const submitted = useRef(false);
  const chain = useMemo(() => (result === "no" ? traceBack(topic.id) : []), [result, topic.id]);
  const answer = (ok: boolean) => {
    if (submitted.current) return;
    submitted.current = true;
    useMath.getState().recordPracticeAnswer(ok);
    setResult(ok ? "ok" : "no");
  };
  return <>
    <AidedPrompt prefix="诊断题：" id={topic.id} stem={diagnosticPrompt(topic)} />
    <details open={showAnswer} onToggle={(e) => setShowAnswer(e.currentTarget.open)}><summary>看答案</summary><p>{topic.diagnostic_question.answer}</p></details>
    {showAnswer ? <div className="diag-check" role="group" aria-label="你答对了吗">
      <span>你答对了吗？</span>
      <button type="button" className="topic-practice-btn" disabled={result !== null} onClick={() => answer(true)}>答对了</button>
      <button type="button" className="topic-practice-btn" disabled={result !== null} onClick={() => answer(false)}>没答对</button>
    </div> : null}
    <PracticeButton topic={topic} onPractice={onPractice} />
    <MicroGameButton topic={topic} onPlay={onPlay} />
    <WatchVideoButton topic={topic} onWatch={onWatch} />
    {result === "ok" ? <p className="diag-check-ok" role="status">答对了，真棒！继续练一练巩固一下吧。</p> : null}
    {result === "no" ? <div className="diag-traceback" role="status">
      <strong>先补前面的知识点</strong>
      {chain.length === 0 ? <>
        <p>这个知识点没有前置知识点，直接练一练巩固。</p>
        <PracticeButton topic={topic} onPractice={onPractice} />
      </> : <ol>{chain.map((t, i) => <li key={t.id}>
        <strong>{t.name}</strong>{i === chain.length - 1 ? <span className="diag-traceback-first">最先补</span> : null}
        <AidedPrompt prefix="诊断题：" id={t.id} stem={diagnosticPrompt(t)} />
        <details><summary>看答案</summary><p>{t.diagnostic_question.answer}</p></details>
        <PracticeButton topic={t} onPractice={onPractice} />
        <WatchVideoButton topic={t} onWatch={onWatch} />
        {i === chain.length - 1 ? <MicroGameButton topic={t} onPlay={onPlay} /> : null}
      </li>)}</ol>}
    </div> : null}
  </>;
}

/** 母题精讲：取本单元代表题（拓扑排序后第一个有诊断题的知识点），
 *  展示这道自有诊断题的答案；无题时不渲染。 */
function ModelProblem({ topics }: { topics: TaxonomyTopic[] }) {
  const topic = useMemo(() => modelTopic(topics), [topics]);
  // 初始 -1：步骤未揭示，先点“看解答”再逐条出现；单步答案也一样，
  // 否则多数单元（答案只有一句话）会静态显示“第 1 步”，看起来像坏了。
  const [step, setStep] = useState(-1);
  const steps = useMemo(() => (topic ? modelSteps(topic) : []), [topic]);
  useEffect(() => { setStep(-1); }, [topic?.id]);
  if (!topic) return null;
  const last = step >= steps.length - 1;
  const answerOnly = steps.length === 1 && steps[0] === topic.diagnostic_question.answer.trim().replace(/[；。]+$/, "");
  return <section className="diag-traceback" aria-label="母题精讲">
    <h3>母题精讲 · {topic.name}</h3>
    <AidedPrompt prefix="题目：" id={topic.id} stem={diagnosticPrompt(topic)} />
    {answerOnly ? (step >= 0 && <p>答案：{steps[0]}</p>) : <ol>{steps.slice(0, step + 1).map((s, i) => <li key={i}>第 {i + 1} 步：{s}</li>)}</ol>}
    {last && steps.length > 1 ? <p>答案：{topic.diagnostic_question.answer}</p> : null}
    <div className="quiz-actions">
      {last ? null : <button type="button" onClick={() => setStep((s) => s + 1)}>{step < 0 ? (answerOnly ? "看答案" : "看解答") : "下一步"}</button>}
      {step >= 0 ? <button type="button" onClick={() => setStep(-1)}>重新看</button> : null}
    </div>
  </section>;
}

/** 单元讲义：本单元知识点按先修边拓扑排序，每点一节；
 *  串联文字只写先修边事实（“先学 XX，再学 YY”），顺序本身就是“串”。 */
export function UnitHandout({ topics, onPractice, onPlay, onWatch }: { topics: TaxonomyTopic[]; onPractice: (t: TaxonomyTopic) => void; onPlay: (t: TaxonomyTopic) => void; onWatch: (t: TaxonomyTopic) => void }) {
  const sorted = useMemo(() => topoSortTopics(topics), [topics]);
  return <div className="lesson-handout" aria-label="单元讲义">
    <ModelProblem topics={sorted} />
    <ol>{sorted.map((t, i) => {
      const prev = i > 0 ? sorted[i - 1] : undefined;
      const linked = prev && t.prerequisites.some((p) => p.id === prev.id);
      return <li key={t.id}>
        {linked && prev ? <p className="lesson-handout-link">{`先学《${prev.name}》，再学《${t.name}》。`}</p> : null}
        <strong>{t.name}</strong>
        {t.description ? <p>{t.description}</p> : null}
        {t.mastery_criteria.length > 0 && <ul>{t.mastery_criteria.map((c) => <li key={c}>{c}</li>)}</ul>}
        <AidedPrompt prefix="诊断题：" id={t.id} stem={diagnosticPrompt(t)} />
        <details><summary>看答案</summary><p>{t.diagnostic_question.answer}</p></details>
        <PracticeButton topic={t} onPractice={onPractice} />
        <MicroGameButton topic={t} onPlay={onPlay} />
        <WatchVideoButton topic={t} onWatch={onWatch} />
      </li>;
    })}</ol>
  </div>;
}

export function LessonView(props: LessonProps) {
  // 切课/年级有独立的课堂状态及请求域，旧课堂的 cleanup 会取消其请求。
  return <LessonSession key={`${props.demo}:${props.grade}`} {...props} />;
}

function LessonSession({ demo, grade, unitTitle, unitId, onBack, preset }: LessonProps) {
  const trackedStart = useRef(false);
  useEffect(() => { if (!trackedStart.current) { trackedStart.current = true; track("lesson_start", grade); } }, [grade]);
  const def = DEMOS[demo];
  const [aiRequests] = useState(createAiRequests);
  useEffect(() => () => aiRequests.cancel(), [aiRequests]);
  const [params, setParams] = useState<Params>(() => normalizeParams(demo, { ...defaultParams(demo), ...(preset ?? {}) }));
  const [tutor, setTutor] = useState(initialTutor);
  const [interactive, setInteractive] = useState(false);
  const [reduceMotion, setReduceMotion] = useReduceMotion();
  const [message, setMessage] = useState<string>(gradeStyle(grade).band === "low" ? "我们一起来看看吧！" : "先看老师讲一遍，再自己动手试试。");
  const [quizNonce, setQuizNonce] = useState(0);
  const [showQuiz, setShowQuiz] = useState(false);
  const [lastWrong, setLastWrong] = useState<QuizRecord | undefined>();
  const [practiceTopic, setPracticeTopic] = useState<(TaxonomyTopic & { landSizeOnly?: true }) | null>(null);
  const [gameTopic, setGameTopic] = useState<TaxonomyTopic | null>(null);
  const [videoTopic, setVideoTopic] = useState<TaxonomyTopic | null>(null);
  const [handout, setHandout] = useState(false);
  const steps = useMemo(() => lessonScript(demo, params, grade, tutor.variant), [demo, params, grade, tutor.variant]);
  const unitTopics = useMemo(() => (unitId ? topicsByUnit(unitId) : []), [unitId]);
  const checkpoint = !unitTopics.length && def.subject === "math" ? checkpointFor(unitId) : undefined;
  const [player, rawDispatch] = useReducer((s: ReturnType<typeof initialPlayer>, a: PlayerAction) => reducePlayer(steps, s, a), undefined, initialPlayer);
  const quizRef = useRef<HTMLDivElement>(null);
  const quiet = !(handout || showQuiz || practiceTopic || gameTopic || videoTopic);
  const offer = quiet ? upperOffer(unitId, grade, demo, params, unitTopics) : undefined;
  const extra = offer && <UpperRelatedPractice offer={offer} onPause={() => rawDispatch({ type: "pause" })}
    onPractice={t => { rawDispatch({ type: "pause" }); setPracticeTopic(t); }} />;
  // 练一练面板挂在知识点列表之后：点开后直接滚到面板跟前，否则看起来像点了没反应。
  const practiceRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (practiceTopic) practiceRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" }); }, [practiceTopic, reduceMotion]);
  // 微闯关面板同样挂在知识点列表之后，点开也滚到跟前。
  const gameRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (gameTopic) gameRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" }); }, [gameTopic, reduceMotion]);
  // 讲解视频面板同样挂在知识点列表之后，点开也滚到跟前。
  const videoRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (videoTopic) videoRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" }); }, [videoTopic, reduceMotion]);
  const stepsRef = useRef(steps);
  stepsRef.current = steps;
  const live = useRef(player);
  const epoch = useRef(0);
  const barRef = useRef<HTMLElement>(null);
  const paint = (p: PlayerState) => {
    const el = barRef.current;
    if (!el) return;
    el.style.width = `${((p.index + p.progress) / Math.max(1, stepsRef.current.length)) * 100}%`;
  };
  const publish = (next: PlayerState) => {
    live.current = next;
    paint(next);
    rawDispatch({ type: "commit", index: next.index, progress: next.progress, playing: next.playing, ended: next.ended, speed: next.speed });
  };
  // 播放时进度条直接改 DOM。只有换步、暂停或结束才提交 React，避免每帧重绘整节课。
  const dispatch = (a: PlayerAction) => {
    epoch.current += 1;
    if (a.type === "play" || a.type === "toggle" || a.type === "restart") setInteractive(false);
    publish(reducePlayer(stepsRef.current, live.current, a));
  };
  const dispatchRef = useRef(dispatch);
  dispatchRef.current = dispatch;
  const [aiCfg, setAiCfg] = useAiConfig();

  // 步骤数变化（换讲法、改参数）时，保证当前步骤仍然有效
  useEffect(() => { if (player.index > steps.length - 1) dispatchRef.current({ type: "seek", index: steps.length - 1 }); }, [steps.length, player.index]);
  useEffect(() => { if (!player.playing) live.current = player; }, [player]);

  // 播放循环：只在播放时运行。切到后台会暂停，回来不会把离开的时间一次扣完。
  useEffect(() => {
    if (!player.playing) return;
    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      if (!live.current.playing || document.visibilityState === "hidden") return;
      const seen = epoch.current;
      const dt = Math.min(250, t - last);
      last = t;
      const prev = live.current;
      const next = reducePlayer(stepsRef.current, prev, { type: "tick", dtMs: dt });
      if (seen !== epoch.current) {
        if (live.current.playing) raf = requestAnimationFrame(loop);
        return;
      }
      live.current = next;
      paint(next);
      if (next.index !== prev.index || next.playing !== prev.playing || next.ended !== prev.ended) {
        rawDispatch({ type: "commit", index: next.index, progress: next.progress, playing: next.playing, ended: next.ended, speed: next.speed });
      }
      if (next.playing) raf = requestAnimationFrame(loop);
    };
    const onHide = () => {
      if (document.visibilityState !== "hidden" || !live.current.playing) return;
      epoch.current += 1;
      cancelAnimationFrame(raf);
      publish(reducePlayer(stepsRef.current, live.current, { type: "pause" }));
    };
    document.addEventListener("visibilitychange", onHide);
    if (document.visibilityState !== "hidden") raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", onHide); };
  }, [player.playing]);

  const setParam = (key: string, value: number) => { aiRequests.cancel(); setParams((p) => normalizeParams(demo, { ...p, [key]: value })); };
  // 语音朗读：换到新的一步时读出老师的话；暂停时停止朗读；离开课堂时停止
  const [narrate, setNarrate] = useNarrate();
  const said = useRef<{ index: number; playing: boolean; first: boolean }>({ index: -1, playing: false, first: true });
  useEffect(() => {
    const prev = said.current;
    said.current = { index: player.index, playing: player.playing, first: false };
    if (!narrate) { hushSpeak(); return; }
    if (prev.first) return;
    if (prev.index === player.index && prev.playing && !player.playing) { hushSpeak(); return; }
    if (prev.index === player.index && prev.playing === player.playing && prev.index !== -1) return;
    const say = steps[player.index]?.say;
    if (say) speakPrompt(say);
  }, [player.index, player.playing, narrate, steps]);
  useEffect(() => () => hushSpeak(), []);

  const scene = sceneAt(steps, player.index);
  const Stage = STAGES[demo];

  const ask = (intent: TutorIntent) => {
    aiRequests.cancel();
    const reply = tutorRespond(intent, demo, grade, tutor, lastWrong);
    setTutor(reply.state);
    setMessage(reply.text);
    for (const e of reply.effects) {
      if (e.type === "restart") { setInteractive(false); rawDispatch({ type: "restart" }); }
      if (e.type === "speed") rawDispatch({ type: "speed", speed: e.speed as 0.5 | 0.75 | 1 });
      if (e.type === "interactive") { rawDispatch({ type: "pause" }); setInteractive(true); }
      if (e.type === "quiz") { setShowQuiz(true); setQuizNonce((n) => n + 1); setTimeout(() => quizRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" }), 50); }
    }
  };

  return <div className={cn("page-enter lesson-view", reduceMotion && "reduce-motion")}>
    <div className="lesson-actions">
      <button type="button" className="back-button" onClick={() => { aiRequests.cancel(); onBack(); }}><ArrowLeft size={17} />返回课程目录</button>
      <button type="button" className="quiz-start" onClick={() => {
        if (!showQuiz) ask("quiz");
        else quizRef.current?.scrollIntoView({ block: "center" });
        window.setTimeout(() => quizRef.current?.focus({ preventScroll: true }), 60);
      }}>{showQuiz ? "继续随堂练习" : "开始随堂练习"}</button>
    </div>
    <header className="lesson-head">
      <p className="eyebrow">{GRADE_LABEL[grade]} · {def.subject === "math" ? "数学" : "科学"} · {unitTitle}</p>
      <h1>{def.title}</h1>
      <p>{def.summary}</p>
    </header>
    <div className="lesson-layout">
      <div className="lesson-main">
        <div className={cn("stage-wrap", interactive && "is-interactive")}>
          <div className="stage-mode">{interactive ? <><Hand size={15} />动手模式：拖一拖、点一点、调参数</> : <><Presentation size={15} />分步演示</>}
            <button type="button" onClick={() => { if (interactive) setInteractive(false); else { rawDispatch({ type: "pause" }); setInteractive(true); } }}>{interactive ? "回到演示" : "让我自己试试"}</button></div>
          <Stage params={params} scene={scene} interactive={interactive} setParam={setParam} reduceMotion={reduceMotion} />
        </div>
        <PlayerControls steps={steps} player={player} dispatch={dispatch} progressRef={barRef} />
        <Board steps={steps} player={player} grade={grade} />
        {checkpoint && <section className="lesson-topics" key={unitId} aria-label="本单元自测">
          <h2>想一想 · {checkpoint.title}</h2>
          <p>{checkpoint.first.prompt}</p>
          <details>
            <summary>说说理由，再对答案</summary>
            <p><strong>{checkpoint.first.answer}</strong>。{checkpoint.first.why}</p>
            <h3>换个情境试试</h3>
            <p>{checkpoint.next.prompt}</p>
            <details>
              <summary>看看怎么想</summary>
              <p><strong>{checkpoint.next.answer}</strong>。{checkpoint.next.why}</p>
            </details>
          </details>
        </section>}
        <div ref={quizRef} tabIndex={-1}>{showQuiz ? <Quiz demo={demo} grade={grade} nextLevel={tutor.level} setNextLevel={(level) => setTutor((t) => ({ ...t, level }))} nonce={quizNonce} onRecord={(r) => { aiRequests.cancel(); if (!r.ok) setLastWrong(r); useMath.getState().recordPracticeAnswer(r.ok, demo); }} />
      : null}</div>
      </div>
      <aside className="lesson-side">
        <section className="param-panel" aria-label="调节参数">
          <header><strong>调节参数</strong><small>结果由真实计算得出</small></header>
          {def.params.filter((p) => !p.when || p.when[1].includes(params[p.when[0]])).filter((p) => !(demo === "group-share" && ((params.mode === 0 && p.key === "total") || (params.mode === 1 && p.key === "each"))) && !(demo === "fraction-mul" && ((params.mode === 0 && (p.key === "n2" || p.key === "d2")) || (params.mode === 1 && p.key === "k"))) && !(demo === "poly-area" && params.shape !== 2 && p.key === "b")).map((spec) => spec.options
            ? <div key={spec.key} className="param-options" role="group" aria-label={spec.label}><span>{spec.label}</span><div>{spec.options.map((o, i) => <button key={o} type="button" aria-pressed={params[spec.key] === i} onClick={() => setParam(spec.key, i)} disabled={demo === "circuit" && spec.key === "broken" && i > params.bulbs}>{o}</button>)}</div></div>
            : <label key={spec.key} className="param-range"><span>{spec.label}<b>{displayParam(spec, params[spec.key])}</b></span>
              <input type="range" min={spec.min} max={demo === "fraction" && spec.key === "shaded" ? params.parts : spec.max} step={demo === "circle" && spec.key === "n" ? 2 : 1} value={params[spec.key]} onChange={(e) => setParam(spec.key, Number(e.target.value))} aria-label={spec.label} /></label>)}
        </section>
        <section className="tutor" aria-label="老师">
          <div className="tutor-bubble"><MessageCircle size={17} /><p aria-live="polite">{message}</p></div>
          <div className="tutor-actions">{TUTOR_ACTIONS.map((a) => <button key={a.intent} type="button" onClick={() => ask(a.intent)}>{a.label}</button>)}</div>
          <AiPanel requests={aiRequests} cfg={aiCfg} setCfg={(cfg) => { aiRequests.cancel(); setAiCfg(cfg); }} onReply={setMessage} context={() => ({ grade, demo, params, facts: boardAt(steps, steps.length - 1).map((v) => (v.item.kind === "column" ? v.item.lines.join(" ") : v.item.text)), lastWrong: lastWrong ? { prompt: lastWrong.q.prompt, given: lastWrong.given, answer: lastWrong.q.answer } : undefined })} />
          <p className="tutor-note"><ShieldAlert size={13} />{aiCfg.enabled && aiCfg.apiKey ? "快捷按钮由离线规则老师处理；输入框的问题交给你设置的 AI。" : "离线规则老师：按年级和你的反馈调整讲法，不联网。"}</p>
        </section>
        <label className="motion-toggle"><input type="checkbox" checked={reduceMotion} onChange={(e) => setReduceMotion(e.target.checked)} />减少动态效果</label>
        {canSpeak() ? <label className="motion-toggle"><input type="checkbox" checked={narrate} onChange={(e) => { setNarrate(e.target.checked); if (e.target.checked) speakPrompt(steps[player.index]?.say ?? ""); }} />语音朗读老师的话</label> : null}
      </aside>
    </div>
    {def.experiment ? <section className="experiment" aria-label="实验说明">
      <h2>实验记录卡</h2>
      <dl>
        <div><dt>实验目的</dt><dd>{def.experiment.goal}</dd></div>
        <div><dt>所需器材</dt><dd>{def.experiment.tools.join("、")}</dd></div>
        <div><dt>实验步骤</dt><dd><ol>{def.experiment.steps.map((s) => <li key={s}>{s}</li>)}</ol></dd></div>
        <div><dt>可调参数</dt><dd>{def.params.map((p) => p.label).join("、")}</dd></div>
        <div><dt>观察结果</dt><dd>{def.experiment.observe}</dd></div>
        <div><dt>结果解释</dt><dd>{def.experiment.explain}</dd></div>
        {def.experiment.safety ? <div className="is-safety"><dt>安全提醒</dt><dd>{def.experiment.safety}</dd></div> : null}
        <div><dt>想一想</dt><dd>{def.experiment.think}</dd></div>
      </dl>
      <p className="experiment-note">{def.experiment.virtualNote}</p>
    </section> : null}
    {unitTopics.length > 0 ? <section className="lesson-topics" aria-label="本单元知识点">
      <h2>本单元知识点</h2>
      <p className="lesson-topics-note">教材：{unitId?.startsWith("pep-") ? "人教版（2012 旧版）" : "人教版（2024 新版）"}，本单元共 {unitTopics.length} 个知识点。</p>
      <div className="theme-tabs" role="group" aria-label="本单元知识点视图">
        <button type="button" aria-pressed={!handout} onClick={() => setHandout(false)}>逐点自测</button>
        <button type="button" aria-pressed={handout} onClick={() => setHandout(true)}>单元讲义</button>
      </div>
      {offer?.kind === "pair" && extra}
      {handout ? <UnitHandout topics={unitTopics} onPractice={setPracticeTopic} onPlay={setGameTopic} onWatch={setVideoTopic} />
        : <ol>{unitTopics.map((t) => <li key={t.id}>
          <strong>{t.name}</strong>
          {t.mastery_criteria.length > 0 && <ul>{t.mastery_criteria.map((c) => <li key={c}>{c}</li>)}</ul>}
          {!t.mastery_criteria.length && t.description && <p className="lesson-topics-note">本课目标：{t.description}</p>}
          <DiagnosticSelfCheck topic={t} onPractice={setPracticeTopic} onPlay={setGameTopic} onWatch={setVideoTopic} />
          {t.id === "own_g5_027" && offer?.kind === "land" && extra}
        </li>)}</ol>}
    </section> : null}
    {videoTopic ? <div ref={videoRef}><LessonVideoPanel key={videoTopic.id} topic={videoTopic} onClose={() => setVideoTopic(null)} onPractice={setPracticeTopic} /></div> : null}
    {gameTopic ? <div ref={gameRef}><MicroGamePanel topic={gameTopic} onClose={() => setGameTopic(null)} onPractice={(t) => { setGameTopic(null); setPracticeTopic(t); }} /></div> : null}
    {practiceTopic ? <div ref={practiceRef}><TopicPractice landSizeSubset={practiceTopic.landSizeOnly} topicId={practiceTopic.id} topicName={practiceTopic.name} onClose={() => setPracticeTopic(null)} onRecord={(ok) => { useMath.getState().recordPracticeAnswer(ok); }} /></div> : null}

  </div>;
}
