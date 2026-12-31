/**
 * admin/magic-e.js — 班級名單的「🎬 魔法 e」頁籤：全班魔法 e 配音劇場 12 關總覽
 * 每列一位學生、每欄一關（4 單元 × 試音／選字／配音），格子：✓ 通過、幾題／幾題（部分通過）、—（未開始）。
 * 點格子看這一關每題錄了幾次、電腦聽到什麼。錄音本身從來不會存進資料庫，這裡只有文字結果。
 * 資料：students/{id}/progress/magicE（apps/learn/lang/english/magic-e/store.js 寫入）
 * 依賴：shared.js（db、showToast）、overview.js（currentRosterStudents）、magic-e/units.js（ME_UNITS、ME_ACTS、meGoal、meGot）
 */
'use strict';

var _meDocs = {};   // 學生 id → 進度文件

function loadMagicEOverview() {
  var wrap = document.getElementById('roster-magice-wrap');
  if (!wrap) return;
  var nameEl = document.getElementById('roster-class-name'), titleEl = document.getElementById('roster-magice-class-name');
  if (nameEl && titleEl) titleEl.textContent = nameEl.textContent;
  wrap.innerHTML = '<div class="loading-wrap"><div class="spinner"></div></div>';
  if (!db) { setTimeout(loadMagicEOverview, 400); return; }

  var students = (currentRosterStudents || []).filter(function(s) { return s.type !== 'trial'; }).slice();
  students.sort(function(a, b) { return (a.seatNumber || 999) - (b.seatNumber || 999) || String(a.name).localeCompare(String(b.name), 'zh-TW'); });
  if (!students.length) { wrap.innerHTML = '<div class="me-empty">這個班級還沒有學生。</div>'; return; }

  Promise.all(students.map(function(s) {
    return db.collection('students').doc(s.id).collection('progress').doc('magicE').get()
      .then(function(doc) { _meDocs[s.id] = doc.exists ? doc.data() : null; })
      .catch(function() { _meDocs[s.id] = undefined; });
  })).then(function() { _meRender(wrap, students); });
}

function _meRender(wrap, students) {
  var head1 = '<th rowspan="2" class="me-name">座號　姓名</th>' + ME_UNITS.map(function(u) {
    return '<th colspan="3" class="me-unit">' + u.id + '<small>' + _meEsc(u.name) + '</small></th>';
  }).join('') + '<th rowspan="2">通過</th>';
  var head2 = ME_UNITS.map(function() {
    return ME_ACTS.map(function(a, i) { return '<th class="me-act' + (i === 0 ? ' me-first' : '') + '">' + a + '</th>'; }).join('');
  }).join('');

  var rows = students.map(function(s) {
    var d = _meDocs[s.id], units = d && d.units, n = 0;
    var cells = ME_UNITS.map(function(u) {
      return [0, 1, 2].map(function(a) {
        var first = a === 0 ? ' me-first' : '';
        if (d === undefined) return '<td class="me-cell me-err' + first + '">讀取失敗</td>';
        var goal = meGoal(u, a), got = meGot(units, u, a), tried = d && d.log && d.log[u.id] && d.log[u.id][a];
        var cls, txt;
        if (got >= goal) { cls = 'me-pass'; txt = '✓'; n++; }
        else if (got > 0) { cls = 'me-part'; txt = got + '/' + goal; }
        else if (tried) { cls = 'me-tried'; txt = '0/' + goal; }
        else { cls = 'me-none'; txt = '—'; }
        var click = (got || tried) ? ' onclick="showMagicEDetail(\'' + s.id + '\',\'' + u.id + '\',' + a + ')"' : '';
        return '<td class="me-cell ' + cls + first + (click ? ' me-click' : '') + '"' + click + '>' + txt + '</td>';
      }).join('');
    }).join('');
    return '<tr><td class="me-name">' + (s.seatNumber || '') + '　' + _meEsc(s.name) + '</td>' + cells +
      '<td class="me-total">' + (d ? n + ' / 12' : '—') + '</td></tr>';
  }).join('');

  wrap.innerHTML =
    '<div class="me-legend"><span class="me-pass">✓</span> 通過　<span class="me-part">3/5</span> 部分通過（過了幾題）　' +
    '<span class="me-tried">0/5</span> 做過還沒通過　<span class="me-none">—</span> 未開始　｜　點格子看每題錄了幾次、電腦聽到什麼</div>' +
    '<div class="me-scroll"><table class="me-table"><thead><tr>' + head1 + '</tr><tr>' + head2 + '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '<div class="me-note">錄音只留在學生的裝置上，不會上傳；這裡只有通過與否和電腦辨識出的文字，僅供參考，不能當作評量依據。</div>';
}

