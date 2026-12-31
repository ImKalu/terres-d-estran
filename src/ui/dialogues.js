// Écran de départ et fenêtres : nouvelle partie, profil, réglages, aide, fin de partie.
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
import { titre } from './intro.js';
import { dessinQR } from './qr.js';

export const NOMS_BOTS = ['Maëlle', 'Gaspard', 'Oriane', 'Yann', 'Lise'];

export const optionsVitesse = (choisie) => Object.entries(VITESSES).map(([k, x]) =>
  `<option value="${k}" ${k === choisie ? 'selected' : ''}>${x.nom}</option>`).join('');

const segments = (nom, choix, choisi) => `<div class="segments">${choix.map(([val, texte]) =>
  `<label><input type="radio" name="${nom}" value="${val}" ${String(val) === String(choisi) ? 'checked' : ''}><span>${texte}</span></label>`).join('')}</div>`;

// Interrupteurs du son.
export const bascules = (r) => [['musique', 'note', 'Musique'], ['effets', 'son', 'Effets']].map(([cle, ico, nom]) =>
  `<button type="button" data-act="${cle}" aria-pressed="${r[cle]}" title="${nom} : ${r[cle] ? 'activé' : 'coupé'}">${icone(ico)}${nom}</button>`).join('');

// Niveau d'un bot, en points : un appui passe au suivant.
const RANGS = ['debutant', 'moyen', 'fort'];
export const niveauSuivant = (n) => RANGS[(RANGS.indexOf(n) + 1) % RANGS.length];
export const bots = (niveaux, couleurs) => couleurs.map((couleur, i) => {
  const c = COULEURS_JOUEURS[couleur];
  const dire = NIVEAUX[niveaux[i]].nom;
  return `<button type="button" class="ligne" data-act="niveauBot" data-val="${i}" data-k="niv${i}" title="${NOMS_BOTS[i]} : ${dire}" aria-label="${NOMS_BOTS[i]} : ${dire}. Changer de niveau">
    <span class="qui"><i style="--c:${c.base};--ct:${c.tranche}"></i>${NOMS_BOTS[i]}</span><span class="points">${
    [0, 1, 2].map((k) => `<i class="${RANGS.indexOf(niveaux[i]) >= k ? 'plein-point' : ''}"></i>`).join('')}</span></button>`;
}).join('');

// Familles de pièces, dessinées à ma couleur : colonie, ville, bateau.
const sansBouts = (bateau) => bateau.replace(/<ellipse cx="-?[\d.]+" cy="0.0"[^>]*>/g, ''); // les écumes des bouts d'arête
const themes = (r) => Object.entries(THEMES).map(([k, t]) => {
  const c = COULEURS_JOUEURS[r.couleur];
  return `<label class="famille"><input type="radio" name="theme" value="${k}" ${k === r.theme ? 'checked' : ''}><span><svg viewBox="-46 -40 150 66" aria-hidden="true"><g transform="translate(-22 2) scale(1.150)">${t.plat.colonie(c)}</g><g transform="translate(28 2)">${t.plat.ville(c)}</g><g transform="translate(79 5)">${
    sansBouts(t.plat.bateau(-31, 0, 31, 0, c))}</g></svg>${t.nom}</span></label>`;
}).join('');

// Un petit archipel en hexagones, pour illustrer chaque mode : une seule terre, ou plusieurs et un bateau.
const hexagones = (l, r) => l.map(([x, y, couleur]) => `<polygon points="${[0, 1, 2, 3, 4, 5].map((i) => { const a = Math.PI * (i / 3 + 1 / 6); return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`; }).join(' ')}" fill="${couleur}" stroke="#ecd9ae" stroke-width="2.600" stroke-linejoin="round"/>`).join('');
const VERTS = ['#6fa765', '#a3cd62', '#e6ae37', '#c86f44', '#97a4b4'];
const CARTES_MODES = {
  ile: hexagones([[41, 21, 4], [59, 21, 0], [32, 36, 3], [50, 36, 1], [68, 36, 0], [41, 51, 2], [59, 51, 3]].map(([x, y, c]) => [x, y, VERTS[c]]), 9.8),
  marins: `${hexagones([[25, 28, 0], [43, 28, 2], [34, 43, 1], [16, 43, 3], [78, 17, 4], [79, 55, 2]].map(([x, y, c]) => [x, y, VERTS[c]]), 9.8)}
    <path d="M52 48H74L70 55H56ZM62 46V29Q72 34 71 46ZM59.500 46V33Q53 38 53 46Z" fill="#fff3dc" stroke="#123a47" stroke-width="1.600" stroke-linejoin="round" transform="translate(-3 -9)"/>`,
};
const MODES = { ile: 'L’île', marins: 'Marins' };
const carteMode = (mode) => `<svg viewBox="0 0 100 72" aria-hidden="true"><rect width="100" height="72" rx="13" fill="#3f8f9b"/><path d="M8 12q5-4 10 0t10 0M70 34q5-4 10 0t10 0M12 62q5-4 10 0t10 0" fill="none" stroke="#d5f0ef" stroke-width="2.200" stroke-linecap="round" opacity=".45"/>${CARTES_MODES[mode]}</svg>`;

