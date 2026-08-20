/**
 * Planche de comparaison avant / après — la page qui sert à valider la phase 1.5
 * à distance, sur image.
 *
 *   npm run planche
 *
 * Les captures pèsent 48 Mo au total : on les ré-encode ici en JPEG à la taille
 * d'affichage, puis on les intègre en data-URI dans un fichier HTML autonome.
 */

import { chromium } from 'playwright';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const RACINE = join('docs', 'captures');
const SORTIE = join('docs', 'comparaison.html');
const LARGEUR = 300; // largeur d'affichage d'une vignette téléphone

/** Les paires à confronter, dans l'ordre du récit. */
const PAIRES = [
  {
    titre: 'Écran de connexion',
    note: "Le bas de l'écran ne finit plus en bleu : le foyer ambre remonte sous la carte, la neige s'y réchauffe, et le pied de page tient enfin dans la colonne.",
    avant: '03-connexion.png',
    apres: '03-connexion.png',
  },
  {
    titre: 'Haut du calendrier',
    note: "Feutre sur les portes, grain de papier sur toute la scène, lueur sous chaque porte. La lune est arrivée, discrète, en haut à droite.",
    avant: '05-calendrier-haut.png',
    apres: '06-calendrier-haut.png',
  },
  {
    titre: 'Le jour courant',
    note: "La hiérarchie se lit d'un coup d'œil : le jour à ouvrir est le seul point vif, les jours passés non ouverts sont en retrait, les jours verrouillés restent givrés.",
    avant: '06-calendrier-jour-courant.png',
    apres: '07-calendrier-jour-courant.png',
  },
  {
    titre: 'Portes verrouillées',
    note: "Le givre reste froid — c'est voulu : c'est le contraste avec le foyer qui donne sa température à la scène.",
    avant: '07-calendrier-verrouilles.png',
    apres: '08-calendrier-verrouilles.png',
  },
  {
    titre: "Couronne d'intro",
    note: "Seule concession au vert : la butée sombre du feuillage, à peine perceptible. Le rouge n'a pas de concurrent.",
    avant: '02-intro-couronne.png',
    apres: '02-intro-couronne.png',
  },
];

/** Les écrans qui n'existaient pas avant. */
const NOUVEAUTES = [
  { titre: 'Mot de passe oublié', fichier: 'apres/04-oubli.png', note: 'Une vue dédiée, pas un message glissé sous le formulaire.' },
  { titre: 'Confirmation', fichier: 'apres/05-oubli-envoye.png', note: 'Formulation neutre, renvoi après 45 s.' },
  { titre: 'Jeu · consigne', fichier: 'apres/13-jeu-consigne.png', note: 'Le chronomètre ne démarre qu’au signal du joueur.' },
  { titre: 'Jeu · en série', fichier: 'apres/15-jeu-serie.png', note: 'Six bonnes réponses d’affilée : multiplicateur ×2.' },
  { titre: 'Jeu · résultat', fichier: 'apres/16-jeu-resultat.png', note: 'Score compté à rebours, gerbe dorée, puis validation.' },
  { titre: 'Mouvement réduit', fichier: 'reduit/07-calendrier-jour-courant.png', note: 'Ni neige, ni traîneau, ni flip. La chaleur, elle, reste.' },
];

const VERIFS = [
  ['Solutions de quiz dans la réponse serveur', 'aucune — `answerIndex` et `explanation` expurgés'],
  ['Solution de jeu (`config.answer`)', 'expurgée'],
  ['Deuxième tentative sur un quiz déjà répondu', 'refusée, le premier verdict fait foi'],
  ['Contenu d’un jour futur', '403, aucun octet livré'],
  ['Score envoyé par le client (999)', 'borné à 100 côté serveur'],
  ['Bundle de production', 'ni comptes de test, ni panneau de dev, ni contenu'],
  ['Console navigateur', 'aucune erreur, mouvement réduit compris'],
  ['`npm run build`', 'propre'],
];

