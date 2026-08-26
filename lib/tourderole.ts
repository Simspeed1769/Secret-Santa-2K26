/** Chacun son tour — les gestes rares du décor.
 *
 *  Un paquet de neige qui tombe d'une branche, une buée de renne, un rouge-gorge
 *  qui saute, une oreille qui tressaille : ces gestes n'ont de valeur que parce
 *  qu'ils sont **rares et seuls**. Trois sapins qui se délestent en même temps ne
 *  font pas trois fois l'effet, ils font une chute de neige — c'est-à-dire un
 *  décor animé, ce que ce calendrier refuse d'être.
 *
 *  D'où ce module : chaque famille de gestes est un **canal**, chaque objet s'y
 *  inscrit, et le canal n'en réveille qu'un à la fois, à intervalle irrégulier.
 *
 *  Deux propriétés qu'on n'aurait pas en laissant chaque objet gérer son propre
 *  minuteur :
 *
 *  — **jamais deux ensemble**, par construction plutôt que par chance ;
 *  — **un seul minuteur par famille** au lieu d'un par objet. Vingt sapins, c'est
 *    vingt `setTimeout` qui se réveillent dans le vide ; un canal, c'est un.
 *
 *  Le canal se tait quand plus personne n'écoute, et quand l'onglet est masqué :
 *  un geste joué pour un écran éteint est un geste perdu, et il consommerait la
 *  batterie pour cela. */

type Geste = () => void;

interface Canal {
  membres: Set<Geste>;
  minMs: number;
  maxMs: number;
  timer: number;
}

const canaux = new Map<string, Canal>();

function programmer(nom: string): void {
  const canal = canaux.get(nom);
  if (!canal || canal.membres.size === 0) return;

  const delai = canal.minMs + Math.random() * (canal.maxMs - canal.minMs);
  canal.timer = window.setTimeout(() => {
    const membres = [...canal.membres];
    if (membres.length > 0 && document.visibilityState === 'visible') {
      membres[Math.floor(Math.random() * membres.length)]();
    }
    programmer(nom);
  }, delai);
}

/** Inscrit un geste dans un canal. Rend la fonction de désinscription.
 *
 *  Le premier inscrit fixe la cadence du canal ; les suivants la partagent. C'est
 *  volontaire — une cadence est une propriété de la **famille** de gestes, pas de
 *  chacun de ses membres. */
export function inscrire(nom: string, minMs: number, maxMs: number, geste: Geste): () => void {
  let canal = canaux.get(nom);
  if (!canal) {
    canal = { membres: new Set(), minMs, maxMs, timer: 0 };
    canaux.set(nom, canal);
  }

  const premier = canal.membres.size === 0;
  canal.membres.add(geste);
  if (premier) programmer(nom);

  return () => {
    const c = canaux.get(nom);
    if (!c) return;
    c.membres.delete(geste);
    if (c.membres.size === 0) {
      window.clearTimeout(c.timer);
      canaux.delete(nom);
    }
  };
}
