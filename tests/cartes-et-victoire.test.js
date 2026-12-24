import test from 'node:test';
import {
  enCours, donner, donnerDev, poser, poserRoutes, ok, refuse, des, chemin, L, assert, aleaGraine,
} from './aides.js';
import { vue } from '../src/moteur/moteur.js';
import { longueurRoute, attribuerRouteLongue } from '../src/moteur/routes.js';
import { topologieDe } from '../src/plateau/generation.js';

const topo = topologieDe('base');

// ------------------------------------------------------------ route la plus longue

test('longueur : ligne, fourche, boucle, réseaux séparés', () => {
  const e = enCours();
  const { aretes, sommets } = chemin(e, 0, 6);
  const L6 = Object.fromEntries(aretes.map((a) => [a, 0]));
  assert.equal(longueurRoute(topo, L6, {}, 0), 6);
  assert.equal(longueurRoute(topo, L6, {}, 1), 0);

  // Tour complet d'une tuile : 6 ; avec une antenne : 7.
  const h = topo.hexes[9];
  const boucle = Object.fromEntries(h.aretes.map((a) => [a, 0]));
  assert.equal(longueurRoute(topo, boucle, {}, 0), 6);
  const antenne = topo.sommets[h.sommets[0]].aretes.find((a) => !h.aretes.includes(a));
  assert.equal(longueurRoute(topo, { ...boucle, [antenne]: 0 }, {}, 0), 7);

  // Fourche en Y : trois branches de 1 → 2.
  const centre = topo.sommets.find((s) => s.aretes.length === 3);
  assert.equal(longueurRoute(topo, Object.fromEntries(centre.aretes.map((a) => [a, 0])), {}, 0), 2);

  // Un trou au milieu : on garde le plus long morceau.
  const troue = { ...L6 };
  delete troue[aretes[2]];
  assert.equal(longueurRoute(topo, troue, {}, 0), 3);
  assert.equal(sommets.length, 7);
});

test('deux boucles qui partagent une arête (huit)', () => {
  const h1 = topo.hexes[9];
  const h2 = topo.hexes[h1.voisins[0]];
  const routes = Object.fromEntries([...h1.aretes, ...h2.aretes].map((a) => [a, 0]));
  assert.equal(Object.keys(routes).length, 11);
  assert.equal(longueurRoute(topo, routes, {}, 0), 11, 'les 11 arêtes se parcourent d’un trait');
});

test('une colonie adverse coupe la route, la mienne non', () => {
  const e = enCours();
  const { aretes, sommets } = chemin(e, 0, 6);
  const routes = Object.fromEntries(aretes.map((a) => [a, 0]));
  assert.equal(longueurRoute(topo, routes, { [sommets[3]]: { j: 0, t: 'ville' } }, 0), 6);
  assert.equal(longueurRoute(topo, routes, { [sommets[2]]: { j: 1, t: 'colonie' } }, 0), 4);
  assert.equal(longueurRoute(topo, routes, { [sommets[0]]: { j: 1, t: 'colonie' } }, 0), 6, 'au bout : sans effet');
});

test('une boucle coupée en un seul sommet garde sa longueur', () => {
  const h = topo.hexes[9];
  const routes = Object.fromEntries(h.aretes.map((a) => [a, 0]));
  assert.equal(longueurRoute(topo, routes, { [h.sommets[0]]: { j: 1, t: 'colonie' } }, 0), 6);
});

test('attribution de la carte Route la plus longue', () => {
  assert.equal(attribuerRouteLongue([4, 4, 0], null), null);
  assert.equal(attribuerRouteLongue([5, 4, 0], null), 0);
  assert.equal(attribuerRouteLongue([5, 5, 0], 0), 0, 'égalité : le détenteur garde');
  assert.equal(attribuerRouteLongue([5, 6, 0], 0), 1, 'strictement mieux : reprise');
  assert.equal(attribuerRouteLongue([4, 6, 6], 0), null, 'dépassé, égalité en tête : personne');
  assert.equal(attribuerRouteLongue([4, 6, 7], 0), 2);
  assert.equal(attribuerRouteLongue([4, 3, 0], 0), null, 'coupée sous 5 : perdue');
  assert.equal(attribuerRouteLongue([5, 5, 0], null), null, 'deux ex æquo sans détenteur : personne');
  assert.equal(attribuerRouteLongue([6, 6, 3], 1), 1, 'coupé mais encore à égalité : il garde');
});

