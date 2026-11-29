/* Look AI — logique pure : dates, scores, statistiques, détection du relâchement.
 * Aucune dépendance au DOM : testé avec `node --test`. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./defaults.js'));
  else { root.LA = root.LA || {}; root.LA.logic = factory(root.LA.defaults); }
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const isNum = (v) => typeof v === 'number' && isFinite(v);
  const sum = (arr) => arr.reduce((a, b) => a + b, 0);
  const avg = (arr) => { const v = arr.filter(isNum); return v.length ? sum(v) / v.length : null; };
  const norm = (s) => String(s || '').trim().toLowerCase();

  /* ---------- Dates (clés locales AAAA-MM-JJ) ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  function dateKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); }
  function addDays(k, n) { const d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); }
  function diffDays(a, b) { return Math.round((parseKey(b) - parseKey(a)) / 86400000); }
  function weekday(k) { return (parseKey(k).getDay() + 6) % 7; } // lundi = 0
  function rangeKeys(end, n) { const out = []; for (let i = n - 1; i >= 0; i--) out.push(addDays(end, -i)); return out; }
  function timeToMin(t) {
    if (typeof t !== 'string' || !/^\d{1,2}:\d{2}$/.test(t)) return null;
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  }
  function circDiff(a, b) { const d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d); }

  /* ---------- Structure d'une journée ---------- */
  function emptyDay() {
    return {
      sleep: { bed: '', wake: '', quality: null },
      waterMl: 0,
      meals: [],
      workouts: [],
      steps: null,
      hygiene: {},
      habits: {},
      supplements: {},
      mind: { deepWork: null, reading: null, learning: null, meditation: null, mood: null, energy: null, stress: null },
      body: { weight: null, waist: null },
      win: '',
      journal: '',
    };
  }

  function normalizeDay(d) {
    const e = emptyDay();
    if (!d || typeof d !== 'object') return e;
    return {
      sleep: Object.assign(e.sleep, d.sleep),
      waterMl: isNum(d.waterMl) ? d.waterMl : 0,
      meals: Array.isArray(d.meals) ? d.meals : [],
      workouts: Array.isArray(d.workouts) ? d.workouts : [],
      steps: isNum(d.steps) ? d.steps : null,
      hygiene: Object.assign({}, d.hygiene),
      habits: Object.assign({}, d.habits),
      supplements: Object.assign({}, d.supplements),
      mind: Object.assign(e.mind, d.mind),
      body: Object.assign(e.body, d.body),
      win: typeof d.win === 'string' ? d.win : '',
      journal: typeof d.journal === 'string' ? d.journal : '',
    };
  }

  function isDayEmpty(d) {
    if (!d) return true;
    const anyTrue = (o) => Object.values(o || {}).some(Boolean);
    const anyVal = (o) => Object.values(o || {}).some((v) => v !== null && v !== '' && v !== undefined);
    return !(
      (d.sleep && (d.sleep.bed || d.sleep.wake || isNum(d.sleep.quality))) ||
      d.waterMl > 0 || (d.meals && d.meals.length) || (d.workouts && d.workouts.length) ||
      d.steps > 0 || anyTrue(d.hygiene) || anyTrue(d.habits) || anyTrue(d.supplements) ||
      anyVal(d.mind) || anyVal(d.body) || (d.win && d.win.trim()) || (d.journal && d.journal.trim())
    );
  }

  function normalizeState(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    const arr = (v, def) => (Array.isArray(v) ? v : clone(def));
    const out = {
      v: 1,
      createdAt: s.createdAt || Date.now(),
      profile: Object.assign(clone(D.profile), s.profile),
      targets: Object.assign(clone(D.targets), s.targets),
      hygiene: arr(s.hygiene, D.hygiene),
      habits: arr(s.habits, D.habits),
      supplements: arr(s.supplements, D.supplements),
      exercises: arr(s.exercises, D.exercises),
      weekPlan: Array.isArray(s.weekPlan) && s.weekPlan.length === 7 ? s.weekPlan : clone(D.weekPlan),
      templates: arr(s.templates, D.templates),
      program: Object.assign({ start: null }, s.program),
      notes: Array.isArray(s.notes) ? s.notes.filter((n) => n && typeof n.text === 'string') : [],
      ui: Object.assign({ theme: 'auto' }, s.ui),
      meta: Object.assign({ lastExport: null, badges: {} }, s.meta),
      days: {},
    };
    for (const [k, d] of Object.entries(s.days || {})) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && d) out.days[k] = normalizeDay(d);
    }
    return out;
  }

  /* ---------- Mesures dérivées ---------- */
  function sleepHours(sleep) {
    if (!sleep) return null;
    const b = timeToMin(sleep.bed), w = timeToMin(sleep.wake);
    if (b === null || w === null) return null;
    let d = w - b;
    if (d <= 0) d += 1440; // couché avant minuit
    return Math.round((d / 60) * 100) / 100;
  }

  function latestWeight(state, uptoKey) {
    let bestK = null, bestW = null;
    for (const k in state.days) {
      if (uptoKey && k > uptoKey) continue;
      const b = state.days[k].body, w = b && b.weight;
      if (isNum(w) && w > 0 && (bestK === null || k > bestK)) { bestK = k; bestW = w; }
    }
    if (bestW !== null) return bestW;
    return isNum(state.profile.weightKg) && state.profile.weightKg > 0 ? state.profile.weightKg : null;
  }

  function proteinTarget(state, key) {
    const w = latestWeight(state, key);
    const per = state.targets.proteinPerKg;
    return w && per > 0 ? Math.round(w * per) : null;
  }

  function e1rm(kg, reps) {
    if (!isNum(kg) || !isNum(reps) || reps <= 0 || kg <= 0) return 0;
    if (reps === 1) return kg;
    return Math.round(kg * (1 + reps / 30) * 10) / 10; // formule d'Epley
  }

  function workoutStats(w) {
    let sets = 0, tonnage = 0, reps = 0;
    for (const ex of w.exercises || []) {
      for (const s of ex.sets || []) {
        if (!(s.reps > 0)) continue;
        sets++; reps += s.reps; tonnage += s.reps * (s.kg > 0 ? s.kg : 0);
      }
    }
    return { sets, reps, tonnage: Math.round(tonnage), exercises: (w.exercises || []).length };
  }

  function dayTotals(state, key, dayArg) {
    const day = dayArg || state.days[key] || emptyDay();
    const meals = day.meals || [];
    const q = meals.map((m) => m.quality).filter(isNum);
    let tonnage = 0, sets = 0, muscu = 0, cardio = 0, cardioMin = 0, trainMin = 0, mobility = 0;
    for (const w of day.workouts || []) {
      const st = workoutStats(w);
      tonnage += st.tonnage; sets += st.sets;
      if (w.kind === 'muscu') muscu++;
      if (w.kind === 'cardio') { cardio++; cardioMin += w.duration > 0 ? w.duration : 0; }
      if (w.kind === 'mobilite') mobility++;
      trainMin += w.duration > 0 ? w.duration : 0;
    }
    const hyIds = state.hygiene.map((h) => h.id);
    const hyDone = hyIds.filter((id) => day.hygiene && day.hygiene[id]).length;
    const habIds = state.habits.map((h) => h.id), supIds = state.supplements.map((s) => s.id);
    const habDone = habIds.filter((id) => day.habits && day.habits[id]).length;
    const supDone = supIds.filter((id) => day.supplements && day.supplements[id]).length;
    const m = day.mind || {};
    const mindParts = ['deepWork', 'reading', 'learning', 'meditation'].map((k) => (isNum(m[k]) ? m[k] : 0));
    return {
      meals: meals.length,
      protein: Math.round(sum(meals.map((x) => (isNum(x.protein) ? x.protein : 0)))),
      kcal: Math.round(sum(meals.map((x) => (isNum(x.kcal) ? x.kcal : 0)))),
      mealQuality: q.length ? Math.round(avg(q) * 10) / 10 : null,
      waterL: Math.round(((day.waterMl || 0) / 1000) * 100) / 100,
      sleepH: sleepHours(day.sleep),
      sleepQ: isNum(day.sleep && day.sleep.quality) ? day.sleep.quality : null,
      steps: isNum(day.steps) ? day.steps : null,
      workouts: (day.workouts || []).length,
      muscu, cardio, mobility, cardioMin, trainMin, tonnage, sets,
      hygieneDone: hyDone, hygieneTotal: hyIds.length,
      hygienePct: hyIds.length ? Math.round((hyDone / hyIds.length) * 100) : null,
      habitsDone: habDone + supDone, habitsTotal: habIds.length + supIds.length,
      mindMin: sum(mindParts),
      mood: isNum(m.mood) ? m.mood : null,
      energy: isNum(m.energy) ? m.energy : null,
      stress: isNum(m.stress) ? m.stress : null,
      weight: isNum(day.body && day.body.weight) ? day.body.weight : null,
      waist: isNum(day.body && day.body.waist) ? day.body.waist : null,
    };
  }

  /* ---------- Score quotidien ---------- */
  // Chaque pilier vaut 0..1. Une donnée non renseignée compte 0 ; un objectif à 0 désactive le critère.
  function weighted(parts) {
    const w = sum(parts.map((p) => p[0]));
    return w ? sum(parts.map((p) => p[0] * clamp01(p[1]))) / w : null;
  }

  function pillarScores(state, key, dayArg) {
    const day = dayArg || state.days[key] || emptyDay();
    const t = state.targets;
    const tot = dayTotals(state, key, day);
    const out = {};

    // Sommeil : durée 50 %, qualité 30 %, régularité du coucher 20 %
    const sp = [];
    if (t.sleepH > 0) sp.push([0.5, tot.sleepH !== null ? tot.sleepH / t.sleepH : 0]);
    sp.push([0.3, tot.sleepQ !== null ? tot.sleepQ / 10 : 0]);
    const tb = timeToMin(t.bedtime), b = timeToMin(day.sleep && day.sleep.bed);
    if (tb !== null) sp.push([0.2, b !== null ? 1 - (circDiff(b, tb) - 30) / 90 : 0]);
    out.sleep = weighted(sp);

    // Nutrition : nombre de repas 30 %, qualité 40 %, protéines 30 %
    const np = [];
    if (t.meals > 0) np.push([0.3, tot.meals / t.meals]);
    np.push([0.4, tot.mealQuality !== null ? tot.mealQuality / 5 : 0]);
    const pt = proteinTarget(state, key);
    if (pt) np.push([0.3, tot.protein / pt]);
    out.nutrition = weighted(np);

    out.water = t.waterL > 0 ? clamp01(tot.waterL / t.waterL) : null;

    // Activité : séance prévue 60 % (le repos programmé compte comme fait), pas 40 %
    const plan = state.weekPlan[weekday(key)] || { type: 'muscu' };
    let session = 0;
    if (tot.workouts > 0) {
      const dur = sum((day.workouts || []).map((w) => (w.duration > 0 ? w.duration : 0)));
      session = dur > 0 ? Math.min(1, dur / 30) : 1;
    } else if (plan.type === 'repos') session = 1;
    const ap = [[0.6, session]];
    if (t.steps > 0) ap.push([0.4, tot.steps !== null ? tot.steps / t.steps : 0]);
    out.activity = weighted(ap);

    out.hygiene = tot.hygieneTotal ? tot.hygieneDone / tot.hygieneTotal : null;

    const m = day.mind || {};
    const mp = ['deepWork', 'reading', 'learning', 'meditation']
      .filter((k) => t[k] > 0)
      .map((k) => [1, isNum(m[k]) ? m[k] / t[k] : 0]);
    out.mind = mp.length ? weighted(mp) : null;

    out.habits = tot.habitsTotal ? tot.habitsDone / tot.habitsTotal : null;
    return out;
  }

  function dayScore(state, key, dayArg) {
    const day = dayArg || state.days[key];
    if (!day || isDayEmpty(day)) {
      const pillars = {};
      D.pillars.forEach((p) => { pillars[p.id] = 0; });
      return { total: 0, logged: false, pillars };
    }
    const ps = pillarScores(state, key, day);
    let w = 0, s = 0;
    for (const p of D.pillars) {
      if (ps[p.id] === null || ps[p.id] === undefined) continue;
      w += p.weight; s += p.weight * ps[p.id];
    }
    return { total: w ? Math.round((s / w) * 100) : 0, logged: true, pillars: ps };
  }

  function scoreStatus(score) {
    if (score >= 80) return { level: 'good', label: 'Excellente journée', icon: '★' };
    if (score >= 60) return { level: 'good', label: 'Journée validée', icon: '✓' };
    if (score >= 40) return { level: 'warning', label: 'En cours', icon: '↗' };
    return { level: 'serious', label: 'À relancer', icon: '!' };
  }

  const VALID = 60; // seuil d'une « journée validée »
  function streaks(state, today, thr) {
    thr = thr || VALID;
    const ok = (k) => dayScore(state, k).total >= thr;
    let current = 0;
    let k = ok(today) ? today : addDays(today, -1);
    while (ok(k)) { current++; k = addDays(k, -1); }
    const keys = Object.keys(state.days).sort();
    let best = current;
    if (keys.length) {
      let run = 0;
      for (let c = keys[0]; c <= today; c = addDays(c, 1)) {
        run = ok(c) ? run + 1 : 0;
        if (run > best) best = run;
      }
    }
    return { current, best };
  }

  /* ---------- Statistiques sur une période ---------- */
  function periodStats(state, keys) {
    const logged = keys.filter((k) => state.days[k] && !isDayEmpty(state.days[k]));
    const T = logged.map((k) => dayTotals(state, k));
    const S = logged.map((k) => dayScore(state, k));
    const pick = (f) => avg(T.map(f));
    const pillars = {};
    D.pillars.forEach((p) => { pillars[p.id] = avg(S.map((s) => s.pillars[p.id]).filter(isNum)); });
    const weights = T.map((t) => t.weight).filter(isNum);
    return {
      days: keys.length,
      logged: logged.length,
      score: avg(S.map((s) => s.total)),
      pillars,
      sleepH: pick((t) => t.sleepH),
      sleepQ: pick((t) => t.sleepQ),
      waterL: pick((t) => t.waterL),
      protein: avg(T.filter((t) => t.protein > 0).map((t) => t.protein)),
      meals: pick((t) => t.meals),
      mealQuality: pick((t) => t.mealQuality),
      steps: pick((t) => t.steps),
      muscu: sum(T.map((t) => t.muscu)),
      cardio: sum(T.map((t) => t.cardio)),
      cardioMin: sum(T.map((t) => t.cardioMin)),
      tonnage: sum(T.map((t) => t.tonnage)),
      hygienePct: pick((t) => t.hygienePct),
      mindMin: pick((t) => t.mindMin),
      mood: pick((t) => t.mood),
      energy: pick((t) => t.energy),
      stress: pick((t) => t.stress),
      weight: weights.length ? weights[weights.length - 1] : null,
      weightAvg: avg(weights),
    };
  }

  // Moyenne glissante sur `win` jours (jours renseignés uniquement)
  function rolling(state, keys, win) {
    return keys.map((k) => {
      const vals = rangeKeys(k, win).filter((x) => state.days[x] && !isDayEmpty(state.days[x])).map((x) => dayScore(state, x).total);
      return vals.length >= Math.min(3, win) ? Math.round(avg(vals)) : null;
    });
  }

  // Regroupe des valeurs quotidiennes par semaine (lundi) : moyenne des valeurs présentes
  function weeklyBuckets(keys, values) {
    const labels = [], out = [];
    let cur = null, acc = [];
    keys.forEach((k, i) => {
      const wk = addDays(k, -weekday(k));
      if (wk !== cur) {
        if (cur !== null) { labels.push(cur); out.push(avg(acc)); }
        cur = wk; acc = [];
      }
      if (isNum(values[i])) acc.push(values[i]);
    });
    if (cur !== null) { labels.push(cur); out.push(avg(acc)); }
    return { labels, values: out.map((v) => (v === null ? null : Math.round(v * 100) / 100)) };
  }

  /* ---------- Musculation : historique, records ---------- */
  function exerciseHistory(state, name) {
    const out = [];
    for (const k of Object.keys(state.days).sort()) {
      for (const w of state.days[k].workouts || []) {
        if (w.kind !== 'muscu') continue;
        for (const ex of w.exercises || []) {
          if (norm(ex.name) !== norm(name)) continue;
          const sets = (ex.sets || []).filter((s) => s.reps > 0);
          if (!sets.length) continue;
          let best = null;
          for (const s of sets) {
            const e = e1rm(s.kg, s.reps);
            if (!best || e > best.e || (e === best.e && s.reps > best.reps)) best = { reps: s.reps, kg: s.kg || 0, e };
          }
          out.push({
            key: k, workoutId: w.id, sets, best, e1rm: best.e,
            maxKg: Math.max(...sets.map((s) => s.kg || 0)),
            maxReps: Math.max(...sets.map((s) => s.reps)),
            volume: Math.round(sum(sets.map((s) => s.reps * (s.kg || 0)))),
          });
        }
      }
    }
    return out;
  }

  function lastPerformance(state, name, beforeKey, excludeWorkoutId) {
    const h = exerciseHistory(state, name).filter((x) => x.key <= beforeKey && x.workoutId !== excludeWorkoutId);
    return h.length ? h[h.length - 1] : null;
  }

  function trainedExercises(state) {
    const seen = new Map();
    for (const k of Object.keys(state.days)) {
      for (const w of state.days[k].workouts || []) {
        if (w.kind !== 'muscu') continue;
        for (const ex of w.exercises || []) {
          if (!(ex.sets || []).some((s) => s.reps > 0)) continue;
          const id = norm(ex.name);
          const e = seen.get(id) || { name: ex.name, n: 0 };
          e.n++; seen.set(id, e);
        }
      }
    }
    return [...seen.values()].sort((a, b) => b.n - a.n).map((e) => e.name);
  }

  function personalRecords(state) {
    return trainedExercises(state).map((name) => {
      const h = exerciseHistory(state, name);
      let best = h[0];
      for (const x of h) if (x.e1rm > best.e1rm || (x.e1rm === best.e1rm && x.maxReps > best.maxReps)) best = x;
      const first = h[0];
      return { name, sessions: h.length, best, first, last: h[h.length - 1] };
    });
  }

  function lastWorkoutByName(state, name, beforeKey) {
    const keys = Object.keys(state.days).filter((k) => k <= beforeKey).sort().reverse();
    for (const k of keys) {
      const ws = (state.days[k].workouts || []).filter((w) => w.kind === 'muscu' && norm(w.name) === norm(name));
      if (ws.length) return { key: k, workout: ws[ws.length - 1] };
    }
    return null;
  }

  function findTemplate(state, label) {
    const l = norm(label);
    if (!l) return null;
    return state.templates.find((t) => norm(t.name) === l) || state.templates.find((t) => l.startsWith(norm(t.name))) || null;
  }

  /* ---------- Programme 90 jours ---------- */
  function programInfo(state, key) {
    const start = state.program && state.program.start;
    if (!start) return null;
    const day = diffDays(start, key) + 1;
    const len = D.program.length;
    const phase = D.program.phases.find((p) => day >= p.from && day <= p.to) || null;
    const next = D.program.milestones.find((m) => m.day >= day) || null;
    return { day, length: len, phase, nextMilestone: next, done: day > len, notStarted: day < 1 };
  }

  /* ---------- Détection du relâchement ---------- */
  function detectSlack(state, today, hour) {
    const out = [];
    const t = state.targets;
    const logged = (k) => state.days[k] && !isDayEmpty(state.days[k]);
    const history = Object.keys(state.days).filter((k) => k < today && logged(k));
    if (!history.length) return out; // nouvel utilisateur : rien à signaler
    const y1 = addDays(today, -1), y2 = addDays(today, -2);

    if (!logged(y1) && !logged(y2)) {
      const lastKey = history.sort()[history.length - 1];
      const n = diffDays(lastKey, today) - 1;
      out.push({ id: 'nolog', title: n + ' jours sans suivi', text: 'Pas grave : remplis juste les bases aujourd’hui (sommeil, eau, repas).' });
    } else if (!logged(y1) && hour >= 12 && !logged(today)) {
      out.push({ id: 'nolog1', title: 'Hier n’a pas été renseigné', text: 'Reprends le fil maintenant : 30 secondes suffisent.' });
    }

    const scoreOf = (k) => dayScore(state, k).total;
    const last3 = rangeKeys(y1, 3).filter(logged);
    const prev7 = rangeKeys(addDays(today, -4), 7).filter(logged);
    if (last3.length >= 2 && prev7.length >= 3) {
      const a = avg(last3.map(scoreOf)), b = avg(prev7.map(scoreOf));
      if (b - a >= 12) out.push({ id: 'drop', title: 'Ton score baisse', text: 'Moyenne de ' + Math.round(a) + ' sur les derniers jours contre ' + Math.round(b) + ' la semaine d’avant.' });
    }

    if (t.sleepH > 0) {
      const nights = rangeKeys(today, 4).map((k) => logged(k) ? sleepHours(state.days[k].sleep) : null).filter(isNum);
      const recent = nights.slice(-3);
      if (recent.length >= 3 && recent.every((h) => h < t.sleepH - 1)) {
        out.push({ id: 'sleep', title: 'Manque de sommeil', text: '3 nuits sous ' + (t.sleepH - 1) + ' h. C’est le premier levier à corriger ce soir.' });
      }
    }

    if (t.waterL > 0) {
      const days = rangeKeys(y1, 3);
      if (days.every(logged) && days.every((k) => (state.days[k].waterMl || 0) < t.waterL * 600)) {
        out.push({ id: 'water', title: 'Hydratation en baisse', text: 'Moins de 60 % de ton objectif d’eau depuis 3 jours.' });
      }
    }

    const trainingDays = state.weekPlan.filter((p) => p.type !== 'repos').length;
    if (trainingDays >= 3) {
      let since = null;
      for (let i = 1; i <= 30; i++) {
        const k = addDays(today, -i);
        if (state.days[k] && (state.days[k].workouts || []).length) { since = i; break; }
      }
      const oldest = history.sort()[0];
      const tracked = diffDays(oldest, today);
      const todayDone = state.days[today] && (state.days[today].workouts || []).length;
      if (!todayDone && ((since === null && tracked >= 5) || since >= 5)) {
        out.push({ id: 'training', title: since === null ? 'Aucune séance récente' : 'Dernière séance il y a ' + since + ' jours', text: 'Même une séance courte de 20 minutes relance la machine.' });
      }
    }

    const recentMeals = rangeKeys(today, 4).flatMap((k) => (state.days[k] ? state.days[k].meals || [] : []));
    const junk = recentMeals.filter((m) => isNum(m.quality) && m.quality <= 2).length;
    if (junk >= 3) out.push({ id: 'junk', title: 'Qualité des repas en baisse', text: junk + ' repas notés « mauvais » ou « bof » ces 3 derniers jours.' });

    const moodDays = rangeKeys(today, 3).filter(logged).map((k) => state.days[k].mind || {});
    const en = avg(moodDays.map((m) => m.energy)), mo = avg(moodDays.map((m) => m.mood));
    if (moodDays.filter((m) => isNum(m.energy) || isNum(m.mood)).length >= 3 && ((en !== null && en <= 2) || (mo !== null && mo <= 2))) {
      out.push({ id: 'energy', title: 'Énergie ou humeur basses', text: 'Priorité au sommeil et aux repas. Si ça dure, parles-en à quelqu’un.' });
    }

    if (hour >= 20 && logged(today) && scoreOf(today) < 40) {
      out.push({ id: 'evening', title: 'Journée à sauver', text: 'Il reste des points faciles : eau, routine du soir, coucher à l’heure.' });
    }
    return out;
  }

  /* ---------- Notes de motivation ---------- */
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function pickNote(state, key, cat, salt) {
    const h = hash(key + '|' + (cat || '') + '|' + (salt || 0));
    const own = state.notes.filter((n) => n.text && n.text.trim());
    const pool = own.concat(own.filter((n) => n.pinned)); // épinglées : 2× plus de chances
    let lib = D.notes.filter((n) => n.cat === cat);
    if (!lib.length) lib = D.notes.filter((n) => n.cat === 'discipline' || n.cat === 'relance');
    if (pool.length && h % 10 < 6) {
      const n = pool[h % pool.length];
      return { text: n.text, mine: true, id: n.id };
    }
    const n = lib[(h >>> 4) % lib.length];
    return { text: n.text, mine: false };
  }

  /* ---------- Énergie, macros et tendance du poids ---------- */
  const fmtNum = (v, d) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d || 0 });
  const signed = (v, d) => (v > 0 ? '+' : v < 0 ? '−' : '') + fmtNum(Math.abs(v), d);
  const hm = (min) => { min = ((Math.round(min) % 1440) + 1440) % 1440; return pad(Math.floor(min / 60)) + ':' + pad(min % 60); };

  function energyNeeds(state, key) {
    const p = state.profile, t = state.targets;
    const w = latestWeight(state, key);
    const missing = [];
    if (!w) missing.push('poids');
    if (!isNum(p.heightCm) || p.heightCm <= 0) missing.push('taille');
    if (!isNum(p.age) || p.age <= 0) missing.push('âge');
    const activity = D.activityLevels.find((a) => a.id === p.activity) || D.activityLevels[2];
    const goal = D.goals.find((g) => g.id === p.goal) || D.goals[0];
    let bmr = null, tdee = null, auto = null;
    if (!missing.length) {
      bmr = 10 * w + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'f' ? -161 : 5); // Mifflin-St Jeor
      tdee = bmr * activity.factor;
      auto = Math.round((tdee * (1 + goal.kcalPct)) / 10) * 10;
    }
    const manual = t.kcal > 0 ? Math.round(t.kcal) : null;
    const kcal = manual || auto;
    const protein = proteinTarget(state, key);
    let fat = null, carbs = null;
    if (kcal) {
      const fp = (t.fatPct > 0 ? t.fatPct : 30) / 100;
      fat = Math.round((kcal * fp) / 9);
      carbs = Math.max(0, Math.round((kcal - fat * 9 - (protein || 0) * 4) / 4));
    }
    return {
      kcal, auto, manual: !!manual, bmr: bmr && Math.round(bmr), tdee: tdee && Math.round(tdee),
      protein, fat, carbs, missing, activity, goal, weight: w,
    };
  }

  // Pente de la droite de régression des pesées (kg / semaine)
  function weightTrend(state, key, days) {
    const keys = rangeKeys(key, days || 28);
    const pts = [];
    keys.forEach((k, i) => {
      const d = state.days[k];
      const w = d && d.body && d.body.weight;
      if (isNum(w) && w > 0) pts.push([i, w]);
    });
    if (pts.length < 4 || pts[pts.length - 1][0] - pts[0][0] < 10) return null;
    const mx = avg(pts.map((x) => x[0])), my = avg(pts.map((x) => x[1]));
    let num = 0, den = 0;
    pts.forEach(([x, y]) => { num += (x - mx) * (y - my); den += (x - mx) * (x - mx); });
    const slope = den ? num / den : 0;
    return {
      perWeek: Math.round(slope * 7 * 100) / 100,
      n: pts.length,
      current: Math.round((my + slope * (pts[pts.length - 1][0] - mx)) * 10) / 10,
      spanDays: pts[pts.length - 1][0] - pts[0][0],
    };
  }

  function nutritionAdvice(state, key) {
    const goal = D.goals.find((g) => g.id === state.profile.goal) || D.goals[0];
    const tr = weightTrend(state, key, 28);
    if (!tr) return { trend: null, goal, level: 'info', delta: 0, text: 'Pèse-toi 2 à 3 fois par semaine pendant 2 semaines pour obtenir un conseil calorique personnalisé.' };
    const [lo, hi] = goal.rate;
    const r = tr.perWeek;
    const rate = signed(r, 2) + ' kg/semaine';
    if (r < lo) return { trend: tr, goal, level: 'up', delta: 150, text: 'Ton poids évolue de ' + rate + ', sous l’objectif (' + goal.rateLabel + '). Ajoute environ 150 kcal par jour.' };
    if (r > hi) return { trend: tr, goal, level: 'down', delta: -150, text: 'Ton poids évolue de ' + rate + ', au-dessus de l’objectif (' + goal.rateLabel + '). Retire environ 150 kcal par jour.' };
    return { trend: tr, goal, level: 'ok', delta: 0, text: 'Rythme idéal : ' + rate + ' (' + goal.rateLabel + '). Garde ces apports.' };
  }

  function proteinIdeas(rest) {
    const c = D.foods.filter((f) => f.p >= 12).sort((a, b) => b.p - a.p);
    const out = [];
    let r = rest;
    for (let i = 0; i < 2 && r > 8; i++) {
      const f = c.find((x) => x.p <= r + 8 && !out.includes(x));
      if (!f) break;
      out.push(f); r -= f.p;
    }
    return out.map((f) => f.label).join(' + ');
  }

  /* ---------- Coach du jour : ce qu'il reste à faire ---------- */
  function dailyCoach(state, key, hour) {
    const day = state.days[key] || emptyDay();
    const t = state.targets;
    const tot = dayTotals(state, key, day);
    const todo = [], done = [];
    const add = (ok, item) => (ok ? done : todo).push(item);

    add(tot.sleepH !== null, { id: 'sleep', section: 'sleep', icon: '😴', text: 'Note ta nuit (coucher, réveil, qualité)', label: 'Nuit' });
    if (t.waterL > 0) {
      const rest = Math.max(0, t.waterL - tot.waterL);
      add(rest < 0.01, { id: 'water', section: 'water', icon: '💧', text: 'Bois encore ' + fmtNum(rest, 2) + ' L', label: 'Eau' });
    }
    if (t.meals > 0) add(tot.meals >= t.meals, { id: 'meals', section: 'nutrition', icon: '🍽️', text: 'Encore ' + (t.meals - tot.meals) + ' repas ou collation', label: 'Repas' });
    const pt = proteinTarget(state, key);
    if (pt) {
      const rest = pt - tot.protein;
      const idea = rest > 8 ? proteinIdeas(rest) : '';
      add(rest <= 0, { id: 'protein', section: 'nutrition', icon: '🥩', text: 'Encore ' + rest + ' g de protéines' + (idea ? ' (ex. ' + idea + ')' : ''), label: 'Protéines' });
    }
    const en = energyNeeds(state, key);
    if (en.kcal && tot.kcal > 0) {
      const rest = en.kcal - tot.kcal;
      add(rest <= 150, { id: 'kcal', section: 'nutrition', icon: '🔥', text: 'Encore ~' + fmtNum(Math.round(rest / 50) * 50) + ' kcal', label: 'Calories' });
    }
    const plan = state.weekPlan[weekday(key)] || {};
    if (plan.type && plan.type !== 'repos') add(tot.workouts > 0, { id: 'workout', section: 'activity', icon: '🏋️', text: 'Séance prévue : ' + (plan.label || plan.type), label: 'Séance' });
    if (t.steps > 0) {
      const s = tot.steps || 0;
      add(s >= t.steps, { id: 'steps', section: 'activity', icon: '👟', text: s ? 'Encore ' + fmtNum(t.steps - s) + ' pas' : 'Objectif ' + fmtNum(t.steps) + ' pas', label: 'Pas' });
    }
    const m = day.mind || {};
    if (t.deepWork > 0) add((m.deepWork || 0) >= t.deepWork, { id: 'deep', section: 'mind', icon: '🧠', text: (t.deepWork - (m.deepWork || 0)) + ' min de concentration sans téléphone', label: 'Concentration' });
    if (t.learning > 0) add((m.learning || 0) >= t.learning, { id: 'learn', section: 'mind', icon: '📐', text: (t.learning - (m.learning || 0)) + ' min d’apprentissage difficile', label: 'Apprentissage' });
    if (t.reading > 0) add((m.reading || 0) >= t.reading, { id: 'read', section: 'mind', icon: '📖', text: (t.reading - (m.reading || 0)) + ' min de lecture', label: 'Lecture' });
    const routine = (when, label) => {
      const items = state.hygiene.filter((h) => (h.when || 'jour') === when);
      if (!items.length) return;
      const left = items.filter((h) => !(day.hygiene || {})[h.id]).length;
      add(left === 0, { id: 'hyg-' + when, section: 'hygiene', icon: '🧴', text: label + ' : ' + left + ' soin' + (left > 1 ? 's' : '') + ' restant' + (left > 1 ? 's' : ''), label: label });
    };
    if (hour < 14) routine('matin', 'Routine du matin');
    if (hour >= 18) routine('soir', 'Routine du soir');
    const bed = timeToMin(t.bedtime);
    if (hour >= 20 && bed !== null) todo.unshift({ id: 'bed', section: 'sleep', icon: '🌙', text: 'Écrans rangés à ' + hm(bed - 30) + ', au lit à ' + t.bedtime });

    // Rappel de sauvegarde
    const loggedDays = Object.keys(state.days).length;
    const last = state.meta && state.meta.lastExport;
    if (loggedDays >= 7 && (!last || diffDays(last, key) >= 14)) {
      todo.push({ id: 'backup', view: 'settings', icon: '💾', text: last ? 'Dernière sauvegarde il y a ' + diffDays(last, key) + ' jours : exporte tes données' : 'Exporte une sauvegarde de tes données' });
    }
    return { todo, done };
  }

  /* ---------- Cardio : zones de fréquence cardiaque, allure ---------- */
  function hrZones(age) {
    if (!isNum(age) || age <= 0) return null;
    const max = Math.round(208 - 0.7 * age); // formule de Tanaka
    const def = [[1, 0.5, 0.6, 'Récupération'], [2, 0.6, 0.7, 'Endurance fondamentale'], [3, 0.7, 0.8, 'Tempo'], [4, 0.8, 0.9, 'Seuil'], [5, 0.9, 1, 'Maximal']];
    return { max, zones: def.map(([z, a, b, label]) => ({ z, lo: Math.round(max * a), hi: Math.round(max * b), label })) };
  }

  function zoneOf(hr, age) {
    const hz = hrZones(age);
    if (!hz || !isNum(hr) || hr <= 0) return null;
    if (hr < hz.zones[0].lo) return 0;
    const z = hz.zones.find((x) => hr < x.hi) || hz.zones[4];
    return z.z;
  }

  function pace(minutes, km) {
    if (!(minutes > 0) || !(km > 0)) return null;
    const s = Math.round((minutes * 60) / km);
    return Math.floor(s / 60) + ':' + pad(s % 60);
  }

  return {
    hrZones, zoneOf, pace,
    energyNeeds, weightTrend, nutritionAdvice, proteinIdeas, dailyCoach,
    clone, clamp01, avg, sum, isNum,
    dateKey, parseKey, addDays, diffDays, weekday, rangeKeys, timeToMin, circDiff,
    emptyDay, normalizeDay, isDayEmpty, normalizeState,
    sleepHours, latestWeight, proteinTarget, e1rm, workoutStats, dayTotals,
    pillarScores, dayScore, scoreStatus, streaks, periodStats, rolling, weeklyBuckets, VALID,
    exerciseHistory, lastPerformance, trainedExercises, personalRecords, lastWorkoutByName, findTemplate,
    programInfo, detectSlack, pickNote, hash,
  };
});
