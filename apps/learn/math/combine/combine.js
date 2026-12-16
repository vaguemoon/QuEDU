/* combine.js — 併式趣：兩步驟應用題，把「先算」「再算」合併成一個算式（四上 8-1～8-3）
 *
 * 項目（ITEMS）：
 *   換成括號          先算、再算已經給好，寫出合併的算式
 *   先算、再算、合併  應用題，依序寫先算、再算、合併成一個算式（寫對一行才出現下一行）
 *   直接列一個算式    應用題，直接寫合併的算式和答案
 * 程度：加與減／乘除與加減／乘與除／綜合
 * 判定（使用者 2026-12-02 決定）：
 *   先算的部分一定要加括號，沒加算錯（四上的規定，四下才教省略括號，這裡不做）；
 *   + 和 × 兩邊交換位置算對，括號裡、括號外都一樣：8 + (6 × 12) 也對。
 *   一題可以有不只一種列法（果汁：(48 − 12) − 8 或 48 − (12 + 8)），樣板 sts 的第一個是主要列法、後面是其他列法，寫哪一種都算對；
 *   「先算、再算、合併」第一行寫了哪一種，後面兩行就照那一種。
 * 算式用鍵盤一個一個符號輸入（tokens），比對時去掉空白直接比字串，所以不會有浮點或運算順序的問題。
 * 練習：一定要自己寫對才能下一題；同一行第一次錯給方法提示，再錯用圖解動畫演那一行（還是要自己寫）。
 * 測驗：每題一次機會，錯的用圖解動畫公布解法（combine-pic.js）、下一輪重考，第一輪答對九成以上該程度標「測驗通過」。
 * 進度存 students/{id}/progress/combine（totalCorrect、status.{item_level}）。
 * 依賴：shared.js（quApp、sfxCorrect、sfxWrong、sfxCelebrate、showToast、escHtml）；答案不唸出來
 */
'use strict';

var COUNTS = [5, 10];   // 一輪幾題（首頁選）
function masterMin(n) { return Math.ceil(n * 0.9); }

var LEVELS = [
  { id: 'as',  icon: '➕', name: '加與減',     ex: '(75 + 25) − 70' },
  { id: 'md',  icon: '🛒', name: '乘除與加減', ex: '(12 × 6) + 8' },
  { id: 'mm',  icon: '✖️', name: '乘與除',     ex: '(45 × 6) × 5' },
  { id: 'mix', icon: '🔀', name: '綜合',       ex: '上面三種混合' }
];
var ITEMS = [
  { id: 'swap',   icon: '🔁', name: '換成括號',         ex: '先算、再算 → 一個算式' },
  { id: 'steps',  icon: '🪜', name: '先算、再算、合併', ex: '應用題 → 寫三行' },
  { id: 'direct', icon: '🎯', name: '直接列一個算式',   ex: '應用題 → (  ) 算式' }
];

var cfg = { item: 'swap', level: 'as', count: 10 };
try { var _saved = JSON.parse(localStorage.getItem('combine-cfg') || 'null'); if (_saved) cfg = Object.assign(cfg, _saved); } catch (e) {}
var levelStatus = {};   // { 'swap_as': 'practiced' | 'mastered' }
var round = null;
var lastMode = 'practice';

/* ══ 工具 ══ */
function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function itemOf(id) { return ITEMS.find(function(i) { return i.id === id; }); }
function levelOf(id) { return LEVELS.find(function(l) { return l.id === id; }); }
function divisors(n, lo, hi) { var d = []; for (var i = lo; i <= hi; i++) if (n % i === 0) d.push(i); return d; }
function calc(a, op, b) {
  return op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b;
}

/* ══ 題目樣板 ══
   S(a, op1, b, side, op2, c, 先算的意思, 再算的意思, 圖解)：
   side 'L' → (a op1 b) op2 c；side 'R' → c op2 (a op1 b)
   圖解 p(r)：回傳 [先算的圖, 再算的圖]（r＝先算出來的數），寫法見 combine-pic.js */
function S(a, op1, b, side, op2, c, m1, m2, p) { return { a: a, op1: op1, b: b, side: side, op2: op2, c: c, m1: m1, m2: m2, p: p }; }
function N(x) { return '<span class="cb-num" data-num="' + x + '">' + x + '</span>'; }
var NAMES = ['小安', '小樂', '小宇', '小晴', '阿明', '小芸'];

