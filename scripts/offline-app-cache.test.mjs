import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { createAppWorker, offlineAppFiles, offlineAssetSizes, offlineGradeDigests, offlineScreens } from './offline-app-cache.mjs';

const origin = 'https://school.invalid/app/';
const legacy = 'kaiqiao-111111111111';
const newLegacy = 'kaiqiao-222222222222';
const failedLegacy = 'kaiqiao-333333333333';
const html = '<script type="module" src="./assets/index-abcdefgh.js"></script><link rel="stylesheet" href="./assets/index-abcdefgh.css">';
const shardNames = Array.from({ length: 6 }, (_, i) => `assets/ql-grade-${i + 1}-abcdefgh.json`);
const body = {
  'assets/index-abcdefgh.js': `import './essential-abcdefgh.js'; import("./pdf-abcdefgh.js")`,
  'assets/essential-abcdefgh.js': `export {} from "./chained-abcdefgh.js";`,
  'assets/chained-abcdefgh.js': '',
  'assets/index-abcdefgh.css': '',
  'assets/pdf-abcdefgh.js': '',
  'assets/ocr-abcdefgh.js': '',
  ...Object.fromEntries(offlineScreens.map(name => [`assets/${name}-abcdefgh.js`, ''])),
  ...Object.fromEntries(shardNames.map(name => [name, '{"items":[1,2,3]}'])),
};
const read = file => Buffer.from(body[file]);
const available = Object.keys(body);
const files = await offlineAppFiles(html, available, read);
const digests = await offlineGradeDigests(files, read);
const def = createAppWorker(html, files, digests);
const name = 'kaiqiao-' + def.version;
const key = req => new URL(typeof req === 'string' ? req : req.url, origin).href;

function testRuntime(failed = new Map()) {
  const named = new Map(), listeners = new Map();
  let claims = 0, requests = 0;
  const fetch = async request => {
    requests++;
    const file = key(request).slice(origin.length);
    const override = failed.get(file);
    if (override) return new Response(override[2] ?? 'test', {status: override[0], headers:{'content-type': override[1]}});
    const ext = file.split('.').at(-1);
    const types = { css:'text/css', js:'text/javascript', json:'application/json', webmanifest:'application/manifest+json' };
    return new Response(body[file] ?? 'test page', {headers:{'content-type': types[ext] || 'text/html'}});
  };
  const caches = {
    keys: async () => [...named.keys()],
    delete: async n => named.delete(n),
    open: async n => {
      if (!named.has(n)) named.set(n, new Map());
      const data = named.get(n);
      return {
        match: async req => data.get(key(req))?.clone(),
        put: async (req, res) => data.set(key(req), res.clone()),
        addAll: async reqs => {
          const values = await Promise.all(reqs.map(req => fetch(req)));
          if (values.some(r => !r.ok)) throw new Error('fetch failed');
          for (let i = 0; i < reqs.length; i++) data.set(key(reqs[i]), values[i]);
        },
      };
    },
  };
  const self = { registration:{scope:origin}, clients:{claim:async () => { claims++; }}, addEventListener: (e,f) => listeners.set(e,f) };
  vm.runInNewContext(def.source, { self, caches, fetch, URL, Request, Response, crypto: webcrypto, Uint8Array });
  const event = (type, opts) => new Promise((resolve, reject) => listeners.get(type)({
    ...opts,
    waitUntil: pending => Promise.resolve(pending).then(resolve, reject),
    respondWith: pending => Promise.resolve(pending).then(resolve, reject),
  }));
  return { caches, event, get claims() { return claims; }, get requests() { return requests; } };
}

test('six grade files, explicit screen entries and transitive static dependencies only', async () => {
  assert.equal(files.filter(f => f.startsWith('assets/ql-grade-')).length, 6);
  assert.ok(files.includes('assets/chained-abcdefgh.js'));
  assert.ok(!files.includes('assets/pdf-abcdefgh.js'));
  assert.ok(!files.includes('assets/ocr-abcdefgh.js'));
  const sizing = await offlineAssetSizes(files, read);
  assert.equal(sizing.files, files.length);
  assert.ok(sizing.bankGzip > 0 && sizing.bankGzip < sizing.gzip);
});
test('missing, duplicate, unknown-grade and missing page input fail closed', async () => {
  for (const [names, message] of [
    [available.filter(f => !f.includes('ql-grade-4-')), /六个年级/],
    [[...available, 'assets/ql-grade-5-ijklmnop.json'], /多个离线题包/],
    [[...available, 'assets/ql-grade-7-ijklmnop.json'], /不认识/],
    [available.filter(f => !f.includes('classroom-')), /课堂|classroom/],
    [available.filter(f => f !== 'assets/index-abcdefgh.css'), /离线入口资源/],
  ]) await assert.rejects(() => offlineAppFiles(html, names, read), message);
});
test('cache key depends on grade content, not just the app HTML', () => {
  const changed = { ...digests, ['./' + shardNames[2]]: 'a'.repeat(64) };
  assert.notEqual(createAppWorker(html, files, changed).version, def.version);
});
test('failed network install, HTML substitution and valid-type wrong body never leave ready cache', async () => {
  for (const value of [[503, 'text/plain'], [200, 'text/html'], [200, 'application/json', '[]']]) {
    const r = testRuntime(new Map([[shardNames[4], value]]));
    await (await r.caches.open(legacy)).put('./index.html', new Response('old'));
    await assert.rejects(r.event('install'));
    assert.deepEqual(await r.caches.keys(), [legacy]);
    assert.equal(r.claims, 0);
  }
});
test('activation retains exactly the last complete app version, serves six files offline and separates unrelated cache', async () => {
  const r = testRuntime();
  await (await r.caches.open(legacy)).put('./index.html', new Response('old'));
  const older = await r.caches.open(newLegacy);
  await older.put('./index.html', new Response('latest-old'));
  await older.put('./assets/entry-deadbeef.js', new Response('legacy module'));
  await r.caches.open(failedLegacy);
  await (await r.caches.open('unrelated')).put('./assets/entry-abcdabcd.js', new Response('should not be used'));
  await r.event('install');
  assert.equal(r.claims, 0);
  await r.event('activate');
  assert.equal(r.claims, 1);
  assert.deepEqual(await r.caches.keys(), [newLegacy, 'unrelated', name]);
  const request = url => new Request(new URL(url, origin));
  const before = r.requests;
  for (const file of shardNames) {
    const res = await r.event('fetch', { request:request(file) });
    assert.equal(await res.text(), body[file]);
  }
  assert.equal(await (await r.event('fetch', { request:request('assets/entry-deadbeef.js') })).text(), 'legacy module');
  assert.equal(r.requests, before);
  await r.event('fetch', { request:request('assets/entry-abcdabcd.js') });
  assert.equal(r.requests, before + 1);
});
