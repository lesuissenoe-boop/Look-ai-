/* Look AI — persistance locale (localStorage) avec sauvegarde différée. */
(function () {
  'use strict';
  const LA = window.LA;
  const KEY = 'lookai.v1';
  let state = null;
  let timer = null;

  function load() {
    LA.logic.enableCache(true);
    let raw = null;
    try {
      raw = localStorage.getItem(KEY);
      state = LA.logic.normalizeState(raw ? JSON.parse(raw) : null);
    } catch (e) {
      // Données illisibles : on les met de côté au lieu de les écraser.
      try { if (raw) localStorage.setItem(KEY + '.corrompu.' + Date.now(), raw); } catch (_) { /* ignore */ }
      state = LA.logic.normalizeState(null);
      LA.loadError = e;
    }
    return state;
  }

  function save() {
    clearTimeout(timer); timer = null;
    try {
      state.updatedAt = Date.now();
      localStorage.setItem(KEY, JSON.stringify(state));
      if (LA.onSaved) LA.onSaved();
      return true;
    } catch (e) {
      if (LA.ui) LA.ui.toast('⚠️ Sauvegarde impossible (stockage plein ou bloqué). Exporte tes données.');
      return false;
    }
  }

  function saveSoon() { clearTimeout(timer); timer = setTimeout(save, 400); }
  function flush() { if (timer) save(); }

  function getDay(key) { return state.days[key] || LA.logic.emptyDay(); }

  function editDay(key, fn, opts) {
    const d = state.days[key] || (state.days[key] = LA.logic.emptyDay());
    fn(d);
    if (LA.logic.isDayEmpty(d)) delete state.days[key];
    LA.logic.invalidate(key);
    if (opts && opts.soon) saveSoon(); else save();
    return d;
  }

  function update(fn) { fn(state); LA.logic.invalidate(); save(); }

  function replace(next) { state = LA.logic.normalizeState(next); LA.logic.invalidate(); save(); }

  function reset() {
    try { localStorage.removeItem(KEY); } catch (_) { /* ignore */ }
    state = LA.logic.normalizeState(null);
    LA.logic.invalidate();
    save();
  }

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  window.addEventListener('pagehide', flush);

  LA.store = {
    load, save, saveSoon, flush, getDay, editDay, update, replace, reset,
    get state() { return state; },
  };
})();
