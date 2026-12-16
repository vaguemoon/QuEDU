/**
 * reader.js — 課文閱讀畫面：逐字顯示、單字發音、拖曳圈詞、生字詞查詢、全文朗讀跟讀
 */
'use strict';

var etCelebratedAll = false;

/* ── 課文清單頁 ── */
function renderEtLessonList() {
  var wrap = document.getElementById('et-list-wrap');
  if (!wrap) return;
  if (!etLessonList.length) {
    wrap.innerHTML = '<div class="et-empty">老師還沒有分享課文給這個班級。</div>';
    return;
  }
  wrap.innerHTML = etLessonList.map(function(l) {
    var label = l.lessonName ? (l.grade + '　第 ' + l.lesson + ' 課　' + l.lessonName) : (l.grade + '　第 ' + l.lesson + ' 課');
    return '<button class="et-lesson-card" onclick="enterEtLesson(\'' + l.docId + '\')">' +
      '<span class="et-lesson-icon">📖</span>' +
      '<span class="et-lesson-label">' + label + '</span>' +
      '<span class="et-lesson-arrow">→</span>' +
      '</button>';
  }).join('');
}

function enterEtLesson(docId) {
  openEtLesson(docId);
  showPage('reader');
  renderReaderPage();
}

/* ── 注音字型：用瀏覽器原生 document.fonts.load() 載入（先動態插入含 @font-face 的
   et-font.css，再請瀏覽器自己把這顆字型抓回來、解析好），不自己手刻 fetch+ReadableStream
   組字型檔案——那條路線在不同瀏覽器的穩定度落差較大，改交給瀏覽器自己內建、經過充分測試的
   字型載入管線，確保學生一進閱讀畫面看到的課文「一出現就帶注音」，不會先顯示一般字體
   再「跳成」注音字體。課文清單頁完全不會觸發這段，只有真的點進某一課才開始載入；
   載入完成後 document.fonts 會記住，同一次瀏覽 session 裡再開別課、再開同一課都不用重新抓。
   抓超過 150ms 才顯示讀取條（進度是模擬動畫，瀏覽器沒有給實際位元組進度的管道）；
   抓超過 45 秒還沒完成就放棄等待，直接用一般字體顯示課文，不讓學生卡在讀取畫面出不去 ── */
var _etFontReady = false;
var ET_FONT_CSS_URL = 'et-font.css';
var ET_FONT_LOAD_TIMEOUT_MS = 45000;
var ET_FONT_SHOW_LOADING_DELAY_MS = 150;

function _etEnsureFontLoaded() {
  if (_etFontReady) return Promise.resolve();
  if (!document.fonts || !document.fonts.load) return Promise.resolve(); // 太舊的瀏覽器直接跳過，退回一般字體

  var showLoadingTimer = setTimeout(function() { _etShowFontLoading(true); }, ET_FONT_SHOW_LOADING_DELAY_MS);
  var simPct = 0;
  var simTimer = setInterval(function() {
    simPct = Math.min(92, simPct + 4 + Math.random() * 6);
    _etUpdateFontLoadingProgress(Math.round(simPct));
  }, 250);
  var settled = false; // 分辨最後是「真的載入完成」還是「逾時放棄」，兩條路徑現在會給不同提示

  function finish() {
    if (settled) return; // Promise.race 兩邊都可能呼叫到 finish，只處理先到的那個
    settled = true;
    clearTimeout(showLoadingTimer);
    clearInterval(simTimer);
    _etUpdateFontLoadingProgress(100);
    _etShowFontLoading(false);
  }

  /* 一定要等 et-font.css 這個 <link> 真的載入、@font-face 規則已經存在於 CSSOM 裡，
     才能呼叫 document.fonts.load()——插入 <link> 當下規則還沒解析好，馬上呼叫 load()
     會因為找不到對應的 @font-face 而直接判定「沒什麼好載的」，馬上 resolve，
     導致畫面直接跳到一般字體，完全沒有真的等字型下載完。
     載入跟後面渲染時用的字重要一致（.et-char 是 700），不然瀏覽器可能覺得這個 family
     沒有對應字重可用，整個跳去下一個 font-family，而不是就地合成粗體 */
  var loadPromise = _etInjectFontCss().then(function() {
    return document.fonts.load('700 1em BpmfZihiKai');
  }).then(function() {
    _etFontReady = true;
    console.log('[et-font] 注音字型載入成功');
    finish();
  }).catch(function(e) {
    console.error('[et-font] 注音字型載入失敗，改用一般字體顯示：', e);
    showToast('⚠️ 注音字型載入失敗，先用一般字體顯示課文');
    finish();
  });

  var timeoutPromise = new Promise(function(resolve) {
    setTimeout(function() {
      if (settled) { resolve(); return; }
      console.warn('[et-font] 注音字型載入逾時（' + (ET_FONT_LOAD_TIMEOUT_MS / 1000) + ' 秒），改用一般字體顯示');
      showToast('⚠️ 注音字型載入逾時，先用一般字體顯示課文');
      finish();
      resolve();
    }, ET_FONT_LOAD_TIMEOUT_MS);
  });

  return Promise.race([loadPromise, timeoutPromise]);
}

