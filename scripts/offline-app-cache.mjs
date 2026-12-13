import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

export const offlineScreens = ['classroom', 'taxonomy-bank', 'calc-drill', 'print-panels', 'learning', 'report'];
export const screenAsset = (file, screen) => new RegExp(`^assets/${screen}-[\\w-]+\\.(?:js|css)$`).test(file);
export const gradeAsset = /^assets\/ql-grade-([1-6])-[\w-]+\.json$/;
const localAsset = /^assets\/[\w.-]+\.(?:js|css|json)$/;

export async function offlineAppFiles(html, allFiles, readAsset) {
  const names = new Set(allFiles);
  const entryFiles = Array.from(new Set(Array.from(html.matchAll(/(?:src|href)=["']\.\/(assets\/[^"']+)["']/g), ([, file]) => file).filter(file => localAsset.test(file))));
  if (!entryFiles.some(file => file.endsWith('.js'))) throw new Error('找不到离线应用入口脚本');
  for (const asset of entryFiles) if (!names.has(asset)) throw new Error(`缺少离线入口资源：${asset}`);
  const seeds = allFiles.filter(file => offlineScreens.some(screen => screenAsset(file, screen)));
  for (const screen of offlineScreens) {
    if (!seeds.some(file => screenAsset(file, screen) && file.endsWith('.js'))) throw new Error(`缺少离线页面脚本：${screen}`);
  }
  const shards = new Map();
  for (const file of allFiles) {
    if (!file.startsWith('assets/ql-grade-')) continue;
    const match = file.match(gradeAsset);
    if (!match) throw new Error(`不认识的年级题包：${file}`);
    const grade = Number(match[1]);
    if (shards.has(grade)) throw new Error(`同年级产生了多个离线题包：${grade}`);
    shards.set(grade, file);
  }
  if (shards.size !== 6) throw new Error(`离线题包应覆盖六个年级，实际 ${shards.size} 个`);
  const files = new Set([...entryFiles, ...seeds, ...Array.from(shards.values())]);
  // Only follow static imports: PDF, OCR and other optional dynamic modules stay on demand.
  for (const file of files) {
    if (!file.endsWith('.js')) continue;
    const code = String(await readAsset(file));
    for (const [, dep] of code.matchAll(/(?:\bfrom|\bimport)\s*["']\.\/([\w.-]+\.(?:js|css))["']/g)) {
      const ref = 'assets/' + dep;
      if (names.has(ref)) files.add(ref);
    }
  }
  return [...files].sort();
}

export async function offlineAssetSizes(files, readAsset) {
  let raw = 0, gzip = 0, bankGzip = 0;
  for (const file of files) {
    const data = await readAsset(file);
    const size = gzipSync(data, { level: 9 }).length;
    raw += data.length;
    gzip += size;
    if (gradeAsset.test(file)) bankGzip += size;
  }
  return { files: files.length, raw, gzip, bankGzip };
}

export async function offlineGradeDigests(files, readAsset) {
  const entries = await Promise.all(files.filter(file => gradeAsset.test(file)).map(async file =>
    ['./' + file, createHash('sha256').update(await readAsset(file)).digest('hex')]));
  return Object.fromEntries(entries);
}

function workerSource(cache, assets, digests) {
  return `const CACHE = '${cache}';
const ASSETS = ${JSON.stringify(assets)};
const DIGESTS = ${JSON.stringify(digests)};
const READY = './__offline_ready_v2__';
const IS_APP_CACHE = /^kaiqiao-(?:r6)?[a-f0-9]{12}(?:-[A-Za-z0-9_-]+)?$/;
const VERSIONED = /^assets\\/[\\w-]+-[\\w-]{8,}\\.(?:js|css|json)$/;

function expectedType(asset) {
  if (asset === './' || asset.endsWith('.html')) return /^text\\/html(?:;|$)/i;
  if (asset.endsWith('.js')) return /^(?:application|text)\\/(?:javascript|ecmascript)(?:;|$)/i;
  if (asset.endsWith('.css')) return /^text\\/css(?:;|$)/i;
  if (asset.endsWith('.json')) return /^application\\/json(?:;|$)/i;
  if (asset.endsWith('.webmanifest')) return /^application\\/(?:manifest\\+json|json)(?:;|$)/i;
  return null;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      await cache.addAll(ASSETS.map(asset => new Request(new URL(asset, self.registration.scope), { cache: 'reload' })));
      // A Pages fallback may return HTTP 200 HTML for a missing asset. Do not activate that build.
      for (const asset of ASSETS) {
        const response = await cache.match(asset);
        const type = expectedType(asset);
        if (!response || !response.ok || (type && !type.test(response.headers.get('content-type') || ''))) {
          throw new Error('离线资源未就绪：' + asset);
        }
        const expected = DIGESTS[asset];
        if (expected) {
          const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await response.arrayBuffer()));
          const actual = Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('');
          if (actual !== expected) throw new Error('离线题库校验失败：' + asset);
        }
      }
      await cache.put(READY, new Response('ok'));
    } catch (error) {
      // This cache is versioned by the worker policy and its hashed assets; never drop an old build.
      await caches.delete(CACHE);
      throw error;
    }
  })());
});
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

async function isComplete(name) {
  const cache = await caches.open(name);
  if (name.startsWith('kaiqiao-r6')) return !!(await cache.match(READY));
  // Existing versions used a single atomic addAll without a readiness marker.
  return !!(await cache.match('./index.html'));
}
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const previous = (await caches.keys()).filter(key => IS_APP_CACHE.test(key) && key !== CACHE);
    const complete = (await Promise.all(previous.map(async name => [name, await isComplete(name)]))).filter(([, ok]) => ok).map(([name]) => name);
    const keep = complete.at(-1);
    await Promise.all(previous.filter(name => name !== keep).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope) || request.headers.has('range')) return;
  const relative = request.url.slice(self.registration.scope.length);
  event.respondWith((async () => {
    const current = await caches.open(CACHE);
    if (request.mode === 'navigate') {
      const hit = await current.match('./') || await current.match('./index.html');
      // A redirect-followed response cannot be returned directly for a navigation.
      return hit ? new Response(hit.body, { status: hit.status, statusText: hit.statusText, headers: hit.headers }) : fetch(request);
    }
    const found = await current.match(request);
    if (found) return found;
    // After a deliberate update, an already-open tab may ask for an older hashed module.
    // Never substitute unversioned data, videos, or a cache from another scope.
    if (VERSIONED.test(relative)) {
      for (const name of (await caches.keys()).reverse()) {
        if (name === CACHE || !IS_APP_CACHE.test(name) || !await isComplete(name)) continue;
        const previous = await caches.open(name);
        const hit = await previous.match(request);
        if (hit) return hit;
      }
    }
    return fetch(request);
  })());
});
`;
}

export function createAppWorker(html, files, digests) {
  const assets = ['./', './index.html', './manifest.webmanifest', ...files.map(file => './' + file)];
  const basis = workerSource('placeholder', assets, digests);
  const version = 'r6' + createHash('sha256').update(html).update(basis).digest('hex').slice(0,12);
  return { version, assets, source: workerSource('kaiqiao-' + version, assets, digests) };
}
