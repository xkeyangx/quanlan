import { AidedPrompt } from "./question-support";
import { useEffect, useRef, useState } from "react";
import { useMath } from "@/store/math";
import { landSizeOnly } from "@/lib/lesson/upper-related";
import { CheckCircle2, Lightbulb } from "lucide-react";
import { advanceStep, answerStep, attempts, firstStep, restoreStep, saveStep, thinkingHint, type CourseStep, type SeatOrigin } from "@/lib/lesson/course-step";
import { clockHourDraft, isEarlyClock } from "@/lib/lesson/clock-reading";
import { checkTopicAnswer, loadTopicQuestions, topicAnswerText, DIFFICULTY_LABEL, type TaxonomyQuestion } from "@/lib/lesson/taxonomy-questions";

export function recordTopicPractice(ok: boolean, ms: number) {
  useMath.getState().recordLanternSubmission({ ok, ms });
}

/** 图谱知识点练一练：每点 4 道固定题（基础→标准→挑战），诊断题仍是入口自测。
 *  做题数按随堂练习的口径记：计入“这一周”和学情“最近 7 天”，
 *  不计入累计答题、错题本和闯关星星。 */
interface TopicPracticeProps {
  origin?: SeatOrigin;
  landSizeSubset?: boolean;
  topicId: string;
  topicName: string;
  onRecord?: (ok: boolean, ms: number) => void;
  onClose: () => void;
}

export function TopicPractice(props: TopicPracticeProps) {
  // 切换知识点及同主题子集时立刻卸载旧题；旧请求即使晚到，也无法向新题写入。
  return <PracticeSet key={props.topicId + ":" + !!props.landSizeSubset} {...props} />;
}

