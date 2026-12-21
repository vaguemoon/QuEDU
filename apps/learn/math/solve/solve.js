/* solve.js — 解題趣：應用題解題，一題拆成一步一步填（測驗兼教學）
 *
 * 題型（ITEMS）：目前只有「間隔問題」（四下 8-1）
 *   要算什麼（KINDS）：求數量（路燈幾盞）、求間隔數、求間隔長、求總長（含「第 a 個到第 b 個」）、綜合
 *   情況（CASES）：兩端都有（數量＝間隔數＋1）、一端有一端沒有（數量＝間隔數）、兩端都沒有（數量＝間隔數−1）、
 *                  圍成一圈（數量＝間隔數）、綜合
 * 作答：題目下面有圖（線段或圓，中間用 ⋯ 省略，兩端畫出有沒有東西），解法拆成幾步，
 *       用數字鍵一格一格填、比一比那一步點選項；前一步填對才出現下一步。
 *   練習：填錯搖一下＋出現這一格的提示；同一格錯兩次幫他填好往下。
 *   測驗：填錯直接幫他填好、出提示，這題放進下一輪重考。
 *   每一格都第一次就對才算答對（自動下一題）；有錯就不計分，步驟留在畫面上等「下一題」。
 * 做完把圖畫成完整的（每個東西都畫出來、間隔編號）。
 * 進度存 students/{id}/progress/solve（totalCorrect、status.{item}_{kind}_{case}）。
 * 依賴：shared.js（quApp、sfxCorrect、sfxWrong、sfxCelebrate、showToast、escHtml）
 */
'use strict';

var COUNTS = [5, 10];   // 一輪幾題（首頁選）
function masterMin(n) { return Math.ceil(n * 0.9); }

var ITEMS = [
  { id: 'interval', icon: '📏', name: '間隔問題', ex: '路燈、種樹、掛鉤' }
];
var KINDS = [
  { id: 'count', icon: '💡', name: '求數量',   ex: '每隔 20 公尺一盞，共幾盞？' },
  { id: 'gaps',  icon: '🔢', name: '求間隔數', ex: '有 5 盞，有幾個間隔？' },
  { id: 'gap',   icon: '↔️', name: '求間隔長', ex: '每兩盞相隔幾公尺？' },
  { id: 'total', icon: '📏', name: '求總長',   ex: '一共長幾公尺？' },
  { id: 'mix',   icon: '🔀', name: '綜合',     ex: '上面四種混合' }
];
var CASES = [
  { id: 'both',   icon: '🌸➖🌸', name: '兩端都有',         ex: '數量 ＝ 間隔數 ＋ 1' },
  { id: 'one',    icon: '➖➖🌸', name: '一端有、一端沒有', ex: '數量 ＝ 間隔數' },
  { id: 'none',   icon: '➖🌸➖', name: '兩端都沒有',       ex: '數量 ＝ 間隔數 − 1' },
  { id: 'circle', icon: '⭕',     name: '圍成一圈',         ex: '數量 ＝ 間隔數' },
  { id: 'mix',    icon: '🔀',     name: '綜合',             ex: '上面四種混合' }
];
var REL = { both: 1, one: 0, none: -1, circle: 0 };   // 數量 ＝ 間隔數 ＋ REL

var cfg = { item: 'interval', kind: 'count', cs: 'both', count: 10 };
try { var _saved = JSON.parse(localStorage.getItem('solve-cfg') || 'null'); if (_saved) cfg = Object.assign(cfg, _saved); } catch (e) {}
var levelStatus = {};   // { 'interval_count_both': 'practiced' | 'mastered' }
var round = null;
var lastMode = 'practice';

/* ══ 工具 ══ */
function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function byId(list, id) { return list.find(function(x) { return x.id === id; }); }
function N(x) { return '<span class="sv-num">' + x + '</span>'; }
function fill(s, c) { return s.replace(/\{v\}/g, c.v); }

/* ══ 情境 ══
   place 題目開頭、len 問「長幾公尺」時的稱呼、v 動詞（設、種、裝…）、ds 每段長可以出的數 */
