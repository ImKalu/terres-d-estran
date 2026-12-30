// Effets sonores et musique. Un navigateur n'autorise le son qu'après un premier geste du joueur.
// Tout passe par le mélangeur audio du navigateur : sur iPhone, c'est le seul moyen de régler
// le volume d'une musique et de faire des fondus.
const VOLUME_MUSIQUE = 0.34;
const CLE_POSITION = 'terres-estran:musique';

let reglages = { musique: true, effets: true };
let contexte = null;
let sortieEffets = null;
let sortieMusique = null;
const tampons = {};
const derniers = {};
let musique = null; // élément <audio>, prêt dès que le fichier est chargé
let branchee = false;
let arret = null;
let retenue = false; // pendant l'intro, la musique se tait pour laisser entendre la mer
let decodes = null; // promesse : tous les effets sont prêts
const volumeMusique = () => (retenue ? 0 : VOLUME_MUSIQUE);

const octets = (b64) => {
  const s = atob(b64);
  const t = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) t[i] = s.charCodeAt(i);
  return t;
};

function fondu(cible, ms) {
  clearTimeout(arret);
  const g = sortieMusique.gain;
  const t = contexte.currentTime;
  g.cancelScheduledValues(t);
  g.setValueAtTime(g.value, t);
  g.linearRampToValueAtTime(cible, t + ms / 1000);
  if (cible === 0 && !reglages.musique) arret = setTimeout(() => musique.pause(), ms + 60);
}

// Fichier unique : la musique est dans la page, décodée par morceaux pour ne pas figer l'écran.
// Version en ligne : elle est dans un fichier à part, gardé ensuite pour jouer hors connexion.
async function chargerMusique() {
  const source = document.getElementById('musique');
  if (!source) return null;
  if (source.dataset.src) {
    const adresse = source.dataset.src;
    const r = await fetch(adresse);
    if (!r.ok) return null;
    const fichier = new Blob([await r.arrayBuffer()], { type: 'audio/mp4' });
    garderMusique(adresse, fichier);
    return fichier;
  }
  const texte = source.textContent.trim();
  source.remove();
  if (!texte) return null;
  const morceaux = [];
  for (let i = 0; i < texte.length; i += 1 << 20) {
    morceaux.push(octets(texte.slice(i, i + (1 << 20))));
    await new Promise((r) => { setTimeout(r); });
  }
  return new Blob(morceaux, { type: 'audio/mp4' });
}

// Rangée à part, sous une clé liée au fichier : une mise à jour du jeu ne la fait pas retélécharger.
async function garderMusique(adresse, fichier) {
  try {
    const nom = `musique-${adresse.split('v=')[1]}`;
    const caisse = await caches.open(nom);
    if (!(await caisse.match(adresse))) await caisse.put(adresse, new Response(fichier, { headers: { 'content-type': 'audio/mp4' } }));
    for (const n of await caches.keys()) if (n.startsWith('musique-') && n !== nom) await caches.delete(n);
  } catch { /* stockage plein ou refusé : la musique restera en ligne seulement */ }
}

let chargement = null;
function preparerMusique() {
  chargement ??= chargerMusique().then((fichier) => {
    if (!fichier) return;
    const lecteur = new Audio(URL.createObjectURL(fichier));
    lecteur.addEventListener('loadedmetadata', () => {
      let position = 0;
      try { position = Number(localStorage.getItem(CLE_POSITION)) || 0; } catch { /* stockage refusé */ }
      if (position < lecteur.duration - 10) lecteur.currentTime = position;
    }, { once: true });
    let finProche = false;
    lecteur.addEventListener('timeupdate', () => {
      const reste = lecteur.duration - lecteur.currentTime;
      if (reste < 5 && !finProche) { finProche = true; fondu(0, 4600); }
      if (reste > 6) finProche = false;
    });
    lecteur.addEventListener('ended', () => {
      lecteur.currentTime = 0;
      if (reglages.musique) lecteur.play().then(() => fondu(volumeMusique(), 3500)).catch(() => {});
    });
    const memoriser = () => { try { localStorage.setItem(CLE_POSITION, String(Math.floor(lecteur.currentTime))); } catch { /* idem */ } };
    setInterval(() => { if (!lecteur.paused) memoriser(); }, 5000);
    window.addEventListener('pagehide', memoriser);
    musique = lecteur;
    lancerMusique();
  }).catch(() => { chargement = null; }); // hors connexion au premier lancement : on réessaiera
  return chargement;
}

function lancerMusique() {
  if (!musique || !contexte || !reglages.musique || document.hidden) return;
  if (!branchee) {
    contexte.createMediaElementSource(musique).connect(sortieMusique);
    branchee = true;
  }
  if (!musique.paused) return;
  musique.play().then(() => fondu(volumeMusique(), 2500)).catch(() => {});
}

