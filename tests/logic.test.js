const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/logic.js');
const Demo = require('../js/demo.js');

const MONDAY = '2026-11-23'; // lundi (Push dans la semaine type par défaut)
const SUNDAY = '2026-11-29'; // dimanche (repos)

function perfectDay(st) {
  const d = L.emptyDay();
  d.sleep = { bed: '23:00', wake: '07:30', quality: 10 };
  d.waterMl = 3000;
  d.meals = [1, 2, 3, 4].map((i) => ({ id: 'm' + i, type: 'Repas', time: '1' + i + ':00', quality: 5, protein: 40, tags: [] }));
  d.workouts = [{ id: 'w1', kind: 'muscu', name: 'Push', duration: 60, exercises: [{ name: 'Développé couché', sets: [{ reps: 8, kg: 80 }] }] }];
  d.steps = 12000;
  st.hygiene.forEach((h) => { d.hygiene[h.id] = true; });
  st.habits.forEach((h) => { d.habits[h.id] = true; });
  st.supplements.forEach((s) => { d.supplements[s.id] = true; });
  d.mind = { deepWork: 120, reading: 30, learning: 60, meditation: 15, mood: 5, energy: 5, stress: 1 };
  return d;
}

function freshState() {
  const st = L.normalizeState(null);
  st.profile.weightKg = 75;
  return st;
}