var LINE_CTX = [
  { place: '一座橋',       len: '橋',   u: '公尺', obj: '路燈', cls: '盞', ic: '💡', v: '設', ds: [5, 8, 10, 12, 15, 20, 25] },
  { place: '一條步道',     len: '步道', u: '公尺', obj: '樹',   cls: '棵', ic: '🌳', v: '種', ds: [2, 3, 4, 5, 6, 8, 10] },
  { place: '一條窗簾軌道', len: '軌道', u: '公分', obj: '掛鉤', cls: '個', ic: '📎', v: '裝', ds: [10, 12, 15, 20, 25] },
  { place: '一條走廊',     len: '走廊', u: '公尺', obj: '盆花', cls: '盆', ic: '🌷', v: '放', ds: [2, 3, 4, 5, 6] },
  { place: '一條緞帶',     len: '緞帶', u: '公分', obj: '鈕扣', cls: '顆', ic: '🔘', v: '縫', ds: [4, 5, 6, 8, 10, 12] },
  { place: '一條繩子',     len: '繩子', u: '公分', obj: '繩結', cls: '個', ic: '🎀', v: '綁', ds: [6, 8, 10, 12, 15] },
  { place: '一條直跑道',   len: '跑道', u: '公尺', obj: '旗子', cls: '枝', ic: '🚩', v: '插', ds: [5, 10, 20, 25, 30] }
];
var CIRCLE_CTX = [
  { place: '圓形蛋糕', u: '公分', obj: '奶油花', cls: '朵', ic: '🌸', v: '裝飾', ds: [3, 4, 5, 6] },
  { place: '圓形池塘', u: '公尺', obj: '告示牌', cls: '個', ic: '⚠️', v: '立',   ds: [10, 20, 25, 30, 50] },
  { place: '圓形花圃', u: '公尺', obj: '日日春', cls: '棵', ic: '🌼', v: '種',   ds: [2, 3, 4, 5] },
  { place: '環形跑道', u: '公尺', obj: '指標牌', cls: '個', ic: '🚩', v: '立',   ds: [20, 25, 40, 50] }
];
var END_DO  = { both: '兩端都要{v}', one: '起點不{v}、終點要{v}', none: '兩端都不{v}' };
var END_HAS = { both: '兩端都有', one: '起點沒有、終點有', none: '兩端都沒有' };

/* ══ 出題 ══ */
var lastCtx = null;
function makeQuestion() {
  var kind = cfg.kind === 'mix' ? pick(['count', 'gaps', 'gap', 'total']) : cfg.kind;
  var cs = cfg.cs === 'mix' ? pick(['both', 'one', 'none', 'circle']) : cfg.cs;
  var pool = cs === 'circle' ? CIRCLE_CTX : LINE_CTX, c;
  do { c = pick(pool); } while (c === lastCtx && pool.length > 1);
  lastCtx = c;
  var g = ri(5, cs === 'circle' ? 16 : 20), d = pick(c.ds);
  var q = { kind: kind, cs: cs, c: c, g: g, d: d, L: g * d, n: g + REL[cs], ab: null };
  var o = c.obj, cl = c.cls, u = c.u, txt;
  if (kind === 'total' && cs === 'both' && Math.random() < 0.5) {
    var a = ri(1, q.n - 3), b = ri(a + 2, q.n);
    q.ab = { a: a, b: b };
    txt = c.place + '上' + c.v + '了 ' + N(q.n) + ' ' + cl + o + '，兩端都有，每兩' + cl + '相隔 ' + N(d) + ' ' + u +
          '，從第 ' + N(a) + ' ' + cl + '到第 ' + N(b) + ' ' + cl + '相隔幾' + u + '？';
    q.answer = (b - a) * d; q.unit = u;
  } else if (cs === 'circle') {
    txt = {
      count: c.place + '的周長是 ' + N(q.L) + ' ' + u + '，沿著周圍每隔 ' + N(d) + ' ' + u + c.v + '一' + cl + o + '，共要' + c.v + '幾' + cl + '？',
      gaps:  c.place + '的周圍' + c.v + '了 ' + N(q.n) + ' ' + cl + o + '，' + o + '之間一共有幾個間隔？',
      gap:   c.place + '的周長是 ' + N(q.L) + ' ' + u + '，沿著周圍' + c.v + '了 ' + N(q.n) + ' ' + cl + o + '，每兩' + cl + '之間的距離都一樣，每兩' + cl + '相隔幾' + u + '？',
      total: '沿著' + c.place + '的周圍' + c.v + '了 ' + N(q.n) + ' ' + cl + o + '，每兩' + cl + '相隔 ' + N(d) + ' ' + u + '，' + c.place + '的周長是幾' + u + '？'
    }[kind];
  } else {
    var doIt = fill(END_DO[cs], c), has = END_HAS[cs];
    txt = {
      count: c.place + '長 ' + N(q.L) + ' ' + u + '，每隔 ' + N(d) + ' ' + u + c.v + '一' + cl + o + '，' + doIt + '，共要' + c.v + '幾' + cl + '？',
      gaps:  c.place + '上' + c.v + '了 ' + N(q.n) + ' ' + cl + o + '，' + has + '，' + o + '之間一共有幾個間隔？',
      gap:   c.place + '長 ' + N(q.L) + ' ' + u + '，要' + c.v + ' ' + N(q.n) + ' ' + cl + o + '，' + doIt + '，每兩' + cl + '之間的距離都一樣，每兩' + cl + '相隔幾' + u + '？',
      total: c.place + '上' + c.v + '了 ' + N(q.n) + ' ' + cl + o + '，' + has + '，每兩' + cl + '相隔 ' + N(d) + ' ' + u + '，' + c.len + '長幾' + u + '？'
    }[kind];
  }
  q.text = txt;
  if (!q.ab) {
    q.answer = { count: q.n, gaps: q.g, gap: d, total: q.L }[kind];
    q.unit = { count: cl, gaps: '個', gap: u, total: u }[kind];
  }
  return q;
}

