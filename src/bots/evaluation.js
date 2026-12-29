// Évaluation d'une position du point de vue d'un bot. Aucune distinction humain / bot :
// un bot ne sait même pas quels adversaires sont humains.
import { RESSOURCES, CHANCES, COUTS } from '../moteur/constantes.js';
import * as L from '../moteur/lecture.js';
import { autreBout } from '../plateau/topologie.js';
import { longueurRoute } from '../moteur/routes.js';

export const chances = (vue, h) => CHANCES[vue.plateau.jetons[h]] || 0;

// Cartes attendues par lancer de dés, pour chaque ressource. `or` : cartes au choix, sur l'or des Marins.
export function production(vue, j, { sansVoleur = false } = {}) {
  const prod = Object.fromEntries([...RESSOURCES, 'or'].map((r) => [r, 0]));
  const t = L.topo(vue);
  for (const [s, b] of Object.entries(vue.batiments)) {
    if (b.j !== j) continue;
    for (const h of t.sommets[s].hexes) {
      const r = vue.plateau.terrains[h];
      if (!(r in prod)) continue;
      const actif = h === vue.voleur && !sansVoleur ? 0.4 : 1; // le voleur finit par repartir
      prod[r] += (actif * chances(vue, h) * (b.t === 'ville' ? 2 : 1)) / 36;
    }
  }
  return prod;
}

// Une ressource rare sur ce plateau vaut un peu plus cher.
export function poidsRessources(vue) {
  const total = Object.fromEntries(RESSOURCES.map((r) => [r, 1]));
  for (const h of L.topo(vue).hexes) {
    const r = vue.plateau.terrains[h.id];
    if (r in total) total[r] += chances(vue, h.id);
  }
  const moyenne = RESSOURCES.reduce((s, r) => s + total[r], 0) / 5;
  // En mer, le bétail sert aussi à construire des bateaux.
  const base = { bois: 1, terre: 1, betail: L.marins(vue) ? 1 : 0.85, cereales: 1.1, minerais: 1.05 };
  return Object.fromEntries(RESSOURCES.map((r) => [r, base[r] * (moyenne / total[r]) ** 0.35]));
}

// Valeur d'un sommet en « équivalent chances sur 36 », selon ce que je produis déjà.
export function valeurSommet(ctx, s) {
  const { vue, prod, poids, niveau } = ctx;
  const t = L.topo(vue);
  let v = 0;
  const apport = {};
  for (const h of t.sommets[s].hexes) {
    const r = vue.plateau.terrains[h];
    if (!(r in prod)) continue;
    const c = chances(vue, h);
    if (r === 'or') { v += c * 1.3; continue; } // une carte au choix vaut toujours la peine
    // Rendement décroissant : la première source d'une ressource compte davantage.
    const deja = prod[r] * 36 + (apport[r] || 0);
    v += c * poids[r] * (deja === 0 ? 1.35 : 1 / (1 + deja * 0.05));
    apport[r] = (apport[r] || 0) + c;
  }
  if (niveau.ports > 0) {
    const port = vue.plateau.ports.find((p) => t.aretes[p.arete].a === s || t.aretes[p.arete].b === s);
    if (port) {
      const gain = port.type === 'generique'
        ? 1.2
        : Math.min(3.5, 0.3 + (prod[port.type] * 36 + (apport[port.type] || 0)) * 0.35);
      v += gain * niveau.ports;
    }
  }
  return v;
}

// Nombre de lancers à attendre avant de pouvoir payer `cout`, échanges à la banque compris.
export function attente(main, cout, prod, taux) {
  for (let T = 0; T <= 60; T += T < 12 ? 1 : 3) {
    let manque = 0;
    let surplus = (prod.or || 0) * T;
    for (const r of RESSOURCES) {
      const x = main[r] + prod[r] * T - (cout[r] || 0);
      if (x < 0) manque -= x;
      else surplus += T === 0 ? Math.floor(x / taux[r]) : x / taux[r];
    }
    if (surplus >= manque - 1e-9) return T;
  }
  return 90;
}

export const additionner = (...lots) =>
  Object.fromEntries(RESSOURCES.map((r) => [r, lots.reduce((s, l) => s + (l[r] || 0), 0)]));
export const soustraire = (a, b) => Object.fromEntries(RESSOURCES.map((r) => [r, a[r] - (b[r] || 0)]));
export const multiplier = (lot, n) => Object.fromEntries(Object.entries(lot).map(([r, x]) => [r, x * n]));

