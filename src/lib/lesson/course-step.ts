import type { Grade } from "../math/types.ts";
import { EDITIONS, PEP_MATH, resolveUnits, type Term } from "./curriculum.ts";
import { topicsByUnit } from "./taxonomy.ts";
import { hasTopicQuestions, type TaxonomyQuestion } from "./taxonomy-questions.ts";

type Phase = "fresh" | "miss" | "retry" | "hit" | "fixed";
export type CourseStep = { index: number; first: number; fixed: number; phase: Phase };
export const firstStep: CourseStep = { index: 0, first: 0, fixed: 0, phase: "fresh" };
export const attempts = (step: CourseStep) => step.index + Number(step.phase !== "fresh");

/** 首答才进入原有学习记录。重答成功单列订正，不能把 0/1 刷成 1/1。 */
export function answerStep(step: CourseStep, ok: boolean): CourseStep {
  if (step.phase !== "fresh" && step.phase !== "retry") return step;
  const repair = step.phase === "retry";
  return {
    index: step.index, first: step.first + Number(ok && !repair),
    fixed: step.fixed + Number(ok && repair), phase: !ok ? "miss" : repair ? "fixed" : "hit",
  };
}

export function advanceStep(step: CourseStep): CourseStep {
  if (step.phase === "fresh" || step.phase === "retry") return step;
  return { ...step, index: step.index + 1, phase: "fresh" };
}

/** 只保留刚才这一组，在本标签页续学；没有自由文本、答案或儿童标识。
 * 版本/归档、教材、年级、单元、知识点、题号逐级校验；故障时照常练习。 */
export const COURSE_SEAT = "quanlan:course-seat:v1";
export type SeatOrigin = { grade: Grade; term: Term; editionId: string; unitId: string; epoch: number };
export type CourseSeat = SeatOrigin & { topicId: string; questionId: string; step: CourseStep };
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
function tab(): Store | undefined {
  try { return window.sessionStorage; } catch { return undefined; }
}

export function readSeat(grade: Grade, epoch: number, storage = tab()): CourseSeat | null {
  try {
    const s: CourseSeat = JSON.parse(storage?.getItem(COURSE_SEAT) ?? "null");
    if (!s || s.epoch !== epoch || s.grade !== grade || !["上", "下"].includes(s.term)) return null;
    const edition = EDITIONS.find(e => e.id === s.editionId && e.ready && e.subject === "math");
    if (!edition || !resolveUnits(edition, grade, s.term).units.some(u => u.id === s.unitId)) return null;
    if (!topicsByUnit(s.unitId).some(t => t.id === s.topicId) || !hasTopicQuestions(s.topicId)) return null;
    const { index, first, fixed, phase } = s.step;
    if (typeof s.questionId !== "string" || !/^own_g[1-6]_q\d+$/.test(s.questionId)
      || ![index, first, fixed].every(n => Number.isInteger(n) && n >= 0 && n <= 4) || index > 3
      || !["fresh", "miss", "retry", "hit", "fixed"].includes(phase)
      || first + fixed > index + Number(phase === "hit" || phase === "fixed")
      || (phase === "hit" && first === 0) || (phase === "fixed" && fixed === 0)) return null;
    return s;
  } catch { return null; }
}

export function restoreStep(origin: SeatOrigin, topicId: string, questions: TaxonomyQuestion[], storage = tab()): CourseStep {
  const s = readSeat(origin.grade, origin.epoch, storage);
  if (!s || s.topicId !== topicId || s.term !== origin.term || s.editionId !== origin.editionId
    || s.unitId !== origin.unitId || questions[s.step.index]?.id !== s.questionId) return firstStep;
  const { index, first, fixed, phase } = s.step;
  return { index, first, fixed, phase };
}

export function saveStep(origin: SeatOrigin, q: TaxonomyQuestion | undefined, step: CourseStep, storage = tab()) {
  try {
    if (!q) { storage?.removeItem(COURSE_SEAT); return; }
    const { grade, term, editionId, unitId, epoch } = origin;
    const { index, first, fixed, phase } = step;
    storage?.setItem(COURSE_SEAT, JSON.stringify({
      grade, term, editionId, unitId, epoch, topicId: q.topicId, questionId: q.id, step: { index, first, fixed, phase },
    }));
  } catch { /* 隐私模式、容量耗尽：不阻碍练习 */ }
}

