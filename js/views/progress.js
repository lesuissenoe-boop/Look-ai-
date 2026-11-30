/* Look AI — écran « Progrès » : courbes d'évolution, comparaisons, records. */
(function () {
  'use strict';
  const LA = window.LA;
  const { esc, fmt, on } = LA.ui;
  const L = LA.logic, D = LA.defaults;

  let range = 30;
  let weekOffset = 0; // 0 = semaine en cours, −1 = semaine précédente…
  let tab = 'curves';
  const TABS = [['curves', '📈 Courbes'], ['review', '📅 Bilan'], ['insights', '💡 Analyses']];

  function reviewCard(st, today) {
    // Le lundi, la semaine en cours n'a encore aucune journée terminée : on montre celle qui vient de finir
    const maxOffset = L.weekday(today) === 0 ? -1 : 0;
    if (weekOffset > maxOffset) weekOffset = maxOffset;
    const ws = L.addDays(L.weekStart(today), weekOffset * 7);
    // Le dimanche soir, la journée compte déjà dans le bilan (comme l'invitation de l'écran du jour)
    const sundayEvening = L.weekday(today) === 6 && new Date().getHours() >= 17;
    const r = L.weekReview(st, ws, sundayEvening ? L.addDays(today, 1) : today);
    const pct = (v) => (L.isNum(v) ? Math.round(v * 100) : null);
    const title = weekOffset === 0 ? 'Cette semaine' : weekOffset === -1 ? 'Semaine dernière' : 'Semaine du ' + fmt.dateShort(r.start);
    let h = '<section class="card review-card"><div class="card-head"><h2>📅 Bilan de la semaine</h2>' +
      '<div class="week-nav"><button type="button" class="icon-btn sm" data-action="week-prev" aria-label="Semaine précédente">‹</button>' +
      '<button type="button" class="icon-btn sm" data-action="week-next" aria-label="Semaine suivante"' + (weekOffset >= maxOffset ? ' disabled' : '') + '>›</button></div></div>' +
      '<p class="chart-sub">' + title + ' · du ' + fmt.dateShort(r.start) + ' au ' + fmt.dateShort(r.end) + (r.partial ? ' · en cours, aujourd’hui non compté' : '') + '</p>';
    if (!r.cur.logged) return h + '<p class="empty">' + (r.partial && !r.counted ? 'La semaine commence : le bilan se remplit à partir de demain.' : 'Aucune journée renseignée cette semaine.') + '</p></section>';
    h += '<div class="tiles tiles-3">' +
      tile('Score moyen', Math.round(r.cur.score) + '<small>/100</small>', delta(r.cur.score, r.prev.score, { unit: ' pts' })) +
      tile('Jours validés', r.validated + '<small>/' + r.counted + '</small>', r.cur.logged + ' jours suivis') +
      tile('Séances', (r.cur.muscu + r.cur.cardio) + '', r.cur.muscu + '/' + st.targets.muscuWeek + ' muscu · ' + r.cur.cardio + '/' + st.targets.cardioWeek + ' cardio') +
      '</div><ul class="review-list">';
    if (r.best) h += '<li><span class="rv-icon" aria-hidden="true">🏅</span><div><strong>Point fort : ' + esc(r.best.label) + ' (' + pct(r.best.v) + '\u00a0%)</strong></div></li>';
    if (r.bestDay) h += '<li><span class="rv-icon" aria-hidden="true">⭐</span><div><strong>Meilleure journée : ' + esc(fmt.dateMed(r.bestDay.key)) + ' (' + r.bestDay.score + '/100)</strong></div></li>';
    if (r.prs.length) h += '<li><span class="rv-icon" aria-hidden="true">🏆</span><div><strong>' + fmt.plural(r.prs.length, 'record', 'records') + ' battu' + (r.prs.length > 1 ? 's' : '') + '</strong><span>' + r.prs.map((x) => esc(x.name) + ' ' + (x.bodyweight ? x.value + ' reps' : fmt.num(x.value, 1) + ' kg')).join(' · ') + '</span></div></li>';
    if (r.wins.length) h += '<li><span class="rv-icon" aria-hidden="true">✨</span><div><strong>Tes victoires</strong><span>' + r.wins.map(esc).join(' · ') + '</span></div></li>';
    if (r.weakest) h += '<li class="focus"><span class="rv-icon" aria-hidden="true">🎯</span><div><strong>Focus de la semaine prochaine : ' + esc(r.weakest.label) + ' (' + pct(r.weakest.v) + '\u00a0%)</strong><span>' + esc(r.focus) + '</span></div></li>';
    h += '</ul><label class="field"><span>Ma réflexion de la semaine</span><textarea rows="2" data-input="review" data-week="' + r.start + '" placeholder="Ce qui a marché, ce que je change la semaine prochaine…">' + esc(r.note) + '</textarea></label></section>';
    return h;
  }

  function pillarCompare(st, keys, prevKeys, cur, prev) {
    return '<section class="card"><div class="card-head"><h3>Par pilier</h3></div><p class="chart-sub">Moyenne sur ' + range + ' jours, comparée aux ' + range + ' jours précédents</p><div class="pillars cmp">' +
      D.pillars.map((p) => {
        const v = cur.pillars[p.id];
        if (!L.isNum(v)) return '';
        const pct = Math.round(v * 100);
        const pv = L.isNum(prev.pillars[p.id]) ? Math.round(prev.pillars[p.id] * 100) : null;
        return '<div class="pillar"><span class="pl-name"><span aria-hidden="true">' + p.icon + '</span> ' + p.label + '</span>' + LA.ui.meter(pct) + '<span class="pl-val">' + pct + '</span>' + (pv !== null ? delta(pct, pv) : '<span class="delta flat">nouveau</span>') + '</div>';
      }).join('') + '</div></section>';
  }

  function insightsCard(st, today) {
    const ins = L.insights(st, today, 60);
    let h = '<section class="card"><div class="card-head"><h2>💡 Ce qui marche pour toi</h2><span class="card-meta">60 j</span></div>';
    if (!ins.ready) return h + '<p class="hint">Encore ' + (10 - ins.logged) + ' jour' + (10 - ins.logged > 1 ? 's' : '') + ' de suivi pour que l’app repère tes tendances personnelles (sommeil, énergie, écrans, entraînement…).</p></section>';
    h += '<ul class="review-list">';
    if (ins.lever) h += '<li class="focus"><span class="rv-icon" aria-hidden="true">' + ins.lever.icon + '</span><div><strong>Ton plus gros levier : ' + esc(ins.lever.label) + ' (' + Math.round(ins.lever.v * 100) + '\u00a0%)</strong><span>C’est là que tu gagnes le plus de points. ' + esc(L.FOCUS_TIPS[ins.lever.id]) + '</span></div></li>';
    ins.items.forEach((x) => { h += '<li><span class="rv-icon" aria-hidden="true">' + x.icon + '</span><div><span class="rv-text">' + esc(x.text) + '</span></div></li>'; });
    if (ins.weekdays) h += '<li><span class="rv-icon" aria-hidden="true">📆</span><div><span class="rv-text">Ton meilleur jour est le ' + ins.weekdays.best + ' (' + ins.weekdays.bestAvg + '/100), le plus difficile le ' + ins.weekdays.worst + ' (' + ins.weekdays.worstAvg + '/100). Prépare-le la veille.</span></div></li>';
    if (!ins.items.length && !ins.weekdays) h += '<li><span class="rv-icon" aria-hidden="true">🔎</span><div><span class="rv-text">Pas encore de tendance nette. Continue à noter ton énergie, ton humeur et la qualité de ton sommeil.</span></div></li>';
    return h + '</ul><p class="hint">Ce sont des corrélations dans tes propres données, pas des preuves : utilise-les comme pistes.</p></section>';
  }
  let exercise = null;
  const RANGES = [[7, '7 j'], [30, '30 j'], [90, '90 j'], [365, '1 an']];
  const C1 = 'var(--s1)', C2 = 'var(--s2)', C3 = 'var(--s3)';

  function delta(cur, prev, opts) {
    opts = opts || {};
    if (!L.isNum(cur) || !L.isNum(prev)) return '';
    const d = cur - prev;
    const shown = opts.d ? Math.round(d * Math.pow(10, opts.d)) / Math.pow(10, opts.d) : Math.round(d);
    if (!shown) return '<span class="delta flat">= vs période préc.</span>';
    const better = opts.lowerIsBetter ? d < 0 : d > 0;
    return '<span class="delta ' + (better ? 'up' : 'down') + '"><b aria-hidden="true">' + (d > 0 ? '▲' : '▼') + '</b> ' + (d > 0 ? '+' : '−') + fmt.num(Math.abs(shown), opts.d || 0) + (opts.unit || '') + ' <span class="sr-only">' + (better ? '(mieux)' : '(moins bien)') + '</span></span>';
  }

  function tile(label, value, sub) {
    return '<div class="tile"><span class="tile-label">' + label + '</span><strong class="tile-value">' + value + '</strong>' + (sub ? '<span class="tile-sub">' + sub + '</span>' : '') + '</div>';
  }

  function render(root) {
    const st = LA.store.state;
    const today = L.dateKey();
    const keys = L.rangeKeys(today, range);
    const prevKeys = L.rangeKeys(L.addDays(today, -range), range);
    const cur = L.periodStats(st, keys), prev = L.periodStats(st, prevKeys);
    const s = L.streaks(st, today);
    const t = st.targets;
    const weekly = range > 90;
    const hasAny = Object.keys(st.days).length > 0;

    const charts = [];
    const chart = (cfg) => { charts.push(cfg); return '<div class="chart" data-chart="' + (charts.length - 1) + '"></div>'; };

    // Séries quotidiennes
    const T = keys.map((k) => (st.days[k] && !L.isDayEmpty(st.days[k]) ? L.dayTotals(st, k) : null));
    const g = (f) => T.map((x) => (x ? f(x) : null));
    const series = (vals) => (weekly ? L.weeklyBuckets(keys, vals) : { labels: keys, values: vals });
    const scoreVals = keys.map((k) => { const sc = L.dayScore(st, k); return sc.logged ? sc.total : null; });
    const X = weekly
      ? { xFmt: (k) => fmt.dateShort(k), tipFmt: (k) => 'Semaine du ' + fmt.dateShort(k) }
      : range <= 7 ? { xFmt: (k) => fmt.weekdayShort(k), tipFmt: (k) => fmt.dateMed(k) } : {};

    function line(title, vals, extra) {
      const sr = series(vals);
      return chart(Object.assign({ type: 'line', title, labels: sr.labels, series: [{ name: title, values: sr.values, color: C1 }] }, X, extra));
    }
    function bars(title, vals, extra) {
      const sr = series(vals);
      return chart(Object.assign({ type: 'bar', title, labels: sr.labels, series: [{ name: title, values: sr.values, color: C1 }] }, X, extra));
    }
    function card(title, sub, body) {
      return '<section class="card chart-card"><div class="card-head"><h3>' + title + '</h3></div>' + (sub ? '<p class="chart-sub">' + sub + '</p>' : '') + body + '</section>';
    }
    const avgTxt = (v, f) => (L.isNum(v) ? f(v) : '–');
    const per = weekly ? ' · moyenne par semaine' : '';

    let h = '<header class="top top-simple"><div class="top-title"><span class="eyebrow">Évolution</span><span class="h1">Progrès</span></div></header>' +
      (hasAny ? '<div class="seg subtabs" role="group" aria-label="Sections">' + TABS.map(([id, l]) => '<button type="button" data-action="ptab" data-value="' + id + '" aria-pressed="' + (tab === id) + '">' + l + '</button>').join('') + '</div>' : '') +
      '<div class="filters" role="group" aria-label="Période">' + RANGES.map(([n, l]) => '<button type="button" class="chip" data-action="range" data-value="' + n + '" aria-pressed="' + (range === n) + '">' + l + '</button>').join('') + '</div>';

    if (!hasAny) {
      h += '<section class="card empty-card"><p><strong>Pas encore de données.</strong></p><p class="muted">Remplis ta première journée dans l’onglet Aujourd’hui, ou charge des données de démonstration pour découvrir les courbes.</p>' +
        '<button type="button" class="btn btn-primary" data-action="demo-load">Charger la démo</button></section>';
      root.innerHTML = h;
      return;
    }

    if (tab !== 'curves') {
      // on retire la ligne de filtres de période, sans objet pour ces onglets
      h = h.replace(/<div class="filters"[\s\S]*?<\/div>/, '');
      h += tab === 'review' ? reviewCard(st, today) : insightsCard(st, today) + pillarCompare(st, keys, prevKeys, cur, prev);
      root.innerHTML = h;
      return;
    }

    h += '<div class="tiles">' +
      tile('Score moyen', avgTxt(cur.score, (v) => Math.round(v) + '<small>/100</small>'), delta(cur.score, prev.score, { unit: ' pts' })) +
      tile('Jours suivis', cur.logged + '<small>/' + cur.days + '</small>', delta(cur.logged, prev.logged, { unit: ' j' })) +
      tile('Série en cours', s.current + '<small> j</small>', 'Record : ' + s.best + ' j') +
      tile('Séances', (cur.muscu + cur.cardio) + '', cur.muscu + ' muscu · ' + cur.cardio + ' cardio') +
      '</div>';

    // Régularité (calendrier)
    const hk = L.rangeKeys(today, 91);
    h += card('Régularité', 'Score de chaque jour sur les 13 dernières semaines', chart({ type: 'heatmap', keys: hk, values: hk.map((k) => { const sc = L.dayScore(st, k); return sc.logged ? sc.total : null; }), today }));

    // Score global
    if (weekly) {
      h += card('Score global', 'Moyenne ' + avgTxt(cur.score, (v) => Math.round(v)) + '/100' + per, line('Score', scoreVals, { yMin: 0, yMax: 100, area: true, fmt: (v) => Math.round(v) + '/100' }));
    } else {
      const roll = L.rolling(st, keys, 7);
      h += card('Score global', 'Moyenne ' + avgTxt(cur.score, (v) => Math.round(v)) + '/100 · la moyenne sur 7 jours montre la tendance',
        chart(Object.assign({ type: 'line', title: 'Score global', labels: keys, yMin: 0, yMax: 100, fmt: (v) => Math.round(v) + '/100',
          series: [{ name: 'Score du jour', values: scoreVals, color: C1 }, { name: 'Moyenne 7 jours', values: roll, color: C2 }] }, X)));
    }

    h += pillarCompare(st, keys, prevKeys, cur, prev);

    // Sommeil
    h += '<h2 class="group-title">😴 Sommeil</h2>';
    h += card('Durée de sommeil', 'Moyenne ' + avgTxt(cur.sleepH, fmt.hours) + ' · objectif ' + fmt.num(t.sleepH, 1) + ' h' + per,
      line('Durée', g((x) => x.sleepH), { target: t.sleepH, targetLabel: 'Objectif ' + fmt.num(t.sleepH, 1) + ' h', floor: 0, fmt: fmt.hours, tickFmt: (v) => fmt.num(v, 1) + ' h' }));
    h += card('Qualité du sommeil', 'Moyenne ' + avgTxt(cur.sleepQ, (v) => fmt.num(v, 1)) + '/10' + per,
      line('Qualité', g((x) => x.sleepQ), { yMin: 0, yMax: 10, ticks: [0, 2, 4, 6, 8, 10], fmt: (v) => fmt.num(v, 1) + '/10' }));

    // Nutrition & eau
    h += '<h2 class="group-title">🍽️ Nutrition & hydratation</h2>';
    h += card('Eau bue', 'Moyenne ' + avgTxt(cur.waterL, (v) => fmt.num(v, 2) + ' L') + ' · objectif ' + fmt.num(t.waterL, 1) + ' L' + per,
      bars('Eau', g((x) => x.waterL || null), { target: t.waterL, targetLabel: 'Objectif ' + fmt.num(t.waterL, 1) + ' L', fmt: (v) => fmt.num(v, 2) + ' L', tickFmt: (v) => fmt.num(v, 1) + ' L' }));
    const pt = L.proteinTarget(st, today);
    h += card('Protéines', 'Moyenne ' + avgTxt(cur.protein, (v) => Math.round(v) + ' g') + (pt ? ' · objectif ' + pt + ' g' : '') + per,
      bars('Protéines', g((x) => x.protein || null), { target: pt, targetLabel: pt ? 'Objectif ' + pt + ' g' : '', fmt: (v) => Math.round(v) + ' g' }));
    if (T.some((x) => x && x.kcal > 0)) {
      const en = L.energyNeeds(st, today);
      h += card('Calories', 'Moyenne ' + avgTxt(L.avg(T.filter((x) => x && x.kcal > 0).map((x) => x.kcal)), (v) => fmt.num(Math.round(v)) + ' kcal') + (en.kcal ? ' · objectif ' + fmt.num(en.kcal) + ' kcal' : '') + per,
        bars('Calories', g((x) => x.kcal || null), { target: en.kcal, targetLabel: en.kcal ? 'Objectif ' + fmt.num(en.kcal) : '', fmt: (v) => fmt.num(Math.round(v)) + ' kcal' }));
    }
    h += card('Qualité des repas', 'Moyenne ' + avgTxt(cur.mealQuality, (v) => fmt.num(v, 1)) + '/5' + per,
      line('Qualité', g((x) => x.mealQuality), { yMin: 0, yMax: 5, ticks: [0, 1, 2, 3, 4, 5], fmt: (v) => fmt.num(v, 1) + '/5' }));
    h += card('Nombre de repas', 'Moyenne ' + avgTxt(cur.meals, (v) => fmt.num(v, 1)) + ' · objectif ' + t.meals + per,
      bars('Repas', g((x) => x.meals || null), { target: t.meals, targetLabel: 'Objectif ' + t.meals, fmt: (v) => fmt.num(v, 1) + ' repas' }));

    // Entraînement
    h += '<h2 class="group-title">🏋️ Entraînement</h2>';
    const wk = Math.max(1, range / 7);
    h += '<div class="tiles">' +
      tile('Muscu / semaine', fmt.num(cur.muscu / wk, 1), 'objectif ' + t.muscuWeek) +
      tile('Cardio / semaine', fmt.num(cur.cardio / wk, 1), 'objectif ' + t.cardioWeek) +
      '</div>';
    h += card('Volume de musculation', 'Charge totale soulevée (répétitions × kg) · ' + fmt.num(cur.tonnage) + ' kg sur la période' + per,
      bars('Volume', g((x) => x.tonnage || null), { fmt: (v) => fmt.num(v) + ' kg' }));
    h += card('Cardio', fmt.num(cur.cardioMin) + ' min sur la période' + per,
      bars('Cardio', g((x) => x.cardioMin || null), { fmt: (v) => fmt.num(v) + ' min' }));
    if (t.steps > 0) {
      h += card('Pas', 'Moyenne ' + avgTxt(cur.steps, (v) => fmt.num(v)) + ' · objectif ' + fmt.num(t.steps) + per,
        bars('Pas', g((x) => x.steps), { target: t.steps, targetLabel: 'Objectif ' + fmt.num(t.steps), fmt: (v) => fmt.num(v) + ' pas' }));
    }

    // Force
    const names = L.trainedExercises(st);
    if (names.length) {
      if (!exercise || !names.includes(exercise)) exercise = names[0];
      const hist = L.exerciseHistory(st, exercise);
      const bodyweight = hist.every((x) => !x.maxKg);
      const records = L.personalRecords(st).slice(0, 8);
      h += '<section class="card chart-card"><div class="card-head"><h3>Progression de force</h3></div>' +
        '<label class="field"><span class="sr-only">Exercice</span><select data-change="exercise">' + names.map((n) => '<option' + (n === exercise ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></label>' +
        '<p class="chart-sub">' + (bodyweight ? 'Meilleure série (répétitions) par séance' : '1RM estimé (formule d’Epley) par séance') + ' · ' + fmt.plural(hist.length, 'séance', 'séances') + '</p>' +
        chart({
          type: 'line', title: 'Progression ' + exercise, labels: hist.map((x) => x.key), labelHead: 'Séance',
          series: [{ name: bodyweight ? 'Répétitions max' : '1RM estimé', values: hist.map((x) => (bodyweight ? x.maxReps : x.e1rm)), color: C1 }],
          fmt: (v) => (bodyweight ? v + ' reps' : fmt.num(v, 1) + ' kg'),
          extraTip: (i) => 'Meilleure série : ' + hist[i].best.reps + (hist[i].best.kg ? ' × ' + fmt.num(hist[i].best.kg, 1) + ' kg' : ' reps'),
        }) +
        '<div class="records"><div class="sub-label">Records personnels</div><ul>' + records.map((r) => {
          const loaded = r.best.e1rm > 0;
          const base = loaded ? r.first.e1rm : r.first.maxReps;
          const top = loaded ? r.best.e1rm : r.best.maxReps;
          const gain = base ? Math.round(((top - base) / base) * 100) : null;
          const detail = loaded
            ? 'Meilleure série ' + r.best.best.reps + ' × ' + fmt.num(r.best.best.kg, 1) + ' kg · ' + fmt.dateShort(r.best.key)
            : 'Poids du corps · ' + fmt.dateShort(r.best.key);
          return '<li><span>' + esc(r.name) + '</span><strong>' + (loaded ? '1RM ' + fmt.num(top, 1) + ' kg' : top + ' reps') + '</strong><span class="muted small">' + detail + (gain > 0 ? ' · +' + gain + ' % depuis le début' : '') + '</span></li>';
        }).join('') + '</ul></div></section>';
    }

    // Corps
    h += '<h2 class="group-title">⚖️ Corps</h2><section class="card" id="photos-card"><p class="hint">Chargement des photos…</p></section>';
    const wv = g((x) => x.weight);
    if (wv.some(L.isNum)) {
      h += card('Poids', (L.isNum(cur.weight) ? 'Dernier : ' + fmt.num(cur.weight, 1) + ' kg' : '') + (L.isNum(cur.weightAvg) && L.isNum(prev.weightAvg) ? ' · ' + (cur.weightAvg - prev.weightAvg >= 0 ? '+' : '−') + fmt.num(Math.abs(cur.weightAvg - prev.weightAvg), 1) + ' kg vs période préc.' : '') + per,
        line('Poids', wv, { connect: true, fmt: (v) => fmt.num(v, 1) + ' kg', tickFmt: (v) => fmt.num(v, 1) }));
      const waist = g((x) => x.waist);
      if (waist.some(L.isNum)) h += card('Tour de taille', per.replace(' · ', ''), line('Tour de taille', waist, { connect: true, fmt: (v) => fmt.num(v, 1) + ' cm', tickFmt: (v) => fmt.num(v, 1) }));
    }

    // Mental
    h += '<h2 class="group-title">🧠 Mental</h2>';
    h += card('Temps de cerveau actif', 'Concentration + apprentissage + lecture + méditation · moyenne ' + avgTxt(cur.mindMin, (v) => Math.round(v) + ' min') + per,
      bars('Minutes', g((x) => x.mindMin || null), { fmt: (v) => Math.round(v) + ' min' }));
    // Notes de 1 à 5 très variables d'un jour à l'autre : moyenne glissante sur 7 jours au-delà d'une semaine
    const smooth = !weekly && range > 7;
    const ext = L.rangeKeys(today, range + 6);
    const ms = (f) => {
      if (!smooth) return series(g(f)).values;
      const raw = ext.map((k) => (st.days[k] && !L.isDayEmpty(st.days[k]) ? f(L.dayTotals(st, k)) : null));
      return raw.map((_, i) => {
        const w = raw.slice(Math.max(0, i - 6), i + 1).filter(L.isNum);
        return w.length >= 3 ? Math.round(L.avg(w) * 10) / 10 : null;
      }).slice(6);
    };
    const lab = series(keys.map(() => null)).labels;
    h += card('Humeur, énergie, stress', 'Sur 5' + (smooth ? ' · moyenne glissante sur 7 jours' : per) + ' · un stress qui baisse est une bonne nouvelle',
      chart(Object.assign({ type: 'line', title: 'Humeur, énergie, stress', labels: lab, yMin: 1, yMax: 5, ticks: [1, 2, 3, 4, 5], fmt: (v) => fmt.num(v, 1) + '/5',
        series: [{ name: 'Humeur', values: ms((x) => x.mood), color: C1 }, { name: 'Énergie', values: ms((x) => x.energy), color: C2 }, { name: 'Stress', values: ms((x) => x.stress), color: C3 }] }, X)));

    // Hygiène
    h += '<h2 class="group-title">🧴 Hygiène</h2>';
    h += card('Routine de soins', 'Part de la routine réalisée · moyenne ' + avgTxt(cur.hygienePct, (v) => Math.round(v) + ' %') + per,
      bars('Routine', g((x) => x.hygienePct), { yMin: 0, yMax: 100, ticks: [0, 25, 50, 75, 100], fmt: (v) => Math.round(v) + ' %', tickFmt: (v) => v + ' %' }));

    root.innerHTML = h;
    root.querySelectorAll('[data-chart]').forEach((el) => LA.charts.mount(el, charts[Number(el.dataset.chart)]));
  }

  on('click', 'range', (el) => { range = Number(el.dataset.value); LA.app.rerender({ keepScroll: true }); });
  on('click', 'week-prev', () => { weekOffset--; LA.app.rerender({ keepScroll: true }); });
  on('click', 'week-next', () => { if (weekOffset < 0) weekOffset++; LA.app.rerender({ keepScroll: true }); });
  on('input', 'review', (el) => {
    const st = LA.store.state;
    if (el.value.trim()) st.reviews[el.dataset.week] = el.value; else delete st.reviews[el.dataset.week];
    LA.store.saveSoon();
  });
  on('change', 'exercise', (el) => { exercise = el.value; LA.app.rerender({ keepScroll: true }); });

  on('click', 'open-review', (el) => { weekOffset = Number(el.dataset.offset) || 0; tab = 'review'; LA.app.go('progress'); });
  on('click', 'ptab', (el) => { tab = el.dataset.value; LA.app.rerender(); });

  LA.views.progress = {
    title: 'Progrès', render,
    afterRender(root) { if (LA.photos) LA.photos.fillCard(root.querySelector('#photos-card')); },
  };
})();
