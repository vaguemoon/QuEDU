'use strict';

/* ════════════════════════════════════════
   放大圖與縮小圖（scale）：比照課本，乙是甲的 2 倍、3 倍放大圖，或 1/2、1/3 縮小圖
   問對應點邊角、乙是甲的幾倍、對應邊幾公分、對應角幾度（角的大小不變）；
   畫面、提示動畫（甲轉一轉再放大縮小疊上乙）共用 congruent.js
   ════════════════════════════════════════ */

var SCALE_MODES = ['corr', 'ratio', 'len', 'deg', 'mix'];
var SCALE_MODE_NAME = { corr: '對應點邊角', ratio: '放大縮小幾倍', len: '對應邊長', deg: '對應角', mix: '綜合練習' };
var SCALE_MODE_ICON = {
  corr:  '<svg viewBox="0 0 40 36"><polygon points="3,31 13,31 6,22"/><polygon points="17,31 37,31 23,13"/><circle cx="23" cy="13" r="3"/></svg>',
  ratio: '<svg viewBox="0 0 40 36"><polygon points="3,31 13,31 6,22"/><polygon points="17,31 37,31 23,13"/><line x1="17" y1="31" x2="37" y2="31"/></svg>',
  len:   '<svg viewBox="0 0 40 36"><polygon points="3,31 13,31 6,22"/><polygon points="17,31 37,31 23,13"/><line x1="23" y1="13" x2="37" y2="31"/></svg>',
  deg:   '<svg viewBox="0 0 40 36"><polygon points="3,31 13,31 6,22"/><polygon points="17,31 37,31 23,13"/><path d="M24,31 A7,7 0 0 0 21.4,25.4"/></svg>',
  mix:   '<svg viewBox="0 0 40 36"><polygon points="3,31 13,31 6,22"/><polygon points="17,31 37,31 23,13"/></svg>'
};
var SCALE_KINDS = { corr: ['point', 'side', 'angle'], ratio: ['ratio'], len: ['len'], deg: ['deg'],
  mix: ['point', 'side', 'angle', 'ratio', 'len', 'deg'] };
/* 這幾種題目的文字、說明由這裡處理；對應點邊角沿用全等圖形的 */
var SCALE_OWN = { ratio: true, len: true, deg: true };
var SCALE_BIG = 1.2, SCALE_H = 350, SCALE_CY = 188;

/* ── 出題 ── */

function _makeScaleQ(kind) {
  var up = Math.random() < 0.5;
  /* 問角度時甲要標三個角的度數，甲是 1/3 大小的話擠不下，只出 2 倍 */
  var f = kind === 'deg' && up ? 2 : _ri(2, 3);
  /* 小的那個三邊都是整數公分、兩兩不同、至少 2 公分，大的就是乘 f 倍，算起來不用小數 */
  var angs, L;
  for (;;) {
    angs = shuffle(_sideAngles(Math.random() < 0.3 ? 'right' : 'scalene'));
    var sin = angs.map(function(d) { return Math.sin(d * Math.PI / 180); });
    var k = _ri(4, f === 3 ? 6 : 8) / Math.max.apply(null, sin);
    L = sin.map(function(s) { return Math.round(s * k); });
    var srt = L.slice().sort(function(x, y) { return x - y; });
    if (srt[0] >= 2 && srt[0] < srt[1] && srt[1] < srt[2] && srt[0] + srt[1] > srt[2]) break;
  }
  var big = L.map(function(l) { return l * f; });
  /* 小的那個才看得清楚：大的畫到 SCALE_BIG 倍（畫面也比全等圖形高一點） */
  return _congFinish({ module: 'scale', kind: kind, angs: angs, f: f, up: up, rel: _congRel(angs), cy: SCALE_CY,
    lens: up ? L : big, lensB: up ? big : L, sa: SCALE_BIG * (up ? 1 / f : 1), sb: SCALE_BIG * (up ? 1 : 1 / f) });
}

function generateScalePool(mode) {
  var kinds = [];
  while (kinds.length < ROUND_SIZE) kinds = kinds.concat(shuffle(SCALE_KINDS[mode]));
  return kinds.slice(0, ROUND_SIZE).map(_makeScaleQ);
}

