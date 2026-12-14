/** 只给核到原文的题补充条件。错题本、答案、诊断签名和练习原文不变。 */
export type Aid =
  | { kind: "fruit"; text: string }
  | { kind: "joined"; text: string }
  | { kind: "circle"; text: string; width: number; height: number };

export const fruit = [["三（1）班", "14", "9", "6"], ["三（2）班", "11", "12", "8"]] as const;
const lead = [
  "下面是三（1）班和三（2）班最喜欢的水果人数统计表。",
  "三（1）班：苹果 14 人，香蕉 9 人，葡萄 6 人。",
  "三（2）班：苹果 11 人，香蕉 12 人，葡萄 8 人。",
].join("\n") + "\n";
const fruitQs = new Set(["三（1）班最喜欢苹果的有（ ）人。", "三（2）班最喜欢苹果的有（ ）人。", "三（2）班最喜欢香蕉的有（ ）人。"]);
const grapes = "根据复式统计表，喜欢葡萄的两个班一共有（ ）人。";
const joined = "下图是一个长方形和一个三角形组成的图形，长方形长 4 厘米、宽 2 厘米，三角形底 2 厘米、高 5 厘米，组合图形的面积是（ ）平方厘米";
const circles = [
  ["边长 10 厘米的正方形里有一个最大的圆，阴影部分的面积是（ ）平方厘米。", 10, 10],
  ["长 12 厘米、宽 6 厘米的长方形里画一个最大的圆，剩下的面积是（ ）平方厘米。", 12, 6],
  ["边长 8 厘米的正方形里有一个最大的圆，阴影部分的面积是（ ）平方厘米。", 8, 8],
  ["长 8 厘米、宽 4 厘米的长方形里画一个最大的圆，剩下的面积是（ ）平方厘米。", 8, 4],
] as const;

export function questionAid(id: string, stem: string): Aid | undefined {
  if (id === "own_g3_056") {
    if (stem === grapes) return { kind: "fruit", text: "两个班最喜欢葡萄的一共有（ ）人。" };
    if (stem.startsWith(lead) && fruitQs.has(stem.slice(lead.length)))
      return { kind: "fruit", text: stem.slice(lead.length) };
  }
  if (id === "own_g5_026" && stem === joined) {
    return { kind: "joined", text: "长方形长 4 厘米，宽 2 厘米。以右边的宽为底，向外接一个高 5 厘米的三角形。拼成的图形面积是（ ）平方厘米。" };
  }
  if (id === "own_g6_025") {
    const item = circles.find(([prompt]) => stem === prompt);
    if (!item) return;
    const [, width, height] = item;
    const shape = width === height ? `边长 ${width} 厘米的正方形` : `长 ${width} 厘米、宽 ${height} 厘米的长方形`;
    return { kind: "circle", width, height, text: `在${shape}里画一个最大的圆。圆外的阴影部分共有（ ）平方厘米。（π 取 3.14）` };
  }
}