/* 注音字型的 @font-face 宣告獨立成 et-font.css，只在真的要進閱讀畫面時才插入 <link>，
   課文清單頁不會跟著載入這顆 7MB 的字型檔，不會搶走載入課文清單用的 Firestore 查詢的頻寬。
   回傳一個 Promise，等這個 <link> 真的 load 完（@font-face 規則已經生效）才 resolve */
var _etFontCssPromise = null;
function _etInjectFontCss() {
  if (_etFontCssPromise) return _etFontCssPromise;
  _etFontCssPromise = new Promise(function(resolve) {
    var existing = document.getElementById('et-font-link');
    if (existing) { resolve(); return; }
    var link = document.createElement('link');
    link.id = 'et-font-link';
    link.rel = 'stylesheet';
    link.href = ET_FONT_CSS_URL;
    link.onload = resolve;
    link.onerror = resolve; // 連 CSS 本身都載入失敗就直接放棄，讓外層的逾時機制接手
    document.head.appendChild(link);
  });
  return _etFontCssPromise;
}

function _etShowFontLoading(show) {
  var loadingEl = document.getElementById('et-font-loading');
  var textEl    = document.getElementById('et-text-wrap');
  /* .et-font-loading 樣式表預設 display:none，清成空字串只是「移除 inline 覆蓋」，
     會整個退回樣式表的 none，等於永遠顯示不出來——這裡一定要給明確的可見值 */
  if (loadingEl) loadingEl.style.display = show ? 'block' : 'none';
  if (textEl)    textEl.style.display    = show ? 'none' : 'block';
}

function _etUpdateFontLoadingProgress(pct) {
  var fill  = document.getElementById('et-font-loading-fill');
  var label = document.getElementById('et-font-loading-pct');
  if (fill)  fill.style.width = pct + '%';
  if (label) label.textContent = pct + '%';
}

/* ── 進入點：畫出這一篇課文——先把跟注音字型無關的部分畫好，字型確定載入完成（或逾時放棄）
   後才畫課文正文，確保正文一出現就帶注音，不會有「先一般字體、再跳成注音字體」的閃動 ── */
function renderReaderPage() {
  if (!etCurrentLesson) return;
  etCancelSpeak();
  etClearReadingHighlight();
  etCloseLookup();
  etParaFocus = -1;

  etRenderProgress();
  renderFoundWordsPanel();
  _etRenderRateUI();
  _etRenderFontSizeUI();
  _etUpdateFontLoadingProgress(0);
  _etEnsureFontLoaded().then(etRenderText);

  var titleEl = document.getElementById('topbar-title');
  var label = etCurrentLesson.lessonName || ('第 ' + etCurrentLesson.lesson + ' 課');
  if (titleEl) titleEl.innerHTML = '📖 <span>' + label + '</span>';
}

/* 配套生字詞非同步載入完成後補畫面 */
function _etOnVocabLoaded() {
  etRenderProgress();
  renderFoundWordsPanel();
}

/* 已找到進度非同步載入完成後補畫面 */
function _etOnProgressLoaded() {
  var words = Object.keys(etVocab);
  var found = words.filter(function(w) { return etFoundWords[w]; }).length;
  etCelebratedAll = words.length > 0 && found === words.length;
  etHighlightFoundWords();
  etRenderProgress();
  renderFoundWordsPanel();
}

/* ── 課文渲染：逐行逐字，中文字可互動，標點/空白純顯示 ── */
function _etRenderLineHtml(li) {
  var line = etLines[li];
  var spans = line.chars.map(function(c, ci) {
    if (c.interactive) {
      return '<span class="et-char" data-line="' + li + '" data-ci="' + ci + '">' + c.ch + _etReadingVS(li, ci) + '</span>';
    }
    return '<span class="et-punct">' + c.ch + '</span>';
  }).join('');
  return '<div class="et-line" data-line-idx="' + li + '">' +
    '<button class="et-line-speak-btn" onclick="etSpeakLine(' + li + ')">🔊</button>' +
    '<span class="et-line-text">' + spans + '</span>' +
    '</div>';
}

