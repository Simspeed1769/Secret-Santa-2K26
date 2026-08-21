import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // La pastille de développement de Next se posait en bas à gauche, par-dessus la
  // scène. Elle n'apparaît jamais en production, mais elle gênait la relecture du
  // décor pendant qu'on le dessine — et c'est justement là qu'on en a besoin.
  devIndicators: false,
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
