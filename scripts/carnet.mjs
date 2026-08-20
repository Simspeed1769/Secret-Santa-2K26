/**
 * Génère « Carnet d'animation.docx » — la documentation des animations du calendrier.
 *
 *   node scripts/carnet.mjs
 *
 * Le document est destiné à être lu par quelqu'un qui n'ouvrira pas le code :
 * il explique ce qu'on voit, pourquoi c'est fait ainsi, et où régler quoi.
 */

import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/* ------------------------------------------------------------- les images --- */

/** Les captures font 1170 × 2532 : intégrées telles quelles, le document pèserait
 *  sept mégaoctets pour deux illustrations. On les ré-encode en JPEG à la taille
 *  d'affichage — un Word qu'on ne peut pas envoyer par courriel n'est pas un livrable. */
async function preparerImages(chemins) {
  const navigateur = await chromium.launch();
  const page = await navigateur.newPage();
  await page.goto('about:blank');
  const preparees = new Map();

  for (const [cle, chemin] of Object.entries(chemins)) {
    const absolu = join('docs', 'captures', chemin);
    if (!existsSync(absolu)) continue;
    const octets = Array.from(readFileSync(absolu));
    const uri = await page.evaluate(
      async ({ octets }) => {
        const bitmap = await createImageBitmap(
          new Blob([new Uint8Array(octets)], { type: 'image/png' }),
        );
        const largeur = 460;
        const canvas = document.createElement('canvas');
        canvas.width = largeur;
        canvas.height = Math.round((bitmap.height * largeur) / bitmap.width);
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/jpeg', 0.84);
      },
      { octets },
    );
    preparees.set(cle, Buffer.from(uri.split(',')[1], 'base64'));
  }

  await navigateur.close();
  return preparees;
}

const IMAGES = await preparerImages({
  aurore: 'wow/01-aurore.png',
  onde: 'wow/02-onde-de-choc.png',
});

/* ------------------------------------------------------------- la palette --- */

const NUIT = '0B1220';
const OR = 'A9834A';
const AMBRE = 'C2571F';
const ROUGE = 'C0281F';
const GRIS = '5A6472';
const TRAIT = 'D9D2C6';

const LARGEUR_TEXTE = 9360; // DXA, A4 moins les marges

/* --------------------------------------------------------------- fabriques --- */

const titre = (texte) =>
  new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 420, after: 160 },
    children: [new TextRun({ text: texte, color: NUIT, size: 30, bold: true })],
  });

const sousTitre = (texte) =>
  new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 280, after: 120 },
    children: [new TextRun({ text: texte, color: AMBRE, size: 24, bold: true })],
  });

const p = (texte, options = {}) =>
  new Paragraph({
    spacing: { after: options.after ?? 140, line: 300 },
    alignment: options.alignment,
    children: [
      new TextRun({
        text: texte,
        size: options.size ?? 21,
        color: options.color ?? '2B3140',
        italics: options.italics,
      }),
    ],
  });

/** Un paragraphe à plusieurs fragments, pour mettre un mot en valeur. */
const pRiche = (fragments) =>
  new Paragraph({
    spacing: { after: 140, line: 300 },
    children: fragments.map(
      ([texte, style = {}]) =>
        new TextRun({
          text: texte,
          size: 21,
          color: style.color ?? '2B3140',
          bold: style.bold,
          italics: style.italics,
          font: style.mono ? 'Consolas' : undefined,
        }),
    ),
  });

const puce = (texte) =>
  new Paragraph({
    numbering: { reference: 'puces', level: 0 },
    spacing: { after: 90, line: 290 },
    children: [new TextRun({ text: texte, size: 21, color: '2B3140' })],
  });

/** Un encadré : une idée qu'on veut voir même en feuilletant. */
const encadre = (texte) =>
  new Paragraph({
    spacing: { before: 200, after: 220 },
    indent: { left: 220 },
    border: { left: { style: BorderStyle.SINGLE, size: 18, color: OR, space: 14 } },
    children: [new TextRun({ text: texte, size: 21, italics: true, color: '3A3327' })],
  });