/* 測驗：不拆步驟，直接填答案（使用者 2026-12 要求）；答錯才把練習的步驟全部填好列出來當解法 */
function buildAnswerOnly(q) {
  q.cells = [{ type: 'num', v: q.answer, tip: '', val: '', st: '', miss: 0 }];
  q.steps = [{ t: '算出答案', row: [{ w: '答：' }, { c: 0 }, { w: q.unit }], first: 0 }];
}
function showSolution(q) {
  buildSteps(q);
  q.cells.forEach(function(cl) { cl.val = String(cl.v); cl.st = 'shown'; });
}

/* 每題拆成幾步：cells 是要填的格子（num 用數字鍵、choice 點選項），steps 是畫面上的每一步 */
function buildSteps(q) {
  var c = q.c, o = c.obj, cl = c.cls, u = c.u, rel = REL[q.cs], n = q.n, g = q.g, d = q.d;
  var cells = [], steps = [];
  function cell(type, v, tip) { cells.push({ type: type, v: v, tip: tip, val: '', st: '', miss: 0 }); return { c: cells.length - 1 }; }
  function W(s) { return { w: s }; }
  var relTip = {
    both:   '看圖的兩端：兩端都有' + o + '，' + o + '比間隔多 1',
    one:    '看圖的兩端：一端有、一端沒有，' + o + '和間隔一樣多',
    none:   '看圖的兩端：兩端都沒有' + o + '，' + o + '比間隔少 1',
    circle: '圍成一圈，頭尾接在一起，' + o + '和間隔一樣多'
  }[q.cs];
  function relStep() { steps.push({ t: o + '的數量和間隔數比一比', row: [cell('choice', rel, relTip)] }); }
  function gFromN() {
    steps.push({ t: '有幾個間隔？', row:
      rel === 1  ? [n, '−', 1, '=', cell('num', g, n + ' − 1 ＝ ？')] :
      rel === -1 ? [n, '+', 1, '=', cell('num', g, n + ' + 1 ＝ ？')] :
                   [W('一樣多：'), cell('num', g, '一樣多，間隔也是 ' + n + ' 個')] });
  }
  if (q.ab) {
    var a = q.ab.a, b = q.ab.b;
    steps.push({ t: '第 ' + a + ' ' + cl + '到第 ' + b + ' ' + cl + '有幾個間隔？',
                 row: [b, '−', a, '=', cell('num', b - a, '第 ' + a + ' 到第 ' + b + ' ' + cl + '：' + b + ' − ' + a + ' ＝ ？ 個間隔')] });
    steps.push({ t: '相隔幾' + u + '？', row: [b - a, '×', d, '=', cell('num', q.answer, (b - a) + ' 個間隔，每個 ' + d + ' ' + u + '：' + (b - a) + ' × ' + d + ' ＝ ？')] });
  } else if (q.kind === 'count') {
    steps.push({ t: '有幾個間隔？', row: [q.L, '÷', d, '=', cell('num', g, '全長 ÷ 每段長 ＝ 間隔數：' + q.L + ' ÷ ' + d + ' ＝ ？')] });
    relStep();
    steps.push({ t: '共有幾' + cl + o + '？', row:
      rel === 1  ? [g, '+', 1, '=', cell('num', n, g + ' + 1 ＝ ？')] :
      rel === -1 ? [g, '−', 1, '=', cell('num', n, g + ' − 1 ＝ ？')] :
                   [W('一樣多：'), cell('num', n, '一樣多，也是 ' + g + ' ' + cl)] });
  } else if (q.kind === 'gaps') {
    relStep(); gFromN();
  } else if (q.kind === 'gap') {
    relStep(); gFromN();
    steps.push({ t: '每兩' + cl + '相隔幾' + u + '？', row: [q.L, '÷', g, '=', cell('num', d, '全長 ÷ 間隔數 ＝ 間隔長：' + q.L + ' ÷ ' + g + ' ＝ ？')] });
  } else {
    relStep(); gFromN();
    steps.push({ t: (q.cs === 'circle' ? '周長' : c.len + '長') + '幾' + u + '？', row: [g, '×', d, '=', cell('num', q.L, '間隔數 × 間隔長 ＝ 全長：' + g + ' × ' + d + ' ＝ ？')] });
  }
  /* 每一步從哪一格開始 */
  steps.forEach(function(s) { s.first = s.row.filter(function(t) { return t && t.c !== undefined; })[0].c; });
  q.cells = cells; q.steps = steps;
}
function relLabel(q, v) { return v === 1 ? q.c.obj + '比間隔多 1' : v === -1 ? q.c.obj + '比間隔少 1' : '一樣多'; }

/* ══ 圖 ══
   線段：沒做完時只畫前三段、⋯、最後一段（不讓學生用數的），兩端照情況畫東西或空圈「沒有」；
   做完畫完整的，每段下面標間隔編號。圓：沒做完畫一部分東西、其餘虛線；做完整圈都畫。 */