var TPL = {
  as: [
    function() { var a = ri(30, 90), b = ri(10, 40), c = ri(20, a + b - 5);
      return { icon: '🥤', unit: '杯', text: '冰箱裡原有 ' + N(a) + ' 杯綠豆沙，又放進 ' + N(b) + ' 杯，賣掉 ' + N(c) + ' 杯後，冰箱裡還剩下多少杯綠豆沙？',
        sts: [S(a, '+', b, 'L', '−', c, '冰箱裡一共有幾杯', '賣掉後還剩幾杯', function(r) {
          return [PIC.join(pq(a, '🥤', '杯'), pq(b, '🥤', '杯', { lab: '放進' })), PIC.take(cr(pq(r, '🥤', '杯')), pq(c, '🥤', '杯'), '賣掉')]; })] }; },
    function() { var a = ri(100, 300), b = ri(10, a - 50), c = ri(10, 60);
      return { icon: '📚', unit: '本', text: '書架上原有 ' + N(a) + ' 本書，借出 ' + N(b) + ' 本後，又放進 ' + N(c) + ' 本，書架上現在有幾本書？',
        sts: [S(a, '−', b, 'L', '+', c, '借出後剩幾本', '放進後有幾本', function(r) {
          return [PIC.take(pq(a, '📚', '本'), pq(b, '📚', '本'), '借出'), PIC.join(cr(pq(r, '📚', '本')), pq(c, '📚', '本', { lab: '放進' }))]; })] }; },
    function() { var a = ri(8, 25) * 50, b = ri(2, 8) * 25, c = (Math.floor((a - b) / 500) + 1) * 500;
      return { icon: '🍲', unit: '元', text: '一個湯鍋原價 ' + N(a) + ' 元，打折後比原價便宜了 ' + N(b) + ' 元，媽媽付了 ' + N(c) + ' 元，會找回多少元？',
        sts: [S(a, '−', b, 'R', '−', c, '打折後的價錢', '找回多少元', function(r) {
          return [PIC.take(pq(a, '🍲', '元'), pq(b, '🏷️', '元'), '便宜'), PIC.take(pq(c, '💵', '元', { lab: '付' }), cr(pq(r, '🍲', '元')), '湯鍋')]; })] }; },
    function() { var a = ri(30, 60), b = ri(5, 15), c = ri(5, 15);
      return { icon: '🧃', unit: '瓶', text: '一箱果汁有 ' + N(a) + ' 瓶，阿姨拿走 ' + N(b) + ' 瓶，媽媽拿走 ' + N(c) + ' 瓶，還剩下幾瓶果汁？',
        sts: [S(a, '−', b, 'L', '−', c, '阿姨拿走後剩幾瓶', '媽媽再拿走後剩幾瓶', function(r) {
                return [PIC.take(pq(a, '🧃', '瓶'), pq(b, '🧃', '瓶'), '阿姨'), PIC.take(cr(pq(r, '🧃', '瓶')), pq(c, '🧃', '瓶'), '媽媽')]; }),
              S(b, '+', c, 'R', '−', a, '兩人一共拿走幾瓶', '還剩下幾瓶', function(r) {
                return [PIC.join(pq(b, '🧃', '瓶', { lab: '阿姨' }), pq(c, '🧃', '瓶', { lab: '媽媽' })), PIC.take(pq(a, '🧃', '瓶'), cr(pq(r, '🧃', '瓶')), '拿走')]; })] }; },
    function() { var a = ri(20, 45), b = ri(5, a - 8), c = ri(3, 20);
      return { icon: '🚌', unit: '人', text: '公車上原有 ' + N(a) + ' 人，到站後下車 ' + N(b) + ' 人，又上車 ' + N(c) + ' 人，現在車上有幾人？',
        sts: [S(a, '−', b, 'L', '+', c, '下車後剩幾人', '上車後有幾人', function(r) {
          return [PIC.take(pq(a, '🧑', '人'), pq(b, '🧑', '人'), '下車'), PIC.join(cr(pq(r, '🧑', '人')), pq(c, '🧑', '人', { lab: '上車' }))]; })] }; },
    function() { var a = ri(120, 500), b = ri(20, a - 50), n = pick(NAMES);
      return { icon: '🐷', unit: '元', text: n + '存了 ' + N(a) + ' 元，弟弟存的比' + n + '少 ' + N(b) + ' 元，兩人一共存了多少元？',
        sts: [S(a, '−', b, 'R', '+', a, '弟弟存了多少元', '兩人一共存了多少元', function(r) {
          return [PIC.cmp(pq(a, '🐷', '元'), pq(b, '🐷', '元'), '🧒 ' + n, '👦 弟弟'),
                  PIC.join(pq(a, '🐷', '元', { lab: n }), cr(pq(r, '🐷', '元', { lab: '弟弟' })))]; })] }; },
    function() { var a = ri(60, 250), b = ri(15, 60), c = a + b < 450 ? 500 : 1000;
      return { icon: '📖', unit: '元', text: pick(NAMES) + '買了一本 ' + N(a) + ' 元的故事書和一枝 ' + N(b) + ' 元的筆，付了 ' + N(c) + ' 元，可以找回多少元？',
        sts: [S(a, '+', b, 'R', '−', c, '書和筆一共多少元', '找回多少元', function(r) {
                return [PIC.join(pq(a, '📖', '元'), pq(b, '🖊️', '元'), '🛍️'), PIC.take(pq(c, '💵', '元', { lab: '付' }), cr(pq(r, '🛍️', '元')), '書和筆')]; }),
              S(c, '−', a, 'L', '−', b, '付的錢先扣掉書的錢', '再扣掉筆的錢', function(r) {
                return [PIC.take(pq(c, '💵', '元', { lab: '付' }), pq(a, '📖', '元'), '書'), PIC.take(cr(pq(r, '💵', '元')), pq(b, '🖊️', '元'), '筆')]; })] }; }
  ],
  md: [
    function() { var p = ri(8, 15), n = ri(3, 9), e = ri(5, 20);
      return { icon: '✏️', unit: '元', text: '鉛筆 1 枝 ' + N(p) + ' 元，橡皮擦 1 個 ' + N(e) + ' 元。' + pick(NAMES) + '買 ' + N(n) + ' 枝鉛筆和 1 個橡皮擦，共要多少元？',
        sts: [S(p, '×', n, 'L', '+', e, n + ' 枝鉛筆多少元', '再加上橡皮擦的錢', function(r) {
          return [PIC.mul(pq(p, '✏️', '元'), n), PIC.join(cr(pq(r, '✏️', '元')), pq(e, '🧽', '元'), '🛍️')]; })] }; },
    function() { var p = ri(8, 20), e = ri(5, 15), n = ri(3, 8);
      return { icon: '🎁', unit: '元', text: '老師把 1 枝 ' + N(p) + ' 元的鉛筆和 1 個 ' + N(e) + ' 元的橡皮擦包成 1 組，' + pick(NAMES) + '買 ' + N(n) + ' 組，共要多少元？',
        sts: [S(p, '+', e, 'L', '×', n, '1 組多少元', n + ' 組多少元', function(r) {
          return [PIC.join(pq(p, '✏️', '元'), pq(e, '🧽', '元'), '🎁'), PIC.mul(cr(pq(r, '🎁', '元')), n)]; })] }; },
    function() { var a = ri(12, 45), n = ri(6, 25), c = a * n < 450 ? 500 : 1000;
      return { icon: '🍊', unit: '元', text: '媽媽付 ' + N(c) + ' 元，買 ' + N(n) + ' 顆橘子，每顆 ' + N(a) + ' 元，可以找回多少元？',
        sts: [S(a, '×', n, 'R', '−', c, '橘子一共多少元', '找回多少元', function(r) {
          return [PIC.mul(pq(a, '🍊', '元'), n), PIC.take(pq(c, '💵', '元', { lab: '付' }), cr(pq(r, '🍊', '元')), '橘子')]; })] }; },
    function() { var n = ri(3, 6), w = ri(15, 60) * n;
      return { icon: '⚖️', unit: '公克', text: '秤上有 ' + N(n) + ' 顆一樣重的球，秤面顯示 ' + N(w) + ' 公克，再放 1 顆相同的球，秤面上會顯示多少公克？',
        sts: [S(w, '÷', n, 'R', '+', w, '1 顆球多重', '再放 1 顆後多重', function(r) {
          return [PIC.deal(pq(w, '⚖️', '公克'), n, '⚽'), PIC.join(pq(w, '⚖️', '公克'), cr(pq(r, '⚽', '公克', { lab: '再放' })), '⚖️')]; })] }; },
    function() { var n = ri(3, 6), w = ri(15, 60) * n;
      return { icon: '⚖️', unit: '公克', text: '秤上有 ' + N(n) + ' 顆一樣重的球，秤面顯示 ' + N(w) + ' 公克，拿走 1 顆，秤面上會顯示多少公克？',
        sts: [S(w, '÷', n, 'R', '−', w, '1 顆球多重', '拿走 1 顆後多重', function(r) {
          return [PIC.deal(pq(w, '⚖️', '公克'), n, '⚽'), PIC.take(pq(w, '⚖️', '公克'), cr(pq(r, '⚽', '公克')), '拿走')]; })] }; },
    function() { var k = ri(4, 9), boxes = ri(30, 90), s = ri(10, boxes - 8);
      return { icon: '🍅', unit: '箱', text: '農場採收 ' + N(k * boxes) + ' 公斤的番茄，每 ' + N(k) + ' 公斤裝成一箱，賣掉 ' + N(s) + ' 箱後，還剩下幾箱？',
        sts: [S(k * boxes, '÷', k, 'L', '−', s, '一共裝成幾箱', '賣掉後剩幾箱', function(r) {
          return [PIC.meas(pq(k * boxes, '🍅', '公斤'), k, '📦', '箱'), PIC.take(cr(pq(r, '📦', '箱')), pq(s, '📦', '箱'), '賣掉')]; })] }; },
    function() { var n = ri(3, 6), price = ri(12, 30), d = ri(2, 9), m = n * price - d;
      return { icon: '🍦', unit: '元', text: pick(NAMES) + '有 ' + N(m) + ' 元，想買 ' + N(n) + ' 枝一樣的冰棒，還不夠 ' + N(d) + ' 元，1 枝冰棒多少元？',
        sts: [S(m, '+', d, 'L', '÷', n, n + ' 枝冰棒要多少元', '1 枝多少元', function(r) {
          return [PIC.join(pq(m, '👛', '元', { lab: '有' }), pq(d, '💰', '元', { lab: '不夠' }), '💰'), PIC.deal(cr(pq(r, '💰', '元')), n, '🍦')]; })] }; },
    function() { var p = ri(20, 60), d = ri(2, 9), n = ri(3, 8);
      return { icon: '🍐', unit: '元', text: '芭樂 1 顆原價 ' + N(p) + ' 元，今天每顆減價 ' + N(d) + ' 元，買 ' + N(n) + ' 顆要付多少元？',
        sts: [S(p, '−', d, 'L', '×', n, '減價後 1 顆多少元', n + ' 顆多少元', function(r) {
          return [PIC.take(pq(p, '🍐', '元'), pq(d, '🏷️', '元'), '減價'), PIC.mul(cr(pq(r, '🍐', '元')), n)]; })] }; }
  ],
  mm: [
    function() { var a = ri(15, 45), k = ri(4, 8), n = ri(2, 6);
      return { icon: '🍩', unit: '元', text: '甜甜圈每個 ' + N(a) + ' 元，1 盒裝 ' + N(k) + ' 個，爸爸買了 ' + N(n) + ' 盒，共要付多少元？',
        sts: [S(a, '×', k, 'L', '×', n, '1 盒多少元', n + ' 盒多少元', function(r) {
                return [PIC.mul(pq(a, '🍩', '元'), k, '📦'), PIC.mul(cr(pq(r, '📦', '元')), n)]; }),
              S(k, '×', n, 'R', '×', a, '一共有幾個甜甜圈', '一共多少元', function(r) {
                return [PIC.mul(pq(k, '🍩', '個'), n), PIC.mul(pq(a, '🍩', '元'), r, '🍩', true)]; })] }; },
    function() { var a = ri(6, 15), k = ri(4, 8), ms = divisors(a * k, 2, 12).filter(function(d) { return d !== k; });
      if (!ms.length) return null;
      var m = pick(ms);
      return { icon: '🎀', unit: '公分', text: '藍色彩帶 ' + N(k) + ' 段，每段 ' + N(a) + ' 公分，接起來和 ' + N(m) + ' 段橘色彩帶一樣長。1 段橘色彩帶長幾公分？',
        sts: [S(a, '×', k, 'L', '÷', m, k + ' 段藍色彩帶共長幾公分', '1 段橘色彩帶多長', function(r) {
          return [PIC.mul(pq(a, '🟦', '公分'), k), PIC.deal(cr(pq(r, '🟦', '公分')), m, '🟧')]; })] }; },
    function() { var n = ri(3, 8), per = ri(8, 30), k = ri(2, n - 1);
      return { icon: '🎗️', unit: '公分', text: '一條 ' + N(n * per) + ' 公分的彩帶，平分成 ' + N(n) + ' 段，其中 ' + N(k) + ' 段合起來長幾公分？',
        sts: [S(n * per, '÷', n, 'L', '×', k, '1 段多長', k + ' 段合起來多長', function(r) {
          return [PIC.deal(pq(n * per, '🎗️', '公分'), n, '✂️'), PIC.mul(cr(pq(r, '🎗️', '公分')), k)]; })] }; },
    function() { var n = ri(3, 8), per = ri(20, 150), w = ri(2, 6) * 10;
      return { icon: '📦', unit: '公克', text: '老師把 ' + N(n * per) + ' 本手冊平分裝進 ' + N(n) + ' 個紙箱，一本手冊重 ' + N(w) + ' 公克，每個紙箱裡的手冊共重多少公克？',
        sts: [S(n * per, '÷', n, 'R', '×', w, '1 箱裝幾本', '1 箱的手冊多重', function(r) {
          return [PIC.deal(pq(n * per, '📘', '本'), n, '📦'), PIC.mul(pq(w, '📘', '公克'), r, '📦', true)]; })] }; },
    function() { var g = ri(3, 6), groups = ri(4, 9), per = ri(5, 20);
      return { icon: '🎨', unit: '張', text: '全班有 ' + N(g * groups) + ' 個人，每 ' + N(g) + ' 個人一組，老師把 ' + N(per * groups) + ' 張色紙平分給各組，一組可以得到幾張？',
        sts: [S(g * groups, '÷', g, 'R', '÷', per * groups, '全班分成幾組', '一組幾張', function(r) {
          return [PIC.meas(pq(g * groups, '🧑', '人'), g, '👥', '組'), PIC.deal(pq(per * groups, '📄', '張'), r, '👥', true)]; })] }; },
    function() { var k = ri(2, 4), m = ri(4, 12), P = ri(8, 25) * m * k;
      return { icon: '🧻', unit: '元', text: '衛生紙 ' + N(k) + ' 串特價 ' + N(P) + ' 元，每串有 ' + N(m) + ' 包，一包衛生紙多少元？',
        sts: [S(P, '÷', k, 'L', '÷', m, '1 串多少元', '1 包多少元', function(r) {
                return [PIC.deal(pq(P, '💰', '元'), k, '🧻'), PIC.deal(cr(pq(r, '💰', '元')), m, '🧻')]; }),
              S(m, '×', k, 'R', '÷', P, '一共有幾包', '1 包多少元', function(r) {
                return [PIC.mul(pq(m, '🧻', '包'), k), PIC.deal(pq(P, '💰', '元'), r, '🧻', true)]; })] }; },
    function() { var n = ri(2, 6), v = ri(2, 9) * 100, ks = divisors(v * n, 3, 9).filter(function(d) { return d !== n; });
      if (!ks.length) return null;
      var k = pick(ks);
      return { icon: '🥛', unit: '毫升', text: '媽媽買了 ' + N(n) + ' 瓶果汁，每瓶 ' + N(v) + ' 毫升，全部平分到 ' + N(k) + ' 個杯子，每個杯子有多少毫升？',
        sts: [S(v, '×', n, 'L', '÷', k, '全部有多少毫升', '每杯多少毫升', function(r) {
          return [PIC.mul(pq(v, '🧃', '毫升'), n), PIC.deal(cr(pq(r, '🧃', '毫升')), k, '🥛')]; })] }; }
  ]
};

