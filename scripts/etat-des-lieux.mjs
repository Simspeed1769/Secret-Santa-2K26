/** L'état des lieux, en Word.
 *
 *  Ce document est écrit pour être lu par **quelqu'un qui n'a pas le dépôt sous la
 *  main** — typiquement une autre IA à qui l'on demande un avis de direction
 *  artistique. Il doit donc se suffire à lui-même : pas de « voir le fichier X »,
 *  mais ce que le fichier X fait et pourquoi.
 *
 *  Il est généré, jamais écrit à la main : un état des lieux rédigé une fois
 *  devient faux à la première modification. Les chiffres de volumétrie sont
 *  mesurés à l'exécution.
 *
 *      node scripts/etat-des-lieux.mjs
 */

import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

/* ------------------------------------------------------------- mesures --- */

const CODE = ['.ts', '.tsx', '.mjs', '.css'];

function parcourir(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) parcourir(p, out);
    else out.push(p);
  }
  return out;
}

function mesurer(dir) {
  const fichiers = parcourir(dir).filter((f) => CODE.includes(extname(f)));
  const lignes = fichiers.reduce((t, f) => t + readFileSync(f, 'utf8').split('\n').length, 0);
  return { fichiers: fichiers.length, lignes };
}

function poids(dir) {
  const octets = parcourir(dir).reduce((t, f) => t + statSync(f).size, 0);
  return octets > 1024 * 1024 ? `${(octets / 1024 / 1024).toFixed(1)} Mo` : `${Math.round(octets / 1024)} ko`;
}

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const jours = JSON.parse(readFileSync('data/jours.json', 'utf8'));

/* --------------------------------------------------------- typographie --- */

const OR = 'B08A3E';
const ROUGE = 'B4231C';
const GRIS = '595959';

const titre = (texte, niveau = HeadingLevel.HEADING_1) =>
  new Paragraph({
    heading: niveau,
    spacing: { before: 320, after: 160 },
    children: [new TextRun({ text: texte, color: niveau === HeadingLevel.HEADING_1 ? ROUGE : '333333' })],
  });

const p = (texte, options = {}) =>
  new Paragraph({
    spacing: { after: 120, line: 280 },
    children: [new TextRun({ text: texte, ...options })],
  });

/** Un paragraphe où l'on peut mettre du gras au milieu : `riche(['normal ', ['gras', true]])`. */
const riche = (morceaux) =>
  new Paragraph({
    spacing: { after: 120, line: 280 },
    children: morceaux.map((m) =>
      Array.isArray(m) ? new TextRun({ text: m[0], bold: true }) : new TextRun({ text: m }),
    ),
  });

const puce = (texte) =>
  new Paragraph({ text: texte, bullet: { level: 0 }, spacing: { after: 80, line: 280 } });

const code = (texte) =>
  new Paragraph({
    spacing: { after: 100 },
    shading: { type: ShadingType.CLEAR, fill: 'F4F1EC' },
    children: [new TextRun({ text: texte, font: 'Consolas', size: 18 })],
  });

const note = (texte) =>
  new Paragraph({
    spacing: { after: 160, line: 280 },
    border: { left: { style: BorderStyle.SINGLE, size: 12, color: OR, space: 10 } },
    indent: { left: 180 },
    children: [new TextRun({ text: texte, italics: true, color: GRIS })],
  });

function tableau(entetes, lignes) {
  const cellule = (texte, gras = false, fond) =>
    new TableCell({
      shading: fond ? { type: ShadingType.CLEAR, fill: fond } : undefined,
      margins: { top: 70, bottom: 70, left: 110, right: 110 },
      children: [
        new Paragraph({ children: [new TextRun({ text: String(texte), bold: gras, size: 19 })] }),
      ],
    });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: entetes.map((h) => cellule(h, true, 'F0E6D6')),
      }),
      ...lignes.map((l) => new TableRow({ children: l.map((c) => cellule(c)) })),
    ],
  });
}

/* ------------------------------------------------------------ contenu --- */

const enfants = [];

/* ---- garde ---- */
enfants.push(
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 1400, after: 60 },
    children: [new TextRun({ text: 'SECRET FORSIDES', bold: true, size: 56, color: ROUGE })],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 500 },
    children: [
      new TextRun({ text: "Calendrier de l'Avent — état des lieux complet", size: 26, color: GRIS }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 1000 },
    children: [
      new TextRun({
        text: `Document généré le ${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`,
        size: 20,
        color: GRIS,
      }),
    ],
  }),
);

