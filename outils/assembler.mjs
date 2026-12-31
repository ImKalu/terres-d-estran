// Assemble src/ en deux versions : un fichier HTML autonome et un site installable (docs/).
// Chaque module devient une fonction isolée : pas de conflit de noms entre fichiers.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sortie = path.join(process.env.ESTRAN_SORTIE || racine, "Terres d'Estran.html");
const modules = new Map();
const enCours = new Set();

// Retire commentaires, retours à la ligne et retraits ; textes, gabarits et expressions régulières restent intacts.
// Sans danger tant que chaque instruction finit par un point-virgule : sinon, l'analyse à la fin de l'assemblage échoue.
function alleger(js) {
  let res = '';
  let i = 0;
  const prendre = (motif) => { motif.lastIndex = i; const m = motif.exec(js); if (m) { res += m[0]; i = motif.lastIndex; } return m; };
  const gabarit = () => { // ce qui suit un ` ou la fin d'un ${…}
    prendre(/(?:[^`\\$]|\\[^]|\$(?!\{))*(?:`|\$\{)/y);
    if (res.endsWith('${')) { code('}'); gabarit(); }
  };
  function code(fin) {
    for (let niveau = 0; i < js.length;) {
      const espace = /(?:\s|\/\/[^\n]*|\/\*[^]*?\*\/)+/y;
      espace.lastIndex = i;
      if (espace.test(js)) { i = espace.lastIndex; if (!/[\s;{},([]$/.test(res)) res += ' '; continue; }
      const c = js[i];
      if (c === fin && niveau === 0) { res += c; i += 1; return; }
      if (c === '`') { res += c; i += 1; gabarit(); continue; }
      if (prendre(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|[\w$]+/y)) continue;
      if (c === '/' && /(?:[(,=:[!&|?{};+>]|\breturn)\s*$/.test(res) && prendre(/\/(?:[^/\\[\n]|\\.|\[(?:[^\]\\]|\\.)*\])+\/[a-z]*/y)) continue;
      if (c === '{') niveau += 1;
      if (c === '}') niveau -= 1;
      res += c;
      i += 1;
    }
  }
  code();
  new Function(res); // lève une erreur si quelque chose s'est cassé
  return res;
}
const allegerStyle = (css) => css.replace(/\/\*(?!POLICE)[^]*?\*\//g, '').replace(/\s+/g, ' ').replace(/ ?([{};]) ?/g, '$1').trim();

function charger(fichier) {
  const id = path.relative(path.join(racine, 'src'), fichier).split(path.sep).join('/');
  if (modules.has(id)) return id;
  if (enCours.has(id)) throw new Error(`Import circulaire : ${id}`);
  enCours.add(id);
  const exports = [];
  let code = fs.readFileSync(fichier, 'utf8')
    .replace(/^import\s+(?:\*\s+as\s+(\w+)|\{([^}]*)\})\s+from\s+'([^']+)';$/gm, (_, tout, noms, chemin) => {
      const dep = JSON.stringify(charger(path.resolve(path.dirname(fichier), chemin)));
      return tout ? `const ${tout} = __m[${dep}];` : `const {${noms.replace(/(\w+)\s+as\s+(\w+)/g, '$1: $2')}} = __m[${dep}];`;
    })
    .replace(/^export\s+(const|(?:async\s+)?function|class)\s+(\w+)/gm, (_, genre, nom) => { exports.push(nom); return `${genre} ${nom}`; })
    .replace(/^export\s+\{([^}]*)\};$/gm, (_, noms) => { exports.push(...noms.split(',').map((n) => n.trim()).filter(Boolean)); return ''; });
  if (/^(import|export)\s/m.test(code)) throw new Error(`Syntaxe de module non gérée dans ${id}`);
  code = `__m[${JSON.stringify(id)}] = (() => {\n${code}\nreturn { ${exports.join(', ')} };\n})();`;
  enCours.delete(id);
  modules.set(id, code);
  return id;
}

charger(path.join(racine, 'src/ui/app.js'));
const script = `(() => {\n'use strict';\nconst __m = {};\n${[...modules.values()].map(alleger).join('\n')}\n})();`.replace(/<\/script/gi, '<\\/script');
const base = fs.readFileSync(path.join(racine, 'src/ui/page.html'), 'utf8')
  .replace('/*STYLE*/', () => allegerStyle(fs.readFileSync(path.join(racine, 'src/ui/style.css'), 'utf8')))
  .replace('/*POLICE*/', () => fs.readFileSync(path.join(racine, 'src/ui/police/fredoka.woff2')).toString('base64'))
  .replace('/*SCRIPT*/', () => script);
const externes = base.replaceAll('http://www.w3.org/2000/svg', '').match(/https?:\/\/[^\s"')]+/g);
if (externes) throw new Error(`Adresse externe trouvée : ${externes.join(', ')}`);

const projet = process.env.ESTRAN_SORTIE || racine;
const dossierSons = path.join(projet, 'sons', 'jeu');
const base64 = (f) => fs.readFileSync(path.join(dossierSons, f)).toString('base64');
const effets = Object.fromEntries(fs.readdirSync(dossierSons).filter((f) => f.endsWith('.mp3')).sort().map((f) => [f.slice(0, -4), base64(f)]));
const page = (o) => base.replace('/*WEB*/', o.web).replace('<!--ENTETE-->', () => o.entete).replace('/*SONS*/', () => JSON.stringify(effets))
  .replace('/*SOURCE*/', o.source).replace('/*MUSIQUE*/', () => o.musique);

// 1. Fichier unique, à ouvrir d'un double-clic : tout est dedans, musique comprise.
const complet = page({ web: 'non', entete: '', source: '', musique: base64('musique.m4a') });
fs.writeFileSync(sortie, complet);
console.log(`${path.basename(sortie)} : ${modules.size} modules, ${Object.keys(effets).length} sons, ${(complet.length / 1e6).toFixed(1)} Mo`);

// 2. Version en ligne (dossier docs/, servi par GitHub Pages) : installable et jouable hors connexion.
const site = path.join(projet, 'docs');
fs.mkdirSync(site, { recursive: true });
const cleMusique = crypto.createHash('sha256').update(fs.readFileSync(path.join(dossierSons, 'musique-web.m4a'))).digest('hex').slice(0, 8);
const enLigne = page({
  web: 'oui', source: `musique.m4a?v=${cleMusique}`, musique: '',
  entete: `<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icone-180.png">
<meta name="description" content="Jeu de plateau : bâtis ton île ou prends la mer, seul contre deux à cinq bots.">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Estran">`,
});
const web = path.join(racine, 'src', 'web');
for (const f of fs.readdirSync(web).filter((x) => /\.(png|webmanifest)$/.test(x))) fs.copyFileSync(path.join(web, f), path.join(site, f));
fs.copyFileSync(path.join(dossierSons, 'musique-web.m4a'), path.join(site, 'musique.m4a'));
fs.writeFileSync(path.join(site, 'index.html'), enLigne);
fs.writeFileSync(path.join(site, '.nojekyll'), '');
const empreinte = crypto.createHash('sha256').update(enLigne).update(fs.readFileSync(path.join(site, 'musique.m4a'))).digest('hex').slice(0, 12);
fs.writeFileSync(path.join(site, 'sw.js'), fs.readFileSync(path.join(web, 'sw.js'), 'utf8').replace('VERSION_DU_JEU', empreinte));
console.log(`docs/ : page ${(enLigne.length / 1e6).toFixed(2)} Mo, musique ${(fs.statSync(path.join(site, 'musique.m4a')).size / 1e6).toFixed(1)} Mo, version ${empreinte}`);