// Plus courts chemins depuis le réseau d'un joueur : sommet -> étapes à poser, chacune { arete, objet: route ou bateau }.
// On ne passe d'une route à un bateau qu'à travers un de ses bâtiments : chaque sommet se visite par terre et par mer.
export function accessibles(vue, j, max) {
  const t = L.topo(vue);
  const mer = L.marins(vue);
  const chemins = new Map();
  const vus = new Set();
  let front = [];
  const atteindre = (liste, s, objet, etapes) => {
    if (vus.has(`${s}${objet}`)) return;
    vus.add(`${s}${objet}`);
    if (!chemins.has(s)) chemins.set(s, etapes);
    liste.push({ s, objet, etapes });
  };
  for (const a of t.aretes) {
    if (vue.routes[a.id] !== j) continue;
    const objet = vue.bateaux?.[a.id] !== undefined ? 'bateau' : 'route';
    atteindre(front, a.a, objet, []);
    atteindre(front, a.b, objet, []);
  }
  for (const [s, b] of Object.entries(vue.batiments)) {
    if (b.j !== j) continue;
    atteindre(front, Number(s), 'route', []);
    if (mer) atteindre(front, Number(s), 'bateau', []);
  }
  for (let d = 1; d <= max; d++) {
    const suivants = [];
    for (const { s, objet, etapes } of front) {
      if (vue.batiments[s] && vue.batiments[s].j !== j) continue; // passage barré
      for (const a of t.sommets[s].aretes) {
        if (vue.routes[a] !== undefined) continue;
        if (mer && !(objet === 'bateau' ? L.bordDeMer(vue, a) && !L.presDuPirate(vue, a) : L.bordDeTerre(vue, a))) continue;
        atteindre(suivants, autreBout(t.aretes[a], s), objet, [...etapes, { arete: a, objet }]);
      }
    }
    front = suivants;
  }
  return chemins;
}

// Petite île que ce joueur n'a pas encore colonisée : ses premiers points sont à prendre.
export const ileNouvelle = (vue, j, s) => {
  const ile = L.ileDe(vue, s);
  return ile > 0 && !Object.entries(vue.batiments).some(([x, b]) => b.j === j && L.ileDe(vue, Number(x)) === ile);
};

// Niveau de menace d'un joueur : ses points visibles, comparés à ceux de la table.
export function menace(vue, k) {
  const pts = vue.joueurs.map((p) => L.pointsPublics(vue, p.id));
  const moyenne = pts.reduce((s, x) => s + x, 0) / pts.length;
  let m = 1 + 0.35 * (pts[k] - moyenne) + 0.08 * vue.joueurs[k].nbDev;
  if (pts[k] >= vue.objectif - 2) m += 1.5;
  return Math.max(0.25, m);
}

// Équité : un joueur visé plus souvent que les autres récemment devient une cible moins
// intéressante, sauf s'il mène vraiment. Évite qu'un même joueur soit pris pour souffre-douleur.
export function lassitude(vue, moi) {
  const autres = vue.joueurs.map((p) => p.id).filter((id) => id !== moi);
  const recents = vue.journal.filter((ev) => ev.t === 'vol').slice(-3 * vue.joueurs.length);
  const attendu = recents.length / vue.joueurs.length;
  return Object.fromEntries(autres.map((k) => {
    const exces = recents.filter((ev) => ev.cible === k).length - attendu;
    return [k, exces > 0 ? 1 / (1 + 0.45 * exces) : 1];
  }));
}

// Meilleure suite de n routes ou bateaux (n petit) pour allonger ma route : choix glouton.
export function prolongement(vue, j, n) {
  const t = L.topo(vue);
  const routes = { ...vue.routes };
  const bateaux = { ...vue.bateaux };
  const essai = { ...vue, routes, bateaux, phase: 'principal' };
  const suite = [];
  let longueur = vue.joueurs[j].longueur;
  for (let i = 0; i < n; i++) {
    let mieux = null;
    for (const objet of ['route', 'bateau']) {
      if (objet === 'bateau' && !(vue.joueurs[j].pieces.bateau > suite.filter((x) => x.objet === 'bateau').length)) continue;
      for (const a of (objet === 'route' ? L.aretesRoute : L.aretesBateau)(essai, j)) {
        routes[a] = j;
        if (objet === 'bateau') bateaux[a] = 0;
        const l = longueurRoute(t, routes, vue.batiments, j, bateaux);
        delete routes[a];
        delete bateaux[a];
        if (!mieux || l > mieux.l) mieux = { arete: a, objet, l };
      }
    }
    if (!mieux) break;
    routes[mieux.arete] = j;
    if (mieux.objet === 'bateau') bateaux[mieux.arete] = 0;
    suite.push({ arete: mieux.arete, objet: mieux.objet });
    longueur = Math.max(longueur, mieux.l);
  }
  return { suite, longueur };
}

export { COUTS };
