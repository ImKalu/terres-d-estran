import test from 'node:test';
import { L, aleaGraine, assert, ok, refuse, donner, donnerDev, poser, poserRoutes, NOMS, des, anomalies } from './aides.js';
import { creerPartie, appliquer, vue } from '../src/moteur/moteur.js';
import { boucleCotes } from '../src/plateau/topologie.js';
import { SCENARIO_GRAND, scenarioPour } from '../src/plateau/base.js';
import { genererPlateau, topologieDe, estRouge } from '../src/plateau/generation.js';
import { jouerBot } from '../src/bots/pilote.js';

const topo = topologieDe('grand');
const compter = (l) => l.reduce((m, x) => ({ ...m, [x]: (m[x] || 0) + 1 }), {});
const grande = (n = 6, graine = 1, objectif = 10) => creerPartie(
  { joueurs: [...NOMS, 'Eve', 'Fay'].slice(0, n).map((nom, i) => ({ nom, couleur: String(i) })), objectif }, aleaGraine(graine));
// Partie en phase principale, joueur 0 actif, plateau vide, mains vides.
const enCours = (n = 6, graine = 1, objectif = 10) => Object.assign(grande(n, graine, objectif),
  { tour: 5, phase: 'principal', actif: 0, premier: 0, placement: null, des: [1, 2] });
// Une colonie et une route par joueur, loin les unes des autres.
const installer = (e, joueurs) => joueurs.map((j) => {
  const s = L.topo(e).sommets.find((x) => L.distanceRespectee(e, x.id) && x.hexes.length === 3 && x.aretes.every((a) => e.routes[a] === undefined)).id;
  poser(e, j, s);
  poserRoutes(e, j, [L.topo(e).sommets[s].aretes[0]]);
  return s;
});

test('grande île : 30 tuiles, 80 sommets, 109 arêtes, 38 arêtes de côte, centrée', () => {
  assert.deepEqual([topo.hexes.length, topo.sommets.length, topo.aretes.length], [30, 80, 109]);
  const boucles = boucleCotes(topo, () => true);
  assert.deepEqual(boucles.map((b) => b.length), [38]);
  for (const axe of ['x', 'y']) {
    const v = topo.sommets.map((s) => s[axe]);
    assert.ok(Math.abs(Math.min(...v) + Math.max(...v)) < 1e-9);
  }
  assert.deepEqual([3, 4, 5, 6, 5, 4, 3], Object.values(compter(topo.hexes.map((h) => h.r + 3))));
});

test('300 grandes îles : matériel exact, pas de 6/8 voisins, 11 ports bien répartis', () => {
  const boucle = boucleCotes(topo, () => true)[0];
  for (let g = 0; g < 300; g++) {
    const p = genererPlateau(SCENARIO_GRAND, aleaGraine(g));
    assert.deepEqual(compter(p.terrains), { ...SCENARIO_GRAND.terrains });
    assert.deepEqual(p.jetons.filter((x) => x !== null).sort((a, b) => a - b), SCENARIO_GRAND.jetons);
    p.terrains.forEach((t, h) => assert.equal(p.jetons[h] === null, t === 'desert'));
    for (const h of topo.hexes) if (estRouge(p.jetons[h.id])) assert.ok(!h.voisins.some((v) => estRouge(p.jetons[v])));
    assert.deepEqual(compter(p.ports.map((x) => x.type)), { ...SCENARIO_GRAND.ports });
    assert.equal(new Set(p.ports.flatMap((x) => [topo.aretes[x.arete].a, topo.aretes[x.arete].b])).size, 22);
    const rangs = p.ports.map((x) => boucle.indexOf(x.arete)).sort((a, b) => a - b);
    const ecarts = rangs.map((x, i) => (i + 1 < 11 ? rangs[i + 1] - x : rangs[0] + 38 - x));
    assert.ok(ecarts.every((x) => x >= 2 && x <= 5));
  }
});

test('5 et 6 joueurs : grande île, 24 cartes par ressource, 34 cartes développement, voleur sur un des déserts', () => {
  assert.deepEqual([2, 3, 4, 5, 6, 7].map(scenarioPour), [undefined, 'base', 'base', 'grand', 'grand', undefined]);
  const vus = new Set();
  for (const n of [5, 6]) {
    for (let g = 0; g < 30; g++) {
      const e = grande(n, g);
      assert.equal(e.scenario, 'grand');
      assert.deepEqual(Object.values(e.banque), [24, 24, 24, 24, 24]);
      assert.deepEqual(compter(e.pioche), { chevalier: 20, point: 5, routes: 3, innovation: 3, monopole: 3 });
      assert.deepEqual(e.joueurs.at(-1).pieces, { route: 15, colonie: 5, ville: 4 });
      assert.equal(e.plateau.terrains[e.voleur], 'desert');
      vus.add(e.plateau.terrains.indexOf('desert') === e.voleur);
      assert.deepEqual(anomalies(e), []);
    }
  }
  assert.equal(vus.size, 2, 'l’un ou l’autre désert');
});

