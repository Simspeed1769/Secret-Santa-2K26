import sharp from 'sharp';
for (const f of ['public/logo-bonnet-chapeau.png', 'public/logo-bonnet-pompon.png', 'public/logo-anneau-complet.png']) {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  let x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    if (data[(y * W + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  const pc = (v, t) => ((v / t) * 100).toFixed(1);
  console.log(`  ${f.padEnd(34)} ${W}x${H} · boîte ${x0},${y0} → ${x1},${y1}  (${pc(x0,W)}% ${pc(y0,H)}% → ${pc(x1,W)}% ${pc(y1,H)}%)`);
}
// Grille sur le chapeau
const src = 'public/logo-bonnet-chapeau.png';
const { width: W, height: H } = await sharp(src).metadata();
const l = [];
for (let p = 0; p <= 100; p += 10) {
  const x = Math.round((p / 100) * W), y = Math.round((p / 100) * H);
  l.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#F0A03C" stroke-width="1" opacity=".6"/>`);
  l.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#8FA8C4" stroke-width="1" opacity=".6"/>`);
  l.push(`<text x="${x + 3}" y="14" fill="#F0A03C" font-size="13">${p}</text>`);
  l.push(`<text x="3" y="${y - 3}" fill="#8FA8C4" font-size="13">${p}</text>`);
}
await sharp({ create: { width: W, height: H, channels: 4, background: { r: 11, g: 18, b: 32, alpha: 1 } } })
  .composite([
    { input: await sharp(src).toBuffer() },
    { input: await sharp('public/logo-bonnet-pompon.png').toBuffer() },
    { input: Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${l.join('')}</svg>`) },
  ])
  .png()
  .toFile('docs/captures/bonnet-reperes.png');
console.log('  docs/captures/bonnet-reperes.png');
