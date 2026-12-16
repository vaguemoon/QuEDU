'use strict';

/* ════════════════════════════════════════
   比例尺（mapscale）：比照課本「把做法和答案記下來」習作
   map   已知實際長度和比例尺（1/20000 或 1 : 20000），算圖上幾公分
   real  已知比例尺和圖上幾公分，算實際長度
   bar   線段比例尺（每一小段是 1 公分），圖上幾公分實際多長
   ratio 線段比例尺寫成比 1 : ？
   學生多是學障生，不要求一步到位（使用者 2026-12）：每題都在圖下面一步一步填
   （先把 1 公分代表的長度換成題目的單位，再在比的下面加一行算），填完答案才放進題目的空格。
   每一格第一次就填對＝這題答對；填錯出現提示，錯兩次幫他填好往下，這題不計分。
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
var MS_N = { cm: [10, 20, 25, 50], m: [100, 200, 500, 1000, 2000, 5000, 10000, 20000],
  km: [50000, 100000, 200000, 250000, 400000, 500000, 1000000] };
var MS_BAR = { m: [50, 100, 200, 250, 500], km: [0.5, 1, 2, 5, 10] };   /* 1 公分代表多少 */
var MS_THINGS = {
  cm:  [['櫃子', '🗄️'], ['書桌', '🪑'], ['床', '🛏️'], ['黑板', '🟩']],
  m:   [['教室', '🏫'], ['游泳池', '🏊'], ['橋', '🌉']],                       /* 100 公尺以內 */
  mBig: [['河流', '🏞️'], ['公園步道', '🌳'], ['街道', '🏘️']],
  km:  [['河川', '🏞️'], ['快速道路', '🛣️'], ['高速公路', '🛣️'], ['鐵路', '🚆']]
};
var MS_W = 400, MS_H = 220;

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

/* 1 公分代表多少（題目的單位） */
function _msPer(q) { return q.seg ? q.per : q.N / MS_CM[q.u]; }

/* ── 沙盒：上面比例尺，下面圖上／實際長度；要填的步驟在圖下面的 #ms-guide ── */

function _msText(svg, x, y, cls, txt) { _el('text', { x: x, y: y, 'class': cls }, svg).textContent = txt; }

function msDraw(q, reveal) {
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
    /* 課本的約定：每一小段是 1 公分，直接標出來 */
    _el('path', { d: 'M' + x0 + ',72 v6 h' + SEG + ' v-6', 'class': 'ms-brace' }, svg);
    _msText(svg, x0 + SEG / 2, 96, 'ms-brace-txt', '1 公分');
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
}

/* ── 一步一步填 ──
   ① 1 公分代表的長度換成題目的單位（500000 公分 → 5000 公尺 → 5 公里）
   ② 比的下面再加一行：1 : 5 → 9 : ？，先填題目給的 9，再算 ？（旁邊的 ×？ 在倍數填好後變成 ×9）
   一格一格用數字鍵盤填，填對才出現下一格／下一步 */
var msG = null;   /* { cells: [{v, tip}], idx: 正在填第幾格, inp, miss: 這格錯幾次, err: 這題錯過幾格 } */

