---
name: game-feel
description: Audit du ressenti d'une interaction — ressort, anticipation, follow-through, cascade, son, haptique. À utiliser systématiquement dès qu'une interaction est écrite ou modifiée dans ce projet : ouverture de porte, bouton, transition d'écran, réponse de quiz, boucle de jeu, écran de fin. Déclenche aussi quand on parle de « ça manque de peps », « c'est plat », « ça fait cheap », « l'animation est bizarre », ou avant de montrer un écran interactif au client.
---

# Audit de game feel

Une interface qui *fonctionne* et une interface qu'on a *envie de toucher* sont séparées
par une poignée de détails, tous invisibles isolément. Cette skill sert à les débusquer
avant que le client ne les ressente sans savoir les nommer.

Le contexte : calendrier de l'Avent Forsides, vitrine de marque lue par des assureurs et
des mutuelles. Le budget est de 60 fps sur Android milieu de gamme. Les tokens de
mouvement sont dans `lib/motion.ts` et les règles dans CLAUDE.md — cette skill les fait
respecter, elle ne les remplace pas.

## Procédure

1. **Lire le code de l'interaction** concernée, pas seulement le composant : le son
   (`lib/audio/engine.ts`), l'haptique (`lib/haptics.ts`) et le visuel forment un seul
   geste, et c'est souvent l'un des trois qui manque.
2. **Confronter aux huit critères** puis aux cinq interdits ci-dessous.
3. **Classer les manquements par impact perçu**, pas par facilité de correction. Un
   bouton qui ne vibre pas se remarque plus qu'un ressort mal réglé.
4. **Corriger les trois premiers.** Pas les huit : au-delà de trois, on empile des
   effets au lieu de soigner un geste.
5. **Capturer avant/après en 390 × 844** avec `npm run shots` (ou le script de la tâche),
   et montrer les deux images côte à côte.

## Les huit critères

**Ressort, jamais linéaire.** Un `ease: 'linear'` sur un déplacement se lit comme une
machine. Utiliser les springs partagés (`SPRING.pop`, `SPRING.door`, `SPRING.sheet`,
`SPRING.micro`). Exception légitime : une barre de compte à rebours, qui *doit* être
linéaire pour rester honnête sur le temps restant.

**Anticipation avant l'action.** Avant de partir en avant, aller très légèrement en
arrière — un `scale: 0.94` au `whileTap` avant l'ouverture, une porte qui s'enfonce
avant de pivoter. Sans anticipation, le mouvement paraît téléporté.

**Follow-through : rien ne s'arrête net.** Un spring bien réglé dépasse puis revient.
Un `damping` trop élevé tue le dépassement et rend le geste mou. Vérifier que quelque
chose continue de bouger une fraction de seconde après l'arrêt apparent (particules qui
retombent, halo qui se résorbe).

**Cascade, jamais simultané.** Quand plusieurs éléments apparaissent ensemble, les
décaler de 20 à 40 ms. Une liste qui apparaît d'un bloc paraît collée ; la même en
cascade paraît vivante. Voir le `delai` des portes dans `components/calendar/Door.tsx`.

**Chaque action produit trois signaux.** Son + vibration + signal visuel. Un tap qui ne
fait que changer une couleur est une action manquée. `haptic('tap')` coûte une ligne.

**Le pic sonore tombe sur le pic visuel.** Si la gerbe dorée jaillit à 190 ms, le son
`sparkle` part à 190 ms — pas au moment du clic. Décaler explicitement avec un
`setTimeout` plutôt que de tout déclencher à l'appui.

**Succès et échec distincts à l'oreille seule.** Fermer les yeux : la bonne réponse et la
mauvaise doivent être identifiables sans regarder. Arpège montant contre sinus
descendant, jamais deux variantes du même timbre.

**Rien n'attend sans occupation visuelle.** Tout délai supérieur à ~150 ms reçoit un état
d'attente : squelette, anneau qui tourne, pulsation. Un écran figé pendant un aller-retour
réseau se lit comme un bug.

## Les cinq interdits

| Interdit | Pourquoi |
|---|---|
| Flash blanc entre deux écrans | Sur fond nuit, un flash blanc est une agression rétinienne. Enchaîner par `opacity` sur fond sombre. |
| Apparition sans transition | Un élément qui existe soudain n'a pas d'origine ; l'œil le lit comme un défaut d'affichage. |
| Zone tactile sous 44 px | Plancher absolu. Le standard du projet est **64 px** — 44 px est le seuil d'échec, pas la cible. |
| Animation d'autre chose que `transform`/`opacity` | `width`, `top`, `box-shadow`, `filter` déclenchent layout ou paint à chaque frame et coûtent le framerate. Les halos sont des couches pré-rendues qu'on met à l'échelle. |
| Attente sans occupation visuelle | Voir le huitième critère. |

## Format de sortie

Toujours cette structure, rien de plus :

```
## Manquements, par impact perçu
1. [critère] — [ce qu'on ressent] · [fichier:ligne]
2. …

## Corrigé
- [ce qui a changé, en une ligne chacun]

## Avant / après
[deux captures 390 × 844]
```

Si l'interaction passe les treize points, le dire en une phrase et ne rien corriger.
Ajouter des effets à une interaction déjà juste, c'est la dégrader.
