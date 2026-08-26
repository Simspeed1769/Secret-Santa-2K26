/**
 * Découpe une planche générée en objets détourés, prêts à afficher.
 *
 *   npm run decoupe -- assets/chalet.png --planche=6
 *   npm run decoupe -- assets/planches/planche-1.png --planche=1
 *   npm run decoupe -- assets/chalet.png --planche=6 --sec     (essai à blanc)
 *
 * L'entrée est une planche telle que la rend l'outil de génération : plusieurs
 * objets posés en grille sur un aplat magenta (voir `assets/STYLE.md`). La sortie
 * est un fichier WebP par objet, détouré, à fond transparent, nommé et rangé.
 *
 * ------------------------------------------------------------------------------
 * 1. TROUVER LES CASES — sans faire confiance à la grille
 *
 * On ne divise pas l'image en parts égales : un générateur ne pose jamais ses
 * objets exactement sur une grille, et une case décalée de vingt pixels coupe une
 * oreille de renne. On cherche donc les *couloirs de fond* — les lignes puis les
 * colonnes entièrement magenta — et les cases sont ce qui reste entre eux.
 *
 * L'ordre compte : on découpe d'abord en bandes horizontales, puis chaque bande
 * en colonnes. Deux objets de hauteurs différentes sur une même rangée n'ont
 * aucune raison de partager leurs couloirs verticaux avec la rangée voisine.
 *
 * 2. DÉTOURER — par un canal alpha continu, pas par un seuil
 *
 * Un seuil binaire (« magenta ou pas ») laisse un liseré rose tout autour de
 * l'objet : les pixels du bord sont un mélange de l'objet et du fond, et ils
 * tombent d'un côté ou de l'autre sans nuance.
 *
 * On mesure donc la « magenta-ité » de chaque pixel :
 *
 *     m = min(rouge, bleu) − vert
 *
 * Elle vaut 255 sur le fond pur, et — c'est la raison de ce choix — elle est
 * quasi nulle sur *toutes* les couleurs de la palette : bordeaux 1, rouge −10,
 * or −69, neige −5, givre −25, nuit −7. Le rouge de la marque est le piège que
 * cette formule évite : avec un simple « beaucoup de rouge », il aurait été à
 * moitié effacé.
 *
 * Mieux : sur un pixel de bord, `m` décroît linéairement avec la couverture. Un
 * mélange à 50 % donne m ≈ 128. L'opacité se lit donc directement :
 *
 *     alpha = 1 − m / 255
 *
 * 3. DÉCONTAMINER — enlever le magenta resté dans la couleur
 *
 * Un pixel de bord à demi opaque contient encore une demi-dose de fond. Le garder
 * tel quel donne un contour violacé dès qu'on le pose sur la page sombre. On
 * retire donc la part du fond avant de déclarer la couleur :
 *
 *     couleur = (observée − (1 − alpha) × magenta) / alpha
 *
 * C'est l'inverse exact du mélange qui a produit le pixel.
 *
 * 3 bis. DÉ-FRANGER — interdire le magenta, plutôt que le soustraire
 *
 * La décontamination est exacte en théorie et fragile en pratique : sur un pixel
 * très transparent, on divise par un alpha proche de zéro, et le moindre bruit de
 * compression ressort multiplié. C'est là — et seulement là — que naît le liseré
 * rose qu'on voit autour d'une neige ou d'un buisson givré.
 *
 * On applique donc une borne, après coup :
 *
 *     vert = max(vert, min(rouge, bleu))
 *
 * Autrement dit : plus aucun pixel n'a le droit d'être magenta. C'est sans effet
 * sur la palette du projet, parce qu'aucune de ses couleurs ne l'est — la plus
 * proche est le bordeaux, à une unité près, ce qui ne se voit pas.
 *
 * L'autre méthode possible — éroder d'un pixel puis ré-adoucir — a été écartée :
 * elle mange un pixel sur des objets qui n'en font que deux cents, et elle durcit
 * précisément les bords doux qu'on cherche à garder.
 *
 * 4. EXPORTER — à la bonne taille, jamais plus grande
 *
 * Chaque objet a une largeur cible, tirée de sa taille d'affichage réelle. Si la
 * planche est plus petite que la cible, on l'exporte tel quel : agrandir une
 * image générée n'ajoute aucun détail, ça ne fait qu'alourdir le fichier et
 * ramollir les bords. Le script le dit et continue.
 */

