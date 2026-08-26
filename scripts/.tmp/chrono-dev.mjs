/** Chronomètre le démarrage du serveur de développement, comme le fait le .bat :
 *  du lancement jusqu'à ce que « / » réponde vraiment. */
import { spawn } from 'node:child_process';

const t0 = Date.now();
const enfant = spawn('npm.cmd', ['run', 'dev'], { cwd: process.cwd(), stdio: ['ignore', 'pipe', 'pipe'], shell: true });

let portOuvert = 0;
const jalons = [];
const noter = (quoi) => { const t = Date.now() - t0; jalons.push([quoi, t]); console.log(`  ${String(t).padStart(6)} ms · ${quoi}`); };

enfant.stdout.on('data', (b) => {
  const s = b.toString();
  for (const ligne of s.split('\n')) {
    const l = ligne.trim();
    if (!l) continue;
    if (/Ready in|ready in/i.test(l)) noter('next se dit prêt : ' + l.replace(/\s+/g, ' ').slice(0, 60));
    else if (/Compiled|compiled/i.test(l)) noter('compilation : ' + l.replace(/\s+/g, ' ').slice(0, 70));
    else if (/Local:/i.test(l)) noter('port ouvert');
  }
});
enfant.stderr.on('data', () => {});

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
async function repond(url) {
  try { const c = new AbortController(); const id = setTimeout(() => c.abort(), 2500); const r = await fetch(url, { signal: c.signal }); clearTimeout(id); return r.status; }
  catch { return 0; }
}

// Le .bat interroge « / » toutes les 2 s.
while (Date.now() - t0 < 300000) {
  const code = await repond('http://localhost:3000');
  if (code) { noter(`« / » répond (HTTP ${code}) — c'est l'instant où le .bat ouvre le navigateur`); break; }
  await attendre(500);
}

console.log('\n  Le serveur reste en marche.');
enfant.unref();
process.exit(0);
