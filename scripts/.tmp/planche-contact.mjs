/** Planche de contact : tous les objets découpés, sur fond nuit, pour les regarder. */
import sharp from 'sharp';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const dossiers = process.argv.slice(2, -1);
const sortie = process.argv[process.argv.length - 1];
const CASE = 190, COLS = 6;

const fichiers = [];
for (const d of dossiers) {
  for (const f of readdirSync(d).filter((f) => f.endsWith('.webp'))) fichiers.push(join(d, f));
}
const lignes = Math.ceil(fichiers.length / COLS);
const W = COLS * CASE, H = lignes * CASE;

const calques = [];
for (let i = 0; i < fichiers.length; i += 1) {
  const buf = await sharp(fichiers[i])
    .resize(CASE - 16, CASE - 16, { fit: 'inside', withoutEnlargement: false })
    .toBuffer();
  const meta = await sharp(buf).metadata();
  calques.push({
    input: buf,
    left: (i % COLS) * CASE + Math.round((CASE - meta.width) / 2),
    top: Math.floor(i / COLS) * CASE + Math.round((CASE - meta.height) / 2),
  });
}

await sharp({ create: { width: W, height: H, channels: 4, background: { r: 11, g: 18, b: 32, alpha: 1 } } })
  .composite(calques)
  .png()
  .toFile(sortie);
console.log(`  ${sortie} — ${fichiers.length} objets`);
fichiers.forEach((f, i) => console.log(`   ${i + 1}. ${f.split(/[\/]/).pop()}`));
