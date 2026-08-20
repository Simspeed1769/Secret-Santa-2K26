/**
 * Génère les icônes PWA à partir de l'anneau Forsides — sans dépendance externe :
 * on rastérise l'anneau à la main et on encode le PNG nous-mêmes.
 *
 *   node scripts/icons.mjs
 *
 * Le logo lui-même n'est pas réutilisé ici : sur une tuile d'accueil, seule la forme
 * de l'anneau est lisible. L'anneau reste dans les 80 % centraux pour survivre au
 * masquage circulaire d'Android.
 */

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const NUIT = [0x0b, 0x12, 0x20];
const HAUT = [0xf0, 0x5a, 0x50]; // rouge clair, en haut du dégradé
const BAS = [0x5c, 0x1a, 0x1b]; // bordeaux, en bas

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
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

function encodePng(width, height, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // profondeur
  ihdr[9] = 2; // type couleur : RVB
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (1 + width * 3);
    raw[rowStart] = 0; // filtre « none »
    rgb.copy(raw, rowStart + 1, y * width * 3, (y + 1) * width * 3);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Couverture de l'anneau au point (x, y), échantillonnée 3×3 pour l'anticrénelage. */
function coverage(x, y, cx, cy, rOut, rIn) {
  let hits = 0;
  for (let sy = 0; sy < 3; sy += 1) {
    for (let sx = 0; sx < 3; sx += 1) {
      const px = x + (sx + 0.5) / 3;
      const py = y + (sy + 0.5) / 3;
      const dx = px - cx;
      const dy = py - cy;
      const d = Math.hypot(dx, dy);
      if (d < rIn || d > rOut) continue;

      // La brèche du logo : un secteur ouvert entre 310° et 340°.
      let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (angle < 0) angle += 360;
      if (angle > 308 && angle < 342) continue;

      hits += 1;
    }
  }
  return hits / 9;
}

function render(size) {
  const rgb = Buffer.alloc(size * size * 3);
  const cx = size / 2;
  const cy = size / 2;
  const rOut = size * 0.33;
  const rIn = size * 0.215;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const a = coverage(x, y, cx, cy, rOut, rIn);
      const t = y / size; // dégradé vertical, comme sur le logo
      const i = (y * size + x) * 3;
      for (let c = 0; c < 3; c += 1) {
        const anneau = HAUT[c] + (BAS[c] - HAUT[c]) * t;
        rgb[i + c] = Math.round(NUIT[c] * (1 - a) + anneau * a);
      }
    }
  }
  return encodePng(size, size, rgb);
}

mkdirSync('public/icons', { recursive: true });
for (const size of [192, 512]) {
  writeFileSync(`public/icons/icon-${size}.png`, render(size));
  console.log(`public/icons/icon-${size}.png`);
}
