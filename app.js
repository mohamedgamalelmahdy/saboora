/* سبورة الباشمهندس — core: state, storage, history, geometry */
(function () {
  window.__build = 'b4';
  'use strict';

  var NOTE_COLORS = [
    { bg: '#FFF0BE', bg2: '#FFE39B', bar: '#F2A33C' },
    { bg: '#D8EEFB', bg2: '#C4E4F6', bar: '#4FA3D1' },
    { bg: '#DEF3E2', bg2: '#C9EAD0', bar: '#57A876' },
    { bg: '#FCE0E8', bg2: '#F8CBD9', bar: '#E37FA0' },
    { bg: '#EAE4FB', bg2: '#DDD3F7', bar: '#8B7FD4' }
  ];
  var INK = ['#0F2A3D', '#F2A33C', '#D9534F', '#2E9E6B', '#3E7CB1', '#7C8B99'];
  var LS_KEY = 'saboora.v2';

  function $(s, r) { return (r || document).querySelector(s); }
  function uid() { return 'o' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function toAr(n) { return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
  function hasAr(s) { return /[\u0600-\u06FF\u0750-\u077F]/.test(String(s || '')); }
  function deep(o) { return JSON.parse(JSON.stringify(o)); }

  var state = { v: 1, pages: [], active: 0 };

  var session = {
    tool: 'select',
    sel: null,          // selected object id
    editing: null,      // { id, field } while the textarea overlay is open
    dirty: true,
    panning: false,
    spaceDown: false,
    saveTimer: 0,
    lastSaved: null,
    history: [],
    future: [],
    lastStroke: null
  };

  /* ---------------- pages ---------------- */
  function page(i) { return state.pages[i === undefined ? state.active : i]; }
  function curPage() { return state.pages[state.active]; }

  function newPage(name) {
    return { id: uid(), name: name || ('صفحة ' + toAr(state.pages.length + 1)), objects: [], view: { x: 0, y: 0, z: 1 } };
  }

  function addPage() {
    pushHistory();
    var p = newPage();
    state.pages.push(p);
    state.active = state.pages.length - 1;
    session.sel = null;
    fitToContent();
    markDirty();
    if (SB.onPagesChanged) SB.onPagesChanged();
    return p;
  }

  function deletePage(i) {
    if (state.pages.length <= 1) { curPage().objects = []; session.sel = null; markDirty(); return; }
    pushHistory();
    state.pages.splice(i, 1);
    if (state.active >= state.pages.length) state.active = state.pages.length - 1;
    session.sel = null;
    markDirty();
    if (SB.onPagesChanged) SB.onPagesChanged();
  }

  function selectPage(i) {
    if (i === state.active) return;
    if (SB.closeEditor) SB.closeEditor(true);
    state.active = i;
    session.sel = null;
    markDirty();
    if (SB.onPagesChanged) SB.onPagesChanged();
  }

  /* ---------------- storage ---------------- */
  function serialize() {
    return JSON.stringify({ v: 1, active: state.active, pages: state.pages });
  }

  function load() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return false;
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.pages) || !data.pages.length) return false;
      state.pages = data.pages.map(function (p) {
        return {
          id: p.id || uid(),
          name: p.name || 'صفحة',
          objects: Array.isArray(p.objects) ? p.objects : [],
          view: p.view && typeof p.view.z === 'number' ? p.view : { x: 0, y: 0, z: 1 }
        };
      });
      state.active = clamp(data.active || 0, 0, state.pages.length - 1);
      return true;
    } catch (e) { return false; }
  }

  function saveNow(silent) {
    try {
      localStorage.setItem(LS_KEY, serialize());
      session.lastSaved = new Date();
      if (SB.onSaved) SB.onSaved(session.lastSaved);
      return true;
    } catch (e) {
      if (SB.onSaveError) SB.onSaveError(e);
      return false;
    }
  }

  function scheduleSave() {
    clearTimeout(session.saveTimer);
    if (SB.onSaving) SB.onSaving();
    session.saveTimer = setTimeout(function () { saveNow(); }, 450);
  }

  /* ---------------- history ---------------- */
  function snapshot() {
    return JSON.stringify({ active: state.active, pages: state.pages });
  }
  function restore(str) {
    var d = JSON.parse(str);
    state.pages = d.pages;
    state.active = clamp(d.active || 0, 0, state.pages.length - 1);
    session.sel = null;
    if (SB.closeEditor) SB.closeEditor(true);
    markDirty();
    if (SB.onPagesChanged) SB.onPagesChanged();
  }
  function pushHistory() {
    session.history.push(snapshot());
    if (session.history.length > 60) session.history.shift();
    session.future.length = 0;
  }
  function undo() {
    if (!session.history.length) return;
    session.future.push(snapshot());
    restore(session.history.pop());
    scheduleSave();
  }
  function redo() {
    if (!session.future.length) return;
    session.history.push(snapshot());
    restore(session.future.pop());
    scheduleSave();
  }

  /* ---------------- objects ---------------- */
  function findObj(id) {
    var objs = curPage().objects;
    for (var i = 0; i < objs.length; i++) if (objs[i].id === id) return objs[i];
    return null;
  }
  function selObj() { return session.sel ? findObj(session.sel) : null; }

  function bbox(o) {
    if (o.type === 'line' || o.type === 'arrow') {
      return { x: Math.min(o.x1, o.x2), y: Math.min(o.y1, o.y2), w: Math.abs(o.x2 - o.x1), h: Math.abs(o.y2 - o.y1) };
    }
    if (o.type === 'path') {
      var xs = [], ys = [];
      for (var i = 0; i < o.points.length; i++) { xs.push(o.points[i][0]); ys.push(o.points[i][1]); }
      var x = Math.min.apply(null, xs), y = Math.min.apply(null, ys);
      return { x: x, y: y, w: Math.max.apply(null, xs) - x, h: Math.max.apply(null, ys) - y };
    }
    return { x: o.x, y: o.y, w: o.w, h: o.h };
  }

  function center(o) {
    var b = bbox(o);
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  }

  /* world point -> object-local point (0..w, 0..h) honouring rotation */
  function toLocal(o, wx, wy) {
    var c = center(o), r = -(o.rot || 0);
    var dx = wx - c.x, dy = wy - c.y;
    return {
      x: dx * Math.cos(r) - dy * Math.sin(r) + o.w / 2,
      y: dx * Math.sin(r) + dy * Math.cos(r) + o.h / 2
    };
  }
  function toWorld(o, lx, ly) {
    var c = center(o), r = o.rot || 0;
    var dx = lx - o.w / 2, dy = ly - o.h / 2;
    return { x: c.x + dx * Math.cos(r) - dy * Math.sin(r), y: c.y + dx * Math.sin(r) + dy * Math.cos(r) };
  }

  function distToSeg(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1;
    var len = dx * dx + dy * dy;
    var t = len ? clamp(((px - x1) * dx + (py - y1) * dy) / len, 0, 1) : 0;
    var cx = x1 + t * dx, cy = y1 + t * dy;
    return Math.hypot(px - cx, py - cy);
  }

  function hit(o, wx, wy, tol) {
    tol = tol || 6;
    if (o.type === 'line' || o.type === 'arrow') {
      return distToSeg(wx, wy, o.x1, o.y1, o.x2, o.y2) <= Math.max(tol, (o.strokeW || 2) / 2 + 5);
    }
    if (o.type === 'path') {
      var pts = o.points, th = Math.max(tol, (o.strokeW || 3) / 2 + 5);
      for (var i = 1; i < pts.length; i++) {
        if (distToSeg(wx, wy, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]) <= th) return true;
      }
      if (pts.length === 1) return Math.hypot(wx - pts[0][0], wy - pts[0][1]) <= th;
      return false;
    }
    var p = toLocal(o, wx, wy);
    if (p.x < -tol || p.y < -tol || p.x > o.w + tol || p.y > o.h + tol) return false;
    if (o.type === 'ellipse') {
      var nx = (p.x - o.w / 2) / (o.w / 2 || 1), ny = (p.y - o.h / 2) / (o.h / 2 || 1);
      return nx * nx + ny * ny <= 1.12;
    }
    return true;
  }

  function objectAt(wx, wy) {
    var objs = curPage().objects;
    for (var i = objs.length - 1; i >= 0; i--) if (hit(objs[i], wx, wy, 8 / curPage().view.z)) return objs[i];
    return null;
  }

  function deleteObj(id) {
    var objs = curPage().objects;
    for (var i = 0; i < objs.length; i++) {
      if (objs[i].id === id) { objs.splice(i, 1); if (session.sel === id) session.sel = null; return true; }
    }
    return false;
  }

  function duplicateSel() {
    var o = selObj();
    if (!o) return;
    pushHistory();
    var c = deep(o);
    c.id = uid();
    if (c.type === 'line' || c.type === 'arrow') { c.x1 += 24; c.y1 += 24; c.x2 += 24; c.y2 += 24; }
    else if (c.type === 'path') { c.points = c.points.map(function (p) { return [p[0] + 24, p[1] + 24, p[2]]; }); }
    else { c.x += 24; c.y += 24; }
    curPage().objects.push(c);
    session.sel = c.id;
    markDirty();
    scheduleSave();
  }

  /* ---------------- view helpers ---------------- */
  function view() { return curPage().view; }
  function screenToWorld(sx, sy) {
    var v = view();
    return { x: (sx - v.x) / v.z, y: (sy - v.y) / v.z };
  }
  function worldToScreen(wx, wy) {
    var v = view();
    return { x: wx * v.z + v.x, y: wy * v.z + v.y };
  }
  function zoomAt(sx, sy, factor) {
    var v = view();
    var z2 = clamp(v.z * factor, 0.15, 6);
    if (z2 === v.z) return;
    var w = screenToWorld(sx, sy);
    v.z = z2;
    v.x = sx - w.x * z2;
    v.y = sy - w.y * z2;
    markDirty();
    if (SB.onZoom) SB.onZoom();
  }
  function contentBounds(p) {
    p = p || curPage();
    if (!p.objects.length) return null;
    var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    p.objects.forEach(function (o) {
      var b = bbox(o);
      x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y);
      x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h);
    });
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  function fitToContent() {
    var el = $('#board');
    if (!el) return;
    var W = el.clientWidth, H = el.clientHeight;
    var b = contentBounds();
    var v = view();
    if (!b || b.w < 1 || b.h < 1) {
      v.z = 1; v.x = W / 2 - 300; v.y = H / 2 - 220;
    } else {
      var pad = Math.max(20, Math.min(70, W * 0.09));
      var z = clamp(Math.min((W - pad * 2) / b.w, (H - pad * 2) / b.h), 0.15, 1.35);
      v.z = z;
      v.x = W / 2 - (b.x + b.w / 2) * z;
      v.y = H / 2 - (b.y + b.h / 2) * z;
    }
    markDirty();
    if (SB.onZoom) SB.onZoom();
  }

  function contentVisible() {
    var b = contentBounds();
    if (!b) return true;
    var v = view(), s = SB.canvasSize ? SB.canvasSize() : { w: 800, h: 600 };
    var x1 = b.x * v.z + v.x, y1 = b.y * v.z + v.y;
    var x2 = (b.x + b.w) * v.z + v.x, y2 = (b.y + b.h) * v.z + v.y;
    return x2 > 40 && x1 < s.w - 40 && y2 > 40 && y1 < s.h - 40;
  }

  function markDirty() { session.dirty = true; }

  var SB = window.SB = {
    NOTE_COLORS: NOTE_COLORS,
    INK: INK,
    state: state,
    session: session,
    page: page,
    curPage: curPage,
    newPage: newPage,
    addPage: addPage,
    deletePage: deletePage,
    selectPage: selectPage,
    serialize: serialize,
    load: load,
    saveNow: saveNow,
    scheduleSave: scheduleSave,
    pushHistory: pushHistory,
    undo: undo,
    redo: redo,
    uid: uid,
    clamp: clamp,
    toAr: toAr,
    hasAr: hasAr,
    deep: deep,
    findObj: findObj,
    selObj: selObj,
    bbox: bbox,
    center: center,
    toLocal: toLocal,
    toWorld: toWorld,
    hit: hit,
    objectAt: objectAt,
    deleteObj: deleteObj,
    duplicateSel: duplicateSel,
    view: view,
    screenToWorld: screenToWorld,
    worldToScreen: worldToScreen,
    zoomAt: zoomAt,
    contentBounds: contentBounds,
    fitToContent: fitToContent,
    contentVisible: contentVisible,
    markDirty: markDirty
  };
})();

