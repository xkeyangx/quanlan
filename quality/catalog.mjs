// Run from the repository root. Keep this contract identical in the site and quiz service.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const target = process.argv[2];
assert.ok(['web', 'core'].includes(target));
const base = 'src/lib/lesson/own/';
const bank = [], ids = new Set(), digest = createHash('sha256');
for (let grade = 1; grade <= 6; grade++) {
  execFileSync('python3', [base + 'scripts/verify-own-grade' + grade + '.py'], { stdio: 'inherit' });
  const read = type => {
    const data = JSON.parse(readFileSync(base + 'own-grade' + grade + '-' + type + '.json'));
    digest.update(JSON.stringify(data));
    return data;
  };
  const topics = read('points'), questions = read('questions');
  assert.equal(questions.length, topics.length * 4);
  const known = new Set(topics.map(t => t.id));
  for (const q of questions) {
    assert.ok(!ids.has(q.id) && known.has(q.point_id), q.id);
    ids.add(q.id);
    assert.ok(String(q.answer).trim() && q.stem.trim(), q.id);
    assert.doesNotMatch(q.stem + q.answer, /undefined|NaN|Infinity/);
    if (q.options) {
      const options = q.options.map(String);
      assert.equal(new Set(options).size, options.length, q.id);
      assert.equal(options[q.verify.correct], String(q.answer), q.id);
    }
  }
  bank.push(questions);
}
// Both repositories pin the same inputs. Review changes together before updating the fingerprint.
assert.equal(digest.digest('hex'), '0bcf3246381796bdd28d90442c6b06dae21ab2ed6e8d7e0c7f85fd751ac78c15');
assert.equal(ids.size, 1712);

if (target === 'web') {
  const { loadTopicQuestions, topicAnswerText, checkTopicAnswer } =
    await import('../src/lib/lesson/taxonomy-questions.ts');
  const seen = new Set();
  for (const list of bank) {
    const byId = new Map(list.map(q => [q.id, q]));
    for (const point of new Set(list.map(q => q.point_id))) {
      const rendered = await loadTopicQuestions(point);
      assert.deepEqual(rendered.map(q => q.difficulty), ['basic', 'basic', 'standard', 'challenge']);
      for (const q of rendered) {
        assert.ok(!seen.has(q.id), q.id);
        seen.add(q.id);
        assert.equal(topicAnswerText(q), String(byId.get(q.id).answer), q.id);
        assert.ok(q.explanation.trim(), q.id);
        assert.doesNotMatch(q.explanation, /undefined|NaN|Infinity/, q.id);
        assert.ok(checkTopicAnswer(q, q.answer), q.id);
        assert.ok(!checkTopicAnswer(q, ''), q.id);
        for (const choice of q.choices ?? []) {
          assert.equal(checkTopicAnswer(q, choice.key), choice.key === q.answer, q.id);
        }
        if (q.id === 'own_g5_q104') assert.equal(q.explanation, '（2＋4）×4÷2＋4×4＝28');
      }
    }
  }
  assert.deepEqual(seen, ids);
} else {
  // Exercise the real grading endpoint with a fresh, local attempt for each candidate.
  const { createQuizHandler } = await import('../workers/quiz/handler.mjs');
  const quiz = createQuizHandler(bank);
  for (const q of bank.flat()) {
    const answer = String(q.answer);
    for (const given of q.options?.map(String) ?? [answer, '未作答']) {
      const attempt = crypto.randomUUID();
      const res = await quiz(new Request('https://test.invalid/api/quiz/answer', {
        method: 'POST', headers: { Authorization: 'Bearer ' + 'a'.repeat(48), 'Content-Type': 'application/json' },
        body: JSON.stringify({ attempt, answer: given }),
      }), {
        findSession: async () => ({ id: 'local', eligible: true }),
        consume: async (_, id) => id === attempt ? q.id : null,
      });
      assert.equal(res.status, 200, q.id);
      const result = await res.json();
      assert.equal(result.correct, given === answer, q.id);
      assert.equal(String(result.answer), answer, q.id);
    }
  }
}
console.log(target, 'catalog verified', ids.size);
