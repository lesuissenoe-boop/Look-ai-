/* Look AI — utilitaires d'interface : échappement, formats, événements délégués, feuilles, toasts. */
(function () {
  'use strict';
  const LA = window.LA;

  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const pad = (n) => String(n).padStart(2, '0');

  const fmt = {
    num(v, d) {
      if (v === null || v === undefined || isNaN(v)) return '–';
      return Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d || 0 });
    },
    liters(v) { return v === null || v === undefined ? '–' : fmt.num(v, 2) + ' L'; },
    hours(h) {
      if (h === null || h === undefined || isNaN(h)) return '–';
      let hh = Math.floor(h), mm = Math.round((h - hh) * 60);
      if (mm === 60) { hh++; mm = 0; }
      return hh + ' h ' + pad(mm);
    },
    dateLong(key) {
      const s = LA.logic.parseKey(key).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
      return s.charAt(0).toUpperCase() + s.slice(1);
    },
    dateMed(key) { return LA.logic.parseKey(key).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }); },
    dateShort(key) { const d = LA.logic.parseKey(key); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); },
    weekdayShort(key) { return LA.logic.parseKey(key).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', ''); },
    nowTime() { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); },
    plural(n, one, many) { return n + ' ' + (Math.abs(n) >= 2 ? many : one); },
  };

  /* ---------- Événements délégués ----------
   * data-action="nom" (clic), data-change="nom", data-input="nom", form[data-submit="nom"] */
  const handlers = { click: {}, change: {}, input: {}, submit: {} };
  function on(type, name, fn) { handlers[type][name] = fn; }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const fn = handlers.click[el.dataset.action];
    if (fn) { e.preventDefault(); fn(el, e); }
  });
  ['change', 'input'].forEach((type) => {
    document.addEventListener(type, (e) => {
      const el = e.target.closest('[data-' + type + ']');
      if (!el) return;
      const fn = handlers[type][el.dataset[type]];
      if (fn) fn(el, e);
    });
  });
  document.addEventListener('submit', (e) => {
    const form = e.target.closest('form[data-submit]');
    if (!form) return;
    e.preventDefault();
    const fn = handlers.submit[form.dataset.submit];
    if (fn) fn(form, e);
  });

  /* ---------- Feuille modale (bottom sheet) ---------- */
  let sheet = null;
  function openSheet(opts) {
    const root = document.getElementById('sheet-root');
    root.innerHTML =
      '<div class="sheet-backdrop" data-action="sheet-close"></div>' +
      '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">' +
      '<div class="sheet-head"><h2 id="sheet-title"></h2><button type="button" class="icon-btn" data-action="sheet-close" aria-label="Fermer">✕</button></div>' +
      '<div class="sheet-body"></div></div>';
    root.querySelector('#sheet-title').textContent = opts.title;
    root.classList.add('open');
    document.body.classList.add('no-scroll');
    sheet = { opts, body: root.querySelector('.sheet-body') };
    sheet.body.innerHTML = opts.render();
    const first = sheet.body.querySelector('[autofocus]');
    if (first) setTimeout(() => first.focus(), 50);
  }
  function refreshSheet() {
    if (!sheet) return;
    const top = sheet.body.scrollTop;
    sheet.body.innerHTML = sheet.opts.render();
    sheet.body.scrollTop = top;
  }
  function closeSheet() {
    const root = document.getElementById('sheet-root');
    root.classList.remove('open');
    root.innerHTML = '';
    document.body.classList.remove('no-scroll');
    const s = sheet; sheet = null;
    if (s && s.opts.onClose) s.opts.onClose();
  }
  on('click', 'sheet-close', closeSheet);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet) closeSheet(); });

  /* ---------- Toast ---------- */
  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  /* ---------- Petits composants HTML ---------- */
  function rating(path, value, max, opts) {
    opts = opts || {};
    let h = '<div class="rating' + (max > 5 ? ' rating-10' : '') + '" role="group" aria-label="' + esc(opts.label || '') + '">';
    for (let i = 1; i <= max; i++) {
      const lab = opts.labels ? opts.labels[i] : String(i);
      h += '<button type="button" class="rate" data-action="' + (opts.action || 'rate') + '" data-path="' + path + '" data-value="' + i + '" aria-pressed="' + (value === i) + '" title="' + esc(opts.titles ? opts.titles[i] : i) + '">' + esc(lab) + '</button>';
    }
    return h + '</div>';
  }

  function meter(pct, cls) {
    pct = Math.max(0, Math.min(100, Math.round(pct || 0)));
    return '<div class="meter ' + (cls || '') + '" role="img" aria-label="' + pct + ' %"><i style="width:' + pct + '%"></i></div>';
  }

  function setPressedInGroup(btn, value) {
    const group = btn.closest('.rating, .seg');
    if (!group) return;
    group.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(String(b.dataset.value) === String(value))));
  }

  function download(filename, text, type) {
    const blob = new Blob([text], { type: type || 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function getPath(obj, path) { return path.split('.').reduce((o, k) => (o ? o[k] : undefined), obj); }
  function setPath(obj, path, val) {
    const ks = path.split('.'); const last = ks.pop();
    let o = obj;
    for (const k of ks) { if (o[k] === undefined || o[k] === null || typeof o[k] !== 'object') o[k] = {}; o = o[k]; }
    o[last] = val;
  }
  function parseInput(el) {
    const t = el.dataset.type || 'text';
    const v = el.value;
    if (t === 'num' || t === 'int') {
      if (v === '' || v === null) return null;
      const n = t === 'int' ? parseInt(v, 10) : parseFloat(String(v).replace(',', '.'));
      return isFinite(n) ? n : null;
    }
    return v;
  }

  LA.ui = {
    esc, uid, fmt, on, openSheet, refreshSheet, closeSheet, toast, rating, meter,
    setPressedInGroup, download, getPath, setPath, parseInput,
    get sheetOpen() { return !!sheet; },
  };
  LA.views = LA.views || {};
})();
