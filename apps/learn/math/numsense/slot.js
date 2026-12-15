/* slot.js — 數字拉霸機：轉輪往上、往下轉，看數的順序（2.02 → 2.03、2.09 → 2.10、3.00 → 2.99）
 *
 * 轉輪的範圍在首頁設定：最大的位（萬位～個位）到最小的位（個位～千分位），例如千位到百分位就是 6 個轉輪。
 * 程度 id 用 'h{最大位}d{小數位數}'：h3d2 ＝ 千位～百分位（進度 status 也用這個當 key）。
 * 每個轉輪上面標位值，轉輪上下的 ▲▼（或在轉輪上往上、往下滑）＝ 這一位多 1、少 1；
 * 跟里程表一樣會進位、退位：百分位 9 再往上轉，十分位跟著轉一格。
 * 題目兩種（首頁可選只出一種）：
 *   一格：「2.02 多 0.01 是多少？」只要轉一格（會進位、退位）
 *   大範圍：「520.00 少 105.31 是多少？」每一位各轉幾格，退位、進位拉霸機自己會處理
 * 轉好按右邊的 ✓ 對答案（大範圍題要轉很多下，不能停一下就自動判斷）；答對後拉霸機留在畫面上。
 *   練習：轉錯就回到原來的數，要轉的箭頭會閃、旁邊標要轉幾格；再錯，拉霸機自己示範一次再讓學生轉。一定要自己轉對才能下一題。
 *   測驗：錯了這題下一輪重考，拉霸機示範正確答案。
 * 複習頁：自由轉，轉到哪個數就唸出來。
 * 數值一律用「最小位的整數」存（2.02 → 202），不碰浮點數。
 * 依賴：numsense.js（cfg、round、curQ、onRight、showFeedback、sayText、numToCn、CN_D、ri、pick、levelStatus、statusKey）
 */
'use strict';

/* 位值：10 的幾次方 → [名稱, class] */
var SLOT_PLACE = { '4': ['萬位', 'wan'], '3': ['千位', 'tho'], '2': ['百位', 'hun'], '1': ['十位', 'ten'], '0': ['個位', 'one'],
                   '-1': ['十分位', 'tenth'], '-2': ['百分位', 'hundth'], '-3': ['千分位', 'thouth'] };
var SLOT_HI = [4, 3, 2, 1, 0];   // 最大的位可以選
var SLOT_DP = [0, 1, 2, 3];      // 最小的位：個位、十分位、百分位、千分位
var SLOT_QTYPES = [['unit', '只轉一格'], ['big', '大範圍'], ['both', '兩種都有']];

/* n：轉輪數，hi：最大位，dp：小數位數 */
function slotLv(level) {
  var m = /^h(\d)d(\d)$/.exec(level || '') || [0, 0, 2];
  var hi = +m[1], dp = +m[2];
  return { n: hi + dp + 1, hi: hi, dp: dp };
}
function slotRangeName(level) { var L = slotLv(level); return SLOT_PLACE[L.hi][0] + '～' + SLOT_PLACE[-L.dp][0]; }
function slotPow(L, i) { return L.hi - i; }                                 // 第 i 個轉輪（左邊是 0）是 10 的幾次方
function slotDigit(v, L, i) { return Math.floor(v / Math.pow(10, L.n - 1 - i)) % 10; }
function slotFmt(v, L) {
  var s = String(v);
  while (s.length < L.n) s = '0' + s;
  var ip = s.slice(0, L.n - L.dp).replace(/^0+(?=\d)/, '');
  return L.dp ? ip + '.' + s.slice(L.n - L.dp) : ip;
}
function slotDeltaStr(k, L) { var t = slotFmt(k, L); return L.dp ? t.replace(/0+$/, '').replace(/\.$/, '') : t; }
function slotUnit(L, i) { var p = slotPow(L, i); return p >= 0 ? String(Math.pow(10, p)) : '0.' + new Array(-p).join('0') + '1'; }
/* 2.02 → 二點零二、0.01 → 零點零一、228 → 兩百二十八 */
function slotCnStr(s) {
  var parts = s.split('.');
  return cnSay(parseInt(parts[0], 10)) + (parts[1] ? '點' + parts[1].split('').map(function(d) { return CN_D[+d]; }).join('') : '');
}