import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';

let sharp;
try {
  sharp = (await import('sharp')).default;
} catch {
  console.error("sharp est introuvable. Il arrive normalement avec Next ; sinon : npm i -D sharp");
  process.exit(1);
}

/* ------------------------------------------------------------------ manifeste --- */

/** Le nouveau décor, **à côté** de l'ancien et non par-dessus.
 *
 *  Les planches 2 et 3 contiennent `couronne`, `cloches`, `renne`, `bonhomme` et
 *  `cadeaux-pile` : cinq noms que porte déjà l'ancien jeu d'emoji 3D. Écrire dans
 *  `images/motifs/` aurait remplacé ces cinq-là au fil des découpes et laissé les
 *  vingt-cinq autres, sans moyen de revenir en arrière — un sentier moitié peint,
 *  moitié rendu, et aucun endroit où le voir.
 *
 *  Deux dossiers, donc, tant que la bascule n'est pas faite. Le jour où elle l'est,
 *  `images/motifs/` se supprime d'un bloc et la question ne se repose plus. */
const DECOR = join('public', 'images', 'decor');

/** Ce que contient chaque planche, dans l'ordre de lecture (gauche à droite,
 *  puis rangée suivante). C'est cet ordre qui donne son nom à chaque objet :
 *  il doit correspondre à `assets/PLANCHES.md`, qui est la source. */
