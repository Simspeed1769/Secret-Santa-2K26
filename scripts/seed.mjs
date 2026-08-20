/**
 * Peuple les émulateurs Firebase : 5 comptes de test + les 24 jours de contenu.
 *
 *   npm run emu      (dans un terminal, à laisser tourner)
 *   npm run seed     (dans un autre)
 *
 * Le script refuse de s'exécuter sur un projet dont l'identifiant ne commence pas
 * par « demo- » : on ne veut pas écraser du contenu réel par accident.
 */

import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID ?? 'demo-secret-santa';

process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';

if (!PROJECT_ID.startsWith('demo-') && process.env.SEED_ALLOW_PROD !== '1') {
  console.error(`Refus de seeder le projet « ${PROJECT_ID} » : il ne ressemble pas à un projet d'émulateur.`);
  console.error('Relancer avec SEED_ALLOW_PROD=1 si c\'est réellement voulu.');
  process.exit(1);
}

const USERS = [
  { email: 'alice@forsides.com', displayName: 'Alice Rousseau', entity: 'FR', equipe: 'Actuariat Paris', admin: true },
  { email: 'bob@forsides.com', displayName: 'Bob Lemaire', entity: 'BE', equipe: 'Bruxelles' },
  { email: 'chloe@forsides.com', displayName: 'Chloé Nguyen', entity: 'LU', equipe: 'Luxembourg' },
  { email: 'david@forsides.com', displayName: 'David Traoré', entity: 'AF', equipe: 'Abidjan' },
  { email: 'eve@forsides.com', displayName: 'Eve Dubois', entity: 'FR', equipe: 'Actuariat Paris' },
];

const PASSWORD = 'noel2026';

/** Le contenu vit ici uniquement pour l'amorçage : l'application, elle, ne le lit
 *  que depuis Firestore (règle 2 de CLAUDE.md). */