/* ══ 首頁：選最大、最小的位（取代一般的程度卡片） ══ */
function slotRangeHtml() {
  var L = slotLv(cfg.level), st = levelStatus[statusKey('slot', cfg.level)];
  function row(label, list, on, fn) {
    return '<div class="slot-rg-row"><span class="slot-rg-lab">' + label + '</span>' + list.map(function(x) {
      var p = fn === 'hi' ? x : -x;
      return '<button class="slot-rg-btn p-' + SLOT_PLACE[p][1] + (x === on ? ' on' : '') + '" onclick="setSlotRange(\'' + fn + '\',' + x + ')">' + SLOT_PLACE[p][0] + '</button>';
    }).join('') + '</div>';
  }
  /* 預覽：每一位一個小格子，標位值顏色 */
  var prev = '';
  for (var i = 0; i < L.n; i++) {
    if (L.dp && i === L.n - L.dp) prev += '<span class="slot-rg-dot"></span>';
    prev += '<span class="slot-rg-cell p-' + SLOT_PLACE[slotPow(L, i)][1] + '">' + SLOT_PLACE[slotPow(L, i)][0] + '</span>';
  }
  var qt = '<div class="slot-rg-row"><span class="slot-rg-lab">題目</span>' + SLOT_QTYPES.map(function(t) {
    return '<button class="slot-rg-btn p-qt' + (t[0] === (cfg.slotQ || 'both') ? ' on' : '') + '" onclick="setSlotQ(\'' + t[0] + '\')">' + t[1] + '</button>';
  }).join('') + '</div>';
  return '<div class="slot-rg">' + row('最大的位', SLOT_HI, L.hi, 'hi') + row('最小的位', SLOT_DP, L.dp, 'dp') + qt +
    '<div class="slot-rg-prev">' + prev + '<span class="slot-rg-n">' + L.n + ' 個轉輪' +
    (st ? '<span class="slot-rg-st st-' + st + '">' + (st === 'mastered' ? '✓ 測驗通過' : '練習過') + '</span>' : '') + '</span></div></div>';
}
function setSlotQ(t) { cfg.slotQ = t; saveCfg(); renderPickers(); }
function setSlotRange(which, x) {
  var L = slotLv(cfg.level);
  cfg.level = 'h' + (which === 'hi' ? x : L.hi) + 'd' + (which === 'dp' ? x : L.dp);
  saveCfg(); renderPickers();
}

/* ══ 出題 ══ */
function genSlot(q) {
  var L = slotLv(q.level), qt = cfg.slotQ || 'both';
  q.slot = true; q.L = L;
  if (L.n > 1 && (qt === 'big' || (qt === 'both' && Math.random() < 0.5))) { genSlotBig(q); return; }
  genSlotUnit(q);
}
/* 一格：一半以上會進位／退位（2.09 → 2.10、3.00 → 2.99），有時連進兩位（2.99 → 3.00） */
function genSlotUnit(q) {
  var L = q.L, max = Math.pow(10, L.n) - 1;
  for (var t = 0; t < 300; t++) {
    var i = ri(0, L.n - 1), dir = pick([1, -1]), carry = i > 0 && Math.random() < 0.6;
    var d = [];
    for (var k = 0; k < L.n; k++) d.push(ri(0, 9));
    if (L.hi > 0 && d[0] === 0) d[0] = ri(1, 9);                       // 最左邊不要老是 0
    if (carry) {
      d[i] = dir > 0 ? 9 : 0;
      if (i > 1 && Math.random() < 0.35) d[i - 1] = dir > 0 ? 9 : 0;   // 連進兩位
    } else if (d[i] === (dir > 0 ? 9 : 0)) continue;
    var v = parseInt(d.join(''), 10), tg = v + dir * Math.pow(10, L.n - 1 - i);
    if (tg < 0 || tg > max) continue;
    q.start = v; q.target = tg; q.dir = dir; q.delta = Math.pow(10, L.n - 1 - i);
    return;
  }
}
/* 大範圍：多／少一個至少兩位不是 0 的數（少 105.31），每一位各要轉幾格 */
function genSlotBig(q) {
  var L = q.L, max = Math.pow(10, L.n) - 1;
  for (var t = 0; t < 300; t++) {
    var v = ri(Math.floor(max / 10), max), dir = pick([1, -1]);
    var room = dir > 0 ? max - v : v;
    if (room < 11) continue;
    var k = ri(Math.max(11, Math.floor(room / 20)), room), nz = 0;
    for (var i = 0; i < L.n; i++) if (slotDigit(k, L, i)) nz++;
    if (nz < 2) continue;
    q.start = v; q.target = v + dir * k; q.dir = dir; q.delta = k;
    return;
  }
  genSlotUnit(q);
}

