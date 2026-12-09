/* combine-pic.js — 併式趣的圖解動畫：用實物（emoji）演出「先算」「再算」，最後把先算的算式套進再算變成一個算式
 *
 * 每個題目樣板的 S(...) 第 9 個參數是 pic(r)：回傳 [先算的圖, 再算的圖]，r 是先算出來的數。
 * 圖用 PIC 的幾種動作組成（Q 是一堆東西：n 個／n 元…、圖示、單位）：
 *   PIC.join(A, B)        合起來          A + B
 *   PIC.take(A, B, 字)    拿走（飛到旁邊）  A − B
 *   PIC.cmp(A, B, 誰, 誰)  比 A 少 B         A − B（兩排比較）
 *   PIC.mul(一份, n)      一份一份複製 n 份  一份 × n
 *   PIC.deal(A, n, 盒)    平分到 n 個盒子    A ÷ n
 *   PIC.meas(A, k, 圖, 單位) 每 k 個圈一份    A ÷ k
 * 先算出來的數（藍色）帶到再算：Q 加 carry（cr(Q)），mul/deal 的份數是先算出來的就傳 carryN。
 * 文字盡量少：每格下面只有算式和短短的意思（樣板的 m1/m2）。
 */
'use strict';

var PIC_MEAS = ['元', '公分', '公克', '毫升', '公斤'];   // 量（不是一個一個數的），不畫成一個一個
function pq(n, ic, u, o) { return Object.assign({ n: n, ic: ic, u: u }, o || {}); }
function cr(Q) { Q.carry = true; return Q; }
var PIC = {
  join: function(a, b, rIc) { return { t: 'join', a: a, b: b, r: pq(a.n + b.n, rIc || a.ic, a.u) }; },
  take: function(a, b, lab) { return { t: 'take', a: a, b: b, lab: lab, r: pq(a.n - b.n, a.ic, a.u) }; },
  cmp: function(a, b, who1, who2) { return { t: 'cmp', a: a, b: b, who: [who1, who2], r: pq(a.n - b.n, a.ic, a.u) }; },
  mul: function(unit, n, rIc, carryN) { return { t: 'mul', a: unit, n: n, carryN: carryN, r: pq(unit.n * n, rIc || unit.ic, unit.u) }; },
  deal: function(a, n, slotIc, carryN) { return { t: 'deal', a: a, n: n, slotIc: slotIc, carryN: carryN, r: pq(a.n / n, a.ic, a.u) }; },
  meas: function(a, k, rIc, rU) { return { t: 'meas', a: a, k: k, r: pq(a.n / k, rIc, rU) }; }
};

/* ══ 小工具 ══ */
var _pic = { tok: 0 };
function picStop() { _pic.tok++; }
function picAt(tok, ms, fn) { setTimeout(function() { if (tok === _pic.tok) fn(); }, ms); }
function pmk(tag, cls, html, parent) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}
/* 一堆東西：「個數」而且這一格最多不超過 60 個，畫成一個一個；其他畫一個圖示＋長條（長度照這一格裡最大的量，看得出多少）。
   同一格用同一種畫法，才比得出多少 */