const profil = (r) => { const c = COULEURS_JOUEURS[r.couleur]; return `style="--face:${c.base};--tranche:${c.tranche};color:${c.texte}"`; };
export const boutonProfil = (r) => `<button type="button" class="coin" id="mon-profil" data-act="profil" ${profil(r)} aria-label="Profil : ton nom et ta couleur" title="Profil">${icone('profil')}</button>`;

const boutonMode = (mode) => `<button type="button" class="mode" data-act="mode" data-val="${mode}">${carteMode(mode)}<b>${MODES[mode]}</b></button>`;

// Écran de départ : le titre, le plateau, les deux modes, et entre eux la partie en cours. Dans les coins, moi et les réglages.
export const accueil = (r, reprise, amis = false) => `<h1><button type="button" data-act="revoirIntro" title="Revoir l’introduction">${titre}</button></h1>
  <div class="scene" id="scene"></div>
  ${boutonProfil(r)}<button type="button" class="coin" data-act="reglages" aria-label="Réglages" title="Réglages">${icone('engrenage')}</button>
  <nav class="modes" aria-label="Modes de jeu">${boutonMode('ile')}${
  reprise ? '<button type="button" class="mode reprendre" data-act="reprendre"><b>Reprendre</b></button>' : ''}${boutonMode('marins')}${
  amis ? `<button type="button" class="mode" data-act="amis"><span class="vignette">${icone('joueurs')}</span><b>Entre amis</b></button>` : ''}</nav>
  <button type="button" class="lever" aria-label="Commencer">${icone('lecture')}</button>`;

// Champs de ces fenêtres : chaque choix s'applique aussitôt.
export const CHAMPS = ['nom', 'couleur', 'theme', 'vue', 'vitesse', 'joueurs'];
const entete = (contenu) => `<header><h2>${contenu}</h2><button class="fermer" value="" aria-label="Fermer">${icone('croix')}</button></header>`;

// Une nouvelle partie dans le mode choisi : combien de joueurs, contre qui, en combien de points.
export const nouvelle = (r, reprise) => {
  const mode = r.marins ? 'marins' : 'ile';
  return `<form method="dialog" autofocus tabindex="-1" class="fiche legere partie">${entete(`${carteMode(mode)}${MODES[mode]}`)}
    <div class="reglages-partie">
      <fieldset class="combien"><legend class="sr">Nombre de joueurs</legend>${icone('joueurs')}${segments('joueurs', [3, 4, 5, 6].map((n) => [n, n]), r.joueurs)}</fieldset>
      <div class="ligne"><span>Objectif</span><span class="compteur"><button type="button" data-act="objectif" data-val="-1" aria-label="Un point de moins">${icone('moins')}</button><output name="objectifVu"></output><button type="button" data-act="objectif" data-val="1" aria-label="Un point de plus">${icone('plus')}</button></span></div>
      <p class="note" data-note hidden>L’île peut se remplir avant la fin : le meilleur total l’emporte alors.</p>
    </div>
    <div class="bots" id="bots" role="group" aria-label="Niveau des bots"></div>
    <div class="lancement"><button class="plein" value="commencer">Commencer</button>${reprise ? `<p class="note">Remplace la partie en cours.</p>` : ''}</div></form>`;
};

// Entre amis : ouvrir un salon, ou entrer dans celui d'un autre avec son code.
export const amis = (r, code, erreur = '') => `<form method="dialog" autofocus tabindex="-1" class="fiche legere">${entete('Entre amis')}
    <label class="ligne"><span>Ton nom</span><input name="nom" maxlength="14" value="${r.nom === 'Toi' ? '' : echapper(r.nom)}" placeholder="Joueur" autocomplete="off" enterkeyhint="done"></label>
    ${erreur ? `<p class="refus">${echapper(erreur)}</p>` : ''}
    <button type="button" class="plein" data-act="creerSalon">Créer une partie</button>
    <div class="ligne"><input name="code" maxlength="4" value="${echapper(code)}" placeholder="CODE" aria-label="Code du salon" autocomplete="off" autocapitalize="characters" spellcheck="false"><button type="button" class="plein" data-act="rejoindreSalon">Rejoindre</button></div></form>`;

