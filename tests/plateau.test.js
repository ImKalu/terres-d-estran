import test from 'node:test';
import { partie, L, aleaGraine, assert, NOMS } from './aides.js';
import { creerPartie } from '../src/moteur/moteur.js';
import { boucleCotes } from '../src/plateau/topologie.js';
import { SCENARIO_BASE } from '../src/plateau/base.js';
import { genererPlateau, topologieDe, estRouge } from '../src/plateau/generation.js';
import { aleaCrypto } from '../src/moteur/alea.js';

const topo = topologieDe('base');
const compter = (l) => l.reduce((m, x) => ({ ...m, [x]: (m[x] || 0) + 1 }), {});

test('géométrie : 19 tuiles, 54 sommets, 72 arêtes, 30 arêtes de côte', () => {
  assert.equal(topo.hexes.length, 19);
  assert.equal(topo.sommets.length, 54);
  assert.equal(topo.aretes.length, 72);
  const boucles = boucleCotes(topo, () => true);
  assert.equal(boucles.length, 1);
  assert.equal(boucles[0].length, 30);
  for (const s of topo.sommets) assert.ok(s.voisins.length === 2 || s.voisins.length === 3);
});

test('la côte est rangée dans l’ordre : deux arêtes successives se touchent', () => {
  const [b] = boucleCotes(topo, () => true);
  b.forEach((id, i) => {
    const x = topo.aretes[id];
    const y = topo.aretes[b[(i + 1) % b.length]];
    assert.ok([x.a, x.b].some((s) => s === y.a || s === y.b));
  });
});

test('500 plateaux : matériel exact, pas de 6/8 voisins, ports bien répartis', () => {
  const boucle = boucleCotes(topo, () => true)[0];
  const positions = new Set();
  for (let g = 0; g < 500; g++) {
    const p = genererPlateau(SCENARIO_BASE, aleaGraine(g));
    assert.deepEqual(compter(p.terrains), { ...SCENARIO_BASE.terrains });
    assert.deepEqual(p.jetons.filter((x) => x !== null).sort((a, b) => a - b), SCENARIO_BASE.jetons);
    assert.equal(p.jetons[p.terrains.indexOf('desert')], null);
    for (const h of topo.hexes) {
      if (estRouge(p.jetons[h.id])) assert.ok(!h.voisins.some((v) => estRouge(p.jetons[v])));
    }
    assert.deepEqual(compter(p.ports.map((x) => x.type)), { ...SCENARIO_BASE.ports });
    const sommets = p.ports.flatMap((x) => [topo.aretes[x.arete].a, topo.aretes[x.arete].b]);
    assert.equal(new Set(sommets).size, 18, 'aucun sommet partagé entre deux ports');
    const rangs = p.ports.map((x) => boucle.indexOf(x.arete)).sort((a, b) => a - b);
    assert.ok(rangs[0] >= 0);
    const ecarts = rangs.map((x, i) => (i + 1 < 9 ? rangs[i + 1] - x : rangs[0] + 30 - x));
    assert.ok(ecarts.every((x) => x >= 2 && x <= 5));
    assert.ok(!ecarts.some((x, i) => x === 2 && ecarts[(i + 1) % 9] === 2), 'jamais trois ports serrés');
    rangs.forEach((x) => positions.add(x));
  }
  assert.equal(positions.size, 30, 'toutes les positions de côte sortent un jour ou l’autre');
});

test('mise en place initiale de la partie', () => {
  const e = partie(4);
  assert.equal(e.pioche.length, 25);
  assert.equal(e.plateau.terrains[e.voleur], 'desert');
  assert.deepEqual(Object.values(e.banque), [19, 19, 19, 19, 19]);
  assert.deepEqual(e.joueurs[0].pieces, { route: 15, colonie: 5, ville: 4 });
  const premiers = new Set(Array.from({ length: 60 }, (_, g) => partie(4, g).premier));
  assert.equal(premiers.size, 4, 'le premier joueur est tiré au sort');
});

test('de 3 à 6 joueurs, objectif de 10 à 15 points', () => {
  const creer = (n, objectif) => creerPartie(
    { joueurs: [...NOMS, 'Eve', 'Fay', 'Gus'].slice(0, n).map((nom) => ({ nom, couleur: 'x' })), objectif }, aleaGraine(1));
  assert.throws(() => creer(2, 10));
  assert.throws(() => creer(7, 10));
  assert.deepEqual([3, 4, 5, 6].map((n) => creer(n, 10).scenario), ['base', 'base', 'grand', 'grand']);
  assert.throws(() => creer(3, 9));
  assert.throws(() => creer(3, 16));
  for (let but = 10; but <= 15; but++) assert.equal(creer(4, but).objectif, but);
});

test('les dés du jeu sont uniformes et indépendants (test du khi-deux sur 72 000 lancers)', () => {
  const alea = aleaCrypto();
  const cases = Array(36).fill(0);
  const N = 72000;
  for (let i = 0; i < N; i++) cases[alea.entier(6) * 6 + alea.entier(6)]++;
  const attendu = N / 36;
  const khi2 = cases.reduce((s, n) => s + (n - attendu) ** 2 / attendu, 0);
  assert.ok(khi2 < 80, `khi-deux = ${khi2}`); // 35 degrés de liberté, seuil ≈ 1 sur 50 000
});

test('les dés ne cherchent pas à respecter les statistiques : les écarts sont ceux du pur hasard', () => {
  // Un jeu qui « corrige » ses tirages donnerait un khi-deux par partie nettement sous 10,
  // et moins de répétitions que la normale.
  const alea = aleaCrypto();
  const chances = [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
  const [parties, lancers] = [6000, 70];
  let khi2 = 0;
  let repetitions = 0;
  for (let p = 0; p < parties; p++) {
    const n = Array(11).fill(0);
    let avant = null;
    for (let i = 0; i < lancers; i++) {
      const t = alea.entier(6) + alea.entier(6);
      n[t] += 1;
      if (t === avant) repetitions += 1;
      avant = t;
    }
    khi2 += n.reduce((s, k, i) => s + (k - (lancers * chances[i]) / 36) ** 2 / ((lancers * chances[i]) / 36), 0);
  }
  assert.ok(Math.abs(khi2 / parties - 10) < 0.35, `écart moyen ${khi2 / parties}`);
  assert.ok(Math.abs(repetitions / (parties * (lancers - 1)) - 0.11265) < 0.0035);
});
