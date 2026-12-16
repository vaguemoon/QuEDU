'use strict';

/* ════════════════════════════
   連連看（動態評量）
   左邊圖片、右邊詞語（順序打亂），一次 MT_BATCH 組。拖曳（或先點一邊再點另一邊）把圖片和詞語連起來，
   全部連好按「確定」：連對的那組消失，連錯的線收掉、那組留下來再連一次，直到這一批都連對，再換下一批。
   點一下詞語會唸出那個詞語；同一張圖連錯兩次以上，圖片角落出現 🔊，點了唸出它的詞語（提示一層一層加）。
   成績＝第一次就連對的組數（跟看圖猜詞的「首輪答對」一樣）。
   ════════════════════════════ */
var MT_BATCH = 5;
var mt = null;

function startMatch() {
  if (wordImages.length < 3) { showToast('需要至少 3 個詞語才能玩連連看'); return; }
  currentMode = 'match';
  mt = { pool: shuffle(wordImages.slice()), items: [], board: [], words: [], links: [], sel: null, drag: null,
         tries: {}, firstOk: 0, total: wordImages.length, done: 0, maxTries: 0, busy: false };
  _mtNextBatch();
  showPage('match');
  _mtDraw();
}

/* 換下一批：圖片照抽到的順序，詞語另外打亂 */
function _mtNextBatch() {
  mt.items = mt.pool.splice(0, MT_BATCH);
  mt.board = mt.items.map(function(_, i) { return i; });
  mt.words = shuffle(mt.board.slice());
  mt.links = []; mt.sel = null;
  _mtRender();
}

function _mtRender() {
  var inner = document.querySelector('#page-match .wi-page-inner');
  if (!inner) return;
  var pct = Math.round(mt.done / mt.total * 100);
  var imgs = mt.board.map(function(i) {
    var it = mt.items[i], hint = (mt.tries[it.word] || 0) >= 2
      ? '<button class="mt-say" data-speak="' + _escAttr(it.word) + '" onclick="wiSpeak(event,this)" title="聽聽看">🔊</button>' : '';
    return '<div class="mt-img" data-mi="' + i + '"><img src="' + _escAttr(it.imageUrl) + '" alt="" draggable="false">' + hint +
      '<span class="mt-dot"></span></div>';
  }).join('');
  var words = mt.words.filter(function(i) { return mt.board.indexOf(i) >= 0; }).map(function(i) {
    return '<div class="mt-word" data-mw="' + i + '"><span class="mt-dot"></span>' + _escHtml(mt.items[i].word) + '</div>';
  }).join('');
  inner.innerHTML =
    '<div class="mt-wrap">' +
      '<div class="wi-quiz-progress-bar"><div class="wi-quiz-progress-fill" style="width:' + pct + '%"></div></div>' +
      '<div class="wi-browse-counter">' + mt.done + ' / ' + mt.total + '</div>' +
      '<div class="mt-board" id="mt-board">' +
        '<svg class="mt-svg" id="mt-svg"></svg>' +
        '<div class="mt-col mt-left">' + imgs + '</div>' +
        '<div class="mt-col mt-right">' + words + '</div>' +
      '</div>' +
      '<button class="wi-btn-primary mt-ok" id="mt-ok" onclick="mtCheck()" disabled>確定</button>' +
    '</div>';
  _mtBind(document.getElementById('mt-board'));
  _mtDraw();
}

/* 圓點在 board 裡的座標 */
function _mtDot(side, i) {
  var board = document.getElementById('mt-board');
  var el = board && board.querySelector('[data-' + side + '="' + i + '"] .mt-dot');
  if (!el) return null;
  var b = board.getBoundingClientRect(), r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2 - b.left, y: r.top + r.height / 2 - b.top };
}
function _mtDraw(state) {
  var svg = document.getElementById('mt-svg'), board = document.getElementById('mt-board');
  if (!svg || !board) return;
  svg.setAttribute('width', board.offsetWidth); svg.setAttribute('height', board.offsetHeight);
  var s = '';
  mt.links.forEach(function(l) {
    var a = _mtDot('mi', l.i), b = _mtDot('mw', l.w);
    if (!a || !b) return;
    var cls = state ? (l.i === l.w ? 'mt-line ok' : 'mt-line bad') : 'mt-line';
    s += '<line class="' + cls + '" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '"/>';
  });
  if (mt.drag && mt.drag.moved) {
    var o = _mtDot(mt.drag.side, mt.drag.i);
    if (o) s += '<line class="mt-line mt-temp" x1="' + o.x + '" y1="' + o.y + '" x2="' + mt.drag.x + '" y2="' + mt.drag.y + '"/>';
  }
  svg.innerHTML = s;
  board.querySelectorAll('[data-mi]').forEach(function(el) {
    var i = +el.dataset.mi;
    el.classList.toggle('linked', mt.links.some(function(l) { return l.i === i; }));
    el.classList.toggle('sel', !!mt.sel && mt.sel.side === 'mi' && mt.sel.i === i);
  });
  board.querySelectorAll('[data-mw]').forEach(function(el) {
    var i = +el.dataset.mw;
    el.classList.toggle('linked', mt.links.some(function(l) { return l.w === i; }));
    el.classList.toggle('sel', !!mt.sel && mt.sel.side === 'mw' && mt.sel.i === i);
  });
  var ok = document.getElementById('mt-ok');
  if (ok) ok.disabled = mt.busy || mt.links.length < mt.board.length;
}