/* ── 段落：課文切成一段一段，每段一個有編號的框，相鄰兩段底色不同，學生一眼看得出段落；
   點段落編號（或工具列 ◀ ▶）可以「聚焦」某一段：那一段亮起來、其他段變淡，老師說「現在讀第二段」學生就找得到。
   分段規則：課文裡有空行 → 用空行分段；完全沒空行（Word 轉進來常見，一行就是一段）→ 每一行一段。
   開頭第一段如果只有一行、很短、沒有句號這類結尾標點，當作題目，不編號。
   插過圖的課文（［圖:docId］標記行，見課文編輯後台「插入圖片」）改成左右兩欄：左欄段落、右欄配圖，
   插入點之後緊接的那一段才是這張圖要配的段落，所以圖片歸給「它後面那一段」，兩欄靠 grid 自動對齊。 ── */
var etParas = [];        // [{ lineIdxs: [...], image: docId|null, title: bool }]
var etParaFocus = -1;    // 聚焦第幾段（etParas 的索引），-1＝沒有聚焦、全部一樣亮

function _etBuildParas() {
  var hasBlank = etLines.some(function(l) { return l.blank; });
  var groups = [], current = [];
  etLines.forEach(function(line, li) {
    if (line.blank) { if (current.length) { groups.push(current); current = []; } return; }
    /* 沒有空行的課文：每一行自己一段（圖片標記行也自己一組，下面再歸給後面那段） */
    if (!hasBlank && current.length) { groups.push(current); current = []; }
    current.push(li);
  });
  if (current.length) groups.push(current);

  var paras = [], pendingImage = null;
  groups.forEach(function(lineIdxs) {
    var imgs = lineIdxs.filter(function(li) { return etLines[li].image; });
    var text = lineIdxs.filter(function(li) { return !etLines[li].image; });
    if (!text.length) { pendingImage = etLines[imgs[imgs.length - 1]].image; return; }
    paras.push({ lineIdxs: text, image: pendingImage || (imgs.length ? etLines[imgs[0]].image : null), title: false });
    pendingImage = null;
  });
  if (pendingImage) paras.push({ lineIdxs: [], image: pendingImage, title: false });

  var first = paras[0];
  if (paras.length > 1 && first && first.lineIdxs.length === 1) {
    var t = etLines[first.lineIdxs[0]].text;
    if (t.length <= 14 && !/[。！？；：，…」』]$/.test(t)) first.title = true;
  }
  return paras;
}
function _etIsNumbered(p) { return !p.title && p.lineIdxs.length > 0; }
/* 第幾段（給學生看的編號，題目不算） */
function _etParaNo(k) {
  var n = 0;
  for (var i = 0; i <= k; i++) if (_etIsNumbered(etParas[i])) n++;
  return n;
}
function _etParaCount() { return etParas.filter(_etIsNumbered).length; }

function _etParaHtml(p, k) {
  if (!p.lineIdxs.length) return '';
  var lines = p.lineIdxs.map(function(li) { return _etRenderLineHtml(li); }).join('');
  if (p.title) return '<div class="et-pblock et-pblock-title" data-para="' + k + '">' + lines + '</div>';
  var no = _etParaNo(k);
  return '<div class="et-pblock' + (no % 2 ? '' : ' et-pblock-alt') + '" data-para="' + k + '">' +
    '<button class="et-para-no" onclick="etParaTap(' + k + ')">第 ' + no + ' 段</button>' + lines + '</div>';
}

/* 課文正文渲染 */
function etRenderText() {
  var wrap = document.getElementById('et-text-wrap');
  if (!wrap) return;
  if (!etLines.length) {
    etParas = []; _etRenderParaUI();
    wrap.innerHTML = '<div class="et-empty">這一課還沒有課文全文，請請老師到後台補上。</div>';
    return;
  }
  etParas = _etBuildParas();
  if (etParaFocus >= etParas.length) etParaFocus = -1;

  if (!etParas.some(function(p) { return !!p.image; })) {
    wrap.classList.remove('et-text-wrap-wide');
    wrap.innerHTML = etParas.map(_etParaHtml).join('');
  } else {
    wrap.classList.add('et-text-wrap-wide');
    wrap.innerHTML = '<div class="et-para-grid">' + etParas.map(function(p, k) {
      var url = p.image ? etWordImageById[p.image] : '';
      return '<div class="et-para">' + _etParaHtml(p, k) + '</div>' +
        '<div class="et-para-image">' + (url ? '<img class="et-para-img" src="' + url + '" alt="">' : '') + '</div>';
    }).join('') + '</div>';
  }
  _etApplyParaFocus(false);
  etHighlightFoundWords();
  etAttachPointerHandlers();
}

