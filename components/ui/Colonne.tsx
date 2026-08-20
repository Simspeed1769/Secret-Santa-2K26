/** La colonne unique.
 *
 *  Toute l'interface est dessinée et validée à 390 × 844. Sur desktop, on ne change
 *  pas de mise en page : on centre exactement la même colonne sur le fond animé
 *  plein écran. Une seule maquette à tenir, un seul rendu à juger. */

export default function Colonne({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`mx-auto w-full max-w-[var(--largeur-colonne)] px-5 ${className}`}>
      {children}
    </div>
  );
}
