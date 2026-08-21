# Prompt pour générer le chalet

À copier tel quel dans une IA de génération d'images (Midjourney, DALL·E, Firefly,
Stable Diffusion…). Le contexte est donné avant la commande : une IA qui comprend
*où* l'objet va servir produit un objet qui s'y intègre.

---

## Le contexte

Je construis un calendrier de l'Avent web pour Forsides, un cabinet de conseil en
actuariat. Vingt-quatre portes serpentent le long d'un large ruban de neige, sur
un fond bordeaux profond qui tiédit vers le rouge braise en bas de page. Le
sentier est décoré de motifs de Noël en **rendu 3D** : cadeaux aux rubans
satinés, rennes, bonshommes de neige, cloches dorées, couronnes de houx, nuages
blancs cotonneux. Ces motifs ont des volumes lisses et arrondis, une matière
mate presque en pâte à modeler, des couleurs franches et saturées, et une ombre
portée douce. Aucun contour noir, aucun style plat, aucune illustration au trait.

Au bout du sentier, après la vingt-quatrième porte, il manque une **destination**
: un chalet. Il est visible dès le premier jour de décembre, sombre et lointain,
et ses fenêtres s'allument une par une à mesure que le joueur ouvre ses portes.
Le 24 décembre, on y arrive et la séquence finale s'y déroule.

C'est donc l'objet qui donne un but au chemin. Il doit se lire comme une
récompense qui attend, pas comme un décor de plus.

## Ce que je demande

Un **chalet de Noël en rendu 3D**, isolé sur fond transparent.

**Style** — exactement celui des motifs décrits plus haut : volumes lisses et
arrondis, matière mate, couleurs franches, ombre portée douce et diffuse. Pensez
« rendu 3D moderne aux formes simplifiées », pas « photoréalisme » ni « dessin
vectoriel plat ».

**Cadrage** — vue de face, très légèrement en contre-plongée, de sorte qu'on voie
la façade entière et une partie du toit. Le chalet est centré, entier, avec un
peu de marge autour.

**Architecture** — une maison de montagne compacte : murs en rondins de bois
sombre et chaud, toit à deux pentes fortement inclinées couvert d'une épaisse
couche de neige arrondie, avancée de toit marquée. Une cheminée en pierre sur la
droite, coiffée de neige. Une porte en bois au centre de la façade. **Six
fenêtres réparties de façon lisible** : trois au rez-de-chaussée, deux à l'étage,
une lucarne dans le toit. Les fenêtres doivent être nettement séparées les unes
des autres et de taille généreuse — elles s'allumeront une par une, il faut donc
pouvoir les distinguer sans hésitation.

**Éclairage** — la source principale vient **de la gauche**, en lumière chaude et
rasante. Ombre portée douce vers la droite. C'est l'éclairage des autres motifs
du calendrier : s'il diffère, l'objet aura l'air collé.

**Fenêtres éteintes.** Les carreaux sont sombres, presque noirs. Je gère
l'éclairage progressif par-dessus, dans le code.

**Une congère au pied** de la maison, blanche et arrondie, qui la pose au sol.

**Format** — PNG à fond transparent, 1024 × 1024 pixels minimum. Pas d'ombre
peinte sur un fond opaque : l'ombre doit faire partie de l'image avec son propre
canal de transparence, ou être absente.

## Ce qu'il ne faut pas

- Pas de personnage, pas de Père Noël, pas d'animal — le chalet est vide, c'est
  ce qui donne envie d'y entrer.
- Pas de sapin, pas de guirlande, pas de cadeau autour : le décor est déjà fourni
  par ailleurs, le chalet doit rester seul et lisible.
- Pas de fenêtres allumées.
- Pas de fond, pas de ciel, pas de paysage.
- Pas de contour noir, pas d'aplat vectoriel, pas de style « flat design ».
- Pas de texte, pas de logo.

## Deux variantes utiles

Si l'outil le permet, produisez aussi :

1. **La même image, fenêtres allumées** en jaune chaud — cela me donnerait un
   éclairage plus juste que celui que je peux composer par-dessus.
2. **Une version de nuit**, la maison plongée dans l'ombre bleutée, fenêtres
   éteintes — pour l'état du 1er décembre.

Si une seule image est possible, c'est la version **fenêtres éteintes en lumière
neutre** qui compte : le reste se fabrique dans le code.
