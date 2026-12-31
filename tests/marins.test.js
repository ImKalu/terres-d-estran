import test from 'node:test';
import { L, aleaGraine, assert, ok, refuse, donner, donnerDev, poser, poserRoutes, NOMS, des, anomalies } from './aides.js';
import { creerPartie, vue } from '../src/moteur/moteur.js';
import { SCENARIOS, scenarioPour } from '../src/plateau/base.js';
import { genererPlateau, topologieDe, estRouge } from '../src/plateau/generation.js';
import { jouerBot } from '../src/bots/pilote.js';
import { accessibles } from '../src/bots/evaluation.js';

const compter = (l) => l.reduce((m, x) => ({ ...m, [x]: (m[x] || 0) + 1 }), {});
const creer = (n, graine = 1, objectif = 14) => creerPartie(
  { joueurs: [...NOMS, 'Eve', 'Fay'].slice(0, n).map((nom, i) => ({ nom, couleur: String(i) })), objectif, marins: true }, aleaGraine(graine));
// Partie en phase principale, joueur 0 actif, plateau vide, mains vides.
const enCours = (n = 4, graine = 1) => Object.assign(creer(n, graine), { tour: 5, phase: 'principal', actif: 0, premier: 0, placement: null, des: [1, 2] });
const poserBateaux = (e, j, aretes, tour = 1) => { for (const a of aretes) { e.routes[a] = j; e.bateaux[a] = tour; e.joueurs[j].pieces.bateau -= 1; } };
const bout = (t, a, s) => (t.aretes[a].a === s ? t.aretes[a].b : t.aretes[a].a);
// Un trajet de bateaux entre un port d'attache de l'île principale et une petite île.
function traversee(e, j = 0) {
  const t = L.topo(e);
  for (const s of t.sommets.filter((x) => L.ileDe(e, x.id) === 0 && x.hexes.length < 4)) {
    const essai = { ...e, batiments: { ...e.batiments, [s.id]: { j, t: 'colonie' } } };
    if (!L.distanceRespectee(e, s.id)) continue;
    for (const [v, etapes] of accessibles(essai, j, 4)) {
      if (L.ileDe(e, v) > 0 && etapes.length && etapes.every((x) => x.objet === 'bateau') && L.distanceRespectee(essai, v)) return { depart: s.id, arrivee: v, aretes: etapes.map((x) => x.arete) };
    }
  }
  throw new Error('aucune traversée');
}

test('archipels : nombre d’îles, tailles, mer et matériel de chaque format', () => {
  const attendu = {
    marins3g: { iles: { 0: 19, 1: 2, 2: 4, 3: 2 }, mer: 17, ports: 9, or: 2 },
    marins3: { iles: { 0: 14, 1: 2, 2: 4, 3: 2 }, mer: 15, ports: 8, or: 2 },
    marins4: { iles: { 0: 19, 1: 2, 2: 5, 3: 2 }, mer: 16, ports: 9, or: 2 },
    marins6: { iles: { 0: 30, 1: 3, 2: 3, 3: 1, 4: 1, 5: 1, 6: 1 }, mer: 18, ports: 11, or: 3 },
  };
  assert.deepEqual([2, 3, 4, 5, 6, 7].map((n) => scenarioPour(n, true)), [undefined, 'marins3g', 'marins4', 'marins6', 'marins6', undefined]);
  for (const [id, a] of Object.entries(attendu)) {
    const sc = SCENARIOS[id];
    const t = topologieDe(id);
    const { '-1': mer, ...iles } = compter(t.hexes.map((h) => h.ile));
    assert.deepEqual(iles, a.iles, id);
    assert.equal(mer, a.mer, id);
    // Chaque île est d'un seul tenant, et aucune n'en touche une autre.
    for (const i of Object.keys(iles).map(Number)) {
      const siennes = t.hexes.filter((h) => h.ile === i);
      const vues = new Set([siennes[0].id]);
      for (const h of vues) for (const v of t.hexes[h].voisins) if (t.hexes[v].ile === i) vues.add(v);
      assert.equal(vues.size, siennes.length, `${id} île ${i} d’un seul tenant`);
      for (const h of siennes) for (const v of h.voisins) assert.ok([i, -1].includes(t.hexes[v].ile), `${id} île ${i} isolée`);
    }
    assert.deepEqual([sc.objectif.defaut, sc.prime, sc.pieces.bateau, sc.ilots.terrains.or], [14, 2, 15, a.or]);
    for (let g = 0; g < 60; g++) {
      const p = genererPlateau(sc, aleaGraine(g));
      const zone = (f) => t.hexes.filter((h) => f(h.ile)).map((h) => h.id);
      const trier = (l) => l.filter((x) => x !== null).sort((x, y) => x - y);
      assert.deepEqual(compter(zone((i) => i === 0).map((h) => p.terrains[h])), { ...sc.terrains });
      assert.deepEqual(compter(zone((i) => i > 0).map((h) => p.terrains[h])), { ...sc.ilots.terrains });
      assert.ok(zone((i) => i < 0).every((h) => p.terrains[h] === 'mer' && p.jetons[h] === null));
      assert.deepEqual(trier(zone((i) => i === 0).map((h) => p.jetons[h])), sc.jetons);
      assert.deepEqual(trier(zone((i) => i > 0).map((h) => p.jetons[h])), sc.ilots.jetons);
      for (const h of t.hexes) if (estRouge(p.jetons[h.id])) assert.ok(p.terrains[h.id] !== 'or' && !h.voisins.some((v) => estRouge(p.jetons[v])));
      assert.equal(p.ports.length, a.ports);
      assert.ok(p.ports.every((x) => t.aretes[x.arete].hexes.some((h) => t.hexes[h].ile === 0)), 'ports sur l’île principale');
    }
  }
});