/* 連一條線：一張圖只連一個詞、一個詞只連一張圖，重連就換掉舊的 */
function _mtLink(a, b) {
  var i = a.side === 'mi' ? a.i : b.i, w = a.side === 'mw' ? a.i : b.i;
  mt.links = mt.links.filter(function(l) { return l.i !== i && l.w !== w; });
  mt.links.push({ i: i, w: w });
  mt.sel = null;
  if (typeof playTone === 'function') playTone(660, 'sine', 0.06, 0.08);
  _mtDraw();
}

/* 拖曳和點選共用 Pointer Events（滑鼠、手指都能用） */
function _mtBind(board) {
  function hit(x, y) {
    var el = document.elementFromPoint(x, y);
    el = el && el.closest('[data-mi],[data-mw]');
    if (!el || !board.contains(el)) return null;
    return el.dataset.mi != null ? { side: 'mi', i: +el.dataset.mi } : { side: 'mw', i: +el.dataset.mw };
  }
  board.addEventListener('pointerdown', function(e) {
    if (mt.busy || e.target.closest('.mt-say')) return;
    var h = hit(e.clientX, e.clientY);
    if (!h) return;
    e.preventDefault();
    var b = board.getBoundingClientRect();
    mt.drag = { side: h.side, i: h.i, sx: e.clientX, sy: e.clientY, x: e.clientX - b.left, y: e.clientY - b.top, moved: false, id: e.pointerId };
    try { board.setPointerCapture(e.pointerId); } catch (err) {}
  });
  board.addEventListener('pointermove', function(e) {
    if (!mt.drag || e.pointerId !== mt.drag.id) return;
    var b = board.getBoundingClientRect();
    mt.drag.x = e.clientX - b.left; mt.drag.y = e.clientY - b.top;
    if (Math.abs(e.clientX - mt.drag.sx) + Math.abs(e.clientY - mt.drag.sy) > 10) mt.drag.moved = true;
    if (mt.drag.moved) _mtDraw();
  });
  function end(e) {
    var d = mt.drag;
    if (!d || e.pointerId !== d.id) return;
    mt.drag = null;
    var h = hit(e.clientX, e.clientY), from = { side: d.side, i: d.i };
    if (d.moved) {
      if (h && h.side !== d.side) _mtLink(from, h); else _mtDraw();
      return;
    }
    /* 點一下詞語就唸出來（使用者 2026-12 要求，認字還不穩的學生可以聽） */
    if (from.side === 'mw') _speakWord(mt.items[from.i].word, function() {});
    /* 點一下：先選一邊，再點另一邊就連起來；點同一邊換選、再點一次取消 */
    if (mt.sel && mt.sel.side !== from.side) _mtLink(mt.sel, from);
    else { mt.sel = mt.sel && mt.sel.side === from.side && mt.sel.i === from.i ? null : from; _mtDraw(); }
  }
  board.addEventListener('pointerup', end);
  board.addEventListener('pointercancel', function(e) { if (mt.drag && e.pointerId === mt.drag.id) { mt.drag = null; _mtDraw(); } });
}

function mtCheck() {
  if (mt.busy || mt.links.length < mt.board.length) return;
  mt.busy = true;
  var right = [], anyWrong = false;
  mt.links.forEach(function(l) {
    var it = mt.items[l.i], ok = l.i === l.w;
    if (ok) {
      right.push(l.i);
      if (!mt.tries[it.word]) mt.firstOk++;
    } else {
      anyWrong = true;
      mt.tries[it.word] = (mt.tries[it.word] || 0) + 1;
      mt.maxTries = Math.max(mt.maxTries, mt.tries[it.word]);
    }
    recordResult(it.word, ok);
  });
  _mtDraw(true);
  var board = document.getElementById('mt-board');
  mt.links.forEach(function(l) {
    var cls = l.i === l.w ? 'right' : 'wrong';
    board.querySelector('[data-mi="' + l.i + '"]').classList.add(cls);
    board.querySelector('[data-mw="' + l.w + '"]').classList.add(cls);
  });
  if (anyWrong) sfxWrong(); else sfxCorrect();
  document.getElementById('mt-ok').disabled = true;
  setTimeout(function() {
    /* 連對的消失、連錯的留下來重連 */
    mt.board = mt.board.filter(function(i) { return right.indexOf(i) < 0; });
    mt.done += right.length;
    mt.links = []; mt.sel = null; mt.busy = false;
    if (mt.board.length) { _mtRender(); return; }
    if (mt.pool.length) { _mtNextBatch(); return; }
    renderResultPage(mt.firstOk, mt.total, mt.maxTries + 1);
    showPage('result');
  }, anyWrong ? 1300 : 900);
}

window.addEventListener('resize', function() { if (mt && currentMode === 'match') _mtDraw(); });
