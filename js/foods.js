/* Look AI — base d'aliments courants : valeurs moyennes pour 100 g (tables CIQUAL / USDA, arrondies).
 * k = kcal, p = protéines, g = glucides, l = lipides, f = fibres (g)
 * u = portion usuelle [libellé, grammes], t = étiquette du repas, a = autres mots de recherche */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.LA = root.LA || {}; root.LA.foods = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const F = (id, n, k, p, g, l, f, t, u, a) => ({ id, n, k, p, g, l, f, t: t || null, u: u || null, a: a || '' });

  return [
    // ---------- Œufs, viandes, poissons ----------
    F('oeuf', 'Œuf entier', 143, 12.6, 0.7, 9.5, 0, 'proteines', ['œuf', 50], 'oeufs omelette brouilles dur'),
    F('blanc-oeuf', 'Blanc d’œuf', 52, 10.9, 0.7, 0.2, 0, 'proteines', ['blanc', 33], 'oeuf'),
    F('poulet-cuit', 'Blanc de poulet (cuit)', 165, 31, 0, 3.6, 0, 'proteines', ['filet', 130], 'escalope volaille'),
    F('poulet-cru', 'Blanc de poulet (cru)', 120, 23, 0, 2.6, 0, 'proteines', ['filet', 150], 'escalope volaille'),
    F('cuisse-poulet', 'Cuisse de poulet sans peau (cuite)', 209, 26, 0, 10.9, 0, 'proteines', ['cuisse', 120], 'volaille'),
    F('dinde', 'Escalope de dinde (cuite)', 135, 30, 0, 1.5, 0, 'proteines', ['escalope', 120], 'volaille'),
    F('steak-5', 'Steak haché 5 % (cru)', 125, 21, 0, 5, 0, 'proteines', ['steak', 100], 'boeuf hache'),
    F('steak-15', 'Steak haché 15 % (cru)', 215, 18.5, 0, 15, 0, 'proteines', ['steak', 100], 'boeuf hache'),
    F('boeuf-maigre', 'Bœuf maigre : rumsteck, bavette (cru)', 130, 22, 0, 4.5, 0, 'proteines', ['pièce', 150], 'boeuf viande rouge steak'),
    F('porc-filet', 'Filet mignon de porc (cru)', 120, 21.5, 0, 3.5, 0, 'proteines', ['portion', 150], 'porc'),
    F('jambon-blanc', 'Jambon blanc', 113, 20.5, 0.8, 3, 0, 'proteines', ['tranche', 40], 'jambon cuit'),
    F('jambon-cru', 'Jambon cru', 240, 26, 0.3, 15, 0, 'proteines', ['tranche', 15], 'serrano'),
    F('saumon', 'Saumon (cru)', 200, 20, 0, 13, 0, 'lipides', ['pavé', 125], 'poisson gras'),
    F('saumon-fume', 'Saumon fumé', 180, 22, 0, 10, 0, 'lipides', ['tranche', 25], 'poisson'),
    F('thon', 'Thon au naturel (égoutté)', 116, 26, 0, 1, 0, 'proteines', ['boîte', 110], 'poisson conserve'),
    F('sardines', 'Sardines à l’huile (égouttées)', 208, 24.6, 0, 11.5, 0, 'lipides', ['boîte', 85], 'poisson gras conserve'),
    F('maquereau', 'Maquereau', 205, 19, 0, 13.9, 0, 'lipides', ['filet', 100], 'poisson gras'),
    F('cabillaud', 'Cabillaud (cru)', 82, 18, 0, 0.7, 0, 'proteines', ['pavé', 130], 'poisson blanc colin merlu'),
    F('crevettes', 'Crevettes (cuites)', 99, 21, 0.5, 1, 0, 'proteines', ['portion', 100], 'fruits de mer'),
    F('tofu', 'Tofu ferme', 140, 15, 2, 8, 1, 'proteines', ['portion', 100], 'soja vegetarien'),

    // ---------- Légumineuses ----------
    F('lentilles', 'Lentilles (cuites)', 116, 9, 20, 0.4, 7.9, 'feculents', ['portion', 200], 'legumineuses'),
    F('pois-chiches', 'Pois chiches (cuits)', 164, 8.9, 27, 2.6, 7.6, 'feculents', ['portion', 150], 'legumineuses houmous'),
    F('haricots-rouges', 'Haricots rouges (cuits)', 127, 8.7, 22.8, 0.5, 6.4, 'feculents', ['portion', 150], 'legumineuses chili'),

    // ---------- Produits laitiers ----------
    F('lait-demi', 'Lait demi-écrémé', 46, 3.3, 4.8, 1.6, 0, null, ['verre', 250], 'lait'),
    F('lait-entier', 'Lait entier', 64, 3.2, 4.7, 3.6, 0, null, ['verre', 250], 'lait'),
    F('boisson-amande', 'Boisson amande sans sucre', 15, 0.5, 0.3, 1.2, 0.3, null, ['verre', 250], 'lait vegetal'),
    F('yaourt-nature', 'Yaourt nature', 57, 4.2, 5.3, 1.5, 0, null, ['pot', 125], 'yogourt'),
    F('yaourt-grec-0', 'Yaourt grec 0 % (type Fage)', 57, 10, 4, 0.2, 0, 'proteines', ['pot', 170], 'yogourt grec'),
    F('yaourt-grecque', 'Yaourt à la grecque (entier)', 130, 3.8, 4.5, 10, 0, null, ['pot', 150], 'yogourt grec'),
    F('skyr', 'Skyr nature', 63, 11, 4, 0.2, 0, 'proteines', ['pot', 150], 'yaourt'),
    F('fromage-blanc-0', 'Fromage blanc 0 %', 45, 7.5, 3.8, 0.1, 0, 'proteines', ['portion', 200], 'faisselle'),
    F('fromage-blanc-3', 'Fromage blanc 3 %', 75, 7.2, 3.8, 3.3, 0, 'proteines', ['portion', 200], 'faisselle'),
    F('comte', 'Comté', 410, 27, 0, 34, 0, null, ['portion', 30], 'fromage'),
    F('emmental', 'Emmental / fromage râpé', 380, 28, 0, 29.5, 0, null, ['portion', 30], 'fromage rape gruyere'),
    F('mozzarella', 'Mozzarella', 240, 18, 1, 18, 0, null, ['boule', 125], 'fromage'),
    F('feta', 'Feta', 265, 14, 4, 21, 0, null, ['portion', 30], 'fromage'),
    F('parmesan', 'Parmesan', 390, 33, 0, 28, 0, null, ['portion', 10], 'fromage'),
    F('camembert', 'Camembert', 270, 20, 0.5, 21, 0, null, ['portion', 30], 'fromage'),
    F('beurre', 'Beurre', 745, 0.7, 0.6, 82, 0, null, ['noisette', 10], ''),
    F('creme-15', 'Crème fraîche légère 15 %', 160, 2.8, 3.8, 15, 0, null, ['c. à soupe', 15], 'creme'),
    F('whey', 'Whey protéine (poudre)', 375, 77, 7, 5, 0, 'proteines', ['dose', 30], 'proteine shaker'),
    F('barre-proteinee', 'Barre protéinée', 350, 33, 35, 11, 6, 'proteines', ['barre', 60], 'proteine snack'),

    // ---------- Féculents ----------
    F('riz-blanc', 'Riz blanc (cuit)', 130, 2.7, 28, 0.3, 0.4, 'feculents', ['portion', 200], 'riz basmati'),
    F('riz-complet', 'Riz complet (cuit)', 120, 2.7, 25, 1, 1.6, 'feculents', ['portion', 200], 'riz'),
    F('pates', 'Pâtes (cuites)', 155, 5.5, 31, 0.9, 1.8, 'feculents', ['portion', 250], 'spaghetti penne coquillettes'),
    F('pates-completes', 'Pâtes complètes (cuites)', 150, 6, 28, 1.5, 4, 'feculents', ['portion', 250], 'spaghetti'),
    F('quinoa', 'Quinoa (cuit)', 120, 4.4, 21, 1.9, 2.8, 'feculents', ['portion', 200], ''),
    F('semoule', 'Semoule / couscous (cuit)', 112, 3.8, 23, 0.2, 1.4, 'feculents', ['portion', 200], 'couscous boulgour'),
    F('pomme-de-terre', 'Pomme de terre (cuite)', 85, 2, 18.5, 0.1, 1.8, 'feculents', ['pomme de terre', 150], 'patate vapeur'),
    F('patate-douce', 'Patate douce (cuite)', 90, 2, 20.7, 0.2, 3.3, 'feculents', ['pièce', 200], ''),
    F('puree', 'Purée de pommes de terre', 95, 2, 13, 4, 1.3, 'feculents', ['portion', 200], 'patate'),
    F('frites', 'Frites', 300, 3.4, 38, 14, 3.5, 'fastfood', ['portion', 150], 'fast food'),
    F('flocons-avoine', 'Flocons d’avoine', 370, 13, 59, 7, 10, 'feculents', ['portion', 50], 'porridge avoine'),
    F('muesli', 'Muesli', 370, 10, 64, 6, 7, 'feculents', ['bol', 50], 'cereales'),
    F('granola', 'Granola', 450, 9, 62, 18, 6, null, ['bol', 50], 'cereales'),
    F('cereales-sucrees', 'Céréales sucrées', 390, 7, 82, 3, 3, 'sucre', ['bol', 40], 'cereales chocapic'),
    F('baguette', 'Baguette / pain blanc', 266, 9, 55, 1.3, 3, null, ['morceau (¼)', 60], 'pain'),
    F('pain-complet', 'Pain complet', 240, 9, 41, 3.5, 7, 'feculents', ['tranche', 35], 'pain cereales'),
    F('pain-mie', 'Pain de mie', 265, 8, 48, 4, 3, null, ['tranche', 25], 'pain'),
    F('tortilla', 'Tortilla / wrap', 300, 8, 50, 7, 3, null, ['wrap', 60], 'galette'),
    F('galette-riz', 'Galette de riz', 380, 8, 80, 3, 4, null, ['galette', 9], ''),

    // ---------- Légumes ----------
    F('brocoli', 'Brocoli (cuit)', 35, 2.4, 4, 0.4, 3.3, 'legumes', ['portion', 150], 'legumes verts'),
    F('haricots-verts', 'Haricots verts (cuits)', 30, 1.9, 4.5, 0.2, 3, 'legumes', ['portion', 150], 'legumes verts'),
    F('epinards', 'Épinards (cuits)', 23, 2.9, 1.2, 0.3, 2.4, 'legumes', ['portion', 150], 'legumes verts'),
    F('courgette', 'Courgette (cuite)', 17, 1.2, 2.5, 0.3, 1.2, 'legumes', ['portion', 150], 'legumes'),
    F('carotte', 'Carotte', 36, 0.8, 7, 0.3, 2.7, 'legumes', ['carotte', 80], 'legumes rapee'),
    F('tomate', 'Tomate', 18, 0.9, 3, 0.2, 1.2, 'legumes', ['tomate', 120], 'legumes'),
    F('salade', 'Salade verte', 15, 1.3, 1.5, 0.2, 1.3, 'legumes', ['portion', 50], 'laitue legumes'),
    F('concombre', 'Concombre', 13, 0.7, 2, 0.1, 0.6, 'legumes', ['portion', 100], 'legumes'),
    F('poivron', 'Poivron', 26, 1, 4.5, 0.3, 1.9, 'legumes', ['poivron', 150], 'legumes'),
    F('champignons', 'Champignons', 22, 3.1, 1.5, 0.3, 1, 'legumes', ['portion', 100], 'legumes'),
    F('petits-pois', 'Petits pois (cuits)', 80, 5.4, 10, 0.4, 5.5, 'legumes', ['portion', 150], 'legumes'),
    F('mais', 'Maïs doux (conserve)', 86, 3, 15, 1.2, 2.4, 'feculents', ['portion', 100], 'legumes'),
    F('oignon', 'Oignon', 40, 1.1, 9, 0.1, 1.7, 'legumes', ['oignon', 100], 'legumes'),
    F('ratatouille', 'Ratatouille', 60, 1.2, 5, 3.5, 1.8, 'legumes', ['portion', 200], 'legumes'),
    F('soupe-legumes', 'Soupe de légumes', 35, 1, 5, 1, 1.2, 'legumes', ['bol', 250], 'veloute legumes'),
    F('avocat', 'Avocat', 160, 2, 8.5, 14.7, 6.7, 'lipides', ['avocat', 150], 'guacamole'),

    // ---------- Fruits ----------
    F('banane', 'Banane', 89, 1.1, 20, 0.3, 2.6, 'fruits', ['banane', 120], 'fruit'),
    F('pomme', 'Pomme', 52, 0.3, 12, 0.2, 2.4, 'fruits', ['pomme', 150], 'fruit'),
    F('orange', 'Orange', 47, 0.9, 10, 0.1, 2.4, 'fruits', ['orange', 150], 'fruit agrume'),
    F('fruits-rouges', 'Fruits rouges', 45, 1, 8, 0.4, 4, 'fruits', ['portion', 125], 'fraises framboises myrtilles fruit'),
    F('kiwi', 'Kiwi', 61, 1.1, 12, 0.5, 3, 'fruits', ['kiwi', 75], 'fruit'),
    F('raisin', 'Raisin', 70, 0.7, 17, 0.2, 0.9, 'fruits', ['grappe', 125], 'fruit'),
    F('dattes', 'Dattes', 280, 2.5, 66, 0.4, 8, 'fruits', ['datte', 8], 'fruit sec'),
    F('compote', 'Compote sans sucre ajouté', 55, 0.3, 12, 0.1, 1.5, 'fruits', ['pot', 100], 'pomme fruit'),
    F('jus-orange', 'Jus d’orange', 45, 0.7, 10, 0.2, 0.2, null, ['verre', 200], 'jus fruit'),

    // ---------- Matières grasses, oléagineux ----------
    F('huile-olive', 'Huile d’olive', 900, 0, 0, 100, 0, 'lipides', ['c. à soupe', 10], 'huile colza'),
    F('amandes', 'Amandes', 580, 21, 10, 50, 12.5, 'lipides', ['poignée', 30], 'oleagineux noix'),
    F('noix', 'Noix', 654, 15, 7, 65, 6.7, 'lipides', ['poignée', 30], 'oleagineux'),
    F('cajou', 'Noix de cajou', 580, 18, 27, 46, 3.3, 'lipides', ['poignée', 30], 'oleagineux'),
    F('beurre-cacahuete', 'Beurre de cacahuète', 600, 25, 13, 50, 6, 'lipides', ['c. à soupe', 15], 'arachide'),
    F('chia', 'Graines de chia', 486, 17, 8, 31, 34, 'lipides', ['c. à soupe', 15], 'graines'),
    F('chocolat-noir', 'Chocolat noir 70 %', 580, 8, 34, 42, 10, null, ['carré', 10], 'chocolat'),
    F('houmous', 'Houmous', 230, 7, 14, 17, 6, null, ['c. à soupe', 30], 'pois chiches'),

    // ---------- Sauces, sucres ----------
    F('sauce-tomate', 'Sauce tomate', 45, 1.5, 7, 1, 1.5, null, ['portion', 100], 'coulis'),
    F('ketchup', 'Ketchup', 110, 1.2, 25, 0.1, 0.3, 'sucre', ['c. à soupe', 15], 'sauce'),
    F('mayonnaise', 'Mayonnaise', 700, 1, 1, 77, 0, null, ['c. à soupe', 15], 'sauce'),
    F('miel', 'Miel', 304, 0.3, 82, 0, 0, 'sucre', ['c. à café', 7], ''),
    F('confiture', 'Confiture', 250, 0.4, 61, 0.1, 1, 'sucre', ['c. à soupe', 20], ''),
    F('sucre', 'Sucre', 400, 0, 100, 0, 0, 'sucre', ['morceau', 5], ''),

    // ---------- Plats, fast-food, snacks ----------
    F('pizza', 'Pizza', 245, 10, 29, 9.5, 2, 'fastfood', ['part (¼)', 110], 'fast food'),
    F('burger', 'Burger (fast-food)', 257, 12, 21, 14, 1.5, 'fastfood', ['burger', 210], 'hamburger fast food mcdo'),
    F('kebab', 'Kebab (sandwich)', 215, 12, 20, 10, 1.5, 'fastfood', ['sandwich', 350], 'tacos fast food'),
    F('sushi', 'Sushi / maki', 145, 4.5, 28, 1.5, 0.8, null, ['pièce', 25], 'japonais'),
    F('sandwich-jambon', 'Sandwich jambon-beurre', 255, 11, 33, 9, 1.8, null, ['sandwich', 200], 'baguette'),
    F('croissant', 'Croissant', 410, 8, 46, 21, 2.5, 'ultra', ['croissant', 60], 'viennoiserie'),
    F('pain-chocolat', 'Pain au chocolat', 420, 8, 47, 22, 3, 'ultra', ['pièce', 65], 'viennoiserie chocolatine'),
    F('biscuits', 'Biscuits / gâteaux', 470, 6, 68, 20, 2, 'ultra', ['biscuit', 10], 'gateau cookie'),
    F('chips', 'Chips', 540, 6, 50, 35, 4.5, 'ultra', ['paquet', 45], 'snack'),
    F('glace', 'Glace', 210, 3.5, 25, 10.5, 0.5, 'sucre', ['boule', 50], 'dessert'),

    // ---------- Boissons ----------
    F('soda', 'Soda sucré', 42, 0, 10.6, 0, 0, 'sucre', ['canette', 330], 'coca boisson'),
    F('soda-zero', 'Soda zéro', 1, 0, 0, 0, 0, null, ['canette', 330], 'coca light boisson'),
    F('biere', 'Bière', 43, 0.5, 3.6, 0, 0, 'alcool', ['demi', 250], 'alcool'),
    F('vin', 'Vin', 83, 0.1, 2.6, 0, 0, 'alcool', ['verre', 125], 'alcool'),
    F('cafe', 'Café / thé', 2, 0.1, 0, 0, 0, null, ['tasse', 150], 'the'),
  ];
});
