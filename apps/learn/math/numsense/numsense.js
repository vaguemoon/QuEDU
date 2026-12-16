/* numsense.js — 基礎數感：低年級的數感（不考計算）
 *
 * 項目（ITEMS）：
 *   數字的寫法  國字 → 數字，十位／個位分兩格由左往右填，專治「十二寫成 21」「五十三寫成 35」；
 *               另有描寫 0～9（看筆順 → 跟著寫 → 自己寫）、手寫 0～99（pen.js，HanziWriter 判筆畫）
 *   位值        看積木寫數、53 = □ 個十 □ 個一、□ 個十和 □ 個一合起來、
 *               小超市找錢（收銀機顯示找零，用十元、一元拿出來；3D 收銀台借用加減趣 shop3d.js）
 *   數的順序    一個一個往後數／倒著數／2 個 2 個數／5 個、10 個一數，數列填空
 *   數字拉霸機  轉輪上標位值，▲▼ 讓某一位多 1、少 1，會進位退位（2.09 → 2.10），轉好停一下自動對答案；
 *               轉輪範圍（例如千位～百分位）在首頁自己選（slot.js）
 *   百數表      看左右、看上下（多 10 少 10）、只看到一小塊的拼圖塊
 *   單數與雙數  20 以內看圓點兩兩配對、100 以內看個位
 *   比大小      兩個數填 >、=、<（10 以內～一萬以內，原本在比較趣）
 *   估一估      876 比較接近 800 還是 900（接近幾十～幾萬，原本在比較趣）
 *   大數的讀法／寫法  千、萬、億、兆以內的數字 ↔ 國字（原本在換算趣）
 * 複習：每個項目的原始資料（10～99 國字對照、積木 ±1 ±10、數列標在百數表、百數表鄰居、單雙數表）
 * 練習：不限題數、不顯示答對數；一定要自己答對才能下一題；第一次錯給方法提示（不講答案），之後再錯公布解法但答案要自己填。
 * 測驗：每題一次機會，錯的下一輪重考，第一輪答對九成以上該程度標「測驗通過」；題數 5／10／15／20 在首頁選（localStorage numsense-count）。
 * 進度存 students/{id}/progress/numsense（totalCorrect、status.{item_level}）。
 * 依賴：shared.js（db、initFirebase、sfxCorrect、sfxWrong、sfxCelebrate、showToast、escHtml、pickBestZhVoice）
 */
'use strict';

var COUNT_OPTS = [5, 10, 15, 20];
var ROUND_SIZE = 10;   // 測驗一輪的題數
try { var _cnt = +localStorage.getItem('numsense-count'); if (COUNT_OPTS.indexOf(_cnt) >= 0) ROUND_SIZE = _cnt; } catch (e) {}
function masterMin(n) { return Math.ceil(n * 0.9); }   // 10 題要對 9 題
var MIX = { id: 'mix', icon: '🔀', name: '綜合', ex: '上面幾種混合' };

var ITEMS = [
  { id: 'write', icon: '✏️', name: '數字的寫法', ex: '五十三 → 53', levels: [
    { id: 'trace', icon: '✍️', name: '描寫 0～9', ex: '看筆順、照著寫、自己寫' },
    { id: 'teen', icon: '🔟', name: '十幾', ex: '十二 → 12' },
    { id: 'tens', icon: '🧱', name: '幾十幾', ex: '五十三 → 53' },
    { id: 'mix',  icon: '🔀', name: '綜合（含整十）', ex: '三十 → 30、十七 → 17' },
    { id: 'hand', icon: '🖊️', name: '手寫 0～99', ex: '五十三 → 用手寫 53' }
  ] },
  { id: 'place', icon: '🟦', name: '位值', ex: '53 是 5 個十和 3 個一', levels: [
    { id: 'blocks', icon: '🧱', name: '看積木寫數', ex: '5 條十、3 個一 → 53' },
    { id: 'split',  icon: '✂️', name: '拆成幾個十、幾個一', ex: '53 = □ 個十 □ 個一' },
    { id: 'join',   icon: '🔗', name: '合起來是多少', ex: '5 個十和 3 個一 = □' },
    MIX,
    { id: 'money',  icon: '💰', name: '小超市找錢', ex: '找 53 元 → 5 個十元、3 個一元' }
  ] },
  { id: 'seq', icon: '🔢', name: '數的順序', ex: '23、24、□、26', levels: [
    { id: 'up',    icon: '➡️', name: '一個一個往後數', ex: '47、48、□、50' },
    { id: 'down',  icon: '⬅️', name: '倒著數', ex: '52、51、□、49' },
    { id: 'by2',   icon: '2️⃣', name: '2 個 2 個數', ex: '14、16、□、20' },
    { id: 'by510', icon: '🖐️', name: '5 個、10 個一數', ex: '15、20、□、30' },
    MIX
  ] },
  /* 拉霸機沒有固定的程度：首頁選最大、最小的位（slot.js 的 slotRangeHtml），程度 id 是 h{最大位}d{小數位數} */
  { id: 'slot', icon: '🎰', name: '數字拉霸機', ex: '2.02 多 0.01 → 2.03', levels: [
    { id: 'h0d2', icon: '🎰', name: '個位～百分位', ex: '2.02 多 0.01 → 2.03' }
  ] },
  { id: 'chart', icon: '🗓️', name: '百數表', ex: '找出被遮住的數', levels: [
    { id: 'lr',    icon: '↔️', name: '看左右', ex: '46 的右邊是 □' },
    { id: 'ud',    icon: '↕️', name: '看上下', ex: '36 的下面是 □' },
    { id: 'piece', icon: '🧩', name: '拼圖塊', ex: '只看到一小塊' },
    MIX
  ] },
  { id: 'oddeven', icon: '⚖️', name: '單數與雙數', ex: '7 是單數、8 是雙數', levels: [
    { id: 'e20',  icon: '🔵', name: '20 以內（看圓點）', ex: '13 → 單數' },
    { id: 'e100', icon: '💯', name: '100 以內（看個位）', ex: '48 → 雙數' }
  ] },
  { id: 'cmp', icon: '🆚', name: '比大小', ex: '47 □ 74', levels: [
    { id: 'n10',    icon: '🖐️', name: '10 以內',   ex: '7 □ 4' },
    { id: 'n20',    icon: '🔟', name: '20 以內',   ex: '15 □ 18' },
    { id: 'n100',   icon: '💯', name: '100 以內',  ex: '47 □ 74' },
    { id: 'n1000',  icon: '🧱', name: '1000 以內', ex: '352 □ 325' },
    { id: 'n10000', icon: '🏙️', name: '一萬以內',  ex: '4087 □ 4870' },
    MIX
  ] },
  { id: 'est', icon: '🎯', name: '估一估', ex: '876 → 800 或 900？', levels: [
    { id: 'ten', icon: '🔟', name: '接近幾十', ex: '23 → 20 或 30' },
    { id: 'hun', icon: '💯', name: '接近幾百', ex: '876 → 800 或 900' },
    { id: 'tho', icon: '🧱', name: '接近幾千', ex: '3462 → 3000 或 4000' },
    { id: 'wan', icon: '🏙️', name: '接近幾萬', ex: '46800 → 40000 或 50000' },
    MIX
  ] },
  { id: 'bigread',  icon: '🗣️', name: '大數的讀法', ex: '30508 → 三萬零五百零八', levels: bigLevels('read') },
  { id: 'bigwrite', icon: '🏗️', name: '大數的寫法', ex: '三萬零五百零八 → 30508', levels: bigLevels('write') }
];

/* 大數的讀法／寫法（原本在換算趣「數的讀寫」）：依課本進度用位數分程度 */
function bigLevels(dir) {
  return [['k', '🧱', '千以內（三位數）', 305, '三百零五'], ['w', '🏠', '萬以內（四位數）', 4070, '四千零七十'],
          ['y', '🏙️', '億以內（五～八位數）', 30508, '三萬零五百零八'], ['z', '🌏', '兆以內（九～十二位數）', 200030000, '二億零三萬']]
    .map(function(a) { return { id: a[0], icon: a[1], name: a[2], ex: dir === 'read' ? a[3] + ' → ' + a[4] : a[4] + ' → ' + a[3] }; });
}

var cfg = { item: 'write', level: 'teen' };
try { var _saved = JSON.parse(localStorage.getItem('numsense-cfg') || 'null'); if (_saved) cfg = Object.assign(cfg, _saved); } catch (e) {}
var levelStatus = {};   // { 'write_teen': 'practiced' | 'mastered' }
var round = null;
var lastMode = 'practice';

/* ══ 工具 ══ */
function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function itemOf(id) { return ITEMS.find(function(i) { return i.id === id; }); }
function levelOf(item, id) {
  if (item === 'slot') return { id: id, name: slotRangeName(id) };
  return itemOf(item).levels.find(function(l) { return l.id === id; });
}

var CN_D = '零一二三四五六七八九';
/* 1～99 的國字讀法：十二、二十、五十三（開頭的一十讀成十） */
function cnNum(n) {
  if (n === 100) return '一百';   /* 數列題會數到 100 */
  if (n < 10) return CN_D[n];
  var t = Math.floor(n / 10), o = n % 10;
  return (t === 1 ? '' : CN_D[t]) + '十' + (o ? CN_D[o] : '');
}
function numSpan(n, cls) { return '<span class="fb-num' + (cls ? ' ' + cls : '') + '">' + n + '</span>'; }

/* ══ 出題 ══ */
function makeQuestion() {
  var it = itemOf(cfg.item), lv = cfg.level;
  /* 綜合不含小超市找錢（3D 收銀台和寫數字的題目混在一起太跳） */
  if (lv === 'mix' && cfg.item !== 'write') lv = pick(it.levels.filter(function(l) { return l.id !== 'mix' && l.id !== 'money'; })).id;
  var q = { item: cfg.item, level: lv };
  ({ write: genWrite, place: genPlace, seq: genSeq, chart: genChart, oddeven: genOddEven, cmp: genCmp, est: genEst, slot: genSlot, bigread: genBig, bigwrite: genBig })[cfg.item](q);
  return q;
}

/* 十位／個位兩格（數字的寫法、位值共用） */
function digitSlots(n) {
  return [{ ans: String(Math.floor(n / 10)), w: 1, lab: '十位', cls: 'ten' },
          { ans: String(n % 10),             w: 1, lab: '個位', cls: 'one' }];
}

function genWrite(q) {
  if (q.level === 'trace' || q.level === 'hand') { genPen(q); return; }   // 手寫（pen.js）
  var n;
  if (q.level === 'teen') n = Math.random() < 0.1 ? 10 : ri(11, 19);
  else if (q.level === 'tens') n = Math.random() < 0.2 ? ri(2, 9) * 10 : ri(21, 99);
  else n = Math.random() < 0.25 ? ri(1, 9) * 10 : ri(11, 99);
  q.n = n; q.slots = digitSlots(n);
}