/* ── 段落聚焦 ── */
function _etApplyParaFocus(scroll) {
  var wrap = document.getElementById('et-text-wrap');
  if (wrap) wrap.classList.toggle('et-focus-on', etParaFocus >= 0);
  document.querySelectorAll('.et-pblock[data-para]').forEach(function(el) {
    el.classList.toggle('et-pblock-focus', +el.dataset.para === etParaFocus);
  });
  _etRenderParaUI();
  if (scroll && etParaFocus >= 0) {
    var el = document.querySelector('.et-pblock[data-para="' + etParaFocus + '"]');
    /* 捲到這一段的開頭，但要留出上面釘住的進度列＋工具列（平板直放時工具列會折成兩行，高度不固定） */
    var head = document.querySelector('.et-sticky-head');
    if (el) {
      el.style.scrollMarginTop = ((head ? head.offsetHeight : 140) + 30) + 'px';
      quScrollIntoView(el, 'start', true);   // 不用原生 scrollIntoView：iPad 上會連主頁一起捲（shared/scroll-top.js）
    }
  }
}
/* 點段落編號：聚焦這一段；再點一次（已經聚焦的那段）就取消聚焦 */
function etParaTap(k) {
  etParaFocus = etParaFocus === k ? -1 : k;
  _etApplyParaFocus(etParaFocus >= 0);
}
/* 工具列 ◀ ▶：上一段／下一段（跳過題目）；還沒聚焦時 ▶ 從第一段開始、◀ 從最後一段開始 */
function etParaStep(dir) {
  var list = [];
  etParas.forEach(function(p, k) { if (_etIsNumbered(p)) list.push(k); });
  if (!list.length) return;
  var pos = list.indexOf(etParaFocus);
  pos = pos < 0 ? (dir > 0 ? 0 : list.length - 1) : Math.max(0, Math.min(list.length - 1, pos + dir));
  etParaFocus = list[pos];
  _etApplyParaFocus(true);
}
function etParaAll() { etParaFocus = -1; _etApplyParaFocus(false); }
function _etParaOfLine(li) {
  for (var k = 0; k < etParas.length; k++) if (etParas[k].lineIdxs.indexOf(li) >= 0) return k;
  return -1;
}
function _etRenderParaUI() {
  var lab = document.getElementById('et-para-label'), all = document.getElementById('et-para-all');
  var n = _etParaCount(), on = etParaFocus >= 0 && _etIsNumbered(etParas[etParaFocus]);
  if (lab) lab.textContent = on ? '第 ' + _etParaNo(etParaFocus) + ' 段／共 ' + n + ' 段' : '共 ' + n + ' 段';
  if (all) all.classList.toggle('on', !on);
  var grp = document.getElementById('et-para-group');
  if (grp) grp.style.display = n > 1 ? '' : 'none';
}

/* 把「已找到」的生字詞標記到對應字元 span 上（在每行文字裡找出所有出現位置） */
function etHighlightFoundWords() {
  var words = Object.keys(etFoundWords);
  if (!words.length) return;
  document.querySelectorAll('.et-line').forEach(function(lineEl) {
    var li = parseInt(lineEl.dataset.lineIdx, 10);
    var line = etLines[li];
    if (!line) return;
    words.forEach(function(word) {
      var idx = line.text.indexOf(word);
      while (idx !== -1) {
        for (var k = 0; k < word.length; k++) {
          var span = lineEl.querySelector('.et-char[data-ci="' + (idx + k) + '"]');
          if (span) span.classList.add('et-char-found');
        }
        idx = line.text.indexOf(word, idx + 1);
      }
    });
  });
}

/* ── 拖曳圈詞（Pointer Events，滑鼠／觸控通用；限定同一行內，跨行不成立） ── */
var etDragging     = false;
var etDragLineIdx  = null;
var etDragStartCi  = null;
var etDragEndCi    = null;