/** 旧的 lesson 深链由 Classroom 原流程处理；目录深链仅在本年级、该册确有该单元时展开。 */
export function directoryEntry(grade: Grade, epoch: number, search: string) {
  const args = new URLSearchParams(search);
  if (args.get("view") === "class" && args.has("unit")) {
    const unitId = args.get("unit");
    for (const term of ["上", "下"] as const) {
      if (unitId && resolveUnits(PEP_MATH, grade, term).units.some(u => u.id === unitId))
        return { term, grade, unitId, editionId: PEP_MATH.id };
    }
    return null;
  }
  if (args.get("view") === "labs" || args.has("lesson")) return null;
  const seat = readSeat(grade, epoch);
  return seat && { term: seat.term, grade, unitId: "", editionId: seat.editionId };
}

/** 只变更三道题的展示情境。原题文本发生变化则自动退回原题，原始判分、题号和签名不动。 */
export function practicePrompt(topicId: string, stem: string): string {
  if (topicId !== "own_g3_035") return stem;
  switch (stem) {
    case "一块长方形黑板的长是 10 米，宽是 13 米，周长是多少米？":
      return "长方形花圃宽 10 米，长 13 米。沿边围一圈，周长是多少米？";
    case "一块长方形黑板的长是 24 米，宽是 17 米，周长是多少米？":
      return "长方形菜地长 24 米，宽 17 米。沿边走一圈，一共走多少米？";
    case "20 + 4 = （ ）":
      return "用彩带绕长方形画框。三条边共 20 分米，还差 4 分米回到起点。一圈共多少分米？";
    default: return stem;
  }
}

/** 只对题干、题型都吻合的问题提示方法；不把整章口诀套在混入的别类题上。 */
export function thinkingHint(q: TaxonomyQuestion, given: string): string {
  if (q.topicId === "own_g3_035" && q.id === "own_g3_q139" && q.prompt === "20 + 4 = （ ）") return "三条边已经合在一起了。还要把哪条边接上？";
  if (q.topicId === "own_g3_035" && q.prompt.includes("长方形") && q.prompt.includes("周长")) {
    if (q.type === "numeric" && Number(given) * 2 === Number(q.answer)) return "沿边走到对角，才走了半圈。还缺哪两条边？";
    return "从一个角出发，走回原点。长和宽各走了几次？";
  }
  if (q.topicId === "own_g4_002" && q.kind === "bignum_read") return "从右往左，四位一组。先读万级，再读个级。";
  if (q.kind === "factor_list") return "从 1 开始，成对找出相乘等于这个数的两个数。";
  if (q.topicId === "own_g5_035" && q.kind === "choice_factor") {
    if (q.prompt.includes("的倍数")) return "用每个选项除以题目里的数，哪个没有余数？";
    if (q.prompt.includes("的因数")) return "用题目里的数除以每个选项，哪个没有余数？";
  }
  if (q.topicId === "own_g6_001" && q.kind === "frac_arith") {
    if (/^\d+\/\d+\s*×\s*\d+/.test(q.prompt)) return "每一小份的大小不变。先把分子乘这个整数，再看能不能约分。";
    if (q.prompt.includes("页")) return "把整本书按分母平均分。每份几页？取几份？";
  }
  if (q.kind === "fraction") {
    if (q.prompt.includes("平均分")) return "分母看平均分成几份，分子看取了几份。";
    if (q.prompt.includes("读作")) return "先读分母，再读“分之”，最后读分子。";
    if (q.prompt.includes("写作")) return "把“分之”前的数写在分数线下方。";
  }
  if (q.kind === "compare") return "先比大小";
  if (q.topicId === "own_g1_033" && q.kind === "arith") return "先凑成十";
  if (q.kind === "clock") return "先看短针";
  return q.type === "choice" ? "换个选项想想" : "再看一遍题";
}