test('route la plus longue en jeu : prise à 5, coupée par une colonie adverse', () => {
  const e = enCours();
  const { aretes, sommets } = chemin(e, 0, 5);
  poserRoutes(e, 0, aretes.slice(0, 4));
  donner(e, 0, { bois: 1, terre: 1 });
  let f = ok(e, { type: 'construireRoute', joueur: 0, arete: aretes[4] });
  assert.equal(f.routeLongue, 0);
  assert.equal(L.pointsPublics(f, 0), 2);
  // Bob arrive par une route perpendiculaire et coupe au milieu.
  const milieu = sommets.slice(1, 5).find((s) => topo.sommets[s].aretes.some((a) => !aretes.includes(a)));
  const acces = topo.sommets[milieu].aretes.find((a) => !aretes.includes(a));
  poserRoutes(f, 1, [acces]);
  donner(f, 1, { bois: 1, terre: 1, betail: 1, cereales: 1 });
  f = ok(f, { type: 'finTour', joueur: 0 });
  f = ok(f, { type: 'lancer', joueur: 1 }, des(1, 1));
  f = ok(f, { type: 'construireColonie', joueur: 1, sommet: milieu });
  assert.equal(f.routeLongue, null);
  assert.equal(L.pointsPublics(f, 0), 0);
});

// ------------------------------------------------------------ cartes développement

test('achat : coût, pioche, jouable seulement au tour suivant', () => {
  const e = enCours();
  refuse(e, { type: 'acheterDev', joueur: 0 }, /insuffisantes/);
  donner(e, 0, { betail: 1, cereales: 1, minerais: 1 });
  e.pioche = [...e.pioche.filter((x) => x !== 'chevalier'), ...e.pioche.filter((x) => x === 'chevalier')];
  let f = ok(e, { type: 'acheterDev', joueur: 0 });
  assert.equal(f.pioche.length, 24);
  assert.equal(f.joueurs[0].dev[0].type, 'chevalier');
  refuse(f, { type: 'jouerChevalier', joueur: 0 }, /prochain tour/);
  for (const j of [0, 1, 2]) {
    f = ok(f, { type: 'finTour', joueur: j });
    if (j < 2) f = ok(f, { type: 'lancer', joueur: j + 1 }, des(1, 1));
  }
  f = ok(f, { type: 'jouerChevalier', joueur: 0 });
  assert.equal(f.phase, 'voleur');
});

test('pioche vide : achat refusé', () => {
  const e = enCours();
  donner(e, 0, { betail: 1, cereales: 1, minerais: 1 });
  e.joueurs[1].devJouees = e.pioche;
  e.pioche = [];
  refuse(e, { type: 'acheterDev', joueur: 0 }, /vide/);
});

test('une seule carte par tour, avant ou après le lancer', () => {
  const e = enCours();
  donnerDev(e, 0, 'chevalier');
  donnerDev(e, 0, 'monopole');
  e.phase = 'lancer';
  let f = ok(e, { type: 'jouerChevalier', joueur: 0 });
  f = ok(f, { type: 'deplacerVoleur', joueur: 0, hex: f.voleur === 0 ? 1 : 0 });
  assert.equal(f.phase, 'lancer', 'on revient avant le lancer');
  refuse(f, { type: 'jouerMonopole', joueur: 0, ressource: 'bois' }, /Une seule/);
  f = ok(f, { type: 'lancer', joueur: 0 }, des(1, 1));
  refuse(f, { type: 'jouerMonopole', joueur: 0, ressource: 'bois' }, /Une seule/);
});

test('chevalier : aucun joueur ne défausse', () => {
  const e = enCours();
  donner(e, 1, { bois: 12 });
  donnerDev(e, 0, 'chevalier');
  const f = ok(e, { type: 'jouerChevalier', joueur: 0 });
  assert.equal(f.phase, 'voleur');
  assert.equal(f.joueurs[1].ressources.bois, 12);
});