test('construction spéciale : les autres joueurs, dans l’ordre, seulement s’ils ont de quoi construire', () => {
  const e = enCours();
  installer(e, [1, 3, 4]);
  donner(e, 4, { bois: 1, terre: 1 });
  donner(e, 1, { betail: 1, cereales: 1, minerais: 1 });
  donner(e, 3, { bois: 1 }); // pas assez pour quoi que ce soit
  donner(e, 0, { bois: 1, terre: 1, betail: 1, cereales: 1, minerais: 1 }); // le joueur du tour n'y participe pas
  let f = ok(e, { type: 'finTour', joueur: 0 });
  assert.deepEqual([f.phase, f.actif, f.tour], ['construction', 1, 5]);
  assert.deepEqual(L.joueursAttendus(f), [1]);
  refuse(f, { type: 'passer', joueur: 4 }, /tour/);
  f = ok(f, { type: 'passer', joueur: 1 });
  assert.deepEqual([f.phase, f.actif], ['construction', 4], 'le 2 et le 3 sont passés d’office');
  f = ok(f, { type: 'construireRoute', joueur: 4, arete: L.aretesRoute(f, 4)[0] });
  assert.deepEqual([f.phase, f.actif, f.tour, f.speciale], ['lancer', 1, 6, null], 'plus rien à construire : au joueur suivant de lancer');
  assert.equal(f.journal.find((ev) => ev.t === 'route').special, true);
  assert.equal(f.journal.at(-1).special, undefined);
});

test('construction spéciale : ni dés, ni échange, ni banque, ni carte jouée', () => {
  const e = enCours();
  installer(e, [1]);
  donner(e, 1, { bois: 5, terre: 5, betail: 5, cereales: 5, minerais: 5 });
  donnerDev(e, 1, 'chevalier'); donnerDev(e, 1, 'monopole');
  const f = ok(e, { type: 'finTour', joueur: 0 });
  assert.equal(f.actif, 1);
  refuse(f, { type: 'lancer', joueur: 1 });
  refuse(f, { type: 'finTour', joueur: 1 });
  refuse(f, { type: 'proposerEchange', joueur: 1, donne: { bois: 1 }, recoit: { terre: 1 } });
  refuse(f, { type: 'echangerBanque', joueur: 1, donne: 'bois', recoit: 'terre' });
  refuse(f, { type: 'jouerChevalier', joueur: 1 });
  refuse(f, { type: 'jouerMonopole', joueur: 1, ressource: 'bois' });
  refuse(f, { type: 'construireRoute', joueur: 0, arete: 0 });
});

test('construction spéciale : une carte achetée juste avant son tour se joue dès ce tour', () => {
  const e = enCours();
  donner(e, 1, { betail: 1, cereales: 1, minerais: 1 });
  e.pioche.splice(e.pioche.indexOf('chevalier'), 1);
  e.pioche.push('chevalier');
  let f = ok(e, { type: 'finTour', joueur: 0 });
  f = ok(f, { type: 'acheterDev', joueur: 1 });
  assert.deepEqual([f.phase, f.actif], ['lancer', 1]);
  assert.equal(L.refusDev(f, 1, 'chevalier'), null);
});

test('construction spéciale : atteindre l’objectif ne gagne qu’au début de son tour', () => {
  const e = enCours();
  const [s] = installer(e, [2]);
  for (const x of topo.sommets) {
    if (L.pointsPublics(e, 2) >= 9) break;
    if (L.distanceRespectee(e, x.id)) poser(e, 2, x.id, 'ville');
  }
  assert.equal(L.pointsPublics(e, 2), 9);
  e.joueurs[2].pieces.ville = 1; e.batiments[Object.keys(e.batiments).find((k) => e.batiments[k].t === 'ville')].t = 'colonie';
  e.joueurs[2].pieces.colonie -= 1; e.joueurs[2].pieces.ville = 1;
  donner(e, 2, { minerais: 6, cereales: 4 });
  let f = appliquer(e, { type: 'finTour', joueur: 0 }, aleaGraine(1)).etat;
  f = appliquer(f, { type: 'construireVille', joueur: 2, sommet: s }, aleaGraine(1)).etat;
  const total = L.pointsTotaux(f, 2);
  if (total < 10) f.objectif = total; // l'objectif est atteint pendant la construction spéciale
  if (f.phase === 'construction') f = appliquer(f, { type: 'passer', joueur: f.actif }, aleaGraine(1)).etat;
  assert.deepEqual([f.phase, f.actif], ['lancer', 1], 'la partie continue');
  f = appliquer(f, { type: 'lancer', joueur: 1 }, des(1, 1)).etat;
  f = appliquer(f, { type: 'finTour', joueur: 1 }, aleaGraine(1)).etat;
  assert.deepEqual([f.phase, f.gagnant], ['fin', 2], 'victoire dès le début de son tour');
});

test('à 3 et 4 joueurs, le tour suivant commence tout de suite', () => {
  const e = Object.assign(creerPartie({ joueurs: NOMS.map((nom) => ({ nom, couleur: 'x' })) }, aleaGraine(2)),
    { tour: 5, phase: 'principal', actif: 0, placement: null, des: [1, 2] });
  donner(e, 1, { betail: 1, cereales: 1, minerais: 1 });
  const f = ok(e, { type: 'finTour', joueur: 0 });
  assert.deepEqual([f.phase, f.actif, f.tour], ['lancer', 1, 6]);
});

test('bots à 6 : parties finies, sans incident, avec des constructions hors tour ; la vue cache toujours les mains', () => {
  let speciales = 0;
  for (let g = 0; g < 4; g++) {
    const alea = aleaGraine(g);
    let e = grande(5 + (g % 2), g);
    const compteur = {};
    while (e.phase !== 'fin') {
      const j = L.joueursAttendus(e)[0];
      if (e.phase === 'construction') assert.ok(L.constructionsPossibles(e, j).length > 0);
      const r = jouerBot(e, j, ['debutant', 'moyen', 'fort'][(j + g) % 3], alea, compteur);
      assert.equal(r.incident, null);
      e = r.etat;
    }
    assert.deepEqual(anomalies(e), []);
    speciales += e.journal.filter((ev) => ev.special).length;
    assert.equal(vue(e, 0).joueurs[3].ressources, undefined);
  }
  assert.ok(speciales > 20);
});
