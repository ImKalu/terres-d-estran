// Écran de départ et fenêtres (aide, fin de partie).
import * as L from '../moteur/lecture.js';
import { statistiques } from '../moteur/statistiques.js';
import { NIVEAUX } from '../bots/niveaux.js';
import { COUTS, RESSOURCES } from '../moteur/constantes.js';
import { COULEURS_JOUEURS, jetonRessource, icone } from './icones.js';
import { echapper, nomJoueur, CARTES, OBJETS } from './textes.js';
import { grapheDes, grapheBlocages } from './graphes.js';
import { VITESSES } from './temps.js';
import { conseilInstallation } from './installation.js';
import { carteCouts } from './accessoires.js';

export const NOMS_BOTS = ['Maëlle', 'Gaspard', 'Oriane', 'Yann', 'Lise'];

export const optionsVitesse = (choisie) => Object.entries(VITESSES).map(([k, x]) =>
  `<option value="${k}" ${k === choisie ? 'selected' : ''}>${x.nom}</option>`).join('');

const segments = (nom, choix, choisi) => `<div class="segments">${choix.map(([val, texte]) =>
  `<label><input type="radio" name="${nom}" value="${val}" ${String(val) === String(choisi) ? 'checked' : ''}><span>${texte}</span></label>`).join('')}</div>`;

// Interrupteurs du son : ils agissent aussitôt, sans attendre le début de la partie.
export const bascules = (r) => [['musique', 'note', 'Musique'], ['effets', 'son', 'Effets']].map(([cle, ico, nom]) =>
  `<button type="button" data-act="${cle}" aria-pressed="${r[cle]}" title="${nom} : ${r[cle] ? 'activé' : 'coupé'}">${icone(ico)}${nom}</button>`).join('');

// Niveau d'un bot, en points : un appui passe au suivant. Il faut toujours au moins deux bots dans la partie.
export const RANGS = ['debutant', 'moyen', 'fort', 'aucun'];
export function niveauSuivant(niveaux, i) {
  const suivant = (n) => RANGS[(RANGS.indexOf(n) + 1) % RANGS.length];
  const s = suivant(niveaux[i]);
  return s === 'aucun' && niveaux.filter((n, k) => k !== i && n !== 'aucun').length < 2 ? suivant(s) : s;
}
export function bots(niveaux, couleurs) {
  let actifs = 0;
  const cases = NOMS_BOTS.map((nom, i) => {
    const n = niveaux[i];
    const c = COULEURS_JOUEURS[n === 'aucun' ? 'carmin' : couleurs[actifs++]];
    const dire = n === 'aucun' ? 'Ne joue pas' : NIVEAUX[n].nom;
    return `<button type="button" class="ligne ${n === 'aucun' ? 'absente' : ''}" data-act="niveauBot" data-val="${i}" data-k="niv${i}" title="${nom} : ${dire}" aria-label="${nom} : ${dire}. Changer de niveau">
      <span class="qui"><i style="--c:${c.base};--ct:${c.tranche}"></i>${nom}</span><span class="points">${
      [1, 2, 3].map((k) => `<i class="${n !== 'aucun' && RANGS.indexOf(n) + 1 >= k ? 'plein-point' : ''}"></i>`).join('')}</span></button><input type="hidden" name="niveau${i}" value="${n}">`;
  }).join('');
  return `${cases}<p class="table-de">${icone('joueurs')}${actifs + 1} joueurs</p>`;
}

