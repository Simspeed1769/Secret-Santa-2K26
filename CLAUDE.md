# Secret Santa — Calendrier de l'Avent Forsides

Calendrier de l'Avent web (PWA, mobile-first) pour Forsides, cabinet de conseil en actuariat.
24 portes, une par jour de décembre, chacune portant un quiz, un jeu, une info ou un défi.

**L'objectif du projet est une sensation, pas une fonctionnalité.** Chaque animation, chaque son,
chaque transition doit donner envie de revenir le lendemain. Quand un arbitrage se présente entre
« simple » et « mémorable », choisir mémorable — sauf si cela viole une règle ci-dessous.

Stack : Next.js 16 (App Router) · TypeScript · Tailwind v4 · Motion · Howler + WebAudio ·
Firebase Auth + Firestore · déploiement Vercel.

---

## Règles non négociables

1. **La date fait autorité côté serveur.** Le contenu d'un jour futur ne doit *jamais* atteindre le
   navigateur — ni dans une réponse API, ni dans le HTML, ni dans un bundle, ni « masqué en CSS ».
   Toute lecture de contenu passe par `app/api/days/[day]/route.ts`, qui compare le jour demandé au
   jour calculé par `lib/server/advent.ts` **avant** de lire Firestore.
2. **Le contenu vit dans Firestore**, jamais en dur dans le code.
   Schéma : `{ day, type: 'quiz' | 'game' | 'info' | 'challenge', payload }`.
3. **Une solution ne quitte jamais le serveur.** `lib/server/redact.ts` retire `answerIndex`,
   `explanation` et `config.answer` avant tout envoi ; la correction se fait par
   `POST /api/days/[day]/answer`, qui ne répond qu'une fois par jour et par personne.
4. **On n'anime que `transform` et `opacity`.** Jamais `width`, `height`, `top`, `left`,
   `box-shadow`, `filter`, `background-position`. Les halos et les ombres sont des couches
   pré-rendues qu'on met à l'échelle. Tout effet à forte densité (neige, particules) passe par
   `<canvas>`, jamais par des nœuds DOM.
   *Unique exception tolérée* : le `pathLength` de l'anneau dans l'intro — un seul tracé SVG,
   une seule seconde, hors de tout scroll.
5. **`prefers-reduced-motion` est respecté partout.** Via `useReducedMotion()` de Motion, jamais par
   une media query CSS isolée. Voir le tableau des dégradations plus bas.
6. **Le son est optionnel et persistant.** Bouton mute toujours accessible, état en `localStorage`,
   `AudioContext` créé au premier geste utilisateur seulement.
7. **Aucune authentification réelle en développement.** Les émulateurs Firebase, toujours.
   Le projet local s'appelle `demo-secret-santa` : le préfixe `demo-` garantit que le CLI refuse de
   parler à un vrai backend.
8. **Le panneau de dev n'existe pas en production.** Il est monté derrière
   `process.env.NODE_ENV !== 'production'`, une condition statique, donc éliminée du bundle.

---

## Design system

### Palette

Le rouge de la marque **est** le rouge de Noël. Toute la palette est construite dessus : Forsides
n'est pas décoré de Noël, il en est fait.

| Token CSS | Valeur | Usage |
|---|---|---|
| `--nuit` | `#0B1220` | fond général |
| `--nuit-2` | `#131C2E` | surfaces élevées, feuilles de contenu |
| `--rouge` | `#E2342A` | accent, halo du jour courant, baies |
| `--rouge-clair` | `#F05A50` | haut du dégradé de l'anneau |
| `--bordeaux` | `#5C1A1B` | aplats profonds, bas du dégradé |
| `--ambre` | `#F0A03C` | **le foyer** : lumière chaude, bas des portes, neige éclairée |
| `--braise` | `#C2571F` | cœur du foyer |
| `--or` | `#D4AF6A` | chiffres, particules, guirlande allumée |
| `--or-clair` | `#F0DCA8` | reflets, focus |
| `--neige` | `#F7F4EF` | texte de lecture |
| `--givre` | `#8FA8C4` | portes verrouillées, texte secondaire |
| `--pin` | `#4A4A38` | pin très désaturé, **un seul usage** : butée sombre du feuillage d'intro |

**Contraste** : `--neige` pour tout texte de lecture. `--or` pour les chiffres et accents.
`--rouge` **jamais** en texte courant sur `--nuit` (ratio insuffisant) — uniquement en aplat, halo,
bordure, ou texte ≥ 24 px bold.

### Typographie

