import test from 'node:test';
import {
  partie, enCours, donner, poser, poserRoutes, ok, refuse, des, chemin, L, assert, taille0,
} from './aides.js';
import { statistiques } from '../src/moteur/statistiques.js';

test('mise en place : ordre du tour, ordre inverse, ressources de la 2e colonie', () => {
  let e = partie(4, 5);
  const ordre = [];
  while (e.tour === 0) {
    const j = e.actif;
    ordre.push(j);
    const deuxieme = ordre.length > 4;
    const s = L.sommetsColonie(e, j)[0];
    refuse(e, { type: 'construireRoute', joueur: j, arete: 0 });
    e = ok(e, { type: 'construireColonie', joueur: j, sommet: s });
    const attendu = deuxieme
      ? L.topo(e).sommets[s].hexes.filter((h) => e.plateau.terrains[h] !== 'desert').length : 0;
    assert.equal(taille0(e, j), attendu);
    const libres = L.aretesRoute(e, j);
    assert.ok(libres.every((a) => L.topo(e).sommets[s].aretes.includes(a)), 'route collée à la colonie posée');
    const ailleurs = L.topo(e).aretes.find((a) => !L.topo(e).sommets[s].aretes.includes(a.id)).id;
    refuse(e, { type: 'construireRoute', joueur: j, arete: ailleurs });
    e = ok(e, { type: 'construireRoute', joueur: j, arete: libres[0] });
  }
  const p = e.premier;
  const sens = [0, 1, 2, 3].map((i) => (p + i) % 4);
  assert.deepEqual(ordre, [...sens, ...[...sens].reverse()]);
  assert.equal(e.actif, p);
  assert.equal(e.phase, 'lancer');
});

test('production : 1 par colonie, 2 par ville, rien sous le voleur', () => {
  const e = enCours();
  const h = L.topo(e).hexes.find((x) => e.plateau.jetons[x.id] === 8);
  const r = e.plateau.terrains[h.id];
  poser(e, 0, h.sommets[0]);
  poser(e, 1, h.sommets[2], 'ville');
  e.phase = 'lancer';
  const f = ok(e, { type: 'lancer', joueur: 0 }, des(4, 4));
  assert.ok(f.joueurs[0].ressources[r] >= 1);
  assert.ok(f.joueurs[1].ressources[r] >= 2);
  assert.deepEqual(L.productionDue(e, 8)[1][r] >= 2, true);
  e.voleur = h.id;
  const due = L.productionDue(e, 8);
  const g = ok(e, { type: 'lancer', joueur: 0 }, des(4, 4));
  assert.equal(g.joueurs[0].ressources[r], due[0]?.[r] ?? 0);
  assert.equal(due[0]?.[r] ?? 0, (L.productionDue({ ...e, voleur: -1 }, 8)[0][r]) - 1);
});

// Deux joueurs sur la même tuile, banque presque vide.
function penurie(reste, aDeux) {
  const e = enCours();
  const h = L.topo(e).hexes.find((x) => e.plateau.jetons[x.id] === 8);
  const r = e.plateau.terrains[h.id];
  // On neutralise l'autre tuile de même numéro pour isoler le cas.
  const autre = L.topo(e).hexes.find((x) => x.id !== h.id && e.plateau.jetons[x.id] === 8);
  e.voleur = autre.id;
  poser(e, 0, h.sommets[0], 'ville');
  if (aDeux) poser(e, 1, h.sommets[2]);
  donner(e, 2, { [r]: 19 - reste });
  e.phase = 'lancer';
  return { e: ok(e, { type: 'lancer', joueur: 0 }, des(4, 4)), r };
}

