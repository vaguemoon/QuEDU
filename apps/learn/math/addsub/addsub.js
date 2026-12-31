/* addsub.js — 加減趣：低年級加減法計算（數字鍵盤作答）
 *
 * 範圍（LEVELS）：湊十 → 10 以內 → 20 以內不進退位／進退位 → 二位數不進退位／進退位 → 三位數
 * 題型（FORMATS）：橫式、填空（求加數／被加數…）、直式（逐位填答，上方小格可寫進位借位）、連加連減、
 *                  小超市（加法打總價、減法點錢幣找零，錢幣圖借用換算趣 assets）
 * 練習：答錯第一次給方法提示（不講答案）、再錯才公布解法；測驗：每題一次機會，錯的下一輪再考，
 *       第一輪答對 9 題以上該範圍標「測驗通過」。進度存 students/{id}/progress/addsub。
 * 提示依數字大小自動切換：20 以內用十格框圓點（進退位加上湊十法／拆十法），二位數以上用直式逐位說明。
 * 依賴：shared.js（db、initFirebase、sfxCorrect、sfxWrong、sfxCelebrate、showToast）
 */
'use strict';

var ROUND_SIZE = 10;
var MASTER_MIN = 9;   // 測驗第一輪答對幾題以上算通過

var OPS = [
  { id: 'add', icon: '➕', name: '加法',     ex: '8 + 7' },
  { id: 'sub', icon: '➖', name: '減法',     ex: '15 − 9' },
  { id: 'mix', icon: '🔀', name: '加減混合', ex: '加法、減法都有' }
];
var LEVELS = [
  { id: 'ten',  icon: '🔟', name: '湊十',            ex: '7 + □ = 10', fmts: ['fill'] },
  { id: 'w10',  icon: '🍎', name: '10 以內',         ex: '6 + 3、9 − 4', fmts: ['h', 'fill', 'chain', 'shop'] },
  { id: 'w20n', icon: '🍊', name: '20 以內・不進退位', ex: '12 + 5、18 − 6', fmts: ['h', 'fill', 'v', 'chain', 'shop'] },
  { id: 'w20c', icon: '🍇', name: '20 以內・進退位',   ex: '8 + 7、15 − 9', fmts: ['h', 'fill', 'v', 'chain', 'shop'] },
  { id: 'd2n',  icon: '🧱', name: '二位數・不進退位',  ex: '34 + 25、68 − 23', fmts: ['h', 'fill', 'v', 'shop'] },
  { id: 'd2c',  icon: '🏗️', name: '二位數・進退位',    ex: '47 + 38、62 − 27', fmts: ['h', 'fill', 'v', 'shop'] },
  { id: 'd3',   icon: '🏰', name: '三位數',           ex: '356 + 278', fmts: ['h', 'fill', 'v', 'shop'] }
];
var FORMATS = [
  { id: 'h',     icon: '➡️', name: '橫式',     ex: '8 + 7 = □' },
  { id: 'fill',  icon: '🔲', name: '填空',     ex: '□ + 4 = 9' },
  { id: 'v',     icon: '⬇️', name: '直式',     ex: '一位一位算' },
  { id: 'chain', icon: '🔗', name: '連加連減', ex: '3 + 4 + 2' },
  { id: 'shop',  icon: '🛒', name: '小超市',   ex: '加法算總價、減法找零錢' }
];
var SIGN = { '+': '+', '-': '−' };
var COL_NAME = ['個位', '十位', '百位', '千位'];

var cfg = { op: 'add', level: 'w10', fmt: 'h' };
try { var _saved = JSON.parse(localStorage.getItem('addsub-cfg') || 'null'); if (_saved) cfg = Object.assign(cfg, _saved); } catch (e) {}
var levelStatus = {};   // { 'w20c_add': 'practiced' | 'mastered' }
var round = null;
var lastMode = 'practice';

/* ══ 數字工具 ══ */
function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function digitAt(n, p) { return Math.floor(n / Math.pow(10, p)) % 10; }
function nDigits(n) { return String(n).length; }
/* 這一步有沒有進位／退位（只要有任一位 x 的位數不夠／超過就算） */
function hasCross(x, op, y) {
  for (var p = 0; p < 3; p++) {
    var dx = digitAt(x, p), dy = digitAt(y, p);
    if (op === '+' ? dx + dy >= 10 : dx < dy) return true;
  }
  return false;
}
function calc(x, op, y) { return op === '+' ? x + y : x - y; }

/* ══ 出題 ══ */
function genPair(level, op) {
  var wantCross = Math.random() < 0.75;
  for (var t = 0; t < 1000; t++) {
    var a, b;
    if (level === 'ten') { a = ri(1, 9); return op === '+' ? [a, 10 - a] : [10, a]; }
    if (level === 'w10') {
      if (op === '+') { a = ri(1, 9); b = ri(1, 10 - a); } else { a = ri(2, 10); b = ri(1, a - 1); }
      return [a, b];
    }
    if (level === 'w20n') {
      if (op === '+') { a = ri(11, 18); b = ri(1, 9); if (a % 10 + b > 9) continue; return Math.random() < 0.35 ? [b, a] : [a, b]; }
      a = ri(11, 19); b = ri(1, a % 10); return [a, b];
    }
    if (level === 'w20c') {
      if (op === '+') { a = ri(2, 9); b = ri(2, 9); if (a + b < 11) continue; return [a, b]; }
      a = ri(11, 18); b = ri(2, 9); if (b <= a % 10) continue; return [a, b];
    }
    if (level === 'd2n') {
      if (op === '+') { a = ri(10, 88); b = ri(10, 88); if (a + b > 99 || hasCross(a, '+', b)) continue; return [a, b]; }
      a = ri(21, 99); b = ri(10, a - 10); if (hasCross(a, '-', b)) continue; return [a, b];
    }
    if (level === 'd2c') {
      if (op === '+') { a = ri(11, 89); b = ri(11, 89); if (a + b > 99 || !hasCross(a, '+', b)) continue; return [a, b]; }
      a = ri(21, 98); b = ri(11, a - 1); if (!hasCross(a, '-', b)) continue; return [a, b];
    }
    if (level === 'd3') {
      if (op === '+') { a = ri(100, 899); b = ri(100, 899); if (a + b > 999) continue; }
      else { a = ri(201, 999); b = ri(100, a - 1); }
      if (wantCross && !hasCross(a, op, b)) continue;
      return [a, b];
    }
  }
  return op === '+' ? [3, 4] : [7, 2];
}

/* 連加連減：三個數，每一步的結果都在範圍內；w20n 每一步都不進退位，w20c 至少一步進退位 */
function genChain(level, opPick) {
  var limit = level === 'w10' ? 10 : 20;
  for (var t = 0; t < 2000; t++) {
    var ops = opPick === 'add' ? ['+', '+'] : opPick === 'sub' ? ['-', '-'] : pick([['+', '-'], ['-', '+']]);
    var first = (level === 'w10' || ops[0] === '+') ? ri(1, level === 'w10' ? 9 : 12) : ri(level === 'w10' ? 3 : 11, limit);
    var terms = [first, ri(1, 9), ri(1, 9)];
    var v = terms[0], ok = true, crossCnt = 0;
    for (var i = 0; i < 2; i++) {
      if (hasCross(v, ops[i], terms[i + 1])) crossCnt++;
      v = calc(v, ops[i], terms[i + 1]);
      if (v < 1 || v > limit) { ok = false; break; }
    }
    if (!ok) continue;
    if (level === 'w20n' && crossCnt) continue;
    if (level === 'w20c' && !crossCnt) continue;
    return { terms: terms, ops: ops, result: v };
  }
  return { terms: [3, 4, 2], ops: ['+', '+'], result: 9 };
}