function genPlace(q) {
  if (q.level === 'money') { genMoney(q); return; }
  var n = ri(1, 9) * 10 + (Math.random() < 0.12 ? 0 : ri(1, 9));
  q.n = n;
  q.slots = q.level === 'split'
    ? [{ ans: String(Math.floor(n / 10)), w: 1, cls: 'ten' }, { ans: String(n % 10), w: 1, cls: 'one' }]
    : digitSlots(n);
}

function genSeq(q) {
  var step, start, len = 5;
  for (var t = 0; t < 200; t++) {
    if (q.level === 'up' || q.level === 'down') {
      step = q.level === 'up' ? 1 : -1;
      /* 一半的題目跨過整十（48、49、50…），最容易卡住 */
      var base = Math.random() < 0.5 ? ri(1, 9) * 10 - ri(1, 3) : ri(1, 95);
      start = step > 0 ? base : base + 4;
    } else if (q.level === 'by2') {
      step = 2; start = ri(1, 90);
    } else if (Math.random() < 0.5) {
      step = 5; start = ri(1, 15) * 5;
    } else {
      step = 10; start = ri(1, 9) + (Math.random() < 0.4 ? 0 : 10 * ri(0, 4));  /* 3、13、23… 十位在變 */
    }
    var last = start + step * (len - 1);
    if (Math.min(start, last) >= 1 && Math.max(start, last) <= 100) break;
  }
  q.list = [];
  for (var i = 0; i < len; i++) q.list.push(start + step * i);
  q.step = step;
  q.blank = Math.random() < 0.2 ? 0 : ri(1, len - 1);
  q.slots = [{ ans: String(q.list[q.blank]), w: 3 }];
}

/* 百數表：1～100 排成 10 × 10；row = 第幾排（0 起）、col = 第幾格 */
function hcRow(n) { return Math.floor((n - 1) / 10); }
function hcCol(n) { return (n - 1) % 10; }

function genChart(q) {
  var t, ref, hidden = {};
  if (q.level === 'piece') {
    var c;
    do { c = ri(12, 89); } while (hcCol(c) === 0 || hcCol(c) === 9);
    t = pick([c - 1, c + 1, c - 10, c + 10]);
    q.center = c; q.target = t; q.ref = c;
    q.slots = [{ ans: String(t), w: 3 }];
    return;
  }
  if (q.level === 'lr') {
    t = ri(2, 99);
    ref = hcCol(t) === 0 ? t + 1 : hcCol(t) === 9 ? t - 1 : t + pick([-1, 1]);
  } else {
    t = ri(11, 90);
    ref = t + pick([-10, 10]);
    if (ref < 1 || ref > 100) ref = t - 10;
    /* 左右都遮住，只能看上下 */
    if (hcCol(t) > 0) hidden[t - 1] = true;
    if (hcCol(t) < 9) hidden[t + 1] = true;
  }
  for (var n = 1; n <= 100; n++) if (Math.random() < 0.3) hidden[n] = true;
  hidden[t] = true;
  delete hidden[ref];
  q.target = t; q.ref = ref; q.hidden = hidden;
  q.slots = [{ ans: String(t), w: 3 }];
}

function genOddEven(q) {
  q.n = q.level === 'e20' ? ri(1, 20) : ri(21, 99);
  q.choices = ['單數', '雙數'];
  q.answerIdx = q.n % 2 === 1 ? 0 : 1;
}

/* ── 比大小（原本在比較趣） ──
   隨便抽兩個數，大部分題目位數不同、一眼就看得出來，練不到「同位數要從最高位比」。
   所以兩位數以上會刻意出：數字對調（47／74，十位個位寫反的孩子最會錯）、
   最高位相同只差在後面某一位（352／358），另外約 15% 出一樣的數練「=」 */
var CMP_MAX = { n10: 10, n20: 20, n100: 100, n1000: 1000, n10000: 10000 };
var CMP_SIGNS = ['>', '=', '<'];
function genCmp(q) {
  var max = CMP_MAX[q.level], lo = max === 10 ? 0 : 1;
  var a = ri(lo, max), b, r = Math.random();
  if (r < 0.15) b = a;
  else {
    for (var t = 0; t < 100; t++) {
      if (max >= 100 && r < 0.45) b = swapDigits(a);
      else if (max >= 20 && r < 0.75) b = changeLowDigit(a, max);
      else if (max >= 100 && r < 0.88) b = ri(lo, Math.pow(10, String(a).length - 1) - 1);  /* 位數比較少的數 */
      else b = ri(lo, max);
      if (b !== null && b !== a && b >= lo && b <= max) break;
      a = ri(lo, max); b = null;
    }
    if (b === null || b === a) b = a === max ? a - 1 : a + 1;
    if (Math.random() < 0.5) { var tmp = a; a = b; b = tmp; }                             /* 大的不要老是在左邊 */
  }
  q.a = a; q.b = b; q.max = max;
  q.choices = CMP_SIGNS;
  q.answerIdx = a > b ? 0 : a === b ? 1 : 2;
}
/* 數字重新排列（不能變成 0 開頭）：47 → 74、352 → 325／532… */
function swapDigits(n) {
  var d = String(n).split('');
  if (d.length < 2) return null;
  for (var t = 0; t < 20; t++) {
    var x = d.slice().sort(function() { return Math.random() - 0.5; });
    if (x[0] !== '0' && x.join('') !== d.join('')) return parseInt(x.join(''), 10);
  }
  return null;
}
/* 最高位不變，換掉後面某一位的數字 */
function changeLowDigit(n, max) {
  var d = String(n).split('');
  if (d.length < 2) return ri(Math.max(0, n - 3), Math.min(max, n + 3));
  d[ri(1, d.length - 1)] = String(ri(0, 9));
  return parseInt(d.join(''), 10);
}
function cmpFirstDiff(q) {
  var sa = String(q.a), sb = String(q.b);
  for (var i = 0; i < sa.length; i++) if (sa[i] !== sb[i]) return i;
  return -1;
}
var PLACE_NAME = ['個', '十', '百', '千', '萬'];

/* ── 估一估（原本在比較趣）：剛好在正中間的數（25、850）不出——那是四捨五入的規定，不是估算 ── */
var EST_UNIT = { ten: [10, 2], hun: [100, 3], tho: [1000, 4], wan: [10000, 5] };   /* [單位, 位數] */
function genEst(q) {
  var u = EST_UNIT[q.level][0], dg = EST_UNIT[q.level][1], v;
  do { v = ri(Math.pow(10, dg - 1), Math.pow(10, dg) - 1); } while (v % u === 0 || (v % u) * 2 === u);
  q.n = v; q.lo = v - v % u; q.hi = q.lo + u; q.mid = q.lo + u / 2;
  q.choices = [String(q.lo), String(q.hi)];
  q.answerIdx = v < q.mid ? 0 : 1;
}

/* ── 大數的讀法／寫法 ── */
/* 範圍：位數區間＋非首位出現 0 的機率（0 要讀「零」是這單元的重點，刻意多出） */
var BIG_LEVELS = {
  k: { minLen: 3, maxLen: 3,  zeroP: .3  },
  w: { minLen: 4, maxLen: 4,  zeroP: .35 },
  y: { minLen: 5, maxLen: 8,  zeroP: .4  },
  z: { minLen: 9, maxLen: 12, zeroP: .45 }
};
var CN_UNIT  = ['', '十', '百', '千'];
var CN_GROUP = ['', '萬', '億', '兆'];

/* 課本讀法：四位一節（個／萬／億），節內照「千百十」讀；
   中間不管連續幾個 0 只讀一個「零」，末尾的 0 不讀；最前面的「一十」讀成「十」。
   每一節最後面的 0 不讀：805413 讀「八十萬五千四百一十三」（萬那節的 0 在節尾，下一節從千位開始就不加零）；
   下一節開頭是 0（100005 → 十萬零五）或整節都是 0（200003000 → 二億零三千）才要讀零 */
function numToCn(n) {
  if (n === 0) return '零';
  var s = String(n), L = s.length, out = '', started = false, pendingZero = false;
  for (var i = 0; i < L; i++) {
    var d = +s[i], pos = L - 1 - i, u = pos % 4, g = Math.floor(pos / 4);
    if (d === 0) {
      if (started) pendingZero = true;
    } else {
      if (pendingZero) { out += '零'; pendingZero = false; }
      if (!(d === 1 && u === 1 && !started)) out += CN_D[d];
      out += CN_UNIT[u];
      started = true;
    }
    if (u === 0 && g > 0 && +s.slice(Math.max(0, i - 3), i + 1) > 0) {
      out += CN_GROUP[g];
      pendingZero = false; // 這一節節尾的 0 不讀，也不帶到下一節
    }
  }
  return out;
}

/* 唸出來的讀法：開頭的 2 後面接百、千、萬…要唸「兩」（228 → 兩百二十八、2000 → 兩千），寫法判分仍然二、兩都對 */
function cnSay(n) { return numToCn(n).replace(/^二(?=[百千萬億兆])/, '兩'); }

/* 判分前統一寫法：「兩百／兩千／兩萬…」＝「二」；開頭或「零」後面的「一十」＝「十」 */
function cnNormalize(str) {
  return String(str).replace(/兩(?=[百千萬億兆])/g, '二').replace(/(^|零)一十/g, '$1十');
}

function bigNum(level) {
  var lv = BIG_LEVELS[level] || BIG_LEVELS.k;
  var L = ri(lv.minLen, lv.maxLen), d = [ri(1, 9)];
  for (var i = 1; i < L; i++) d.push(Math.random() < lv.zeroP ? 0 : ri(1, 9));
  /* 億／兆範圍：有時整節都是 0（如 3 0000 0052），練「整節是 0 也只讀一個零」 */
  if (L >= 9 && Math.random() < .3) {
    var start = L - 8 + ri(0, 3);   // 萬那一節裡某一位開始
    for (var j = start; j < Math.min(L - 1, start + 4); j++) d[j] = 0;
  }
  return parseInt(d.join(''), 10);
}

function genBig(q) {
  q.n = bigNum(q.level); q.cn = numToCn(q.n);
  q.slots = q.item === 'bigread' ? [{ ans: q.cn, w: 30, cn: true }] : [{ ans: String(q.n), w: String(q.n).length + 2 }];
}

/* ══ 首頁選單 ══ */
function statusKey(item, level) { return item + '_' + level; }

