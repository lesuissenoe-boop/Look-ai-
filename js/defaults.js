/* Look AI — valeurs par défaut, contenus du programme et bibliothèque de notes.
 * Module « UMD » : utilisable dans le navigateur (window.LA.defaults) et dans Node (tests). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.LA = root.LA || {}; root.LA.defaults = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const profile = { name: '', sex: 'h', age: 19, heightCm: null, weightKg: null, goal: 'muscle', activity: 'actif', why: '' };

  // Niveau d'activité → multiplicateur du métabolisme de base (Mifflin-St Jeor)
  const activityLevels = [
    { id: 'sedentaire', label: 'Sédentaire (peu de sport)', factor: 1.2 },
    { id: 'leger', label: 'Léger (1 à 3 séances / semaine)', factor: 1.375 },
    { id: 'actif', label: 'Actif (3 à 5 séances / semaine)', factor: 1.55 },
    { id: 'tres', label: 'Très actif (6 à 7 séances / semaine)', factor: 1.725 },
    { id: 'extreme', label: 'Extrême (2 entraînements / jour)', factor: 1.9 },
  ];

  // Objectif → ajustement calorique et rythme de poids visé (kg / semaine)
  const goals = [
    { id: 'muscle', label: 'Prise de muscle', kcalPct: 0.1, rate: [0.1, 0.4], rateLabel: '+0,1 à +0,4 kg / semaine' },
    { id: 'recompo', label: 'Recomposition', kcalPct: 0, rate: [-0.15, 0.15], rateLabel: 'poids stable (± 0,15 kg / semaine)' },
    { id: 'seche', label: 'Perte de gras', kcalPct: -0.15, rate: [-0.8, -0.25], rateLabel: '−0,25 à −0,8 kg / semaine' },
    { id: 'perf', label: 'Performance & santé', kcalPct: 0.05, rate: [-0.1, 0.25], rateLabel: 'poids stable ou en légère hausse' },
  ];

  // Objectifs quotidiens (tous modifiables dans Réglages). 0 = critère désactivé.
  const targets = {
    sleepH: 8,          // 8 à 9 h
    bedtime: '23:00',   // coucher visé (22h30–23h30)
    wake: '07:30',      // réveil visé
    waterL: 2.5,        // litres bus par jour
    meals: 4,           // 3 repas + 1 collation
    proteinPerKg: 1.8,  // 1,6 à 2,2 g/kg
    steps: 10000,       // 8 000 à 12 000 pas
    muscuWeek: 4,       // 4 à 5 séances / semaine
    cardioWeek: 2,      // 2 à 3 séances / semaine
    deepWork: 90,       // minutes de concentration
    reading: 20,        // minutes de lecture
    learning: 30,       // minutes d'apprentissage difficile
    meditation: 10,     // minutes de respiration / méditation
    kcal: 0,            // calories / jour (0 = calcul automatique)
    fatPct: 30,         // part des lipides dans les calories (25 à 35 %)
  };

  // Les 7 piliers du score quotidien (somme des poids = 100).
  const pillars = [
    { id: 'sleep', label: 'Sommeil', icon: '😴', weight: 20 },
    { id: 'nutrition', label: 'Nutrition', icon: '🍽️', weight: 20 },
    { id: 'water', label: 'Hydratation', icon: '💧', weight: 10 },
    { id: 'activity', label: 'Activité', icon: '🏋️', weight: 20 },
    { id: 'hygiene', label: 'Hygiène', icon: '🧴', weight: 10 },
    { id: 'mind', label: 'Mental', icon: '🧠', weight: 15 },
    { id: 'habits', label: 'Habitudes', icon: '✅', weight: 5 },
  ];

  const hygiene = [
    { id: 'h-dents-m', label: 'Brossage des dents', when: 'matin' },
    { id: 'h-visage-m', label: 'Nettoyant visage', when: 'matin' },
    { id: 'h-hydra-m', label: 'Crème hydratante', when: 'matin' },
    { id: 'h-spf', label: 'Protection solaire (SPF)', when: 'matin' },
    { id: 'h-deo', label: 'Déodorant', when: 'matin' },
    { id: 'h-douche', label: 'Douche', when: 'soir' },
    { id: 'h-dents-s', label: 'Dents + fil dentaire', when: 'soir' },
    { id: 'h-visage-s', label: 'Nettoyant visage', when: 'soir' },
    { id: 'h-soin-s', label: 'Soin du soir', when: 'soir' },
  ];

  const habits = [
    { id: 'hb-lumiere', label: 'Lumière naturelle le matin (15–30 min)' },
    { id: 'hb-eau-reveil', label: 'Grand verre d’eau au réveil' },
    { id: 'hb-marche', label: '10 min de marche au réveil' },
    { id: 'hb-mobilite', label: '10 min de mobilité' },
    { id: 'hb-ecrans', label: 'Écrans réduits avant de dormir' },
    { id: 'hb-alcool', label: 'Pas d’alcool' },
    { id: 'hb-tabac', label: 'Pas de tabac / nicotine' },
    { id: 'hb-demain', label: 'Lendemain préparé' },
  ];

  const supplements = [
    { id: 'sp-creatine', label: 'Créatine 3–5 g' },
    { id: 'sp-vitd', label: 'Vitamine D3 (si besoin)' },
    { id: 'sp-omega3', label: 'Oméga-3 (si peu de poisson)' },
  ];

  const exercises = [
    'Squat', 'Soulevé de terre', 'Développé couché', 'Tractions', 'Développé militaire',
    'Rowing barre', 'Rowing haltère', 'Développé incliné haltères', 'Dips', 'Tirage vertical',
    'Soulevé de terre roumain', 'Fentes', 'Presse à cuisses', 'Hip thrust', 'Leg curl',
    'Leg extension', 'Mollets', 'Élévations latérales', 'Face pull', 'Curl biceps',
    'Extension triceps', 'Gainage',
  ];

  // Semaine type, lundi en premier. type : muscu | cardio | sport | repos
  const weekPlan = [
    { type: 'muscu', label: 'Push' },
    { type: 'muscu', label: 'Pull' },
    { type: 'cardio', label: 'Cardio zone 2 (35 min) + mobilité' },
    { type: 'muscu', label: 'Jambes' },
    { type: 'muscu', label: 'Haut du corps' },
    { type: 'cardio', label: 'Fractionné court ou sport' },
    { type: 'repos', label: 'Repos actif : marche + mobilité' },
  ];

  const templates = [
    { name: 'Push', exercises: ['Développé couché', 'Développé militaire', 'Développé incliné haltères', 'Élévations latérales', 'Extension triceps'] },
    { name: 'Pull', exercises: ['Soulevé de terre', 'Tractions', 'Rowing barre', 'Face pull', 'Curl biceps'] },
    { name: 'Jambes', exercises: ['Squat', 'Fentes', 'Presse à cuisses', 'Leg curl', 'Mollets'] },
    { name: 'Haut du corps', exercises: ['Développé incliné haltères', 'Rowing haltère', 'Développé militaire', 'Tractions', 'Dips', 'Curl biceps'] },
    { name: 'Full body', exercises: ['Squat', 'Développé couché', 'Rowing barre', 'Soulevé de terre roumain'] },
  ];

  const mealTypes = ['Petit-déjeuner', 'Déjeuner', 'Collation', 'Dîner', 'Pré-entraînement', 'Post-entraînement'];

  const mealTags = [
    { id: 'proteines', label: 'Protéines', good: true },
    { id: 'legumes', label: 'Légumes', good: true },
    { id: 'fruits', label: 'Fruits', good: true },
    { id: 'feculents', label: 'Glucides complexes', good: true },
    { id: 'lipides', label: 'Bons lipides', good: true },
    { id: 'maison', label: 'Fait maison', good: true },
    { id: 'ultra', label: 'Ultra-transformé', good: false },
    { id: 'sucre', label: 'Sucré / soda', good: false },
    { id: 'fastfood', label: 'Frit / fast-food', good: false },
    { id: 'alcool', label: 'Alcool', good: false },
  ];

  const qualityLabels = ['', 'Mauvais', 'Bof', 'Correct', 'Bon', 'Excellent'];

  // Aliments rapides : un tap ajoute la description, les protéines estimées (≈) et l'étiquette.
  const foods = [
    { label: '3 œufs', p: 19, tag: 'proteines', k: 220 },
    { label: 'Poulet 150 g', p: 33, tag: 'proteines', k: 165 },
    { label: 'Steak de bœuf 150 g', p: 31, tag: 'proteines', k: 190 },
    { label: 'Saumon 150 g', p: 30, tag: 'lipides', k: 300 },
    { label: 'Sardines (1 boîte)', p: 20, tag: 'lipides', k: 190 },
    { label: 'Thon (1 boîte)', p: 25, tag: 'proteines', k: 125 },
    { label: 'Skyr / yaourt grec 150 g', p: 12, tag: 'proteines', k: 120 },
    { label: 'Fromage blanc 200 g', p: 15, tag: 'proteines', k: 120 },
    { label: 'Whey (1 dose)', p: 24, tag: 'proteines', k: 120 },
    { label: 'Lentilles 200 g', p: 18, tag: 'feculents', k: 230 },
    { label: 'Tofu 150 g', p: 18, tag: 'proteines', k: 180 },
    { label: 'Comté 30 g', p: 8, tag: null, k: 125 },
    { label: 'Lait 250 ml', p: 8, tag: null, k: 115 },
    { label: 'Flocons d’avoine 80 g', p: 10, tag: 'feculents', k: 300 },
    { label: 'Riz 200 g (cuit)', p: 5, tag: 'feculents', k: 260 },
    { label: 'Pommes de terre 300 g', p: 6, tag: 'feculents', k: 240 },
    { label: 'Pâtes 250 g (cuites)', p: 13, tag: 'feculents', k: 370 },
    { label: 'Pain complet 2 tranches', p: 6, tag: 'feculents', k: 175 },
    { label: 'Légumes verts', p: 2, tag: 'legumes', k: 60 },
    { label: 'Avocat', p: 2, tag: 'lipides', k: 240 },
    { label: 'Noix / amandes 30 g', p: 6, tag: 'lipides', k: 180 },
    { label: 'Huile d’olive (1 c. à s.)', p: 0, tag: 'lipides', k: 90 },
    { label: 'Banane', p: 1, tag: 'fruits', k: 105 },
    { label: 'Fruits rouges', p: 1, tag: 'fruits', k: 50 },
  ];

  const cardioTypes = ['Course', 'Vélo', 'Rameur', 'Natation', 'Marche rapide', 'Corde à sauter', 'Elliptique', 'Sport collectif', 'Autre'];
  const cardioIntensities = [
    { id: 'z2', label: 'Zone 2 (modéré)' },
    { id: 'tempo', label: 'Tempo' },
    { id: 'hiit', label: 'Fractionné / HIIT' },
  ];

  /* ---------- Programme 90 jours ---------- */
  const program = {
    length: 90,
    phases: [
      {
        from: 1, to: 30, title: 'Fondations',
        goal: 'Installer des horaires et des habitudes stables.',
        focus: [
          'Coucher et réveil à heure fixe (± 30 min), 8 h de sommeil minimum',
          '3 repas + 1 collation, une source de protéines à chaque repas',
          '3 à 4 séances de musculation : priorité à la technique',
          '2 cardios zone 2 de 30 à 40 min',
          '8 000 pas par jour et lumière naturelle le matin',
          'Routine de soins matin et soir sans exception',
        ],
      },
      {
        from: 31, to: 60, title: 'Progression',
        goal: 'Augmenter progressivement les charges et la concentration.',
        focus: [
          'Surcharge progressive : +1 répétition ou +2,5 kg chaque semaine',
          '4 à 5 séances de musculation, 2 à 3 cardios dont 1 fractionné court',
          'Blocs de concentration de 90 min sans notifications',
          '10 000 pas par jour, 30 min de lecture',
          'Protéines atteintes au moins 6 jours sur 7',
        ],
      },
      {
        from: 61, to: 90, title: 'Performance & consolidation',
        goal: 'Récupérer, tester ses progrès, ancrer la routine.',
        focus: [
          'Semaine 9 : semaine allégée (environ −40 % de volume) pour récupérer',
          'Semaines 10 à 12 : retour à l’intensité, tests de force en fin de cycle',
          'Ajuster les calories selon l’évolution du poids et du tour de taille',
          'La routine doit tourner sans effort : vise 80+ de score moyen',
          'Jour 90 : bilan complet et préparation du cycle suivant',
        ],
      },
    ],
    milestones: [
      { day: 1, title: 'Point de départ', items: ['Poids à jeun et tour de taille', 'Photos face / profil / dos', 'Charges de référence sur squat, soulevé de terre, développé couché, tractions, développé militaire'] },
      { day: 30, title: 'Bilan J30', items: ['Comparer le score moyen à la semaine 1', 'Sommeil : horaires réguliers ?', 'Ajuster les calories si le poids ne bouge pas'] },
      { day: 60, title: 'Bilan J60', items: ['Nouvelles photos et mensurations', 'Progression des charges (1RM estimé)', 'Prévoir la semaine allégée'] },
      { day: 90, title: 'Bilan final', items: ['Photos, poids, tour de taille', 'Tests de force', 'Ce qui a marché, ce qui reste à corriger', 'Lancer le cycle suivant'] },
    ],
  };

  const idealDay = [
    { time: '07:30', title: 'Réveil', items: ['Lumière naturelle', 'Grand verre d’eau', '10 minutes de marche'] },
    { time: '08:00', title: 'Petit-déjeuner', items: ['3 œufs', 'Flocons d’avoine', 'Banane', 'Yaourt grec', 'Quelques noix'] },
    { time: '09:00', title: 'Travail intellectuel', items: ['60 à 90 min de concentration', 'Lecture ou apprentissage'] },
    { time: '12:30', title: 'Déjeuner', items: ['Riz ou pommes de terre', 'Viande ou poisson', 'Légumes', 'Huile d’olive', 'Fruit'] },
    { time: '14:00', title: 'Activité personnelle', items: ['Travail, études, projets', 'Marche et exposition extérieure'] },
    { time: '16:30', title: 'Collation', items: ['Yaourt grec', 'Fruits', 'Amandes ou tartines'] },
    { time: '17:30', title: 'Entraînement', items: ['Musculation 60 à 90 min', 'Cardio selon le programme'] },
    { time: '19:30', title: 'Dîner', items: ['Pâtes ou riz', 'Bœuf, poulet ou poisson', 'Légumes', 'Comté ou autre produit laitier'] },
    { time: '21:00', title: 'Décompression', items: ['Lecture', 'Douche', 'Préparation du lendemain', 'Réduction des écrans'] },
    { time: '22:30', title: 'Sommeil', items: ['Chambre sombre et fraîche', '8 à 9 heures de sommeil'] },
  ];

  const priorities = [
    { title: 'Dormir 8 à 9 heures', text: 'Horaires réguliers, sans nuits blanches.' },
    { title: 'Manger suffisamment', text: 'Protéines, glucides, lipides et micronutriments.' },
    { title: 'Développer sa force', text: 'Musculation progressive et cardio.' },
    { title: 'Stimuler son cerveau', text: 'Apprentissage, lecture et concentration.' },
    { title: 'Être régulier', text: 'Répéter ces habitudes pendant des mois et des années.' },
  ];

  const keyFoods = [
    ['Œufs entiers', 'Protéines, choline, vitamines'],
    ['Bœuf', 'Fer, zinc, protéines, B12'],
    ['Saumon, sardines', 'Oméga-3, protéines'],
    ['Huile d’olive', 'Acides gras mono-insaturés'],
    ['Avocat', 'Fibres, potassium, lipides'],
    ['Noix et amandes', 'Magnésium, lipides'],
    ['Fruits rouges', 'Fibres et polyphénols'],
    ['Légumes verts', 'Folates et micronutriments'],
    ['Riz, pommes de terre, avoine', 'Énergie et glucides'],
    ['Yaourt grec', 'Protéines, calcium'],
  ];

  const supplementGuide = [
    ['Créatine monohydrate', '3 à 5 g/jour pour la force et les performances', 'oui'],
    ['Vitamine D3', 'Utile si apport insuffisant ou carence', 'si besoin'],
    ['Oméga-3', 'Intéressant si peu de poissons gras', 'si besoin'],
    ['Magnésium', 'Utile si apports insuffisants', 'si besoin'],
    ['Zinc', 'Seulement si apports insuffisants ou carence', 'si besoin'],
    ['Ashwagandha', 'Résultats incertains, pas indispensable', 'non'],
    ['Tribulus', 'Pas de preuve convaincante pour la testostérone', 'non'],
    ['« Test boosters »', 'Généralement peu convaincants', 'non'],
  ];

  const healthNotes = [
    'Le but est un fonctionnement hormonal sain, pas une testostérone maximale à tout prix.',
    'Baisse persistante de libido, disparition des érections matinales, fatigue inexpliquée ou perte de force inhabituelle : fais un bilan chez un médecin.',
    'Évite testostérone injectable, SARMs et stéroïdes : ils perturbent la production naturelle et la fertilité.',
    'Manger trop peu pour « rester sec » freine hormones, récupération et concentration.',
    'Les compléments ne remplacent jamais le sommeil, l’alimentation et l’entraînement.',
  ];

  /* ---------- Bibliothèque de notes de motivation ---------- */
  const notes = [
    { cat: 'discipline', text: 'Tu n’as pas besoin d’être motivé. Tu as besoin d’être régulier.' },
    { cat: 'discipline', text: 'Chaque case cochée aujourd’hui est un vote pour la personne que tu veux devenir.' },
    { cat: 'discipline', text: 'Les résultats se voient en mois. Les habitudes se gagnent en jours.' },
    { cat: 'discipline', text: 'Une journée moyenne bien faite vaut plus qu’une journée parfaite tous les dix jours.' },
    { cat: 'discipline', text: 'Le corps que tu auras dans un an se construit avec les choix de ce soir.' },
    { cat: 'discipline', text: 'Fais le minimum quand c’est dur. Mais fais-le.' },
    { cat: 'discipline', text: 'La discipline, c’est se souvenir de ce que tu veux vraiment.' },
    { cat: 'discipline', text: 'Personne ne viendra le faire à ta place. C’est la bonne nouvelle : ça dépend de toi.' },
    { cat: 'relance', text: 'Un jour raté, c’est un accident. Deux jours, c’est le début d’une habitude. Reprends aujourd’hui.' },
    { cat: 'relance', text: 'Pas besoin de rattraper. Juste de recommencer : un verre d’eau, un repas propre, au lit à l’heure.' },
    { cat: 'relance', text: 'Le relâchement fait partie du chemin. Ce qui compte, c’est la vitesse à laquelle tu reviens.' },
    { cat: 'relance', text: 'Réduis l’objectif, pas la régularité : 20 minutes de séance valent mieux que zéro.' },
    { cat: 'relance', text: 'Tu as déjà tenu plusieurs jours de suite. Tu sais que tu en es capable.' },
    { cat: 'relance', text: 'Ne juge pas ta semaine sur ton pire jour. Juge-la sur ta réaction.' },
    { cat: 'relance', text: 'Remets juste la première pièce en place : la suivante viendra plus facilement.' },
    { cat: 'sommeil', text: 'Le sommeil est ton meilleur booster gratuit : hormones, récupération et mémoire.' },
    { cat: 'sommeil', text: 'Ce soir, écran rangé 30 minutes avant. Demain, tu verras la différence.' },
    { cat: 'sommeil', text: 'Ta séance de demain commence au moment où tu éteins la lumière ce soir.' },
    { cat: 'sommeil', text: 'Mieux vaut 8 h régulières que 10 h à des horaires décalés.' },
    { cat: 'nutrition', text: 'Nourris tes muscles et ton cerveau : manger assez, c’est aussi s’entraîner.' },
    { cat: 'nutrition', text: 'Une source de protéines à chaque repas. Simple, efficace.' },
    { cat: 'nutrition', text: 'Prépare ton prochain repas maintenant : la faim décide toujours mal.' },
    { cat: 'nutrition', text: 'Un repas moyen n’annule pas ta progression. Le suivant compte autant.' },
    { cat: 'eau', text: 'Remplis ta gourde maintenant et garde-la sous les yeux.' },
    { cat: 'eau', text: 'Même une légère déshydratation fait baisser l’énergie et la concentration.' },
    { cat: 'entrainement', text: 'La séance la plus importante, c’est celle que tu n’as pas envie de faire.' },
    { cat: 'entrainement', text: 'Pas d’envie ? Va juste à l’échauffement. Il y a de grandes chances que tu restes.' },
    { cat: 'entrainement', text: 'Bats ton toi de la semaine dernière : une répétition de plus suffit.' },
    { cat: 'entrainement', text: 'La force se construit séance après séance, pas en une seule.' },
    { cat: 'entrainement', text: 'Le cardio n’est pas l’ennemi du muscle : c’est le moteur de ta récupération.' },
    { cat: 'mental', text: 'Un bloc de 45 minutes sans téléphone, et ta journée a déjà gagné.' },
    { cat: 'mental', text: 'Ton cerveau aussi se muscle : lis 20 pages aujourd’hui.' },
    { cat: 'mental', text: 'Quand le stress monte, 10 respirations lentes avant de décider quoi que ce soit.' },
    { cat: 'mental', text: 'L’énergie basse plusieurs jours de suite, c’est un signal : dors, mange, parle à quelqu’un.' },
    { cat: 'mental', text: 'Compare-toi à hier, jamais aux autres.' },
    { cat: 'hygiene', text: 'Ta routine de soins prend 5 minutes. Ta peau te le rend sur des années.' },
    { cat: 'hygiene', text: 'SPF le matin, nettoyant le soir : la base qui change tout.' },
  ];

  /* ---------- Rappels (export calendrier) ---------- */
  const reminders = {
    wake: true,
    water: true, waterTimes: ['10:00', '14:00', '17:00'],
    workout: true, workoutTime: '17:30',
    screens: true,
    log: true, logTime: '21:00',
    review: true, reviewTime: '19:00',
  };

  /* ---------- Succès ---------- */
  // metric : valeur calculée par logic.badges() ; goal : seuil à atteindre
  const badges = [
    { id: 'first', icon: '🌱', title: 'Premier pas', desc: 'Renseigner une première journée', metric: 'days', goal: 1 },
    { id: 'days-30', icon: '📒', title: 'Assidu', desc: '30 journées renseignées', metric: 'days', goal: 30 },
    { id: 'days-100', icon: '📚', title: 'Journal de bord', desc: '100 journées renseignées', metric: 'days', goal: 100 },
    { id: 'streak-3', icon: '🔥', title: 'Lancé', desc: '3 jours validés d’affilée', metric: 'streak', goal: 3 },
    { id: 'streak-7', icon: '🔥', title: 'Une semaine solide', desc: '7 jours validés d’affilée', metric: 'streak', goal: 7 },
    { id: 'streak-30', icon: '💎', title: 'Un mois de discipline', desc: '30 jours validés d’affilée', metric: 'streak', goal: 30 },
    { id: 'streak-90', icon: '👑', title: 'Inarrêtable', desc: '90 jours validés d’affilée', metric: 'streak', goal: 90 },
    { id: 'score-90', icon: '⭐', title: 'Journée d’exception', desc: 'Un score de 90 ou plus', metric: 'maxScore', goal: 90 },
    { id: 'score-100', icon: '💯', title: 'Journée parfaite', desc: 'Un score de 100', metric: 'maxScore', goal: 100 },
    { id: 'sleep-7', icon: '😴', title: 'Maître du sommeil', desc: '7 nuits d’affilée à l’objectif', metric: 'sleepRun', goal: 7 },
    { id: 'water-7', icon: '💧', title: 'Bien hydraté', desc: 'Objectif d’eau 7 jours d’affilée', metric: 'waterRun', goal: 7 },
    { id: 'protein-7', icon: '🥩', title: 'Protéines au rendez-vous', desc: 'Objectif de protéines 7 jours d’affilée', metric: 'proteinRun', goal: 7 },
    { id: 'hygiene-14', icon: '🧴', title: 'Routine impeccable', desc: 'Routine de soins complète 14 jours d’affilée', metric: 'hygieneRun', goal: 14 },
    { id: 'workouts-10', icon: '🏋️', title: '10 séances', desc: '10 séances d’entraînement', metric: 'workouts', goal: 10 },
    { id: 'workouts-50', icon: '🏋️', title: '50 séances', desc: '50 séances d’entraînement', metric: 'workouts', goal: 50 },
    { id: 'workouts-100', icon: '🦾', title: 'Centurion', desc: '100 séances d’entraînement', metric: 'workouts', goal: 100 },
    { id: 'cardio-20', icon: '🏃', title: 'Cœur solide', desc: '20 séances de cardio', metric: 'cardio', goal: 20 },
    { id: 'pr-1', icon: '🏆', title: 'Premier record', desc: 'Battre un record de force', metric: 'prs', goal: 1 },
    { id: 'pr-10', icon: '🏆', title: 'Machine à records', desc: 'Battre 10 records de force', metric: 'prs', goal: 10 },
    { id: 'deep-1000', icon: '🧠', title: 'Cerveau affûté', desc: '1 000 minutes de concentration', metric: 'deep', goal: 1000 },
    { id: 'read-600', icon: '📖', title: 'Lecteur', desc: '10 heures de lecture', metric: 'reading', goal: 600 },
    { id: 'program-30', icon: '🗺️', title: 'Fondations posées', desc: 'Atteindre le jour 30 du programme', metric: 'programDay', goal: 30 },
    { id: 'program-90', icon: '🏁', title: 'Programme terminé', desc: 'Atteindre le jour 90 du programme', metric: 'programDay', goal: 90 },
    { id: 'comeback', icon: '🔄', title: 'Retour en force', desc: 'Revalider une journée après une pause', metric: 'comeback', goal: 1 },
    { id: 'writer', icon: '✍️', title: 'Auteur', desc: 'Écrire ta première note de motivation', metric: 'notes', goal: 1 },
    { id: 'review', icon: '📅', title: 'Introspection', desc: 'Écrire ton premier bilan de semaine', metric: 'reviews', goal: 1 },
  ];

  const signalCategory = {
    nolog: 'relance', nolog1: 'relance', drop: 'relance', sleep: 'sommeil', water: 'eau',
    training: 'entrainement', junk: 'nutrition', energy: 'mental', evening: 'discipline', hygiene: 'hygiene',
  };

  return {
    activityLevels, goals,
    profile, targets, pillars, hygiene, habits, supplements, exercises, weekPlan, templates,
    mealTypes, mealTags, qualityLabels, foods, cardioTypes, cardioIntensities,
    reminders, badges, program, idealDay, priorities, keyFoods, supplementGuide, healthNotes, notes, signalCategory,
  };
});