/* ══ 小超市：客人買兩樣東西來結帳，一題只練一種算法（和上面選的加法／減法一致） ══
 *   加法（q.kind 'add'）：客人問「一共要付多少錢？」，學生用數字鍵打總價（打在收銀機螢幕上），
 *        對了客人剛好付這麼多、離開；兩樣東西的價錢用這個範圍的加法出（進不進位照範圍）。
 *   減法（q.kind 'sub'）：收銀機直接顯示總價，客人付錢，學生點錢找零，按找好了才判定；
 *        找零的退位照範圍。找錯了客人會生氣說出該找多少，學生要多退少補到對為止，但這一位算錯。
 *   加減混合：每位客人隨機是加法或減法其中一種，不會一題裡兩種都做。 */
/* [圖示, 名稱, 3D 造型（shop3d.js buildItem）] */
var SHOP_ITEMS = {
  s: [['🍬', '糖果', 'candy'], ['✏️', '鉛筆', 'pencil'], ['🍎', '蘋果', 'apple'], ['🍊', '橘子', 'orange'], ['🥚', '雞蛋', 'egg'], ['🍭', '棒棒糖', 'lolly'], ['📏', '尺', 'ruler'], ['🧃', '果汁', 'juice']],
  m: [['🍞', '麵包', 'bread'], ['🥛', '牛奶', 'milk'], ['🍙', '飯糰', 'onigiri'], ['📒', '筆記本', 'notebook'], ['🖍️', '蠟筆', 'crayon'], ['🍪', '餅乾', 'cookie'], ['🍨', '冰淇淋', 'icecream'], ['🎂', '蛋糕', 'cake']],
  l: [['🧸', '玩偶', 'teddy'], ['🎒', '書包', 'bag'], ['👟', '球鞋', 'shoe'], ['⚽', '足球', 'ball'], ['☂️', '雨傘', 'umbrella'], ['📚', '故事書', 'book'], ['🧩', '拼圖', 'puzzle'], ['🎨', '水彩', 'paint']]
};
var SHOP_MAX = { w10: 10, w20n: 20, w20c: 20, d2n: 99, d2c: 99, d3: 1000 };   // 客人最多付多少
var SHOP_CUST = ['🧒', '👧', '👦', '👩', '👨', '👵', '👴'];
var MONEY = [1000, 500, 100, 50, 10, 5, 1];
var MONEY_SRC = '../convert/assets/';   // 換算趣的硬幣、鈔票圖

/* 找零可以拿的錢（依範圍，不會比可能的找零大太多） */
function shopDenoms(level) {
  return level === 'd3' ? [1, 5, 10, 50, 100, 500] : level === 'd2n' || level === 'd2c' ? [1, 5, 10, 50] : level === 'w10' ? [1, 5] : [1, 5, 10];
}
/* 用最少張數湊出 n 元（客人付的錢、公布找零答案都用這個） */
function moneySplit(n) {
  var out = [];
  MONEY.forEach(function(d) { while (n >= d) { out.push(d); n -= d; } });
  return out;
}

function genShop(level, opId) {
  var kind = opId === 'mix' ? pick(['add', 'sub']) : opId;
  var cross = level === 'w20c' || level === 'd2c' ? true : level === 'w20n' || level === 'd2n' ? false : null;
  var max = SHOP_MAX[level], pool = SHOP_ITEMS[level === 'd3' ? 'l' : level.charAt(0) === 'd' ? 'm' : 's'];
  for (var t = 0; t < 500; t++) {
    var p, total, paid;
    if (kind === 'add') {
      p = genPair(level, '+'); total = paid = p[0] + p[1];
      if (total > max) continue;
    } else {
      /* 找零跟練習題同一種算式（20 以內退位 15 − 8，不會變成 20 − 12）：
         客人付被減數，減數拆成兩樣東西的價錢 */
      var s = genPair(level, '-');
      paid = s[0]; total = s[1];
      if (total < 2 || paid > max) continue;
      if (cross !== null && hasCross(paid, '-', total) !== cross) continue;
      var p0 = ri(Math.max(1, Math.ceil(total * 0.2)), Math.floor(total * 0.8) || 1);
      if (p0 < 1 || p0 >= total) p0 = ri(1, total - 1);
      p = [p0, total - p0];
    }
    var i0 = ri(0, pool.length - 1), i1 = (i0 + ri(1, pool.length - 1)) % pool.length, names = [pool[i0], pool[i1]];
    return { fmt: 'shop', kind: kind, items: [{ icon: names[0][0], name: names[0][1], shape: names[0][2], price: p[0] }, { icon: names[1][0], name: names[1][1], shape: names[1][2], price: p[1] }],
             total: total, paid: paid, change: paid - total, answer: kind === 'add' ? total : paid - total, cust: pick(SHOP_CUST) };
  }
  return { fmt: 'shop', kind: 'add', items: [{ icon: '🍬', name: '糖果', shape: 'candy', price: 3 }, { icon: '🍎', name: '蘋果', shape: 'apple', price: 4 }],
           total: 7, paid: 7, change: 0, answer: 7, cust: '🧒' };
}
/* 客人說話（中文語音）；kind 'count' 是學生拿錢時數出來的總數，客人正在說話時不打斷客人 */
var _shopTalk = { kind: null };
function shopSpeak(text, kind) {
  try {
    if (!window.speechSynthesis) return;
    var busy = speechSynthesis.speaking || speechSynthesis.pending;
    if (kind === 'count' && busy && _shopTalk.kind === 'cust') return;
    _shopTalk.kind = kind || 'cust';
    /* iPad：沒在唸的時候也先 cancel()，緊接著的 speak() 常常會被吞掉沒有聲音，所以只在真的有句子在唸時才 cancel */
    if (busy) speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text), v = pickBestZhVoice(speechSynthesis.getVoices());
    u.lang = 'zh-TW'; u.rate = 0.9;
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) {}
}
/* 3D 客人的台詞一律同時出對話框和唸出來（學生要求所有台詞都有聲音） */
function custSay(text, mood) { Shop3D.say(text, mood); shopSpeak(text); }

/* 客人等太久會抱怨：學生 SHOP_IDLE_MS 沒有動作（點商品、點錢、按找好了）就說一句，越等越生氣。
   抱怨的次數每位客人重算；有動作只會重新計時，不會把客人的脾氣歸零 */
var SHOP_IDLE_MS = 20000;
var SHOP_COMPLAIN = [['還要等多久啊？'], ['快一點好不好？我在趕時間！', 'angry'], ['我等好久了耶！到底好了沒？', 'angry']];
var shopIdle = { t: null, n: 0 };
function shopIdleReset(q) {
  clearTimeout(shopIdle.t);
  if (!q) return;
  shopIdle.t = setTimeout(function tick() {
    if (!round || curQ() !== q || q.done || (q.phase !== 'scan' && q.phase !== 'input') ||
        !document.getElementById('page-game').classList.contains('active')) return;
    if (q.phase === 'scan' && q.scanned.indexOf('busy') >= 0) { shopIdle.t = setTimeout(tick, SHOP_IDLE_MS); return; }
    var c = SHOP_COMPLAIN[shopIdle.n++];
    custSay(c[0], c[1]);
    if (shopIdle.n < SHOP_COMPLAIN.length) shopIdle.t = setTimeout(tick, SHOP_IDLE_MS);
  }, SHOP_IDLE_MS);
}

function makeQuestion() {
  var fmt = cfg.fmt;
  if (fmt === 'shop') return genShop(cfg.level, cfg.op);
  var opId = cfg.op === 'mix' ? pick(['add', 'sub']) : cfg.op;
  var q;
  if (fmt === 'chain') {
    var c = genChain(cfg.level, cfg.op);
    q = { fmt: 'chain', terms: c.terms, ops: c.ops, result: c.result, unknown: 'r' };
  } else {
    var op = opId === 'add' ? '+' : '-';
    var p = genPair(cfg.level, op);
    q = { fmt: fmt, terms: p, ops: [op], result: calc(p[0], op, p[1]), unknown: 'r' };
    if (cfg.level === 'ten') q.unknown = op === '+' ? pick([0, 1]) : pick([1, 'r']);
    else if (fmt === 'fill') q.unknown = pick([0, 1]);
  }
  q.answer = q.unknown === 'r' ? q.result : q.terms[q.unknown];
  return q;
}