function rOf(st) { return calc(st.a, st.op1, st.b); }
function ROf(st) { var r = rOf(st); return st.side === 'L' ? calc(r, st.op2, st.c) : calc(st.c, st.op2, r); }
function goodSt(st) { var r = rOf(st), R = ROf(st); return Number.isInteger(r) && r > 0 && Number.isInteger(R) && R > 0; }

/* 算式的寫法（字串、不含空白）：+ 和 × 兩邊可以交換 */
function sw(x, op, y) { return op === '+' || op === '×' ? [x + op + y, y + op + x] : [x + op + y]; }
function s1Forms(st) { return sw('' + st.a, st.op1, '' + st.b); }
function s2Forms(st) { var r = '' + rOf(st), c = '' + st.c; return st.side === 'L' ? sw(r, st.op2, c) : sw(c, st.op2, r); }
function allForms(st) {
  var out = [];
  s1Forms(st).forEach(function(i) {
    var I = '(' + i + ')';
    out = out.concat(st.side === 'L' ? sw(I, st.op2, '' + st.c) : sw('' + st.c, st.op2, I));
  });
  return out;
}
function toksOf(s) { return s.match(/\d+|[^\d]/g) || []; }

/* ══ 出題 ══ */
var lastTpl = null;
function makeQuestion(item, lvId) {
  var lv = lvId || cfg.level;
  if (lv === 'mix') lv = pick(['as', 'md', 'mm']);
  for (var t = 0; t < 200; t++) {
    var f = pick(TPL[lv]);
    if (f === lastTpl && TPL[lv].length > 1) continue;   // 不要連續兩題同一個情境
    var g = f();
    if (!g || !g.sts.every(goodSt)) continue;
    var R = ROf(g.sts[0]);
    if (!g.sts.every(function(st) { return ROf(st) === R; })) continue;
    lastTpl = f;
    return { item: item || cfg.item, level: lv, icon: g.icon, unit: g.unit, text: g.text, sts: g.sts };
  }
  throw new Error('makeQuestion ' + lv);
}

