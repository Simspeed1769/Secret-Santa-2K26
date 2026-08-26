# Les douze planches

Un prompt par planche, prêt à coller. Chacun se colle **en deux morceaux** :

1. **un** des trois blocs communs de [`STYLE.md`](STYLE.md), tel quel — objets,
   bandes de paysage, ou silhouettes ;
2. le bloc de la planche, à la suite.

Les planches 1 à 6 sont des objets détourés et prennent toutes le premier bloc.
Les planches 7 à 12 n'en sont pas, et le tableau au début de leur section dit
lequel prendre.

Le bloc commun n'est pas recopié six fois ici, et c'est délibéré : six copies
d'une même consigne finissent toujours par diverger, et c'est précisément la
dérive qu'on cherche à empêcher. Il y a une source, elle est dans `STYLE.md`.

## Réglages, quelle que soit la planche

- **Fond** : aplat magenta pur `#FF00FF`, parfaitement uni. Il n'existe pas dans
  la palette, donc aucun pixel de l'illustration ne peut lui ressembler — le
  détourage devient un seuil, pas un jugement.
- **Résolution** : la plus haute que l'outil accepte, 2048 × 2048 au minimum. Une
  planche de huit objets à 1024 px ne donne que 340 px par objet : c'est déjà en
  dessous de ce qu'il nous faut.
- **Si l'outil plafonne à 1024 px**, couper la planche en deux moitiés de quatre
  objets **en gardant le même prompt**, et générer les deux d'affilée dans la
  même session. Le style tient à la session autant qu'au prompt.
- **Une planche = une image.** Ne jamais régénérer un objet seul : il reviendra
  légèrement différent, et cette différence se verra sur le sentier.

## Ordre recommandé

**La planche 6 d'abord** — elle tranche la question du chalet (voir la fin de
`STYLE.md`). Puis 1, 5, 4, 3, 2 : du plus structurant au plus décoratif, pour que
la dérive coûte le moins cher quand elle apparaît.

---

## Planche 1 — Le relief

Ce qui borde le sentier et lui donne un sol. Huit objets, grille 4 × 2.
Taille finale après découpe : 420 px de large pour les sapins, 300 px pour le reste.

```
MISE EN PLANCHE
Une seule image contenant 8 objets, disposés en grille régulière de 4 colonnes
sur 2 rangées, sur un aplat magenta pur #FF00FF parfaitement uni — aucun
dégradé, aucune texture, aucune ombre portée sur le fond.
Chaque objet est centré dans sa case, entier, sans toucher la case voisine ni le
bord de l'image. Les objets ne se chevauchent pas et ne partagent pas de sol
commun. Aucune bordure, aucun cadre, aucune numérotation, aucune légende.

LES OBJETS, dans l'ordre de lecture (gauche à droite, puis rangée du bas)

1. Un grand sapin enneigé, cône élancé, étages de branches nettement séparés.
   Le feuillage est une masse SOMBRE ET FROIDE, bleu nuit très foncé (#0B1220),
   jamais verte. Chaque étage porte un épais ourlet de neige arrondi. Tronc
   bordeaux à peine visible sous le premier étage.
2. Un sapin moyen, légèrement penché vers la droite, moins chargé de neige.
   Même feuillage bleu nuit.
3. Un petit sapin trapu, large à la base, presque entièrement coiffé de neige.
4. Trois sapins serrés de hauteurs différentes, formant une seule masse sombre
   avec un liseré de neige commun sur le dessus.
5. Un rocher arrondi, pierre bleu-gris froid (#8FA8C4) assombrie, coiffé d'une
   épaisse calotte de neige.
6. Un amas de trois rochers de tailles inégales, même pierre, neige au sommet.
7. Une congère isolée, longue, basse et arrondie, neige pure, un creux d'ombre
   bleutée dans sa courbe.
8. Un buisson rond de branchages sans feuilles, bleu nuit, entièrement givrés de
   blanc, portant trois baies rouge vif (#E2342A).

RAPPEL IMPÉRATIF
Aucun vert. Le feuillage des sapins est bleu nuit sous la neige, comme un sapin
vu de nuit. Si une teinte verte apparaît, l'image est à refaire.
```

