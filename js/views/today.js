/* Look AI — écran « Aujourd'hui » : saisie de la journée et score en direct. */
(function () {
  'use strict';
  const LA = window.LA;
  const { esc, fmt, on, rating, meter } = LA.ui;
  const L = LA.logic, D = LA.defaults;

  let curKey = L.dateKey();
  let followToday = true; // suit la date du jour (passage à minuit)
  let noteSalt = 0;

  const KIND = {
    muscu: { icon: '🏋️', label: 'Musculation' },
    cardio: { icon: '🏃', label: 'Cardio' },
    mobilite: { icon: '🧘', label: 'Mobilité' },
    sport: { icon: '⚽', label: 'Sport' },
    repos: { icon: '🛌', label: 'Repos' },
  };

  function ctx() {
    const st = LA.store.state;
    const key = curKey;
    const day = LA.store.getDay(key);
    const today = L.dateKey();
    return {
      st, key, day, today, t: st.targets,
      isToday: key === today,
      totals: L.dayTotals(st, key, day),
      score: L.dayScore(st, key, day),
      plan: st.weekPlan[L.weekday(key)] || { type: 'muscu', label: '' },
      prot: L.proteinTarget(st, key),
    };
  }

  /* ---------- Zones recalculées à chaque saisie ---------- */
  const OUT = {
    scorecard(c) {
      const total = c.score.total;
      let status = L.scoreStatus(total);
      if (!c.score.logged) status = { level: 'neutral', label: c.isToday ? 'Journée à remplir' : 'Non renseignée', icon: '✎' };
      else if (c.isToday && total < L.VALID && new Date().getHours() < 20) status = { level: 'warning', label: 'En cours', icon: '↗' };
      const s = L.streaks(c.st, c.today);
      const prog = L.programInfo(c.st, c.key);
      const rows = D.pillars.map((p) => {
        const v = c.score.pillars[p.id];
        if (v === null || v === undefined) return '';
        const pct = Math.round(v * 100);
        return '<button type="button" class="pillar" data-action="jump" data-target="sec-' + p.id + '"><span class="pl-name"><span aria-hidden="true">' + p.icon + '</span> ' + p.label + '</span>' + meter(pct) + '<span class="pl-val">' + pct + '</span></button>';
      }).join('');
      return '<div class="card score-card">' +
        '<div class="score-main">' +
        '<div class="ring-wrap">' + LA.charts.ring(total, status.level) + '<div class="ring-label"><strong>' + total + '</strong><span>/ 100</span></div></div>' +
        '<div class="score-info">' +
        '<span class="status status-' + status.level + '"><b aria-hidden="true">' + status.icon + '</b> ' + status.label + '</span>' +
        (s.best === 0
          ? '<div class="streak"><span aria-hidden="true">🎯</span> Objectif : ta 1re journée validée</div><div class="muted small">Une journée est validée dès ' + L.VALID + '/100</div>'
          : '<div class="streak"><span aria-hidden="true">🔥</span> <strong>' + s.current + '</strong> ' + (s.current > 1 ? 'jours validés' : 'jour validé') + ' d’affilée</div>' +
            '<div class="muted small">Record : ' + s.best + ' · validée dès ' + L.VALID + '/100</div>') +
        (prog && !prog.notStarted ? '<button type="button" class="prog-chip" data-action="go" data-view="program">Programme · Jour ' + Math.min(prog.day, prog.length) + '/' + prog.length + (prog.phase ? ' · ' + esc(prog.phase.title) : prog.done ? ' · terminé' : '') + '</button>' : '') +
        '</div></div>' +
        '<div class="pillars">' + rows + '</div></div>';
    },

    alert(c) {
      if (!c.isToday) return '';
      const sig = L.detectSlack(c.st, c.key, new Date().getHours());
      const why = c.st.profile.why && c.st.profile.why.trim();
      if (sig.length) {
        const note = L.pickNote(c.st, c.key, D.signalCategory[sig[0].id], noteSalt);
        return '<section class="card alert-card" aria-live="polite">' +
          '<div class="card-head"><h2><span aria-hidden="true">⚡</span> Petit relâchement détecté</h2></div>' +
          '<ul class="signals">' + sig.map((s) => '<li><strong>' + esc(s.title) + '</strong><span>' + esc(s.text) + '</span></li>').join('') + '</ul>' +
          quote(note) +
          (why ? '<div class="why"><span class="eyebrow">Ton pourquoi</span><p>' + esc(why) + '</p></div>' : '') +
          '<div class="row-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="note-next">Une autre note</button><button type="button" class="btn btn-ghost btn-sm" data-action="go" data-view="motivation">Écrire ma note</button></div>' +
          '</section>';
      }
      const note = L.pickNote(c.st, c.key, 'discipline', noteSalt);
      return '<section class="card note-card">' +
        '<div class="note-row">' + quote(note, true) + '<button type="button" class="icon-btn" data-action="note-next" aria-label="Autre note">↻</button></div>' +
        '</section>';
    },

    coach(c) {
      if (!c.isToday) return '';
      const co = L.dailyCoach(c.st, c.key, new Date().getHours());
      const total = co.todo.filter((x) => x.label).length + co.done.length;
      const item = (x) => '<li><button type="button" class="coach-item" ' + (x.view ? 'data-action="go" data-view="' + x.view + '"' : 'data-action="jump" data-target="sec-' + x.section + '"') + '>' +
        '<span class="ci-icon" aria-hidden="true">' + x.icon + '</span><span class="ci-text">' + esc(x.text) + '</span><span class="ci-go" aria-hidden="true">›</span></button></li>';
      const first = co.todo.slice(0, 4), rest = co.todo.slice(4);
      let h = '<section class="card coach-card"><div class="card-head"><h2><span aria-hidden="true">🎯</span> À faire aujourd’hui</h2><span class="card-meta">' + co.done.length + '/' + total + ' atteints</span></div>';
      if (!co.todo.length) h += '<p class="ok-line"><span aria-hidden="true">✓</span> Tout est fait. Journée parfaite, va dormir à l’heure.</p>';
      else {
        h += '<ul class="coach-list">' + first.map(item).join('') + '</ul>';
        if (rest.length) h += '<details class="coach-more"><summary>' + rest.length + ' autre' + (rest.length > 1 ? 's' : '') + '</summary><ul class="coach-list">' + rest.map(item).join('') + '</ul></details>';
      }
      if (co.done.length) h += '<div class="done-chips">' + co.done.map((x) => '<span class="done-chip">✓ ' + esc(x.label) + '</span>').join('') + '</div>';
      return h + '</section>';
    },

    review(c) {
      if (!c.isToday) return '';
      const wd = L.weekday(c.key), hour = new Date().getHours();
      let ws = null, offset = 0;
      if (wd === 6 && hour >= 17) ws = L.weekStart(c.key);
      else if (wd === 0) { ws = L.addDays(L.weekStart(c.key), -7); offset = -1; }
      if (!ws || (c.st.reviews || {})[ws]) return '';
      const r = L.weekReview(c.st, ws, offset === 0 ? null : c.key);
      if (!r.cur.logged) return '';
      return '<section class="card review-prompt"><div><strong>📅 Ton bilan de la semaine est prêt</strong><span class="muted small">Score moyen ' + Math.round(r.cur.score) + '/100 · ' + r.validated + ' jour' + (r.validated > 1 ? 's' : '') + ' validé' + (r.validated > 1 ? 's' : '') + (r.weakest ? ' · focus : ' + esc(r.weakest.label) : '') + '</span></div>' +
        '<button type="button" class="btn btn-soft btn-sm" data-action="open-review" data-offset="' + offset + '">Voir</button></section>';
    },

    plan(c) {
      const p = c.plan;
      const k = KIND[p.type] || KIND.muscu;
      const done = c.totals.workouts > 0;
      let right;
      if (p.type === 'repos') right = done ? '<span class="done-pill">✓ Bonus</span>' : '<span class="muted small">Récupération</span>';
      else right = done ? '<span class="done-pill">✓ Fait</span>' : '<button type="button" class="btn btn-primary btn-sm" data-action="workout-plan">Commencer</button>';
      return '<div class="card plan-card"><div class="plan-left"><span class="plan-icon" aria-hidden="true">' + k.icon + '</span><div><div class="eyebrow">Au programme · ' + esc(fmt.weekdayShort(c.key)) + '</div><strong>' + esc(p.label || k.label) + '</strong></div></div>' + right + '</div>';
    },

    'sleep-debt'(c) {
      const d = L.sleepDebt(c.st, c.key, 7);
      if (!d) return '';
      if (d.hours < 0.5) return '<p class="hint debt ok">💤 Pas de dette de sommeil sur 7 jours.</p>';
      return '<p class="hint debt">💤 Dette de sommeil sur 7 jours : <strong>' + fmt.hours(d.hours) + '</strong> (' + fmt.plural(d.nights, 'nuit notée', 'nuits notées') + '). Rattrape-la en te couchant plus tôt plutôt qu’en dormant tard.</p>';
    },

    'sleep-meta'(c) {
      const h = c.totals.sleepH;
      return h !== null ? '<strong>' + fmt.hours(h) + '</strong> / ' + fmt.num(c.t.sleepH, 1) + ' h' : 'Objectif ' + fmt.num(c.t.sleepH, 1) + ' h';
    },

    water(c) {
      const tgt = c.t.waterL || 0;
      const l = c.totals.waterL;
      const pct = tgt ? Math.round((l / tgt) * 100) : 0;
      const n = Math.min(16, Math.max(1, Math.round(tgt / 0.25)));
      const full = Math.floor((c.day.waterMl || 0) / 250);
      let g = '';
      for (let i = 0; i < n; i++) g += '<i class="glass' + (i < full ? ' full' : '') + '"></i>';
      if (full > n) g += '<span class="muted small">+' + (full - n) + '</span>';
      return '<div class="water-top"><div class="big">' + fmt.num(l, 2) + ' <small>/ ' + fmt.num(tgt, 1) + ' L</small></div><span class="muted small">' + pct + ' %</span></div>' +
        meter(pct, 'meter-water') + '<div class="glasses" aria-hidden="true">' + g + '</div>';
    },
    'water-meta'(c) { return fmt.num(c.totals.waterL, 2) + ' L'; },

    'nutrition-meta'(c) { return c.totals.meals + '/' + c.t.meals + ' repas'; },
    meals(c) {
      const tot = c.totals;
      const meals = (c.day.meals || []).slice().sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
      const en = L.energyNeeds(c.st, c.key);
      let h = '<div class="kv-row">' +
        '<div class="kv"><span>Repas</span><strong>' + tot.meals + ' / ' + c.t.meals + '</strong></div>' +
        '<div class="kv"><span>Qualité</span><strong>' + (tot.mealQuality !== null ? fmt.num(tot.mealQuality, 1) + '/5' : '–') + '</strong></div>' +
        '<div class="kv kv-wide"><span>Protéines</span><strong>' + tot.protein + (c.prot ? ' / ' + c.prot : '') + ' g</strong>' + (c.prot ? meter((tot.protein / c.prot) * 100) : '') + '</div>' +
        '<div class="kv kv-wide"><span>Calories</span><strong>' + (tot.kcal ? fmt.num(tot.kcal) : '–') + (en.kcal ? ' / ' + fmt.num(en.kcal) : '') + ' kcal</strong>' + (en.kcal && tot.kcal ? meter((tot.kcal / en.kcal) * 100) : '') + '</div>' +
        (tot.carbs !== null ? '<div class="kv kv-wide"><span>Glucides</span><strong>' + tot.carbs + (en.carbs ? ' / ' + en.carbs : '') + ' g</strong>' + (en.carbs ? meter((tot.carbs / en.carbs) * 100) : '') + '</div>' +
          '<div class="kv kv-wide"><span>Lipides</span><strong>' + tot.fat + (en.fat ? ' / ' + en.fat : '') + ' g</strong>' + (en.fat ? meter((tot.fat / en.fat) * 100) : '') + '</div>' : '') +
        '</div>';
      if (!c.prot) h += '<p class="hint">Indique ton poids (section Corps ou Réglages) pour calculer ton objectif de protéines.</p>';
      else if (!en.kcal) h += '<p class="hint">Renseigne ' + esc(en.missing.join(', ')) + ' dans Réglages pour calculer ton besoin en calories.</p>';
      else h += '<p class="hint">Cible du jour : ' + fmt.num(en.kcal) + ' kcal · protéines ' + en.protein + ' g · lipides ' + en.fat + ' g · glucides ' + en.carbs + ' g</p>';
      if (!meals.length) h += '<p class="empty">Aucun repas noté.</p>';
      else {
        h += '<ul class="items">' + meals.map((m) =>
          '<li><button type="button" class="item" data-action="meal-edit" data-id="' + esc(m.id) + '">' +
          '<span class="item-time">' + esc(m.time || '') + '</span>' +
          '<span class="item-main"><strong>' + esc(m.type) + '</strong><span class="muted">' + esc(m.desc || 'Sans description') + '</span></span>' +
          '<span class="item-side">' + qualityBadge(m.quality) + (() => { const n = L.mealNutrients(m); return n.k || n.p ? '<small>' + (n.k ? fmt.num(n.k) + ' kcal' : '') + (n.k && n.p ? ' · ' : '') + (n.p ? fmt.num(n.p) + ' g P' : '') + '</small>' : ''; })() + '</span>' +
          '</button></li>').join('') + '</ul>';
      }
      return h;
    },

    'training-meta'(c) { return fmt.plural(c.totals.workouts, 'séance', 'séances'); },
    workouts(c) {
      const ws = c.day.workouts || [];
      if (!ws.length) return '<p class="empty">Aucune séance notée.</p>';
      return '<ul class="items">' + ws.map((w) => {
        const k = KIND[w.kind] || KIND.muscu;
        return '<li><button type="button" class="item" data-action="workout-edit" data-id="' + esc(w.id) + '">' +
          '<span class="item-time" aria-hidden="true">' + k.icon + '</span>' +
          '<span class="item-main"><strong>' + esc(w.name || k.label) + '</strong><span class="muted">' + esc(workoutSummary(w)) + '</span></span>' +
          '<span class="item-side">' + (w.duration ? '<small>' + w.duration + ' min</small>' : '') + (w.rpe ? '<small>RPE ' + w.rpe + '</small>' : '') + '</span>' +
          '</button></li>';
      }).join('') + '</ul>';
    },
    steps(c) {
      if (!(c.t.steps > 0)) return '';
      const s = c.totals.steps || 0;
      return '<div class="steps-meter"><span class="muted small">' + fmt.num(s) + ' / ' + fmt.num(c.t.steps) + ' pas</span>' + meter((s / c.t.steps) * 100) + '</div>';
    },

    'hygiene-meta'(c) { return c.totals.hygieneDone + '/' + c.totals.hygieneTotal; },
    'mind-meta'(c) { return fmt.num(c.totals.mindMin) + ' min'; },
    'habits-meta'(c) { return c.totals.habitsDone + '/' + c.totals.habitsTotal; },
    'body-meta'(c) {
      const w = L.latestWeight(c.st, c.key);
      return w ? fmt.num(w, 1) + ' kg' : '';
    },
  };

  function quote(note, compact) {
    return '<figure class="quote' + (compact ? ' compact' : '') + '"><blockquote>' + esc(note.text) + '</blockquote><figcaption>' + (note.mine ? '— ta note' : 'Note du jour') + '</figcaption></figure>';
  }

  function qualityBadge(q) {
    if (!q) return '';
    return '<span class="q q' + q + '" title="' + esc(D.qualityLabels[q]) + '">' + q + '/5</span>';
  }

  function workoutSummary(w) {
    if (w.kind === 'muscu') {
      const s = L.workoutStats(w);
      return fmt.plural(s.exercises, 'exercice', 'exercices') + ' · ' + fmt.plural(s.sets, 'série', 'séries') + (s.tonnage ? ' · ' + fmt.num(s.tonnage) + ' kg' : '');
    }
    if (w.kind === 'cardio') {
      const it = D.cardioIntensities.find((x) => x.id === w.intensity);
      const pc = L.pace(w.duration, w.distanceKm);
      const z = L.zoneOf(w.hr, LA.store.state.profile.age);
      return [w.cardioType, w.distanceKm ? fmt.num(w.distanceKm, 1) + ' km' : '', pc ? pc + ' /km' : '', it ? it.label : '', w.hr ? 'FC ' + w.hr + (z ? ' (Z' + z + ')' : '') : ''].filter(Boolean).join(' · ');
    }
    return w.notes || (KIND[w.kind] || KIND.muscu).label;
  }

  /* ---------- Sections de saisie (rendues une fois) ---------- */
  function section(id, icon, title, meta, body, c) {
    return '<section class="card sec" id="sec-' + id + '"><div class="card-head"><h2><span aria-hidden="true">' + icon + '</span> ' + title + '</h2>' +
      (meta ? '<span class="card-meta" data-out="' + meta + '">' + OUT[meta](c) + '</span>' : '') + '</div>' + body + '</section>';
  }
  const out = (name, c) => '<div data-out="' + name + '">' + OUT[name](c) + '</div>';
  const val = (v) => (v === null || v === undefined ? '' : esc(v));

  function sleepSection(c) {
    const s = c.day.sleep;
    return section('sleep', '😴', 'Sommeil', 'sleep-meta',
      '<p class="hint">Nuit dernière · coucher visé ' + esc(c.t.bedtime || '–') + ', réveil ' + esc(c.t.wake || '–') + '</p>' +
      '<div class="grid2">' +
      '<label class="field"><span>Coucher</span><input type="time" data-input="bind" data-path="sleep.bed" value="' + val(s.bed) + '"></label>' +
      '<label class="field"><span>Réveil</span><input type="time" data-input="bind" data-path="sleep.wake" value="' + val(s.wake) + '"></label>' +
      '</div>' +
      '<div class="field"><span>Qualité ressentie <small class="muted">(1 à 10)</small></span>' + rating('sleep.quality', s.quality, 10, { label: 'Qualité du sommeil' }) + '</div>' +
      out('sleep-debt', c), c);
  }

  function waterSection(c) {
    return section('water', '💧', 'Hydratation', 'water-meta',
      out('water', c) +
      '<div class="btn-row">' +
      '<button type="button" class="btn btn-soft" data-action="water" data-ml="250">+ 25 cl</button>' +
      '<button type="button" class="btn btn-soft" data-action="water" data-ml="500">+ 50 cl</button>' +
      '<button type="button" class="btn btn-soft" data-action="water" data-ml="750">+ 75 cl</button>' +
      '<button type="button" class="btn btn-ghost" data-action="water" data-ml="-250" aria-label="Retirer 25 cl">−</button>' +
      '</div>', c);
  }

  function nutritionSection(c) {
    return section('nutrition', '🍽️', 'Nutrition', 'nutrition-meta',
      out('meals', c) + '<button type="button" class="btn btn-primary btn-block" data-action="meal-add">+ Ajouter un repas</button>', c);
  }

  function trainingSection(c) {
    return section('activity', '🏋️', 'Entraînement & activité', 'training-meta',
      out('workouts', c) +
      '<button type="button" class="btn btn-primary btn-block" data-action="workout-add">+ Ajouter une séance</button>' +
      '<label class="field field-inline"><span>Pas du jour</span><input type="number" inputmode="numeric" min="0" step="100" data-input="bind" data-type="int" data-path="steps" value="' + val(c.day.steps) + '" placeholder="0"></label>' +
      out('steps', c), c);
  }

  function chips(group, items, map) {
    return '<div class="chips">' + items.map((it) =>
      '<button type="button" class="chip" data-action="toggle" data-path="' + group + '.' + esc(it.id) + '" aria-pressed="' + !!(map && map[it.id]) + '">' + esc(it.label) + '</button>').join('') + '</div>';
  }

  function hygieneSection(c) {
    const groups = [['matin', 'Matin'], ['soir', 'Soir'], ['jour', 'Journée']];
    let body = '';
    groups.forEach(([id, label]) => {
      const items = c.st.hygiene.filter((h) => (h.when || 'jour') === id);
      if (items.length) {
        body += '<div class="sub-row"><div class="sub-label">' + label + '</div><button type="button" class="link-btn small" data-action="hyg-all" data-when="' + id + '">Tout cocher</button></div>' +
          chips('hygiene', items, c.day.hygiene);
      }
    });
    if (!c.st.hygiene.length) body = '<p class="empty">Ajoute ta routine dans Réglages.</p>';
    return section('hygiene', '🧴', 'Hygiène & soins', 'hygiene-meta', body, c);
  }

  function stepper(path, label, target, v) {
    return '<div class="stepper-row"><div class="sr-label"><strong>' + label + '</strong>' + (target ? '<span class="muted small">objectif ' + target + ' min</span>' : '') + '</div>' +
      '<div class="stepper"><button type="button" class="icon-btn" data-action="step" data-path="' + path + '" data-step="-5" aria-label="Moins 5 minutes">−</button>' +
      '<input type="number" inputmode="numeric" min="0" step="5" aria-label="' + esc(label) + ' en minutes" data-input="bind" data-type="int" data-path="' + path + '" value="' + val(v) + '" placeholder="0">' +
      '<button type="button" class="icon-btn" data-action="step" data-path="' + path + '" data-step="15" aria-label="Plus 15 minutes">+</button></div></div>';
  }

  function mindSection(c) {
    const m = c.day.mind, t = c.t;
    const moods = ['', '😞', '😕', '😐', '🙂', '😄'];
    return section('mind', '🧠', 'Mental & cerveau', 'mind-meta',
      (c.isToday ? '<div class="btn-row mind-tools"><button type="button" class="btn btn-soft btn-sm" data-action="focus-open">🎯 Bloc de concentration</button><button type="button" class="btn btn-soft btn-sm" data-action="breath-open">🌬️ Respiration guidée</button></div>' : '') +
      stepper('mind.deepWork', 'Concentration (deep work)', t.deepWork, m.deepWork) +
      stepper('mind.learning', 'Apprentissage difficile', t.learning, m.learning) +
      stepper('mind.reading', 'Lecture', t.reading, m.reading) +
      stepper('mind.meditation', 'Respiration / méditation', t.meditation, m.meditation) +
      '<div class="field"><span>Humeur</span>' + rating('mind.mood', m.mood, 5, { label: 'Humeur', labels: moods }) + '</div>' +
      '<div class="field"><span>Énergie <small class="muted">(1 = vidé, 5 = au top)</small></span>' + rating('mind.energy', m.energy, 5, { label: 'Énergie' }) + '</div>' +
      '<div class="field"><span>Stress <small class="muted">(1 = calme, 5 = très stressé)</small></span>' + rating('mind.stress', m.stress, 5, { label: 'Stress' }) + '</div>', c);
  }

  function habitsSection(c) {
    return section('habits', '✅', 'Habitudes & compléments', 'habits-meta',
      (c.st.habits.length ? '<div class="sub-row"><div class="sub-label">Habitudes</div><button type="button" class="link-btn small" data-action="habits-copy">Comme hier</button></div>' + chips('habits', c.st.habits, c.day.habits) : '') +
      (c.st.supplements.length ? '<div class="sub-label">Compléments</div>' + chips('supplements', c.st.supplements, c.day.supplements) : ''), c);
  }

  function bodySection(c) {
    const b = c.day.body;
    return section('body', '⚖️', 'Corps', 'body-meta',
      '<div class="grid2">' +
      '<label class="field"><span>Poids (kg)</span><input type="number" inputmode="decimal" step="0.1" min="0" data-input="bind" data-type="num" data-path="body.weight" value="' + val(b.weight) + '" placeholder="ex. 72,5"></label>' +
      '<label class="field"><span>Tour de taille (cm)</span><input type="number" inputmode="decimal" step="0.5" min="0" data-input="bind" data-type="num" data-path="body.waist" value="' + val(b.waist) + '"></label>' +
      '</div><p class="hint">Pèse-toi le matin à jeun, 2 à 3 fois par semaine : c’est la tendance qui compte.</p>' +
      '<button type="button" class="btn btn-ghost btn-block" data-action="photo-add" data-date="' + c.key + '">📸 Photos de progression</button>', c);
  }

  function journalSection(c) {
    return section('journal', '📝', 'Journal', null,
      '<label class="field"><span>Victoire du jour</span><input type="text" maxlength="140" data-input="bind" data-path="win" value="' + val(c.day.win) + '" placeholder="Ce dont tu es fier aujourd’hui"></label>' +
      '<label class="field"><span>Notes & ressenti</span><textarea rows="3" data-input="bind" data-path="journal" placeholder="Comment s’est passée ta journée ?">' + esc(c.day.journal) + '</textarea></label>', c);
  }

  const JUMPS = [['sleep', '😴 Sommeil'], ['water', '💧 Eau'], ['nutrition', '🍽️ Repas'], ['activity', '🏋️ Sport'], ['hygiene', '🧴 Soins'], ['mind', '🧠 Mental'], ['habits', '✅ Habitudes'], ['body', '⚖️ Corps'], ['journal', '📝 Journal']];

  function render(root) {
    const today = L.dateKey();
    if (followToday) curKey = today;
    const c = ctx();
    const rel = c.isToday ? 'Aujourd’hui' : c.key === L.addDays(today, -1) ? 'Hier' : 'Il y a ' + L.diffDays(c.key, today) + ' jours';
    root.innerHTML =
      '<header class="top">' +
      '<button type="button" class="icon-btn" data-action="day-prev" aria-label="Jour précédent">‹</button>' +
      '<label class="top-title date-pick"><span class="eyebrow">' + rel + (c.st.profile.name ? ' · ' + esc(c.st.profile.name) : '') + '</span><span class="h1">' + esc(fmt.dateLong(c.key)) + '</span>' +
      '<input type="date" aria-label="Choisir une date" data-change="day-pick" max="' + today + '" value="' + c.key + '"></label>' +
      '<button type="button" class="icon-btn" data-action="day-next" aria-label="Jour suivant"' + (c.key >= today ? ' disabled' : '') + '>›</button>' +
      '</header>' +
      (!c.isToday ? '<div class="center"><button type="button" class="link-btn" data-action="day-today">Revenir à aujourd’hui</button></div>' : '') +
      out('scorecard', c) + out('alert', c) + out('review', c) + out('coach', c) + out('plan', c) +
      '<nav class="jump" aria-label="Aller à une section">' + JUMPS.map(([id, l]) => '<button type="button" class="chip chip-sm" data-action="jump" data-target="sec-' + id + '">' + l + '</button>').join('') + '</nav>' +
      sleepSection(c) + waterSection(c) + nutritionSection(c) + trainingSection(c) + hygieneSection(c) + mindSection(c) + habitsSection(c) + bodySection(c) + journalSection(c);
  }

  function refresh() {
    const root = document.getElementById('view');
    if (!root || LA.app.current !== 'today') return;
    const c = ctx();
    root.querySelectorAll('[data-out]').forEach((el) => {
      const f = OUT[el.dataset.out];
      if (f) el.innerHTML = f(c);
    });
  }

  function setDay(key) {
    const today = L.dateKey();
    if (key > today) key = today;
    curKey = key;
    followToday = key === today;
    LA.app.rerender();
    window.scrollTo(0, 0);
  }

  /* ---------- Actions ---------- */
  on('input', 'bind', (el) => {
    let v = LA.ui.parseInput(el);
    if (typeof v === 'number' && v < 0) v = 0;
    LA.store.editDay(curKey, (d) => LA.ui.setPath(d, el.dataset.path, v), { soon: true });
    refresh();
  });

  on('click', 'toggle', (el) => {
    const [group, id] = el.dataset.path.split('.');
    let now = false;
    LA.store.editDay(curKey, (d) => {
      d[group] = d[group] || {};
      now = !d[group][id];
      if (now) d[group][id] = true; else delete d[group][id];
    });
    el.setAttribute('aria-pressed', String(now));
    if (now && navigator.vibrate) navigator.vibrate(8);
    refresh();
  });

  function syncChips(group) {
    const d = LA.store.getDay(curKey)[group] || {};
    document.querySelectorAll('[data-action="toggle"][data-path^="' + group + '."]').forEach((b) => {
      b.setAttribute('aria-pressed', String(!!d[b.dataset.path.split('.')[1]]));
    });
  }

  on('click', 'hyg-all', (el) => {
    const when = el.dataset.when;
    const ids = LA.store.state.hygiene.filter((h) => (h.when || 'jour') === when).map((h) => h.id);
    LA.store.editDay(curKey, (d) => {
      const all = ids.every((id) => d.hygiene[id]);
      ids.forEach((id) => { if (all) delete d.hygiene[id]; else d.hygiene[id] = true; });
    });
    syncChips('hygiene');
    if (navigator.vibrate) navigator.vibrate(12);
    refresh();
  });

  on('click', 'habits-copy', () => {
    const y = LA.store.state.days[L.addDays(curKey, -1)];
    if (!y || (!Object.keys(y.habits || {}).length && !Object.keys(y.supplements || {}).length)) { LA.ui.toast('Rien de coché la veille'); return; }
    LA.store.editDay(curKey, (d) => {
      Object.keys(y.habits || {}).forEach((id) => { if (y.habits[id]) d.habits[id] = true; });
      Object.keys(y.supplements || {}).forEach((id) => { if (y.supplements[id]) d.supplements[id] = true; });
    });
    syncChips('habits'); syncChips('supplements');
    LA.ui.toast('Habitudes d’hier reprises');
    refresh();
  });

  on('click', 'rate', (el) => {
    const v = Number(el.dataset.value);
    let nv = null;
    LA.store.editDay(curKey, (d) => {
      const cur = LA.ui.getPath(d, el.dataset.path);
      nv = cur === v ? null : v;
      LA.ui.setPath(d, el.dataset.path, nv);
    });
    LA.ui.setPressedInGroup(el, nv);
    refresh();
  });

  on('click', 'step', (el) => {
    const input = el.parentElement.querySelector('input');
    const cur = parseInt(input.value, 10) || 0;
    const v = Math.max(0, cur + Number(el.dataset.step));
    input.value = v || '';
    LA.store.editDay(curKey, (d) => LA.ui.setPath(d, el.dataset.path, v || null));
    refresh();
  });

  on('click', 'water', (el) => {
    const dv = Number(el.dataset.ml);
    LA.store.editDay(curKey, (d) => { d.waterMl = Math.max(0, (d.waterMl || 0) + dv); });
    if (dv > 0 && navigator.vibrate) navigator.vibrate(8);
    refresh();
  });

  on('click', 'day-prev', () => setDay(L.addDays(curKey, -1)));
  on('click', 'day-next', () => setDay(L.addDays(curKey, 1)));
  on('click', 'day-today', () => setDay(L.dateKey()));
  on('change', 'day-pick', (el) => { if (/^\d{4}-\d{2}-\d{2}$/.test(el.value)) setDay(el.value); });
  on('click', 'note-next', () => { noteSalt++; refresh(); });
  on('click', 'jump', (el) => {
    const t = document.getElementById(el.dataset.target);
    if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // Sur ordinateur, un clic sur le titre ouvre le calendrier (sur mobile, c'est natif)
  document.addEventListener('click', (e) => {
    const input = e.target.closest && e.target.closest('.date-pick input');
    if (input && typeof input.showPicker === 'function') { try { input.showPicker(); } catch (_) { /* déjà ouvert */ } }
  });

  on('click', 'meal-add', () => LA.sheets.meal(curKey, null));
  on('click', 'meal-edit', (el) => LA.sheets.meal(curKey, el.dataset.id));
  on('click', 'workout-add', () => LA.sheets.workout(curKey, null, {}));
  on('click', 'workout-plan', () => LA.sheets.workout(curKey, null, { plan: true }));
  on('click', 'workout-edit', (el) => LA.sheets.workout(curKey, el.dataset.id, {}));

  LA.views.today = {
    title: 'Aujourd’hui',
    render, refresh,
    onVisible() { if (followToday && curKey !== L.dateKey()) LA.app.rerender(); },
    get key() { return curKey; },
    KIND, workoutSummary,
  };
})();
