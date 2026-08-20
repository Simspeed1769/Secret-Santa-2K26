/** Parallaxe au gyroscope — mobile uniquement.
 *
 *  L'inclinaison du téléphone décale les plans de la scène, chacun à une amplitude
 *  différente. L'effet doit se sentir sans se voir : amplitude faible, lissage fort,
 *  jamais de secousse. Un décalage brusque donne le mal de mer, pas de la profondeur.
 *
 *  iOS exige `DeviceOrientationEvent.requestPermission()` **sur un geste utilisateur**.
 *  On la demande donc au premier appui sur une porte, jamais au chargement : une
 *  boîte de dialogue avant même d'avoir vu l'application est le meilleur moyen de
 *  se faire refuser.
 *
 *  Refus, indisponibilité, mouvement réduit : dégradation silencieuse. Aucun message,
 *  aucune icône, rien à expliquer. */

/** Décalage lissé, dans [-1, 1]. Lu à chaque frame par les couches de décor. */
export const inclinaison = { x: 0, y: 0 };

let cible = { x: 0, y: 0 };
let branche = false;
let demandeFaite = false;
let actif = false;

/** Amplitude maximale d'inclinaison prise en compte, en degrés. Au-delà, on plafonne :
 *  personne ne joue avec son téléphone à 45°, et laisser filer produirait des sauts. */
const PLAGE = 22;

function surOrientation(e: DeviceOrientationEvent): void {
  // gamma : rotation gauche-droite. beta : avant-arrière, recalée sur une tenue
  // naturelle du téléphone, autour de 45°.
  const gamma = e.gamma ?? 0;
  const beta = (e.beta ?? 45) - 45;
  cible.x = Math.max(-1, Math.min(1, gamma / PLAGE));
  cible.y = Math.max(-1, Math.min(1, beta / PLAGE));
}

function brancher(): void {
  if (branche) return;
  branche = true;
  actif = true;
  window.addEventListener('deviceorientation', surOrientation, { passive: true });
}

export function inclinaisonActive(): boolean {
  return actif;
}

/** Appelée depuis un geste utilisateur — l'appui sur une porte. Idempotente. */
export function demanderInclinaison(reduit: boolean): void {
  if (demandeFaite || reduit) return;
  demandeFaite = true;

  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return;

  // Sans écran tactile, l'inclinaison n'a pas de sens : un ordinateur portable
  // possède parfois un accéléromètre, et le décor se mettrait à dériver tout seul.
  if (!('ontouchstart' in window) && navigator.maxTouchPoints === 0) return;

  const Ctor = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  };

  if (typeof Ctor.requestPermission === 'function') {
    Ctor.requestPermission()
      .then((reponse) => {
        if (reponse === 'granted') brancher();
      })
      .catch(() => {
        /* refus ou contexte non sécurisé : on n'en parle pas */
      });
    return;
  }

  brancher();
}

/** Lissage, appelé une fois par frame depuis la boucle partagée.
 *  Le coefficient est bas exprès : c'est lui qui transforme une secousse en dérive. */
export function lisserInclinaison(): void {
  if (!actif) return;
  inclinaison.x += (cible.x - inclinaison.x) * 0.045;
  inclinaison.y += (cible.y - inclinaison.y) * 0.045;
}

export function couperInclinaison(): void {
  if (!branche) return;
  window.removeEventListener('deviceorientation', surOrientation);
  branche = false;
  actif = false;
  inclinaison.x = 0;
  inclinaison.y = 0;
  cible = { x: 0, y: 0 };
}