enfants.push(
  note(
    "Ce document s'adresse à un lecteur qui n'a pas le code sous les yeux. Il décrit ce " +
      'qui existe, comment c\'est construit, et pourquoi les choix ont été faits ainsi. ' +
      'La demande adressée au lecteur est au dernier chapitre.',
  ),
);

/* ---- 1. le produit ---- */
enfants.push(titre('1. Ce qu’est le produit'));
enfants.push(
  riche([
    'Un calendrier de l’Avent web, ',
    ['mobile d’abord', true],
    ', pour ',
    ['Forsides', true],
    ', cabinet de conseil en actuariat indépendant fondé en 2012 (France, Belgique, Luxembourg, Afrique). ' +
      'Vingt-quatre portes, une par jour de décembre, chacune portant un jeu, un quiz, un sujet métier ou une actualité du cabinet.',
  ]),
);
enfants.push(
  riche([
    'Le public est double, et c’est ce qui fixe la barre : environ ',
    ['soixante-dix collaborateurs', true],
    ' et ',
    ['des clients', true],
    ' — assureurs, mutuelles, banques. C’est donc autant une vitrine de marque qu’un jeu. ' +
      'Rien de puéril, aucun bug visible, un ton tenu.',
  ]),
);
enfants.push(
  p(
    'Une édition précédente a existé (décembre 2024), construite en React 18 + Flask. ' +
      'Son contenu — cent vingt diapositives réparties sur vingt-quatre jours — a été repris ' +
      'intégralement dans la nouvelle version. C’est un point important : les collaborateurs ' +
      'reconnaissent ces visuels, et l’objectif n’est pas de les remplacer mais de les servir mieux.',
  ),
);

enfants.push(titre('L’intention', HeadingLevel.HEADING_2));
enfants.push(
  note(
    'L’objectif du projet est une sensation, pas une fonctionnalité. Chaque animation, chaque ' +
      'son, chaque transition doit donner envie de revenir le lendemain. Quand un arbitrage se ' +
      'présente entre « simple » et « mémorable », on choisit mémorable.',
  ),
);

/* ---- 2. la pile ---- */
enfants.push(titre('2. La pile technique'));
enfants.push(
  tableau(
    ['Couche', 'Choix', 'Version'],
    [
      ['Framework', 'Next.js — App Router, Turbopack', pkg.dependencies.next],
      ['Rendu', 'React', pkg.dependencies.react],
      ['Langage', 'TypeScript, mode strict', pkg.devDependencies.typescript],
      ['Styles', 'Tailwind — tokens CSS-first via @theme', pkg.devDependencies.tailwindcss],
      ['Animation', 'Motion (ex Framer Motion)', pkg.dependencies.motion],
      ['Authentification', 'Firebase Auth', pkg.dependencies.firebase],
      ['Base de données', 'Cloud Firestore', pkg.dependencies.firebase],
      ['Accès serveur', 'Firebase Admin SDK', pkg.dependencies['firebase-admin']],
      ['Son (fichiers)', 'Howler — surcouche optionnelle', pkg.dependencies.howler],
      ['Son (synthèse)', 'WebAudio, moteur maison, zéro fichier', '—'],
      ['Tests visuels', 'Playwright, viewport 390 × 844', pkg.devDependencies.playwright],
      ['Hébergement', 'Vercel (prévu, non déployé)', '—'],
    ],
  ),
);
enfants.push(new Paragraph({ text: '', spacing: { after: 160 } }));
enfants.push(
  p(
    'Aucune dépendance d’interface tierce : pas de bibliothèque de composants, pas de moteur ' +
      'de particules, pas de bibliothèque de graphiques. Tout ce qui est visible a été écrit ' +
      'pour ce projet.',
  ),
);