- **Fraunces** (variable, `opsz`) — chiffres des portes, titres. Classe `font-display`.
- **Manrope** — toute l'UI, le corps de texte. Classe `font-sans` (par défaut).

Chargées par `next/font/google` : auto-hébergées, aucune requête vers un CDN externe.

### Forme

L'anneau ouvert du logo est le leitmotiv graphique : couronne dans l'intro, halo autour du jour
courant, cadre de chaque porte, éclat à l'ouverture. **Il n'apparaît jamais comme logo dans le
calendrier** — seulement comme forme. Le logo lui-même (`/Logo.png`) n'apparaît qu'à deux endroits :
l'intro et le pied de l'écran de connexion.

Rayons : `12 / 20 / 28 / 9999`. Espacement sur une base de 4 px. Cible tactile minimale **64 px**,
et jamais à moins de 16 px du bord de l'écran.

Verre dépoli : `background: rgba(247,244,239,.06)` · `backdrop-filter: blur(18px)` ·
`border: 1px solid rgba(247,244,239,.14)`.

### Les trois états d'une porte

Une porte retournée est une porte que **l'utilisateur** a ouverte, jamais une porte dont la date
est passée. Un jour d'hier non ouvert reste donc rouge et fermé : c'est ce qui donne envie de
rattraper son retard, et ce qui distingue « le temps a passé » de « je l'ai fait ».

| État | Lecture |
|---|---|
| Verrouillé (jour futur) | givré, désaturé ; le tap répond « Encore N jours » |
| À ouvrir | rouge — vif et pulsant si c'est aujourd'hui, en retrait si c'est un jour passé |
| Terminé | retourné : anneau d'or, chiffre doré, coche |

La guirlande, elle, s'allume jusqu'au jour courant : elle raconte le temps, pas la progression.

### Chaleur, matière, vie

Trois exigences ajoutées en phase 1.5, après un rendu jugé « élégant mais froid ». Elles ne sont
pas décoratives : ce sont elles qui font la différence entre du luxe d'hôtel et un mois de décembre.

**La chaleur vient de la lumière, jamais du sapin.** `components/fx/Hearth.tsx` installe un foyer
ambre en bas de scène : trois couches radiales superposées, respiration lente en `opacity`/`scale`.
Tout en découle — le dégradé du `body` tiédit vers le bordeaux puis l'ambre, la neige s'éclaire par
en dessous (`Snowfield` choisit une teinte de sprite selon la hauteur du flocon), le bas des portes
rougeoie, et la guirlande allumée vire à l'ambre en descendant.
**Aucun vert décoratif.** Le seul pin autorisé (`--pin`, `#4A4A38`) est la butée sombre du
dégradé de feuillage de l'intro. Arbitré et conservé en revue : *c'est une valeur d'ombre, pas
un décor*. C'est le critère à appliquer si la question se repose ailleurs — un vert qui sert à
faire descendre une ombre passe, un vert qui sert à dire « Noël » ne passe pas.

**La matière casse le lisse.** Un grain de papier unique et fixe sur toute la scène (`.grain`,
`soft-light`, 0.16). Un feutre sur les portes, injecté dans leur pile `background-image` avec
`background-blend-mode: overlay` — jamais un calque `mix-blend-mode` par porte, ce serait 24 couches
de mélange à composer. Chaque source lumineuse porte un second halo large et faible (`.halo-diffus`)
pour que la lumière soit diffuse plutôt que découpée au compas.

**La vie passe et ne s'installe pas.** Voir la section « Le traîneau ».

### Le décor est unique

`components/fx/Scene.tsx` est monté **une seule fois** dans `app/layout.tsx` et porte tout le
décor : lune, traîneau, foyer, neige, vignette, grain. Aucun écran n'instancie sa propre neige.
Conséquence heureuse : le décor ne se remonte jamais entre deux écrans, la neige continue de tomber
pendant la transition de la connexion vers le calendrier.

### Une seule colonne

Mobile-first strict : **toute l'interface est conçue et validée à 390 × 844**. Sur desktop on ne
change pas de mise en page — on centre la même colonne (`--largeur-colonne`, 480 px) sur le décor
plein écran. `components/ui/Colonne.tsx` est le seul conteneur ; le sentier du calendrier est
calculé sur la largeur de colonne, jamais sur celle du viewport.

`npm run shots` capture chaque écran à ce format. Rien n'est « fini » avant d'avoir été regardé là.

### Le traîneau

