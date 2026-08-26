/** Du lancement du serveur à la page utilisable — ce que voit l'utilisateur. */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const t0 = Date.now();
const noter = (quoi) => console.log(`  ${String(Date.now() - t0).padStart(6)} ms · ${quoi}`);

const enfant = spawn('npm.cmd', ['run', 'dev'], { cwd: process.cwd(), stdio: ['ignore', 'pipe', 'pipe'], shell: true });
enfant.stdout.on('data', (b) => {
  for (const l of b.toString().split('\n')) {
    const t = l.trim().replace(/\u001b\[[0-9;]*m/g, '');
    if (/Ready in/i.test(t)) noter('serveur prêt : ' + t.slice(0, 40));
  }
});

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
async function repond(url) {
  try { const c = new AbortController(); const id = setTimeout(() => c.abort(), 2500); const r = await fetch(url, { signal: c.signal }); clearTimeout(id); return r.status; } catch { return 0; }
}
while (Date.now() - t0 < 300000) {
  if (await repond('http://localhost:3000')) { noter('« / » répond — le .bat ouvre le navigateur ICI'); break; }
  await attendre(400);
}

const nav = await chromium.launch();
const page = await nav.newPage({ viewport: { width: 390, height: 844 } });
noter('navigateur lancé');
await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
noter('HTML reçu');
await page.waitForSelector('input[type="password"]', { timeout: 180000 });
noter('formulaire de connexion utilisable');
await page.getByLabel('Adresse e-mail').fill('chloe@forsides.com');
await page.getByLabel('Mot de passe', { exact: true }).fill('noel2026');
await page.getByRole('button', { name: 'Ouvrir le calendrier' }).click();
await page.waitForSelector('[aria-label^="Jour 1"]', { timeout: 180000 });
noter('CALENDRIER À L\'ÉCRAN');
await nav.close();
enfant.unref();
process.exit(0);
