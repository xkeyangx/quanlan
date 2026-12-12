import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { emptyPersist, SAVE_KEY } from '../src/lib/math/save.ts';
import { emptyReview, enqueueReview, REVIEW_CONTENT_KEY, REVIEW_SCHEDULE_KEY } from '../src/lib/math/review.ts';

let vite, browser, base;
before(async () => {
  vite = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false } });
  await vite.listen();
  base = vite.resolvedUrls.local[0];
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
});
after(async () => {
  await browser?.close();
  await vite?.close();
});

async function newPage(t) {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  t.after(() => page.context().close());
  await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
  return page;
}

const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
const badges = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('quanlan-exploration-badges-v1') ?? '[]'));
async function classroom(page) {
  await page.goto(`${base}?grade=5`);
  await button(page, '课堂').first().click();
  return page.getByRole('group', { name: '学科' });
}

test('课堂仅有数学和 AI 科学小实验两个学科入口，原分组都可进入', async t => {
  const page = await newPage(t);
  const subjects = await classroom(page);
  await subjects.waitFor();
  assert.deepEqual(await subjects.getByRole('button').allInnerTexts(), ['数学', 'AI 科学小实验']);
  await button(subjects, 'AI 科学小实验').press('Enter');
  await page.getByRole('heading', { name: 'AI 科学小实验', exact: true, level: 1 }).waitFor();
  assert.equal(await button(subjects, 'AI 科学小实验').getAttribute('aria-pressed'), 'true');
  for (const [group, count] of [['#field-ai [data-lab]', 7], ['#field-extra [data-lab]', 3], ['#field-course [data-course]', 11]]) {
    assert.equal(await page.locator(group).count(), count, group);
  }
  await button(subjects, '数学').press('Space');
  await page.getByRole('heading', { name: '互动课堂', exact: true }).waitFor();
});

test('统计实验让读屏继续读出原猜测，并提示重试', async t => {
  const page = await newPage(t);
  await button(await classroom(page), 'AI 科学小实验').click();
  await button(page, /会偏心的统计员/).click();
  await button(page, '足球').click();
  await button(page, '补上跳绳组的票').click();
  await button(page, '补上最后一组票').click();
  await button(page, '同学换了喜好').click();
  const lab = page.locator('.explore-work');
  assert.match(await lab.locator('[aria-live="polite"]').innerText(), /你刚才猜「足球」。/);
  await lab.getByRole('status').filter({ hasText: '同学没有改票' }).waitFor();
  assert.deepEqual(await badges(page), []);
  await button(page, '第一次只看了一组').click();
  await lab.getByText('获得「火眼金睛」徽章').waitFor();
  assert.deepEqual(await badges(page), ['sample']);
});

for (const [id, title, wrong, right, sliderKey, badge] of [
  ['heat', /热沿哪条路走得快/, '木棒', '金属棒', 'End', '热传导观察员'],
  ['contour', /给小山画地图/, '变大', '变小', 'ArrowRight', '地形观察员'],
]) {
  test(`${id} 实验完成观察且选对才发徽章`, async t => {
    const page = await newPage(t);
    await button(await classroom(page), 'AI 科学小实验').click();
    if (id === 'heat') await button(page, title).getByText(/比一比金属棒和木棒谁传热快/).waitFor();
    await button(page, title).click();
    await button(page, wrong).click();
    assert.equal(await button(page, '记录观察').count(), 0);
    await page.getByRole('slider').press(sliderKey);
    assert.deepEqual(await badges(page), []);
    await button(page, '记录观察').click();
    await page.locator('.explore-work').getByRole('status').filter({ hasText: '选一选，再记录。' }).waitFor();
    assert.deepEqual(await badges(page), []);
    await button(page, right).click();
    await button(page, '记录观察').click();
    await page.getByText(`获得「${badge}」徽章`).waitFor();
    assert.deepEqual(await badges(page), [id]);
  });
}

test('数字键盘保留按钮的 Enter 和空格行为及物理键盘快捷键', async t => {
  const page = await newPage(t);
  const question = { chapterId: 'warmup', prompt: '23 ÷ 3 = ?', given: '0', answer: '7余2', explain: '三七二十一，还余二。', mode: 'keypad', keypad: 'remainder', at: Date.now() };
  const review = enqueueReview(emptyReview(), question, Date.now() - 86400000);
  await page.addInitScript(entries => {
    for (const [key, value] of entries) localStorage.setItem(key, JSON.stringify(value));
  }, [[SAVE_KEY, { ...emptyPersist(), selectedGrade: 3, muted: true }], [REVIEW_CONTENT_KEY, review.content], [REVIEW_SCHEDULE_KEY, review.schedule]]);
  await page.goto(base);
  await button(page, '错题本').first().click();
  await button(page, '开始今日复习').click();
  const keys = page.getByRole('group', { name: '数字键盘' });
  const answer = page.locator('#answer-display');
  await button(keys, '7').press('Enter');
  assert.equal(await answer.innerText(), '7');
  await button(keys, '2').press('Space');
  await button(keys, '删除').press('Enter');
  assert.equal(await answer.innerText(), '7');
  await page.keyboard.press('r');
  await page.keyboard.press('2');
  assert.equal(await answer.innerText(), '7余2');
  await button(keys, '3').press('Enter');
  assert.equal(await answer.innerText(), '7余23');
  await button(keys, '删除').press('Enter');
  await page.locator('.question-prompt').click();
  await page.keyboard.press('Enter');
  await page.getByText('答对了，想得很棒！').waitFor();
});