const PLANCHES = {
  1: {
    titre: 'Le relief',
    dossier: DECOR,
    objets: [
      ['sapin-grand', 420],
      ['sapin-moyen', 380],
      ['sapin-petit', 300],
      ['sapins-trois', 420],
      ['rocher', 300],
      ['rochers-trois', 340],
      ['congere', 340],
      ['buisson-givre', 300],
    ],
  },
  2: {
    titre: 'Les objets de fête',
    dossier: DECOR,
    objets: [
      ['cadeau-bordeaux', 240],
      ['cadeau-neige', 240],
      ['cadeaux-pile', 260],
      ['boule-rouge', 220],
      ['boule-neige', 220],
      ['cloches', 240],
      ['couronne', 260],
      ['canne', 220],
    ],
  },
  3: {
    titre: 'La vie',
    dossier: DECOR,
    objets: [
      ['renne', 300],
      ['renne-faon', 260],
      ['bonhomme', 300],
      ['bonhomme-bonnet', 260],
      ['oiseau', 200],
      ['oiseaux-deux', 240],
      ['lapin', 240],
      ['lapin-blotti', 220],
    ],
  },
  4: {
    titre: 'Le mobilier du chemin',
    dossier: DECOR,
    objets: [
      ['lanterne', 360],
      ['lanterne-potence', 360],
      ['poteau', 300],
      ['poteau-anneau', 300],
      ['panneau', 340],
      ['panneau-fleche', 340],
      ['barriere', 400],
      ['portillon', 360],
    ],
  },
  5: {
    titre: "L'arrière-plan",
    dossier: join('public', 'images', 'fonds'),
    objets: [
      ['nuage-long', 1170],
      ['nuage-rond', 900],
      ['nuage-effiloche', 1170],
      ['brume', 1400],
      ['montagnes', 2340],
      ['montagne', 1400],
      ['sapins-horizon', 2340],
      ['sapins-lointain', 2340],
    ],
  },
  7: {
    titre: 'Le traîneau — cinq silhouettes',
    dossier: DECOR,
    /** La sixième case est vide : la planche en compte cinq, en grille 3 × 2.
     *
     *  Ces dessins remplacent la silhouette tracée au canvas
     *  (`components/fx/silhouette.ts`), qui était lisible en vol — à trente
     *  pixels et en mouvement, une forme suffit — et illisible à l'arrêt près du
     *  chalet, où on a tout le temps de la regarder. Un trait de code ne vaut pas
     *  un dessin dès qu'on s'arrête dessus. */
    objets: [
      ['traineau-gare', 450],
      ['pere-noel', 270],
      ['renne-debout', 330],
      ['renne-repos', 330],
      ['attelage', 570],
    ],
  },
  8: {
    titre: 'Le lac gelé',
    dossier: DECOR,
    objets: [['lac-gele', 900]],
  },
  6: {
    titre: 'Le chalet — on ne garde que l’état éteint',
    dossier: 'public',
    /** **Un seul des trois états est écrit, et c’est délibéré.**
     *
     *  La planche en porte trois, mais ce ne sont pas trois états du même dessin :
     *  ce sont trois générations distinctes. Le toit, la cheminée et l’assemblage
     *  des rondins diffèrent de l’une à l’autre — un fondu entre elles ferait
     *  sauter la maison au lieu de l’allumer.
     *
     *  Et les deux autres portent leurs fenêtres **peintes en jaune** : de
     *  l’éclairage cuit dans l’image, ce que `assets/STYLE.md` interdit
     *  explicitement. Une fenêtre peinte allumée est allumée le 1er décembre, et
     *  ne peut plus rien raconter des vingt-trois soirs suivants.
     *
     *  La lumière est donc rendue par le code : une lueur chaude par ouverture,
     *  posée une fois en coordonnées relatives (voir `components/calendar/Chalet.tsx`).
     *  Une image au lieu de trois, et l’allumage un par un en prime.
     *
     *  Les deux cases ignorées restent déclarées : la découpe vérifie qu’elle
     *  trouve autant de cases que d’entrées, et supprimer les lignes ferait
     *  échouer la planche entière sur un décompte. */
    objets: [
      ['chalet-eteint', 760],
      null,
      null,
    ],
  },
};

/* ----------------------------------------------------------------- arguments --- */

const args = process.argv.slice(2);
const source = args.find((a) => !a.startsWith('--'));
const opt = (nom, defaut) => {
  const t = args.find((a) => a.startsWith(`--${nom}=`));
  return t ? t.slice(nom.length + 3) : defaut;
};
const flag = (nom) => args.includes(`--${nom}`);

const SEC = flag('sec');

/** Le numéro peut venir du nom du fichier : `planche-3.png`, `planche3.png`.
 *  C'est lui qui choisit les noms et les tailles des objets — se tromper de
 *  numéro écrit huit fichiers sous les noms d'une autre planche, et rien ne le
 *  signale. Le déduire du nom retire une occasion de se tromper. */
function numeroDuNom(chemin) {
  // Une a huit. Les planches 9 a 12 sont des bandes de paysage et se decoupent
  // avec `npm run bande` : elles n'ont ni fond magenta ni couloirs.
  const trouve = /planche[-_ ]?([1-8])/i.exec(basename(chemin ?? ''));
  return trouve ? Number(trouve[1]) : NaN;
}

const numero = args.some((a) => a.startsWith('--planche=')) ? Number(opt('planche', '')) : numeroDuNom(source);

if (!source || !existsSync(source)) {
  console.error('Usage : npm run decoupe -- <planche.png> --planche=<1-8> [--sec]');
  if (source) console.error(`Fichier introuvable : ${source}`);
  process.exit(1);
}

const planche = PLANCHES[numero];
if (!planche) {
  console.error("Impossible de savoir de quelle planche il s'agit.");
  console.error(`Nommer le fichier « planche-3.png », ou passer --planche=3. Reçu : ${basename(source)}`);
  process.exit(1);
}

const dossier = opt('sortie', planche.dossier);

