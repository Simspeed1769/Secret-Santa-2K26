---
name: nouveau-jeu
description: Crée un module de jeu conforme au contrat du calendrier Forsides — quatre entrées, un score borné, écran de fin animé, reducedMotion et muted déjà câblés. À utiliser dès qu'il s'agit d'ajouter, remplacer ou refondre un jeu de l'Avent (jours 5, 11, 16, 22), ou quand on parle de « mini-jeu », « module de jeu », « la case du jour X devient un jeu ». Sert à ce que les jeux ne divergent pas de style les uns des autres.
---

# Écrire un jeu

Le contrat est **figé** dans CLAUDE.md, section « Le moteur de jeux ». Cette skill ne le
redéfinit pas : elle sert à produire un module qui s'y conforme du premier coup, et qui
ressemble aux autres.

Le vrai risque, avec quatre jeux écrits à des moments différents, n'est pas le bug :
c'est la divergence. Un jeu avec ses propres boutons, sa propre couleur de succès, son
propre écran de fin — et le calendrier ressemble à un patchwork.

## Le contrat, en une ligne

```ts
{ onComplete(score: 0–100), onQuit(), difficulty, reducedMotion, muted }
```

Un jeu ne connaît **ni Firebase, ni la date, ni le réseau, ni le numéro du jour**. Il
reçoit des props, il rend un score. Le serveur re-borne ce score de toute façon.

## Procédure

1. **Copier** `assets/Modele.tsx` vers `components/games/<NomDuJeu>.tsx`. Le squelette
   contient déjà les trois phases, le décompte du score, la gerbe dorée, et les branches
   `reducedMotion` / `muted`.
2. **Écrire la mécanique** dans la phase `jeu`. Contraintes non négociables :
   - jouable **au pouce d'une seule main** ;
   - **aucun glisser-déposer** — sélection puis dépôt, deux taps ;
   - cibles ≥ 64 px (44 px est un échec, pas un minimum) ;
   - **aucune règle à lire pour comprendre** : la première interaction doit être
     évidente même si on a sauté la consigne ;
   - **terminable en moins de deux minutes**.
3. **Enregistrer** dans `lib/games/registry.ts` :
   `'ma-cle': lazy(() => import('@/components/games/NomDuJeu'))`.
4. **Seeder** le jour dans `scripts/seed.mjs` :
   `{ type: 'game', payload: { key: 'ma-cle', title, instructions, config: { difficulty } } }`.
   Toute solution va dans `config.answer` ou `config.solution` — ces deux clés sont
   expurgées avant l'envoi au navigateur, les autres non.
5. **Vérifier** : `npm run typecheck`, puis jouer la case via le panneau de dev.
6. **Passer la skill `game-feel`** avant de montrer quoi que ce soit.

## Ce que le modèle donne déjà

- Les trois phases **consigne → partie → résultat**. La consigne existe pour que le
  joueur déclenche lui-même le départ.
- Le score compté à rebours sur l'écran de fin, avec la gerbe dorée qui tombe sur le
  dernier chiffre.
- `marquer(points, juste)` : les trois signaux d'un coup — visuel, sonore, haptique.
  Quand le son est coupé, l'haptique bascule sur un motif plus appuyé.
- Les classes du design system : `font-display`, `texte-or`, `halo-or`, `bg-linear-to-b
  from-rouge-clair to-rouge`, `border-neige/10 bg-neige/[0.04]` pour les cartes.

## Ce qu'il ne faut pas réinventer

| Besoin | Ce qui existe déjà |
|---|---|
| Ressorts et durées | `lib/motion.ts` — `SPRING.pop`, `door`, `sheet`, `micro` |
| Sons | `play()` de `lib/audio/engine.ts` — `correct`, `wrong`, `tap`, `reveal`, `sparkle` |
| Vibrations | `haptic()` de `lib/haptics.ts` |
| Particules | `burst(x, y)` de `components/fx/GoldBurst.tsx`, pool pré-alloué |
| Bornage du score | `bornerScore()` de `lib/games/types.ts`, déjà appliqué par `GameHost` |

Aucun jeu n'ouvre son propre `AudioContext`, n'alloue son propre pool de particules, ni
ne définit sa propre couleur de succès. L'or dit « juste », le rouge dit « raté ».

## Difficulté

C'est la **seule** entrée de paramétrage du contrat. Tout ce qui varie d'un jour à
l'autre passe par elle : nombre d'essais, taille de grille, tolérance, durée. Si un jeu
a besoin d'un réglage que la difficulté ne porte pas, c'est le jeu qu'il faut simplifier
— pas le contrat qu'il faut élargir.

## Écrire les textes

Passer par la skill `voix`. Un écran de fin qui dit « Bravo champion ! » annule le
travail de tout le reste.
