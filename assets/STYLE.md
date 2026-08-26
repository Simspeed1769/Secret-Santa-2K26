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

---

# Deuxième bloc — les bandes de paysage

Les planches 9 à 12 ne contiennent pas d'objets. Ce sont des **bandes de
paysage** : des morceaux d'horizon qui se répètent bord à bord sur toute la
largeur de l'écran, derrière le sentier. Presque tout le premier bloc leur est
inapplicable, et le lui appliquer quand même donnerait des vignettes détourées
posées côte à côte — exactement la « collection d'objets » que ces planches
existent pour remplacer.

Quatre différences, et elles sont toutes structurelles.

**Elles n'ont pas de marge.** Un objet a besoin de vide autour de lui ; une bande
doit au contraire toucher ses deux bords latéraux, et son motif doit s'y
raccorder. Le bord droit continue le bord gauche.

**Elles n'ont pas de fond magenta.** Le magenta sert à détourer un objet posé
dessus. Ici, tout ce qui est au-dessus de la ligne de crête est du ciel, et le
ciel est peint par le code — il doit donc être vraiment transparent.

**Elles n'ont pas de perspective d'objet.** On ne les voit pas « de face avec une
légère plongée » : on les voit de loin, à hauteur d'œil, comme on voit une ligne
d'arbres à un kilomètre.

**Elles n'ont aucun détail lisible.** C'est la clause la plus contre-intuitive à
donner à un modèle génératif, qui cherchera toujours à bien faire un arbre. Un
lointain dont on distingue les branches n'est plus un lointain : il revient au
premier plan et écrase la scène.

## Le bloc — à copier tel quel pour les planches 9 à 12

```
CONTEXTE
Cette image est une bande d'horizon lointain pour un calendrier de l'Avent web.
Elle se répète horizontalement, bord à bord, derrière un sentier de neige. Elle
est vue de très loin, à hauteur d'œil, la nuit. Elle occupe une bande basse en
travers de l'écran, haute de 60 à 120 pixels seulement à l'affichage.

TECHNIQUE
Peinture d'illustration, formes pleines et masses simplifiées. Silhouettes
douces, aucun contour, aucun trait d'encre. Grain de papier très fin.
PAS de rendu 3D, pas de photoréalisme, pas d'aplat vectoriel, pas de flat design.

AUCUN DÉTAIL LISIBLE INDIVIDUELLEMENT — c'est la clause la plus importante.
On ne doit distinguer ni une branche, ni une aiguille, ni une pierre, ni une
texture d'écorce. Tout se lit en MASSES : une forêt est une masse dentelée, une
crête est une masse anguleuse. Peindre comme si l'image était vue à travers un
kilomètre d'air froid. Si un élément attire l'œil isolément, l'image est ratée.

PALETTE — bleu nuit désaturé, rien d'autre
  nuit #0B1220 · givre #8FA8C4 · neige #F7F4EF
Uniquement des mélanges de ces trois valeurs. Très peu de contraste : l'écart
entre le plus sombre et le plus clair de la bande doit rester faible, comme un
lointain vu de nuit. Fortement DÉSATURÉ — presque gris-bleu, jamais un bleu franc.
AUCUN VERT, aucun rouge, aucun or, aucun brun, aucun violet, aucun turquoise.

LUMIÈRE
Aucune source lumineuse dans l'image. Aucune lune, aucune étoile, aucun halo,
aucun rayon, aucun reflet. Le ciel et la lumière sont ajoutés par le code.
La neige des sommets et des cimes est simplement plus claire que la masse, sans
éclat.

RACCORD — impératif
Le motif se répète horizontalement : le bord DROIT de l'image doit continuer
exactement le bord GAUCHE, sans couture visible. Aucun élément ne doit être
centré ni servir de point focal — pas de sommet dominant au milieu, pas de
composition. Une bande d'horizon n'a pas de sujet.

FOND ET CADRAGE
Fond entièrement TRANSPARENT au-dessus de la ligne de crête. Aucun ciel peint,
aucun dégradé de fond, aucune couleur derrière les silhouettes.
La bande touche les deux bords latéraux de l'image, et son bord bas est
horizontal et plein — c'est le code qui le fond dans la neige.
Aucun texte, aucun chiffre, aucun logo, aucune signature, aucun filigrane.
```

> **Si l'outil ne sait pas produire de transparence** — c'est le cas de la
> plupart : peindre le ciel en magenta pur `#FF00FF`, uniquement au-dessus de la
> ligne de crête. Le détourage est le même que pour les objets, et la formule de
> `scripts/decouper-planche.mjs` ne confond le magenta avec aucune couleur de la
> palette.

---

# Troisième bloc — les silhouettes

La planche 7 ne contient ni objets peints ni bandes de paysage, mais des
**silhouettes** : le traîneau et ses rennes, qui se détachent sur le ciel ou sur
la neige. Elles obéissent à une règle que les deux autres blocs interdisent — un
liseré de lumière — et c'est justement elle qui les fait exister.

Une silhouette entièrement noire est un **trou** dans l'image : l'œil la lit
comme une absence, pas comme un objet. Le liseré chaud sur le contour supérieur
lui rend son volume et sa matière, et il suffit d'un fil.

## Le bloc — à copier tel quel pour la planche 7

```
CONTEXTE
Ces silhouettes décorent un calendrier de l'Avent web. Elles se détachent tantôt
sur un ciel bordeaux sombre, tantôt sur de la neige pâle : elles doivent donc se
lire dans les deux cas, par leur forme seule. Vues petites, 90 à 190 pixels de
large.

TECHNIQUE
Silhouettes pleines, vues STRICTEMENT DE PROFIL, tournées vers la droite.
Contour net et dessiné, formes simplifiées et généreuses, aucun détail intérieur
autre que ceux décrits ci-dessous. Aucun visage, aucun trait de visage, aucun
œil, aucune bouche — jamais, sous aucune forme.

COULEUR — deux valeurs, pas une
Le corps de la silhouette est un BORDEAUX TRÈS SOMBRE #3A1012, uni. PAS DE NOIR :
une silhouette noire se lit comme un trou dans l'image, pas comme un objet.
Le contour SUPÉRIEUR seulement porte un liseré de lumière chaude or #D4AF6A,
fin et régulier, épais de 2 à 3 pour cent de la hauteur de l'objet. Il court sur
le dessus des formes — dos, épaules, croupe, bois du renne, dossier du traîneau —
et s'interrompt sous elles. C'est ce liseré qui fait lire une silhouette.
Aucune autre couleur. Aucun dégradé dans le corps.

LUMIÈRE
Rien d'autre que le liseré. Aucun halo, aucune lueur, aucune ombre portée, aucun
reflet, aucun bloom.

CADRAGE ET FICHIER
Fond magenta pur #FF00FF, parfaitement uni. Marge d'au moins 15 % autour de
chaque silhouette. Aucun élément ne touche un bord.
Généré à trois fois la taille d'affichage, à la plus haute résolution disponible.
Aucun texte, aucun chiffre, aucun logo, aucune signature, aucun filigrane.
```