async function main() {
  const navigateur = await chromium.launch();
  const page = await navigateur.newPage();
  await page.goto('about:blank');

  const cache = new Map();

  /** Ré-encode une capture à la taille d'affichage, en JPEG, et renvoie son data-URI. */
  async function vignette(chemin) {
    if (cache.has(chemin)) return cache.get(chemin);
    const absolu = join(RACINE, chemin);
    if (!existsSync(absolu)) {
      console.warn(`  manquant : ${absolu}`);
      return '';
    }
    const octets = Array.from(readFileSync(absolu));
    const uri = await page.evaluate(
      async ({ octets, largeur }) => {
        const bitmap = await createImageBitmap(new Blob([new Uint8Array(octets)], { type: 'image/png' }));
        const echelle = (largeur * 2) / bitmap.width;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bitmap.width * echelle);
        canvas.height = Math.round(bitmap.height * echelle);
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/jpeg', 0.82);
      },
      { octets, largeur: LARGEUR },
    );
    cache.set(chemin, uri);
    return uri;
  }

  const paires = [];
  for (const p of PAIRES) {
    paires.push({
      ...p,
      avantUri: await vignette(join('avant', p.avant)),
      apresUri: await vignette(join('apres', p.apres)),
    });
  }

  const nouveautes = [];
  for (const n of NOUVEAUTES) {
    nouveautes.push({ ...n, uri: await vignette(n.fichier) });
  }

  const desktopUri = await vignette('desktop/07-calendrier-jour-courant.png');
  const filmUri = await vignette('traineau-filmstrip.png');

  await navigateur.close();

  const html = gabarit({ paires, nouveautes, desktopUri, filmUri });
  writeFileSync(SORTIE, html);
  const poids = (Buffer.byteLength(html) / 1024 / 1024).toFixed(1);
  console.log(`${SORTIE} — ${poids} Mo`);
}