Fichiers attendus : `sapin-grand`, `sapin-moyen`, `sapin-petit`, `sapins-trois`,
`rocher`, `rochers-trois`, `congere`, `buisson-givre`.

---

## Planche 2 — Les objets de fête

Le décor qui dit « décembre » sans rien raconter. Huit objets, grille 4 × 2.
Taille finale après découpe : 240 px de large.

```
MISE EN PLANCHE
Une seule image contenant 8 objets, disposés en grille régulière de 4 colonnes
sur 2 rangées, sur un aplat magenta pur #FF00FF parfaitement uni — aucun
dégradé, aucune texture, aucune ombre portée sur le fond.
Chaque objet est centré dans sa case, entier, sans toucher la case voisine ni le
bord de l'image. Les objets ne se chevauchent pas. Aucune bordure, aucun cadre,
aucune numérotation, aucune légende.

LES OBJETS, dans l'ordre de lecture (gauche à droite, puis rangée du bas)

1. Un paquet cadeau cubique, papier bordeaux mat (#5C1A1B), ruban et nœud or
   (#D4AF6A). Le nœud est simple, à deux boucles, sans frisure.
2. Un paquet cadeau bas et large, papier couleur neige (#F7F4EF), ruban rouge
   (#E2342A) croisé, petit nœud plat.
3. Une pile de trois paquets de tailles décroissantes : bordeaux en bas, neige au
   milieu, rouge en haut. Rubans or.
4. Une boule de Noël rouge suspendue à un court fil, calotte et anneau or, un
   fin liseré or à l'équateur.
5. Une boule de Noël couleur neige, motif or géométrique très simple (chevrons),
   calotte or.
6. Deux cloches d'or accolées, battants bleu nuit, un nœud de ruban ROUGE au
   dessus. Aucun feuillage, aucun houx.
7. Une couronne de l'Avent : un anneau de branchages tressés BLEU NUIT et givre,
   jamais vert. Un ruban bordeaux noué en bas, cinq baies rouge vif réparties sur
   l'anneau, trois petites perles d'or. Un peu de neige sur le dessus.
8. Une canne de sucre d'orge, spirale rouge et neige, crosse tournée vers la
   gauche, matière mate et non brillante.

RAPPEL IMPÉRATIF
Aucun vert : ni sur la couronne, ni sur les rubans, ni sur les cloches. La
couronne est un anneau de bois sombre et de givre, pas un anneau de sapin.
Les paquets ne portent ni motif imprimé, ni pois, ni rayures, ni étiquette.
```

Fichiers attendus : `cadeau-bordeaux`, `cadeau-neige`, `cadeaux-pile`,
`boule-rouge`, `boule-neige`, `cloches`, `couronne`, `canne`.

---

## Planche 3 — La vie

Des présences, pas des personnages. Huit objets, grille 4 × 2.
Taille finale après découpe : 300 px de large.

```
MISE EN PLANCHE
Une seule image contenant 8 sujets, disposés en grille régulière de 4 colonnes
sur 2 rangées, sur un aplat magenta pur #FF00FF parfaitement uni — aucun
dégradé, aucune texture, aucune ombre portée sur le fond.
Chaque sujet est centré dans sa case, entier, sans toucher la case voisine ni le
bord de l'image. Aucune bordure, aucun cadre, aucune numérotation.

REGISTRE — à tenir avant tout le reste
Ce sont des animaux calmes et immobiles, vus de face, posés dans la neige. PAS
des mascottes : aucun sourire, aucun grand œil de dessin animé, aucune pose
comique, aucun accessoire humoristique, aucune anthropomorphisation. Les yeux
sont de simples points bleu nuit. Le sujet ne regarde pas le spectateur avec
intention : il est simplement là.

LES SUJETS, dans l'ordre de lecture (gauche à droite, puis rangée du bas)

1. Un renne adulte debout, vu de face, immobile. Pelage bordeaux sombre, poitrail
   couleur neige, bois or fins et symétriques, sabots bleu nuit.
2. Un faon debout, vu de face, même pelage, sans bois, silhouette plus ronde.
3. Un bonhomme de neige à deux boules : écharpe rouge qui pend d'un côté, nez
   conique OR (pas orange), trois boutons bleu nuit, deux bras en branches bleu
   nuit. Pas de chapeau.
4. Un bonhomme de neige plus petit, bonnet rouge à revers neige, écharpe
   bordeaux, sans bras.
5. Un petit oiseau rond posé dans la neige : plumage givre, poitrail rouge, bec
   or, œil en point bleu nuit.
6. Deux petits oiseaux ronds posés côte à côte, l'un givre, l'autre neige.
7. Un lapin blanc assis, oreilles dressées, intérieur des oreilles rouge pâle,
   museau et œil en points bleu nuit.
8. Un lapin blanc blotti en boule, oreilles rabattues sur le dos.

RAPPEL IMPÉRATIF
Aucun vert. Aucun orange — le nez du bonhomme de neige est or. Aucun visage
humain, aucun Père Noël, aucun lutin.
```

