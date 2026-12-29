// Parties complètes entre bots, avec contrôle de cohérence après CHAQUE action.
// Usage : node outils/lancer.cjs simuler [parties par format]
// Les parties sont réparties sur plusieurs cœurs ; chaque graine donne toujours la même partie.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { creerPartie, anomalies } from '../src/moteur/moteur.js';
import { aleaGraine } from '../src/moteur/alea.js';
import * as L from '../src/moteur/lecture.js';
import { jouerBot } from '../src/bots/pilote.js';

export function simuler({ niveaux, objectif = 10, marins = false, graine, maxTours = 1500, controle = true }) {
  const alea = aleaGraine(graine);
  let e = creerPartie({ joueurs: niveaux.map((n, i) => ({ nom: `${n}-${i}`, couleur: String(i) })), objectif, marins }, alea);
  const compteur = {};
  const incidents = [];
  const pb = [];
  let actions = 0;
  let maxActions = 0;
  while (e.phase !== 'fin' && e.tour <= maxTours) {
    const j = L.joueursAttendus(e)[0];
    const r = jouerBot(e, j, niveaux[j], alea, compteur);
    if (r.incident) incidents.push(`graine ${graine}, tour ${e.tour} : ${r.incident}`);
    e = r.etat;
    actions += 1;
    maxActions = Math.max(maxActions, compteur.actions);
    if (controle) pb.push(...anomalies(e).map((x) => `graine ${graine}, tour ${e.tour} : ${x}`));
  }
  return { etat: e, incidents, anomalies: pb, actions, maxActions, finie: e.phase === 'fin' };
}

const NIV = ['debutant', 'moyen', 'fort'];

// Une tâche = une partie. Le résumé renvoyé est petit, pour circuler vite entre les fils.
function jouerTache({ groupe, controle, ...options }) {
  const r = simuler({ ...options, controle });
  const vols = Array(options.niveaux.length).fill(0);
  let entreBots = 0;
  for (const ev of r.etat.journal) {
    if (ev.t !== 'vol' || ev.j === 0) continue;
    vols[ev.cible] += 1;
    if (ev.cible !== 0) entreBots += 1;
  }
  const { gagnant, exAequo } = r.etat;
  return {
    groupe, finie: r.finie, incidents: r.incidents, anomalies: r.anomalies, tours: r.etat.tour,
    maxActions: r.maxActions, vols, entreBots, saturee: r.etat.journal.at(-1).t === 'saturation',
    vainqueur: gagnant === null ? null : options.niveaux[gagnant], exAequo: exAequo.length,
    jumeles: r.etat.journal.filter((ev) => ev.t === 'jumele').length, iles: r.etat.journal.filter((ev) => ev.t === 'ile').length,
    penuries: r.etat.journal.filter((ev) => ev.t === 'production' && ev.manque.length).length,
  };
}

export function jouerEnParallele(taches) {
  const nb = Math.max(1, Math.min(taches.length, os.availableParallelism() - 4));
  const lots = Array.from({ length: nb }, (_, i) => taches.filter((_t, k) => k % nb === i));
  return Promise.all(lots.map((lot) => new Promise((resoudre, rejeter) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { lot } });
    w.once('message', resoudre);
    w.once('error', rejeter);
  }))).then((x) => x.flat());
}

// Joueurs, points, et la variante Marins pour les derniers.
const FORMATS = [[3, 10], [4, 10], [3, 12], [4, 12], [3, 15], [4, 15], [5, 10], [6, 10], [5, 12], [6, 12], [5, 15], [6, 15],
  [3, 14, true], [4, 14, true], [5, 14, true], [6, 14, true], [4, 16, true], [6, 16, true]];
const DUELS = [['moyen', 'debutant', 'debutant'], ['fort', 'moyen', 'moyen'], ['fort', 'debutant', 'debutant', 'debutant'],
  ['fort', 'moyen', 'moyen', 'moyen'], ['fort', 'moyen', 'debutant'], ['fort', 'moyen', 'moyen', 'debutant', 'debutant', 'debutant']];

