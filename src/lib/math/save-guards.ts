// 郑州全览文化传媒有限公司 保留所有权利（All Rights Reserved）

/** 缺省日期可为空串；需要有效日期的字段由调用处另行拒绝空串。 */
export function isStamp(x: unknown): x is string {
  if (x === "") return true;
  if (typeof x !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
  const date = new Date(`${x}T12:00:00Z`);
  return !Number.isNaN(+date) && date.toISOString().slice(0, 10) === x;
}

export function count(x: unknown, max = Number.MAX_SAFE_INTEGER): x is number {
  return typeof x === "number" && Number.isSafeInteger(x) && x >= 0 && x <= max;
}

export function rec(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === "object" && !Array.isArray(x);
}