/* ══ 首頁選單 ══ */
function statusKey(level, op) { return level + '_' + op; }

function renderPickers() {
  var lv = LEVELS.find(function(l) { return l.id === cfg.level; }) || LEVELS[1];
  if (lv.fmts.indexOf(cfg.fmt) === -1) cfg.fmt = lv.fmts[0];

  function card(item, on, onclick, extraCls, disabled) {
    return '<button class="pick-card' + (on ? ' on' : '') + (extraCls || '') + '"' + (disabled ? ' disabled' : '') +
      ' onclick="' + onclick + '">' +
      '<span class="pick-icon">' + item.icon + '</span>' +
      '<span class="pick-name">' + item.name + '</span>' +
      '<span class="pick-ex">' + escHtml(item.ex) + '</span></button>';
  }
  document.getElementById('op-grid').innerHTML = OPS.map(function(o) {
    return card(o, o.id === cfg.op, "setCfg('op','" + o.id + "')");
  }).join('');
  document.getElementById('level-grid').innerHTML = LEVELS.map(function(l) {
    var st = levelStatus[statusKey(l.id, cfg.op)];
    return card(l, l.id === cfg.level, "setCfg('level','" + l.id + "')", st ? ' st-' + st : '');
  }).join('');
  document.getElementById('fmt-grid').innerHTML = FORMATS.map(function(f) {
    var ok = lv.fmts.indexOf(f.id) !== -1;
    return card(f, f.id === cfg.fmt, "setCfg('fmt','" + f.id + "')", '', !ok);
  }).join('');
}

function setCfg(k, v) {
  cfg[k] = v;
  try { localStorage.setItem('addsub-cfg', JSON.stringify(cfg)); } catch (e) {}
  renderPickers();
}

function showPage(name) {
  document.querySelectorAll('.page').forEach(function(el) { el.classList.remove('active'); });
  document.getElementById('page-' + name).classList.add('active');
  document.getElementById('topbar-back').classList.toggle('hidden', name === 'home');
  quScrollTop();   // shared/scroll-top.js：iPad 上連主頁外層一起捲回最上面
}

function goHome() { round = null; shopIdleReset(null); if (shop3d) Shop3D.reset(); renderPickers(); showPage('home'); }

/* ══ 一輪 ══ */
/* 小超市第一次開始時才載入 three.js；載不到或不支援 WebGL 就用 2D 版 */
var shop3d = false, _shopLoadTried = false;
function startRound(mode) {
  if (cfg.fmt === 'shop' && window.Shop3D && !window.THREE && !_shopLoadTried) {
    _shopLoadTried = true;
    showToast('小超市準備中…');
    Shop3D.load().then(function() { startRound(mode); }, function() { startRound(mode); });
    return;
  }
  shop3d = cfg.fmt === 'shop' && !!window.Shop3D && Shop3D.supported();
  lastMode = mode;
  var qs = [];
  for (var i = 0; i < ROUND_SIZE; i++) qs.push(makeQuestion());
  round = { mode: mode, qs: qs, idx: 0, correct: 0, failed: [], roundNo: 1, firstRoundCorrect: 0,
            totalAnswered: 0, totalCorrect: 0 };
  var lv = LEVELS.find(function(l) { return l.id === cfg.level; });
  var op = OPS.find(function(o) { return o.id === cfg.op; });
  var fm = FORMATS.find(function(f) { return f.id === cfg.fmt; });
  document.getElementById('hud-mode').textContent =
    (mode === 'exam' ? '📝 測驗' : '🎯 練習') + '・' + op.name + '・' + lv.name + '・' + fm.name;
  showPage('game');
  renderQuestion();
}

function curQ() { return round.qs[round.idx]; }

function renderQuestion() {
  var q = curQ();
  q.tries = 0; q.done = false; q.mark = null; q.miss = false; q.busy = false;
  var hudR = document.getElementById('hud-round');
  hudR.classList.toggle('hidden', round.mode !== 'exam');
  hudR.textContent = 'Round ' + round.roundNo;
  document.getElementById('hud-progress').textContent = '第 ' + (round.idx + 1) + ' / ' + round.qs.length + ' 題';
  document.getElementById('hud-correct').textContent = round.correct;
  document.getElementById('q-hint').textContent =
    q.fmt === 'v' ? '用直式算，從個位開始填' : q.fmt === 'fill' || cfg.level === 'ten' ? '□ 裡應該填多少？' : '算算看，答案是多少？';
  /* 湊十練習：題目下面一直放十格框實物提示（對數量還沒有概念的學生要看得到、點得到）；測驗不放 */
  var aid = document.getElementById('q-aid'), showAid = cfg.level === 'ten' && round.mode === 'practice';
  aid.classList.toggle('hidden', !showAid);
  aid.innerHTML = showAid ? tenAidHtml(q) : '';
  resetInput(q);
  hideFeedback();
  setKeypad(true);
  /* 小超市找零只用點錢作答，不放數字鍵盤；算總價（加法）3D 版等客人問了才出現 */
  document.getElementById('keypad').classList.toggle('hidden', q.fmt === 'shop' && (q.kind === 'sub' || shop3d));
  if (q.fmt === 'shop' && shop3d) { shop3dArrive(q); return; }
  renderInput();
}

/* ══ 小超市 3D 流程 ══
 * 客人走進來（arrive）→ 學生點商品一樣一樣掃描（scan）→ 客人付錢、錢櫃滑出來
 * → 點錢找零、按櫃台上的「找好了」（input）。動畫進行中 q.busy。 */
function shop3dArrive(q) {
  q.busy = true; q.phase = 'arrive'; q.scanned = [false, false]; q.paidShown = false;
  renderInput();   // 第一次會在這裡建好 3D 場景
  Shop3D.setDenoms(shopDenoms(cfg.level));
  Shop3D.enableTap({}); Shop3D.okEnabled(false);
  Shop3D.arrive(q).then(function() {
    if (curQ() !== q) return;
    q.phase = 'scan';
    custSay('你好，我要結帳！');
    shopIdle.n = 0; shopIdleReset(q);
    Shop3D.enableTap({ item: true });
    renderInput();
  });
}
function shopPay(q) {
  q.phase = 'pay';
  Shop3D.enableTap({});
  Shop3D.say(null);
  Shop3D.pay(q).then(function() {
    if (curQ() !== q) return;
    q.paidShown = true; shopScreen(q);
    var line = '給你 ' + q.paid + ' 元。';
    custSay(line);
    return Shop3D.openDrawer();
  }).then(function() {
    if (curQ() !== q) return;
    q.phase = 'input'; q.busy = false;
    shopIdleReset(q);
    Shop3D.enableTap({ slot: true, tray: true, ok: true }); Shop3D.okEnabled(true);
    renderInput();
  });
}
/* 收銀機螢幕：掃到的東西、（減法才有）總價、收多少、找零（找好才顯示） */
function shopScreen(q) {
  var lines = [];
  q.items.forEach(function(it, i) { if (q.scanned[i] === true) lines.push([it.name, it.price]); });
  if (q.scanned[0] === true && q.scanned[1] === true)
    lines.push(['總價', q.kind === 'sub' || q.done ? q.total : q.phase === 'total' ? (inp.slot || '?') : '', true]);
  if (q.paidShown) lines.push(['收', q.paid]);
  if (q.paidShown && q.kind === 'sub') lines.push(['找零', q.done ? q.change : '?', true]);
  Shop3D.screen(lines.filter(function(l) { return l[1] !== ''; }));
}
Shop3D.onTap = function(t) {
  if (!round || !shop3d) return;
  var q = curQ();
  if (!q.done) shopIdleReset(q);
  if (t.kind === 'item' && q.phase === 'scan' && !q.scanned[t.i]) {
    q.scanned[t.i] = 'busy';
    Shop3D.scan(t.i).then(function() {
      if (curQ() !== q) return;
      q.scanned[t.i] = true; shopScreen(q);
      if (q.scanned[0] === true && q.scanned[1] === true) { if (q.kind === 'add') shopAskTotal(q); else shopPay(q); }
    });
  } else if (t.kind === 'slot') shopGive(t.d);
  else if (t.kind === 'tray') shopRemove(t.d);
  else if (t.kind === 'ok' && (q.phase === 'input' || q.phase === 'total')) submit();
};
/* 加法：兩樣都掃好，客人問總價，學生用數字鍵打在收銀機上（綠色按鈕或鍵盤的確定送出） */
function shopAskTotal(q) {
  q.phase = 'total'; q.busy = false;
  custSay('一共要付多少錢？');
  shopIdleReset(q);
  Shop3D.enableTap({ ok: true }); Shop3D.okEnabled(true);
  document.getElementById('keypad').classList.remove('hidden');
  renderInput();
}
/* 加法答對：客人剛好付這麼多，拿了東西離開 */
function shopTotalDone(q) {
  q.done = true; q.mark = 'right';
  if (!q.miss) { round.correct++; round.totalCorrect++; }
  round.totalAnswered++;
  document.getElementById('hud-correct').textContent = round.correct;
  try { sfxCorrect(); } catch (e) {}
  setKeypad(false);
  if (!shop3d) {
    renderInput();
    showFeedback('ok', q.miss ? '⭕ 這樣才對了' : '⭕ 答對了！', '');
    setTimeout(function() { if (curQ() === q) nextQuestion(); }, 1200);
    return;
  }
  hideFeedback();
  shopIdleReset(null);
  Shop3D.enableTap({}); Shop3D.okEnabled(false);
  q.phase = 'pay'; q.busy = true;
  renderInput();
  custSay('好，給你 ' + q.total + ' 元。', q.miss ? 'normal' : 'happy');
  Shop3D.pay(q).then(function() {
    if (!round || curQ() !== q) return;
    q.paidShown = true; shopScreen(q);
    return Shop3D.leave();
  }).then(function() { if (round && curQ() === q) nextQuestion(); });
}