// Le salon : le lien à partager d'un côté, les places de l'autre. Seul l'hôte règle la partie.
export function salon(s, adresse) {
  const { marins, joueurs, niveau } = s.options;
  const objectif = marins ? s.options.objectifMarins : s.options.objectif;
  const bloque = s.hote ? '' : 'disabled';
  const lien = `${adresse}?salon=${s.code}`;
  const place = (p, i) => { const c = COULEURS_JOUEURS[p.couleur]; return `<div class="ligne ${p.present ? '' : 'absente'}"><span class="qui"><i style="--c:${c.base};--ct:${c.tranche}"></i>${echapper(p.nom)}</span><small>${i === s.moi ? 'toi' : p.present ? '' : 'absent'}</small></div>`; };
  const bots = Math.max(0, joueurs - s.places.length);
  return `<form method="dialog" autofocus tabindex="-1" class="fiche legere partie salon">${entete(`${carteMode(marins ? 'marins' : 'ile')}Salon ${s.code}`)}
    <div class="invitation">${dessinQR(lien)}<button type="button" class="plein second" data-act="partager" data-val="${echapper(lien)}">Partager le lien</button></div>
    <div class="reglages-partie">
      <fieldset ${bloque}><legend class="sr">Mode</legend>${segments('sMode', [['ile', MODES.ile], ['marins', MODES.marins]], marins ? 'marins' : 'ile')}</fieldset>
      <fieldset class="combien" ${bloque}><legend class="sr">Nombre de joueurs, bots compris</legend>${icone('joueurs')}${segments('sJoueurs', [3, 4, 5, 6].map((n) => [n, n]), joueurs)}</fieldset>
      <div class="ligne"><span>Objectif</span><span class="compteur">${s.hote ? `<button type="button" data-act="sObjectif" data-val="${objectif - 1}" aria-label="Un point de moins">${icone('moins')}</button>` : ''}<output>${objectif}</output>${s.hote ? `<button type="button" data-act="sObjectif" data-val="${objectif + 1}" aria-label="Un point de plus">${icone('plus')}</button>` : '<i></i>'}</span></div>
      <div class="places">${s.places.map(place).join('')}${bots ? `<button type="button" class="ligne" data-act="sNiveau" data-val="${niveauSuivant(niveau)}" ${bloque} aria-label="Niveau des bots : ${NIVEAUX[niveau].nom}"><span class="qui">${bots} bot${bots > 1 ? 's' : ''}</span><span class="points">${[0, 1, 2].map((k) => `<i class="${RANGS.indexOf(niveau) >= k ? 'plein-point' : ''}"></i>`).join('')}</span></button>` : ''}</div>
    </div>
    <div class="duo large"><button type="button" class="plein second" data-act="quitterSalon">Quitter</button>${s.hote ? '<button type="button" class="plein" data-act="lancerSalon">Commencer</button>' : '<button type="button" class="plein" disabled>L’hôte va lancer</button>'}</div></form>`;
}

export const arreter = () => `<form method="dialog" autofocus tabindex="-1" class="fiche legere">${entete('Arrêter la partie ?')}
    <p>Elle s’arrête pour tout le monde et ne pourra pas être reprise. Vous revenez tous au salon.</p>
    <div class="duo"><button class="plein second" value="">Continuer</button><button class="refuser" value="arreter">Arrêter</button></div></form>`;

// Moi : mon nom, ma couleur, et mes pièces telles qu'elles seront sur le plateau.
export const pieces = (r) => {
  const [c, f] = [COULEURS_JOUEURS[r.couleur], THEMES[r.theme].plat];
  return `<svg viewBox="-120 -42 240 74" aria-hidden="true"><g transform="translate(-82 4)">${f.route(-31, 9, 31, -9, c)}</g><g transform="translate(-22 4) scale(1.250)">${f.colonie(c)}</g><g transform="translate(34 4) scale(1.150)">${f.ville(c)}</g><g transform="translate(90 6) scale(1.100)">${sansBouts(f.bateau(-31, 0, 31, 0, c))}</g></svg>`;
};
export const monProfil = (r) => `<form method="dialog" autofocus tabindex="-1" class="fiche legere">${entete('Profil')}
    <label class="ligne"><span>Ton nom</span><input name="nom" maxlength="14" value="${r.nom === 'Toi' ? '' : echapper(r.nom)}" placeholder="Toi" autocomplete="off" enterkeyhint="done"></label>
    <fieldset class="couleurs"><legend class="sr">Couleur de tes pièces</legend>${Object.entries(COULEURS_JOUEURS).map(([k, c]) =>
    `<label title="${c.nom}"><input type="radio" name="couleur" value="${k}" ${k === r.couleur ? 'checked' : ''}><i style="--face:${c.base};--tranche:${c.tranche}"></i><span class="sr">${c.nom}</span></label>`).join('')}</fieldset>
    <div class="mes-pieces" id="mes-pieces">${pieces(r)}</div></form>`;

export const reglages = (r) => `<form method="dialog" autofocus tabindex="-1" class="fiche legere reglages">${entete('Réglages')}
    <fieldset class="large"><legend>Pièces</legend><div class="familles" id="themes">${themes(r)}</div></fieldset>
    <fieldset><legend>Plateau</legend>${segments('vue', [['2d', 'À plat'], ['3d', '3D légère']], r.vue3d ? '3d' : '2d')}</fieldset>
    <div class="groupe"><span>Son</span><div class="bascules" id="sons-accueil">${bascules(r)}</div></div>
    <fieldset class="large"><legend>Vitesse</legend>${segments('vitesse', Object.entries(VITESSES).map(([k, x]) => [k, x.nom]), r.vitesse)}</fieldset>
    <div class="large" id="installation">${conseilInstallation()}</div></form>`;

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
