/**
 * Lance les émulateurs Firebase avec un JDK repéré automatiquement.
 *
 * Les émulateurs Auth et Firestore tournent sur Java. Plutôt que d'imposer une
 * installation système, ce script cherche un JDK dans cet ordre :
 *   1. $JAVA_HOME
 *   2. ~/.jdk/<n'importe quelle version>  (JDK portable, extrait d'une archive)
 *   3. le `java` déjà présent dans le PATH
 * et n'ajoute le JDK trouvé au PATH que pour la durée de la commande.
 */

import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';

const EXE = process.platform === 'win32' ? '.exe' : '';

function findJavaBin() {
  const home = process.env.JAVA_HOME;
  if (home && existsSync(join(home, 'bin', `java${EXE}`))) return join(home, 'bin');

  const portable = join(homedir(), '.jdk');
  if (existsSync(portable)) {
    for (const entry of readdirSync(portable)) {
      const bin = join(portable, entry, 'bin');
      if (existsSync(join(bin, `java${EXE}`))) return bin;
    }
  }

  return null; // on tentera le PATH tel quel
}

const javaBin = findJavaBin();
if (javaBin) {
  console.log(`JDK : ${javaBin}`);
  process.env.PATH = `${javaBin}${delimiter}${process.env.PATH}`;
  process.env.JAVA_HOME = join(javaBin, '..');
} else {
  console.log('Aucun JDK repéré : on compte sur celui du PATH.');
}

// On appelle l'entrée JS du CLI plutôt que le .cmd : sur Windows, lancer un .cmd
// impose `shell: true`, qui recolle les arguments sans les échapper — et le premier
// chemin contenant une espace fait tout échouer.
const firebase = join(process.cwd(), 'node_modules', 'firebase-tools', 'lib', 'bin', 'firebase.js');

const child = spawn(
  process.execPath,
  [firebase, 'emulators:start', '--project', 'demo-secret-santa'],
  { stdio: 'inherit', env: process.env },
);

child.on('exit', (code) => process.exit(code ?? 0));
