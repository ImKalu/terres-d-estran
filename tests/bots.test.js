import test from 'node:test';
import { enCours, partie, donner, poser, assert, aleaGraine, anomalies, L } from './aides.js';
import { vue } from '../src/moteur/moteur.js';
import { decider } from '../src/bots/bot.js';
import { jouerBot, MAX_ACTIONS_PAR_TOUR } from '../src/bots/pilote.js';
import { estimerMains } from '../src/bots/suivi.js';
import { simuler } from './simulation.mjs';

const NIV = ['debutant', 'moyen', 'fort'];

test('un bot en erreur, illégal ou trop bavard finit toujours son tour', () => {
  const saboteurs = [
    () => { throw new Error('panne'); },
    () => null,
    () => ({ type: 'finTour', joueur: 2 }),
    (v, j) => ({ type: 'construireVille', joueur: j, sommet: 999 }),
    // Boucle d'offres sans fin, que seule la borne d'actions peut arrêter.
    (v, j) => (v.phase === 'principal' && v.joueurs[j].nbCartes > 0
      ? { type: 'proposerEchange', joueur: j, donne: { bois: 1 }, recoit: { terre: 1 } } : null),
  ];
  for (const saboteur of saboteurs) {
    let e = partie(3, 11);
    const alea = aleaGraine(4);
    const compteur = {};
    let actions = 0;
    while (e.tour < 30 && e.phase !== 'fin') {
      e = jouerBot(e, L.joueursAttendus(e)[0], 'fort', alea, compteur, saboteur).etat;
      assert.deepEqual(anomalies(e), []);
      assert.ok(++actions < 30 * (MAX_ACTIONS_PAR_TOUR + 10), 'aucun blocage');
    }
  }
});

test('un bot ne reçoit que la vue filtrée', () => {
  let recu;
  const e = partie(3, 2);
  jouerBot(e, e.actif, 'fort', aleaGraine(1), {}, (v, j, n, a) => { recu = v; return decider(v, j, n, a); });
  assert.equal(recu.pioche, null);
  for (const p of recu.joueurs) {
    if (p.id !== e.actif) { assert.equal(p.ressources, undefined); assert.equal(p.dev, undefined); }
  }
  assert.ok(!JSON.stringify(recu).includes('humain'));
});

test('au plus une offre par tour et par bot, jamais la même deux fois de suite', () => {
  let offres = 0;
  for (let g = 0; g < 12; g++) {
    const { etat } = simuler({ niveaux: ['fort', 'moyen', 'debutant'], graine: 700 + g });
    const parTour = new Map();
    const derniere = {};
    for (const ev of etat.journal.filter((x) => x.t === 'offre')) {
      offres += 1;
      assert.equal(ev.cibles.length, 2, 'l’offre s’adresse à toute la table');
      parTour.set(ev.tour, (parTour.get(ev.tour) || 0) + 1);
      const s = JSON.stringify([ev.donne, ev.recoit]);
      assert.notEqual(derniere[ev.j], s, 'même offre répétée');
      derniere[ev.j] = s;
    }
    assert.ok([...parTour.values()].every((n) => n === 1));
  }
  assert.ok(offres > 20, 'les bots proposent bien des échanges');
});

test('un bot refuse d’aider un joueur tout proche de la victoire', () => {
  for (const niveau of NIV) {
    const e = enCours();
    let pts = 0;
    for (const s of L.topo(e).sommets) {
      if (pts >= 9) break;
      if (!L.distanceRespectee(e, s.id)) continue;
      const t = pts <= 7 && e.joueurs[0].pieces.ville ? 'ville' : 'colonie';
      poser(e, 0, s.id, t); pts += t === 'ville' ? 2 : 1;
    }
    donner(e, 0, { minerais: 3 }); donner(e, 1, { bois: 3 });
    Object.assign(e, { phase: 'echange', offre: { de: 0, donne: { minerais: 3 }, recoit: { bois: 1 }, cibles: [1], reponses: {} } });
    assert.equal(decider(vue(e, 1), 1, niveau, aleaGraine(1)).accepte, false);
  }
});

test('un bot ne conclut jamais avec un joueur tout proche de la victoire', () => {
  const e = enCours(4);
  let pts = 0;
  for (const s of L.topo(e).sommets) {
    if (pts >= 9) break;
    if (!L.distanceRespectee(e, s.id)) continue;
    const t = pts <= 7 && e.joueurs[0].pieces.ville ? 'ville' : 'colonie';
    poser(e, 0, s.id, t); pts += t === 'ville' ? 2 : 1;
  }
  const offre = (reponses) => ({ de: 1, donne: { bois: 1 }, recoit: { terre: 1 }, cibles: [0, 2, 3], reponses });
  Object.assign(e, { phase: 'echange', actif: 1, offre: offre({ 0: true, 2: false, 3: false }) });
  assert.equal(decider(vue(e, 1), 1, 'fort', aleaGraine(1)).type, 'annulerEchange');
  e.offre = offre({ 0: true, 2: true, 3: false });
  assert.equal(decider(vue(e, 1), 1, 'fort', aleaGraine(1)).avec, 2);
});

test('le suivi des cartes reste cohérent avec les nombres visibles', () => {
  for (let g = 0; g < 6; g++) {
    const { etat } = simuler({ niveaux: ['fort', 'fort', 'fort', 'fort'], graine: 40 + g });
    const v = vue(etat, 0);
    estimerMains(v).forEach((m, k) => {
      const total = Object.values(m).reduce((s, x) => s + x, 0);
      assert.ok(Math.abs(total - v.joueurs[k].nbCartes) < 1e-6);
      assert.ok(Object.values(m).every((x) => x >= 0));
    });
  }
});

for (const nb of [3, 4]) {
  test(`30 parties complètes à ${nb} joueurs : ni erreur, ni blocage, ni carte perdue`, () => {
    for (let g = 0; g < 30; g++) {
      const r = simuler({ niveaux: Array.from({ length: nb }, (_, i) => NIV[(g + i) % 3]), objectif: 10 + (g % 6), graine: g });
      assert.ok(r.finie);
      assert.deepEqual(r.incidents, []);
      assert.deepEqual(r.anomalies, []);
    }
  });
}
