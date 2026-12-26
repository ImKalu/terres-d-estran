// Écran de départ et fenêtres (aide, fin de partie).
import * as L from '../moteur/lecture.js';
import { statistiques } from '../moteur/statistiques.js';
import { NIVEAUX } from '../bots/niveaux.js';
import { SCENARIO_BASE } from '../plateau/base.js';
import { COUTS, RESSOURCES } from '../moteur/constantes.js';
import { COULEURS_JOUEURS, jetonRessource, icone } from './icones.js';
import { echapper, nomJoueur, CARTES, OBJETS } from './textes.js';
import { grapheDes, grapheBlocages } from './graphes.js';
import { VITESSES } from './temps.js';
import { dessinTuile, dessinJeton } from './tuiles.js';
import { conseilInstallation } from './installation.js';
import { carteCouts } from './accessoires.js';

export const NOMS_BOTS = ['Maëlle', 'Gaspard', 'Oriane'];

export const optionsVitesse = (choisie) => Object.entries(VITESSES).map(([k, x]) =>
  `<option value="${k}" ${k === choisie ? 'selected' : ''}>${x.nom}</option>`).join('');

const segments = (nom, choix, choisi) => `<div class="segments">${choix.map(([val, texte]) =>
  `<label><input type="radio" name="${nom}" value="${val}" ${String(val) === String(choisi) ? 'checked' : ''}><span>${texte}</span></label>`).join('')}</div>`;

// Quelques tuiles posées sur la table, pour habiller l'écran de départ.
const ETALAGE = [['bois', 5, 0, 0, -8], ['cereales', 8, 178, 22, 5], ['minerais', 10, 96, 168, 11], ['betail', 9, 276, 176, -6], ['terre', 6, 352, 14, 9]];
const etalage = () => `<svg class="etalage" viewBox="-110 -115 580 410" aria-hidden="true">${ETALAGE.map(([t, n, x, y, a], i) =>
  `<g transform="translate(${x} ${y}) rotate(${a})"><g transform="translate(5 9)" opacity=".4"><polygon points="0,-98 85,-49 85,49 0,98 -85,49 -85,-49" fill="#120702"/></g>${dessinTuile(t, 900 + i, true)}${dessinJeton(n)}</g>`).join('')}</svg>`;

// Interrupteurs du son : ils agissent aussitôt, sans attendre le début de la partie.
export const bascules = (r) => [['musique', 'note', 'Musique'], ['effets', 'son', 'Effets']].map(([cle, ico, nom]) =>
  `<button type="button" data-act="${cle}" aria-pressed="${r[cle]}" title="${nom} : ${r[cle] ? 'activé' : 'coupé'}">${icone(ico)}${nom}</button>`).join('');

export function accueil(r, reprise) {
  const { min, max } = SCENARIO_BASE.objectif;
  const niveaux = Object.entries(NIVEAUX).map(([k, n]) => [k, n.nom]);
  return `<div class="presentation"><h1>Terres d’Estran</h1>
      <p>Une île, une marée, et la meilleure place à prendre avant les autres.</p>${etalage()}
      ${reprise ? `<button class="reprendre" data-act="reprendre"><b>Reprendre la partie</b><span>${reprise}</span></button>` : ''}<div id="installation">${conseilInstallation()}</div></div>
    <form class="fiche" id="reglages">
    <h2>Nouvelle partie</h2>
    <div class="deux"><label class="champ"><span>Ton nom</span><input name="nom" maxlength="14" value="${echapper(r.nom)}" autocomplete="off"></label>
    <fieldset class="champ"><legend>Ta couleur</legend><div class="couleurs">${Object.entries(COULEURS_JOUEURS).map(([k, c]) =>
    `<label title="${c.nom}"><input type="radio" name="couleur" value="${k}" ${k === r.couleur ? 'checked' : ''}><i style="--c:${c.base}"></i><span class="sr">${c.nom}</span></label>`).join('')}</div></fieldset></div>
    <fieldset class="champ"><legend>Nombre de joueurs</legend>${segments('nb', [[3, 'Toi et 2 bots'], [4, 'Toi et 3 bots']], r.nb)}</fieldset>
    <fieldset class="champ bots"><legend>Niveau des bots</legend>${NOMS_BOTS.map((nom, i) =>
    `<div data-bot="${i}"><span class="qui"><i></i>${nom}</span>${segments(`niveau${i}`, niveaux, r.niveaux[i])}</div>`).join('')}</fieldset>
    <label class="champ"><span>Points pour gagner : <output name="objectifVu">${r.objectif}</output></span>
      <input type="range" name="objectif" min="${min}" max="${max}" value="${r.objectif}"></label>
    <p class="note" data-note hidden>À 4 joueurs et 14 points ou plus, l’île peut se remplir avant la fin : le meilleur total l’emporte alors.</p>
    <div class="deux"><fieldset class="champ"><legend>Vue du plateau</legend>${segments('vue', [['2d', 'À plat'], ['3d', '3D légère']], r.vue3d ? '3d' : '2d')}</fieldset>
    <div class="champ"><span>Son</span><div class="bascules" id="sons-accueil">${bascules(r)}</div></div></div>
    <fieldset class="champ"><legend>Vitesse du jeu</legend>${segments('vitesse', Object.entries(VITESSES).map(([k, x]) => [k, x.nom]), r.vitesse)}</fieldset>
    <button class="plein lancer-partie">Commencer</button>
    ${reprise ? '<p class="note">La partie en cours sera remplacée.</p>' : ''}
  </form>`;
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
  <h3>Bonus</h3><p><b>Route la plus longue</b> : au moins 5 routes d’affilée, 2 points. <b>Armée la plus puissante</b> : au moins 3 chevaliers, 2 points. On ne les reprend qu’en faisant strictement mieux.</p>
  <h3>Cartes développement</h3><ul>${Object.values(CARTES).map((c) => `<li><b>${c.nom}</b> : ${c.texte}</li>`).join('')}</ul>
  <h3>Raccourcis clavier</h3><div class="touches">${[['Espace', 'lancer les dés'], ['Entrée', 'poser la pièce'], ['Échap', 'annuler'], ['T', 'terminer le tour'],
  ['R', 'route'], ['C', 'colonie'], ['V', 'ville'], ['D', 'carte développement'], ['E', 'échanger'], ['O / N', 'accepter / refuser une offre'],
  ['3', 'vue 3D'], ['+ / −', 'zoom (ou la molette)'], ['0', 'recentrer'], ['F', 'suivre les constructions'], ['M', 'couper le son'], ['H', 'cette aide']]
    .map(([t, x]) => `<span><kbd>${t}</kbd>${x}</span>`).join('')}</div>
  <h3>Échanges avec la banque</h3><p>4 cartes identiques contre 1, 3 avec un port 3:1, 2 pour la ressource d’un port 2:1.</p>
  <h3>Construire</h3><p>Pendant ton tour, les emplacements possibles apparaissent sur le plateau. Un premier clic fait flotter la pièce, un second au même endroit la pose. Clique ailleurs, ou Échap, pour annuler. La carte posée près du plateau rappelle les coûts : clique dessus pour l’agrandir.</p>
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