const cellule = (texte, { entete = false, largeur, mono = false } = {}) =>
  new TableCell({
    width: { size: largeur, type: WidthType.DXA },
    margins: { top: 90, bottom: 90, left: 130, right: 130 },
    shading: entete ? { type: ShadingType.CLEAR, fill: 'F2EEE6' } : undefined,
    children: [
      new Paragraph({
        spacing: { after: 0, line: 260 },
        children: [
          new TextRun({
            text: texte,
            size: 19,
            bold: entete,
            color: entete ? NUIT : '2B3140',
            font: mono ? 'Consolas' : undefined,
          }),
        ],
      }),
    ],
  });

const tableau = (entetes, lignes, proportions, colonnesMono = []) => {
  const largeurs = proportions.map((part) => Math.round(LARGEUR_TEXTE * part));
  return new Table({
    width: { size: LARGEUR_TEXTE, type: WidthType.DXA },
    columnWidths: largeurs,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: TRAIT },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: TRAIT },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: TRAIT },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    },
    rows: [
      new TableRow({
        tableHeader: true,
        children: entetes.map((t, i) => cellule(t, { entete: true, largeur: largeurs[i] })),
      }),
      ...lignes.map(
        (ligne) =>
          new TableRow({
            children: ligne.map((t, i) =>
              cellule(t, { largeur: largeurs[i], mono: colonnesMono.includes(i) }),
            ),
          }),
      ),
    ],
  });
};

/** Une capture, à hauteur fixe, légendée. */
function capture(cle, legende, hauteur = 300) {
  const donnees = IMAGES.get(cle);
  if (!donnees) return [p(`(capture manquante : ${cle})`, { italics: true })];

  const largeur = Math.round((hauteur * 390) / 844);
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 220, after: 80 },
      children: [
        new ImageRun({
          type: 'jpg',
          data: donnees,
          transformation: { width: largeur, height: hauteur },
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 260 },
      children: [new TextRun({ text: legende, size: 17, italics: true, color: GRIS })],
    }),
  ];
}

/* ----------------------------------------------------------------- contenu --- */

