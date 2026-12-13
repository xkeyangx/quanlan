/** 郑州全览文化传媒有限公司 保留所有权利（All Rights Reserved）。 */
import type { GradeSource } from "./question-partition.ts";
import type { OwnQuestion } from "./taxonomy-questions.ts";

/** 不用动态 import 加载数据：浏览器可能在本页记住一次失败的模块请求。 */
async function fetchRows(remaining: GradeSource["remaining"], retry: boolean) {
  if (Array.isArray(remaining)) return remaining;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(remaining.url, {
      signal: controller.signal, mode: "same-origin", credentials: "omit", redirect: "error",
      integrity: remaining.integrity, cache: retry ? "reload" : "default",
    });
    if (!response.ok) throw new Error("题包未就绪：" + response.status);
    const rows: OwnQuestion[] = await response.json();
    if (!Array.isArray(rows)) throw new Error("题包格式异常");
    return rows;
  } finally {
    clearTimeout(timeout);
  }
}

/** 同来源并发请求共享一个 Promise；失败不缓存结果。入口用首题索引判断，不能用加载状态。 */
export function makeTopicLoader<T>(
  sources: readonly GradeSource[],
  group: (rows: OwnQuestion[]) => Map<string, T[]>,
  read = fetchRows,
) {
  const byPoint = new Map<string, GradeSource>();
  const jobs = new Map<GradeSource, Promise<Map<string, T[]>>>();
  const failures = new Set<GradeSource>();
  for (const source of sources) {
    for (const q of source.first) byPoint.set(q.point_id, source);
  }
  async function ensure(source: GradeSource) {
    const remaining = await read(source.remaining, failures.has(source));
    const grouped = group([...source.first, ...remaining]);
    if (grouped.size !== source.first.length ||
        source.first.some(q => grouped.get(q.point_id)?.length !== 4)) {
      throw new Error("题包不完整");
    }
    failures.delete(source);
    return grouped;
  }
  return {
    has(topicId: string) { return byPoint.has(topicId); },
    async load(topicId: string): Promise<T[]> {
      const source = byPoint.get(topicId);
      if (!source) return [];
      let job = jobs.get(source);
      if (!job) {
        job = ensure(source).catch(err => {
          jobs.delete(source);
          failures.add(source);
          throw err;
        });
        jobs.set(source, job);
      }
      // ensure 校验过每点恰 4 道；调用方可自行切片或重排。
      return (await job).get(topicId)!.slice();
    },
  };
}
