// Independent of the factories. Parse only the supported elementary arithmetic grammar.
export const gcd = (a,b) => b ? gcd(b,a%b) : Math.abs(a);
const time = t => Math.floor(t/60)+'时'+t%60+'分';
const days = (y,m) => new Date(Date.UTC(y,m,0)).getUTCDate();
const units = { 厘米毫米:10, 分米厘米:10, 米厘米:100, 千米米:1000, 平方米平方分米:100,
  公顷平方米:10000, 平方千米公顷:100, 千克克:1000, 千克吨:0.001, 分钟秒:60, 小时分钟:60, 元角:10, 角分:10 };

export function value(s) {
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if (/^\d+\/[1-9]\d*$/.test(s)) {
    const [a,b] = s.split('/').map(Number);
    return a/b;
  }
  return NaN;
}
export const equal = (x,y) => Number.isFinite(x) && Number.isFinite(y) && Math.abs(x-y)<1e-9;
export function arithmetic(s) {
  const m = /^(\d+(?:[./]\d+)?) ([+−×÷]) (\d+(?:[./]\d+)?)$/.exec(s);
  if (!m) throw Error('未识别的算式 '+s);
  const a=value(m[1]), b=value(m[3]);
  switch (m[2]) {
    case '+': return a+b;
    case '−': return a-b;
    case '×': return a*b;
    case '÷': return a/b;
  }
}