const document = new Document({
  creator: 'Forsides',
  title: "Carnet d'animation — Calendrier de l'Avent",
  description: "Ce que la scène fait, pourquoi elle le fait ainsi, et où la régler.",
  numbering: {
    config: [
      {
        reference: 'puces',
        levels: [
          {
            level: 0,
            format: LevelFormat.BULLET,
            text: '•',
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 420, hanging: 220 } } },
          },
        ],
      },
    ],
  },
  styles: {
    default: {
      document: { run: { font: 'Calibri', size: 21 } },
    },
  },
  sections: [
    {
      properties: { page: { margin: { top: 1100, bottom: 1100, left: 1080, right: 1080 } } },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({ text: "Carnet d'animation · Forsides   ", size: 16, color: GRIS }),
                new TextRun({ children: [PageNumber.CURRENT], size: 16, color: GRIS }),
              ],
            }),
          ],
        }),
      },
      children: [
        /* ------------------------------------------------------- couverture --- */
        new Paragraph({ spacing: { before: 1400 }, children: [] }),
        new Paragraph({
          spacing: { after: 60 },
          children: [
            new TextRun({
              text: "CALENDRIER DE L'AVENT",
              size: 18,
              bold: true,
              color: OR,
              characterSpacing: 90,
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: 200 },
          children: [new TextRun({ text: "Carnet d'animation", size: 56, bold: true, color: NUIT })],
        }),
        new Paragraph({
          spacing: { after: 700 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: ROUGE, space: 10 } },
          children: [
            new TextRun({
              text: 'Ce que la scène fait, pourquoi elle le fait ainsi, et où la régler.',
              size: 24,
              color: GRIS,
            }),
          ],
        }),
        p(
          "Ce document décrit la couche visuelle du calendrier : la neige, le foyer, la guirlande, le traîneau, l'aurore, et la manière dont ces systèmes se répondent. Il s'adresse autant à qui devra la faire évoluer qu'à qui voudra simplement comprendre ce qu'il regarde.",
        ),
        p(
          "Il ne remplace pas CLAUDE.md, qui porte les règles du projet, ni le code, qui est commenté. Il donne la vue d'ensemble que ni l'un ni l'autre ne peut donner.",
          { color: GRIS },
        ),

        /* ------------------------------------------------------- le principe --- */
        titre('1. Le principe : des systèmes qui se parlent'),
        p(
          "La plupart des interfaces animées empilent des effets indépendants : une neige qui tombe, un halo qui pulse, un bouton qui rebondit. Chacun est correct, l'ensemble reste plat. Ce qui manque n'est pas la qualité de l'animation, c'est le lien entre les animations.",
        ),
        p("Le calendrier applique la règle inverse. Trois exemples :"),
        puce(
          "Ouvrir une porte émet une gerbe dorée — et propage une onde qui repousse physiquement les flocons alentour. Deux systèmes qui ne se connaissent pas se retrouvent liés par l'air.",
        ),
        puce(
          "Un seul vent souffle sur la scène. La neige y dérive, les ampoules de la guirlande s'y balancent, chacune avec son propre déphasage. Personne ne remarquera la corrélation ; tout le monde sentira qu'il y a de l'air.",
        ),
        puce(
          "Le nombre de portes terminées commande l'obscurité du ciel, l'intensité du foyer, la présence de l'aurore et le halo de chaque ampoule. Une seule valeur, quatre conséquences visuelles.",
        ),
        encadre(
          "Un joueur ne saura jamais dire pourquoi une scène paraît vivante. Il le sentira parce que les choses réagissent les unes aux autres, comme dans un lieu — et pas les unes à côté des autres, comme sur une page.",
        ),

        /* ---------------------------------------------------------- le budget --- */
        titre('2. Le budget'),
        p(
          "La cible est de soixante images par seconde sur un téléphone Android de milieu de gamme. Tout ce qui suit en découle, et rien n'y déroge.",
        ),
        tableau(
          ['Règle', 'Raison'],
          [
            [
              "On n'anime que transform et opacity",
              "Tout le reste — largeur, position, ombre, filtre — force le navigateur à recalculer la mise en page ou à repeindre, à chaque image.",
            ],
            [
              'Une seule boucle d’animation',
              'Neige, aurore, traîneau, particules, étoiles filantes et vent partagent le même rendez-vous par image. Six boucles, ce serait six réveils du compositeur.',
            ],
            [
              'Aucune allocation dans une boucle de rendu',
              'Les flocons, les particules et les grains de traînée viennent de tableaux alloués une fois pour toutes. Créer un objet par image met le ramasse-miettes à genoux.',
            ],
            [
              'Les dégradés sont pré-calculés',
              "Les flocons existent en douze variantes (trois plans, quatre températures). Colorer la neige selon la chaleur du foyer ne coûte donc aucun dessin supplémentaire.",
            ],
            [
              'La qualité se dégrade toute seule',
              "Au-delà de trente images consécutives à plus de vingt millisecondes, la densité de neige baisse d'un cran. L'appareil décide, pas nous.",
            ],
          ],
          [0.36, 0.64],
        ),
        p(
          "Une seule exception est tolérée dans tout le projet, et elle est documentée : le tracé de l'anneau au générique, un chemin unique animé pendant une seconde, hors de tout défilement.",
          { color: GRIS },
        ),

        /* ------------------------------------------------------- l'inventaire --- */
        titre('3. Inventaire'),
        p('Ce que la scène contient, du fond vers l’avant.'),
        tableau(
          ['Élément', 'Comportement', 'Coût'],
          [
            ['Aurore', 'Trois rubans ambre et rose, apparaissent avec la progression', 'canvas'],
            ['Lune', 'Fixe, discrète, le traîneau passe devant', 'CSS'],
            ['Étoiles filantes', 'Une toutes les 40 à 100 secondes, jamais deux à la fois', 'canvas'],
            ['Traîneau', 'Traverse le ciel, ralentit sur le jour courant, se pose au finale', 'canvas'],
            ['Foyer', 'Trois couches, respiration lente, intensité liée à la progression', 'CSS'],
            ['Neige', 'Trois plans, douze teintes, sensible au vent et aux ondes', 'canvas'],
            ['Voile de nuit', "Opaque le premier soir, absent le 24", 'CSS'],
            ['Guirlande', 'Une ampoule par porte terminée, balancement au vent', 'CSS + SVG'],
            ['Portes', 'Trois états, retournement 3D, neige qui s’accumule', 'CSS'],
            ['Gerbe dorée', 'Champ de dérive, pesanteur propre à chaque grain', 'canvas'],
          ],
          [0.22, 0.6, 0.18],
        ),

        /* ------------------------------------------------------ les nouveautés --- */
        titre('4. Ce qui a été ajouté'),

        sousTitre("L'aurore"),
        p(
          "Ambre et rose, jamais verte. Les aurores rouges existent réellement aux basses latitudes, et une aurore verte au-dessus d'un calendrier Forsides aurait été une faute de goût doublée d'une faute de marque.",
        ),
        pRiche([
          ['Elle est liée à la progression : ', {}],
          ['invisible avant la huitième porte', { bold: true }],
          [
            ", elle s'installe ensuite et devient franche le 24. C'est la récompense la plus discrète du calendrier — personne ne la remarquera le 3 décembre, tout le monde la verra le 20 sans savoir quand elle est arrivée.",
            {},
          ],
        ]),
        p(
          "Techniquement : ni bruit de Perlin, ni shader. Trois rubans, chacun décrit par une somme de quatre sinusoïdes déphasées — deux lentes qui donnent la silhouette, deux rapides qui donnent le frémissement. Leur somme ne se répète pas à l'échelle d'une soirée, ce qui suffit largement. Chaque colonne est un dégradé vertical dessiné en mode additif ; c'est l'accumulation qui fait la lumière.",
        ),
        ...capture('aurore', "L'aurore à vingt lumières sur vingt-quatre."),

        sousTitre("L'onde de choc"),
        p(
          "Quand une porte s'ouvre, elle ne se contente pas d'émettre des paillettes : elle déplace l'air. Une onde part du centre de la porte, s'élargit en ralentissant, et pousse les flocons qu'elle traverse.",
        ),
        p(
          "Le détail qui compte : l'onde est un anneau, pas une explosion. Un flocon n'est poussé que s'il se trouve sur le front, à moins de quatre-vingt-dix pixels du rayon courant. Une explosion pousserait tout ce qui est à l'intérieur, ce qui ne ressemble à rien de réel.",
        ),
        ...capture('onde', "L'anneau de flocons écartés, deux dixièmes de seconde après l'ouverture."),

        sousTitre('Le vent'),
        p(
          "Un vent constant ne se remarque pas ; un vent qui change sans cesse donne le tournis. La recette retenue est un fond presque immobile, traversé de bourrasques brèves et franches toutes les dix à vingt-cinq secondes, chacune montant et retombant en cloche.",
        ),
        p(
          "Les plans lointains y résistent moins que les plans proches : la profondeur se creuse sans qu'on ait rien de plus à dessiner. Les ampoules de la guirlande subissent le même vent, mais avec un déphasage propre à chacune — sans ce décalage, les vingt-quatre bougeraient d'un bloc et trahiraient la simulation.",
        ),

        sousTitre('Les étoiles filantes'),
        p(
          "Une toutes les quarante à cent secondes, jamais deux à la fois, jamais annoncées, jamais sonorisées. Tout l'effet tient à ce qu'on l'ait presque manquée. Elles s'allument vite et s'éteignent lentement — l'inverse produirait un projectile.",
        ),

        /* --------------------------------------------------------- les refus --- */
        titre('5. Ce qu’on ne fait jamais'),
        tableau(
          ['Interdit', 'Pourquoi'],
          [
            ['Flash blanc entre deux écrans', 'Sur fond nuit, c’est une agression rétinienne.'],
            [
              'Apparition sans transition',
              "Un élément qui existe soudain n'a pas d'origine ; l'œil le lit comme un défaut d'affichage.",
            ],
            ['Zone tactile sous 44 pixels', 'Plancher absolu. Le standard du projet est 64.'],
            [
              'Animer autre chose que transform et opacity',
              'Layout ou repaint à chaque image : le framerate ne tient pas.',
            ],
            ['Attente sans occupation visuelle', 'Au-delà de 150 millisecondes, un écran figé se lit comme un bug.'],
            ['Vert décoratif', "La chaleur vient de la lumière, pas du sapin. Un seul pin très désaturé est admis, en valeur d'ombre."],
            ['Emoji dans un texte', 'Des clients assureurs lisent ces écrans.'],
          ],
          [0.38, 0.62],
        ),

        /* -------------------------------------------------------- les réglages --- */
        titre('6. Où régler quoi'),
        p(
          "Chaque effet a une poignée de valeurs qui décident de tout. Elles sont regroupées en tête de leur fichier, jamais éparpillées.",
        ),
        tableau(
          ['Ce qu’on veut changer', 'Fichier', 'Valeur'],
          [
            ["L'obscurité du premier soir", 'components/fx/Scene.tsx', 'nuit = 0.75'],
            ["Le moment où l'aurore apparaît", 'components/fx/Aurore.tsx', 'eveil, seuil 0.32'],
            ['La force du vent', 'lib/vent.ts', 'rafale, ±0.35'],
            ["La portée d'une onde de choc", 'lib/vent.ts', 'front 90 px, force 260'],
            ['La fréquence des filantes', 'components/fx/Filantes.tsx', '40 000 à 100 000 ms'],
            ['La cadence du traîneau', 'lib/sleigh.ts', 'CADENCE_MIN / MAX'],
            ['Le ralentissement sur le jour courant', 'components/fx/Sleigh.tsx', 'facteur 0.55'],
            ['La densité de neige', 'components/fx/Snowfield.tsx', 'base, plafond 230'],
            ['Les ressorts', 'lib/motion.ts', 'SPRING.pop / door / sheet / micro'],
            ['Le niveau du fond sonore', 'lib/audio/engine.ts', 'AMBIANCE_VOLUME = 0.09'],
          ],
          [0.4, 0.36, 0.24],
          [1, 2],
        ),

        /* ----------------------------------------------------- l'accessibilité --- */
        titre('7. Mouvement réduit'),
        p(
          "Tout ce document décrit le comportement par défaut. Quand le système de l'utilisateur demande à réduire les animations, la scène se simplifie sans jamais se vider.",
        ),
        tableau(
          ['Effet', 'Version réduite'],
          [
            ['Neige, aurore, filantes, traîneau', 'supprimés'],
            ['Générique de trois secondes', 'fondu de 600 millisecondes'],
            ['Retournement de porte', 'fondu et échelle, 200 millisecondes'],
            ['Pulsation du jour courant', 'halo fixe'],
            ['Gerbe dorée', 'supprimée'],
            ['Parallaxe au gyroscope', 'désactivée'],
            ['Finale du 24', 'raccourci, sans mouvement — mais le message reste dû'],
            ['Son et retour haptique', 'conservés : ce sont d’autres canaux sensoriels'],
          ],
          [0.42, 0.58],
        ),
        encadre(
          "Le foyer, lui, continue de brûler. Réduire le mouvement ne veut pas dire éteindre la lumière : la chaleur de la scène ne dépend d'aucune animation.",
        ),

        /* ------------------------------------------------------ la vérification --- */
        titre('8. Comment on vérifie'),
        p(
          "Une direction artistique ne se juge pas sur une capture d'écran de développeur. Toutes les images de ce document ont été produites par script, dans un vrai navigateur, au format sur lequel l'interface est conçue : 390 × 844 pixels.",
        ),
        tableau(
          ['Commande', 'Ce qu’elle produit'],
          [
            ['npm run shots', 'chaque écran, plus les variantes mouvement réduit et desktop'],
            ['npm run arc', 'trois états de guirlande, la transition de porte, le finale'],
            ['npm run jeux', 'les quatre jeux à leurs moments clés'],
            ['npm run filmstrip', 'six vignettes d’un passage de traîneau'],
            ['npm run planche', 'une page de comparaison avant / après, autonome'],
          ],
          [0.32, 0.68],
          [0],
        ),
        p(
          "Trois choses ne se jugent pas sur image et doivent être vues sur un téléphone : la parallaxe au gyroscope, le rythme du finale, et le niveau du fond sonore. Pour ce dernier, le test consiste à le couper : la scène doit brusquement devenir une image.",
          { color: GRIS },
        ),
      ],
    },
  ],
});

const sortie = "Carnet d'animation.docx";
const octets = await Packer.toBuffer(document);
writeFileSync(sortie, octets);
console.log(`${sortie} — ${(octets.length / 1024).toFixed(0)} ko`);