function pcInner(Q, n) {
  var many = PIC_MEAS.indexOf(Q.u) < 0 && n > 0 && (Q.mx || n) <= 60;
  var h = many ? '<span class="pc-ics' + (n > 30 ? ' xs' : n > 10 ? ' sm' : '') + '">' + new Array(n + 1).join('<i>' + Q.ic + '</i>') + '</span>'
    : '<span class="pc-ic">' + Q.ic + '</span><span class="pc-bar" style="width:' + Math.max(6, Math.round(n / (Q.mx || n || 1) * 140)) + 'px"></span>';
  return h + '<span class="pc-n"><b>' + n + '</b> ' + Q.u + '</span>' + (Q.lab ? '<span class="pc-lab">' + Q.lab + '</span>' : '');
}
function pcard(Q, n, cls) { return pmk('div', 'pc' + (Q.carry ? ' pc-carry' : '') + (cls ? ' ' + cls : ''), pcInner(Q, n == null ? Q.n : n)); }
function pset(el, Q, n) { el.innerHTML = pcInner(Q, n); }
function pshow(el) { el.classList.add('in'); }
/* 數量從 from 慢慢變成 to */
function ptick(tok, el, Q, from, to, t0, dur) {
  var steps = Math.max(1, Math.min(Math.abs(from - to), 16));
  for (var i = 1; i <= steps; i++) (function(i) {
    picAt(tok, t0 + dur * i / steps, function() { pset(el, Q, Math.round(from + (to - from) * i / steps)); });
  })(i);
}
/* el 從 from 元素的位置飛到自己的位置（先排好版面，再從 from 那裡動過來） */
function pflyFrom(el, from, dur) {
  var a = from.getBoundingClientRect(), b = el.getBoundingClientRect();
  var dx = (a.left + a.width / 2) - (b.left + b.width / 2), dy = (a.top + a.height / 2) - (b.top + b.height / 2);
  if (el.animate) el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.6)', opacity: .3 }, { transform: 'none', opacity: 1 }],
    { duration: dur, easing: 'ease-in-out' });
}
function pflyTo(el, to, dur) {
  var a = el.getBoundingClientRect(), b = to.getBoundingClientRect();
  var dx = (b.left + b.width / 2) - (a.left + a.width / 2), dy = (b.top + b.height / 2) - (a.top + a.height / 2);
  if (el.animate) el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.6)', opacity: 0 }],
    { duration: dur, easing: 'ease-in-out', fill: 'forwards' });
}
function pres(el, Q, cls) { pset(el, Q, Q.n); el.className = 'pc in ' + cls; }