/* ── 作答狀態 ── */
var inp = null;
function resetInput(q) {
  if (q.fmt === 'shop' && q.kind === 'sub') {
    inp = { coins: [], hist: [] };
  } else if (q.fmt === 'v') {
    var W = Math.max(nDigits(q.terms[0]), nDigits(q.terms[1]), nDigits(q.result));
    inp = { W: W, ans: [], carry: [], strike: [], active: { t: 'ans', p: 0 }, lastAns: 0 };
    for (var i = 0; i < W; i++) { inp.ans.push(''); inp.carry.push(''); inp.strike.push(false); }
  } else {
    inp = { slot: '', max: nDigits(q.answer) + 1 };
  }
}

function inputValue() {
  if (!inp.ans) return inp.slot === '' ? null : parseInt(inp.slot, 10);
  var s = '', started = false;
  for (var p = inp.W - 1; p >= 0; p--) {
    if (inp.ans[p] === '') { if (started) return NaN; continue; }
    started = true; s += inp.ans[p];
  }
  return s === '' ? null : parseInt(s, 10);
}

function pressKey(k) {
  if (!round || curQ().done || curQ().busy) return;
  if (k === 'ok') { submit(); return; }
  if (inp.coins) return;   // 小超市拿錢那一步不用數字鍵
  var q = curQ();
  if (q.fmt === 'shop' && shop3d && q.phase !== 'total') return;   // 客人還沒問總價
  q.mark = null;
  if (!inp.ans) {
    if (k === 'del') inp.slot = inp.slot.slice(0, -1);
    else if (inp.slot === '0') inp.slot = k;
    else if (inp.slot.length < inp.max) inp.slot += k;
  } else if (inp.active.t === 'carry') {
    var cp = inp.active.p, two = borrowTwo(q, cp);
    /* 減法借位格可以寫兩位（個位上方借來的 10、十位借給個位後又借到的 12）：打 1 先停著等第二位 */
    if (k === 'del') inp.carry[cp] = inp.carry[cp].slice(0, -1);
    else inp.carry[cp] = two && inp.carry[cp] === '1' ? '1' + k : k;
    if (k !== 'del' && !(two && inp.carry[cp] === '1')) inp.active = { t: 'ans', p: inp.lastAns };
  } else {
    var p = inp.active.p;
    if (k === 'del') {
      if (inp.ans[p] !== '') inp.ans[p] = '';
      else if (p > 0) { inp.active.p = p - 1; inp.ans[p - 1] = ''; }
    } else {
      inp.ans[p] = k;
      if (p + 1 < inp.W) inp.active.p = p + 1;
    }
    inp.lastAns = inp.active.p;
  }
  renderInput();
}

/* 減法被減數的位：上面的借位格可以寫兩位，最高位借出去不會再借到，只要一位 */
function borrowTwo(q, p) { return q.ops[0] === '-' && p < nDigits(q.terms[0]) - 1; }

/* 減法：點被減數的數字把它劃掉（借走 1 之後在上面的小格寫新的數） */
function toggleStrike(p) {
  if (!round || curQ().done || !inp.strike) return;
  inp.strike[p] = !inp.strike[p];
  if (inp.strike[p]) inp.active = { t: 'carry', p: p };
  renderInput();
}

function selectCell(t, p) {
  if (!round || curQ().done || !inp.ans) return;
  if (t === 'ans') inp.lastAns = p;
  inp.active = { t: t, p: p };
  renderInput();
}

/* ── 題目畫面 ── */
function exprTokens(q, slotHtml) {
  var parts = [];
  function val(i) { return q.unknown === i ? slotHtml : '<span class="num">' + q.terms[i] + '</span>'; }
  parts.push(val(0));
  for (var i = 0; i < q.ops.length; i++) parts.push('<span class="op">' + SIGN[q.ops[i]] + '</span>', val(i + 1));
  parts.push('<span class="op">=</span>', q.unknown === 'r' ? slotHtml : '<span class="num">' + q.result + '</span>');
  return parts.join('');
}

function renderInput() {
  var q = curQ(), area = document.getElementById('q-area');
  if (q.fmt === 'shop') { renderShop(q, area); return; }
  if (q.fmt !== 'v') {
    var cls = 'slot' + (q.done ? '' : ' active') + (q.mark ? ' ' + q.mark : '');
    area.innerHTML = '<div class="expr">' + exprTokens(q, '<span class="' + cls + '">' + escHtml(inp.slot) + '</span>') + '</div>';
    return;
  }
  var W = inp.W, a = q.terms[0], b = q.terms[1], h = '';
  function digitCell(n, p) { return '<div class="vt-cell">' + (p < nDigits(n) ? digitAt(n, p) : '') + '</div>'; }
  /* 加法：進位小格（個位上方不需要）；減法：被減數每一位上方都有借位格（個位上方寫借來的 10），被減數的數字點一下可以劃掉 */
  var sub = q.ops[0] === '-';
  h += '<div></div>';
  for (var p = W - 1; p >= 0; p--) {
    if (sub ? p >= nDigits(a) : p === 0) { h += '<div></div>'; continue; }
    var act = !q.done && inp.active.t === 'carry' && inp.active.p === p;
    h += '<div class="vt-carry' + (borrowTwo(q, p) ? ' two' : '') + (inp.carry[p] ? ' filled' : '') + (act ? ' active' : '') + '" onclick="selectCell(\'carry\',' + p + ')">' + inp.carry[p] + '</div>';
  }
  h += '<div class="vt-cell"></div>';
  for (p = W - 1; p >= 0; p--) {
    if (sub && p < nDigits(a)) h += '<div class="vt-cell vt-strikable' + (inp.strike[p] ? ' struck' : '') + '" onclick="toggleStrike(' + p + ')">' + digitAt(a, p) + '</div>';
    else h += digitCell(a, p);
  }
  h += '<div class="vt-cell vt-op">' + SIGN[q.ops[0]] + '</div>';
  for (p = W - 1; p >= 0; p--) h += digitCell(b, p);
  h += '<div class="vt-line" style="grid-column:1 / -1"></div>';
  h += '<div class="vt-cell"></div>';
  for (p = W - 1; p >= 0; p--) {
    var actA = !q.done && inp.active.t === 'ans' && inp.active.p === p;
    var mk = '';
    if (q.mark) {
      var want = p < nDigits(q.result) ? String(digitAt(q.result, p)) : '';
      mk = inp.ans[p] === want ? (want === '' ? '' : ' right') : ' wrong';
    }
    h += '<div class="vt-ans' + (actA ? ' active' : '') + mk + '" onclick="selectCell(\'ans\',' + p + ')">' + inp.ans[p] + '</div>';
  }
  area.innerHTML = '<div><div class="vt" style="grid-template-columns:repeat(' + (W + 1) + ',auto)">' + h + '</div>' +
    '<div class="vt-note">' + (sub ? '借位：點數字可以劃掉，上面的小格寫借位後的數（不計分）' : '上面的小格可以寫進位（不計分）') + '</div></div>';
}

