/* shop3d.js — 加減趣「小超市」3D 收銀台（Three.js，選到小超市才載入）
 *
 * 場景：收銀員的視角，前面是櫃台（輸送帶、掃描器、收銀機螢幕、錢櫃、兩個錢盤），櫃台後面站著客人。
 * 模型都用 Three.js 基本形狀組出來（不載入外部模型檔）；錢幣、鈔票的圖借用換算趣的 assets。
 * 作答全部在場景裡：點商品掃描、點錢櫃的錢找零、點盤子裡的錢拿回、按櫃台上的「找好了」；判定在 addsub.js。
 *
 * 基礎數感（numsense.js）位值的「小超市找錢」也載入這個檔；使用的頁面要有全域的 moneySplit(n)。
 * 給 addsub.js 用的介面（全部掛在 Shop3D 上）：
 *   load() → Promise       載入 three.min.js
 *   supported()            瀏覽器能不能跑 WebGL（不能就用 2D 版）
 *   mount(el)              把畫布放進 el 並開始畫
 *   setDenoms(list)        錢櫃裡有哪些錢
 *   arrive(q) → Promise    換客人：客人走進來、商品放上輸送帶
 *   scan(i, fast) → Promise  第 i 樣商品滑過掃描器
 *   pay(q) → Promise       商品裝袋、客人把錢放到「客人付的錢」盤子
 *   openDrawer() / give(d) / take(d) / setChange(list)   找零
 *   trayTotal(n)           找零盤前面的「已拿 n 元」牌子（0／null 收起來）
 *   okEnabled(on)          「找好了」按鈕亮／暗
 *   say(text, mood)        客人說話（對話框）；mood 'angry' 生氣變臉、'happy' 點頭
 *   leave() → Promise      零錢交給客人、客人離開
 *   screen(lines)          收銀機螢幕：[[名稱, 金額], …]
 *   onTap                  function({kind:'item', i} | {kind:'slot', d} | {kind:'tray', d} | {kind:'ok'})
 */
'use strict';

