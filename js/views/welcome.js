/* Look AI — accueil au premier lancement : profil, objectif, programme. */
(function () {
  'use strict';
  const LA = window.LA;
  const { esc, on } = LA.ui;
  const L = LA.logic, D = LA.defaults;

  let draft = null;

  function shouldShow(st) {
    return !st.meta.onboarded && !Object.keys(st.days).length && !st.profile.name && !st.profile.weightKg;
  }

  function render() {
    const opt = (list, cur) => list.map(([v, l]) => '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + esc(l) + '</option>').join('');
    const num = (key, label, attrs) => '<label class="field"><span>' + label + '</span><input type="number" inputmode="decimal" data-input="ob" data-key="' + key + '" data-type="num" value="' + esc(draft[key] === null ? '' : draft[key]) + '" ' + (attrs || '') + '></label>';
    return '<div class="form welcome">' +
      '<div class="welcome-hero"><img src="icons/icon.svg" alt="" width="56" height="56"><div><strong>Bienvenue sur Look AI</strong>' +
      '<span>Chaque jour : sommeil, nutrition, eau, entraînement, soins et mental. Un score sur 100, des courbes et un coach pour progresser.</span></div></div>' +
      '<div class="grid2"><label class="field"><span>Prénom</span><input type="text" maxlength="30" data-input="ob" data-key="name" value="' + esc(draft.name) + '" autofocus></label>' +
      num('age', 'Âge', 'min="10" max="99"') + '</div>' +
      '<div class="grid2">' + num('heightCm', 'Taille (cm)', 'min="100" max="250"') + num('weightKg', 'Poids (kg)', 'step="0.1" min="30" max="250"') + '</div>' +
      '<div class="grid2"><label class="field"><span>Sexe</span><select data-input="ob" data-key="sex">' + opt([['h', 'Homme'], ['f', 'Femme']], draft.sex) + '</select></label>' +
      '<label class="field"><span>Objectif</span><select data-input="ob" data-key="goal">' + opt(D.goals.map((g) => [g.id, g.label]), draft.goal) + '</select></label></div>' +
      '<label class="field"><span>Niveau d’activité</span><select data-input="ob" data-key="activity">' + opt(D.activityLevels.map((a) => [a.id, a.label]), draft.activity) + '</select></label>' +
      '<button type="button" class="chip" data-action="ob-program" aria-pressed="' + draft.program + '">Démarrer le programme 90 jours aujourd’hui</button>' +
      '<p class="hint">Tout reste sur ton téléphone. Tu pourras tout modifier dans Réglages.</p>' +
      '<div class="sheet-actions sheet-actions-col">' +
      '<button type="button" class="btn btn-primary" data-action="ob-go">C’est parti</button>' +
      '<div class="btn-row"><button type="button" class="btn btn-ghost btn-sm" data-action="ob-demo">Voir la démo d’abord</button><button type="button" class="btn btn-ghost btn-sm" data-action="ob-later">Plus tard</button></div>' +
      '</div></div>';
  }

  function open() {
    const p = LA.store.state.profile;
    draft = { name: p.name || '', age: p.age, heightCm: p.heightCm, weightKg: p.weightKg, sex: p.sex || 'h', goal: p.goal || 'muscle', activity: p.activity || 'actif', program: true };
    LA.ui.openSheet({ title: 'Configuration', render, onClose: () => { draft = null; } });
  }

  on('input', 'ob', (el) => { if (draft) draft[el.dataset.key] = LA.ui.parseInput(el); });
  on('click', 'ob-program', (el) => { if (!draft) return; draft.program = !draft.program; el.setAttribute('aria-pressed', String(draft.program)); });
  on('click', 'ob-go', () => {
    if (!draft) return;
    const d = draft;
    LA.store.update((s) => {
      s.profile.name = String(d.name || '').trim();
      ['age', 'heightCm', 'weightKg'].forEach((k) => { if (L.isNum(d[k]) && d[k] > 0) s.profile[k] = d[k]; });
      s.profile.sex = d.sex; s.profile.goal = d.goal; s.profile.activity = d.activity;
      if (d.program && !s.program.start) s.program.start = L.dateKey();
      s.meta.onboarded = true;
    });
    const name = LA.store.state.profile.name;
    LA.ui.closeSheet();
    LA.app.rerender();
    LA.ui.toast((name ? 'Bienvenue ' + name + ' ! ' : 'Bienvenue ! ') + 'Commence par ta nuit et ton premier verre d’eau 💧');
  });
  on('click', 'ob-later', () => {
    LA.store.update((s) => { s.meta.onboarded = true; });
    LA.ui.closeSheet();
  });
  on('click', 'ob-demo', () => {
    LA.ui.closeSheet();
    LA.store.replace(LA.demo.generate(L.dateKey(), 70));
    LA.app.rerender();
    LA.ui.toast('Données de démo chargées : Réglages → Tout effacer pour commencer pour de vrai');
  });

  LA.welcome = { shouldShow, open };
})();
