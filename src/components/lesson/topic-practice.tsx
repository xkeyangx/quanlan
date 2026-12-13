import { useEffect, useRef, useState } from "react";
import { useMath } from "@/store/math";
import { landSizeOnly } from "@/lib/lesson/upper-related";
import { CheckCircle2, XCircle } from "lucide-react";
import { clockHourDraft, isEarlyClock } from "@/lib/lesson/clock-reading";
import { checkTopicAnswer, loadTopicQuestions, topicAnswerText, DIFFICULTY_LABEL, type TaxonomyQuestion } from "@/lib/lesson/taxonomy-questions";

export function recordTopicPractice(ok: boolean, ms: number) {
  useMath.getState().recordLanternSubmission({ ok, ms });
}

/** 图谱知识点练一练：每点 4 道固定题（基础→标准→挑战），诊断题仍是入口自测。
 *  做题数按随堂练习的口径记：计入“这一周”和学情“最近 7 天”，
 *  不计入累计答题、错题本和闯关星星。 */
interface TopicPracticeProps {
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

function PracticeSet({ topicId, topicName, onRecord, onClose, landSizeSubset = false }: TopicPracticeProps) {
  const [questions, setQuestions] = useState<TaxonomyQuestion[] | null>(null);
  const [error, setError] = useState(false);
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState<{ ok: boolean; given: string } | null>(null);
  const [history, setHistory] = useState<boolean[]>([]);
  const [round, setRound] = useState(0);
  // 同批事件重复提交只记一次（提交按钮禁用要等 React 提交后才生效）。
  const submitted = useRef<string | null>(null);
  // 本题出题时刻：用来算作答用时（小灯笼的秒答防刷要用到）。
  const shownAt = useRef(0);

  useEffect(() => {
    let alive = true;
    setQuestions(null); setError(false); setIndex(0); setDraft(""); setResult(null); setHistory([]); submitted.current = null;
    loadTopicQuestions(topicId).then((qs) => {
      if (alive) setQuestions(landSizeSubset && topicId === "own_g4_009" ? landSizeOnly(qs) : qs);
    }).catch(() => { if (alive) setError(true); });
    return () => { alive = false; };
  }, [topicId, round, landSizeSubset]);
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
    const correct = history.filter(Boolean).length;
    return <section className="quiz" aria-label="练一练">
      <header><strong>练一练 · {topicName}</strong><span>本次 {correct}/{history.length}</span></header>
      <p className="quiz-prompt">{correct === history.length ? "全对了，真棒！" : `答对 ${correct} 道，错的再想想。`}</p>
      <div className="quiz-actions">
        <button type="button" onClick={() => setRound((r) => r + 1)}>再练一次</button>
        <button type="button" onClick={onClose}>完成</button>
      </div>
    </section>;
  }

  const q = questions[index];
  const correct = history.filter(Boolean).length;
  const submit = (given: string) => {
    if (submitted.current === q.id || !given.trim()) return;
    submitted.current = q.id;
    const ok = checkTopicAnswer(q, given);
    setResult({ ok, given: given.trim() });
    setHistory((h) => [...h, ok]);
    onRecord?.(ok, Date.now() - shownAt.current);
  };
  const next = () => { setIndex((i) => i + 1); setDraft(""); setResult(null); };
  const answerText = topicAnswerText(q);
  const readClock = q.type === "numeric" && isEarlyClock(q.topicId, q.kind);
  const hour = readClock ? clockHourDraft(draft) : "";
  return <section className="quiz" aria-label="练一练">
    <header><strong>练一练 · {topicName}</strong><span>难度：{DIFFICULTY_LABEL[q.difficulty]} · 第 {index + 1}/{questions.length} 题 · 本次 {correct}/{history.length}</span></header>
    <p className="quiz-prompt">{q.prompt}</p>
    {q.type === "choice" && q.choices ? <div className="quiz-choices">{q.choices.map((c) => <button key={c.key} type="button" disabled={!!result} className={result ? (c.key === q.answer ? "is-right" : c.key === result.given ? "is-wrong" : "") : ""} onClick={() => submit(c.key)}>{c.text}</button>)}</div>
      : <form className="quiz-fill" onSubmit={(e) => { e.preventDefault(); submit(draft); }}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} inputMode={readClock ? "numeric" : /^[\d.]+$/.test(q.answer) ? "decimal" : "text"}
          aria-label="填写答案" placeholder={readClock ? "填数，选读法" : "写下答案"} disabled={!!result} />
        <button type="submit" disabled={!draft.trim() || !!result}>提交</button>
      </form>}
    {readClock && !result && <div className="quiz-choices" role="group" aria-label="选择读法">
      {["时", "时半"].map(unit => <button key={unit} type="button" disabled={!hour}
        onClick={() => setDraft(hour + unit)}>{hour || "几"}{unit}</button>)}
    </div>}
    {result ? <div className={result.ok ? "quiz-feedback is-ok" : "quiz-feedback is-bad"} role="status">
      <p>{result.ok ? <><CheckCircle2 size={18} />答对了！</> : <><XCircle size={18} />还差一点。正确答案：{answerText}</>}</p>
      <ol><li>{q.explanation}</li></ol>
      <div className="quiz-actions"><button type="button" onClick={next}>{index + 1 < questions.length ? "下一题" : "看结果"}</button></div>
    </div> : null}
  </section>;
}
