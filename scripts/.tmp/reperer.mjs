/** Repère des zones de couleur dans un motif, en pourcentage de sa boîte opaque.
 *  node scripts/.tmp/reperer.mjs <fichier> <rouge|sombre|clair> */
import sharp from 'sharp';

const [fichier, quoi = 'rouge'] = process.argv.slice(2);
const { data, info } = await sharp(fichier).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;

const test = {
  rouge: (r, g, b) => r > 110 && r - g > 55 && r - b > 40,
  sombre: (r, g, b) => Math.max(r, g, b) < 90,
  clair: (r, g, b) => Math.min(r, g, b) > 190,
}[quoi];

// Boîte opaque de l'objet : c'est le repère, pas l'image entière.
let ox0 = W, oy0 = H, ox1 = -1, oy1 = -1;
for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
  if (data[(y * W + x) * 4 + 3] > 30) { if (x < ox0) ox0 = x; if (x > ox1) ox1 = x; if (y < oy0) oy0 = y; if (y > oy1) oy1 = y; }
}
const OW = ox1 - ox0 + 1, OH = oy1 - oy0 + 1;

// Étiquetage des amas par balayage simple (union-find allégé : file d'attente).
const vu = new Uint8Array(W * H);
const amas = [];
const pile = [];
for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
  const p = y * W + x, i = p * 4;
  if (vu[p] || data[i + 3] < 60 || !test(data[i], data[i + 1], data[i + 2])) continue;
  let n = 0, x0 = x, x1 = x, y0 = y, y1 = y;
  pile.push(p); vu[p] = 1;
  while (pile.length) {
    const q = pile.pop();
    const qx = q % W, qy = (q / W) | 0;
    n += 1;
    if (qx < x0) x0 = qx; if (qx > x1) x1 = qx;
    if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
    for (const v of [q - 1, q + 1, q - W, q + W]) {
      if (v < 0 || v >= W * H || vu[v]) continue;
      const j = v * 4;
      if (data[j + 3] < 60 || !test(data[j], data[j + 1], data[j + 2])) continue;
      vu[v] = 1; pile.push(v);
    }
  }
  if (n > 12) amas.push({ n, x0, x1, y0, y1 });
}
amas.sort((a, b) => b.n - a.n);
const pc = (v, o, t) => (((v - o) / t) * 100).toFixed(1);
console.log(`\n  ${fichier} — ${W}x${H}, boîte opaque ${OW}x${OH} en (${ox0},${oy0})`);
for (const a of amas.slice(0, 8)) {
  console.log(
    `   ${String(a.n).padStart(6)} px · x ${pc(a.x0, ox0, OW)}→${pc(a.x1, ox0, OW)} % · y ${pc(a.y0, oy0, OH)}→${pc(a.y1, oy0, OH)} %`,
  );
}
