/* pen.js — 數字的寫法：手寫練習（描寫 0～9、手寫 0～99）
 *
 * 筆畫資料：DIGIT_MEDIANS 每一筆只記中心線（0–100 格，y 向下），自動加粗成外形，
 * 經 HanziWriter 的 charDataLoader 餵進去（做法同注音趣 strokes.js），範例動畫／描寫判定都用 HanziWriter。
 * 筆順照國小數學課本：4（先寫斜和橫，再寫直）、5（先寫直和彎，最後寫上面的橫）兩筆，其他一筆；
 * 0、6、8、9 從上面開始往左（逆時針）繞。
 *
 * 描寫 0～9：練習比照練字趣「看筆順 → 跟著寫（有淺色字）→ 自己寫（沒有淺色字）」，自己寫一筆都沒錯才換下一個數字；
 *            測驗聽讀音、沒有淺色字，寫錯一筆這題就下一輪重考（錯了會露出淺色字讓他寫完）。
 * 手寫 0～99：聽／看國字，在十位、個位兩格手寫（先寫十位），個位數只有一格。
 * 依賴：numsense.js（round、curQ、onRight、showFeedback、sayCn、cnNum、ri）、HanziWriter
 */
'use strict';

/* 經過的點畫成平滑曲線；同一個點寫兩次＝尖角（2 的左下、4 的轉角、7 的右上…） */
var DIGIT_MEDIANS = {
  '0': [[[50,12],[34,20],[27,38],[26,62],[33,80],[50,88],[67,80],[74,62],[73,38],[66,20],[53,12]]],
  '1': [[[50,12],[50,88]]],
  '2': [[[29,28],[37,15],[52,11],[66,16],[71,30],[66,46],[30,87],[30,87],[74,87]]],
  '3': [[[31,19],[47,11],[63,15],[68,29],[60,42],[45,48],[45,48],[62,53],[71,67],[66,82],[48,89],[30,82]]],
  '4': [[[58,12],[26,64],[26,64],[78,64]], [[60,30],[60,89]]],
  '5': [[[35,13],[32,46],[32,46],[48,40],[64,45],[71,60],[66,79],[50,88],[30,82]], [[36,13],[70,13]]],
  '6': [[[64,13],[45,23],[32,43],[28,64],[34,81],[50,88],[65,81],[70,66],[63,52],[48,49],[34,57],[29,66]]],
  '7': [[[28,13],[72,13],[72,13],[44,89]]],
  '8': [[[63,18],[50,11],[36,17],[34,31],[48,45],[67,57],[71,74],[60,87],[42,88],[30,75],[33,58],[51,45],[64,33],[63,19]]],
  '9': [[[68,28],[58,14],[42,12],[31,23],[30,38],[42,48],[59,45],[68,30],[68,30],[68,52],[63,89]]]
};

/* 在尖角處切段，每段用 Catmull-Rom 曲線穿過每個點 */
function _dgSmooth(pts) {
  var pieces = [[pts[0]]], out = [];
  for (var i = 1; i < pts.length; i++) {
    var a = pts[i - 1], b = pts[i];
    if (a[0] === b[0] && a[1] === b[1]) { pieces.push([b]); continue; }
    pieces[pieces.length - 1].push(b);
  }
  pieces.forEach(function(P, pi) {
    if (P.length < 2) return;
    for (var i = 0; i < P.length - 1; i++) {
      var p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (var k = (i === 0 && pi > 0) ? 1 : 0; k < 8; k++) {
        var t = k / 8, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(function(c) {
          return 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3);
        }));
      }
    }
    out.push(P[P.length - 1]);
  });
  return out;
}

/* 0–100 格 → HanziWriter 座標（1024 寬，y 向上，基線 900），以格子中心放大 11 倍 */
function _dgToHw(p) { return [Math.round(512 + (p[0] - 50) * 11), Math.round(388 - (p[1] - 50) * 11)]; }