/* ---- 3. architecture ---- */
enfants.push(titre('3. L’architecture, et où passe la frontière'));
enfants.push(
  riche([
    'Point à comprendre d’emblée : ',
    ['ce projet n’a pas de dossier « backend » et de dossier « frontend »', true],
    '. Next.js ne fonctionne pas ainsi. Le serveur et le client vivent dans la même arborescence, ' +
      'et la frontière est marquée par le code lui-même, pas par les répertoires.',
  ]),
);
enfants.push(titre('Ce qui est serveur', HeadingLevel.HEADING_2));
enfants.push(puce('app/api/**/route.ts — les neuf routes HTTP. Elles seules parlent à Firestore.'));
enfants.push(
  puce(
    'lib/server/** — la logique de confiance : horloge, session, expurgation des solutions, ' +
      'calcul de la progression. Chaque fichier commence par import \'server-only\', ce qui fait ' +
      'échouer la compilation si un composant client tente de l’importer.',
  ),
);
enfants.push(titre('Ce qui est client', HeadingLevel.HEADING_2));
enfants.push(puce('components/** — tout le visible. Composants serveur par défaut, \'use client\' seulement là où il y a état, effet ou animation.'));
enfants.push(puce('lib/ (hors server/) — audio, mouvement, vent, lumière, inclinaison, boucle d’animation.'));
enfants.push(puce('public/** — polices auto-hébergées, images des journées, motifs découpés, service worker.'));

enfants.push(titre('Le chemin d’une donnée', HeadingLevel.HEADING_2));
enfants.push(code('navigateur → GET /api/days → getSessionUser() → getServerClock() → Firestore (Admin SDK) → statuts seuls'));
enfants.push(
  p(
    'La réponse de /api/days ne contient que vingt-quatre statuts : verrouillé, aujourd’hui, ' +
      'ouvert, et un booléen « terminé ». Ni type, ni titre, ni contenu. Un jour futur ne révèle ' +
      'même pas sa nature.',
  ),
);
enfants.push(code('ouverture d’une porte → GET /api/days/[jour] → refus 403 si le jour est futur → redact() → contenu sans solution'));

/* ---- 4. les règles ---- */
enfants.push(titre('4. Les huit règles non négociables'));
enfants.push(
  p(
    'Elles sont inscrites dans CLAUDE.md, le contrat du projet, et elles ont toutes une raison ' +
      'concrète. Elles priment sur toute considération esthétique.',
  ),
);
enfants.push(
  tableau(
    ['#', 'Règle', 'Pourquoi'],
    [
      ['1', 'La date fait autorité côté serveur', 'Le contenu d’un jour futur ne doit jamais atteindre le navigateur — ni en API, ni en HTML, ni « masqué en CSS »'],
      ['2', 'Le contenu vit dans Firestore', 'Jamais en dur dans le code : on prépare le 24 décembre en novembre, sans redéployer'],
      ['3', 'Une solution ne quitte jamais le serveur', 'Sinon il suffit d’ouvrir l’inspecteur pour connaître la réponse avant de cliquer'],
      ['4', 'On n’anime que transform et opacity', 'Tout le reste déclenche une recomposition. Une seule exception tolérée : le tracé de l’anneau à l’intro'],
      ['5', 'prefers-reduced-motion respecté partout', 'Via le hook de Motion, jamais par une media query isolée'],
      ['6', 'Le son est optionnel et persistant', 'Bouton mute toujours accessible, AudioContext créé au premier geste seulement'],
      ['7', 'Aucune authentification réelle en dev', 'Les émulateurs Firebase, toujours. Le préfixe demo- garantit qu’aucun vrai backend n’est joint'],
      ['8', 'Le panneau de dev n’existe pas en production', 'Condition statique sur NODE_ENV, donc éliminée du bundle'],
    ],
  ),
);
enfants.push(new Paragraph({ text: '', spacing: { after: 160 } }));
enfants.push(
  note(
    'Ces règles sont vérifiées automatiquement par une procédure de vingt-deux contrôles ' +
      '(compétence « etancheite » du projet) : jour futur en 403 avec zéro octet de contenu, ' +
      'quiz servi sans sa réponse, score client 999 borné à 100, bundle de production exempt de ' +
      'comptes de test et de clés privées. Tous au vert au moment de la rédaction.',
  ),
);

/* ---- 5. carte des fichiers ---- */
enfants.push(titre('5. La carte du dépôt'));
const m = { app: mesurer('app'), components: mesurer('components'), lib: mesurer('lib'), scripts: mesurer('scripts') };
enfants.push(
  tableau(
    ['Dossier', 'Rôle', 'Fichiers', 'Lignes'],
    [
      ['app/', 'Routes API, page orchestratrice, écran d’administration, styles globaux', m.app.fichiers, m.app.lignes],
      ['components/', 'Toute l’interface, répartie en onze familles', m.components.fichiers, m.components.lignes],
      ['lib/', 'Logique partagée et logique serveur', m.lib.fichiers, m.lib.lignes],
      ['scripts/', 'Outillage : amorçage, captures, découpe d’images, reprise du contenu', m.scripts.fichiers, m.scripts.lignes],
      ['public/', `Polices, visuels des journées, motifs — ${poids('public')}`, '—', '—'],
    ],
  ),
);
enfants.push(new Paragraph({ text: '', spacing: { after: 200 } }));

