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

  // ----- Succès : vérification différée après chaque sauvegarde -----
  let badgeTimer = null;
  function checkBadges() {
    const st = LA.store.state;
    const today = LA.logic.dateKey();
    const fresh = LA.logic.badges(st, today).filter((b) => b.value >= b.goal && !st.meta.badges[b.id]);
    if (!fresh.length) return;
    LA.store.update((s) => { fresh.forEach((b) => { s.meta.badges[b.id] = today; }); });
    LA.ui.toast('🏅 Succès débloqué : ' + fresh[0].icon + ' ' + fresh[0].title + (fresh.length > 1 ? ' (+' + (fresh.length - 1) + ' autres)' : ''));
    if (navigator.vibrate) navigator.vibrate([30, 60, 30]);
    if (current === 'motivation') rerender({ keepScroll: true });
  }
  LA.onSaved = () => { clearTimeout(badgeTimer); badgeTimer = setTimeout(checkBadges, 1200); };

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
  else setTimeout(checkBadges, 2500); // succès atteints sans nouvelle saisie (ex. jour 30 du programme)
  if (LA.welcome && LA.welcome.shouldShow(LA.store.state) && current === 'today') setTimeout(LA.welcome.open, 300);
  if (LA.mindtools) LA.mindtools.resume();

  // Raccourcis de l'icône (Android) : ./?a=water|meal|workout|focus
  (function shortcut() {
    const a = new URLSearchParams(location.search).get('a');
    if (!a) return;
    history.replaceState(null, '', location.pathname + '#today');
    if (LA.welcome && LA.welcome.shouldShow(LA.store.state)) return;
    const today = LA.logic.dateKey();
    if (current !== 'today') go('today');
    setTimeout(() => {
      if (a === 'water') {
        LA.store.editDay(today, (d) => { d.waterMl = (d.waterMl || 0) + 250; });
        rerender();
        LA.ui.toast('💧 +25 cl : ' + LA.ui.fmt.num(LA.store.getDay(today).waterMl / 1000, 2) + ' L aujourd’hui');
      } else if (a === 'meal') LA.sheets.meal(today, null);
      else if (a === 'workout') LA.sheets.workout(today, null, { plan: true });
      else if (a === 'focus' && LA.mindtools) LA.mindtools.openFocus();
    }, 200);
  })();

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
    // Une nouvelle version prend le contrôle : on propose de recharger (pas au tout premier install)
    let hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController) showUpdateBar();
      hadController = true;
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then((reg) => {
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
      }).catch(() => {});
    });
  }

  function showUpdateBar() {
    if (document.querySelector('.update-bar')) return;
    const bar = document.createElement('div');
    bar.className = 'update-bar';
    bar.setAttribute('role', 'status');
    bar.innerHTML = '<span>✨ Nouvelle version de Look AI installée</span><button type="button" class="btn btn-primary btn-sm" data-action="app-reload">Recharger</button>';
    document.body.appendChild(bar);
  }
  LA.ui.on('click', 'app-reload', () => { LA.store.flush(); location.reload(); });
})();