test('départ : île principale seulement, route ou bateau, voleur et pirate en place', () => {
  for (const n of [3, 4, 5, 6]) {
    const e = creer(n, n);
    assert.equal(e.plateau.terrains[e.pirate], 'mer');
    assert.equal(e.plateau.terrains[e.voleur], 'desert');
    assert.deepEqual(Object.values(e.banque), Array(5).fill(n > 4 ? 24 : 19));
    assert.ok(L.sommetsColonie(e, e.actif).every((s) => L.ileDe(e, s) === 0));
    const j = e.actif;
    const petite = L.topo(e).sommets.find((s) => L.ileDe(e, s.id) > 0).id;
    refuse(e, { type: 'construireColonie', joueur: j, sommet: petite }, /interdit/);
    const cote = L.sommetsColonie(e, j).find((s) => L.topo(e).sommets[s].aretes.some((a) => L.bordDeMer(e, a)) && L.topo(e).sommets[s].aretes.some((a) => !L.bordDeMer(e, a)));
    const f = ok(e, { type: 'construireColonie', joueur: j, sommet: cote });
    assert.equal(f.phase, 'placementRoute');
    assert.ok(ok(f, { type: 'construireBateau', joueur: j, arete: L.aretesBateau(f, j)[0] }).phase === 'placementColonie');
    assert.ok(ok(f, { type: 'construireRoute', joueur: j, arete: L.aretesRoute(f, j)[0] }).phase === 'placementColonie');
  }
});

test('bateau : 1 bois et 1 bétail, en mer ou le long d’une côte, jamais dans les terres ni sur une route', () => {
  const e = enCours();
  const { depart, aretes } = traversee(e);
  poser(e, 0, depart);
  donner(e, 0, { bois: 3, betail: 2, terre: 2 });
  let f = ok(e, { type: 'construireBateau', joueur: 0, arete: aretes[0] });
  assert.deepEqual([f.joueurs[0].ressources.bois, f.joueurs[0].ressources.betail, f.joueurs[0].pieces.bateau, f.joueurs[0].pieces.route], [2, 1, 14, 15]);
  refuse(f, { type: 'construireRoute', joueur: 0, arete: aretes[0] }, /interdit/);
  const terre = L.topo(e).aretes.find((a) => !L.bordDeMer(e, a.id)).id;
  assert.ok(!L.aretesBateau(f, 0).includes(terre));
  const large = L.topo(e).aretes.find((a) => !L.bordDeTerre(e, a.id)).id;
  assert.ok(!L.aretesRoute(f, 0).includes(large));
  f = ok(f, { type: 'construireBateau', joueur: 0, arete: aretes[1] });
  refuse(f, { type: 'construireBateau', joueur: 0, arete: L.aretesBateau(f, 0)[0] }, /Ressources/);
  const base = creerPartie({ joueurs: NOMS.map((nom) => ({ nom, couleur: 'x' })) }, aleaGraine(1));
  Object.assign(base, { tour: 5, phase: 'principal', actif: 0, placement: null });
  refuse(base, { type: 'construireBateau', joueur: 0, arete: 0 }, /Pas de bateau/);
});

