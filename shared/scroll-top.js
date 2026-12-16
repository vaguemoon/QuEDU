/**
 * scroll-top.js — 換頁／顯示成績時把畫面捲回最上面
 *
 * 平板上交卷後常停在中間、要往回拖才看得到分數，原因有三：
 *  1. 作答畫面很長，交卷時捲在最下面；藏掉作答畫面後捲動位置沒歸零，就停在成績頁的下半段。
 *  2. 平滑捲動（behavior: 'smooth'）在 iPad 上手指一碰到畫面就會被打斷。
 *  3. app 是放在主頁（hub.html）的 iframe 裡，iPad Safari 有時會把 iframe 撐成內容高度，
 *     這時真正在捲的是主頁外層的面板，只捲 iframe 裡的 window 沒有用。
 * 另外輸入框還在 focus 時，鍵盤收起來會讓畫面位移，先 blur。
 *
 * 不依賴其他檔案，測驗頁（沒有載入 shared.js）也能用。
 */
'use strict';

function _quScrollTopNow() {
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  if (document.body) document.body.scrollTop = 0;
  try {
    var fr = window.frameElement;   // 跨網域讀不到會丟錯，就只捲自己
    while (fr) {
      for (var el = fr.parentElement; el; el = el.parentElement) {
        if (el.scrollTop) el.scrollTop = 0;
      }
      var w = fr.ownerDocument.defaultView;
      w.scrollTo(0, 0);
      fr = w.frameElement;
    }
  } catch (e) {}
}

/* 取代 el.scrollIntoView()：只捲這個 app 自己的畫面。
   原生的 scrollIntoView 會連外層主頁（hub.html）一起捲——主頁的 body 雖然設了 overflow:hidden，
   程式捲動還是捲得動，iPad 上整個畫面就往上跑、上方工具列不見、下面露出一大片黑色，而且不會自己回來
   （2026-12 使用者回報「平板上畫面跳掉」，拉霸機答錯跳回饋時發生）。
   block：'nearest'（看不到才捲，預設）或 'start'（捲到元素頂端，會扣掉元素的 scroll-margin-top）。 */
function quScrollIntoView(el, block, smooth) {
  if (!el || !el.getBoundingClientRect) return;
  var r = el.getBoundingClientRect(), h = window.innerHeight || document.documentElement.clientHeight;
  var dy = 0;
  if (block === 'start') dy = r.top - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
  else if (r.top < 0) dy = r.top - 10;
  else if (r.bottom > h) dy = Math.min(r.bottom - h + 10, r.top - 10);
  if (Math.abs(dy) < 1) return;
  try { window.scrollBy({ top: dy, behavior: smooth ? 'smooth' : 'auto' }); }
  catch (e) { window.scrollBy(0, dy); }
}

function quScrollTop() {
  var a = document.activeElement;
  if (a && a !== document.body && a.blur) a.blur();
  _quScrollTopNow();
  /* 新畫面排版完、iPad 鍵盤收起動畫結束後再補一次 */
  requestAnimationFrame(_quScrollTopNow);
  setTimeout(_quScrollTopNow, 350);
}
