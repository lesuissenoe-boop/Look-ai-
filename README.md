# Look AI — suivi quotidien d’optimisation

Application web installable sur téléphone (PWA) pour suivre chaque jour tout ce qui compte pour le corps et le mental : sommeil, nutrition, eau, entraînement, hygiène, concentration. Elle affiche des courbes d’évolution, un coach du jour, des analyses personnelles, et détecte les relâchements pour te remotiver.

- **Fonctionne hors connexion**, s’installe sur l’écran d’accueil (iPhone et Android).
- **Aucun compte, aucun serveur** : les données restent sur ton appareil (export/import en JSON).
- **Zéro dépendance** : HTML, CSS et JavaScript, sans étape de compilation.

## Les onglets

| Onglet | Contenu |
|---|---|
| **Aujourd’hui** | Score du jour /100 sur 7 piliers et série 🔥. Carte **« À faire aujourd’hui »** qui liste ce qu’il reste : eau, protéines (avec idées d’aliments), calories, séance, pas, concentration, routine du matin ou du soir, heure du coucher. Saisie du jour : sommeil (coucher, réveil, qualité /10), eau (+25/50/75 cl), repas (aliments rapides avec protéines et calories estimées, qualité 1–5, étiquettes), séances muscu et cardio, pas, routine de soins (« Tout cocher »), deep work / apprentissage / lecture / méditation, humeur, énergie, stress, habitudes et compléments (« Comme hier »), poids, tour de taille, photos, journal. Navigation dans les jours passés. |
| **Progrès** | Trois sous-onglets. **Courbes** : calendrier de régularité, score et moyenne sur 7 jours, comparaison par pilier, sommeil, eau, protéines, calories, qualité et nombre de repas, volume de muscu, cardio, pas, force (1RM estimé et records), photos de progression, poids, tour de taille, mental, hygiène ; périodes 7 j, 30 j, 90 j ou 1 an. **Bilan** : bilan de chaque semaine (score vs semaine d’avant, jours validés, séances, point fort, records, victoires, focus de la semaine suivante, réflexion écrite). **Analyses** : « ce qui marche pour toi », tes tendances personnelles (sommeil → énergie et concentration, écrans → qualité du sommeil, entraînement → humeur, etc.) et ton plus gros levier. |
| **Programme** | Cycle de 90 jours en 3 phases, avec étapes clés et un bilan « semaine 1 vs aujourd’hui ». On y trouve aussi la semaine type et les modèles de séance (modifiables), les calories et macros personnalisées avec un conseil selon la tendance du poids, les zones cardio selon l’âge, la journée type, les 5 priorités, ainsi que des repères sur les compléments et la santé. |
| **Motivation** | Ton « pourquoi », tes notes (épinglables), les signaux de relâchement, 26 **succès** à débloquer, et une bibliothèque de notes. |
| **Réglages** | Profil (sexe, âge, taille, poids, objectif, activité) et besoins estimés. Tous les objectifs sont modifiables. **Rappels** exportables vers l’agenda. Listes personnalisables (soins, habitudes, compléments, exercices), thème, installation, export/import, démo. |

### Saisie des repas : apports calculés automatiquement
Pour chaque repas, tu ajoutes tes aliments et l’app calcule calories, protéines, glucides, lipides et fibres.
- **Base d’environ 120 aliments courants** (valeurs moyennes CIQUAL / USDA pour 100 g), utilisable hors ligne. La recherche ignore les accents : « oeuf », « pates comp »…
- **Quantité en portions ou en grammes** : 3 œufs, 1 pot de skyr, 200 g de riz. Les aliments vendus « à la portion » (riz, pâtes, légumes) se saisissent en grammes.
- **Aliments récents** ajoutables en un geste, et **« Reprendre un repas déjà mangé »** pour tes repas habituels.
- **Aliments perso** : tu les crées avec les valeurs de l’étiquette, et ils restent dans ta base.
- **Recherche en ligne** (Open Food Facts) pour les produits du commerce. Elle envoie ton mot-clé à Open Food Facts.
- La journée affiche glucides et lipides face à tes objectifs, en plus des protéines et des calories.

### Nutrition personnalisée
Le besoin calorique est calculé avec la formule de Mifflin-St Jeor, multiplié par ton niveau d’activité puis ajusté à l’objectif : +10 % en prise de muscle, −15 % en perte de gras. Les protéines sont fixées à 1,6–2,2 g/kg (1,8 par défaut), les lipides à 30 % des calories, et les glucides font le reste. Après 2 semaines de pesées, l’app calcule ta tendance (kg/semaine) et te dit d’ajouter ou de retirer environ 150 kcal si tu sors du rythme visé. On peut aussi fixer les calories à la main.

### Salle de sport
- Pour chaque exercice, ta **dernière performance** (« 3 × 8 @ 80 kg ») et des séries pré-remplies en placeholder pour la surcharge progressive.
- La séance prévue dans ta semaine type se charge en un tap, et un 🏆 s’affiche quand tu bats un record.
- Un **minuteur de repos** (1:00 à 3:00) vibre et sonne à la fin.
- En cardio, l’allure et la vitesse se calculent pendant la saisie, et ta fréquence cardiaque moyenne est classée dans ta zone (zone 2 personnalisée).

### Outils mentaux
- **Bloc de concentration** de 25, 45, 60 ou 90 min. Il continue même si l’app est fermée et ajoute ses minutes au deep work du jour.
- **Respiration guidée** animée (cohérence cardiaque, respiration carrée, 4-7-8), qui ajoute les minutes de méditation.