test('armée la plus puissante : 3 chevaliers, reprise seulement en faisant mieux', () => {
  const jouer = (e, j) => {
    donnerDev(e, j, 'chevalier');
    Object.assign(e, { actif: j, phase: 'principal', devJoueeCeTour: false });
    const f = ok(e, { type: 'jouerChevalier', joueur: j });
    return ok(f, { type: 'deplacerVoleur', joueur: j, hex: L.hexesVoleur(f)[0] });
  };
  let e = enCours();
  e = jouer(jouer(e, 0), 0);
  assert.equal(e.armee, null);
  e = jouer(e, 0);
  assert.equal(e.armee, 0);
  assert.equal(L.pointsPublics(e, 0), 2);
  e = jouer(jouer(jouer(e, 1), 1), 1);
  assert.equal(e.armee, 0, 'égalité : le détenteur garde');
  e = jouer(e, 1);
  assert.equal(e.armee, 1);
  assert.equal(L.pointsPublics(e, 0), 0);
});

test('construction de routes : deux routes gratuites', () => {
  const e = enCours();
  const { aretes } = chemin(e, 0, 3);
  donnerDev(e, 0, 'routes');
  refuse(e, { type: 'jouerRoutes', joueur: 0 }, /Aucune route/);
  poserRoutes(e, 0, [aretes[0]]);
  let f = ok(e, { type: 'jouerRoutes', joueur: 0 });
  refuse(f, { type: 'finTour', joueur: 0 });
  f = ok(f, { type: 'construireRoute', joueur: 0, arete: aretes[1] });
  assert.equal(f.phase, 'routesGratuites');
  f = ok(f, { type: 'construireRoute', joueur: 0, arete: aretes[2] });
  assert.equal(f.phase, 'principal');
  assert.equal(f.joueurs[0].pieces.route, 12);
});

test('construction de routes : une seule route restante, une seule posée', () => {
  const e = enCours();
  const { aretes } = chemin(e, 0, 3);
  donnerDev(e, 0, 'routes');
  const loin = topo.aretes.filter((a) => a.id > 40).slice(0, 13).map((a) => a.id);
  poserRoutes(e, 0, [aretes[0], ...loin]);
  assert.equal(e.joueurs[0].pieces.route, 1);
  let f = ok(e, { type: 'jouerRoutes', joueur: 0 });
  f = ok(f, { type: 'construireRoute', joueur: 0, arete: aretes[1] });
  assert.equal(f.phase, 'principal');
});

test('innovation : deux ressources de la banque, identiques ou non', () => {
  const e = enCours();
  donnerDev(e, 0, 'innovation');
  refuse(e, { type: 'jouerInnovation', joueur: 0, ressources: ['bois'] });
  refuse(e, { type: 'jouerInnovation', joueur: 0, ressources: ['bois', 'bois', 'bois'] });
  let f = ok(e, { type: 'jouerInnovation', joueur: 0, ressources: ['minerais', 'minerais'] });
  assert.equal(f.joueurs[0].ressources.minerais, 2);
  donner(e, 1, { bois: 18 });
  refuse(e, { type: 'jouerInnovation', joueur: 0, ressources: ['bois', 'bois'] }, /banque/);
  f = ok(e, { type: 'jouerInnovation', joueur: 0, ressources: ['bois', 'terre'] });
  assert.equal(f.banque.bois, 0);
});

test('monopole : toutes les cartes de la ressource, chez tous les adversaires', () => {
  const e = enCours(4);
  donnerDev(e, 0, 'monopole');
  donner(e, 0, { bois: 1 });
  donner(e, 1, { bois: 3, terre: 2 });
  donner(e, 3, { bois: 2 });
  const f = ok(e, { type: 'jouerMonopole', joueur: 0, ressource: 'bois' });
  assert.equal(f.joueurs[0].ressources.bois, 6);
  assert.deepEqual([f.joueurs[1].ressources.bois, f.joueurs[1].ressources.terre, f.joueurs[3].ressources.bois], [0, 2, 0]);
});

test('les cartes point de victoire ne se jouent pas et restent secrètes', () => {
  const e = enCours();
  donnerDev(e, 1, 'point');
  assert.equal(L.pointsTotaux(e, 1), 1);
  assert.equal(L.pointsPublics(e, 1), 0);
  assert.match(L.refusDev(e, 1, 'point'), /tout seuls/);
  const v = vue(e, 0);
  assert.equal(v.joueurs[1].dev, undefined);
  assert.equal(v.joueurs[1].nbDev, 1);
});

// ------------------------------------------------------------ victoire

// Donne `n` points visibles au joueur avec des villes puis une colonie.
function doter(e, j, n) {
  let reste = n;
  for (const s of topo.sommets) {
    if (reste === 0) break;
    if (!L.distanceRespectee(e, s.id)) continue;
    const t = reste >= 2 && e.joueurs[j].pieces.ville > 0 ? 'ville' : 'colonie';
    poser(e, j, s.id, t);
    reste -= t === 'ville' ? 2 : 1;
  }
  assert.equal(reste, 0);
}

