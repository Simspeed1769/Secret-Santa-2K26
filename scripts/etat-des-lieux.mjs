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

/** La version texte, écrite en même temps que le Word.
 *
 *  Le Word est pour l'humain qui l'ouvre ; le Markdown est pour l'IA à qui l'on
 *  demande un avis, et qui ne peut pas coller un `.docx` dans une conversation.
 *  Les deux sont produits par les **mêmes** appels, sans quoi l'un des deux
 *  devient faux à la première modification — ce qui est exactement le défaut que
 *  ce générateur existe pour éviter. */
const plat = [];

const titre = (texte, niveau = HeadingLevel.HEADING_1) =>
  (plat.push(`\n${niveau === HeadingLevel.HEADING_1 ? '##' : '###'} ${texte}\n`),
  new Paragraph({
    heading: niveau,
    spacing: { before: 320, after: 160 },
    children: [new TextRun({ text: texte, color: niveau === HeadingLevel.HEADING_1 ? ROUGE : '333333' })],
  }));

const p = (texte, options = {}) =>
  (plat.push(`${texte}\n`),
  new Paragraph({
    spacing: { after: 120, line: 280 },
    children: [new TextRun({ text: texte, ...options })],
  }));

/** Un paragraphe où l'on peut mettre du gras au milieu : `riche(['normal ', ['gras', true]])`. */
const riche = (morceaux) =>
  (plat.push(`${morceaux.map((m) => (Array.isArray(m) ? `**${m[0]}**` : m)).join('')}\n`),
  new Paragraph({
    spacing: { after: 120, line: 280 },
    children: morceaux.map((m) =>
      Array.isArray(m) ? new TextRun({ text: m[0], bold: true }) : new TextRun({ text: m }),
    ),
  }));

const puce = (texte) => (
  plat.push(`- ${texte}`),
  new Paragraph({ text: texte, bullet: { level: 0 }, spacing: { after: 80, line: 280 } })
);

const code = (texte) =>
  (plat.push('```\n' + texte + '\n```\n'),
  new Paragraph({
    spacing: { after: 100 },
    shading: { type: ShadingType.CLEAR, fill: 'F4F1EC' },
    children: [new TextRun({ text: texte, font: 'Consolas', size: 18 })],
  }));

const note = (texte) =>
  (plat.push(`> ${texte}\n`),
  new Paragraph({
    spacing: { after: 160, line: 280 },
    border: { left: { style: BorderStyle.SINGLE, size: 12, color: OR, space: 10 } },
    indent: { left: 180 },
    children: [new TextRun({ text: texte, italics: true, color: GRIS })],
  }));

