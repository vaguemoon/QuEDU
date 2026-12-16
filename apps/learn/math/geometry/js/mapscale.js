'use strict';

/* ════════════════════════════════════════
   比例尺（mapscale）：比照課本「把做法和答案記下來」習作
   map   已知實際長度和比例尺（1/20000 或 1 : 20000），算圖上幾公分
   real  已知比例尺和圖上幾公分，算實際長度
   bar   線段比例尺（每一小段是 1 公分），圖上幾公分實際多長
   ratio 線段比例尺寫成比 1 : ？
   用遊戲頁的數字鍵盤作答；右邊沙盒畫比例尺、圖上和實際長度，提示／說明一行一行寫在下面
   ════════════════════════════════════════ */

var MS_MODES = ['map', 'real', 'bar', 'ratio', 'mix'];
var MS_MODE_NAME = { map: '算圖上長度', real: '算實際長度', bar: '線段比例尺', ratio: '寫成比', mix: '綜合練習' };
var MS_MODE_ICON = {
  map:   '📏',
  real:  '🛣️',
  bar:   '<svg viewBox="0 0 40 36"><polyline points="4,14 4,24 36,24 36,14"/><line x1="15" y1="24" x2="15" y2="17"/><line x1="25" y1="24" x2="25" y2="17"/></svg>',
  ratio: '<span class="ms-ico">1:？</span>',
  mix:   '🔀'
};
var MS_KINDS = { map: ['map'], real: ['real'], bar: ['bar'], ratio: ['ratio'], mix: ['map', 'real', 'bar', 'ratio'] };

var MS_UNIT = { cm: '公分', m: '公尺', km: '公里' };
var MS_SYM  = { m: 'm', km: 'km' };            /* 線段比例尺上的寫法（比照課本 500m、15km） */
var MS_CM   = { cm: 1, m: 100, km: 100000 };
var MS_RULE = { m: '1 公尺 ＝ 100 公分', km: '1 公里 ＝ 100000 公分' };
var MS_N = { cm: [10, 20, 25, 50], m: [100, 200, 500, 1000, 2000, 5000, 10000, 20000],
  km: [50000, 100000, 200000, 250000, 400000, 500000, 1000000] };
var MS_BAR = { m: [50, 100, 200, 250, 500], km: [0.5, 1, 2, 5, 10] };   /* 1 公分代表多少 */
var MS_THINGS = {
  cm:  [['櫃子', '🗄️'], ['書桌', '🪑'], ['床', '🛏️'], ['黑板', '🟩']],
  m:   [['教室', '🏫'], ['游泳池', '🏊'], ['橋', '🌉']],                       /* 100 公尺以內 */
  mBig: [['河流', '🏞️'], ['公園步道', '🌳'], ['街道', '🏘️']],
  km:  [['河川', '🏞️'], ['快速道路', '🛣️'], ['高速公路', '🛣️'], ['鐵路', '🚆']]
};
var MS_W = 400, MS_H = 320;

function _msNum(x) { return String(Math.round(x * 1000) / 1000); }
function _msPick(a) { return a[_ri(0, a.length - 1)]; }
function _msThing(u, v) { return _msPick(MS_THINGS[u === 'm' && v >= 100 ? 'mBig' : u]); }

/* ── 出題 ── */

