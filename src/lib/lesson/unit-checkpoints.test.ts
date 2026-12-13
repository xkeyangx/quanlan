import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PEP_MATH, PEP_MATH_2012, resolveUnits } from "./curriculum.ts";
import { DEMOS } from "./demos.ts";
import { diagnosticPrompt, TAXONOMY_TOPICS, topicsByUnit } from "./taxonomy.ts";
import { loadTopicQuestions, topicAnswerText } from "./taxonomy-questions.ts";
import { checkpointFor } from "./unit-checkpoints.ts";

const grades = [1, 2, 3, 4, 5, 6] as const;
const terms = ["上", "下"] as const;

describe("数学课堂与自有题库：按实际教材路由，不把回退册次算作新版", () => {
  it("2012 原册 95 单元各有点，428 点逐一命中，学期、章节、年级同源", () => {
    const ids = new Set<string>();
    const totals: number[] = [];
    let units = 0;
    for (const grade of grades) for (const term of terms) {
      const book = resolveUnits(PEP_MATH_2012, grade, term);
      let count = 0;
      for (const unit of book.units) {
        const actual = topicsByUnit(unit.id);
        const exact = TAXONOMY_TOPICS.filter(t => t.grade === grade && t.semester === term && t.chapter === unit.title);
        assert.deepEqual(actual, exact, unit.id);
        assert.ok(actual.length, unit.id);
        assert.equal(checkpointFor(unit.id), undefined);
        for (const t of actual) {
          assert.ok(!ids.has(t.id), t.id);
          ids.add(t.id);
        }
        count += actual.length;
        units++;
      }
      totals.push(count);
    }
    assert.deepEqual(totals, [35, 30, 38, 38, 43, 36, 37, 41, 31, 33, 37, 29]);
    assert.deepEqual([units, ids.size], [95, 428]);
    assert.deepEqual(topicsByUnit("pep-1a-999"), []);
  });

  it("默认 9 册新版＋3 册明示旧目录，挂接不跨年级，复习与情境自测不冒充图谱题", () => {
    let fixed = 0, review = 0, supplement = 0, native = 0, legacy = 0;
    const fallbackBooks: string[] = [], ids = new Set<string>();
    for (const grade of grades) for (const term of terms) {
      const book = resolveUnits(PEP_MATH, grade, term);
      assert.ok(book.units.length);
      if (book.from.id === PEP_MATH_2012.id) {
        fallbackBooks.push(grade + term);
        assert.match(book.fallbackNote ?? "", /2012.*旧版/);
      } else assert.equal(book.fallbackNote, undefined);
      for (const unit of book.units) {
        assert.ok(unit.demos?.length, unit.id);
        for (const demo of unit.demos) assert.equal(DEMOS[demo].subject, "math");
        const topics = topicsByUnit(unit.id);
        const card = checkpointFor(unit.id);
        if (topics.length) {
          fixed++;
          assert.equal(card, undefined, unit.id);
          for (const topic of topics) {
            assert.equal(topic.kaiqiao_unit, unit.id);
            assert.equal(topic.grade, grade);
            assert.ok(!ids.has(topic.id));
            ids.add(topic.id);
            if (book.fallbackNote) legacy++; else native++;
          }
        } else if (/复习/.test(unit.title)) {
          review++;
          assert.equal(card, undefined);
        } else {
          supplement++;
          assert.ok(card && unit.title.includes(card.title), unit.id);
          assert.notEqual(card.first.prompt, card.next.prompt);
          for (const q of [card.first, card.next]) {
            assert.ok(q.prompt.includes("？") && q.answer.trim() && q.why.trim(), unit.id);
            assert.doesNotMatch(q.prompt + q.answer + q.why, /undefined|NaN|Infinity/);
          }
        }
      }
    }
    assert.deepEqual(fallbackBooks, ["4下", "5下", "6下"]);
    assert.deepEqual([fixed, review, supplement, native, legacy], [69, 9, 21, 221, 103]);
    assert.deepEqual(TAXONOMY_TOPICS.filter(t => !ids.has(t.id)), TAXONOMY_TOPICS.filter(t => !t.kaiqiao_unit));
    assert.equal(checkpointFor(undefined), undefined);
    assert.equal(checkpointFor("a-fake-unit"), undefined);
  });

  it("原题四道一组，诊断题显示可选内容，不改变原答案和判分", async () => {
    let count = 0, choices = 0, withOptions = 0;
    for (const t of TAXONOMY_TOPICS) {
      const questions = await loadTopicQuestions(t.id);
      assert.equal(questions.length, 4, t.id);
      count += questions.length;
      const first = questions[0];
      const display = diagnosticPrompt(t);
      assert.equal(t.diagnostic_question.question, first.prompt, t.id);
      assert.equal(t.diagnostic_question.answer, topicAnswerText(first), t.id);
      assert.ok(display.startsWith(first.prompt));
      if (display !== first.prompt) withOptions++;
      if (first.choices) {
        assert.equal(display, first.prompt + "　" + first.choices.map(c => c.key + ". " + c.text).join("　"), t.id);
        choices++;
      }
    }
    assert.deepEqual([count, choices, withOptions], [1712, 115, 121]);
    assert.equal(diagnosticPrompt({ ...TAXONOMY_TOPICS[2], diagnostic_question: { question: "新题", answer: "新答案" } }), "新题");
  });

  it("21 组口头自查：算式、具体单位与迁移答案", () => {
    const answers: Record<string, [string, string]> = {
      "1b-6": [(12 - 7) + " 颗", (9 + 5) + " 人"],
      "2a-4": ["向北", "向西"],
      "2a-6": ["约 " + 15 * 2 + " 厘米", "约 " + 50 * 2 / 100 + " 米"],
      "2b-3": [6 * 4 + " 个", 24 / 6 + " 本"],
      "2b-5": [(2700 + 800) + " 本", (4700 - 800) + " 个"],
      "2b-6": [(8 + 4 - 3) + " 只", (9 - 2 + 5) + " 个"],
      "3a-1": ["1 个", "3 个"],
      "3a-2": [(6 + 3 * 4) + " 枚", (6 + 3) * 4 + " 个"],
      "3a-6": ["3 号架 8 号格", "08" + "03"],
      "3a-7": ["不会", "变大"],
      "3b-1": ["平移", "旋转"],
      "4a-2": [1e4 * 1e4 / 1e8 + " 亿张", 1e8 / 100 / 1e4 + " 万袋"],
      "4a-5": [(8 + 4) + " 枚", 8 * 4 + " 分米"],
      "4a-8": ["向西走 3 格", "西边 " + (5 - 2) + " 格"],
      "5a-1": [(Math.max(1, 2) + Math.max(1, 1)) + " 个", "2 个"],
      "5a-4": ["向右", "向左"],
      "5a-7": [360 / 90 + " 个", 360 % 108 === 0 ? "能" : "不能"],
      "6a-4": ["甲地", "−5 米"],
      "6a-6": [20 * 314 / 100 + " 米", 12 * 2 * 314 / 100 + " 米"],
      "6a-8": [80 * 0.25 + " 升", (50 - 40) / 50 * 100 + "%"],
      "6a-10": [Math.ceil(7 / 3) + " 封", Math.ceil(13 / 4) + " 本"],
    };
    assert.equal(Object.keys(answers).length, 21);
    for (const [suffix, want] of Object.entries(answers)) {
      const card = checkpointFor("pep24-" + suffix);
      assert.deepEqual([card?.first.answer, card?.next.answer], want, suffix);
    }
  });
});
