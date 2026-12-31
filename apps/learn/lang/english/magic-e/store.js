/* store.js — 魔法 e 配音劇場的通過紀錄
 *
 * 登入的學生：students/{id}/progress/magicE（格式見 docs/資料結構.md）
 *   { units: { i_e: { 0:[已通過的字], 1:選字最佳題數, 2:[已通過的句子代號] }, … },
 *     log:   { i_e: { '0': { bite: { n:錄了幾次, ok:通過過, t:老師判定通過, last:[最近 5 次 {at,ok,h:電腦聽到,r:結果}] } } } },
 *     passed: 通過幾關（0–12）, lastStudied }
 * 訪客：照原本存在這台裝置的 localStorage.magicEprog，不記 log。
 *
 * 離線或存檔失敗：整份紀錄先留在這台裝置（magicE-cache-{學生}，dirty 表示還沒傳上去），
 * 之後進遊戲、網路恢復或每 30 秒補傳。每次上傳都「先讀雲端 → 合併 → 整份寫回」，
 * 合併規則是已通過的字取聯集、選字題數取最大、錄音次數取最大，重送幾次結果都一樣，
 * 也不會把另一台裝置的紀錄蓋掉。
 * 錄音本身從來不經過這裡，只存文字結果。
 */
'use strict';

var MEStore = (function() {
  var student = null, cache = { units: {}, log: {}, dirty: false }, listeners = [], flushing = false, again = false, timer = null;
  var KEEP_LAST = 5;

  try { var hub = JSON.parse(sessionStorage.getItem('hub_student') || 'null'); if (hub && hub.id && !hub.isGuest) student = hub; } catch (e) {}
  var CACHE_KEY = student ? 'magicE-cache-' + student.id : null;

  function readLocal() {
    try {
      if (!student) return { units: JSON.parse(localStorage.magicEprog || '{}') || {}, log: {}, dirty: false };
      var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (c && c.units) return { units: c.units, log: c.log || {}, dirty: !!c.dirty };
    } catch (e) {}
    return { units: {}, log: {}, dirty: false };
  }
  function writeLocal() {
    try {
      if (!student) localStorage.magicEprog = JSON.stringify(cache.units);
      else localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch (e) {}
  }

  /* ── 合併（a、b 都不改動，回傳新的） ── */
  function mergeUnits(a, b) {
    var o = {};
    [a || {}, b || {}].forEach(function(src) {
      Object.keys(src).forEach(function(u) {
        var s = src[u] || {}, d = o[u] || (o[u] = {});
        ['0', '2'].forEach(function(k) {
          if (s[k] && s[k].length) d[k] = Array.from(new Set((d[k] || []).concat(s[k])));
        });
        if (s['1']) d['1'] = Math.max(d['1'] || 0, s['1']);
      });
    });
    return o;
  }
  function mergeItem(a, b) {
    if (!a) return b; if (!b) return a;
    var seen = {}, last = (a.last || []).concat(b.last || []).filter(function(x) {
      var k = x.at + '|' + x.r + '|' + x.h; if (seen[k]) return false; seen[k] = 1; return true;
    }).sort(function(x, y) { return x.at < y.at ? -1 : 1; }).slice(-KEEP_LAST);
    return { n: Math.max(a.n || 0, b.n || 0), ok: !!(a.ok || b.ok), t: !!(a.t || b.t), last: last };
  }
  function mergeLog(a, b) {
    var o = JSON.parse(JSON.stringify(a || {}));
    Object.keys(b || {}).forEach(function(u) {
      Object.keys(b[u] || {}).forEach(function(act) {
        Object.keys(b[u][act] || {}).forEach(function(k) {
          var d = (o[u] = o[u] || {}), e = (d[act] = d[act] || {});
          e[k] = mergeItem(e[k], b[u][act][k]);
        });
      });
    });
    return o;
  }

  function emit() { listeners.forEach(function(f) { try { f(JSON.parse(JSON.stringify(cache.units))); } catch (e) {} }); }
  function ref() {
    return typeof db !== 'undefined' && db && student
      ? db.collection('students').doc(student.id).collection('progress').doc('magicE') : null;
  }

  /* 讀雲端 → 合併 → 有新東西才整份寫回 */
  function sync() {
    var r = ref();
    if (!r) return;
    if (flushing) { again = true; return; }   // 正在傳：傳完馬上再跑一次
    flushing = true; again = false;
    r.get().then(function(doc) {
      var remote = doc.exists ? doc.data() : {};
      var units = mergeUnits(remote.units, cache.units), log = mergeLog(remote.log, cache.log);
      var changed = JSON.stringify(units) !== JSON.stringify(cache.units);
      cache.units = units; cache.log = log;
      if (changed) emit();
      if (!cache.dirty) { writeLocal(); return; }
      return r.set({ units: units, log: log, passed: mePassedCount(units), lastStudied: new Date().toISOString() })
        .then(function() { cache.dirty = false; writeLocal(); });
    }).catch(function(e) {
      console.warn('魔法 e 紀錄暫存在這台裝置，稍後補傳', e && e.message);
      writeLocal();
    }).then(function() { flushing = false; if (again && cache.dirty) sync(); else schedule(); });
  }
  function schedule() {
    clearTimeout(timer);
    if (student && cache.dirty) timer = setTimeout(sync, 30000);
  }

  cache = readLocal();
  if (student) {
    (function wait() {
      if (typeof db === 'undefined' || !db) { setTimeout(wait, 200); return; }
      sync();
    })();
    window.addEventListener('online', sync);
  }

  return {
    isGuest: function() { return !student; },
    prog: function() { return JSON.parse(JSON.stringify(cache.units)); },
    onChange: function(f) { listeners.push(f); },

    /* 通過紀錄變了（game.js 的 keep()） */
    save: function(prog) {
      cache.units = mergeUnits(cache.units, prog);
      cache.dirty = !!student;
      writeLocal();
      sync();
    },

    /* 一次作答：rec = { ok, h:電腦聽到的英文, r:結果, teacher:老師按「說對了」（不算一次錄音） } */
    attempt: function(unit, act, key, rec) {
      if (!student) return;
      var u = (cache.log[unit] = cache.log[unit] || {}), a = (u[act] = u[act] || {});
      var e = a[key] || { n: 0, ok: false, t: false, last: [] };
      if (!rec.teacher) e.n = (e.n || 0) + 1;
      if (rec.ok) e.ok = true;
      if (rec.teacher) e.t = true;
      e.last = (e.last || []).concat([{ at: new Date().toISOString(), ok: !!rec.ok, h: String(rec.h || '').slice(0, 80), r: String(rec.r || '').slice(0, 60) }]).slice(-KEEP_LAST);
      a[key] = e;
      cache.dirty = true;
      writeLocal();
      clearTimeout(timer); timer = setTimeout(sync, 1500);   // 連續作答時合併成一次上傳
    }
  };
})();