/* سبورة الباشمهندس — rendering */
(function () {
  'use strict';
  var SB = window.SB;
  var state = SB.state, session = SB.session;

  var canvas, ctx, W = 0, H = 0, dpr = 1;

  function initCanvas() {
    canvas = document.getElementById('board');
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas.parentElement);
    requestAnimationFrame(loop);
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    SB.markDirty();
    if (SB.onResize) SB.onResize();
  }

  function roundRect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  function wrap(c, text, maxW) {
    var out = [];
    String(text == null ? '' : text).split('\n').forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean);
      if (!words.length) { out.push(''); return; }
      var line = words[0];
      for (var i = 1; i < words.length; i++) {
        var t = line + ' ' + words[i];
        if (c.measureText(t).width <= maxW) line = t;
        else { out.push(line); line = words[i]; }
      }
      out.push(line);
    });
    return out;
  }

  function withRot(c, o, fn) {
    var ctr = SB.center(o);
    c.save();
    c.translate(ctr.x, ctr.y);
    if (o.rot) c.rotate(o.rot);
    c.translate(-o.w / 2, -o.h / 2);
    fn();
    c.restore();
  }

  function noteNumber(o, objs) {
    var n = 0;
    for (var i = 0; i < objs.length; i++) {
      if (objs[i].type === 'sticky') { n++; if (objs[i].id === o.id) return n; }
    }
    return 1;
  }

  function drawSticky(c, o, objs) {
    var col = SB.NOTE_COLORS[o.color == null ? 0 : o.color] || SB.NOTE_COLORS[0];
    var skipText = session.editing && session.editing.id === o.id;
    withRot(c, o, function () {
      /* cheap paper shadow: offset translucent layer (no blur = fast on old phones) */
      roundRect(c, 3, 5, o.w, o.h, 12);
      c.fillStyle = 'rgba(15,42,61,.13)'; c.fill();
      roundRect(c, 1, 2, o.w, o.h, 12);
      c.fillStyle = 'rgba(15,42,61,.07)'; c.fill();

      var pg = c.createLinearGradient(0, 0, 0, o.h);
      pg.addColorStop(0, col.bg); pg.addColorStop(1, col.bg2 || col.bg);
      roundRect(c, 0, 0, o.w, o.h, 12);
      c.fillStyle = pg; c.fill();

      c.save();
      roundRect(c, 0, 0, o.w, o.h, 12); c.clip();
      c.fillStyle = 'rgba(255,255,255,.5)';
      c.fillRect(0, 0, o.w, 3);
      c.fillStyle = col.bar;
      c.fillRect(0, 0, o.w, 6);
      /* folded corner */
      c.beginPath();
      c.moveTo(o.w - 20, o.h); c.lineTo(o.w, o.h - 20); c.lineTo(o.w, o.h); c.closePath();
      c.fillStyle = 'rgba(15,42,61,.09)'; c.fill();
      c.restore();

      c.fillStyle = 'rgba(15,42,61,.55)';
      c.font = '600 11px Cairo, system-ui, sans-serif';
      c.textAlign = 'start'; c.direction = 'rtl'; c.textBaseline = 'middle';
      var label = 'ملاحظة ' + SB.toAr(noteNumber(o, objs));
      c.fillText(label, o.w - 12, 21);
      c.beginPath(); c.arc(14, 21, 3.4, 0, 6.2832); c.fillStyle = col.bar; c.fill();

      if (!skipText && o.text) {
        c.fillStyle = '#233241';
        c.direction = SB.hasAr(o.text) ? 'rtl' : 'ltr';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        var fs = o.fontSize || 18;
        c.font = '700 ' + fs + 'px Cairo, system-ui, sans-serif';
        var lines = wrap(c, o.text, o.w - 26);
        var lh = fs * 1.4;
        var startY = o.h / 2 + 4 - (lines.length - 1) * lh / 2;
        lines.forEach(function (ln, i) { c.fillText(ln, o.w / 2, startY + i * lh); });
      }
    });
  }

  function drawShape(c, o) {
    withRot(c, o, function () {
      c.save();
      if (o.dash) c.setLineDash([10, 7]);
      c.lineWidth = o.strokeW || 2;
      c.strokeStyle = o.color || '#0F2A3D';
      c.fillStyle = o.fill || 'transparent';
      if (o.type === 'rect') { roundRect(c, 0, 0, o.w, o.h, o.radius || 10); }
      else { c.beginPath(); c.ellipse(o.w / 2, o.h / 2, Math.max(o.w / 2, 1), Math.max(o.h / 2, 1), 0, 0, 6.2832); }
      if (o.fill && o.fill !== 'transparent') c.fill();
      c.stroke();
      c.restore();

      if (o.text && !(session.editing && session.editing.id === o.id)) {
        c.save();
        c.fillStyle = o.textColor || '#233241';
        c.direction = SB.hasAr(o.text) ? 'rtl' : 'ltr';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        var fs = o.fontSize || 20;
        c.font = '700 ' + fs + 'px Cairo, system-ui, sans-serif';
        var lines = wrap(c, o.text, o.w - 22);
        var lh = fs * 1.35;
        var startY = o.h / 2 - (lines.length - 1) * lh / 2;
        lines.forEach(function (ln, i) { c.fillText(ln, o.w / 2, startY + i * lh); });
        c.restore();
      }
    });
  }

  function drawLineObj(c, o) {
    syncLine(o);
    var sw = o.strokeW || 2;
    c.save();
    c.strokeStyle = o.color || '#0F2A3D';
    c.lineWidth = sw; c.lineCap = 'round';
    if (o.dash) c.setLineDash([9, 7]);
    var x1 = o.x1, y1 = o.y1, x2 = o.x2, y2 = o.y2;
    if (o.type === 'arrow') {
      var ang = Math.atan2(y2 - y1, x2 - x1);
      var head = Math.max(11, sw * 3.6);
      var bx = x2 - Math.cos(ang) * head * 0.82, by = y2 - Math.sin(ang) * head * 0.82;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(bx, by); c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.moveTo(x2, y2);
      c.lineTo(x2 - Math.cos(ang - 0.42) * head, y2 - Math.sin(ang - 0.42) * head);
      c.lineTo(x2 - Math.cos(ang + 0.42) * head, y2 - Math.sin(ang + 0.42) * head);
      c.closePath();
      c.fillStyle = o.color || '#0F2A3D'; c.fill();
    } else {
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    }
    c.restore();
  }

  function drawPath(c, o) {
    var pts = o.points;
    if (!pts || !pts.length) return;
    var base = o.strokeW || 3;
    c.save();
    c.strokeStyle = o.color || '#0F2A3D';
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (pts.length === 1) {
      c.beginPath(); c.arc(pts[0][0], pts[0][1], base / 2, 0, 6.2832); c.fillStyle = o.color; c.fill();
      c.restore(); return;
    }
    for (var i = 1; i < pts.length; i++) {
      var p0 = pts[i - 1], p1 = pts[i];
      var mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2;
      var pr = (p0[2] == null ? 0.5 : p0[2]);
      c.lineWidth = Math.max(0.6, base * (0.55 + pr * 0.9));
      c.beginPath();
      if (i === 1) { c.moveTo(p0[0], p0[1]); } else {
        var pp = pts[i - 2];
        var pmx = (pp[0] + p0[0]) / 2, pmy = (pp[1] + p0[1]) / 2;
        c.moveTo(pmx, pmy);
      }
      c.quadraticCurveTo(p0[0], p0[1], mx, my);
      c.stroke();
    }
    c.restore();
  }

  function drawTextObj(c, o) {
    if (session.editing && session.editing.id === o.id) return;
    c.save();
    c.translate(o.x, o.y);
    c.fillStyle = o.color || '#20303D';
    c.direction = SB.hasAr(o.text) ? 'rtl' : 'ltr';
    c.textAlign = o.align === 'center' ? 'center' : (c.direction === 'rtl' ? 'right' : 'left');
    c.textBaseline = 'top';
    var fs = o.fontSize || 22;
    c.font = '600 ' + fs + 'px Cairo, system-ui, sans-serif';
    var lines = wrap(c, o.text, o.w || 400);
    var lh = fs * 1.42;
    var x = o.align === 'center' ? o.w / 2 : (c.direction === 'rtl' ? o.w : 0);
    lines.forEach(function (ln, i) { c.fillText(ln, x, i * lh); });
    c.restore();
  }


  /* ---------------- electrical symbols ---------------- */
  var SYMBOLS = [
    { id: 'resistor', label: 'مقاومة' },
    { id: 'capacitor', label: 'مكثف' },
    { id: 'inductor', label: 'ملف' },
    { id: 'battery', label: 'بطارية' },
    { id: 'ac', label: 'مصدر متردد' },
    { id: 'switch', label: 'مفتاح' },
    { id: 'lamp', label: 'لمبة' },
    { id: 'ammeter', label: 'أميتر' },
    { id: 'voltmeter', label: 'فولتميتر' },
    { id: 'ground', label: 'أرضي' },
    { id: 'diode', label: 'دايود' },
    { id: 'transistor', label: 'ترانزستور' }
  ];

  var ANCHOR_KEYS = ['top', 'right', 'bottom', 'left'];
  function anchorPt(o, k) {
    var cx = o.x + o.w / 2, cy = o.y + o.h / 2;
    var dx = k === 'left' ? -o.w / 2 : k === 'right' ? o.w / 2 : 0;
    var dy = k === 'top' ? -o.h / 2 : k === 'bottom' ? o.h / 2 : 0;
    if (o.rot) {
      var r = o.rot, nx = dx * Math.cos(r) - dy * Math.sin(r), ny = dx * Math.sin(r) + dy * Math.cos(r);
      dx = nx; dy = ny;
    }
    return { x: cx + dx, y: cy + dy };
  }
  function findAnchor(wx, wy, excludeId) {
    var page = SB.curPage(), best = null, bestD = Infinity;
    var lim = 20 / SB.view().z;
    (page.objects || []).forEach(function (o) {
      if (!o || o.id === excludeId) return;
      if (o.type !== 'symbol' && o.type !== 'rect' && o.type !== 'ellipse') return;
      ANCHOR_KEYS.forEach(function (k) {
        var p = anchorPt(o, k);
        var d = Math.hypot(p.x - wx, p.y - wy);
        if (d < lim && d < bestD) { bestD = d; best = { x: p.x, y: p.y, id: o.id, k: k }; }
      });
    });
    return best;
  }
  function syncLine(o) {
    var page = SB.curPage(), objs = page.objects || [];
    function find(id) { for (var i = 0; i < objs.length; i++) if (objs[i].id === id) return objs[i]; return null; }
    if (o.a) { var oa = find(o.a.id); if (oa) { var pa = anchorPt(oa, o.a.k); o.x1 = pa.x; o.y1 = pa.y; } else { o.a = null; } }
    if (o.b) { var ob = find(o.b.id); if (ob) { var pb = anchorPt(ob, o.b.k); o.x2 = pb.x; o.y2 = pb.y; } else { o.b = null; } }
  }

  SB.findAnchor = function (a, b, c2) { return findAnchor(a, b, c2); };
  var DARK_MAP = {
    '#20303D': '#E7EFF5', '#0F2A3D': '#DCE8F1', '#233241': '#E7EFF5',
    '#5B7A90': '#8FADC2', '#7C8B99': '#9DB2C2', '#16405C': '#BFD4E4'
  };
  function ink(col) {
    if (!SB.settings || SB.settings.theme !== 'dark') return col;
    return DARK_MAP[col] || DARK_MAP[(col || '').toUpperCase()] || col;
  }

  var STICKERS = [
    { id: 'star', label: 'نجمة', c: '#F2A33C' },
    { id: 'check', label: 'صح', c: '#2E9E6B' },
    { id: 'cross', label: 'خطأ', c: '#D9534F' },
    { id: 'important', label: 'مهم', c: '#E4574C' },
    { id: 'arrow', label: 'سهم', c: '#3E7CB1' },
    { id: 'bolt', label: 'برق', c: '#F2A33C' },
    { id: 'bubble', label: 'فقاعة كلام', c: '#3E7CB1' },
    { id: 'frame', label: 'إطار', c: '#8B7FD4' },
    { id: 'frameDash', label: 'إطار متقطع', c: '#7C8B99' },
    { id: 'circleFrame', label: 'تأطير', c: '#E37FA0' },
    { id: 'atom', label: 'ذرة', c: '#3E7CB1' },
    { id: 'magnet', label: 'مغناطيس', c: '#D9534F' },
    { id: 'lens', label: 'عدسة', c: '#4FA3D1' },
    { id: 'triangle', label: 'مثلث', c: '#2E9E6B' },
    { id: 'angle', label: 'زاوية', c: '#8B7FD4' },
    { id: 'formula', label: 'V = I R', c: '#0F2A3D' }
  ];

  function starPath(c, cx, cy, R, r, n) {
    n = n || 5;
    for (var i = 0; i < n * 2; i++) {
      var a = -Math.PI / 2 + i * Math.PI / n;
      var rr = i % 2 ? r : R;
      var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
  }

  function drawStickerInto(c, kind, w, h, color, lw) {
    c.save();
    c.strokeStyle = color; c.fillStyle = color;
    c.lineWidth = lw || Math.max(2, Math.min(w, h) * 0.055);
    c.lineCap = 'round'; c.lineJoin = 'round';
    var cx = w / 2, cy = h / 2, m = Math.min(w, h);
    if (kind === 'star') {
      c.beginPath(); starPath(c, cx, cy, m * 0.46, m * 0.2, 5); c.fill();
    } else if (kind === 'check') {
      c.beginPath();
      c.moveTo(w * 0.16, h * 0.54); c.lineTo(w * 0.4, h * 0.78); c.lineTo(w * 0.85, h * 0.24);
      c.lineWidth = (lw || 3) * 1.5; c.stroke();
    } else if (kind === 'cross') {
      c.beginPath();
      c.moveTo(w * 0.22, h * 0.22); c.lineTo(w * 0.78, h * 0.78);
      c.moveTo(w * 0.78, h * 0.22); c.lineTo(w * 0.22, h * 0.78);
      c.lineWidth = (lw || 3) * 1.5; c.stroke();
    } else if (kind === 'important') {
      c.beginPath(); c.arc(cx, cy, m * 0.44, 0, 6.2832); c.fill();
      c.fillStyle = '#fff';
      c.beginPath(); c.moveTo(cx, cy - m * 0.24); c.lineTo(cx, cy + m * 0.06);
      c.lineWidth = m * 0.11; c.strokeStyle = '#fff'; c.stroke();
      c.beginPath(); c.arc(cx, cy + m * 0.22, m * 0.065, 0, 6.2832); c.fill();
    } else if (kind === 'arrow') {
      var th = h * 0.3;
      c.beginPath();
      c.moveTo(w * 0.08, cy - th / 2); c.lineTo(w * 0.58, cy - th / 2);
      c.lineTo(w * 0.58, cy - h * 0.34); c.lineTo(w * 0.94, cy);
      c.lineTo(w * 0.58, cy + h * 0.34); c.lineTo(w * 0.58, cy + th / 2);
      c.lineTo(w * 0.08, cy + th / 2); c.closePath(); c.fill();
    } else if (kind === 'bolt') {
      c.beginPath();
      c.moveTo(w * 0.56, h * 0.06); c.lineTo(w * 0.2, h * 0.56); c.lineTo(w * 0.46, h * 0.56);
      c.lineTo(w * 0.4, h * 0.94); c.lineTo(w * 0.8, h * 0.42); c.lineTo(w * 0.54, h * 0.42);
      c.closePath(); c.fill();
    } else if (kind === 'bubble') {
      var r2 = m * 0.12;
      c.beginPath();
      c.moveTo(w * 0.1 + r2, h * 0.12);
      c.arcTo(w * 0.94, h * 0.12, w * 0.94, h * 0.66, r2);
      c.arcTo(w * 0.94, h * 0.66, w * 0.1, h * 0.66, r2);
      c.lineTo(w * 0.34, h * 0.66); c.lineTo(w * 0.22, h * 0.9); c.lineTo(w * 0.44, h * 0.66);
      c.lineTo(w * 0.1, h * 0.66);
      c.arcTo(w * 0.06, h * 0.66, w * 0.06, h * 0.12, r2);
      c.closePath(); c.stroke();
    } else if (kind === 'frame' || kind === 'frameDash') {
      var pad = Math.max(3, lw || 3);
      c.beginPath();
      var rr = m * 0.1;
      c.moveTo(pad + rr, pad);
      c.arcTo(w - pad, pad, w - pad, h - pad, rr);
      c.arcTo(w - pad, h - pad, pad, h - pad, rr);
      c.arcTo(pad, h - pad, pad, pad, rr);
      c.arcTo(pad, pad, w - pad, pad, rr);
      c.closePath();
      if (kind === 'frameDash') c.setLineDash([12, 9]);
      c.stroke();
    } else if (kind === 'circleFrame') {
      c.beginPath(); c.ellipse(cx, cy, w * 0.46, h * 0.44, 0, 0, 6.2832); c.stroke();
    } else if (kind === 'atom') {
      c.beginPath(); c.arc(cx, cy, m * 0.1, 0, 6.2832); c.fill();
      for (var i = 0; i < 3; i++) {
        c.save(); c.translate(cx, cy); c.rotate(i * Math.PI / 3);
        c.beginPath(); c.ellipse(0, 0, m * 0.42, m * 0.17, 0, 0, 6.2832); c.stroke();
        c.restore();
      }
    } else if (kind === 'magnet') {
      var lw2 = Math.max(3, m * 0.14);
      c.lineWidth = lw2;
      c.beginPath();
      c.arc(cx, h * 0.5, m * 0.3, Math.PI, 0, false);
      c.stroke();
      c.beginPath();
      c.moveTo(cx - m * 0.3, h * 0.5); c.lineTo(cx - m * 0.3, h * 0.84);
      c.moveTo(cx + m * 0.3, h * 0.5); c.lineTo(cx + m * 0.3, h * 0.84);
      c.stroke();
      c.fillStyle = '#3E7CB1';
      c.fillRect(cx - m * 0.3 - lw2 / 2, h * 0.84 - lw2, lw2, lw2);
      c.fillRect(cx + m * 0.3 - lw2 / 2, h * 0.84 - lw2, lw2, lw2);
    } else if (kind === 'lens') {
      c.beginPath();
      c.moveTo(cx, h * 0.1);
      c.quadraticCurveTo(w * 0.86, cy, cx, h * 0.9);
      c.quadraticCurveTo(w * 0.14, cy, cx, h * 0.1);
      c.closePath(); c.stroke();
    } else if (kind === 'triangle') {
      c.beginPath();
      c.moveTo(w * 0.1, h * 0.86); c.lineTo(w * 0.9, h * 0.86); c.lineTo(w * 0.1, h * 0.14);
      c.closePath(); c.stroke();
      c.beginPath();
      c.moveTo(w * 0.1, h * 0.72); c.lineTo(w * 0.24, h * 0.72); c.lineTo(w * 0.24, h * 0.86);
      c.stroke();
    } else if (kind === 'angle') {
      c.beginPath();
      c.moveTo(w * 0.12, h * 0.86); c.lineTo(w * 0.9, h * 0.86);
      c.moveTo(w * 0.12, h * 0.86); c.lineTo(w * 0.72, h * 0.16);
      c.stroke();
      c.beginPath(); c.arc(w * 0.12, h * 0.86, m * 0.3, -Math.PI * 0.32, 0, false); c.stroke();
    } else if (kind === 'formula') {
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.direction = 'ltr';
      c.font = '800 ' + Math.round(Math.min(h * 0.5, w * 0.24)) + 'px Cairo, system-ui, sans-serif';
      c.fillText('V = I R', cx, cy);
    }
    c.restore();
  }

  function lead(c, x1, y1, x2, y2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }

  function drawSymbolInto(c, id, w, h, color, lw) {
    var y = h / 2;
    c.save();
    c.strokeStyle = color; c.fillStyle = color;
    c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round';
    var r = Math.min(w, h) * 0.32;

    if (id === 'resistor') {
      lead(c, 0, y, w * 0.18, y);
      var x0 = w * 0.18, x1 = w * 0.82, n = 6, step = (x1 - x0) / n, amp = h * 0.26;
      c.beginPath(); c.moveTo(x0, y);
      for (var i = 0; i < n; i++) {
        c.lineTo(x0 + step * (i + 0.5), y + (i % 2 === 0 ? -amp : amp));
      }
      c.lineTo(x1, y); c.stroke();
      lead(c, x1, y, w, y);
    } else if (id === 'capacitor') {
      lead(c, 0, y, w * 0.42, y);
      lead(c, w * 0.42, h * 0.2, w * 0.42, h * 0.8);
      lead(c, w * 0.58, h * 0.2, w * 0.58, h * 0.8);
      lead(c, w * 0.58, y, w, y);
    } else if (id === 'inductor') {
      lead(c, 0, y, w * 0.2, y);
      var bx = w * 0.2, bw = w * 0.6 / 4;
      for (var k = 0; k < 4; k++) {
        c.beginPath();
        c.arc(bx + bw * (k + 0.5), y, bw / 2, Math.PI, 0, false);
        c.stroke();
      }
      lead(c, w * 0.8, y, w, y);
    } else if (id === 'battery') {
      lead(c, 0, y, w * 0.34, y);
      var xs = [0.34, 0.46, 0.56, 0.68], longs = [true, false, true, false];
      xs.forEach(function (fx, idx) {
        var half = longs[idx] ? h * 0.26 : h * 0.14;
        lead(c, w * fx, y - half, w * fx, y + half);
      });
      lead(c, w * 0.68, y, w, y);
    } else if (id === 'ac') {
      lead(c, 0, y, w / 2 - r, y);
      lead(c, w / 2 + r, y, w, y);
      c.beginPath(); c.arc(w / 2, y, r, 0, 6.2832); c.stroke();
      c.beginPath();
      var n2 = 22;
      for (var t = 0; t <= n2; t++) {
        var px = w / 2 - r * 0.55 + (1.1 * r) * (t / n2);
        var py = y - Math.sin((t / n2) * Math.PI * 2) * r * 0.42;
        if (t === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.stroke();
    } else if (id === 'switch') {
      lead(c, 0, y, w * 0.3, y);
      lead(c, w * 0.7, y, w, y);
      c.beginPath(); c.arc(w * 0.3, y, lw * 1.4, 0, 6.2832); c.fill();
      c.beginPath(); c.arc(w * 0.7, y, lw * 1.4, 0, 6.2832); c.fill();
      lead(c, w * 0.3, y, w * 0.72, y - h * 0.28);
    } else if (id === 'lamp') {
      lead(c, 0, y, w / 2 - r, y);
      lead(c, w / 2 + r, y, w, y);
      c.beginPath(); c.arc(w / 2, y, r, 0, 6.2832); c.stroke();
      var d = r * 0.7;
      lead(c, w / 2 - d, y - d, w / 2 + d, y + d);
      lead(c, w / 2 + d, y - d, w / 2 - d, y + d);
    } else if (id === 'ammeter' || id === 'voltmeter') {
      lead(c, 0, y, w / 2 - r, y);
      lead(c, w / 2 + r, y, w, y);
      c.beginPath(); c.arc(w / 2, y, r, 0, 6.2832); c.stroke();
      c.font = '700 ' + Math.round(r * 1.1) + 'px Cairo, system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(id === 'ammeter' ? 'A' : 'V', w / 2, y + 1);
    } else if (id === 'ground') {
      lead(c, w / 2, 0, w / 2, h * 0.42);
      lead(c, w * 0.2, h * 0.42, w * 0.8, h * 0.42);
      lead(c, w * 0.3, h * 0.62, w * 0.7, h * 0.62);
      lead(c, w * 0.41, h * 0.82, w * 0.59, h * 0.82);
    } else if (id === 'diode') {
      lead(c, 0, y, w * 0.3, y);
      lead(c, w * 0.64, y, w, y);
      c.beginPath();
      c.moveTo(w * 0.3, y - h * 0.28); c.lineTo(w * 0.3, y + h * 0.28); c.lineTo(w * 0.64, y);
      c.closePath(); c.fill();
      lead(c, w * 0.64, y - h * 0.28, w * 0.64, y + h * 0.28);
    } else if (id === 'transistor') {
      c.beginPath(); c.arc(w / 2, y, r * 1.15, 0, 6.2832); c.stroke();
      lead(c, 0, y, w * 0.42, y);
      lead(c, w * 0.42, y - h * 0.24, w * 0.42, y + h * 0.24);
      lead(c, w * 0.42, y - h * 0.12, w * 0.78, y - h * 0.3);
      lead(c, w * 0.78, y - h * 0.3, w * 0.92, y - h * 0.3);
      lead(c, w * 0.42, y + h * 0.12, w * 0.78, y + h * 0.3);
      lead(c, w * 0.78, y + h * 0.3, w * 0.92, y + h * 0.3);
      c.save();
      c.translate(w * 0.6, y + h * 0.21);
      c.rotate(Math.atan2(h * 0.18, w * 0.36));
      c.beginPath(); c.moveTo(0, 0); c.lineTo(-lw * 3.4, -lw * 2.1); c.lineTo(-lw * 3.4, lw * 2.1);
      c.closePath(); c.fill();
      c.restore();
    }
    c.restore();
  }

  function drawObject(c, o, objs) {
    if (o.type === 'sticky') drawSticky(c, o, objs);
    else if (o.type === 'rect' || o.type === 'ellipse') drawShape(c, o);
    else if (o.type === 'line' || o.type === 'arrow') drawLineObj(c, o);
    else if (o.type === 'path') drawPath(c, o);
    else if (o.type === 'text') drawTextObj(c, o);
    else if (o.type === 'symbol') {
      withRot(c, o, function () { drawSymbolInto(c, o.sym, o.w, o.h, ink(o.color || '#0F2A3D'), o.strokeW || 2.4); });
    }
    else if (o.type === 'sticker') {
      withRot(c, o, function () { drawStickerInto(c, o.kind, o.w, o.h, ink(o.color || '#0F2A3D'), o.strokeW || 4); });
    }
  }

  function drawDots(c) {
    if (SB.settings && SB.settings.grid === false) return;
    if (action) return; /* skip the dot grid while dragging/zooming: keeps old phones smooth */
    var v = SB.view();
    var step = 26 * v.z;
    if (step < 9) return;
    var ox = ((v.x % step) + step) % step;
    var oy = ((v.y % step) + step) % step;
    c.save();
    c.fillStyle = (SB.settings && SB.settings.theme === 'dark') ? '#C9D6E0' : '#DCE3E9';
    var r = Math.max(1, Math.min(1.5, 1.2 * v.z));
    for (var x = ox; x < W; x += step) {
      for (var y = oy; y < H; y += step) {
        c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill();
      }
    }
    c.restore();
  }

  function handlePositions(o) {
    var h = [[0, 0], [o.w / 2, 0], [o.w, 0], [o.w, o.h / 2], [o.w, o.h], [o.w / 2, o.h], [0, o.h], [0, o.h / 2]];
    return h.map(function (p) { return SB.toWorld(o, p[0], p[1]); });
  }

  function drawSelection(c, o) {
    var z = SB.view().z;
    if (o.type === 'line' || o.type === 'arrow' || o.type === 'path') {
      c.save();
      c.strokeStyle = '#F2A33C'; c.lineWidth = 2.2 / z;
      var b = SB.bbox(o), pad = 8 / z;
      c.strokeRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2);
      var ends = o.type === 'path' ? [o.points[0], o.points[o.points.length - 1]] : [[o.x1, o.y1], [o.x2, o.y2]];
      ends.forEach(function (p) {
        c.beginPath(); c.arc(p[0], p[1], 6 / z, 0, 6.2832);
        c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#F2A33C'; c.lineWidth = 2 / z; c.stroke();
      });
      c.restore();
      return;
    }
    c.save();
    var ctr = SB.center(o);
    c.translate(ctr.x, ctr.y); if (o.rot) c.rotate(o.rot); c.translate(-o.w / 2, -o.h / 2);
    c.shadowColor = 'rgba(242,163,60,.45)'; c.shadowBlur = 10 / z;
    c.strokeStyle = '#F2A33C'; c.lineWidth = 2.4 / z;
    c.strokeRect(-4 / z, -4 / z, o.w + 8 / z, o.h + 8 / z);
    c.shadowBlur = 0;
    var s = 9 / z;
    handlePositions(o).forEach(function (p, i) {
      var lp = SB.toLocal(o, p.x, p.y);
      c.beginPath();
      c.rect(lp.x - s / 2, lp.y - s / 2, s, s);
      c.fillStyle = '#fff'; c.fill();
      c.strokeStyle = '#F2A33C'; c.lineWidth = 2 / z; c.stroke();
    });
    c.beginPath();
    c.moveTo(o.w / 2, 0);
    c.lineTo(o.w / 2, -26 / z);
    c.strokeStyle = '#F2A33C'; c.lineWidth = 1.5 / z; c.stroke();
    c.beginPath(); c.arc(o.w / 2, -26 / z, 6 / z, 0, 6.2832);
    c.fillStyle = '#F2A33C'; c.fill();
    c.restore();
  }

  function drawLaser(c) {
    var pts = session.laser;
    if (!pts || !pts.length) return;
    var now = performance.now(), z = SB.view().z;
    c.save();
    c.globalCompositeOperation = 'source-over';
    var alive = pts.filter(function (p) { return now - p.t < 900; });
    session.laser = alive;
    for (var i = 0; i < alive.length; i++) {
      var a = 1 - (now - alive[i].t) / 900;
      c.beginPath();
      c.arc(alive[i].x, alive[i].y, (4 + 7 * a) / z, 0, 6.2832);
      c.fillStyle = 'rgba(242,163,60,' + (0.55 * a) + ')';
      c.fill();
    }
    c.restore();
  }

  function paintScene(c, p, forExport) {
    var objs = p.objects;
    for (var i = 0; i < objs.length; i++) drawObject(c, objs[i], objs);
    if (!forExport) {
      var o = session.sel ? SB.findObj(session.sel) : null;
      if (o) drawSelection(c, o);
    }
  }

  function render() {
    if (!ctx) return;
    var v = SB.view();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = (SB.settings && SB.settings.theme === 'dark') ? '#E9EFF4' : '#FAFBFC';
    ctx.fillRect(0, 0, W, H);
    drawDots(ctx);
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.scale(v.z, v.z);
    paintScene(ctx, SB.curPage(), false);
    drawLaser(ctx);
    ctx.restore();
  }

  var needFrame = true;
  function loop() {
    var laserAlive = session.laser && session.laser.length;
    if (session.dirty || laserAlive) {
      session.dirty = false;
      render();
      if (SB.updateEmptyState) SB.updateEmptyState();
    }
    requestAnimationFrame(loop);
  }

  /* draw one page fitted into a target canvas (thumbnails, PNG export) */
  function paintFitted(c, p, cw, ch, scale, bg) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cw, ch);
    if (bg) { c.fillStyle = bg; c.fillRect(0, 0, cw, ch); }
    var b = SB.contentBounds(p);
    var pad = bg ? 46 : 8;
    if (!b || b.w < 1 || b.h < 1) { b = { x: 0, y: 0, w: 800, h: 520 }; }
    var z = Math.min((cw - pad * 2) / b.w, (ch - pad * 2) / b.h);
    z = Math.min(z, scale || 1);
    var ox = (cw - b.w * z) / 2 - b.x * z;
    var oy = (ch - b.h * z) / 2 - b.y * z;
    c.save();
    c.translate(ox, oy);
    c.scale(z, z);
    if (bg) {
      c.fillStyle = '#DCE3E9';
      var step = 26;
      var x0 = Math.floor(-ox / z / step) * step, y0 = Math.floor(-oy / z / step) * step;
      var x1 = x0 + cw / z + step * 2, y1 = y0 + ch / z + step * 2;
      for (var x = x0; x < x1; x += step) for (var y = y0; y < y1; y += step) {
        c.beginPath(); c.arc(x, y, 1.1, 0, 6.2832); c.fill();
      }
    }
    paintScene(c, p, true);
    c.restore();
  }

  SB.initCanvas = initCanvas;
  SB.symbols = SYMBOLS;
  SB.stickers = STICKERS;
  SB.drawStickerInto = drawStickerInto;
  SB.ink = ink;
  SB.drawSymbolInto = drawSymbolInto;
  SB.render = render;
  SB.paintScene = paintScene;
  SB.paintFitted = paintFitted;
  SB.handlePositions = handlePositions;
  SB.drawObject = drawObject;
  SB.canvasSize = function () { return { w: W, h: H }; };
})();


