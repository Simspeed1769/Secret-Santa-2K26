/**
 * Scores de démonstration.
 *
 *   npm run demo
 *
 * Valide des cases pour les cinq comptes seedés, de façon à ce que le classement,
 * les séries et les badges aient de quoi s'afficher. Passe par l'API, donc par les
 * mêmes verrous que de vrais joueurs : rien n'est écrit directement en base.
 *
 * Réservé aux émulateurs.
 */

const BASE = process.env.BASE ?? 'http://localhost:3000';
const AUTH =
  'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key';
const DATE = '2026-12-20';

/** Qui a fait quoi. Les séries sont volontairement contrastées : une longue, une
 *  moyenne, une cassée, pour que l'écran de progression ait quelque chose à raconter. */
const PARCOURS = [
  { email: 'alice@forsides.com', jours: range(1, 14), base: 82 },
  { email: 'bob@forsides.com', jours: range(1, 6), base: 64 },
  { email: 'chloe@forsides.com', jours: range(10, 20), base: 71 },
  { email: 'david@forsides.com', jours: [1, 3, 5, 9, 14], base: 55 },
  { email: 'eve@forsides.com', jours: range(18, 20), base: 90 },
];

function range(a, b) {
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
}

async function jeton(email) {
  const r = await fetch(AUTH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'noel2026', returnSecureToken: true }),
  });
  if (!r.ok) throw new Error(`connexion refusée pour ${email}`);
  return (await r.json()).idToken;
}

async function main() {
  for (const parcours of PARCOURS) {
    const token = await jeton(parcours.email);
    const entetes = {
      Authorization: `Bearer ${token}`,
      Cookie: `dev_date=${DATE}`,
      'Content-Type': 'application/json',
    };

    // On repart d'une progression vierge : le script doit pouvoir se rejouer.
    await fetch(`${BASE}/api/dev`, {
      method: 'POST',
      headers: entetes,
      body: JSON.stringify({ action: 'reset' }),
    });

    let total = 0;
    for (const jour of parcours.jours) {
      // Un peu de dispersion, sinon tout le monde a le même score et le classement
      // ne classe rien.
      const score = Math.max(10, Math.min(100, parcours.base + ((jour * 37) % 25) - 12));
      const r = await fetch(`${BASE}/api/days/${jour}/complete`, {
        method: 'POST',
        headers: entetes,
        body: JSON.stringify({ score }),
      });
      if (r.ok) total += (await r.json()).score;
    }

    console.log(
      `  ${parcours.email.padEnd(22)} ${String(parcours.jours.length).padStart(2)} cases · ${total} points`,
    );
  }
  console.log('\nClassement peuplé.\n');
}

main().catch((e) => {
  console.error(`\n${e.message}`);
  console.error('Les émulateurs et le serveur tournent-ils ?\n');
  process.exit(1);
});