function svgOpen(h) { return '<svg class="sv-pic" viewBox="0 0 640 ' + h + '" xmlns="http://www.w3.org/2000/svg">'; }
function segLabel(q) {
  if (q.kind === 'gaps') return null;
  if (q.kind === 'gap' && !q.done) return { t: '？', unk: true };
  return { t: q.d + ' ' + q.c.u };
}
function totalLabel(q) {
  if (q.kind === 'gaps') return null;
  if ((q.kind === 'total') && !q.done) return { t: '？', unk: true };
  return { t: (q.ab ? q.answer : q.L) + ' ' + q.c.u };
}
function txt(x, y, cls, s, extra) { return '<text x="' + x + '" y="' + y + '" class="' + cls + '"' + (extra || '') + '>' + s + '</text>'; }

function linePic(q, full) {
  var y = 92, x0 = 50, x1 = 590, cs = q.ab ? 'both' : q.cs, gg = q.ab ? q.ab.b - q.ab.a : q.g;
  var xs = [], segs = [], dots = null, i;
  if (full) {
    for (i = 0; i <= gg; i++) xs.push(x0 + (x1 - x0) * i / gg);
    for (i = 0; i < gg; i++) segs.push([i, i + 1]);
  } else {
    xs = [50, 150, 250, 350, 490, 590]; segs = [[0, 1], [1, 2], [2, 3], [4, 5]]; dots = [3, 4];
  }
  var last = xs.length - 1, fs = full ? Math.min(34, (x1 - x0) / gg * 0.9) : 34;
  var h = svgOpen(totalLabel(q) ? 190 : 130);   // 沒有全長那一行就不要留空白
  segs.forEach(function(s) { h += '<line class="p-line" x1="' + xs[s[0]] + '" y1="' + y + '" x2="' + xs[s[1]] + '" y2="' + y + '"/>'; });
  if (dots) h += '<line class="p-dots" x1="' + (xs[dots[0]] + 16) + '" y1="' + y + '" x2="' + (xs[dots[1]] - 16) + '" y2="' + y + '"/>';
  xs.forEach(function(x, k) {
    var has = (k > 0 && k < last) || (k === 0 && cs === 'both') || (k === last && cs !== 'none');
    if (has) {
      h += '<circle class="p-tick" cx="' + x + '" cy="' + y + '" r="5"/>' +
           txt(x, y - fs * 0.85, 'p-obj', q.c.ic, ' font-size="' + fs + '"');
    } else {
      h += '<circle class="p-empty" cx="' + x + '" cy="' + y + '" r="9"/>' + txt(x, y - 22, 'p-empty-t', '沒有');
    }
  });
  if (q.ab) {
    h += txt(xs[0], 18, 'p-ord', '第 ' + q.ab.a + ' ' + q.c.cls) + txt(xs[last], 18, 'p-ord', '第 ' + q.ab.b + ' ' + q.c.cls);
  }
  var sl = segLabel(q);
  if (full) {
    segs.forEach(function(s, k) { h += txt((xs[s[0]] + xs[s[1]]) / 2, y + 26, 'p-no', k + 1); });
  } else if (sl) {
    segs.forEach(function(s) { h += txt((xs[s[0]] + xs[s[1]]) / 2, y + 28, 'p-seg' + (sl.unk ? ' p-unk' : ''), sl.t); });
  }
  var tl = totalLabel(q);
  if (tl) {
    var by = y + 44;
    h += '<path class="p-brace" d="M' + x0 + ' ' + (by - 6) + ' V' + by + ' H' + x1 + ' V' + (by - 6) + '"/>' +
         txt((x0 + x1) / 2, by + 26, 'p-total' + (tl.unk ? ' p-unk' : ''), (full && sl && !sl.unk ? '每段 ' + sl.t + '，' : '') + '全長 ' + tl.t);
  }
  return h + '</svg>';
}