/* ══ 拉霸機本體（題目、複習共用） ══ */
var slotM = null;   // { L, v, max, locked, mode: 'q' | 'rv', onChange }

/* 轉輪寬度跟著轉輪數和可用寬度縮放（8 個轉輪也要放得下）；side：右邊要留 ✓ 的位置 */
function slotReelW(L, avail, side) { return Math.floor((avail - 70 - (side ? 120 : 0) - (L.dp ? 34 : 0) - (L.n - 1) * 12) / L.n); }
function slotSizeStyle(L, w) {
  w = Math.max(60, Math.min(96, w));
  return '--slot-w:' + w + 'px;--slot-cell:' + w + 'px;--slot-font:' + Math.round(w * 0.68) + 'px;--slot-lab:' + (w < 84 ? 0.92 : 1.15) + 'rem';
}
function slotMachineHtml(L, avail, withOk) {
  /* 轉輪太多、旁邊放 ✓ 會太擠（平板直放）：✓ 改放在拉霸機下面 */
  var below = withOk && slotReelW(L, avail, true) < 66;
  var h = '<div class="slot-mc' + (below ? ' ok-below' : '') + '" id="slot-mc" style="' + slotSizeStyle(L, slotReelW(L, avail, withOk && !below)) + '"><div class="slot-lights">' +
          new Array(Math.max(8, L.n * 3)).join('<i></i>') + '</div><div class="slot-body"><div class="slot-reels">';
  for (var i = 0; i < L.n; i++) {
    if (L.dp && i === L.n - L.dp) h += '<div class="slot-dot"></div>';
    var pl = SLOT_PLACE[slotPow(L, i)];
    h += '<div class="slot-col p-' + pl[1] + '" id="slot-col-' + i + '">' +
           '<div class="slot-lab">' + pl[0] + '</div>' +
           '<button class="slot-arr" data-sup="' + i + '">▲</button>' +
           '<div class="slot-win" data-swin="' + i + '"><div class="slot-strip" id="slot-strip-' + i + '"></div></div>' +
           '<button class="slot-arr" data-sdn="' + i + '">▼</button>' +
         '</div>';
  }
  return h + '</div></div>' + (withOk ? '<button class="slot-ok" data-sok="1" title="轉好了">✓</button>' : '') + '</div>';
}

function slotStripHtml(d, dim) {
  return '<span>' + (d + 9) % 10 + '</span><span class="cur' + (dim ? ' dim' : '') + '">' + d + '</span><span>' + (d + 1) % 10 + '</span>';
}
/* 整數部分前面多出來的 0 淡一點（0999 的 0） */
function slotDim(v, L, i) {
  if (slotPow(L, i) <= 0) return false;
  for (var k = 0; k <= i; k++) if (slotDigit(v, L, k)) return false;
  return true;
}
function slotDrawAll() {
  for (var i = 0; i < slotM.L.n; i++) {
    var s = document.getElementById('slot-strip-' + i);
    if (s) s.innerHTML = slotStripHtml(slotDigit(slotM.v, slotM.L, i), slotDim(slotM.v, slotM.L, i));
  }
}
/* 一個轉輪轉一格：dir > 0 新的數從下面轉上來 */
function slotRoll(i, dir, delay) {
  var s = document.getElementById('slot-strip-' + i), M = slotM;
  if (!s) return;
  setTimeout(function() {
    if (M !== slotM) return;
    s.innerHTML = slotStripHtml(slotDigit(M.v, M.L, i), slotDim(M.v, M.L, i));
    s.style.transition = 'none';
    s.style.transform = 'translateY(' + (dir > 0 ? 33.34 : -33.34) + '%)';
    void s.offsetWidth;
    s.style.transition = '';
    s.style.transform = '';
    var col = document.getElementById('slot-col-' + i);
    if (col && delay) { col.classList.remove('slot-carry'); void col.offsetWidth; col.classList.add('slot-carry'); }
  }, delay);
}
function slotSet(v) {
  var M = slotM, old = M.v;
  M.v = v;
  for (var i = 0; i < M.L.n; i++) if (slotDigit(old, M.L, i) !== slotDigit(v, M.L, i)) slotRoll(i, v > old ? 1 : -1, 0);
}

