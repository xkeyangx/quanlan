'use strict';

// practice=1 时首页只内嵌练习，不跑门面动效。
if (new URLSearchParams(location.search).get('practice') !== '1') {
// The main site stays useful without JavaScript. Enhancements are enabled here.
const menuToggle = document.querySelector('.menu-toggle');
const mobileMenu = document.querySelector('#mobile-menu');
const mobileBreakpoint = window.matchMedia('(max-width: 640px)');
if (menuToggle && mobileMenu) {
  menuToggle.hidden = false;
  function setMenu(open) {
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? '关闭导航菜单' : '打开导航菜单');
    mobileMenu.hidden = !open;
  }
  menuToggle.addEventListener('click', () => setMenu(menuToggle.getAttribute('aria-expanded') !== 'true'));
  mobileMenu.addEventListener('click', (event) => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !mobileMenu.hidden) {
      setMenu(false);
      menuToggle.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (!mobileMenu.hidden && !event.target.closest('.site-header')) setMenu(false);
  });
  function checkBreakpoint(event) { if (!event.matches) setMenu(false); }
  if (mobileBreakpoint.addEventListener) mobileBreakpoint.addEventListener('change', checkBreakpoint);
  else mobileBreakpoint.addListener(checkBreakpoint);
}

const next = document.querySelector('#demo-next');
if (next && ["#demo-answer", ".equation", "#demo-explanation", "#demo-button-label", "#left-count-label", "#right-count-label", "#counting-description", "#demo-progress"].every(selector => document.querySelector(selector)) && document.querySelectorAll("[data-token]").length === 5) {
  const answer = document.querySelector('#demo-answer');
  const equation = document.querySelector('.equation');
  const explanation = document.querySelector('#demo-explanation');
  const label = document.querySelector('#demo-button-label');
  const leftCount = document.querySelector('#left-count-label');
  const rightCount = document.querySelector('#right-count-label');
  const description = document.querySelector('#counting-description');
  const progress = document.querySelector('#demo-progress');
  const tokens = [...document.querySelectorAll('[data-token]')];
  const shifts = [[-116, 50], [-113, 50], [-78, 25], [19, -25], [19, -25]];
  const steps = [
    { title: '8 离 10，还差几个？', detail: '先想一想，再一起看看。', button: '看一看，怎么想', left: '先看 8 个', right: '再加 5 个', description: '左边十格框中有 8 个绿色圆点，右边有 5 个黄色圆点。' },
    { title: '从 5 里面，分出 2 个。', detail: '8 + 2 = 10，右边还剩 3 个。', button: '凑成十，然后呢？', left: '8 + 2，凑成 10', right: '还剩 3 个', description: '从右边 5 个黄色圆点中移出 2 个，补满左边的十格框。左边共 10 个，右边剩 3 个。' },
    { title: '10 再加 3，原来就是 13。', detail: '把 5 拆成 2 和 3，想一想就更清楚了。', button: '再看一遍', left: '一整组 10 个', right: '再加 3 个', description: '左边 10 个圆点加右边 3 个圆点，一共 13 个。8 加 5 等于 13。' },
  ];
  let step = 0;
  function render() {
    const current = steps[step];
    answer.textContent = step === 2 ? '13' : '?';
    answer.classList.toggle('is-revealed', step === 2);
    equation.setAttribute('aria-label', step === 2 ? '8 加 5 等于 13' : '8 加 5 等于多少');
    explanation.replaceChildren();
    const title = document.createElement('strong');
    const detail = document.createElement('p');
    title.textContent = current.title;
    detail.textContent = current.detail;
    explanation.append(title, detail);
    label.textContent = current.button;
    leftCount.textContent = current.left;
    rightCount.textContent = current.right;
    description.textContent = current.description;
    progress.setAttribute('aria-label', `示例第 ${step + 1} 步，共 3 步`);
    [...progress.children].forEach((dot, index) => dot.classList.toggle('is-active', index === step));
    tokens.forEach((token, index) => {
      const [x, y] = step === 0 ? [0, 0] : shifts[index];
      token.style.transform = `translate(${x}px, ${y}px)`;
    });
  }
  next.hidden = false;
  next.addEventListener('click', () => { step = (step + 1) % steps.length; render(); });
}

// 动画演示：仅在明确点击播放后加载视频；音量开关不触发下载。
const film = document.querySelector('#promo-film');
if (film) {
  const cover = document.querySelector('#promo-cover');
  const play = document.querySelector('#promo-toggle');
  const sound = document.querySelector('#promo-mute');
  const status = document.querySelector('#promo-status');
  const steps = document.querySelector('#promo-steps');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pref = 'quanlan:motion-muted:v1';
  try { film.muted = localStorage.getItem(pref) !== '0'; } catch { film.muted = true; }
  function paint() {
    play.textContent = film.ended ? '重播' : film.paused ? '播放' : '暂停';
    sound.textContent = film.muted ? '打开声音' : '静音';
    sound.setAttribute('aria-pressed',String(!film.muted));
  }
  function failed() {
    status.textContent = '视频暂时无法播放，请看分步图解。';
    steps.open = true;
  }
  function toggleFilm() {
    if (!film.paused) return film.pause();
    if (!film.hasAttribute('src') || film.error) {
      film.src = film.dataset.src;
      film.hidden = play.hidden = false;
      cover.hidden = true;
      if (document.activeElement === cover) play.focus({preventScroll:true});
    }
    status.textContent = '';
    film.play().catch(e => {
      if (e.name === 'NotAllowedError') status.textContent = '请轻点画面播放。';
      else if (e.name !== 'AbortError') failed();
    });
  }
  // 保留原锚点与浏览器默认的另开标签行为。首屏按钮只在主动点击后加载。
  document.querySelector('[data-play-promo]')?.addEventListener('click',event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (film.paused) toggleFilm();
    play.focus({preventScroll:true});
    document.querySelector('.promo-player').scrollIntoView({block:'center',behavior:'instant'});
  });
  cover.addEventListener('click',toggleFilm);
  play.addEventListener('click',toggleFilm);
  sound.addEventListener('click',() => { film.muted = !film.muted; paint(); });
  film.addEventListener('volumechange',() => {
    try { localStorage.setItem(pref,film.muted ? '1' : '0'); } catch { /* 仅本次有效 */ }
    paint();
  });
  for (const event of ['play','pause','ended']) film.addEventListener(event,paint);
  film.addEventListener('error',failed);
  steps.addEventListener('toggle',() => { if (steps.open) film.pause(); });
  document.addEventListener('visibilitychange',() => { if (document.hidden) film.pause(); });
  function adaptMotion() { if (motion.matches) { film.pause(); steps.open = true; } }
  motion.addEventListener?.('change',adaptMotion);
  const cut = document.querySelector('#promo-cut');
  function classify() {
    let found = 0, missed = 0;
    for (const card of document.querySelectorAll('#promo-lab [data-score]')) {
      const hit = Number(card.dataset.score) >= cut.valueAsNumber;
      const target = card.hasAttribute('data-target');
      card.dataset.hit = hit ? (target ? '找对' : '误报') : '未提醒';
      if (hit) target ? found++ : missed++;
    }
    document.querySelector('#promo-score').textContent = cut.value + ' 分';
    document.querySelector('#promo-total').textContent = '找对 ' + found + ' 张，误报 ' + missed + ' 张';
  }
  cut.addEventListener('input',classify);
  classify();
  adaptMotion();
  paint();
}
}
