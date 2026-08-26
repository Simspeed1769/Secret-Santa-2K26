/** Pose une grille de pourcentages sur le chalet, pour relever les ouvertures. */
import sharp from 'sharp';
const src = 'public/chalet-eteint.webp';
const { width: W, height: H } = await sharp(src).metadata();
const lignes = [];
for (let p = 0; p <= 100; p += 10) {
  const x = Math.round((p / 100) * W);
  const y = Math.round((p / 100) * H);
  lignes.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#F0A03C" stroke-width="1" opacity="0.55"/>`);
  lignes.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#8FA8C4" stroke-width="1" opacity="0.55"/>`);
  lignes.push(`<text x="${x + 3}" y="14" fill="#F0A03C" font-size="13">${p}</text>`);
  lignes.push(`<text x="3" y="${y - 3}" fill="#8FA8C4" font-size="13">${p}</text>`);
}
const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${lignes.join('')}</svg>`;
await sharp({ create: { width: W, height: H, channels: 4, background: { r: 11, g: 18, b: 32, alpha: 1 } } })
  .composite([{ input: await sharp(src).toBuffer() }, { input: Buffer.from(svg) }])
  .png()
  .toFile('docs/captures/chalet-reperes.png');
console.log(`  docs/captures/chalet-reperes.png — ${W} × ${H}`);
