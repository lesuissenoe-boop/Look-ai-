# Look AI — suivi quotidien d’optimisation

Application web installable sur téléphone (PWA) pour suivre chaque jour tout ce qui compte pour le corps et le mental : sommeil, nutrition, eau, entraînement, hygiène, concentration. Elle affiche des courbes d’évolution et détecte les relâchements pour te remotiver.

- **Fonctionne hors connexion**, s’installe sur l’écran d’accueil (iPhone et Android).
- **Aucun compte, aucun serveur** : les données restent sur ton appareil (export/import en JSON).
- **Zéro dépendance** : HTML, CSS et JavaScript, sans étape de compilation.

## Ce que l’app suit

| Onglet | Contenu |
|---|---|
| **Aujourd’hui** | Score du jour /100 et 7 piliers. Sommeil (coucher, réveil, qualité /10), eau (+25/50/75 cl), repas (type, heure, aliments rapides avec protéines estimées, qualité 1–5, étiquettes), séances muscu et cardio, pas, routine de soins, deep work / apprentissage / lecture / méditation, humeur, énergie, stress, habitudes, compléments, poids, tour de taille, journal. On peut naviguer dans les jours passés. |
| **Progrès** | Calendrier de régularité, score et moyenne sur 7 jours, comparaison par pilier avec la période précédente, puis des courbes pour le sommeil, l’eau, les protéines, la qualité et le nombre de repas, le volume de muscu, le cardio, les pas, le poids, le tour de taille, le mental et l’hygiène. Progression de force (1RM estimé) et records par exercice. Périodes : 7 j, 30 j, 90 j ou 1 an. |
| **Programme** | Cycle de 90 jours en 3 phases (fondations, progression, performance), avec étapes clés et un bilan « semaine 1 vs aujourd’hui ». On y trouve aussi la semaine type modifiable, les modèles de séance (Push, Pull, Jambes…), la journée type, les 5 priorités et des repères sur la nutrition, les compléments et la santé. |
| **Motivation** | Ton « pourquoi », tes propres notes (épinglables), les signaux de relâchement détectés et une bibliothèque de notes. |
| **Réglages** | Profil, objectifs (tous modifiables), listes personnalisables (soins, habitudes, compléments, exercices), thème clair/sombre, installation, export/import, données de démo. |

### Détection du relâchement

L’app affiche une carte « Petit relâchement détecté » dans l’onglet Aujourd’hui, avec une de tes notes (prioritaires) ou une note de l’app adaptée, quand elle repère :
2 jours sans suivi · score des 3 derniers jours nettement sous la moyenne · 3 nuits trop courtes · eau < 60 % de l’objectif 3 jours de suite · 5 jours sans séance · repas « mauvais / bof » répétés · énergie ou humeur basses · score < 40 après 20 h.

### Musculation

Pour chaque exercice, l’app affiche ta **dernière performance** (« 3 × 8 @ 80 kg ») et pré-remplit les séries en placeholder pour la surcharge progressive. La séance prévue dans ta semaine type se charge en un tap. Quand tu bats un record de 1RM estimé, un 🏆 s’affiche.

### Calcul du score (sur 100)

Sommeil 20 · Nutrition 20 · Activité 20 · Mental 15 · Hydratation 10 · Hygiène 10 · Habitudes 5.
Une donnée non renseignée compte 0. Un objectif réglé à 0 est ignoré. Un jour « Repos » prévu compte comme une séance faite. Une journée est **validée à partir de 60** (c’est ce qui alimente la série 🔥).

## Lancer l’app

### Sur ordinateur
```bash
npm start            # serveur local sans dépendance → http://localhost:8080
```
(ou n’importe quel serveur statique : `python3 -m http.server 8080`)

### Sur ton téléphone (recommandé)
Pour l’installer comme une vraie app (plein écran, hors ligne), elle doit être servie en **HTTPS**. Deux options gratuites :

1. **Netlify Drop** : va sur <https://app.netlify.com/drop> et glisse le dossier du projet. Tu obtiens une adresse en `https://…netlify.app`.
2. **GitHub Pages** : *Settings → Pages → Deploy from a branch*, choisis la branche et le dossier `/ (root)`. Pour un dépôt privé, il faut un compte GitHub payant.

Ensuite, ouvre l’adresse sur ton téléphone :
- **iPhone (Safari)** : bouton Partager → « Sur l’écran d’accueil ».
- **Android (Chrome)** : menu ⋮ → « Installer l’application ».

> Astuce pour tester vite : `npm start` affiche aussi une adresse locale (ex. `http://192.168.1.20:8080`) consultable depuis un téléphone sur le même Wi-Fi. L’app y fonctionne, mais le mode hors ligne et l’installation demandent du HTTPS.

Pour découvrir les courbes sans attendre, utilise **Réglages → Charger des données de démo** (10 semaines fictives), puis **Tout effacer** pour commencer pour de vrai.

## Tes données

Tout est enregistré dans le stockage local du navigateur, uniquement sur l’appareil. **Exporte une sauvegarde régulièrement** (Réglages → Exporter) : vider les données du navigateur ou changer de téléphone efface tout. L’import restaure une sauvegarde.

## Structure

```
index.html              page unique + barre d’onglets
manifest.webmanifest    métadonnées PWA
sw.js                   service worker (cache hors ligne) — incrémente VERSION à chaque mise à jour
css/app.css             styles, thèmes clair et sombre
js/defaults.js          objectifs par défaut, programme 90 jours, guide, notes de motivation
js/logic.js             logique pure : scores, séries, stats, records, détection du relâchement
js/demo.js              générateur de données de démo
js/store.js             persistance (localStorage)
js/ui.js                utilitaires d’interface (événements, feuilles, formats)
js/charts.js            graphiques SVG (courbes, barres, calendrier) avec infobulles et tableaux
js/views/*.js           écrans : today, sheets (repas/séance), progress, program, motivation, settings
tests/logic.test.js     tests unitaires (node --test)
```

## Tests

```bash
npm test
```

---

Outil de suivi personnel : il ne remplace pas un avis médical.