function arcPath(cx, cy, r, a0, a1) {
  function pt(a) { var t = a * Math.PI / 180; return (cx + r * Math.cos(t)).toFixed(1) + ' ' + (cy + r * Math.sin(t)).toFixed(1); }
  return 'M' + pt(a0) + ' A' + r + ' ' + r + ' 0 ' + (a1 - a0 > 180 ? 1 : 0) + ' 1 ' + pt(a1);
}
function circlePic(q, full) {
  var cx = 210, cy = 98, r = 70, h = svgOpen(196), angs = [], i;
  if (full) {
    h += '<circle class="p-circle" cx="' + cx + '" cy="' + cy + '" r="' + r + '"/>';
    for (i = 0; i < q.g; i++) angs.push(-90 + 360 * i / q.g);
  } else {
    h += '<path class="p-circle" d="' + arcPath(cx, cy, r, -90, 135) + '"/>' +
         '<path class="p-circle-dash" d="' + arcPath(cx, cy, r, 147, 258) + '"/>';
    for (i = 0; i < 6; i++) angs.push(-90 + 45 * i);
  }
  var fs = full ? Math.min(28, 2 * Math.PI * r / q.g * 0.8) : 26;
  angs.forEach(function(a) {
    var t = a * Math.PI / 180, x = cx + r * Math.cos(t), y = cy + r * Math.sin(t);
    h += '<circle class="p-tick" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4"/>' +
         txt(x.toFixed(1), (y - 2).toFixed(1), 'p-obj', q.c.ic, ' font-size="' + fs + '"');
  });
  var sl = segLabel(q);
  if (sl && !full) {
    var m = (-90 + 22.5) * Math.PI / 180;
    h += txt((cx + (r + 30) * Math.cos(m)).toFixed(1), (cy + (r + 30) * Math.sin(m)).toFixed(1), 'p-seg' + (sl.unk ? ' p-unk' : ''), sl.t);
  }
  if (full) h += txt(cx, cy + 6, 'p-no', q.g + ' 個間隔');
  var tl = totalLabel(q);
  if (tl) h += txt(440, 92, 'p-total' + (tl.unk ? ' p-unk' : ''), '周長 ' + tl.t);
  if (full && sl) h += txt(440, 124, 'p-seg', '每段 ' + sl.t);
  return h + '</svg>';
}
function picSvg(q, full) { return q.cs === 'circle' && !q.ab ? circlePic(q, full) : linePic(q, full); }

/* ══ 首頁選單 ══ */
function statusKey(item, kind, cs) { return item + '_' + kind + '_' + cs; }

function renderPickers() {
  if (!byId(ITEMS, cfg.item)) cfg.item = ITEMS[0].id;
  if (!byId(KINDS, cfg.kind)) cfg.kind = KINDS[0].id;
  if (!byId(CASES, cfg.cs)) cfg.cs = CASES[0].id;
  if (COUNTS.indexOf(cfg.count) < 0) cfg.count = 10;
  function card(x, on, onclick, extraCls) {
    return '<button class="pick-card' + (on ? ' on' : '') + (extraCls || '') + '" onclick="' + onclick + '">' +
      '<span class="pick-icon">' + x.icon + '</span>' +
      '<span class="pick-name">' + x.name + '</span>' +
      '<span class="pick-ex">' + escHtml(x.ex) + '</span></button>';
  }
  document.getElementById('item-grid').innerHTML = ITEMS.map(function(i) { return card(i, i.id === cfg.item, "setCfg('item','" + i.id + "')"); }).join('');
  document.getElementById('kind-grid').innerHTML = KINDS.map(function(k) { return card(k, k.id === cfg.kind, "setCfg('kind','" + k.id + "')"); }).join('');
  document.getElementById('case-grid').innerHTML = CASES.map(function(c) {
    var st = levelStatus[statusKey(cfg.item, cfg.kind, c.id)];
    return card(c, c.id === cfg.cs, "setCfg('cs','" + c.id + "')", st ? ' st-' + st : '');
  }).join('');
  document.getElementById('count-seg').innerHTML = COUNTS.map(function(n) {
    return '<button class="count-btn' + (n === cfg.count ? ' on' : '') + '" onclick="setCfg(\'count\',' + n + ')">' + n + '</button>';
  }).join('');
}
function setCfg(k, v) {
  cfg[k] = v;
  try { localStorage.setItem('solve-cfg', JSON.stringify(cfg)); } catch (e) {}
  renderPickers();
}

function showPage(name) {
  document.querySelectorAll('.page').forEach(function(el) { el.classList.remove('active'); });
  document.getElementById('page-' + name).classList.add('active');
  document.getElementById('topbar-back').classList.toggle('hidden', name === 'home');
  quScrollTop();   // shared/scroll-top.js：iPad 上連主頁外層一起捲回最上面
}
function goHome() { round = null; renderPickers(); showPage('home'); }

/* ══ 一輪 ══ */
function startRound(mode) {
  lastMode = mode;
  var qs = [];
  for (var i = 0; i < cfg.count; i++) qs.push(makeQuestion());
  round = { mode: mode, qs: qs, idx: 0, correct: 0, failed: [], roundNo: 1, firstRoundCorrect: 0, firstRoundTotal: qs.length,
            totalAnswered: 0, totalCorrect: 0 };
  document.getElementById('hud-mode').textContent = (mode === 'exam' ? '📝 測驗' : '🎯 練習') + '・' +
    byId(KINDS, cfg.kind).name + '・' + byId(CASES, cfg.cs).name;
  showPage('game');
  renderQuestion();
}

function curQ() { return round.qs[round.idx]; }

function renderQuestion() {
  var q = curQ();
  q.done = false; q.miss = 0; q.ci = 0; q.tip = ''; q.tipAt = -1; q.badCh = null; q.failed = false;
  if (round.mode === 'exam') buildAnswerOnly(q); else buildSteps(q);
  var hudR = document.getElementById('hud-round');
  hudR.classList.toggle('hidden', round.mode !== 'exam');
  hudR.textContent = 'Round ' + round.roundNo;
  document.getElementById('hud-progress').textContent = '第 ' + (round.idx + 1) + ' / ' + round.qs.length + ' 題';
  document.getElementById('hud-correct').textContent = round.correct;
  hideFeedback();
  setKeypad(true);
  renderArea();
}

