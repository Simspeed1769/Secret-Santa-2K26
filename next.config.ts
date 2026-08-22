import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // La pastille de développement de Next se posait en bas à gauche, par-dessus la
  // scène. Elle n'apparaît jamais en production, mais elle gênait la relecture du
  // décor pendant qu'on le dessine — et c'est justement là qu'on en a besoin.
  devIndicators: false,
  /** Ouvrir le serveur de développement au réseau local.
   *
   *  Next bloque par défaut les requêtes d'origine croisée vers les ressources de
   *  développement — une protection juste, mais qui rend l'application illisible
   *  depuis un téléphone : la page se charge, ses scripts reçoivent des 403, et
   *  l'écran reste vide sans rien expliquer.
   *
   *  Le sujet du projet est le ressenti au pouce. Se contenter de le relire sur
   *  un poste reviendrait à juger un jeu mobile à la souris. On autorise donc les
   *  adresses privées, celles que le routeur distribue chez soi — jamais une
   *  adresse publique, et jamais en production, où cette option n'a pas cours. */
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.16.*.*', '*.local'],
  // Le contenu d'un jour ne doit jamais être mis en cache par un intermédiaire.
  async headers() {
    return [
      {
        source: '/api/:path*',
        headers: [
          { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
      {
        source: '/sw.js',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
    ];
  },
};

export default nextConfig;
