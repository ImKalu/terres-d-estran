// Lecture de la partie : tout ce qui se calcule sans modifier l'état.
// Ces fonctions acceptent aussi bien l'état complet que la vue filtrée d'un joueur.
import { topologieDe, NON_PRODUCTIFS } from '../plateau/generation.js';
import { autreBout } from '../plateau/topologie.js';
import { SCENARIOS } from '../plateau/base.js';
import { RESSOURCES, COUTS, contient } from './constantes.js';

export const topo = (e) => topologieDe(e.scenario);
export const marins = (e) => Boolean(SCENARIOS[e.scenario].marins);
const estMer = (e, h) => e.plateau.terrains[h] === 'mer';

// primes : points gagnés en découvrant une petite île, posés sous la colonie qui les a rapportés.
export const pointsIles = (e, j) => Object.entries(e.primes || {}).reduce((s, [so, n]) => s + (e.batiments[so]?.j === j ? n : 0), 0);

export function pointsPublics(e, j) {
  let pts = pointsIles(e, j);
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

const toucheTerre = (e, s) => topo(e).sommets[s].hexes.some((h) => !estMer(e, h));
// Numéro de l'île que touche un sommet : 0 pour la principale, null en pleine mer.
export const ileDe = (e, s) => topo(e).sommets[s].hexes.map((h) => topo(e).hexes[h].ile).find((i) => i >= 0) ?? null;

const estBateau = (e, a) => e.bateaux?.[a] !== undefined;
// Une route part d'une route, un bateau d'un bateau ; on ne passe de l'une à l'autre que par un de ses bâtiments.
function voieConnectee(e, j, a, bateau) {
  const t = topo(e);
  const arete = t.aretes[a];
  return [arete.a, arete.b].some((s) => {
    const b = e.batiments[s];
    if (b) return b.j === j; // un bâtiment adverse barre le passage
    return t.sommets[s].aretes.some((x) => x !== a && e.routes[x] === j && estBateau(e, x) === bateau);
  });
}
export const routeConnectee = (e, j, a) => voieConnectee(e, j, a, false);

export function sommetsColonie(e, j) {
  const t = topo(e);
  const miseEnPlace = e.phase === 'placementColonie'; // toujours sur l'île principale
  return t.sommets
    .filter((s) => distanceRespectee(e, s.id) && toucheTerre(e, s.id)
      && (miseEnPlace ? ileDe(e, s.id) === 0 : s.aretes.some((a) => e.routes[a] === j)))
    .map((s) => s.id);
}

export const sommetsVille = (e, j) =>
  Object.entries(e.batiments).filter(([, b]) => b.j === j && b.t === 'colonie').map(([s]) => Number(s));

export const bordDeTerre = (e, a) => topo(e).aretes[a].hexes.some((h) => !estMer(e, h));
// Une arête du bord du plateau donne sur le large. Personne ne navigue au contact du pirate.
export const bordDeMer = (e, a) => { const { hexes } = topo(e).aretes[a]; return hexes.length < 2 || hexes.some((h) => estMer(e, h)); };
export const presDuPirate = (e, a) => e.pirate != null && topo(e).aretes[a].hexes.includes(e.pirate);

function aretesLibres(e, j, bateau) {
  const permis = bateau ? (a) => bordDeMer(e, a) && !presDuPirate(e, a) : (a) => bordDeTerre(e, a);
  const t = topo(e);
  if (e.phase === 'placementRoute') return t.sommets[e.placement.dernierSommet].aretes.filter((a) => e.routes[a] === undefined && permis(a));
  return t.aretes.filter((a) => e.routes[a.id] === undefined && voieConnectee(e, j, a.id, bateau) && permis(a.id)).map((a) => a.id);
}
export const aretesRoute = (e, j) => aretesLibres(e, j, false);
export const aretesBateau = (e, j) => (marins(e) ? aretesLibres(e, j, true) : []);

// Un bateau peut changer de place s'il n'a pas été construit ce tour-ci, si le pirate n'est pas à côté,
// et si l'un de ses deux bouts ne touche aucune autre de mes pièces. Un seul par tour.
export function bateauxMobiles(e, j) {
  if (!marins(e) || e.bateauDeplace) return [];
  const t = topo(e);
  const seul = (s, a) => e.batiments[s]?.j !== j && t.sommets[s].aretes.every((x) => x === a || e.routes[x] !== j);
  return Object.keys(e.bateaux).map(Number).filter((a) => e.routes[a] === j && e.bateaux[a] !== e.tour && !presDuPirate(e, a)
    && [t.aretes[a].a, t.aretes[a].b].some((s) => seul(s, a)) && destinationsBateau(e, j, a).length > 0);
}
export function destinationsBateau(e, j, a) {
  const { [a]: _r, ...routes } = e.routes;
  const { [a]: _b, ...bateaux } = e.bateaux;
  return aretesBateau({ ...e, routes, bateaux }, j).filter((x) => x !== a);
}

export const hexesVoleur = (e) => topo(e).hexes.filter((h) => h.id !== e.voleur && !estMer(e, h.id)).map((h) => h.id);
export const hexesPirate = (e) => (marins(e) ? topo(e).hexes.filter((h) => h.id !== e.pirate && estMer(e, h.id)).map((h) => h.id) : []);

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

// Le pirate vole un joueur qui a un bateau au bord de sa tuile.
export function victimesPirate(e, j, hex) {
  const res = new Set(topo(e).hexes[hex].aretes.filter((a) => estBateau(e, a)).map((a) => e.routes[a]));
  return [...res].filter((k) => k !== j && nbCartes(e.joueurs[k]) > 0).sort((a, b) => a - b);
}

export const peutPayer = (e, j, objet) => contient(e.joueurs[j].ressources, COUTS[objet]);

// Ce qu'un joueur a de quoi construire tout de suite, avec un emplacement libre et une pièce en réserve.
export function constructionsPossibles(e, j) {
  const { pieces } = e.joueurs[j];
  const libre = {
    route: () => pieces.route > 0 && aretesRoute(e, j).length > 0,
    bateau: () => pieces.bateau > 0 && aretesBateau(e, j).length > 0,
    colonie: () => pieces.colonie > 0 && sommetsColonie(e, j).length > 0,
    ville: () => pieces.ville > 0 && sommetsVille(e, j).length > 0,
    developpement: () => (e.nbPioche ?? e.pioche.length) > 0,
  };
  return Object.keys(libre).filter((objet) => peutPayer(e, j, objet) && libre[objet]());
}

// La carte Construction de routes pose des routes, des bateaux, ou un de chaque.
export const voieGratuitePossible = (e, j) => (e.joueurs[j].pieces.route > 0 && aretesRoute(e, j).length > 0)
  || (e.joueurs[j].pieces.bateau > 0 && aretesBateau(e, j).length > 0);

// Pendant un tour jumelé : reste-t-il quoi que ce soit à faire ? Sinon, on passe sans rien demander.
export function tourJumeleUtile(e, j) {
  const p = e.joueurs[j];
  const taux = tauxBanque(e, j);
  return constructionsPossibles(e, j).length > 0 || bateauxMobiles(e, j).length > 0
    || RESSOURCES.some((r) => p.ressources[r] >= taux[r] && RESSOURCES.some((x) => x !== r && e.banque[x] > 0))
    || (p.dev || []).some((c) => refusDev(e, j, c.type) === null);
}

// Cartes développement jouables tout de suite (null si possible, sinon la raison du refus).
export function refusDev(e, j, type) {
  if (type === 'point') return 'Les points de victoire ne se jouent pas : ils comptent tout seuls.';
  if (e.actif !== j) return "Ce n'est pas ton tour.";
  if (!['lancer', 'principal', 'construction'].includes(e.phase)) return 'Impossible à ce moment du tour.';
  const cartes = (e.joueurs[j].dev || []).filter((c) => c.type === type);
  if (cartes.length === 0) return "Tu n'as pas cette carte.";
  if (e.devJoueeCeTour) return 'Une seule carte développement par tour.';
  if (!cartes.some((c) => c.tour < e.tour)) return 'Carte achetée ce tour-ci : jouable au prochain tour.';
  if (type === 'routes' && !voieGratuitePossible(e, j)) return 'Aucune route ne peut être posée.';
  if (type === 'innovation' && RESSOURCES.every((r) => e.banque[r] === 0)) return 'La banque est vide.';
  return null;
}

// Production théorique d'un numéro : { joueur: { ressource: n } }, avant contrôle de la banque. L'or n'est pas une
// ressource : la clé `or` donne le nombre de cartes que le joueur choisira.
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
    case 'or': return [e.or[0].j];
    case 'echange': {
      const muets = e.offre.cibles.filter((c) => e.offre.reponses[c] === undefined);
      return muets.length ? muets : [e.offre.de];
    }
    default: return [e.actif];
  }
}
