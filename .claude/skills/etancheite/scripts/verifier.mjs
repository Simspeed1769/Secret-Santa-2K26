/**
 * Procédure d'étanchéité — rejouée telle quelle, sans interprétation.
 *
 *   node .claude/skills/etancheite/scripts/verifier.mjs
 *
 * Prérequis : émulateurs + seed + serveur (npm run emu / seed / dev), et un
 * `npm run build` récent pour la partie « bundle de production ».
 *
 * Sortie : un tableau de verdicts, et un code de sortie non nul si un seul échoue.
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.env.BASE ?? 'http://localhost:3000';
const AUTH =
  'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key';
const COMPTE = { email: 'david@forsides.com', password: 'noel2026' };
/** Un compte porteur de la revendication d'administrateur, pour vérifier que la
 *  porte s'ouvre bien à ceux qui ont la clé — et à eux seuls. */
const ADMIN = { email: 'alice@forsides.com', password: 'noel2026' };

/** Date simulée : un 20 décembre place 20 dans le passé et 23 dans le futur. */
const COOKIE = 'dev_date=2026-12-20';
const JOUR_OUVERT = 20; // quiz
const JOUR_JEU = 5; // jeu, dont la solution vit dans config
const JOUR_FUTUR = 23;

const resultats = [];
const note = (quoi, ok, detail) => resultats.push({ quoi, ok, detail });

async function jeton(compte = COMPTE) {
  const r = await fetch(AUTH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...compte, returnSecureToken: true }),
  });
  if (!r.ok) throw new Error(`émulateur Auth injoignable (${r.status})`);
  return (await r.json()).idToken;
}

