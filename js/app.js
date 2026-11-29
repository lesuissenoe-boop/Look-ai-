/* Look AI — démarrage, navigation par onglets, thème, service worker. */
(function () {
  'use strict';
  const LA = window.LA;
  const ORDER = ['today', 'progress', 'program', 'motivation', 'settings'];
  let current = 'today';

  function applyTheme() {
    const th = (LA.store.state && LA.store.state.ui.theme) || 'auto';
    const root = document.documentElement;
    if (th === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', th);
    const dark = th === 'dark' || (th === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0b0b0b' : '#f4f4f6');
  }

  function rerender(opts) {
    opts = opts || {};
    const root = document.getElementById('view');
    const y = window.scrollY;
    const v = LA.views[current];
    v.render(root, opts);
    if (v.afterRender) v.afterRender(root, opts);
    if (opts.keepScroll) window.scrollTo(0, y);
    document.title = (current === 'today' ? '' : v.title + ' · ') + 'Look AI';
    document.querySelectorAll('.tabbar a').forEach((a) => {
      if (a.dataset.view === current) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  function route() {
    const name = (location.hash || '').replace('#', '') || 'today';
    current = ORDER.includes(name) ? name : 'today';
    if (LA.ui.sheetOpen) LA.ui.closeSheet();
    rerender();
    window.scrollTo(0, 0);
  }

  function go(name) {
    if (('#' + name) === location.hash) route();
    else location.hash = name;
  }

  LA.ui.on('click', 'go', (el) => go(el.dataset.view));

  LA.app = {
    rerender, go, applyTheme,
    get current() { return current; },
  };

  // ----- Démarrage -----
  LA.store.load();
  applyTheme();
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', applyTheme);
  }
  window.addEventListener('hashchange', route);
  route();
  if (LA.loadError) LA.ui.toast('⚠️ Données illisibles : une copie a été mise de côté.');

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && current === 'today' && LA.views.today.onVisible) LA.views.today.onVisible();
  });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    LA.installPrompt = e;
    if (current === 'settings') rerender({ keepScroll: true });
  });

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