/* 給比例尺 1/N：圖上長度是 0.5 公分的倍數（2～20 公分），實際長度最多一位小數 */
function _msScaleQ(kind) {
  var u = _msPick(['cm', 'm', 'm', 'km', 'km']), N, k, cm, v;
  for (;;) {
    N = _msPick(MS_N[u]); k = _ri(4, 40);
    cm = k * N / 2; v = cm / MS_CM[u];
    if (cm !== Math.round(cm) || Math.abs(Math.round(v * 10) - v * 10) > 1e-9) continue;
    if (u === 'cm' && cm > 500) continue;
    break;
  }
  var t = _msThing(u, v), q = { module: 'mapscale', kind: kind, u: u, N: N, map: k / 2, real: v, cm: cm,
    thing: t[0], icon: t[1], frac: Math.random() < 0.5, isCircular: true };
  var sc = q.frac ? _frac(1, N) : '1 : ' + N, fig = u === 'cm' ? '平面圖' : '地圖';
  if (kind === 'map') {
    q.answer = q.map;
    q.prompt = t[0] + '長 ' + _msNum(v) + ' ' + MS_UNIT[u] + '，在比例尺 ' + sc + ' 的' + fig + '上長 ？ 公分';
  } else {
    q.answer = v;
    q.prompt = '在比例尺 ' + sc + ' 的' + fig + '上，' + t[0] + '長 ' + _msNum(q.map) + ' 公分，實際長 ？ ' + MS_UNIT[u];
  }
  return q;
}

/* 線段比例尺：seg 小段（每段 1 公分），整條標 T（例如 15km 分 3 段） */
function _msBarQ(kind) {
  var u = Math.random() < 0.5 ? 'm' : 'km', per = _msPick(MS_BAR[u]), s;
  do { s = _ri(1, 4); } while (per * s !== Math.round(per * s));
  var d = _ri(3, 30), t = _msThing(u, 1000);
  var q = { module: 'mapscale', kind: kind, u: u, per: per, seg: s, T: per * s, map: d, real: d * per,
    N: per * MS_CM[u], thing: t[0], icon: t[1], isCircular: true };
  if (kind === 'bar') {
    q.answer = q.real;
    q.prompt = '用這個線段比例尺，地圖上' + t[0] + '長 ' + d + ' 公分，實際長 ？ ' + MS_UNIT[u];
  } else {
    q.answer = q.N;
    q.prompt = '這個線段比例尺寫成比，是 1 : ？';
  }
  return q;
}

function generateMsPool(mode) {
  var kinds = [];
  while (kinds.length < ROUND_SIZE) kinds = kinds.concat(shuffle(MS_KINDS[mode]));
  return kinds.slice(0, ROUND_SIZE).map(function(k) {
    return k === 'map' || k === 'real' ? _msScaleQ(k) : _msBarQ(k);
  });
}

/* ── 做法：一行一行；ans 的那幾行含答案，提示時不顯示 ── */

function _msSteps(q) {
  var u = MS_UNIT[q.u], out = [];
  function add(t, ans) { out.push({ t: t, ans: !!ans }); }
  if (q.kind === 'map' || q.kind === 'real') {
    add('比例尺 ' + (q.frac ? '1/' : '1 : ') + q.N + '：圖上 1 公分代表實際 ' + q.N + ' 公分');
    if (q.u !== 'cm') add(MS_RULE[q.u]);
    if (q.kind === 'map') {
      if (q.u !== 'cm') add(_msNum(q.real) + ' ' + u + ' ＝ ' + q.cm + ' 公分');
      add(q.cm + ' ÷ ' + q.N + ' ＝ ' + _msNum(q.map) + '（公分）', true);
    } else {
      add(_msNum(q.map) + ' × ' + q.N + ' ＝ ' + q.cm + ' 公分', true);
      if (q.u !== 'cm') add(q.cm + ' 公分 ＝ ' + _msNum(q.real) + ' ' + u, true);
    }
    return out;
  }
  add(q.seg > 1 ? q.T + ' ' + u + '分 ' + q.seg + ' 段，每段 1 公分代表 ' + _msNum(q.per) + ' ' + u
    : '這一段是 1 公分，代表 ' + _msNum(q.per) + ' ' + u);
  if (q.kind === 'bar') { add(q.map + ' × ' + _msNum(q.per) + ' ＝ ' + _msNum(q.real) + '（' + u + '）', true); return out; }
  add(MS_RULE[q.u]);
  add(_msNum(q.per) + ' ' + u + ' ＝ ' + q.N + ' 公分', true);
  add('比是 1 : ' + q.N + '，比值是 1/' + q.N, true);
  return out;
}

/* ── 沙盒：上面比例尺，中間圖上／實際長度，下面做法 ── */

