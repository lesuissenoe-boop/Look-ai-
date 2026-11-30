/* Look AI — génère ~10 semaines de données fictives réalistes, pour découvrir les courbes. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./logic.js'), require('./defaults.js'));
  else { root.LA = root.LA || {}; root.LA.demo = factory(root.LA.logic, root.LA.defaults); }
})(typeof self !== 'undefined' ? self : this, function (L, D) {
  'use strict';

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const BASE = {
    'Développé couché': [60, 8], 'Développé militaire': [37.5, 8], 'Développé incliné haltères': [22, 10],
    'Élévations latérales': [8, 12], 'Extension triceps': [20, 12], 'Soulevé de terre': [90, 5],
    'Tractions': [0, 6], 'Rowing barre': [50, 8], 'Face pull': [15, 12], 'Curl biceps': [12, 10],
    'Squat': [75, 6], 'Fentes': [16, 10], 'Presse à cuisses': [120, 10], 'Leg curl': [35, 10],
    'Mollets': [60, 12], 'Rowing haltère': [26, 10], 'Dips': [0, 8],
  };

  const round = (x, step) => Math.round(x / step) * step;
  const hm = (min) => { min = ((Math.round(min) % 1440) + 1440) % 1440; return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0'); };

  const it = (id, qty, unit) => L.makeItem(L.findFood(null, id), qty, unit);
  // Repas types : équilibrés (qualité 4–5), simples (3), fast-food (1–2) ; portions croissantes avec la progression
  function mealItems(type, q, p, r) {
    const s = (g) => Math.round((g * (0.85 + p * 0.3)) / 5) * 5;
    if (q <= 2) return r() < 0.5 ? [it('burger', 1), it('frites', 1), it('soda', 1)] : [it('pizza', 2), it('soda', 1)];
    if (type === 'Petit-déjeuner') return q >= 4 ? [it('oeuf', 3), it('flocons-avoine', s(60), 'g'), it('banane', 1)] : [it('pain-complet', 2), it('confiture', 1), it('lait-demi', 1)];
    if (type === 'Collation') return q >= 4 ? [it('skyr', 1), it('fruits-rouges', 1), it('amandes', 1)] : [it('yaourt-nature', 1), it('pomme', 1)];
    if (type === 'Déjeuner') return q >= 4 ? [it('poulet-cuit', s(150), 'g'), it('riz-blanc', s(220), 'g'), it('brocoli', 150, 'g'), it('huile-olive', 1)] : [it('sandwich-jambon', 1), it('pomme', 1)];
    return q >= 4 ? [it('steak-5', 1), it('pates', s(250), 'g'), it('haricots-verts', 150, 'g'), it('emmental', 1)] : [it('pates', 250, 'g'), it('sauce-tomate', 1), it('emmental', 1)];
  }

  function generate(today, nDays) {
    nDays = nDays || 70;
    const r = rng(42);
    const st = L.normalizeState(null);
    st.profile.name = 'Démo';
    st.profile.weightKg = 72;
    st.profile.heightCm = 180;
    st.profile.why = 'Être fier de moi dans 90 jours : plus fort, plus concentré, plus discipliné.';
    st.program.start = L.addDays(today, -(nDays - 18));
    st.notes = [
      { id: 'demo-n1', text: 'Rappelle-toi pourquoi tu as commencé. Le toi de dans 3 mois te remerciera.', created: Date.now(), pinned: true },
      { id: 'demo-n2', text: 'Pas d’excuse ce soir : au lit à 23 h.', created: Date.now(), pinned: false },
    ];
    const start = L.addDays(today, -nDays);
    for (let i = 0; i <= nDays; i++) {
      const key = L.addDays(start, i);
      const p = i / nDays; // progression 0 → 1
      const slump = i >= nDays - 3 && i < nDays; // petit relâchement juste avant aujourd'hui
      const isToday = i === nDays;
      if (!isToday && !slump && r() < 0.06 * (1 - p)) continue; // quelques jours oubliés au début
      const d = L.emptyDay();
      const wd = L.weekday(key);
      const plan = st.weekPlan[wd];

      // Sommeil
      const bed = 23 * 60 + 50 - p * 45 + (r() - 0.5) * 70 + (slump ? 75 : 0);
      const dur = (6.7 + p * 1.5 + (r() - 0.5) * 0.9 - (slump ? 1.6 : 0)) * 60;
      d.sleep = { bed: hm(bed), wake: hm(bed + dur), quality: Math.max(3, Math.min(10, Math.round(5 + p * 3 + (r() - 0.5) * 2.5 - (slump ? 2 : 0)))) };

      if (isToday) {
        d.waterMl = 750;
        const items = [it('oeuf', 3), it('flocons-avoine', 60, 'g'), it('banane', 1)];
        const n = L.mealNutrients({ items });
        d.meals.push({ id: 'm' + i + 'a', type: 'Petit-déjeuner', time: '08:00', desc: '', quality: 4, items, protein: Math.round(n.p), kcal: n.k, tags: L.itemTags(items).concat(['maison']) });
        d.habits = { 'hb-lumiere': true, 'hb-eau-reveil': true };
        d.hygiene = { 'h-dents-m': true, 'h-visage-m': true, 'h-deo': true };
        d.supplements = { 'sp-creatine': true };
        st.days[key] = d;
        continue;
      }

      d.waterMl = round((1.5 + p * 1.2 + (r() - 0.5) * 0.6 - (slump ? 0.9 : 0)) * 1000, 250);

      // Repas
      const nMeals = Math.max(2, Math.min(5, Math.round(3 + p * 1 + (r() - 0.5) * 1.4)));
      const types = ['Petit-déjeuner', 'Déjeuner', 'Collation', 'Dîner', 'Collation'];
      const order = nMeals >= 4 ? [0, 1, 2, 3, 4] : [0, 1, 3];
      for (let m = 0; m < nMeals; m++) {
        const q = Math.max(1, Math.min(5, Math.round(2.7 + p * 1.6 + (r() - 0.5) * 1.8 - (slump ? 1.5 : 0))));
        const type = types[order[m]] || 'Collation';
        const items = mealItems(type, q, p, r);
        const n = L.mealNutrients({ items });
        d.meals.push({
          id: 'm' + i + '-' + m, type, time: ['08:00', '12:30', '16:30', '19:30', '21:30'][order[m]] || '16:30',
          desc: '', quality: q, items, protein: Math.round(n.p), kcal: n.k,
          tags: q >= 4 ? L.itemTags(items).concat(['maison']) : q <= 2 ? ['ultra', 'fastfood'] : L.itemTags(items),
        });
      }

      d.steps = Math.round(6000 + p * 4500 + (r() - 0.5) * 3500 - (slump ? 3000 : 0));

      // Entraînement
      const skip = r() < 0.18 * (1 - p) || slump;
      if (!skip && plan.type === 'muscu') {
        const tpl = L.findTemplate(st, plan.label);
        const exercises = (tpl ? tpl.exercises : []).map((name) => {
          const b = BASE[name] || [20, 10];
          const kg = b[0] ? round(b[0] * (1 + 0.16 * p), 2.5) : 0;
          const reps = b[0] ? b[1] : Math.round(b[1] + p * 4);
          const n = 3 + (r() < 0.4 ? 1 : 0);
          return { name, sets: Array.from({ length: n }, (_, s) => ({ reps: Math.max(1, reps - (s === n - 1 && r() < 0.5 ? 1 : 0)), kg })) };
        });
        d.workouts.push({ id: 'w' + i, kind: 'muscu', name: plan.label, time: '17:30', duration: 60 + Math.round(r() * 25), rpe: 7 + Math.round(r() * 2), exercises });
      } else if (!skip && plan.type === 'cardio') {
        const hiit = /fraction/i.test(plan.label);
        const duration = hiit ? 20 + Math.round(r() * 8) : 32 + Math.round(r() * 10);
        d.workouts.push({ id: 'w' + i, kind: 'cardio', name: hiit ? 'Fractionné' : 'Course zone 2', cardioType: 'Course', time: '18:00', duration, distanceKm: Math.round(duration / (hiit ? 5 : 6.2) * 10) / 10, intensity: hiit ? 'hiit' : 'z2', rpe: hiit ? 8 : 5 });
      }

      // Hygiène, habitudes, compléments
      st.hygiene.forEach((h) => { if (r() < 0.5 + p * 0.45 - (slump ? 0.35 : 0)) d.hygiene[h.id] = true; });
      st.habits.forEach((h) => { if (r() < 0.4 + p * 0.5 - (slump ? 0.3 : 0)) d.habits[h.id] = true; });
      st.supplements.forEach((s) => { if (r() < 0.55 + p * 0.4) d.supplements[s.id] = true; });

      // Mental
      d.mind = {
        deepWork: round(Math.max(0, 40 + p * 55 + (r() - 0.5) * 40 - (slump ? 40 : 0)), 15),
        reading: round(Math.max(0, 8 + p * 18 + (r() - 0.5) * 14), 5),
        learning: round(Math.max(0, 10 + p * 25 + (r() - 0.5) * 20), 5),
        meditation: r() < 0.3 + p * 0.5 ? 10 : 0,
        mood: Math.max(1, Math.min(5, Math.round(3 + p * 1.2 + (r() - 0.5) * 1.5 - (slump ? 1 : 0)))),
        energy: Math.max(1, Math.min(5, Math.round(2.8 + p * 1.5 + (r() - 0.5) * 1.5 - (slump ? 1.2 : 0)))),
        stress: Math.max(1, Math.min(5, Math.round(3.2 - p * 1.2 + (r() - 0.5) * 1.5 + (slump ? 1 : 0)))),
      };

      if (wd === 0 || wd === 3 || r() < 0.15) d.body.weight = Math.round((72 + p * 2.4 + (r() - 0.5) * 0.6) * 10) / 10;
      if (wd === 0) d.body.waist = Math.round((81 - p * 1.2 + (r() - 0.5) * 0.6) * 10) / 10;
      if (r() < 0.3) d.win = ['Séance complète', 'Couché à l’heure', '2 h de concentration', 'Zéro fast-food'][Math.floor(r() * 4)];
      st.days[key] = d;
    }
    return st;
  }

  return { generate };
});
