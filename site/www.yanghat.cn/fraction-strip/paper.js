'use strict';
// 独立书签只记此课步骤。没有账号、身份、作答明细、打卡或奖励，也不读写旧学习档案。
const bookmark = 'quanlan:paper-strip:v1:step';
const stepIndex = {guess: 0, fold: 1, compare: 1, reason: 2, why: 2, circle: 3, done: 3};
const savedStep = () => {
  try {
    const step = localStorage.getItem(bookmark);
    return ['fold','compare','reason','why','circle'].includes(step) ? step : 'guess';
  } catch { return 'guess'; }
};
const play = document.querySelector('#play');
const restart = document.querySelector('#restart');
const markers = document.querySelectorAll('ol li');
let current;
const action = (slug, label, skin = 'choice') => '<button type="button" class="' + skin + '" data-action="' + slug + '">' + label + '</button>';
const primary = (slug, label) => action(slug, label, 'primary');
const fraction = n => '<span class="fraction" aria-hidden="true"><b>1</b><b>' + n + '</b></span>';
const names = {2:'二分之一',4:'四分之一',6:'六分之一',3:'三分之一'};
const card = (n, color) => '<button type="button" data-action="part-' + n + '" class="choice ' + color + '" aria-label="' + names[n] + '">' + fraction(n) + '</button>';
const choices = (a,b) => '<div class="choices">' + card(a,'blue') + card(b,'orange') + action('equal','一样' + (a===2?'长':'大')) + '</div>';
const hint = '<p class="hint" role="status" aria-atomic="true"></p>';
const intro = (title, subtitle) => '<h1 id="question" tabindex="-1">' + title + '</h1><p class="lead">' + subtitle + '</p>';
const rule = '<p class="rule">整张同样大，平均分的份数越多，每一份就越小。</p>';

function ribbon(color, n, folded) {
  const name = color==='blue' ? '蓝纸' : '橙纸';
  let cuts = '';
  if (folded) {
    for (let i=1;i<n;i++) cuts += '<i class="seam' + (i*2!==n?' crease':'') + '" style="--x:' + (100*i/n) + '%"></i>';
  }
  return '<div class="strip ' + color + (n===4?' four':'') + (folded?'':' covered') + '">' +
    '<div class="legend"><span>' + name + ' · ' + (folded?'':'要') + '平均分成 ' + n + ' 份</span>' +
    (folded?'<span>取 1/' + n + '</span>':'') + '</div>' +
    '<div class="ribbon" role="img" aria-label="' + name + (folded?'，最左边的深色部分是' + names[n]:'，还没有折') +
    '"><i class="taken"></i>' + cuts + '</div></div>';
}

function strips(bottom=4, folded=true, animate=false) {
  return '<div class="board' + (animate?' just-folded':'') + '">' + ribbon('blue',2,folded) + ribbon('orange',bottom,folded) + '</div>';
}

function pie(n, color, taken) {
  const point = i => {
    const angle = 2 * Math.PI * i / n;
    return (64 + 58 * Math.sin(angle)).toFixed(5) + ' ' + (64 - 58 * Math.cos(angle)).toFixed(5);
  };
  let shape = '<circle class="whole" cx="64" cy="64" r="58"/>';
  if (taken) shape += '<path class="piece" d="M64 64 L64 6 A58 58 0 0 1 ' + point(1) + 'Z"/>';
  for (let i=0;i<n;i++) shape += '<path d="M64 64 L' + point(i) + '" stroke="currentColor" stroke-width="1.5"/>';
  return '<div class="pie ' + color + '"><svg viewBox="0 0 128 128" role="img" aria-label="平均分成 ' + n +
    ' 份的圆饼' + (taken?'，涂了 1 份':'') + '">' + shape + '<circle cx="64" cy="64" r="58" fill="none" stroke="currentColor" stroke-width="2"/></svg>' +
    '分成 ' + n + ' 份</div>';
}
const pies = taken => '<div class="board pies">' + pie(6,'blue',taken) + pie(3,'orange',taken) + '</div>';

function render(step, fresh=false, animate=false) {
  current = step;
  if (!fresh) {
    // 完成后再进会重新开始；中途退出只记思考到了哪一步，不保存猜测和错答。
    const cursor = step==='done'?'guess':step;
    try { localStorage.setItem(bookmark,cursor); } catch { /* 私密模式也可以完成整节课 */ }
  }
  restart.hidden = step==='guess' || step==='done';
  markers.forEach((m,i)=>{
    m.classList.toggle('done',i<stepIndex[step] || step==='done');
    if (i===stepIndex[step] && step!=='done') m.setAttribute('aria-current','step');
    else m.removeAttribute('aria-current');
  });
  const content = {
    guess: () => intro('猜猜，哪一份更长？','两张纸条一样长、一样宽。照下面的方法平均分，各取一份。') +
      strips(4,false) + choices(2,4),
    fold: () => intro('先把两张都对折','现在各取一半，一样长。再把橙纸的每一份对折，会怎样？') +
      strips(2) + primary('fold-once','把橙纸的每一份再对折'),
    compare: () => intro('看看左边的一份','整张纸没变。蓝纸的一份，正好和橙纸的两份一样长。') +
      strips(4,true,animate) + primary('to-reason','我来说说为什么') + action('unfold','展开橙纸，再折一次','secondary'),
    reason: () => intro('为什么蓝纸的一份更长？','两张纸条同样大，都平均分，各取一份。') +
      strips() + '<div class="actions">' +
      action('wrong-count','分成的份数越多，每份越长') +
      action('reason-ok','平分成 2 份，每份比平分成 4 份长') +
      action('wrong-color','因为蓝色纸条原来更长') + '</div>' + hint,
    why: () => intro('对！两小份拼成一大份','看看折痕。把橙纸的两小份拼在一起，正好是蓝纸的一半。') +
      strips() + rule + primary('transfer','换成圆饼试一试'),
    circle: () => intro('换成圆饼，哪块更大？','两个同样大的圆饼，分别平均分成 6 份和 3 份，各拿一块。') +
      pies(false) + choices(6,3) + hint,
    done: () => intro('答对了，1/3 更大！','同样大的圆饼，平均分。两块 1/6 正好拼成一块 1/3。') +
      pies(true) + rule + '<a class="primary" href="/?practice=1&amp;lesson=fraction&amp;grade=3">回三年级分数课堂</a>' +
      action('again','再折一次','secondary')
  };
  play.dataset.step = step;
  play.innerHTML = content[step]();
  if (!fresh) {
    document.querySelector('#question').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
}
function nudge(message) {
  const response = play.querySelector('.hint');
  response.textContent = message;
  response.scrollIntoView({block:'nearest',behavior:'instant'});
}
restart.addEventListener('click',()=>render('guess'));
play.addEventListener('click', e=>{
  const button = e.target.closest('button[data-action]');
  if (!button) return;
  const choice = button.dataset.action;
  if (current==='guess') return render('fold');
  if (current==='circle') {
    if (choice==='part-3') return render('done');
    play.querySelector('.pies').outerHTML = pies(true);
    return nudge('比一比两块涂色的扇形。哪块能盖住另一块？再选一次。');
  }
  if (current==='reason' && choice!=='reason-ok') {
    return nudge(choice==='wrong-color'?'两张纸的两端都对齐了。再看一看。':'看最左边的涂色部分。哪份更长？');
  }
  const next = {'fold-once':'compare',unfold:'fold','to-reason':'reason','reason-ok':'why',transfer:'circle',again:'guess'}[choice];
  if (next) render(next,false,choice==='fold-once');
});
render(savedStep(),true);
