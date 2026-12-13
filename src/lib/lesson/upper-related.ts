import type { DemoId, Params } from "./demos.ts";
import { topicById, type TaxonomyTopic } from "./taxonomy.ts";
import { hasTopicQuestions, type TaxonomyQuestion } from "./taxonomy-questions.ts";

// 只用于五上土地面积新入口。q033 与 q036 是同一换算，保留主动填写的 q036。
export function landSizeOnly(qs: TaxonomyQuestion[]) {
  return qs.filter(q => q.topicId === "own_g4_009" && ["own_g4_q034", "own_g4_q035", "own_g4_q036"].includes(q.id));
}

export type UpperOffer =
  | { kind: "land"; size: TaxonomyTopic; convert: TaxonomyTopic }
  | { kind: "pair"; pair: TaxonomyTopic; column: number; row: number };

/** 只借用既有题组。若已成为正式挂点、题组失效或相同入口已存在，则不叠加。 */
export function upperOffer(unit: string | undefined, grade: number, demo: DemoId, p: Params,
  visible: readonly TaxonomyTopic[]): UpperOffer | undefined {
  const eligible = (id: string, sourceGrade: number) => {
    const t = topicById(id);
    return t && t.kaiqiao_unit === null && t.grade === sourceGrade && t.semester === "上" &&
      !visible.some(v => v.id === t.id || v.name === t.name) && hasTopicQuestions(t.id) ? t : undefined;
  };
  // 五上第六单元 pp.75–76：只有切进独立的土地面积模型时才给题，原厘米演示不充当单位模型。
  if (unit === "pep24-5a-6" && grade === 5 && demo === "poly-area" && p.shape === 0 &&
      visible.some(t => t.id === "own_g5_027")) {
    const size = eligible("own_g4_009", 4);
    const convert = eligible("own_g4_010", 4);
    if (size && convert) return { kind: "land", size, convert };
  }
  // 六上 pp.1–3：先列后行。辨方向、平移和未带单元的泛入口均不匹配。
  if (unit === "pep24-6a-1" && grade === 6 && demo === "position" && p.mode === 0 &&
      Number.isInteger(p.x) && p.x >= 1 && p.x <= 8 && Number.isInteger(p.y) && p.y >= 1 && p.y <= 6) {
    const pair = eligible("own_g5_006", 5);
    if (pair) return { kind: "pair", pair, column: p.x, row: p.y };
  }
  // 五上 pp.116–117 植树为星号选学，目录无专属演示；绝不借挂可能性、复习、旧版目录。
}