/* ------------------------------------------------------------------ détourage --- */

/** Magenta-ité d'un pixel : 255 sur le fond, ~0 sur toute la palette du projet. */
const magentaite = (r, g, b) => Math.min(r, b) - g;

/** Marges de la rampe d'opacité. En deçà, le pixel est plein ; au-delà, il est
 *  vide. Elles absorbent le bruit de compression sans manger le dégradé du bord. */
const PLEIN = 14;
const VIDE = 236;

function opacite(r, g, b) {
  const m = magentaite(r, g, b);
  if (m <= PLEIN) return 1;
  if (m >= VIDE) return 0;
  return 1 - (m - PLEIN) / (VIDE - PLEIN);
}

/* ---------------------------------------------------------------------- bandes --- */

/** Les intervalles occupés d'un profil booléen : `[[début, fin], …]`.
 *  `creux` est le nombre de lignes vides qu'on tolère à l'intérieur d'un objet —
 *  une lanterne suspendue a du fond entre sa potence et son corps. */
function bandes(occupe, creux) {
  const out = [];
  let debut = -1;
  let vides = 0;

  for (let i = 0; i < occupe.length; i += 1) {
    if (occupe[i]) {
      if (debut < 0) debut = i;
      vides = 0;
    } else if (debut >= 0) {
      vides += 1;
      if (vides > creux) {
        out.push([debut, i - vides]);
        debut = -1;
        vides = 0;
      }
    }
  }
  if (debut >= 0) out.push([debut, occupe.length - 1 - vides]);
  return out;
}

/* -------------------------------------------------------------------- programme --- */

const { data, info } = await sharp(readFileSync(source)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;

console.log(`\nPlanche ${numero} — ${planche.titre}`);
console.log(`  ${basename(source)} · ${W} × ${H}\n`);

/** Un pixel appartient à un objet dès qu'il n'est pas franchement du fond.
 *  Le seuil est bas : mieux vaut garder un pixel de bord que le perdre. */
const plein = new Uint8Array(W * H);
for (let i = 0, p = 0; p < W * H; p += 1, i += 4) {
  plein[p] = magentaite(data[i], data[i + 1], data[i + 2]) < 200 ? 1 : 0;
}

// Une ligne, puis une colonne, ne comptent que si elles portent assez de matière :
// un pixel isolé de bruit de compression ne doit pas souder deux cases.
const MINIMUM = 3;
/** Tolérance de creux, en fraction de la dimension : un objet peut être troué. */
const CREUX = 0.02;

const profilY = new Array(H).fill(false);
for (let y = 0; y < H; y += 1) {
  let n = 0;
  for (let x = 0; x < W; x += 1) n += plein[y * W + x];
  profilY[y] = n >= MINIMUM;
}

const cases = [];
for (const [y0, y1] of bandes(profilY, Math.round(H * CREUX))) {
  const profilX = new Array(W).fill(false);
  for (let x = 0; x < W; x += 1) {
    let n = 0;
    for (let y = y0; y <= y1; y += 1) n += plein[y * W + x];
    profilX[x] = n >= MINIMUM;
  }
  for (const [x0, x1] of bandes(profilX, Math.round(W * CREUX))) {
    // Boîte serrée : la bande verticale vaut pour toute la rangée, pas pour cet
    // objet-ci. On la resserre sur ce qu'il occupe réellement.
    let ymin = y1;
    let ymax = y0;
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (plein[y * W + x]) {
          if (y < ymin) ymin = y;
          if (y > ymax) ymax = y;
          break;
        }
      }
    }
    cases.push({ x0, x1, y0: ymin, y1: ymax });
  }
}