test('route et bateau ne se prolongent pas l’un l’autre sans colonie', () => {
  const e = enCours();
  const t = L.topo(e);
  const { depart, aretes } = traversee(e);
  poser(e, 0, depart);
  poserBateaux(e, 0, [aretes[0]]);
  const s = bout(t, aretes[0], depart);
  const suite = t.sommets[s].aretes.filter((a) => a !== aretes[0]);
  for (const a of suite) assert.ok(!L.aretesRoute(e, 0).includes(a), 'pas de route au bout d’un bateau');
  assert.ok(suite.some((a) => L.aretesBateau(e, 0).includes(a)));
});

test('route la plus longue : routes et bateaux s’additionnent à travers une colonie seulement', () => {
  const e = enCours();
  const t = L.topo(e);
  const { depart, aretes } = traversee(e);
  poserBateaux(e, 0, aretes);
  const route = t.sommets[depart].aretes.find((a) => a !== aretes[0] && L.bordDeTerre(e, a));
  poserRoutes(e, 0, [route]);
  donner(e, 0, { bois: 2, terre: 2, betail: 1, cereales: 1 });
  const suivante = t.sommets[bout(t, route, depart)].aretes.find((a) => a !== route && L.bordDeTerre(e, a));
  let f = ok(e, { type: 'construireRoute', joueur: 0, arete: suivante });
  assert.equal(f.joueurs[0].longueur, Math.max(aretes.length, 2), 'sans colonie, deux réseaux séparés');
  f = ok(f, { type: 'construireColonie', joueur: 0, sommet: depart });
  assert.equal(f.joueurs[0].longueur, aretes.length + 2);
});

test('déplacer un bateau : une fois par tour, le dernier d’une ligne ouverte, jamais celui du tour', () => {
  const e = enCours();
  const { depart, aretes } = traversee(e);
  poser(e, 0, depart);
  poserBateaux(e, 0, aretes);
  const dernier = aretes.at(-1);
  assert.deepEqual(L.bateauxMobiles(e, 0), [dernier]);
  const vers = L.destinationsBateau(e, 0, dernier)[0];
  let f = ok(e, { type: 'deplacerBateau', joueur: 0, de: dernier, vers });
  assert.deepEqual([f.routes[dernier], f.routes[vers], f.bateaux[vers], f.joueurs[0].pieces.bateau], [undefined, 0, 1, e.joueurs[0].pieces.bateau]);
  assert.deepEqual(L.bateauxMobiles(f, 0), []);
  refuse(f, { type: 'deplacerBateau', joueur: 0, de: vers, vers: dernier }, /Un seul/);
  refuse(e, { type: 'deplacerBateau', joueur: 0, de: aretes[0], vers }, aretes.length > 1 ? /ne peut pas bouger/ : undefined);
  // Construit ce tour-ci : il ne bouge pas.
  const neuf = structuredClone(e); neuf.bateaux[dernier] = neuf.tour;
  assert.deepEqual(L.bateauxMobiles(neuf, 0), []);
  // Relié à une colonie de chaque côté : la ligne est fermée.
  f = structuredClone(e);
  poser(f, 0, bout(L.topo(e), dernier, aretes.length > 1 ? L.topo(e).sommets.find((s) => s.aretes.includes(dernier) && s.aretes.includes(aretes.at(-2))).id : depart));
  assert.deepEqual(L.bateauxMobiles(f, 0), []);
  // Le pirate tout près l'immobilise.
  const g = structuredClone(e);
  g.pirate = L.topo(e).aretes[dernier].hexes.find((h) => e.plateau.terrains[h] === 'mer');
  assert.deepEqual(L.bateauxMobiles(g, 0), []);
});

