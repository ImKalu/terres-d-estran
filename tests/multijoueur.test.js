import test from 'node:test';
import assert from 'node:assert/strict';
import { Salon, nouveauSalon } from '../src/serveur/salon.js';
import { aleaGraine } from '../src/moteur/alea.js';
import { partieChahutee } from './banc-multi.mjs';

const ouvrir = () => {
  const recus = {};
  const salon = new Salon(nouveauSalon('ABCD'), { alea: aleaGraine(1), sauver() {}, rythme: 0, delaiReleve: 1e6 });
  const entrer = (n, couleur = 'bleu') => { recus[n] = []; return salon.entrer({ jeton: `appareil-numero-${n}`, nom: n, couleur }, (m) => recus[n].push(m), () => {}); };
  const dire = (n, m) => salon.recevoir(`appareil-numero-${n}`, m);
  return { salon, recus, entrer, dire };
};

test('salon : couleurs distinctes, seul l’hôte règle et lance', () => {
  const { salon, entrer, dire } = ouvrir();
  for (const n of ['a', 'b', 'c', 'd', 'e', 'f']) assert.equal(entrer(n), null);
  assert.equal(entrer('g'), 'Ce salon est complet.');
  assert.equal(new Set(salon.d.places.map((p) => p.couleur)).size, 6);
  dire('b', { t: 'options', options: { marins: true } });
  dire('b', { t: 'commencer' });
  assert.equal(salon.d.options.marins, false);
  assert.equal(salon.d.etat, null);
  dire('a', { t: 'commencer' });
  assert.equal(salon.d.etat.joueurs.length, 6);
  assert.equal(entrer('h'), 'Cette partie a déjà commencé.');
  salon.arreter();
});

test('salon : une action répétée ne compte qu’une fois, personne ne joue pour un autre', () => {
  const { salon, entrer, dire, recus } = ouvrir();
  for (const n of ['a', 'b', 'c']) entrer(n);
  dire('a', { t: 'options', options: { joueurs: 3 } });
  dire('a', { t: 'commencer' });
  const noms = ['a', 'b', 'c'];
  const actif = salon.d.etat.actif;
  const intrus = noms[(actif + 1) % 3];
  const pose = (sommet) => ({ type: 'construireColonie', sommet, joueur: actif });
  dire(intrus, { t: 'action', id: 'x', action: pose(5) });
  assert.equal(recus[intrus].at(-1).t, 'refus');
  let s = 0;
  while (salon.d.etat.phase === 'placementColonie') { dire(noms[actif], { t: 'action', id: `y${s}`, action: pose(s) }); s += 1; }
  const n = salon.d.n;
  dire(noms[actif], { t: 'action', id: `y${s - 1}`, action: pose(s - 1) });
  assert.equal(salon.d.n, n);
  assert.equal(recus[noms[actif]].at(-1).t, 'etat');
  dire('a', { t: 'action', id: 'z', action: null });
  salon.arreter();
});

test('salon : la partie se finit malgré coupures, renvois et redémarrages', async () => {
  for (const o of [{ graine: 1, humains: 2, joueurs: 4 }, { graine: 2, humains: 5, joueurs: 6, marins: true, chaos: 0.08 }]) {
    assert.deepEqual((await partieChahutee(o)).fautes, []);
  }
});

test('salon : l’hôte seul arrête la partie, et une partie désertée attend', async () => {
  const { salon, entrer, dire, recus } = ouvrir();
  const attendre = () => new Promise((r) => { setTimeout(r, 40); });
  for (const n of ['a', 'b']) entrer(n);
  salon.delaiReleve = 1;
  dire('a', { t: 'commencer' });
  dire('b', { t: 'arreter' });
  assert.ok(salon.d.etat);
  for (const lien of [...salon.liens]) salon.sortir(lien[0], lien[1].envoyer);
  const { n } = salon.d;
  await attendre();
  assert.equal(salon.d.n, n);
  entrer('a');
  await attendre();
  dire('a', { t: 'arreter' });
  assert.equal(salon.d.etat, null);
  assert.ok(recus.a.some((m) => m.t === 'salon' && !m.enJeu));
  await attendre();
  dire('a', { t: 'commencer' });
  assert.ok(salon.d.etat);
  salon.arreter();
});

test('temps : un joueur immobile ne bloque personne, et rien n’est dépensé à sa place', async () => {
  const r = await partieChahutee({ graine: 5, humains: 3, joueurs: 6, chaos: 0, endormi: 1, temps: { tour: 2, jumele: 1, reponse: 1 } });
  assert.deepEqual(r.fautes, []);
  const { salon, entrer, dire } = ouvrir();
  salon.temps = { tour: 30, jumele: 10, reponse: 10 };
  for (const n of ['a', 'b', 'c']) entrer(n);
  dire('a', { t: 'options', options: { joueurs: 3 } });
  dire('a', { t: 'commencer' });
  while (salon.d.etat.tour < 6) await new Promise((r2) => { setTimeout(r2, 5); });
  salon.arreter();
  assert.ok(salon.d.etat.journal.every((ev) => ev.tour === 0 || !['route', 'colonie', 'ville', 'achatDev', 'banque', 'offre'].includes(ev.t)));
  assert.ok(salon.d.etat.journal.filter((ev) => ev.t === 'des').length >= 5);
});