// Écran de départ : le plateau derrière, le titre, la partie en cours, puis une planche à deux faces, la partie et les réglages.
export function accueil(r, reprise) {
  return `<div class="salle"><div class="vitrine" id="vitrine" inert aria-hidden="true"></div>
    <h1>Terres d’Estran</h1>
    <div class="depart">${reprise ? `<button class="reprendre" data-act="reprendre"><b>Reprendre</b><span>${reprise}</span></button>` : ''}
    <form class="fiche" id="reglages">
      <div class="face-partie">
        <label class="ligne"><span>Ton nom</span><input name="nom" maxlength="14" value="${echapper(r.nom)}" autocomplete="off"></label>
        <fieldset class="couleurs"><legend class="sr">Ta couleur</legend>${Object.entries(COULEURS_JOUEURS).map(([k, c]) =>
    `<label title="${c.nom}"><input type="radio" name="couleur" value="${k}" ${k === r.couleur ? 'checked' : ''}><i style="--face:${c.base};--tranche:${c.tranche}"></i><span class="sr">${c.nom}</span></label>`).join('')}</fieldset>
        <div class="bots" id="bots" role="group" aria-label="Niveau des bots"></div>
        <div class="ligne"><span>Points pour gagner</span><span class="compteur"><button type="button" data-act="objectif" data-val="-1" aria-label="Un point de moins">${icone('moins')}</button><output name="objectifVu">${r.objectif}</output><button type="button" data-act="objectif" data-val="1" aria-label="Un point de plus">${icone('plus')}</button></span></div>
        <input type="hidden" name="objectif" value="${r.objectif}">
        <p class="note" data-note hidden>À 4 ou 6 joueurs et 14 points ou plus, l’île peut se remplir avant la fin : le meilleur total l’emporte alors.</p>
      </div>
      <div class="face-reglages" inert>
        <fieldset><legend>Plateau</legend>${segments('vue', [['2d', 'À plat'], ['3d', '3D légère']], r.vue3d ? '3d' : '2d')}</fieldset>
        <div class="groupe"><span>Son</span><div class="bascules" id="sons-accueil">${bascules(r)}</div></div>
        <fieldset><legend>Vitesse</legend>${segments('vitesse', Object.entries(VITESSES).map(([k, x]) => [k, x.nom]), r.vitesse)}</fieldset>
      </div>
      <div class="bas"><button class="plein lancer-partie ${reprise ? 'second' : ''}" ${reprise ? 'title="La partie en cours sera remplacée"' : ''}>${reprise ? 'Nouvelle partie' : 'Commencer'}</button>
        <button type="button" class="carre" data-act="faceReglages" aria-expanded="false" aria-label="Réglages">${icone('menu')}${icone('croix')}</button></div>
    </form><div id="installation">${conseilInstallation()}</div></div></div>`;
}

// La carte des coûts, en grand. Un clic n'importe où la repose sur la table.
export const couts = () => `<form method="dialog" class="loupe"><button aria-label="Fermer la carte des coûts"><svg viewBox="-82 -96 168 196" aria-hidden="true">${carteCouts()}</svg></button></form>`;

