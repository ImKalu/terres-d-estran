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
import { THEMES } from './themes.js';
import { SCENARIOS } from '../plateau/base.js';

export const NOMS_BOTS = ['Maëlle', 'Gaspard', 'Oriane', 'Yann', 'Lise'];

export const optionsVitesse = (choisie) => Object.entries(VITESSES).map(([k, x]) =>
  `<option value="${k}" ${k === choisie ? 'selected' : ''}>${x.nom}</option>`).join('');

const segments = (nom, choix, choisi) => `<div class="segments">${choix.map(([val, texte]) =>
  `<label><input type="radio" name="${nom}" value="${val}" ${String(val) === String(choisi) ? 'checked' : ''}><span>${texte}</span></label>`).join('')}</div>`;

// Interrupteurs du son : ils agissent aussitôt, sans attendre le début de la partie.
export const bascules = (r) => [['musique', 'note', 'Musique'], ['effets', 'son', 'Effets']].map(([cle, ico, nom]) =>
  `<button type="button" data-act="${cle}" aria-pressed="${r[cle]}" title="${nom} : ${r[cle] ? 'activé' : 'coupé'}">${icone(ico)}${nom}</button>`).join('');

// Niveau d'un bot, en points : un appui passe au suivant.
export const RANGS = ['debutant', 'moyen', 'fort'];
export const niveauSuivant = (n) => RANGS[(RANGS.indexOf(n) + 1) % RANGS.length];
export const bots = (niveaux, couleurs) => couleurs.map((couleur, i) => {
  const c = COULEURS_JOUEURS[couleur];
  const dire = NIVEAUX[niveaux[i]].nom;
  return `<button type="button" class="ligne" data-act="niveauBot" data-val="${i}" data-k="niv${i}" title="${NOMS_BOTS[i]} : ${dire}" aria-label="${NOMS_BOTS[i]} : ${dire}. Changer de niveau">
    <span class="qui"><i style="--c:${c.base};--ct:${c.tranche}"></i>${NOMS_BOTS[i]}</span><span class="points">${
    [0, 1, 2].map((k) => `<i class="${RANGS.indexOf(niveaux[i]) >= k ? 'plein-point' : ''}"></i>`).join('')}</span></button>`;
}).join('');

// Familles de pièces, dessinées à ma couleur : colonie, ville, bateau.
export const themes = (r) => Object.entries(THEMES).map(([k, t]) => {
  const c = COULEURS_JOUEURS[r.couleur];
  return `<label class="famille"><input type="radio" name="theme" value="${k}" ${k === r.theme ? 'checked' : ''}><span><svg viewBox="-46 -40 150 66" aria-hidden="true"><g transform="translate(-22 2) scale(1.150)">${t.plat.colonie(c)}</g><g transform="translate(28 2)">${t.plat.ville(c)}</g><g transform="translate(79 5)">${
    t.plat.bateau(-31, 0, 31, 0, c).replace(/<ellipse cx="-?[\d.]+" cy="0.0"[^>]*>/g, '')}</g></svg>${t.nom}</span></label>`;
}).join('');

const ONGLETS = [['partie', 'des', 'Partie'], ['toi', 'colonie', 'Toi'], ['reglages', 'viseur', 'Réglages']];

