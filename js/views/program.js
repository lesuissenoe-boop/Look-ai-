/* Look AI — écran « Programme » : cycle de 90 jours, semaine type, modèles, guide. */
(function () {
  'use strict';
  const LA = window.LA;
  const { esc, fmt, on } = LA.ui;
  const L = LA.logic, D = LA.defaults;

  const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const TYPES = [['muscu', '🏋️ Muscu'], ['cardio', '🏃 Cardio'], ['sport', '⚽ Sport'], ['repos', '🛌 Repos']];

  function bilan(st, info, today) {
    // Compare la 1re semaine du programme aux 7 derniers jours
    const startKeys = L.rangeKeys(L.addDays(st.program.start, 6), 7);
    const endKeys = L.rangeKeys(today, 7);
    const a = L.periodStats(st, startKeys), b = L.periodStats(st, endKeys);
    if (info.day < 8 || !a.logged || !b.logged) return '<p class="muted small">Le bilan « semaine 1 vs aujourd’hui » apparaît à partir du 8e jour.</p>';
    const rows = [
      ['Score moyen', a.score, b.score, (v) => Math.round(v) + '/100'],
      ['Sommeil', a.sleepH, b.sleepH, fmt.hours],
      ['Eau', a.waterL, b.waterL, (v) => fmt.num(v, 2) + ' L'],
      ['Protéines', a.protein, b.protein, (v) => Math.round(v) + ' g'],
      ['Qualité des repas', a.mealQuality, b.mealQuality, (v) => fmt.num(v, 1) + '/5'],
      ['Pas', a.steps, b.steps, (v) => fmt.num(v)],
      ['Séances / semaine', a.muscu + a.cardio, b.muscu + b.cardio, (v) => fmt.num(v)],
      ['Cerveau actif', a.mindMin, b.mindMin, (v) => Math.round(v) + ' min'],
      ['Poids', a.weightAvg, b.weightAvg, (v) => fmt.num(v, 1) + ' kg'],
    ].filter((r) => L.isNum(r[1]) || L.isNum(r[2]));
    const prs = L.personalRecords(st).filter((r) => r.best.e1rm && r.first.e1rm).slice(0, 5);
    return '<div class="table-wrap" tabindex="0"><table class="cmp-table"><thead><tr><th></th><th>Semaine 1</th><th>7 derniers jours</th></tr></thead><tbody>' +
      rows.map((r) => '<tr><td>' + r[0] + '</td><td>' + (L.isNum(r[1]) ? r[3](r[1]) : '–') + '</td><td><strong>' + (L.isNum(r[2]) ? r[3](r[2]) : '–') + '</strong></td></tr>').join('') +
      prs.map((r) => '<tr><td>1RM ' + esc(r.name) + '</td><td>' + fmt.num(r.first.e1rm, 1) + ' kg</td><td><strong>' + fmt.num(r.best.e1rm, 1) + ' kg</strong></td></tr>').join('') +
      '</tbody></table></div>';
  }

  function programCard(st, today) {
    const info = L.programInfo(st, today);
    if (!info) {
      return '<section class="card hero-card"><div class="eyebrow">Programme</div><h2 class="hero-title">90 jours pour transformer ta routine</h2>' +
        '<p>Trois phases : fondations, progression, performance. L’app suit ton jour, ta phase et compare ta semaine 1 à aujourd’hui.</p>' +
        '<div class="btn-row"><button type="button" class="btn btn-primary" data-action="prog-start">Démarrer aujourd’hui</button>' +
        '<label class="btn btn-ghost file-like">Autre date<input type="date" data-change="prog-date" max="' + today + '"></label></div></section>';
    }
    const day = Math.max(0, Math.min(info.day, info.length));
    const pct = Math.round((day / info.length) * 100);
    let h = '<section class="card hero-card"><div class="eyebrow">Programme 90 jours · depuis le ' + esc(fmt.dateShort(st.program.start)) + '</div>' +
      '<h2 class="hero-title">' + (info.notStarted ? 'Démarre bientôt' : info.done ? 'Programme terminé 🎉' : 'Jour ' + info.day + ' sur ' + info.length) + '</h2>' +
      LA.ui.meter(pct, 'meter-lg') +
      '<div class="phase-track">' + D.program.phases.map((p) => '<div class="ph' + (info.phase === p ? ' on' : info.day > p.to ? ' past' : '') + '"><span>J' + p.from + '–' + p.to + '</span><strong>' + esc(p.title) + '</strong></div>').join('') + '</div>';
    if (info.phase) {
      h += '<div class="phase-now"><div class="sub-label">Phase actuelle : ' + esc(info.phase.title) + '</div><p class="muted">' + esc(info.phase.goal) + '</p><ul class="checklist">' +
        info.phase.focus.map((f) => '<li>' + esc(f) + '</li>').join('') + '</ul></div>';
    }
    if (info.nextMilestone && !info.done) {
      const m = info.nextMilestone;
      const inDays = m.day - info.day;
      h += '<div class="milestone"><div class="sub-label">' + esc(m.title) + (inDays > 0 ? ' · dans ' + fmt.plural(inDays, 'jour', 'jours') : ' · aujourd’hui') + '</div><ul class="checklist">' + m.items.map((i) => '<li>' + esc(i) + '</li>').join('') + '</ul></div>';
    }
    h += '<div class="sub-label">Bilan : semaine 1 vs aujourd’hui</div>' + bilan(st, info, today);
    h += '<div class="btn-row"><label class="btn btn-ghost btn-sm file-like">Changer la date de début<input type="date" data-change="prog-date" value="' + esc(st.program.start) + '"></label>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="prog-restart">Recommencer un cycle</button></div></section>';
    return h;
  }

  function weekCard(st) {
    const td = L.weekday(L.dateKey());
    const muscu = st.weekPlan.filter((p) => p.type === 'muscu').length;
    const cardio = st.weekPlan.filter((p) => p.type === 'cardio').length;
    return '<section class="card"><div class="card-head"><h2>📅 Semaine type</h2><span class="card-meta">' + muscu + ' muscu · ' + cardio + ' cardio</span></div>' +
      '<p class="hint">Recommandé : 4 à 5 séances de musculation et 2 à 3 de cardio. Un jour « Repos » compte comme une séance faite dans le score.</p>' +
      '<div class="week">' + st.weekPlan.map((p, i) =>
        '<div class="week-row' + (i === td ? ' today' : '') + '"><span class="wd">' + DAYS[i].slice(0, 3) + '</span>' +
        '<select data-change="plan-type" data-i="' + i + '" aria-label="Type ' + DAYS[i] + '">' + TYPES.map(([v, l]) => '<option value="' + v + '"' + (p.type === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>' +
        '<input type="text" data-change="plan-label" data-i="' + i + '" value="' + esc(p.label) + '" aria-label="Séance ' + DAYS[i] + '" list="tpl-names"></div>').join('') +
      '</div><datalist id="tpl-names">' + st.templates.map((t) => '<option value="' + esc(t.name) + '">').join('') + '</datalist></section>';
  }

  function templatesCard(st) {
    const lib = [...new Set(st.exercises)].sort((a, b) => a.localeCompare(b, 'fr'));
    return '<section class="card"><div class="card-head"><h2>📋 Modèles de séance</h2></div>' +
      '<p class="hint">Quand le nom de la séance du jour correspond à un modèle, ses exercices sont proposés automatiquement.</p>' +
      st.templates.map((t, ti) =>
        '<details class="tpl"><summary><strong>' + esc(t.name) + '</strong><span class="muted small">' + fmt.plural(t.exercises.length, 'exercice', 'exercices') + '</span></summary>' +
        '<ol class="tpl-list">' + t.exercises.map((e, ei) => '<li><span>' + esc(e) + '</span><button type="button" class="icon-btn sm" data-action="tpl-exdel" data-ti="' + ti + '" data-ei="' + ei + '" aria-label="Retirer ' + esc(e) + '">✕</button></li>').join('') + '</ol>' +
        '<div class="tpl-tools"><select data-change="tpl-exadd" data-ti="' + ti + '"><option value="">+ Ajouter un exercice</option>' + lib.map((n) => '<option>' + esc(n) + '</option>').join('') + '</select>' +
        '<button type="button" class="btn btn-danger btn-sm" data-action="tpl-del" data-ti="' + ti + '">Supprimer le modèle</button></div></details>').join('') +
      '<form class="inline-form" data-submit="tpl-add"><input type="text" name="name" placeholder="Nouveau modèle (ex. Épaules)" required maxlength="40"><button class="btn btn-soft" type="submit">Créer</button></form></section>';
  }

  function nutritionPlan(st) {
    const today = L.dateKey();
    const en = L.energyNeeds(st, today);
    if (!en.kcal) return '<p class="hint">Renseigne ' + esc(en.missing.join(', ')) + ' dans Réglages pour obtenir tes calories et macros personnalisées.</p>';
    const adv = L.nutritionAdvice(st, today);
    const icon = { ok: '✓', up: '▲', down: '▼', info: 'i' }[adv.level];
    return '<div class="needs-grid">' +
      '<div><span>Calories</span><strong>' + fmt.num(en.kcal) + '</strong><small>par jour</small></div>' +
      '<div><span>Protéines</span><strong>' + en.protein + ' g</strong><small>' + Math.round(en.protein * 4 / en.kcal * 100) + ' %</small></div>' +
      '<div><span>Lipides</span><strong>' + en.fat + ' g</strong><small>' + st.targets.fatPct + ' %</small></div>' +
      '<div><span>Glucides</span><strong>' + en.carbs + ' g</strong><small>' + Math.round(en.carbs * 4 / en.kcal * 100) + ' %</small></div></div>' +
      '<div class="advice advice-' + adv.level + '"><b aria-hidden="true">' + icon + '</b><div><strong>' + esc(en.goal.label) + (adv.trend ? ' · tendance ' + (adv.trend.perWeek > 0 ? '+' : '') + fmt.num(adv.trend.perWeek, 2) + ' kg/sem.' : '') + '</strong><span>' + esc(adv.text) + '</span></div></div>';
  }

  function cardioCard(st) {
    const hz = L.hrZones(st.profile.age);
    if (!hz) return '';
    const use = ['Échauffement, récupération active', '2 séances de 30 à 40 min / semaine : cœur, récupération, cerveau', 'Footing soutenu', 'Fractionné court', 'Sprints très courts'];
    return '<section class="card"><div class="card-head"><h2>❤️ Zones cardio</h2><span class="card-meta">FC max ≈ ' + hz.max + '</span></div>' +
      '<p class="hint">Estimation selon ton âge (formule de Tanaka). Une montre ou une ceinture cardio donne la mesure ; sans capteur, la zone 2 correspond à un effort où tu peux encore parler en phrases complètes.</p>' +
      '<div class="table-wrap" tabindex="0"><table><thead><tr><th>Zone</th><th>BPM</th><th>Usage</th></tr></thead><tbody>' +
      hz.zones.map((z, i) => '<tr' + (z.z === 2 ? ' class="hl"' : '') + '><td><strong>Z' + z.z + '</strong> ' + esc(z.label) + '</td><td>' + z.lo + '–' + z.hi + '</td><td>' + esc(use[i]) + '</td></tr>').join('') +
      '</tbody></table></div></section>';
  }

  function guide(st) {
    const w = L.latestWeight(st, L.dateKey());
    const prot = w ? Math.round(w * 1.6) + ' à ' + Math.round(w * 2.2) + ' g par jour pour ' + fmt.num(w, 1) + ' kg' : 'renseigne ton poids pour un calcul personnalisé';
    return '<section class="card"><div class="card-head"><h2>⭐ Les 5 priorités</h2></div><ol class="priorities">' +
      D.priorities.map((p, i) => '<li><span class="num">0' + (i + 1) + '</span><div><strong>' + esc(p.title) + '</strong><span class="muted">' + esc(p.text) + '</span></div></li>').join('') + '</ol></section>' +

      '<section class="card"><div class="card-head"><h2>🕗 Journée type</h2></div><ol class="timeline">' +
      D.idealDay.map((s) => '<li><span class="tl-time">' + esc(s.time) + '</span><div><strong>' + esc(s.title) + '</strong><span class="muted">' + esc(s.items.join(' · ')) + '</span></div></li>').join('') + '</ol></section>' +

      '<section class="card"><div class="card-head"><h2>🥩 Repères nutrition</h2></div>' + nutritionPlan(st) +
      '<ul class="checklist"><li><strong>Protéines :</strong> 1,6 à 2,2 g/kg, soit ' + esc(prot) + '</li><li><strong>Lipides :</strong> environ 25 à 35 % des calories</li><li><strong>Glucides :</strong> le reste de tes besoins énergétiques</li><li>Ne pas manger trop peu pour « rester sec »</li></ul>' +
      '<details><summary>Aliments à privilégier</summary><div class="table-wrap" tabindex="0"><table><tbody>' + D.keyFoods.map((f) => '<tr><td><strong>' + esc(f[0]) + '</strong></td><td>' + esc(f[1]) + '</td></tr>').join('') + '</tbody></table></div>' +
      '<p class="hint">Zinc, magnésium, vitamine D, oméga-3, iode et choline : surtout utiles pour corriger une carence. En prendre plus que nécessaire n’augmente pas la testostérone.</p></details></section>' +

      cardioCard(st) +
      '<section class="card"><div class="card-head"><h2>💊 Compléments</h2></div><div class="table-wrap" tabindex="0"><table><tbody>' +
      D.supplementGuide.map((s) => '<tr><td><strong>' + esc(s[0]) + '</strong></td><td>' + esc(s[1]) + '</td><td><span class="verdict v-' + (s[2] === 'oui' ? 'yes' : s[2] === 'non' ? 'no' : 'maybe') + '">' + (s[2] === 'oui' ? '✓ oui' : s[2] === 'non' ? '✕ non' : '~ ' + esc(s[2])) + '</span></td></tr>').join('') +
      '</tbody></table></div></section>' +

      '<section class="card"><div class="card-head"><h2>🩺 Santé</h2></div><ul class="checklist">' + D.healthNotes.map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul>' +
      '<p class="hint">Cette app est un outil de suivi, pas un avis médical.</p></section>';
  }

  function render(root) {
    const st = LA.store.state;
    const today = L.dateKey();
    root.innerHTML = '<header class="top top-simple"><div class="top-title"><span class="eyebrow">Plan</span><span class="h1">Programme</span></div></header>' +
      programCard(st, today) + weekCard(st) + templatesCard(st) + guide(st);
  }

  on('click', 'prog-start', () => { LA.store.update((s) => { s.program.start = L.dateKey(); }); LA.ui.toast('C’est parti : jour 1 sur 90 🚀'); LA.app.rerender(); });
  on('change', 'prog-date', (el) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(el.value)) return;
    LA.store.update((s) => { s.program.start = el.value; });
    LA.app.rerender({ keepScroll: true });
  });
  on('click', 'prog-restart', () => {
    if (!confirm('Recommencer un nouveau cycle de 90 jours à partir d’aujourd’hui ?')) return;
    LA.store.update((s) => { s.program.start = L.dateKey(); });
    LA.app.rerender();
  });
  on('change', 'plan-type', (el) => { LA.store.update((s) => { s.weekPlan[Number(el.dataset.i)].type = el.value; }); LA.ui.toast('Semaine type mise à jour'); LA.app.rerender({ keepScroll: true }); });
  on('change', 'plan-label', (el) => { LA.store.update((s) => { s.weekPlan[Number(el.dataset.i)].label = el.value.trim(); }); LA.ui.toast('Semaine type mise à jour'); });
  on('change', 'tpl-exadd', (el) => {
    if (!el.value) return;
    LA.store.update((s) => { s.templates[Number(el.dataset.ti)].exercises.push(el.value); });
    LA.app.rerender({ keepScroll: true, open: Number(el.dataset.ti) });
  });
  on('click', 'tpl-exdel', (el) => {
    LA.store.update((s) => { s.templates[Number(el.dataset.ti)].exercises.splice(Number(el.dataset.ei), 1); });
    LA.app.rerender({ keepScroll: true, open: Number(el.dataset.ti) });
  });
  on('click', 'tpl-del', (el) => {
    const t = LA.store.state.templates[Number(el.dataset.ti)];
    if (!t || !confirm('Supprimer le modèle « ' + t.name + ' » ?')) return;
    LA.store.update((s) => { s.templates.splice(Number(el.dataset.ti), 1); });
    LA.app.rerender({ keepScroll: true });
  });
  on('submit', 'tpl-add', (form) => {
    const name = form.elements.name.value.trim();
    if (!name) return;
    LA.store.update((s) => { s.templates.push({ name, exercises: [] }); });
    LA.app.rerender({ keepScroll: true, open: LA.store.state.templates.length - 1 });
  });

  LA.views.program = {
    title: 'Programme', render,
    afterRender(root, opts) {
      if (opts && L.isNum(opts.open)) { const d = root.querySelectorAll('details.tpl')[opts.open]; if (d) d.open = true; }
    },
  };
})();