/* 一關的每題明細 */
function showMagicEDetail(sid, unitId, act) {
  var d = _meDocs[sid] || {}, u = ME_UNITS.filter(function(x) { return x.id === unitId; })[0];
  var s = (currentRosterStudents || []).filter(function(x) { return x.id === sid; })[0] || { name: sid };
  var log = (d.log && d.log[unitId] && d.log[unitId][act]) || {}, units = d.units || {};
  var passedSet = act === 1 ? null : (units[unitId] && units[unitId][act]) || [];

  /* 題目清單：試音＝字組的長音字、配音＝句子；選字每次隨機出題，列出有作答過的字 */
  var items;
  if (act === 0) items = u.pairs.map(function(p) { return { key: p[1].toLowerCase(), label: p[0] + ' → <b>' + _meEsc(p[1]) + '</b>' }; });
  else if (act === 2) items = u.lines.map(function(l) { return { key: l[0], label: _meEsc(l[1]) + '：<b>' + _meEsc(l[2]) + '</b>' }; });
  else items = Object.keys(log).sort().map(function(k) { return { key: k, label: '<b>' + _meEsc(k) + '</b>' }; });

  var body = items.map(function(it) {
    var e = log[it.key], ok = passedSet ? passedSet.indexOf(it.key) >= 0 : !!(e && e.ok);
    var status = ok ? '<span class="me-pass">通過</span>' : e ? '<span class="me-part">還沒通過</span>' : '<span class="me-none">沒做過</span>';
    var hist = e && e.last && e.last.length ? '<ol class="me-hist">' + e.last.map(function(x) {
      var when = new Date(x.at);
      return '<li><span class="' + (x.ok ? 'me-pass' : 'me-bad') + '">' + (x.ok ? '✓' : '✗') + '</span> ' +
        (isNaN(when) ? '' : '<small>' + when.toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + '</small> ') +
        _meEsc(x.r || '') + (x.h ? '　電腦聽到「' + _meEsc(x.h) + '」' : '') + '</li>';
    }).join('') + '</ol>' : '';
    return '<tr><td>' + it.label + '</td><td>' + status + (e && e.t ? '<div class="me-teacher">老師判定通過</div>' : '') + '</td>' +
      '<td class="me-n">' + (e ? e.n + ' 次' : '—') + '</td><td>' + hist + '</td></tr>';
  }).join('');

  var best = act === 1 ? '<p class="me-best">選字最好的一次：答對 ' + ((units[unitId] && units[unitId][1]) || 0) + ' / ' + meGoal(u, 1) + ' 題（每次題目隨機）</p>' : '';
  var m = document.getElementById('me-detail-modal');
  if (!m) {
    m = document.createElement('div');
    m.id = 'me-detail-modal'; m.className = 'me-modal';
    m.onclick = function(e) { if (e.target === m) m.style.display = 'none'; };
    document.body.appendChild(m);
  }
  m.innerHTML = '<div class="me-modal-box"><div class="me-modal-head"><b>' + _meEsc(s.name) + '・' + unitId + ' ' + _meEsc(u.name) + '・' + ME_ACTS[act] + '</b>' +
    '<button class="me-close" onclick="document.getElementById(\'me-detail-modal\').style.display=\'none\'">✕</button></div>' + best +
    '<table class="me-dtable"><thead><tr><th>題目</th><th>結果</th><th>錄音次數</th><th>最近幾次（最多 5 次）</th></tr></thead><tbody>' +
    (body || '<tr><td colspan="4" class="me-none">還沒有作答紀錄</td></tr>') + '</tbody></table></div>';
  if (act === 1) m.querySelector('.me-dtable thead th:nth-child(3)').textContent = '作答次數';
  m.style.display = 'flex';
}

function _meEsc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
