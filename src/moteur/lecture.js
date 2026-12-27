// Lecture de la partie : tout ce qui se calcule sans modifier l'état.
// Ces fonctions acceptent aussi bien l'état complet que la vue filtrée d'un joueur.
import { topologieDe, NON_PRODUCTIFS } from '../plateau/generation.js';
import { autreBout } from '../plateau/topologie.js';
import { RESSOURCES, COUTS, contient } from './constantes.js';

export const topo = (e) => topologieDe(e.scenario);

export function pointsPublics(e, j) {
  let pts = 0;
  for (const b of Object.values(e.batiments)) if (b.j === j) pts += b.t === 'ville' ? 2 : 1;
  if (e.routeLongue === j) pts += 2;
  if (e.armee === j) pts += 2;
  return pts;
}

export const cartesPoint = (e, j) =>
  (e.joueurs[j].dev || []).filter((c) => c.type === 'point').length;

export const pointsTotaux = (e, j) => pointsPublics(e, j) + cartesPoint(e, j);

// Taux de la banque pour chaque ressource, selon les ports occupés par le joueur.
export function tauxBanque(e, j) {
  const taux = Object.fromEntries(RESSOURCES.map((r) => [r, 4]));
  const t = topo(e);
  for (const port of e.plateau.ports) {
    const { a, b } = t.aretes[port.arete];
    if (e.batiments[a]?.j !== j && e.batiments[b]?.j !== j) continue;
    if (port.type === 'generique') {
      for (const r of RESSOURCES) taux[r] = Math.min(taux[r], 3);
    } else {
      taux[port.type] = 2;
    }
  }
  return taux;
}

export function distanceRespectee(e, s) {
  const sommet = topo(e).sommets[s];
  return !e.batiments[s] && sommet.voisins.every((v) => !e.batiments[v]);
}

const toucheTerre = (e, s) =>
  topo(e).sommets[s].hexes.some((h) => e.plateau.terrains[h] !== 'mer');

export function routeConnectee(e, j, a) {
  const t = topo(e);
  const arete = t.aretes[a];
  return [arete.a, arete.b].some((s) => {
    const b = e.batiments[s];
    if (b) return b.j === j; // un bâtiment adverse barre le passage
    return t.sommets[s].aretes.some((x) => x !== a && e.routes[x] === j);
  });
}

export function sommetsColonie(e, j) {
  const t = topo(e);
  const miseEnPlace = e.phase === 'placementColonie';
  return t.sommets
    .filter((s) => distanceRespectee(e, s.id) && toucheTerre(e, s.id)
      && (miseEnPlace || s.aretes.some((a) => e.routes[a] === j)))
    .map((s) => s.id);
}

export const sommetsVille = (e, j) =>
  Object.entries(e.batiments).filter(([, b]) => b.j === j && b.t === 'colonie').map(([s]) => Number(s));

export function aretesRoute(e, j) {
  const t = topo(e);
  if (e.phase === 'placementRoute') {
    return t.sommets[e.placement.dernierSommet].aretes.filter((a) => e.routes[a] === undefined);
  }
  return t.aretes
    .filter((a) => e.routes[a.id] === undefined && routeConnectee(e, j, a.id)
      && a.hexes.some((h) => e.plateau.terrains[h] !== 'mer'))
    .map((a) => a.id);
}

export const hexesVoleur = (e) =>
  topo(e).hexes.filter((h) => h.id !== e.voleur && e.plateau.terrains[h.id] !== 'mer').map((h) => h.id);

const nbCartes = (joueur) =>
  joueur.nbCartes ?? RESSOURCES.reduce((s, r) => s + joueur.ressources[r], 0);

export function victimesPossibles(e, j, hex) {
  const res = new Set();
  for (const s of topo(e).hexes[hex].sommets) {
    const b = e.batiments[s];
    if (b && b.j !== j && nbCartes(e.joueurs[b.j]) > 0) res.add(b.j);
  }
  return [...res].sort((a, b) => a - b);
}

export const peutPayer = (e, j, objet) => contient(e.joueurs[j].ressources, COUTS[objet]);

// Ce qu'un joueur a de quoi construire tout de suite, avec un emplacement libre et une pièce en réserve.
export function constructionsPossibles(e, j) {
  const { pieces } = e.joueurs[j];
  const libre = {
    route: () => pieces.route > 0 && aretesRoute(e, j).length > 0,
    colonie: () => pieces.colonie > 0 && sommetsColonie(e, j).length > 0,
    ville: () => pieces.ville > 0 && sommetsVille(e, j).length > 0,
    developpement: () => (e.nbPioche ?? e.pioche.length) > 0,
  };
  return Object.keys(libre).filter((objet) => peutPayer(e, j, objet) && libre[objet]());
}

// Cartes développement jouables tout de suite (null si possible, sinon la raison du refus).
export function refusDev(e, j, type) {
  if (type === 'point') return 'Les points de victoire ne se jouent pas : ils comptent tout seuls.';
  if (e.actif !== j) return "Ce n'est pas ton tour.";
  if (e.phase !== 'lancer' && e.phase !== 'principal') return 'Impossible à ce moment du tour.';
  const cartes = (e.joueurs[j].dev || []).filter((c) => c.type === type);
  if (cartes.length === 0) return "Tu n'as pas cette carte.";
  if (e.devJoueeCeTour) return 'Une seule carte développement par tour.';
  if (!cartes.some((c) => c.tour < e.tour)) return 'Carte achetée ce tour-ci : jouable au prochain tour.';
  if (type === 'routes' && (e.joueurs[j].pieces.route === 0 || aretesRoute(e, j).length === 0)) {
    return 'Aucune route ne peut être posée.';
  }
  if (type === 'innovation' && RESSOURCES.every((r) => e.banque[r] === 0)) return 'La banque est vide.';
  return null;
}

// Production théorique d'un numéro : { joueur: { ressource: n } }, avant contrôle de la banque.
export const productionDue = (e, total) => recolte(e, total, (h) => h !== e.voleur);
// Ce que le voleur empêche de produire sur ce même numéro.
export const productionBloquee = (e, total) => recolte(e, total, (h) => h === e.voleur);

function recolte(e, total, garder) {
  const due = {};
  for (const h of topo(e).hexes) {
    const r = e.plateau.terrains[h.id];
    if (e.plateau.jetons[h.id] !== total || !garder(h.id) || NON_PRODUCTIFS.includes(r)) continue;
    for (const s of h.sommets) {
      const b = e.batiments[s];
      if (!b) continue;
      due[b.j] ??= {};
      due[b.j][r] = (due[b.j][r] || 0) + (b.t === 'ville' ? 2 : 1);
    }
  }
  return due;
}

// Qui doit agir maintenant ?
export function joueursAttendus(e) {
  switch (e.phase) {
    case 'fin': return [];
    case 'defausse': return Object.keys(e.defausses).map(Number);
    case 'echange': {
      const muets = e.offre.cibles.filter((c) => e.offre.reponses[c] === undefined);
      return muets.length ? muets : [e.offre.de];
    }
    default: return [e.actif];
  }
}