Fichiers attendus : `renne`, `renne-faon`, `bonhomme`, `bonhomme-bonnet`,
`oiseau`, `oiseaux-deux`, `lapin`, `lapin-blotti`.

---

## Planche 4 — Le mobilier du chemin

Ce qui fait croire que le sentier est entretenu. Huit objets, grille 4 × 2.
Taille finale après découpe : 360 px de large.

```
MISE EN PLANCHE
Une seule image contenant 8 objets, disposés en grille régulière de 4 colonnes
sur 2 rangées, sur un aplat magenta pur #FF00FF parfaitement uni — aucun
dégradé, aucune texture, aucune ombre portée sur le fond.
Chaque objet est centré dans sa case, entier, sans toucher la case voisine ni le
bord de l'image. Aucune bordure, aucun cadre, aucune numérotation.

CONSIGNE CAPITALE — TOUTES LES LANTERNES SONT ÉTEINTES
Les vitres sont vides et sombres, presque noires. Aucune flamme, aucune bougie,
aucune lueur, aucun halo, aucun reflet chaud sur la neige ou sur le métal.
L'éclairage progressif est ajouté par le code, sur vingt-quatre jours : une
lanterne peinte allumée serait allumée dès le premier soir, et pour toujours.

LES OBJETS, dans l'ordre de lecture (gauche à droite, puis rangée du bas)

1. Une lanterne de fer bleu nuit posée au sol dans une congère : corps à quatre
   vitres SOMBRES ET ÉTEINTES, toit pointu coiffé de neige, anneau or au sommet.
2. La même lanterne, éteinte, suspendue à une potence de bois bordeaux plantée
   dans une congère.
3. Un poteau de bois bordeaux seul, planté droit, sommet coiffé de neige, base
   prise dans une congère.
4. Un poteau de bois plus bas, un anneau de fer bleu nuit fixé à mi-hauteur,
   sommet enneigé.
5. Un panneau de bois rectangulaire cloué sur un poteau, bord supérieur enneigé.
   La surface du panneau est PARFAITEMENT VIDE : aucun texte, aucune lettre,
   aucun chiffre, aucun symbole, aucune gravure.
6. Un panneau de bois en forme de flèche pointant vers la droite, sur son poteau,
   surface également vide, bord supérieur enneigé.
7. Une section de barrière de bois bordeaux : deux lisses horizontales, trois
   montants, lisse supérieure coiffée de neige.
8. Un portillon de bois entrouvert vers la gauche, deux montants, coiffé de neige.

RAPPEL IMPÉRATIF
Aucun vert. Aucune lumière allumée. Aucun texte sur les panneaux — un panneau
vierge est exactement ce qu'on demande, ce n'est pas un oubli.
```

Fichiers attendus : `lanterne`, `lanterne-potence`, `poteau`, `poteau-anneau`,
`panneau`, `panneau-fleche`, `barriere`, `portillon`.

---

## Planche 5 — L'arrière-plan

Les couches lointaines, celles qui dérivent lentement au défilement. Huit objets
larges, grille 2 colonnes × 4 rangées — les cases sont deux fois plus larges que
hautes.
Taille finale après découpe : 1170 px de large pour les nuages, 2340 px pour les
montagnes et les lignes de sapins.