function PracticeSet({ topicId, topicName, onRecord, onClose, landSizeSubset = false, origin }: TopicPracticeProps) {
  const [questions, setQuestions] = useState<TaxonomyQuestion[] | null>(null);
  const [error, setError] = useState(false);
  const [step, setStep] = useState(firstStep);
  const { index, first: correct, fixed, phase } = step;
  const count = attempts(step);
  const [draft, setDraft] = useState("");
  const [given, setGiven] = useState("");
  const [reveal, setReveal] = useState(false);
  const box = useRef<HTMLElement>(null);
  const align = useRef(false);
  const [round, setRound] = useState(0);
  // 同批事件重复提交只记一次（提交按钮禁用要等 React 提交后才生效）。
  const submitted = useRef<string | null>(null);
  // 本题出题时刻：用来算作答用时（小灯笼的秒答防刷要用到）。
  const shownAt = useRef(0);

  useEffect(() => {
    let alive = true;
    setQuestions(null); setError(false); setDraft(""); setGiven(""); setReveal(false); submitted.current = null;
    loadTopicQuestions(topicId).then((qs) => {
      if (!alive) { return; }
      const batch = landSizeSubset && topicId === "own_g4_009" ? landSizeOnly(qs) : qs;
      const next = origin ? restoreStep(origin, topicId, batch) : firstStep;
      if (origin && batch.length) saveStep(origin, batch[next.index], next);
      setStep(next);
      setQuestions(batch);
    }).catch(() => { if (alive) setError(true); });
    return () => { alive = false; };
  }, [topicId, round, landSizeSubset, origin]);
  useEffect(() => {
    if (!align.current || !questions || !box.current) { return; }
    align.current = false;
    const current = box.current;
    const field = current.querySelector<HTMLInputElement>(".quiz-fill input:not(:disabled)");
    const action = current.querySelector<HTMLButtonElement>(".quiz-feedback button, .quiz-choices button:enabled, .quiz-actions button");
    (field ?? action ?? current).focus({ preventScroll: true });
    field?.select();
    current.scrollIntoView({ block: "center", behavior: "instant" });
  }, [questions, step]);
  // 注意：所有 Hooks 必须写在早退（early return）之前，否则首屏（题目未加载）
  // 与加载后渲染的 Hook 数量不一致，React 会报 #310 错、整页崩掉。
  // 题目已经可见才开始计时；等待网络和重试不计入孩子的答题时间。
  useEffect(() => {
    if (questions?.[index]) shownAt.current = Date.now();
  }, [index, questions]);

  if (error || !questions) return <section className="quiz" aria-label="练一练" tabIndex={-1}>
    <header><strong>练一练 · {topicName}</strong></header>
    <p role="status" className="gentle-note">{error ? "题目没加载出来，稍后再试。" : "正在出题…"}</p>
    <div className="quiz-actions">
      {error && <button type="button" onClick={event => {
        // 按钮会在重试时消失，把键盘焦点留在本题，不送回页面顶部。
        event.currentTarget.closest("section")?.focus({ preventScroll: true });
        setRound(r => r + 1);
      }}>重试</button>}
      <button type="button" onClick={onClose}>返回</button>
    </div>
  </section>;
  if (questions.length === 0) return <section className="quiz" aria-label="练一练"><header><strong>练一练 · {topicName}</strong></header><p className="gentle-note">这个知识点还没有题。</p><div className="quiz-actions"><button type="button" onClick={onClose}>返回</button></div></section>;

  const done = index >= questions.length;
  if (done) {
    return <section className="quiz course-exercise" aria-label="练一练" tabIndex={-1} ref={box}>
      <header><strong>练一练 · {topicName}</strong><span>首答 {correct}/{count}</span></header>
      <p className="quiz-prompt">{correct === count ? "全对了，真棒！" :
        <>首答对了 {correct} 道{fixed > 0 && <>，订正了 {fixed} 道</>}。{correct + fixed === count ? "现在全部做对了！" : "再练一遍试试。"}</>}</p>
      <div className="quiz-actions">
        <button type="button" onClick={() => { align.current = true; setRound((r) => r + 1); }}>再练一次</button>
        <button type="button" onClick={onClose}>完成</button>
      </div>
    </section>;
  }

  const q = questions[index];
  const result = phase !== "fresh" && phase !== "retry";
  const ok = phase === "hit" || phase === "fixed";
  const update = (next: CourseStep) => {
    if (origin) saveStep(origin, questions[next.index], next);
    align.current = true;
    setStep(next);
    setReveal(false);
  };
  const submit = (answer: string) => {
    if (result || submitted.current === q.id || !answer.trim()) return;
    submitted.current = q.id;
    const right = checkTopicAnswer(q, answer);
    setGiven(answer.trim());
    update(answerStep(step, right));
    if (phase === "fresh") onRecord?.(right, Date.now() - shownAt.current);
  };
  const retry = () => {
    submitted.current = null;
    setGiven("");
    update({ ...step, phase: "retry" });
  };
  const next = () => {
    setDraft(""); setGiven("");
    update(advanceStep(step));
  };
  const answerText = topicAnswerText(q);
  const readClock = q.type === "numeric" && isEarlyClock(q.topicId, q.kind);
  const hour = readClock ? clockHourDraft(draft) : "";
  return <section className="quiz course-exercise" aria-label="练一练" ref={box} tabIndex={-1}>
    <header><strong>{topicName}</strong><span>第 {index + 1}/{questions.length} 题 · {DIFFICULTY_LABEL[q.difficulty]} · 本次 {correct}/{count}（首答）</span></header>
    <AidedPrompt id={q.topicId} stem={q.prompt} />
    {phase === "retry" && <p className="course-retry" role="status">原题订正 · 不重复计分</p>}
    {q.type === "choice" && q.choices ? <div className="quiz-choices">{q.choices.map((c) => <button key={c.key} type="button" disabled={!!result} className={result ? (c.key === q.answer && (ok || reveal) ? "is-right" : c.key === given ? "is-wrong" : "") : ""} onClick={() => submit(c.key)}>{c.text}</button>)}</div>
      : <form className="quiz-fill" onSubmit={(e) => { e.preventDefault(); submit(draft); }}>
        <input value={result && !draft ? (ok ? answerText : "已作答") : draft} onChange={(e) => setDraft(e.target.value)} inputMode={readClock ? "numeric" : /^[\d.]+$/.test(q.answer) ? "decimal" : "text"}
          aria-label="填写答案" placeholder={readClock ? "填数，选读法" : "写下答案"} disabled={!!result} />
        <button type="submit" disabled={!draft.trim() || !!result}>提交</button>
      </form>}
    {readClock && !result && <div className="quiz-choices" role="group" aria-label="选择读法">
      {["时", "时半"].map(unit => <button key={unit} type="button" disabled={!hour}
        onClick={() => setDraft(hour + unit)}>{hour || "几"}{unit}</button>)}
    </div>}
    {result && <div className={ok ? "quiz-feedback is-ok" : "quiz-feedback is-bad"}>
      <div role="status" aria-live="polite" aria-atomic="true">
        <p>{ok ? <><CheckCircle2 size={18} />{phase === "fixed" ? "订正对了！" : "答对了！"}</> : <><Lightbulb size={18} />{thinkingHint(q, given)}</>}</p>
        {ok && q.explanation && <p className="course-explanation">{q.explanation}</p>}
      </div>
      <div className="quiz-actions">
        {!ok && <button type="button" onClick={retry}>再试一次</button>}
        <button type="button" onClick={next}>{index + 1 < questions.length ? "下一题" : "看结果"}</button>
      </div>
      {!ok && <>
        <button className="course-reveal" type="button" aria-expanded={reveal} onClick={() => setReveal(!reveal)}>{reveal ? "收起答案" : "看答案"}</button>
        {reveal && <div className="course-explanation" role="status">正确答案：{answerText}{q.explanation && <p>{q.explanation}</p>}</div>}
      </>}
    </div>}
  </section>;
}
