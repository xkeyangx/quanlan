/** 郑州全览文化传媒有限公司 保留所有权利（All Rights Reserved）。 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { normalizePath, type Plugin } from "vite";
import { partitionGrade } from "../src/lib/lesson/question-partition.ts";

/** 只改普通网页构建的数据载体；无字符串切片、无预生成文件、无额外部署步骤。 */
export function gradeAssets(root: string): Plugin {
  const lesson = path.resolve(root, "src/lib/lesson");
  const adapter = normalizePath(path.join(lesson, "question-source.ts"));
  const grades = [1, 2, 3, 4, 5, 6];
  return {
    name: "quanlan-grade-assets", enforce: "pre", apply: "build",
    load(id) {
      if (id !== adapter) return;
      const rows = grades.map(grade => {
        const read = (part: string) => {
          const file = path.join(lesson, "own", "own-grade" + grade + "-" + part + ".json");
          this.addWatchFile(file);
          return JSON.parse(readFileSync(file, "utf8"));
        };
        const { first, remaining } = partitionGrade(grade, read("points"), read("questions"));
        const source = JSON.stringify(remaining);
        const integrity = "sha256-" + createHash("sha256").update(source).digest("base64");
        const ref = this.emitFile({ type: "asset", name: "ql-grade-" + grade + ".json", source });
        return "{first:" + JSON.stringify(first) + ",remaining:{url:import.meta.ROLLUP_FILE_URL_" +
          ref + ",integrity:" + JSON.stringify(integrity) + "}}";
      });
      return "export const questionSource=[" + rows.join(",") + "];";
    },
    generateBundle(_, bundle) {
      // 即使以后新增入口，也不能悄悄把完整题库重新打回常驻块。
      const files = Object.keys(bundle);
      for (const grade of grades) {
        const hits = files.filter(name => new RegExp("^assets/ql-grade-" + grade + "-[\\w-]+\\.json$").test(name));
        if (hits.length !== 1) this.error("缺少或重复的年级题包：" + grade);
      }
      for (const item of Object.values(bundle)) {
        if (item.type === "chunk" && Object.keys(item.modules).some(id => /\/own-grade\d+-questions\.json(?:\?|$)/.test(id))) {
          this.error("整库静态导入：" + item.fileName);
        }
      }
    },
  };
}
