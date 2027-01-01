/* سبورة الباشمهندس — UI */
(function () {
  'use strict';
  var SB = window.SB, state = SB.state, session = SB.session;
  var $ = function (s) { return document.querySelector(s); };

  var ICONS = {
    select: '<path d="M5 3l6.6 16.2 2.3-6.4 6.4-2.3z"/>',
    sticky: '<path d="M4.5 5.5a1 1 0 0 1 1-1h13a1 1 0 0 1 1 1V14l-6 6h-8a1 1 0 0 1-1-1z"/><path d="M19.5 14h-4.5a1 1 0 0 0-1 1v5"/>',
    rect: '<rect x="4" y="6.5" width="16" height="11" rx="2.5"/>',
    ellipse: '<circle cx="12" cy="12" r="8"/>',
    arrow: '<path d="M6 18L18 6"/><path d="M10.5 6H18v7.5"/>',
    line: '<path d="M5.5 18.5L18.5 5.5"/>',
    pen: '<path d="M4 20l3.6-1 9.9-9.9a2.1 2.1 0 0 0-3-3L4.6 16z"/><path d="M13.4 5.6l3 3"/>',
    text: '<path d="M5 6.5h14"/><path d="M12 6.5v11"/><path d="M9 17.5h6"/>',
    eraser: '<path d="M9 20.5h11"/><path d="M4.8 14.9l7.4-7.4a2 2 0 0 1 2.8 0l3 3a2 2 0 0 1 0 2.8l-5.1 5.1H8.2z"/><path d="M9.5 10.2l4.6 4.6"/>',
    laser: '<circle cx="12" cy="12" r="2.8"/><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M6.2 6.2l2 2M15.8 15.8l2 2M17.8 6.2l-2 2M8.2 15.8l-2 2"/>'
  };
  var TOOLS = [
    { id: 'select', label: 'تحديد وتحريك' },
    { id: 'sticky', label: 'ستيكي نوت' },
    { id: 'rect', label: 'مستطيل' },
    { id: 'ellipse', label: 'دايرة' },
    { id: 'arrow', label: 'سهم' },
    { id: 'line', label: 'خط' },
    { id: 'pen', label: 'قلم' },
    { id: 'text', label: 'نص' },
    { id: 'eraser', label: 'ممحاة' },
    { id: 'laser', label: 'ليزر' }
  ];

  /* ---------------- toolbar ---------------- */
  function svg(name, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</svg>';
  }

  function buildToolbar() {
    var bar = document.getElementById('toolbar');
    var html = '';
    TOOLS.forEach(function (t, i) {
      html += '<button type="button" class="tool" data-tool="' + t.id + '" title="' + t.label + '" aria-label="' + t.label + '">' + svg(t.id) + '</button>';
      if (t.id === 'select' || t.id === 'eraser') html += '<span class="tool-sep"></span>';
    });
    html += '<span class="tool-spacer"></span>';
    html += '<button type="button" class="tool-sub" id="undoBtn" title="تراجع (Ctrl+Z)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7L4.5 11.5 9 16"/><path d="M4.5 11.5h9a5.5 5.5 0 0 1 0 11H10"/></svg></button>';
    html += '<button type="button" class="tool-sub" id="redoBtn" title="إعادة (Ctrl+Shift+Z)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 7l4.5 4.5L15 16"/><path d="M19.5 11.5h-9a5.5 5.5 0 0 0 0 11H14"/></svg></button>';
    html += '<button type="button" class="tool-sub" id="fsBtn" title="ملء الشاشة"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/></svg></button>';
    bar.innerHTML = html;

    bar.querySelectorAll('.tool').forEach(function (b) {
      b.addEventListener('click', function () { SB.setTool(b.dataset.tool); });
    });
    document.getElementById('undoBtn').addEventListener('click', function () { SB.undo(); });
    document.getElementById('redoBtn').addEventListener('click', function () { SB.redo(); });
    document.getElementById('fsBtn').addEventListener('click', toggleFullscreen);
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      (document.documentElement.requestFullscreen || function () {}).call(document.documentElement);
    } else {
      document.exitFullscreen();
    }
  }

  SB.onTool = function (t) {
    document.querySelectorAll('.tool').forEach(function (b) {
      b.classList.toggle('active', b.dataset.tool === t);
    });
  };

  /* ---------------- zoom ---------------- */
  function updateZoom() {
    var z = SB.view().z;
    var el = document.getElementById('zoomReset');
    if (el) el.textContent = Math.round(z * 100) + '%';
  }
  SB.onZoom = updateZoom;

  function bindZoom() {
    document.getElementById('zoomIn').addEventListener('click', function () {
      var s = SB.canvasSize(); SB.zoomAt(s.w / 2, s.h / 2, 1.25); SB.scheduleSave();
    });
    document.getElementById('zoomOut').addEventListener('click', function () {
      var s = SB.canvasSize(); SB.zoomAt(s.w / 2, s.h / 2, 0.8); SB.scheduleSave();
    });
    document.getElementById('zoomReset').addEventListener('click', function () {
      var s = SB.canvasSize(); var v = SB.view();
      var c = SB.screenToWorld(s.w / 2, s.h / 2);
      v.z = 1; v.x = s.w / 2 - c.x; v.y = s.h / 2 - c.y;
      SB.markDirty(); updateZoom(); SB.scheduleSave();
    });
    document.getElementById('btnFit').addEventListener('click', function () { SB.fitToContent(); SB.scheduleSave(); });
  }

  /* ---------------- save status ---------------- */
  function timeLabel(d) {
    var hh = d.getHours(), mm = d.getMinutes();
    var s = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
    return SB.toAr(s);
  }
  var thumbTimer = 0;
  SB.onSaving = function () {
    clearTimeout(thumbTimer);
    thumbTimer = setTimeout(refreshThumbs, 800);
    var el = document.getElementById('saveStatus');
    el.className = 'save-status saving';
    document.getElementById('saveText').textContent = 'جارٍ الحفظ…';
  };
  SB.onSaved = function (d) {
    var el = document.getElementById('saveStatus');
    el.className = 'save-status saved';
    document.getElementById('saveText').textContent = 'آخر حفظ ' + timeLabel(d);
  };
  SB.onSaveError = function () {
    toast('تعذّر الحفظ في المتصفح — اصدّر نسخة JSON');
  };

  /* ---------------- toast / modal ---------------- */
  var toastTimer = 0;
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2400);
  }
  SB.toast = toast;

  function openModal(opt) {
    var wrap = document.getElementById('modalWrap');
    document.getElementById('modalTitle').textContent = opt.title || '';
    document.getElementById('modalText').textContent = opt.text || '';
    var inp = document.getElementById('modalInput');
    inp.value = opt.value || '';
    inp.style.display = opt.input === false ? 'none' : 'block';
    var ok = document.getElementById('modalOk');
    ok.textContent = opt.okText || 'موافق';
    wrap.hidden = false;
    if (opt.input !== false) setTimeout(function () { inp.focus(); inp.select(); }, 30);
    function done() {
      wrap.hidden = true;
      ok.onclick = null; cancel.onclick = null; inp.onkeydown = null;
    }
    var cancel = document.getElementById('modalCancel');
    ok.onclick = function () { var v = inp.value; done(); if (opt.onOk) opt.onOk(v); };
    cancel.onclick = function () { done(); if (opt.onCancel) opt.onCancel(); };
    inp.onkeydown = function (e) {
      if (e.key === 'Enter') { e.preventDefault(); ok.click(); }
      if (e.key === 'Escape') { e.preventDefault(); cancel.click(); }
    };
  }
  SB.openModal = openModal;

  /* ---------------- export / import ---------------- */
  function download(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }

  function stamp() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function exportPNG() {
    SB.closeEditor(true);
    var p = SB.curPage();
    var b = SB.contentBounds(p) || { x: 0, y: 0, w: 1000, h: 700 };
    var pad = 60, scale = 2;
    var cw = Math.min(4000, Math.round((b.w + pad * 2) * scale));
    var ch = Math.min(4000, Math.round((b.h + pad * 2) * scale));
    var cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    var c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, cw, ch);
    SB.paintFitted(c, p, cw, ch, scale, '#fff');
    cv.toBlob(function (blob) {
      if (!blob) { toast('تعذّر إنشاء الصورة'); return; }
      download(blob, 'saboora-page-' + (state.active + 1) + '-' + stamp() + '.png');
      toast('تم تصدير الصورة');
    }, 'image/png');
  }

  function exportJSON() {
    SB.saveNow();
    var blob = new Blob([SB.serialize()], { type: 'application/json' });
    download(blob, 'saboora-backup-' + stamp() + '.json');
    toast('تم تصدير نسخة احتياطية');
  }

  function importJSON(file) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var d = JSON.parse(fr.result);
        if (!d || !Array.isArray(d.pages) || !d.pages.length) throw new Error('bad');
        SB.pushHistory();
        state.pages = d.pages.map(function (p) {
          return {
            id: p.id || SB.uid(),
            name: p.name || 'صفحة',
            objects: Array.isArray(p.objects) ? p.objects : [],
            view: p.view && p.view.z ? p.view : { x: 0, y: 0, z: 1 }
          };
        });
        state.active = SB.clamp(d.active || 0, 0, state.pages.length - 1);
        session.sel = null;
        SB.markDirty();
        SB.saveNow();
        renderPages();
        updateZoom();
        toast('تم استيراد السبورة');
      } catch (e) {
        toast('الملف غير صالح');
      }
    };
    fr.readAsText(file);
  }

  /* ---------------- floating menu ---------------- */
  var openMenuEl = null;
  function showMenu(anchor, items) {
    closeMenu();
    var m = document.createElement('div');
    m.className = 'menu';
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = it.label;
      if (it.danger) b.className = 'danger';
      b.onclick = function (e) { e.stopPropagation(); closeMenu(); it.onClick(); };
      m.appendChild(b);
    });
    document.body.appendChild(m);
    var r = anchor.getBoundingClientRect();
    m.style.top = (r.bottom + 6) + 'px';
    var mw = m.offsetWidth;
    var left = r.right - mw;
    if (left < 8) left = 8;
    m.style.left = left + 'px';
    openMenuEl = m;
    setTimeout(function () { document.addEventListener('pointerdown', onDocDown); }, 0);
  }
  function onDocDown(e) {
    if (openMenuEl && !openMenuEl.contains(e.target)) closeMenu();
  }
  function closeMenu() {
    if (openMenuEl) { openMenuEl.remove(); openMenuEl = null; document.removeEventListener('pointerdown', onDocDown); }
  }

  /* ---------------- pages panel ---------------- */
  var thumbCanvases = [];

  function refreshThumbs() {
    thumbCanvases.forEach(function (entry) {
      var p = state.pages[entry.i];
      if (!p || !entry.cv) return;
      var c = entry.cv.getContext('2d');
      SB.paintFitted(c, p, entry.cv.width, entry.cv.height, 1, null);
    });
    var items = document.querySelectorAll('.page-item');
    items.forEach(function (el, i) { el.classList.toggle('active', i === state.active); });
    var lt = document.getElementById('lessonTitle');
    if (lt) lt.textContent = SB.curPage().name;
  }
  SB.refreshThumbs = refreshThumbs;

  function renderPages() {
    thumbCanvases = [];
    var list = document.getElementById('pagesList');
    var count = document.getElementById('pagesCount');
    count.textContent = SB.toAr(state.pages.length);
    list.innerHTML = '';
    state.pages.forEach(function (p, i) {
      var item = document.createElement('div');
      item.className = 'page-item' + (i === state.active ? ' active' : '');
      var cv = document.createElement('canvas');
      cv.width = 380; cv.height = 250;
      item.appendChild(cv);
      var row = document.createElement('div');
      row.className = 'page-row';
      var nm = document.createElement('span');
      nm.className = 'page-name';
      nm.textContent = p.name;
      var menu = document.createElement('button');
      menu.type = 'button';
      menu.className = 'page-menu';
      menu.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
      row.appendChild(nm); row.appendChild(menu);
      item.appendChild(row);
      list.appendChild(item);

      var c = cv.getContext('2d');
      SB.paintFitted(c, p, cv.width, cv.height, 1, null);
      thumbCanvases.push({ i: i, cv: cv });

      item.addEventListener('click', function (e) {
        if (e.target.closest('.page-menu')) return;
        SB.selectPage(i);
        if (window.innerWidth <= 820) closePagesDrawer();
      });
      menu.addEventListener('click', function (e) {
        e.stopPropagation();
        showMenu(menu, [
          { label: 'إعادة تسمية', onClick: function () { renamePage(i); } },
          { label: 'نسخ الصفحة', onClick: function () { duplicatePage(i); } },
          { label: 'حذف الصفحة', danger: true, onClick: function () { confirmDeletePage(i); } }
        ]);
      });
    });
    var lt = document.getElementById('lessonTitle');
    if (lt) lt.textContent = SB.curPage().name;
  }
  SB.onPagesChanged = function () { renderPages(); updateZoom(); SB.markDirty(); if (SB.onSelection) SB.onSelection(SB.selObj()); };

  function renamePage(i) {
    var p = state.pages[i];
    SB.openModal({
      title: 'إعادة تسمية الصفحة',
      text: 'اكتب اسم جديد للصفحة.',
      value: p.name,
      okText: 'حفظ',
      onOk: function (v) {
        v = (v || '').trim();
        if (!v) return;
        SB.pushHistory();
        p.name = v;
        renderPages(); SB.scheduleSave(); SB.markDirty();
      }
    });
  }

  function duplicatePage(i) {
    SB.pushHistory();
    var src = state.pages[i];
    var copy = { id: SB.uid(), name: src.name + ' — نسخة', objects: SB.deep(src.objects), view: SB.deep(src.view) };
    state.pages.splice(i + 1, 0, copy);
    state.active = i + 1;
    renderPages(); SB.markDirty(); SB.scheduleSave();
  }

  function confirmDeletePage(i) {
    SB.openModal({
      title: 'حذف الصفحة',
      text: 'هتحذف «' + state.pages[i].name + '» وكل اللي عليها. متأكد؟',
      input: false,
      okText: 'حذف',
      onOk: function () {
        SB.deletePage(i);
        renderPages(); SB.scheduleSave(); updateZoom();
        toast('تم حذف الصفحة');
      }
    });
  }

  function closePagesDrawer() {
    document.getElementById('pagesPanel').classList.remove('open');
    document.getElementById('backdrop').hidden = true;
  }

  /* ---------------- inspector ---------------- */
  function buildInspector(o) {
    var insp = document.getElementById('inspector');
    if (!o) { insp.hidden = true; insp.innerHTML = ''; return; }
    insp.hidden = false;
    var html = '';
    var isSticky = o.type === 'sticky';
    var isShape = o.type === 'rect' || o.type === 'ellipse';
    var isLine = o.type === 'line' || o.type === 'arrow' || o.type === 'path';

    if (isSticky) {
      html += '<div class="swatches">';
      SB.NOTE_COLORS.forEach(function (c, i) {
        html += '<button type="button" class="sw' + (o.color === i ? ' on' : '') + '" data-note="' + i + '" style="background:' + c.bg + '" title="لون"></button>';
      });
      html += '</div><span class="insp-sep"></span>';
    } else {
      html += '<div class="swatches">';
      SB.INK.forEach(function (c) {
        html += '<button type="button" class="sw' + (o.color === c ? ' on' : '') + '" data-ink="' + c + '" style="background:' + c + '" title="لون"></button>';
      });
      html += '</div><span class="insp-sep"></span>';
    }

    if (isShape || isLine) {
      html += '<button type="button" class="insp-btn' + ((o.strokeW || 2) === 2 ? ' on' : '') + '" data-w="2">رفيع</button>';
      html += '<button type="button" class="insp-btn' + ((o.strokeW || 2) === 4 ? ' on' : '') + '" data-w="4">وسط</button>';
      html += '<button type="button" class="insp-btn' + ((o.strokeW || 2) === 6 ? ' on' : '') + '" data-w="6">غليظ</button>';
      html += '<button type="button" class="insp-btn' + (o.dash ? ' on' : '') + '" data-dash="1">متقطع</button>';
      html += '<span class="insp-sep"></span>';
    }
    if (isShape) {
      html += '<button type="button" class="insp-btn' + (o.fill && o.fill !== 'transparent' ? ' on' : '') + '" data-fill="1">تعبئة</button>';
      html += '<span class="insp-sep"></span>';
    }
    if (o.type === 'text') {
      html += '<button type="button" class="insp-btn" data-size="-1">أ−</button>';
      html += '<button type="button" class="insp-btn" data-size="1">أ+</button>';
      html += '<span class="insp-sep"></span>';
    }
    html += '<button type="button" class="insp-btn" data-act="dup">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5H6a2 2 0 0 0-2 2v9"/></svg>تكرار</button>';
    html += '<button type="button" class="insp-btn danger" data-act="del">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M6 7l1 13h10l1-13"/></svg>حذف</button>';
    insp.innerHTML = html;

    insp.querySelectorAll('[data-note]').forEach(function (b) {
      b.onclick = function () { SB.pushHistory(); o.color = +b.dataset.note; SB.markDirty(); SB.scheduleSave(); buildInspector(o); };
    });
    insp.querySelectorAll('[data-ink]').forEach(function (b) {
      b.onclick = function () { SB.pushHistory(); o.color = b.dataset.ink; SB.markDirty(); SB.scheduleSave(); buildInspector(o); };
    });
    insp.querySelectorAll('[data-w]').forEach(function (b) {
      b.onclick = function () { SB.pushHistory(); o.strokeW = +b.dataset.w; SB.markDirty(); SB.scheduleSave(); buildInspector(o); };
    });
    var dashBtn = insp.querySelector('[data-dash]');
    if (dashBtn) dashBtn.onclick = function () { SB.pushHistory(); o.dash = !o.dash; SB.markDirty(); SB.scheduleSave(); buildInspector(o); };
    var fillBtn = insp.querySelector('[data-fill]');
    if (fillBtn) fillBtn.onclick = function () {
      SB.pushHistory();
      o.fill = (o.fill && o.fill !== 'transparent') ? 'transparent' : '#FFFFFF';
      SB.markDirty(); SB.scheduleSave(); buildInspector(o);
    };
    insp.querySelectorAll('[data-size]').forEach(function (b) {
      b.onclick = function () {
        SB.pushHistory();
        o.fontSize = SB.clamp((o.fontSize || 22) + (+b.dataset.size) * 3, 10, 120);
        SB.markDirty(); SB.scheduleSave(); buildInspector(o);
      };
    });
    var dup = insp.querySelector('[data-act="dup"]');
    if (dup) dup.onclick = function () { SB.duplicateSel(); buildInspector(SB.selObj()); };
    var del = insp.querySelector('[data-act="del"]');
    if (del) del.onclick = function () { SB.deleteSelection(); };
  }
  SB.onSelection = function (o) { buildInspector(o); };

  /* ---------------- symbols + header ---------------- */
  function bindSymbols() {
    document.querySelectorAll('#symbar [data-sym]').forEach(function (b) {
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () { SB.insertSymbol(b.dataset.sym); });
    });
  }
  SB.onEditStart = function () {
    document.getElementById('symbar').classList.add('on');
    document.getElementById('inspector').hidden = true;
  };
  SB.onEditEnd = function () {
    document.getElementById('symbar').classList.remove('on');
    buildInspector(SB.selObj());
    var t = SB.session.tool;
    if (t === 'sticky' || t === 'text') SB.setTool('select', true);
  };

  function bindHeader() {
    document.getElementById('btnSave').addEventListener('click', function () {
      SB.closeEditor(true);
      if (SB.saveNow()) toast('تم الحفظ');
    });
    document.getElementById('btnShare').addEventListener('click', function () {
      var url = location.href;
      if (navigator.share) {
        navigator.share({ title: 'سبورة الباشمهندس', url: url }).catch(function () {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { toast('تم نسخ لينك السبورة'); }, function () { toast(url); });
      } else { toast(url); }
    });
    document.getElementById('btnExport').addEventListener('click', function (e) {
      var b = e.currentTarget;
      showMenu(b, [
        { label: 'صورة PNG للصفحة', onClick: exportPNG },
        { label: 'نسخة احتياطية JSON', onClick: exportJSON },
        { label: 'استيراد JSON', onClick: function () { document.getElementById('importFile').click(); } }
      ]);
    });
    document.getElementById('importFile').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) importJSON(e.target.files[0]);
      e.target.value = '';
    });
    document.getElementById('btnPages').addEventListener('click', function () {
      var panel = document.getElementById('pagesPanel');
      var open = panel.classList.toggle('open');
      document.getElementById('backdrop').hidden = !open;
    });
    document.getElementById('backdrop').addEventListener('click', closePagesDrawer);
    document.getElementById('addPage').addEventListener('click', function () {
      SB.addPage();
      renderPages(); updateZoom();
    });
  }

  /* ---------------- keyboard ---------------- */
  function bindKeys() {
    document.addEventListener('keydown', function (e) {
      var tag = (e.target.tagName || '').toLowerCase();
      var typing = tag === 'input' || tag === 'textarea' || e.target.isContentEditable;
      if (typing) return;
      var mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) SB.redo(); else SB.undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); SB.redo(); return; }
      if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); if (SB.saveNow()) toast('تم الحفظ'); return; }
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); SB.duplicateSel(); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (SB.session.sel) { e.preventDefault(); SB.deleteSelection(); }
        return;
      }
      if (e.key === 'Escape') { SB.setTool('select'); closePagesDrawer(); closeMenu(); return; }
      if (e.key === ' ') { SB.session.spaceDown = true; document.getElementById('board').classList.add('space'); e.preventDefault(); return; }
      if (e.key === 'Enter' && SB.session.sel) {
        var o = SB.selObj();
        if (o && (o.type === 'sticky' || o.type === 'text')) { SB.beginEdit(o); e.preventDefault(); }
        return;
      }
      if (e.key === '+' || e.key === '=') { var s = SB.canvasSize(); SB.zoomAt(s.w / 2, s.h / 2, 1.2); return; }
      if (e.key === '-') { var s2 = SB.canvasSize(); SB.zoomAt(s2.w / 2, s2.h / 2, 0.83); return; }
      var map = { v: 'select', s: 'sticky', r: 'rect', o: 'ellipse', a: 'arrow', l: 'line', p: 'pen', t: 'text', e: 'eraser', g: 'laser' };
      var k = e.key.toLowerCase();
      if (map[k] && !mod) { SB.setTool(map[k]); }
    });
    document.addEventListener('keyup', function (e) {
      if (e.key === ' ') { SB.session.spaceDown = false; document.getElementById('board').classList.remove('space'); }
    });
  }

  /* ---------------- seed ---------------- */
  function seed() {
    var p1 = SB.newPage('درس الفيزياء — الفصل الثالث');
    p1.objects = [
      { id: SB.uid(), type: 'rect', x: 520, y: 92, w: 320, h: 124, rot: 0, color: '#E1E8EE', strokeW: 2, dash: false, fill: '#FFFFFF', radius: 14 },
      { id: SB.uid(), type: 'text', x: 545, y: 118, w: 270, h: 90, rot: 0, align: 'center', text: 'مقاومات على التوالي\nR\u209C = R\u2081 + R\u2082', color: '#20303D', fontSize: 24 },
      { id: SB.uid(), type: 'sticky', x: 120, y: 150, w: 250, h: 180, rot: 0, color: 0, text: 'قانون أوم\nV = I × R' },
      { id: SB.uid(), type: 'sticky', x: 560, y: 290, w: 250, h: 170, rot: 0, color: 1, text: 'المقاومة تزيد\nبزيادة الطول' },
      { id: SB.uid(), type: 'sticky', x: 180, y: 420, w: 250, h: 160, rot: 0, color: 2, text: 'التوصيل على التوالي' },
      { id: SB.uid(), type: 'arrow', x1: 372, y1: 240, x2: 548, y2: 285, color: '#5B7A90', strokeW: 2, dash: true },
      { id: SB.uid(), type: 'arrow', x1: 250, y1: 334, x2: 350, y2: 418, color: '#5B7A90', strokeW: 2, dash: true },
      { id: SB.uid(), type: 'path', points: [[470, 470, .5], [492, 452, .5], [512, 486, .5], [534, 452, .5], [556, 486, .5], [578, 452, .5], [598, 470, .5]], color: '#F2A33C', strokeW: 4 },
      { id: SB.uid(), type: 'text', x: 462, y: 508, w: 160, h: 30, rot: 0, text: 'رسم بالقلم', color: '#8A99A6', fontSize: 15 }
    ];
    var p2 = SB.newPage('صفحة ٢');
    state.pages = [p1, p2];
    state.active = 0;
  }

  /* ---------------- init ---------------- */
  function init() {
    var loaded = SB.load();
    if (!loaded) { seed(); SB.saveNow(); }
    SB.initCanvas();
    SB.initInteraction();
    buildToolbar();
    bindZoom();
    bindSymbols();
    bindHeader();
    bindKeys();
    SB.setTool('select', true);
    renderPages();
    updateZoom();
    if (!loaded) SB.fitToContent();
    else if (!SB.contentVisible()) SB.fitToContent();
    if (SB.session.lastSaved) SB.onSaved(SB.session.lastSaved);
    SB.render();
    document.fonts && document.fonts.ready && document.fonts.ready.then(function () { SB.markDirty(); });
    window.addEventListener('beforeunload', function () { SB.saveNow(); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') SB.saveNow();
    });
    setTimeout(function () {
      var h = document.getElementById('hint');
      if (h) h.classList.add('hide');
    }, 9000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
