# Le bloc de style commun

Tous les objets du calendrier doivent avoir l'air d'avoir été peints par la même
main, le même jour. Ce n'est pas une question de goût : un objet qui dérive se
voit immédiatement, parce qu'il est posé à côté des autres sur le même ruban.

La méthode est donc toujours la même. **Le bloc ci-dessous se colle en tête de
chaque prompt de planche**, sans le retoucher. Ce qui change d'une planche à
l'autre, ce sont les objets — jamais le style. Si une planche dérive, on corrige
le bloc et on régénère *toutes* les planches. On ne rattrape jamais une image
isolée : c'est ainsi qu'un style se met à diverger sans que personne ne l'ait
décidé.

Les prompts prêts à coller sont dans [`PLANCHES.md`](PLANCHES.md).

---

## Le bloc — à copier tel quel

```
CONTEXTE
Ces objets décorent un calendrier de l'Avent web. Un large ruban de neige crème
serpente du bas vers le haut d'une page sombre ; les objets se posent de part et
d'autre du ruban, jamais dessus. Ils sont vus petits — 40 à 140 pixels de large
sur un téléphone. Ce qui ne se lit pas en silhouette ne se lit pas du tout.

TECHNIQUE
Illustration de livre pour enfants haut de gamme. Formes pleines et généreuses,
contours doux, volumes simplifiés et arrondis. Matière mate, légèrement poudrée,
avec un grain de papier très fin. Aucun trait d'encre, aucun cerne noir, aucun
détail superflu.
PAS de rendu 3D, pas de reflet spéculaire, pas de plastique brillant, pas de
photoréalisme, pas d'aspect « jouet ». PAS d'aplat vectoriel, pas de flat design,
pas d'icône, pas de dégradé de bannière.

PALETTE — stricte, aucune couleur en dehors de cette liste
  bordeaux #5C1A1B · rouge #E2342A · or #D4AF6A · neige #F7F4EF ·
  givre #8FA8C4 · nuit #0B1220
Les valeurs intermédiaires s'obtiennent en mélangeant ces six couleurs entre
elles, jamais en introduisant une teinte nouvelle.
AUCUN VERT, sous aucune forme : pas de sapin vert, pas de feuillage vert, pas de
houx vert, pas de ruban vert. Un feuillage se peint en nuit et en givre — une
masse sombre et froide sous la neige.
Pas de jaune, pas d'orange, pas de rose, pas de violet, pas de brun chaud, pas de
turquoise. L'or tient lieu de toute lumière, le bordeaux de toute ombre chaude.

PERSPECTIVE — identique sur tous les objets
Vue de face, très légère plongée : on voit la face avant et un peu du dessus.
Aucun objet vu de trois quarts, en contre-plongée, ni en vue aérienne. Tous les
objets d'une même planche partagent exactement le même angle.

LUMIÈRE — ombrage de forme uniquement
Éclairage neutre et diffus, à peine plus clair vers le haut. Le modelé décrit le
volume, il ne raconte rien d'autre.
AUCUN éclairage de scène coloré : pas de lueur ambre, pas de lumière chaude, pas
de reflet de feu, pas de rim light, pas de halo, pas de bloom, pas d'éclat.
La lumière chaude est ajoutée par le code et évolue sur vingt-quatre jours — si
elle est peinte dans l'image, elle se fige au premier soir.
Aucune ombre portée sur le fond. Un objet se pose au sol par une petite congère
blanche à sa base, jamais par une ombre.

CADRAGE ET FICHIER
Marge généreuse autour de chaque objet : au moins 15 % de sa largeur de vide de
chaque côté. Aucun objet ne touche un bord.
Généré à trois fois la taille d'affichage finale, à la plus haute résolution
disponible.
Aucun texte, aucun chiffre, aucun logo, aucune signature, aucun filigrane.
```

---

## Pourquoi chaque clause est là

**« Ce qui ne se lit pas en silhouette ne se lit pas du tout. »** Les motifs sont
affichés entre 42 et 72 px de large sur un téléphone (`components/calendar/Motifs.tsx`).
À cette taille, un détail n'est plus un détail, c'est du bruit. La lisibilité est
la seule raison qui justifie de refuser une belle image.

