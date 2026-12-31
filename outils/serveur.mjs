// Serveur de parties à plusieurs, pour jouer chez soi : node outils/lancer.cjs serveur
// Il sert le jeu et tient les salons. Chaque salon est un fichier dans salons/, réécrit après chaque action.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Salon, nouveauSalon } from '../src/serveur/salon.js';
import { accepter } from '../src/serveur/prises.js';
import { aleaCrypto } from '../src/moteur/alea.js';

const projet = process.env.ESTRAN_SORTIE || process.cwd();
const PORT = Number(process.env.PORT) || 8787;
const site = path.join(projet, 'docs');
const dossier = process.env.ESTRAN_SALONS || path.join(projet, 'salons');
const reglages = { alea: aleaCrypto(), rythme: Number(process.env.RYTHME ?? 1), delaiReleve: Number(process.env.RELEVE ?? 60000) };
if (process.env.TEMPS) reglages.temps = JSON.parse(process.env.TEMPS); // pour les essais
const SILENCE = 20000; // sans nouvelles d'un écran depuis ce temps, on le considère parti
const MAX_SALONS = 200;
fs.mkdirSync(dossier, { recursive: true });

// Adresse du réseau local : c'est elle qu'il faut donner aux autres appareils, pas « localhost ».
const ip = Object.values(os.networkInterfaces()).flat().find((i) => i.family === 'IPv4' && !i.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(i.address))?.address;
const adresse = `http://${ip ?? 'localhost'}:${PORT}/`;

// ---------------------------------------------------------------- salons

const salons = new Map();
const fichier = (code) => path.join(dossier, `${code}.json`);
function sauver(d) { // écrit à côté puis remplace : une coupure ne laisse jamais un fichier à moitié écrit
  fs.writeFileSync(`${fichier(d.code)}.tmp`, JSON.stringify(d));
  fs.renameSync(`${fichier(d.code)}.tmp`, fichier(d.code));
}
function trouver(code) {
  if (typeof code !== 'string' || !/^[A-Z]{4}$/.test(code)) return null;
  if (!salons.has(code) && fs.existsSync(fichier(code))) {
    try { salons.set(code, new Salon(JSON.parse(fs.readFileSync(fichier(code), 'utf8')), { ...reglages, sauver })); } catch (err) { console.error(`Salon ${code} illisible :`, err.message); }
  }
  return salons.get(code) ?? null;
}
function creer() {
  if (salons.size >= MAX_SALONS) return null;
  let code;
  do code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPRSTUVWXYZ'[crypto.randomInt(23)]).join(''); while (trouver(code)); // sans I, O ni Q
  salons.set(code, new Salon(nouveauSalon(code), { ...reglages, sauver }));
  return salons.get(code);
}

// ---------------------------------------------------------------- pages

const TYPES = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.m4a': 'audio/mp4', '.webmanifest': 'application/manifest+json' };
const serveur = http.createServer((req, res) => {
  const nom = decodeURIComponent(new URL(req.url, adresse).pathname).slice(1) || 'index.html';
  // Pas de copie hors connexion ici : on veut toujours la dernière version.
  if (req.method !== 'GET' || !/^[\w-]+\.(html|png|m4a|webmanifest)$/.test(nom) || !fs.existsSync(path.join(site, nom))) { res.writeHead(404).end(); return; }
  const contenu = fs.readFileSync(path.join(site, nom));
  res.writeHead(200, { 'content-type': TYPES[path.extname(nom)], 'cache-control': nom === 'index.html' ? 'no-store' : 'max-age=3600' });
  res.end(nom === 'index.html' ? contenu.toString().replace('<html lang="fr"', '<html lang="fr" data-multi="oui"') : contenu);
});

serveur.on('upgrade', (req, prise, tete) => {
  let salon = null;
  let jeton = null;
  let dernier = Date.now();
  const envoyer = (m) => lien.envoyer(JSON.stringify(m));
  const lien = accepter(req, prise, tete, (texte) => {
    dernier = Date.now();
    let m;
    try { m = JSON.parse(texte); } catch { return; }
    if (m === null || typeof m !== 'object') return;
    if (m.t === 'ping') { envoyer({ t: 'pong' }); return; }
    if (m.t !== 'bonjour') { salon?.recevoir(jeton, m); return; }
    if (salon) return;
    const s = m.creer ? creer() : trouver(m.salon);
    const erreur = s ? s.entrer(m, envoyer, (motif) => lien.fermer(4001, motif)) : m.creer ? 'Trop de salons ouverts.' : 'Aucun salon ne porte ce code.';
    if (erreur) { envoyer({ t: 'erreur', erreur }); lien.fermer(4000, 'refus'); return; }
    salon = s;
    jeton = m.jeton;
    envoyer({ t: 'adresse', adresse });
  }, () => { clearInterval(veille); salon?.sortir(jeton, envoyer); });
  const veille = setInterval(() => { if (Date.now() - dernier > SILENCE) lien?.fermer(4002, 'silence'); }, 5000);
  if (!lien) clearInterval(veille);
});

serveur.on('error', (err) => { console.error(err.code === 'EADDRINUSE' ? `Le port ${PORT} est déjà pris : le serveur tourne sans doute déjà.` : err); process.exit(1); });
serveur.listen(PORT, () => console.log(`Terres d'Estran, à plusieurs. Sur cet ordinateur et sur le même wifi : ${adresse}`));
// Une erreur dans un salon ne doit pas arrêter les autres : leurs parties sont déjà enregistrées.
process.on('uncaughtException', (err) => console.error('Erreur :', err));
