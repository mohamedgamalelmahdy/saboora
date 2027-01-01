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
    eraser: '<path d="M7 20.5l-4.1-4.1a2 2 0 0 1 0-2.8l9.1-9.1a2 2 0 0 1 2.8 0l5.3 5.3a2 2 0 0 1 0 2.8L12.9 20.5z"/><path d="M20.5 20.5H7"/><path d="M5.2 11.4l8.5 8.5"/>',
    laser: '<circle cx="12" cy="12" r="2.8"/><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M6.2 6.2l2 2M15.8 15.8l2 2M17.8 6.2l-2 2M8.2 15.8l-2 2"/>'
  };
  var TOOLS = [
    { id: 'select', label: 'تحديد — دوسة تانية على العنصر بتمسحه', short: 'تحديد' },
    { id: 'eraser', label: 'ممحاة — امسح بالسحب', short: 'ممحاة' },
    { id: 'sticky', label: 'ستيكي نوت', short: 'ستيكي' },
    { id: 'text', label: 'نص', short: 'نص' },
    { id: 'rect', label: 'مستطيل', short: 'مستطيل' },
    { id: 'ellipse', label: 'دايرة', short: 'دايرة' },
    { id: 'arrow', label: 'سهم', short: 'سهم' },
    { id: 'line', label: 'خط', short: 'خط' },
    { id: 'pen', label: 'قلم', short: 'قلم' },
    { id: 'laser', label: 'ليزر', short: 'ليزر' }
  ];

  /* ---------------- toolbar ---------------- */
  function svg(name, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</svg>';
  }

  function buildToolbar() {
    var bar = document.getElementById('toolbar');
    var html = '';
    TOOLS.forEach(function (t) {
      html += '<button type="button" class="tool" data-tool="' + t.id + '" title="' + t.label + '" aria-label="' + t.label + '">' +
        svg(t.id) + '<span class="lbl">' + t.short + '</span></button>';
      if (t.id === 'select' || t.id === 'laser') html += '<span class="tool-sep"></span>';
    });
    html += '<span class="tool-spacer"></span>';
    html += '<button type="button" class="tool util" id="undoBtn" title="تراجع (Ctrl+Z)" aria-label="تراجع">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7L4.5 11.5 9 16"/><path d="M4.5 11.5h9a5.5 5.5 0 0 1 0 11H10"/></svg><span class="lbl">تراجع</span></button>';
    html += '<button type="button" class="tool util" id="redoBtn" title="إعادة (Ctrl+Shift+Z)" aria-label="إعادة">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 7l4.5 4.5L15 16"/><path d="M19.5 11.5h-9a5.5 5.5 0 0 0 0 11H14"/></svg><span class="lbl">إعادة</span></button>';
    html += '<button type="button" class="tool util danger" id="delBtn" title="حذف العنصر المحدد" aria-label="حذف العنصر المحدد">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M6 7l1 13h10l1-13"/><path d="M10.5 11v5M13.5 11v5"/></svg><span class="lbl">حذف</span></button>';
    html += '<button type="button" class="tool util danger" id="clearBtn" title="مسح كل العناصر في الصفحة" aria-label="مسح الكل">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18"/><path d="M5 20l1.6-9h10.8L19 20"/><path d="M8.5 7.5V5h7v2.5"/><path d="M9.5 14.5l5-3M14.5 14.5l-5-3"/></svg><span class="lbl">مسح الكل</span></button>';
    html += '<button type="button" class="tool util fs-btn" id="fsBtn" title="ملء الشاشة" aria-label="ملء الشاشة">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/></svg><span class="lbl">شاشة</span></button>';
    bar.innerHTML = html;

    bar.querySelectorAll('.tool[data-tool]').forEach(function (b) {
      b.addEventListener('click', function () { SB.setTool(b.dataset.tool); });
    });
    document.getElementById('undoBtn').addEventListener('click', function () { SB.undo(); });
    document.getElementById('redoBtn').addEventListener('click', function () { SB.redo(); });
    document.getElementById('fsBtn').addEventListener('click', toggleFullscreen);
    document.getElementById('delBtn').addEventListener('click', deleteSelected);
    document.getElementById('clearBtn').addEventListener('click', clearPage);
  }

  function deleteSelected() {
    if (!SB.session.sel) { toast('اختار عنصر الأول (بأداة التحديد)'); return; }
    SB.deleteSelection();
    toast('تم حذف العنصر');
  }

  function clearPage() {
    var n = SB.curPage().objects.length;
    if (!n) { toast('الصفحة فاضية بالفعل'); return; }
    SB.openModal({
      title: 'مسح الكل',
      text: 'هتمسح كل العناصر اللي في «' + SB.curPage().name + '» (مش هيتمسح باقي الصفحات). متأكد؟',
      input: false,
      okText: 'امسح',
      onOk: function () {
        SB.pushHistory();
        SB.curPage().objects = [];
        SB.session.sel = null;
        SB.onSelection(null);
        SB.markDirty(); SB.saveNow();
        toast('تم مسح الصفحة');
      }
    });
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

  /* ---------------- calculator ---------------- */
  var calc = { expr: '', ans: 0, mem: 0, deg: true, done: false };

  var CALC_KEYS = [
    [{ t: 'DEG', a: 'mode', cls: 'fn' }, { t: 'AC', a: 'ac', cls: 'ac' }, { t: '⌫', a: 'back', cls: 'fn' }, { t: '%', a: '%', cls: 'op' }, { t: '÷', a: '÷', cls: 'op' }],
    [{ t: '(', a: '(' }, { t: ')', a: ')' }, { t: 'x²', a: '²', cls: 'fn' }, { t: 'xʸ', a: '^', cls: 'fn' }, { t: '×', a: '×', cls: 'op' }],
    [{ t: 'sin', a: 'sin(', cls: 'fn' }, { t: 'cos', a: 'cos(', cls: 'fn' }, { t: 'tan', a: 'tan(', cls: 'fn' }, { t: '√', a: '√(', cls: 'fn' }, { t: '−', a: '−', cls: 'op' }],
    [{ t: 'log', a: 'log(', cls: 'fn' }, { t: 'ln', a: 'ln(', cls: 'fn' }, { t: 'π', a: 'π', cls: 'fn' }, { t: 'e', a: 'e', cls: 'fn' }, { t: '+', a: '+', cls: 'op' }],
    [{ t: '7', a: '7' }, { t: '8', a: '8' }, { t: '9', a: '9' }, { t: 'Ans', a: 'Ans', cls: 'fn' }, { t: '=', a: '=', cls: 'eq' }],
    [{ t: '4', a: '4' }, { t: '5', a: '5' }, { t: '6', a: '6' }, { t: 'M+', a: 'm+', cls: 'fn' }, { t: 'MR', a: 'mr', cls: 'fn' }],
    [{ t: '1', a: '1' }, { t: '2', a: '2' }, { t: '3', a: '3' }, { t: 'M−', a: 'm-', cls: 'fn' }, { t: 'MC', a: 'mc', cls: 'fn' }],
    [{ t: '0', a: '0', cls: 'wide' }, { t: '.', a: '.' }, { t: '±', a: 'neg', cls: 'fn' }]
  ];

  function buildCalc() {
    var pad = document.getElementById('calcPad');
    var html = '';
    CALC_KEYS.forEach(function (row) {
      row.forEach(function (k) {
        html += '<button type="button" data-k="' + k.a + '" class="' + (k.cls || '') + '">' + k.t + '</button>';
      });
    });
    pad.innerHTML = html;
    pad.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () { calcKey(b.dataset.k); });
    });
    document.getElementById('calcClose').addEventListener('click', function () { hideCalc(); });
    var drag = document.getElementById('calcDrag');
    var dragState = null;
    drag.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      var panel = document.getElementById('calc');
      var r = panel.getBoundingClientRect();
      dragState = { dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width };
      panel.style.left = r.left + 'px';
      panel.style.top = r.top + 'px';
      panel.style.bottom = 'auto';
      panel.style.transform = 'none';
      drag.setPointerCapture(e.pointerId);
    });
    drag.addEventListener('pointermove', function (e) {
      if (!dragState) return;
      var panel = document.getElementById('calc');
      var host = document.querySelector('.stage').getBoundingClientRect();
      var x = SB.clamp(e.clientX - dragState.dx - host.left, 4, host.width - dragState.w - 4);
      var y = SB.clamp(e.clientY - dragState.dy - host.top, 4, host.height - 80);
      panel.style.left = x + 'px';
      panel.style.top = y + 'px';
    });
    drag.addEventListener('pointerup', function () { dragState = null; });
    updateCalcScreen();
  }

  function showCalc() { document.getElementById('calc').hidden = false; }
  function hideCalc() { document.getElementById('calc').hidden = true; }
  function toggleCalc() {
    var el = document.getElementById('calc');
    el.hidden = !el.hidden;
    if (!el.hidden) { hideMenu(); closeSymbols(); }
  }

  function calcPretty(s) {
    return s.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−');
  }

  function evalExpr(src, ans, deg) {
    var s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/√/g, 'sqrt');
    var pos = 0;
    function ws() { while (pos < s.length && s[pos] === ' ') pos++; }
    function peek() { ws(); return s[pos]; }
    function eat(ch) { ws(); if (s[pos] === ch) { pos++; return true; } return false; }
    function num() {
      ws();
      var m = /^\d*\.?\d+/.exec(s.slice(pos));
      if (m) { pos += m[0].length; return parseFloat(m[0]); }
      if (s.startsWith('sqrt(', pos)) { pos += 5; var v0 = expr(); eat(')'); return Math.sqrt(v0); }
      var fm = /^(sin|cos|tan|log|ln)\(/.exec(s.slice(pos));
      if (fm) {
        pos += fm[0].length;
        var v = expr(); eat(')');
        var x = v;
        if (fm[1] === 'sin') return Math.sin(deg ? x * Math.PI / 180 : x);
        if (fm[1] === 'cos') return Math.cos(deg ? x * Math.PI / 180 : x);
        if (fm[1] === 'tan') return Math.tan(deg ? x * Math.PI / 180 : x);
        if (fm[1] === 'log') return Math.log10(x);
        return Math.log(x);
      }
      if (s.startsWith('Ans', pos)) { pos += 3; return ans; }
      if (s[pos] === 'π') { pos++; return Math.PI; }
      if (s[pos] === 'e' && !/[a-zA-Z]/.test(s[pos + 1] || '')) { pos++; return Math.E; }
      if (eat('(')) { var v1 = expr(); eat(')'); return v1; }
      throw new Error('bad');
    }
    function postfix() {
      var v = num();
      for (;;) {
        ws();
        if (s[pos] === '²') { pos++; v = v * v; }
        else if (s[pos] === '%') { pos++; v = v / 100; }
        else break;
      }
      return v;
    }
    function power() {
      var base = postfix();
      ws();
      if (s[pos] === '^') { pos++; return Math.pow(base, power()); }
      return base;
    }
    function unary() {
      ws();
      if (s[pos] === '-') { pos++; return -unary(); }
      if (s[pos] === '+') { pos++; return unary(); }
      return power();
    }
    function term() {
      var v = unary();
      for (;;) {
        ws();
        var ch = s[pos];
        if (ch === '*') { pos++; v = v * unary(); }
        else if (ch === '/') { pos++; v = v / unary(); }
        else break;
      }
      return v;
    }
    function expr() {
      var v = term();
      for (;;) {
        ws();
        var ch = s[pos];
        if (ch === '+') { pos++; v = v + term(); }
        else if (ch === '-') { pos++; v = v - term(); }
        else break;
      }
      return v;
    }
    var out = expr();
    ws();
    if (pos < s.length) throw new Error('trailing');
    if (!isFinite(out)) throw new Error('inf');
    return out;
  }

  function fmtNum(n) {
    if (!isFinite(n)) return 'خطأ';
    var r = Math.round(n * 1e10) / 1e10;
    var s = String(r);
    if (s.length > 14) s = r.toPrecision(10).replace(/0+$/, '').replace(/\.$/, '');
    return s;
  }

  function updateCalcScreen() {
    var e = document.getElementById('calcExpr');
    var r = document.getElementById('calcRes');
    var mem = document.getElementById('calcMem');
    var mode = document.getElementById('calcMode');
    if (!e) return;
    e.textContent = calc.expr || '0';
    if (calc.expr) {
      try { r.textContent = '= ' + fmtNum(evalExpr(calc.expr, calc.ans, calc.deg)); }
      catch (err) { r.innerHTML = '&nbsp;'; }
    } else { r.innerHTML = '&nbsp;'; }
    mem.hidden = !calc.mem;
    mode.textContent = calc.deg ? 'DEG' : 'RAD';
  }

  function calcKey(k) {
    if (k === 'ac') { calc.expr = ''; calc.done = false; }
    else if (k === 'back') { calc.expr = calc.expr.slice(0, -1); }
    else if (k === 'mode') { calc.deg = !calc.deg; }
    else if (k === '=') {
      try {
        var v = evalExpr(calc.expr, calc.ans, calc.deg);
        calc.ans = v;
        calc.expr = fmtNum(v);
        calc.done = true;
      } catch (e) { calc.expr = ''; document.getElementById('calcRes').textContent = 'خطأ في المعادلة'; }
    }
    else if (k === 'm+') { try { calc.mem += evalExpr(calc.expr, calc.ans, calc.deg); } catch (e) {} }
    else if (k === 'm-') { try { calc.mem -= evalExpr(calc.expr, calc.ans, calc.deg); } catch (e) {} }
    else if (k === 'mr') { calc.expr += fmtNum(calc.mem); }
    else if (k === 'mc') { calc.mem = 0; }
    else if (k === 'neg') {
      try { var nv = evalExpr(calc.expr, calc.ans, calc.deg); calc.expr = fmtNum(-nv); } catch (e) {}
    }
    else {
      if (calc.done && /[0-9.]/.test(k)) calc.expr = '';
      calc.done = false;
      calc.expr += k;
    }
    updateCalcScreen();
  }


  /* ---------------- sticker library ---------------- */
  function buildStickers() {
    var grid = document.getElementById('stickersGrid');
    var html = '<div class="st-sec">علامات وأسهم</div>';
    SB.stickers.forEach(function (s, i) {
      if (i === 6) html += '<div class="st-sec">فقاعات وإطارات</div>';
      if (i === 10) html += '<div class="st-sec">فيزياء ورياضة</div>';
      html += '<button type="button" class="st-btn" data-st="' + s.id + '"><canvas width="84" height="84"></canvas><span>' + s.label + '</span></button>';
    });
    grid.innerHTML = html;
    grid.querySelectorAll('.st-btn').forEach(function (btn) {
      var cv = btn.querySelector('canvas');
      var c = cv.getContext('2d');
      var st = SB.stickers.filter(function (x) { return x.id === btn.dataset.st; })[0];
      c.clearRect(0, 0, cv.width, cv.height);
      SB.drawStickerInto(c, st.id, cv.width, cv.height, st.c, 5);
      btn.addEventListener('click', function () {
        addSticker(btn.dataset.st);
        if (window.innerWidth <= 820) closeStickers();
      });
    });
    document.getElementById('stickersClose').addEventListener('click', closeStickers);
  }

  function addSticker(id) {
    var st = SB.stickers.filter(function (x) { return x.id === id; })[0] || SB.stickers[0];
    var s = SB.canvasSize();
    var c = SB.screenToWorld(s.w / 2, s.h / 2);
    var size = st.id === 'frame' || st.id === 'frameDash' ? 300 : 170;
    var hgt = st.id === 'frame' || st.id === 'frameDash' ? 190 : 170;
    SB.pushHistory();
    var o = { id: SB.uid(), type: 'sticker', kind: st.id, x: c.x - size / 2, y: c.y - hgt / 2, w: size, h: hgt, rot: 0, color: st.c, strokeW: 4 };
    SB.curPage().objects.push(o);
    SB.session.sel = o.id;
    SB.setTool('select', true);
    SB.onSelection(o);
    SB.markDirty(); SB.scheduleSave();
    toast('ستيكر: ' + st.label);
  }

  function showStickers() {
    document.getElementById('stickersPanel').hidden = false;
    hideCalc(); hideMenu(); closeSymbols();
  }
  function closeStickers() { document.getElementById('stickersPanel').hidden = true; }
  function toggleStickers() {
    var el = document.getElementById('stickersPanel');
    if (el.hidden) showStickers(); else closeStickers();
  }

  /* ---------------- theme ---------------- */
  var SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6"/></svg>';
  var MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8.2 8.2 0 0 1 9.6 4a8.5 8.5 0 1 0 10.4 10.5z"/></svg>';

  function applyTheme(t, save) {
    SB.settings.theme = t;
    document.documentElement.dataset.theme = t === 'dark' ? 'dark' : 'light';
    var b = document.getElementById('btnTheme');
    if (b) { b.innerHTML = t === 'dark' ? SUN : MOON; b.title = t === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'; }
    if (save) { try { localStorage.setItem('saboora.settings', JSON.stringify(SB.settings)); } catch (e) {} }
    SB.markDirty();
    if (SB.render) SB.render();
  }
  function toggleTheme() { applyTheme(SB.settings.theme === 'dark' ? 'light' : 'dark', true); }

  /* ---------------- electrical symbols panel ---------------- */
  function buildSymbols() {
    var grid = document.getElementById('symbolsGrid');
    var html = '';
    SB.symbols.forEach(function (s) {
      html += '<button type="button" class="sym-btn" data-sym="' + s.id + '"><canvas width="180" height="110"></canvas><span>' + s.label + '</span></button>';
    });
    grid.innerHTML = html;
    grid.querySelectorAll('.sym-btn').forEach(function (btn) {
      var cv = btn.querySelector('canvas');
      var c = cv.getContext('2d');
      c.clearRect(0, 0, cv.width, cv.height);
      SB.drawSymbolInto(c, btn.dataset.sym, cv.width, cv.height, '#20303D', 5);
      btn.addEventListener('click', function () {
        addSymbol(btn.dataset.sym);
        if (window.innerWidth <= 820) closeSymbols();
      });
    });
    document.getElementById('symbolsClose').addEventListener('click', closeSymbols);
  }

  function addSymbol(id) {
    var s = SB.canvasSize();
    var w = s.w / SB.view().z, h = s.h / SB.view().z;
    var c = SB.screenToWorld(s.w / 2, s.h / 2);
    SB.pushHistory();
    var o = { id: SB.uid(), type: 'symbol', sym: id, x: c.x - 90, y: c.y - 55, w: 180, h: 110, rot: 0, color: '#0F2A3D', strokeW: 2.4 };
    SB.curPage().objects.push(o);
    SB.session.sel = o.id;
    SB.setTool('select', true);
    SB.onSelection(o);
    SB.markDirty(); SB.scheduleSave();
    toast('اتحط على السبورة — حرّكه أو كبّره');
  }

  function showSymbols() {
    document.getElementById('symbolsPanel').hidden = false;
    hideCalc(); hideMenu(); closeStickers();
  }
  function closeSymbols() { document.getElementById('symbolsPanel').hidden = true; }
  function toggleSymbols() {
    var el = document.getElementById('symbolsPanel');
    if (el.hidden) showSymbols(); else closeSymbols();
  }

  /* ---------------- tasks menu ---------------- */
  var ICONS_UI = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    open: '<path d="M4 7h6l2 2h8v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/>',
    save: '<path d="M5 4h11l3 3v13H5z"/><path d="M9 4v5h6V4"/>',
    image: '<path d="M12 3v10"/><path d="M8 9.5L12 13.5l4-4"/><path d="M4 19h16"/>',
    json: '<path d="M9 4h6l3 3v13H6V4z"/><path d="M9 12h6M9 16h4"/>',
    share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.4 13.4l7.2 4M15.6 6.6l-7.2 4"/>',
    pages: '<rect x="4" y="4" width="11" height="16" rx="2"/><path d="M18 7v13"/>',
    addpage: '<rect x="4" y="4" width="10" height="16" rx="2"/><path d="M18 9v8M14 13h8"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M6 7l1 13h10l1-13"/>',
    zoomIn: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/><path d="M11 8.5v5M8.5 11h5"/>',
    zoomOut: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/><path d="M8.5 11h5"/>',
    fit: '<path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8 7h8"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 15h.01M12 15h.01M15.5 15h.01"/>',
    bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
    grid: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M4 15h16M10 4v16M15 4v16"/>',
    reset: '<path d="M4 12a8 8 0 1 1 3 6.2"/><path d="M4 19v-5h5"/>',
    star: '<path d="M12 3l2.6 5.6 6.1.8-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.4l6.1-.8z"/>',
    moon: '<path d="M20 14.5A8.2 8.2 0 0 1 9.6 4a8.5 8.5 0 1 0 10.4 10.5z"/>'
  };

  function menuIcon(k) {
    return '<span class="mi-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (ICONS_UI[k] || '') + '</svg></span>';
  }

  function buildMenu() {
    var body = document.getElementById('menuBody');
    var groups = [
      { sec: 'الأدوات السريعة', items: [
        { label: 'مكتبة الستيكرز', ic: 'star', fn: toggleStickers },
        { label: 'آلة حاسبة علمية', ic: 'calc', fn: toggleCalc },
        { label: 'الرموز الكهربية', ic: 'bolt', fn: toggleSymbols }
      ] },
      { sec: 'السبورة', items: [
        { label: 'جديد — سبورة فاضية', ic: 'plus', fn: newBoard },
        { label: 'فتح / استيراد JSON', ic: 'open', fn: function () { document.getElementById('importFile').click(); } },
        { label: 'حفظ', ic: 'save', kbd: 'Ctrl+S', fn: function () { SB.closeEditor(true); if (SB.saveNow()) toast('تم الحفظ'); } },
        { label: 'تصدير صورة PNG', ic: 'image', fn: exportPNG },
        { label: 'نسخة احتياطية JSON', ic: 'json', fn: exportJSON },
        { label: 'مشاركة اللينك', ic: 'share', fn: shareLink }
      ] },
      { sec: 'الصفحات', items: [
        { label: 'عرض الصفحات', ic: 'pages', fn: openPages },
        { label: 'إضافة صفحة', ic: 'addpage', fn: function () { SB.addPage(); renderPages(); updateZoom(); toast('صفحة جديدة'); } },
        { label: 'مسح كل العناصر في الصفحة', ic: 'trash', fn: clearPage, danger: true }
      ] },
      { sec: 'عرض وزوم', items: [
        { label: 'تكبير', ic: 'zoomIn', fn: function () { var s = SB.canvasSize(); SB.zoomAt(s.w / 2, s.h / 2, 1.25); } },
        { label: 'تصغير', ic: 'zoomOut', fn: function () { var s = SB.canvasSize(); SB.zoomAt(s.w / 2, s.h / 2, 0.8); } },
        { label: 'إعادة الضبط 100%', ic: 'fit', fn: function () { var s = SB.canvasSize(), v = SB.view(); var c = SB.screenToWorld(s.w / 2, s.h / 2); v.z = 1; v.x = s.w / 2 - c.x; v.y = s.h / 2 - c.y; SB.markDirty(); updateZoom(); } },
        { label: 'ملاءمة المحتوى', ic: 'fit', fn: function () { SB.fitToContent(); } }
      ] },
      { sec: 'إعدادات', items: [
        { label: 'الوضع الليلي', ic: 'moon', toggle: function () { return SB.settings.theme === 'dark'; }, fn: toggleTheme },
        { label: 'شبكة النقط', ic: 'grid', toggle: function () { return SB.settings.grid; }, fn: toggleGrid },
        { label: 'مسح بيانات السبورة من المتصفح', ic: 'reset', fn: resetAll, danger: true }
      ] }
    ];

    var html = '';
    groups.forEach(function (g) {
      html += '<div class="menu-sec">' + g.sec + '</div>';
      g.items.forEach(function (it, i) {
        html += '<button type="button" class="menu-item' + (it.toggle && it.toggle() ? ' on' : '') + (it.danger ? ' danger' : '') + '" data-g="' + g.sec + '" data-i="' + i + '">' +
          menuIcon(it.ic) + '<span>' + it.label + '</span>' +
          (it.kbd ? '<span class="mi-kbd">' + it.kbd + '</span>' : '') +
          (it.toggle ? '<span class="mi-kbd">' + (it.toggle() ? 'مفتوحة' : 'مقفولة') + '</span>' : '') +
          '</button>';
      });
    });
    html += '<div class="menu-foot">سبورة الباشمهندس — الإصدار v3</div>';
    body.innerHTML = html;

    body.querySelectorAll('.menu-item').forEach(function (b) {
      b.addEventListener('click', function () {
        var g = groups.find(function (x) { return x.sec === b.dataset.g; });
        var it = g.items[+b.dataset.i];
        hideMenu();
        it.fn();
      });
    });
    document.getElementById('menuClose').addEventListener('click', hideMenu);
  }

  function openMenuPanel() { buildMenu(); document.getElementById('menuPanel').hidden = false; hideCalc(); closeSymbols(); }
  function hideMenu() { document.getElementById('menuPanel').hidden = true; }
  function toggleMenu() {
    var el = document.getElementById('menuPanel');
    if (el.hidden) openMenuPanel(); else hideMenu();
  }

  function newBoard() {
    SB.openModal({
      title: 'سبورة جديدة', text: 'هتمسح كل الصفحات وتبدأ من صفحة فاضية. متأكد؟', input: false, okText: 'ابدأ',
      onOk: function () {
        SB.pushHistory();
        SB.state.pages = [SB.newPage('صفحة ١')];
        SB.state.active = 0;
        SB.session.sel = null;
        SB.fitToContent(); SB.markDirty(); SB.saveNow(); renderPages(); updateZoom();
        toast('سبورة جديدة');
      }
    });
  }

  function resetAll() {
    SB.openModal({
      title: 'مسح بيانات السبورة', text: 'هيمسح كل اللي محفوظ في المتصفح (كل الصفحات). متأكد؟', input: false, okText: 'امسح',
      onOk: function () { localStorage.clear(); location.reload(); }
    });
  }

  function toggleGrid() {
    SB.settings.grid = !SB.settings.grid;
    try { localStorage.setItem('saboora.settings', JSON.stringify(SB.settings)); } catch (e) {}
    SB.markDirty();
  }

  function openPages() {
    if (window.innerWidth <= 820) {
      document.getElementById('pagesPanel').classList.add('open');
      document.getElementById('backdrop').hidden = false;
    } else {
      toast('الصفحات على يمين الشاشة');
    }
  }

  function shareLink() {
    var url = location.href.split('?')[0];
    if (navigator.share) { navigator.share({ title: 'سبورة الباشمهندس', url: url }).catch(function () {}); }
    else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { toast('تم نسخ لينك السبورة'); }, function () { toast(url); });
    } else { toast(url); }
  }

  function bindHeader() {
    document.getElementById('btnSave').addEventListener('click', function () {
      SB.closeEditor(true);
      if (SB.saveNow()) toast('تم الحفظ');
    });
    document.getElementById('btnCalc').addEventListener('click', toggleCalc);
    document.getElementById('btnSymbols').addEventListener('click', toggleSymbols);
    document.getElementById('btnStickers').addEventListener('click', toggleStickers);
    document.getElementById('btnTheme').addEventListener('click', toggleTheme);
    document.getElementById('btnMenu').addEventListener('click', toggleMenu);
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

  /* ---------------- first run: empty board ---------------- */
  function seed() {
    state.pages = [SB.newPage('صفحة ١')];
    state.active = 0;
  }

  SB.updateEmptyState = function () {
    var el = document.getElementById('emptyState');
    if (!el) return;
    var empty = SB.curPage().objects.length === 0;
    el.hidden = !empty;
  };

  /* ---------------- init ---------------- */
  function init() {
    SB.settings = { grid: true, theme: 'light' };
    try {
      var st = JSON.parse(localStorage.getItem('saboora.settings') || 'null');
      if (st && typeof st.grid === 'boolean') SB.settings.grid = st.grid;
      if (st && (st.theme === 'dark' || st.theme === 'light')) SB.settings.theme = st.theme;
    } catch (e) {}
    var loaded = SB.load();
    if (!loaded) { seed(); SB.saveNow(); }
    SB.initCanvas();
    SB.initInteraction();
    buildToolbar();
    buildCalc();
    buildSymbols();
    buildStickers();
    applyTheme(SB.settings.theme || 'light', false);
    buildMenu();
    bindZoom();
    bindSymbols();
    bindHeader();
    bindKeys();
    SB.setTool('select', true);
    SB.updateEmptyState();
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
