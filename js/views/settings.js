/* Look AI — écran « Réglages » : profil, objectifs, listes, apparence, installation, données. */
(function () {
  'use strict';
  const LA = window.LA;
  const { esc, fmt, on, uid } = LA.ui;
  const L = LA.logic, D = LA.defaults;

  const TARGETS = [
    ['sleepH', 'Sommeil (heures)', 0.25, 'recommandé 8 à 9 h'],
    ['bedtime', 'Heure de coucher visée', 'time', '22h30 – 23h30'],
    ['wake', 'Heure de réveil visée', 'time', '7h – 8h30'],
    ['waterL', 'Eau (litres / jour)', 0.25, 'selon soif, chaleur et sport'],
    ['meals', 'Repas par jour', 1, '3 repas + collation'],
    ['proteinPerKg', 'Protéines (g par kg)', 0.1, '1,6 à 2,2 g/kg'],
    ['steps', 'Pas par jour', 500, '8 000 à 12 000'],
    ['muscuWeek', 'Séances de muscu / semaine', 1, '4 à 5'],
    ['cardioWeek', 'Séances de cardio / semaine', 1, '2 à 3'],
    ['deepWork', 'Concentration (min / jour)', 15, 'blocs de 45 à 90 min'],
    ['learning', 'Apprentissage (min / jour)', 5, '30 à 60 min'],
    ['reading', 'Lecture (min / jour)', 5, '20 à 30 min'],
    ['meditation', 'Respiration / méditation (min)', 5, '10 min'],
    ['kcal', 'Calories / jour', 50, '0 = calcul automatique'],
    ['fatPct', 'Lipides (% des calories)', 1, '25 à 35 %'],
  ];
  const GOALS = D.goals.map((g) => [g.id, g.label]);
  const WHEN = [['matin', 'Matin'], ['soir', 'Soir'], ['jour', 'Journée']];

  function listEditor(list, title, hint, withWhen) {
    const st = LA.store.state;
    const items = st[list];
    return '<details class="list-edit"><summary><strong>' + title + '</strong><span class="muted small">' + items.length + '</span></summary>' +
      (hint ? '<p class="hint">' + hint + '</p>' : '') +
      '<ul>' + items.map((it, i) => {
        const label = typeof it === 'string' ? it : it.label;
        return '<li><span>' + esc(label) + '</span>' +
          (withWhen ? '<select data-change="li-when" data-list="' + list + '" data-i="' + i + '" aria-label="Moment">' + WHEN.map(([v, l]) => '<option value="' + v + '"' + ((it.when || 'jour') === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>' : '') +
          '<button type="button" class="icon-btn sm" data-action="li-del" data-list="' + list + '" data-i="' + i + '" aria-label="Supprimer ' + esc(label) + '">✕</button></li>';
      }).join('') + '</ul>' +
      '<form class="inline-form" data-submit="li-add" data-list="' + list + '"><input type="text" name="label" maxlength="60" placeholder="Ajouter…" required>' +
      (withWhen ? '<select name="when" aria-label="Moment">' + WHEN.map(([v, l]) => '<option value="' + v + '">' + l + '</option>').join('') + '</select>' : '') +
      '<button type="submit" class="btn btn-soft">Ajouter</button></form></details>';
  }

  function needsBlock(st) {
    const en = L.energyNeeds(st, L.dateKey());
    if (!en.kcal) return '<p class="hint needs-missing">Renseigne ' + esc(en.missing.join(', ')) + ' pour calculer tes besoins en calories et en protéines.</p>';
    return '<div class="needs"><div class="sub-label">Tes besoins estimés</div><div class="needs-grid">' +
      '<div><span>Calories</span><strong>' + fmt.num(en.kcal) + '</strong><small>' + (en.manual ? 'fixé à la main' : en.goal.label.toLowerCase()) + '</small></div>' +
      '<div><span>Protéines</span><strong>' + (en.protein || '–') + ' g</strong><small>' + fmt.num(st.targets.proteinPerKg, 1) + ' g/kg</small></div>' +
      '<div><span>Lipides</span><strong>' + en.fat + ' g</strong><small>' + st.targets.fatPct + ' %</small></div>' +
      '<div><span>Glucides</span><strong>' + en.carbs + ' g</strong><small>le reste</small></div></div>' +
      (en.tdee ? '<p class="hint">Métabolisme de base ' + fmt.num(en.bmr) + ' kcal × activité ' + fmt.num(en.activity.factor, 3) + ' = dépense ' + fmt.num(en.tdee) + ' kcal' + (en.manual ? '' : ', ajustée pour l’objectif (' + (en.goal.kcalPct > 0 ? '+' : '') + Math.round(en.goal.kcalPct * 100) + ' %)') + '. Le dernier poids noté dans « Corps » est utilisé.</p>' : '') +
      '</div>';
  }

  function remindersCard(st) {
    const r = st.reminders, t = st.targets;
    const row = (key, label, extra) => '<div class="rem-row"><button type="button" class="chip" data-action="rem-toggle" data-key="' + key + '" aria-pressed="' + !!r[key] + '">' + label + '</button>' + (extra || '') + '</div>';
    const time = (key) => '<input type="time" class="rem-time" data-change="rem-time" data-key="' + key + '" value="' + esc(r[key]) + '" aria-label="Heure">';
    const list = L.reminderList(st, L.dateKey());
    return '<section class="card"><div class="card-head"><h2>🔔 Rappels</h2><span class="card-meta">' + list.length + ' rappels</span></div>' +
      '<p class="hint">Les rappels sont ajoutés à l’agenda de ton téléphone : ils sonnent même app fermée, sans compte ni serveur. Choisis-les puis télécharge le fichier.</p>' +
      '<div class="rem-list">' +
      row('wake', '☀️ Réveil & lumière', '<span class="muted small">' + esc(t.wake) + '</span>') +
      row('water', '💧 Eau', (r.waterTimes || []).map((tm, i) => '<input type="time" class="rem-time" data-change="rem-water" data-i="' + i + '" value="' + esc(tm) + '" aria-label="Rappel eau ' + (i + 1) + '">').join('')) +
      row('workout', '🏋️ Séances prévues', time('workoutTime')) +
      row('screens', '📵 Écrans rangés', '<span class="muted small">coucher − 30 min</span>') +
      row('log', '📝 Remplir Look AI', time('logTime')) +
      row('review', '📅 Bilan du dimanche', time('reviewTime')) +
      '</div>' +
      '<details><summary>Aperçu des rappels</summary><ul class="rem-preview">' + list.map((x) => '<li><span>' + esc(x.time) + '</span>' + esc(x.title) + (x.days ? ' <small class="muted">(' + x.days.map((d) => ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'][d]).join(', ') + ')</small>' : '') + '</li>').join('') + '</ul></details>' +
      '<button type="button" class="btn btn-primary btn-block" data-action="ics"' + (list.length ? '' : ' disabled') + '>📅 Ajouter à mon agenda (.ics)</button>' +
      '<ul class="checklist small rem-help"><li><strong>iPhone</strong> : ouvre le fichier puis « Ajouter tout ». Crée un calendrier « Look AI » pour pouvoir tout retirer d’un coup.</li><li><strong>Android</strong> : ouvre le fichier téléchargé avec Google Agenda.</li><li>Tu changes tes horaires ? Supprime l’ancien calendrier, puis réimporte.</li></ul>' +
      '</section>';
  }

  function render(root) {
    const st = LA.store.state;
    const p = st.profile, t = st.targets;
    const days = Object.keys(st.days).length;
    const size = (() => { try { return Math.round((localStorage.getItem('lookai.v1') || '').length / 1024); } catch (_) { return 0; } })();
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;

    root.innerHTML = '<header class="top top-simple"><div class="top-title"><span class="eyebrow">Look AI</span><span class="h1">Réglages</span></div></header>' +

      '<section class="card"><div class="card-head"><h2>👤 Profil</h2></div><div class="grid2">' +
      '<label class="field"><span>Prénom</span><input type="text" maxlength="30" data-change="profile" data-key="name" value="' + esc(p.name) + '"></label>' +
      '<label class="field"><span>Âge</span><input type="number" inputmode="numeric" min="10" max="99" data-change="profile" data-key="age" data-type="int" value="' + esc(p.age === null ? '' : p.age) + '"></label>' +
      '<label class="field"><span>Taille (cm)</span><input type="number" inputmode="numeric" min="100" max="250" data-change="profile" data-key="heightCm" data-type="num" value="' + esc(p.heightCm === null ? '' : p.heightCm) + '"></label>' +
      '<label class="field"><span>Poids de référence (kg)</span><input type="number" inputmode="decimal" step="0.1" data-change="profile" data-key="weightKg" data-type="num" value="' + esc(p.weightKg === null ? '' : p.weightKg) + '"></label>' +
      '</div><div class="grid2">' +
      '<label class="field"><span>Sexe</span><select data-change="profile" data-key="sex">' + [['h', 'Homme'], ['f', 'Femme']].map(([v, l]) => '<option value="' + v + '"' + (p.sex === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
      '<label class="field"><span>Objectif principal</span><select data-change="profile" data-key="goal">' + GOALS.map(([v, l]) => '<option value="' + v + '"' + (p.goal === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>' +
      '</div><label class="field"><span>Niveau d’activité</span><select data-change="profile" data-key="activity">' + D.activityLevels.map((a) => '<option value="' + a.id + '"' + (p.activity === a.id ? ' selected' : '') + '>' + esc(a.label) + '</option>').join('') + '</select></label>' +
      needsBlock(st) + '</section>' +

      '<section class="card"><div class="card-head"><h2>🎯 Objectifs</h2></div><p class="hint">Mets 0 pour ignorer un critère dans le score.</p><div class="targets">' +
      TARGETS.map(([k, label, step, hint]) => '<label class="field target-field"><span>' + label + ' <small class="muted">' + hint + '</small></span>' +
        (step === 'time'
          ? '<input type="time" data-change="target" data-key="' + k + '" value="' + esc(t[k]) + '">'
          : '<input type="number" inputmode="decimal" min="0" step="' + step + '" data-change="target" data-key="' + k + '" data-type="num" value="' + esc(t[k]) + '">') + '</label>').join('') +
      '</div><details><summary>Comment le score est calculé</summary><ul class="checklist small">' +
      D.pillars.map((pl) => '<li><strong>' + pl.icon + ' ' + pl.label + ' (' + pl.weight + ' %)</strong> : ' + ({
        sleep: 'durée vs objectif (50 %), qualité (30 %), coucher proche de l’heure visée (20 %)',
        nutrition: 'nombre de repas (30 %), qualité moyenne (40 %), protéines vs objectif (30 %)',
        water: 'litres bus vs objectif',
        activity: 'séance faite ou jour de repos prévu (60 %), pas (40 %)',
        hygiene: 'part de ta routine de soins cochée',
        mind: 'minutes de concentration, apprentissage, lecture et méditation vs objectifs',
        habits: 'habitudes et compléments cochés',
      })[pl.id] + '</li>').join('') +
      '<li>Une donnée non renseignée compte 0. Une journée est « validée » à partir de ' + L.VALID + '/100.</li></ul></details></section>' +

      remindersCard(st) +
      '<section class="card"><div class="card-head"><h2>🧩 Mes listes</h2></div>' +
      listEditor('hygiene', '🧴 Routine hygiène & soins', 'Classe chaque soin au matin, au soir ou dans la journée.', true) +
      listEditor('habits', '✅ Habitudes', null, false) +
      listEditor('supplements', '💊 Compléments', 'Uniquement ceux que tu prends réellement.', false) +
      listEditor('exercises', '🏋️ Exercices de musculation', null, false) +
      '</section>' +

      '<section class="card"><div class="card-head"><h2>🎨 Apparence</h2></div><div class="seg" role="group" aria-label="Thème">' +
      [['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']].map(([v, l]) => '<button type="button" data-action="theme" data-value="' + v + '" aria-pressed="' + (st.ui.theme === v) + '">' + l + '</button>').join('') + '</div></section>' +

      '<section class="card"><div class="card-head"><h2>📲 Installer l’app</h2></div>' +
      (standalone ? '<p class="ok-line"><span aria-hidden="true">✓</span> L’app est installée sur cet appareil.</p>' :
        (LA.installPrompt ? '<button type="button" class="btn btn-primary btn-block" data-action="install">Installer Look AI</button>' : '') +
        '<ul class="checklist small">' +
        (ios ? '<li><strong>iPhone (Safari)</strong> : bouton Partager → « Sur l’écran d’accueil ».</li>' : '<li><strong>iPhone (Safari)</strong> : Partager → « Sur l’écran d’accueil ».</li><li><strong>Android (Chrome)</strong> : menu ⋮ → « Installer l’application ».</li>') +
        '<li>Une fois installée, l’app s’ouvre en plein écran et fonctionne hors connexion.</li></ul>') + '</section>' +

      '<section class="card"><div class="card-head"><h2>💾 Mes données</h2><span class="card-meta">' + fmt.plural(days, 'jour', 'jours') + ' · ' + size + ' Ko</span></div>' +
      '<p class="hint">Tout est stocké uniquement sur cet appareil. Exporte une sauvegarde régulièrement (et avant de changer de téléphone). Les photos de progression ne sont pas incluses dans le fichier.' + (st.meta.lastExport ? ' Dernière sauvegarde : ' + esc(fmt.dateMed(st.meta.lastExport)) + '.' : ' Aucune sauvegarde pour l’instant.') + '</p>' +
      '<div class="btn-col">' +
      '<button type="button" class="btn btn-soft btn-block" data-action="export">⬇️ Exporter une sauvegarde (.json)</button>' +
      '<button type="button" class="btn btn-ghost btn-block" data-action="export-csv">📊 Exporter pour un tableur (.csv)</button>' +
      '<label class="btn btn-soft btn-block file-like">⬆️ Importer une sauvegarde<input type="file" accept="application/json,.json" data-change="import"></label>' +
      '<button type="button" class="btn btn-ghost btn-block" data-action="demo-load">🧪 Charger des données de démo</button>' +
      '<button type="button" class="btn btn-danger btn-block" data-action="reset">Tout effacer</button>' +
      '</div></section>' +

      '<p class="footer-note">Look AI · suivi personnel, pas un avis médical.</p>';
  }

  function refreshNeeds() {
    const box = document.querySelector('.view .needs, .view .needs-missing');
    if (!box) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = needsBlock(LA.store.state);
    const next = tmp.firstElementChild;
    if (next && !next.classList.contains('needs')) next.classList.add('needs-missing');
    box.replaceWith(next);
  }

  on('change', 'profile', (el) => {
    const v = LA.ui.parseInput(el);
    LA.store.update((s) => { s.profile[el.dataset.key] = typeof v === 'string' ? v.trim() : v; });
    LA.ui.toast('Profil enregistré');
    refreshNeeds();
  });
  on('change', 'target', (el) => {
    let v = LA.ui.parseInput(el);
    if (typeof v === 'number' && v < 0) v = 0;
    if (v === null || v === '') v = el.dataset.type === 'num' ? 0 : '';
    LA.store.update((s) => { s.targets[el.dataset.key] = v; });
    LA.ui.toast('Objectif enregistré');
    refreshNeeds();
  });
  on('click', 'rem-toggle', (el) => {
    const k = el.dataset.key;
    LA.store.update((s) => { s.reminders[k] = !s.reminders[k]; });
    LA.app.rerender({ keepScroll: true });
  });
  on('change', 'rem-time', (el) => {
    if (!/^\d{2}:\d{2}$/.test(el.value)) return;
    LA.store.update((s) => { s.reminders[el.dataset.key] = el.value; });
    LA.app.rerender({ keepScroll: true });
  });
  on('change', 'rem-water', (el) => {
    if (!/^\d{2}:\d{2}$/.test(el.value)) return;
    LA.store.update((s) => { s.reminders.waterTimes[Number(el.dataset.i)] = el.value; });
    LA.app.rerender({ keepScroll: true });
  });
  on('click', 'ics', () => {
    LA.ui.download('look-ai-rappels.ics', L.buildICS(LA.store.state, L.dateKey()), 'text/calendar;charset=utf-8');
    LA.ui.toast('Fichier calendrier téléchargé : ouvre-le pour ajouter les rappels');
  });

  on('submit', 'li-add', (form) => {
    const list = form.dataset.list;
    const label = form.elements.label.value.trim();
    if (!label) return;
    LA.store.update((s) => {
      if (list === 'exercises') { if (!s.exercises.some((e) => e.toLowerCase() === label.toLowerCase())) s.exercises.push(label); }
      else s[list].push(Object.assign({ id: list.slice(0, 2) + '-' + uid(), label }, form.elements.when ? { when: form.elements.when.value } : {}));
    });
    LA.app.rerender({ keepScroll: true, openList: list });
  });
  on('click', 'li-del', (el) => {
    const list = el.dataset.list;
    LA.store.update((s) => { s[list].splice(Number(el.dataset.i), 1); });
    LA.app.rerender({ keepScroll: true, openList: list });
  });
  on('change', 'li-when', (el) => {
    LA.store.update((s) => { s[el.dataset.list][Number(el.dataset.i)].when = el.value; });
  });
  on('click', 'theme', (el) => {
    LA.store.update((s) => { s.ui.theme = el.dataset.value; });
    LA.app.applyTheme();
    LA.ui.setPressedInGroup(el, el.dataset.value);
  });
  on('click', 'install', async () => {
    const p = LA.installPrompt;
    if (!p) return;
    p.prompt();
    try { await p.userChoice; } catch (_) { /* ignore */ }
    LA.installPrompt = null;
    LA.app.rerender({ keepScroll: true });
  });
  on('click', 'export', () => {
    LA.store.update((s) => { s.meta.lastExport = L.dateKey(); });
    LA.ui.download('look-ai-sauvegarde-' + L.dateKey() + '.json', JSON.stringify(LA.store.state, null, 1));
    LA.ui.toast('Sauvegarde exportée');
    LA.app.rerender({ keepScroll: true });
  });
  on('click', 'export-csv', () => {
    LA.ui.download('look-ai-journees-' + L.dateKey() + '.csv', L.buildCSV(LA.store.state), 'text/csv;charset=utf-8');
    LA.ui.toast('Fichier CSV exporté (ouvrable dans Excel, Numbers ou Google Sheets)');
  });

  on('change', 'import', (el) => {
    const file = el.files && el.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data || typeof data !== 'object' || typeof data.days !== 'object') throw new Error('format');
        const n = Object.keys(data.days).length;
        if (!confirm('Importer ' + n + ' jours ? Tes données actuelles seront remplacées.')) return;
        LA.store.replace(data);
        LA.app.applyTheme();
        LA.ui.toast('Sauvegarde importée ✓');
        LA.app.rerender();
      } catch (e) {
        LA.ui.toast('Fichier invalide : ce n’est pas une sauvegarde Look AI.');
      } finally { el.value = ''; }
    };
    reader.readAsText(file);
  });
  on('click', 'demo-load', () => {
    const has = Object.keys(LA.store.state.days).length > 0;
    if (!confirm(has ? 'Remplacer TOUTES tes données par des données de démo ? (Exporte d’abord si tu veux les garder.)' : 'Charger 10 semaines de données fictives pour découvrir l’app ?')) return;
    LA.store.replace(LA.demo.generate(L.dateKey(), 70));
    LA.ui.toast('Données de démo chargées');
    LA.app.rerender();
  });
  on('click', 'reset', () => {
    if (!confirm('Effacer toutes tes données ? Cette action est irréversible.')) return;
    if (!confirm('Vraiment tout effacer ? Pense à exporter une sauvegarde avant.')) return;
    LA.store.reset();
    if (LA.photos) LA.photos.clear().catch(() => {});
    LA.app.applyTheme();
    LA.ui.toast('Données effacées');
    LA.app.go('today');
  });

  LA.views.settings = {
    title: 'Réglages', render,
    afterRender(root, opts) {
      if (opts && opts.openList) {
        const f = root.querySelector('form[data-list="' + opts.openList + '"]');
        if (f) f.closest('details').open = true;
      }
    },
  };
})();