enfants.push(titre('Les onze familles de composants', HeadingLevel.HEADING_2));
enfants.push(
  tableau(
    ['Famille', 'Ce qu’elle contient'],
    [
      ['intro/', 'La séquence d’ouverture : l’anneau se trace en boucle, l’anneau plein prend le relais, le bonnet tombe dessus'],
      ['accueil/', 'La page d’arrivée défilante : logo, compte à rebours, connexion, puis principe, lots, équipes, marques'],
      ['auth/', 'Fournisseur de session et carte de connexion à trois vues (connexion, oubli, confirmation)'],
      ['calendar/', 'Le sentier : géométrie du serpentin, ruban de neige, guirlande, motifs, portes, feuille de contenu'],
      ['content/', 'Aiguillage par type de contenu, lecteur de story, carte de quiz, hôte des jeux'],
      ['games/', 'Les jeux, isolés derrière un contrat de quatre entrées'],
      ['fx/', 'Le décor : neige, foyer, lune, aurore, étoiles filantes, traîneau, particules d’or'],
      ['finale/', 'La séquence du 24 décembre'],
      ['progression/', 'La feuille « votre parcours » : points, série, badges, classements'],
      ['admin/', 'Le choix du jour, réservé aux administrateurs'],
      ['ui/', 'Colonne unique, bouton de son, panneau de développement, service worker'],
    ],
  ),
);

/* ---- 6. design ---- */
enfants.push(titre('6. Le système de design'));
enfants.push(
  riche([
    'Le principe fondateur : ',
    ['le rouge de la marque est le rouge de Noël', true],
    '. Toute la palette est bâtie dessus. Forsides n’est pas décoré de Noël, il en est fait. ' +
      'Aucun vert décoratif n’est autorisé.',
  ]),
);
enfants.push(
  tableau(
    ['Token', 'Valeur', 'Usage'],
    [
      ['--nuit', '#0B1220', 'fond général'],
      ['--rouge', '#E2342A', 'accent, halo du jour courant'],
      ['--bordeaux', '#5C1A1B', 'aplats profonds, fond du calendrier'],
      ['--ambre', '#F0A03C', 'le foyer : lumière chaude en bas de scène'],
      ['--braise', '#C2571F', 'cœur du foyer'],
      ['--or', '#D4AF6A', 'chiffres, particules, guirlande allumée'],
      ['--neige', '#F7F4EF', 'texte de lecture'],
      ['--givre', '#8FA8C4', 'portes verrouillées, texte secondaire'],
    ],
  ),
);
enfants.push(new Paragraph({ text: '', spacing: { after: 200 } }));
enfants.push(
  p(
    'Typographie : Fraunces (variable, axe optique) pour les chiffres et les titres, Manrope ' +
      'pour l’interface et le corps de texte. Les deux sont auto-hébergées via next/font, aucune ' +
      'requête vers un CDN externe.',
  ),
);
enfants.push(
  p(
    'Forme : l’anneau ouvert du logo est le leitmotiv — halo autour du jour courant, cadre de ' +
      'chaque porte, éclat à l’ouverture. Rayons 12 / 20 / 28. Espacement sur une base de 4 px. ' +
      'Cible tactile minimale 64 px, jamais à moins de 16 px du bord.',
  ),
);

enfants.push(titre('La grammaire du mouvement', HeadingLevel.HEADING_2));
enfants.push(
  p(
    'Les ressorts sont des constantes partagées, jamais des valeurs recopiées. C’est ce qui fait ' +
      'que l’interface « bouge juste » au lieu de bouger beaucoup.',
  ),
);
enfants.push(
  tableau(
    ['Token', 'Valeurs', 'Usage'],
    [
      ['SPRING.pop', 'raideur 420, amortissement 26', 'apparitions, boutons'],
      ['SPRING.door', 'raideur 260, amortissement 22, masse 0.9', 'le retournement de porte, avec son léger dépassement'],
      ['SPRING.sheet', 'raideur 320, amortissement 34', 'montée des feuilles de contenu'],
      ['EASE.standard', '[0.22, 1, 0.36, 1]', 'tout le reste'],
      ['DUR', '0.18 / 0.32 / 0.62 s', 'court / moyen / long'],
    ],
  ),
);