### Sommeil
La carte Sommeil affiche ta **dette de sommeil** sur 7 jours (heures manquantes par rapport à ton objectif).

### Rappels
Comme une web-app ne peut pas envoyer de notifications programmées fiables sans serveur, les rappels sont exportés en **fichier agenda (.ics)**. Les événements se répètent et chacun a son alarme : lumière du matin, eau ×3, chaque séance de ta semaine type, écrans rangés 30 min avant le coucher, remplir l’app, bilan du dimanche. Le téléphone les déclenche même app fermée.

### Photos de progression
Tu prends des photos face, profil et dos. Elles sont compressées puis stockées **uniquement sur l’appareil** (IndexedDB) et ne sont pas incluses dans l’export JSON. Tu peux les parcourir dans une galerie et les comparer avant/après, côte à côte ou avec un curseur, avec l’écart de jours et de poids.

### Détection du relâchement
Une carte « Petit relâchement détecté » s’affiche, avec une de tes notes ou une note de l’app adaptée, quand l’app repère l’un de ces signaux :
- 2 jours sans suivi ;
- un score en baisse ;
- 3 nuits trop courtes ;
- de l’eau sous 60 % de l’objectif 3 jours de suite ;
- 5 jours sans séance ;
- des repas « mauvais » ou « bof » répétés ;
- une énergie ou une humeur basses ;
- un score sous 40 après 20 h.

### Calcul du score (sur 100)
Sommeil 20 · Nutrition 20 · Activité 20 · Mental 15 · Hydratation 10 · Hygiène 10 · Habitudes 5.
Une donnée non renseignée compte 0. Un objectif réglé à 0 est ignoré. Un jour « Repos » prévu compte comme une séance faite. Une journée est **validée à partir de 60** : c’est ce qui fait avancer la série 🔥.

## Lancer l’app

### Sur ordinateur
```bash
npm start            # serveur local sans dépendance → http://localhost:8080
```
(ou n’importe quel serveur statique : `python3 -m http.server 8080`)

### Sur ton téléphone (recommandé)
Pour l’installer comme une vraie app (plein écran, hors ligne), elle doit être servie en **HTTPS**. Deux options gratuites :

1. **Netlify Drop** : va sur <https://app.netlify.com/drop> et glisse le dossier du projet. Tu obtiens une adresse en `https://…netlify.app`.
2. **GitHub Pages** : *Settings → Pages → Deploy from a branch*, puis choisis la branche et le dossier `/ (root)`. Pour un dépôt privé, il faut un compte GitHub payant.

Ensuite, ouvre l’adresse sur ton téléphone :
- **iPhone (Safari)** : bouton Partager → « Sur l’écran d’accueil ».
- **Android (Chrome)** : menu ⋮ → « Installer l’application ».

Au premier lancement, un écran d’accueil te demande ton profil et peut démarrer le programme 90 jours. Pour découvrir les courbes sans attendre, choisis **« Voir la démo »** (10 semaines fictives), puis **Réglages → Tout effacer** pour commencer pour de vrai.

> Quand une nouvelle version est publiée, un bandeau « Nouvelle version installée » propose de recharger.

Sur **Android**, un appui long sur l’icône de l’app propose des raccourcis : +25 cl d’eau, ajouter un repas, commencer la séance du jour, bloc de concentration.

## Tes données
Tout est enregistré dans le stockage local du navigateur, uniquement sur l’appareil. **Exporte une sauvegarde régulièrement** (Réglages → Exporter) : vider les données du navigateur ou changer de téléphone efface tout. L’app te le rappelle au bout de 14 jours sans sauvegarde. L’import restaure une sauvegarde. Un export **CSV** (séparateur « ; », virgule décimale) permet d’ouvrir toutes tes journées dans Excel, Numbers ou Google Sheets.

## Structure

```
index.html              page unique + barre d’onglets
manifest.webmanifest    métadonnées PWA
sw.js                   service worker (cache hors ligne) — incrémente VERSION à chaque mise à jour
css/app.css             styles, thèmes clair et sombre
js/foods.js             base d’aliments (valeurs pour 100 g, portions usuelles)
js/defaults.js          objectifs, niveaux d’activité, programme 90 jours, guide, notes, succès, rappels
js/logic.js             logique pure : scores, séries, calories, tendances, coach, analyses, bilans,
                        succès, zones cardio, fichier agenda — avec un cache activé dans l’app
js/demo.js              générateur de données de démo
js/store.js             persistance (localStorage) et invalidation du cache
js/ui.js                utilitaires d’interface (événements, feuilles, formats)
js/charts.js            graphiques SVG (dessinés à l’approche de l’écran) avec infobulles et tableaux
js/timer.js             minuteur de repos
js/mindtools.js         bloc de concentration et respiration guidée
js/photos.js            photos de progression (IndexedDB), galerie, comparaison
js/views/*.js           écrans : today, sheets (repas/séance), progress, program, motivation,
                        settings, welcome (accueil)
tests/logic.test.js     tests unitaires (node --test)
```

## Tests

```bash
npm test
```

31 tests couvrent les dates, le sommeil, le score, les séries, la force, le relâchement, les notes, les calories, la tendance du poids, le coach, les zones cardio, les analyses, le bilan hebdomadaire, les succès, le fichier agenda, la dette de sommeil, l’export CSV, le cache, la recherche d’aliments et le calcul des apports (avec une vérification de cohérence calories/macros de chaque aliment de la base).

---

Outil de suivi personnel : il ne remplace pas un avis médical.