/* 小超市畫面：左邊櫃台上的東西，右邊收銀機（總價、客人付、找零、拿錢） */
function moneyImg(d, attrs) {
  return '<img class="money ' + (d >= 100 ? 'money-bill' : 'money-coin') + '" src="' + MONEY_SRC + d + '.png" alt="' + d + ' 元" draggable="false"' + (attrs || '') + '>';
}
/* 3D 版：畫面上只有 3D 場景，作答全部在場景裡（點商品、點錢櫃的錢、點盤子的錢拿回、按櫃台上的綠色按鈕） */
function renderShop3D(q, area) {
  var stage = document.getElementById('shop3d-stage');
  if (!stage || !area.contains(stage)) {
    area.innerHTML = '<div class="s3"><div class="s3-stage" id="shop3d-stage"></div></div>';
    stage = document.getElementById('shop3d-stage');
  }
  Shop3D.mount(stage);
  if (q.phase === 'total') shopScreen(q);
  document.getElementById('q-hint').textContent =
    q.phase === 'arrive' ? '客人來結帳了…' :
    q.phase === 'scan' ? '點輸送帶上的商品，一樣一樣掃描' :
    q.phase === 'total' ? '兩樣東西一共多少元？用數字鍵打出來' :
    q.phase === 'pay' ? '客人付錢…' : '看收銀機，算算要找多少錢，點錢櫃裡的錢找給客人，找好了按綠色按鈕';
}

/* 2D 版（不支援 3D 時）：同樣只點錢作答 */
function renderShop(q, area) {
  if (shop3d) { renderShop3D(q, area); return; }
  var add = q.kind === 'add';
  document.getElementById('q-hint').textContent = add ? '兩樣東西一共多少元？用數字鍵打出來' : '看收銀機，算算要找多少錢，點下面的錢找給客人';
  function val(n) { return '<span class="shop-val">' + n + '</span>'; }
  var h = '<div class="shop"><div class="shop-counter">' +
    '<div class="shop-cust"><span class="shop-cust-face">' + q.cust + '</span><span class="shop-bubble">' + (add ? '一共要付多少錢？' : '我要買這些') + '</span></div>' +
    '<div class="shop-items">' + q.items.map(function(it) {
      return '<div class="shop-item"><span class="shop-emoji">' + it.icon + '</span><span class="shop-name">' + it.name + '</span>' +
             '<span class="shop-tag">' + it.price + ' 元</span></div>';
    }).join('') + '</div></div>';
  h += '<div class="shop-reg">';
  if (add) {
    var cls = 'slot' + (q.done ? '' : ' active') + (q.mark ? ' ' + q.mark : '');
    area.innerHTML = h + '<div class="shop-row"><span class="shop-lbl">總價</span><span class="' + cls + '">' + escHtml(inp.slot) +
      '</span><span class="shop-unit">元</span></div></div></div>';
    return;
  }
  h += '<div class="shop-row"><span class="shop-lbl">總價</span>' + val(q.total) + '<span class="shop-unit">元</span></div>';
  h += '<div class="shop-row"><span class="shop-lbl">客人付</span>' + val(q.paid) + '<span class="shop-unit">元</span></div>' +
       '<div class="shop-paid">' + moneySplit(q.paid).map(function(d) { return moneyImg(d); }).join('') + '</div>';
  if (q.done) h += '<div class="shop-row"><span class="shop-lbl">找零</span>' + val(q.change) + '<span class="shop-unit">元</span></div>';
  var live = !q.done && !q.busy;
  h += '<div class="shop-give">' +
    '<div class="shop-give-lbl">找給客人的錢' +
      (inp.coins.length ? '：已拿 <b>' + inp.coins.reduce(function(a, b) { return a + b; }, 0) + '</b> 元' : '') +
      (live && inp.coins.length ?'<span class="shop-give-tip">（點錢可以拿回來）</span>' : '') + '</div>' +
    '<div class="shop-tray' + (q.mark ? ' ' + q.mark : '') + '">' +
      (inp.coins.length ? inp.coins.map(function(d, i) { return moneyImg(d, live ? ' onclick="shopTake(' + i + ')"' : ''); }).join('')
                        : '<span class="shop-tray-empty">還沒有拿錢</span>') + '</div>' +
    (live ? '<div class="shop-bank">' + shopDenoms(cfg.level).map(function(d) {
      return '<button class="shop-bank-btn" onclick="shopGive(' + d + ')">' + moneyImg(d) + '<span>' + d + ' 元</span></button>';
    }).join('') + '</div><button class="shop-done" onclick="pressKey(\'ok\')">✓ 找好了</button>' : '') +
  '</div>';
  area.innerHTML = h + '</div></div>';
}

/* inp.coins 由大到小排（畫面好數）；inp.hist 記拿的順序，「拿回」拿回最後拿的那個 */
function shopGive(d) {
  if (!round) return;
  var q = curQ();
  if (q.done || q.busy || !inp.coins) return;
  if (inp.coins.length >= 30) { showToast('拿太多了，先拿回來一些'); return; }
  inp.coins.push(d); inp.coins.sort(function(a, b) { return b - a; }); inp.hist.push(d);
  if (shop3d) Shop3D.give(d);
  q.mark = null; renderInput(); shopGuide(q); shopCount();
}
/* 拿錢、拿回時數出目前拿了多少（學生常忘記自己拿了多少）：找零盤前面的牌子＋唸出來 */
function shopCount() {
  var sum = inp.coins.reduce(function(a, b) { return a + b; }, 0);
  if (shop3d) Shop3D.trayTotal(sum);
  if (sum) shopSpeak(String(sum), 'count');   // 只唸數字，不唸「元」（使用者要求）
}
function shopRemove(d) {
  if (!round) return;
  var q = curQ();
  if (q.done || q.busy || !inp.coins) return;
  var k = inp.coins.indexOf(d);
  if (k === -1) return;
  inp.coins.splice(k, 1);
  inp.hist.splice(inp.hist.lastIndexOf(d), 1);
  if (shop3d) Shop3D.take(d);
  q.mark = null; renderInput(); shopGuide(q); shopCount();
}
function shopTake(i) { shopRemove(inp.coins[i]); }

/* ══ 作答判定 ══ */
function submit() {
  var q = curQ();
  if (inp.coins) { submitCoins(q); return; }
  if (q.fmt === 'shop') { submitTotal(q); return; }
  var v = inputValue();
  if (v === null) { showToast('先輸入答案喔'); return; }
  if (isNaN(v)) { showToast('中間還有格子沒填'); return; }
  q.tries++;
  if (v === q.answer) { onRight(q); return; }
  try { sfxWrong(); } catch (e) {}
  q.mark = 'wrong'; q.miss = true;
  /* 練習：一定要自己答對才能下一題，不給下一題按鈕。
     第一次錯給方法提示（不講答案）；之後再錯就公布解法，但答案還是要學生自己填進去 */
  if (round.mode === 'practice') {
    renderInput();
    if (q.tries === 1) showFeedback('hint', '💡 再想一想', explainHtml(q, false));
    else showFeedback('bad', '看看解法，再把答案填進去', explainHtml(q, true));
    /* 紅色留一下讓學生看到哪裡錯，再清掉重寫 */
    setTimeout(function() {
      if (!round || curQ() !== q || q.done) return;
      q.mark = null; resetInput(q); renderInput();
    }, 900);
    return;
  }
  /* 測驗答錯：公布解法 */
  q.done = true;
  if (round.idx < round.qs.length && round.mode === 'exam') round.failed.push(q);
  revealAnswer(q);
  renderInput();
  setKeypad(false);
  showFeedback('bad', '答案是 ' + q.answer, explainHtml(q, true), true);
  round.totalAnswered++;
}