/* 轉第 i 個轉輪：多 1／少 1，會進位、退位 */
function slotPress(i, dir) {
  var M = slotM;
  if (!M || M.locked) return;
  var nv = M.v + dir * Math.pow(10, M.L.n - 1 - i);
  if (nv < 0 || nv > M.max) {
    _slotShake(document.getElementById('slot-col-' + i));
    try { sfxWrong(); } catch (e) {}
    return;
  }
  var old = M.v, carried = false;
  M.v = nv;
  for (var k = i; k >= 0; k--) {
    if (slotDigit(old, M.L, k) === slotDigit(nv, M.L, k)) continue;
    slotRoll(k, dir, (i - k) * 160);
    if (k < i) carried = true;
  }
  try { playTone(dir > 0 ? 700 : 520, 'triangle', 0.07, 0.12); if (carried) playTone(dir > 0 ? 980 : 400, 'triangle', 0.09, 0.12, 0.16); } catch (e) {}
  if (M.onChange) M.onChange();
}

function _slotShake(el) {
  if (!el) return;
  el.classList.remove('slot-shake'); void el.offsetWidth; el.classList.add('slot-shake');
}

/* 觸控、滑鼠共用：點 ▲▼、在轉輪上往上／往下滑 */
var _slotSwipe = null;
function slotBind(root) {
  root.addEventListener('pointerdown', function(e) {
    var t = e.target, x;
    if (!slotM) return;
    if ((x = t.closest('[data-sup]'))) { e.preventDefault(); slotPress(+x.dataset.sup, 1); return; }
    if ((x = t.closest('[data-sdn]'))) { e.preventDefault(); slotPress(+x.dataset.sdn, -1); return; }
    if ((x = t.closest('[data-swin]'))) { _slotSwipe = { i: +x.dataset.swin, y: e.clientY }; return; }
    if (t.closest('[data-sok]')) { e.preventDefault(); if (curQ() && curQ().slot) slotCheck(curQ()); }
  });
  root.addEventListener('pointerup', function(e) {
    if (!_slotSwipe) return;
    var dy = e.clientY - _slotSwipe.y, i = _slotSwipe.i;
    _slotSwipe = null;
    if (Math.abs(dy) > 24) slotPress(i, dy < 0 ? 1 : -1);   // 往上滑＝多 1
  });
}

/* ══ 題目 ══ */
function slotStart(q) {
  var L = q.L, area = document.getElementById('q-area'), up = q.dir > 0;
  document.getElementById('rv-body').innerHTML = '';   // 複習頁的拉霸機拿掉，id 才不會重複
  area.innerHTML =
    '<div class="slot-q">' +
      '<span class="slot-from">' + slotFmt(q.start, L) + '</span>' +
      '<span class="slot-op ' + (up ? 'up' : 'dn') + '">' + (up ? '▲ 多 ' : '▼ 少 ') + '<b>' + slotDeltaStr(q.delta, L) + '</b></span>' +
      '<span class="slot-eq">➜ <span id="slot-ans">?</span></span>' +
      '<button class="btn-say" onclick="slotSayQ()" title="再聽一次">🔊</button>' +
    '</div>' + slotMachineHtml(L, area.clientWidth || 900, true);
  slotM = { L: L, v: q.start, max: Math.pow(10, L.n) - 1, locked: false, mode: 'q', onChange: function() {
    var ok = document.querySelector('.slot-ok');
    if (ok) ok.classList.toggle('ready', slotM.v !== q.start);
  } };
  slotDrawAll();
  slotBind(document.getElementById('slot-mc'));
  slotSayQ();
}
function slotSayQ() {
  var q = curQ();
  if (!q || !q.slot) return;
  sayText(slotCnStr(slotFmt(q.start, q.L)) + (q.dir > 0 ? '多' : '少') + slotCnStr(slotDeltaStr(q.delta, q.L)) + '，是多少？');
}
/* 要轉的箭頭閃，旁邊標要轉幾格（只轉一格的不標） */
function _slotHint(q) {
  for (var i = 0; i < q.L.n; i++) {
    var c = slotDigit(q.delta, q.L, i), b = document.querySelector('[data-' + (q.dir > 0 ? 'sup' : 'sdn') + '="' + i + '"]');
    if (!b || !c) continue;
    b.classList.add('slot-hint');
    if (c > 1 || q.delta !== Math.pow(10, q.L.n - 1 - i)) b.setAttribute('data-cnt', '×' + c);
  }
}
/* 拉霸機自己轉給學生看：回到開始，從最高位到最低位，每一位按對的箭頭按幾下；back：示範完再轉回原來的數讓學生自己轉 */
function _slotDemo(q, back) {
  var M = slotM, steps = [];
  for (var i = 0; i < q.L.n; i++) for (var c = slotDigit(q.delta, q.L, i); c > 0; c--) steps.push(i);
  M.locked = true;
  slotSet(q.start);
  steps.forEach(function(i, k) {
    setTimeout(function() {
      if (M !== slotM) return;
      var b = document.querySelector('[data-' + (q.dir > 0 ? 'sup' : 'sdn') + '="' + i + '"]');
      if (b) { b.classList.remove('slot-tap'); void b.offsetWidth; b.classList.add('slot-tap'); }
      M.locked = false; slotPress(i, q.dir); M.locked = true;
    }, 700 + k * 380);
  });
  if (back) setTimeout(function() {
    if (M !== slotM || q.done) return;
    slotSet(q.start); M.locked = false; M.onChange();
  }, 700 + steps.length * 380 + 1600);
}

