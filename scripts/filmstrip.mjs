/**
 * Film-strip d'un passage de traîneau.
 *
 *   npm run filmstrip
 *
 * Une image fixe ne dit rien d'un mouvement. On déclenche un passage, on capture
 * six vignettes réparties sur la traversée, et on les assemble en une planche —
 * de quoi juger la trajectoire, la silhouette et la traînée sans être devant l'écran.
 */

import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const BASE = 'http://localhost:3000';
const COMPTE = { email: 'alice@forsides.com', motDePasse: 'noel2026' };
const VIGNETTES = 6;
const LARGEUR = 390;
const HAUTEUR = 300; // on ne garde que la bande de ciel où le traîneau passe

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

/* --------------------------------- assemblage PNG, sans dépendance image --- */

const CRC = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i += 1) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encoderPng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6; // RVB + alpha
  const stride = width * 4;
  const raw = Buffer.alloc(height * (1 + stride));
  for (let y = 0; y < height; y += 1) {
    raw[y * (1 + stride)] = 0;
    rgba.copy(raw, y * (1 + stride) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

async function main() {
  mkdirSync('docs/captures', { recursive: true });

  const navigateur = await chromium.launch();
  const contexte = await navigateur.newContext({
    viewport: { width: LARGEUR, height: 844 },
    deviceScaleFactor: 2,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
  });
  await contexte.addInitScript(() => {
    try {
      sessionStorage.setItem('forsides.intro.vue', '1');
    } catch {}
  });
  await contexte.addCookies([{ name: 'dev_date', value: '2026-12-05', url: BASE }]);

  const page = await contexte.newPage();
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Adresse e-mail').fill(COMPTE.email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(COMPTE.motDePasse);
  await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
  await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 30000 });
  await attendre(2500);

  // On déclenche un passage par le panneau de dev, et on filme.
  // Clic programmatique : en développement, l'overlay Next.js intercepte les clics réels.
  await page.evaluate(() => {
    const bouton = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'dev');
    bouton?.click();
  });
  await attendre(500);
  await page.evaluate(() => {
    const bouton = [...document.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Faire passer le traîneau'),
    );
    bouton?.click();
  });

  const vignettes = [];
  for (let i = 0; i < VIGNETTES; i += 1) {
    await attendre(i === 0 ? 900 : 1250);
    vignettes.push(
      await page.screenshot({ clip: { x: 0, y: 0, width: LARGEUR, height: HAUTEUR } }),
    );
  }

  // Assemblage vertical : on relit les PNG via le navigateur, plus simple que
  // de décoder soi-même six images compressées.
  const planche = await page.evaluate(async (images) => {
    const canvas = document.createElement('canvas');
    const l = 390;
    const h = 300;
    canvas.width = l * 2;
    canvas.height = h * 2 * images.length;
    const ctx = canvas.getContext('2d');
    for (let i = 0; i < images.length; i += 1) {
      const bitmap = await createImageBitmap(
        new Blob([new Uint8Array(images[i])], { type: 'image/png' }),
      );
      ctx.drawImage(bitmap, 0, i * h * 2);
      ctx.fillStyle = 'rgba(247,244,239,0.10)';
      ctx.fillRect(0, i * h * 2, canvas.width, 2);
    }
    const donnees = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return { largeur: canvas.width, hauteur: canvas.height, octets: Array.from(donnees.data) };
  }, vignettes.map((v) => Array.from(v)));

  const fichier = join('docs', 'captures', 'traineau-filmstrip.png');
  writeFileSync(fichier, encoderPng(planche.largeur, planche.hauteur, Buffer.from(planche.octets)));
  console.log(`${fichier} — ${VIGNETTES} vignettes`);

  await navigateur.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
