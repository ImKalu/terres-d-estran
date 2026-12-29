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
  assert.deepEqual([2, 3, 4, 5, 6, 7].map((n) => scenarioPour(n)), [undefined, 'base', 'base', 'grand', 'grand', undefined]);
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

const TOUT = { bois: 5, terre: 5, betail: 5, cereales: 5, minerais: 5 };

test('tour jumelé : seul le troisième joueur à gauche joue, puis le tour passe au voisin', () => {
  for (const n of [5, 6]) {
    for (let j = 0; j < n; j++) {
      const e = Object.assign(enCours(n), { actif: j });
      const jumeau = (j + 3) % n;
      installer(e, e.joueurs.map((p) => p.id));
      for (const p of e.joueurs) donner(e, p.id, { bois: 2, terre: 2 });
      let f = ok(e, { type: 'finTour', joueur: j });
      assert.deepEqual([f.phase, f.actif, f.tour, f.speciale], ['construction', jumeau, 5, { apres: j }]);
      assert.deepEqual(L.joueursAttendus(f), [jumeau]);
      for (const p of e.joueurs) if (p.id !== jumeau) refuse(f, { type: 'construireRoute', joueur: p.id, arete: L.aretesRoute(f, p.id)[0] }, /tour/);
      f = ok(f, { type: 'construireRoute', joueur: jumeau, arete: L.aretesRoute(f, jumeau)[0] });
      assert.equal(f.journal.findLast((ev) => ev.t === 'route').special, true);
      f = ok(f, { type: 'passer', joueur: jumeau });
      assert.deepEqual([f.phase, f.actif, f.tour, f.speciale], ['lancer', (j + 1) % n, 6, null]);
    }
  }
});

test('tour jumelé : entre deux tours normaux, chacun ne joue hors tour qu’une fois', () => {
  for (const n of [5, 6]) {
    let e = enCours(n);
    installer(e, e.joueurs.map((p) => p.id));
    for (const p of e.joueurs) donner(e, p.id, { bois: 3, terre: 3 }); // de quoi vouloir jouer à chaque fois
    const jumeaux = [];
    for (let k = 0; k < n; k++) {
      e = ok(e, { type: 'finTour', joueur: e.actif });
      jumeaux.push(e.actif);
      e = ok(e, { type: 'passer', joueur: e.actif });
      e = ok(e, { type: 'lancer', joueur: e.actif }, des(1, 1));
      if (e.phase !== 'principal') break;
    }
    assert.deepEqual([...jumeaux].sort(), e.joueurs.map((p) => p.id));
  }
});

test('tour jumelé : ni dés, ni échange entre joueurs ; construire, banque et cartes sont permis', () => {
  const e = enCours();
  installer(e, [3]);
  donner(e, 3, TOUT);
  donnerDev(e, 3, 'chevalier'); donnerDev(e, 3, 'monopole');
  e.devJoueeCeTour = true; // une carte jouée par le joueur du tour ne prive pas son jumeau
  let f = ok(e, { type: 'finTour', joueur: 0 });
  assert.equal(f.actif, 3);
  refuse(f, { type: 'lancer', joueur: 3 });
  refuse(f, { type: 'finTour', joueur: 3 });
  refuse(f, { type: 'proposerEchange', joueur: 3, donne: { bois: 1 }, recoit: { terre: 1 } });
  f = ok(f, { type: 'echangerBanque', joueur: 3, donne: 'bois', recoit: 'terre' });
  f = ok(f, { type: 'jouerChevalier', joueur: 3 });
  assert.equal(f.phase, 'voleur');
  f = ok(f, { type: 'deplacerVoleur', joueur: 3, hex: L.hexesVoleur(f)[0] });
  assert.deepEqual([f.phase, f.actif], ['construction', 3], 'le tour jumelé reprend après le voleur');
  refuse(f, { type: 'jouerMonopole', joueur: 3, ressource: 'bois' }, /Une seule carte/);
  f = ok(f, { type: 'acheterDev', joueur: 3 });
  f = ok(f, { type: 'construireVille', joueur: 3, sommet: L.sommetsVille(f, 3)[0] });
  f = ok(f, { type: 'passer', joueur: 3 });
  assert.deepEqual([f.phase, f.actif, f.devJoueeCeTour], ['lancer', 1, false]);
});

