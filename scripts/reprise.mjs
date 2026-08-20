/** Reprise du contenu de l'édition précédente.
 *
 *  Lit `data/ancien-contenu.json` (extrait de l'ancien `Calendar.js`) et le traduit
 *  dans le schéma Firestore de cette édition. On ne réinvente rien : chaque jour
 *  garde ses diapositives, dans le même ordre, avec les mêmes questions et les
 *  mêmes visuels. Seuls les noms de types changent, pour parler notre langue.
 *
 *  Écrit `data/jours.json`, consommé par `scripts/seed.mjs`.
 *
 *      node scripts/reprise.mjs
 */

import { readFileSync, writeFileSync } from 'node:fs';

const ancien = JSON.parse(readFileSync('data/ancien-contenu.json', 'utf8'));

/** Ancien nom de jeu → clé de notre catalogue (lib/games/registry.ts). */
const JEUX = {
  wordle: 'wordle',
  sudoku: 'sudoku',
  memory: 'memory',
  mastermind: 'mastermind',
  mastermind2: 'mastermind',
  CalculMental: 'calcul-mental',
  CalculMental2: 'calcul-mental',
};

/** Titre de chaque journée. L'ancien code n'en portait aucun — les visuels
 *  faisaient office de titre. Il en faut un pour l'administration et pour
 *  l'accessibilité, alors on le tire de ce que la journée contient réellement. */
const TITRES = {
  1: 'Ouverture',
  2: 'Assurances insolites',
  3: 'Wordle actuariel',
  4: 'Sujet métier',
  5: 'Mastermind',
  6: 'Le défi du jour',
  7: 'Quiz du cabinet',
  8: 'Nos locaux',
  9: 'Quiz assurance',
  10: 'Engagement RSE',
  11: 'Nos métiers',
  12: 'Sudoku',
  13: 'Paroles de consultants',
  14: 'Vrai visuel ou IA ?',
  15: 'Actualité Forsides',
  16: 'Rencontre',
  17: 'Memory',
  18: 'Le groupe',
  19: 'Calcul mental',
  20: 'Coulisses',
  21: 'Quiz de décembre',
  22: 'Rétrospective',
  23: 'Le grand défi',
  24: 'Joyeux Noël',
};

/** Traduit une diapositive de l'ancien format vers le nôtre. */
function convertir(s) {
  switch (s.type) {
    case 'image':
      return { type: 'image', image: s.image };

    case 'video':
      return { type: 'video', url: s.url };

    case 'boostSlide':
      // L'ancien code doublait la mise, sans que le facteur soit paramétrable.
      return { type: 'boost', image: s.image, multiplicateur: 2 };

    case 'poll':
      return {
        type: 'poll',
        image: s.image,
        question: s.question.trim(),
        options: s.options,
        correctIndex: s.correctIndex,
        points: s.points ?? 4,
      };

    case 'image_quizz':
      // Même mécanique, mais les réponses sont des visuels. On les range à part
      // pour que `options` reste une liste de libellés dans tous les cas.
      return {
        type: 'poll',
        question: s.question.trim(),
        options: s.options.map((o) => o.text),
        visuels: s.options.map((o) => o.image),
        correctIndex: s.correctIndex,
        points: s.points ?? 10,
      };

    case 'img_lien':
      return {
        type: 'lien',
        image: s.image,
        vignette: s.imageUrl,
        url: s.linkUrl,
      };

    case 'jumpChoice':
      return {
        type: 'choix',
        image: s.image?.startsWith('/') ? s.image : `/${s.image}`,
        title: s.title,
        multiplicateur: s.scoreMultiplier,
        options: s.options.map((o) => ({ label: o.label, vers: o.goto })),
      };

    default: {
      const key = JEUX[s.type];
      if (!key) throw new Error(`Type de diapositive inconnu : ${s.type}`);
      const config = {};
      // Les données de jeu portées par l'ancien contenu : mots du wordle, grilles
      // de sudoku. Elles seront expurgées avant tout envoi au navigateur.
      if (s.mot) config.mots = s.mot;
      // Firestore refuse un tableau directement imbriqué dans un tableau. Une
      // grille 6 × 6 devient donc une chaîne de trente-six chiffres, lue ligne
      // par ligne — plus compacte, et transportable telle quelle.
      if (s.grille) config.grilles = s.grille.map((g) => g.flat().join(''));
      return {
        type: 'jeu',
        key,
        image: s.image,
        ...(Object.keys(config).length ? { config } : {}),
      };
    }
  }
}

const jours = ancien.map(({ jour, slides }) => ({
  day: jour,
  type: 'story',
  payload: {
    title: TITRES[jour] ?? `Jour ${jour}`,
    slides: slides.map(convertir),
  },
}));

writeFileSync('data/jours.json', JSON.stringify(jours, null, 2), 'utf8');

const compte = {};
for (const j of jours) for (const s of j.payload.slides) compte[s.type] = (compte[s.type] || 0) + 1;

console.log(`${jours.length} jours écrits dans data/jours.json`);
console.log(`${Object.values(compte).reduce((a, b) => a + b, 0)} diapositives :`);
for (const [t, n] of Object.entries(compte).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${t.padEnd(8)} ${n}`);
}

const jeux = new Set();
for (const j of jours) for (const s of j.payload.slides) if (s.type === 'jeu') jeux.add(s.key);
console.log(`\nJeux appelés : ${[...jeux].sort().join(', ')}`);
