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

/** Les blocs délimités par une clôture ``` nue, dans l'ordre du fichier. */
function blocs(fichier) {
  const texte = readFileSync(fichier, 'utf8');
  const trouves = texte.match(/```\r?\n[\s\S]*?\r?\n```/g) ?? [];
  return trouves.map((b) => b.replace(/^```\r?\n/, '').replace(/\r?\n```$/, ''));
}

const commun = blocs(STYLE)[0];
if (!commun) {
  console.error(`Aucun bloc de style trouvé dans ${STYLE}.`);
  process.exit(1);
}

// Seuls les blocs de planche comptent : le fichier contient aussi des exemples de
// ligne de commande, qui sont des blocs comme les autres pour un lecteur naïf.
// Une planche se reconnaît à sa première ligne, et c'est une signature suffisante.
const planches = blocs(PLANCHES).filter((b) => b.startsWith('MISE EN PLANCHE'));
if (planches.length !== 6) {
  console.error(`${PLANCHES} : ${planches.length} bloc(s) trouvé(s), 6 attendus.`);
  process.exit(1);
}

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
planches.forEach((planche, i) => {
  const chemin = join(SORTIE, `planche-${i + 1}.txt`);
  try {
    writeFileSync(chemin, `${commun}

${planche}
`, 'utf8');
    console.log(`  ${chemin}`);
  } catch {
    verrouilles += 1;
    console.warn(`  ${chemin} — VERROUILLE, non reecrit (fermez-le et relancez)`);
  }
});

console.log('');
if (verrouilles) {
  console.log(`${6 - verrouilles} prompt(s) a jour, ${verrouilles} laisse(s) en l'etat.`);
  console.log('Les .txt se lisent mieux dans un editeur de texte : Word les verrouille, et');
  console.log('recopier depuis lui remplace les apostrophes droites par des typographiques.');
} else {
  console.log('6 prompts assembles.');
}
