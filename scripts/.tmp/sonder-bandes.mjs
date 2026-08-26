/** Ou commence et ou finit chaque bande, dans chaque moitie ? */
import sharp from 'sharp';

for (const f of ['planche-9', 'planche-10', 'planche-11', 'planche-12']) {
  const { data, info } = await sharp(`assets/planches/${f}.png`)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;

  const couverture = [];
  for (let y = 0; y < h; y += 1) {
    let n = 0;
    for (let x = 0; x < w; x += 1) if (data[(y * w + x) * c + 3] > 24) n += 1;
    couverture.push(n / w);
  }

  // Les plages continues ou plus de deux pour cent de la ligne est visible.
  const plages = [];
  let debut = -1;
  couverture.forEach((v, y) => {
    if (v > 0.02 && debut < 0) debut = y;
    if (v <= 0.02 && debut >= 0) {
      if (y - debut > 12) plages.push([debut, y - 1]);
      debut = -1;
    }
  });
  if (debut >= 0) plages.push([debut, h - 1]);

  console.log(
    `${f}  ${w}x${h}  milieu=${Math.round(h / 2)}\n   plages : ` +
      plages.map(([a, b]) => `${a}-${b} (${b - a + 1}px)`).join('   '),
  );
}