```
MISE EN PLANCHE
Une seule image contenant 8 objets LARGES, disposés en grille régulière de
2 colonnes sur 4 rangées — chaque case est environ deux fois plus large que
haute. Fond : aplat magenta pur #FF00FF parfaitement uni, aucun dégradé, aucune
texture, aucune ombre portée sur le fond.
Chaque objet est centré dans sa case, entier, sans toucher la case voisine ni le
bord de l'image. Aucune bordure, aucun cadre, aucune numérotation.

CONSIGNE PROPRE À CETTE PLANCHE
Ce sont des plans lointains. Ils doivent être NETTEMENT MOINS DÉTAILLÉS et
NETTEMENT MOINS CONTRASTÉS que des objets de premier plan : des masses simples,
des silhouettes, presque des aplats modelés. Aucun détail de roche, aucune
branche individuelle, aucune texture d'écorce.

LES OBJETS, dans l'ordre de lecture (gauche à droite, rangée par rangée)

1. Un nuage bas, long et cotonneux, couleur neige, creux modelés en givre.
2. Un nuage court et ramassé, deux bosses arrondies, même matière.
3. Une traîne de nuage effilochée, très étirée horizontalement, bords fondus.
4. Un banc de brume bas et très large, givre pâle, contours diffus.
5. Une chaîne de montagnes lointaine : quatre sommets de hauteurs inégales, corps
   bleu nuit uni, sommets et versants exposés ourlés de neige. Aucun détail de
   roche.
6. Une montagne isolée à un seul sommet, même traitement, un peu plus claire.
7. Une ligne serrée de sapins d'arrière-plan : silhouettes bleu nuit, sans aucun
   détail de branche, un simple liseré de neige sur leur crête. JAMAIS VERTES.
8. Une seconde ligne de sapins, plus basse et plus claire, dans le bleu-gris
   givre, pour le plan le plus lointain. JAMAIS VERTES.

RAPPEL IMPÉRATIF
Aucun vert. Aucun ciel, aucun sol, aucun horizon peint : chaque objet est isolé
sur le fond magenta. Aucun oiseau, aucun personnage, aucune construction.
```

Fichiers attendus : `nuage-long`, `nuage-rond`, `nuage-effiloche`, `brume`,
`montagnes`, `montagne`, `sapins-horizon`, `sapins-lointain`.

---

## Planche 6 — Le chalet, en trois états

Celle-ci n'est pas comme les autres, à trois titres.

**Elle tranche la direction artistique.** Le chalet actuel est un rendu 3D ; le
bloc commun demande une illustration. Générer cette planche en premier donne la
réponse en image plutôt qu'en discussion (voir la fin de `STYLE.md`).

**Elle déroge à la règle de lumière.** C'est la seule planche où de la lumière
est peinte, parce que l'objet du travail *est* l'éclairage des fenêtres. La
dérogation s'arrête aux carreaux : aucune lueur ne sort sur la façade, sur la
neige ou dans l'air. Le débordement est composé par le code, et c'est lui qui
doit rester libre d'évoluer.

**Les trois états doivent se superposer au pixel près**, sinon le fondu de l'un à
l'autre fera bouger la maison. C'est ce qu'un modèle génératif réussit le moins
bien. Deux chemins, dans l'ordre de préférence :

1. **Retoucher plutôt que régénérer.** Partir de `public/chalet.webp` (fenêtres
   éteintes, déjà validé) et faire *inpainting* uniquement sur les carreaux.
   L'alignement est alors garanti, et le style ne peut pas dériver.
2. **Générer les trois d'un coup**, avec le prompt ci-dessous, puis vérifier par
   superposition. Si la maison bouge d'un état à l'autre, ne garder que l'état
   éteint : le code sait déjà éclairer des fenêtres, il ne sait pas rattraper une
   maison qui se déplace.

Taille finale après découpe : 760 px de large par état — la taille du chalet
actuel, pour 230 px d'affichage.