/* ---- 7. les écrans ---- */
enfants.push(titre('7. Ce qui est construit, dans l’ordre du parcours'));

enfants.push(titre('L’intro — quatre secondes, une fois par session', HeadingLevel.HEADING_2));
enfants.push(puce('Un trait part du haut et fait le tour : la boucle se dessine (unique pathLength du projet).'));
enfants.push(puce('Le tour bouclé, l’anneau Forsides plein prend la place du trait.'));
enfants.push(puce('L’anneau étant entier, le bonnet de Noël tombe du haut et se pose avec dépassement.'));
enfants.push(puce('Poudrerie de huit éclats, anneau d’or qui s’ouvre, puis « Secret Forsides » en script.'));
enfants.push(note('Le bonnet a été découpé du logo d’origine par un script : la bande de fourrure blanche sert de frontière, colonne par colonne.'));

enfants.push(titre('L’accueil défilant', HeadingLevel.HEADING_2));
enfants.push(
  p(
    'Le logo coiffé, le mot-symbole, le compte à rebours en grand, puis la connexion — le tout ' +
      'au premier écran. Celui qui revient le 8 décembre veut son mot de passe, pas une brochure. ' +
      'En dessous seulement : le principe, les lots, les équipes, les six marques du groupe.',
  ),
);
enfants.push(
  p(
    'Le fond fait un voyage thermique : bordeaux à l’arrivée, il chauffe jusqu’au rouge franc au ' +
      'pied de page. Trois voiles translucides pilotés par le défilement, dont seule l’opacité ' +
      'est animée. La neige et le traîneau continuent de vivre au travers.',
  ),
);

enfants.push(titre('Le calendrier', HeadingLevel.HEADING_2));
enfants.push(
  p(
    'Surtout pas une grille. Vingt-quatre portes serpentent le long d’un large ruban de neige, ' +
      'sur un dégradé bordeaux. Le tracé est déterministe (générateur à graine fixe) : tout le ' +
      'monde voit exactement le même dessin. Une S complète tous les 3,4 jours — cadence mesurée ' +
      'sur le calendrier de l’édition précédente.',
  ),
);
enfants.push(
  p(
    'Trente motifs décorent le sentier : cadeaux, rennes, bonshommes de neige, cloches, ' +
      'couronne, nuages. Ce sont exactement ceux de l’an dernier — ils n’existaient nulle part ' +
      'en fichiers séparés, le décor était un seul PNG de 1080 × 10000, et ils en ont été ' +
      'détourés par différence avec la couleur du fond, calculée ligne par ligne. Règle de ' +
      'placement : jamais sur le ruban, jamais sur une porte.',
  ),
);

enfants.push(titre('Les trois états d’une porte', HeadingLevel.HEADING_2));
enfants.push(
  tableau(
    ['État', 'Lecture'],
    [
      ['Verrouillé (jour futur)', 'Prise dans la glace : bleu de givre franc, arête blanche sur le dessus, et une lueur chaude retenue au centre qui respire lentement. Le niveau suivant doit se voir pour donner envie'],
      ['À ouvrir', 'Rouge — vif et pulsant si c’est aujourd’hui, en retrait si c’est un jour passé'],
      ['Terminé', 'Retourné : bordeaux profond, anneau d’or, chiffre doré, coche'],
    ],
  ),
);
enfants.push(new Paragraph({ text: '', spacing: { after: 160 } }));
enfants.push(
  note(
    'Une porte retournée est une porte que l’utilisateur a ouverte, jamais une porte dont la ' +
      'date est passée. Un jour d’hier non ouvert reste rouge et fermé : c’est ce qui donne envie ' +
      'de rattraper son retard.',
  ),
);

enfants.push(titre('L’ouverture d’une porte', HeadingLevel.HEADING_2));
enfants.push(puce('Retournement 3D avec dépassement (SPRING.door).'));
enfants.push(puce('À 170 ms : 130 grains d’or projetés, une onde de choc qui bouscule la neige de toute la scène, deux anneaux de lumière décalés de 90 ms.'));
enfants.push(puce('À 400 ms : une retombée de 70 grains, plus lente et plus large.'));
enfants.push(puce('Puis la porte devient la carte de contenu — un FLIP écrit à la main : on mesure le rectangle de la porte et celui de la carte, on pose la carte sur la porte avant la première peinture, puis on la ramène.'));

