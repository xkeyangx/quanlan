// Compare the same checked-in user paths on a baseline release and this local release.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { homePreview } from './home-preview.mjs';

const current = path.resolve('site/www.yanghat.cn');
const baseline = process.argv[2] && path.resolve(process.argv[2]);
const viewports = [{ width: 390, height: 844 }, { width: 1280, height: 900 }];
const routes = ['classroom', 'taxonomy-bank', 'calc-drill', 'print-panels', 'learning', 'report'];
const routesAsset = name => routes.find(route => name.startsWith(route + '-'));
const open = {
  learning: async p => {
    await p.locator('#grade').selectOption('3');
    await open.classroom(p);
    await p.getByRole('button', { name: '进入理解实验室', exact: true }).click();
    await p.getByRole('heading', { name: '数学，自己想明白。' }).waitFor();
    await p.getByRole('button', { name: '从分数小实验开始' }).click();
    await p.getByRole('button', { name: '单元自测 · 12 题' }).waitFor();
  },
  report: async p => {
    await p.getByRole('button', { name: '学情', exact: true }).first().click();
    await p.getByRole('heading', { name: '学习小结' }).waitFor();
    await p.getByRole('button', { name: '导出备份', exact: true }).waitFor();
    await p.getByRole('heading', { name: '知识单元学习记录' }).waitFor();
  },
  classroom: async p => {
    await p.getByRole('button', { name: '课堂', exact: true }).first().click();
    await p.getByRole('heading', { name: '互动课堂' }).waitFor();
  },
  'taxonomy-bank': async p => {
    await p.getByRole('button', { name: '题库', exact: true }).first().click();
    await p.getByLabel('搜索图谱单元或知识点').waitFor();
  },
  'calc-drill': async p => {
    await p.getByRole('button', { name: '题库', exact: true }).first().click();
    await p.getByRole('button', { name: '计算专练' }).click();
    await p.getByRole('button', { name: /开始专练/ }).click();
    await p.getByRole('region', { name: '计算专练' }).getByLabel('填写答案').waitFor();
  },
  'print-panels': async p => {
    await p.getByRole('button', { name: '题库', exact: true }).first().click();
    await p.getByRole('button', { name: '题卡打印' }).click();
    await p.locator('.sheet-preview').waitFor();
    const card = p.locator('.sheet-preview');
    assert.equal(await card.locator('.sheet-questions .sheet-item').count(), 20);
    assert.equal(await card.locator('.sheet-questions .sheet-id').innerText(), await card.locator('.sheet-answers .sheet-id').innerText());
  },
};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
async function managed(root, fn) {
  const server = await homePreview(root);
  try { return await fn(server.base); } finally { await server.close(); }
}
async function testRequests(root, verify) {
  return managed(root, async base => {
    const out = [];
    for (const viewport of viewports) for (const name of routes) {
      const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
      try {
        const p = await context.newPage();
        const assets = new Set(), errors = [], unavailable = [];
        await context.route(/^https?:/, r => r.request().url().startsWith(base + '/') ? r.continue() : r.abort());
        p.on('request', r => {
          const hit = new URL(r.url()).pathname.match(/^\/app\/assets\/([^/]+\.(?:js|css))$/);
          if (hit) assets.add(hit[1]);
        });
        p.on('pageerror', e => errors.push(e.message));
        p.on('response', r => { if (r.url().includes('/assets/') && r.status() >= 400) unavailable.push(r.url()); });
        p.setDefaultTimeout(10000);
        await p.goto(base + '/?practice=1');
        const app = p.frameLocator('#practice-frame');
        await app.getByText('练习年级', { exact: true }).waitFor();
        const before = new Set(assets);
        assert.ok([...before].every(file => !routesAsset(file)));
        await open[name](app);
        const added = [...assets].filter(file => !before.has(file)).sort();
        const partitions = [...new Set(added.map(routesAsset).filter(Boolean))].sort();
        if (verify) {
          assert.ok(partitions.includes(name), `no own entry for ${name}: ${added.join(', ')}`);
          if (name !== 'classroom' && name !== 'learning') assert.ok(!partitions.includes('classroom'), `classroom loaded for ${name}`);
          if (name !== 'print-panels') assert.ok(!partitions.includes('print-panels'), `print code loaded for ${name}`);
        }
        assert.deepEqual(errors, []);
        assert.deepEqual(unavailable, []);
        let raw = 0, gzip = 0;
        for (const file of added) {
          const bytes = await readFile(path.join(root, 'app/assets', file));
          raw += bytes.length;
          gzip += gzipSync(bytes, { level: 9 }).length;
        }
        out.push({ viewport, route: name, raw, gzip, files: added });
      } finally { await context.close(); }
    }
    return out;
  });
}

