import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { CHAPTERS, LEVELS_PER_CHAPTER, QUESTIONS_PER_LEVEL } from '../src/lib/math/chapters.ts';
import { makeLevelSet } from '../src/lib/math/generate.ts';
import { mulberry32 } from '../src/lib/math/rng.ts';
import { isCorrect } from '../src/lib/math/grade.ts';
import { arithmetic, checkItem, value, equal, expected, gcd } from './oracle.mjs';
import { generateCalcDrill, checkCalcAnswer, CALC_KINDS_BY_GRADE } from '../src/lib/lesson/calc-drill.ts';

const rounds=1000, problems=new Map(), fingerprint=createHash('sha256');
let total=0, drills=0;
function report(id, level, seed, q, problem) {
  const key=id+' '+problem;
  if (!problems.has(key)) problems.set(key, {count:0,level,seed,prompt:q.prompt,answer:q.answer,explain:q.explain,
    expected:q.chapterId ? expected(q.chapterId,q.prompt):undefined});
  problems.get(key).count++;
}
// 独立保留曾出错的随机种子，即使以后缩小抽样范围也能复现。
for (const q of makeLevelSet('wan',3,8,mulberry32(29))) assert.equal(checkItem(q,3),undefined,q.prompt);
const fractions=generateCalcDrill(6,10,mulberry32(2)).filter(q=>q.kind==='fracAdd');
assert.ok(fractions.length);
for (const q of fractions) assert.doesNotMatch(q.prompt,/\b0\//);
assert.ok(checkCalcAnswer({answer:'3.5'},'３。５０'));
assert.ok(!checkCalcAnswer({answer:'3.5'},'3.51'));
assert.ok(isCorrect({answer:'7余2'},'７余数２'));
assert.ok(!isCorrect({answer:'7余2'},'7余3'));
assert.ok(isCorrect({answer:'8时5分'},'08：05'));
assert.equal(CHAPTERS.length,52);
assert.equal(new Set(CHAPTERS.map(c=>c.id)).size,52);
assert.equal(LEVELS_PER_CHAPTER,8);
assert.equal(QUESTIONS_PER_LEVEL,8);
for (const {id} of CHAPTERS) for (let level=1;level<=LEVELS_PER_CHAPTER;level++) {
  for (let seed=1;seed<=rounds;seed++) {
    const qs=makeLevelSet(id,level,QUESTIONS_PER_LEVEL,mulberry32(seed));
    assert.equal(qs.length,QUESTIONS_PER_LEVEL);
    for (const q of qs) {
      total++;
      const reason=checkItem(q,level);
      if (reason) report(id,level,seed,q,reason);
      if (q.chapterId!==id || !isCorrect(q,q.answer) || isCorrect(q,'')) report(id,level,seed,q,'判分');
      if (q.choices?.some(x=>x!==q.answer && isCorrect(q,x))) report(id,level,seed,q,'多选项判对');
      if (seed<=5) fingerprint.update(JSON.stringify([id,level,q.prompt,q.answer,q.choices,q.explain,q.trap]));
    }
  }
}
for (let grade=1;grade<=6;grade++) {
  const kinds=new Map(CALC_KINDS_BY_GRADE[grade].map(k=>[k,0]));
  for (let seed=1;seed<=rounds;seed++) {
    const set=generateCalcDrill(grade,10,mulberry32(seed));
    assert.equal(set.length,10);
    for (const q of set) {
      drills++;
      if (seed<=5) fingerprint.update(JSON.stringify([grade,q.kind,q.prompt,q.answer]));
      kinds.set(q.kind,kinds.get(q.kind)+1);
      const want=arithmetic(q.prompt.split(' = ')[0]);
      if (!equal(want,value(q.answer)) || !checkCalcAnswer(q,q.answer) || checkCalcAnswer(q,'')) report(q.kind,grade,seed,q,'专练答案');
      if (q.kind==='fracAdd') {
        const [a,b,c,d]=q.prompt.match(/\d+/g).map(Number);
        if (!(a>0 && c>0 && b===d && a+c<b && gcd(a+c,b)===1)) report(q.kind,grade,seed,q,'分数条件不符');
        if (checkCalcAnswer(q,(2*(a+c))+'/'+(2*b))) report(q.kind,grade,seed,q,'未约分也判对');
      }
    }
  }
  for (const [kind,count] of kinds) assert.ok(count>=rounds,kind);
}
const hash=fingerprint.digest('hex');
console.log({chapters:CHAPTERS.length, rounds, total, drills, hash});
for (const [key,example] of problems) console.error(key, JSON.stringify(example));
assert.equal(problems.size,0);
// 与另一端共同使用的样本摘要。更新前核对两端的题目、答案、选项和解析差异。
assert.equal(hash,'e694da83ca6eb8e2f14f3fa233b6e729ac323944ce69d1872e7bd3b6d0238b9f','两端基准样本有变动');