async function principal(n) {
  const taches = [];
  for (const [nb, objectif, marins = false] of FORMATS) {
    for (let g = 0; g < n; g++) {
      taches.push({
        groupe: `robustesse ${nb} ${objectif} ${marins}`, controle: true, objectif, marins, graine: nb * 1000 + objectif * 10000 + g,
        niveaux: Array.from({ length: nb }, (_, i) => NIV[(g + i * (1 + (g % 3))) % 3]),
      });
    }
  }
  for (const compo of DUELS) {
    for (let g = 0; g < 2 * n; g++) {
      taches.push({
        groupe: `duel ${compo.join(' / ')}`, controle: false, graine: 500000 + g,
        niveaux: compo.map((_, i) => compo[(i + g) % compo.length]),
      });
    }
  }
  for (const nb of [3, 4, 6]) {
    for (const niv of NIV) {
      for (let g = 0; g < n; g++) {
        taches.push({ groupe: `vols ${nb} ${niv}`, controle: false, graine: 900000 + g, niveaux: Array(nb).fill(niv) });
      }
    }
  }
  const t0 = Date.now();
  const resultats = await jouerEnParallele(taches);
  const de = (g) => resultats.filter((r) => r.groupe === g);
  let echec = false;

  console.log(`Robustesse : ${n} parties par format, cohérence contrôlée après chaque action`);
  for (const [nb, objectif, marins = false] of FORMATS) {
    const l = de(`robustesse ${nb} ${objectif} ${marins}`);
    const tours = l.map((r) => r.tours).sort((a, b) => a - b);
    const incidents = l.flatMap((r) => r.incidents);
    const pb = l.flatMap((r) => r.anomalies);
    const finies = l.filter((r) => r.finie).length;
    const moyenne = (f) => (l.reduce((s, r) => s + f(r), 0) / l.length).toFixed(1);
    console.log(`  ${marins ? 'Marins, ' : ''}${nb} joueurs, ${objectif} pts : ${finies}/${l.length} finies (dont ${l.filter((r) => r.saturee).length} par saturation), `
      + `${incidents.length} incident(s), ${pb.length} anomalie(s), tours : médiane ${tours[tours.length >> 1]}, max ${tours.at(-1)}, `
      + `au plus ${Math.max(...l.map((r) => r.maxActions))} actions par tour, par partie : ${moyenne((r) => r.penuries)} pénurie(s)${marins ? `, ${moyenne((r) => r.iles)} îles` : ''}${nb > 4 ? `, ${moyenne((r) => r.jumeles)} tours jumelés` : ''}`);
    [...incidents.slice(0, 3), ...pb.slice(0, 3)].forEach((x) => console.log('    !', x));
    if (incidents.length || pb.length || finies < l.length) echec = true;
  }
  console.log(`Niveaux : ${2 * n} parties par composition, places tournantes`);
  for (const compo of DUELS) {
    const l = de(`duel ${compo.join(' / ')}`);
    const parts = [...new Set(compo)].map((niv) => {
      const sieges = compo.filter((x) => x === niv).length;
      const v = l.filter((r) => r.vainqueur === niv).length / l.length;
      return `${niv} ${((100 * v) / sieges).toFixed(1)} %`;
    });
    console.log(`  ${compo.join(' / ')} -> victoires par joueur : ${parts.join(', ')} (hasard : ${(100 / compo.length).toFixed(0)} %)`);
  }
  console.log('Équité : part des vols subie par le siège 0 (celui de l’humain), commis par les autres');
  for (const nb of [3, 4, 6]) {
    for (const niv of NIV) {
      const l = de(`vols ${nb} ${niv}`);
      const total = l.reduce((s, r) => s + r.vols.reduce((a, b) => a + b, 0), 0);
      const zero = l.reduce((s, r) => s + r.vols[0], 0);
      console.log(`  ${nb} joueurs ${niv} : ${((100 * zero) / total).toFixed(1)} % (équitable : ${(100 / (nb - 1)).toFixed(1)} %), `
        + `${l.reduce((s, r) => s + r.entreBots, 0)} vols entre bots sur ${total}`);
    }
  }
  console.log(`${taches.length} parties en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  process.exitCode = echec ? 1 : 0;
}

if (!isMainThread && workerData?.lot) parentPort.postMessage(workerData.lot.map(jouerTache));
else if (process.argv[1]?.endsWith('simulation.mjs')) await principal(Number(process.argv[2]) || 200);