function tableau(entetes, lignes) {
  plat.push(
    `\n| ${entetes.join(' | ')} |`,
    `| ${entetes.map(() => '---').join(' | ')} |`,
    // Une barre verticale dans une cellule couperait la colonne en deux.
    ...lignes.map((l) => `| ${l.map((c) => String(c).replace(/\|/g, '\\|')).join(' | ')} |`),
    '',
  );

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
enfants.push(
  note(
    'Ce décor-là est l’atmosphère, et il est commun à tous les écrans. Le décor du sentier — ' +
      'montagnes, sapins, animaux, chalet — en est distinct : il vit dans la page du calendrier, ' +
      'il est peuplé d’objets peints et il obéit à un système de profondeur qui lui est propre. ' +
      'C’est l’objet des six chapitres qui suivent.',
  ),
);

enfants.push(titre('Ce qui bouge, et ce qui ne bouge pas', HeadingLevel.HEADING_2));
enfants.push(
  riche([
    ['Tout ne bouge pas, et c’est le sujet.', true],
    ' Les rochers, les congères, les montagnes, la barrière, le portillon, les poteaux, les ' +
      'panneaux et les cadeaux sont strictement immobiles, et il n’existe pas une ligne de code ' +
      'pour les animer. C’est leur immobilité qui donne son prix au reste : un sapin qui se ' +
      'balance ne se remarque que parce que le rocher à côté de lui ne bouge pas d’un pixel. Si ' +
      'tout bouge, on ne regarde plus un monde, on regarde un écran de veille.',
  ]),
);
enfants.push(
  tableau(
    ['Objet', 'Ce qu’il fait'],
    [
      ['Sapin', 'Balancement depuis le pied du tronc — jamais depuis le centre, un arbre qui pivote sur son milieu glisse au sol. Période de 6 à 9 secondes selon sa hauteur : un bosquet où tout oscille à la même cadence est une frise. Il se déleste d’un paquet de neige toutes les une à trois minutes'],
      ['Renne', 'Respiration du torse, et un nuage de buée de loin en loin'],
      ['Bonhomme de neige', 'Le corps ne bouge pas. L’écharpe, si'],
      ['Lanterne', 'Flamme qui vacille et halo chaud — mais seulement une fois allumée par la progression. Suspendue à sa potence, elle se balance et son halo suit'],
      ['Buisson givré', 'Les baies rouges scintillent : variation d’opacité, jamais de mouvement. Une baie qui bouge est une baie qui tombe'],
      ['Boule suspendue', 'Pendule très amorti, pivot au crochet, trois degrés au plus — au-delà elle ne pend plus, elle se balance'],
      ['Cloches', 'Oscillation faible, et elles sonnent au passage du traîneau'],
      ['Couronne', 'Rotation lente sur elle-même'],
      ['Oiseau, lapin', 'Gestes rares et brefs — un saut, une oreille qui tressaille — pilotés par un tour de rôle qui ne coûte rien entre deux occurrences'],
      ['Cadeaux et canne', 'Aucun mouvement propre. Ils encaissent l’onde de choc d’une porte qui s’ouvre à côté d’eux, et rebondissent une fois'],
    ],
  ),
);
enfants.push(
  note(
    'Le cas des cadeaux est le seul discutable, et il est assumé : un objet qui réagit à un ' +
      'événement qu’il n’a pas provoqué donne l’impression d’appartenir au même monde que celui ' +
      'qui l’a provoqué — c’est le même principe que les cloches au passage du traîneau. Cela ne ' +
      'coûte aucun système nouveau, l’onde existe et la neige l’écoute déjà, et une garde coupe ' +
      'court avant la moindre mesure quand aucune onde n’est en cours.',
  ),
);

/* ---- 8. le systeme de couches ---- */
enfants.push(titre('8. Le décor du sentier — le système de couches'));
enfants.push(
  p(
    'Quarante objets peints à la main bordent le sentier : sapins, rochers, congères, ' +
      'lanternes, animaux, cadeaux. Ils ont d’abord été posés sans système, chacun avec sa ' +
      'largeur en pixels et son opacité décidées à l’œil. Le résultat n’avait pas d’échelle : ' +
      'un sapin faisait une fois et demie un cadeau, une lanterne flottait au-dessus des ' +
      'montagnes, et les motifs de fond se lisaient au même plan que ceux du premier plan. ' +
      'Un décor sans système de profondeur n’est pas un décor, c’est une collection.',
  ),
);
enfants.push(
  riche([
    'Quatre couches, et ',
    ['tout objet appartient à exactement une', true],
    '. Ce qui fait la profondeur est l’',
    ['écart', true],
    ' entre les couches, jamais l’amplitude d’un réglage : quatre plans qui dérivent à la même ' +
      'vitesse restent un seul plan, si vite qu’ils aillent.',
  ]),
);
enfants.push(
  tableau(
    ['Couche', 'Contenu', 'Échelle', 'Teinte', 'Parallaxe', 'Flou', 'Ombre'],
    [
      ['L0 horizon', 'Montagnes, lignes d’arbres, nuages — jamais des objets, une bande continue', '1,0', '55 %', '0,15', '1,5 px', 'non'],
      ['L1 lointain', 'Sapins de fond, rochers éloignés', '0,55', '30 %', '0,45', '—', 'oui'],
      ['L2 sentier', 'Tout ce qui borde le chemin — le plan de référence', '1,0', '10 %', '1,0', '—', 'oui'],
      ['L3 premier plan', 'Rare : deux scènes sur tout le parcours', '1,4', '0 %', '1,3', '1 px', 'oui'],
    ],
  ),
);
enfants.push(
  note(
    'La parallaxe est relative, jamais absolue. Une valeur de 1 ne veut pas dire « suit le ' +
      'défilement au pixel près » — cela enverrait les motifs à des centaines de pixels de leur ' +
      'place. C’est le facteur du plan de référence ; l’amplitude réelle vaut 16 pixels multipliés ' +
      'par ce facteur, et la dérive est bornée par une tangente hyperbolique plutôt qu’écrêtée : ' +
      'elle reste linéaire au centre de l’écran, là où on la regarde, et sature en douceur. Un ' +
      'motif qui se fige à sa borne est un motif qu’on a vu se figer.',
  ),
);
enfants.push(
  riche([
    'La borne existe pour une raison de correction, pas de goût : la règle « jamais sur une ' +
      'porte » se vérifie ',
    ['au placement, c’est-à-dire une fois', true],
    ', alors que la dérive déplace le motif à chaque image. Sans borne connue, un décor posé à ' +
      'quatre-vingts pixels d’une case finit par lui monter dessus au bout de deux écrans de ' +
      'défilement — la règle est respectée sur le papier et violée à l’écran. Le placement ' +
      'ajoute donc cette borne à ses marges.',
  ]),
);

enfants.push(titre('L’échelle, en hauteurs, dont la porte est l’unité', HeadingLevel.HEADING_2));
enfants.push(
  riche([
    'L’échelle était fausse pour une raison ',
    ['mécanique', true],
    ', et c’est le genre de bogue qu’aucune relecture n’attrape. Le catalogue portait des ',
    ['largeurs', true],
    ', et les dessins étaient rendus avec object-contain dans une boîte ',
    ['carrée', true],
    '. Dans une boîte carrée, contain fait de la valeur une hauteur pour les dessins hauts et ' +
      'une largeur pour les dessins larges. Deux objets réglés au même nombre n’avaient donc ' +
      'aucune raison d’avoir la même taille à l’écran — et une congère de 329 sur 98 pixels ' +
      'finissait aussi imposante qu’un rocher.',
  ]),
);
enfants.push(
  p(
    'On part désormais de la hauteur, parce que c’est elle qu’on compare d’un objet à l’autre, ' +
      'et l’on en déduit la largeur par le rapport réel du dessin. Une porte vaut 100.',
  ),
);
enfants.push(
  tableau(
    ['Objet', 'Hauteur', 'Objet', 'Hauteur', 'Objet', 'Hauteur'],
    [
      ['grand sapin', '190', 'renne', '130', 'lanterne sur poteau', '160'],
      ['sapin moyen', '150', 'faon', '95', 'lanterne posée', '70'],
      ['petit sapin', '95', 'bonhomme de neige', '110', 'rocher', '75'],
      ['buisson', '60', 'lapin', '45', 'congère', '45'],
      ['couronne', '65', 'canne', '55', 'cadeau', '45'],
      ['cloches', '45', 'boule', '40', 'oiseaux', '30'],
    ],
  ),
);
enfants.push(code('hauteur = HAUTEURS[nom] / 100 × 80 × COUCHES[couche].echelle'));
enfants.push(code('largeur = hauteur × (largeurIntrinsèque / hauteurIntrinsèque)'));
enfants.push(
  riche([
    'Le rapport du dessin ne peut pas être lu au vol : le navigateur ne le connaît qu’une fois ' +
      'l’image reçue, c’est-à-dire ',
    ['après', true],
    ' que la boîte a été posée — le décor sauterait à chaque fichier qui arrive. Il est donc ' +
      'mesuré hors ligne par un script qui lit les dimensions des trente-deux fichiers et écrit ' +
      'un module TypeScript. À relancer après chaque découpe de planche.',
  ]),
);
enfants.push(
  note(
    'Conséquence heureuse et voulue : la boîte de chaque motif ayant exactement le rapport de ' +
      'son dessin, contain et fill y donnent le même rectangle. C’est ce qui permet, au chapitre ' +
      'suivant, de découper un voile de teinte sur le fichier lui-même sans le moindre décalage.',
  ),
);

/* ---- 9. horizon, teinte, sol ---- */
enfants.push(titre('9. L’horizon, la teinte, et poser les objets au sol'));

enfants.push(titre('L’horizon n’est pas une collection, c’est une bande', HeadingLevel.HEADING_2));
enfants.push(
  p(
    'La première version posait chaque montagne comme un objet, centrée, à sa largeur propre. ' +
      'On voyait donc le bord de l’image : un rectangle mauve à arête franche en travers du ciel, ' +
      'et un second en dessous. Une ligne d’horizon qui a des coins n’est pas une ligne d’horizon.',
  ),
);
enfants.push(puce('Chaque bande est répétée trois ou quatre fois, les copies se chevauchant et un rang sur deux retourné horizontalement. Le miroir casse la répétition sans qu’on ait à dessiner un second fichier ; le chevauchement noie le raccord et évite la fente de ciel que deux dessins à fond transparent laissent entre eux.'));
enfants.push(puce('La bande fait 1,9 fois la largeur de colonne : ses extrémités sont hors champ. C’est la seule façon honnête de ne jamais montrer une fin.'));
enfants.push(puce('Le bas se fond dans le sol sur quarante pixels — plus court, on voit l’arête ; plus long, la montagne perd son pied et se met à flotter.'));
enfants.push(puce('Le haut se dissout dans le ciel sur un tiers de la hauteur de la bande. Le sentier vit dans un conteneur qui commence sous l’en-tête et rogne ce qui dépasse, sans quoi une montagne passerait devant le message d’accueil ; une bande plus haute que le ciel disponible se faisait donc couper au carré, et l’on retrouvait en haut le trait horizontal qu’on venait d’éliminer en bas. Plutôt que de rapetisser les montagnes jusqu’à ce qu’elles tiennent — elles y perdraient la masse qui est tout leur apport — on dissout leur sommet. C’est aussi ce que fait la nuit : on ne voit jamais où finit une montagne à minuit.'));
enfants.push(
  riche([
    'Tout est ancré sur une ',
    ['ligne d’horizon unique', true],
    ', calculée une fois dans la géométrie du sentier — le pied du chalet, vingt pixels au-dessus ' +
      'de sa base pour que la neige du socle recouvre la ligne au lieu de la souligner. Les bandes ' +
      'y posent leur base et s’étagent vers le haut, la plus lointaine la plus haute. Auparavant ' +
      'chacune avait sa propre fraction de la hauteur totale du sentier, donc sa propre idée du ' +
      'niveau du sol.',
  ]),
);

enfants.push(titre('La teinte est un voile, jamais un filtre', HeadingLevel.HEADING_2));
enfants.push(
  riche([
    'Éloigner un objet en baissant son opacité est faux, et ',
    ['visiblement', true],
    ' faux : baisser l’opacité laisse transparaître le fond, or le fond de ce calendrier est ' +
      'bordeaux. Une montagne bleu nuit à 24 % d’opacité n’est pas une montagne lointaine, c’est ' +
      'une montagne ',
    ['mauve', true],
    ' — et la neige d’un sapin de fond n’est plus blanche mais rose.',
  ]),
);
enfants.push(
  p(
    'On superpose donc un aplat de la couleur de nuit, découpé sur l’alpha du dessin par un ' +
      'masque qui pointe sur le fichier lui-même, à l’opacité de la couche. Le dessin garde ses ' +
      'valeurs et s’enfonce dans la nuit au lieu de se dissoudre dans le fond.',
  ),
);
enfants.push(code('mask-image: url(le fichier)  ·  mask-size: 100% 100%  ·  background: var(--color-nuit)  ·  opacity: teinte'));
enfants.push(
  note(
    'Le test de recette tient en une phrase : si le blanc de la neige n’est plus blanc, la ' +
      'teinte est trop forte. Un motif du plan de référence doit rester quasi identique à son ' +
      'original — d’où les 10 % seulement de la couche L2.',
  ),
);
enfants.push(
  p(
    'Le voile suit le retournement horizontal du dessin quand il y en a un, sans quoi il ' +
      'découperait la silhouette à l’envers et déborderait d’un côté.',
  ),
);

enfants.push(titre('Rien ne flotte', HeadingLevel.HEADING_2));
enfants.push(
  p(
    'Trois faits, et aucun n’est décoratif : la distance d’un objet, son contact avec le sol, ' +
      'son enfoncement dans la neige.',
  ),
);
enfants.push(
  riche([
    ['L’ombre.', true],
    ' Une ellipse en dégradé radial de 0,8 fois la largeur de l’objet sur 0,18, centrée sur sa ' +
      'base — pas dessous : c’est le point de contact qu’elle décrit, pas une flaque posée plus ' +
      'bas. Le dégradé ',
    ['est', true],
    ' le flou : une ellipse nette floutée par filter coûterait une couche filtrée par objet, ' +
      'pour le même résultat.',
  ]),
);
enfants.push(
  note(
    'Le dégradé porte un palier central, et ce n’est pas une coquetterie. Un dégradé qui part de ' +
      '0,30 au centre pour tomber à zéro au bord ne vaut 0,30 qu’en un point : sa moyenne est ' +
      'trois fois moindre, et l’ombre disparaît — c’est ce qui s’est passé au premier essai. Ce ' +
      'qu’on veut imiter est une ellipse pleine à 0,30 dont seul le bord est flou.',
  ),
);
enfants.push(
  riche([
    ['L’interdit d’horizon.', true],
    ' Un objet du sentier dont la base passerait au-dessus de la ligne d’horizon serait, ' +
      'littéralement, dans le ciel — c’est ainsi qu’une lanterne s’était retrouvée au-dessus des ' +
      'montagnes. On le redescend ; si l’intervalle entier est au-dessus, on ne pose rien, parce ' +
      'qu’il n’y a pas de sol à cet endroit. Un motif de moins vaut mieux qu’un motif en vol.',
  ]),
);
enfants.push(
  riche([
    ['L’enfoncement.', true],
    ' Les objets du sentier ont leurs quatre à six derniers pixels masqués par un dégradé : ils ' +
      'entrent dans la neige. Au-delà l’objet a l’air coupé, en deçà il a l’air posé sur la neige ' +
      'comme sur une table. Seules les couches proches en reçoivent : à la distance du lointain, ' +
      'ce détail n’est plus lisible et ne coûterait que du masque.',
  ]),
);
enfants.push(
  p(
    'L’ombre est peinte sous le motif et hors du masque d’enfoncement : c’est le sol, elle ne ' +
      's’enfonce pas dans elle-même.',
  ),
);

/* ---- 10. la composition ---- */
enfants.push(titre('10. La composition par scènes'));
enfants.push(
  riche([
    ['Un objet seul est un autocollant.', true],
    ' Le placement posait un motif par intervalle entre deux portes, toujours un, toujours au ' +
      'même écart du ruban. On lisait vingt-six vignettes alignées, pas un paysage — un objet ' +
      'isolé au milieu du vide, puis de grandes zones désertes.',
  ]),
);
enfants.push(
  p(
    'Le sentier est maintenant peuplé de scènes : quinze au répertoire, deux ou trois membres ' +
      'chacune, écrites à la main avec la couche de chaque membre. Un sapin, un rocher et une ' +
      'congère forment une scène parce qu’ils se cachent l’un l’autre et qu’ils n’ont pas la même ' +
      'taille : c’est le recouvrement qui fait le groupe, pas le voisinage. Les membres se ' +
      'chevauchent donc de plus de la moitié de leur largeur, la vedette au plus près du ruban.',
  ),
);
enfants.push(
  tableau(
    ['Règle', 'Mise en œuvre'],
    [
      ['Jamais un objet seul', 'Un groupe qui perd trop de membres — hors colonne, ou sur une porte — est retiré entièrement s’il lui en reste moins de deux'],
      ['Deux ou trois membres, jamais quatre', 'Au-delà on ne lit plus une halte le long d’un chemin, on lit une vitrine'],
      ['Densité décroissante en s’éloignant du ruban', 'La vedette, la plus grande, est au plus près ; les comparses derrière et plus loin'],
      ['Distance minimale entre groupes', '155 pixels, mesurés entre ancres. Le pas du sentier valant 148 pixels, c’est environ un groupe par intervalle là où la place existe'],
      ['Jamais deux groupes du même type consécutifs', 'La scène retenue est filtrée sur la clé du groupe précédent'],
      ['Zone d’exclusion autour de chaque porte', '60 pixels au-delà du bord de la porte, plus la dérive de parallaxe de la couche'],
      ['Le rouge vif est rare', 'Les scènes marquées « vives » — cadeaux, boules, couronne — ne se posent qu’à deux portes de part et d’autre du jour courant'],
      ['Le premier plan reste rare', 'Deux scènes seulement portent un membre en L3, par contrat'],
    ],
  ),
);
enfants.push(
  note(
    'Le rouge franc est la couleur de la porte du jour. Semé partout, il ne désigne plus rien, ' +
      'et le sentier vire au marché de Noël. Deux portes de part et d’autre : assez pour que ' +
      'l’endroit soit habité, assez peu pour que le regard sache où aller.',
  ),
);

enfants.push(titre('Où reste-t-il de la place ?', HeadingLevel.HEADING_2));
enfants.push(
  p(
    'C’est la question que l’algorithme doit résoudre à chaque groupe, et la réponse n’est pas ' +
      'triviale. Avec soixante pixels d’exclusion autour d’une porte large de quatre-vingts, la ' +
      'zone interdite fait deux cent huit pixels sur une colonne qui en compte trois cent ' +
      'quatre-vingt-dix ; et comme les portes ne sont espacées que de cent quarante-huit pixels, ' +
      'leurs bandes se recouvrent sur toute la hauteur du sentier. Il n’existe donc aucune ' +
      'ordonnée « libre » : la place se trouve latéralement, ou pas du tout.',
  ),
);
enfants.push(
  p(
    'Pour chaque groupe on calcule donc, sur la tranche verticale qu’il occupera, jusqu’où les ' +
      'portes gênantes mordent à gauche et à droite ; on se pose du côté où il reste le plus ' +
      'd’espace ; et s’il en reste moins de soixante-douze pixels — c’est le cas au milieu d’une ' +
      'traversée du serpentin — on ne pose rien, la traversée étant déjà occupée par le chemin ' +
      'lui-même.',
  ),
);
enfants.push(
  p(
    'Les membres sont ensuite ramenés dans la colonne plutôt qu’abandonnés quand ils dépassent : ' +
      'le recouvrement est de toute façon souhaitable, et un groupe dont on jette tout ce qui ' +
      'déborde est un groupe à un membre.',
  ),
);
enfants.push(
  riche([
    'Trois éléments ne suivent pas la rotation des scènes, et tous les trois racontent quelque ' +
      'chose : le ',
    ['portillon', true],
    ' ouvre le chemin tout en bas, avant la première porte ; le ',
    ['panneau-flèche', true],
    ' est aux deux tiers et pointe vers le chalet — il est retourné horizontalement quand la ' +
      'maison est de l’autre côté, car il indique une destination et non une symétrie ; une ',
    ['lanterne', true],
    ' revient toutes les quatre scènes, ce qui permet au chemin de s’éclairer par paliers à ' +
      'mesure qu’on monte, au lieu de s’éclairer d’un bloc.',
  ]),
);

/* ---- 11. le chalet ---- */
enfants.push(titre('11. Le chalet, et pourquoi sa porte est la case 24'));
enfants.push(
  p(
    'Le calendrier n’avait pas de but : vingt-quatre portes, puis le bas de la page. Le chemin ' +
      'monte désormais vers une maison posée tout en haut du parcours, visible dès le premier ' +
      'soir. On lève les yeux et on sait où l’on va — c’est ce qui donne envie d’y aller.',
  ),
);
enfants.push(
  riche([
    ['Une seule image, et toute la lumière est du code.', true],
    ' La planche fournissait trois états — éteint, à demi, plein — et l’on n’en garde qu’un, ' +
      'l’éteint. Deux raisons se cumulent. Ce ne sont pas trois états du même dessin mais trois ' +
      'générations : le toit, la cheminée et l’assemblage des rondins diffèrent, et un fondu ' +
      'entre elles ferait sauter la maison au lieu de l’allumer. Et leurs fenêtres jaunes sont de ' +
      'l’éclairage cuit dans l’image : une fenêtre peinte allumée l’est le 1er décembre comme le ' +
      '24, elle ne peut plus rien raconter.',
  ]),
);
enfants.push(
  p(
    'Les sept ouvertures — deux au rez-de-chaussée, le palier, deux à l’étage, la lucarne, la ' +
      'porte — sont décrites en pourcentages du dessin, relevés sur une grille de repères posée ' +
      'sur l’image, jamais estimés à l’œil. Chacune reçoit deux couches de code : une vitre et un ' +
      'débordement sur les rondins, partageant le même vacillement — deux flammes distinctes dans ' +
      'une même fenêtre, et l’on voit deux calques.',
  ),
);
enfants.push(
  tableau(
    ['Palier', 'Ce qui change'],
    [
      ['Dès le premier soir', 'Une ouverture allumée, faiblement. Une maison entièrement noire au bout du chemin n’est pas une destination, c’est une ruine : il faut que quelqu’un soit déjà là'],
      ['Une de plus tous les quatre jours terminés', 'L’ordre raconte : le rez-de-chaussée, puis le palier — quelqu’un est monté — puis l’étage, la lucarne, et la porte en dernier'],
      ['Douze portes', 'La cheminée se met à fumer. Le 1er décembre elle dirait « c’est déjà plein » ; à douze, elle dit « on vous attend »'],
      ['Dix-huit portes', 'Un pan de neige glisse du toit. Une fois seulement, et seulement si le palier est franchi devant l’utilisateur : un effet rejoué à chaque visite cesse d’être un événement'],
    ],
  ),
);

enfants.push(titre('Trois corrections récentes', HeadingLevel.HEADING_2));
enfants.push(
  riche([
    ['Le chiffre encadre la porte.', true],
    ' L’anneau d’or était un cercle de 46 pixels posé sur une porte peinte de 34 sur 39 : il ' +
      'débordait sur les rondins de part et d’autre et se lisait comme une pastille dorée collée ' +
      'sur la façade, jamais comme la porte elle-même. C’est maintenant une ellipse aux ' +
      'proportions de la porte, obtenue en laissant le tracé s’étirer avec sa boîte au lieu de ' +
      'rester circulaire. Seize pour cent de déformation du trait ne se voient pas ; un trait ' +
      'd’épaisseur constante posé sur une ellipse, lui, se voit.',
  ]),
);
enfants.push(
  riche([
    ['La fenêtre allumée redevient une fenêtre.', true],
    ' Le mode de fusion « screen » était censé laisser voir les meneaux ; il ne le fait pas. Le ' +
      'mode écrase les écarts sombres : entre un meneau à 10 % de luminance et un carreau à 20 %, ' +
      'un aplat clair à 55 % ne laisse plus que cinq points d’écart, invisibles. La fenêtre ' +
      'devenait un rectangle jaune uni collé sur la maison. Un dégradé radial la remplace — le ' +
      'centre brûle, les angles restent dans l’ombre, le dormant et les meneaux retrouvent leur ' +
      'noir. C’est aussi, accessoirement, la vérité physique : une lampe posée dans une pièce ' +
      'n’éclaire pas sa fenêtre uniformément. La boîte est en outre rentrée dans l’encadrement, ' +
      'le bois peint autour du verre n’ayant aucune raison de s’allumer.',
  ]),
);
enfants.push(
  riche([
    ['Le ruban arrive à la porte.', true],
    ' Il y arrivait déjà en géométrie, mais il est peint ',
    ['sous', true],
    ' la maison, et le socle enneigé du dessin le recouvrait sur ses soixante derniers pixels : ' +
      'le chemin se dissolvait dans un tas de neige à un pas du but, ce qui est l’inverse exact ' +
      'de ce que le sentier raconte depuis le 1er décembre. Sa dernière portion est repeinte ' +
      'par-dessus le socle, dans les teintes du ruban, montant du bas-gauche — d’où le chemin ' +
      'arrive — jusque sous le seuil. Son bas se fond au lieu de s’arrêter, de sorte que le ' +
      'raccord avec le vrai ruban n’a pas à tomber au pixel près : ce serait un réglage à refaire ' +
      'à chaque largeur d’écran.',
  ]),
);

/* ---- 12. les feuilles ---- */
enfants.push(titre('12. Les feuilles de contenu — un FLIP fait à la main'));
enfants.push(
  riche([
    'Deux surfaces s’ouvrent dans l’application : le contenu d’un jour, et la feuille de ' +
      'parcours. Aucune des deux n’est une fenêtre posée par-dessus la scène : ce sont ',
    ['l’objet touché, agrandi', true],
    '. La porte devient la carte ; la pastille « votre parcours » se déplie en feuille.',
  ]),
);
enfants.push(
  p(
    'Techniquement, un FLIP écrit à la main. On mesure le rectangle de l’objet d’origine et ' +
      'celui de la feuille, on pose la feuille sur l’objet avant la première peinture — dans un ' +
      'effet de disposition, sans quoi on verrait un saut — puis on la ramène à sa place. Rien ' +
      'd’autre que des transformations et de l’opacité ne bouge. Le repli est joué par le ' +
      'composant lui-même et non par le système de présence : il faut reprendre exactement le ' +
      'même rectangle de départ, et seul ce composant le connaît.',
  ),
);
enfants.push(puce('Le texte n’apparaît qu’une fois la feuille presque déployée : pendant la montée elle est mise à l’échelle, et une typographie étirée trahirait le procédé.'));
enfants.push(puce('L’ouverture est un ressort, le repli un tween court. Un ressort est une arrivée : il dépasse et revient, et l’on n’attend pas d’une feuille qui s’en va qu’elle hésite.'));
enfants.push(puce('La feuille s’efface en même temps qu’elle se replie. Sans cela elle survivait à son propre voile — une dalle opaque, vidée de son texte, traversait la scène pendant deux dixièmes de seconde.'));
enfants.push(puce('Un filet : si l’animation est interrompue, un délai referme la feuille de toute façon.'));
enfants.push(puce('Sous mouvement réduit, le trajet disparaît mais pas l’apparition : la feuille arrive en fondu de 200 ms. Sans lui elle serait là d’une image à l’autre, et l’on ne saurait pas d’où elle sort.'));
enfants.push(
  note(
    'Découverte au passage, et elle vaut pour tout le projet : un backdrop-filter ne survit pas ' +
      'à une transformation. La feuille ne tenait sa lisibilité que de son flou d’arrière-plan ; ' +
      'sous transform, Chromium ne le rend plus, et l’on lisait le message d’accueil du calendrier ' +
      'en travers du titre de la feuille. D’où une surface de contenu opaque, bâtie sur le jeton ' +
      'de couleur prévu exactement pour cela — « surfaces élevées, feuilles de contenu » — et qui ' +
      'garde les mêmes liserés que le verre : même famille, même lumière attrapée en haut, même ' +
      'chaleur en bas. Rien à recomposer par image, en prime.',
  ),
);

/* ---- 13. les pieges ---- */
enfants.push(titre('13. Sept pièges, et ce qu’ils enseignent'));
enfants.push(
  p(
    'Ce chapitre est le plus utile à qui reprend le code. Tous ces défauts ont été trouvés par ' +
      'la capture d’écran, aucun par la relecture — et plusieurs étaient invisibles tant que le ' +
      'fond restait uni.',
  ),
);
enfants.push(
  tableau(
    ['Symptôme', 'Cause réelle', 'Leçon'],
    [
      [
        'Tous les grands sapins avaient disparu du sentier',
        'Le test d’exclusion des portes mesurait une distance entre centres. La zone interdite grandissait donc avec la hauteur de l’objet, et comme les portes ne sont espacées que de 148 px, aucun objet haut ne pouvait plus être posé nulle part',
        'Une exclusion se teste en recouvrement de rectangles, jamais en distance entre centres : sinon la contrainte dépend de la taille de ce qu’on contraint',
      ],
      [
        'Le sentier entièrement vide après correction',
        'L’écart fixe au milieu des deux portes tombait dans la zone interdite qu’on venait d’élargir',
        'Une contrainte élargie oblige à recalculer l’espace libre, pas seulement à re-tester le même point',
      ],
      [
        'Un rectangle plus sombre derrière chaque objet',
        'Défaut d’actif, pas de code : seize dessins gardaient le fond de planche à un alpha de 5 à 16 sur 255, étalé sur tout le rectangle. Invisible dans le fichier, parfaitement visible à l’écran',
        'Vérifier l’alpha des coins d’un sprite découpé. Et corriger par une rampe, jamais par un seuil dur, qui rendrait leurs escaliers aux bords anti-crénelés',
      ],
      [
        'La fenêtre du chalet, un rectangle jaune uni',
        'Le mode « screen » écrase les écarts sombres : cinq points d’écart subsistent entre un meneau et un carreau sous un aplat clair',
        'Pour laisser lire une structure sombre, il faut une chute vers les bords, pas un aplat — quel que soit le mode de fusion',
      ],
      [
        'Le message d’accueil lisible au travers d’une feuille',
        'Un backdrop-filter ne survit pas à une transformation dans Chromium',
        'Une surface qu’on anime ne peut pas dépendre d’un flou d’arrière-plan pour sa lisibilité',
      ],
      [
        'Le curseur d’onglet traversait la moitié de l’écran',
        'La projection de disposition de la bibliothèque d’animation mesure des rectangles à l’écran, or la feuille était alors mise à l’échelle par son dépliement',
        'Ne pas mêler animation de disposition mesurée et transformation manuelle d’un ancêtre. Un curseur translaté d’un tiers de largeur n’a rien à mesurer',
      ],
      [
        'Tous les sapins oscillaient à l’unisson',
        'Leur période se calait sur une valeur qui était une largeur de 62 à 106 px et est devenue une hauteur de 42 à 152 : toutes les valeurs dépassaient l’ancien maximum',
        'Changer l’unité d’une grandeur oblige à re-calibrer tout ce qui s’en sert, y compris ce qui n’a pas l’air d’en dépendre',
      ],
    ],
  ),
);
enfants.push(
  note(
    'Un huitième, pour mémoire, trouvé plus tôt dans le projet : un élément positionné peint ' +
      'au-dessus du contenu en flux, même sans z-index. Le voile du finale passait devant son ' +
      'propre texte ; c’est une position relative sur le bloc de message qui a réglé l’ordre.',
  ),
);

/* ---- 14. l'outillage ---- */
enfants.push(titre('14. L’outillage de vérification'));
enfants.push(
  riche([
    'Regarder l’écran ne prouve rien : ',
    ['on croit voir bouger ce qu’on sait animé', true],
    '. Et une image fixe ne dit rien d’un mouvement. Le projet s’est donc doté d’outils qui ' +
      'rendent un verdict au lieu d’une impression. Tous pilotent un vrai navigateur, où la boucle ' +
      'd’animation tourne à pleine vitesse.',
  ]),
);
enfants.push(
  tableau(
    ['Commande', 'Ce qu’elle rend'],
    [
      ['npm run shots', 'Chaque écran capturé en 390 × 844, le format sur lequel toute l’interface est jugée. Variantes mouvement réduit et bureau'],
      ['npm run sentier', 'Le parcours entier, écran par écran avec recouvrement, plus une planche de contact. Une composition et une échelle ne se jugent qu’en voisinage'],
      ['npm run bouge', 'Deux images du même cadre à trois secondes d’écart, comparées pixel à pixel. Sort une carte des différences et la liste des blocs de 26 pixels qui ont changé. C’est ainsi qu’on vérifie qu’un sapin oscille et qu’un rocher, lui, ne bouge pas d’un pixel'],
      ['npm run intro', 'Une pellicule de l’intro, une image toutes les N millisecondes, le temps étant mesuré dans la page et non depuis le script — attendre depuis le script compte le trajet aller-retour du protocole en plus de l’animation'],
      ['npm run parcours', 'Le dépliement et le repli de la feuille de parcours, en vignettes. Une transition se juge sur le chemin, pas sur l’image d’arrivée'],
      ['npm run filmstrip', 'Un passage de traîneau en six vignettes assemblées'],
      ['npm run mesurer', 'Relit les dimensions intrinsèques des trente-deux dessins et régénère le module qui les porte. À relancer après chaque découpe de planche'],
      ['npm run nettoyer', 'Détecte et corrige le fond de planche résiduel des sprites. Idempotent, avec un mode de contrôle qui échoue sans rien modifier'],
      ['npm run etat', 'Ce document'],
    ],
  ),
);
enfants.push(
  note(
    'La règle qui se dégage de tout cela : chaque fois qu’un défaut a été trouvé à l’œil, il a ' +
      'été transformé en outil qui le retrouverait tout seul. C’est la seule façon de ne pas le ' +
      'réintroduire six semaines plus tard.',
  ),
);

/* ---- 15. le contenu ---- */
enfants.push(titre('15. Le contenu des vingt-quatre jours'));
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
enfants.push(titre('16. Les jeux, et leur contrat'));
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
    ['Jeu', 'Ce qu’il est', 'Jours'],
    [
      ['Calcul mental', '60 s. L’opération entre par la droite, la précédente sort par la gauche ; la bonne réponse la fait éclater en grains d’or, et le multiplicateur de série est une flamme qui grandit, pas un chiffre', '19, 23'],
      ['Mastermind', '4 couleurs parmi 6, 10 essais, sans glisser-déposer. Les indices se révèlent un par un à 150 ms d’écart — c’est là qu’est tout le suspense ; la solution se retourne rangée par rangée en fin de partie', '5, 23'],
      ['Sudoku 6 × 6', 'Régions 3 × 2, pavé, mode annotation. Le chiffre se pose comme un tampon, avec écrasement ; un conflit fait trembler la case fautive et ses complices ensemble ; une ligne complétée s’illumine et retombe', '12, 23'],
      ['Estimation', 'Réponses numériques notées à la proximité, thème actuariel. La saisie se fait sur une molette lourde, à inertie ; à la révélation, la vraie valeur glisse à côté de la vôtre et une barre de proximité se remplit jusqu’à votre position', '22'],
      ['Wordle', 'La cascade de retournement des tuiles est la signature du jeu : 300 ms par tuile, 100 ms de décalage, et le clavier ne se recolore qu’une fois la cascade terminée', '3, 23'],
      ['Memory', 'Retournement 3D en vraie perspective. Une paire trouvée ne disparaît pas : elle se soulève, s’illumine, puis s’envole. Une paire ratée attend 600 ms — le temps de mémoriser — secoue, puis se referme', '17, 23'],
    ],
  ),
);