test('petites îles : 2 points à la première colonie de chaque joueur sur chaque île, gardés en ville', () => {
  const e = enCours();
  const { depart, arrivee, aretes } = traversee(e);
  poser(e, 0, depart);
  poserBateaux(e, 0, aretes);
  donner(e, 0, { bois: 1, terre: 1, betail: 1, cereales: 3, minerais: 3 });
  let f = ok(e, { type: 'construireColonie', joueur: 0, sommet: arrivee });
  assert.deepEqual([L.pointsPublics(f, 0), L.pointsIles(f, 0)], [4, 2]);
  assert.equal(f.journal.findLast((ev) => ev.t === 'ile').points, 2);
  f = ok(f, { type: 'construireVille', joueur: 0, sommet: arrivee });
  assert.deepEqual([L.pointsPublics(f, 0), L.pointsIles(f, 0)], [5, 2]);
  // Une deuxième colonie sur la même île ne rapporte rien de plus ; un autre joueur y gagne les siens.
  const ile = L.ileDe(f, arrivee);
  const grandeIle = structuredClone(f);
  const libre = L.topo(f).sommets.find((s) => L.ileDe(f, s.id) === ile && L.distanceRespectee(f, s.id)).id;
  const voie = L.topo(f).sommets[libre].aretes[0];
  poserBateaux(grandeIle, 0, [voie]);
  donner(grandeIle, 0, { bois: 1, terre: 1, betail: 1, cereales: 1 });
  assert.equal(L.pointsIles(ok(grandeIle, { type: 'construireColonie', joueur: 0, sommet: libre }), 0), 2);
  const autre = structuredClone(f);
  autre.actif = 1;
  poserBateaux(autre, 1, [voie]);
  donner(autre, 1, { bois: 1, terre: 1, betail: 1, cereales: 1 });
  const g = ok(autre, { type: 'construireColonie', joueur: 1, sommet: libre });
  assert.deepEqual([L.pointsIles(g, 0), L.pointsIles(g, 1)], [2, 2]);
});

test('or : une carte au choix par colonie, deux par ville, chacun son tour, dans la limite de la banque', () => {
  const e = enCours();
  Object.assign(e, { phase: 'lancer', actif: 1 });
  const h = e.plateau.terrains.indexOf('or');
  const n = e.plateau.jetons[h];
  const [s1, , s3] = L.topo(e).hexes[h].sommets;
  poser(e, 0, s1, 'ville');
  poser(e, 2, s3);
  const lancer = (x) => ok(x, { type: 'lancer', joueur: 1 }, des(...[1, 2, 3, 4, 5, 6].flatMap((a) => (n - a >= 1 && n - a <= 6 ? [[a, n - a]] : []))[0]));
  let f = lancer(e);
  assert.deepEqual([f.phase, f.or, L.joueursAttendus(f)], ['or', [{ j: 2, n: 1 }, { j: 0, n: 2 }], [2]]);
  refuse(f, { type: 'choisirOr', joueur: 0, ressources: ['bois', 'bois'] }, /pas à toi/);
  refuse(f, { type: 'choisirOr', joueur: 2, ressources: ['bois', 'bois'] }, /Choisis 1/);
  refuse(f, { type: 'choisirOr', joueur: 2, ressources: ['or'] }, /invalides/);
  const avant = structuredClone(f.joueurs.map((p) => p.ressources));
  f = ok(f, { type: 'choisirOr', joueur: 2, ressources: ['minerais'] });
  f = ok(f, { type: 'choisirOr', joueur: 0, ressources: ['bois', 'cereales'] });
  assert.deepEqual([f.phase, f.actif, f.or], ['principal', 1, null]);
  assert.equal(f.joueurs[2].ressources.minerais, avant[2].minerais + 1);
  assert.equal(f.joueurs[0].ressources.bois, avant[0].bois + 1);
  const bloque = structuredClone(e); bloque.voleur = h;
  const b = lancer(bloque);
  assert.equal(b.phase, 'principal', 'le voleur bloque l’or');
  assert.equal(b.journal.findLast((ev) => ev.t === 'production').bloque[0].or, 2);
});