test('pénurie de banque : plusieurs joueurs concernés, personne ne reçoit', () => {
  const { e, r } = penurie(2, true); // demande 3, reste 2
  assert.equal(e.joueurs[0].ressources[r], 0);
  assert.equal(e.joueurs[1].ressources[r], 0);
  assert.equal(e.banque[r], 2);
  assert.deepEqual(e.journal.at(-1).manque, [r]);
});
test('pénurie de banque : un seul joueur concerné, il prend le reste', () => {
  const { e, r } = penurie(1, false); // demande 2, reste 1
  assert.equal(e.joueurs[0].ressources[r], 1);
  assert.equal(e.banque[r], 0);
});
test('banque juste suffisante : tout le monde est servi', () => {
  const { e, r } = penurie(3, true);
  assert.equal(e.joueurs[0].ressources[r], 2);
  assert.equal(e.joueurs[1].ressources[r], 1);
  assert.equal(e.banque[r], 0);
});
test('pénurie : les autres ressources sont distribuées normalement', () => {
  const e = enCours();
  const [h1, h2] = L.topo(e).hexes.filter((x) => e.plateau.jetons[x.id] !== null
    && e.plateau.terrains[x.id] === 'bois').slice(0, 1).concat(
    L.topo(e).hexes.filter((x) => e.plateau.terrains[x.id] === 'betail').slice(0, 1));
  e.plateau.jetons = e.plateau.jetons.map((x, i) => (i === h1.id || i === h2.id ? 9 : x === 9 ? 10 : x));
  const libres = (h) => h.sommets.find((s) => L.distanceRespectee(e, s));
  poser(e, 0, libres(h1)); poser(e, 1, libres(h1)); poser(e, 2, libres(h2));
  donner(e, 2, { bois: 19 });
  e.phase = 'lancer';
  const f = ok(e, { type: 'lancer', joueur: 0 }, des(4, 5));
  assert.equal(f.joueurs[0].ressources.bois, 0);
  assert.ok(f.joueurs[2].ressources.betail >= 1);
});

test('7 : pas de production, défausse de la moitié arrondie à l’inférieur au-delà de 7 cartes', () => {
  const e = enCours();
  donner(e, 0, { bois: 7 });
  donner(e, 1, { terre: 9 });
  donner(e, 2, { betail: 8 });
  e.phase = 'lancer';
  let f = ok(e, { type: 'lancer', joueur: 0 }, des(3, 4));
  assert.equal(f.phase, 'defausse');
  assert.deepEqual(f.defausses, { 1: 4, 2: 4 });
  assert.deepEqual(L.joueursAttendus(f), [1, 2]);
  refuse(f, { type: 'deplacerVoleur', joueur: 0, hex: 0 });
  refuse(f, { type: 'defausser', joueur: 0, cartes: { bois: 3 } });
  refuse(f, { type: 'defausser', joueur: 1, cartes: { terre: 3 } }, /exactement 4/);
  refuse(f, { type: 'defausser', joueur: 1, cartes: { terre: 3, bois: 1 } });
  refuse(f, { type: 'defausser', joueur: 1, cartes: { terre: 5, bois: -1 } });
  f = ok(f, { type: 'defausser', joueur: 2, cartes: { betail: 4 } });
  f = ok(f, { type: 'defausser', joueur: 1, cartes: { terre: 4 } });
  assert.equal(f.phase, 'voleur');
});

test('voleur : déplacement obligatoire, vol automatique, choix de la victime', () => {
  const e = enCours();
  const t = L.topo(e);
  const h = t.hexes.find((x) => x.id !== e.voleur);
  Object.assign(e, { phase: 'voleur', phaseRetour: 'principal' });
  refuse(e, { type: 'deplacerVoleur', joueur: 0, hex: e.voleur }, /autre tuile/);
  refuse(e, { type: 'finTour', joueur: 0 });
  poser(e, 1, h.sommets[0]);
  let f = ok(e, { type: 'deplacerVoleur', joueur: 0, hex: h.id });
  assert.equal(f.phase, 'principal', 'victime sans carte : rien à voler');
  donner(e, 1, { bois: 1 });
  f = ok(e, { type: 'deplacerVoleur', joueur: 0, hex: h.id });
  assert.equal(f.joueurs[0].ressources.bois, 1);
  assert.equal(f.joueurs[1].ressources.bois, 0);
  poser(e, 2, h.sommets[2]);
  donner(e, 2, { terre: 1 });
  f = ok(e, { type: 'deplacerVoleur', joueur: 0, hex: h.id });
  assert.equal(f.phase, 'vol');
  refuse(f, { type: 'voler', joueur: 0, cible: 0 });
  f = ok(f, { type: 'voler', joueur: 0, cible: 2 });
  assert.equal(f.joueurs[0].ressources.terre, 1);
  assert.equal(f.phase, 'principal');
});

