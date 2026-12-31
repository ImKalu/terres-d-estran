// Lance les tests, la simulation, l'assemblage ou le serveur de parties à plusieurs.
// Node refuse les modules situés dans un dossier dont le nom contient « \ » : dans ce cas,
// on travaille dans une copie temporaire, supprimée ensuite. Le résultat revient dans le projet.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const racine = path.resolve(__dirname, '..');
const [tache, ...options] = process.argv.slice(2);
const taches = {
  test: (d) => ['--test', ...fs.readdirSync(path.join(d, 'tests')).filter((f) => f.endsWith('.test.js')).map((f) => path.join('tests', f))],
  simuler: () => ['tests/simulation.mjs', ...options],
  assembler: () => ['outils/assembler.mjs', ...options],
  serveur: () => ['outils/serveur.mjs', ...options],
  malmener: () => ['tests/banc-multi.mjs', ...options],
};
if (!taches[tache]) {
  console.error('Usage : node outils/lancer.cjs test | simuler | assembler | serveur | malmener');
  process.exit(1);
}

let dossier = racine;
const copie = racine.includes('\\') && path.sep === '/';
if (copie) {
  dossier = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'estran-')));
  for (const nom of ['src', 'tests', 'outils', 'package.json']) {
    fs.cpSync(path.join(racine, nom), path.join(dossier, nom), { recursive: true });
  }
}
let code = 1;
try {
  const r = spawnSync(process.execPath, taches[tache](dossier), {
    cwd: dossier, stdio: 'inherit', env: { ...process.env, ESTRAN_SORTIE: racine },
  });
  code = r.status ?? 1;
} finally {
  if (copie) fs.rmSync(dossier, { recursive: true, force: true });
}
process.exit(code);