var Shop3D = (function() {
  var THREE_SRC = 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.min.js';
  var MONEY_DIR = '../convert/assets/';
  /* 3D 材質的顏色（WebGL 用數字色碼，沒辦法讀 CSS 變數） */
  var C = {
    floorA: 0xf3e6d3, floorB: 0xe6d3ba, wall: 0xfdf3e3, shelf: 0xb9875a, counter: 0xc98f5a, counterTop: 0xf4ead9,
    belt: 0x2e3440, rail: 0x9aa3ad, glass: 0x1f2a36, laser: 0xff2a2a, reg: 0x3b4652, screen: 0x0f5e57,
    drawer: 0x59636e, slot: 0x3d454e, tray: 0xdfe5ea, skin: 0xffd8b5, cheek: 0xff9e9e, eye: 0x222222,
    copper: 0xb8794a, silver: 0xc9ccd1, gold: 0xd8b23a, paper: 0xffffff
  };
  var COIN_R = { 1: 0.044, 5: 0.049, 10: 0.055, 50: 0.06 };   // 比真的大一些，畫面上才看得清楚
  var CUSTOMER_LOOKS = [
    { shirt: 0x4a90d9, hair: 0x3b2a1e, style: 'short', h: 0.92 },
    { shirt: 0xff7aa8, hair: 0x2b1d14, style: 'pony', h: 0.9 },
    { shirt: 0x27ae60, hair: 0x5a3a22, style: 'short', h: 0.95 },
    { shirt: 0xf39c12, hair: 0x1e1410, style: 'long', h: 1.0 },
    { shirt: 0x8e44ad, hair: 0x3b2a1e, style: 'short', h: 1.02 },
    { shirt: 0x16a085, hair: 0xd9d9d9, style: 'bun', h: 0.97, glasses: true },
    { shirt: 0x7f8c8d, hair: 0xcfcfcf, style: 'short', h: 1.0, glasses: true }
  ];

  var T = null, R, scene, cam, stage, ray, texLoader, okBtn, okCap, bubble = null, arrow = null, arrowTarget = null, arrowLabels = {};
  var tweens = [], gen = 0, raf = 0, lastNow = 0, beltRun = 0;
  var beltTex, laser, screenCtx, screenTex, drawerG, slotG, slotPos = {}, denoms = [1, 5, 10];
  var cust = null, items = [], paid = [], change = [], moneyTex = {}, matCache = {};
  var TRAY_PAID = { x: -0.42, z: -0.3, w: 0.4 }, TRAY_CHANGE = { x: 0.28, z: -0.3, w: 0.44 }, TOP = 0.95;
  var BELT_X = [-0.76, -0.45], SCAN_X = -0.14, BAG_X = [0.22, 0.48];
  var api = { onTap: null };

  /* ── 載入／支援 ── */
  var _loading = null;
  api.load = function() {
    if (window.THREE) return Promise.resolve();
    if (_loading) return _loading;
    _loading = new Promise(function(res, rej) {
      var s = document.createElement('script');
      s.src = THREE_SRC; s.onload = res;
      s.onerror = function() { _loading = null; rej(new Error('three.js 載入失敗')); };
      document.head.appendChild(s);
    });
    return _loading;
  };
  api.supported = function() {
    if (!window.THREE) return false;
    try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  };

  /* ── 小工具 ── */
  function ease(s) { return s < 0.5 ? 2 * s * s : 1 - Math.pow(-2 * s + 2, 2) / 2; }
  function tween(ms, fn) {
    return new Promise(function(res) { tweens.push({ t0: performance.now(), ms: ms, fn: fn, res: res, gen: gen }); });
  }
  function wait(ms) { return tween(ms, function() {}); }
  function std(color, o) {
    var key = color + JSON.stringify(o || {});
    if (!matCache[key]) matCache[key] = new T.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.65 }, o || {}));
    return matCache[key];
  }
  function mesh(geo, mat, x, y, z, parent) {
    var m = new T.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  }
  function canvasTex(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var ctx = c.getContext('2d'); draw(ctx, w, h);
    var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    t._ctx = ctx;
    return t;
  }
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  var EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  var TEXT_FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
  /* 包裝上印的圖案：底色＋大大的 emoji＋品名 */
  function labelTex(icon, name, bg, fg) {
    return canvasTex(256, 256, function(ctx) {
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = 'rgba(255,255,255,.85)'; rrect(ctx, 22, 22, 212, 212, 30); ctx.fill();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '120px ' + EMOJI_FONT; ctx.fillText(icon, 128, 112);
      ctx.fillStyle = fg || '#333'; ctx.font = '900 40px ' + TEXT_FONT; ctx.fillText(name, 128, 205);
    });
  }
  function priceSprite(n) {
    var tex = canvasTex(256, 128, function(ctx) {
      ctx.fillStyle = '#ffffff'; rrect(ctx, 6, 6, 244, 116, 26); ctx.fill();
      ctx.lineWidth = 8; ctx.strokeStyle = '#4a90d9'; ctx.stroke();
      ctx.fillStyle = '#1f4f80'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 64px "Courier New",' + TEXT_FONT; ctx.fillText(n + ' 元', 128, 68);
    });
    var sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false }));
    sp.scale.set(0.24, 0.12, 1); sp.renderOrder = 10;
    return sp;
  }

  /* ── 商品（每種長得不一樣；沒有特別造型的就是印了圖案的盒子） ── */
  function box(g, w, h, d, color, label, onTop) {
    var side = std(color), lm = new T.MeshStandardMaterial({ map: label, roughness: 0.6 });
    var mats = [side, side, onTop ? lm : side, side, lm, side];
    return mesh(new T.BoxGeometry(w, h, d), mats, 0, h / 2, 0, g);
  }
  function buildItem(it) {
    var g = new T.Group(), h = 0.1, s = it.shape, L = function(bg) { return labelTex(it.icon, it.name, bg); };
    if (s === 'apple' || s === 'orange') {
      var col = s === 'apple' ? 0xd92b2b : 0xff8c1a, ball = mesh(new T.SphereGeometry(0.075, 24, 18), std(col, { roughness: 0.4 }), 0, 0.07, 0, g);
      ball.scale.y = s === 'apple' ? 0.9 : 0.95;
      mesh(new T.CylinderGeometry(0.006, 0.006, 0.04), std(0x6b4423), 0, 0.15, 0, g);
      var leaf = mesh(new T.SphereGeometry(0.025, 10, 8), std(0x3fa34d), 0.022, 0.15, 0, g); leaf.scale.set(1, 0.3, 0.55);
      h = 0.16;
    } else if (s === 'pencil') {
      var p = mesh(new T.CylinderGeometry(0.02, 0.02, 0.24, 6), std(0xf6c71c), 0, 0.02, 0, g); p.rotation.z = Math.PI / 2;
      var tip = mesh(new T.ConeGeometry(0.02, 0.05, 6), std(0xe8c79b), 0.145, 0.02, 0, g); tip.rotation.z = -Math.PI / 2;
      var er = mesh(new T.CylinderGeometry(0.02, 0.02, 0.03, 12), std(0xff9eb5), -0.135, 0.02, 0, g); er.rotation.z = Math.PI / 2;
      h = 0.05;
    } else if (s === 'lolly') {
      var disc = mesh(new T.CylinderGeometry(0.07, 0.07, 0.025, 28), [std(0xff5fa0), new T.MeshStandardMaterial({ map: swirlTex() }), std(0xff5fa0)], 0.03, 0.02, 0, g);
      var stick = mesh(new T.CylinderGeometry(0.007, 0.007, 0.14), std(0xffffff), -0.1, 0.01, 0, g); stick.rotation.z = Math.PI / 2;
      h = 0.04;
    } else if (s === 'ruler') {
      box(g, 0.3, 0.012, 0.06, 0x9fd3f0, rulerTex(), true); h = 0.02;
    } else if (s === 'juice' || s === 'milk') {
      var milk = s === 'milk', w = milk ? 0.09 : 0.08, bh = milk ? 0.19 : 0.15;
      box(g, w, bh, w * 0.8, milk ? 0xffffff : 0xffb347, L(milk ? '#5aa9e6' : '#ff9f1c'));
      if (milk) {
        var roof = mesh(new T.CylinderGeometry(0.001, w * 0.72, 0.05, 4, 1), std(0xffffff), 0, bh + 0.025, 0, g);
        roof.rotation.y = Math.PI / 4; roof.scale.z = 0.8;
        h = bh + 0.05;
      } else {
        var straw = mesh(new T.CylinderGeometry(0.005, 0.005, 0.07), std(0xffffff), 0.02, bh + 0.03, 0, g); straw.rotation.z = 0.25;
        h = bh + 0.06;
      }
    } else if (s === 'bread') {
      var loaf = mesh(new T.CapsuleGeometry(0.065, 0.13, 8, 16), std(0xd9a066, { roughness: 0.8 }), 0, 0.06, 0, g);
      loaf.rotation.z = Math.PI / 2; loaf.scale.set(0.95, 1, 0.85);
      h = 0.12;
    } else if (s === 'onigiri') {
      var sh = new T.Shape(); sh.moveTo(-0.08, 0); sh.quadraticCurveTo(0, 0.2, 0.08, 0); sh.quadraticCurveTo(0, -0.02, -0.08, 0);
      var ex = new T.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 });
      mesh(ex, std(0xfdfdfd, { roughness: 0.9 }), 0, 0.012, -0.025, g);
      mesh(new T.BoxGeometry(0.06, 0.05, 0.08), std(0x1d3b2a), 0, 0.035, 0, g);
      h = 0.13;
    } else if (s === 'icecream') {
      mesh(new T.CylinderGeometry(0.055, 0.04, 0.07, 20), std(0xffffff), 0, 0.035, 0, g);
      mesh(new T.SphereGeometry(0.055, 20, 14), std(0xffb6d0, { roughness: 0.8 }), 0, 0.085, 0, g);
      h = 0.15;
    } else if (s === 'cake') {
      mesh(new T.CylinderGeometry(0.09, 0.09, 0.07, 28), std(0xfff3dc), 0, 0.035, 0, g);
      mesh(new T.CylinderGeometry(0.092, 0.092, 0.015, 28), std(0xff8fb1), 0, 0.075, 0, g);
      mesh(new T.SphereGeometry(0.022, 12, 10), std(0xe0202b), 0, 0.1, 0, g);
      h = 0.12;
    } else if (s === 'teddy') {
      var fur = std(0xa9713d, { roughness: 0.95 }), lt = std(0xe8c08f, { roughness: 0.95 });
      mesh(new T.SphereGeometry(0.075, 18, 14), fur, 0, 0.075, 0, g);
      mesh(new T.SphereGeometry(0.06, 18, 14), fur, 0, 0.18, 0.01, g);
      mesh(new T.SphereGeometry(0.022, 10, 8), fur, -0.045, 0.23, 0, g);
      mesh(new T.SphereGeometry(0.022, 10, 8), fur, 0.045, 0.23, 0, g);
      mesh(new T.SphereGeometry(0.025, 10, 8), lt, 0, 0.17, 0.06, g);
      mesh(new T.SphereGeometry(0.008, 8, 6), std(C.eye), -0.022, 0.195, 0.055, g);
      mesh(new T.SphereGeometry(0.008, 8, 6), std(C.eye), 0.022, 0.195, 0.055, g);
      h = 0.26;
    } else if (s === 'ball') {
      mesh(new T.SphereGeometry(0.1, 28, 20), new T.MeshStandardMaterial({ map: ballTex(), roughness: 0.5 }), 0, 0.1, 0, g);
      h = 0.2;
    } else if (s === 'umbrella') {
      var cl = mesh(new T.CylinderGeometry(0.035, 0.012, 0.28, 8), std(0x2f7dd1), 0, 0.035, 0, g); cl.rotation.z = Math.PI / 2;
      var hd = mesh(new T.TorusGeometry(0.035, 0.008, 8, 16, Math.PI), std(0x5b3a1e), -0.17, 0.035, 0, g); hd.rotation.y = Math.PI / 2;
      h = 0.08;
    } else if (s === 'bag') {
      box(g, 0.24, 0.26, 0.11, 0xd94040, L('#d94040'));
      mesh(new T.BoxGeometry(0.245, 0.11, 0.115), std(0xa82d2d), 0, 0.21, 0.002, g);
      mesh(new T.TorusGeometry(0.04, 0.008, 8, 16, Math.PI), std(0x333333), 0, 0.26, 0, g);
      h = 0.32;
    } else {
      /* 盒子類：尺寸、顏色、圖案印在正面或上面（扁的東西印上面才看得到） */
      var B = {
        candy: [0.16, 0.07, 0.11, 0xff7eb3, '#ff7eb3'], egg: [0.21, 0.07, 0.12, 0xd8c9a8, '#c9b48a'],
        notebook: [0.2, 0.02, 0.26, 0x6fb1e8, '#6fb1e8', 1], crayon: [0.2, 0.04, 0.14, 0xffd23f, '#ffb400', 1],
        cookie: [0.2, 0.07, 0.14, 0x9b6b43, '#b07a4f'], shoe: [0.3, 0.12, 0.18, 0xff8a3d, '#ff8a3d'],
        book: [0.22, 0.04, 0.28, 0x7b68ee, '#7b68ee', 1], puzzle: [0.26, 0.06, 0.2, 0x2ecc71, '#27ae60', 1],
        paint: [0.24, 0.03, 0.13, 0x3498db, '#2c82c9', 1]
      }[s] || [0.16, 0.08, 0.12, 0xcccccc, '#999999'];
      box(g, B[0], B[1], B[2], B[3], L(B[4]), !!B[5]);
      h = B[1];
    }
    g.userData.h = h;
    return g;
  }
  function swirlTex() {
    return canvasTex(128, 128, function(ctx) {
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#ff3d8b'; ctx.lineWidth = 12; ctx.beginPath();
      for (var a = 0; a < 18; a += 0.1) { var r = a * 3.4; ctx.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
      ctx.stroke();
    });
  }
  function rulerTex() {
    return canvasTex(512, 64, function(ctx) {
      ctx.fillStyle = '#bfe3f7'; ctx.fillRect(0, 0, 512, 64); ctx.fillStyle = '#245';
      for (var i = 0; i <= 30; i++) ctx.fillRect(10 + i * 16, 0, 2, i % 5 ? 14 : 26);
    });
  }
  function ballTex() {
    return canvasTex(256, 128, function(ctx) {
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 256, 128); ctx.fillStyle = '#222';
      [[32, 30], [96, 70], [160, 30], [224, 70], [64, 110], [192, 110], [128, 4]].forEach(function(p) {
        ctx.beginPath();
        for (var k = 0; k < 5; k++) { var a = k / 5 * Math.PI * 2 - Math.PI / 2; ctx.lineTo(p[0] + Math.cos(a) * 15, p[1] + Math.sin(a) * 15); }
        ctx.fill();
      });
    });
  }

  /* ── 錢 ── */
  function moneyMat(d) {
    if (!moneyTex[d]) {
      moneyTex[d] = texLoader.load(MONEY_DIR + d + '.png');
      moneyTex[d].colorSpace = T.SRGBColorSpace; moneyTex[d].anisotropy = 4;
    }
    return moneyTex[d];
  }
  function moneyMesh(d) {
    var m;
    if (d >= 100) {
      var face = new T.MeshStandardMaterial({ map: moneyMat(d), roughness: 0.85 }), edge = std(C.paper);
      m = new T.Mesh(new T.BoxGeometry(0.2, 0.002, 0.1), [edge, edge, face, edge, edge, edge]);
    } else {
      var r = COIN_R[d], rim = std(d === 1 ? C.copper : d === 50 ? C.gold : C.silver, { metalness: 0.6, roughness: 0.35 });
      var top = new T.MeshStandardMaterial({ map: moneyMat(d), metalness: 0.3, roughness: 0.4, transparent: true });
      m = new T.Mesh(new T.CylinderGeometry(r, r, 0.007, 32), [rim, top, rim]);
    }
    m.castShadow = true; m.receiveShadow = true;
    m.userData.d = d;
    return m;
  }
  function thick(d) { return d >= 100 ? 0.0024 : 0.0072; }
  /* 盤子上的錢：同一種錢疊成一疊，大的放左邊；疊數多就把間距縮小。
     找零盤每種錢的位置固定（照錢櫃裡有的錢排好），放新的錢時已經放好的錢不會跟著移動；
     錢櫃有鈔票時，鈔票排後面一排、硬幣排前面一排 */
  function pileTargets(list, tray) {
    var ds = [], cnt = {};
    if (tray === TRAY_CHANGE) denoms.forEach(function(d) { cnt[d] = 0; ds.push(d); });
    list.forEach(function(m) { var d = m.userData.d; if (cnt[d] === undefined) { cnt[d] = 0; ds.push(d); } });
    ds.sort(function(a, b) { return b - a; });
    var bills = ds.filter(function(d) { return d >= 100; }), coins = ds.filter(function(d) { return d < 100; });
    var rows = tray === TRAY_CHANGE && bills.length && coins.length ? [[bills, -0.065], [coins, 0.065]] : [[ds, 0]];
    var cx = {}, cz = {};
    rows.forEach(function(r) {
      var widths = r[0].map(function(d) { return d >= 100 ? 0.22 : COIN_R[d] * 2 + 0.025; });
      var W = widths.reduce(function(a, b) { return a + b; }, 0), k = Math.min(1, tray.w / W), x = tray.x - W * k / 2;
      r[0].forEach(function(d, i) { cx[d] = x + widths[i] * k / 2; cz[d] = tray.z + r[1]; x += widths[i] * k; });
    });
    return list.map(function(m) {
      var d = m.userData.d, n = cnt[d]++;
      return { x: cx[d] + Math.sin(n * 2.3) * 0.004, y: TOP + 0.012 + thick(d) * (n + 0.5), z: cz[d] + Math.cos(n * 1.7) * 0.004, ry: d >= 100 ? Math.sin(n * 1.3) * 0.12 : n * 0.7 };
    });
  }
  function arrange(list, tray, ms) {
    var tg = pileTargets(list, tray);
    return Promise.all(list.map(function(m, i) {
      if (m.userData.flying) return null;
      var a = m.position.clone(), b = tg[i], ry0 = m.rotation.y;
      if (a.distanceTo(new T.Vector3(b.x, b.y, b.z)) < 0.001) return null;
      return tween(ms || 200, function(s) {
        m.position.set(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s, a.z + (b.z - a.z) * s);
        m.rotation.y = ry0 + (b.ry - ry0) * s;
      });
    }));
  }
  function fly(m, from, to, ms, arc, spin) {
    m.userData.flying = true;
    return tween(ms, function(s) {
      m.position.set(from.x + (to.x - from.x) * s, from.y + (to.y - from.y) * s + Math.sin(s * Math.PI) * arc, from.z + (to.z - from.z) * s);
      if (spin) m.rotation.x = s * Math.PI * 2;
    }).then(function() { m.userData.flying = false; m.rotation.x = 0; });
  }
  function clink() { try { playTone(2400, 'triangle', 0.05, 0.06); playTone(3100, 'triangle', 0.04, 0.04, 0.03); } catch (e) {} }
  function beep() { try { playTone(1750, 'square', 0.09, 0.05); } catch (e) {} }

  /* ── 客人 ── */
  function buildCustomer() {
    var look = CUSTOMER_LOOKS[Math.floor(Math.random() * CUSTOMER_LOOKS.length)];
    var g = new T.Group(), shirt = std(look.shirt), skin = std(C.skin, { roughness: 0.8 }), hair = std(look.hair, { roughness: 0.9 });
    var pants = std(0x34495e);
    function limb(len, r, mat, x, y) {
      var pivot = new T.Group(); pivot.position.set(x, y, 0); g.add(pivot);
      mesh(new T.CapsuleGeometry(r, len, 6, 10), mat, 0, -len / 2 - r, 0, pivot);
      return pivot;
    }
    var legL = limb(0.36, 0.055, pants, -0.07, 0.5), legR = limb(0.36, 0.055, pants, 0.07, 0.5);
    var body = mesh(new T.CylinderGeometry(0.15, 0.18, 0.46, 18), shirt, 0, 0.74, 0, g);
    var armL = limb(0.3, 0.042, shirt, -0.2, 0.94), armR = limb(0.3, 0.042, shirt, 0.2, 0.94);
    var handR = mesh(new T.SphereGeometry(0.045, 12, 10), skin, 0, -0.4, 0, armR);
    mesh(new T.SphereGeometry(0.045, 12, 10), skin, 0, -0.4, 0, armL);
    var head = new T.Group(); head.position.set(0, 1.13, 0); g.add(head);
    var face = new T.MeshStandardMaterial({ color: C.skin, roughness: 0.8 });   // 每個客人自己一份，生氣時臉會變紅
    mesh(new T.SphereGeometry(0.17, 24, 18), face, 0, 0, 0, head);
    var brows = [-1, 1].map(function(sx) {
      var b = mesh(new T.BoxGeometry(0.065, 0.014, 0.012), std(C.eye), sx * 0.06, 0.075, 0.152, head);
      b.rotation.z = sx * 0.45; b.visible = false;
      return b;
    });
    var cap = mesh(new T.SphereGeometry(0.178, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, 0, 0.01, -0.012, head);
    cap.rotation.x = -0.25;
    if (look.style === 'pony') { var pt = mesh(new T.SphereGeometry(0.06, 12, 10), hair, 0, 0.02, -0.19, head); pt.scale.set(1, 1.6, 1); }
    if (look.style === 'long') mesh(new T.BoxGeometry(0.3, 0.26, 0.08), hair, 0, -0.1, -0.12, head);
    if (look.style === 'bun') mesh(new T.SphereGeometry(0.065, 12, 10), hair, 0, 0.17, -0.07, head);
    var eyes = [];
    [-0.06, 0.06].forEach(function(x) {
      var e = mesh(new T.SphereGeometry(0.022, 12, 10), std(C.eye, { roughness: 0.3 }), x, 0.02, 0.152, head); e.scale.z = 0.5; eyes.push(e);
      var ck = mesh(new T.SphereGeometry(0.026, 10, 8), std(C.cheek, { roughness: 1 }), x * 1.45, -0.04, 0.14, head); ck.scale.set(1, 0.6, 0.3);
    });
    var smile = mesh(new T.TorusGeometry(0.04, 0.008, 8, 16, Math.PI), std(0xb03a3a), 0, -0.035, 0.158, head);
    smile.rotation.z = Math.PI;
    if (look.glasses) [-0.06, 0.06].forEach(function(x) { mesh(new T.TorusGeometry(0.032, 0.004, 8, 20), std(0x555555), x, 0.02, 0.165, head); });
    g.scale.setScalar(look.h * 1.12);
    g.userData = { legL: legL, legR: legR, armL: armL, armR: armR, head: head, body: body, eyes: eyes, handR: handR, blink: 2 + Math.random() * 3, walk: 0,
                   face: face, brows: brows, smile: smile };
    return g;
  }
  function handPos() {
    var v = new T.Vector3(); cust.userData.handR.getWorldPosition(v); return v;
  }
  function walk(toX, ms) {
    var u = cust.userData, x0 = cust.position.x;
    u.walking = true;
    return tween(ms, function(s, raw) {
      cust.position.x = x0 + (toX - x0) * raw;
      var ph = raw * ms / 1000 * 9;
      cust.position.y = Math.abs(Math.sin(ph)) * 0.025;
      u.legL.rotation.x = Math.sin(ph) * 0.5; u.legR.rotation.x = -Math.sin(ph) * 0.5;
      u.armL.rotation.x = -Math.sin(ph) * 0.4; u.armR.rotation.x = Math.sin(ph) * 0.4;
      cust.rotation.y = (toX > x0 ? 1 : -1) * Math.PI / 2 * Math.sin(Math.min(1, raw * 6, (1 - raw) * 6) * Math.PI / 2);
    }).then(function() {
      u.walking = false; cust.position.y = 0; cust.rotation.y = 0;
      u.legL.rotation.x = u.legR.rotation.x = u.armL.rotation.x = u.armR.rotation.x = 0;
    });
  }
  function reach(to, ms) {
    var a = cust.userData.armR, r0 = a.rotation.x;
    return tween(ms || 300, function(s) { a.rotation.x = r0 + (to - r0) * s; });
  }

  /* ── 場景 ── */
  function build() {
    T = window.THREE;
    scene = new T.Scene();
    scene.background = new T.Color(C.wall);
    scene.fog = new T.Fog(C.wall, 5, 9);
    cam = new T.PerspectiveCamera(42, 1.6, 0.1, 30);
    cam.position.set(0, 2.25, 1.4); cam.lookAt(0, 0.9, -0.26);
    R = new T.WebGLRenderer({ antialias: true });
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    R.outputColorSpace = T.SRGBColorSpace;
    R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    R.domElement.className = 's3-canvas';
    R.domElement.addEventListener('pointerdown', onPointer);
    ray = new T.Raycaster(); texLoader = new T.TextureLoader();

    scene.add(new T.HemisphereLight(0xfff7ea, 0x9c8a74, 1.6));
    var sun = new T.DirectionalLight(0xffffff, 2.2);
    sun.position.set(1.6, 3.6, 2.2); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0005;
    var sc = sun.shadow.camera; sc.left = -2.2; sc.right = 2.2; sc.top = 2.2; sc.bottom = -2.2; sc.near = 0.5; sc.far = 8;
    scene.add(sun);

    /* 地板、後面的牆和貨架 */
    var floorTex = canvasTex(256, 256, function(ctx) {
      for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { ctx.fillStyle = (i + j) % 2 ? '#f3e6d3' : '#e6d3ba'; ctx.fillRect(i * 64, j * 64, 64, 64); }
    });
    floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping; floorTex.repeat.set(6, 6);
    var floor = mesh(new T.PlaneGeometry(14, 14), new T.MeshStandardMaterial({ map: floorTex, roughness: 0.9 }), 0, 0, 0, scene);
    floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
    mesh(new T.PlaneGeometry(14, 4), std(C.wall, { roughness: 1 }), 0, 2, -2.4, scene).castShadow = false;
    var prod = [0xff6b6b, 0xffd93d, 0x6bcB77, 0x4d96ff, 0xff9f45, 0xc77dff, 0x5fd3d3, 0xf8a5c2];
    for (var row = 0; row < 3; row++) {
      var y = 0.45 + row * 0.55;
      mesh(new T.BoxGeometry(5.2, 0.04, 0.4), std(C.shelf), 0, y, -2.2, scene);
      for (var x = -2.5; x < 2.5;) {
        var w = 0.12 + ((x * 7 + row * 3) % 1 + 1) % 1 * 0.14, hh = 0.14 + ((x * 13 + row) % 1 + 1) % 1 * 0.22;
        mesh(new T.BoxGeometry(w, hh, 0.22), std(prod[Math.floor(Math.abs(x * 11 + row * 5)) % prod.length]), x + w / 2, y + 0.02 + hh / 2, -2.18, scene);
        x += w + 0.03;
      }
    }

    /* 櫃台 */
    mesh(new T.BoxGeometry(3.4, TOP - 0.03, 0.9), std(C.counter), 0.1, (TOP - 0.03) / 2, 0, scene);
    mesh(new T.BoxGeometry(3.5, 0.04, 0.98), std(C.counterTop, { roughness: 0.5 }), 0.1, TOP - 0.02, 0, scene);
    /* 輸送帶（帶子上的紋路會跟著動） */
    beltTex = canvasTex(64, 64, function(ctx) { ctx.fillStyle = '#2e3440'; ctx.fillRect(0, 0, 64, 64); ctx.fillStyle = '#3d4554'; ctx.fillRect(0, 0, 10, 64); });
    beltTex.wrapS = beltTex.wrapT = T.RepeatWrapping; beltTex.repeat.set(9, 1);
    mesh(new T.BoxGeometry(0.82, 0.012, 0.36), new T.MeshStandardMaterial({ map: beltTex, roughness: 0.8 }), -0.69, TOP + 0.006, 0.02, scene);
    [-0.17, 0.21].forEach(function(z) { mesh(new T.BoxGeometry(0.84, 0.035, 0.025), std(C.rail, { metalness: 0.6, roughness: 0.3 }), -0.69, TOP + 0.017, z, scene); });
    /* 掃描器：玻璃板＋紅色雷射線 */
    mesh(new T.BoxGeometry(0.3, 0.01, 0.3), std(C.glass, { metalness: 0.4, roughness: 0.15 }), SCAN_X, TOP + 0.005, 0.02, scene);
    laser = mesh(new T.BoxGeometry(0.008, 0.002, 0.26), new T.MeshBasicMaterial({ color: C.laser, transparent: true, opacity: 0.7 }), SCAN_X, TOP + 0.012, 0.02, scene);
    laser.castShadow = false;
    /* 收銀機螢幕 */
    mesh(new T.CylinderGeometry(0.02, 0.03, 0.3), std(C.reg), 0.74, TOP + 0.15, -0.34, scene);
    var scr = new T.Group(); scr.position.set(0.74, TOP + 0.46, -0.32); scr.rotation.set(-0.35, -0.22, 0); scr.scale.setScalar(1.3); scene.add(scr);
    mesh(new T.BoxGeometry(0.5, 0.34, 0.04), std(C.reg), 0, 0, 0, scr);
    screenTex = canvasTex(512, 340, function() {}); screenCtx = screenTex._ctx;
    var face = new T.Mesh(new T.PlaneGeometry(0.46, 0.3), new T.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
    face.position.z = 0.021; scr.add(face);
    api.screen([]);
    /* 錢盤和牌子 */
    [[TRAY_PAID, '客人付的錢'], [TRAY_CHANGE, '找給客人']].forEach(function(t) {
      mesh(new T.BoxGeometry(t[0].w + 0.04, 0.012, 0.26), std(C.tray, { metalness: 0.2, roughness: 0.4 }), t[0].x, TOP + 0.006, t[0].z, scene);
      var sign = new T.Mesh(new T.PlaneGeometry(0.26, 0.065), new T.MeshBasicMaterial({ map: canvasTex(256, 64, function(ctx) {
        ctx.fillStyle = '#ffffff'; rrect(ctx, 2, 2, 252, 60, 14); ctx.fill();
        ctx.fillStyle = '#2d6fa8'; ctx.font = '900 36px ' + TEXT_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t[1], 128, 34);
      }), toneMapped: false }));
      sign.position.set(t[0].x, TOP + 0.05, t[0].z - 0.15); sign.rotation.x = -0.35; scene.add(sign);
    });
    /* 錢櫃（上蓋可以掀開） */
    drawerG = new T.Group(); drawerG.position.set(0.5, TOP, 0.26); scene.add(drawerG);
    mesh(new T.BoxGeometry(0.8, 0.07, 0.32), std(C.drawer, { metalness: 0.3, roughness: 0.5 }), 0, 0.035, 0, drawerG);
    slotG = new T.Group(); slotG.position.y = 0.072; drawerG.add(slotG);
    buildSlots();
    /* 「找好了」按鈕：櫃台上一顆綠色大按鈕 */
    okBtn = new T.Group(); okBtn.position.set(-0.2, TOP, 0.33); scene.add(okBtn);
    mesh(new T.CylinderGeometry(0.11, 0.12, 0.03, 32), std(C.reg, { metalness: 0.3, roughness: 0.4 }), 0, 0.015, 0, okBtn);
    var okTex = canvasTex(256, 256, function(ctx) {
      ctx.fillStyle = '#27ae60'; ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 64px ' + TEXT_FONT; ctx.fillText('找好了', 128, 132);
    });
    okCap = mesh(new T.CylinderGeometry(0.092, 0.092, 0.04, 32), [std(0x1e8449), new T.MeshStandardMaterial({ map: okTex, roughness: 0.4 }), std(0x1e8449)], 0, 0.05, 0, okBtn);
    okCap.rotation.y = Math.PI / 2;
    okBtn.traverse(function(o) { o.userData.tap = { kind: 'ok' }; });
    api.okEnabled(false);
  }

  function buildSlots() {
    while (slotG.children.length) slotG.remove(slotG.children[0]);
    slotPos = {};
    var n = denoms.length, w = 0.76 / n;
    denoms.forEach(function(d, i) {
      var x = -0.38 + w * (i + 0.5);
      var tray = mesh(new T.BoxGeometry(w - 0.012, 0.004, 0.28), std(C.slot), x, 0, 0, slotG);
      tray.userData.tap = { kind: 'slot', d: d };
      var stack = d >= 100 ? 4 : 3;
      for (var k = 0; k < stack; k++) {
        var m = moneyMesh(d); m.userData.tap = { kind: 'slot', d: d };
        if (d >= 100) m.rotation.y = Math.PI / 2;   // 鈔票直放，窄格子也放得下
        m.position.set(x, 0.004 + thick(d) * (k + 0.5), 0.02 + k * 0.004);
        slotG.add(m);
      }
      slotPos[d] = new T.Vector3(x, 0, 0);
    });
    updateSlotPos();
  }
  /* slotPos：每一格在世界座標的位置（錢從這裡飛出去／飛回來） */
  function updateSlotPos() {
    var w = 0.76 / denoms.length;
    denoms.forEach(function(d, i) { slotPos[d] = new T.Vector3(drawerG.position.x - 0.38 + w * (i + 0.5), TOP + 0.1, drawerG.position.z); });
  }

  /* ── 每一畫格 ── */
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!R.domElement.isConnected) { cancelAnimationFrame(raf); raf = 0; return; }
    var dt = Math.min(0.05, (now - (lastNow || now)) / 1000); lastNow = now;
    for (var i = tweens.length - 1; i >= 0; i--) {
      var tw = tweens[i];
      if (tw.gen !== gen) { tweens.splice(i, 1); continue; }
      var raw = Math.min(1, (now - tw.t0) / tw.ms);
      tw.fn(ease(raw), raw);
      if (raw >= 1) { tweens.splice(i, 1); tw.res(); }
    }
    if (beltRun > 0) beltTex.offset.x -= dt * 2.2;
    laser.material.opacity = 0.45 + Math.random() * 0.35;
    if (cust) {
      var u = cust.userData;
      if (!u.walking) u.body.scale.y = 1 + Math.sin(now / 600) * 0.012;
      u.blink -= dt;
      var closed = u.blink < 0 && u.blink > -0.12;
      u.eyes.forEach(function(e) { e.scale.y = closed ? 0.15 : 1; });
      if (u.blink < -0.12) u.blink = 2 + Math.random() * 3;
    }
    var w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    if (w !== R._w || h !== R._h) { R._w = w; R._h = h; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    if (bubble) keepBubbleInView();
    if (arrow) placeArrow(now);
    R.render(scene, cam);
  }

  api.mount = function(el) {
    if (!R) build();
    stage = el;
    if (R.domElement.parentNode !== el) el.appendChild(R.domElement);
    if (!raf) { lastNow = 0; raf = requestAnimationFrame(frame); }
  };
  api.setDenoms = function(list) {
    if (list.join() === denoms.join()) return;
    denoms = list.slice(); if (R) buildSlots();
  };

  /* ── 點擊：找最上面那個有 tap 標記的東西；點商品可以點偏一點 ── */
  var tapKinds = {};
  api.enableTap = function(kinds) { tapKinds = kinds || {}; };
  function onPointer(e) {
    if (!api.onTap) return;
    var rect = R.domElement.getBoundingClientRect();
    var ndc = new T.Vector2((e.clientX - rect.left) / rect.width * 2 - 1, -(e.clientY - rect.top) / rect.height * 2 + 1);
    ray.setFromCamera(ndc, cam);
    var hits = ray.intersectObjects(scene.children, true);
    for (var i = 0; i < hits.length; i++) {
      if (hits[i].object.userData.flying) continue;   // 還在飛的錢不能點（連點同一格時才不會點到剛飛出來的那個）
      for (var o = hits[i].object; o; o = o.parent) {
        var t = o.userData && o.userData.tap;
        if (t && t.kind === 'item' && items[t.i] && items[t.i].userData.scanned) break;   // 掃過的商品點不到，換下一個被點到的東西
        if (t && tapKinds[t.kind]) {
          e.preventDefault();
          if (t.kind === 'ok') tween(220, function(s, raw) { okCap.position.y = 0.05 - Math.sin(raw * Math.PI) * 0.018; });
          api.onTap(t); return;
        }
      }
    }
    if (tapKinds.item) {
      /* 沒點中：挑螢幕上最近（70px 內）還沒掃描的商品 */
      var best = null, bd = 70;
      items.forEach(function(it, k) {
        if (it.userData.scanned) return;
        var p = it.position.clone(); p.y += it.userData.h / 2; p.project(cam);
        var dx = (p.x + 1) / 2 * rect.width - (e.clientX - rect.left), dy = (1 - p.y) / 2 * rect.height - (e.clientY - rect.top);
        var dist = Math.hypot(dx, dy);
        if (dist < bd) { bd = dist; best = k; }
      });
      if (best !== null) { e.preventDefault(); api.onTap({ kind: 'item', i: best }); }
    }
  }
  /* 給自動測試用：某個東西在畫布上的位置（CSS px） */
  api.screenPos = function(kind, v) {
    var p;
    if (kind === 'item') { p = items[v].position.clone(); p.y += items[v].userData.h / 2; }
    else if (kind === 'slot') p = slotPos[v].clone().setY(TOP + 0.08);
    else if (kind === 'ok') p = okBtn.position.clone().setY(TOP + 0.07);
    else { var m = change.filter(function(c) { return c.userData.d === v; }).pop(); p = m.position.clone(); }
    p.project(cam);
    var r = R.domElement.getBoundingClientRect();
    return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
  };

  /* ── 收銀機螢幕 ── */
  api.screen = function(lines) {
    var ctx = screenCtx;
    ctx.fillStyle = '#0f5e57'; ctx.fillRect(0, 0, 512, 340);
    ctx.fillStyle = '#1b7a70'; ctx.fillRect(0, 0, 512, 54);
    ctx.fillStyle = '#d9fff6'; ctx.font = '900 34px ' + TEXT_FONT; ctx.textBaseline = 'middle';
    ctx.textAlign = 'left'; ctx.fillText('🛒 收銀機', 18, 29);
    lines.slice(-5).forEach(function(l, i) {
      var y = 88 + i * 56;
      ctx.fillStyle = l[2] ? '#ffe680' : '#ffffff';
      ctx.textAlign = 'left'; ctx.font = '900 38px ' + TEXT_FONT; ctx.fillText(l[0], 22, y);
      ctx.textAlign = 'right'; ctx.font = '700 44px "Courier New",monospace'; ctx.fillText(String(l[1]), 490, y);
    });
    screenTex.needsUpdate = true;
  };

  /* ── 流程動畫 ── */
  function clearAll() {
    if (!scene) return;
    gen++; tweens = []; beltRun = 0;
    if (cust) { scene.remove(cust); cust = null; }
    bubble = null;
    api.pointAt(null);
    items.concat(paid, change).forEach(function(o) { scene.remove(o); });
    items = []; paid = []; change = [];
    drawerG.position.z = 0.26;
    if (totalSp) totalSp.visible = false;
  }

  api.arrive = function(q) {
    clearAll();
    var my = gen;
    cust = buildCustomer(); cust.position.set(-2.8, 0, -0.68); scene.add(cust);
    q.items.forEach(function(it, i) {
      var g = buildItem(it); g.position.set(BELT_X[i] - 0.6, TOP + 0.6, 0.02); g.visible = false;
      g.traverse(function(o) { o.userData.tap = { kind: 'item', i: i }; });
      var tag = priceSprite(it.price); tag.position.y = g.userData.h + 0.09; g.add(tag);
      scene.add(g); items.push(g);
    });
    api.screen([]);
    return walk(-0.42, 1500).then(function() {
      if (my !== gen) return;
      /* 客人把東西一件一件放上輸送帶，輸送帶往前送 */
      return reach(-1.0, 250).then(function() {
        return Promise.all(items.map(function(g, i) {
          return wait(i * 260).then(function() {
            g.visible = true;
            var a = g.position.clone(), b = new T.Vector3(BELT_X[i] - 0.3, TOP + 0.012, 0.02);
            return tween(380, function(s) { g.position.set(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s + Math.sin(s * Math.PI) * 0.08, b.z); });
          });
        }));
      }).then(function() {
        reach(0, 250);
        beltRun++;
        return Promise.all(items.map(function(g, i) {
          var x0 = g.position.x;
          return tween(700, function(s) { g.position.x = x0 + (BELT_X[i] - x0) * s; });
        })).then(function() { beltRun--; });
      });
    });
  };

  api.scan = function(i, fast) {
    var g = items[i], my = gen;
    if (!g || g.userData.scanned) return Promise.resolve();
    g.userData.scanned = true;
    var x0 = g.position.x;
    beltRun++;
    var y0 = g.position.y;
    /* 拿起來越過前面的商品，放到掃描器上 */
    return tween(fast ? 300 : 500, function(s) {
      g.position.x = x0 + (SCAN_X - x0) * s; g.position.y = y0 + Math.sin(s * Math.PI) * 0.22;
    }).then(function() {
      beltRun--;
      if (my !== gen) return;
      beep();
      laser.scale.set(3, 1, 1);
      return wait(fast ? 150 : 250);
    }).then(function() {
      laser.scale.set(1, 1, 1);
      var bx = BAG_X[items.filter(function(o) { return o.userData.bagged; }).length] || BAG_X[1];
      g.userData.bagged = true;
      var a = g.position.clone();
      return tween(fast ? 300 : 450, function(s) { g.position.set(a.x + (bx - a.x) * s, a.y + Math.sin(s * Math.PI) * 0.03, a.z - 0.02 * s); });
    });
  };

  api.pay = function(q) {
    var my = gen;
    /* 商品裝進客人的袋子（飛到客人手上縮小不見） */
    return Promise.all(items.map(function(g, i) {
      return wait(i * 180).then(function() {
        var a = g.position.clone(), b = handPos();
        return tween(420, function(s) {
          g.position.set(a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s + Math.sin(s * Math.PI) * 0.15, a.z + (b.z - a.z) * s);
          g.scale.setScalar(1 - s * 0.85);
        }).then(function() { g.visible = false; });
      });
    })).then(function() {
      if (my !== gen) return;
      return reach(-1.15, 300);
    }).then(function() {
      if (my !== gen) return;
      var list = moneySplit(q.paid), tg;
      list.forEach(function(d) { var m = moneyMesh(d); m.visible = false; scene.add(m); paid.push(m); });
      tg = pileTargets(paid, TRAY_PAID);
      return Promise.all(paid.map(function(m, i) {
        return wait(i * 140).then(function() {
          m.visible = true;
          return fly(m, handPos(), new T.Vector3(tg[i].x, tg[i].y, tg[i].z), 320, 0.06).then(function() { m.rotation.y = tg[i].ry; clink(); });
        });
      }));
    }).then(function() { if (my === gen) return reach(0, 300); });
  };

  api.openDrawer = function() {
    /* 錢櫃沒有上蓋（蓋子會擋到後面的錢盤），改成整個往前滑出來 */
    var z0 = drawerG.position.z;
    try { playTone(520, 'triangle', 0.08, 0.08); playTone(780, 'triangle', 0.12, 0.08, 0.06); } catch (e) {}
    return tween(400, function(s) { drawerG.position.z = z0 + (0.34 - z0) * s; }).then(updateSlotPos);
  };

  api.give = function(d) {
    var m = moneyMesh(d); m.userData.tap = { kind: 'tray', d: d }; scene.add(m); change.push(m);
    var tg = pileTargets(change, TRAY_CHANGE), t = tg[change.length - 1];
    m.position.copy(slotPos[d]);
    arrange(change, TRAY_CHANGE);
    return fly(m, slotPos[d], new T.Vector3(t.x, t.y, t.z), 330, 0.12).then(function() { m.rotation.y = t.ry; clink(); arrange(change, TRAY_CHANGE, 120); });
  };
  api.take = function(d) {
    var idx = -1;
    for (var i = change.length - 1; i >= 0; i--) if (change[i].userData.d === d) { idx = i; break; }
    if (idx === -1) return Promise.resolve();
    var m = change.splice(idx, 1)[0];
    arrange(change, TRAY_CHANGE);
    return fly(m, m.position.clone(), slotPos[d] || slotPos[denoms[0]], 300, 0.1).then(function() { scene.remove(m); });
  };
  /* 直接擺成某一組（公布答案用） */
  api.setChange = function(list) {
    change.forEach(function(m) { scene.remove(m); });
    change = list.map(function(d) { var m = moneyMesh(d); m.userData.tap = { kind: 'tray', d: d }; scene.add(m); return m; });
    var tg = pileTargets(change, TRAY_CHANGE);
    change.forEach(function(m, i) { m.position.set(tg[i].x, tg[i].y, tg[i].z); m.rotation.y = tg[i].ry; });
  };
  api.changeList = function() { return change.map(function(m) { return m.userData.d; }); };

  /* 找零盤前面的牌子「已拿 23 元」：學生一邊拿一邊看自己拿了多少（n 是 0 或 null 就收起來） */
  var totalSp = null;
  api.trayTotal = function(n) {
    if (!scene) return;
    if (!totalSp) {
      totalSp = new T.Sprite(new T.SpriteMaterial({ map: canvasTex(384, 128, function() {}), depthTest: false, toneMapped: false }));
      totalSp.scale.set(0.4, 0.133, 1); totalSp.renderOrder = 20;
      totalSp.position.set(TRAY_CHANGE.x, TOP + 0.06, TRAY_CHANGE.z + 0.2);
      scene.add(totalSp);
    }
    totalSp.visible = !!n;
    if (!n) return;
    var tex = totalSp.material.map, ctx = tex._ctx;
    ctx.clearRect(0, 0, 384, 128);
    ctx.fillStyle = '#ff7a00'; rrect(ctx, 4, 4, 376, 120, 32); ctx.fill();
    ctx.fillStyle = '#ffffff'; rrect(ctx, 12, 12, 360, 104, 26); ctx.fill();
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.fillStyle = '#4a2a00'; ctx.font = 'bold 50px ' + TEXT_FONT; ctx.fillText('已拿', 84, 66);
    ctx.fillStyle = '#d35400'; ctx.font = 'bold 76px "Courier New",' + TEXT_FONT; ctx.fillText(String(n), 222, 68);
    ctx.fillStyle = '#4a2a00'; ctx.font = 'bold 50px ' + TEXT_FONT; ctx.fillText('元', 330, 66);
    tex.needsUpdate = true;
  };

  /* ── 提示箭頭：答錯後指著下一步要點的地方（盤子裡要拿回的錢／錢櫃裡要再拿的錢／找好了按鈕） ── */
  function buildArrow() {
    arrow = new T.Group();
    var m = new T.MeshBasicMaterial({ color: 0xff7a00, depthTest: false, toneMapped: false });
    var shaft = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.08, 12), m); shaft.position.y = 0.1;
    var head = new T.Mesh(new T.ConeGeometry(0.04, 0.07, 16), m); head.rotation.x = Math.PI; head.position.y = 0.035;
    var lbl = new T.Sprite(new T.SpriteMaterial({ depthTest: false })); lbl.position.y = 0.2; lbl.scale.set(0.22, 0.09, 1);
    [shaft, head, lbl].forEach(function(o) { o.renderOrder = 30; arrow.add(o); });
    arrow.userData.lbl = lbl;
    arrow.visible = false;
    scene.add(arrow);
  }
  function arrowLabel(text) {
    if (!arrowLabels[text]) arrowLabels[text] = canvasTex(256, 104, function(ctx) {
      ctx.fillStyle = '#ff7a00'; rrect(ctx, 4, 4, 248, 96, 40); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = '900 56px ' + TEXT_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 56);
    });
    return arrowLabels[text];
  }
  /* t：{kind:'tray', d} | {kind:'slot', d} | {kind:'ok'} | null */
  api.pointAt = function(t) {
    arrowTarget = t;
    if (!arrow) { if (!t) return; buildArrow(); }
    if (!t) { arrow.visible = false; return; }
    var lm = arrow.userData.lbl.material;
    lm.map = arrowLabel(t.kind === 'tray' ? '拿回' : t.kind === 'slot' ? '再拿' : '按這裡'); lm.needsUpdate = true;
  };
  function placeArrow(now) {
    var t = arrowTarget, p = null;
    if (t && t.kind === 'tray') {
      for (var i = change.length - 1; i >= 0; i--) if (change[i].userData.d === t.d && !change[i].userData.flying) { p = change[i].position.clone(); break; }
    } else if (t && t.kind === 'slot') p = slotPos[t.d] && slotPos[t.d].clone().setY(TOP + 0.03);
    else if (t && t.kind === 'ok') p = okBtn.position.clone().setY(TOP + 0.08);
    arrow.visible = !!p;
    if (!p) return;
    var k = p.z < 0 ? 1.7 : 1.2;   // 後面的盤子離鏡頭遠，箭頭放大才看得清楚
    arrow.scale.setScalar(k);
    arrow.position.set(p.x, p.y + 0.03 + Math.abs(Math.sin(now / 260)) * 0.05 * k, p.z);
  }

  api.okEnabled = function(on) {
    okCap.material[1].color.setHex(on ? 0xffffff : 0x8c959e);
    okCap.material[0].color.setHex(on ? 0x1e8449 : 0x6b737b);
  };

  /* 客人說話：頭旁邊的對話框；mood 'angry' 臉變紅、皺眉、嘴巴往下、搖頭，'happy' 點頭 */
  function bubbleTex(text, angry) {
    var W = 640, pad = 34, font = '900 46px ' + TEXT_FONT, lines = [], line = '';
    var probe = document.createElement('canvas').getContext('2d'); probe.font = font;
    text.split('').forEach(function(ch) {
      if (probe.measureText(line + ch).width > W - pad * 2 - 20) { lines.push(line); line = ch; } else line += ch;
    });
    if (line) lines.push(line);
    var H = lines.length * 60 + pad * 2 + 24;
    var tex = canvasTex(W, H, function(ctx) {
      ctx.fillStyle = angry ? '#fff1f1' : '#ffffff'; ctx.strokeStyle = angry ? '#e84444' : '#4a90d9'; ctx.lineWidth = 8;
      rrect(ctx, 6, 6, W - 36, H - 30, 30); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W - 34, H * 0.45); ctx.lineTo(W - 4, H * 0.62); ctx.lineTo(W - 34, H * 0.62); ctx.closePath(); ctx.fill();
      ctx.fillStyle = angry ? '#c0392b' : '#1f3b57'; ctx.font = font; ctx.textBaseline = 'middle';
      lines.forEach(function(l, i) { ctx.fillText(l, 6 + pad, 6 + pad + 30 + i * 60); });
    });
    tex.userData = { w: W, h: H };
    return tex;
  }
  /* 對話框在客人左邊；畫面比較窄（平板直放）時往右推，整個留在畫面裡 */
  function keepBubbleInView() {
    var a = new T.Vector3(); bubble.getWorldPosition(a);
    var wide = bubble.scale.x * cust.scale.x, l = a.clone(); l.x -= wide;
    var pa = a.clone().project(cam), pl = l.project(cam);
    if (pl.x >= -0.97) return;
    var perM = (pa.x - pl.x) / wide;
    bubble.position.x += (-0.97 - pl.x) / perM / cust.scale.x;
  }
  api.say = function(text, mood) {
    if (!cust) return;
    var u = cust.userData, angry = mood === 'angry';
    if (bubble) { cust.remove(bubble); bubble = null; }
    u.face.color.setHex(angry ? 0xff9f8f : C.skin);
    u.brows.forEach(function(b) { b.visible = angry; });
    u.smile.rotation.z = angry ? 0 : Math.PI;
    u.smile.position.y = angry ? -0.07 : -0.035;
    if (angry || mood === 'happy') {
      var hd = u.head;
      tween(700, function(s, raw) {
        var w = Math.sin(raw * Math.PI * 4) * (1 - raw) * 0.35;
        if (angry) hd.rotation.y = w; else hd.rotation.x = Math.abs(w);
      }).then(function() { hd.rotation.set(0, 0, 0); });
    }
    if (!text) return;
    var tex = bubbleTex(text, angry), sc = 0.72 / cust.scale.x;
    bubble = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false }));
    bubble.center.set(1, 0.5);   // 放在客人左邊，才不會擋到右邊的收銀機螢幕
    bubble.scale.set(sc, sc * tex.userData.h / tex.userData.w, 1);
    bubble.position.set(-0.2, 1.2, 0.1);
    bubble.renderOrder = 20;
    cust.add(bubble);
  };

  api.leave = function() {
    var my = gen;
    if (!cust) return Promise.resolve();
    return reach(-1.15, 300).then(function() {
      /* 零錢交給客人，客人付的錢收進錢櫃 */
      var hp = handPos(), dr = new T.Vector3(drawerG.position.x, TOP + 0.08, drawerG.position.z);
      return Promise.all(change.map(function(m, i) {
        return wait(i * 70).then(function() { return fly(m, m.position.clone(), hp, 320, 0.05).then(function() { m.visible = false; }); });
      }).concat(paid.map(function(m, i) {
        return wait(i * 70).then(function() { return fly(m, m.position.clone(), dr, 380, 0.15).then(function() { m.visible = false; }); });
      })));
    }).then(function() {
      if (my !== gen) return;
      var z0 = drawerG.position.z;
      tween(350, function(s) { drawerG.position.z = z0 + (0.26 - z0) * s; }).then(updateSlotPos);
      var a = cust.userData.armR;
      return tween(700, function(s, raw) { a.rotation.x = -2.6; a.rotation.z = Math.sin(raw * Math.PI * 4) * 0.35; });
    }).then(function() {
      if (my !== gen) return;
      cust.userData.armR.rotation.set(0, 0, 0);
      return walk(2.9, 1300);
    });
  };

  api.reset = clearAll;
  return api;
})();