const DAYS = [
  {
    day: 1,
    type: 'quiz',
    payload: {
      question: 'En quelle année Forsides a-t-il été fondé ?',
      choices: ['2008', '2012', '2015', '2019'],
      answerIndex: 1,
      explanation:
        'Forsides est né en 2012. Une dizaine de sociétés plus tard, le cabinet est présent en France, en Belgique, au Luxembourg et en Afrique.',
      points: 10,
    },
  },
  {
    day: 2,
    type: 'info',
    payload: {
      title: 'La loi des grands nombres',
      body: "C'est le socle du métier : plus un portefeuille compte d'assurés, plus la sinistralité observée se rapproche de la sinistralité théorique. L'assurance ne supprime pas le hasard, elle le rend prévisible à l'échelle du groupe.",
    },
  },
  {
    day: 3,
    type: 'challenge',
    payload: {
      title: 'Le café inattendu',
      brief: "Écris à un collègue d'une autre entité que la tienne — quelqu'un que tu n'as jamais croisé en réunion — et propose-lui un café, en visio ou en vrai.",
    },
  },
  {
    day: 4,
    type: 'quiz',
    payload: {
      question: 'À partir de combien de personnes la probabilité que deux partagent le même anniversaire dépasse-t-elle 50 % ?',
      choices: ['23', '57', '128', '183'],
      answerIndex: 0,
      explanation:
        "Le paradoxe des anniversaires : 23 personnes suffisent. L'intuition raisonne sur « quelqu'un comme moi », le calcul sur toutes les paires possibles — et il y en a 253.",
      points: 15,
    },
  },
  {
    day: 5,
    type: 'game',
    payload: {
      key: 'mastermind',
      title: 'Mastermind',
      instructions:
        "Une combinaison de quatre pions parmi six couleurs. Les pastilles vous disent ce qui est bien placé, sans dire où.",
      config: { difficulty: 'normal' },
    },
  },
  {
    day: 6,
    type: 'info',
    payload: {
      title: 'Solvabilité II, en une phrase',
      body: "Depuis 2016, un assureur européen doit détenir assez de fonds propres pour survivre à un choc qui n'arriverait qu'une fois tous les 200 ans. Tout le reste — pilier 2, pilier 3, ORSA — découle de cette exigence.",
    },
  },
  {
    day: 7,
    type: 'quiz',
    payload: {
      question: "En France, quelle est aujourd'hui l'espérance de vie à la naissance des femmes, à un an près ?",
      choices: ['79 ans', '82 ans', '85 ans', '88 ans'],
      answerIndex: 2,
      explanation:
        "Environ 85 ans, contre près de 80 ans pour les hommes. Un écart qui se réduit lentement, et que toute table de mortalité doit refléter.",
      points: 10,
    },
  },
  {
    day: 8,
    type: 'challenge',
    payload: {
      title: 'Le plus beau sapin',
      brief: 'Photographie le sapin le plus improbable que tu croises aujourd\'hui — bureau, rue, vitrine — et partage-le sur le canal Noël.',
    },
  },
  {
    day: 9,
    type: 'quiz',
    payload: {
      question: 'Que mesure une table de mortalité prospective ?',
      choices: [
        'La mortalité observée sur une année',
        "L'évolution attendue de la mortalité selon la génération",
        'Le nombre de contrats résiliés',
        'Le coût moyen d\'un sinistre',
      ],
      answerIndex: 1,
      explanation:
        "Une table prospective — TGH/TGF 05, par exemple — dépend de l'année de naissance : elle anticipe le fait qu'une génération vivra plus longtemps que la précédente. Indispensable pour les rentes viagères.",
      points: 15,
    },
  },
  {
    day: 10,
    type: 'info',
    payload: {
      title: 'Quatre pays, une seule équipe',
      body: 'France, Belgique, Luxembourg, Afrique : une dizaine de sociétés, des réglementations différentes, un même métier. Cette diversité est ce qui permet à Forsides de comparer des pratiques que la plupart des cabinets ne voient jamais côte à côte.',
    },
  },
  {
    day: 11,
    type: 'game',
    payload: {
      key: 'calcul-mental',
      title: 'Calcul mental',
      instructions:
        "Soixante secondes de calcul mental. Les bonnes réponses d'affilée font monter le multiplicateur.",
      config: { difficulty: 'normal' },
    },
  },
  {
    day: 12,
    type: 'quiz',
    payload: {
      question: 'Dans quel pays la tradition veut-elle que ce soit une sorcière, la Befana, qui apporte les cadeaux ?',
      choices: ['Espagne', 'Italie', 'Pologne', 'Grèce'],
      answerIndex: 1,
      explanation: "En Italie, la Befana passe dans la nuit du 5 au 6 janvier, à l'Épiphanie. Charbon pour les enfants turbulents.",
      points: 10,
    },
  },
  {
    day: 13,
    type: 'info',
    payload: {
      title: 'La provision mathématique',
      body: "C'est la dette de l'assureur envers ses assurés : la valeur actuelle probable des engagements futurs, diminuée de celle des primes à venir. Tout le bilan d'un assureur vie tient dans cette différence.",
    },
  },
  {
    day: 14,
    type: 'challenge',
    payload: {
      title: 'Transmettre',
      brief: "Explique ton métier en trois phrases à quelqu'un qui n'y connaît rien — un proche, un enfant, un ami. Si tu y arrives, tu le maîtrises vraiment.",
    },
  },
  {
    day: 15,
    type: 'quiz',
    payload: {
      question: "Quand un assureur baisse son taux technique, qu'est-ce que cela implique ?",
      choices: [
        'Il provisionne davantage aujourd\'hui',
        'Il provisionne moins aujourd\'hui',
        'Cela ne change pas ses provisions',
        'Ses primes augmentent mécaniquement',
      ],
      answerIndex: 0,
      explanation:
        'Un taux d\'actualisation plus faible donne une valeur actuelle plus élevée : il faut donc mettre plus d\'argent de côté aujourd\'hui pour le même engagement futur.',
      points: 20,
    },
  },
  {
    day: 16,
    type: 'game',
    payload: {
      key: 'sudoku',
      title: 'Sudoku six par six',
      instructions:
        'Chaque chiffre de 1 à 6 une seule fois par ligne, par colonne et par région. Les notes sont là pour les hésitations.',
      config: { difficulty: 'normal' },
    },
  },
  {
    day: 17,
    type: 'info',
    payload: {
      title: 'IFRS 17, le grand chantier',
      body: "Entrée en vigueur en 2023, la norme impose de valoriser les contrats d'assurance au plus près de la réalité économique, contrat par contrat, avec une marge de service dégagée sur toute la durée. Elle a mobilisé des équipes entières pendant cinq ans.",
    },
  },
  {
    day: 18,
    type: 'quiz',
    payload: {
      question: 'Combien de collaborateurs travaillent aujourd\'hui chez Forsides, à quelques dizaines près ?',
      choices: ['150', '250', '400', '700'],
      answerIndex: 2,
      explanation: 'Environ 400 personnes, réparties entre la France, la Belgique, le Luxembourg et l\'Afrique.',
      points: 10,
    },
  },
  {
    day: 19,
    type: 'challenge',
    payload: {
      title: 'Une recommandation',
      brief: 'Partage un livre, un podcast ou un article qui a changé ta façon de travailler. Une phrase pour dire pourquoi suffit.',
    },
  },
  {
    day: 20,
    type: 'quiz',
    payload: {
      question: 'À quoi sert une simulation de Monte-Carlo en actuariat ?',
      choices: [
        'À calculer une moyenne plus vite',
        'À estimer une distribution quand la formule fermée n\'existe pas',
        'À vérifier la conformité RGPD',
        'À corriger les erreurs de saisie',
      ],
      answerIndex: 1,
      explanation:
        "On tire des dizaines de milliers de scénarios aléatoires pour reconstituer la distribution d'un résultat trop complexe pour être calculé analytiquement. C'est le couteau suisse du modélisateur.",
      points: 15,
    },
  },
  {
    day: 21,
    type: 'info',
    payload: {
      title: "L'ORSA, ou l'art de se projeter",
      body: "Own Risk and Solvency Assessment : chaque assureur doit démontrer, chaque année, qu'il resterait solvable dans ses propres scénarios adverses. Ce n'est pas un exercice réglementaire de plus — c'est le seul document où l'assureur parle de ses risques avec ses mots.",
    },
  },
  {
    day: 22,
    type: 'game',
    payload: {
      key: 'estimation',
      title: "L'ordre de grandeur",
      instructions:
        "Six questions chiffrées. On ne vous demande pas la réponse exacte, on vous demande de tomber près — et c'est la proximité qui compte.",
      config: { difficulty: 'normal' },
    },
  },
  {
    day: 23,
    type: 'quiz',
    payload: {
      question: 'Qu\'est-ce qu\'un traité de réassurance en excédent de sinistre ?',
      choices: [
        'Le réassureur prend une part fixe de chaque sinistre',
        'Le réassureur intervient au-delà d\'un seuil, sinistre par sinistre',
        'Le réassureur reprend tout le portefeuille',
        'L\'assuré paie une franchise plus élevée',
      ],
      answerIndex: 1,
      explanation:
        "En excess of loss, le réassureur ne paie qu'au-dessus d'une priorité, et dans la limite d'une portée. C'est la protection classique contre les sinistres extrêmes.",
      points: 20,
    },
  },
  {
    day: 24,
    type: 'info',
    payload: {
      title: 'Joyeux Noël',
      body: "Vingt-quatre portes, vingt-quatre occasions d'apprendre quelque chose ou de faire un pas vers un collègue. Merci d'avoir joué le jeu. Toute l'équipe Forsides vous souhaite de très belles fêtes.",
    },
  },
];