function renderPickers() {
  var it = itemOf(cfg.item) || ITEMS[0];
  if (cfg.item === 'slot' ? !/^h[0-4]d[0-3]$/.test(cfg.level) : !it.levels.some(function(l) { return l.id === cfg.level; })) cfg.level = it.levels[0].id;
  function card(x, on, onclick, extraCls) {
    return '<button class="pick-card' + (on ? ' on' : '') + (extraCls || '') + '" onclick="' + onclick + '">' +
      '<span class="pick-icon">' + x.icon + '</span>' +
      '<span class="pick-name">' + x.name + '</span>' +
      '<span class="pick-ex">' + escHtml(x.ex) + '</span></button>';
  }
  document.getElementById('item-grid').innerHTML = ITEMS.map(function(i) {
    return card(i, i.id === cfg.item, "setItem('" + i.id + "')");
  }).join('');
  renderCount();
  if (cfg.item === 'slot') { document.getElementById('level-grid').innerHTML = slotRangeHtml(); return; }
  document.getElementById('level-grid').innerHTML = it.levels.map(function(l) {
    var st = levelStatus[statusKey(cfg.item, l.id)];
    return card(l, l.id === cfg.level, "setLevel('" + l.id + "')", st ? ' st-' + st : '');
  }).join('');
}
/* 測驗題數（練習不限題數） */
function renderCount() {
  document.getElementById('count-seg').innerHTML = COUNT_OPTS.map(function(n) {
    return '<button class="count-btn' + (n === ROUND_SIZE ? ' on' : '') + '" onclick="setCount(' + n + ')">' + n + '</button>';
  }).join('');
}
function setCount(n) { ROUND_SIZE = n; try { localStorage.setItem('numsense-count', String(n)); } catch (e) {} renderCount(); }
function saveCfg() { try { localStorage.setItem('numsense-cfg', JSON.stringify(cfg)); } catch (e) {} }
function setItem(id) { if (cfg.item !== id) { cfg.item = id; cfg.level = itemOf(id).levels[0].id; } saveCfg(); renderPickers(); }
function setLevel(id) { cfg.level = id; saveCfg(); renderPickers(); }

function showPage(name) {
  document.querySelectorAll('.page').forEach(function(el) { el.classList.remove('active'); });
  document.getElementById('page-' + name).classList.add('active');
  document.getElementById('topbar-back').classList.toggle('hidden', name === 'home');
  quScrollTop();   // shared/scroll-top.js：iPad 上連主頁外層一起捲回最上面
}
function goHome() { flushPractice(); round = null; cashIdleReset(null); if (shop3d) Shop3D.reset(); renderPickers(); showPage('home'); }

/* ══ 一輪 ══
   練習：不限題數、不顯示題號和答對數，一直出新題，按「換題目」離開；
   測驗：固定 ROUND_SIZE 題，有結算 */
var shop3d = false, _shopLoadTried = false;
function startRound(mode) {
  /* 小超市找錢第一次開始時才載入 three.js；載不到或不支援 WebGL 就用 2D 版 */
  var cash = cfg.item === 'place' && cfg.level === 'money';
  if (cash && window.Shop3D && !window.THREE && !_shopLoadTried) {
    _shopLoadTried = true;
    showToast('小超市準備中…');
    Shop3D.load().then(function() { startRound(mode); }, function() { startRound(mode); });
    return;
  }
  shop3d = cash && !!window.Shop3D && Shop3D.supported();
  lastMode = mode;
  penReset();
  var qs = [], practice = mode === 'practice';
  for (var i = 0; i < (practice ? 1 : ROUND_SIZE); i++) qs.push(makeQuestion());
  round = { mode: mode, size: qs.length, qs: qs, idx: 0, correct: 0, failed: [], roundNo: 1, firstRoundCorrect: 0,
            totalAnswered: 0, totalCorrect: 0, savedAnswered: 0, savedCorrect: 0 };
  document.getElementById('hud-mode').textContent = (mode === 'exam' ? '📝 測驗' : '🎯 練習') + '・' +
    itemOf(cfg.item).name + '・' + levelOf(cfg.item, cfg.level).name;
  document.getElementById('hud-progress').classList.toggle('hidden', practice);
  document.querySelector('.hud-score').classList.toggle('hidden', practice);
  showPage('game');
  renderQuestion();
}

/* 練習沒有結算頁：每答 10 題、還有離開時，把還沒存的答題數和「練習過」寫進紀錄 */
var PRACTICE_SAVE_EVERY = 10;
function flushPractice() {
  var r = round;
  if (!r || r.mode !== 'practice' || r.totalAnswered === r.savedAnswered) return;
  var key = statusKey(cfg.item, cfg.level), st = null;
  if (!levelStatus[key]) st = levelStatus[key] = 'practiced';
  saveProgress(r.totalCorrect - r.savedCorrect, r.totalAnswered - r.savedAnswered, key, st);
  r.savedAnswered = r.totalAnswered; r.savedCorrect = r.totalCorrect;
}

function curQ() { return round.qs[round.idx]; }

var Q_HINT = {
  write: '寫成數字：先填十位，再填個位',
  trace: '',   // 手寫題不放文字說明，看步驟圖示和起筆點（pen.js）
  hand: '',
  blocks: '一條是 10，數一數，寫成數字',
  split: '把數拆開',
  money: '收銀機上寫著要找多少錢，點錢櫃裡的錢拿給客人，找好了按綠色按鈕',
  join: '合起來是多少？先填十位，再填個位',
  seq: '□ 裡應該是多少？',
  slot: '',   // 拉霸機不放文字說明（slot.js）
  chart: '百數表裡藍色的格子是多少？',
  oddeven: '這個數是單數還是雙數？',
  cmp: '哪個數比較大？在□裡填 >、= 或 <',
  est: '不用精確算，這個數比較接近哪一個？',
  bigread: '這個數怎麼讀？用國字鍵盤寫出讀法',
  bigwrite: '寫成數字'
};

var inp = null;   // { vals: [...], active: 0 }
function renderQuestion() {
  var q = curQ();
  q.tries = 0; q.done = false; q.mark = null; q.showRef = false; q.wrongIdx = -1;
  var hudR = document.getElementById('hud-round');
  hudR.classList.toggle('hidden', round.mode !== 'exam');
  hudR.textContent = 'Round ' + round.roundNo;
  document.getElementById('hud-progress').textContent = '第 ' + (round.idx + 1) + ' / ' + round.qs.length + ' 題';
  document.getElementById('hud-correct').textContent = round.correct;
  document.getElementById('q-hint').textContent = Q_HINT[q.pen || (q.item === 'place' ? q.level : q.item)];
  resetInput(q);
  hideFeedback();
  /* 大數的讀法要寫國字：換成國字鍵盤 */
  var cnSlot = !!(q.slots && q.slots[0].cn);
  document.querySelector('.game-body').classList.toggle('no-keypad', !q.slots);
  document.getElementById('keypad').classList.toggle('hidden', cnSlot);
  document.getElementById('keypad-cn').classList.toggle('hidden', !cnSlot);
  setKeypad(true);
  if (q.level === 'money') { cashStart(q); return; }
  if (q.pen) { penStart(q); return; }
  if (q.slot) { slotStart(q); return; }
  renderArea();
  if (q.item === 'write') sayCn(q.n);
  if (q.item === 'bigwrite') sayText(cnSay(q.n));
}

function resetInput(q) {
  inp = { vals: (q.slots || []).map(function() { return ''; }), active: 0 };
}

/* ── 作答格 ── */
function slotHtml(i) {
  var q = curQ(), s = q.slots[i];
  var cls = 'slot' + (s.cn ? ' slot-cn' : s.w > 3 ? ' slot-long' : '');
  if (!q.done && inp.active === i) cls += ' active';
  if (q.mark) cls += ' ' + q.mark;
  return '<span class="' + cls + '" data-slot="' + i + '">' + escHtml(inp.vals[i]) + '</span>';
}
function pvSlots() {
  var q = curQ();
  return '<div class="pv">' + q.slots.map(function(s, i) {
    return '<div class="pv-label ' + s.cls + '">' + s.lab + '</div>' + slotHtml(i);
  }).join('') + '</div>';
}

/* 積木：t 條十、o 個一 */
function blocksHtml(t, o) {
  var rods = '', ones = '';
  for (var i = 0; i < t; i++) rods += '<div class="blk-rod">' + new Array(11).join('<i></i>') + '</div>';
  for (var j = 0; j < o; j++) ones += '<div class="blk-one"></div>';
  return '<div class="blocks">' +
    (t ? '<div><div class="blk-tens">' + rods + '</div></div>' : '') +
    (o ? '<div><div class="blk-ones">' + ones + '</div></div>' : '') + '</div>';
}

function chartHtml(q) {
  var h = '', n;
  if (q.level === 'piece') {
    var c = q.center, cells = [c - 11, c - 10, c - 9, c - 1, c, c + 1, c + 9, c + 10, c + 11];
    cells.forEach(function(v, i) {
      if (i % 2 === 0 && i !== 4) { h += '<div class="hc-c none"></div>'; return; }
      h += chartCell(q, v, v === c ? false : true);
    });
    return '<div class="hc hc-piece">' + h + '</div>';
  }
  for (n = 1; n <= 100; n++) h += chartCell(q, n, !!q.hidden[n]);
  return '<div class="hc">' + h + '</div>';
}
function chartCell(q, n, hid) {
  if (n === q.target) {
    var cls = 'hc-c target' + (q.mark === 'right' ? ' right' : '');
    return '<div class="' + cls + '" data-slot="0">' + (inp.vals[0] ? escHtml(inp.vals[0]) : '?') + '</div>';
  }
  if (q.showRef && n === q.ref) return '<div class="hc-c ref">' + n + '</div>';
  return '<div class="hc-c' + (hid ? ' hid' : '') + '">' + (hid ? '' : n) + '</div>';
}

function renderArea() {
  var q = curQ(), area = document.getElementById('q-area'), h = '';
  if (q.level === 'money') { renderCash(q, area); return; }
  if (q.pen || q.slot) return;   // 手寫題的格子是 HanziWriter，畫好就不重畫（pen.js）
  if (q.item === 'write') {
    h = '<div class="cn-word">' + cnNum(q.n) + '<button class="btn-say" onclick="sayCn(curQ().n)" title="再聽一次">🔊</button></div>' + pvSlots();
  } else if (q.item === 'place') {
    var t = Math.floor(q.n / 10), o = q.n % 10;
    if (q.level === 'blocks') h = blocksHtml(t, o) + pvSlots();
    else if (q.level === 'split') h = '<div class="q-text">' + numSpan(q.n) + ' = ' + slotHtml(0) + ' 個十 和 ' + slotHtml(1) + ' 個一</div>';
    else h = '<div class="q-text"><span class="c-ten">' + numSpan(t) + ' 個十</span> 和 <span class="c-one">' + numSpan(o) + ' 個一</span> 合起來是</div>' + pvSlots();
  } else if (q.item === 'seq') {
    h = '<div class="seq">' + q.list.map(function(v, i) {
      return i === q.blank ? slotHtml(0) : '<span>' + v + '</span>';
    }).join('<span class="sep">、</span>') + '</div>';
  } else if (q.item === 'chart') {
    h = '<div class="hc-wrap">' + chartHtml(q) + '</div>';
  } else if (q.item === 'bigread') {
    h = '<div class="big-col"><div class="big-num">' + q.n + '</div><div class="q-text">讀作 ' + slotHtml(0) + '</div></div>';
  } else if (q.item === 'bigwrite') {
    h = '<div class="big-col"><div class="cn-word cn-long">' + q.cn + '<button class="btn-say" onclick="sayText(cnSay(curQ().n))" title="再聽一次">🔊</button></div>' +
        '<div class="q-text">寫作 ' + slotHtml(0) + '</div></div>';
  } else if (q.item === 'cmp') {
    var box = '<span class="slot cmp-box' + (q.done ? ' right' : '') + '">' + (q.done ? q.choices[q.answerIdx] : '') + '</span>';
    h = '<div class="big-col"><div class="expr">' + q.a + box + q.b + '</div>' + choiceRow(q) + '</div>';
  } else if (q.item === 'est') {
    h = '<div class="big-col"><div class="q-text"><span class="big-num">' + q.n + '</span> 比較接近</div>' + choiceRow(q) + '</div>';
  } else {
    h = '<div class="big-num">' + q.n + '</div>' + choiceRow(q);
  }
  area.innerHTML = h;
}
function choiceRow(q) {
  return '<div class="choice-row' + (q.item === 'cmp' ? ' choice-sym' : '') + '">' + q.choices.map(function(c, i) {
    var cls = 'choice-btn';
    if (q.done && i === q.answerIdx) cls += ' right';
    else if (i === q.wrongIdx) cls += ' wrong';
    return '<button class="' + cls + '"' + (q.done || i === q.wrongIdx ? ' disabled' : '') + ' onclick="choose(' + i + ')">' + c + '</button>';
  }).join('') + '</div>';
}

