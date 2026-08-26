import sharp from 'sharp';
const parts = ['corps', 'pointe', 'fourrure', 'pompon'];
const W = 512, H = 512, COLS = 4;
const cal = [];
for (let i = 0; i < parts.length; i += 1) {
  cal.push({ input: await sharp(`public/logo-bonnet-${parts[i]}.png`).resize(240, 240).toBuffer(), left: i * 240, top: 0 });
  cal.push({ input: await sharp(`public/logo-bonnet-${parts[i]}.png`).resize(240, 240).toBuffer(), left: 4 * 240, top: 0 });
}
await sharp({ create: { width: 5 * 240, height: 240, channels: 4, background: { r: 11, g: 18, b: 32, alpha: 1 } } })
  .composite(cal).png().toFile('docs/captures/bonnet-calques.png');
console.log('  docs/captures/bonnet-calques.png');