function _msGuide(q) {
  var cells = [], html = '', n = 0, u = MS_UNIT[q.u], per = _msPer(q), P = _msNum(per);
  function cell(v, tip) { cells.push({ v: v, tip: tip }); return '<span class="msg-cell" data-c="' + (cells.length - 1) + '"></span>'; }
  function arrow(t) { return '<span class="msg-arrow"><small>' + t + '</small>→</span>'; }
  function step(title, body) {
    var first = cells.length, b = body();
    html += '<div class="msg-step" data-first="' + first + '"><div class="msg-title">' + '①②③'.charAt(n++) + ' ' + title + '</div>' + b + '</div>';
  }
  if (q.seg && q.seg > 1) step('1 段是 1 公分，代表多少？', function() {
    return '<div class="msg-row">' + q.T + ' ' + u + ' 分 ' + q.seg + ' 段，1 段 ＝ ' +
      cell(q.per, q.T + ' ÷ ' + q.seg + ' ＝ ？') + ' ' + u + '</div>';
  });
  if (q.kind === 'ratio') {
    step('1 段代表的長度換成公分', function() {
      var r = P + ' ' + u, prev = P;
      if (q.u === 'km') { r += arrow('× 1000') + cell(q.per * 1000, '1 公里 ＝ 1000 公尺，' + P + ' × 1000 ＝ ？') + ' 公尺'; prev = _msNum(q.per * 1000); }
      return '<div class="msg-row">' + r + arrow('× 100') + cell(q.N, '1 公尺 ＝ 100 公分，' + prev + ' × 100 ＝ ？') + ' 公分</div>';
    });
    html += '<div class="msg-row msg-sum">所以比是 1 : ' + '<span class="msg-copy">？</span></div>';
  } else {
    if (!q.seg && q.u !== 'cm') step('1 公分代表 ' + q.N + ' 公分，換成' + u, function() {
      var r = q.N + ' 公分' + arrow('÷ 100') + cell(q.N / 100, '1 公尺 ＝ 100 公分，' + q.N + ' ÷ 100 ＝ ？') + ' 公尺';
      if (q.u === 'km') r += arrow('÷ 1000') + cell(per, '1 公里 ＝ 1000 公尺，' + _msNum(q.N / 100) + ' ÷ 1000 ＝ ？') + ' 公里';
      return '<div class="msg-row">' + r + '</div>';
    });
    step(q.kind === 'map' ? '用比算出圖上長度' : '用比算出實際長度', function() {
      /* 先填題目給的那一邊，再填要算的 */
      var a, b, mi, given = q.kind === 'map' ? '題目說實際長 ' + _msNum(q.real) + ' ' + u : '題目說圖上長 ' + _msNum(q.map) + ' 公分';
      if (q.kind === 'map') { b = cell(q.real, given); mi = cells.length; a = cell(q.map, _msNum(q.real) + ' ÷ ' + P + ' ＝ ？'); }
      else { mi = cells.length; a = cell(q.map, given); b = cell(q.real, _msNum(q.map) + ' × ' + P + ' ＝ ？'); }
      var op = '<span class="msg-op" data-after="' + mi + '" data-txt="× ' + _msNum(q.map) + '">× ？</span>';
      return '<table class="msg-tbl">' +
        '<tr><th></th><th>圖上<small>（公分）</small></th><th></th><th>實際<small>（' + u + '）</small></th><th></th></tr>' +
        '<tr><td></td><td>1</td><td>:</td><td>' + P + '</td><td></td></tr>' +
        '<tr><td class="msg-side">' + op + ' ↓</td><td>' + a + '</td><td>:</td><td>' + b + '</td><td class="msg-side">↓ ' + op + '</td></tr>' +
        '</table>';
    });
  }
  html += '<div class="msg-tip hidden" id="msg-tip"></div>';
  return { cells: cells, html: html };
}

function _msGuideShow() {
  var box = document.getElementById('ms-guide'), last = msG.idx >= msG.cells.length;
  box.querySelectorAll('.msg-cell').forEach(function(el) {
    var i = +el.dataset.c;
    el.classList.toggle('active', i === msG.idx);
    if (i === msG.idx) el.textContent = msG.inp;
  });
  box.querySelectorAll('.msg-step').forEach(function(el) { el.classList.toggle('hidden', +el.dataset.first > msG.idx); });
  box.querySelectorAll('.msg-op').forEach(function(el) { if (+el.dataset.after < msG.idx) el.textContent = el.dataset.txt; });
  var sum = box.querySelector('.msg-sum');
  if (sum) { sum.classList.toggle('hidden', !last); if (last) sum.querySelector('.msg-copy').textContent = _msNum(gameQ.answer); }
}

function msInit(q) {
  document.getElementById('page-game').classList.add('ms-mode');
  document.getElementById('btn-hint').classList.add('hidden');   /* 步驟本身就是提示 */
  msDraw(q, false);
  var g = _msGuide(q), box = document.getElementById('ms-guide');
  msG = { cells: g.cells, idx: 0, inp: '', miss: 0, err: 0 };
  box.innerHTML = g.html;
  box.classList.remove('hidden');
  _msGuideShow();
}

function msGuideKey(d) {
  if (d === '.' && msG.inp.indexOf('.') >= 0) return;
  if (msG.inp.length >= 8) return;
  msG.inp += d;
  _msGuideShow();
}
function msGuideDel() { msG.inp = msG.inp.slice(0, -1); _msGuideShow(); }

function msGuideOk() {
  if (!msG.inp) return;
  var el = document.querySelector('#ms-guide .msg-cell[data-c="' + msG.idx + '"]');
  var c = msG.cells[msG.idx], tip = document.getElementById('msg-tip');
  if (Math.abs(parseFloat(msG.inp) - c.v) < 1e-6) {
    sfxTap();
    el.classList.add('done');
  } else {
    sfxWrong();
    el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad');
    msG.inp = '';
    if (!msG.miss) msG.err++;
    if (++msG.miss < 2) {
      /* 第一次錯：出現這一格的提示 */
      tip.innerHTML = '💡 ' + c.tip;
      tip.classList.remove('hidden');
      _msGuideShow();
      return;
    }
    el.classList.add('shown');   /* 錯兩次：幫他填好 */
  }
  tip.classList.add('hidden');
  el.classList.remove('active', 'bad');
  el.textContent = _msNum(c.v);
  msG.idx++; msG.inp = ''; msG.miss = 0;
  _msGuideShow();
  if (msG.idx < msG.cells.length) return;
  /* 全部填完：答案放進題目的空格；每一格都第一次就對才算答對 */
  var ok = !msG.err;
  msG = null;
  fillInputStr = _msNum(gameQ.answer);
  _updateFillDisplay();
  onGameResult(ok);
}

/* 有填錯的題目：圖上補答案，填好的步驟留著，等學生按下一題 */
function msExplain(q) { msDraw(q, true); }