enfants.push(titre('Le décor, monté une seule fois', HeadingLevel.HEADING_2));
enfants.push(
  p(
    'Un seul composant porte tout le décor et il est monté dans la mise en page racine. ' +
      'Conséquence : le décor ne se remonte jamais entre deux écrans, la neige continue de tomber ' +
      'pendant la transition de la connexion vers le calendrier.',
  ),
);
enfants.push(
  tableau(
    ['Élément', 'Comportement'],
    [
      ['Neige', 'Canvas, trois plans de profondeur, quatre teintes par plan. Les flocons s’éclairent par en dessous à mesure qu’ils descendent vers le foyer'],
      ['Foyer', 'Trois couches radiales ambre en bas de scène, respiration lente. Son intensité monte avec le nombre de portes terminées'],
      ['Traîneau', 'Silhouette dessinée trait par trait au canvas — jamais une image. Passe toutes les 52 à 96 secondes, ralentit en survolant la porte du jour courant, se pose au lieu de traverser lors du finale'],
      ['Aurore', 'Trois rubans ambre et rose, sommes de sinusoïdes déphasées. N’apparaît qu’à partir de huit portes terminées'],
      ['Étoiles filantes', 'Une toutes les 40 à 100 secondes, jamais deux à la fois'],
      ['Vent', 'Une seule valeur partagée : la neige, la guirlande, les motifs et le logo la subissent tous ensemble'],
      ['Grain', 'Une couche fixe de papier sur toute la scène, en soft-light'],
    ],
  ),
);

/* ---- 8. le contenu ---- */
enfants.push(titre('8. Le contenu des vingt-quatre jours'));
enfants.push(
  riche([
    'Le format est repris de l’édition précédente : une journée n’est pas ',
    ['un', true],
    ' contenu mais une ',
    ['suite de plein-écrans qu’on fait défiler', true],
    ', à la manière d’une story. C’est ce que les collaborateurs connaissent.',
  ]),
);
const compte = {};
for (const j of jours) for (const s of j.payload.slides) compte[s.type] = (compte[s.type] || 0) + 1;
enfants.push(
  tableau(
    ['Type de diapositive', 'Nombre', 'Description'],
    [
      ['image', compte.image ?? 0, 'Visuel plein cadre composé par un graphiste'],
      ['poll', compte.poll ?? 0, 'Question à choix, corrigée par le serveur'],
      ['boost', compte.boost ?? 0, 'Le pari : doubler la mise avant l’épreuve, ou passer son tour'],
      ['jeu', compte.jeu ?? 0, 'Un jeu du catalogue monté dans la story'],
      ['video', compte.video ?? 0, 'Vidéo YouTube intégrée'],
      ['lien', compte.lien ?? 0, 'Visuel avec un lien vers le site du cabinet'],
      ['choix', compte.choix ?? 0, 'Le joueur choisit son épreuve parmi cinq (jour 23)'],
    ],
  ),
);
enfants.push(new Paragraph({ text: '', spacing: { after: 160 } }));
enfants.push(
  riche([
    'Au total ',
    [`${jours.reduce((t, j) => t + j.payload.slides.length, 0)} diapositives sur ${jours.length} jours`, true],
    `, et ${poids('public/images/story')} de visuels ré-encodés en WebP (43,9 Mo à l’origine, soit 84 % de gagné).`,
  ]),
);
enfants.push(
  p(
    'Améliorations apportées au format : on avance au tap et non au minuteur — une story qui ' +
      'défile toute seule oblige à lire vite, ici un visuel reste tant qu’on le regarde. Le retour ' +
      'en arrière existe, ce qui n’était pas le cas. Et une diapositive à décision ne se traverse ' +
      'pas sans y répondre.',
  ),
);

