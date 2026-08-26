/**
 * Assemble les prompts de planches, prêts à coller.
 *
 *   npm run prompt
 *
 * Un prompt = le bloc de style commun (`assets/STYLE.md`) suivi du bloc de la
 * planche (`assets/PLANCHES.md`). Les deux fichiers restent la source ; ce script
 * n'écrit que des copies jetables dans `assets/prompts/`, qu'on peut supprimer et
 * régénérer à volonté.
 *
 * C'est ce qui permet de tenir la règle de la chaîne de production : **une seule
 * définition du style**. Recopier le bloc à la main dans six prompts, c'est se
 * garantir six styles au bout de trois corrections.
 */

import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

const STYLE = join('assets', 'STYLE.md');
const PLANCHES = join('assets', 'PLANCHES.md');
const SORTIE = join('assets', 'prompts');

/** Les blocs délimités par une clôture ```, dans l'ordre du fichier.
 *
 *  La clôture ouvrante peut porter une étiquette de langage. C'est une
 *  correction, pas une commodité : la version précédente n'acceptait que la
 *  clôture nue, elle sautait donc l'ouverture d'un bloc ` ```bash ` — mais prenait
 *  sa **fermeture** pour une ouverture. Tout ce qui suivait dans le fichier se
 *  retrouvait apparié à contretemps, un bloc sur deux, et six planches sur douze
 *  disparaissaient sans le moindre message. Les blocs étiquetés sont ensuite
 *  écartés par leur première ligne, comme les autres. */
function blocs(fichier) {
  const texte = readFileSync(fichier, 'utf8');
  const trouves = texte.match(/```[a-z]*\r?\n[\s\S]*?\r?\n```/g) ?? [];
  return trouves.map((b) => b.replace(/^```[a-z]*\r?\n/, '').replace(/\r?\n```$/, ''));
}

/** Les trois blocs communs, dans l'ordre du fichier : les objets détourés, les
 *  bandes de paysage, les silhouettes.
 *
 *  Il n'y en avait qu'un tant que toutes les planches étaient des objets. Les
 *  bandes d'horizon en ont exigé un second — elles n'ont ni marge, ni fond
 *  magenta, ni perspective d'objet — et les silhouettes un troisième, parce
 *  qu'elles portent un liseré de lumière que les deux autres interdisent. */
const [COMMUN_OBJETS, COMMUN_BANDES, COMMUN_SILHOUETTES] = blocs(STYLE);
if (!COMMUN_OBJETS || !COMMUN_BANDES || !COMMUN_SILHOUETTES) {
  console.error(`${STYLE} : trois blocs communs attendus.`);
  process.exit(1);
}

// Seuls les blocs de planche comptent : le fichier contient aussi des exemples de
// ligne de commande, qui sont des blocs comme les autres pour un lecteur naïf.
// Une planche se reconnaît à sa première ligne, et c'est une signature suffisante.
const objets = blocs(PLANCHES).filter((b) => b.startsWith('MISE EN PLANCHE'));
const format = blocs(PLANCHES).find((b) => b.startsWith('FORMAT'));
const bandes = blocs(PLANCHES).filter((b) => b.startsWith('LES DEUX BANDES'));

if (objets.length !== 8 || !format || bandes.length !== 4) {
  console.error(
    `${PLANCHES} : ${objets.length} planche(s) d'objets (8 attendues), ` +
      `${bandes.length} bande(s) (4 attendues), format ${format ? 'trouvé' : 'MANQUANT'}.`,
  );
  process.exit(1);
}

/** Chaque planche, avec le ou les blocs à coller devant elle.
 *
 *  La table est explicite plutôt que déduite : la planche 7 est faite de
 *  silhouettes et la 8 d'un objet, alors que toutes deux commencent par
 *  « MISE EN PLANCHE ». Aucune règle sur le texte ne les distinguerait, et une
 *  règle qu'il faut deviner est une règle qui se trompera. */
const planches = [
  ...objets.slice(0, 6).map((b) => [COMMUN_OBJETS, b]),
  [COMMUN_SILHOUETTES, objets[6]],
  [COMMUN_OBJETS, objets[7]],
  // Les quatre bandes partagent en plus un bloc de format : même dimensions,
  // même découpe en deux moitiés, même différence entre le lointain et le proche.
  ...bandes.map((b) => [COMMUN_BANDES, format, b]),
];

mkdirSync(SORTIE, { recursive: true });
// On repart d'un dossier propre : un prompt d'une génération précédente qui
// traîne est plus dangereux qu'un dossier vide.
//
// Un fichier verrouillé ne doit pas faire échouer la régénération : sous Windows,
// un `.txt` ouvert dans Word tient son verrou, et l'on n'a aucune raison de
// refuser de travailler pour autant. On le signale et on continue — l'écriture qui
// suit écrasera de toute façon ce qui peut l'être.
for (const f of readdirSync(SORTIE)) {
  try {
    unlinkSync(join(SORTIE, f));
  } catch {
    console.warn(`  (${f} est verrouillé — sans doute ouvert quelque part)`);
  }
}

let verrouilles = 0;
planches.forEach((morceaux, i) => {
  const chemin = join(SORTIE, `planche-${i + 1}.txt`);
  try {
    writeFileSync(chemin, morceaux.join('\n\n') + '\n', 'utf8');
    console.log(`  ${chemin}`);
  } catch {
    verrouilles += 1;
    console.warn(`  ${chemin} — VERROUILLE, non reecrit (fermez-le et relancez)`);
  }
});

console.log('');
if (verrouilles) {
  console.log(`${planches.length - verrouilles} prompt(s) a jour, ${verrouilles} laisse(s) en l'etat.`);
  console.log('Les .txt se lisent mieux dans un editeur de texte : Word les verrouille, et');
  console.log('recopier depuis lui remplace les apostrophes droites par des typographiques.');
} else {
  console.log(`${planches.length} prompts assembles.`);
}
