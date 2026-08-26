/** Deux membres d'une meme scene doivent differer d'au moins 40 % en hauteur.
 *  Sinon on lit une masse, pas un groupe. Ce script le verifie sur la table. */
import { readFileSync } from 'node:fs';

const couches = readFileSync('lib/couches.ts', 'utf8');
const HAUTEURS = {};
for (const m of couches.matchAll(/^\s*'?([a-z-]+)'?:\s*(\d+),\s*$/gm)) {
  HAUTEURS[m[1]] = Number(m[2]);
}
const ECHELLE = { L0: 1, L1: 0.55, L2: 1, L3: 1.4 };
const PORTE = 80;
const h = (nom, couche) => ((HAUTEURS[nom] ?? 100) / 100) * PORTE * ECHELLE[couche];

const motifs = readFileSync('components/calendar/Motifs.tsx', 'utf8');
const scenes = [...motifs.matchAll(/cle: '([a-z-]+)',\s*\n\s*zones:[^\]]*\],\s*\n(?:\s*(?:vif|lanterne): true,\s*\n)*\s*membres: \[([\s\S]*?)\n\s*\],/g)];

let fautes = 0;
for (const [, cle, corps] of scenes) {
  const membres = [...corps.matchAll(/nom: '([a-z-]+)', couche: '(L\d)'/g)].map((m) => ({
    nom: m[1],
    couche: m[2],
    h: h(m[1], m[2]),
  }));
  const lignes = membres.map((m) => `${m.nom}(${m.couche}) ${Math.round(m.h)}`);
  const soucis = [];
  for (let i = 0; i < membres.length; i += 1) {
    for (let j = i + 1; j < membres.length; j += 1) {
      const a = membres[i].h;
      const b = membres[j].h;
      const ecart = Math.abs(a - b) / Math.max(a, b);
      if (ecart < 0.4) {
        soucis.push(`${membres[i].nom}/${membres[j].nom} = ${Math.round(ecart * 100)} %`);
      }
    }
  }
  if (soucis.length) fautes += 1;
  console.log(
    `${soucis.length ? 'X' : ' '} ${cle.padEnd(11)} ${lignes.join('  ')}` +
      (soucis.length ? `\n              trop proches : ${soucis.join(', ')}` : ''),
  );
}
console.log(`\n${scenes.length} scenes, ${fautes} a corriger.`);