/* ── 畫面 ── */
function cellHtml(q, i) {
  var cl = q.cells[i], act = !q.done && i === q.ci;
  if (cl.type === 'choice') {
    if (cl.st === 'done' || cl.st === 'shown') return '<span class="sv-chosen ' + cl.st + '">' + escHtml(relLabel(q, cl.v)) + '</span>';
    return '<span class="sv-choices">' + [1, 0, -1].map(function(v) {
      return '<button class="sv-choice' + (q.badCh === v ? ' bad' : '') + '" data-ch="' + v + '">' + escHtml(relLabel(q, v)) + '</button>';
    }).join('') + '</span>';
  }
  return '<span class="sv-cell' + (act ? ' active' : '') + (cl.st ? ' ' + cl.st : '') + '">' + escHtml(cl.val) + '</span>';
}
function rowHtml(q, row) {
  return row.map(function(t) {
    if (t && t.c !== undefined) return cellHtml(q, t.c);
    if (t && t.w) return '<span class="w">' + escHtml(t.w) + '</span>';
    return '<span>' + escHtml(String(t)) + '</span>';
  }).join('');
}
function renderArea() {
  var q = curQ();
  var h = '<div class="sv-story"><span class="sv-icon">' + q.c.ic + '</span><div class="sv-text">' + q.text + '</div></div>';
  h += picSvg(q, q.done);
  h += '<div class="sv-steps">';
  q.steps.forEach(function(s, k) {
    if (!q.done && s.first > q.ci) return;
    var next = q.steps[k + 1], end = next ? next.first : q.cells.length;
    var cur = !q.done && q.ci >= s.first && q.ci < end;
    h += '<div class="sv-step' + (cur ? ' cur' : '') + '"><div class="sv-step-t">' + (k + 1) + '. ' + escHtml(s.t) + '</div>' +
      '<div class="sv-row">' + rowHtml(q, s.row) + '</div>';
    if (q.tip && q.tipAt >= s.first && q.tipAt < end) h += '<div class="sv-tip">💡 ' + escHtml(q.tip) + '</div>';
    h += '</div>';
  });
  h += '</div>';
  if (q.done) h += '<div class="sv-ans">答：<b>' + q.answer + '</b> ' + q.unit + '</div>';
  document.getElementById('q-area').innerHTML = h;
}

/* ══ 作答 ══ */
function pressKey(k) {
  if (!round) return;
  var q = curQ();
  if (q.done) return;
  var cl = q.cells[q.ci];
  if (cl.type === 'choice') { if (k !== 'del') showToast('點上面的選項'); return; }
  if (cl.st === 'bad') { cl.st = ''; cl.val = ''; }
  if (k === 'ok') {
    if (cl.val === '') { showToast('先填數字喔'); return; }
    judge(q, parseInt(cl.val, 10));
    return;
  }
  if (k === 'del') cl.val = cl.val.slice(0, -1);
  else if (cl.val === '0') cl.val = k;
  else if (cl.val.length < 5) cl.val += k;
  renderArea();
}
function chooseRel(v) {
  if (!round) return;
  var q = curQ(), cl = q.cells[q.ci];
  if (q.done || !cl || cl.type !== 'choice') return;
  judge(q, v);
}

function judge(q, given) {
  var i = q.ci, cl = q.cells[i];
  if (given === cl.v) {
    cl.st = 'done';
    cl.val = String(cl.v);
    if (q.tipAt === i) { q.tip = ''; q.tipAt = -1; }
    q.badCh = null;
    advance(q);
    return;
  }
  cl.miss++; q.miss++;
  try { sfxWrong(); } catch (e) {}
  /* 測驗：答錯列出整題的解法（步驟都填好），這題下一輪重考；練習：出這一格的提示，同一格錯兩次才幫他填 */
  if (round.mode === 'exam') {
    if (!q.failed) { q.failed = true; round.failed.push(q); }
    showSolution(q); q.ci = q.cells.length - 1;
    advance(q);
    return;
  }
  q.tip = cl.tip; q.tipAt = i;
  if (cl.miss >= 2) {
    cl.st = 'shown'; cl.val = String(cl.v); q.badCh = null;
    advance(q);
    return;
  }
  if (cl.type === 'choice') {
    q.badCh = given; renderArea();
    setTimeout(function() { if (round && curQ() === q && q.ci === i) { q.badCh = null; renderArea(); } }, 700);
    return;
  }
  cl.st = 'bad'; renderArea();
  setTimeout(function() { if (round && curQ() === q && q.ci === i && cl.st === 'bad') { cl.st = ''; cl.val = ''; renderArea(); } }, 900);
}

