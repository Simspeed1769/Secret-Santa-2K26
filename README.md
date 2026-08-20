# Secret Santa — Calendrier de l'Avent Forsides

Calendrier de l'Avent web, installable (PWA), pensé pour le pouce.
24 portes le long d'une guirlande, une par jour de décembre, chacune portant un quiz,
un jeu, une info ou un défi.

La direction artistique et les règles du projet sont dans **[CLAUDE.md](./CLAUDE.md)** —
c'est le document à lire avant de toucher au code.

---

## Démarrer

Trois terminaux, dans cet ordre :

```bash
npm install

npm run emu     # 1. émulateurs Firebase (Auth 9099, Firestore 8080, UI 4000)
npm run seed    # 2. 5 comptes de test + les 24 jours de contenu
npm run dev     # 3. l'application sur http://localhost:3000
```

Comptes de test : `alice@` `bob@` `chloe@` `david@` `eve@forsides.com`,
mot de passe `noel2026` pour tous.

### Java

Les émulateurs Auth et Firestore tournent sur la JVM. `npm run emu` cherche un JDK
dans `$JAVA_HOME`, puis dans `~/.jdk/<version>`, puis dans le `PATH`.

Cette machine utilise un JDK **portable** : Temurin 21 extrait dans
`C:\Users\smala\.jdk\jdk-21.0.12+8` — rien n'est installé dans le système, supprimer
le dossier suffit à revenir en arrière. Pour le réinstaller ailleurs : archive `.zip`
depuis [adoptium.net](https://adoptium.net), extraite n'importe où, puis `JAVA_HOME`
pointé dessus (ou le dossier déposé dans `~/.jdk/`).

---

## Les skills du projet

Quatre skills dans `.claude/skills/`, versionnées avec le code. Elles ne documentent pas
le projet, elles l'appliquent.

| Skill | Rôle |
|---|---|
| `game-feel` | audit du ressenti d'une interaction — ressort, anticipation, cascade, son, haptique |
| `voix` | le ton de tous les textes visibles, y compris les e-mails |
| `etancheite` | rejoue la procédure de sécurité et rend un tableau de verdicts |
| `nouveau-jeu` | produit un module de jeu conforme au contrat, sans divergence de style |

```bash
node .claude/skills/etancheite/scripts/verifier.mjs   # le seul script autonome
```

## Captures — le format de référence

Toute l'interface est conçue et validée à **390 × 844**. Rien n'est « fini » avant d'avoir
été regardé là.

```bash
npm run shots                              # chaque écran, dans docs/captures/courant/
npm run shots -- --tag=apres               # dans un dossier nommé
npm run shots -- --tag=reduit --reduced    # prefers-reduced-motion
npm run shots -- --tag=desktop --desktop   # 1440 × 900, même colonne centrée
npm run filmstrip                          # six vignettes d'un passage de traîneau
npm run planche                            # page de comparaison avant / après, autonome
```

Playwright pilote un vrai Chromium : les animations s'y déroulent réellement, ce qui permet
de juger une direction artistique sur image. Les émulateurs, le seed et le serveur de
développement doivent tourner.

Un serveur **Playwright MCP** est déclaré dans `.mcp.json`, figé sur le même viewport. Il
devient disponible au démarrage de session suivant ; `npm run shots` reste de toute façon
le moyen reproductible.

## Panneau de dev

En développement uniquement, un onglet `dev` en bas à gauche donne :

- **Date simulée** — un curseur du 1er au 24 décembre. Il pose un cookie `dev_date` que
  **le serveur** lit : simuler une date ne contourne aucun verrou, elle déplace l'horloge
  de référence. C'est donc un vrai test, pas un raccourci d'affichage.
- **Réinitialiser la progression** — efface `users/{uid}/progress`.
- **Utilisateur** — bascule entre les cinq comptes seedés.
- **Faire passer le traîneau** — déclenche un passage à la demande, sans attendre la cadence.
- **FPS et palier de qualité** courants.

L'arbre entier est monté derrière `process.env.NODE_ENV !== 'production'` : il n'existe
pas dans le bundle de production.

---

## Vérifier l'étanchéité du contenu

La règle numéro un du projet : *le contenu d'un jour futur ne doit jamais atteindre le
navigateur*. Elle se vérifie sans navigateur, en quatre requêtes :

```bash
# Un jeton d'identité depuis l'émulateur Auth
TOKEN=$(curl -s -X POST \
  "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key" \
  -H 'Content-Type: application/json' \
  -d '{"email":"alice@forsides.com","password":"noel2026","returnSecureToken":true}' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0)).idToken')

A="Authorization: Bearer $TOKEN"
C="Cookie: dev_date=2026-12-05"

curl -s -H "$A" -H "$C" localhost:3000/api/days       # statuts seuls : ni type, ni payload
curl -s -H "$A" -H "$C" localhost:3000/api/days/5     # 200 + contenu du jour courant
curl -s -H "$A" -H "$C" localhost:3000/api/days/12    # 403 {"error":"locked"}
curl -s          -H "$C" localhost:3000/api/days/5    # 401 sans jeton

# La solution d'un quiz ne part jamais avec le contenu : elle ne revient qu'en réponse
# à un choix déjà fait.
curl -s -H "$A" -H "$C" localhost:3000/api/days/20    # ni answerIndex, ni explanation
curl -s -X POST -H "$A" -H "$C" -H 'Content-Type: application/json' \
     -d '{"choice":1}' localhost:3000/api/days/20/answer   # verdict + explication
```

Le SDK Admin est le seul chemin d'accès à la collection `days`, et `firestore.rules`
interdit sa lecture à tout client — une erreur côté navigateur ne peut donc pas révéler
un jour futur.

Une case ne se répond **qu'une fois** : un second appel à `/answer` renvoie le premier
verdict sans toucher au score, sinon il suffirait de rejouer la requête jusqu'à tomber
juste.

---

## Structure

```
app/            layout, page orchestratrice (intro → connexion → calendrier), routes API
components/
  intro/        la séquence de 3 s et le morphing anneau → couronne
  auth/         contexte d'authentification et écran de connexion
  calendar/     géométrie du sentier, portes, feuille de contenu
  content/      un composant par type de contenu
  fx/           neige et particules (canvas)
  ui/           mute, panneau de dev, service worker
lib/            firebase/ · server/ (horloge, session) · audio/ · motion, raf, haptics, types
scripts/        seed.mjs · emulators.mjs · icons.mjs
```

`npm run icons` régénère `public/icons/` à partir de l'anneau, sans dépendance image.

---

## Déploiement (Vercel)

À renseigner dans les variables d'environnement du projet :

| Variable | Valeur |
|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | clé web du projet Firebase |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `<projet>.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | identifiant du projet |
| `NEXT_PUBLIC_USE_EMULATORS` | **absente** en production |
| `FIREBASE_PROJECT_ID` | identifiant du projet |
| `FIREBASE_SERVICE_ACCOUNT` | le JSON du compte de service, sur une seule ligne |
| `ADVENT_YEAR` | l'année dont le 1er décembre ouvre la case 1 |

Puis `firebase deploy --only firestore:rules` pour publier les règles.

Le système de fichiers de Vercel est sensible à la casse : le logo est `/Logo.png`,
**L majuscule**.

---

## L'arc long

```bash
npm run arc     # captures des trois états de guirlande, de la transition et du finale
```

- La guirlande s'allume au fil des portes terminées ; le compteur d'en-tête dit
  « N lumières sur 24 ».
- Le finale du 24 se joue **une fois**, mémorisé dans `localStorage`
  (`forsides.finale.vue`). Pour le rejouer : supprimer cette clé.
- Le gyroscope se demande au premier appui sur une porte, et se dégrade en silence.

## Progression et classements

- `GET /api/progression` — points, série, meilleure série, badges, rang individuel et
  rang d'équipe.
- `GET /api/classement` — les cinquante premiers, plus la ligne du joueur s'il est
  au-delà ; et le classement des équipes, **à la moyenne par membre**.
- L'écran vit dans une feuille à trois onglets, ouverte depuis « Votre parcours » en tête
  de calendrier.

```bash
npm run demo    # peuple des scores de démonstration pour les cinq comptes seedés
```

## Administration des contenus

`/admin`, réservé aux comptes portant la revendication `admin` dans leur jeton. Le seed
la pose sur `alice@forsides.com`. En production :

```js
// une fois, depuis un script Node avec le SDK Admin
await getAuth().setCustomUserClaims(uid, { admin: true });
```

La page répond « Page introuvable » à tous les autres. On y saisit type, textes, réponses
et module de jeu pour chacune des vingt-quatre cases, une par une.

## Ajouter un jeu

Le contrat du moteur est dans CLAUDE.md : **quatre entrées, un score**. Un jeu ne connaît
ni Firebase, ni la date, ni le réseau.

1. Un fichier dans `components/games/`, qui reçoit `GameProps`.
2. Une ligne dans `lib/games/registry.ts` — le composant est chargé à la demande.
3. Une `key` dans le payload Firestore du jour : `{ key, title, instructions, config }`.

Le jour 11 porte le premier : **calcul mental**. Un jour dont la `key` est absente ou
inconnue reste une carte de lecture — la porte s'ouvre quand même.

---

## Suite

- Les jours 5, 16 et 22 attendent leur mécanique de jeu.
- Classement d'équipe, notifications push le matin, écran de fin le 25.