test('règle de distance : 2 arêtes, quel que soit le propriétaire', () => {
  const e = enCours();
  const { sommets, aretes } = chemin(e, 0, 4);
  poserRoutes(e, 0, aretes);
  donner(e, 0, { bois: 3, terre: 3, betail: 3, cereales: 3 });
  poser(e, 1, sommets[0]);
  refuse(e, { type: 'construireColonie', joueur: 0, sommet: sommets[0] });
  refuse(e, { type: 'construireColonie', joueur: 0, sommet: sommets[1] });
  let f = ok(e, { type: 'construireColonie', joueur: 0, sommet: sommets[2] });
  refuse(f, { type: 'construireColonie', joueur: 0, sommet: sommets[3] });
  f = ok(f, { type: 'construireColonie', joueur: 0, sommet: sommets[4] });
  assert.equal(L.pointsPublics(f, 0), 2);
});

test('colonie : doit toucher une de mes routes et être payée', () => {
  const e = enCours();
  const { sommets, aretes } = chemin(e, 10, 2);
  refuse(e, { type: 'construireColonie', joueur: 0, sommet: sommets[2] }, /insuffisantes/);
  donner(e, 0, { bois: 1, terre: 1, betail: 1, cereales: 1 });
  refuse(e, { type: 'construireColonie', joueur: 0, sommet: sommets[2] }, /interdit/);
  poserRoutes(e, 1, aretes);
  refuse(e, { type: 'construireColonie', joueur: 0, sommet: sommets[2] }, /interdit/);
});

test('route : prolonge mon réseau, ne traverse pas un bâtiment adverse', () => {
  const e = enCours();
  const { sommets, aretes } = chemin(e, 0, 3);
  donner(e, 0, { bois: 2, terre: 2 });
  refuse(e, { type: 'construireRoute', joueur: 0, arete: aretes[1] });
  poserRoutes(e, 0, [aretes[0]]);
  ok(e, { type: 'construireRoute', joueur: 0, arete: aretes[1] });
  poser(e, 1, sommets[1]);
  refuse(e, { type: 'construireRoute', joueur: 0, arete: aretes[1] }, /interdit/);
  refuse(e, { type: 'construireRoute', joueur: 0, arete: aretes[0] }, /interdit/);
});

test('ville : remplace une colonie à moi, qui revient en réserve', () => {
  const e = enCours();
  poser(e, 0, 0);
  poser(e, 1, 20);
  donner(e, 0, { minerais: 6, cereales: 4 });
  refuse(e, { type: 'construireVille', joueur: 0, sommet: 20 });
  refuse(e, { type: 'construireVille', joueur: 0, sommet: 5 });
  const f = ok(e, { type: 'construireVille', joueur: 0, sommet: 0 });
  assert.deepEqual(f.joueurs[0].pieces, { route: 15, colonie: 5, ville: 3 });
  assert.equal(L.pointsPublics(f, 0), 2);
  refuse(f, { type: 'construireVille', joueur: 0, sommet: 0 });
});

test('réserves épuisées : routes, colonies, villes', () => {
  const e = enCours();
  const { sommets, aretes } = chemin(e, 0, 2);
  poser(e, 0, 40);
  poserRoutes(e, 0, [aretes[0]]);
  donner(e, 0, { bois: 5, terre: 5, betail: 5, cereales: 5, minerais: 5 });
  e.joueurs[0].pieces = { route: 0, colonie: 0, ville: 0 };
  const r = (a, m) => { const x = refuse(e, a); assert.match(x.erreur, m); };
  r({ type: 'construireRoute', joueur: 0, arete: aretes[1] }, /plus de route/);
  r({ type: 'construireColonie', joueur: 0, sommet: sommets[1] }, /plus de colonie/);
  r({ type: 'construireVille', joueur: 0, sommet: 40 }, /plus de ville/);
});