enfants.push(titre('La grammaire de jeu commune', HeadingLevel.HEADING_2));
enfants.push(
  riche([
    'Elle a été écrite ',
    ['avant', true],
    ' de toucher au moindre jeu, et appliquée aux six. Les six doivent sembler tourner sur la ' +
      'même console : même châssis — minuteur, score, série, bouton quitter, toujours au même ' +
      'endroit et dans le même style — et cinq événements dont chacun a ses trois canaux, ' +
      'visuel, sonore et haptique.',
  ]),
);
enfants.push(
  tableau(
    ['Événement', 'Ce qu’il fait'],
    [
      ['Entrée', 'Le plateau s’assemble, il n’apparaît pas : les éléments arrivent en cascade de 40 ms'],
      ['Repos', 'Rien n’est figé — respiration très lente sur les éléments interactifs'],
      ['Appui', 'Enfoncement immédiat, ressort au relâchement, son, vibration courte. Aucun appui sans les trois'],
      ['Juste', 'Impulsion dorée depuis l’élément, montée d’un demi-ton dans le son, vibration brève. Le mouvement va vers le joueur : il pousse vers le haut et grandit'],
      ['Faux', 'Secousse horizontale courte, virage vers le givre, son mat et grave, vibration double. Jamais de rouge d’erreur — le rouge de la marque est un rouge de fête. L’échec tremble sur place et ne grandit pas : rien n’est offert'],
      ['Série', 'L’intensité monte avec elle : à 3 d’affilée un liseré ambre naît sur les bords, à 5 il pulse, à 8 des braises montent derrière le plateau et le son gagne une harmonique. Jamais une couleur nouvelle — la série est une réussite en plus fort'],
      ['Série brisée', 'Tout redescend en 400 ms, sans coup de semonce. C’est la seule descente de la grammaire'],
      ['Dernières secondes', 'À 10 s le minuteur passe au rouge et bat ; à 3 s la scène se désature légèrement. Le temps doit se sentir'],
      ['Fin', 'Le score se compte à rebours chiffre par chiffre, PUIS une demi-seconde de pause, PUIS la médaille. La pause est ce qui rend la révélation bonne'],
    ],
  ),
);
enfants.push(
  note(
    'Deux choix de mise en œuvre méritent d’être connus. La grammaire est une fonction, pas un ' +
      'crochet React : les jeux importent déjà la lecture sonore, une abstraction de plus ne ' +
      'gagnait rien. Et « juste » et « faux » se distinguent en haptique par le nombre de coups, ' +
      'pas par leur force : sur un moteur de téléphone d’entrée de gamme l’intensité ne se ' +
      'transmet pas, le rythme si.',
  ),
);