function gabarit({ paires, nouveautes, desktopUri, filmUri }) {
  const cadre = (uri, legende) =>
    `<figure class="cadre"><img src="${uri}" alt="${legende}" loading="lazy" width="${LARGEUR}"><figcaption>${legende}</figcaption></figure>`;

  const blocsPaires = paires
    .map(
      (p) => `
      <section class="paire">
        <header class="paire-tete">
          <h3>${p.titre}</h3>
          <p>${p.note}</p>
        </header>
        <div class="duo">
          ${cadre(p.avantUri, 'Avant')}
          ${cadre(p.apresUri, 'Après')}
        </div>
      </section>`,
    )
    .join('');

  const blocsNouveautes = nouveautes
    .map(
      (n) => `
      <figure class="carte">
        <img src="${n.uri}" alt="${n.titre}" loading="lazy" width="${LARGEUR}">
        <figcaption><strong>${n.titre}</strong><span>${n.note}</span></figcaption>
      </figure>`,
    )
    .join('');

  const lignesVerifs = VERIFS.map(
    ([quoi, resultat]) => `<tr><th scope="row">${quoi}</th><td>${resultat}</td></tr>`,
  ).join('');

  return `<title>La Guirlande · phase 1.5</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600&family=Manrope:wght@400;500;700&display=swap">
<style>
  :root {
    --nuit: #0b1220;
    --nuit-2: #141d30;
    --nuit-3: #1b2438;
    --rouge: #e2342a;
    --ambre: #f0a03c;
    --or: #d4af6a;
    --or-clair: #f0dca8;
    --neige: #f7f4ef;
    --givre: #93a6bd;
    --trait: rgba(247, 244, 239, 0.11);
    --display: 'Fraunces', ui-serif, Georgia, serif;
    --ui: 'Manrope', ui-sans-serif, system-ui, sans-serif;
  }

  /* Page volontairement mono-thème : elle donne à voir un produit nocturne,
     l'afficher sur fond clair mentirait sur son rendu. */
  body {
    margin: 0;
    background: var(--nuit);
    background-image:
      radial-gradient(120% 50% at 50% 0%, #1a2942 0%, transparent 60%),
      radial-gradient(120% 40% at 50% 100%, rgba(240, 160, 60, 0.13) 0%, transparent 62%);
    background-attachment: fixed;
    color: var(--neige);
    font-family: var(--ui);
    font-size: 16px;
    line-height: 1.6;
    -webkit-font-smoothing: antialiased;
  }

  .page { max-width: 1080px; margin: 0 auto; padding: 4rem 1.5rem 6rem; }

  .eyebrow {
    font-family: var(--display);
    font-size: 0.72rem;
    letter-spacing: 0.34em;
    text-transform: uppercase;
    color: var(--or);
    margin: 0 0 1rem;
  }

  h1 {
    font-family: var(--display);
    font-weight: 600;
    font-size: clamp(2.1rem, 5.5vw, 3.2rem);
    line-height: 1.08;
    margin: 0 0 1.25rem;
    text-wrap: balance;
  }

  h1 em { font-style: normal; color: var(--ambre); }

  .chapeau { max-width: 62ch; color: var(--givre); font-size: 1.05rem; margin: 0; }

  h2 {
    font-family: var(--display);
    font-weight: 600;
    font-size: 1.6rem;
    margin: 0 0 0.4rem;
    text-wrap: balance;
  }

  h3 { font-family: var(--display); font-weight: 600; font-size: 1.2rem; margin: 0 0 0.3rem; }

  .axes { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); margin: 3.5rem 0 0; }

  .axe {
    border: 1px solid var(--trait);
    border-radius: 18px;
    background: linear-gradient(180deg, rgba(247,244,239,0.05), rgba(240,160,60,0.03));
    padding: 1.25rem 1.25rem 1.4rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }

  .axe span {
    font-family: var(--display);
    font-size: 0.7rem;
    letter-spacing: 0.28em;
    text-transform: uppercase;
    color: var(--ambre);
  }

  .axe p { margin: 0; color: var(--givre); font-size: 0.95rem; }

  hr { border: 0; border-top: 1px solid var(--trait); margin: 4rem 0 2.5rem; }

  .paire { margin: 0 0 3.5rem; }
  .paire-tete { max-width: 60ch; margin-bottom: 1.1rem; }
  .paire-tete p { margin: 0; color: var(--givre); font-size: 0.97rem; }

  .duo { display: flex; flex-wrap: wrap; gap: 1.25rem; }

  .cadre { margin: 0; display: flex; flex-direction: column; gap: 0.55rem; }

  .cadre img, .carte img {
    display: block;
    width: ${LARGEUR}px;
    max-width: 100%;
    height: auto;
    border-radius: 22px;
    border: 1px solid var(--trait);
    background: var(--nuit-2);
  }

  .cadre figcaption {
    font-family: var(--display);
    font-size: 0.7rem;
    letter-spacing: 0.28em;
    text-transform: uppercase;
    color: var(--givre);
  }

  .cadre:last-child figcaption { color: var(--or-clair); }

  .grille { display: grid; gap: 1.75rem; grid-template-columns: repeat(auto-fill, minmax(${LARGEUR}px, 1fr)); }

  .carte { margin: 0; display: flex; flex-direction: column; gap: 0.6rem; }
  .carte figcaption { display: flex; flex-direction: column; gap: 0.15rem; }
  .carte strong { font-family: var(--display); font-weight: 600; font-size: 1rem; }
  .carte span { color: var(--givre); font-size: 0.9rem; line-height: 1.45; }

  .film { display: flex; gap: 1.5rem; flex-wrap: wrap; align-items: flex-start; }
  .film img { width: 220px; max-width: 100%; height: auto; border-radius: 16px; border: 1px solid var(--trait); }
  .film-texte { flex: 1 1 320px; max-width: 52ch; color: var(--givre); }
  .film-texte p { margin: 0 0 0.9rem; }

  .large img { width: 100%; max-width: 720px; height: auto; border-radius: 18px; border: 1px solid var(--trait); }

  table { width: 100%; border-collapse: collapse; font-size: 0.95rem; }
  caption { text-align: left; color: var(--givre); padding-bottom: 0.9rem; }
  th, td { text-align: left; padding: 0.7rem 0.9rem; border-bottom: 1px solid var(--trait); vertical-align: top; }
  th { font-weight: 500; color: var(--neige); width: 55%; }
  td { color: var(--or-clair); font-variant-numeric: tabular-nums; }
  td code, th code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.88em; color: var(--ambre); }

  .tableau-enveloppe { overflow-x: auto; }

  footer { margin-top: 4rem; color: var(--givre); font-size: 0.9rem; }

  @media (prefers-reduced-motion: no-preference) {
    .paire, .carte, .axe { animation: monter 0.5s cubic-bezier(0.22, 1, 0.36, 1) both; }
  }
  @keyframes monter { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
</style>

<div class="page">
  <p class="eyebrow">Secret Santa · Forsides</p>
  <h1>Le rendu était élégant.<br>Il est maintenant <em>chaud</em>.</h1>
  <p class="chapeau">
    Phase 1.5 — correction de direction artistique. Toutes les captures sont prises à
    390 × 844, le format sur lequel l'interface est conçue et jugée. À droite de chaque
    paire, l'état actuel.
  </p>

  <div class="axes">
    <div class="axe">
      <span>Température</span>
      <p>Un foyer ambre en bas de scène. Le ciel tiédit vers le bordeaux, la neige
      s'éclaire par en dessous, le bas des portes rougeoie. Aucun vert décoratif.</p>
    </div>
    <div class="axe">
      <span>Texture</span>
      <p>Grain de papier sur toute la scène, feutre cuit dans la couleur des portes,
      second halo large autour de chaque source lumineuse.</p>
    </div>
    <div class="axe">
      <span>Vie</span>
      <p>Un traîneau en silhouette traverse le ciel, ralentit au-dessus du jour courant,
      et repasse aux 1<sup>re</sup>, 12<sup>e</sup> et 24<sup>e</sup> portes.</p>
    </div>
  </div>

  <hr>

  <h2>Avant / après</h2>
  <p class="chapeau" style="margin-bottom:2.5rem">Cinq confrontations, à taille réelle.</p>
  ${blocsPaires}

  <hr>

  <h2>Le traîneau</h2>
  <div class="film">
    <img src="${filmUri}" alt="Six vignettes d'un passage de traîneau" loading="lazy">
    <div class="film-texte">
      <p>Une image fixe ne dit rien d'un mouvement : voici six vignettes d'un même
      passage, prises à un peu plus d'une seconde d'intervalle.</p>
      <p>La silhouette est dessinée trait par trait sur le canvas — traîneau, conducteur
      de dos, hotte, deux rennes au galop. Aucune image, aucun visage, aucun personnage
      posé à l'écran.</p>
      <p>Elle passe derrière les flocons, devant la lune, laisse une traînée d'étoiles,
      et ralentit en survolant la porte du jour. Un passage dure environ huit secondes,
      puis plus rien pendant deux minutes.</p>
    </div>
  </div>

  <hr>

  <h2>Ce qui est nouveau</h2>
  <p class="chapeau" style="margin-bottom:2.5rem">Le parcours de réinitialisation, le premier jeu, et la version mouvement réduit.</p>
  <div class="grille">${blocsNouveautes}</div>

  <hr>

  <h2>Desktop</h2>
  <p class="chapeau" style="margin-bottom:1.75rem">
    Pas de mise en page séparée : la même colonne de 480 px, centrée sur le décor plein écran.
  </p>
  <figure class="large" style="margin:0">
    <img src="${desktopUri}" alt="Le calendrier en 1440 × 900" loading="lazy">
  </figure>

  <hr>

  <h2>Vérifié</h2>
  <div class="tableau-enveloppe">
    <table>
      <caption>Contrôles rejoués après la phase 1.5.</caption>
      <tbody>${lignesVerifs}</tbody>
    </table>
  </div>

  <footer>
    Captures produites par <code>npm run shots</code> — Chromium réel, 390 × 844, DPR 3.
    Rejouables à l'identique.
  </footer>
</div>
`;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