test('victoire immédiate à 10 points, y compris avec un point caché acheté à l’instant', () => {
  const e = enCours();
  doter(e, 0, 9);
  donner(e, 0, { betail: 1, cereales: 1, minerais: 1 });
  e.pioche = [...e.pioche.filter((x) => x !== 'point'), ...e.pioche.filter((x) => x === 'point')];
  const f = ok(e, { type: 'acheterDev', joueur: 0 });
  assert.equal(f.phase, 'fin');
  assert.equal(f.gagnant, 0);
  refuse(f, { type: 'finTour', joueur: 0 }, /terminée/);
});

test('on ne gagne pas pendant le tour d’un autre, mais au début du sien', () => {
  const e = enCours();
  doter(e, 1, 10);
  e.phase = 'lancer';
  let f = ok(e, { type: 'lancer', joueur: 0 }, des(1, 2));
  assert.equal(f.gagnant, null);
  f = ok(f, { type: 'finTour', joueur: 0 });
  assert.equal(f.gagnant, 1);
});

test('objectif réglable : 10 points ne suffisent pas dans une partie en 13', () => {
  const e = enCours(3, 1, 13);
  doter(e, 0, 12);
  e.phase = 'lancer';
  let f = ok(e, { type: 'lancer', joueur: 0 }, des(1, 2));
  assert.equal(f.phase, 'principal');
  donnerDev(f, 0, 'point');
  f.phase = 'lancer';
  f = ok(f, { type: 'lancer', joueur: 0 }, des(1, 2));
  assert.equal(f.gagnant, 0);
});

test('plateau saturé : fin après 8 tours de table sans progrès, le meilleur total gagne', () => {
  const jouerATourVide = (e) => {
    let f = e;
    let tours = 0;
    while (f.phase !== 'fin' && tours < 100) {
      f = ok({ ...f, phase: 'principal' }, { type: 'finTour', joueur: f.actif });
      tours += 1;
    }
    return { f, tours };
  };
  const e = enCours(3, 1, 15);
  e.dernierProgres = e.tour;
  assert.equal(jouerATourVide(e).tours, 91, 'pioche non vide : 30 tours de table de patience');
  e.joueurs[2].devJouees = e.pioche.filter((c) => c !== 'point');
  e.joueurs[2].dev = e.pioche.filter((c) => c === 'point').map((type) => ({ type, tour: 1 }));
  e.pioche = [];
  doter(e, 0, 4);
  doter(e, 1, 6);
  let { f, tours } = jouerATourVide(e);
  assert.equal(tours, 25, '8 tours de table à 3 joueurs, puis arrêt');
  assert.equal(f.gagnant, 1);
  doter(e, 0, 2);
  ({ f } = jouerATourVide(e));
  assert.equal(f.gagnant, null);
  assert.deepEqual(f.exAequo, [0, 1]);
});

// ------------------------------------------------------------ information cachée

test('la vue d’un joueur ne révèle aucune information secrète', () => {
  let e = enCours(4);
  donner(e, 1, { bois: 3, terre: 1 });
  donner(e, 2, { minerais: 2 });
  donnerDev(e, 1, 'chevalier');
  Object.assign(e, { phase: 'voleur', phaseRetour: 'principal' });
  const h = topo.hexes.find((x) => x.id !== e.voleur);
  poser(e, 1, h.sommets[0]);
  e = ok(e, { type: 'deplacerVoleur', joueur: 0, hex: h.id }, aleaGraine(2));
  const v = vue(e, 3);
  assert.equal(v.pioche, null);
  assert.equal(v.nbPioche, e.pioche.length);
  assert.equal(v.joueurs[1].ressources, undefined);
  assert.equal(v.joueurs[1].nbCartes, 3);
  assert.equal(v.journal.at(-1).t, 'vol');
  assert.equal(v.journal.at(-1).prive, undefined, 'un tiers ne voit pas la carte volée');
  assert.ok(vue(e, 0).journal.at(-1).prive.ressource, 'le voleur la voit');
  assert.ok(vue(e, 1).journal.at(-1).prive.ressource, 'la victime aussi');
  assert.deepEqual(v.joueurs[3].ressources, e.joueurs[3].ressources);
});