function _dgResample(pts, step) {
  var out = [pts[0]];
  for (var i = 1; i < pts.length; i++) {
    var a = pts[i - 1], b = pts[i];
    var n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (var k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  return out;
}

/* 外形＝每段一個長方形＋每個轉折點一個圓，同一方向繞行，nonzero 填色下聯集成一筆 */
function _dgRing(pts) {
  var area = 0;
  for (var i = 0; i < pts.length; i++) {
    var a = pts[i], b = pts[(i + 1) % pts.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  if (area < 0) pts = pts.slice().reverse();
  return 'M ' + pts.map(function(p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' L ') + ' Z';
}
function _dgOutline(pts, hw) {
  var parts = [];
  for (var i = 1; i < pts.length; i++) {
    var a = pts[i - 1], b = pts[i];
    var len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    var nx = -(b[1] - a[1]) / len * hw, ny = (b[0] - a[0]) / len * hw;
    parts.push(_dgRing([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]));
  }
  pts.forEach(function(p) {
    var c = [];
    for (var k = 0; k < 20; k++) { var t = k / 20 * Math.PI * 2; c.push([p[0] + Math.cos(t) * hw, p[1] + Math.sin(t) * hw]); }
    parts.push(_dgRing(c));
  });
  return parts.join(' ');
}

var _dgCache = {};
function digitData(d) {
  if (_dgCache[d]) return _dgCache[d];
  var src = DIGIT_MEDIANS[d];
  if (!src) return null;
  var data = { strokes: [], medians: [] };
  src.forEach(function(stroke) {
    var pts = _dgSmooth(stroke).map(_dgToHw);
    data.strokes.push(_dgOutline(pts, 40));
    data.medians.push(_dgResample(pts, 60).map(function(p) { return [Math.round(p[0]), Math.round(p[1])]; }));
  });
  return (_dgCache[d] = data);
}
function digitLoader(d, onComplete, onError) {
  var data = digitData(d);
  if (data) onComplete(data); else if (onError) onError(new Error('no digit stroke data: ' + d));
}

/* ══ 出題 ══ */
var penNext = 0;   // 描寫練習：0 → 9 依序，寫完 9 再從 0 開始
var penBag = [];   // 描寫測驗：0～9 洗牌一個一個抽，一輪 10 題剛好每個數字一次
function genPen(q) {
  if (q.level === 'trace') {
    if (lastMode === 'exam') {
      if (!penBag.length) { penBag = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]; for (var i = 9; i > 0; i--) { var j = ri(0, i), t = penBag[i]; penBag[i] = penBag[j]; penBag[j] = t; } }
      q.n = penBag.pop();
    } else { q.n = penNext; penNext = (penNext + 1) % 10; }
  } else {
    q.n = Math.random() < 0.15 ? ri(0, 9) : ri(10, 99);
  }
  q.pen = q.level;
}
function penReset() { penNext = 0; penBag = []; }

/* ══ 畫面 ══ */
var pen = { writers: [], step: 'ref', token: 0, mistakes: 0, traced: false, dictTries: 0 };

function _cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
function _penOpts(sz, extra) {
  return Object.assign({
    width: sz, height: sz, padding: Math.round(sz * 0.06),
    charDataLoader: digitLoader,
    strokeColor: _cssVar('--pen-ink'), outlineColor: _cssVar('--pen-outline'), highlightColor: _cssVar('--pen-hl'),
    drawingColor: _cssVar('--pen-ink'), drawingWidth: Math.max(6, Math.round(sz * 0.035)),
    /* 1.0：寫小、寫歪、寫胖都收，但 7 寫成 3、5 寫成 7 不會過（1.3 會過） */
    showCharacter: false, showOutline: true, leniency: 1.0, showHintAfterMisses: 3
  }, extra || {});
}
function _penBoxSize(count) {
  var w = document.getElementById('q-area').clientWidth || 600;
  var sz = count > 1 ? Math.min((w - 60) / 2, window.innerHeight - 400, 260) : Math.min(window.innerHeight - 340, 340);
  return Math.round(Math.max(150, sz));
}

/* renderQuestion 碰到手寫題就交給這裡（不用數字鍵盤） */
function penStart(q) {
  pen.traced = false; pen.dictTries = 0; q.miss = false; q.wrongCount = 0;
  var practice = round.mode === 'practice', area = document.getElementById('q-area');
  var say = '<button class="btn-say" onclick="sayCn(curQ().n)" title="再聽一次">🔊</button>';
  if (q.pen === 'trace') {
    area.innerHTML =
      '<div class="pen-wrap">' +
        '<div class="pen-boxes" id="pen-boxes"></div>' +
        '<div class="pen-side">' +
          '<div class="cn-word">' + cnNum(q.n) + say + '</div>' +
          (practice ? '<div class="pen-steps">' +
            '<button class="pen-step" id="pen-tab-ref" onclick="penSetStep(\'ref\')">👀 看筆順</button>' +
            '<button class="pen-step" id="pen-tab-trace" onclick="penSetStep(\'trace\')">✍️ 跟著寫</button>' +
            '<button class="pen-step" id="pen-tab-dict" onclick="penSetStep(\'dict\')">📝 自己寫</button></div>' : '') +
          '<div class="pen-msg" id="pen-msg"></div>' +
          '<div class="pen-ctrl" id="pen-ctrl"></div>' +
        '</div>' +
      '</div>' +
      (practice ? '<div class="pen-chips">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function(d) {
        return '<button class="pen-chip' + (d === q.n ? ' on' : '') + '" onclick="penJump(' + d + ')">' + d + '</button>';
      }).join('') + '</div>' : '');
    penSetStep(practice ? 'ref' : 'dict');
  } else {
    var two = q.n >= 10;
    area.innerHTML =
      '<div class="cn-word">' + cnNum(q.n) + say + '</div>' +
      '<div class="pen-boxes pen-hand" id="pen-boxes"></div>' +
      '<div class="pen-msg" id="pen-msg"></div>' +
      '<div class="pen-ctrl" id="pen-ctrl"></div>';
    var sz = _penBoxSize(two ? 2 : 1), wrap = document.getElementById('pen-boxes');
    var digits = two ? [Math.floor(q.n / 10), q.n % 10] : [q.n];
    var token = ++pen.token;
    pen.writers = digits.map(function(d, i) {
      var one = i === digits.length - 1;
      wrap.insertAdjacentHTML('beforeend', '<div class="pen-col"><div class="pv-label ' + (one ? 'one' : 'ten') + '">' + (one ? '個位' : '十位') + '</div>' +
        '<div class="pen-box pen-quiz" id="pen-box-' + i + '" style="width:' + sz + 'px;height:' + sz + 'px"></div></div>');
      return HanziWriter.create('pen-box-' + i, String(d), _penOpts(sz, { showOutline: false, showHintAfterMisses: practice ? 3 : false }));
    });
    _penMsg(two ? '先寫十位，再寫個位' : '這個數只有個位', '');
    _penQuiz(0, token);
  }
  sayCn(q.n);
}

/* 練習時點下面的數字，直接換到那個數字 */
function penJump(d) {
  if (!round || round.mode !== 'practice') return;
  penNext = d;
  round.qs = [makeQuestion()]; round.idx = 0;
  renderQuestion();
}

/* 描寫的三個步驟：ref 看筆順｜trace 跟著寫｜dict 自己寫 */
function penSetStep(step) {
  if (step === 'dict' && round.mode === 'practice' && !pen.traced) return;
  var q = curQ(), token = ++pen.token;
  pen.step = step; pen.mistakes = 0;
  ['ref', 'trace', 'dict'].forEach(function(s) {
    var b = document.getElementById('pen-tab-' + s);
    if (b) { b.classList.toggle('on', s === step); if (s === 'dict') b.disabled = !pen.traced; }
  });
  if (step === 'dict') pen.dictTries++;
  var sz = _penBoxSize(1), wrap = document.getElementById('pen-boxes');
  wrap.innerHTML = '<div class="pen-box' + (step === 'ref' ? '' : ' pen-quiz') + '" id="pen-box-0" style="width:' + sz + 'px;height:' + sz + 'px"></div>';
  pen.writers = [HanziWriter.create('pen-box-0', String(q.n), _penOpts(sz, step === 'ref'
    ? { strokeColor: _cssVar('--pen-ref'), strokeAnimationSpeed: 0.7, delayBetweenStrokes: 450 }
    : { showOutline: step === 'trace' }))];
  if (step === 'ref') {
    _penMsg('看看 ' + q.n + ' 從哪裡開始寫、往哪裡走', '');
    _penCtrl('<button class="pen-btn pen-btn-light" onclick="penPlayRef()">▶ 再播一次</button>' +
             '<button class="pen-btn" onclick="penSetStep(\'trace\')">✍️ 換我跟著寫 →</button>');
    setTimeout(function() { if (token === pen.token) penPlayRef(); }, 300);
    return;
  }
  _penMsg(step === 'trace' ? '照著淺色的數字寫' : round.mode === 'exam' ? '聽一聽，把這個數字寫出來' : '不看淺色的數字，自己寫出來', '');
  _penCtrl(round.mode === 'practice' ? '<button class="pen-btn pen-btn-light" onclick="penSetStep(pen.step)">🔄 重寫</button>' : '');
  _penQuiz(0, token);
}

function penPlayRef() {
  if (pen.step !== 'ref' || !pen.writers[0]) return;
  pen.writers[0].hideCharacter();
  pen.writers[0].animateCharacter();
}

function _penQuiz(i, token) {
  var q = curQ(), practice = round.mode === 'practice';
  document.querySelectorAll('#pen-boxes .pen-quiz').forEach(function(el, k) {
    el.classList.toggle('pen-active', k === i && pen.writers.length > 1);
  });
  pen.writers[i].quiz({
    onMistake: function() {
      if (token !== pen.token) return;
      _penFlash(i, 'bad');
      try { sfxWrong(); } catch (e) {}
      if (q.pen === 'trace' && practice) {
        if (pen.step !== 'dict') return;
        pen.mistakes++;
        pen.writers[i].showOutline();   // 自己寫寫錯就露出淺色字，照著寫完
        if (pen.mistakes === 1) _penMsg('寫錯了，先照淺色的數字寫完，再自己寫一次', 'bad');
        return;
      }
      if (!practice) {
        if (!q.miss) { q.miss = true; _penMsg('這一筆不對，這題下一輪再考。先照淺色的數字把它寫完', 'bad'); }
        pen.writers[i].showOutline();
        return;
      }
      /* 手寫練習：第一次錯給方法，再錯露出淺色字 */
      /* 提示寫在格子下面（不用下方的提示框，才不會把格子擠出畫面） */
      q.wrongCount++;
      if (q.wrongCount === 1) _penMsg('💡 ' + penHint(q), 'hint', true);
      else { pen.writers[i].showOutline(); _penMsg('照著淺色的數字寫', 'bad'); }
    },
    onCorrectStroke: function() { if (token === pen.token) _penFlash(i, 'ok'); },
    onComplete: function() {
      if (token !== pen.token) return;
      if (i + 1 < pen.writers.length) { _penQuiz(i + 1, token); return; }
      document.querySelectorAll('#pen-boxes .pen-quiz').forEach(function(el) { el.classList.remove('pen-active'); });
      _penDone(q);
    }
  });
}

function _penDone(q) {
  if (q.pen === 'trace' && round.mode === 'practice') {
    if (pen.step === 'trace') {
      pen.traced = true;
      var tab = document.getElementById('pen-tab-dict');
      if (tab) tab.disabled = false;
      try { sfxCorrect(); } catch (e) {}
      _penMsg('🎉 寫得好！接著不看淺色的數字，自己寫一次', 'ok');
      _penCtrl('<button class="pen-btn pen-btn-light" onclick="penSetStep(\'trace\')">🔄 再跟著寫一次</button>' +
               '<button class="pen-btn" onclick="penSetStep(\'dict\')">📝 自己寫 →</button>');
      return;
    }
    if (pen.mistakes) {
      _penMsg('寫完了，有 ' + pen.mistakes + ' 筆寫錯，再自己寫一次看看', 'bad');
      _penCtrl('<button class="pen-btn pen-btn-light" onclick="penSetStep(\'ref\')">👀 再看一次筆順</button>' +
               '<button class="pen-btn" onclick="penSetStep(\'dict\')">🔄 再自己寫一次</button>');
      return;
    }
    q.tries = pen.dictTries;   // 第一次自己寫就對，才算一次答對
    _penMsg('', ''); _penCtrl('');
    onRight(q);
    return;
  }
  if (round.mode === 'exam' && q.miss) { penFail(q); return; }
  q.tries = q.wrongCount ? 2 : 1;
  _penMsg('', ''); _penCtrl('');
  onRight(q);
}

/* 測驗寫錯：這題下一輪重考 */
function penFail(q) {
  q.done = true;
  round.failed.push(q);
  round.totalAnswered++;
  _penMsg('', '');
  showFeedback('bad', '這題下一輪再寫一次', q.pen === 'trace' ? '要照筆順寫，一筆都不能錯喔' : penHint(q), true);
}

/* 只講方法、不講答案（同數字的寫法第一次答錯的提示） */
function penHint(q) {
  if (q.n < 10) return '「' + cnNum(q.n) + '」只有幾個一，寫在<span class="c-one">個位</span>。';
  var t = Math.floor(q.n / 10), o = q.n % 10;
  return '「<span class="c-ten">' + (t === 1 ? '十' : CN_D[t] + '十') + '</span>」是幾個十？寫在<span class="c-ten">十位</span>（左邊）。' +
    (o ? '「<span class="c-one">' + CN_D[o] + '</span>」是幾個一？寫在<span class="c-one">個位</span>（右邊）。'
       : '後面沒有幾個一了，<span class="c-one">個位</span>要寫幾？');
}

function _penMsg(text, cls, html) {
  var el = document.getElementById('pen-msg');
  if (!el) return;
  if (html) el.innerHTML = text; else el.textContent = text;
  el.className = 'pen-msg' + (cls ? ' pen-msg-' + cls : '');
}
function _penCtrl(html) { var el = document.getElementById('pen-ctrl'); if (el) el.innerHTML = html; }
function _penFlash(i, kind) {
  var el = document.getElementById('pen-box-' + i);
  if (!el) return;
  el.classList.remove('pen-flash-ok', 'pen-flash-bad');
  void el.offsetWidth;
  el.classList.add('pen-flash-' + kind);
}

/* 平板轉向：格子大小重算，這題重寫 */
var _penResizeTimer = null;
window.addEventListener('resize', function() {
  if (!round || !document.getElementById('page-game').classList.contains('active')) return;
  var q = curQ();
  if (!q || !q.pen || q.done) return;
  clearTimeout(_penResizeTimer);
  _penResizeTimer = setTimeout(function() { if (curQ() === q && !q.done) penStart(q); }, 250);
});
