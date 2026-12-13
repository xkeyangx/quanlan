// Run after npm run release. Check the active release, not old files kept for previous tabs.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { questionSource } from '../src/lib/lesson/question-source.ts';

const read = name => readFileSync(name, 'utf8');
const hash = (body, encoding = 'hex') => createHash('sha256').update(body).digest(encoding);
const site = 'site/www.yanghat.cn/app/';
const sw = read(site + 'sw.js');
const cached = JSON.parse(sw.match(/^const ASSETS = (.+);$/m)[1]);
const digests = JSON.parse(sw.match(/^const DIGESTS = (.+);$/m)[1]);
const emitted = readdirSync('dist/assets').filter(f => f.startsWith('ql-grade-'));
const inCache = cached.filter(name => name.includes('/ql-grade-'));
assert.equal(emitted.length, 6);
assert.deepEqual([...inCache].sort(), emitted.map(f => './assets/' + f).sort());
assert.deepEqual(Object.keys(digests).sort(), [...inCache].sort());
assert.doesNotMatch(read(site + 'offline.html'), /ql-grade-\d+-[\w-]+\.json/);
const runtime = cached.filter(name => name.endsWith('.js')).map(name => read(site + name)).join('\n');
const report = [];
for (let g = 1; g <= 6; g++) {
  const file = emitted.find(f => f.startsWith('ql-grade-' + g + '-'));
  assert.ok(file, 'missing grade ' + g);
  const payload = read('dist/assets/' + file);
  assert.equal(hash(read(site + 'assets/' + file)), hash(payload));
  assert.equal(hash(payload), digests['./assets/' + file]);
  assert.ok(runtime.includes(file) && runtime.includes('sha256-' + hash(payload, 'base64')));
  // Derive a second partition independently, directly from the authoritative JSON.
  const original = JSON.parse(read('src/lib/lesson/own/own-grade' + g + '-questions.json'));
  const first = new Map();
  for (const q of original) if (!first.has(q.point_id)) first.set(q.point_id, q);
  const rest = original.filter(q => first.get(q.point_id) !== q);
  assert.deepEqual(questionSource[g - 1].first, [...first.values()]);
  assert.deepEqual(questionSource[g - 1].remaining, rest);
  assert.equal(hash(payload), hash(JSON.stringify(rest)));
  for (const q of first.values()) assert.ok(runtime.includes(q.id), 'missing diagnostic: ' + q.id);
  // upper-related.ts 使用 009 的三个 ID 筛选面积题；只是 ID，不是题面。
  for (const q of rest) assert.ok(!runtime.includes(q.id) || q.point_id === 'own_g4_009',
    'deferred payload leaked into static JS: ' + q.id);
  report.push({ grade: g, file, first: first.size, remaining: rest.length,
    raw: Buffer.byteLength(payload), gzip: gzipSync(payload,{level:9}).length, sha256: hash(payload) });
}
assert.equal(report.reduce((n, row) => n + row.first, 0), 428);
assert.equal(report.reduce((n, row) => n + row.remaining, 0), 1284);
console.log(JSON.stringify(report, null, 2));
