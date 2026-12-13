import { spawnSync } from 'node:child_process';
import { readdir, readFile, writeFile, rm, cp } from 'node:fs/promises';
import path from 'node:path';
import { createAppWorker, gradeAsset, offlineAppFiles, offlineAssetSizes, offlineGradeDigests, offlineScreens, screenAsset } from './offline-app-cache.mjs';

const html = await readFile('dist/index.html', 'utf8');
const allFiles = (await readdir('dist/assets')).map(name => `assets/${name}`);
const asset = file => readFile(path.join('dist', file));
const files = await offlineAppFiles(html, allFiles, asset);
const { version, source: worker } = createAppWorker(html, files, await offlineGradeDigests(files, asset));
console.log('Offline precache assets: ' + JSON.stringify(await offlineAssetSizes(files, asset)));
await writeFile('dist/sw.js', worker);

// 离线单文件版另行构建：课堂改为静态导入（KAIQIAO_SINGLE_FILE），入口脚本内嵌后一个文件即可上课。
const single = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--logLevel', 'warn'], { env: { ...process.env, KAIQIAO_SINGLE_FILE: '1' }, stdio: 'inherit' });
if (single.status !== 0) throw new Error('离线单文件版构建失败');
const singleHtml = await readFile('dist-single/index.html', 'utf8');
const singleFiles = (await readdir('dist-single/assets')).map((name) => `assets/${name}`);
if (singleFiles.some(file => gradeAsset.test(file) || offlineScreens.some(screen => screenAsset(file, screen)))) {
  throw new Error('离线单文件版不应拆出页面入口块或年级题包');
}
const singleEntry = singleFiles.filter((f) => [...singleHtml.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+)"/g)].some((m) => m[1] === f));
let offline = singleHtml.replace(/<link[^>]+rel="manifest"[^>]*>/g, '');
for (const file of singleEntry) {
  if (file.endsWith('.js')) {
    const code = (await readFile(path.join('dist-single', file), 'utf8')).replace(/<\/script/gi, '<\\/script');
    const tag = new RegExp(`<script\\b[^>]*src="\\.?/?${file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*><\\/script>`);
    offline = offline.replace(tag, () => `<script type="module">${code}</script>`);
  } else if (file.endsWith('.css')) {
    const css = await readFile(path.join('dist-single', file), 'utf8');
    offline = offline.replace(/<link[^>]+rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`);
  }
}
if (/<script\b[^>]*src="\.?\/?assets\//.test(offline)) throw new Error('offline.html 仍引用外部入口脚本');
await rm('dist-single', { recursive: true, force: true });
await writeFile('dist/offline.html', offline);
await rm('docs', { recursive: true, force: true });
await cp('dist', 'docs', { recursive: true });
console.log(`Release ready: docs/ and docs/offline.html (${version})`);
await import('./sync-app-to-site.mjs');
const { writeManifest } = await import('./build-manifest.mjs');
const manifest = writeManifest(process.cwd());
console.log(`Build manifest: site/build-manifest.json (source ${manifest.files.source} files, output ${manifest.files.output} files, switches ${JSON.stringify(manifest.switches)})`);