function advance(q) {
  q.ci++;
  if (q.ci < q.cells.length) {
    if (!q.miss) { try { sfxCorrect(); } catch (e) {} }
    renderArea();
    return;
  }
  q.done = true;
  setKeypad(false);
  round.totalAnswered++;
  renderArea();
  if (!q.miss) {
    round.correct++; round.totalCorrect++;
    document.getElementById('hud-correct').textContent = round.correct;
    try { sfxCorrect(); } catch (e) {}
    showFeedback('ok', '⭕ 答對了！', '');
    setTimeout(function() { if (round && curQ() === q) nextQuestion(); }, 1500);
    return;
  }
  if (round.mode === 'exam') { showFeedback('bad', '答案是 ' + q.answer + ' ' + q.unit + '，看看上面是怎麼算的', '', true); return; }
  var helped = q.cells.some(function(c) { return c.st === 'shown'; });
  showFeedback('bad', helped ? '橘色的格子是幫你填的，看一看再按下一題' : '做完了！有算錯的地方，看一看再按下一題', '', true);
}

function nextQuestion() {
  if (!round || !curQ().done) return;
  round.idx++;
  if (round.idx >= round.qs.length) { finishRound(); return; }
  renderQuestion();
}

/* ══ 一輪結束 ══ */
function finishRound() {
  var r = round, n = r.qs.length, c = r.correct;
  if (r.roundNo === 1) r.firstRoundCorrect = c;
  var icon = document.getElementById('result-icon'), title = document.getElementById('result-title');
  var score = document.getElementById('result-score'), sub = document.getElementById('result-sub');
  var again = document.getElementById('btn-again');
  score.innerHTML = '<b>' + c + '</b> / ' + n + ' 題' + (r.mode === 'exam' ? '答對' : '一次就答對');

  if (r.mode === 'exam' && r.failed.length) {
    icon.textContent = '📊';
    title.textContent = 'Round ' + r.roundNo + ' 結算';
    sub.textContent = '還有 ' + r.failed.length + ' 題要再挑戰，答對才算完成';
    again.textContent = '開始 Round ' + (r.roundNo + 1) + ' ▶';
    again.onclick = nextExamRound;
    showPage('result');
    return;
  }

  var key = statusKey(cfg.item, cfg.kind, cfg.cs), prev = levelStatus[key];
  if (r.mode === 'exam') {
    var total = r.firstRoundTotal, need = masterMin(total), passed = r.firstRoundCorrect >= need;
    if (passed) levelStatus[key] = 'mastered';
    else if (prev !== 'mastered') levelStatus[key] = 'practiced';
    icon.textContent = passed ? '🏆' : '💪';
    title.textContent = passed ? '測驗通過！' : '全部完成！';
    score.innerHTML = '第一輪 <b>' + r.firstRoundCorrect + '</b> / ' + total + ' 題答對';
    sub.textContent = passed ? '這個情況標上 ✓ 測驗通過'
      : '第一輪' + (need === total ? '要全部答對' : '答對 ' + need + ' 題以上') + '才算通過，多練習再來測驗吧' + (r.roundNo > 1 ? '（共 ' + r.roundNo + ' 輪）' : '');
    try { passed ? sfxCelebrate() : sfxCorrect(); } catch (e) {}
  } else {
    if (!prev) levelStatus[key] = 'practiced';
    icon.textContent = c === n ? '🏆' : c >= n * 0.7 ? '🎉' : '💪';
    title.textContent = c === n ? '全部一次答對，太厲害了！' : c >= n * 0.7 ? '做得很好！' : '再練習一次吧！';
    sub.textContent = '每一格都一次就填對的題數';
    try { if (c === n) sfxCelebrate(); } catch (e) {}
  }
  again.textContent = '再一次';
  again.onclick = function() { startRound(lastMode); };
  saveProgress(r.totalCorrect, r.totalAnswered, key, levelStatus[key] !== prev ? levelStatus[key] : null);
  showPage('result');
}

/* 測驗下一輪：只考上一輪錯的（題目不換） */
function nextExamRound() {
  var r = round;
  r.qs = r.failed.slice(); r.failed = []; r.idx = 0; r.correct = 0; r.roundNo++;
  showPage('game');
  renderQuestion();
}

function setKeypad(on) {
  document.querySelectorAll('#keypad .key').forEach(function(k) { k.disabled = !on; });
}
function hideFeedback() {
  document.getElementById('feedback').classList.add('hidden');
  document.getElementById('btn-next').classList.add('hidden');
}
function showFeedback(kind, head, body, withNext) {
  var fb = document.getElementById('feedback');
  fb.classList.remove('hidden', 'is-ok', 'is-bad');
  if (kind === 'ok') fb.classList.add('is-ok');
  if (kind === 'bad') fb.classList.add('is-bad');
  document.getElementById('fb-head').textContent = head;
  document.getElementById('fb-body').innerHTML = body || '';
  var nb = document.getElementById('btn-next');
  nb.classList.toggle('hidden', !withNext);
  nb.textContent = round.idx + 1 >= round.qs.length ? '看結果 ▶' : '下一題 ▶';
  if (kind !== 'ok') setTimeout(function() { try { quScrollIntoView(fb, 'nearest', true); } catch (e) {} }, 50);   // 不用原生 scrollIntoView：iPad 上會連主頁一起捲（shared/scroll-top.js）
}

