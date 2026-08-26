/** Mesure le liseré : part des pixels de bord dont la couleur tire encore vers le
 *  magenta après détourage. */
import sharp from 'sharp';
const fichiers = process.argv.slice(2);
for (const f of fichiers) {
  const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let bord = 0, rose = 0, pireM = -999, opaqueRose = 0;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a === 0) continue;
    const m = Math.min(data[i], data[i + 2]) - data[i + 1];
    if (a < 250) {
      bord += 1;
      if (m > 40) rose += 1;
      if (m > pireM) pireM = m;
    } else if (m > 40) opaqueRose += 1;
  }
  const nom = f.split(/[\/]/).pop();
  console.log(
    `  ${nom.padEnd(24)} bords ${String(bord).padStart(6)} · rosés ${String(rose).padStart(5)}` +
    ` (${((rose / Math.max(bord, 1)) * 100).toFixed(1)} %) · pire m=${pireM} · opaques rosés ${opaqueRose}`,
  );
}
