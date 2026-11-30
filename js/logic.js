/* Look AI — logique pure : dates, scores, statistiques, détection du relâchement.
 * Aucune dépendance au DOM : testé avec `node --test`. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./defaults.js'), require('./foods.js'));
  else { root.LA = root.LA || {}; root.LA.logic = factory(root.LA.defaults, root.LA.foods || []); }
})(typeof self !== 'undefined' ? self : this, function (D, FOODS) {
  'use strict';

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const isNum = (v) => typeof v === 'number' && isFinite(v);
  const sum = (arr) => arr.reduce((a, b) => a + b, 0);
  const avg = (arr) => { const v = arr.filter(isNum); return v.length ? sum(v) / v.length : null; };
  const norm = (s) => String(s || '').trim().toLowerCase();

  /* ---------- Cache (activé dans l'app, désactivé dans les tests) ----------
   * Les scores et totaux d'un jour ne changent que si ce jour (ou un jour antérieur, pour le poids)
   * ou les réglages changent : le stockage appelle invalidate() à chaque modification. */
  let cacheOn = false, cacheOwner = null;
  const C = { score: new Map(), totals: new Map(), weight: new Map(), hist: new Map(), trained: null };
  function invalidate(fromKey) {
    C.hist.clear(); C.trained = null;
    if (!fromKey) { C.score.clear(); C.totals.clear(); C.weight.clear(); return; }
    [C.score, C.totals, C.weight].forEach((m) => { for (const k of [...m.keys()]) if (k >= fromKey) m.delete(k); });
  }
  function enableCache(on) { cacheOn = !!on; cacheOwner = null; invalidate(); }
  function useCache(state) {
    if (!cacheOn) return false;
    if (cacheOwner !== state) { cacheOwner = state; invalidate(); }
    return true;
  }
  function memo(map, state, key, compute) {
    if (!useCache(state)) return compute();
    if (map.has(key)) return map.get(key);
    const v = compute();
    map.set(key, v);
    return v;
  }
  function latestWeight(state, uptoKey) { return memo(C.weight, state, uptoKey || '9999', () => _latestWeight(state, uptoKey)); }
  function dayTotals(state, key, dayArg) {
    if (dayArg && dayArg !== state.days[key]) return _dayTotals(state, key, dayArg);
    return memo(C.totals, state, key, () => _dayTotals(state, key, dayArg));
  }
  function dayScore(state, key, dayArg) {
    if (dayArg && dayArg !== state.days[key]) return _dayScore(state, key, dayArg);
    return memo(C.score, state, key, () => _dayScore(state, key, dayArg));
  }
  function exerciseHistory(state, name) { return memo(C.hist, state, String(name || '').trim().toLowerCase(), () => _exerciseHistory(state, name)); }
  function trainedExercises(state) {
    if (!useCache(state)) return _trainedExercises(state);
    if (!C.trained) C.trained = _trainedExercises(state);
    return C.trained;
  }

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
      customFoods: Array.isArray(s.customFoods) ? s.customFoods.filter((f) => f && f.n && isNum(f.k)) : [],
      ui: Object.assign({ theme: 'auto' }, s.ui),
      meta: Object.assign({ lastExport: null, badges: {} }, s.meta),
      reviews: s.reviews && typeof s.reviews === 'object' ? s.reviews : {},
      reminders: Object.assign(clone(D.reminders), s.reminders),
      days: {},
    };
    for (const [k, d] of Object.entries(s.days || {})) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && d) out.days[k] = normalizeDay(d);
    }
    return out;
  }

  /* ---------- Aliments : recherche et calcul des apports ---------- */
  const fold = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae');

  function allFoods(state) {
    return ((state && state.customFoods) || []).map((f) => Object.assign({ custom: true }, f)).concat(FOODS);
  }
  function findFood(state, id) { return allFoods(state).find((f) => f.id === id) || null; }

  // Recherche tolérante aux accents : début du nom > début d'un mot > contenu, aliments perso en premier à égalité
  function searchFoods(state, q, limit) {
    const words = fold(q).split(/[^a-z0-9]+/).filter(Boolean);
    if (!words.length) return [];
    const toks = (x) => fold(x).split(/[^a-z0-9]+/).filter(Boolean);
    const score = (f, loose) => {
      const nt = toks(f.n), at = nt.concat(toks(f.a));
      const hit = (w) => (loose ? at.some((t) => t.includes(w)) : at.some((t) => t.startsWith(w)));
      if (!words.every(hit)) return -1;
      let sc = nt[0] && nt[0].startsWith(words[0]) ? 3 : nt.some((t) => t.startsWith(words[0])) ? 2 : 1;
      return sc + (f.custom ? 0.5 : 0);
    };
    // Début de mot d'abord (« oeuf » ≠ « bœuf ») ; à défaut, n'importe où dans le mot
    let out = [];
    for (const loose of [false, true]) {
      out = allFoods(state).map((f) => ({ f, sc: score(f, loose) })).filter((x) => x.sc >= 0);
      if (out.length) break;
    }
    out.sort((a, b) => b.sc - a.sc || a.f.n.length - b.f.n.length);
    return out.slice(0, limit || 8).map((x) => x.f);
  }

  // Un élément de repas garde une copie des valeurs pour 100 g : l'historique ne change pas si la base évolue
  function makeItem(food, qty, unit) {
    const u = food.u && food.u[1] > 0 ? food.u : null;
    // Unité comptée (œuf, pot, tranche…) par défaut ; une « portion » générique se saisit en grammes
    const counted = !!u && !/^portion$/i.test(u[0]);
    const useUnit = unit ? unit !== 'g' && !!u : counted;
    return {
      id: food.id, n: food.n,
      per: { k: food.k, p: food.p, g: food.g, l: food.l, f: food.f || 0 },
      u: u, t: food.t || null,
      qty: isNum(qty) ? qty : useUnit ? 1 : u ? u[1] : 100,
      unit: useUnit ? 'u' : 'g',
    };
  }

  function itemGrams(it) {
    const q = isNum(it.qty) && it.qty > 0 ? it.qty : 0;
    return it.unit === 'u' && it.u ? q * it.u[1] : q;
  }

  function itemNutrients(it) {
    const r = itemGrams(it) / 100, p = it.per || {};
    const v = (x) => Math.round((isNum(x) ? x : 0) * r * 10) / 10;
    return { grams: Math.round(itemGrams(it)), k: Math.round((p.k || 0) * r), p: v(p.p), g: v(p.g), l: v(p.l), f: v(p.f) };
  }

  // Apports d'un repas : calculés depuis les aliments s'il y en a, sinon saisis à la main
  function mealNutrients(m) {
    const items = (m && m.items) || [];
    if (items.length) {
      const t = { k: 0, p: 0, g: 0, l: 0, f: 0, detailed: true };
      items.forEach((it) => { const n = itemNutrients(it); ['k', 'p', 'g', 'l', 'f'].forEach((x) => { t[x] += n[x]; }); });
      ['p', 'g', 'l', 'f'].forEach((x) => { t[x] = Math.round(t[x] * 10) / 10; });
      t.k = Math.round(t.k);
      return t;
    }
    return { k: isNum(m && m.kcal) ? m.kcal : 0, p: isNum(m && m.protein) ? m.protein : 0, g: 0, l: 0, f: 0, detailed: false };
  }

  // Étiquettes déduites des aliments (protéines si ≥ 20 g dans le repas)
  function itemTags(items) {
    const tags = new Set();
    (items || []).forEach((it) => { if (it.t) tags.add(it.t); });
    const n = mealNutrients({ items });
    if (n.p >= 20) tags.add('proteines');
    return [...tags];
  }

  function itemsLabel(items) {
    return (items || []).map((it) => {
      const n = it.n.replace(/\s*\(.*\)$/, '');
      return it.unit === 'u' && it.u ? (it.qty === 1 ? '' : fmtQty(it.qty) + ' × ') + n : n + ' ' + Math.round(itemGrams(it)) + ' g';
    }).join(', ');
  }
  function fmtQty(q) { return String(Math.round(q * 100) / 100).replace('.', ','); }

  // Aliments et repas récents (pour les ajouter en un geste)
  function recentFoods(state, limit) {
    const seen = new Map();
    Object.keys(state.days).sort().reverse().some((k) => {
      (state.days[k].meals || []).slice().reverse().forEach((m) => (m.items || []).forEach((it) => { if (!seen.has(it.id + '|' + it.n)) seen.set(it.id + '|' + it.n, it); }));
      return seen.size >= (limit || 12);
    });
    return [...seen.values()].slice(0, limit || 12);
  }
  function recentMeals(state, limit) {
    const out = [], seen = new Set();
    Object.keys(state.days).sort().reverse().some((k) => {
      (state.days[k].meals || []).slice().reverse().forEach((m) => {
        if (!(m.items || []).length) return;
        const sig = m.items.map((i) => i.id + ':' + i.qty + i.unit).sort().join('|');
        if (seen.has(sig)) return;
        seen.add(sig);
        out.push({ key: k, meal: m });
      });
      return out.length >= (limit || 8);
    });
    return out.slice(0, limit || 8);
  }

  // Produit Open Food Facts → aliment (valeurs pour 100 g). null si incomplet.
  function foodFromOFF(p) {
    if (!p) return null;
    const n = p.nutriments || {};
    const num = (v) => (v === '' || v === null || v === undefined ? NaN : Number(v));
    let k = num(n['energy-kcal_100g']);
    if (!isFinite(k) && isFinite(num(n['energy_100g']))) k = num(n['energy_100g']) / 4.184;
    const pr = num(n.proteins_100g), g = num(n.carbohydrates_100g), l = num(n.fat_100g);
    const name = String(p.product_name_fr || p.product_name || '').trim();
    if (!name || !isFinite(k) || !isFinite(pr)) return null;
    const brand = String(p.brands || '').split(',')[0].trim();
    const serving = num(p.serving_quantity);
    return {
      id: 'off-' + (p.code || fold(name).replace(/\W+/g, '-')),
      n: name + (brand ? ' (' + brand + ')' : ''),
      k: Math.round(k), p: Math.round(pr * 10) / 10,
      g: isFinite(g) ? Math.round(g * 10) / 10 : 0, l: isFinite(l) ? Math.round(l * 10) / 10 : 0,
      f: isFinite(num(n.fiber_100g)) ? Math.round(num(n.fiber_100g) * 10) / 10 : 0,
      u: isFinite(serving) && serving > 0 ? ['portion', Math.round(serving)] : null,
      t: pr >= 10 ? 'proteines' : null, a: '', off: true,
    };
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

  function _latestWeight(state, uptoKey) {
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

  function _dayTotals(state, key, dayArg) {
    const day = dayArg || state.days[key] || emptyDay();
    const meals = day.meals || [];
    const mealsN = meals.map(mealNutrients);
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
      protein: Math.round(sum(mealsN.map((x) => x.p))),
      kcal: Math.round(sum(mealsN.map((x) => x.k))),
      carbs: mealsN.some((x) => x.detailed) ? Math.round(sum(mealsN.map((x) => x.g))) : null,
      fat: mealsN.some((x) => x.detailed) ? Math.round(sum(mealsN.map((x) => x.l))) : null,
      fiber: mealsN.some((x) => x.detailed) ? Math.round(sum(mealsN.map((x) => x.f))) : null,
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

  function _dayScore(state, key, dayArg) {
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
  function _exerciseHistory(state, name) {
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

  function _trainedExercises(state) {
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

  /* ---------- Analyses : ce qui marche pour toi ---------- */
  const WEEKDAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

  // Compare une mesure entre deux groupes de jours. Retourne null si pas assez de données.
  function compareGroups(rows, inA, inB, metric, minN) {
    const A = [], B = [];
    rows.forEach((r) => {
      const m = metric(r);
      if (!isNum(m)) return;
      if (inA(r)) A.push(m); else if (inB(r)) B.push(m);
    });
    if (A.length < (minN || 4) || B.length < (minN || 4)) return null;
    return { a: avg(A), b: avg(B), nA: A.length, nB: B.length, diff: avg(A) - avg(B) };
  }

  function insights(state, endKey, days) {
    const t = state.targets;
    const keys = rangeKeys(endKey, days || 60).filter((k) => state.days[k] && !isDayEmpty(state.days[k]));
    if (keys.length < 10) return { ready: false, logged: keys.length, items: [] };
    const rows = keys.map((k) => {
      const d = state.days[k], prev = state.days[addDays(k, -1)];
      const tot = dayTotals(state, k, d);
      const bed = timeToMin(d.sleep.bed), tb = timeToMin(t.bedtime);
      return {
        key: k, d, tot, score: dayScore(state, k, d).total,
        sleepOk: tot.sleepH !== null && tot.sleepH >= t.sleepH - 0.25,
        sleepLow: tot.sleepH !== null && tot.sleepH < t.sleepH - 0.75,
        bedDev: bed !== null && tb !== null ? circDiff(bed, tb) : null,
        screensPrev: prev ? !!(prev.habits || {})['hb-ecrans'] : null,
        lightPrev: prev ? !!(prev.habits || {})['hb-lumiere'] : null,
        trained: tot.workouts > 0,
      };
    });
    const f1 = (v) => fmtNum(v, 1);
    const out = [];
    const push = (res, item) => { if (res && Math.abs(res.diff) >= item.min) out.push(Object.assign(item, { res, strength: Math.abs(res.diff) / item.scale })); };

    push(compareGroups(rows, (r) => r.sleepOk, (r) => r.sleepLow, (r) => r.tot.energy), {
      id: 'sleep-energy', icon: '😴', min: 0.3, scale: 4,
      text: (r) => 'Après une nuit de ' + fmtNum(t.sleepH, 1) + ' h ou plus, ton énergie est de ' + f1(r.a) + '/5, contre ' + f1(r.b) + '/5 après une nuit courte.',
    });
    push(compareGroups(rows, (r) => r.sleepOk, (r) => r.sleepLow, (r) => r.d.mind.deepWork), {
      id: 'sleep-focus', icon: '🧠', min: 10, scale: 90,
      text: (r) => 'Bien dormi, tu fais en moyenne ' + Math.round(r.a) + ' min de concentration, contre ' + Math.round(r.b) + ' min après une nuit courte.',
    });
    push(compareGroups(rows, (r) => r.screensPrev === true, (r) => r.screensPrev === false, (r) => r.tot.sleepQ), {
      id: 'screens-sleep', icon: '📵', min: 0.4, scale: 10,
      text: (r) => 'Les soirs où tu réduis les écrans, ta qualité de sommeil monte à ' + f1(r.a) + '/10, contre ' + f1(r.b) + '/10 les autres soirs.',
    });
    push(compareGroups(rows, (r) => r.bedDev !== null && r.bedDev <= 30, (r) => r.bedDev !== null && r.bedDev > 60, (r) => r.tot.sleepQ), {
      id: 'bedtime-sleep', icon: '⏰', min: 0.4, scale: 10,
      text: (r) => 'Couché à moins de 30 min de ton heure visée, tu notes ton sommeil ' + f1(r.a) + '/10, contre ' + f1(r.b) + '/10 quand tu décales de plus d’une heure.',
    });
    push(compareGroups(rows, (r) => r.trained, (r) => !r.trained, (r) => r.tot.mood), {
      id: 'train-mood', icon: '🏋️', min: 0.25, scale: 4,
      text: (r) => 'Les jours d’entraînement, ton humeur est de ' + f1(r.a) + '/5, contre ' + f1(r.b) + '/5 les autres jours.',
    });
    push(compareGroups(rows, (r) => t.waterL > 0 && r.tot.waterL >= t.waterL * 0.9, (r) => t.waterL > 0 && r.tot.waterL < t.waterL * 0.6, (r) => r.tot.energy), {
      id: 'water-energy', icon: '💧', min: 0.3, scale: 4,
      text: (r) => 'Bien hydraté, ton énergie est de ' + f1(r.a) + '/5, contre ' + f1(r.b) + '/5 quand tu bois peu.',
    });
    push(compareGroups(rows, (r) => r.tot.mealQuality !== null && r.tot.mealQuality >= 4, (r) => r.tot.mealQuality !== null && r.tot.mealQuality <= 3, (r) => r.tot.energy), {
      id: 'food-energy', icon: '🥗', min: 0.3, scale: 4,
      text: (r) => 'Les jours où tu manges bien (4/5 et plus), ton énergie est de ' + f1(r.a) + '/5, contre ' + f1(r.b) + '/5.',
    });
    push(compareGroups(rows, (r) => r.lightPrev === true, (r) => r.lightPrev === false, (r) => r.tot.sleepQ), {
      id: 'light-sleep', icon: '☀️', min: 0.4, scale: 10,
      text: (r) => 'Après une journée avec lumière naturelle le matin, ton sommeil est noté ' + f1(r.a) + '/10, contre ' + f1(r.b) + '/10.',
    });
    out.forEach((x) => { x.positive = x.res.diff > 0; x.text = x.text(x.res); });
    out.sort((a, b) => b.strength - a.strength);

    // Meilleur et pire jour de la semaine
    const byWd = [0, 1, 2, 3, 4, 5, 6].map((w) => rows.filter((r) => weekday(r.key) === w).map((r) => r.score));
    const wd = byWd.map((v, i) => ({ i, n: v.length, avg: avg(v) })).filter((x) => x.n >= 2);
    let weekdays = null;
    if (wd.length >= 5) {
      wd.sort((a, b) => b.avg - a.avg);
      const best = wd[0], worst = wd[wd.length - 1];
      if (best.avg - worst.avg >= 5) weekdays = { best: WEEKDAYS[best.i], bestAvg: Math.round(best.avg), worst: WEEKDAYS[worst.i], worstAvg: Math.round(worst.avg) };
    }
    // Pilier le plus faible
    const ps = periodStats(state, keys);
    const pil = D.pillars.filter((p) => isNum(ps.pillars[p.id])).map((p) => ({ id: p.id, label: p.label, icon: p.icon, v: ps.pillars[p.id], weight: p.weight }));
    // Le levier = le pilier où il y a le plus de points à gagner (manque × poids)
    pil.sort((a, b) => (1 - b.v) * b.weight - (1 - a.v) * a.weight);
    return { ready: true, logged: keys.length, items: out.slice(0, 4), weekdays, lever: pil[0] || null };
  }

  /* ---------- Bilan de la semaine ---------- */
  const FOCUS_TIPS = {
    sleep: 'Couche-toi et lève-toi à la même heure 7 jours sur 7, écrans rangés 30 min avant.',
    nutrition: 'Prépare tes repas à l’avance et mets une source de protéines dans chacun.',
    water: 'Garde une gourde de 1 L sous les yeux et remplis-la 2 à 3 fois par jour.',
    activity: 'Note tes séances dans ton agenda comme des rendez-vous et marche 10 min après les repas.',
    hygiene: 'Accroche ta routine à un geste existant : les soins juste après le brossage de dents.',
    mind: 'Bloque chaque matin un créneau de 60 à 90 min sans téléphone.',
    habits: 'Prends tes compléments au même moment chaque jour, par exemple au petit-déjeuner.',
  };

  function weekStart(key) { return addDays(key, -weekday(key)); }

  // `today` (optionnel) : la journée en cours et les jours futurs sont exclus du bilan
  function weekReview(state, ws, today) {
    const keys = rangeKeys(addDays(ws, 6), 7);
    const prevKeys = rangeKeys(addDays(ws, -1), 7);
    const counted = today ? keys.filter((k) => k < today) : keys;
    const cur = periodStats(state, counted), prev = periodStats(state, prevKeys);
    const partial = counted.length < 7;
    const scored = counted.filter((k) => state.days[k] && !isDayEmpty(state.days[k])).map((k) => ({ key: k, score: dayScore(state, k).total }));
    scored.sort((a, b) => b.score - a.score);
    const pil = D.pillars.filter((p) => isNum(cur.pillars[p.id])).map((p) => ({ id: p.id, label: p.label, icon: p.icon, v: cur.pillars[p.id], prev: prev.pillars[p.id], weight: p.weight }));
    const best = pil.slice().sort((a, b) => b.v - a.v)[0] || null;
    const weakest = pil.slice().sort((a, b) => (1 - b.v) * b.weight - (1 - a.v) * a.weight)[0] || null;
    const prs = [];
    trainedExercises(state).forEach((name) => {
      const h = exerciseHistory(state, name);
      const before = h.filter((x) => x.key < ws).reduce((m, x) => Math.max(m, x.e1rm || x.maxReps), 0);
      const inWeek = h.filter((x) => x.key >= ws && x.key <= keys[6]);
      const top = inWeek.reduce((m, x) => Math.max(m, x.e1rm || x.maxReps), 0);
      if (before > 0 && top > before) prs.push({ name, value: top, bodyweight: !inWeek.some((x) => x.e1rm) });
    });
    const wins = keys.map((k) => state.days[k] && state.days[k].win).filter((w) => w && w.trim());
    return {
      start: ws, end: keys[6], keys, cur, prev, partial, counted: counted.length,
      validated: scored.filter((s) => s.score >= VALID).length,
      bestDay: scored[0] || null, best, weakest,
      focus: weakest ? FOCUS_TIPS[weakest.id] : null,
      prs, wins,
      note: (state.reviews && state.reviews[ws]) || '',
    };
  }

  /* ---------- Succès ---------- */
  // Plus longue suite de jours consécutifs (jusqu'à aujourd'hui) qui vérifient pred
  function longestRun(state, today, pred) {
    const keys = Object.keys(state.days).sort();
    if (!keys.length) return 0;
    let run = 0, best = 0;
    for (let k = keys[0]; k <= today; k = addDays(k, 1)) {
      const d = state.days[k];
      run = d && !isDayEmpty(d) && pred(d, k) ? run + 1 : 0;
      if (run > best) best = run;
    }
    return best;
  }

  function badgeMetrics(state, today) {
    const t = state.targets;
    const keys = Object.keys(state.days).filter((k) => k <= today && !isDayEmpty(state.days[k])).sort();
    const scores = keys.map((k) => dayScore(state, k).total);
    let workouts = 0, cardio = 0, deep = 0, reading = 0;
    keys.forEach((k) => {
      const d = state.days[k];
      (d.workouts || []).forEach((w) => { workouts++; if (w.kind === 'cardio') cardio++; });
      deep += (d.mind && d.mind.deepWork) || 0;
      reading += (d.mind && d.mind.reading) || 0;
    });
    let prs = 0;
    trainedExercises(state).forEach((name) => {
      let best = 0;
      exerciseHistory(state, name).forEach((x, i) => {
        const v = x.e1rm || x.maxReps;
        if (i > 0 && v > best) prs++;
        best = Math.max(best, v);
      });
    });
    // Retour en force : jour validé précédé d'au moins 2 jours non validés, après un premier jour validé
    let comeback = 0, seenValid = false, gap = 0;
    if (keys.length) {
      for (let k = keys[0]; k <= today; k = addDays(k, 1)) {
        const ok = state.days[k] && dayScore(state, k).total >= VALID;
        if (ok) { if (seenValid && gap >= 2) comeback = 1; seenValid = true; gap = 0; } else gap++;
      }
    }
    const pi = programInfo(state, today);
    return {
      days: keys.length,
      streak: streaks(state, today).best,
      maxScore: scores.length ? Math.max(...scores) : 0,
      sleepRun: t.sleepH > 0 ? longestRun(state, today, (d) => (sleepHours(d.sleep) || 0) >= t.sleepH - 0.25) : 0,
      waterRun: t.waterL > 0 ? longestRun(state, today, (d) => (d.waterMl || 0) >= t.waterL * 1000) : 0,
      proteinRun: longestRun(state, today, (d, k) => { const pt = proteinTarget(state, k); return !!pt && dayTotals(state, k, d).protein >= pt; }),
      hygieneRun: state.hygiene.length ? longestRun(state, today, (d) => state.hygiene.every((h) => (d.hygiene || {})[h.id])) : 0,
      workouts, cardio, prs, deep, reading, comeback,
      programDay: pi && !pi.notStarted ? Math.min(pi.day, pi.length) : 0,
      notes: state.notes.length,
      reviews: Object.keys(state.reviews || {}).length,
    };
  }

  function badges(state, today) {
    const m = badgeMetrics(state, today);
    const earnedMeta = (state.meta && state.meta.badges) || {};
    return D.badges.map((b) => {
      const value = m[b.metric] || 0;
      return Object.assign({}, b, {
        value, earned: value >= b.goal || !!earnedMeta[b.id],
        progress: Math.min(1, value / b.goal), date: earnedMeta[b.id] || null,
      });
    });
  }

  /* ---------- Rappels : fichier calendrier iCalendar (.ics) ---------- */
  const ICS_DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

  function icsEscape(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }

  // Découpe une ligne en segments de 75 octets max (RFC 5545), sans couper un caractère UTF-8
  function icsFold(line) {
    const enc = new TextEncoder();
    if (enc.encode(line).length <= 75) return line;
    const parts = [];
    let cur = '', bytes = 0, limit = 75;
    for (const ch of line) {
      const b = enc.encode(ch).length;
      if (bytes + b > limit) { parts.push(cur); cur = ''; bytes = 0; limit = 74; }
      cur += ch; bytes += b;
    }
    parts.push(cur);
    return parts.join('\r\n ');
  }

  function reminderList(state, today) {
    const r = Object.assign({}, D.reminders, state.reminders);
    const t = state.targets;
    const list = [];
    const daily = (id, time, title, desc, dur) => { if (timeToMin(time) !== null) list.push({ id, time, title, desc, days: null, dur: dur || 10 }); };
    if (r.wake) daily('wake', t.wake || '07:30', '☀️ Lumière naturelle + grand verre d’eau', '15 à 30 min dehors après le réveil, puis 10 min de marche.');
    if (r.water) (r.waterTimes || []).forEach((tm, i) => daily('water-' + i, tm, '💧 Bois un grand verre d’eau', 'Objectif : ' + String(t.waterL).replace('.', ',') + ' L aujourd’hui.', 5));
    if (r.workout) {
      state.weekPlan.forEach((p, wd) => {
        if (!p || p.type === 'repos') return;
        list.push({ id: 'workout-' + ICS_DAYS[wd].toLowerCase(), time: r.workoutTime, title: (p.type === 'cardio' ? '🏃 ' : p.type === 'sport' ? '⚽ ' : '🏋️ ') + (p.label || 'Séance'), desc: 'Séance prévue dans ta semaine type. Note-la dans Look AI après.', days: [wd], dur: 60 });
      });
    }
    const bed = timeToMin(t.bedtime);
    if (r.screens && bed !== null) daily('screens', hm(bed - 30), '📵 Écrans rangés', 'Lecture, douche, préparation du lendemain. Coucher à ' + t.bedtime + '.', 30);
    if (r.log) daily('log', r.logTime, '📝 Note ta journée dans Look AI', 'Repas, eau, séance, soins, humeur : 2 minutes.', 5);
    if (r.review) list.push({ id: 'review', time: r.reviewTime, title: '📅 Bilan de la semaine', desc: 'Ouvre Progrès dans Look AI et écris ta réflexion.', days: [6], dur: 15 });
    list.sort((a, b) => timeToMin(a.time) - timeToMin(b.time));
    return list;
  }

  function buildICS(state, today) {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const dt = (key, time) => key.replace(/-/g, '') + 'T' + time.replace(':', '') + '00';
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Look AI//Rappels//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Look AI'];
    reminderList(state, today).forEach((ev) => {
      // Premier jour : demain (ou le prochain jour de la semaine voulu)
      let start = addDays(today, 1);
      if (ev.days) { while (!ev.days.includes(weekday(start))) start = addDays(start, 1); }
      lines.push(
        'BEGIN:VEVENT',
        'UID:lookai-' + ev.id + '@look-ai',
        'DTSTAMP:' + stamp,
        'DTSTART:' + dt(start, ev.time),
        'DURATION:PT' + ev.dur + 'M',
        'RRULE:FREQ=' + (ev.days ? 'WEEKLY;BYDAY=' + ev.days.map((d) => ICS_DAYS[d]).join(',') : 'DAILY'),
        'SUMMARY:' + icsEscape(ev.title),
        'DESCRIPTION:' + icsEscape(ev.desc),
        'TRANSP:TRANSPARENT',
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEscape(ev.title), 'TRIGGER:PT0M', 'END:VALARM',
        'END:VEVENT'
      );
    });
    lines.push('END:VCALENDAR');
    return lines.map(icsFold).join('\r\n') + '\r\n';
  }

  /* ---------- Dette de sommeil ---------- */
  function sleepDebt(state, key, days) {
    const t = state.targets.sleepH;
    if (!(t > 0)) return null;
    let debt = 0, nights = 0;
    rangeKeys(key, days || 7).forEach((k) => {
      const h = state.days[k] ? sleepHours(state.days[k].sleep) : null;
      if (h === null) return;
      nights++;
      debt += Math.max(0, t - h);
    });
    return nights ? { hours: Math.round(debt * 100) / 100, nights } : null;
  }

  /* ---------- Export CSV (séparateur « ; » et virgule décimale, pour Excel / Sheets en français) ---------- */
  function buildCSV(state) {
    const cols = [
      ['date', (k) => k], ['score', (k, t, s) => s.total],
      ['sommeil_h', (k, t) => t.sleepH], ['qualite_sommeil', (k, t) => t.sleepQ],
      ['eau_l', (k, t) => t.waterL], ['repas', (k, t) => t.meals], ['proteines_g', (k, t) => t.protein], ['kcal', (k, t) => t.kcal || null], ['glucides_g', (k, t) => t.carbs], ['lipides_g', (k, t) => t.fat], ['fibres_g', (k, t) => t.fiber],
      ['qualite_repas', (k, t) => t.mealQuality], ['seances', (k, t) => t.workouts], ['muscu', (k, t) => t.muscu], ['cardio', (k, t) => t.cardio],
      ['cardio_min', (k, t) => t.cardioMin], ['volume_kg', (k, t) => t.tonnage], ['pas', (k, t) => t.steps], ['hygiene_pct', (k, t) => t.hygienePct],
      ['deep_work_min', (k, t, s, d) => d.mind.deepWork], ['apprentissage_min', (k, t, s, d) => d.mind.learning],
      ['lecture_min', (k, t, s, d) => d.mind.reading], ['meditation_min', (k, t, s, d) => d.mind.meditation],
      ['humeur', (k, t) => t.mood], ['energie', (k, t) => t.energy], ['stress', (k, t) => t.stress],
      ['poids_kg', (k, t) => t.weight], ['tour_taille_cm', (k, t) => t.waist],
      ['victoire', (k, t, s, d) => d.win], ['journal', (k, t, s, d) => d.journal],
    ];
    const cell = (v) => {
      if (v === null || v === undefined || v === '') return '';
      if (typeof v === 'number') return String(v).replace('.', ',');
      const s = String(v);
      return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const rows = [cols.map((c) => c[0]).join(';')];
    Object.keys(state.days).sort().forEach((k) => {
      const d = state.days[k];
      if (isDayEmpty(d)) return;
      const t = dayTotals(state, k), s = dayScore(state, k);
      rows.push(cols.map((c) => cell(c[1](k, t, s, d))).join(';'));
    });
    return '﻿' + rows.join('\r\n') + '\r\n';
  }

  return {
    FOODS, fold, allFoods, findFood, searchFoods, makeItem, itemGrams, itemNutrients, mealNutrients, itemTags, itemsLabel,
    recentFoods, recentMeals, foodFromOFF,
    sleepDebt, buildCSV,
    enableCache, invalidate,
    reminderList, buildICS, icsFold,
    badges, badgeMetrics, longestRun,
    insights, weekStart, weekReview, FOCUS_TIPS,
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