/* 每題的作答行：s1 先算、s2 再算、all 合併。given = 題目給好的（換成括號）；valGiven = 答案已經給了，只寫算式 */
function buildLines(q) {
  var st = q.sts[q.cur], R = String(ROf(st));
  function L(k, o) { return Object.assign({ k: k, toks: [], val: '', lock: false, hidden: false, given: false, valGiven: false, tries: 0, markE: null, markV: null }, o || {}); }
  if (q.item === 'swap') return [
    L('s1', { toks: toksOf(s1Forms(st)[0]), val: String(rOf(st)), lock: true, given: true }),
    L('s2', { toks: toksOf(s2Forms(st)[0]), val: R, lock: true, given: true }),
    L('all', { val: R, valGiven: true })
  ];
  if (q.item === 'steps') return [L('s1'), L('s2', { hidden: true }), L('all', { hidden: true })];
  return [L('all')];
}

/* ══ 首頁選單 ══ */
function statusKey(item, level) { return item + '_' + level; }

function renderPickers() {
  if (!itemOf(cfg.item)) cfg.item = ITEMS[0].id;
  if (!levelOf(cfg.level)) cfg.level = LEVELS[0].id;
  if (COUNTS.indexOf(cfg.count) < 0) cfg.count = 10;
  function card(x, on, onclick, extraCls) {
    return '<button class="pick-card' + (on ? ' on' : '') + (extraCls || '') + '" onclick="' + onclick + '">' +
      '<span class="pick-icon">' + x.icon + '</span>' +
      '<span class="pick-name">' + x.name + '</span>' +
      '<span class="pick-ex">' + escHtml(x.ex) + '</span></button>';
  }
  document.getElementById('item-grid').innerHTML = ITEMS.map(function(i) {
    return card(i, i.id === cfg.item, "setItem('" + i.id + "')");
  }).join('');
  document.getElementById('level-grid').innerHTML = LEVELS.map(function(l) {
    var st = levelStatus[statusKey(cfg.item, l.id)];
    return card(l, l.id === cfg.level, "setLevel('" + l.id + "')", st ? ' st-' + st : '');
  }).join('');
  document.getElementById('count-seg').innerHTML = COUNTS.map(function(n) {
    return '<button class="count-btn' + (n === cfg.count ? ' on' : '') + '" onclick="setCount(' + n + ')">' + n + '</button>';
  }).join('');
}
function saveCfg() { try { localStorage.setItem('combine-cfg', JSON.stringify(cfg)); } catch (e) {} }
function setItem(id) { cfg.item = id; saveCfg(); renderPickers(); }
function setLevel(id) { cfg.level = id; saveCfg(); renderPickers(); }
function setCount(n) { cfg.count = n; saveCfg(); renderPickers(); }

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
    itemOf(cfg.item).name + '・' + levelOf(cfg.level).name;
  showPage('game');
  renderQuestion();
}