/* سبورة الباشمهندس — interaction */
(function () {
  'use strict';
  var SB = window.SB, state = SB.state, session = SB.session;
  var canvas, editor, pointers = new Map(), action = null, pinch = null;

  function rect() { return canvas.getBoundingClientRect(); }
  function pt(e) { var r = rect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  function initInteraction() {
    canvas = document.getElementById('board');
    editor = document.getElementById('editor');
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('dblclick', onDbl);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    editor.addEventListener('input', onEditInput);
    editor.addEventListener('blur', function () { closeEditor(true); });
    editor.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closeEditor(true); canvas.focus(); }
      e.stopPropagation();
    });
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  }

  /* ---------- selection handles ---------- */
  function handleAt(o, sx, sy) {
    if (!o) return null;
    var z = SB.view().z, p = { x: sx, y: sy };
    if (o.type === 'line' || o.type === 'arrow' || o.type === 'path') {
      var ends = o.type === 'path'
        ? [{ x: o.points[0][0], y: o.points[0][1] }, { x: o.points[o.points.length - 1][0], y: o.points[o.points.length - 1][1] }]
        : [{ x: o.x1, y: o.y1 }, { x: o.x2, y: o.y2 }];
      for (var i = 0; i < ends.length; i++) {
        if (dist(p, SB.worldToScreen(ends[i].x, ends[i].y)) < 14) return i === 0 ? 'p1' : 'p2';
      }
      return null;
    }
    var rh = SB.worldToScreen.apply(null, (function () { var w = SB.toWorld(o, o.w / 2, -26 / z); return [w.x, w.y]; })());
    if (dist(p, rh) < 15) return 'rotate';
    var hs = SB.handlePositions(o);
    for (var j = 0; j < hs.length; j++) {
      if (dist(p, SB.worldToScreen(hs[j].x, hs[j].y)) < 14) return j;
    }
    return null;
  }

  /* ---------- pointer down ---------- */
  function onDown(e) {
    if (session.editing) { closeEditor(true); }
    canvas.setPointerCapture(e.pointerId);
    var p = pt(e);
    pointers.set(e.pointerId, p);

    if (pointers.size === 2) { startPinch(); return; }
    if (pointers.size > 2) return;

    if (e.button === 1 || session.spaceDown) { action = { kind: 'pan', start: p, vx: SB.view().x, vy: SB.view().y }; canvas.classList.add('panning'); return; }

    var w = SB.screenToWorld(p.x, p.y);
    var tool = session.tool;
    var cur = SB.selObj();

    if (tool === 'select') {
      var h = handleAt(cur, p.x, p.y);
      if (h !== null && h !== undefined) {
        action = { kind: (h === 'rotate' ? 'rotate' : 'resize'), handle: h, obj: cur, start: p, orig: SB.deep(cur) };
        return;
      }
      var o = SB.objectAt(w.x, w.y);
      if (o) {
        if (session.sel === o.id) {
          action = { kind: 'tapdelete', obj: o, start: p, moved: false };
          return;
        }
        session.sel = o.id;
        action = { kind: 'drag', obj: o, start: p, orig: SB.deep(o), moved: false };
        SB.markDirty(); if (SB.onSelection) SB.onSelection(o);
        return;
      }
      session.sel = null; if (SB.onSelection) SB.onSelection(null);
      action = { kind: 'pan', start: p, vx: SB.view().x, vy: SB.view().y };
      canvas.classList.add('panning');
      SB.markDirty();
      return;
    }

    if (tool === 'sticky') {
      SB.pushHistory();
      var c = session.stickyColor || 0;
      var obj = { id: SB.uid(), type: 'sticky', x: w.x - 110, y: w.y - 85, w: 220, h: 170, rot: 0, color: c, text: '' };
      SB.curPage().objects.push(obj);
      session.sel = obj.id;
      SB.markDirty(); SB.scheduleSave();
      if (SB.onSelection) SB.onSelection(obj);
      beginEdit(obj);
      return;
    }

    if (tool === 'text') {
      SB.pushHistory();
      var t = { id: SB.uid(), type: 'text', x: w.x, y: w.y - 14, w: 340, h: 40, rot: 0, text: '', color: '#20303D', fontSize: 24 };
      SB.curPage().objects.push(t);
      session.sel = t.id;
      SB.markDirty();
      if (SB.onSelection) SB.onSelection(t);
      beginEdit(t);
      return;
    }

    if (tool === 'rect' || tool === 'ellipse') {
      SB.pushHistory();
      action = { kind: 'shape', start: w, type: tool, obj: { id: SB.uid(), type: tool, x: w.x, y: w.y, w: 1, h: 1, rot: 0, color: '#0F2A3D', strokeW: 2, dash: false, fill: 'transparent' } };
      SB.curPage().objects.push(action.obj);
      SB.markDirty();
      return;
    }

    if (tool === 'arrow' || tool === 'line') {
      SB.pushHistory();
      action = { kind: 'line', start: w, obj: { id: SB.uid(), type: tool, x1: w.x, y1: w.y, x2: w.x, y2: w.y, color: '#20303D', strokeW: 2.2, dash: false } };
      SB.curPage().objects.push(action.obj);
      var snapA = findAnchor(w.x, w.y, action.obj.id);
      if (snapA) { action.obj.x1 = snapA.x; action.obj.y1 = snapA.y; action.obj.a = { id: snapA.id, k: snapA.k }; }
      SB.markDirty();
      return;
    }

    if (tool === 'pen') {
      SB.pushHistory();
      var path = { id: SB.uid(), type: 'path', points: [[w.x, w.y, e.pressure || 0.5]], color: session.inkColor || '#0F2A3D', strokeW: session.strokeW || 3 };
      SB.curPage().objects.push(path);
      action = { kind: 'pen', obj: path };
      SB.markDirty();
      return;
    }

    if (tool === 'eraser') {
      SB.pushHistory();
      action = { kind: 'erase', any: false };
      eraseAt(w);
      return;
    }

    if (tool === 'laser') {
      session.laser = session.laser || [];
      session.laser.push({ x: w.x, y: w.y, t: performance.now() });
      action = { kind: 'laser' };
      SB.markDirty();
      return;
    }
  }

  /* ---------- pointer move ---------- */
  function onMove(e) {
    var p = pt(e);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);

    if (pinch) { updatePinch(); return; }
    if (!action) {
      if (session.tool === 'laser' && pointers.size) return;
      return;
    }
    var w = SB.screenToWorld(p.x, p.y);

    if (action.kind === 'pan') {
      SB.view().x = action.vx + (p.x - action.start.x);
      SB.view().y = action.vy + (p.y - action.start.y);
      SB.markDirty(); return;
    }

    if (action.kind === 'tapdelete') {
      var ddx = (p.x - action.start.x), ddy = (p.y - action.start.y);
      if (Math.hypot(ddx, ddy) < 7) return;
      action.kind = 'drag';
      action.orig = SB.deep(action.obj);
      action.moved = false;
      SB.pushHistory();
      action.moved = true;
    }

    if (action.kind === 'drag') {
      var dx = (p.x - action.start.x) / SB.view().z, dy = (p.y - action.start.y) / SB.view().z;
      if (!action.moved && Math.hypot(dx, dy) * SB.view().z > 2) { SB.pushHistory(); action.moved = true; }
      var o = action.obj;
      if (o.type === 'line' || o.type === 'arrow') {
        o.x1 = action.orig.x1 + dx; o.y1 = action.orig.y1 + dy;
        o.x2 = action.orig.x2 + dx; o.y2 = action.orig.y2 + dy;
      } else if (o.type === 'path') {
        o.points = action.orig.points.map(function (q) { return [q[0] + dx, q[1] + dy, q[2]]; });
      } else {
        o.x = action.orig.x + dx; o.y = action.orig.y + dy;
      }
      SB.markDirty(); SB.scheduleSave(); return;
    }

    if (action.kind === 'resize') {
      applyResize(action, w);
      SB.markDirty(); SB.scheduleSave(); return;
    }

    if (action.kind === 'rotate') {
      var ctr = SB.center(action.obj);
      var ang = Math.atan2(w.y - ctr.y, w.x - ctr.x) + Math.PI / 2;
      if (e.shiftKey) ang = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12);
      action.obj.rot = ang;
      SB.markDirty(); SB.scheduleSave(); return;
    }

    if (action.kind === 'shape') {
      var o2 = action.obj;
      o2.x = Math.min(action.start.x, w.x);
      o2.y = Math.min(action.start.y, w.y);
      o2.w = Math.max(2, Math.abs(w.x - action.start.x));
      o2.h = Math.max(2, Math.abs(w.y - action.start.y));
      if (e.shiftKey) { var s = Math.max(o2.w, o2.h); o2.w = s; o2.h = s; }
      SB.markDirty(); return;
    }

    if (action.kind === 'line') {
      var o3 = action.obj;
      o3.x2 = w.x; o3.y2 = w.y;
      if (e.shiftKey) {
        var a = Math.atan2(w.y - o3.y1, w.x - o3.x1);
        a = Math.round(a / (Math.PI / 12)) * (Math.PI / 12);
        var len = Math.hypot(w.x - o3.x1, w.y - o3.y1);
        o3.x2 = o3.x1 + Math.cos(a) * len; o3.y2 = o3.y1 + Math.sin(a) * len;
      }
      if (!e.shiftKey) {
        var snapB = findAnchor(o3.x2, o3.y2, o3.id);
        action.snapB = snapB || null;
        if (snapB) { o3.x2 = snapB.x; o3.y2 = snapB.y; }
      }
      SB.markDirty(); return;
    }

    if (action.kind === 'pen') {
      var pts = action.obj.points, last = pts[pts.length - 1];
      if (Math.hypot(w.x - last[0], w.y - last[1]) * SB.view().z < 1.6) return;
      pts.push([w.x, w.y, e.pressure || 0.5]);
      SB.markDirty(); return;
    }

    if (action.kind === 'erase') { eraseAt(w); return; }

    if (action.kind === 'laser') {
      session.laser.push({ x: w.x, y: w.y, t: performance.now() });
      SB.markDirty(); return;
    }
  }

  function applyResize(a, w) {
    var o = a.obj, orig = a.orig, h = a.handle;
    var cos = Math.cos(-(orig.rot || 0)), sin = Math.sin(-(orig.rot || 0));
    var oc = { x: orig.x + orig.w / 2, y: orig.y + orig.h / 2 };
    var dx = w.x - oc.x, dy = w.y - oc.y;
    var lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
    var l = -orig.w / 2, r = orig.w / 2, t = -orig.h / 2, b = orig.h / 2;
    if (h === 0) { l = lx; t = ly; }
    else if (h === 1) { t = ly; }
    else if (h === 2) { r = lx; t = ly; }
    else if (h === 3) { r = lx; }
    else if (h === 4) { r = lx; b = ly; }
    else if (h === 5) { b = ly; }
    else if (h === 6) { l = lx; b = ly; }
    else if (h === 7) { l = lx; }
    var nw = Math.max(24, r - l), nh = Math.max(24, b - t);
    if (h === 0 || h === 2 || h === 4 || h === 6) { nh = Math.max(24, nh); }
    var clx = (l + r) / 2, cly = (t + b) / 2;
    var rot = orig.rot || 0;
    var ncx = oc.x + clx * Math.cos(rot) - cly * Math.sin(rot);
    var ncy = oc.y + clx * Math.sin(rot) + cly * Math.cos(rot);
    o.w = nw; o.h = nh;
    o.x = ncx - nw / 2; o.y = ncy - nh / 2;
    if (o.type === 'text') o.fontSize = orig.fontSize;
  }

  function eraseAt(w) {
    var o = SB.objectAt(w.x, w.y);
    if (o) {
      if (action && action.kind === 'erase' && !action.any) { action.any = true; }
      SB.deleteObj(o.id);
      SB.markDirty(); SB.scheduleSave();
    }
  }

  /* ---------- pointer up ---------- */
  function onUp(e) {
    pointers.delete(e.pointerId);
    canvas.classList.remove('panning');
    if (pinch && pointers.size < 2) { pinch = null; }
    if (!action) return;
    var a = action; action = null;

    if (a.kind === 'shape' || a.kind === 'line') {
      var o = a.obj;
      var tooSmall = (a.kind === 'shape' && (o.w < 8 && o.h < 8)) ||
        (a.kind === 'line' && Math.hypot(o.x2 - o.x1, o.y2 - o.y1) < 8);
      if (a.kind === 'line' && !tooSmall) {
        var sa2 = findAnchor(o.x1, o.y1, o.id);
        if (sa2) { o.x1 = sa2.x; o.y1 = sa2.y; o.a = { id: sa2.id, k: sa2.k }; }
        var sb2 = findAnchor(o.x2, o.y2, o.id);
        if (sb2) { o.x2 = sb2.x; o.y2 = sb2.y; o.b = { id: sb2.id, k: sb2.k }; }
      }
      if (tooSmall) { SB.deleteObj(o.id); }
      else {
        session.sel = o.id;
        if (SB.onSelection) SB.onSelection(o);
        setTool('select', true);
      }
      SB.markDirty(); SB.scheduleSave();
    }

    if (a.kind === 'tapdelete') {
      SB.pushHistory();
      SB.deleteObj(a.obj.id);
      session.sel = null;
      if (SB.onSelection) SB.onSelection(null);
      SB.markDirty(); SB.scheduleSave();
      if (SB.toast) SB.toast('تم المسح');
    }

    if (a.kind === 'drag' || a.kind === 'resize' || a.kind === 'rotate') { SB.scheduleSave(); }
    if (a.kind === 'pen') {
      if (a.obj.points.length < 2) { SB.deleteObj(a.obj.id); }
      else { session.sel = null; if (SB.onSelection) SB.onSelection(null); }
      SB.scheduleSave();
    }
    if (a.kind === 'erase') { SB.scheduleSave(); }
  }

  /* ---------- pinch ---------- */
  function startPinch() {
    var arr = Array.from(pointers.values());
    var v = SB.view();
    pinch = {
      d0: Math.max(20, dist(arr[0], arr[1])),
      m0: { x: (arr[0].x + arr[1].x) / 2, y: (arr[0].y + arr[1].y) / 2 },
      z0: v.z, vx: v.x, vy: v.y
    };
    action = null;
    canvas.classList.remove('panning');
  }

  function updatePinch() {
    var arr = Array.from(pointers.values());
    if (arr.length < 2) return;
    var v = SB.view();
    var d = Math.max(20, dist(arr[0], arr[1]));
    var m = { x: (arr[0].x + arr[1].x) / 2, y: (arr[0].y + arr[1].y) / 2 };
    var z = SB.clamp(pinch.z0 * (d / pinch.d0), 0.15, 6);
    var wx = (pinch.m0.x - pinch.vx) / pinch.z0, wy = (pinch.m0.y - pinch.vy) / pinch.z0;
    v.z = z;
    v.x = m.x - wx * z;
    v.y = m.y - wy * z;
    SB.markDirty();
    if (SB.onZoom) SB.onZoom();
  }

  /* ---------- wheel ---------- */
  function onWheel(e) {
    e.preventDefault();
    var p = pt(e);
    if (e.shiftKey && !e.ctrlKey) {
      SB.view().x -= e.deltaY;
      SB.markDirty(); return;
    }
    var f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.0016));
    SB.zoomAt(p.x, p.y, f);
    SB.scheduleSave();
  }

  /* ---------- double click: edit text ---------- */
  function onDbl(e) {
    var p = pt(e), w = SB.screenToWorld(p.x, p.y);
    var o = SB.objectAt(w.x, w.y);
    if (o && (o.type === 'sticky' || o.type === 'text' || o.type === 'rect' || o.type === 'ellipse')) {
      session.sel = o.id;
      if (SB.onSelection) SB.onSelection(o);
      beginEdit(o);
    }
  }

  /* ---------- text editor overlay ---------- */
  function beginEdit(o) {
    if (!o) return;
    session.editing = { id: o.id };
    var b = SB.bbox(o);
    var tl = SB.worldToScreen(b.x, b.y);
    var z = SB.view().z;
    var isNote = o.type === 'sticky';
    var isShape = o.type === 'rect' || o.type === 'ellipse';
    var fs = (o.fontSize || (isNote ? 18 : 22)) * z;
    editor.hidden = false;
    editor.value = o.text || '';
    editor.style.left = (isNote ? tl.x + 8 * z : (isShape ? tl.x + 8 : tl.x)) + 'px';
    editor.style.top = (isNote ? tl.y + 34 * z : (isShape ? tl.y + 8 : tl.y - 4)) + 'px';
    editor.style.width = Math.max(40, (isNote ? b.w * z - 16 * z : (isShape ? b.w * z - 16 : Math.max(b.w * z, 200)))) + 'px';
    editor.style.height = (isNote ? Math.max(40, b.h * z - 46 * z) : (isShape ? Math.max(30, b.h * z - 16) : Math.max(fs * 1.6, b.h * z))) + 'px';
    editor.style.fontSize = Math.max(11, fs) + 'px';
    editor.style.lineHeight = '1.4';
    editor.style.fontWeight = isNote || isShape ? '700' : '600';
    editor.style.textAlign = (isNote || isShape || o.align === 'center') ? 'center' : (SB.hasAr(o.text) ? 'right' : 'left');
    editor.style.color = isNote ? '#233241' : (o.color || '#20303D');
    editor.style.background = isNote ? 'transparent' : 'rgba(255,255,255,.72)';
    editor.style.direction = SB.hasAr(o.text) ? 'rtl' : 'ltr';
    if (isShape) editor.style.background = 'transparent';
    setTimeout(function () { editor.focus(); editor.setSelectionRange(editor.value.length, editor.value.length); }, 10);
    SB.markDirty();
    if (SB.onEditStart) SB.onEditStart(o);
  }

  function onEditInput() {
    if (!session.editing) return;
    var o = SB.findObj(session.editing.id);
    if (!o) return;
    o.text = editor.value;
    if (o.type === 'text') {
      var z = SB.view().z;
      editor.style.height = Math.max(editor.scrollHeight, (o.fontSize || 22) * z * 1.4) + 'px';
    }
    SB.markDirty();
  }

  function closeEditor(commit) {
    if (!session.editing) return;
    var id = session.editing.id;
    var o = SB.findObj(id);
    session.editing = null;
    editor.hidden = true;
    if (o) {
      o.text = editor.value.replace(/\s+$/, '');
      if (!o.text && o.type === 'text') SB.deleteObj(id);
      else if (!o.text && (o.type === 'sticky')) o.text = '';
    }
    editor.value = '';
    if (commit) { SB.markDirty(); SB.scheduleSave(); }
    if (SB.onEditEnd) SB.onEditEnd();
  }

  function setTool(t, keepSel) {
    session.tool = t;
    if (!keepSel) { session.sel = null; if (SB.onSelection) SB.onSelection(null); }
    canvas.className = 'tool-' + t;
    if (SB.onTool) SB.onTool(t);
  }

  SB.initInteraction = initInteraction;
  SB.beginEdit = beginEdit;
  SB.closeEditor = closeEditor;
  SB.setTool = setTool;
  SB.editingOpen = function () { return !!session.editing; };
  SB.insertSymbol = function (s) {
    if (!session.editing) return;
    var start = editor.selectionStart || 0, end = editor.selectionEnd || 0;
    var v = editor.value;
    editor.value = v.slice(0, start) + s + v.slice(end);
    var pos = start + s.length;
    editor.setSelectionRange(pos, pos);
    editor.focus();
    onEditInput();
  };
  SB.deleteSelection = function () {
    if (!session.sel) return;
    SB.pushHistory();
    SB.deleteObj(session.sel);
    SB.markDirty(); SB.scheduleSave();
    if (SB.onSelection) SB.onSelection(null);
  };
})();