/* ---- 9. les jeux ---- */
enfants.push(titre('9. Les jeux, et leur contrat'));
enfants.push(
  p(
    'Aucun jeu ne se code avant que ce contrat ne soit respecté. Un jeu est un composant, rien ' +
      'de plus : il reçoit quatre entrées, il rend un score entre 0 et 100. Il ne connaît ni ' +
      'Firebase, ni la date, ni le réseau, ni le numéro du jour — c’est ce qui permet de l’écrire, ' +
      'de le tester et de le remplacer seul.',
  ),
);
enfants.push(code('interface GameProps { onComplete(score: number); onQuit(); difficulty; reducedMotion; muted }'));
enfants.push(
  tableau(
    ['Jeu', 'État', 'Jours concernés'],
    [
      ['Calcul mental', 'Écrit — 60 s, pavé numérique au pouce, multiplicateur de série', '19, 23'],
      ['Mastermind', 'Écrit — 4 couleurs parmi 6, 10 essais, sans glisser-déposer', '5, 23'],
      ['Sudoku 6 × 6', 'Écrit — régions 3 × 2, pavé, mode annotation', '12, 23'],
      ['Estimation', 'Écrit — réponses numériques notées à la proximité, thème actuariel', '22'],
      ['Wordle', 'MANQUANT — affiche une carte de lecture', '3, 23'],
      ['Memory', 'MANQUANT — affiche une carte de lecture', '17, 23'],
    ],
  ),
);

/* ---- 10. progression ---- */
enfants.push(titre('10. Points, séries, badges, classements'));
enfants.push(riche(['Le principe : ', ['le serveur seul décide', true], ', et il décide à l’écriture.']));
enfants.push(
  puce(
    'L’agrégat d’un joueur est recalculé après chaque validation et écrit dans un document ' +
      'dédié. Le classement n’est plus qu’une lecture de collection triée : à soixante-dix ' +
      'joueurs et vingt-quatre jours, le calculer à la lecture ferait plus de mille six cents ' +
      'lectures par affichage.',
  ),
);
enfants.push(puce('La série tolère un jour de retard. Sans cette tolérance, elle casserait chaque matin au réveil.'));
enfants.push(puce('Les équipes se classent à la moyenne par membre, jamais au total : sinon la plus nombreuse gagne quoi qu’elle fasse.'));
enfants.push(puce('À égalité de points, celui qui a ouvert le moins de portes passe devant — il a été plus juste, pas seulement plus assidu.'));
enfants.push(puce('Les badges sont recalculés entièrement à chaque fois, jamais accumulés : un historique de badges est un historique à réparer.'));

/* ---- 11. arc long ---- */
enfants.push(titre('11. L’arc long — ce qui change entre le 1er et le 24'));
enfants.push(
  riche([
    'Ce qui donne envie de revenir vingt-quatre fois n’est pas dans une porte : c’est dans ',
    ['l’écart entre le premier soir et le dernier', true],
    '.',
  ]),
);
enfants.push(
  p(
    'Une seule valeur — le nombre de portes terminées — commande toute l’ambiance : le voile de ' +
      'nuit (0,75 d’obscurité au premier soir, rien à la fin), l’intensité du foyer, l’apparition ' +
      'de l’aurore, et le halo de chaque ampoule de la guirlande.',
  ),
);
enfants.push(
  p(
    'Une ampoule s’allume à la fermeture du contenu, pas à l’ouverture de la porte : c’est la ' +
      'récompense de ce qu’on vient de faire. Son halo est posé en mix-blend-mode screen, il ' +
      'éclaire donc la neige au lieu de la masquer — et c’est ce débordement qui fait croire à ' +
      'une vraie source.',
  ),
);
enfants.push(
  p(
    'Le finale du 24 décembre existe : trois phases (embrasement, traîneau qui se pose, message), ' +
      'en version complète et en version courte pour qui n’a pas tout ouvert. Personne n’est privé ' +
      'de la fin — priver quelqu’un du 24 décembre parce qu’il a manqué le 9 serait une punition.',
  ),
);

/* ---- 12. performance ---- */
enfants.push(titre('12. Le budget de performance'));
enfants.push(p('Cible : soixante images par seconde sur un Android de milieu de gamme.'));
enfants.push(puce('Une seule boucle requestAnimationFrame pour tous les canvas. Jamais une boucle par composant.'));
enfants.push(puce('Densité de pixels plafonnée à 2.'));
enfants.push(puce('Neige adaptative : si le temps de frame dépasse 20 ms sur trente frames consécutives, le nombre de flocons baisse d’un palier.'));
enfants.push(puce('Toutes les particules viennent de réservoirs pré-alloués — aucune allocation dans la boucle de rendu.'));
enfants.push(puce('will-change posé pendant l’animation uniquement, retiré ensuite.'));
enfants.push(puce('Les sprites de neige et les halos sont pré-rendus une fois, puis mis à l’échelle.'));