/* ---- 10. progression ---- */
enfants.push(titre('17. Points, séries, badges, classements'));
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
enfants.push(titre('18. L’arc long — ce qui change entre le 1er et le 24'));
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
enfants.push(titre('19. Le budget de performance'));
enfants.push(p('Cible : soixante images par seconde sur un Android de milieu de gamme.'));
enfants.push(puce('Une seule boucle requestAnimationFrame pour tous les canvas. Jamais une boucle par composant.'));
enfants.push(puce('Densité de pixels plafonnée à 2.'));
enfants.push(puce('Neige adaptative : si le temps de frame dépasse 20 ms sur trente frames consécutives, le nombre de flocons baisse d’un palier.'));
enfants.push(puce('Toutes les particules viennent de réservoirs pré-alloués — aucune allocation dans la boucle de rendu.'));
enfants.push(puce('will-change posé pendant l’animation uniquement, retiré ensuite.'));
enfants.push(puce('Les sprites de neige et les halos sont pré-rendus une fois, puis mis à l’échelle.'));

/* ---- 13. ce qui reste ---- */
enfants.push(titre('20. Ce qui reste à faire'));
enfants.push(
  tableau(
    ['Chantier', 'État'],
    [
      ['Wordle et Memory', 'Écrits, et branchés au registre des jeux. Les six jeux partagent désormais le même châssis'],
      ['Le sentier, zones creuses', 'La composition par scènes laisse encore des intervalles vides là où la traversée du serpentin ne dégage pas soixante-douze pixels d’un côté ou de l’autre. Ni faux ni fini'],
      ['Les lanternes du sentier', 'Leur flamme n’apparaît qu’une fois allumées par la progression : invisible tant qu’aucune porte n’est ouverte. Voulu, mais jamais vu en conditions réelles'],
      ['Le finale du 24', 'Écrit, mais avant le passage au bordeaux et au serpentin : à rejouer dans le nouveau décor'],
      ['Déploiement', 'Non commencé. Deux projets Firebase distincts prévus (dev et prod), hébergement Vercel'],
      ['Contenu 2026', 'Les visuels sont ceux de 2024. Ils se remplacent un par un via l’écran d’administration'],
      ['Filtre du classement', 'Séparer collaborateurs et clients — soulevé, non tranché'],
      ['Poids du dépôt', 'Les six planches sources pèsent neuf mégaoctets. Versionnées parce que le script de découpe en dépend ; à sortir du dépôt si cela devient gênant, mais il faut le décider tôt'],
    ],
  ),
);

/* ---- 14. la demande ---- */
enfants.push(titre('21. Ce que l’on vous demande'));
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

const sortieTexte = join('docs', 'etat-des-lieux.md');
writeFileSync(
  sortieTexte,
  `# Secret Forsides — état des lieux\n\n` +
    `*Document généré par \`npm run etat\`. Ne pas éditer à la main : il serait faux à la\n` +
    `première modification du code. Écrit pour être lu par quelqu'un — ou quelque chose — qui\n` +
    `n'a pas le dépôt sous la main, donc sans renvoi à un fichier sans dire ce que ce fichier fait.*\n\n` +
    plat.join('\n') +
    '\n',
  'utf8',
);

console.log(`${sortie}`);
console.log(`  ${sortieTexte}`);
console.log(`  ${enfants.length} blocs`);
console.log(`  code mesuré : ${m.app.lignes + m.components.lignes + m.lib.lignes + m.scripts.lignes} lignes`);
