/** Chronomètre le démarrage des émulateurs, comme le fait le .bat. */
import { spawn } from 'node:child_process';

const t0 = Date.now();
const enfant = spawn('npm.cmd', ['run', 'emu'], { cwd: process.cwd(), stdio: ['ignore', 'pipe', 'pipe'], shell: true });
const noter = (quoi) => console.log(`  ${String(Date.now() - t0).padStart(6)} ms · ${quoi}`);

enfant.stdout.on('data', (b) => {
  for (const l of b.toString().split('\n')) {
    const t = l.trim();
    if (!t) continue;
    if (/JDK|Starting emulators|firestore|auth|All emulators ready|It is now safe/i.test(t)) {
      noter(t.replace(/\s+/g, ' ').replace(/\u001b\[[0-9;]*m/g, '').slice(0, 90));
    }
  }
});

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
async function repond(url) {
  try { const c = new AbortController(); const id = setTimeout(() => c.abort(), 2000); await fetch(url, { signal: c.signal }); clearTimeout(id); return true; } catch { return false; }
}

while (Date.now() - t0 < 240000) {
  if (await repond('http://127.0.0.1:8080')) { noter('Firestore répond — le .bat passe à la suite'); break; }
  await attendre(500);
}
console.log('\n  Les émulateurs restent en marche.');
enfant.unref();
process.exit(0);