/* 國字唸給學生聽（不會唸國字也能作答） */
var _zhVoice = null;
function sayCn(n) { sayText(cnNum(n)); }

/* onEnd：唸完（或不能唸）時呼叫，答對後等唸完才換下一題 */
function sayText(text, onEnd) {
  try {
    if (!window.speechSynthesis) throw 0;
    if (!_zhVoice) _zhVoice = pickBestZhVoice(speechSynthesis.getVoices());
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();   // 沒在唸也 cancel，iPad 上緊接的 speak() 會沒聲音
    var u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-TW'; u.rate = 0.85;
    if (_zhVoice) u.voice = _zhVoice;
    if (onEnd) u.onend = u.onerror = onEnd;
    speechSynthesis.speak(u);
  } catch (e) { if (onEnd) onEnd(); }
}

/* 答對時唸的話：把正確答案用國字唸一遍，讓學生把數字和讀法連起來 */
function cnCount(d) { return d === 2 ? '兩' : CN_D[d]; }
function answerSpeech(q) {
  if (q.slot) return slotCnStr(slotFmt(q.target, q.L));
  if (q.item === 'cmp') return cnSay(q.a) + ['大於', '等於', '小於'][q.answerIdx] + cnSay(q.b);
  if (q.item === 'est') return cnSay(q.n) + '比較接近' + cnSay(+q.choices[q.answerIdx]);
  if (q.choices) return cnNum(q.n) + '是' + q.choices[q.answerIdx];
  if (q.cn) return cnSay(q.n);
  if (q.item === 'seq' || q.item === 'chart') return cnNum(+q.slots[0].ans);
  var t = Math.floor(q.n / 10), o = q.n % 10;
  if (q.item === 'place') return cnNum(q.n) + '是' + cnCount(t) + '個十' + (o ? '和' + cnCount(o) + '個一' : '');
  return cnNum(q.n);
}
try { if (window.speechSynthesis) speechSynthesis.onvoiceschanged = function() { _zhVoice = pickBestZhVoice(speechSynthesis.getVoices()); }; } catch (e) {}

/* ── 鍵盤輸入 ── */
function pressKey(k) {
  if (!round) return;
  var q = curQ();
  if (q.done || !q.slots) return;
  if (k === 'ok') { submit(); return; }
  var a = inp.active, s = q.slots[a];
  /* 國字格只收國字、數字格只收數字（實體鍵盤打的也一樣） */
  if (k !== 'del' && !!s.cn === /^[0-9]$/.test(k)) return;
  q.mark = null;
  if (k === 'del') {
    if (inp.vals[a] !== '') inp.vals[a] = inp.vals[a].slice(0, -1);
    else if (a > 0) { inp.active = a - 1; inp.vals[a - 1] = ''; }
  } else {
    if (inp.vals[a] === '0' && s.w > 1) inp.vals[a] = k;
    else if (inp.vals[a].length < s.w) inp.vals[a] += k;
    else if (s.w === 1) inp.vals[a] = k;
    /* 一格一個數字的，填完自動跳到下一格（十位 → 個位） */
    if (s.w === 1 && a + 1 < q.slots.length) inp.active = a + 1;
  }
  renderArea();
}

function selectSlot(i) {
  if (!round) return;
  var q = curQ();
  if (q.done || !q.slots || i >= q.slots.length) return;
  inp.active = i;
  renderArea();
}

/* ══ 作答判定 ══ */
function submit() {
  var q = curQ();
  for (var i = 0; i < q.slots.length; i++) {
    if (inp.vals[i] === '') { showToast(q.slots.length > 1 ? '還有格子沒填' : '先輸入答案喔'); return; }
  }
  q.tries++;
  var ok = q.slots.every(function(s, i) {
    return s.cn ? cnNormalize(inp.vals[i]) === cnNormalize(s.ans) : parseInt(inp.vals[i], 10) === parseInt(s.ans, 10);
  });
  if (ok) { onRight(q); return; }
  onWrong(q);
}

function choose(i) {
  if (!round) return;
  var q = curQ();
  if (q.done || i === q.wrongIdx) return;
  q.tries++;
  if (i === q.answerIdx) { onRight(q); return; }
  q.wrongIdx = i;
  onWrong(q);
}

/* 十位、個位寫反了（21 ↔ 12）——這個 App 最想抓的錯 */
function isSwapped(q) {
  if (!q.slots || q.slots.length !== 2 || q.level === 'split') return false;
  return inp.vals[0] === q.slots[1].ans && inp.vals[1] === q.slots[0].ans && q.slots[0].ans !== q.slots[1].ans;
}

function onWrong(q) {
  try { sfxWrong(); } catch (e) {}
  var swapped = isSwapped(q);
  q.mark = 'wrong';
  if (round.mode === 'practice') {
    /* 練習：一定要自己答對才能下一題，不給下一題按鈕 */
    if (q.tries >= 2) q.showRef = true;
    if (q.tries === 1) q.showRef = q.item === 'chart';
    renderArea();
    var head = swapped ? '🔄 十位和個位寫反了！' : q.tries === 1 ? '💡 再想一想' : '看看解法，再把答案填進去';
    showFeedback(q.tries === 1 || swapped ? 'hint' : 'bad', head, explainHtml(q, q.tries >= 2));
    setTimeout(function() {
      if (!round || curQ() !== q || q.done) return;
      /* 大數的答案很長，留著讓學生用 ⌫ 改錯的地方就好 */
      q.mark = null; if (!q.cn) resetInput(q); renderArea();
    }, 900);
    return;
  }
  /* 測驗答錯：公布答案，錯的下一輪重考 */
  q.done = true;
  if (round.idx < round.qs.length) round.failed.push(q);
  revealAnswer(q);
  renderArea();
  setKeypad(false);
  showFeedback('bad', (swapped ? '十位和個位寫反了！' : '答案是 ') + answerText(q), explainHtml(q, true), true);
  round.totalAnswered++;
}

function answerText(q) {
  if (q.item === 'cmp') return q.a + ' ' + q.choices[q.answerIdx] + ' ' + q.b;
  if (q.choices) return q.choices[q.answerIdx];
  if (q.item === 'bigread') return q.cn;
  if (q.item === 'place' && q.level === 'split') return q.slots[0].ans + ' 個十 和 ' + q.slots[1].ans + ' 個一';
  return String(q.item === 'seq' || q.item === 'chart' ? q.slots[0].ans : q.n);
}

function onRight(q) {
  q.done = true; q.mark = 'right';
  var first = q.tries === 1;
  if (first || round.mode === 'exam') round.correct++;
  round.totalAnswered++; round.totalCorrect++;
  document.getElementById('hud-correct').textContent = round.correct;
  try { sfxCorrect(); } catch (e) {}
  renderArea();
  setKeypad(false);
  var said = answerSpeech(q);
  showFeedback('ok', first ? '⭕ 答對了！' : '⭕ 這次對了！', '<span class="fb-said">🔊 ' + escHtml(said) + '</span>');
  /* 唸完答案才換題（至少停 900ms）；有些平板 onend 不會觸發，最多等 5 秒 */
  var spoke = false, waited = false, gone = false;
  function go() { if (gone || !spoke || !waited) return; gone = true; if (round && curQ() === q) nextQuestion(); }
  setTimeout(function() { waited = true; go(); }, 900);
  setTimeout(function() { spoke = waited = true; go(); }, 5000);
  /* 等答對音效響完再唸，兩個聲音才不會疊在一起 */
  setTimeout(function() { sayText(said, function() { spoke = true; go(); }); }, 350);
}

function revealAnswer(q) {
  if (q.slots) q.slots.forEach(function(s, i) { inp.vals[i] = s.ans; });
  q.mark = 'right';
}

function nextQuestion() {
  if (!round || !curQ().done) return;
  if (round.mode === 'practice') {
    if (round.totalAnswered - round.savedAnswered >= PRACTICE_SAVE_EVERY) flushPractice();
    /* 只留目前這題，題目不會一直累積 */
    round.qs = [makeQuestion()]; round.idx = 0;
    renderQuestion();
    return;
  }
  round.idx++;
  if (round.idx >= round.qs.length) { finishRound(); return; }
  renderQuestion();
}