/* ══ 各種動作：在 stage 裡排好、從 t0 開始演，回傳演完的時間 ══ */
var PLAY = {
  join: function(st, s, tok, t0, rc) {
    var row = pmk('div', 'pr-row', '', st);
    var A = pcard(s.a); row.appendChild(A);
    var op = pmk('span', 'pr-op', '+', row);
    var B = pcard(s.b); row.appendChild(B);
    picAt(tok, t0, function() { pshow(A); });
    picAt(tok, t0 + 500, function() { pshow(op); pshow(B); });
    picAt(tok, t0 + 1500, function() { pflyTo(B, A, 700); op.style.visibility = 'hidden'; });
    picAt(tok, t0 + 2200, function() { B.remove(); op.remove(); pres(A, s.r, rc); });
    return t0 + 2600;
  },
  take: function(st, s, tok, t0, rc) {
    var row = pmk('div', 'pr-row', '', st);
    var A = pcard(s.a); row.appendChild(A);
    var out = pmk('div', 'pr-out', '', row);
    var B = pcard(s.b, null, 'pc-gone'); out.appendChild(B);
    if (s.lab) pmk('span', 'pr-lab', s.lab, out);
    picAt(tok, t0, function() { pshow(A); });
    picAt(tok, t0 + 800, function() { pshow(B); out.classList.add('in'); pflyFrom(B, A, 800); });
    ptick(tok, A, s.a, s.a.n, s.r.n, t0 + 800, 800);
    picAt(tok, t0 + 1800, function() { pres(A, s.r, rc); });
    return t0 + 2200;
  },
  cmp: function(st, s, tok, t0, rc) {
    var r1 = pmk('div', 'pr-row', '<span class="pr-who">' + s.who[0] + '</span>', st);
    var A = pcard(s.a); r1.appendChild(A);
    var r2 = pmk('div', 'pr-row', '<span class="pr-who">' + s.who[1] + '</span>', st);
    var C = pcard(Object.assign({}, s.a, { lab: '' }), s.a.n, 'pc-copy'); r2.appendChild(C);
    var out = pmk('div', 'pr-out', '', r2);
    var B = pcard(s.b, null, 'pc-gone'); out.appendChild(B);
    pmk('span', 'pr-lab', '少', out);
    picAt(tok, t0, function() { pshow(A); });
    picAt(tok, t0 + 600, function() { pshow(C); pflyFrom(C, A, 600); });
    picAt(tok, t0 + 1500, function() { pshow(B); out.classList.add('in'); pflyFrom(B, C, 700); });
    ptick(tok, C, s.a, s.a.n, s.r.n, t0 + 1500, 700);
    picAt(tok, t0 + 2300, function() { pres(C, s.r, rc); });
    return t0 + 2700;
  },
  mul: function(st, s, tok, t0, rc) {
    var cnt = pmk('div', 'pr-cnt' + (s.carryN ? ' pr-carry' : ''), '× 0', st);
    var wrap = pmk('div', 'pr-wrap', '', st);
    var list = [];
    for (var i = 1; i <= s.n; i++) {
      if (s.n > 10 && i === 9) { list.push(0); i = s.n; }
      list.push(i);
    }
    var iv = Math.min(380, 1800 / list.length);
    list.forEach(function(i, j) {
      var el = i ? pcard(s.a, null, 'pc-mini') : pmk('span', 'pr-dots', '⋯');
      wrap.appendChild(el);
      picAt(tok, t0 + j * iv, function() { el.classList.add('in'); if (i) cnt.innerHTML = '× <b>' + i + '</b>'; });
    });
    var T = t0 + list.length * iv + 400;
    var row = pmk('div', 'pr-row', '<span class="pr-op in">=</span>', st);
    var R = pcard(s.r); row.appendChild(R);
    picAt(tok, T, function() { wrap.classList.add('dim'); pres(R, s.r, rc); });
    return T + 500;
  },
  deal: function(st, s, tok, t0, rc) {
    var A = pcard(s.a); pmk('div', 'pr-row', '', st).appendChild(A);
    var row = pmk('div', 'pr-slots', s.carryN ? '<span class="pr-cnt pr-carry in">' + s.slotIc + ' × <b>' + s.n + '</b></span>' : '', st);
    var slots = [];
    for (var i = 0; i < s.n; i++) {
      var sl = pmk('div', 'pr-slot', '<span class="pr-slot-ic">' + (s.slotIc || '') + '</span>', row);
      var c = pcard(s.r, 0, 'pc-mini'); sl.appendChild(c);
      slots.push(c);
    }
    picAt(tok, t0, function() { pshow(A); });
    var start = t0 + 700, one = PIC_MEAS.indexOf(s.a.u) < 0 && s.r.n <= 10 && s.a.n <= 80, T;
    if (one) {   // 一個一個輪流發
      var iv = Math.min(110, 2600 / s.a.n);
      for (var k = 0; k < s.a.n; k++) (function(k) {
        picAt(tok, start + k * iv, function() {
          var c = slots[k % s.n]; pshow(c); pset(c, s.r, Math.floor(k / s.n) + 1); pset(A, s.a, s.a.n - k - 1);
        });
      })(k);
      T = start + s.a.n * iv + 300;
    } else {     // 數量大：一次發一份
      var iv2 = Math.min(320, 2000 / s.n);
      slots.forEach(function(c, k) {
        picAt(tok, start + k * iv2, function() { pshow(c); pset(c, s.r, s.r.n); pset(A, s.a, s.a.n - s.r.n * (k + 1)); pflyFrom(c, A, 400); });
      });
      T = start + s.n * iv2 + 400;
    }
    picAt(tok, T, function() { A.classList.add('pc-empty'); pres(slots[0], s.r, rc + ' pc-mini'); });
    return T + 500;
  },
  meas: function(st, s, tok, t0, rc) {
    var A = pcard(s.a); pmk('div', 'pr-row', '', st).appendChild(A);
    var wrap = pmk('div', 'pr-wrap', '', st);
    var cnt = s.r.n, list = [];
    for (var i = 1; i <= cnt; i++) {
      if (cnt > 10 && i === 9) { list.push(0); i = cnt; }
      list.push(i);
    }
    var piece = pq(s.k, s.a.ic, s.a.u, { mx: s.a.mx });
    var iv = Math.min(420, 2000 / list.length);
    picAt(tok, t0, function() { pshow(A); });
    list.forEach(function(i, j) {
      var el = i ? pcard(piece, null, 'pc-mini pc-grp') : pmk('span', 'pr-dots', '⋯');
      if (i) pmk('span', 'pc-no', String(i), el);
      wrap.appendChild(el);
      picAt(tok, t0 + 700 + j * iv, function() { el.classList.add('in'); if (i) { pset(A, s.a, s.a.n - s.k * i); pflyFrom(el, A, 350); } });
    });
    var T = t0 + 700 + list.length * iv + 400;
    var row = pmk('div', 'pr-row', '<span class="pr-op in">=</span>', st);
    var R = pcard(s.r); row.appendChild(R);
    picAt(tok, T, function() { A.classList.add('pc-empty'); pres(R, s.r, rc); });
    return T + 500;
  }
};

