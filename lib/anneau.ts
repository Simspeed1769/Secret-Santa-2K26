/** L'anneau Forsides — sa géométrie, mesurée.
 *
 *  L'intro fait **se tracer le logo lui-même**. Pour cela il faut un cercle qui
 *  épouse l'anneau du fichier exactement : même centre, même rayon. Ces nombres
 *  ne sont donc pas estimés à l'œil, ils sont relevés sur `logo-anneau-complet.png`
 *  (512 × 512) en marchant du centre vers l'extérieur sur trois cent soixante
 *  rayons, puis en cherchant le centre qui minimise la dispersion :
 *
 *      boîte opaque         82,113 → 414,445   (333 × 333)
 *      centre               249,0 ; 280,0
 *      rayon médian         132,0 px
 *      épaisseur            67,0 à 71,8 px selon l'angle
 *
 *  Ramenés dans le repère d'affichage — un viewBox de 100 — cela donne les
 *  constantes ci-dessous.
 *
 *  Rejouer la mesure : `npm run anneau -- --mesurer`. */

export interface GeometrieAnneau {
  /** Centre, en unités du viewBox 100 × 100. */
  cx: number;
  cy: number;
  /** Rayon de la ligne médiane de l'anneau. */
  r: number;
  /** Épaisseur du trait qui révèle l'anneau.
   *
   *  **Volontairement plus large que l'anneau** (13,09 à 14,01 selon l'angle).
   *  Des deux erreurs possibles, une seule se voit : un masque trop étroit rogne
   *  l'anneau sur toute sa longueur, un masque trop large ne découvre que des
   *  pixels transparents. On choisit donc l'erreur invisible, avec trois dixièmes
   *  de marge de chaque côté. */
  epaisseurMasque: number;
  /** L'image de l'anneau, complète, avec sa matière. */
  image: string;
  /** Le `d` du tracé réel de l'anneau, si l'on récupère un jour le SVG de la
   *  marque. Tant qu'il vaut `null`, `AnneauTrace` révèle l'image à travers un
   *  masque ; dès qu'il est renseigné, elle anime le `stroke-dasharray` du tracé
   *  lui-même et l'image n'est plus chargée. Rien d'autre à changer. */
  trace: string | null;
  /** Épaisseur du tracé réel, en unités du viewBox. Ignorée tant que `trace` est
   *  nul — le masque, lui, a sa propre marge. */
  epaisseurTrace: number;
  /** Le dégradé de la marque. Il n'est utilisé qu'en mode tracé : en mode image,
   *  la couleur vient des pixels du logo, ce qui est mieux. */
  degrade: { offset: string; couleur: string }[];
}

export const ANNEAU: GeometrieAnneau = {
  cx: 48.63,
  cy: 54.69,
  r: 25.78,
  epaisseurMasque: 15.4,
  image: '/logo-anneau-complet.png',
  trace: null,
  epaisseurTrace: 13.6,
  degrade: [
    { offset: '0%', couleur: '#F0605A' },
    { offset: '55%', couleur: '#E2342A' },
    { offset: '100%', couleur: '#8E1A18' },
  ],
};

/** De combien le masque **dépasse** son point de départ, en degrés.
 *
 *  Un cercle exact laisse ses deux bouts se toucher à midi sans se recouvrir.
 *  Chacun y est anticrénelé à mi-opacité, et deux moitiés ne font pas un tout
 *  dans un masque de luminance : il restait une couture sombre en travers de
 *  l'anneau, une fois le tour bouclé.
 *
 *  Six degrés suffisent à ce que le trait repasse sur son propre départ. Le bord
 *  d'attaque les parcourt lui aussi — et c'est heureux : une plume qui referme
 *  une boucle mord toujours un peu sur son commencement. */
export const DEPASSEMENT = 6;

/** Le chemin du masque : un arc qui part de midi, tourne dans le sens des
 *  aiguilles, et dépasse.
 *
 *  Découpé en quarts parce qu'un arc SVG ne sait pas décrire plus d'un demi-tour
 *  d'un seul tenant, et qu'au-delà de 180° il faudrait manier `large-arc-flag`
 *  pour rien. */
export function cheminAnneau({ cx, cy, r }: Pick<GeometrieAnneau, 'cx' | 'cy' | 'r'>): string {
  const total = 360 + DEPASSEMENT;
  const pas = 90;
  const point = (deg: number) => {
    const t = ((deg - 90) * Math.PI) / 180;
    return `${(cx + Math.cos(t) * r).toFixed(3)} ${(cy + Math.sin(t) * r).toFixed(3)}`;
  };

  let d = `M ${point(0)}`;
  for (let a = pas; a <= total; a += pas) d += ` A ${r} ${r} 0 0 1 ${point(a)}`;
  const reste = total % pas;
  if (reste) d += ` A ${r} ${r} 0 0 1 ${point(total)}`;
  return d;
}
