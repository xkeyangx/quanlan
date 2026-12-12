import assert from 'node:assert/strict';
import { DEMO_LIST } from '../src/lib/lesson/demos.ts';
import { checkAnswer, makePractice, verifyPractice } from '../src/lib/lesson/practice.ts';
import { mulberry32 } from '../src/lib/math/rng.ts';

const problems = new Map();
let count = 0;
for (const demo of DEMO_LIST) for (const grade of demo.grades) {
  for (let level = 1; level <= 3; level++) for (let seed = 1; seed <= 1000; seed++) {
    const q = makePractice(demo.id, grade, level, mulberry32(seed), seed);
    count++;
    const issues = verifyPractice(q);
    if (!checkAnswer(q, q.answer).ok || checkAnswer(q, '').ok) issues.push('标准答案或空输入判错');
    if (/undefined|NaN|Infinity/.test([q.prompt, q.answer, ...q.steps].join(' '))) issues.push('无效数字');
    if (q.choices?.some(x => x !== q.answer && checkAnswer(q, x).ok)) issues.push('多个选项同时判对');
    if (q.demo === 'magnet' && q.answer !== (/铁钉|回形针/.test(q.prompt) ? '对' : '错')) issues.push('磁铁材料');
    if (q.demo === 'circuit' && q.answer !== (q.prompt.includes('并联') ? '2 个' : '0 个')) issues.push('电路');
    for (const reason of issues) {
      const name = demo.id + ' ' + reason;
      if (!problems.has(name)) problems.set(name, {grade, level, seed, prompt:q.prompt, answer:q.answer, count:0});
      problems.get(name).count++;
    }
  }
}
console.log({demos:DEMO_LIST.length, questions:count});
for (const [name, detail] of problems) console.error(name, JSON.stringify(detail));
assert.equal(problems.size, 0);
assert.ok(count >= 321000 && DEMO_LIST.length >= 66);