const attendu = planche.objets.length;
if (cases.length !== attendu) {
  console.error(`${cases.length} objet(s) détecté(s), ${attendu} attendu(s).`);
  console.error('Les cases trouvées :');
  cases.forEach((c, i) => console.error(`  ${i + 1}. ${c.x1 - c.x0 + 1} × ${c.y1 - c.y0 + 1} en (${c.x0}, ${c.y0})`));
  console.error('\nDeux objets qui se touchent sont lus comme un seul, un objet troué comme deux.');
  console.error('Régénérer la planche avec plus de vide entre les cases est plus sûr que bricoler ici.');
  process.exit(1);
}

// Les états d'un même objet sont ramenés à une toile commune, sinon le fondu de
// l'un à l'autre fait sauter le dessin. Chaque état garde sa propre boîte serrée
// — c'est elle l'alignement — et on complète autour.
const toile = planche.aligne
  ? {
      w: Math.max(...cases.map((c) => c.x1 - c.x0 + 1)),
      h: Math.max(...cases.map((c) => c.y1 - c.y0 + 1)),
    }
  : null;

if (toile) console.log(`  Alignement des états sur une toile commune de ${toile.w} × ${toile.h}\n`);

if (!SEC) mkdirSync(dossier, { recursive: true });

let ecrits = 0;

for (let i = 0; i < cases.length; i += 1) {
  const { x0, x1, y0, y1 } = cases[i];
  // Une entrée nulle est une case volontairement laissée sur la planche : elle
  // compte pour la détection, elle ne produit pas de fichier.
  if (!planche.objets[i]) continue;
  const [nom, cible] = planche.objets[i];
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;

  const larg = toile ? toile.w : w;
  const haut = toile ? toile.h : h;
  const decX = toile ? Math.round((toile.w - w) / 2) : 0;
  const decY = toile ? Math.round((toile.h - h) / 2) : 0;

  const sortie = Buffer.alloc(larg * haut * 4, 0);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i0 = ((y0 + y) * W + (x0 + x)) * 4;
      const r = data[i0];
      const g = data[i0 + 1];
      const b = data[i0 + 2];
      const a = opacite(r, g, b);
      if (a <= 0) continue;

      // Décontamination : on retire la part de fond restée dans un pixel de bord.
      const net = (v, fond) => Math.max(0, Math.min(255, Math.round((v - (1 - a) * fond) / a)));

      const nr = net(r, 255);
      let ng = net(g, 0);
      const nb = net(b, 255);

      // Dé-frange : aucun pixel n'a le droit de rester magenta. Voir l'en-tête.
      const plancher = Math.min(nr, nb);
      if (ng < plancher) ng = plancher;

      const k = ((decY + y) * larg + (decX + x)) * 4;
      sortie[k] = nr;
      sortie[k + 1] = ng;
      sortie[k + 2] = nb;
      sortie[k + 3] = Math.round(a * 255);
    }
  }

  const echelle = cible < larg ? cible / larg : 1;
  const finalW = Math.round(larg * echelle);
  const finalH = Math.round(haut * echelle);
  const note = echelle === 1 && cible > larg ? `  (cible ${cible} px — la planche n'en donne que ${larg}, non agrandi)` : '';

  const chemin = join(dossier, `${nom}.webp`);
  if (SEC) {
    console.log(`  ${chemin} — ${finalW} × ${finalH}${note}`);
    continue;
  }

  let image = sharp(sortie, { raw: { width: larg, height: haut, channels: 4 } });
  if (echelle !== 1) image = image.resize(finalW, finalH, { fit: 'fill', kernel: 'lanczos3' });
  await image.webp({ quality: 92, alphaQuality: 100, effort: 6 }).toFile(chemin);

  ecrits += 1;
  console.log(`  ${chemin} — ${finalW} × ${finalH}${note}`);
}

const ignores = cases.length - planche.objets.filter(Boolean).length;
if (ignores > 0) console.log(`\n  ${ignores} case(s) ignorée(s) — voir le manifeste.`);

console.log(
  SEC
    ? '\nEssai à blanc : rien n’a été écrit.\n'
    : `\n${ecrits} objet(s) écrit(s) dans ${dossier}/\n`,
);