function _msText(svg, x, y, cls, txt) { _el('text', { x: x, y: y, 'class': cls }, svg).textContent = txt; }

function msDraw(q, reveal, hint) {
  var svg = document.getElementById('sandbox-svg');
  if (!svg) return;
  svg.setAttribute('viewBox', '0 0 ' + MS_W + ' ' + MS_H);
  svg.innerHTML = '';
  _msText(svg, 16, 26, 'ms-cap', '比例尺');
  if (q.seg) {
    var SEG = q.seg > 3 ? 64 : 76, x0 = MS_W / 2 - q.seg * SEG / 2;
    for (var i = 0; i < q.seg; i++) {
      _el('rect', { x: x0 + i * SEG, y: 52, width: SEG, height: 12, 'class': i % 2 ? 'ms-bar ms-bar--w' : 'ms-bar' }, svg);
    }
    _msText(svg, x0, 44, 'ms-bar-lbl', '0');
    _msText(svg, x0 + q.seg * SEG, 44, 'ms-bar-lbl', _msNum(q.T) + MS_SYM[q.u]);
    if (hint) {
      _el('path', { d: 'M' + x0 + ',72 v6 h' + SEG + ' v-6', 'class': 'ms-brace' }, svg);
      _msText(svg, x0 + SEG / 2, 96, 'ms-brace-txt', '1 公分');
    }
  } else if (q.frac) {
    var w = String(q.N).length * 17 + 12;
    _msText(svg, MS_W / 2, 44, 'ms-num', '1');
    _el('line', { x1: MS_W / 2 - w / 2, y1: 53, x2: MS_W / 2 + w / 2, y2: 53, 'class': 'ms-fracline' }, svg);
    _msText(svg, MS_W / 2, 80, 'ms-num', String(q.N));
  } else {
    _msText(svg, MS_W / 2, 66, 'ms-num', '1 : ' + q.N);
  }

  if (q.kind === 'ratio') {
    _msText(svg, MS_W / 2, 170, 'ms-big' + (reveal ? ' ms-shown' : ''), '1 : ' + (reveal ? q.N : '？'));
  } else {
    _msText(svg, MS_W / 2, 124, 'ms-thing', q.icon + ' ' + q.thing);
    _el('line', { x1: 70, y1: 142, x2: 330, y2: 142, 'class': 'ms-len' }, svg);
    _el('line', { x1: 70, y1: 133, x2: 70, y2: 151, 'class': 'ms-len' }, svg);
    _el('line', { x1: 330, y1: 133, x2: 330, y2: 151, 'class': 'ms-len' }, svg);
    var askMap = q.kind === 'map';
    var val = function(ask, v) { return ask && !reveal ? '？' : _msNum(v); };
    _msText(svg, MS_W / 2, 178, 'ms-val' + (askMap ? reveal ? ' ms-shown' : ' ms-ask' : ''), '圖上 ' + val(askMap, q.map) + ' 公分');
    _msText(svg, MS_W / 2, 204, 'ms-val' + (!askMap ? reveal ? ' ms-shown' : ' ms-ask' : ''), '實際 ' + val(!askMap, q.real) + ' ' + MS_UNIT[q.u]);
  }
  _el('line', { x1: 12, y1: 220, x2: MS_W - 12, y2: 220, 'class': 'ms-sep' }, svg);
}

/* 一行一行出現；all＝連含答案的那幾行也寫（答錯時的說明） */
function _msShowSteps(q, all) {
  var svg = document.getElementById('sandbox-svg');
  _msSteps(q).filter(function(s) { return all || !s.ans; }).forEach(function(s, i) {
    _hintTimers.push(setTimeout(function() {
      _msText(svg, 20, 244 + i * 22, 'ms-step' + (s.ans ? ' ms-step--ans' : ''), s.t);
    }, i * 600));
  });
}

function msPlayHint(q) { msDraw(q, false, true); _msShowSteps(q, false); }
function msExplain(q) { clearHintTimers(); msDraw(q, true, true); _msShowSteps(q, true); }