function setKeypad(on) {
  document.querySelectorAll('.keypad .key').forEach(function(k) { k.disabled = !on; });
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

/* ══ 提示／解法（reveal=false 只講方法，true 連答案一起） ══ */
function pvTable(n) {
  return '<div class="pvt"><div class="h-ten">十位</div><div class="h-one">個位</div>' +
    '<div class="d d-ten">' + Math.floor(n / 10) + '</div><div class="d d-one">' + (n % 10) + '</div></div>';
}

/* 數位表：四位一節，節和節中間畫粗線，0 標紅 */
var BIG_PLACE = ['個', '十', '百', '千', '萬', '十萬', '百萬', '千萬', '億', '十億', '百億', '千億'];
function bigChart(n) {
  var s = String(n), L = s.length, head = '', body = '';
  for (var i = 0; i < L; i++) {
    var pos = L - 1 - i, edge = pos % 4 === 0 && pos > 0 ? ' nr-edge' : '';
    head += '<div class="nr-h' + edge + '">' + BIG_PLACE[pos] + '</div>';
    body += '<div class="nr-d' + (s[i] === '0' ? ' nr-zero' : '') + edge + '">' + s[i] + '</div>';
  }
  return '<div class="nr-scroll"><div class="nr-grid" style="grid-template-columns:repeat(' + L + ',auto)">' + head + body + '</div></div>';
}
/* 國字讀法切成一節一節：三億｜零五百萬｜四千零八 */
function cnSections(cn) {
  return cn.replace(/([兆億萬])(?!$)/g, '$1<span class="nr-cut">｜</span>');
}
/* 比大小的圖：20 以內畫數線，其他畫位值表、標出決定大小的那一位 */
function cmpVisual(q) {
  if (q.max <= 20) return cmpLineSvg(q);
  var la = String(q.a).length, lb = String(q.b).length, n = Math.max(la, lb);
  var diff = (la === lb && q.a !== q.b) ? n - 1 - cmpFirstDiff(q) : -1;   /* 決定大小的位（0＝個位） */
  function row(v) {
    var x = String(v), cells = '';
    for (var p = n - 1; p >= 0; p--) cells += '<td class="' + (p === diff ? 'pv-key' : '') + '">' + (p < x.length ? x[x.length - 1 - p] : '') + '</td>';
    return '<tr>' + cells + '</tr>';
  }
  var head = '';
  for (var p = n - 1; p >= 0; p--) head += '<th class="' + (p === diff ? 'pv-key' : '') + '">' + PLACE_NAME[p] + '位</th>';
  return '<table class="pv-table"><tr>' + head + '</tr>' + row(q.a) + row(q.b) + '</table>';
}
function cmpLineSvg(q) {
  var max = q.max, L = 30, R = 570, Y = 50;
  function x(v) { return L + (R - L) * v / max; }
  var s = '<svg viewBox="0 0 600 96" class="nl-svg" role="img" aria-label="數線">' +
    '<line x1="' + L + '" y1="' + Y + '" x2="' + R + '" y2="' + Y + '" class="nl-axis"/>';
  for (var v = 0; v <= max; v++) {
    s += '<line x1="' + x(v) + '" y1="' + (Y - 7) + '" x2="' + x(v) + '" y2="' + (Y + 7) + '" class="nl-tick"/>';
    if (max <= 10 || v % 5 === 0) s += '<text x="' + x(v) + '" y="' + (Y + 30) + '" text-anchor="middle" class="nl-num">' + v + '</text>';
  }
  [[q.a, 'nl-a'], [q.b, 'nl-bb']].forEach(function(p) {
    s += '<circle cx="' + x(p[0]) + '" cy="' + Y + '" r="9" class="' + p[1] + '"/>' +
         '<text x="' + x(p[0]) + '" y="' + (Y - 16) + '" text-anchor="middle" class="nl-num nl-lab ' + p[1] + '">' + p[0] + '</text>';
  });
  return s + '</svg>';
}
/* 估一估的數線：兩端、中間點（虛線）、這個數，下面標出離兩端各差多少，近的那段用綠色 */
function estLineSvg(q, reveal) {
  var L = 50, R = 550, Y = 66, span = q.hi - q.lo;
  function x(v) { return L + (R - L) * (v - q.lo) / span; }
  var xv = x(q.n), xm = (L + R) / 2, nearLo = q.n < q.mid;
  var s = '<svg viewBox="0 0 600 ' + (reveal ? 170 : 120) + '" class="nl-svg" role="img" aria-label="數線">' +
    '<line x1="' + (L - 16) + '" y1="' + Y + '" x2="' + (R + 16) + '" y2="' + Y + '" class="nl-axis"/>';
  for (var i = 0; i <= 10; i++) {
    var tx = L + (R - L) * i / 10, h = (i === 0 || i === 10) ? 12 : 6;
    s += '<line x1="' + tx + '" y1="' + (Y - h) + '" x2="' + tx + '" y2="' + (Y + h) + '" class="nl-tick"/>';
  }
  s += '<line x1="' + xm + '" y1="' + (Y - 16) + '" x2="' + xm + '" y2="' + (Y + 14) + '" class="nl-midline"/>' +
       '<text x="' + L + '" y="' + (Y + 38) + '" text-anchor="middle" class="nl-num">' + q.lo + '</text>' +
       '<text x="' + R + '" y="' + (Y + 38) + '" text-anchor="middle" class="nl-num">' + q.hi + '</text>' +
       '<text x="' + xm + '" y="' + (Y + 38) + '" text-anchor="middle" class="nl-num nl-mid">' + q.mid + '</text>';
  function seg(a, b, near, d) {
    var cls = near ? 'nl-near' : 'nl-far', yy = Y + 58, tx = Math.min(R - 40, Math.max(L + 40, (a + b) / 2));
    return '<path d="M' + a + ' ' + (yy - 8) + ' V' + yy + ' H' + b + ' V' + (yy - 8) + '" class="nl-seg ' + cls + '"/>' +
           '<text x="' + tx + '" y="' + (yy + 28) + '" text-anchor="middle" class="nl-dist ' + cls + '">差 ' + d + '</text>';
  }
  if (reveal) s += seg(L, xv, nearLo, q.n - q.lo) + seg(xv, R, !nearLo, q.hi - q.n);
  s += '<circle cx="' + xv + '" cy="' + Y + '" r="9" class="nl-a"/>' +
       '<text x="' + Math.min(R, Math.max(L, xv)) + '" y="' + (Y - 28) + '" text-anchor="middle" class="nl-num nl-lab nl-a">' + q.n + '</text>';
  return s + '</svg>';
}

var BIG_RULE = '四位一節（億、萬、個）；中間有 0 只讀一個「零」，每一節最後面的 0 不讀。';

function explainHtml(q, reveal) {
  var t, o, L = [];
  if (q.item === 'cmp') {
    var big = Math.max(q.a, q.b), small = Math.min(q.a, q.b), la = String(q.a).length, lb = String(q.b).length;
    if (!reveal) {
      L.push(q.max <= 20 ? '在數線上找到這兩個數，越右邊的數越大。'
        : la !== lb ? '先數一數兩個數各是幾位數，位數多的比較大。'
        : '位數一樣，從最高位開始一位一位比，看第一個不一樣的位（黃色那一位）。');
      L.push(cmpVisual(q));
      return L.join('<br>');
    }
    if (q.a === q.b) L.push('兩個數一樣，所以填「=」。');
    else if (q.max <= 20) L.push('在數線上，' + big + ' 在 ' + small + ' 的右邊，越右邊的數越大，所以 ' + big + ' 比較大。');
    else if (la !== lb) L.push(q.a + ' 是' + CN_D[la] + '位數，' + q.b + ' 是' + CN_D[lb] + '位數，位數多的比較大，所以 ' + big + ' 比較大。');
    else {
      var sa = String(q.a), sb = String(q.b), i = cmpFirstDiff(q), out = '從最高位開始比：';
      for (var k = 0; k < i; k++) out += PLACE_NAME[la - 1 - k] + '位都是 ' + sa[k] + '，';
      L.push(out + PLACE_NAME[la - 1 - i] + '位 ' + Math.max(+sa[i], +sb[i]) + ' 比 ' + Math.min(+sa[i], +sb[i]) + ' 大，所以 ' + big + ' 比較大。');
    }
    if (q.a !== q.b) L.push(cmpVisual(q));
    L.push('所以 ' + numSpan(q.a) + ' ' + q.choices[q.answerIdx] + ' ' + numSpan(q.b));
    return L.join('<br>');
  }
  if (q.item === 'est') {
    var ans = q.choices[q.answerIdx];
    if (!reveal) return '兩個數的正中間是 ' + numSpan(q.mid) + '。' + numSpan(q.n) + ' 比 ' + numSpan(q.mid) + ' 大還是小？' + estLineSvg(q, false);
    return '中間點是 ' + numSpan(q.mid) + '，' + numSpan(q.n) + ' 比 ' + numSpan(q.mid) + (q.n > q.mid ? ' 大' : ' 小') + '，所以比較接近 ' + numSpan(ans) + '。' +
      estLineSvg(q, true) + numSpan(q.n) + ' 離 ' + q.lo + ' 差 ' + (q.n - q.lo) + '，離 ' + q.hi + ' 差 ' + (q.hi - q.n) + '，離 ' + ans + ' 比較近。';
  }
  if (q.item === 'bigread') {
    return bigChart(q.n) + '<div class="nr-tip">從左邊讀起，' + BIG_RULE + '</div>' +
      (reveal ? numSpan(q.n) + ' 讀作 <b class="nr-ans">' + q.cn + '</b>' : '');
  }
  if (q.item === 'bigwrite') {
    if (!reveal) return '<div class="nr-sec">' + cnSections(q.cn) + '</div>' +
      '<div class="nr-tip">先找「億」「萬」切成一節一節。萬和個那幾節都要寫滿 4 位（千、百、十、個），沒唸到的位寫 0。</div>';
    return '<div class="nr-sec">' + cnSections(q.cn) + '</div>' + bigChart(q.n) + q.cn + ' 寫作 ' + numSpan(q.n);
  }
  if (q.item === 'write') {
    t = Math.floor(q.n / 10); o = q.n % 10;
    var tenWord = t === 1 ? '十' : CN_D[t] + '十', oneWord = o ? CN_D[o] : '';
    if (!reveal) {
      L.push('「<span class="c-ten">' + tenWord + '</span>」是幾個十？寫在<span class="c-ten">十位</span>（左邊）。');
      L.push(o ? '「<span class="c-one">' + oneWord + '</span>」是幾個一？寫在<span class="c-one">個位</span>（右邊）。'
               : '後面沒有幾個一了，<span class="c-one">個位</span>要寫幾？');
      L.push(blocksHtml(t, o));
    } else {
      L.push('「<span class="c-ten">' + tenWord + '</span>」是 ' + numSpan(t, 'c-ten') + ' 個十 → 十位寫 ' + numSpan(t, 'c-ten'));
      L.push(o ? '「<span class="c-one">' + oneWord + '</span>」是 ' + numSpan(o, 'c-one') + ' 個一 → 個位寫 ' + numSpan(o, 'c-one')
               : '沒有一 → 個位寫 ' + numSpan(0, 'c-one'));
      L.push(pvTable(q.n) + '<br>' + cnNum(q.n) + ' 寫成 ' + numSpan(q.n));
    }
    return L.join('<br>');
  }
  if (q.item === 'place') {
    t = Math.floor(q.n / 10); o = q.n % 10;
    if (!reveal) {
      if (q.level === 'blocks') L.push('一條是 10。數一數有幾條，寫在<span class="c-ten">十位</span>；再數單個的有幾個，寫在<span class="c-one">個位</span>。');
      else if (q.level === 'split') L.push(numSpan(q.n) + ' 的<span class="c-ten">十位</span>是幾，就是幾個十；<span class="c-one">個位</span>是幾，就是幾個一。');
      else L.push('幾個十寫在<span class="c-ten">十位</span>，幾個一寫在<span class="c-one">個位</span>。');
      if (q.level !== 'blocks') L.push(blocksHtml(t, o));
    } else {
      L.push(numSpan(t, 'c-ten') + ' 個十 和 ' + numSpan(o, 'c-one') + ' 個一 合起來是 ' + numSpan(q.n));
      L.push(pvTable(q.n));
    }
    return L.join('<br>');
  }
  if (q.item === 'seq') {
    var st = q.step, word = st > 0 ? '多 ' + st : '少 ' + (-st);
    if (!reveal) return '看看排在一起的數：後面的數都比前面的' + word + '。' +
      '<div class="seq-arrows">' + q.list.slice(1).map(function() { return '<span class="seq-step">' + (st > 0 ? '+' + st : '−' + (-st)) + '</span>'; }).join('') + '</div>';
    if (q.blank > 0) {
      var prev = q.list[q.blank - 1];
      return numSpan(prev) + ' 再' + word + '是 ' + numSpan(q.list[q.blank]) + '（' + numSpan(prev) + ' ' + (st > 0 ? '+' : '−') + ' ' + Math.abs(st) + ' = ' + numSpan(q.list[q.blank]) + '）';
    }
    var nx = q.list[1];
    return '□ 在最前面：比後面的 ' + numSpan(nx) + ' 往回' + (st > 0 ? '少 ' + st : '多 ' + (-st)) + '，是 ' + numSpan(q.list[0]);
  }
  if (q.item === 'chart') {
    var d = q.target - q.ref;
    var where = d === 1 ? '右邊' : d === -1 ? '左邊' : d === 10 ? '下面' : '上面';
    var rule = d === 1 ? '往右一格多 1' : d === -1 ? '往左一格少 1' : d === 10 ? '往下一格多 10' : '往上一格少 10';
    if (!reveal) return '黃色的格子是 ' + numSpan(q.ref) + '，藍色格子在它的' + where + '。百數表' + rule + '。';
    return numSpan(q.ref) + (d > 0 ? ' + ' : ' − ') + Math.abs(d) + ' = ' + numSpan(q.target) + '（' + rule + '）';
  }
  /* 單雙數 */
  var n = q.n, k = q.level === 'e20' ? n : n % 10;
  var pairs = '<div class="pairs">';
  for (var i = 0; i < Math.floor(k / 2); i++) pairs += '<div class="pair"><div class="dot"></div><div class="dot"></div></div>';
  if (k % 2) pairs += '<div class="pair' + (reveal ? ' lone' : '') + '"><div class="dot"></div><div></div></div>';
  pairs += '</div>';
  var ans = q.choices[q.answerIdx];
  if (q.level === 'e20') {
    if (!reveal) return '兩個兩個一組，看看最後有沒有剩下一個。' + pairs;
    return pairs + (k % 2 ? '剩下 1 個沒有配對，' : '剛好全部配對，') + numSpan(n) + ' 是' + ans + '。';
  }
  if (!reveal) return '看<span class="c-one">個位</span>就知道：個位是 0、2、4、6、8 是雙數；1、3、5、7、9 是單數。';
  return numSpan(n) + ' 的個位是 ' + numSpan(k, 'c-one') + '，' + k + ' 是' + ans + '，所以 ' + numSpan(n) + ' 是' + ans + '。' + (k ? pairs : '');
}

/* ══ 位值・小超市找錢：收銀機已經顯示要找多少，學生從錢櫃拿出對的錢 ══
 * 3D 收銀台借用加減趣的 shop3d.js（錢幣圖在換算趣 assets）：客人走進來 → 點商品掃描 → 客人付錢、錢櫃滑出來
 * → 點錢找零、按「找好了」。錢櫃只有十元和一元，讓學生把「53 元」想成 5 個十元、3 個一元。
 * 怎麼湊都算對；找錯客人生氣說出差多少，學生要多退少補到對，但這一題算錯（測驗下一輪再考）。 */
var CASH_DENOMS = [1, 10];
var MONEY = [100, 50, 10, 5, 1];
var MONEY_SRC = '../convert/assets/';
/* [圖示, 名稱, 3D 造型（shop3d.js buildItem）] */
var CASH_ITEMS = [['🍞', '麵包', 'bread'], ['🥛', '牛奶', 'milk'], ['🍙', '飯糰', 'onigiri'], ['📒', '筆記本', 'notebook'],
                  ['🖍️', '蠟筆', 'crayon'], ['🍪', '餅乾', 'cookie'], ['🍨', '冰淇淋', 'icecream'], ['🎂', '蛋糕', 'cake']];
var CASH_CUST = ['🧒', '👧', '👦', '👩', '👨', '👵', '👴'];
/* 用最少張數湊出 n 元（客人付的錢；shop3d.js 也會呼叫） */
function moneySplit(n) {
  var out = [];
  MONEY.forEach(function(d) { while (n >= d) { out.push(d); n -= d; } });
  return out;
}
/* 找零 10～99 元；客人付 100 元鈔票（找零少於 50 偶爾付 50 元），兩樣東西加起來是總價 */
function genMoney(q) {
  var n, paid, total;
  do {
    n = ri(1, 9) * 10 + (Math.random() < 0.12 ? 0 : ri(1, 9));
    paid = n < 50 && Math.random() < 0.4 ? 50 : 100;
    total = paid - n;
  } while (total < 2);
  var p0 = ri(1, total - 1), i0 = ri(0, CASH_ITEMS.length - 1), i1 = (i0 + ri(1, CASH_ITEMS.length - 1)) % CASH_ITEMS.length;
  q.n = n; q.change = n; q.paid = paid; q.total = total; q.cust = pick(CASH_CUST);
  q.items = [[CASH_ITEMS[i0], p0], [CASH_ITEMS[i1], total - p0]].map(function(a) {
    return { icon: a[0][0], name: a[0][1], shape: a[0][2], price: a[1] };
  });
}

var _cashTalk = { cust: false };
function cashSay(text, mood) { if (shop3d) Shop3D.say(text, mood); _cashTalk.cust = true; sayText(text); }
/* 拿錢、拿回時數出目前拿了多少（學生常忘記自己拿了多少）：找零盤前面的牌子＋唸出來；客人正在說話時不打斷 */
function cashCount(q) {
  var sum = q.coins.reduce(function(a, b) { return a + b; }, 0);
  if (shop3d) Shop3D.trayTotal(sum);
  if (!sum) return;
  try { if (_cashTalk.cust && (speechSynthesis.speaking || speechSynthesis.pending)) return; } catch (e) {}
  _cashTalk.cust = false;
  sayText(String(sum));   // 只唸數字，不唸「元」（使用者要求）
}

/* 客人等太久會抱怨（同加減趣小超市）：20 秒沒有動作就說一句，越等越生氣，每位客人重算 */
var CASH_IDLE_MS = 20000;
var CASH_COMPLAIN = [['還要等多久啊？'], ['快一點好不好？我在趕時間！', 'angry'], ['我等好久了耶！到底好了沒？', 'angry']];
var cashIdle = { t: null, n: 0 };
function cashIdleReset(q) {
  clearTimeout(cashIdle.t);
  if (!q || !shop3d) return;
  cashIdle.t = setTimeout(function tick() {
    if (!round || curQ() !== q || q.done || (q.phase !== 'scan' && q.phase !== 'input') ||
        !document.getElementById('page-game').classList.contains('active')) return;
    if (q.phase === 'scan' && q.scanned.indexOf('busy') >= 0) { cashIdle.t = setTimeout(tick, CASH_IDLE_MS); return; }
    var c = CASH_COMPLAIN[cashIdle.n++];
    cashSay(c[0], c[1]);
    if (cashIdle.n < CASH_COMPLAIN.length) cashIdle.t = setTimeout(tick, CASH_IDLE_MS);
  }, CASH_IDLE_MS);
}

function cashStart(q) {
  q.coins = []; q.miss = false; q.busy = false;
  if (!shop3d) { q.phase = 'input'; renderArea(); return; }
  q.busy = true; q.phase = 'arrive'; q.scanned = [false, false]; q.paidShown = false;
  renderArea();   // 第一次會在這裡建好 3D 場景
  Shop3D.setDenoms(CASH_DENOMS);
  Shop3D.enableTap({}); Shop3D.okEnabled(false);
  Shop3D.arrive(q).then(function() {
    if (!round || curQ() !== q) return;
    q.phase = 'scan';
    cashSay('你好，我要結帳！');
    cashIdle.n = 0; cashIdleReset(q);
    Shop3D.enableTap({ item: true });
    renderArea();
  });
}
function cashPay(q) {
  q.phase = 'pay';
  Shop3D.enableTap({});
  Shop3D.say(null);
  Shop3D.pay(q).then(function() {
    if (!round || curQ() !== q) return;
    q.paidShown = true; cashScreen(q);
    cashSay('給你 ' + q.paid + ' 元。');
    return Shop3D.openDrawer();
  }).then(function() {
    if (!round || curQ() !== q) return;
    q.phase = 'input'; q.busy = false;
    cashIdleReset(q);
    Shop3D.enableTap({ slot: true, tray: true, ok: true }); Shop3D.okEnabled(true);
    renderArea();
  });
}
/* 收銀機螢幕：掃到的東西、總價、收多少、找零（一開始就顯示） */
function cashScreen(q) {
  var lines = [];
  q.items.forEach(function(it, i) { if (q.scanned[i] === true) lines.push([it.name, it.price]); });
  if (q.scanned[0] === true && q.scanned[1] === true) lines.push(['總價', q.total]);
  if (q.paidShown) { lines.push(['收', q.paid]); lines.push(['找零', q.change, true]); }
  Shop3D.screen(lines);
}
Shop3D.onTap = function(t) {
  if (!round || !shop3d) return;
  var q = curQ();
  if (q.level !== 'money') return;
  if (!q.done) cashIdleReset(q);
  if (t.kind === 'item' && q.phase === 'scan' && !q.scanned[t.i]) {
    q.scanned[t.i] = 'busy';
    Shop3D.scan(t.i).then(function() {
      if (!round || curQ() !== q) return;
      q.scanned[t.i] = true; cashScreen(q);
      if (q.scanned[0] === true && q.scanned[1] === true) cashPay(q);
    });
  } else if (t.kind === 'slot') cashGive(t.d);
  else if (t.kind === 'tray') cashRemove(t.d);
  else if (t.kind === 'ok' && q.phase === 'input') cashSubmit(q);
};

/* 畫面：3D 版只有場景；2D 版（不支援 WebGL）是收銀機＋找零盤＋錢的按鈕 */
function moneyImg(d, attrs) {
  return '<img class="money ' + (d >= 100 ? 'money-bill' : 'money-coin') + '" src="' + MONEY_SRC + d + '.png" alt="' + d + ' 元" draggable="false"' + (attrs || '') + '>';
}
function renderCash(q, area) {
  if (shop3d) {
    var stage = document.getElementById('shop3d-stage');
    if (!stage || !area.contains(stage)) {
      area.innerHTML = '<div class="s3"><div class="s3-stage" id="shop3d-stage"></div></div>';
      stage = document.getElementById('shop3d-stage');
    }
    Shop3D.mount(stage);
    document.getElementById('q-hint').textContent =
      q.phase === 'arrive' ? '客人來結帳了…' :
      q.phase === 'scan' ? '點輸送帶上的商品，一樣一樣掃描' :
      q.phase === 'pay' ? '客人付錢…' : Q_HINT.money;
    return;
  }
  document.getElementById('q-hint').textContent = '收銀機上寫著要找多少錢，點下面的錢拿給客人';
  var live = !q.done;
  function row(lbl, n, cls) { return '<div class="cash-row' + (cls || '') + '"><span class="cash-lbl">' + lbl + '</span><span class="cash-val">' + n + '</span><span class="cash-unit">元</span></div>'; }
  area.innerHTML = '<div class="cash">' +
    '<div class="cash-reg"><div class="cash-cust"><span class="cash-face">' + q.cust + '</span>' +
      q.items.map(function(it) { return '<span class="cash-item">' + it.icon + ' ' + it.name + ' ' + it.price + ' 元</span>'; }).join('') + '</div>' +
      row('總價', q.total) + row('客人付', q.paid) +
      '<div class="cash-paid">' + moneySplit(q.paid).map(function(d) { return moneyImg(d); }).join('') + '</div>' +
      row('找零', q.change, ' cash-key') + '</div>' +
    '<div class="cash-give"><div class="cash-give-lbl">找給客人的錢' +
      (q.coins.length ? '：已拿 <b>' + q.coins.reduce(function(a, b) { return a + b; }, 0) + '</b> 元' : '') +
      (live && q.coins.length ?'<span class="cash-tip">（點錢可以拿回來）</span>' : '') + '</div>' +
      '<div class="cash-tray' + (q.mark ? ' ' + q.mark : '') + '">' +
        (q.coins.length ? q.coins.map(function(d) { return moneyImg(d, live ? ' data-take="' + d + '"' : ''); }).join('')
                        : '<span class="cash-empty">還沒有拿錢</span>') + '</div>' +
      (live ? '<div class="cash-bank">' + CASH_DENOMS.slice().reverse().map(function(d) {
        return '<button class="cash-bank-btn" data-give="' + d + '">' + moneyImg(d) + '<span>' + d + ' 元</span></button>';
      }).join('') + '</div><button class="cash-done" data-cash-ok="1">✓ 找好了</button>' : '') +
    '</div></div>';
}
/* 2D 版的點擊（滑鼠、觸控共用 Pointer Events） */
document.getElementById('q-area').addEventListener('pointerdown', function(e) {
  if (!round || shop3d || curQ().level !== 'money') return;
  var x;
  if ((x = e.target.closest('[data-give]'))) cashGive(+x.dataset.give);
  else if ((x = e.target.closest('[data-take]'))) cashRemove(+x.dataset.take);
  else if (e.target.closest('[data-cash-ok]')) cashSubmit(curQ());
});

/* q.coins 由大到小排（畫面好數） */
function cashGive(d) {
  if (!round) return;
  var q = curQ();
  if (q.done || q.busy || q.phase !== 'input') return;
  if (q.coins.length >= 30) { showToast('拿太多了，先拿回來一些'); return; }
  q.coins.push(d); q.coins.sort(function(a, b) { return b - a; });
  if (shop3d) Shop3D.give(d);
  q.mark = null; renderArea(); cashGuide(q); cashCount(q);
}
function cashRemove(d) {
  if (!round) return;
  var q = curQ();
  if (q.done || q.busy || q.phase !== 'input') return;
  var k = q.coins.indexOf(d);
  if (k === -1) return;
  q.coins.splice(k, 1);
  if (shop3d) Shop3D.take(d);
  q.mark = null; renderArea(); cashGuide(q); cashCount(q);
}

/* 答錯以後的箭頭：給太多指盤子裡要拿回的錢，給太少指錢櫃裡要再拿的錢，剛好指「找好了」 */
function cashGuide(q) {
  if (!shop3d) return;
  if (!q.miss || q.done) { Shop3D.pointAt(null); return; }
  var sum = q.coins.reduce(function(a, b) { return a + b; }, 0), diff = sum - q.change;
  if (!diff) { Shop3D.pointAt({ kind: 'ok' }); return; }
  if (diff > 0) {
    var le = q.coins.filter(function(d) { return d <= diff; }), gt = q.coins.filter(function(d) { return d > diff; });
    Shop3D.pointAt({ kind: 'tray', d: le.length ? Math.max.apply(null, le) : Math.min.apply(null, gt) });
    return;
  }
  Shop3D.pointAt({ kind: 'slot', d: Math.max.apply(null, CASH_DENOMS.filter(function(d) { return d <= -diff; })) });
}

/* 「53 元是 5 個十元和 3 個一元」：答錯時接在客人的話後面，把錢和位值連起來 */
function cashPlaceText(n) {
  var t = Math.floor(n / 10), o = n % 10;
  return n + ' 元是 ' + (t ? t + ' 個十元' : '') + (t && o ? '和 ' : '') + (o ? o + ' 個一元' : '');
}
function cashSubmit(q) {
  if (q.done || q.busy) return;
  var sum = q.coins.reduce(function(a, b) { return a + b; }, 0);
  if (!q.coins.length) { if (shop3d) cashSay('還沒有找錢給我喔！'); else showToast('點下面的錢，拿給客人'); return; }
  q.tries++;
  if (sum === q.change) { cashDone(q); return; }
  try { sfxWrong(); } catch (e) {}
  if (!q.miss) { q.miss = true; if (round.mode === 'exam') round.failed.push(q); }
  var msg = '找錯了！應該找我 ' + q.change + ' 元，你' + (sum > q.change ? '多給了 ' + (sum - q.change) : '少給了 ' + (q.change - sum)) + ' 元。' +
            cashPlaceText(q.change) + '。';
  if (shop3d) { cashSay(msg, 'angry'); cashGuide(q); return; }
  q.mark = 'wrong';
  renderArea();
  showFeedback('bad', '😠 客人生氣了', msg + pvTable(q.change));
}
function cashDone(q) {
  q.done = true; q.mark = 'right';
  if (!q.miss) { round.correct++; round.totalCorrect++; }
  round.totalAnswered++;
  document.getElementById('hud-correct').textContent = round.correct;
  try { sfxCorrect(); } catch (e) {}
  cashIdleReset(null);
  var line = q.miss ? '這樣才對。' : '謝謝！';
  if (shop3d) {
    /* 零錢交給客人、客人揮手離開，再換下一位 */
    Shop3D.enableTap({}); Shop3D.okEnabled(false); Shop3D.pointAt(null);
    cashSay(line, q.miss ? 'normal' : 'happy');
    Shop3D.leave().then(function() { if (round && curQ() === q) nextQuestion(); });
    return;
  }
  renderArea();
  showFeedback('ok', q.miss ? '⭕ 這樣才對了' : '⭕ 結帳完成！', '');
  setTimeout(function() { if (round && curQ() === q) nextQuestion(); }, 1200);
}

/* ══ 一輪結束 ══ */
function finishRound() {
  var r = round, n = r.qs.length, c = r.correct;
  if (r.roundNo === 1) r.firstRoundCorrect = c;
  var icon = document.getElementById('result-icon'), title = document.getElementById('result-title');
  var score = document.getElementById('result-score'), sub = document.getElementById('result-sub');
  var again = document.getElementById('btn-again');
  score.innerHTML = '<b>' + c + '</b> / ' + n + ' 題答對';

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
    var passed = r.firstRoundCorrect >= masterMin(r.size);
    if (passed) levelStatus[key] = 'mastered';
    else if (prev !== 'mastered') levelStatus[key] = 'practiced';
    icon.textContent = passed ? '🏆' : '💪';
    title.textContent = passed ? '測驗通過！' : '全部完成！';
    score.innerHTML = '第一輪 <b>' + r.firstRoundCorrect + '</b> / ' + r.size + ' 題答對';
    sub.textContent = passed ? '這個程度標上 ✓ 測驗通過'
      : '第一輪答對 ' + masterMin(r.size) + ' 題以上才算通過，多練習再來測驗吧' + (r.roundNo > 1 ? '（共 ' + r.roundNo + ' 輪）' : '');
    try { passed ? sfxCelebrate() : sfxCorrect(); } catch (e) {}
  } else {
    if (!prev) levelStatus[key] = 'practiced';
    icon.textContent = c === n ? '🏆' : c >= n * 0.7 ? '🎉' : '💪';
    title.textContent = c === n ? '全部一次答對，太厲害了！' : c >= n * 0.7 ? '做得很好！' : '再練習一次吧！';
    sub.textContent = '一次就答對的題數';
    try { if (c === n) sfxCelebrate(); } catch (e) {}
  }
  again.textContent = '再一次';
  again.onclick = function() { startRound(lastMode); };
  saveProgress(r.totalCorrect, r.totalAnswered, key, levelStatus[key]);
  showPage('result');
}

