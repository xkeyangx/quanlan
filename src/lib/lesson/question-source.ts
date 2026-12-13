/** 郑州全览文化传媒有限公司 保留所有权利（All Rights Reserved）。 */
/** Node、开发服务器和单文件静态载体。普通网页构建时 grade-assets.ts 从同一批 JSON
 *  和同一函数直接生成内存索引与资源，不生成需要手工维护的第二套题库。 */
import { partitionGrade, type GradeSource } from "./question-partition.ts";
import type { OwnQuestion } from "./taxonomy-questions.ts";
import p1 from "./own/own-grade1-points.json" with { type: "json" };
import q1 from "./own/own-grade1-questions.json" with { type: "json" };
import p2 from "./own/own-grade2-points.json" with { type: "json" };
import q2 from "./own/own-grade2-questions.json" with { type: "json" };
import p3 from "./own/own-grade3-points.json" with { type: "json" };
import q3 from "./own/own-grade3-questions.json" with { type: "json" };
import p4 from "./own/own-grade4-points.json" with { type: "json" };
import q4 from "./own/own-grade4-questions.json" with { type: "json" };
import p5 from "./own/own-grade5-points.json" with { type: "json" };
import q5 from "./own/own-grade5-questions.json" with { type: "json" };
import p6 from "./own/own-grade6-points.json" with { type: "json" };
import q6 from "./own/own-grade6-questions.json" with { type: "json" };

export const questionSource: GradeSource[] = [
  partitionGrade(1, p1, q1 as unknown as OwnQuestion[]),
  partitionGrade(2, p2, q2 as unknown as OwnQuestion[]),
  partitionGrade(3, p3, q3 as unknown as OwnQuestion[]),
  partitionGrade(4, p4, q4 as unknown as OwnQuestion[]),
  partitionGrade(5, p5, q5 as unknown as OwnQuestion[]),
  partitionGrade(6, p6, q6 as unknown as OwnQuestion[]),
];
