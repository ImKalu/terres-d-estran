// Outils communs aux tests : fabriquer des situations précises sans jouer toute une partie.
import assert from 'node:assert/strict';
import { creerPartie, appliquer, anomalies } from '../src/moteur/moteur.js';
import { aleaGraine } from '../src/moteur/alea.js';
import { lotVide, RESSOURCES, taille } from '../src/moteur/constantes.js';
import * as L from '../src/moteur/lecture.js';

export const NOMS = ['Ana', 'Bob', 'Cléo', 'Dan'];
export const COULEURS = ['carmin', 'bleu', 'blanc', 'violet'];

export const partie = (n = 3, graine = 1, objectif = 10) => creerPartie(
  { joueurs: NOMS.slice(0, n).map((nom, i) => ({ nom, couleur: COULEURS[i] })), objectif },
  aleaGraine(graine),
);

// Partie en phase principale, joueur 0 actif, plateau vide, mains vides.
export function enCours(n = 3, graine = 1, objectif = 10) {
  const e = partie(n, graine, objectif);
  Object.assign(e, { tour: 5, phase: 'principal', actif: 0, premier: 0, placement: null, des: [1, 2] });
  return e;
}

export function donner(e, j, lot) {
  for (const [r, n] of Object.entries(lot)) {
    e.joueurs[j].ressources[r] += n;
    e.banque[r] -= n;
  }
}
export function poserRoutes(e, j, aretes) {
  for (const a of aretes) { e.routes[a] = j; e.joueurs[j].pieces.route -= 1; }
}
export function poser(e, j, sommet, t = 'colonie') {
  e.batiments[sommet] = { j, t };
  e.joueurs[j].pieces[t] -= 1;
}
// Met des cartes en main en les retirant de la pioche, pour garder un total de 25.
export function donnerDev(e, j, type, tour = 1) {
  const i = e.pioche.indexOf(type);
  assert.ok(i >= 0, `plus de ${type} dans la pioche`);
  e.pioche.splice(i, 1);
  e.joueurs[j].dev.push({ type, tour });
}

export function ok(e, action, alea = aleaGraine(7)) {
  const r = appliquer(e, action, alea);
  assert.ok(r.ok, `${action.type} refusé : ${r.erreur}`);
  assert.deepEqual(anomalies(r.etat), []);
  return r.etat;
}
export function refuse(e, action, motif) {
  const avant = JSON.stringify(e);
  const r = appliquer(e, action, aleaGraine(7));
  assert.equal(r.ok, false, `${action?.type} aurait dû être refusé`);
  if (motif) assert.match(r.erreur, motif);
  assert.equal(JSON.stringify(e), avant, "l'état ne doit pas changer après un refus");
  return r;
}

// Hasard truqué, pour les tests seulement : impose le résultat des dés.
export const des = (a, b, reste = aleaGraine(3)) => {
  const file = [a - 1, b - 1];
  return { ...reste, entier: (n) => (file.length ? file.shift() : reste.entier(n)) };
};

// Chaîne de n arêtes consécutives longeant la côte à partir du sommet de départ.
export function chemin(e, depart, n, interdits = new Set()) {
  const t = L.topo(e);
  const sommets = [depart];
  const aretes = [];
  const avancer = () => {
    if (aretes.length === n) return true;
    const s = sommets.at(-1);
    for (const a of t.sommets[s].aretes) {
      const v = t.aretes[a].a === s ? t.aretes[a].b : t.aretes[a].a;
      if (sommets.includes(v) || interdits.has(v)) continue;
      sommets.push(v); aretes.push(a);
      if (avancer()) return true;
      sommets.pop(); aretes.pop();
    }
    return false;
  };
  assert.ok(avancer());
  return { sommets, aretes };
}
export { L, lotVide, RESSOURCES, aleaGraine, appliquer, anomalies, assert };
export const taille0 = (e, j) => taille(e.joueurs[j].ressources);