test('ports : 4:1 par défaut, 3:1 générique, 2:1 spécialisé, colonie ou ville requise', () => {
  const e = enCours();
  const t = L.topo(e);
  const bois = e.plateau.ports.find((p) => p.type === 'bois');
  const boutsBois = [t.aretes[bois.arete].a, t.aretes[bois.arete].b];
  // Un sommet de port générique à distance réglementaire du port de bois.
  const sommetGenerique = e.plateau.ports.filter((p) => p.type === 'generique')
    .flatMap((p) => [t.aretes[p.arete].a, t.aretes[p.arete].b])
    .find((s) => !t.sommets[s].voisins.some((v) => boutsBois.includes(v)));
  donner(e, 0, { bois: 8, terre: 8 });
  assert.equal(L.tauxBanque(e, 0).bois, 4);
  let f = ok(e, { type: 'echangerBanque', joueur: 0, donne: 'bois', recoit: 'minerais' });
  assert.deepEqual([f.joueurs[0].ressources.bois, f.joueurs[0].ressources.minerais], [4, 1]);

  poserRoutes(e, 0, [bois.arete]); // une route sur le port ne suffit pas
  assert.equal(L.tauxBanque(e, 0).bois, 4);
  poser(e, 1, t.aretes[bois.arete].a); // le port d'un autre non plus
  assert.equal(L.tauxBanque(e, 0).bois, 4);
  assert.equal(L.tauxBanque(e, 1).bois, 2);
  assert.equal(L.tauxBanque(e, 1).terre, 4, 'un port spécialisé ne vaut que pour sa ressource');

  poser(e, 0, sommetGenerique, 'ville');
  assert.deepEqual(L.tauxBanque(e, 0), { bois: 3, terre: 3, betail: 3, cereales: 3, minerais: 3 });
  f = ok(e, { type: 'echangerBanque', joueur: 0, donne: 'terre', recoit: 'minerais' });
  assert.equal(f.joueurs[0].ressources.terre, 5);
  delete e.batiments[t.aretes[bois.arete].a];
  e.joueurs[1].pieces.colonie += 1;
  poser(e, 0, t.aretes[bois.arete].b);
  assert.equal(L.tauxBanque(e, 0).bois, 2, 'le meilleur taux l’emporte');
  f = ok(e, { type: 'echangerBanque', joueur: 0, donne: 'bois', recoit: 'cereales' });
  assert.equal(f.joueurs[0].ressources.bois, 6);
});

test('échange avec la banque : refus', () => {
  const e = enCours();
  donner(e, 0, { bois: 3 });
  refuse(e, { type: 'echangerBanque', joueur: 0, donne: 'bois', recoit: 'terre' }, /4 cartes/);
  donner(e, 0, { bois: 5 });
  refuse(e, { type: 'echangerBanque', joueur: 0, donne: 'bois', recoit: 'bois' });
  refuse(e, { type: 'echangerBanque', joueur: 0, donne: 'bois', recoit: 'or' });
  donner(e, 1, { terre: 19 });
  refuse(e, { type: 'echangerBanque', joueur: 0, donne: 'bois', recoit: 'terre' }, /banque/);
  e.phase = 'lancer';
  refuse(e, { type: 'echangerBanque', joueur: 0, donne: 'bois', recoit: 'minerais' });
});

test('échange entre joueurs : parcours complet', () => {
  const e = enCours(4);
  donner(e, 0, { bois: 2 });
  donner(e, 1, { terre: 1 });
  donner(e, 2, { terre: 1 });
  let f = ok(e, { type: 'proposerEchange', joueur: 0, donne: { bois: 2 }, recoit: { terre: 1 } });
  assert.deepEqual(L.joueursAttendus(f), [1, 2, 3]);
  refuse(f, { type: 'finTour', joueur: 0 });
  refuse(f, { type: 'conclureEchange', joueur: 0, avec: 1 }, /pas accepté/);
  refuse(f, { type: 'repondreEchange', joueur: 3, accepte: true }, /pas les cartes/);
  f = ok(f, { type: 'repondreEchange', joueur: 3, accepte: false });
  f = ok(f, { type: 'repondreEchange', joueur: 1, accepte: true });
  refuse(f, { type: 'repondreEchange', joueur: 1, accepte: false }, /déjà/);
  f = ok(f, { type: 'repondreEchange', joueur: 2, accepte: true });
  assert.deepEqual(L.joueursAttendus(f), [0]);
  refuse(f, { type: 'conclureEchange', joueur: 1, avec: 2 });
  f = ok(f, { type: 'conclureEchange', joueur: 0, avec: 2 });
  assert.deepEqual([f.joueurs[0].ressources.terre, f.joueurs[2].ressources.bois], [1, 2]);
  assert.equal(f.joueurs[1].ressources.terre, 1);
  assert.equal(f.phase, 'principal');
});