async function main() {
  initializeApp({ projectId: PROJECT_ID });
  const auth = getAuth();
  const db = getFirestore();

  console.log(`Projet : ${PROJECT_ID}`);
  console.log(`Auth   : ${process.env.FIREBASE_AUTH_EMULATOR_HOST}`);
  console.log(`Store  : ${process.env.FIRESTORE_EMULATOR_HOST}\n`);

  for (const user of USERS) {
    let uid;
    try {
      const existing = await auth.getUserByEmail(user.email);
      uid = existing.uid;
      await auth.updateUser(uid, { password: PASSWORD, displayName: user.displayName });
    } catch {
      const created = await auth.createUser({
        email: user.email,
        password: PASSWORD,
        displayName: user.displayName,
        emailVerified: true,
      });
      uid = created.uid;
    }

    // L'administration passe par une revendication signée dans le jeton, jamais
    // par un champ Firestore que le client pourrait lire et croire modifiable.
    await auth.setCustomUserClaims(uid, user.admin ? { admin: true } : {});

    await db.collection('users').doc(uid).set(
      { displayName: user.displayName, entity: user.entity, equipe: user.equipe },
      { merge: true },
    );
    console.log(`  utilisateur  ${user.email.padEnd(22)} ${user.equipe}${user.admin ? '  · administrateur' : ''}`);
  }

  const batch = db.batch();
  for (const entry of DAYS) {
    batch.set(db.collection('days').doc(String(entry.day)), entry);
  }
  await batch.commit();
  console.log(`\n  contenu      ${DAYS.length} jours écrits dans days/`);

  console.log(`\nTerminé. Mot de passe de tous les comptes : ${PASSWORD}`);
  process.exit(0);
}

main().catch((error) => {
  console.error('\nÉchec du seed :', error.message);
  console.error('Les émulateurs sont-ils démarrés ? (npm run emu)');
  process.exit(1);
});