/* ══ 整個圖解：先算、再算兩格，最後合併 ══
   upto：'s1' 只演先算、's2' 演到再算、'all' 連合併一起演 */
function picHtml() { return '<div class="pic" id="pic"></div>'; }
function picStart(q, upto) {
  var box = document.getElementById('pic');
  if (!box) return;
  var st = q.sts[q.cur];
  if (!st.p) { box.innerHTML = solutionText(q); return; }
  picStop();
  var tok = _pic.tok, r = rOf(st), R = ROf(st), specs = st.p(r);
  box.innerHTML = '';
  var panels = pmk('div', 'pic-panels', '', box);
  var T = 0;
  [['s1', specs[0]], ['s2', specs[1]]].forEach(function(x, i) {
    if (i && upto === 's1') return;
    var pn = pmk('div', 'pic-panel', '<span class="cb-lab l-' + x[0] + '">' + LAB[x[0]] + '</span>', panels);
    var stage = pmk('div', 'pic-stage', '', pn);
    var f = pmk('div', 'pic-fx', i ? '<span class="fx">' + markedToks(q, { k: 's2', toks: toksOf(s2Forms(st)[0]) }) + ' = ' + R + '</span>'
      : '<span class="fx"><span class="t-first">' + fmtToks(toksOf(s1Forms(st)[0])) + '</span> = <span class="t-r">' + r + '</span></span>', pn);
    pmk('span', 'cb-meaning m-' + x[0], escHtml(i ? st.m2 : st.m1), f);
    var t0 = T, sp = x[1];
    var mx = Math.max(sp.a.n, sp.b ? sp.b.n : 0, sp.r.n);   // 長條的長度以這一格最大的量為準
    [sp.a, sp.b, sp.r].forEach(function(Q) { if (Q) Q.mx = mx; });
    picAt(tok, t0, function() { pn.classList.add('in'); });
    T = PLAY[x[1].t](stage, x[1], tok, t0 + 300, i ? 'pc-fin' : 'pc-res');
    picAt(tok, T, function() { f.classList.add('in'); });
    T += 900;
  });
  if (upto === 'all') {
    /* 合併：再算算式裡藍色的數縮掉，換成 (先算的算式) */
    var s2t = toksOf(s2Forms(st)[0]), at = st.side === 'L' ? 0 : 2;
    var m = pmk('div', 'pic-merge', '<span class="cb-lab l-all">合併</span>', box);
    var fx = pmk('span', 'fx', '', m);
    s2t.forEach(function(t, i) {
      if (i) fx.appendChild(document.createTextNode(SP));
      if (i === at) {
        pmk('span', 't-r t-link pm-r', escHtml(t), fx);
        pmk('span', 't-first pm-in', '(' + fmtToks(toksOf(s1Forms(st)[0])) + ')', fx);
      } else fx.appendChild(document.createTextNode(t));
    });
    var eq = pmk('span', 'pm-eq', SP + '= ' + R, fx);
    picAt(tok, T, function() { m.classList.add('in'); });
    var pr = m.querySelector('.pm-r'), pin = m.querySelector('.pm-in');
    picAt(tok, T + 900, function() {
      if (pr.animate) pr.animate([{ transform: 'none' }, { transform: 'scale(0)' }], { duration: 350, fill: 'forwards' });
    });
    picAt(tok, T + 1250, function() { pr.style.display = 'none'; pin.classList.add('in'); });
    picAt(tok, T + 2000, function() { eq.classList.add('in'); });
    T += 2400;
  }
  var again = pmk('button', 'pic-again', '▶ 再看一次', box);
  again.type = 'button';
  again.onclick = function() { picStart(q, upto); };
  picAt(tok, T, function() { again.classList.add('in'); });
}