export const aide = () => `<form method="dialog" class="fiche large"><h2>Aide-mémoire</h2>
  <h3>Un tour</h3><ol><li>Lance les dés : les tuiles du numéro produisent pour les colonies (1) et les villes (2) voisines.</li>
  <li>Échange et construis dans l’ordre de ton choix.</li><li>Termine ton tour.</li></ol>
  <h3>Coûts</h3><table><tbody>${Object.entries(OBJETS).map(([o, { nom }]) =>
  `<tr><th>${icone(o === 'developpement' ? 'carte' : o)} ${nom}</th><td>${RESSOURCES.filter((r) => COUTS[o][r]).map((r) => jetonRessource(r, COUTS[o][r])).join('')}</td>
   <td>${{ route: 'prolonge ton réseau', colonie: '1 point, à 2 arêtes de toute autre', ville: '2 points, remplace une colonie', developpement: 'une par tour, pas le tour de l’achat' }[o]}</td></tr>`).join('')}</tbody></table>
  <h3>Si le total est 7</h3><p>Plus de 7 cartes en main : on en défausse la moitié. Puis le voleur change de tuile, la bloque, et prend une carte à un voisin.</p>
  <h3>À 5 ou 6 joueurs</h3><p>L’île grandit : 30 tuiles, deux déserts, 24 cartes par ressource. Après chaque tour, les autres joueurs peuvent <b>construire hors tour</b> ou acheter une carte, l’un après l’autre, avec ce qu’ils ont en main : ni échange, ni carte jouée. Le jeu ne te le propose que si tu as de quoi construire, et pas deux fois de suite pour la même main ; sans geste de ta part, il passe. On ne gagne toujours qu’à son propre tour.</p>
  <h3>Bonus</h3><p><b>Route la plus longue</b> : au moins 5 routes d’affilée, 2 points. <b>Armée la plus puissante</b> : au moins 3 chevaliers, 2 points. On ne les reprend qu’en faisant strictement mieux.</p>
  <h3>Cartes développement</h3><ul>${Object.values(CARTES).map((c) => `<li><b>${c.nom}</b> : ${c.texte}</li>`).join('')}</ul>
  <h3>Raccourcis clavier</h3><div class="touches">${[['Espace', 'lancer les dés'], ['Entrée', 'poser la pièce'], ['Échap', 'annuler'], ['T', 'terminer le tour, ou passer'],
  ['R', 'route'], ['C', 'colonie'], ['V', 'ville'], ['D', 'carte développement'], ['E', 'échanger'], ['O / N', 'accepter / refuser une offre'],
  ['3', 'vue 3D'], ['+ / −', 'zoom (ou la molette)'], ['0', 'recentrer'], ['F', 'suivre les constructions'], ['M', 'couper le son'], ['H', 'cette aide']]
    .map(([t, x]) => `<span><kbd>${t}</kbd>${x}</span>`).join('')}</div>
  <h3>Échanges avec la banque</h3><p>4 cartes identiques contre 1, 3 avec un port 3:1, 2 pour la ressource d’un port 2:1.</p>
  <h3>Construire</h3><p>Pendant ton tour, les emplacements possibles apparaissent sur le plateau. Un premier clic fait flotter la pièce, un second au même endroit la pose. Clique ailleurs, ou Échap, pour annuler. La carte posée près du plateau rappelle les coûts : clique dessus pour l’agrandir. Un bouton éteint dit pourquoi quand on le touche.</p>
  <div class="duo"><button class="plein">Fermer</button></div></form>`;

export function fin(e, moi) {
  const lignes = e.joueurs.map((p) => {
    const bat = Object.values(e.batiments).filter((b) => b.j === p.id);
    return {
      p, total: L.pointsTotaux(e, p.id),
      cases: [bat.filter((b) => b.t === 'colonie').length, bat.filter((b) => b.t === 'ville').length * 2,
        e.routeLongue === p.id ? 2 : 0, e.armee === p.id ? 2 : 0, L.cartesPoint(e, p.id)],
    };
  }).sort((a, b) => (b.p.id === e.gagnant) - (a.p.id === e.gagnant) || b.total - a.total);
  const stats = statistiques(e.journal, e.joueurs.length);
  const titre = e.gagnant === moi ? 'Victoire !' : e.gagnant === null ? 'Égalité' : `${echapper(e.joueurs[e.gagnant].nom)} l’emporte`;
  return `<form method="dialog" class="fiche large"><h2>${titre}</h2>
    <p class="accroche">${e.journal.at(-1).t === 'saturation' ? 'L’île est saturée : le meilleur total gagne. ' : ''}${e.tour} tours joués.</p>
    <table class="scores"><thead><tr><th>Joueur</th><th>Colonies</th><th>Villes</th><th>Route</th><th>Armée</th><th>Cartes</th><th>Total</th></tr></thead>
    <tbody>${lignes.map((l) => `<tr class="${l.p.id === e.gagnant ? 'gagnant' : ''}"><th>${nomJoueur(e, l.p.id, moi)}</th>${l.cases.map((n) => `<td>${n || '·'}</td>`).join('')}<td><b>${l.total}</b></td></tr>`).join('')}</tbody></table>
    <div class="deux"><div><h3>Totaux des dés</h3>${grapheDes(stats)}</div><div><h3>Bloqué par le voleur</h3>${grapheBlocages(e, stats, moi)}</div></div>
    <div class="duo"><button class="plein" value="nouvelle">Nouvelle partie</button><button class="discret" value="voir">Voir le plateau</button></div></form>`;
}