function curQ() { return round.qs[round.idx]; }

var inp = { li: 0, part: 'e' };   // 正在寫哪一行（li）的算式（e）或答案（v）
function renderQuestion() {
  var q = curQ();
  q.done = false; q.miss = 0; q.link = false;
  q.cur = q.item === 'swap' ? Math.floor(Math.random() * q.sts.length) : 0;
  q.lines = buildLines(q);
  inp = { li: firstOpenLine(q), part: 'e' };
  var hudR = document.getElementById('hud-round');
  hudR.classList.toggle('hidden', round.mode !== 'exam');
  hudR.textContent = 'Round ' + round.roundNo;
  document.getElementById('hud-progress').textContent = '第 ' + (round.idx + 1) + ' / ' + round.qs.length + ' 題';
  document.getElementById('hud-correct').textContent = round.correct;
  hideFeedback();
  setKeypad(true);
  renderArea();
}
function firstOpenLine(q) {
  for (var i = 0; i < q.lines.length; i++) if (!q.lines[i].lock) return i;
  return -1;
}
function curLine() { var q = curQ(); return inp.li >= 0 ? q.lines[inp.li] : null; }

/* ── 畫面 ── */
var LAB = { s1: '先算', s2: '再算', all: '合併' };
/* 格子是 inline-flex，一般空白會被吃掉，所以符號之間用不換行空白 */
var SP = ' ';
function fmtToks(toks) {
  var s = '';
  toks.forEach(function(t, i) {
    if (i && t !== ')' && toks[i - 1] !== '(') s += SP;
    s += escHtml(t);
  });
  return s;
}
/* 寫好的算式標色：先算的算式綠底、先算出來的數藍字（q.link 時再框起來，提示「這個數是怎麼來的」） */
function markedToks(q, L) {
  var toks = L.toks;
  if (L.k === 's1') return '<span class="t-first">' + fmtToks(toks) + '</span>';
  if (L.k === 's2') {
    var r = String(rOf(q.sts[q.cur])), at = toks.indexOf(r);
    if (at < 0) return fmtToks(toks);
    var cls = 't-r' + (q.link ? ' t-link' : '');
    return fmtToks(toks.slice(0, at)) + (at ? SP : '') + '<span class="' + cls + '">' + r + '</span>' +
      (at < toks.length - 1 ? SP + fmtToks(toks.slice(at + 1)) : '');
  }
  var o = toks.indexOf('('), c = toks.indexOf(')');
  if (o < 0 || c < o) return fmtToks(toks);
  return fmtToks(toks.slice(0, o)) + (o ? SP : '') + '<span class="t-first">' + fmtToks(toks.slice(o, c + 1)) + '</span>' +
    (c < toks.length - 1 ? SP + fmtToks(toks.slice(c + 1)) : '');
}

function lineHtml(q, i) {
  var L = q.lines[i];
  if (L.hidden) return '';
  var st = q.sts[q.cur], act = !q.done && inp.li === i;
  var eCls = 'slot s-expr', vCls = 'slot';
  if (L.given) { eCls += ' given'; vCls += ' given'; }
  else if (L.lock) { eCls += ' right'; vCls += ' right'; }
  if (L.valGiven && !L.given) vCls += ' given';
  if (act && inp.part === 'e') eCls += ' active';
  if (act && inp.part === 'v') vCls += ' active';
  if (L.markE) eCls += ' ' + L.markE;
  if (L.markV) vCls += ' ' + L.markV;
  var eH = L.lock ? markedToks(q, L) : fmtToks(L.toks);
  var vH = escHtml(L.val);
  if (L.k === 's1' && L.lock) vH = '<span class="t-r' + (q.link ? ' t-link' : '') + '">' + vH + '</span>';
  var mean = L.lock && L.k !== 'all' ? '<span class="cb-meaning m-' + L.k + '">' + escHtml(L.k === 's1' ? st.m1 : st.m2) + '</span>' : '';
  return '<div class="cb-line"><span class="cb-lab l-' + L.k + '">' + LAB[L.k] + '</span>' +
    '<span class="' + eCls + '" data-f="' + i + 'e">' + eH + '</span><span class="cb-eq">=</span>' +
    '<span class="' + vCls + '" data-f="' + i + 'v">' + vH + '</span>' + mean + '</div>';
}