Une silhouette découpée qui traverse le ciel : **jamais une mascotte, jamais un visage, jamais un
personnage posé à l'écran**. Elle doit se remarquer sans s'imposer.

- `components/fx/silhouette.ts` — le tracé, dessiné trait par trait au canvas (traîneau, conducteur
  de dos, hotte, deux rennes au galop). Aucune image.
- `components/fx/Sleigh.tsx` — le vol : cubique dont l'apex croise la lune, échelle qui enfle puis
  décroît, traînée d'étoiles depuis un pool pré-alloué. Le canvas ne s'abonne à la boucle `rAF`
  que **pendant** un passage.
- `lib/sleigh.ts` — quand passer : une fois ~20 s après l'arrivée, puis toutes les 100–160 s de
  façon irrégulière, jamais dans un onglet masqué, et à la validation des jours **1, 12 et 24**.
  Le traîneau **ralentit** en survolant la porte du jour courant.
- Sous `prefers-reduced-motion` : aucun passage.

### Grammaire du mouvement

Les springs sont des constantes partagées (`lib/motion.ts`), jamais des valeurs magiques recopiées.

| Token | Valeurs | Usage |
|---|---|---|
| `SPRING.pop` | `stiffness 420, damping 26` | apparitions, boutons, baies |
| `SPRING.door` | `stiffness 260, damping 22, mass .9` | le flip 3D, avec son léger dépassement |
| `SPRING.sheet` | `stiffness 320, damping 34` | montée des feuilles de contenu |
| `EASE.standard` | `[0.22, 1, 0.36, 1]` | tout le reste |
| `DUR` | `.18 / .32 / .62` s | court / moyen / long |

### Dégradations sous `prefers-reduced-motion`

| Effet | Version réduite |
|---|---|
| Intro 3 s | fondu de 600 ms sur la couronne statique |
| Neige (tous écrans) | supprimée |
| Flip 3D de la porte | fondu + échelle, 200 ms |
| Pulse du jour courant | anneau doré statique |
| Particules dorées | supprimées |
| Son, haptique | **conservés** — ce sont d'autres canaux sensoriels |

---

## Architecture

```
app/            layout, page orchestratrice, routes API
components/     intro/ · auth/ · calendar/ · content/ · fx/ · ui/
lib/            firebase/ · server/ · audio/ · motion, haptics, raf, types
scripts/        seed.mjs (émulateurs)
public/         Logo.png · manifest.webmanifest · sw.js · icons/
```

### Chaîne de confiance sur la date

- `firestore.rules` interdit **toute** lecture client de la collection `days`. Seul le SDK Admin y
  accède, et il ne s'exécute que dans les route handlers.
- `GET /api/days` → `[{ day, status, done }]`. Ni type, ni titre, ni payload : un jour futur ne
  fuite même pas sa nature.