/* ══ 複習：四種情況各畫一個 4 段的例子＋怎麼算 ══ */
function openReview() { showPage('review'); renderReview(); }
function renderReview() {
  var ic = '🌸', ex = { kind: 'gaps', done: true, g: 4, c: { ic: ic, cls: '朵', u: '公尺' }, ab: null };
  function box(cs, head, rule) {
    return '<div class="rv-box"><div class="rv-h">' + head + '</div>' + picSvg(Object.assign({}, ex, { cs: cs }), true) +
      '<div class="rv-rule">' + rule + '</div></div>';
  }
  var h = '<div class="rv-box wide"><div class="rv-h">先看兩端有沒有東西</div><div class="rv-rule">' +
    '間隔數 ＝ 全長 ÷ 間隔長　<span class="fx">80 ÷ 20 ＝ 4</span><br>' +
    '間隔長 ＝ 全長 ÷ 間隔數　<span class="fx">80 ÷ 4 ＝ 20</span><br>' +
    '全長 ＝ 間隔數 × 間隔長　<span class="fx">4 × 20 ＝ 80</span><br>' +
    '算出間隔數以後，再看兩端有沒有東西，決定東西比間隔<b>多 1</b>、<b>一樣多</b>還是<b>少 1</b>。</div></div>';
  h += box('both', '兩端都有', '5 朵花、4 個間隔<br><b>數量 ＝ 間隔數 ＋ 1</b>　<span class="fx">4 + 1 ＝ 5</span><br><b>間隔數 ＝ 數量 − 1</b>　<span class="fx">5 − 1 ＝ 4</span>');
  h += box('one', '一端有、一端沒有', '4 朵花、4 個間隔<br><b>數量 ＝ 間隔數</b>（一樣多）');
  h += box('none', '兩端都沒有', '3 朵花、4 個間隔<br><b>數量 ＝ 間隔數 − 1</b>　<span class="fx">4 − 1 ＝ 3</span><br><b>間隔數 ＝ 數量 ＋ 1</b>　<span class="fx">3 + 1 ＝ 4</span>');
  h += box('circle', '圍成一圈', '頭尾接在一起：4 朵花、4 個間隔<br><b>數量 ＝ 間隔數</b>（一樣多）');
  h += '<div class="rv-box wide"><div class="rv-h">從第 6 朵到第 9 朵</div>' +
    picSvg(Object.assign({}, ex, { cs: 'both', g: 3, ab: { a: 6, b: 9 } }), true) +
    '<div class="rv-rule">間隔數 ＝ 後面的號碼 − 前面的號碼　<span class="fx">9 − 6 ＝ 3</span>（不用加 1、也不用減 1）</div></div>';
  document.getElementById('rv-body').innerHTML = h;
}

/* ══ 紀錄：students/{id}/progress/solve（讀寫走 shared.js 的 quApp） ══ */
function saveProgress(correct, answered, key, st) {
  /* 沒有狀態要記的時候不要送空的 status：set + merge 遇到空物件會把整個 status 蓋成空的 */
  var extra = null;
  if (st) { extra = { status: {} }; extra.status[key] = st; }
  quApp.saveRound(correct, answered, extra);
}
function loadProgress() {
  quApp.loadProgress().then(function(data) {
    if (data) { levelStatus = data.status || {}; renderPickers(); }
  });
}
function backToHub() { quApp.backToHub(); }

/* ══ 輸入事件（Pointer Events，滑鼠、手指通用） ══ */
document.getElementById('keypad').addEventListener('click', function(e) {
  var b = e.target.closest('.key');
  if (b && !b.disabled) pressKey(b.dataset.k);
});
document.getElementById('q-area').addEventListener('pointerdown', function(e) {
  var b = e.target.closest('[data-ch]');
  if (b) { e.preventDefault(); chooseRel(parseInt(b.dataset.ch, 10)); }
});
document.addEventListener('keydown', function(e) {
  if (!round || !document.getElementById('page-game').classList.contains('active')) return;
  var q = curQ();
  if (q.done) {
    if ((e.key === 'Enter' || e.key === ' ') && !document.getElementById('btn-next').classList.contains('hidden')) { e.preventDefault(); nextQuestion(); }
    return;
  }
  if (/^[0-9]$/.test(e.key)) { e.preventDefault(); pressKey(e.key); }
  else if (e.key === 'Backspace') { e.preventDefault(); pressKey('del'); }
  else if (e.key === 'Enter') { e.preventDefault(); pressKey('ok'); }
});

window.addEventListener('load', function() {
  renderPickers();
  showPage('home');
  quApp.start({ id: 'solve', progress: 'solve', onReady: loadProgress });
});