async function testOffline() {
  const log = [];
  await managed(current, async base => {
    for (const mode of ['sw-offline', 'file-offline']) {
      const context = await browser.newContext({ viewport: viewports[0] });
      try {
        await context.route(/^https?:/, r => r.request().url().startsWith(base + '/') ? r.continue() : r.abort());
        const p = await context.newPage();
        const errors = [], unexpected = [];
        p.on('pageerror', e => errors.push(e.message));
        p.on('request', r => { if (mode === 'file-offline' && /^https?:/.test(r.url())) unexpected.push(r.url()); });
        const url = mode === 'sw-offline' ? base + '/?practice=1' : pathToFileURL(path.join(current, 'app/offline.html')).href;
        await p.goto(url);
        const app = mode === 'sw-offline' ? p.frameLocator('#practice-frame') : p;
        await app.getByText('练习年级', { exact: true }).waitFor();
        if (mode === 'sw-offline') {
          await p.waitForFunction(() => !!navigator.serviceWorker.controller);
          const appPage = p.frames().find(f => new URL(f.url()).pathname.startsWith('/app/'));
          // The root worker may briefly control the frame before the app worker claims it.
          const activeCache = (await readFile(path.join(current, 'app/sw.js'), 'utf8')).match(/const CACHE = '([^']+)'/)?.[1];
          assert.ok(activeCache);
          await appPage.waitForFunction(() => {
            const worker = navigator.serviceWorker.controller;
            return !!worker && new URL(worker.scriptURL).pathname === '/app/sw.js';
          });
          // Poll asynchronous CacheStorage results explicitly; an unresolved Promise is not readiness.
          const deadline = Date.now() + 10000;
          let files = null;
          const hasMarker = activeCache.startsWith('kaiqiao-r6');
          while (files === null && Date.now() < deadline) {
            files = await appPage.evaluate(async ({ cacheName, hasMarker }) => {
              if (!await caches.has(cacheName)) return null;
              const cache = await caches.open(cacheName);
              if (!await cache.match(hasMarker ? './__offline_ready_v2__' : './index.html')) return null;
              return (await cache.keys()).map(req => new URL(req.url).pathname.split('/').at(-1));
            }, { cacheName: activeCache, hasMarker });
            if (files === null) await new Promise(resolve => setTimeout(resolve, 50));
          }
          assert.ok(files, '应用离线缓存尚未安装完整');
          for (const name of routes) assert.ok(files.some(file => file.startsWith(name + '-') && file.endsWith('.js')), name);
          if (hasMarker) {
            const grades = files.map(file => file.match(/^ql-grade-([1-6])-[\w-]+\.json$/)?.[1]).filter(Boolean).sort();
            assert.deepEqual(grades, ['1', '2', '3', '4', '5', '6']);
          }
          assert.ok(!files.some(file => /pdf|mammoth|tesseract/i.test(file)), 'large import jobs must remain optional');
          await context.setOffline(true);
          await p.reload();
        }
        for (const name of routes) {
          await open[name](app);
          await app.getByRole('button', { name: '首页', exact: true }).first().click();
        }
        assert.deepEqual(errors, []);
        assert.deepEqual(unexpected, []);
        log.push({ mode, routes, errors });
      } finally { await context.close(); }
    }
  });
  return log;
}
try {
  const after = await testRequests(current, true);
  const before = baseline ? await testRequests(baseline, false) : null;
  const offline = await testOffline();
  console.log(JSON.stringify({ before, after, offline }, null, 2));
} finally { await browser.close(); }