/* 按 ✓ 對答案 */
function slotCheck(q) {
  if (q.done || slotM.locked) return;
  q.tries++;
  var mc = document.getElementById('slot-mc');
  if (slotM.v === q.target) {
    slotM.locked = true;
    mc.classList.add('slot-won');
    document.getElementById('slot-ans').textContent = slotFmt(q.target, q.L);
    document.getElementById('slot-ans').className = 'slot-ans-ok';
    onRight(q);
    return;
  }
  try { sfxWrong(); } catch (e) {}
  _slotShake(mc);
  if (round.mode === 'practice') {
    /* 第一次錯：轉回原來的數，要轉的箭頭閃；再錯：示範一次，再讓學生自己轉 */
    _slotHint(q);
    if (q.tries === 1) {
      slotM.locked = true;
      setTimeout(function() { if (curQ() !== q) return; slotSet(q.start); slotM.locked = false; slotM.onChange(); }, 700);
    } else _slotDemo(q, true);
    return;
  }
  /* 測驗：這題下一輪重考，示範正確答案 */
  q.done = true;
  round.failed.push(q);
  round.totalAnswered++;
  _slotDemo(q, false);
  showFeedback('bad', '答案是 ' + slotFmt(q.target, q.L), '', true);
}

/* ══ 複習：自由轉，轉到哪裡唸到哪裡 ══ */
var _slotSayTimer = null;
function slotReviewHtml() {
  var L = slotLv(cfg.level);
  if (document.getElementById('slot-mc')) document.getElementById('q-area').innerHTML = '';   // 題目頁留下的拉霸機拿掉，id 才不會重複
  return '<div class="slot-rv">' + slotMachineHtml(L, document.getElementById('rv-body').clientWidth || 900) +
    '<div class="slot-read"><span class="slot-read-n" id="slot-read-n"></span><span class="slot-read-cn" id="slot-read-cn"></span>' +
    '<button class="btn-say" id="slot-read-say" title="唸一次">🔊</button></div></div>';
}
function slotReviewStart() {
  var L = slotLv(cfg.level), max = Math.pow(10, L.n) - 1;
  slotM = { L: L, v: ri(Math.floor(max / 10), max), max: max, locked: false, mode: 'rv' };
  slotM.onChange = function() {
    _slotReadOut();
    clearTimeout(_slotSayTimer);
    _slotSayTimer = setTimeout(function() { if (slotM && slotM.mode === 'rv') sayText(slotCnStr(slotFmt(slotM.v, slotM.L))); }, 450);
  };
  slotDrawAll();
  _slotReadOut();
  slotBind(document.getElementById('slot-mc'));
  document.getElementById('slot-read-say').onclick = function() { sayText(slotCnStr(slotFmt(slotM.v, slotM.L))); };
}
function _slotReadOut() {
  var s = slotFmt(slotM.v, slotM.L);
  document.getElementById('slot-read-n').textContent = s;
  document.getElementById('slot-read-cn').textContent = slotCnStr(s);
}
