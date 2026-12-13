// S7：课堂改为按需加载后，离线仍能上课——在线首访后断网刷新进课堂；离线单文件版 offline.html 直接打开也能进课堂。
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { homePreview } from './home-preview.mjs';
import { readPracticeBackup } from '../src/lib/math/practice-backup.ts';

const sw = await readFile('site/www.yanghat.cn/app/sw.js', 'utf8');
const chunk = sw.match(/"\.\/(assets\/classroom-[\w-]+\.js)"/)?.[1];
assert.ok(chunk, 'SW 预缓存清单里有课堂块');
const offlineHtml = await readFile('site/www.yanghat.cn/app/offline.html', 'utf8');
assert.doesNotMatch(offlineHtml, /classroom-[\w-]+\.js/, 'offline.html 不依赖外部课堂块');
assert.doesNotMatch(offlineHtml, /<script\b[^>]*src="\.?\/?assets\//, 'offline.html 入口脚本已内嵌');

// 首次打开题库就进入按需加载的计算专练，不依赖先打开课堂。
async function checkDrill(root) {
  await root.getByRole('button', { name: '题库' }).first().click();
  await root.getByRole('button', { name: '计算专练' }).click();
  await root.getByRole('button', { name: /开始专练/ }).click();
  const quiz = root.getByRole('region', { name: '计算专练' });
  await quiz.getByLabel('填写答案').fill('999999');
  await quiz.getByRole('button', { name: '提交' }).click();
  await quiz.getByText(/正确答案/).waitFor();
  await quiz.getByRole('button', { name: '下一题' }).click();
  await quiz.getByText(/第 2\/10 题/).waitFor();
  await root.getByRole('button', { name: '首页', exact: true }).click();
}

const server = await homePreview();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const errors = [];
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(server.base + '/?practice=1');
  const frame = page.frameLocator('#practice-frame');
  await frame.getByText('练习年级', { exact: true }).waitFor();
  const app = () => page.frames().find((f) => new URL(f.url()).pathname.startsWith('/app/'));
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await app().waitForFunction(() => {
    const worker = navigator.serviceWorker.controller;
    return !!worker && new URL(worker.scriptURL).pathname === '/app/sw.js';
  });
  assert.ok(await app().evaluate(async (c) => !!(await caches.match('./' + c)), chunk), '课堂块已在 SW 缓存');
  await context.setOffline(true);
  await page.reload();
  await frame.getByText('练习年级', { exact: true }).waitFor();
  await checkDrill(frame);
  await frame.getByRole('button', { name: '课堂' }).first().click();
  await frame.getByRole('heading', { name: '互动课堂' }).waitFor();
  await context.close();
  assert.deepEqual(errors, []);
  console.log('PASS 在线首访后断网：刷新、专练答题、进课堂正常（课堂块来自 SW 预缓存）');

  const local = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const requests = [];
  const p2 = await local.newPage();
  p2.on('pageerror', (e) => errors.push(e.message));
  p2.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) requests.push(r.url()); });
  await local.route(/^https?:/, (route) => route.abort());
  await p2.goto(pathToFileURL(path.resolve('site/www.yanghat.cn/app/offline.html')).href);
  await p2.getByText('练习年级', { exact: true }).waitFor();
  await checkDrill(p2);
  await p2.getByRole('button', { name: '课堂' }).first().click();
  await p2.getByRole('heading', { name: '互动课堂' }).waitFor();
  await p2.getByRole('button', { name: '首页', exact: true }).click();
  await p2.locator('#grade').selectOption('2');
  const save = () => p2.evaluate(() => localStorage.getItem('kaiqiao.save.v1'));
  await p2.waitForFunction(() => JSON.parse(localStorage.getItem('kaiqiao.save.v1'))?.selectedGrade === 2);
  await p2.getByRole('button', { name: '学情', exact: true }).click();
  const downloading = p2.waitForEvent('download');
  await p2.getByRole('button', { name: '导出备份', exact: true }).click();
  const download = await downloading;
  const file = await download.path();
  const raw = await readFile(file, 'utf8');
  assert.equal(JSON.parse(raw).version, 2);
  assert.equal(readPracticeBackup(raw).data.selectedGrade, 2);

  await p2.getByRole('button', { name: '首页', exact: true }).click();
  await p2.locator('#grade').selectOption('4');
  await p2.waitForFunction(() => JSON.parse(localStorage.getItem('kaiqiao.save.v1'))?.selectedGrade === 4);
  const before = await save();
  await p2.getByRole('button', { name: '学情', exact: true }).click();
  await p2.getByLabel('选择备份文件').setInputFiles(file);
  await p2.getByRole('button', { name: '确认替换并恢复' }).click();
  await p2.getByRole('dialog').getByRole('button', { name: '取消', exact: true }).click();
  assert.equal(await save(), before);
  await p2.getByRole('button', { name: '确认替换并恢复' }).click();
  await p2.getByRole('dialog').getByRole('button', { name: '确认导入', exact: true }).click();
  await p2.getByText('已恢复学习记录。', { exact: true }).waitFor();
  assert.equal(JSON.parse(await save()).selectedGrade, 2);
  assert.equal(JSON.parse(await save()).archiveEpoch, 1);
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  await local.close();
  console.log('PASS 离线单文件版 offline.html（file://）专练答题、进入课堂、导出 V2、取消、确认恢复，全程无网络请求');
} finally { await browser.close(); await server.close(); }