/* 測驗下一輪：只考上一輪錯的（題目不換） */
function nextExamRound() {
  var r = round;
  r.qs = r.failed.slice(); r.failed = []; r.idx = 0; r.correct = 0; r.roundNo++;
  showPage('game');
  renderQuestion();
}

/* ══ 複習：每個項目的原始資料（完整百數表、數列、單雙數表…），可以點來看、聽 ══ */
var RV = { item: null, sel: null, seq: 'by1', n: 23 };
var RV_SEQS = [
  { id: 'by1',   name: '1 個 1 個數', start: 1,  step: 1 },
  { id: 'by2e',  name: '2 個 2 個數（從 2 開始）', start: 2, step: 2 },
  { id: 'by2o',  name: '2 個 2 個數（從 1 開始）', start: 1, step: 2 },
  { id: 'by5',   name: '5 個 5 個數', start: 5,  step: 5 },
  { id: 'by10',  name: '10 個 10 個數', start: 10, step: 10 }
];
var RV_INFO = {
  write:   { title: '📖 10～99 的寫法', sub: '點一個數可以聽讀法，上面會拆成十位和個位' },
  place:   { title: '📖 幾個十、幾個一', sub: '按 +1、−1、+10、−10 改變積木，看看數字怎麼變' },
  seq:     { title: '📖 數一數', sub: '選一種數法，百數表上會標出來' },
  chart:   { title: '📖 百數表', sub: '點一個數，看看它的左右上下：往右多 1、往左少 1、往下多 10、往上少 10' },
  oddeven: { title: '📖 單數與雙數', sub: '紅色是單數、藍色是雙數；看個位就知道' },
  cmp: { title: '📖 比大小的方法', sub: '按「換一題」看不同的例子' },
  slot: { title: '📖 數字拉霸機', sub: '按 ▲▼ 或在轉輪上往上、往下滑，看數怎麼變' },
  est: { title: '📖 估一估', sub: '先找正中間的數，比中間大就接近大的，比中間小就接近小的' },
  bigread:  { title: '📖 大數的讀法和寫法', sub: '點一個數，看它的數位表、聽它的讀法' },
  bigwrite: { title: '📖 大數的讀法和寫法', sub: '點一個數，看它的數位表、聽它的讀法' }
};