```
MISE EN PLANCHE
Une seule image contenant TROIS FOIS LA MÊME MAISON, côte à côte, en 3 colonnes
sur 1 rangée, sur un aplat magenta pur #FF00FF parfaitement uni.
Les trois maisons sont RIGOUREUSEMENT IDENTIQUES : même dessin, même taille,
même position dans leur case, même angle, même neige. La SEULE différence entre
elles est l'état des fenêtres. Si les trois maisons ne sont pas superposables,
l'image est ratée.

LA MAISON
Un chalet de montagne compact, vu de face, en très légère plongée. Murs en
rondins de bois bordeaux sombre. Toit à deux pentes fortement inclinées, couvert
d'une épaisse couche de neige arrondie, avancée de toit marquée. Une cheminée de
pierre givre sur la droite, coiffée de neige. Une porte de bois au centre de la
façade, fermée. Une congère blanche arrondie au pied de la maison, qui la pose au
sol.
SIX FENÊTRES, nettement séparées et de taille généreuse : trois au rez-de-
chaussée, deux à l'étage, une lucarne dans le toit. Elles doivent se distinguer
sans hésitation, parce qu'elles s'allument une par une.

LES TROIS ÉTATS, de gauche à droite

1. ÉTEINT — les six carreaux sont sombres, presque noirs (#0B1220). Aucune
   lumière nulle part.
2. À DEMI ÉCLAIRÉ — trois carreaux seulement sont éclairés en or chaud (#D4AF6A) :
   deux au rez-de-chaussée, un à l'étage. Les trois autres restent sombres.
3. PLEIN — les six carreaux sont éclairés en or chaud, lucarne comprise.

LA LUMIÈRE S'ARRÊTE AU CARREAU
Dans les états 2 et 3, l'or reste STRICTEMENT à l'intérieur du cadre de la
fenêtre. Aucun débordement sur les rondins, aucune tache de lumière sur la neige,
aucun halo dans l'air, aucun rayon, aucune lueur autour de la maison, aucun bloom.
Le reste de la maison est éclairé exactement comme dans l'état 1.

À NE PAS METTRE
Aucun personnage, aucun animal, aucun Père Noël. Aucun sapin, aucune guirlande,
aucun cadeau autour — le décor est fourni par ailleurs, la maison reste seule.
Aucune fumée à la cheminée. Aucun ciel, aucun paysage, aucun sol au-delà de la
congère. Aucun vert. Aucun texte, aucun numéro sur la porte.
```

Fichiers attendus : `chalet-eteint`, `chalet-demi`, `chalet-plein`.

---

## Ce qu'il me faut en retour

Les planches en PNG, **non recadrées et non redimensionnées**, une par fichier :

```
assets/planches/planche-1.png
assets/planches/planche-2.png
…
```

Le nom porte le numéro, et le numéro décide de tout le reste : l'ordre de lecture
donne son nom à chaque objet découpé, et chaque nom sa taille d'export. Un fichier
mal numéroté écrirait huit objets sous les noms d'une autre planche sans que rien
ne le signale.

Inutile de détourer quoi que ce soit à la main — le fond magenta est fait pour que
la machine s'en charge.

## La découpe

```bash
npm run decoupe -- assets/planches/planche-1.png          # le numéro vient du nom
npm run decoupe -- assets/planches/planche-1.png --sec    # essai à blanc
```

`scripts/decouper-planche.mjs` trouve les cases par les couloirs de fond, détoure
par un canal alpha continu, retire le magenta resté dans les pixels de bord, et
exporte en WebP à la taille cible.

**Le nouveau décor va dans `public/images/decor/`**, à côté de l'ancien jeu
d'emoji 3D qui reste dans `public/images/motifs/`. Ce n'est pas de la prudence
gratuite : les planches 2 et 3 portent `couronne`, `cloches`, `renne`, `bonhomme`
et `cadeaux-pile`, cinq noms que l'ancien jeu porte déjà. Écrire au même endroit
aurait remplacé ces cinq-là au fur et à mesure et laissé les vingt-cinq autres —
un sentier moitié peint, moitié rendu, et aucun moyen de revenir en arrière.

La bascule se fait **en une fois**, quand les planches 1 à 4 sont découpées :
`components/calendar/Motifs.tsx` change de dossier et de liste, on regarde, et
`public/images/motifs/` disparaît d'un bloc.
---

# Les six planches suivantes