/* ---- 13. ce qui reste ---- */
enfants.push(titre('13. Ce qui reste à faire'));
enfants.push(
  tableau(
    ['Chantier', 'État'],
    [
      ['Wordle et Memory', 'À écrire. Trois journées (3, 17, 23) affichent une carte de lecture à leur place'],
      ['Le finale du 24', 'Écrit, mais avant le passage au bordeaux et au serpentin : à rejouer dans le nouveau décor'],
      ['Déploiement', 'Non commencé. Deux projets Firebase distincts prévus (dev et prod), hébergement Vercel'],
      ['Contenu 2026', 'Les visuels sont ceux de 2024. Ils se remplacent un par un via l’écran d’administration'],
      ['Filtre du classement', 'Séparer collaborateurs et clients — soulevé, non tranché'],
    ],
  ),
);

/* ---- 14. la demande ---- */
enfants.push(titre('14. Ce que l’on vous demande'));
enfants.push(
  p(
    'Le produit fonctionne et tient ses règles. La question qui reste est celle de la ' +
      'sensation. Cinq objectifs, par ordre d’importance pour le commanditaire :',
  ),
);
enfants.push(riche([['1. Que ce soit beau.', true], ' Une vitrine que le cabinet montre à ses clients.']));
enfants.push(riche([['2. Que ce soit Noël.', true], ' Franchement, chaleureusement, sans tomber dans le kitsch.']));
enfants.push(riche([['3. Que ce soit dynamique et animé.', true], ' Digne d’un jeu vidéo, pas d’une brochure.']));
enfants.push(riche([['4. Que ça donne envie de jouer et de faire la compétition.', true], ' Revenir chaque jour, viser le classement.']));
enfants.push(riche([['5. Que l’entreprise soit mise en avant.', true], ' Le logo apparaît déjà par endroits, et c’est bien.']));

enfants.push(titre('Les questions précises', HeadingLevel.HEADING_2));
enfants.push(puce('Le sentier serpentin sur bordeaux avec ruban de neige et motifs : est-ce la bonne métaphore, ou y a-t-il plus fort ?'));
enfants.push(puce('Les portes verrouillées en blocs de glace avec lueur retenue : est-ce que ça crée assez de désir pour le lendemain ?'));
enfants.push(puce('L’arc long (obscurité qui recule à mesure que les lumières s’allument) est très progressif. Faut-il des paliers plus marqués, des jalons célébrés ?'));
enfants.push(puce('La compétition est aujourd’hui reléguée dans une feuille « votre parcours ». Faut-il la rendre permanente à l’écran ?'));
enfants.push(puce('Comment mettre en avant Forsides sans transformer le jeu en plaquette commerciale ?'));
enfants.push(puce('Quelles animations manquent — micro-interactions, transitions entre écrans, retours de réussite et d’échec ?'));
enfants.push(puce('Le son est synthétisé (pas de fichiers). Faut-il investir dans une vraie bande-son ?'));

enfants.push(
  note(
    'Contraintes à respecter dans toute proposition : mobile d’abord, tout est validé à ' +
      '390 × 844 ; une seule colonne de 480 px au maximum, centrée sur desktop ; on n’anime que ' +
      'transform et opacity ; prefers-reduced-motion doit rester utilisable ; soixante images ' +
      'par seconde sur un Android de milieu de gamme ; aucun vert décoratif ; le français partout, ' +
      'sans emoji, en vouvoiement — un client externe lit ces écrans.',
  ),
);

/* ------------------------------------------------------------ montage --- */

const doc = new Document({
  creator: 'Secret Forsides',
  title: 'Secret Forsides — état des lieux',
  styles: {
    default: {
      document: { run: { font: 'Calibri', size: 22, color: '1F1F1F' } },
      heading1: { run: { font: 'Calibri', size: 34, bold: true } },
      heading2: { run: { font: 'Calibri', size: 26, bold: true } },
    },
  },
  sections: [{ properties: { page: { margin: { top: 1000, bottom: 1000, left: 1100, right: 1100 } } }, children: enfants }],
});

const sortie = 'Secret Forsides — etat des lieux.docx';
writeFileSync(sortie, await Packer.toBuffer(doc));
console.log(`${sortie}`);
console.log(`  ${enfants.length} blocs`);
console.log(`  code mesuré : ${m.app.lignes + m.components.lignes + m.lib.lignes + m.scripts.lignes} lignes`);