function etAttachPointerHandlers() {
  var wrap = document.getElementById('et-text-wrap');
  if (!wrap || wrap.dataset.ptrBound) return;
  wrap.dataset.ptrBound = '1';
  wrap.addEventListener('pointerdown',   etOnPointerDown);
  wrap.addEventListener('pointermove',   etOnPointerMove);
  wrap.addEventListener('pointerup',     etOnPointerUp);
  wrap.addEventListener('pointercancel', etOnPointerCancel);
}

function _etCharSpanAt(x, y) {
  var el = document.elementFromPoint(x, y);
  return (el && el.classList && el.classList.contains('et-char')) ? el : null;
}

function etOnPointerDown(e) {
  var span = _etCharSpanAt(e.clientX, e.clientY);
  if (!span) return;
  etDragging    = true;
  etDragLineIdx = parseInt(span.dataset.line, 10);
  etDragStartCi = etDragEndCi = parseInt(span.dataset.ci, 10);
  try { document.getElementById('et-text-wrap').setPointerCapture(e.pointerId); } catch (err) {}
  etUpdateDragHighlight();
  e.preventDefault();
}

function etOnPointerMove(e) {
  if (!etDragging) return;
  var span = _etCharSpanAt(e.clientX, e.clientY);
  if (span && parseInt(span.dataset.line, 10) === etDragLineIdx) {
    etDragEndCi = parseInt(span.dataset.ci, 10);
    etUpdateDragHighlight();
  }
  e.preventDefault();
}

function etOnPointerUp(e) {
  if (!etDragging) return;
  etDragging = false;
  etFinalizeSelection();
  e.preventDefault();
}
function etOnPointerCancel() { etDragging = false; }

function etUpdateDragHighlight() {
  var lo = Math.min(etDragStartCi, etDragEndCi);
  var hi = Math.max(etDragStartCi, etDragEndCi);
  document.querySelectorAll('.et-char').forEach(function(s) {
    var sameLine = parseInt(s.dataset.line, 10) === etDragLineIdx;
    var ci = parseInt(s.dataset.ci, 10);
    s.classList.toggle('et-char-selecting', sameLine && ci >= lo && ci <= hi);
  });
}

function etFinalizeSelection() {
  var lo = Math.min(etDragStartCi, etDragEndCi);
  var hi = Math.max(etDragStartCi, etDragEndCi);
  document.querySelectorAll('.et-char-selecting').forEach(function(s) { s.classList.remove('et-char-selecting'); });
  var line = etLines[etDragLineIdx];
  if (!line) return;
  var text = line.chars.slice(lo, hi + 1).map(function(c) { return c.ch; }).join('');
  if (!text) return;
  etHandleCircledText(text, { line: etDragLineIdx, ci: lo });
}

/* ── 圈到／點到文字後：只發音（不跳解釋視窗，會擋住課文），符合本課生字詞的話額外標記＋算進度 ──
   posCtx（{line, ci}）是這段文字在課文裡的起始位置，用來精準套用該位置的破音字讀音調整；
   解釋視窗只留給「已找到」清單複習用 */
function etHandleCircledText(text, posCtx) {
  etSpeak(text, posCtx);
  var matched = etMatchOfficial(text);
  if (matched && !etFoundWords[text]) {
    etFoundWords[text] = true;
    sfxCorrect();
    saveEtProgress(false);
    etHighlightFoundWords();
    etRenderProgress();
    renderFoundWordsPanel();
  }
}

/* ── 查詢彈窗：本課生字詞優先顯示老師自己的解釋，其餘退回萌典 ── */
function showEtLookupPopup(text, matched, posCtx) {
  var popup = document.getElementById('et-lookup-popup');
  if (!popup) return;
  document.getElementById('et-lookup-word').textContent = text;
  document.getElementById('et-lookup-bopomofo').textContent = '查詢中…';
  document.getElementById('et-lookup-def').textContent = '';

  var imgEl = document.getElementById('et-lookup-image');
  if (etWordImageMap[text]) {
    imgEl.src = etWordImageMap[text];
    imgEl.style.display = '';
  } else {
    imgEl.style.display = 'none';
  }

  var badge = document.getElementById('et-lookup-found-badge');
  if (badge) badge.style.display = matched ? '' : 'none';

  popup.style.display = '';
  popup.classList.add('show');

  lookupWord(text, posCtx).then(function(info) {
    var bEl = document.getElementById('et-lookup-bopomofo');
    var dEl = document.getElementById('et-lookup-def');
    if (bEl) bEl.textContent = info.bopomofo || (info.fromTeacher ? '（老師的解釋）' : '（查無注音）');
    if (dEl) dEl.textContent = info.def || '（查無解釋）';
  });
}