// Compute from the question text, never from the supplied answer or explanation.
export function expected(id,p) {
  const [a,b,c,d] = (p.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  if (p.includes('商余余数')) return Math.floor(a/b)+'余'+a%b;
  if (p.endsWith(' = ?') && !p.includes('x')) {
    if (p.startsWith('(')) return (a+b)*c;
    if (p.includes(' × ') && p.includes(' + ')) return d===undefined ? a+b*c : a*b+c*d;
    if (p.includes(' ÷ ') && p.includes(' × ')) return a/b*c;
    return arithmetic(p.slice(0,-4));
  }
  const unit = /^[\d.]+ (\S+)等于多少(\S+)？$/.exec(p);
  if (unit) return a*units[unit[1]+unit[2]];
  if (p.includes('哪个数更大')) return a===b ? '一样大' : Math.max(a,b);
  if (p.includes('平年还是闰年')) return days(a,2)===29 ? '闰年':'平年';
  if (p.includes('月有多少天')) return days(a,b);
  if (p.includes('时针在') && p.includes('之间')) return time(a*60+c*5);
  switch (id) {
    case 'g1clock': return a+(p.includes('中间') ? ' 点半':' 点');
    case 'warmup': return p.startsWith('□') ? a+b : b-a;
    case 'wan': return Math.round((a+b)/100)*100;
    case 'bei':
      if (p.includes('柳树')) return a*(b-1);
      if (p.includes('乙数')) return b/a;
      return p.includes('几倍') ? a/b : a*b;
    case 'peri':
      if (p.includes('怎样算')) return '2 × ('+a+' + '+b+')';
      if (p.startsWith('正方形周长')) return a/4;
      return b===undefined ? 4*a : 2*(a+b);
    case 'area':
      if (p.startsWith('长方形面积')) return a/b;
      return b===undefined ? a*a : a*b;
    case 'time':
      if (p.includes('次日')) return time(1440+c*60+d-a*60-b);
      return p.includes('再过') ? time(a*60+b+c) : 12;
    case 'frac':
      if (p.includes('平均分')) return 1/a;
      if (p.includes('更大')) return Math.max(a/b,c/d);
      return p.includes('一半') ? a/2 : a*b/c;
    case 'dir': {
      const compass='东南西北';
      const turns=p.includes('对面') ? 2 : [...p.matchAll(/向([左右])转/g)].reduce((n,m)=>n+(m[1]==='右'?1:-1),0);
      return compass[(compass.indexOf(p.match(/[东南西北]/)[0])+turns+4)%4];
    }
    case 'stat':
      if (p.includes('更多')) return a===b ? '一样多' : a>b ? '一班':'二班';
      return p.includes('相差') ? Math.abs(a-b) : a+b;
    case 'g5frac': return a/b;
    case 'g5eq': return c===undefined ? b/a : (c-b)/a;
    case 'g5pct': return b===undefined ? a/100 : a*b/100;
    case 'g6ratio': return p.includes('最简比') ? a/gcd(a,b)+':'+b/gcd(a,b) : c*b/a;
    case 'g6circle': {
      const r=p.startsWith('直径') ? a/2 : a;
      return b*r*(p.includes('面积')?r:2);
    }
    case 'g3measure':
      if (p.includes('公园')) return '千米';
      return p.includes('剪去') ? a*100-b : a*100+b*10;
    case 'g3mass': return p.includes('运走') ? a*1000-b*c : a*1000+b;
    case 'g3clock': return p.includes('阅读') ? (c-a)*60+d-b : time(a*60+b+c);
    case 'g3calendar': return p.includes('全年') ? 337+days(a,2) : b-a+1;
    case 'g3fraction':
      if (p.includes('涂色')) return b/a;
      if (p.includes('还剩')) return 1-a/b;
      return Math.max(a/b,c/d);
    case 'g3decimal':
      if (p.includes('更贵')) return Math.max(a,b).toFixed(1)+' 元';
      return p.includes('找回') ? a-b : a+b;
    case 'g3combine':
      if (p.includes('两组')) return a+b-c;
      return p.includes('数字卡') ? 3*2 : a*b;
    case 'g3mixed': return a*b+c;
    case 'g3angles':
      if (p.includes('张口')) return '不变';
      if (p.includes('端点')) return '线段';
      return p.includes('直角小') ? '锐角':'钝角';
    case 'g1number':
      if (p.includes('几个十')) return Math.floor(a/10);
      return p.includes('顺序') ? (b+c)/2 : a*10+b;
    case 'g1money': return p.includes('找回') ? b-a : p.includes('角') ? a*10+b : a+b;
    case 'g1shape':
      if (p.includes('骰子')) return '正方体';
      if (p.includes('从左到右')) return '右边';
      if (p.includes('颜色')) return p.split('、')[1];
      return p.includes('三角形') ? 3 : 4;
    case 'g1story': return /送出|比小雨/.test(p) ? a-b : a+b;
    case 'g2place':
      if (p.includes('百位')) return Math.floor(a/100)%10;
      return p.includes('每次') ? c+(c-b) : a*1000+b*100+c;
    case 'g2measure': return p.includes('铅笔') ? b-a : a-b;
    case 'g2remainder':
      if (p.includes('余数最大')) return a-1;
      return p.includes('至少') ? Math.ceil(a/b):Math.floor(a/b);
    case 'g2life':
      if (p.includes('投票')) return a+b+c;
      return p.includes('平均分') ? a/b : a*b+(c??0);
    case 'g4number':
      if (p.includes('表示几个一')) return (Math.floor(a/10000)%10)*10000;
      if (p.includes('合起来')) return a*10000+b;
      return p.includes('四舍五入') ? Math.round(a/10000) : a/10000;
    case 'g4geometry':
      if (p.includes('相交')) return '互相垂直';
      if (p.includes('四边形')) return '平行四边形';
      return p.includes('内角') ? 180-a-b : a+b-1;
    case 'g4units': return a*60+b;
    case 'g4stats':
      if (p.includes('分别')) return (a+b+c)/3;
      return p.includes('最多') ? Math.max(a,b,c)-Math.min(a,b,c) : a*b;
    case 'g5factor':
      if (p.includes('公因数')) return gcd(a,b);
      if (p.includes('公倍数')) return a*b/gcd(a,b);
      if (p.includes('整除')) return a%b===0 ? '能':'不能';
      if (a===1) return '既不是质数，也不是合数';
      for (let f=2;f*f<=a;f++) if (a%f===0) return '合数';
      return '质数';
    case 'g5area':
      if (p.startsWith('三角形面积')) return 2*a/b;
      if (p.startsWith('梯形')) return (a+b)*c/2;
      return a*b/(p.startsWith('三角形') ? 2 : 1);
    case 'g5volume':
      if (p.includes('毫升')) return a*1000+b;
      if (p.startsWith('正方体')) return 6*a*a;
      return p.includes('表面积') ? 2*(a*b+a*c+b*c) : a*b*c;
    case 'g6fraction': return p.includes('全书') ? a*c/b : a*b/c;
    case 'g6percent':
      if (p.includes('打')) return a*b/10;
      if (p.includes('合格')) return b*100/a;
      return p.includes('增加') ? a*(100+b)/100 : a*100/b;
    case 'g6solid':
      if (p.includes('等底')) return a/3;
      if (p.includes('侧面积')) return 2*c*a*b;
      return c*a*a*b/(p.startsWith('圆锥') ? 3:1);
    case 'g6scale':
      if (p.includes('比例尺')) return p.includes('图上距离是多少') ? c*100*a/b : c*b/a/100;
      return p.includes('每小时') ? a*b/c : a*b;
  }
  throw Error('未覆盖的题型 '+id+' '+p);
}

export function checkItem(q,level) {
  const {chapterId:id, prompt:p, answer:s, explain:e}=q;
  const want=expected(id,p);
  if (typeof want==='number' ? !equal(want,value(s)) : s!==want) return '答案不一致';
  if (!e?.trim() || /undefined|NaN|Infinity/.test(p+e+s)) return '题干或解析损坏';
  if (q.mode==='choice') {
    if (!q.choices?.includes(s) || q.choices.length<2 || new Set(q.choices).size!==q.choices.length) return '选项缺失或重复';
    if (typeof want==='number' && !p.includes('最简') && q.choices.filter(x=>equal(value(x),want)).length!==1) return '多个等值答案';
  }
  if (p.includes('最简分数') && gcd(...s.split('/').map(Number))!==1) return '未约分';
  if (id==='g1add' && value(s)>(level<=3 ? 10:20)) return '超出一年级范围';
  if (id==='stat' && p.includes('更多')) {
    const [a,b]=p.match(/\d+/g).map(Number);
    if (!e.includes(a===b ? a+' = '+b : Math.max(a,b)+' > '+Math.min(a,b)) || !e.includes(s)) return '比较讲解';
  }
  if (id==='wan' && !p.includes('大约')) {
    const [a,b]=p.match(/\d+/g).map(Number);
    let carry=0, consecutive=0, chain=0;
    for(let i=1;i<=a || i<=b;i*=10) {
      const x=Math.floor(a/i)%10,y=Math.floor(b/i)%10;
      carry=Number(p.includes('+') ? x+y+carry>=10 : x-y-carry<0);
      chain=carry ? chain+1:0;
      consecutive=Math.max(consecutive,chain);
    }
    if ((level<=2 || /不进位|不退位/.test(e)) && consecutive) return '不进位或不退位条件不成立';
    if (/连续进位|连续退位/.test(q.trap??'') && consecutive<2) return '没有连续进退位';
    if (Number(s)>9999) return '超出万以内';
  }
}