test('échange entre joueurs : interdictions et refus général', () => {
  const e = enCours();
  donner(e, 0, { bois: 2 });
  const offre = (x) => ({ type: 'proposerEchange', joueur: 0, donne: { bois: 1 }, recoit: { terre: 1 }, ...x });
  refuse(e, offre({ recoit: {} }), /dons/);
  refuse(e, offre({ donne: {} }), /dons/);
  refuse(e, offre({ recoit: { bois: 1 } }), /même ressource/);
  refuse(e, offre({ donne: { bois: 3 } }), /pas ces cartes/);
  refuse(e, offre({ donne: { bois: 0.5 } }));
  refuse(e, offre({ cibles: [0] }));
  refuse(e, offre({ joueur: 1 }), /pas ton tour/);
  let f = ok(e, offre({ cibles: [2] }));
  refuse(f, { type: 'repondreEchange', joueur: 1, accepte: false }, /concerne pas/);
  assert.equal(ok(f, { type: 'annulerEchange', joueur: 0 }).phase, 'principal');
  f = ok(f, { type: 'repondreEchange', joueur: 2, accepte: false });
  assert.equal(f.phase, 'principal');
  assert.equal(f.offre, null);
  refuse({ ...e, phase: 'lancer' }, offre({}));
});

test('tour : lancer obligatoire et unique, puis joueur suivant', () => {
  const e = enCours();
  e.phase = 'lancer';
  refuse(e, { type: 'finTour', joueur: 0 });
  refuse(e, { type: 'lancer', joueur: 1 }, /pas ton tour/);
  let f = ok(e, { type: 'lancer', joueur: 0 }, des(1, 2));
  refuse(f, { type: 'lancer', joueur: 0 });
  f = ok(f, { type: 'finTour', joueur: 0 });
  assert.equal(f.actif, 1);
  assert.equal(f.phase, 'lancer');
});

test('actions malformées : toujours refusées, jamais d’exception', () => {
  const e = enCours();
  for (const a of [null, 3, {}, { type: 'toString', joueur: 0 }, { type: 'constructor', joueur: 0 },
    { type: 'finTour' }, { type: 'finTour', joueur: '0' }, { type: 'finTour', joueur: 9 },
    { type: 'construireRoute', joueur: 0 }, { type: 'proposerEchange', joueur: 0 },
    { type: 'jouerInnovation', joueur: 0 }, { type: 'jouerMonopole', joueur: 0, ressource: '__proto__' }]) {
    refuse(e, a ?? null);
  }
});

test('statistiques : totaux des dés et cartes bloquées par le voleur', () => {
  const e = enCours();
  const h = L.topo(e).hexes.find((x) => e.plateau.jetons[x.id] === 8);
  const r = e.plateau.terrains[h.id];
  poser(e, 0, h.sommets[0]);
  poser(e, 1, h.sommets[2], 'ville');
  e.voleur = h.id;
  e.phase = 'lancer';
  const f = ok(e, { type: 'lancer', joueur: 0 }, des(4, 4));
  const ev = f.journal.at(-1);
  assert.equal(ev.bloque[0][r], 1);
  assert.equal(ev.bloque[1][r], 2);
  const s = statistiques(f.journal, 3);
  assert.equal(s.lancers[8], 1);
  assert.equal(s.total, 1);
  assert.deepEqual([s.joueurs[0].blocages, s.joueurs[0].cartesPerdues], [1, 1]);
  assert.deepEqual([s.joueurs[1].blocages, s.joueurs[1].cartesPerdues], [1, 2]);
  assert.deepEqual([s.joueurs[2].blocages, s.joueurs[2].cartesPerdues], [0, 0]);
  // Sans le voleur sur la tuile, rien n'est compté comme bloqué.
  e.voleur = e.plateau.terrains.indexOf('desert');
  assert.deepEqual(ok(e, { type: 'lancer', joueur: 0 }, des(4, 4)).journal.at(-1).bloque, {});
  // Une ancienne sauvegarde sans ce champ reste lisible.
  const ancien = f.journal.map(({ bloque, ...reste }) => reste);
  assert.equal(statistiques(ancien, 3).joueurs[1].blocages, 0);
});