/* 答錯以後的箭頭提示：一步一步帶學生多退少補。
 *   給太多：指盤子裡不超過多出來金額的最大那種錢（沒有的話，指比多出來金額大的最小那種，先拿回來再補）；
 *   給太少：指錢櫃裡不超過還差金額的最大那種錢；剛好：指「找好了」。 */
function shopGuide(q) {
  if (!shop3d) return;
  if (!q.miss || q.done) { Shop3D.pointAt(null); return; }
  var sum = inp.coins.reduce(function(a, b) { return a + b; }, 0), diff = sum - q.change;
  if (!diff) { Shop3D.pointAt({ kind: 'ok' }); return; }
  if (diff > 0) {
    var le = inp.coins.filter(function(d) { return d <= diff; }), gt = inp.coins.filter(function(d) { return d > diff; });
    Shop3D.pointAt({ kind: 'tray', d: le.length ? Math.max.apply(null, le) : Math.min.apply(null, gt) });
    return;
  }
  var can = shopDenoms(cfg.level).filter(function(d) { return d <= -diff; });
  Shop3D.pointAt({ kind: 'slot', d: Math.max.apply(null, can) });
}

/* 小超市：按「找好了」。拿的錢加起來等於找零就對（怎麼湊都可以）。
 * 找錯了客人生氣、說出該找多少，學生要多退少補到對為止；這一位算錯（測驗下一輪再考）。 */
function submitCoins(q) {
  var sum = inp.coins.reduce(function(a, b) { return a + b; }, 0);
  if (!inp.coins.length) {
    if (shop3d) custSay('還沒有找錢給我喔！'); else showToast('點下面的錢，拿給客人');
    return;
  }
  q.tries++;
  if (sum === q.change) { shopDone(q); return; }
  try { sfxWrong(); } catch (e) {}
  if (!q.miss) { q.miss = true; if (round.mode === 'exam') round.failed.push(q); }
  var msg = '找錯了！應該找我 ' + q.change + ' 元，你' + (sum > q.change ? '多給了 ' + (sum - q.change) : '少給了 ' + (q.change - sum)) + ' 元。';
  if (shop3d) { custSay(msg, 'angry'); shopGuide(q); return; }
  q.mark = 'wrong';
  renderInput();
  showFeedback('bad', '😠 客人生氣了', msg + '<br>' + explainHtml(q, true));
}

/* 小超市加法：打好總價按確定。
 * 練習第一次錯：客人說兩樣東西的價錢、提示怎麼加（不講答案）；再錯或測驗：客人說出總價，學生自己打進去才結帳。
 * 有錯這一位就算錯（測驗下一輪再考）。 */
function submitTotal(q) {
  if (shop3d && q.phase !== 'total') return;
  var v = inputValue();
  if (v === null) { if (shop3d) custSay('一共要付多少錢？'); else showToast('先輸入總價喔'); return; }
  q.tries++;
  if (v === q.total) { shopTotalDone(q); return; }
  try { sfxWrong(); } catch (e) {}
  if (!q.miss) { q.miss = true; if (round.mode === 'exam') round.failed.push(q); }
  var a = q.items[0].price, b = q.items[1].price;
  var reveal = round.mode === 'exam' || q.tries > 1;
  var msg = '不對喔，' + a + ' 元加 ' + b + ' 元' + (reveal ? '是 ' + q.total + ' 元。' : '，再算一次。');
  if (shop3d) custSay(msg, 'angry');
  q.mark = 'wrong';
  renderInput();
  if (reveal) showFeedback('bad', '看看解法，再把總價打進去', explainHtml(q, true));
  else showFeedback('hint', '💡 再想一想', explainHtml(q, false));
  setTimeout(function() {
    if (!round || curQ() !== q || q.done) return;
    q.mark = null; resetInput(q); renderInput();
  }, 900);
}

function shopDone(q) {
  q.done = true; q.mark = 'right';
  if (!q.miss) { round.correct++; round.totalCorrect++; }
  round.totalAnswered++;
  document.getElementById('hud-correct').textContent = round.correct;
  try { sfxCorrect(); } catch (e) {}
  var line = q.miss ? '這樣才對。' : '謝謝！';
  if (shop3d) {
    /* 零錢交給客人、客人揮手離開，再換下一位 */
    Shop3D.enableTap({}); Shop3D.okEnabled(false); Shop3D.pointAt(null); shopScreen(q);
    shopIdleReset(null);
    custSay(line, q.miss ? 'normal' : 'happy');
    Shop3D.leave().then(function() { if (round && curQ() === q) nextQuestion(); });
    return;
  }
  renderInput();
  showFeedback('ok', q.miss ? '⭕ 這樣才對了' : '⭕ 結帳完成！', '');
  setTimeout(function() { if (curQ() === q) nextQuestion(); }, 1200);
}

function onRight(q) {
  q.done = true; q.mark = 'right';
  var first = !q.miss;
  if (first || round.mode === 'exam') round.correct++;
  round.totalAnswered++; round.totalCorrect++;
  document.getElementById('hud-correct').textContent = round.correct;
  try { sfxCorrect(); } catch (e) {}
  renderInput();
  setKeypad(false);
  showFeedback('ok', first ? '⭕ 答對了！' : '⭕ 這次對了！', '');
  setTimeout(function() { if (curQ() === q) nextQuestion(); }, 900);
}

/* 把正確答案填進格子（綠色） */
function revealAnswer(q) {
  if (!inp.ans) { inp.slot = String(q.answer); }
  else for (var p = 0; p < inp.W; p++) inp.ans[p] = p < nDigits(q.result) ? String(digitAt(q.result, p)) : '';
  q.mark = 'right';
}