Elles répondent à un constat simple : **le décor tracé en code ne tient pas.**
Le lac gelé — une ellipse plus claire et quelques traits — se lit comme une
rayure. Le traîneau garé, dessiné au canvas, est une tache illisible dès qu'on le
regarde. Et les fonds de zone n'existent pas du tout : l'horizon est encore fait
de sprites d'objets répétés, alors qu'un décor de fond n'est pas une collection
d'objets, c'est une bande continue.

Ces six-là ne se collent **pas** sous le même bloc commun que les six premières.

| Planche | Bloc à coller devant |
|---|---|
| 7 — le traîneau | troisième bloc, « les silhouettes » |
| 8 — le lac gelé | premier bloc, « les objets », avec la dérogation notée plus bas |
| 9 à 12 — les fonds de zone | deuxième bloc, « les bandes de paysage » |

## Ordre recommandé

**La planche 9 d'abord.** C'est la plus dense des quatre bandes, donc celle qui
révélera le plus vite si le modèle refuse de renoncer au détail — le point sur
lequel tout ce lot peut échouer. Si elle passe, les trois autres passent. Puis 7,
qui est la plus visible, puis 8, puis 10, 11, 12.

---

## Planche 7 — Le traîneau

Cinq silhouettes, grille 3 × 2 (la sixième case reste vide).
Taille finale après découpe : 190 px de large pour l'attelage en vol, 150 px pour
le traîneau garé, 110 px pour les rennes, 90 px pour le Père Noël assis.

```
MISE EN PLANCHE
Une seule image contenant 5 silhouettes, disposées en grille de 3 colonnes sur
2 rangées — la dernière case, en bas à droite, reste vide et entièrement magenta.
Chaque silhouette est centrée dans sa case, entière, sans toucher la case voisine
ni le bord de l'image. Aucune ne se chevauche. Aucune bordure, aucun cadre,
aucune numérotation.

LES SILHOUETTES, dans l'ordre de lecture

1. UN TRAINEAU DE PERE NOEL VIDE, A L'ARRET, vu de profil, tourné vers la droite.
   Coque haute et incurvée à l'arrière, plancher qui file vers l'avant, patin
   d'une seule courbe se terminant par une volute enroulée. Une grosse hotte
   ronde calée contre le dossier. Personne dedans. Posé au sol, à plat.
   Liseré or sur le dessus du dossier, de la hotte et de la volute du patin.

2. LE PERE NOEL ASSIS, DE PROFIL, tourné vers la droite, silhouette seule sans
   traîneau. Dos rond, épaules basses, bonnet à longue pointe retombante finie
   par un pompon rond. AUCUN VISAGE : la tête est une forme pleine, sans oeil,
   sans nez, sans barbe dessinée — la barbe est une masse arrondie sous le
   menton, du même bordeaux que le reste. Il est légèrement penché en avant.
   Liseré or sur le dessus de l'épaule, du bonnet et du pompon.

3. UN RENNE DEBOUT, IMMOBILE, de profil, tourné vers la droite. Les QUATRE PATTES
   POSEES AU SOL, bien écartées, aucune patte levée ni pliée. Tête horizontale,
   museau vers l'avant. Bois ramifiés simples, cinq à six pointes par bois, sans
   entrelacs. Corps trapu, croupe ronde, queue courte.
   Liseré or sur le dessus du dos, de la croupe, de la nuque et des bois.

4. UN RENNE DETELE AU REPOS, de profil, tourné vers la droite, tête BAISSEE vers
   le sol comme s'il fouillait la neige. Quatre pattes posées. Même corps, mêmes
   bois que le précédent — c'est le même animal dans une autre attitude, et cela
   doit se voir.
   Liseré or sur le dessus de l'encolure tendue vers le bas et sur les bois.

5. UN ATTELAGE EN VOL, de profil, tourné vers la droite : le traîneau chargé, un
   conducteur assis DE DOS dedans, et DEUX RENNES au galop devant, reliés au
   traîneau par deux guides tendues. Les rennes sont au grand galop, pattes
   avant tendues vers l'avant, pattes arrière tendues vers l'arrière, corps
   allongé — une silhouette de vol, pas de course. L'ensemble est légèrement
   incliné, l'avant plus haut que l'arrière.
   Liseré or sur le dessus des deux rennes, du dossier et des épaules du
   conducteur.

RAPPEL IMPERATIF
Corps en bordeaux très sombre #3A1012, jamais en noir. Liseré or #D4AF6A sur le
contour SUPERIEUR uniquement. Aucun visage nulle part.
```