// Écran de départ : le plateau derrière, le titre, la partie en cours, puis une planche à trois onglets.
// Tout est à une touche : la partie, moi et mes pièces, les réglages. Le bouton pour commencer ne bouge pas.
export function accueil(r, reprise) {
  const variante = (val, ico, nom, detail) => `<label class="variante"><input type="radio" name="variante" value="${val}" ${(val === 'marins') === r.marins ? 'checked' : ''}><span>${icone(ico)}<b>${nom}</b><small>${detail}</small></span></label>`;
  return `<div class="salle"><div class="vitrine" id="vitrine" inert aria-hidden="true"></div>
    <h1><button type="button" data-act="revoirIntro" title="Revoir l’introduction">Terres d’Estran</button></h1>
    <div class="depart">${reprise ? `<button class="reprendre" data-act="reprendre"><b>Reprendre</b><span>${reprise}</span></button>` : ''}
    <form class="fiche" id="reglages">
      <div class="onglets" role="tablist">${ONGLETS.map(([val, ico, nom], i) => `<button type="button" role="tab" data-act="onglet" data-val="${val}" aria-selected="${i === 0}">${icone(ico)}${nom}</button>`).join('')}</div>
      <div class="pages">
      <div class="page" data-page="partie">
        <fieldset class="variantes"><legend class="sr">Variante</legend>${variante('ile', 'colonie', 'L’île', 'Une seule terre')}${variante('marins', 'bateau', 'Marins', 'Bateaux et îles')}</fieldset>
        <fieldset class="combien"><legend class="sr">Nombre de joueurs</legend>${icone('joueurs')}${segments('joueurs', [3, 4, 5, 6].map((n) => [n, n]), r.joueurs)}</fieldset>
        <div class="bots" id="bots" role="group" aria-label="Niveau des bots"></div>
        <div class="ligne"><span>Points pour gagner</span><span class="compteur"><button type="button" data-act="objectif" data-val="-1" aria-label="Un point de moins">${icone('moins')}</button><output name="objectifVu"></output><button type="button" data-act="objectif" data-val="1" aria-label="Un point de plus">${icone('plus')}</button></span></div>
        <p class="note" data-note hidden>À 4 ou 6 joueurs et 14 points ou plus, l’île peut se remplir avant la fin : le meilleur total l’emporte alors.</p>
      </div>
      <div class="page" data-page="toi" inert>
        <label class="ligne"><span>Ton nom</span><input name="nom" maxlength="14" value="${echapper(r.nom)}" autocomplete="off"></label>
        <fieldset class="couleurs"><legend class="sr">Ta couleur</legend>${Object.entries(COULEURS_JOUEURS).map(([k, c]) =>
    `<label title="${c.nom}"><input type="radio" name="couleur" value="${k}" ${k === r.couleur ? 'checked' : ''}><i style="--face:${c.base};--tranche:${c.tranche}"></i><span class="sr">${c.nom}</span></label>`).join('')}</fieldset>
        <fieldset><legend>Pièces de la table</legend><div class="familles" id="themes"></div></fieldset>
      </div>
      <div class="page" data-page="reglages" inert>
        <fieldset><legend>Plateau</legend>${segments('vue', [['2d', 'À plat'], ['3d', '3D légère']], r.vue3d ? '3d' : '2d')}</fieldset>
        <div class="groupe"><span>Son</span><div class="bascules" id="sons-accueil">${bascules(r)}</div></div>
        <fieldset><legend>Vitesse</legend>${segments('vitesse', Object.entries(VITESSES).map(([k, x]) => [k, x.nom]), r.vitesse)}</fieldset>
      </div></div>
      <button class="plein lancer-partie ${reprise ? 'second' : ''}" ${reprise ? 'title="La partie en cours sera remplacée"' : ''}>${reprise ? 'Nouvelle partie' : 'Commencer'}</button>
    </form><div id="installation">${conseilInstallation()}</div></div></div>`;
}

// La carte des coûts, en grand. Un clic n'importe où la repose sur la table.
export const couts = (marins) => `<form method="dialog" class="loupe"><button aria-label="Fermer la carte des coûts"><svg viewBox="-82 -96 168 196" aria-hidden="true">${carteCouts(marins)}</svg></button></form>`;

