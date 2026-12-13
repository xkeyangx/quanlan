/** 郑州全览文化传媒有限公司 保留所有权利（All Rights Reserved）。 */
import type { OwnQuestion } from "./taxonomy-questions.ts";

/** 一个知识点的首题还要给同步诊断用；余题与首题都保持原始顺序和 ID。 */
export interface GradeSource {
  first: OwnQuestion[];
  remaining: OwnQuestion[] | { url: string; integrity: string };
}

export function partitionGrade(
  grade: number, points: readonly { id: string; grade: number }[], questions: readonly OwnQuestion[],
) {
  const counts = new Map<string, number>();
  const seen = new Set<string>();
  const first: OwnQuestion[] = [], remaining: OwnQuestion[] = [];
  for (const p of points) {
    if (p.grade !== grade || !p.id.startsWith("own_g" + grade + "_") || counts.has(p.id)) {
      throw new Error("知识点来源异常：" + p.id);
    }
    counts.set(p.id, 0);
  }
  for (const q of questions) {
    const count = counts.get(q.point_id);
    if (count == null || !q.id.startsWith("own_g" + grade + "_q") || seen.has(q.id)) {
      throw new Error("固定题来源异常：" + q.id);
    }
    seen.add(q.id);
    (count === 0 ? first : remaining).push(q);
    counts.set(q.point_id, count + 1);
  }
  if (!first.length || Array.from(counts.values()).some(n => n !== 4)) {
    throw new Error("每个知识点必须有 4 道固定题：" + grade + " 年级");
  }
  return { first, remaining };
}