function nextQuestion() {
  if (!round || !curQ().done) return;
  round.idx++;
  if (round.idx >= round.qs.length) { finishRound(); return; }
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
  /* 解法比較長時會超出畫面，捲到看得到（下一題按鈕也要看得到） */
  if (kind !== 'ok') setTimeout(function() { try { quScrollIntoView(fb, 'nearest', true); } catch (e) {} }, 50);   // 不用原生 scrollIntoView：iPad 上會連主頁一起捲（shared/scroll-top.js）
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

  var key = statusKey(cfg.level, cfg.op), prev = levelStatus[key];
  if (r.mode === 'exam') {
    var passed = r.firstRoundCorrect >= MASTER_MIN;
    if (passed) levelStatus[key] = 'mastered';
    else if (prev !== 'mastered') levelStatus[key] = 'practiced';
    icon.textContent = passed ? '🏆' : '💪';
    title.textContent = passed ? '測驗通過！' : '全部完成！';
    score.innerHTML = '第一輪 <b>' + r.firstRoundCorrect + '</b> / ' + ROUND_SIZE + ' 題答對';
    sub.textContent = passed ? '這個範圍標上 ✓ 測驗通過'
      : '第一輪答對 ' + MASTER_MIN + ' 題以上才算通過，多練習再來測驗吧' + (r.roundNo > 1 ? '（共 ' + r.roundNo + ' 輪）' : '');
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

/* 測驗下一輪：只考上一輪錯的（題目不換，讓學生把錯的弄懂） */
function nextExamRound() {
  var r = round;
  r.qs = r.failed.slice(); r.failed = []; r.idx = 0; r.correct = 0; r.roundNo++;
  showPage('game');
  renderQuestion();
}

/* ══ 提示／解法 ══ */
function numSpan(n) { return '<span class="fb-num">' + n + '</span>'; }
function eq(x, op, y, z, reveal) {
  return numSpan(x) + ' ' + SIGN[op] + ' ' + numSpan(y) + ' = ' + (reveal ? numSpan(z) : '？');
}

/* 填空題換成學生真正要算的那一條：□ + 4 = 9 → 9 − 4 */
function coreOf(q) {
  var a = q.terms[0], b = q.terms[1], c = q.result, op = q.ops[0];
  if (q.unknown === 'r') return { x: a, op: op, y: b, z: c };
  if (op === '+') return q.unknown === 0 ? { x: c, op: '-', y: b, z: a } : { x: c, op: '-', y: a, z: b };
  return q.unknown === 0 ? { x: c, op: '+', y: b, z: a } : { x: a, op: '-', y: c, z: b };
}

function explainHtml(q, reveal) {
  if (q.fmt === 'chain') return chainHint(q, reveal);
  if (q.fmt === 'shop') return shopHint(q, reveal);
  var core = coreOf(q), lines = [];
  if (cfg.level === 'ten' && q.ops[0] === '+') {
    var known = q.terms[q.unknown === 0 ? 1 : 0];
    /* 練習時題目下面已經有十格框，提示就叫學生去點那一個，不再畫一個 */
    var aidShown = round.mode === 'practice';
    lines.push(numSpan(known) + ' 和多少合起來是 ' + numSpan(10) + '？' +
               '把' + (aidShown ? '下面' : '') + '彎著的手指一根一根點起來，數一數伸出幾根。');
    if (reveal) lines.push(handsHtml(known, 'show', 10 - known));
    else if (!aidShown) lines.push(handsHtml(known, 'add'));
    return lines.join('<br>');
  }
  if (q.unknown !== 'r') lines.push('可以想成：' + eq(core.x, core.op, core.y, core.z, reveal));
  lines.push(coreHint(core, reveal));
  return lines.join('<br>');
}

function coreHint(core, reveal) {
  /* 十格框只適合「其中一個數是一位數」的 20 以內；兩個都是十幾（13 − 11、10 + 10）改用直式說明 */
  var small = core.op === '+' ? (core.z <= 20 && (core.x < 10 || core.y < 10)) : (core.x <= 20 && core.y < 10);
  return small ? smallHint(core, reveal) : columnHint(core, reveal);
}

/* 小超市：總價把兩樣東西加起來（附十格框／手指／直式說明）；找零用減的、拿錢先拿大的（2D 版答錯時） */
function shopHint(q, reveal) {
  var a = q.items[0].price, b = q.items[1].price;
  if (q.kind === 'add') return '把兩樣東西的價錢加起來：' + eq(a, '+', b, q.total, reveal) + '<br>' +
    coreHint({ x: a, op: '+', y: b, z: q.total }, reveal);
  var sub = '客人付的錢減掉總價，就是要找的錢：' + eq(q.paid, '-', q.total, q.change, reveal) + '<br>';
  if (!reveal) return sub + '算出來以後，先拿大的錢、再拿小的，一邊拿一邊數。';
  var cnt = {}, order = [];
  moneySplit(q.change).forEach(function(d) { if (!cnt[d]) { cnt[d] = 0; order.push(d); } cnt[d]++; });
  return sub + '找 ' + numSpan(q.change) + ' 元，可以拿 ' + order.map(function(d) {
    return numSpan(d) + ' 元 ' + cnt[d] + (d >= 100 ? ' 張' : ' 個');
  }).join('、') + '（別的拿法加起來一樣是 ' + q.change + ' 元也可以）';
}

/* 20 以內：十格框＋湊十法／拆十法 */
function smallHint(c, reveal) {
  var x = c.x, y = c.y, h = '';
  if (c.op === '+') {
    if (x < 10 && y < 10 && x + y > 10) {
      var big = Math.max(x, y), small = Math.min(x, y), need = 10 - big;
      h = '湊十法：把 ' + numSpan(small) + ' 拆成 ' + numSpan(need) + ' 和 ' + numSpan(small - need) + '，' +
          eq(big, '+', need, 10, true) + '，' + eq(10, '+', small - need, x + y, reveal);
    } else if (x >= 10 || y >= 10) {
      var ten = x >= 10 ? x : y, one = x >= 10 ? y : x;
      h = '十位的 1 不變，個位 ' + eq(ten % 10, '+', one, ten % 10 + one, reveal) + (reveal ? '，所以是 ' + numSpan(x + y) : '');
    } else if (x + y <= 10) {
      /* 10 以內用手指（10 根手指剛好放得下）；超過 10 手指不夠，才用十格框 */
      h = reveal ? eq(x, '+', y, x + y, true) : '先伸出 ' + numSpan(x) + ' 根手指，再伸出 ' + numSpan(y) + ' 根，一共伸出幾根？';
      return h + handsHtml(x, 'show', y);
    } else {
      h = reveal ? eq(x, '+', y, x + y, true) : numSpan(x) + ' 個再加 ' + numSpan(y) + ' 個，一共有幾個？';
    }
    return h + tenFrames(x, y, 0, false);
  }
  var cross = x > 10 && y > x % 10;
  if (cross) {
    h = '拆十法：把 ' + numSpan(x) + ' 拆成 ' + numSpan(10) + ' 和 ' + numSpan(x % 10) + '，' +
        eq(10, '-', y, 10 - y, true) + '，' + eq(10 - y, '+', x % 10, x - y, reveal);
  } else if (x > 10) {
    h = '十位的 1 不變，個位 ' + eq(x % 10, '-', y, x % 10 - y, reveal) + (reveal ? '，所以是 ' + numSpan(x - y) : '');
  } else if (x <= 10) {
    h = reveal ? eq(x, '-', y, x - y, true) : '先伸出 ' + numSpan(x) + ' 根手指，彎下 ' + numSpan(y) + ' 根，還剩幾根？';
    return h + handsHtml(x - y, 'show', 0, y);
  } else {
    h = reveal ? eq(x, '-', y, x - y, true) : numSpan(x) + ' 個拿走 ' + numSpan(y) + ' 個，還剩幾個？';
  }
  return h + tenFrames(x, 0, y, cross);
}

/* 湊十的實物提示：兩隻手、10 根手指，引導學生用手指算（使用者指定）。
 * 加法：已知的數先伸出來（藍色），彎著的手指點一下伸出來（橘色），數伸出來的橘色手指；
 * 減法：10 根都伸出來，點一下彎下去（拿走），數剩下的。
 * 手指由左到右數：左手小指 → 拇指，右手拇指 → 小指。 */
function tenAidHtml(q) {
  var add = q.ops[0] === '+';
  return handsHtml(add ? q.terms[q.unknown === 0 ? 1 : 0] : 10, add ? 'add' : 'sub');
}

var FINGER_UP = [   // 依畫的順序：小指、無名指、中指、食指、拇指（左手；右手左右翻過來）
  '<rect x="8" y="34" width="18" height="52" rx="9"/>',
  '<rect x="29" y="20" width="18" height="66" rx="9"/>',
  '<rect x="50" y="14" width="18" height="72" rx="9"/>',
  '<rect x="71" y="22" width="18" height="64" rx="9"/>',
  '<rect x="88" y="78" width="18" height="50" rx="9" transform="rotate(32 97 128)"/>'
];
var FINGER_DOWN = [
  '<rect x="8" y="62" width="18" height="24" rx="9"/>',
  '<rect x="29" y="60" width="18" height="26" rx="9"/>',
  '<rect x="50" y="60" width="18" height="26" rx="9"/>',
  '<rect x="71" y="60" width="18" height="26" rx="9"/>',
  '<rect x="52" y="100" width="44" height="18" rx="9"/>'
];

/* mode 'add'／'sub' 可以點；'show' 是提示用的靜態圖：given 根藍色、接著 more 根橘色（加上去的），
 * 再接著 cut 根彎下去並標成拿走的顏色（減法拿走的） */
function handsHtml(given, mode, more, cut) {
  more = more || 0; cut = cut || 0;
  var h = '<div class="hands" data-mode="' + mode + '">';
  for (var hand = 0; hand < 2; hand++) {
    h += '<svg class="hand' + (hand ? ' hand-r' : '') + '" viewBox="0 0 120 160">';
    /* 四指畫在手掌後面（彎下去只露出指節），拇指畫在手掌上面 */
    for (var d = 0; d < 5; d++) {
      var n = hand ? 10 - d : d + 1;   // 第幾根（由左到右）
      if (d === 4) h += '<rect class="palm" x="4" y="74" width="92" height="80" rx="26"/>';
      var st = n <= given ? 'up given' : n <= given + more ? 'up more' : n <= given + cut ? 'down cut' : 'down';
      h += '<g class="fg ' + st + '">' +
           '<g class="f-up">' + FINGER_UP[d] + '</g><g class="f-down">' + FINGER_DOWN[d] + '</g></g>';
    }
    h += '</svg>';
  }
  return h + '</div>';
}

/* 十格框：a 個藍點、b 個橘點；minus 個打叉（拆十法時從第一個整十框打叉） */
function tenFrames(a, b, minus, crossFromTen) {
  var total = a + b, frames = Math.max(1, Math.ceil(total / 10)), cells = [];
  for (var i = 0; i < frames * 10; i++) {
    var cls = '';
    if (i < a) cls = 'tf-a';
    else if (i < total) cls = 'tf-b';
    if (minus && i < a) {
      var crossed = crossFromTen ? (i >= 10 - minus && i < 10) : (i >= a - minus);
      if (crossed) cls = 'tf-x';
    }
    /* 每一格都畫格線，空格才數得出來 */
    cells.push(cls ? '<div class="tf-cell"><div class="tf-dot ' + cls + '"></div></div>'
                   : '<div class="tf-cell tf-empty"></div>');
  }
  var h = '<div class="tf-row">';
  for (var f = 0; f < frames; f++) h += '<div class="tf">' + cells.slice(f * 10, f * 10 + 10).join('') + '</div>';
  return h + '</div>';
}

/* 點數空格：點一下空格出現另一種顏色的圓，再點一下拿掉（滑鼠、觸控都用 Pointer Events） */
document.addEventListener('pointerdown', function(e) {
  /* 湊十的手指：加法點彎著的手指伸出來（題目給的不能動），減法點伸出來的手指彎下去 */
  var fg = e.target.closest && e.target.closest('.hands .fg');
  if (fg) {
    e.preventDefault();
    var mode = fg.closest('.hands').dataset.mode;
    if (mode === 'show') return;
    var add = mode === 'add';
    if (add && !fg.classList.contains('given')) { fg.classList.toggle('up'); fg.classList.toggle('down'); fg.classList.toggle('tap'); }
    if (!add) { fg.classList.toggle('up'); fg.classList.toggle('down'); }
    return;
  }
  var cell = e.target.closest && e.target.closest('.tf-empty');
  if (!cell) return;
  e.preventDefault();
  var dot = cell.querySelector('.tf-tap');
  if (dot) cell.removeChild(dot);
  else cell.insertAdjacentHTML('beforeend', '<div class="tf-dot tf-tap"></div>');
});

/* 二位數以上：直式逐位說明＋小直式（進位／借位用紅字標在上方） */
function columnHint(c, reveal) {
  var x = c.x, y = c.y, op = c.op, z = c.z;
  var W = Math.max(nDigits(x), nDigits(y), nDigits(z));
  var steps = [], marks = [], carry = 0;
  var xs = [];   // 減法：被減數各位「被借走之後」的值（借位會一路改寫）
  for (var k = 0; k < W; k++) xs.push(digitAt(x, k));
  for (var p = 0; p < W; p++) {
    var dx = digitAt(x, p), dy = digitAt(y, p), name = COL_NAME[p];
    if (p >= nDigits(x) && p >= nDigits(y) && !carry) break;
    if (op === '+') {
      var s = dx + dy + carry;
      var txt = name + '：' + numSpan(dx) + ' + ' + numSpan(dy) + (carry ? ' + ' + numSpan(1) + '（進位）' : '') + ' = ' + (reveal ? numSpan(s) : '？');
      if (s >= 10) { txt += '，滿十，寫 ' + (reveal ? numSpan(s % 10) : '？') + '，進 1 到' + COL_NAME[p + 1]; marks[p + 1] = '1'; }
      steps.push(txt);
      carry = s >= 10 ? 1 : 0;
    } else {
      var have = xs[p];
      var txt2 = name + '：' + (have !== dx ? (dx === 0 ? '0 借位後變成 ' : '被借走 1，剩 ') + numSpan(have) + '，' : '');
      if (have < dy) {
        /* 往左找第一個不是 0 的位數借；中間的 0 先變 10 再借出 1，剩 9 */
        var q = p + 1;
        while (q < W && xs[q] === 0) q++;
        xs[q] -= 1; marks[q] = String(xs[q]);
        for (var m = q - 1; m > p; m--) { xs[m] = 9; marks[m] = '9'; }
        txt2 += numSpan(have) + ' 不夠減 ' + numSpan(dy) + '，' +
          (q === p + 1 ? '向' + COL_NAME[q] + '借 1，'
                       : COL_NAME[p + 1] + '是 0 不能借，先向' + COL_NAME[q] + '借 1，' + COL_NAME[p + 1] + '變成 10 再借 1 給' + name + '（' + COL_NAME[p + 1] + '剩 9），') +
          eq(have + 10, '-', dy, have + 10 - dy, reveal);
      } else {
        txt2 += eq(have, '-', dy, have - dy, reveal);
      }
      steps.push(txt2);
    }
  }
  var g = '';
  for (p = W - 1; p >= 0; p--) g += '<div class="mv-carry">' + (marks[p] || '') + '</div>';
  g = '<div></div>' + g;
  g += '<div></div>'; for (p = W - 1; p >= 0; p--) g += '<div>' + (p < nDigits(x) ? digitAt(x, p) : '') + '</div>';
  g += '<div>' + SIGN[op] + '</div>'; for (p = W - 1; p >= 0; p--) g += '<div>' + (p < nDigits(y) ? digitAt(y, p) : '') + '</div>';
  g += '<div class="mv-line" style="grid-column:1 / -1;width:auto"></div>';
  g += '<div></div>'; for (p = W - 1; p >= 0; p--) g += '<div class="mv-ans">' + (reveal && p < nDigits(z) ? digitAt(z, p) : '') + '</div>';
  return '<div class="mini-vt" style="grid-template-columns:repeat(' + (W + 1) + ',auto)">' + g + '</div><br>' +
    '<span class="fb-steps">' + steps.join('<br>') + '</span>';
}

/* 連加連減：由左往右一步一步算 */
function chainHint(q, reveal) {
  var t = q.terms, o = q.ops, mid = calc(t[0], o[0], t[1]);
  if (!reveal) {
    return '由左往右算：先算 ' + eq(t[0], o[0], t[1], mid, false) + '，再把算出來的數 ' + SIGN[o[1]] + ' ' + numSpan(t[2]) +
      smallHint({ x: t[0], op: o[0], y: t[1], z: mid }, false);
  }
  return '由左往右算：<br>先算 ' + eq(t[0], o[0], t[1], mid, true) + '<br>再算 ' + eq(mid, o[1], t[2], q.result, true);
}

/* ══ 紀錄：students/{id}/progress/addsub（讀寫走 shared.js 的 quApp） ══ */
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

/* ══ 鍵盤與觸控 ══ */
document.getElementById('keypad').addEventListener('click', function(e) {
  var b = e.target.closest('.key');
  if (b && !b.disabled) pressKey(b.dataset.k);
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
  quApp.start({ id: 'addsub', progress: 'addsub', onReady: loadProgress });
});