test('tour jumelé : passé d’office quand il n’y a rien à faire, terminé quand il ne reste rien', () => {
  const e = enCours();
  installer(e, [2, 3]);
  donner(e, 2, TOUT); // le joueur 2 n'est pas le jumeau du joueur 0
  donner(e, 3, { bois: 1 });
  const f = ok(e, { type: 'finTour', joueur: 0 });
  assert.deepEqual([f.phase, f.actif, f.tour], ['lancer', 1, 6]);
  assert.equal(f.journal.some((ev) => ev.t === 'jumele'), false);
  donner(e, 3, { terre: 1 });
  let g = ok(e, { type: 'finTour', joueur: 0 });
  assert.deepEqual([g.phase, g.actif], ['construction', 3]);
  g = ok(g, { type: 'construireRoute', joueur: 3, arete: L.aretesRoute(g, 3)[0] });
  assert.deepEqual([g.phase, g.actif], ['lancer', 1]);
});

test('tour jumelé : une carte achetée à ce moment-là se joue au tour suivant', () => {
  const e = enCours();
  donner(e, 3, { betail: 1, cereales: 1, minerais: 1 });
  e.pioche.splice(e.pioche.indexOf('chevalier'), 1);
  e.pioche.push('chevalier');
  let f = ok(e, { type: 'finTour', joueur: 0 });
  donner(f, 3, { bois: 4 }); // garde la main
  f = ok(f, { type: 'acheterDev', joueur: 3 });
  assert.match(L.refusDev(f, 3, 'chevalier'), /prochain tour/);
  f = ok(f, { type: 'passer', joueur: 3 });
  f.actif = 3;
  assert.equal(L.refusDev(f, 3, 'chevalier'), null);
});

test('tour jumelé : on peut gagner à ce moment-là, le joueur du tour passe avant', () => {
  const e = enCours();
  const [s] = installer(e, [3]);
  donner(e, 3, { minerais: 3, cereales: 2 });
  e.objectif = 2;
  let f = ok(e, { type: 'finTour', joueur: 0 });
  assert.equal(f.actif, 3);
  f = appliquer(f, { type: 'construireVille', joueur: 3, sommet: s }, aleaGraine(1)).etat;
  assert.deepEqual([f.phase, f.gagnant], ['fin', 3]);
  // Déjà à l'objectif et les mains vides : il gagne dès que son tour jumelé s'ouvre.
  const g = enCours();
  installer(g, [3]);
  g.objectif = 1;
  assert.deepEqual(((x) => [x.phase, x.gagnant])(appliquer(g, { type: 'finTour', joueur: 0 }, aleaGraine(1)).etat), ['fin', 3]);
});

test('à 3 et 4 joueurs, le tour suivant commence tout de suite', () => {
  const e = Object.assign(creerPartie({ joueurs: NOMS.map((nom) => ({ nom, couleur: 'x' })) }, aleaGraine(2)),
    { tour: 5, phase: 'principal', actif: 0, placement: null, des: [1, 2] });
  donner(e, 1, { betail: 1, cereales: 1, minerais: 1 });
  const f = ok(e, { type: 'finTour', joueur: 0 });
  assert.deepEqual([f.phase, f.actif, f.tour], ['lancer', 1, 6]);
});

test('bots à 6 : parties finies, sans incident, avec des tours jumelés ; la vue cache toujours les mains', () => {
  let speciales = 0;
  for (let g = 0; g < 4; g++) {
    const alea = aleaGraine(g);
    let e = grande(5 + (g % 2), g);
    const compteur = {};
    while (e.phase !== 'fin') {
      const j = L.joueursAttendus(e)[0];
      if (e.phase === 'construction') assert.ok(L.tourJumeleUtile(e, j));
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