function renderArea() {
  var q = curQ(), st = q.sts[q.cur];
  var h = '<div class="cb-story"><span class="cb-icon">' + q.icon + '</span><div class="cb-text">' + q.text + '</div></div>';
  h += '<div class="cb-lines">' + q.lines.map(function(L, i) { return lineHtml(q, i); }).join('') + '</div>';
  if (q.done && q.lines.every(function(L) { return L.lock; })) h += '<div class="cb-ans">答：<b>' + ROf(st) + '</b> ' + q.unit + '</div>';
  document.getElementById('q-area').innerHTML = h;
  var L = curLine();
  document.getElementById('q-hint').textContent = q.done || !L ? '' :
    L.k === 's1' ? '先算：要先知道什麼？寫出算式和答案' :
    L.k === 's2' ? '再算：用先算出來的數，再算一次' :
    q.item === 'direct' ? '列成一個算式，再算出答案（先算的部分要加括號）' : '把先算和再算合併成一個算式（先算的部分要加括號）';
  document.getElementById('keypad').classList.toggle('val-mode', inp.part === 'v');
}

/* ══ 輸入 ══ */
function pressKey(k) {
  if (!round) return;
  var q = curQ(), L = curLine();
  if (q.done || !L || L.lock) return;
  if (k === 'ok') { submitLine(); return; }
  var isDigit = /^[0-9]$/.test(k);
  if (inp.part === 'v') {
    L.markV = null;
    if (k === 'del') { if (L.val !== '') L.val = L.val.slice(0, -1); else inp.part = 'e'; }
    else if (isDigit) { if (L.val === '0') L.val = k; else if (L.val.length < 6) L.val += k; }
    else if (L.val === '') { inp.part = 'e'; pressKey(k); return; }   // 還沒寫答案就按符號：當作要繼續寫算式
    else { showToast('這一格只要填答案的數'); return; }
  } else {
    L.markE = null;
    var t = L.toks, last = t[t.length - 1];
    if (k === 'del') {
      if (last && /^\d\d+$/.test(last)) t[t.length - 1] = last.slice(0, -1);
      else t.pop();
    } else if (isDigit) {
      if (last && /^\d+$/.test(last)) { if (last === '0') t[t.length - 1] = k; else if (last.length < 5) t[t.length - 1] = last + k; }
      else if (t.length < 15) t.push(k);
    } else if (t.length < 15) t.push(k);
  }
  renderArea();
}
/* 點題目裡的數：直接放進算式 */
function insertNum(n) {
  if (!round) return;
  var q = curQ(), L = curLine();
  if (q.done || !L || L.lock) return;
  if (inp.part === 'v') { if (L.valGiven) return; inp.part = 'e'; }
  var t = L.toks, last = t[t.length - 1];
  if (last && /^\d+$/.test(last)) { showToast('數的後面要先寫 + − × ÷ 或括號'); return; }
  if (t.length >= 15) return;
  L.markE = null;
  t.push(String(n));
  renderArea();
}
function selectField(li, part) {
  if (!round) return;
  var q = curQ(), L = q.lines[li];
  if (q.done || !L || L.lock || L.hidden) return;
  if (part === 'v' && L.valGiven) part = 'e';
  inp = { li: li, part: part };
  renderArea();
}

/* ══ 判定 ══ */
function validExpr(toks) {
  var depth = 0, needNum = true;
  for (var i = 0; i < toks.length; i++) {
    var t = toks[i];
    if (t === '(') { if (!needNum) return false; depth++; }
    else if (t === ')') { if (needNum || !depth) return false; depth--; }
    else if (/^\d+$/.test(t)) { if (!needNum) return false; needNum = false; }
    else { if (needNum) return false; needNum = true; }
  }
  return !depth && !needNum;
}
function numsKey(s) { return (s.match(/\d+/g) || []).sort().join(','); }

/* 回傳 { ok, idx（對到第幾種列法）, why（錯的原因） } */
function judgeExpr(q, L) {
  var s = L.toks.join('');
  if (!validExpr(L.toks)) return { ok: false, why: 'syntax' };
  /* 先算（還沒選定列法）和直接列式可以對任何一種列法；其餘照已經選定的那一種 */
  var any = (q.item === 'steps' && L.k === 's1') || q.item === 'direct';
  var list = any ? q.sts.map(function(_, i) { return i; }) : [q.cur];
  var forms = L.k === 's1' ? s1Forms : L.k === 's2' ? s2Forms : allForms;
  for (var j = 0; j < list.length; j++) {
    if (forms(q.sts[list[j]]).indexOf(s) >= 0) return { ok: true, idx: list[j] };
  }
  var sts = list.map(function(i) { return q.sts[i]; });
  if (L.k === 'all') {
    var plain = s.replace(/[()]/g, '');
    if (s.indexOf('(') < 0 && sts.some(function(st) { return allForms(st).some(function(f) { return f.replace(/[()]/g, '') === plain; }); })) return { ok: false, why: 'noparen' };
    if (q.sts.some(function(st) { return s2Forms(st).indexOf(s) >= 0; })) return { ok: false, why: 'useR' };
    if (s.indexOf('(') >= 0 && sts.some(function(st) { return numsKey(allForms(st)[0]) === numsKey(s); })) return { ok: false, why: 'wrongparen' };
    return { ok: false, why: 'other' };
  }
  /* 減法、除法前後寫反 */
  var rev = sts.some(function(st) {
    var f = forms(st)[0], m = f.match(/^(\d+)(.)(\d+)$/);
    return m && (m[2] === '−' || m[2] === '÷') && s === m[3] + m[2] + m[1];
  });
  return { ok: false, why: rev ? 'order' : 'other' };
}