test('pirate : au choix avec le voleur sur un 7 ou un chevalier, vole un bateau voisin et barre le passage', () => {
  const e = enCours();
  const { depart, aretes } = traversee(e, 1);
  poser(e, 1, depart);
  poserBateaux(e, 1, aretes);
  donner(e, 1, { minerais: 1 });
  donnerDev(e, 0, 'chevalier');
  const mer = aretes.flatMap((a) => L.topo(e).aretes[a].hexes).find((h) => e.plateau.terrains[h] === 'mer' && h !== e.pirate);
  const f = ok(e, { type: 'jouerChevalier', joueur: 0 });
  assert.equal(f.phase, 'voleur');
  refuse(f, { type: 'deplacerPirate', joueur: 0, hex: f.pirate }, /autre case/);
  refuse(f, { type: 'deplacerPirate', joueur: 0, hex: e.plateau.terrains.findIndex((x) => x !== 'mer') }, /autre case/);
  refuse(f, { type: 'deplacerVoleur', joueur: 0, hex: mer }, /autre tuile/);
  let g = ok(f, { type: 'deplacerPirate', joueur: 0, hex: mer });
  assert.deepEqual([g.phase, g.pirate, g.voleur, g.joueurs[0].ressources.minerais, g.joueurs[1].ressources.minerais], ['principal', mer, e.voleur, 1, 0]);
  Object.assign(g, { actif: 1 });
  donner(g, 1, { bois: 5, betail: 5 });
  for (const a of L.topo(g).hexes[mer].aretes) assert.ok(!L.aretesBateau(g, 1).includes(a), 'aucun bateau au contact du pirate');
  g = ok(Object.assign(enCours(), { phase: 'lancer' }), { type: 'lancer', joueur: 0 }, des(3, 4));
  assert.equal(g.phase, 'voleur');
  assert.equal(ok(g, { type: 'deplacerPirate', joueur: 0, hex: L.hexesPirate(g)[0] }).phase, 'principal');
});

test('construction de routes : une route et un bateau, ou deux bateaux', () => {
  const e = enCours();
  const { depart, aretes } = traversee(e);
  poser(e, 0, depart);
  donnerDev(e, 0, 'routes');
  let f = ok(e, { type: 'jouerRoutes', joueur: 0 });
  f = ok(f, { type: 'construireBateau', joueur: 0, arete: aretes[0] });
  assert.equal(f.phase, 'routesGratuites');
  assert.equal(ok(f, { type: 'construireBateau', joueur: 0, arete: L.aretesBateau(f, 0)[0] }).phase, 'principal');
  const g = ok(f, { type: 'construireRoute', joueur: 0, arete: L.aretesRoute(f, 0)[0] });
  assert.deepEqual([g.phase, g.joueurs[0].pieces.route, g.joueurs[0].pieces.bateau], ['principal', 14, 14]);
});

test('tour jumelé en mer : bateaux construits et déplacés, or et pirate compris', () => {
  const e = enCours(6);
  const { depart, aretes } = traversee(e, 3);
  poser(e, 3, depart);
  poserBateaux(e, 3, aretes);
  let f = ok(e, { type: 'finTour', joueur: 0 });
  assert.deepEqual([f.phase, f.actif], ['construction', 3], 'un bateau à déplacer suffit');
  const de = aretes.at(-1);
  f = ok(f, { type: 'deplacerBateau', joueur: 3, de, vers: L.destinationsBateau(f, 3, de)[0] });
  assert.deepEqual([f.phase, f.actif], ['lancer', 1], 'plus rien à faire');
});

test('bots en mer, 3 à 6 joueurs : parties finies, contrôlées à chaque action, sans incident', () => {
  const vus = {};
  for (const n of [3, 4, 5, 6]) {
    for (let g = 0; g < 2; g++) {
      const alea = aleaGraine(40 + g);
      let e = creer(n, 40 + g);
      const compteur = {};
      while (e.phase !== 'fin') {
        const j = L.joueursAttendus(e)[0];
        const r = jouerBot(e, j, ['debutant', 'moyen', 'fort'][(j + g) % 3], alea, compteur);
        assert.equal(r.incident, null);
        e = r.etat;
        assert.deepEqual(anomalies(e), []);
      }
      for (const ev of e.journal) vus[ev.t] = (vus[ev.t] || 0) + 1;
      assert.ok(L.pointsTotaux(e, e.gagnant) >= 14);
      assert.equal(vue(e, 0).joueurs[1].ressources, undefined);
    }
  }
  for (const t of ['bateau', 'ile', 'or', 'pirate', 'voleur', 'jumele']) assert.ok(vus[t] > 0, `jamais vu : ${t}`);
});
