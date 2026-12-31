// Liaison avec le serveur d'une partie à plusieurs. Elle se rétablit toute seule, aussi longtemps qu'il le faut.
// Une action garde le même numéro jusqu'à ce que le serveur l'ait reçue : coupée en route, elle repart ; déjà
// jouée, elle est reconnue. L'identité de cet appareil est un jeton secret, tiré une fois pour toutes.
const CLE_JETON = 'terres-estran:jeton';
const BATTEMENT = 4000;
const SILENCE = 10000;

export const possible = document.documentElement.dataset.multi === 'oui';

const hasard = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (x) => x.toString(16).padStart(2, '0')).join('');
let memoire = null;
function jeton() {
  try { memoire = localStorage.getItem(CLE_JETON) || memoire; } catch { /* stockage refusé */ }
  if (!memoire) { memoire = hasard(); try { localStorage.setItem(CLE_JETON, memoire); } catch { /* il ne vivra que le temps de la page */ } }
  return memoire;
}

let session = null; // { bonjour, surMessage, surLien }
let prise = null;
let pret = false;
let essais = 0;
let retour = null;
let dernier = 0;
let enAttente = []; // actions pas encore confirmées
let journal = [];

function ouvrirPrise() {
  clearTimeout(retour);
  if (!session) return;
  prise?.close();
  const p = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/jeu`);
  prise = p;
  pret = false;
  dernier = Date.now();
  p.onopen = () => p.send(JSON.stringify({ t: 'bonjour', jeton: jeton(), ...session.bonjour }));
  p.onmessage = ({ data }) => {
    if (p !== prise || !session) return;
    dernier = Date.now();
    const m = JSON.parse(data);
    if (m.t === 'pong') return;
    if (m.t === 'adresse') { // le serveur nous a acceptés
      pret = true;
      essais = 0;
      for (const a of enAttente) p.send(JSON.stringify(a));
      session.surLien(true);
    }
    if (m.t === 'recu' || m.t === 'refus') enAttente = enAttente.filter((a) => a.id !== m.id);
    if (m.t === 'salon') session.bonjour = { ...session.bonjour, creer: false, salon: m.code };
    if (m.t === 'etat') {
      journal = journal.slice(0, m.depuis).concat(m.journal); // seules les nouvelles lignes voyagent
      m.etat.journal = journal;
    }
    if (m.t === 'erreur') { const { surMessage } = session; fermer(); surMessage(m); return; }
    session.surMessage(m);
  };
  p.onclose = ({ code }) => {
    if (p !== prise || !session) return;
    if (code === 4001) { const { surMessage } = session; fermer(); surMessage({ t: 'erreur', erreur: 'Partie ouverte dans une autre fenêtre.' }); return; }
    if (pret || essais === 0) session.surLien(false);
    pret = false;
    essais += 1;
    retour = setTimeout(ouvrirPrise, Math.min(4000, 300 * 1.7 ** (essais - 1)));
  };
}

// bonjour : { nom, couleur, salon } pour rejoindre, { nom, couleur, creer: true } pour ouvrir un salon.
export function connecter(bonjour, surMessage, surLien) {
  fermer();
  session = { bonjour, surMessage, surLien };
  essais = 0;
  ouvrirPrise();
}
export function fermer() {
  session = null;
  clearTimeout(retour);
  prise?.close();
  prise = null;
  pret = false;
  enAttente = [];
  journal = [];
}
export function envoyer(m) { if (pret && prise.readyState === 1) prise.send(JSON.stringify(m)); }
export function agir(action) {
  const a = { t: 'action', id: hasard(), action };
  enAttente.push(a);
  envoyer(a);
}
export const enSuspens = () => enAttente.length > 0;

// Un réseau mobile peut mourir sans prévenir : sans réponse du serveur, on n'attend pas, on se reconnecte.
setInterval(() => {
  if (!session || !prise) return;
  if (Date.now() - dernier > SILENCE) { const p = prise; p.onclose({ code: 0 }); p.close(); prise = null; return; }
  if (pret) envoyer({ t: 'ping' });
}, BATTEMENT);
const reveil = () => { if (session && !document.hidden && (!pret || Date.now() - dernier > BATTEMENT * 1.5)) { essais = Math.max(1, essais); ouvrirPrise(); } };
document.addEventListener('visibilitychange', reveil);
window.addEventListener('pageshow', reveil);
window.addEventListener('online', reveil);

// Pour les vérifications automatiques : couper comme le ferait un tunnel.
export const couper = () => prise?.close();