function submitLine() {
  var q = curQ(), li = inp.li, L = curLine();
  if (!L.toks.length) { showToast('先寫算式喔'); inp.part = 'e'; renderArea(); return; }
  if (L.val === '') {
    if (inp.part === 'e') { inp.part = 'v'; renderArea(); return; }   // 算式寫好按 ✓：跳到答案
    showToast('等號後面的答案還沒寫'); return;
  }
  var j = judgeExpr(q, L);
  var st = q.sts[j.ok ? j.idx : q.cur];
  var want = L.k === 's1' ? rOf(st) : ROf(st);
  var valOk = parseInt(L.val, 10) === want;
  if (j.ok && valOk) {
    if (L.k === 's1' || q.item === 'direct') q.cur = j.idx;
    lineDone(q, li);
    return;
  }
  q.miss++; L.tries++;
  L.markE = j.ok ? null : 'wrong';
  L.markV = j.ok ? 'wrong' : null;
  onWrong(q, L, j.ok ? 'calc' : j.why);
}

function lineDone(q, li) {
  var L = q.lines[li];
  L.lock = true; L.markE = L.markV = null;
  var nx = firstOpenLine(q);
  if (nx < 0) { onRight(q); return; }
  q.lines[nx].hidden = false;
  inp = { li: nx, part: 'e' };
  try { sfxCorrect(); } catch (e) {}
  showFeedback('ok', '⭕ 對了！', '');
  renderArea();
}

var WHY_HEAD = {
  syntax: '算式還沒寫完整',
  noparen: '先算的部分要加上括號喔！',
  wrongparen: '括號的位置不對',
  order: '減法、除法的兩個數不能前後對調',
  calc: '算式對了，答案再算一次',
  other: '💡 再想一想'
};

function onWrong(q, L, why) {
  try { sfxWrong(); } catch (e) {}
  var st = q.sts[q.cur];
  var head = why === 'useR' ? rOf(st) + ' 是先算出來的，要換成先算的算式' : WHY_HEAD[why];
  if (round.mode === 'practice') {
    if (L.k === 'all' && q.item !== 'direct') q.link = true;   // 把再算裡先算出來的數框起來
    renderArea();
    if (L.tries === 1) { showFeedback('hint', head, hintHtml(q, L, why)); return; }
    /* 再錯：用圖演一次這一行是怎麼來的（合併那一行連先算、再算一起演） */
    showFeedback('bad', head + '，看看圖，再自己寫一次', picHtml());
    picStart(q, L.k);
    return;
  }
  /* 測驗答錯：公布整題的解法，錯的下一輪重考 */
  q.done = true;
  round.failed.push(q);
  fillAnswers(q);
  renderArea();
  setKeypad(false);
  showFeedback('bad', (why === 'other' ? '' : head + '　') + '答案是 ' + ROf(st) + ' ' + q.unit, picHtml(), true);
  picStart(q, 'all');
  round.totalAnswered++;
}

function fillAnswers(q) {
  var st = q.sts[q.cur];
  q.lines.forEach(function(L) {
    if (L.lock) return;
    var f = L.k === 's1' ? s1Forms(st)[0] : L.k === 's2' ? s2Forms(st)[0] : allForms(st)[0];
    L.toks = toksOf(f); L.val = String(L.k === 's1' ? rOf(st) : ROf(st));
    L.lock = true; L.hidden = false; L.markE = L.markV = null;
  });
}

function onRight(q) {
  q.done = true;
  var first = q.miss === 0;
  if (first) round.correct++;
  round.totalAnswered++; round.totalCorrect++;
  document.getElementById('hud-correct').textContent = round.correct;
  try { sfxCorrect(); } catch (e) {}
  renderArea();
  setKeypad(false);
  var R = ROf(q.sts[q.cur]);
  showFeedback('ok', first ? '⭕ 答對了！' : '⭕ 這次對了！', '<span class="fx">' + fmtToks(q.lines[q.lines.length - 1].toks) + ' = ' + R + '</span>');
  /* 答案不唸出來（使用者 2026-12-02 指示）；停 1.5 秒讓孩子看一下整題再換題 */
  setTimeout(function() { if (round && curQ() === q) nextQuestion(); }, 1500);
}

function nextQuestion() {
  if (!round || !curQ().done) return;
  round.idx++;
  if (round.idx >= round.qs.length) { finishRound(); return; }
  renderQuestion();
}

