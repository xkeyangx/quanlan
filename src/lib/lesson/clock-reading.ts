/** 郑州全览文化传媒有限公司 保留所有权利（All Rights Reserved）。 */
// 只适配两组读钟题。不从正确答案倒推输入单位，保留原题和作答记录。
export function isEarlyClock(topicId: string, kind?: string): boolean {
  return (topicId === "own_g1_030" || topicId === "own_g1_031")
    && (kind === "clock" || kind === "choice_clock");
}

export function clockReadingPrompt(q: { point_id: string; kind: string; stem: string }): string {
  return isEarlyClock(q.point_id, q.kind)
    ? q.stem.replace(/，是（\s*）时。$/, "。现在是几点？")
    : q.stem;
}

/** 只把孩子自己填的 1–12 时数字带到两个快捷键。完整输入照常判分，不截断非法或含分钟的答案。 */
export function clockHourDraft(input: string): string {
  const s = input.trim().replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  return /^(0?[1-9]|1[0-2])(?:[时点]半?|半)?$/.exec(s)?.[1] ?? "";
}
