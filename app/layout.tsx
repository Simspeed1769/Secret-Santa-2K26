import type { Metadata, Viewport } from 'next';
import { Fraunces, Manrope } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { AudioProvider } from '@/lib/audio/AudioProvider';
import Scene from '@/components/fx/Scene';
import GoldBurst from '@/components/fx/GoldBurst';
import MuteButton from '@/components/ui/MuteButton';
import ServiceWorker from '@/components/ui/ServiceWorker';

/** Fraunces est une variable : on demande explicitement son axe optique.
 *
 *  Sans `axes: ['opsz']`, next/font ne sert que l'instance par défaut et
 *  `font-variation-settings: 'opsz' …` reste sans effet — la police n'a
 *  simplement pas l'axe à faire varier. C'est le genre de réglage qu'on croit
 *  avoir fait parce que le CSS est écrit. */
const display = Fraunces({
  subsets: ['latin'],
  variable: '--police-display',
  display: 'swap',
  axes: ['opsz'],
});

const ui = Manrope({
  subsets: ['latin'],
  variable: '--police-ui',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Secret Santa · Forsides',
  description: "Le calendrier de l'Avent Forsides — 24 portes, 24 surprises.",
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Secret Santa',
  },
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/icon-192.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#0B1220',
  width: 'device-width',
  initialScale: 1,
  // Le calendrier est une surface de jeu : le zoom pincé n'y a pas de sens et
  // provoque surtout des ouvertures accidentelles.
  maximumScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${display.variable} ${ui.variable}`}>
      <body className="min-h-dvh font-sans antialiased">
        <AudioProvider>
          <AuthProvider>
            <Scene />
            {children}
            <MuteButton />
            <GoldBurst />
            <ServiceWorker />
          </AuthProvider>
        </AudioProvider>
      </body>
    </html>
  );
}