/* ══ 提示／解法 ══ */
function fx(s) { return '<span class="fx">' + fmtToks(toksOf(s)) + '</span>'; }
function hintHtml(q, L, why) {
  var st = q.sts[q.cur], r = rOf(st);
  if (why === 'calc') {
    return L.k === 'all' ? '先算括號裡的，再算括號外的。' : '再算一次 ' + fx(L.toks.join('')) + ' 等於多少？';
  }
  if (why === 'syntax') return '每個數的中間要有 + − × ÷，括號要成對：( 和 ) 都要寫。';
  if (L.k === 's1') return '先想一想：要先知道「' + escHtml(st.m1) + '」，要用題目裡的哪兩個數？';
  if (L.k === 's2') return '用先算出來的 <span class="t-r">' + r + '</span> 再算：「' + escHtml(st.m2) + '」';
  if (q.item === 'direct') {
    return '先算：「' + escHtml(st.m1) + '」<br>再算：「' + escHtml(st.m2) + '」<br>把先算的算式放進再算的算式裡，先算的部分加括號。';
  }
  return '再算的算式裡，<span class="t-r t-link">' + r + '</span> 是怎麼來的？<br>把它換成 <span class="t-first">(' + fmtToks(toksOf(s1Forms(st)[0])) + ')</span>，括號不能省略。';
}
function lineAnswerHtml(q, k) {
  var st = q.sts[q.cur];
  if (k === 's1') return '先算 ' + fx(s1Forms(st)[0] + '=' + rOf(st)) + '（' + escHtml(st.m1) + '）';
  if (k === 's2') return '再算 ' + fx(s2Forms(st)[0] + '=' + ROf(st)) + '（' + escHtml(st.m2) + '）';
  return '合併 ' + fx(allForms(st)[0] + '=' + ROf(st));
}
/* 沒有圖解的樣板才用文字（combine-pic.js 的 picStart 會退回這個） */
function solutionText(q) {
  return ['s1', 's2', 'all'].map(function(k) { return lineAnswerHtml(q, k); }).join('<br>');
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

  var key = statusKey(cfg.item, cfg.level), prev = levelStatus[key];
  if (r.mode === 'exam') {
    var total = r.firstRoundTotal, need = masterMin(total), passed = r.firstRoundCorrect >= need;
    if (passed) levelStatus[key] = 'mastered';
    else if (prev !== 'mastered') levelStatus[key] = 'practiced';
    icon.textContent = passed ? '🏆' : '💪';
    title.textContent = passed ? '測驗通過！' : '全部完成！';
    score.innerHTML = '第一輪 <b>' + r.firstRoundCorrect + '</b> / ' + total + ' 題答對';
    sub.textContent = passed ? '這個程度標上 ✓ 測驗通過'
      : '第一輪' + (need === total ? '要全部答對' : '答對 ' + need + ' 題以上') + '才算通過，多練習再來測驗吧' + (r.roundNo > 1 ? '（共 ' + r.roundNo + ' 輪）' : '');
    try { passed ? sfxCelebrate() : sfxCorrect(); } catch (e) {}
  } else {
    if (!prev) levelStatus[key] = 'practiced';
    icon.textContent = c === n ? '🏆' : c >= n * 0.7 ? '🎉' : '💪';
    title.textContent = c === n ? '全部一次答對，太厲害了！' : c >= n * 0.7 ? '做得很好！' : '再練習一次吧！';
    sub.textContent = '每一行都沒寫錯的題數';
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
  picStop();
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

/* ══ 複習：規則＋一題完整示範 ══ */
var RV = null;
function openReview() { RV = makeQuestion('steps'); showPage('review'); renderReview(); }
function rvSteps(q, st, title) {
  var r = rOf(st);
  return '<div class="rv-box rv-steps">' + (title ? '<b>' + title + '</b><br>' : '') +
    '<span class="cb-lab l-s1">先算</span> <span class="fx"><span class="t-first">' + fmtToks(toksOf(s1Forms(st)[0])) + '</span> = <span class="t-r">' + r + '</span></span>　' +
      '<span class="cb-meaning m-s1">' + escHtml(st.m1) + '</span><br>' +
    '<span class="cb-lab l-s2">再算</span> <span class="fx">' + markedToks(Object.assign({}, q, { cur: q.sts.indexOf(st), link: false }), { k: 's2', toks: toksOf(s2Forms(st)[0]) }) + ' = ' + ROf(st) + '</span>　' +
      '<span class="cb-meaning m-s2">' + escHtml(st.m2) + '</span><br>' +
    '<span class="rv-arrow">↓ <span class="t-r">' + r + '</span> 是 ' + fmtToks(toksOf(s1Forms(st)[0])) + ' 算出來的，換成 (' + fmtToks(toksOf(s1Forms(st)[0])) + ')</span><br>' +
    '<span class="cb-lab l-all">合併</span> <span class="fx">' + markedToks(q, { k: 'all', toks: toksOf(allForms(st)[0]) }) + ' = ' + ROf(st) + '</span><br>' +
    '答：<b class="fx">' + ROf(st) + '</b> ' + q.unit + '</div>';
}
function renderReview() {
  var q = RV;
  var h = '<div class="rv-box"><ol>' +
    '<li>先算：想想要先知道什麼，寫出算式、算出答案</li>' +
    '<li>再算：用<span class="t-r">先算出來的數</span>再算一次</li>' +
    '<li>在再算的算式裡，找出<span class="t-r">先算出來的數</span></li>' +
    '<li>把它換成<span class="t-first">（先算的算式）</span>，括號不能省略</li></ol></div>';
  h += '<div class="cb-story"><span class="cb-icon">' + q.icon + '</span><div class="cb-text">' + q.text + '</div></div>';
  q.sts.forEach(function(st, i) { h += rvSteps(q, st, q.sts.length > 1 ? (i ? '另一種想法' : '一種想法') : ''); });
  h += '<div class="rv-tabs"><button class="rv-tab" data-more="1">🔄 換一題</button></div>';
  document.getElementById('rv-body').innerHTML = h;
}
document.getElementById('rv-body').addEventListener('click', function(e) {
  if (e.target.closest('[data-more]')) { RV = makeQuestion('steps'); renderReview(); }
});

/* ══ 紀錄：students/{id}/progress/combine（讀寫走 shared.js 的 quApp） ══ */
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
  var f = e.target.closest('[data-f]');
  if (f) { selectField(parseInt(f.dataset.f, 10), f.dataset.f.slice(-1)); return; }
  var n = e.target.closest('[data-num]');
  if (n) { e.preventDefault(); insertNum(n.dataset.num); }
});
var KEYMAP = { '+': '+', '-': '−', '*': '×', 'x': '×', 'X': '×', '/': '÷', '(': '(', ')': ')' };
document.addEventListener('keydown', function(e) {
  if (!round || !document.getElementById('page-game').classList.contains('active')) return;
  var q = curQ();
  if (q.done) {
    if ((e.key === 'Enter' || e.key === ' ') && !document.getElementById('btn-next').classList.contains('hidden')) { e.preventDefault(); nextQuestion(); }
    return;
  }
  if (/^[0-9]$/.test(e.key)) { e.preventDefault(); pressKey(e.key); }
  else if (KEYMAP[e.key]) { e.preventDefault(); pressKey(KEYMAP[e.key]); }
  else if (e.key === 'Backspace') { e.preventDefault(); pressKey('del'); }
  else if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); pressKey('ok'); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); selectField(inp.li, 'e'); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); selectField(inp.li, 'v'); }
});

window.addEventListener('load', function() {
  renderPickers();
  showPage('home');
  quApp.start({ id: 'combine', progress: 'combine', onReady: loadProgress });
});
