import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initialAssets } from './bundle-size.mjs';
const budget = JSON.parse(readFileSync('scripts/bundle-budget.json', 'utf8'));
test('练习应用首屏 JS/CSS 不超过体积上限（原始与 gzip）', () => {
  const now = initialAssets();
  for (const kind of ['js', 'css']) for (const unit of ['raw', 'gzip']) {
    assert.ok(now[kind][unit] <= budget.limit[kind][unit], `${kind} ${unit} ${now[kind][unit]} > 上限 ${budget.limit[kind][unit]}`);
  }
});
test('上限只比最近基线多留约 3%，不是摆设', () => {
  const latest = Object.values(budget.baseline).at(-1);
  for (const kind of ['js', 'css']) for (const unit of ['raw', 'gzip']) {
    const ratio = budget.limit[kind][unit] / latest[kind][unit];
    assert.ok(ratio > 1 && ratio <= 1.04, `${kind} ${unit} 余量 ${ratio}`);
  }
});
test('统计包含入口和预加载块', () => {
  const site = initialAssets();
  assert.ok(site.files.js.length > 0 && site.files.js.every((f) => f.startsWith('assets/')));
});


test('讲解视频样式随课堂加载并保留在离线单文件', () => {
  const root = 'site/www.yanghat.cn/app';
  const { files } = initialAssets(root);
  const selector = /\.lesson-video-player\b/;
  for (const name of files.css) assert.doesNotMatch(readFileSync(root + '/' + name, 'utf8'), selector);
  const sw = readFileSync(root + '/sw.js', 'utf8');
  const classroom = sw.match(/"\.\/(assets\/classroom-[\w-]+\.css)"/)?.[1];
  assert.ok(classroom, 'SW 预缓存清单里有课堂样式');
  assert.match(readFileSync(root + '/' + classroom, 'utf8'), selector);
  const offline = readFileSync(root + '/offline.html', 'utf8');
  assert.ok([...offline.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].some((match) => selector.test(match[1])));
});