**Pas de rendu 3D.** Les motifs actuels (`public/images/motifs/`) sont des emoji
3D repris de l'édition précédente : brillants, saturés, verts. Ce sont eux qu'on
remplace. Nommer l'ancien style dans l'interdiction évite d'y retomber.

**Aucun vert.** C'est la règle la plus dure, et celle qu'un modèle génératif
enfreint le plus volontiers : « sapin de Noël » appelle le vert comme un réflexe.
Il faut donc **décrire le feuillage par sa valeur** — masse nuit, ourlets givre —
et pas seulement interdire la couleur. Une interdiction seule laisse le modèle
choisir ; une description l'occupe.

**Aucune lumière peinte.** C'est l'exigence qui sert le produit : l'ambiance
s'éclaircit sur vingt-quatre jours (`lib/lumiere.ts`), et le foyer ambre est une
couche de code posée sous la scène. Un objet qui porte déjà sa lueur ne peut plus
s'éteindre — il aura l'air allumé le 1er décembre, quand toute la page est noire.

**Aucune ombre portée sur le fond.** Une ombre peinte sur l'aplat de la planche
devient, après détourage, un cerne gris autour de l'objet. La congère blanche
fait le même travail — poser l'objet — et elle, elle survit à la découpe.

**Marge de 15 %.** Le détourage mange toujours un peu de bord. Sans marge, on
perd un ourlet de neige ou la pointe d'un bois de renne.

---

## Contrôle de dérive

Après chaque planche, la poser à côté de `public/chalet.webp` et regarder cinq
choses. En face de chacune, la clause du bloc à durcir — **on corrige le bloc,
jamais l'image**.

| Ce qu'on regarde | Symptôme de dérive | Clause à durcir |
|---|---|---|
| La matière | ça brille, ça a l'air moulé en plastique | TECHNIQUE — ajouter « surface poudrée et absorbante, comme de la gouache sur papier » |
| La couleur | un vert, un orange, un rose s'est glissé | PALETTE — reprendre l'objet fautif et **décrire** sa couleur au lieu de l'interdire |
| L'angle | un objet est vu de trois quarts | PERSPECTIVE — ajouter « axe de vue strictement frontal, aucune rotation » |
| La lumière | un objet a une lueur, un halo, un côté chaud | LUMIÈRE — ajouter « aucune source lumineuse visible dans l'image » |
| Le détail | un objet est beaucoup plus fouillé que ses voisins | TECHNIQUE — ajouter « même densité de détail sur tous les objets » |

Un sixième contrôle, qui ne se règle pas dans le bloc : **regarder la planche
réduite à 15 %**. C'est la taille réelle. Si deux objets deviennent la même tache,
l'un des deux est à refaire, quelle que soit sa qualité en grand.

---

## Un conflit connu, et comment le tenir

`public/chalet.webp` a été produit avant ce bloc, avec un prompt de **rendu 3D**
(voir `docs/prompt-chalet.md`). Il est donc, littéralement, ce que le bloc
interdit. Et c'est pourtant lui la référence : il est en place, il est validé, et
c'est vers lui que tout doit converger.

Le conflit est moins grave qu'il n'en a l'air, parce que le chalet est un rendu
3D **doux** : volumes arrondis, matière mate, aucun reflet spéculaire, aucun
contour. Ce sont des qualités d'illustration, décrites par un vocabulaire de
moteur de rendu. Le bloc décrit les mêmes qualités avec le vocabulaire de
l'illustration — ce qui est de toute façon la bonne façon de parler à un modèle
génératif, qui n'a jamais rendu une seule image en 3D.

Deux façons de trancher, dans l'ordre de préférence :

1. **Garder le bloc, refaire le chalet.** La planche 6 le régénère de toute façon
   en trois états : c'est l'occasion de l'aligner sur le reste, plutôt que
   d'aligner le reste sur lui. Coût : un objet à revalider.
2. **Garder le chalet, assouplir le bloc.** Remplacer « PAS de rendu 3D » par
   « rendu 3D aux formes simplifiées, matière mate, sans reflet ». Coût : on
   renonce au grain de papier, et la palette stricte devient plus dure à tenir —
   un moteur 3D produit des demi-teintes que personne n'a choisies.

Si le choix n'est pas tranché avant de lancer les planches, générer la **planche 6
en premier** : c'est elle qui donnera la réponse en image.