// Dès l'ouverture, pour que tout soit prêt au premier geste.
function preparerEffets() {
  const Contexte = window.AudioContext || window.webkitAudioContext;
  if (!contexte && Contexte && document.getElementById('sons')) {
    contexte = new Contexte();
    sortieEffets = contexte.createGain();
    sortieMusique = contexte.createGain();
    sortieMusique.gain.value = 0;
    sortieEffets.connect(contexte.destination);
    sortieMusique.connect(contexte.destination);
    const sources = JSON.parse(document.getElementById('sons').textContent || '{}');
    decodes = Promise.all(Object.entries(sources).map(([nom, b64]) => new Promise((suite) => {
      contexte.decodeAudioData(octets(b64).buffer, (t) => { tampons[nom] = t; suite(); }, suite);
    })));
  }
}

function reveiller() {
  preparerEffets();
  if (contexte && contexte.state !== 'running') contexte.resume();
  if (reglages.musique) preparerMusique();
  lancerMusique();
}

// Le son peut-il partir maintenant ? Sur iPhone, jamais avant d'avoir touché l'écran.
export async function sonPossible() {
  if (!contexte) return true; // pas de son du tout : rien à attendre
  const delai = (ms) => new Promise((suite) => { setTimeout(suite, ms); });
  contexte.resume().catch(() => {});
  await Promise.race([decodes, delai(900)]);
  if (contexte.state !== 'running') await delai(120);
  return contexte.state === 'running';
}

export function retenirMusique(oui) {
  retenue = oui;
  if (musique && contexte && branchee && reglages.musique) fondu(volumeMusique(), oui ? 500 : 3500);
}

export function brancherSons(r) {
  reglages = r;
  preparerEffets();
  // Au doigt, Safari n'accepte que la fin du geste (pointerup, click) : on écoute les deux.
  for (const type of ['pointerdown', 'pointerup', 'click', 'keydown']) document.addEventListener(type, reveiller, { capture: true });
  // Chargée d'avance, la musique peut partir dès le premier geste.
  const avance = () => { if (reglages.musique) preparerMusique(); };
  if (document.readyState === 'complete') avance(); else window.addEventListener('load', avance, { once: true });
  // Sur téléphone, le jeu se tait quand on change d'application.
  if (matchMedia('(pointer: coarse)').matches) {
    document.addEventListener('visibilitychange', () => {
      if (!contexte) return;
      if (document.hidden) { musique?.pause(); contexte.suspend(); } else contexte.resume().then(lancerMusique);
    });
  }
}

// vitesse change aussi la hauteur : de quoi varier un même son sans le répéter à l'identique.
// Renvoie de quoi l'arrêter, en fondu sur `ms`, même s'il n'a pas encore commencé ; null s'il ne joue pas.
export function jouer(nom, { volume = 1, vitesse = 1, delai = 0 } = {}) {
  if (!reglages.effets || !contexte || !tampons[nom]) return null;
  const quand = contexte.currentTime + delai / 1000;
  if (derniers[nom] !== undefined && Math.abs(quand - derniers[nom]) < 0.045) return null;
  derniers[nom] = quand;
  const source = contexte.createBufferSource();
  source.buffer = tampons[nom];
  source.playbackRate.value = vitesse;
  const gain = contexte.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(sortieEffets);
  source.start(quand);
  return (ms = 0) => {
    const t = contexte.currentTime;
    const v = gain.gain.value;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(v, t);
    gain.gain.linearRampToValueAtTime(0, t + ms / 1000);
    source.stop(t + ms / 1000);
  };
}
export const varier = (x = 0.08) => 1 + (Math.random() * 2 - 1) * x;

export function appliquerMusique() {
  if (!musique || !contexte) return;
  if (reglages.musique) { if (musique.paused) lancerMusique(); else fondu(volumeMusique(), 600); } else fondu(0, 500);
}

// Pour les vérifications automatiques.
export const etatSons = () => ({
  contexte: contexte?.state ?? null, effets: Object.keys(tampons).length,
  musique: musique && { joue: !musique.paused, temps: musique.currentTime, duree: musique.duration, volume: sortieMusique?.gain.value ?? 0 },
  aller: (t) => { musique.currentTime = t; },
  niveau: async () => { // niveau réellement envoyé aux haut-parleurs
    const a = contexte.createAnalyser();
    sortieMusique.connect(a);
    await new Promise((r) => { setTimeout(r, 400); });
    const d = new Float32Array(a.fftSize);
    a.getFloatTimeDomainData(d);
    return Math.max(...d.map(Math.abs));
  },
});