test('dates : clés locales, décalages et jour de semaine', () => {
  assert.equal(L.addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(L.addDays('2026-01-01', -1), '2025-12-31');
  assert.equal(L.diffDays('2026-11-01', '2026-11-29'), 28);
  assert.equal(L.weekday(MONDAY), 0);
  assert.equal(L.weekday(SUNDAY), 6);
  assert.deepEqual(L.rangeKeys('2026-11-29', 3), ['2026-11-27', '2026-11-28', '2026-11-29']);
});

test('sommeil : durée à cheval sur minuit', () => {
  assert.equal(L.sleepHours({ bed: '23:30', wake: '07:15' }), 7.75);
  assert.equal(L.sleepHours({ bed: '01:00', wake: '09:00' }), 8);
  assert.equal(L.sleepHours({ bed: '', wake: '07:00' }), null);
  assert.equal(L.circDiff(L.timeToMin('23:00'), L.timeToMin('00:30')), 90);
});

test('score : journée vide = 0, journée parfaite = 100', () => {
  const st = freshState();
  assert.deepEqual(L.dayScore(st, MONDAY).total, 0);
  assert.equal(L.dayScore(st, MONDAY).logged, false);
  st.days[MONDAY] = perfectDay(st);
  const s = L.dayScore(st, MONDAY);
  assert.equal(s.total, 100);
  for (const v of Object.values(s.pillars)) assert.ok(v <= 1 && v >= 0);
});

test('score : dépasser les objectifs ne dépasse pas 100, et un manque fait baisser', () => {
  const st = freshState();
  const d = perfectDay(st);
  d.waterMl = 9000; d.steps = 40000;
  st.days[MONDAY] = d;
  assert.equal(L.dayScore(st, MONDAY).total, 100);
  d.waterMl = 1250; // moitié de l'objectif 2,5 L
  const s = L.dayScore(st, MONDAY);
  assert.equal(Math.round(s.pillars.water * 100), 50);
  assert.equal(s.total, 95);
});

test('score : le repos programmé compte comme séance faite', () => {
  const st = freshState();
  const d = perfectDay(st);
  d.workouts = [];
  st.days[SUNDAY] = d;
  st.days[MONDAY] = L.clone(d);
  assert.equal(L.pillarScores(st, SUNDAY).activity, 1);
  assert.ok(L.pillarScores(st, MONDAY).activity < 0.5);
});

test('score : un objectif à 0 désactive le critère', () => {
  const st = freshState();
  const d = perfectDay(st);
  d.steps = null;
  st.days[MONDAY] = d;
  assert.ok(L.pillarScores(st, MONDAY).activity < 1);
  st.targets.steps = 0;
  assert.equal(L.pillarScores(st, MONDAY).activity, 1);
});

test('protéines : objectif = dernier poids × g/kg', () => {
  const st = freshState();
  assert.equal(L.proteinTarget(st, MONDAY), 135); // 75 × 1,8
  st.days['2026-11-20'] = Object.assign(L.emptyDay(), { body: { weight: 80, waist: null } });
  assert.equal(L.proteinTarget(st, MONDAY), 144);
  assert.equal(L.proteinTarget(st, '2026-11-19'), 135); // le poids futur n'est pas utilisé
});

test('séries : jours validés consécutifs', () => {
  const st = freshState();
  ['2026-11-26', '2026-11-27', '2026-11-28'].forEach((k) => { st.days[k] = perfectDay(st); });
  st.days['2026-11-20'] = perfectDay(st);
  const s = L.streaks(st, SUNDAY);
  assert.equal(s.current, 3); // aujourd'hui pas encore validé : la série vient d'hier
  assert.equal(s.best, 3);
});

test('force : 1RM estimé, historique, dernière perf et records', () => {
  assert.equal(L.e1rm(100, 1), 100);
  assert.equal(L.e1rm(80, 8), 101.3);
  assert.equal(L.e1rm(0, 10), 0);
  const st = freshState();
  const mk = (kg) => ({ id: 'w' + kg, kind: 'muscu', name: 'Push', duration: 60, exercises: [{ name: 'Développé couché', sets: [{ reps: 8, kg }, { reps: 6, kg }] }] });
  st.days['2026-11-02'] = Object.assign(L.emptyDay(), { workouts: [mk(70)] });
  st.days['2026-11-09'] = Object.assign(L.emptyDay(), { workouts: [mk(75)] });
  const h = L.exerciseHistory(st, 'développé couché');
  assert.equal(h.length, 2);
  assert.equal(h[1].best.kg, 75);
  assert.equal(h[1].best.reps, 8);
  assert.equal(L.lastPerformance(st, 'Développé couché', '2026-11-05').key, '2026-11-02');
  const pr = L.personalRecords(st)[0];
  assert.equal(pr.name, 'Développé couché');
  assert.equal(pr.best.key, '2026-11-09');
  assert.equal(L.lastWorkoutByName(st, 'push', '2026-11-30').key, '2026-11-09');
  assert.equal(L.findTemplate(st, 'Push').name, 'Push');
  assert.equal(L.findTemplate(st, 'Jambes lourdes').name, 'Jambes');
});

test('relâchement : rien pour un nouvel utilisateur', () => {
  assert.deepEqual(L.detectSlack(freshState(), SUNDAY, 10), []);
});

test('relâchement : jours sans suivi, nuits courtes, pas de séance', () => {
  const st = freshState();
  st.days['2026-11-20'] = perfectDay(st);
  let ids = L.detectSlack(st, SUNDAY, 10).map((s) => s.id);
  assert.ok(ids.includes('nolog'));
  assert.ok(ids.includes('training'));

  const st2 = freshState();
  ['2026-11-27', '2026-11-28', SUNDAY].forEach((k) => {
    const d = perfectDay(st2);
    d.sleep = { bed: '01:30', wake: '07:00', quality: 4 };
    st2.days[k] = d;
  });
  ids = L.detectSlack(st2, SUNDAY, 10).map((s) => s.id);
  assert.ok(ids.includes('sleep'));
  assert.ok(!ids.includes('nolog'));
});

test('relâchement : eau basse et repas de mauvaise qualité', () => {
  const st = freshState();
  ['2026-11-26', '2026-11-27', '2026-11-28'].forEach((k) => {
    const d = perfectDay(st);
    d.waterMl = 500;
    d.meals[0].quality = 1;
    st.days[k] = d;
  });
  const ids = L.detectSlack(st, SUNDAY, 10).map((s) => s.id);
  assert.ok(ids.includes('water'));
  assert.ok(ids.includes('junk'));
});

test('notes : choix déterministe, notes perso prioritaires', () => {
  const st = freshState();
  const a = L.pickNote(st, SUNDAY, 'sommeil', 0);
  const b = L.pickNote(st, SUNDAY, 'sommeil', 0);
  assert.deepEqual(a, b);
  assert.equal(a.mine, false);
  st.notes = [{ id: 'n1', text: 'Ma note', pinned: true }];
  const picks = Array.from({ length: 40 }, (_, i) => L.pickNote(st, SUNDAY, 'sommeil', i));
  const mine = picks.filter((p) => p.mine).length;
  assert.ok(mine > 10 && mine < 40, 'mélange notes perso et notes de l’app (' + mine + ')');
});

test('agrégation hebdomadaire (semaines commençant le lundi)', () => {
  const keys = L.rangeKeys('2026-11-29', 14); // lun 16 → dim 29
  const vals = keys.map((_, i) => (i < 7 ? 2 : 4));
  const w = L.weeklyBuckets(keys, vals);
  assert.deepEqual(w.labels, ['2026-11-16', '2026-11-23']);
  assert.deepEqual(w.values, [2, 4]);
});

test('normalisation : données corrompues ou partielles', () => {
  const st = L.normalizeState({ days: { 'pas-une-date': {}, '2026-11-29': { waterMl: 'x', meals: 'non' } }, targets: { waterL: 3 } });
  assert.deepEqual(Object.keys(st.days), ['2026-11-29']);
  assert.equal(st.days['2026-11-29'].waterMl, 0);
  assert.deepEqual(st.days['2026-11-29'].meals, []);
  assert.equal(st.targets.waterL, 3);
  assert.equal(st.targets.sleepH, 8);
  assert.equal(st.weekPlan.length, 7);
  assert.ok(L.isDayEmpty(st.days['2026-11-29']));
});

test('démo : la progression est visible et le relâchement final est détecté', () => {
  const st = Demo.generate(SUNDAY, 70);
  const keys = Object.keys(st.days).sort();
  assert.ok(keys.length > 55);
  const avgScore = (ks) => L.avg(ks.map((k) => L.dayScore(st, k).total));
  const first = avgScore(L.rangeKeys(L.addDays(SUNDAY, -56), 14).filter((k) => st.days[k]));
  const last = avgScore(L.rangeKeys(L.addDays(SUNDAY, -4), 14).filter((k) => st.days[k]));
  assert.ok(last > first + 10, 'score début ' + first + ' → fin ' + last);
  assert.ok(L.detectSlack(st, SUNDAY, 10).length > 0);
  assert.ok(L.personalRecords(st).length >= 5);
});

test('calories : Mifflin-St Jeor, objectif et macros', () => {
  const st = freshState();
  st.profile.heightCm = 180;
  st.profile.age = 19;
  st.profile.activity = 'actif';
  st.profile.goal = 'recompo';
  const en = L.energyNeeds(st, SUNDAY);
  // 10×75 + 6,25×180 − 5×19 + 5 = 1785 ; × 1,55 = 2766,75
  assert.equal(en.bmr, 1785);
  assert.equal(en.tdee, 2767);
  assert.equal(en.kcal, 2770);
  assert.equal(en.protein, 135);
  assert.equal(en.fat, Math.round((2770 * 0.3) / 9));
  assert.equal(en.carbs, Math.round((2770 - en.fat * 9 - 135 * 4) / 4));
  st.profile.goal = 'muscle';
  assert.equal(L.energyNeeds(st, SUNDAY).kcal, 3040);
  st.targets.kcal = 2500;
  assert.equal(L.energyNeeds(st, SUNDAY).kcal, 2500);
  assert.equal(L.energyNeeds(st, SUNDAY).manual, true);
  st.profile.heightCm = null; st.targets.kcal = 0;
  assert.deepEqual(L.energyNeeds(st, SUNDAY).missing, ['taille']);
  assert.equal(L.energyNeeds(st, SUNDAY).kcal, null);
});

test('poids : tendance hebdomadaire et conseil calorique', () => {
  const st = freshState();
  assert.equal(L.weightTrend(st, SUNDAY), null);
  assert.equal(L.nutritionAdvice(st, SUNDAY).level, 'info');
  // +0,05 kg/jour = +0,35 kg/semaine
  for (let i = 0; i < 28; i += 3) {
    const k = L.addDays(SUNDAY, -27 + i);
    st.days[k] = Object.assign(L.emptyDay(), { body: { weight: 70 + i * 0.05, waist: null } });
  }
  const tr = L.weightTrend(st, SUNDAY);
  assert.equal(tr.perWeek, 0.35);
  st.profile.goal = 'muscle';
  assert.equal(L.nutritionAdvice(st, SUNDAY).level, 'ok');
  st.profile.goal = 'recompo';
  assert.equal(L.nutritionAdvice(st, SUNDAY).level, 'down');
  st.profile.goal = 'seche';
  assert.equal(L.nutritionAdvice(st, SUNDAY).level, 'down');
});

test('coach du jour : manques, faits et rappel du soir', () => {
  const st = freshState();
  let co = L.dailyCoach(st, MONDAY, 9);
  const ids = co.todo.map((x) => x.id);
  assert.ok(ids.includes('water') && ids.includes('protein') && ids.includes('workout') && ids.includes('hyg-matin'));
  assert.ok(!ids.includes('bed'));
  st.days[MONDAY] = perfectDay(st);
  co = L.dailyCoach(st, MONDAY, 21);
  assert.equal(co.todo[0].id, 'bed');
  assert.ok(co.done.length >= 8);
  assert.ok(!co.todo.some((x) => x.id === 'water' || x.id === 'protein'));
  assert.ok(L.dailyCoach(st, SUNDAY, 10).todo.every((x) => x.id !== 'workout')); // repos
  assert.equal(L.proteinIdeas(20), 'Thon (1 boîte)');
});

test('coach : rappel de sauvegarde après 7 jours de données', () => {
  const st = freshState();
  for (let i = 0; i < 8; i++) st.days[L.addDays(SUNDAY, -i)] = perfectDay(st);
  assert.ok(L.dailyCoach(st, SUNDAY, 10).todo.some((x) => x.id === 'backup'));
  st.meta.lastExport = L.addDays(SUNDAY, -3);
  assert.ok(!L.dailyCoach(st, SUNDAY, 10).todo.some((x) => x.id === 'backup'));
});

test('cardio : zones de fréquence cardiaque et allure', () => {
  const hz = L.hrZones(19);
  assert.equal(hz.max, 195); // 208 − 0,7 × 19
  assert.deepEqual([hz.zones[1].lo, hz.zones[1].hi], [117, 137]);
  assert.equal(L.zoneOf(125, 19), 2);
  assert.equal(L.zoneOf(170, 19), 4);
  assert.equal(L.zoneOf(90, 19), 0);
  assert.equal(L.hrZones(null), null);
  assert.equal(L.pace(30, 5), '6:00');
  assert.equal(L.pace(25.5, 5), '5:06');
  assert.equal(L.pace(30, 0), null);
});

test('analyses : tendances personnelles et levier principal', () => {
  const st = freshState();
  assert.equal(L.insights(st, SUNDAY).ready, false);
  // 30 jours : une nuit sur deux courte, avec une énergie plus basse ces jours-là
  for (let i = 0; i < 30; i++) {
    const k = L.addDays(SUNDAY, -i);
    const d = perfectDay(st);
    const short = i % 2 === 0;
    d.sleep = short ? { bed: '01:30', wake: '07:00', quality: 5 } : { bed: '23:00', wake: '07:30', quality: 8 };
    d.mind.energy = short ? 2 : 4;
    d.waterMl = 1000; // l'eau reste le point faible
    st.days[k] = d;
  }
  const ins = L.insights(st, SUNDAY, 60);
  assert.equal(ins.ready, true);
  const se = ins.items.find((x) => x.id === 'sleep-energy');
  assert.ok(se, 'la relation sommeil → énergie est détectée');
  assert.equal(se.res.a, 4);
  assert.equal(se.res.b, 2);
  assert.match(se.text, /4\/5.*2\/5/);
  assert.ok(['water', 'sleep'].includes(ins.lever.id));
});

test('bilan de la semaine : semaine lundi → dimanche, records et focus', () => {
  const st = freshState();
  const ws = L.weekStart(SUNDAY);
  assert.equal(ws, MONDAY);
  const mk = (kg) => ({ id: 'w' + kg, kind: 'muscu', name: 'Push', duration: 60, exercises: [{ name: 'Squat', sets: [{ reps: 5, kg }] }] });
  st.days['2026-11-16'] = Object.assign(perfectDay(st), { workouts: [mk(100)] });
  st.days['2026-11-25'] = Object.assign(perfectDay(st), { workouts: [mk(105)], win: 'Record au squat' });
  const d = perfectDay(st); d.waterMl = 0;
  st.days['2026-11-26'] = d;
  const r = L.weekReview(st, ws);
  assert.equal(r.end, SUNDAY);
  assert.equal(r.cur.logged, 2);
  assert.equal(r.validated, 2);
  assert.equal(r.prs.length, 1);
  assert.equal(r.prs[0].name, 'Squat');
  assert.deepEqual(r.wins, ['Record au squat']);
  assert.equal(r.weakest.id, 'water');
  assert.ok(r.focus.length > 10);
});

test('succès : métriques et déblocage', () => {
  const st = freshState();
  assert.ok(L.badges(st, SUNDAY).every((b) => !b.earned));
  ['2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28'].forEach((k) => { st.days[k] = perfectDay(st); });
  const m = L.badgeMetrics(st, SUNDAY);
  assert.equal(m.days, 4);
  assert.equal(m.streak, 4);
  assert.equal(m.maxScore, 100);
  assert.equal(m.workouts, 4);
  assert.equal(m.waterRun, 4);
  assert.equal(m.hygieneRun, 4);
  const earned = L.badges(st, SUNDAY).filter((b) => b.earned).map((b) => b.id);
  assert.ok(earned.includes('first') && earned.includes('streak-3') && earned.includes('score-100'));
  assert.ok(!earned.includes('streak-7'));
  // Retour en force : pause de 2 jours puis journée validée
  st.days['2026-11-21'] = perfectDay(st);
  assert.equal(L.badgeMetrics(st, SUNDAY).comeback, 1);
  // Un succès enregistré reste acquis
  st.meta.badges['streak-90'] = '2026-01-01';
  assert.ok(L.badges(st, SUNDAY).find((b) => b.id === 'streak-90').earned);
});

test('rappels : fichier calendrier valide', () => {
  const st = freshState();
  const ics = L.buildICS(st, SUNDAY);
  const lines = ics.split('\r\n');
  assert.equal(lines[0], 'BEGIN:VCALENDAR');
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  const events = (ics.match(/BEGIN:VEVENT/g) || []).length;
  // réveil + 3 eau + 6 séances (semaine type sans le dimanche) + écrans + journal + bilan
  assert.equal(events, 13);
  assert.equal((ics.match(/BEGIN:VALARM/g) || []).length, events);
  assert.ok(lines.every((l) => Buffer.byteLength(l, 'utf8') <= 75), 'lignes ≤ 75 octets');
  assert.ok(ics.includes('RRULE:FREQ=WEEKLY;BYDAY=MO'));
  assert.ok(ics.includes('DTSTART:20261130T173000')); // lundi 30/11, séance Push
  assert.ok(ics.includes('DTSTART:20261130T223000')); // écrans rangés = coucher 23:00 − 30 min
  assert.ok(ics.includes('Objectif : 2\\,5 L')); // virgule échappée
  st.reminders = { wake: false, water: false, workout: false, screens: false, log: false, review: true, reviewTime: '19:00' };
  assert.equal((L.buildICS(st, SUNDAY).match(/BEGIN:VEVENT/g) || []).length, 1);
  assert.ok(L.buildICS(st, SUNDAY).includes('DTSTART:20261206T190000')); // dimanche suivant
  // Repliage : une très longue ligne est découpée sans casser les caractères
  const folded = L.icsFold('DESCRIPTION:' + '😀'.repeat(40));
  assert.ok(folded.split('\r\n').every((l) => Buffer.byteLength(l, 'utf8') <= 75));
  assert.equal(folded.replace(/\r\n /g, ''), 'DESCRIPTION:' + '😀'.repeat(40));
});

test('cache : invalidation par jour et par réglage', () => {
  const st = freshState();
  L.enableCache(true);
  try {
    st.days[MONDAY] = perfectDay(st);
    assert.equal(L.dayScore(st, MONDAY).total, 100);
    st.days[MONDAY].waterMl = 1250;
    assert.equal(L.dayScore(st, MONDAY).total, 100, 'sans invalidation, la valeur en cache est servie');
    L.invalidate(MONDAY);
    assert.equal(L.dayScore(st, MONDAY).total, 95);
    // un poids noté avant invalide les jours suivants (objectif de protéines)
    assert.equal(L.proteinTarget(st, MONDAY), 135);
    st.days['2026-11-20'] = Object.assign(L.emptyDay(), { body: { weight: 80, waist: null } });
    L.invalidate('2026-11-20');
    assert.equal(L.proteinTarget(st, MONDAY), 144);
    // un autre objet état vide le cache
    const other = freshState();
    assert.equal(L.dayScore(other, MONDAY).total, 0);
  } finally {
    L.enableCache(false);
  }
});

test('dette de sommeil sur 7 jours', () => {
  const st = freshState();
  assert.equal(L.sleepDebt(st, SUNDAY), null);
  st.days[SUNDAY] = Object.assign(L.emptyDay(), { sleep: { bed: '00:30', wake: '07:00', quality: 6 } }); // 6,5 h → 1,5 h
  st.days['2026-11-28'] = Object.assign(L.emptyDay(), { sleep: { bed: '23:00', wake: '08:00', quality: 8 } }); // 9 h → 0
  st.days['2026-11-27'] = Object.assign(L.emptyDay(), { sleep: { bed: '01:00', wake: '08:00', quality: 6 } }); // 7 h → 1 h
  st.days['2026-11-20'] = Object.assign(L.emptyDay(), { sleep: { bed: '03:00', wake: '07:00', quality: 3 } }); // hors fenêtre
  assert.deepEqual(L.sleepDebt(st, SUNDAY), { hours: 2.5, nights: 3 });
});

test('export CSV : en-têtes, décimales et échappement', () => {
  const st = freshState();
  const d = perfectDay(st);
  d.journal = 'Bonne journée ; "top"\nlignes';
  d.body.weight = 72.5;
  st.days[MONDAY] = d;
  const csv = L.buildCSV(st);
  assert.ok(csv.startsWith('﻿date;score;sommeil_h'));
  const lines = csv.replace('﻿', '').split('\r\n');
  assert.equal(lines.length, 3); // en-tête + 1 jour + fin
  const head = lines[0].split(';');
  assert.equal(head.length, 30);
  assert.ok(lines[1].startsWith('2026-11-23;100;8,5;10;3;4;160'));
  assert.ok(lines[1].includes(';72,5;'));
  assert.ok(lines[1].endsWith('"Bonne journée ; ""top""\nlignes"'));
});

test('aliments : recherche tolérante aux accents, début de mot d’abord', () => {
  const st = freshState();
  assert.deepEqual(L.searchFoods(st, 'oeuf').map((f) => f.id), ['oeuf', 'blanc-oeuf']); // pas « bœuf »
  assert.equal(L.searchFoods(st, 'PATES comp')[0].id, 'pates-completes');
  assert.equal(L.searchFoods(st, 'mcdo')[0].id, 'burger'); // mot-clé
  assert.deepEqual(L.searchFoods(st, ''), []);
  st.customFoods = [{ id: 'perso-1', n: 'Skyr vanille Marque', k: 80, p: 9, g: 9, l: 0.2 }];
  assert.equal(L.searchFoods(st, 'skyr')[0].id, 'perso-1'); // aliment perso en premier
  // toutes les entrées de la base sont complètes et cohérentes
  L.FOODS.forEach((f) => {
    if (f.t === 'alcool') return; // l'alcool (7 kcal/g) n'est pas un macronutriment
    assert.ok(f.id && f.n && [f.k, f.p, f.g, f.l].every((v) => typeof v === 'number' && v >= 0), f.id);
    const kcal = f.p * 4 + f.g * 4 + f.l * 9 + (f.f || 0) * 2; // les fibres apportent ≈ 2 kcal/g
    assert.ok(Math.abs(kcal - f.k) <= Math.max(25, f.k * 0.2), f.id + ' : ' + f.k + ' kcal vs ' + Math.round(kcal) + ' calculées');
  });
  assert.equal(new Set(L.FOODS.map((f) => f.id)).size, L.FOODS.length, 'identifiants uniques');
});

test('aliments : portions, grammes et totaux d’un repas', () => {
  const st = freshState();
  const oeufs = L.makeItem(L.findFood(st, 'oeuf'), 3);
  assert.equal(oeufs.unit, 'u');
  assert.equal(L.itemGrams(oeufs), 150);
  assert.deepEqual(L.itemNutrients(oeufs), { grams: 150, k: 215, p: 18.9, g: 1, l: 14.3, f: 0 });
  const rizDefaut = L.makeItem(L.findFood(st, 'riz-blanc'));
  assert.deepEqual([rizDefaut.unit, rizDefaut.qty], ['g', 200]); // « portion » générique → grammes
  const riz = L.makeItem(L.findFood(st, 'riz-blanc'), 200, 'g');
  assert.equal(riz.unit, 'g');
  assert.equal(L.itemNutrients(riz).k, 260);
  const m = L.mealNutrients({ items: [oeufs, riz] });
  assert.equal(m.k, 475);
  assert.equal(m.p, 24.3);
  assert.equal(m.detailed, true);
  assert.deepEqual(L.itemTags([oeufs, riz]).sort(), ['feculents', 'proteines']);
  assert.equal(L.itemsLabel([oeufs, riz]), '3 × Œuf entier, Riz blanc 200 g');
  // repas sans aliments : apports saisis à la main
  assert.deepEqual(L.mealNutrients({ protein: 30, kcal: 500 }), { k: 500, p: 30, g: 0, l: 0, f: 0, detailed: false });
  // totaux du jour : glucides/lipides uniquement si au moins un repas est détaillé
  st.days[MONDAY] = Object.assign(L.emptyDay(), { meals: [{ id: 'a', quality: 4, items: [oeufs, riz] }, { id: 'b', quality: 3, protein: 20, kcal: 300 }] });
  const t = L.dayTotals(st, MONDAY);
  assert.equal(t.kcal, 775);
  assert.equal(t.protein, 44);
  assert.equal(t.carbs, 57); // 1 (œufs) + 56 (riz)
  st.days[SUNDAY] = Object.assign(L.emptyDay(), { meals: [{ id: 'c', quality: 3, protein: 20, kcal: 300 }] });
  assert.equal(L.dayTotals(st, SUNDAY).carbs, null);
  // la valeur stockée ne bouge pas si la base change
  const copy = L.clone(oeufs);
  copy.per.k = 999;
  assert.equal(L.itemNutrients(oeufs).k, 215);
});

test('aliments : récents, repas récents et produits Open Food Facts', () => {
  const st = freshState();
  const items = [L.makeItem(L.findFood(st, 'skyr'), 1), L.makeItem(L.findFood(st, 'banane'), 1)];
  st.days['2026-11-27'] = Object.assign(L.emptyDay(), { meals: [{ id: 'x', type: 'Collation', items }] });
  st.days['2026-11-28'] = Object.assign(L.emptyDay(), { meals: [{ id: 'y', type: 'Collation', items: L.clone(items) }] });
  assert.deepEqual(L.recentFoods(st).map((i) => i.id).sort(), ['banane', 'skyr']);
  assert.equal(L.recentMeals(st).length, 1); // repas identiques regroupés
  const off = L.foodFromOFF({ code: '123', product_name: 'Skyr nature', brands: 'Marque A, Autre', serving_quantity: '150',
    nutriments: { 'energy-kcal_100g': 62, proteins_100g: 10.5, carbohydrates_100g: 4, fat_100g: 0.2, fiber_100g: 0 } });
  assert.deepEqual(off, { id: 'off-123', n: 'Skyr nature (Marque A)', k: 62, p: 10.5, g: 4, l: 0.2, f: 0, u: ['portion', 150], t: 'proteines', a: '', off: true });
  assert.equal(L.foodFromOFF({ product_name: 'Sans valeurs', nutriments: {} }), null);
  assert.equal(L.foodFromOFF({ product_name: 'Énergie en kJ', nutriments: { energy_100g: 418.4, proteins_100g: 1 } }).k, 100);
});