export const aide = () => `<form method="dialog" class="fiche large"><h2>Aide-mémoire</h2>
  <h3>Un tour</h3><ol><li>Lance les dés : les tuiles du numéro produisent pour les colonies (1) et les villes (2) voisines.</li>
  <li>Échange et construis dans l’ordre de ton choix.</li><li>Termine ton tour.</li></ol>
  <h3>Coûts</h3><table><tbody>${Object.entries(OBJETS).map(([o, { nom }]) =>
  `<tr><th>${icone(o === 'developpement' ? 'carte' : o)} ${nom}</th><td>${RESSOURCES.filter((r) => COUTS[o][r]).map((r) => jetonRessource(r, COUTS[o][r])).join('')}</td>
   <td>${{ route: 'prolonge ton réseau', bateau: 'variante Marins : une route sur l’eau', colonie: '1 point, à 2 arêtes de toute autre', ville: '2 points, remplace une colonie', developpement: 'une par tour, pas le tour de l’achat' }[o]}</td></tr>`).join('')}</tbody></table>
  <h3>Si le total est 7</h3><p>Plus de 7 cartes en main : on en défausse la moitié. Puis le voleur change de tuile, la bloque, et prend une carte à un voisin.</p>
  <h3>À 5 ou 6 joueurs</h3><p>L’île grandit : 30 tuiles, deux déserts, 24 cartes par ressource. Après chaque tour, <b>un seul joueur</b>, le troisième à gauche, joue à son tour <b>sans lancer les dés</b> : il construit, achète ou joue une carte, change à la banque, mais n’échange pas avec les autres. Il peut gagner à ce moment-là. Une petite maison sur sa plaque l’annonce.</p>
  <h3>Marins</h3><ul><li><b>Bateau</b> : il se pose sur l’eau ou le long d’une côte, à partir d’une de tes colonies ou d’un autre bateau. Il compte comme une route. Route et bateau ne se rejoignent qu’à travers une colonie ou une ville.</li>
  <li><b>Déplacer</b> : une fois par tour, touche un de tes bateaux au bout d’une ligne ouverte pour l’envoyer ailleurs, sauf s’il vient d’être construit.</li>
  <li><b>Petites îles</b> : ta première colonie sur chacune te rapporte <b>2 points de plus</b>, même si d’autres y sont déjà.</li>
  <li><b>Or</b> : une carte de ton choix par colonie, deux par ville.</li>
  <li><b>Pirate</b> : sur un 7 ou avec un chevalier, tu déplaces le voleur ou le pirate. Le pirate prend une carte à un joueur dont un bateau borde sa case ; à son contact, aucun bateau ne se pose ni ne bouge.</li>
  <li>On commence sur la grande île, avec une route ou un bateau. Il faut 14 points pour gagner.</li></ul>
  <h3>Bonus</h3><p><b>Route la plus longue</b> : au moins 5 routes ou bateaux d’affilée, 2 points. <b>Armée la plus puissante</b> : au moins 3 chevaliers, 2 points. On ne les reprend qu’en faisant strictement mieux.</p>
  <h3>Cartes développement</h3><ul>${Object.values(CARTES).map((c) => `<li><b>${c.nom}</b> : ${c.texte}</li>`).join('')}</ul>
  <h3>Raccourcis clavier</h3><div class="touches">${[['Espace', 'lancer les dés'], ['Entrée', 'poser la pièce'], ['Échap', 'annuler'], ['T', 'terminer le tour'],
  ['R', 'route'], ['B', 'bateau'], ['C', 'colonie'], ['V', 'ville'], ['D', 'carte développement'], ['E', 'échanger'], ['O / N', 'accepter / refuser une offre'],
  ['3', 'vue 3D'], ['+ / −', 'zoom (ou la molette)'], ['0', 'recentrer'], ['F', 'suivre les constructions'], ['M', 'couper le son'], ['H', 'cette aide']]
    .map(([t, x]) => `<span><kbd>${t}</kbd>${x}</span>`).join('')}</div>
  <h3>Échanges avec la banque</h3><p>4 cartes identiques contre 1, 3 avec un port 3:1, 2 pour la ressource d’un port 2:1.</p>
  <h3>Construire</h3><p>Pendant ton tour, les emplacements possibles apparaissent sur le plateau. Un premier clic fait flotter la pièce, un second au même endroit la pose. Clique ailleurs, ou Échap, pour annuler. La carte posée près du plateau rappelle les coûts : clique dessus pour l’agrandir. Un bouton éteint dit pourquoi quand on le touche.</p>
  <div class="duo"><button class="plein">Fermer</button></div></form>`;

export function fin(e, moi) {
  const marins = Boolean(SCENARIOS[e.scenario].marins);
  const lignes = e.joueurs.map((p) => {
    const bat = Object.values(e.batiments).filter((b) => b.j === p.id);
    return {
      p, total: L.pointsTotaux(e, p.id),
      cases: [bat.filter((b) => b.t === 'colonie').length, bat.filter((b) => b.t === 'ville').length * 2,
        ...(marins ? [L.pointsIles(e, p.id)] : []), e.routeLongue === p.id ? 2 : 0, e.armee === p.id ? 2 : 0, L.cartesPoint(e, p.id)],
    };
  }).sort((a, b) => (b.p.id === e.gagnant) - (a.p.id === e.gagnant) || b.total - a.total);
  const stats = statistiques(e.journal, e.joueurs.length);
  const titre = e.gagnant === moi ? 'Victoire !' : e.gagnant === null ? 'Égalité' : `${echapper(e.joueurs[e.gagnant].nom)} l’emporte`;
  return `<form method="dialog" class="fiche large"><h2>${titre}</h2>
    <p class="accroche">${e.journal.at(-1).t === 'saturation' ? 'L’île est saturée : le meilleur total gagne. ' : ''}${e.tour} tours joués.</p>
    <table class="scores"><thead><tr><th>Joueur</th><th>Colonies</th><th>Villes</th>${marins ? '<th>Îles</th>' : ''}<th>Route</th><th>Armée</th><th>Cartes</th><th>Total</th></tr></thead>
    <tbody>${lignes.map((l) => `<tr class="${l.p.id === e.gagnant ? 'gagnant' : ''}"><th>${nomJoueur(e, l.p.id, moi)}</th>${l.cases.map((n) => `<td>${n || '·'}</td>`).join('')}<td><b>${l.total}</b></td></tr>`).join('')}</tbody></table>
    <div class="deux"><div><h3>Totaux des dés</h3>${grapheDes(stats)}</div><div><h3>Bloqué par le voleur</h3>${grapheBlocages(e, stats, moi)}</div></div>
    <div class="duo"><button class="plein" value="nouvelle">Nouvelle partie</button><button class="discret" value="voir">Voir le plateau</button></div></form>`;
}
