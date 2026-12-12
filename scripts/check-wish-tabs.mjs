// 同一浏览器上下文里的两个标签页：旧页申请、确认、退回都不能假成功，也不能写出第二张券。
// 再跑一轮删掉 navigator.locks 的页面，确认没有 Web Locks 时仍靠写入前重读原文拒绝旧页。
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { SAVE_KEY, emptyPersist } from '../src/lib/math/save.ts';
import { addWish, requestWish } from '../src/lib/math/wishes.ts';

function solveAdult(text) {
  const cleaned = text.replace(/[=＝？?\s]/g, '');
  const match = cleaned.match(/^(-?\d+)([×x*＋+－\-−÷/])(-?\d+)$/);
  if (!match) throw new Error(`无法计算大人题：${text}`);
  const a = Number(match[1]);
  const b = Number(match[3]);
  if ('×x*'.includes(match[2])) return a * b;
  if (match[2] === '+' || match[2] === '＋') return a + b;
  if (match[2] === '-' || match[2] === '－' || match[2] === '−') return a - b;
  return Math.trunc(a / b);
}

function freshSave() {
  const save = emptyPersist();
  save.wishes = addWish({ ...save.wishes, balance: 6, weeklyLimit: 2 }, '一起读书', 3);
  return save;
}

function pendingSave() {
  const save = freshSave();
  save.wishes = requestWish(save.wishes, save.wishes.wishes[0].id, '2026-12-07');
  return save;
}

async function openContext(browser, base, save, noLocks) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', locale: 'zh-CN' });
  await context.addInitScript(({ key, raw, dropLocks }) => {
    localStorage.setItem(key, raw);
    if (!dropLocks) return;
    try { delete navigator.locks; } catch { /* 原型上的 getter 删不掉 */ }
    try { Object.defineProperty(navigator, 'locks', { configurable: true, get: () => undefined }); } catch { /* 已经盖住 */ }
  }, { key: SAVE_KEY, raw: JSON.stringify(save), dropLocks: noLocks });
  await context.route('**/*', (route) => {
    const url = route.request().url();
    if (url.startsWith(base) && new URL(url).pathname === '/e') return route.fulfill({ status: 204, body: '' });
    if (url.startsWith(base) || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    return route.abort();
  });
  const open = async () => {
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(base);
    await page.getByText('我的进步与心愿', { exact: true }).click();
    await page.getByRole('heading', { name: '愿望' }).waitFor();
    return page;
  };
  return { context, open };
}

async function wishesOf(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)).wishes, SAVE_KEY);
}

async function enterParent(page) {
  await page.getByRole('button', { name: '家长区' }).click();
  const text = await page.locator('.parent-question').innerText();
  await page.getByLabel('答案').fill(String(solveAdult(text)));
  await page.getByRole('button', { name: '进去' }).click();
  await page.getByRole('heading', { name: '家长区' }).waitFor();
}

async function runPair(browser, base, noLocks, ok) {
  const label = noLocks ? '无 Web Locks' : '有 Web Locks';
  {
    const { context, open } = await openContext(browser, base, freshSave(), noLocks);
    try {
      const [pageA, pageB] = [await open(), await open()];
      if (noLocks) assert.equal(await pageA.evaluate(() => navigator.locks), undefined);
      await pageA.getByRole('button', { name: '换这个' }).click();
      await pageA.getByRole('button', { name: '待家长确认' }).waitFor();
      await pageA.locator('.wish-card .wish-notice').filter({ hasText: '已经告诉爸爸妈妈啦' }).waitFor();
      await pageB.getByRole('button', { name: '换这个' }).click();
      await pageB.locator('.wish-card .wish-notice').filter({ hasText: '请刷新后继续' }).waitFor();
      assert.doesNotMatch(await pageB.locator('.wish-card .wish-notice').innerText(), /已经告诉爸爸妈妈啦/);
      const wishes = await wishesOf(pageA);
      assert.equal(wishes.pending.length, 1);
      assert.equal(wishes.balance, 3);
      ok(`${label}：旧页再次申请被拒绝，没有第二张待确认券`);
    } finally { await context.close(); }
  }
  {
    const { context, open } = await openContext(browser, base, pendingSave(), noLocks);
    try {
      const [pageA, pageB] = [await open(), await open()];
      await enterParent(pageA);
      await enterParent(pageB);
      await pageA.getByRole('button', { name: '已兑现' }).click();
      await pageA.locator('.parent-panel .wish-notice').filter({ hasText: '已确认兑现。' }).waitFor();
      await pageB.getByRole('button', { name: '已兑现' }).click();
      await pageB.locator('.parent-panel .wish-notice').filter({ hasText: '请刷新后继续' }).waitFor();
      assert.doesNotMatch(await pageB.locator('.parent-panel .wish-notice').innerText(), /已确认兑现/);
      const wishes = await wishesOf(pageA);
      assert.equal(wishes.pending.length, 0);
      assert.equal(wishes.balance, 3);
      assert.equal(wishes.redeemedThisWeek, 1);
      ok(`${label}：旧页确认被拒绝，没有假成功`);
    } finally { await context.close(); }
  }
  {
    const { context, open } = await openContext(browser, base, pendingSave(), noLocks);
    try {
      const [pageA, pageB] = [await open(), await open()];
      await enterParent(pageA);
      await enterParent(pageB);
      await pageA.getByRole('button', { name: '这次先不' }).click();
      await pageB.getByRole('button', { name: '这次先不' }).click();
      await pageA.getByRole('button', { name: '退回' }).click();
      await pageA.locator('.parent-panel .wish-notice').filter({ hasText: '已退回，灯还给孩子了。' }).waitFor();
      await pageB.getByRole('button', { name: '退回' }).click();
      await pageB.locator('.parent-panel .wish-notice').filter({ hasText: '请刷新后继续' }).waitFor();
      assert.doesNotMatch(await pageB.locator('.parent-panel .wish-notice').innerText(), /已退回/);
      const wishes = await wishesOf(pageA);
      assert.equal(wishes.pending.length, 0);
      assert.equal(wishes.balance, 6);
      assert.equal(wishes.parentNote, '');
      ok(`${label}：旧页退回被拒绝，余额只退一次`);
    } finally { await context.close(); }
  }
}

export async function runWishTabs(browser, base) {
  let passed = 0;
  const ok = (name) => { passed += 1; console.log(`✓ ${name}`); };
  await runPair(browser, base, false, ok);
  await runPair(browser, base, true, ok);
  return passed;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { preview } = await import('vite');
  const { chromium } = await import('playwright');
  const server = await preview({ preview: { host: '127.0.0.1', port: 0, strictPort: false }, logLevel: 'error' });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  try {
    const passed = await runWishTabs(browser, server.resolvedUrls.local[0]);
    console.log(`跨标签页愿望：${passed} 通过`);
  } finally {
    await browser.close();
    await server.close();
  }
}