/* ── 文字 ── */

function _frac(n, d) { return '<span class="frac"><span>' + n + '</span><span>' + d + '</span></span>'; }
/* 「2 倍放大圖」「1/2 縮小圖」 */
function _scaleName(q) { return q.up ? q.f + ' 倍放大圖' : _frac(1, q.f) + ' 縮小圖'; }
/* 提示、說明裡怎麼做：「放大 2 倍」「縮小成 1/2」 */
function _scaleDo(q) { return q.up ? '<b>放大 ' + q.f + ' 倍</b>' : '<b>縮小成 ' + _frac(1, q.f) + '</b>'; }
function _scaleCalc(q, a) { return q.up ? a + ' × ' + q.f + ' = ' + a * q.f : a + ' ÷ ' + q.f + ' = ' + a / q.f; }

/* 選項：答案＋錯的想法（cands 依序挑，重複或不合理的跳過），湊滿三個由小到大排 */
function _scaleOpts(ans, cands, unit) {
  var vals = [ans];
  cands.forEach(function(v) { if (vals.length < 3 && v > 0 && vals.indexOf(v) < 0) vals.push(v); });
  return vals.sort(function(x, y) { return x - y; }).map(function(v) { return { k: String(v), html: v + ' ' + unit }; });
}

function _scaleText(q) {
  var a = q.names.a, b = q.names.b, f = q.f;
  if (q.kind === 'ratio') return { ask: q.up ? '乙是甲的幾倍放大圖？' : '乙是甲的幾分之幾縮小圖？',
    opts: [2, 3, 4].map(function(n) { return { k: String(n), html: q.up ? n + ' 倍' : _frac(1, n) }; }), ans: String(f) };
  var pre = '乙是甲的 ' + _scaleName(q) + '，';
  if (q.kind === 'len') {
    var opp = 3 - q.ask[0] - q.ask[1], ans = q.lensB[opp];
    /* 錯的想法：以為跟甲一樣長、乘除弄反、拿錯邊 */
    return { ask: pre + _ovl(_congSideName(b, q.ask)) + ' 是幾公分？',
      opts: _scaleOpts(ans, [q.lens[opp], q.up ? q.lens[opp] + f : q.lens[opp] - f, q.lensB[(opp + 1) % 3],
        q.lensB[(opp + 2) % 3], ans + 1], '公分'), ans: String(ans) };
  }
  /* deg：錯的想法是角也跟著放大縮小 */
  var d = q.angs[q.ask], wrong = q.up ? d * f : d / f;
  return { ask: pre + '∠' + b[q.ask] + ' 是幾度？',
    opts: _scaleOpts(d, [wrong < 180 && wrong === Math.round(wrong) ? wrong : 0,
      q.angs[(q.ask + 1) % 3], q.angs[(q.ask + 2) % 3]], '度'), ans: String(d) };
}

function _scaleExplain(q) {
  var a = q.names.a, b = q.names.b;
  if (q.kind === 'deg') return '∠' + b[q.ask] + ' 的對應角是 ∠' + a[q.ask] + '。圖形放大或縮小，<b>角的大小不會變</b>，所以是 <b>' + q.angs[q.ask] + ' 度</b>。';
  var opp = 3 - q.ask[0] - q.ask[1], sa = _ovl(_congSideName(a, q.ask)), sb = _ovl(_congSideName(b, q.ask));
  if (q.kind === 'len') return sb + ' 的對應邊是 ' + sa + '（' + q.lens[opp] + ' 公分），' + _scaleCalc(q, q.lens[opp]) + '，所以是 <b>' + q.lensB[opp] + ' 公分</b>。';
  return sa + ' 的對應邊是 ' + sb + '，' + _scaleCalc(q, q.lens[opp]) + '。每一條對應邊都是甲的 ' +
    (q.up ? '<b>' + q.f + ' 倍</b>' : '<b>' + _frac(1, q.f) + '</b>') + '，所以乙是甲的 <b>' + _scaleName(q) + '</b>。';
}