- `GET /api/days/[day]` → vérifie l'ID token, calcule le jour serveur, répond `403 { error:
  'locked' }` avant toute lecture Firestore si le jour est futur.
- `POST /api/days/[day]/complete` → écrit la progression avec un timestamp serveur.
- Toutes les routes API : `export const dynamic = 'force-dynamic'` et `Cache-Control: no-store`.
  Le service worker applique **network-only** sur `/api/*`.

Le jour courant est calculé en `Europe/Paris` via `Intl.DateTimeFormat` (immunisé au fuseau du
serveur Vercel) : `0` avant le 1er décembre, `1..24` pendant, `24` après.

**Override de date en dev** : cookie `dev_date` (format `YYYY-MM-DD`), honoré uniquement si
`NODE_ENV !== 'production'`. Ne jamais faire confiance à une date envoyée par le client ailleurs.

### Modèle Firestore

```
days/{day}                  { day, type, payload }                 // Admin SDK uniquement
users/{uid}                 { displayName, entity }                // lisible par son propriétaire
users/{uid}/progress/{day}  { day, openedAt, completedAt, score }   // écrit par l'API
```

---

## Le moteur de jeux — le contrat

**Aucun jeu ne se code avant que ce contrat ne soit respecté.** Un jeu est un composant, rien de
plus : il reçoit quatre entrées, il rend un score. Il ne connaît **ni Firebase, ni la date, ni le
réseau, ni le numéro du jour** — c'est ce qui permet de l'écrire, le tester et le remplacer seul.

```ts
// lib/games/types.ts
export interface GameProps {
  /** Score final, 0–100. Borné ici, re-borné par le serveur : personne ne s'auto-décerne 100. */
  onComplete: (score: number) => void;
  /** L'utilisateur abandonne : on referme sans rien enregistrer. */
  onQuit: () => void;
  difficulty: 'facile' | 'normal' | 'difficile';
  reducedMotion: boolean;
  muted: boolean;
}
```

- `lib/games/registry.ts` — associe la `key` du payload à un composant chargé en `lazy`. Ajouter un
  jeu, c'est ajouter une ligne ici et un fichier dans `components/games/`.
- `components/content/GameHost.tsx` — monte le jeu dans le conteneur de la porte, lui fournit les
  quatre entrées depuis les contextes (audio, mouvement réduit) et gère l'abandon.
- Le payload Firestore d'un jeu : `{ key, title, instructions, config }`. `config.answer` et
  `config.solution` sont **expurgés** avant l'envoi au navigateur (règle 3).
- Un jeu hérite du design system : mêmes tokens, mêmes springs, mêmes cibles ≥ 64 px, même respect
  de `reducedMotion` et de `muted`. Il n'invente pas sa propre palette.

## L'arc long

Ce qui donne envie de revenir vingt-quatre fois n'est pas dans une porte : c'est dans
l'écart entre le premier soir et le dernier.

**La guirlande vivante.** `lib/lumiere.ts` tient une seule valeur — le nombre de portes
terminées — et toute l'ambiance s'y accroche : le voile de nuit de `<Scene>` (0.75
d'obscurité au premier soir, rien à la fin), l'intensité du foyer, et le halo de chaque
ampoule. Une ampoule s'allume **à la fermeture du contenu**, pas à l'ouverture de la
porte : c'est la récompense de ce qu'on vient de faire. Le halo des ampoules est posé en
`mix-blend-mode: screen` — il éclaire donc la neige au lieu de la masquer, et c'est ce
débordement qui fait croire à une source.

**L'inclinaison.** `lib/inclinaison.ts` — parallaxe au gyroscope, mobile seulement.
Chaque plan a son amplitude (`useParallaxe`), et c'est leur **écart** qui fait la
profondeur, pas l'amplitude. La permission iOS est demandée **au premier appui sur une
porte**, jamais au chargement : une boîte de dialogue avant d'avoir vu l'application se
fait refuser. Refus, absence de capteur, mouvement réduit : dégradation silencieuse, aucun
message.

**Le finale.** `lib/finale.ts` — trois phases (embrasement, posée, message) auxquelles le
décor s'abonne, plutôt qu'une chronologie qu'il faudrait faire descendre à travers cinq
composants. Le traîneau **se pose** au lieu de traverser, la neige remonte au ralenti, le
foyer s'embrase. Deux versions : complète, et courte pour qui n'a pas tout ouvert.
**Personne n'est privé de la fin** — priver quelqu'un du 24 décembre parce qu'il a manqué
le 9 serait une punition, et ce calendrier n'en distribue pas.

**La porte devient la carte.** `DoorSheet` fait un FLIP à la main : on mesure le rectangle
de la porte et celui de la carte, on pose la carte sur la porte **avant la première
peinture** (`useLayoutEffect`), puis on la ramène. Le repli est joué par le composant
lui-même, seul à connaître le rectangle de départ. Le texte n'apparaît qu'une fois la
carte déployée : une typographie étirée trahirait le procédé.

**Le rituel.** Première ouverture d'un jour : cérémonie complète. Revisite : ouverture
immédiate — refaire l'animation à chaque passage la transformerait en péage. À minuit, si
l'application est ouverte, la porte suivante se déverrouille en direct et le givre tombe.

**Un piège de peinture, pour mémoire.** Un élément positionné peint au-dessus du contenu
en flux, même sans `z-index`. Le voile du finale passait devant son propre texte ; c'est
un `relative` sur le bloc de message qui a réglé l'ordre.

## Points, séries, badges, classements

Le principe : **le serveur seul décide**, et il décide à l'écriture.

- `lib/server/progression.ts` — recalcule l'agrégat d'un joueur après chaque validation
  et l'écrit dans `scores/{uid}`. Le classement n'est plus qu'une lecture de collection
  triée : à soixante-dix joueurs et vingt-quatre jours, le calculer à la lecture ferait
  plus de mille six cents lectures par affichage.
- **La série tolère un jour de retard.** Tant qu'on n'a pas ouvert la case du jour, la
  série d'hier tient. Sans cette tolérance, elle casserait chaque matin au réveil.
- **Les équipes se classent à la moyenne par membre**, jamais au total : sinon la plus
  nombreuse gagne quoi qu'elle fasse.
- **À égalité de points, celui qui a ouvert le moins de portes passe devant** — il a été
  plus juste, pas seulement plus assidu.
- Les badges (`lib/badges.ts`) sont recalculés entièrement à chaque fois, jamais
  accumulés : un historique de badges est un historique à réparer. Leur libellé doit
  décrire **exactement** ce que le code vérifie.
- `scores/{uid}` est fermé au client par les règles Firestore, comme `days`.

## L'administration

`/admin` et `app/api/admin/days` — saisie des vingt-quatre contenus sans toucher au code.

- L'accès tient à une **revendication signée** dans le jeton (`admin: true`), posée par
  le seed ou la console Firebase. Jamais un champ Firestore que le client pourrait croire
  modifiable.
- La route répond **404**, pas 403, aux non-administrateurs : on ne confirme pas
  l'existence d'une porte qu'on ne peut pas ouvrir.
- C'est le **seul** endroit qui renvoie les payloads complets, solutions comprises —
  celui qui écrit les questions doit forcément voir les réponses.
- Aucune notion de date : on prépare le 24 décembre au mois de novembre. Les verrous
  restent l'affaire des routes de jeu.

## Les skills du projet

Quatre skills vivent dans `.claude/skills/` et voyagent avec le dépôt. Elles encodent des
décisions déjà prises — les relire vaut mieux que les redécouvrir.

| Skill | Quand |
|---|---|
| `game-feel` | dès qu'une interaction est écrite ou modifiée. Audit en treize points, correction des trois manquements les plus perçus, captures avant/après. |
| `voix` | dès qu'un texte visible est écrit. Sobre, complice, sans emoji, vouvoiement. Un client externe lit ces écrans. |
| `etancheite` | à la main, avant un déploiement ou une démonstration. Rejoue toute la procédure et rend un tableau de verdicts. |
| `nouveau-jeu` | pour ajouter un jeu conforme au contrat, sans qu'il diverge de style. |

## Budget de performance (cible : 60 fps sur Android milieu de gamme)

- **Une seule boucle `requestAnimationFrame`** pour tous les canvas (`lib/raf.ts`). Jamais une
  boucle par composant.
- DPR plafonné à **2**.
- Neige adaptative : si le temps de frame dépasse 20 ms sur 30 frames consécutives, le nombre de
  flocons baisse d'un palier.
- `IntersectionObserver` pour geler les portes hors écran ; `content-visibility: auto`.
- `will-change` posé **pendant** l'animation uniquement, retiré ensuite.
- Les particules viennent d'un pool pré-alloué : aucune allocation dans la boucle de rendu.

## Son

Deux couches. Les **effets ponctuels** (cloche d'ouverture, arpège, erreur) et une
**ambiance continue** très basse : crépitement de foyer, vent filtré, cloches lointaines
toutes les 45 à 95 secondes. Elle monte au passage du traîneau, elle passe par le master
donc le bouton mute l'emporte sans traitement particulier, et elle ne démarre qu'au
premier geste utilisateur — jamais d'autoplay.

On ne l'entend qu'en la coupant : la scène devient brusquement une image.


Moteur WebAudio maison (`lib/audio/engine.ts`) : cloche FM à l'ouverture, whoosh filtré pour
l'intro, arpège pour une bonne réponse, sinus descendant pour une erreur, clic doux pour l'UI.
Zéro fichier, zéro licence. Howler est branché en surcouche : déposer les fichiers dans
`/public/audio/` avec un `/public/audio/manifest.json` de la forme `{ "door": "door.mp3" }` suffit
à remplacer les voix synthétiques correspondantes, sans changer un seul appel.

## Conventions

- Composants serveur par défaut ; `'use client'` seulement quand il y a état, effet ou animation.
- Rien de sensible dans un composant client : le SDK Admin ne s'importe que dans `lib/server/` et
  `app/api/`.
- L'UI est en **français** (produit interne français), les commentaires aussi. Les identifiants
  restent en anglais sans accents — un `é` dans un nom de variable finit toujours par coûter cher.
- Vercel a un système de fichiers sensible à la casse : le logo est `/Logo.png`, **L majuscule**.

## Commandes

```bash
npm run emu        # émulateurs Firebase (Auth 9099, Firestore 8080, UI 4000)
npm run seed       # 5 utilisateurs de test + les 24 jours de contenu
npm run dev        # Next.js sur :3000
npm run typecheck  # tsc --noEmit
```

Comptes de test après seed : `alice@forsides.com` … `eve@forsides.com`, mot de passe `noel2026`.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
