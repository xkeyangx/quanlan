import { explainSubtract } from "./explain.ts";
import type { Question } from "./types.ts";

/** 仅供网页答题反馈显示。保留共享题库原解析、错题存档、导出及打印内容。 */
export function feedbackExplanation(q: Question): string {
  if (q.fromWrong || (q.chapterId !== "g1add" && q.chapterId !== "g2add") ||
      q.mode !== "keypad" || q.keypad !== "int") return q.explain;
  const match = /^(0|[1-9]\d?) − (0|[1-9]\d?) = \?$/.exec(q.prompt);
  if (!match) return q.explain;
  const a = Number(match[1]), b = Number(match[2]);
  if (a < b || (q.chapterId === "g1add" && a > 20) ||
      (b >= 10 && b % 10 !== 0) || q.answer !== String(a - b) ||
      (q.skill && q.skill !== (a % 10 < b % 10 ? "sub-borrow" : "sub")) ||
      q.explain !== explainSubtract(a, b)) return q.explain;

  // 只替换把减数拆出 0 的模板，手写讲解与正常的两步拆分原样显示。
  const equation = `${a} − ${b} = ${a - b}。`;
  if (b === 0) return `一个也没拿走，数量不变。\n${equation}`;
  if (a === b) return `全部拿走，一个也不剩。\n${equation}`;
  if (b < 10) {
    if (a < 10) return `想加法：${b} + ${a - b} = ${a}，所以 ${equation}`;
    if (a % 10 >= b) return `先算个位：${a % 10} − ${b} = ${a % 10 - b}。\n十位不变，${equation}`;
    if (a === 10) return `把 1 个十换成 10 个一，拿走 ${b} 个，还剩 ${10 - b} 个。\n${equation}`;
    return `从 ${a} 里拿出 10，先算 10 − ${b} = ${10 - b}。\n再加上剩下的 ${a - 10}：${10 - b} + ${a - 10} = ${a - b}。`;
  }
  return `减去 ${b / 10} 个十，个位不变。\n${equation}`;
}