---

## Planche 8 — Le lac gelé

Un seul objet, centré. Taille finale après découpe : 900 px de large.

Le premier bloc s'applique, avec **une dérogation** : ce n'est pas un objet posé
au sol mais une surface *dans* le sol, donc pas de congère à sa base, et la vue
n'est pas frontale mais très plongeante.

```
MISE EN PLANCHE
Une seule image, un seul sujet, centré, sur un aplat magenta pur #FF00FF
parfaitement uni. Marge d'au moins 15 % tout autour.

LE SUJET
Une étendue de glace gelée, vue en PLONGEE MARQUEE, de sorte qu'elle apparaisse
comme un OVALE TRES APLATI et largement étalé — environ quatre fois plus large
que haut. C'est une surface au sol vue de loin, pas un miroir vu de face.

Le bord de l'ovale est irrégulier et doux, jamais un ovale géométrique : la glace
avance et recule en courbes molles, et un liseré de neige poudreuse un peu plus
claire en ourle tout le pourtour, plus épais par endroits.

La surface est un bleu pâle et froid, très proche du givre #8FA8C4 éclairci,
légèrement plus CLAIRE au centre et plus sombre vers les bords. Elle est mate et
laiteuse, pas un miroir : on devine la profondeur sous la glace plutôt qu'un
reflet net.

Des CRAQUELURES fines la parcourent : des traits blancs très fins, presque
transparents, partant de deux ou trois points et se ramifiant en pattes d'oie.
Elles sont discrètes — on doit les chercher pour les voir.

Un REFLET DE LUNE : une tache allongée blanc bleuté très douce, aux bords
entièrement fondus, posée dans le tiers supérieur de l'ovale, légèrement décalée
à droite du centre. Aucun contour, aucun disque net — c'est une clarté, pas une
lune.

RAPPEL IMPERATIF
Pas de congère ni de sol autour : la glace est seule sur le magenta.
Pas de reflet d'arbre, pas de reflet de ciel, pas de patineur, pas de trou, pas
de canne de hockey. Aucun vert, aucun or, aucun rouge.
```

---

## Planches 9 à 12 — Les fonds de zone

Le parcours traverse quatre lieux — la lisière, la clairière, la montée, les
hauteurs — et chacun a besoin de **deux** bandes d'horizon : une lointaine et une
proche. C'est leur écart de vitesse au défilement qui creuse la scène ; une seule
bande resterait un décor plat.

Les deux bandes voyagent dans **une seule image**, l'une au-dessus de l'autre :
générées séparément, elles n'auraient aucune raison de partager leur matière.

### Réglages communs aux quatre

```
FORMAT
Image de 2048 pixels de large sur 1024 de haut, divisée en DEUX MOITIES
HORIZONTALES EGALES de 2048 × 512 :
  — la moitié du HAUT contient la bande LOINTAINE ;
  — la moitié du BAS contient la bande PROCHE.
Les deux moitiés ne se touchent pas et ne partagent aucun élément : ce sont deux
images indépendantes empilées. Aucune séparation dessinée entre elles, aucun
trait, aucun cadre.

Dans chaque moitié : la bande occupe le BAS de sa moitié, sa ligne de crête
ondule dans le tiers supérieur, et tout ce qui est au-dessus de la crête est
transparent (ou magenta pur #FF00FF si l'outil ne sait pas faire d'alpha).
Le bord bas de chaque bande est plein et horizontal, coupé net.

LA DIFFERENCE ENTRE LES DEUX
La bande LOINTAINE est plus basse, plus pâle, moins contrastée et plus uniforme.
La bande PROCHE est plus haute, un peu plus sombre, et sa ligne de crête est plus
découpée. Aucune des deux ne montre de détail lisible.
```

### Planche 9 — La lisière