function etCloseLookup() {
  var popup = document.getElementById('et-lookup-popup');
  if (popup) { popup.classList.remove('show'); popup.style.display = 'none'; }
}

/* ── 進度條：本課配套生字詞找到幾個 ── */
function etRenderProgress() {
  var words = Object.keys(etVocab);
  var total = words.length;
  var found = words.filter(function(w) { return etFoundWords[w]; }).length;
  var pct   = total ? Math.round(found / total * 100) : 0;

  var fill   = document.getElementById('et-progress-fill');
  var counts = document.getElementById('et-progress-counts');
  if (fill)   fill.style.width = pct + '%';
  if (counts) counts.textContent = total ? ('已找到 ' + found + ' / ' + total + ' 個生字詞') : '這一課沒有設定生字詞';

  if (total && found === total && !etCelebratedAll) {
    etCelebratedAll = true;
    sfxGrandCelebrate();
    saveEtProgress(true);
    showToast('🎉 太棒了！本課生字詞都找到了！');
  }
}

/* ── 找到清單面板：純複習用，不跨 App 跳轉 ── */
function renderFoundWordsPanel() {
  var panel = document.getElementById('et-found-panel');
  if (!panel) return;
  var found = Object.keys(etVocab).filter(function(w) { return etFoundWords[w]; });

  var html = '<div class="et-found-title">🔍 本課已找到的生字詞</div>';
  if (!found.length) {
    html += '<div class="et-found-empty">在課文裡拖曳圈選文字，找找看本課的生字詞吧！</div>';
  } else {
    html += '<div class="et-found-chips">' + found.map(function(w) {
      return '<span class="et-found-chip" onclick="etTapFoundWord(\'' + w + '\')">' + w + '</span>';
    }).join('') + '</div>';
  }
  panel.innerHTML = html;
}

/* 點已找到的生字詞 chip：發音＋彈出查詢視窗（圖片＋老師解釋），複習不用回課文裡重新圈字 */
function etTapFoundWord(word) {
  etSpeak(word);
  showEtLookupPopup(word, true);
}

/* ── 單句發音：點每句前面的喇叭，只唸那一句，唸的時候反白那一行 ── */
function etSpeakLine(li) {
  var line = etLines[li];
  if (!line || line.blank || !line.text) return;
  etClearReadingHighlight();
  /* 正在聚焦某一段時，唸別段的句子，聚焦跟著移過去 */
  var pk = _etParaOfLine(li);
  if (etParaFocus >= 0 && pk >= 0 && pk !== etParaFocus) { etParaFocus = pk; _etApplyParaFocus(false); }
  var lineEl = document.querySelector('.et-line[data-line-idx="' + li + '"]');
  if (lineEl) lineEl.classList.add('et-line-reading');
  etSpeakWithCallback(line.text, function() {
    if (lineEl) lineEl.classList.remove('et-line-reading');
  }, { line: li, ci: 0 });
}

function etClearReadingHighlight() {
  document.querySelectorAll('.et-line-reading').forEach(function(el) { el.classList.remove('et-line-reading'); });
}

/* ── 語速調整（－／＋按鍵，0.5～1.2，這個 App 服務對象常需要比一般更慢的語速），
   記住這台裝置上次設定的值；用 Math.round 避免浮點數相加產生 0.1+0.2=0.30000000000000004 這種誤差 ── */
function etAdjustRate(dir) {
  var next = Math.round((etRate + dir * ET_RATE_STEP) * 10) / 10;
  etRate = Math.min(ET_RATE_MAX, Math.max(ET_RATE_MIN, next));
  _etSaveNum('et-rate', etRate);
  _etRenderRateUI();
}
function _etRenderRateUI() {
  var valEl = document.getElementById('et-rate-value');
  if (valEl) valEl.textContent = etRate.toFixed(1) + 'x';
}

/* ── 字體大小調整（Ａ－／Ａ＋），記住這台裝置上次設定的值 ── */
function etAdjustFontSize(dir) {
  etFontSize = Math.min(ET_FONT_MAX, Math.max(ET_FONT_MIN, etFontSize + dir * ET_FONT_STEP));
  _etSaveNum('et-font-size', etFontSize);
  _etRenderFontSizeUI();
}
function _etRenderFontSizeUI() {
  var wrap = document.getElementById('et-text-wrap');
  if (wrap) wrap.style.setProperty('--et-font-size', etFontSize + 'rem');
}