/* 比大小、估一估的複習：拿目前程度出一題當例子，直接看完整解法 */
function rvExample() {
  var lv = cfg.level === 'mix' ? pick(itemOf(cfg.item).levels.filter(function(l) { return l.id !== 'mix'; })).id : cfg.level;
  var q = { item: cfg.item, level: lv };
  (cfg.item === 'cmp' ? genCmp : genEst)(q);
  RV.ex = q;
}
function rvBigList() {
  var seen = {}, list = [];
  while (list.length < 8) { var n = bigNum(cfg.level); if (!seen[n]) { seen[n] = true; list.push(n); } }
  RV.list = list; RV.sel = list[0];
}

function openReview() {
  RV.item = cfg.item; RV.sel = null;
  if (RV.item === 'bigread' || RV.item === 'bigwrite') rvBigList();
  if (RV.item === 'cmp' || RV.item === 'est') rvExample();
  /* 程度剛好是數列的哪一種，就先標那一種 */
  RV.seq = cfg.item === 'seq' && cfg.level === 'by2' ? 'by2e' : cfg.item === 'seq' && cfg.level === 'by510' ? 'by5' : 'by1';
  document.getElementById('rv-title').textContent = RV_INFO[RV.item].title;
  document.getElementById('rv-sub').textContent = RV_INFO[RV.item].sub;
  showPage('review');
  renderReview();
}