```
LES DEUX BANDES
LOINTAINE : une masse de forêt d'un seul tenant, cimes de conifères serrées, très
basse et très pâle, presque une frise. Aucun arbre ne se distingue.
PROCHE : un MUR DE FORET DENSE. Les conifères sont serrés à se toucher, de
hauteurs inégales, et l'on devine à leur pied des TRONCS — des verticales sombres
et fines, régulièrement espacées, dont on ne voit que la partie basse. La neige
pose des ourlets clairs sur le dessus des masses.
C'est un sous-bois vu depuis sa lisière : dense, fermé, sans trouée.
```

### Planche 10 — La clairière

```
LES DEUX BANDES
LOINTAINE : des COLLINES basses et rondes qui se chevauchent, sans arbres, très
pâles. Une ligne de terrain, rien de plus.
PROCHE : des ARBRES EPARS sur une pente douce — des conifères isolés ou par deux,
largement séparés par du vide, de hauteurs très différentes. Entre eux, le sol
enneigé remonte en bosses molles.
C'est le contraire de la planche 9 : ça respire, le ciel passe partout entre les
masses.
```

### Planche 11 — La montée

```
LES DEUX BANDES
LOINTAINE : des PENTES ROCHEUSES en diagonale, arêtes anguleuses et cassées, sans
végétation, pâles.
PROCHE : une pente plus marquée, montant vers la droite, faite d'affleurements de
ROCHE sombre et de plaques de neige. Quelques conifères RARES et PENCHES, courbés
dans le sens de la pente, accrochés aux replats.
C'est un terrain qui se casse et qui monte, pas une forêt.
```

### Planche 12 — Les hauteurs

```
LES DEUX BANDES
LOINTAINE : des CRETES NUES et hautes, arêtes franches et anguleuses, sommets
pâles, aucune végétation d'aucune sorte.
PROCHE : des ARETES DE NEIGE — des croupes soufflées par le vent, longues,
courbes et lisses, avec des corniches en surplomb sur leur bord. Quelques rochers
noirs affleurent, rares et petits.
AUCUN ARBRE, sur aucune des deux bandes. C'est au-dessus de la limite des arbres,
et c'est tout le propos de cette zone.
```

---

## Ce que le code attend, une fois les images rendues

| Fichier | Devient | Où |
|---|---|---|
| `planche-7.png` | `traineau-gare`, `pere-noel`, `renne-debout`, `renne-repos`, `attelage` | `public/images/decor/` |
| `planche-8.png` | `lac-gele` | `public/images/decor/` |
| `planche-9.png` | `lisiere-loin`, `lisiere-pres` | `public/images/fonds/` |
| `planche-10.png` | `clairiere-loin`, `clairiere-pres` | `public/images/fonds/` |
| `planche-11.png` | `montee-loin`, `montee-pres` | `public/images/fonds/` |
| `planche-12.png` | `hauteurs-loin`, `hauteurs-pres` | `public/images/fonds/` |

Les planches 9 à 12 ne se découpent **pas** avec `npm run decoupe` : ce script
cherche des couloirs de fond entre des objets, et une bande de paysage n'en a
pas. Elles se coupent en deux moitiés égales, ce qui est une opération sans
jugement — un script d'une dizaine de lignes, à écrire quand les images seront là
et pas avant.

## Le contrôle qui décide, pour les bandes

Il n'est pas le même que pour les objets, et il est plus dur.

Réduire la bande à **120 pixels de haut** — sa taille réelle — et la répéter trois
fois côte à côte. Trois questions :

1. **Voit-on la couture ?** Si oui, le raccord est raté et l'image est
   inutilisable telle quelle : c'est le seul défaut de ce lot qu'aucun réglage de
   code ne rattrape.
2. **Reconnaît-on un élément d'une répétition à l'autre ?** Un rocher
   caractéristique, un arbre plus haut que les autres. Si oui, il y a un point
   focal là où il n'en faut aucun.
3. **Distingue-t-on encore quelque chose ?** Si l'on identifie un arbre
   individuellement à 120 pixels, la bande est trop détaillée pour un lointain —
   et elle se battra avec les motifs du sentier au lieu de les porter.