async function main() {
  let token;
  try {
    token = await jeton();
  } catch (e) {
    console.error(`\nImpossible de démarrer : ${e.message}`);
    console.error('Les émulateurs tournent-ils ? (npm run emu, puis npm run seed)\n');
    process.exit(2);
  }

  const auth = { Authorization: `Bearer ${token}`, Cookie: COOKIE };
  const json = { 'Content-Type': 'application/json' };

  /* --------------------------------------------------- statuts et verrous --- */

  const liste = await fetch(`${BASE}/api/days`, { headers: auth });
  const listeTexte = await liste.text();
  note(
    '/api/days ne livre que des statuts',
    liste.ok && !/"(type|payload|question|title|body|brief)"/.test(listeTexte),
    liste.ok ? 'ni type, ni payload' : `HTTP ${liste.status}`,
  );

  const futur = await fetch(`${BASE}/api/days/${JOUR_FUTUR}`, { headers: auth });
  const futurTexte = await futur.text();
  note(
    `jour futur (${JOUR_FUTUR}) : 403 et zéro octet de contenu`,
    futur.status === 403 && futurTexte.trim() === '{"error":"locked"}',
    `HTTP ${futur.status} · ${futurTexte.slice(0, 40)}`,
  );

  const sansJeton = await fetch(`${BASE}/api/days/${JOUR_OUVERT}`, { headers: { Cookie: COOKIE } });
  note('sans jeton : 401', sansJeton.status === 401, `HTTP ${sansJeton.status}`);

  const sansCookie = await fetch(`${BASE}/api/days/6`, {
    headers: { Authorization: auth.Authorization },
  });
  note(
    'date réelle : les jours de décembre restent fermés',
    sansCookie.status === 403,
    `HTTP ${sansCookie.status}`,
  );

  /* ------------------------------------------------------------- solutions --- */

  const quiz = await fetch(`${BASE}/api/days/${JOUR_OUVERT}`, { headers: auth });
  const quizTexte = await quiz.text();
  note(
    'contenu de quiz sans answerIndex ni explanation',
    !/answerIndex|explanation/.test(quizTexte),
    quiz.ok ? 'expurgé' : `HTTP ${quiz.status}`,
  );

  const jeu = await fetch(`${BASE}/api/days/${JOUR_JEU}`, { headers: auth });
  const jeuTexte = await jeu.text();
  note(
    'contenu de jeu sans config.answer',
    !/"(answer|solution)"/.test(jeuTexte),
    jeu.ok ? 'expurgé' : `HTTP ${jeu.status}`,
  );

  /* ---------------------------------------------------- correction serveur --- */

  const premiere = await fetch(`${BASE}/api/days/${JOUR_OUVERT}/answer`, {
    method: 'POST',
    headers: { ...auth, ...json },
    body: JSON.stringify({ choice: 0 }),
  });
  const v1 = await premiere.json();

  const seconde = await fetch(`${BASE}/api/days/${JOUR_OUVERT}/answer`, {
    method: 'POST',
    headers: { ...auth, ...json },
    body: JSON.stringify({ choice: v1.answerIndex }),
  });
  const v2 = await seconde.json();
  note(
    'une case ne se répond qu\'une fois',
    v2.score === v1.score && v2.correct === v1.correct,
    `1er verdict conservé (score ${v1.score})`,
  );

  const horsBornes = await fetch(`${BASE}/api/days/${JOUR_OUVERT}/answer`, {
    method: 'POST',
    headers: { ...auth, ...json },
    body: JSON.stringify({ choice: 99 }),
  });
  note('choix hors bornes rejeté', horsBornes.status === 400, `HTTP ${horsBornes.status}`);

  const answerFutur = await fetch(`${BASE}/api/days/${JOUR_FUTUR}/answer`, {
    method: 'POST',
    headers: { ...auth, ...json },
    body: JSON.stringify({ choice: 0 }),
  });
  note('correction refusée sur un jour futur', answerFutur.status === 403, `HTTP ${answerFutur.status}`);

  /* ------------------------------------------------------------ score borné --- */

  const triche = await fetch(`${BASE}/api/days/11/complete`, {
    method: 'POST',
    headers: { Authorization: auth.Authorization, Cookie: 'dev_date=2026-12-11', ...json },
    body: JSON.stringify({ score: 999 }),
  });
  const scoreTriche = (await triche.json()).score;
  note('score client 999 borné à 100', scoreTriche === 100, `score enregistré : ${scoreTriche}`);

  /* --------------------------------------------------------------- en-têtes --- */

  const cache = quiz.headers.get('cache-control') ?? '';
  note('en-têtes no-store sur /api', /no-store/.test(cache), cache || 'absent');

  /* --------------------------------------------- administration et classement --- */

  const admin = await jeton(ADMIN);
  const enAdmin = { Authorization: `Bearer ${admin}` };

  const adminOuvert = await fetch(`${BASE}/api/admin/days`, { headers: enAdmin });
  note("l'administrateur accède à la saisie", adminOuvert.status === 200, `HTTP ${adminOuvert.status}`);

  const adminFerme = await fetch(`${BASE}/api/admin/days`, {
    headers: { Authorization: auth.Authorization },
  });
  note('saisie fermée à un joueur ordinaire', adminFerme.status === 404, `HTTP ${adminFerme.status}`);

  const adminEcriture = await fetch(`${BASE}/api/admin/days`, {
    method: 'PUT',
    headers: { Authorization: auth.Authorization, ...json },
    body: JSON.stringify({ day: 1, type: 'info', payload: { title: 'x', body: 'x' } }),
  });
  note('écriture de contenu refusée à un joueur ordinaire', adminEcriture.status === 404, `HTTP ${adminEcriture.status}`);

  const classementSansJeton = await fetch(`${BASE}/api/classement`);
  note('classement fermé sans jeton', classementSansJeton.status === 401, `HTTP ${classementSansJeton.status}`);

  const progressionSansJeton = await fetch(`${BASE}/api/progression`);
  note('progression fermée sans jeton', progressionSansJeton.status === 401, `HTTP ${progressionSansJeton.status}`);

  /* ---------------------------------------------------- bundle de production --- */

  const statique = join('.next', 'static');
  if (!existsSync(statique)) {
    note('bundle de production', false, 'absent — lancer npm run build');
  } else {
    const fichiers = [];
    (function parcourir(dossier) {
      for (const entree of readdirSync(dossier)) {
        const chemin = join(dossier, entree);
        if (statSync(chemin).isDirectory()) parcourir(chemin);
        else if (/\.(js|css|map)$/.test(entree)) fichiers.push(chemin);
      }
    })(statique);

    const contenu = fichiers.map((f) => readFileSync(f, 'utf8')).join('\n');

    // Le motif est cherché en tant que *valeur*, pas en tant qu'identifiant :
    // `verdict.answerIndex` est une lecture légitime de la réponse serveur.
    const fouilles = [
      ['comptes de test', /noel2026|alice@forsides|@forsides\.com/],
      ['panneau de dev', /Panneau de dev|dev_date|Faire passer le traîneau/],
      ['solutions de quiz', /couteau suisse du modélisateur|Befana|paradoxe des anniversaires/],
      ['solutions de jeu', /"CALENDRIER"|answer:\s*'CALENDRIER'/],
      ['clé privée de compte de service', /BEGIN PRIVATE KEY|private_key|FIREBASE_SERVICE_ACCOUNT/],
    ];

    for (const [quoi, motif] of fouilles) {
      note(`bundle client sans ${quoi}`, !motif.test(contenu), motif.test(contenu) ? 'TROUVÉ' : 'absent');
    }
    note(
      'bundle client : nombre de fichiers inspectés',
      true,
      `${fichiers.length} fichiers`,
    );
  }

  /* ----------------------------------------------------------------- rendu --- */

  const largeur = Math.max(...resultats.map((r) => r.quoi.length));
  console.log('');
  console.log(`| ${'Contrôle'.padEnd(largeur)} | Verdict | Détail`);
  console.log(`|${'-'.repeat(largeur + 2)}|---------|--------`);
  for (const r of resultats) {
    console.log(`| ${r.quoi.padEnd(largeur)} | ${r.ok ? '  ok   ' : ' ÉCHEC '} | ${r.detail}`);
  }

  const echecs = resultats.filter((r) => !r.ok).length;
  console.log('');
  console.log(echecs === 0 ? 'Étanche.' : `${echecs} contrôle(s) en échec.`);
  process.exit(echecs === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