/* 完整百數表，cls(n) 回傳每一格額外的 class，label(n) 可換掉格子裡的字 */
function rvChart(cls, label) {
  var h = '';
  for (var n = 1; n <= 100; n++) {
    h += '<div class="hc-c ' + (cls(n) || '') + '" data-n="' + n + '">' + (label ? label(n) : n) + '</div>';
  }
  return '<div class="hc hc-big">' + h + '</div>';
}

function renderReview() {
  var el = document.getElementById('rv-body'), h = '', it = RV.item;
  if (it === 'cmp' || it === 'est') {
    var ex = RV.ex;
    h += '<div class="rv-focus rv-rules">' + (it === 'cmp'
      ? '<ol><li>位數不一樣：<b>位數多的比較大</b>（1000 &gt; 999）</li><li>位數一樣：<b>從最高位開始比</b>，第一個不一樣的位，數字大的那個數比較大</li><li>每一位都一樣：兩個數相等</li></ol>'
      : '<ol><li>找出兩邊的數（例：876 在 800 和 900 中間）</li><li>找出<b>正中間的數</b>（850）</li><li>比中間大 → 接近大的；比中間小 → 接近小的</li></ol>') + '</div>';
    h += '<div class="rv-focus rv-ex"><div class="big-col">' +
      (it === 'cmp' ? '<div class="expr">' + ex.a + '<span class="slot cmp-box right">' + ex.choices[ex.answerIdx] + '</span>' + ex.b + '</div>'
                    : '<div class="q-text"><span class="big-num">' + ex.n + '</span> 比較接近 <b>' + ex.choices[ex.answerIdx] + '</b></div>') +
      '<div class="rv-ex-body">' + explainHtml(ex, true) + '</div></div></div>' +
      '<button class="rv-tab" data-more="1">🔄 換一題</button>';
  } else if (it === 'slot') {
    el.innerHTML = slotReviewHtml();
    slotReviewStart();
    return;
  } else if (it === 'bigread' || it === 'bigwrite') {
    var b = RV.sel;
    h += '<div class="rv-focus rv-big"><div class="big-col">' + bigChart(b) +
      '<div class="nr-sec">' + cnSections(numToCn(b)) + '<button class="btn-say" data-say-cn="' + b + '">🔊</button></div>' +
      '<div class="nr-tip">' + BIG_RULE + '</div></div></div>';
    h += '<div class="rv-big-list">' + RV.list.map(function(n) {
      return '<div class="rv-big-cell' + (n === b ? ' on' : '') + '" data-n="' + n + '"><span class="rv-cn-n">' + n + '</span>' +
        '<span class="rv-cn-w">' + numToCn(n) + '</span></div>';
    }).join('') + '<button class="rv-tab" data-more="1">🔄 換一批</button></div>';
  } else if (it === 'write') {
    var s = RV.sel;
    h += '<div class="rv-focus">' + (s ? '<span class="rv-cn">' + cnNum(s) + '</span>' + pvTable(s) +
         '<span class="rv-eq"><span class="c-ten">' + Math.floor(s / 10) + ' 個十</span> 和 <span class="c-one">' + (s % 10) + ' 個一</span></span>'
         : '<span class="rv-tip">點下面任何一個數</span>') + '</div>';
    h += '<div class="rv-cn-grid">';
    for (var n = 10; n <= 99; n++) {
      h += '<div class="rv-cn-cell' + (n === s ? ' on' : '') + '" data-n="' + n + '"><span class="rv-cn-w">' + cnNum(n) + '</span>' +
           '<span class="rv-cn-n"><span class="c-ten">' + Math.floor(n / 10) + '</span><span class="c-one">' + (n % 10) + '</span></span></div>';
    }
    h += '</div>';
  } else if (it === 'place') {
    var v = RV.n, t = Math.floor(v / 10), o = v % 10;
    h += '<div class="rv-place">' +
      '<div class="rv-btns">' + [['-10', '−10'], ['-1', '−1'], ['1', '+1'], ['10', '+10']].map(function(b) {
        return '<button class="rv-btn" data-d="' + b[0] + '">' + b[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="rv-focus"><span class="big-num">' + v + '</span>' + (v ? '<span class="rv-cn">' + cnNum(v) + '</span>' : '') +
      '<button class="btn-say" data-say="' + v + '">🔊</button></div>' +
      '<div class="rv-eq"><span class="c-ten">' + t + ' 個十</span> 和 <span class="c-one">' + o + ' 個一</span> 合起來是 ' + v + '</div>' +
      pvTable(v) + blocksHtml(t, o) + '</div>';
  } else if (it === 'seq') {
    var sq = RV_SEQS.find(function(x) { return x.id === RV.seq; }), list = [];
    for (var k = sq.start; k <= 100; k += sq.step) list.push(k);
    h += '<div class="rv-tabs">' + RV_SEQS.map(function(x) {
      return '<button class="rv-tab' + (x.id === RV.seq ? ' on' : '') + '" data-seq="' + x.id + '">' + x.name + '</button>';
    }).join('') + '</div>';
    h += '<div class="rv-row">' + rvChart(function(n) { return list.indexOf(n) >= 0 ? 'mark' : 'dim'; }) + '</div>';
  } else if (it === 'chart') {
    var c = RV.sel, nb = {};
    if (c) {
      if (hcCol(c) > 0) nb[c - 1] = '−1';
      if (hcCol(c) < 9) nb[c + 1] = '+1';
      if (c > 10) nb[c - 10] = '−10';
      if (c <= 90) nb[c + 10] = '+10';
    }
    /* 百數表佔滿畫面（保持正方形，大小在 rvFitChart 算），右邊不放說明欄，點到的數會唸出來 */
    h += '<div class="rv-full">' + rvChart(function(n) { return n === c ? 'target' : nb[n] ? 'ref' : ''; }).replace('hc hc-big', 'hc hc-big hc-full') + '</div>';
  } else {
    var odds = [], evens = [];
    for (var m = 1; m <= 20; m++) (m % 2 ? odds : evens).push(m);
    h += '<div class="rv-row">' + rvChart(function(n) { return n % 2 ? 'odd' : 'even'; }) +
         '<div class="rv-list">' +
         '<div class="rv-list-h"><span class="odd-t">單數</span>：個位是 1、3、5、7、9</div>' +
         odds.map(function(x) { return '<span class="rv-chip odd">' + x + '</span>'; }).join('') + '<span class="rv-more">…</span>' +
         '<div class="rv-list-h"><span class="even-t">雙數</span>：個位是 0、2、4、6、8</div>' +
         evens.map(function(x) { return '<span class="rv-chip even">' + x + '</span>'; }).join('') + '<span class="rv-more">…</span>' +
         '</div></div>';
  }
  el.innerHTML = h;
  rvFitChart();
}

/* 全畫面百數表：邊長取「可用寬度」和「從表格頂端到視窗底部的高度」較小的那個，格子字跟著縮放 */
function rvFitChart() {
  var g = document.querySelector('#rv-body .hc-full');
  if (!g) return;
  var r = g.parentElement.getBoundingClientRect();
  var size = Math.floor(Math.max(300, Math.min(r.width, window.innerHeight - r.top - 16)));
  g.style.width = g.style.height = size + 'px';
  g.style.fontSize = Math.round(size / 10 * 0.36) + 'px';
}
window.addEventListener('resize', rvFitChart);

/* 複習頁的點擊（滑鼠、觸控共用 Pointer Events） */
document.getElementById('rv-body').addEventListener('pointerdown', function(e) {
  var t = e.target, x;
  if ((x = t.closest('[data-seq]'))) { RV.seq = x.dataset.seq; renderReview(); return; }
  if ((x = t.closest('[data-d]'))) { RV.n = Math.max(0, Math.min(99, RV.n + parseInt(x.dataset.d, 10))); renderReview(); return; }
  if ((x = t.closest('[data-say]'))) { if (+x.dataset.say) sayCn(+x.dataset.say); return; }
  if ((x = t.closest('[data-say-cn]'))) { sayText(cnSay(+x.dataset.sayCn)); return; }
  if ((x = t.closest('[data-more]'))) { RV.item === 'cmp' || RV.item === 'est' ? rvExample() : rvBigList(); renderReview(); return; }
  if ((x = t.closest('[data-n]'))) {
    var big = RV.item === 'bigread' || RV.item === 'bigwrite';
    if (!big && RV.item !== 'write' && RV.item !== 'chart') return;
    RV.sel = +x.dataset.n; renderReview();
    big ? sayText(cnSay(RV.sel)) : sayCn(RV.sel);
  }
});

/* ══ 紀錄：students/{id}/progress/numsense（讀寫走 shared.js 的 quApp） ══ */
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

function backToHub() { flushPractice(); quApp.backToHub(); }
window.addEventListener('pagehide', flushPractice);   // 直接關掉分頁也盡量存

/* ══ 鍵盤與觸控 ══ */
['keypad', 'keypad-cn'].forEach(function(id) {
  document.getElementById(id).addEventListener('click', function(e) {
    var b = e.target.closest('.key');
    if (b && !b.disabled) pressKey(b.dataset.k);
  });
});
/* 點作答格（含百數表的藍色格子）切換要填哪一格；滑鼠、觸控共用 Pointer Events */
document.getElementById('q-area').addEventListener('pointerdown', function(e) {
  var s = e.target.closest('[data-slot]');
  if (s) selectSlot(parseInt(s.dataset.slot, 10));
});
document.addEventListener('keydown', function(e) {
  if (!round || !document.getElementById('page-game').classList.contains('active')) return;
  var q = curQ();
  if (q.done) {
    if ((e.key === 'Enter' || e.key === ' ') && !document.getElementById('btn-next').classList.contains('hidden')) { e.preventDefault(); nextQuestion(); }
    return;
  }
  if (q.choices) {
    var ci = q.item === 'cmp' ? CMP_SIGNS.indexOf(e.key) : -1;
    if (ci < 0 && /^[1-3]$/.test(e.key)) ci = +e.key - 1;
    if (ci < 0 && q.choices.length === 2) ci = e.key === 'ArrowLeft' ? 0 : e.key === 'ArrowRight' ? 1 : -1;
    if (ci >= 0 && ci < q.choices.length) { e.preventDefault(); choose(ci); }
    return;
  }
  if (/^[0-9]$/.test(e.key)) { e.preventDefault(); pressKey(e.key); }
  else if (e.key === 'Backspace') { e.preventDefault(); pressKey('del'); }
  else if (e.key === 'Enter') { e.preventDefault(); pressKey('ok'); }
  else if (e.key === 'ArrowLeft' && inp.active > 0) { e.preventDefault(); selectSlot(inp.active - 1); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); selectSlot(inp.active + 1); }
});

window.addEventListener('load', function() {
  renderPickers();
  showPage('home');
  quApp.start({ id: 'numsense', progress: 'numsense', onReady: loadProgress });
});
