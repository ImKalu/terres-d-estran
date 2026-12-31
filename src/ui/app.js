// Contrôleur : relie le moteur, les bots, l'affichage et la sauvegarde.
//
// partie.etat est l'état réel, sauvegardé aussitôt. etatVu est l'état affiché : il n'est mis à jour
// qu'une fois les animations jouées. Pendant ce temps (`occupe`), personne ne peut agir.
import { creerPartie, appliquer, vue } from '../moteur/moteur.js';
import { SCENARIOS, scenarioPour } from '../plateau/base.js';
import { aleaCrypto } from '../moteur/alea.js';
import { RESSOURCES, contient } from '../moteur/constantes.js';
import * as L from '../moteur/lecture.js';
import { NIVEAUX } from '../bots/niveaux.js';
import { jouerBot } from '../bots/pilote.js';
import { COULEURS_JOUEURS, couleursBots, jetonRessource, icone } from './icones.js';
import { peindreTable } from './table.js';
import { creerPlateau } from './plateau.js';
import * as P from './panneaux.js';
import * as D from './dialogues.js';
import { echapper, lot, phrase } from './textes.js';
import { VITESSES, REFLEXION, LECTURE_OFFRE, LECTURE_RESULTAT, APPEL, pause, mouvementReduit } from './temps.js';
import { sceneDes, envolee, positionJoueur, rangerScenes } from './scenes.js';
import { brancherSons, jouer, varier, appliquerMusique, sonPossible, retenirMusique, etatSons } from './sons.js';
import { brancherInstallation, conseilInstallation, installer as installerJeu } from './installation.js';
import { THEMES, choix as pieces } from './themes.js';
import { dessinScene, animerScene } from './intro.js';
import * as R from './reseau.js';
import { sauverPartie, chargerPartie, sauverReglages, chargerReglages } from './sauvegarde.js';

let HUMAIN = 0; // ma place à la table : toujours la première en solo, celle donnée par le serveur à plusieurs
const $ = (id) => document.getElementById(id);
const alea = aleaCrypto();

const reglages = {
  nom: 'Toi', couleur: 'carmin', theme: 'village', marins: false, joueurs: 4, objectif: 10, objectifMarins: 14, vitesse: 'normale',
  niveaux: ['moyen', 'moyen', 'moyen', 'moyen', 'moyen'], vue3d: false, focus: true, musique: true, effets: true,
  ...chargerReglages(),
};
// stats et journal : plié = true. infos (téléphone) et pieces (ordinateur) : ouvert = true.
reglages.plis = { stats: true, journal: false, infos: false, pieces: {}, ...reglages.plis };
reglages.niveaux = D.NOMS_BOTS.map((_, i) => (NIVEAUX[reglages.niveaux[i]] ? reglages.niveaux[i] : 'moyen'));
if (!THEMES[reglages.theme]) reglages.theme = 'village';
pieces.theme = reglages.theme;

let partie = null; // { etat, meta }
let etatVu = null;
let desVus = null; // dés posés à côté du joueur dont c'est le tour
let plateau = null;
let compteur = {};
let ui = uiVide();
let occupe = false;
let sequence = 0; // change dès qu'une scène devient périmée
let minuterie = null;
let resultatOffre = false; // la feuille montre l'issue d'un échange terminé
let offreDepuis = 0;
let finMontree = false;
let sauvegardeOk = true;

function uiVide() {
  return { mode: null, panneau: null, dev: null, joueur: null, lot: {}, donne: {}, recoit: {}, fantome: null, fantomeDepuis: 0, bateau: null };
}
// Mêmes seuils que la feuille de style. Le jeu ne se joue que couché : debout, il attend qu'on tourne le téléphone.
const PETIT = matchMedia('(max-width: 999px), (max-height: 520px)');
const DEBOUT = matchMedia('(orientation: portrait) and (max-width: 999px)');
let approche = false; // la vue s'est rapprochée de la pièce que je suis en train de poser
const facteur = () => VITESSES[reglages.vitesse].facteur;
const enJeu = () => !$('jeu').hidden;

// ---------------------------------------------------------------- affichage

// À plusieurs, le serveur n'envoie déjà que ce que j'ai le droit de voir.
const voir = (e) => (e.pioche ? vue(e, HUMAIN) : e);

const dernier = new WeakMap();
function maj(el, html) {
  if (dernier.get(el) === html) return;
  dernier.set(el, html);
  const k = el.contains(document.activeElement) ? document.activeElement.dataset.k : null;
  el.innerHTML = html;
  if (k) el.querySelector(`[data-k="${k}"]:not(:disabled)`)?.focus({ preventScroll: true });
}

// Emplacements proposés sur le plateau. Pendant mon tour, tout ce que je peux payer est
// cliquable directement ; un bouton du bas permet de n'afficher qu'un type de construction.
function ciblesPour(v) {
  if (occupe || !L.joueursAttendus(v).includes(HUMAIN)) return [];
  const { pieces: reste } = v.joueurs[HUMAIN];
  const places = {
    route: () => (reste.route > 0 ? L.aretesRoute(v, HUMAIN) : []), bateau: () => (reste.bateau > 0 ? L.aretesBateau(v, HUMAIN) : []),
    colonie: () => L.sommetsColonie(v, HUMAIN), ville: () => L.sommetsVille(v, HUMAIN), mobile: () => L.bateauxMobiles(v, HUMAIN),
  };
  const lieu = (objet, discret) => ({ type: ['colonie', 'ville'].includes(objet) ? 'sommet' : 'arete', objet, discret, ids: places[objet]() });
  // Le long d'une côte, une même arête accepte une route ou un bateau : un seul repère, on choisit ensuite.
  const voies = (objets, discret) => {
    const [a, b] = objets.map((o) => lieu(o, discret));
    return b ? [a, { ...b, ids: b.ids.filter((x) => !a.ids.includes(x)) }] : [a];
  };
  switch (v.phase) {
    case 'placementColonie': return [lieu('colonie', false)];
    case 'placementRoute':
    case 'routesGratuites': return voies(['route', 'bateau'], false);
    case 'voleur': return [{ type: 'hex', objet: 'voleur', discret: false, ids: L.hexesVoleur(v) }, { type: 'hex', objet: 'pirate', discret: false, ids: L.hexesPirate(v) }];
    case 'principal':
    case 'construction': {
      if (ui.mode === 'deplacer') return [{ type: 'arete', objet: 'mobile', discret: false, ids: [ui.bateau] }, { type: 'arete', objet: 'bateau', discret: false, ids: L.destinationsBateau(v, HUMAIN, ui.bateau) }];
      if (ui.mode) return [lieu(ui.mode, false)];
      if (ui.panneau || ui.dev) return [];
      const permis = ['route', 'bateau', 'colonie', 'ville'].filter((o) => P.empechement(v, HUMAIN, o) === null);
      const enVoie = permis.filter((o) => o === 'route' || o === 'bateau');
      return [...(enVoie.length ? voies(enVoie, true) : []), ...permis.filter((o) => !enVoie.includes(o)).map((o) => lieu(o, true)), lieu('mobile', true)];
    }
    default: return [];
  }
}
// L'autre sorte de voie possible sur cette arête, ou null.
function autreVoie(v, arete, objet) {
  if (ui.mode || !['route', 'bateau'].includes(objet)) return null;
  const autre = objet === 'route' ? 'bateau' : 'route';
  if (!(v.joueurs[HUMAIN].pieces[autre] > 0) || !(autre === 'route' ? L.aretesRoute : L.aretesBateau)(v, HUMAIN).includes(arete)) return null;
  return ['placementRoute', 'routesGratuites'].includes(v.phase) || P.empechement(v, HUMAIN, autre) === null ? autre : null;
}

function rendre() {
  const { meta } = partie;
  const v = voir(etatVu); // l'affichage ne voit que ce que l'humain a le droit de voir
  const { plis } = reglages;
  document.documentElement.style.setProperty('--moi', COULEURS_JOUEURS[v.joueurs[HUMAIN].couleur].base);
  plateau.maj(v, ciblesPour(v), ui.fantome);
  $('joueurs').dataset.n = v.joueurs.length;
  $('jeu').classList.toggle('tablee', v.joueurs.length > 4);
  $('jeu').classList.toggle('marins', L.marins(v));
  $('joueurs').classList.toggle('deplie', PETIT.matches ? plis.infos : v.joueurs.some((p) => plis.pieces[p.id]));
  maj($('joueurs'), P.joueurs(v, meta, { desVus, plis, compact: PETIT.matches }));
  maj($('outils'), P.outils(reglages));
  maj($('tour'), P.tour(v));
  const penurie = P.penurie(v);
  $('penurie').hidden = !penurie;
  maj($('penurie'), penurie);
  maj($('main'), P.main(v, HUMAIN));
  maj($('cartes'), P.cartesDev(v, HUMAIN, ui.dev));
  maj($('actions'), P.actions(v, HUMAIN, ui.mode, occupe));
  poserChronos();
  maj($('consigne'), P.consigne(v, meta, { ...ui, occupe, compact: PETIT.matches }));
  $('jeu').classList.toggle('occupe', occupe);

  const feuille = P.feuille(v, meta, ui, { resultat: resultatOffre, attenteOffre: performance.now() - offreDepuis, facteur: facteur() });
  $('feuille').classList.toggle('ouverte', Boolean(feuille));
  if (feuille) maj($('feuille'), feuille); // en se refermant, elle garde son contenu le temps de descendre

  for (const nom of ['stats', 'journal']) {
    $(nom).hidden = plis[nom];
    $(`volet-${nom}`).querySelector('.tete').setAttribute('aria-expanded', String(!plis[nom]));
  }
  if (!plis.stats) maj($('stats'), P.stats(v, HUMAIN));
  if (!plis.journal) maj($('journal'), P.journal(v, HUMAIN));
}

let finErreur = null;
function annoncer(html, genre = '') {
  clearTimeout(finErreur);
  const a = $('annonce');
  a.className = `${html ? 'visible' : ''} ${genre}`;
  a.innerHTML = html;
  // Une erreur s'efface seule ; une nouvelle de la partie reste jusqu'à la suivante.
  if (genre === 'erreur') { jouer('erreur'); finErreur = setTimeout(() => annoncer(''), 4500); }
}

// Grand message au milieu de l'écran, quand c'est à l'humain de jouer. Il ne bloque aucun clic.
let finAppel = null;
function appeler(titre, detail) {
  const a = $('appel');
  clearTimeout(finAppel);
  a.innerHTML = `<b>${titre}</b><span>${detail}</span>`;
  a.classList.remove('visible');
  void a.offsetWidth;
  a.classList.add('visible');
  jouer('tour');
  finAppel = setTimeout(() => a.classList.remove('visible'), APPEL);
}
const taireAppel = () => { clearTimeout(finAppel); $('appel').classList.remove('visible'); };

const estMonTour = (e) => e.phase !== 'fin' && e.actif === HUMAIN;
function annoncerMonTour(e) {
  if (e.phase === 'placementColonie') appeler('C’est à votre tour', e.placement.index < e.joueurs.length ? 'Première colonie à placer' : 'Deuxième colonie à placer');
  else if (e.phase === 'construction') appeler('Tour sans dés', 'Construis, change à la banque, joue une carte');
  else appeler('C’est à votre tour', PETIT.matches ? 'Lance les dés' : '<kbd>Espace</kbd> pour lancer les dés');
}

// ---------------------------------------------------------------- mise en scène

const RACONTER = new Set(['route', 'bateau', 'deplaceBateau', 'colonie', 'ile', 'pirate', 'or', 'ville', 'achatDev', 'banque', 'dev', 'vol', 'voleur', 'defausse', 'routeLongue', 'armee', 'saturation', 'victoire']);

// Résume en une ligne ce qui vient de se passer, du point de vue de l'humain.
function raconter(v, evenements, avant) {
  const phrases = evenements.filter((ev) => RACONTER.has(ev.t)
    && !(['voleur', 'pirate'].includes(ev.t) && evenements.some((x) => x.t === 'vol'))).map((ev) => phrase(v, ev, HUMAIN));
  const perte = evenements.some((ev) => (ev.t === 'vol' && ev.cible === HUMAIN) || (ev.t === 'dev' && ev.pris?.[HUMAIN]));
  const epuisees = RESSOURCES.filter((r) => v.banque[r] === 0 && avant.banque[r] > 0);
  if (epuisees.length) phrases.push(`La banque n’a plus de ${epuisees.map((r) => jetonRessource(r)).join('')}`);
  if (phrases.length) annoncer(phrases.join(' '), perte ? 'grave' : '');
}

function annoncerLancer({ des, total }, production) {
  const lancer = `<span class="lancer">${des.map(P.face).join('')}</span><b class="nombre">${total}</b>`;
  if (total === 7) { annoncer(`${lancer} ${partie.etat.pirate === null ? 'Le voleur se déplace' : 'Voleur ou pirate ?'}`, 'grave'); return; }
  const mien = production?.gains[HUMAIN] || {};
  const perdu = production?.bloque?.[HUMAIN];
  const gains = RESSOURCES.filter((r) => mien[r]).map((r) => `<span class="plus-un">${jetonRessource(r)}+${mien[r]}</span>`).join('');
  annoncer(`${lancer}${gains}${perdu ? ` Le voleur te bloque ${lot(perdu)}` : ''}${
    production?.manque.length ? ` Banque à court de ${production.manque.map((r) => jetonRessource(r)).join('')}` : ''}`, gains ? 'gain' : perdu ? 'grave' : '');
}

const puceVolante = (r) => jetonRessource(r, null, 'grande');

// Chaque ressource produite part de sa tuile et rejoint le joueur qui la reçoit.
function trajetsProduction(e, hexes, gains) {
  const t = L.topo(e);
  const reste = structuredClone(gains);
  const trajets = [];
  for (const h of hexes) {
    const r = e.plateau.terrains[h];
    for (const s of t.hexes[h].sommets) {
      const b = e.batiments[s];
      if (!b) continue;
      for (let i = 0; i < (b.t === 'ville' ? 2 : 1) && reste[b.j]?.[r] > 0; i++) {
        reste[b.j][r] -= 1;
        trajets.push({ html: puceVolante(r), de: plateau.centreHex(h), vers: positionJoueur(b.j, HUMAIN, r) });
      }
    }
  }
  return trajets;
}

function trajetsLot(l, de, vers) {
  return RESSOURCES.flatMap((r) => Array.from({ length: l[r] || 0 }, () =>
    ({ html: puceVolante(r), de: positionJoueur(de, HUMAIN, r), vers: positionJoueur(vers, HUMAIN, r) })));
}

async function jouerScenes(evenements, apres, vivant) {
  const f = facteur();
  for (const ev of evenements) {
    if (ev.t === 'des') {
      const production = evenements.find((x) => x.t === 'production');
      jouer(`des${1 + Math.floor(Math.random() * 3)}`, { vitesse: varier(), delai: 330 * f });
      await sceneDes(ev, f, vivant, () => annoncerLancer(ev, production));
      if (!vivant()) return;
      rangerScenes();
      desVus = { j: ev.j, des: ev.des };
      rendre();
    } else if (ev.t === 'production') {
      plateau.surligner(ev.total, apres.voleur);
      if (Object.keys(ev.bloque || {}).length) plateau.secouerVoleur();
      await pause(350 * f);
      if (!vivant()) return;
      const hexes = L.topo(apres).hexes.map((h) => h.id).filter((h) => apres.plateau.jetons[h] === ev.total && h !== apres.voleur);
      const trajets = trajetsProduction(apres, hexes, ev.gains);
      const miens = Object.values(ev.gains[HUMAIN] || {}).reduce((t, n) => t + n, 0);
      trajets.slice(0, 5).forEach((_, i) => jouer('carte', { volume: 0.55, vitesse: varier(0.15), delai: i * 130 * f }));
      for (let i = 0; i < Math.min(5, miens); i++) jouer('gain', { vitesse: [1, 1.125, 1.26, 1.5, 1.68][i], delai: (900 + i * 130) * f });
      await envolee(trajets, f);
    } else if (ev.t === 'depart') {
      const s = evenements.find((x) => x.t === 'colonie').sommet;
      etatVu = apres;
      rendre();
      await envolee(L.topo(apres).sommets[s].hexes.filter((h) => RESSOURCES.includes(apres.plateau.terrains[h])).map((h) => (
        { html: puceVolante(apres.plateau.terrains[h]), de: plateau.centreHex(h), vers: positionJoueur(ev.j, HUMAIN, apres.plateau.terrains[h]) })), f);
    } else if (ev.t === 'or') {
      const total = apres.des[0] + apres.des[1];
      const h = L.topo(apres).hexes.find((x) => apres.plateau.terrains[x.id] === 'or' && apres.plateau.jetons[x.id] === total && x.id !== apres.voleur
        && x.sommets.some((s) => apres.batiments[s]?.j === ev.j));
      const cartes = RESSOURCES.flatMap((r) => Array(ev.lot[r] || 0).fill(r));
      cartes.forEach((_, i) => jouer('gain', { vitesse: [1.26, 1.5][i % 2], delai: (700 + i * 130) * f, volume: ev.j === HUMAIN ? 1 : 0.4 }));
      if (h) await envolee(cartes.map((r) => ({ html: puceVolante(r), de: plateau.centreHex(h.id), vers: positionJoueur(ev.j, HUMAIN, r) })), f);
    } else if (ev.t === 'vol') {
      const r = ev.prive?.ressource;
      await pause(500 * f);
      jouer('carte2', { vitesse: 1.15 });
      if (!vivant()) return;
      await envolee([{ html: r ? puceVolante(r) : `<span class="puce grande dos">${icone('carte')}</span>`,
        de: positionJoueur(ev.cible, HUMAIN, r), vers: positionJoueur(ev.j, HUMAIN, r) }], f);
    }
    if (!vivant()) return;
  }
}

async function changer(etat) {
  clearTimeout(minuterie);
  const avant = partie.etat;
  partie.etat = etat;
  if (!partie.multi && !sauverPartie(partie) && sauvegardeOk) {
    sauvegardeOk = false;
    annoncer('Ce navigateur refuse la sauvegarde : la partie sera perdue si tu fermes la page.', 'grave');
  }
  sequence += 1;
  const moi = sequence;
  const vivant = () => moi === sequence;
  taireAppel();
  const v = voir(etat);
  const evenements = v.journal.slice(avant.journal.length);
  const trouver = (t) => evenements.find((ev) => ev.t === t);
  if (trouver('offre')) offreDepuis = performance.now();
  if (trouver('tour')) desVus = null;
  raconter(v, evenements, avant);
  if (facteur() === 0) {
    if (trouver('des')) { desVus = { j: trouver('des').j, des: trouver('des').des }; annoncerLancer(trouver('des'), trouver('production')); }
  } else {
    occupe = true;
    // Suivi des constructions : la vue s'approche avant que la pièce adverse ne se pose.
    const pose = evenements.find((ev) => ['route', 'bateau', 'deplaceBateau', 'colonie', 'ville', 'voleur', 'pirate'].includes(ev.t));
    if (pose && pose.j !== HUMAIN && reglages.focus && !mouvementReduit()) {
      rendre();
      plateau.viser(pose, 600 * facteur());
      await pause(640 * facteur());
      if (!vivant()) return;
      plateau.camera.revenir(1150 * facteur() + 250, 600 * facteur());
    }
    // Le vol et le déplacement du voleur se voient mieux si le plateau est déjà à jour.
    if (trouver('voleur') || trouver('pirate') || trouver('vol')) etatVu = etat;
    rendre();
    if (evenements.some((ev) => ['des', 'depart', 'vol', 'or'].includes(ev.t))) await jouerScenes(evenements, etat, vivant);
    if (!vivant()) return;
    if (['echange', 'offreRefusee', 'offreAnnulee'].some(trouver) && !(trouver('offreRefusee') && P.suiviOffre(v).j === HUMAIN)) {
      etatVu = etat;
      resultatOffre = true;
      rendre();
      const ev = trouver('echange');
      if (ev) jouer('carteposee');
      if (ev) envolee([...trajetsLot(ev.donne, ev.j, ev.avec), ...trajetsLot(ev.recoit, ev.avec, ev.j)], facteur());
      await pause(LECTURE_RESULTAT * facteur());
      if (!vivant()) return;
      resultatOffre = false;
    }
  }
  etatVu = etat;
  occupe = false;
  // Mon offre n'a tenté personne : la fenêtre reste ouverte pour en proposer une autre.
  if (trouver('offreRefusee') && P.suiviOffre(v).j === HUMAIN) ui = { ...uiVide(), panneau: 'refusee' };
  rendre();
  if (facteur() > 0 || evenements.some((ev) => ev.j === HUMAIN)) sonner(evenements);
  const nouveauTour = estMonTour(etat) && (trouver('tour') || trouver('jumele') || (etat.phase === 'placementColonie' && !estMonTour(avant)));
  if (nouveauTour) { plateau.camera.revenir(0, 450); annoncerMonTour(etat); }
  planifier();
}

// Son de ce qui vient d'apparaître à l'écran (les dés, gains et vols sonnent pendant leur scène).
function sonner(evenements) {
  for (const ev of evenements) {
    if (ev.t === 'route') jouer('piece', { vitesse: 1.22 * varier(0.05), volume: 0.85 });
    else if (ev.t === 'bateau' || ev.t === 'deplaceBateau') jouer('piece', { vitesse: 0.86 * varier(0.05), volume: 0.85 });
    else if (ev.t === 'colonie') jouer('piece', { vitesse: varier(0.05) });
    else if (ev.t === 'ile') [1, 1.26, 1.5, 2].forEach((vitesse, i) => jouer('gain', { vitesse, delai: 260 + i * 110, volume: ev.j === HUMAIN ? 1 : 0.6 }));
    else if (ev.t === 'ville') jouer('ville');
    else if (ev.t === 'voleur' || ev.t === 'pirate') jouer('voleur', { vitesse: ev.t === 'pirate' ? 0.82 : 1 });
    else if (ev.t === 'achatDev') jouer('carte2');
    else if (ev.t === 'dev' || ev.t === 'defausse' || ev.t === 'banque') jouer('carteposee', { vitesse: varier() });
    else if (ev.t === 'offre') jouer('offre');
    else if (ev.t === 'reponse') jouer(ev.accepte ? 'oui' : 'non', { volume: ev.j === HUMAIN ? 0.9 : 0.6 });
    else if (ev.t === 'victoire' || ev.t === 'saturation') jouer(ev.j === HUMAIN ? 'victoire' : 'defaite', { delai: 350 });
  }
}

// ---------------------------------------------------------------- déroulement

// Met une partie en place ; le plateau se dessine à l'entrée en jeu.
function installer(p) {
  clearTimeout(minuterie);
  sequence += 1;
  rangerScenes();
  partie = p;
  etatVu = p.etat;
  desVus = p.etat.des ? { j: p.etat.actif, des: p.etat.des } : null;
  compteur = {};
  ui = uiVide();
  occupe = false;
  resultatOffre = false;
  offreDepuis = performance.now();
  finMontree = p.etat.phase === 'fin';
}

function dessinerPlateau() {
  plateau?.fermer();
  plateau = creerPlateau($('plateau'), partie.etat, surPlateau, { vue3d: reglages.vue3d, compact: PETIT.matches, theme: reglages.theme, moi: HUMAIN });
  approche = false;
}

function agir(type, details = {}) {
  if (occupe) return false;
  const r = partie.multi ? { ok: true } : appliquer(partie.etat, { type, joueur: HUMAIN, ...details }, alea);
  if (!r.ok) { annoncer(echapper(r.erreur), 'erreur'); return false; }
  ui = uiVide();
  // La route se pose dans la foulée de la colonie : la vue reste en place entre les deux.
  if (partie.etat.phase !== 'placementColonie') quitterApproche(650);
  if (partie.multi) { // le serveur décide ; l'écran attend sa réponse avant d'accepter autre chose
    R.agir({ type, ...details });
    occupe = true;
    rendre();
  } else changer(r.etat);
  return true;
}

function planifier() {
  clearTimeout(minuterie);
  if (occupe || !partie || !enJeu() || DEBOUT.matches) return;
  const { etat, meta } = partie;
  const f = facteur();
  if (etat.phase === 'fin') {
    if (!finMontree) { finMontree = true; minuterie = setTimeout(montrerFin, 1200 * f + 100); }
    return;
  }
  const attendus = L.joueursAttendus(etat);
  const bot = attendus.find((j) => j !== HUMAIN);
  if (bot !== undefined && !partie.multi) {
    minuterie = setTimeout(() => {
      const r = jouerBot(partie.etat, bot, meta.niveaux[bot], alea, compteur);
      if (r.incident) console.warn('Bot rattrapé :', r.incident);
      changer(r.etat);
    }, REFLEXION[etat.phase] * f * (etat.joueurs.length > 4 ? 0.7 : 1)); // à 5 ou 6, on attend déjà plus longtemps son tour
    return;
  }
  // Offre que je ne peux pas accepter : elle reste affichée le temps d'être lue, puis passe seule.
  if (etat.phase === 'echange' && etat.offre.de !== HUMAIN && attendus.includes(HUMAIN) && !contient(etat.joueurs[HUMAIN].ressources, etat.offre.recoit)) {
    minuterie = setTimeout(() => agir('repondreEchange', { accepte: false }),
      Math.max(0, LECTURE_OFFRE * f - (performance.now() - offreDepuis)));
  }
}

function annulerFantome() {
  ui.fantome = null;
  quitterApproche(80);
  rendre();
}
function quitterApproche(delai) {
  if (approche) plateau.camera.revenir(delai, 480);
  approche = false;
}

// Premier clic : la pièce flotte au-dessus de l'emplacement. Second clic : elle est posée.
function surPlateau(type, id, objet) {
  if (occupe) return;
  if (type === 'annuler') { if (ui.fantome) { annulerFantome(); jouer('clic'); } return; }
  if (objet === 'mobile') { // un bateau à moi : on choisit où l'envoyer ; le toucher encore le laisse là
    ui = ui.mode === 'deplacer' ? uiVide() : { ...uiVide(), mode: 'deplacer', bateau: id };
    jouer('clic');
    taireAppel();
    quitterApproche(80);
    rendre();
    return;
  }
  if (type === 'basculer') {
    ui.fantome = { ...ui.fantome, objet, autre: ui.fantome.objet };
    ui.fantomeDepuis = performance.now();
    jouer('clic');
    rendre();
    return;
  }
  if (type !== 'valider') {
    ui.fantome = { type, id, objet, autre: type === 'arete' ? autreVoie(voir(partie.etat), id, objet) : null, loin: PETIT.matches && !reglages.focus };
    jouer('clic');
    taireAppel();
    ui.fantomeDepuis = performance.now();
    rendre();
    if (reglages.focus && !mouvementReduit()) { approche = true; plateau.approcher(420); }
    return;
  }
  // Un double-clic involontaire ne doit pas valider la pose.
  if (!ui.fantome || performance.now() - ui.fantomeDepuis < 280) return;
  const f = ui.fantome;
  if (ui.mode === 'deplacer') { agir('deplacerBateau', { de: ui.bateau, vers: f.id }); return; }
  const [action, cle] = {
    route: ['construireRoute', 'arete'], bateau: ['construireBateau', 'arete'], pirate: ['deplacerPirate', 'hex'], colonie: ['construireColonie', 'sommet'],
    ville: ['construireVille', 'sommet'], voleur: ['deplacerVoleur', 'hex'],
  }[f.objet];
  agir(action, { [cle]: f.id });
}

const ajuster = (cle, val) => {
  const [r, d] = val.split(':');
  ui[cle] = { ...ui[cle], [r]: Math.max(0, (ui[cle][r] || 0) + Number(d)) };
  rendre();
};
const boutonsSons = () => { if ($('sons-accueil')) $('sons-accueil').innerHTML = D.bascules(reglages); };
const memoriser = () => { sauverReglages(reglages); if (partie && enJeu()) rendre(); };
function basculer(cle) {
  reglages[cle] = !reglages[cle];
  if (cle === 'musique') appliquerMusique();
  memoriser();
  boutonsSons();
  jouer('clic');
}

const regler = (options) => R.envoyer({ t: 'options', options }); // du salon
const cartesChoisies = () => ({ ressources: Object.entries(ui.lot).flatMap(([r, n]) => Array(n).fill(r)) });
const COMMANDES = {
  ...Object.fromEntries(['lancer', 'finTour', 'passer', 'jouerChevalier', 'jouerRoutes'].map((action) => [action, () => agir(action)])),
  batir(o) {
    if (occupe) return;
    const refus = P.empechement(voir(partie.etat), HUMAIN, o);
    if (refus) { annoncer(refus, 'erreur'); return; }
    if (o === 'developpement') { agir('acheterDev'); return; }
    ui = { ...uiVide(), mode: ui.mode === o ? null : o };
    rendre();
  },
  echanger() {
    if (occupe) return;
    if (partie.etat.actif !== HUMAIN || !['principal', 'construction'].includes(partie.etat.phase)) { annoncer('Tu peux échanger pendant ton tour, après les dés.', 'erreur'); return; }
    ui = { ...uiVide(), panneau: ui.panneau === 'echange' ? null : 'echange' };
    rendre();
  },
  fermer() { ui = uiVide(); rendre(); },
  ouvrirDev(t) { ui = { ...uiVide(), dev: ui.dev === t ? null : t }; rendre(); },
  ajuster: (val) => ajuster('lot', val),
  // Une flèche annule d'abord l'autre : on ne donne et ne reçoit jamais la même ressource.
  donner(r) { if (ui.recoit[r]) ajuster('recoit', `${r}:-1`); else ajuster('donne', `${r}:1`); },
  recevoir(r) { if (ui.donne[r]) ajuster('donne', `${r}:-1`); else ajuster('recoit', `${r}:1`); },
  defausser: () => agir('defausser', { cartes: ui.lot }),
  voler: (k) => agir('voler', { cible: Number(k) }),
  repondre: (x) => agir('repondreEchange', { accepte: x === '1' }),
  conclure: (k) => agir('conclureEchange', { avec: Number(k) }),
  annulerOffre: () => agir('annulerEchange'),
  reinitialiser() { ui = { ...uiVide(), panneau: 'echange' }; rendre(); },
  versJoueurs: () => agir('proposerEchange', { donne: ui.donne, recoit: ui.recoit }),
  versBanque() {
    const suite = P.lotsPourBanque(voir(partie.etat), HUMAIN, ui.donne, ui.recoit) || [];
    suite.every((x) => { if (partie.multi) occupe = false; return agir('echangerBanque', x); }); // sans scène, donc enchaînés aussitôt
  },
  monopole: (r) => agir('jouerMonopole', { ressource: r }),
  choisirOr: () => agir('choisirOr', cartesChoisies()),
  innovation: () => agir('jouerInnovation', cartesChoisies()),
  plier(nom) { reglages.plis[nom] = !reglages.plis[nom]; memoriser(); },
  pieces(j) { reglages.plis.pieces[j] = !reglages.plis.pieces[j]; memoriser(); },
  infosJoueurs() { reglages.plis.infos = !reglages.plis.infos; memoriser(); },
  couts: () => ouvrir(D.couts(L.marins(partie.etat))),
  musique: () => basculer('musique'),
  effets: () => basculer('effets'),
  focus() { basculer('focus'); annoncer(reglages.focus ? 'La vue suivra les constructions des autres joueurs.' : 'La vue ne bouge plus toute seule.'); },
  vue3d() {
    if (!$('passer').hidden) return; // pas pendant l'arrivée des tuiles
    reglages.vue3d = !reglages.vue3d;
    dessinerPlateau();
    memoriser();
    jouer('clic');
  },
  // Écran de départ
  mode(val) {
    reglages.marins = val === 'marins';
    sauverReglages(reglages);
    ouvrir(D.nouvelle(reglages, enCours()), (choix) => { if (choix === 'commencer') commencer(); });
    actualiserNouvelle();
  },
  profil: () => ouvrir(D.monProfil(reglages)),
  reglages: () => ouvrir(D.reglages(reglages)),
  niveauBot(i) { reglages.niveaux[i] = D.niveauSuivant(reglages.niveaux[i]); actualiserNouvelle(); },
  objectif(d) {
    const { min, max } = SCENARIOS[scenarioPour(reglages.joueurs, reglages.marins)].objectif;
    reglages[cleObjectif()] = Math.min(max, Math.max(min, reglages[cleObjectif()] + Number(d)));
    actualiserNouvelle();
  },
  revoirIntro: () => montrerIntro(),
  zoomPlus: () => plateau.camera.zoomer(1.25),
  zoomMoins: () => plateau.camera.zoomer(0.8),
  tiroir() { $('jeu').classList.toggle('tiroir'); },
  voirJoueur(j) { if (!occupe) { ui = { ...uiVide(), joueur: ui.joueur === Number(j) ? null : Number(j) }; rendre(); } },
  installer: () => installerJeu(),
  passerEntree() { sequence += 1; },
  menu() { if (partie?.multi) quitterMulti(); montrerAccueil(); },
  // Entre amis
  amis: () => ouvrirAmis(),
  arreter: () => ouvrir(D.arreter(), (choix) => { if (choix === 'arreter') R.envoyer({ t: 'arreter' }); }),
  creerSalon: () => rejoindre({ creer: true }),
  rejoindreSalon: () => rejoindre({ salon: $('fenetre').querySelector('[name="code"]').value.trim().toUpperCase() }),
  lancerSalon: () => R.envoyer({ t: 'commencer' }),
  quitterSalon() { R.envoyer({ t: 'quitter' }); oublierSalon(); quitterMulti(); $('fenetre').close(); },
  sObjectif: (n) => regler({ objectif: Number(n) }),
  sNiveau: (niveau) => regler({ niveau }),
  async partager(lien) {
    try { if (navigator.share) await navigator.share({ title: 'Terres d’Estran', url: lien }); else { await navigator.clipboard.writeText(lien); signaler('Lien copié', 2000); } } catch (err) { if (err.name !== 'AbortError') signaler(lien, 12000); }
  },
  reprendre() { montrerJeu(); dessinerPlateau(); rendre(); planifier(); },
  aide: () => ouvrir(D.aide()),
};

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-act]');
  if (!b || b.disabled) return;
  if (!['lancer', 'musique', 'effets', 'focus', 'vue3d'].includes(b.dataset.act)) jouer('clic');
  COMMANDES[b.dataset.act](b.dataset.val);
});

// ---------------------------------------------------------------- raccourcis clavier

const cliquer = (selecteur) => { const b = document.querySelector(selecteur); if (b && !b.disabled) b.click(); return Boolean(b); };
function couperSon() { // coupe tout, ou remet tout
  const actif = reglages.musique || reglages.effets;
  reglages.musique = !actif;
  reglages.effets = !actif;
  appliquerMusique();
  memoriser();
  boutonsSons();
  if (enJeu() && !$('sons-accueil')) annoncer(actif ? 'Son coupé.' : 'Son activé.');
}
const RACCOURCIS = {
  ' ': () => { if (ui.fantome) surPlateau('valider'); else cliquer('#actions [data-act="lancer"]'); },
  enter: () => { if (ui.fantome) surPlateau('valider'); },
  escape() { if (ui.fantome) annulerFantome(); else if (ui.mode || ui.panneau || ui.dev || ui.joueur !== null) COMMANDES.fermer(); else $('jeu').classList.remove('tiroir'); },
  t: () => cliquer('#actions :is([data-act="finTour"], [data-act="passer"])'),
  r: () => COMMANDES.batir('route'), b: () => { if (L.marins(partie.etat)) COMMANDES.batir('bateau'); }, c: () => COMMANDES.batir('colonie'), v: () => COMMANDES.batir('ville'), d: () => COMMANDES.batir('developpement'),
  e: () => COMMANDES.echanger(),
  o: () => cliquer('#feuille.ouverte [data-act="repondre"][data-val="1"]'),
  n: () => cliquer('#feuille.ouverte [data-act="repondre"][data-val="0"]'),
  3: () => COMMANDES.vue3d(), '+': () => COMMANDES.zoomPlus(), '=': () => COMMANDES.zoomPlus(), '-': () => COMMANDES.zoomMoins(), 0: () => plateau.camera.recentrer(),
  f: () => COMMANDES.focus(), h: () => COMMANDES.aide(), '?': () => COMMANDES.aide(),
};
let espaceTraite = false;
let tabulation = false; // le joueur se déplace de bouton en bouton avec Tab
document.addEventListener('pointerdown', () => { tabulation = false; }, { capture: true });
document.addEventListener('keydown', (ev) => {
  if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const cible = ev.target;
  if (ev.key === 'Tab') { tabulation = true; return; }
  if (cible.matches?.('input:not([type="radio"]):not([type="range"]), textarea')) return;
  const touche = ev.key.toLowerCase();
  if (touche === 'm' && !ev.repeat) { couperSon(); return; }
  if ($('fenetre').open || !partie || !enJeu()) return;
  // Un bouton atteint au clavier garde son comportement normal avec Espace et Entrée.
  if ((touche === ' ' || touche === 'enter') && tabulation && cible.matches?.('button')) return;
  if (cible.matches?.('select') && touche !== 'escape') return;
  // Sur un clavier français, le 3 et le 0 demandent Maj : on accepte aussi la touche physique.
  const action = RACCOURCIS[touche] || { Digit3: RACCOURCIS[3], Digit0: RACCOURCIS[0] }[ev.code];
  if (!action) return;
  ev.preventDefault();
  tabulation = false;
  if (touche === ' ') { espaceTraite = true; cible.blur?.(); }
  if (!ev.repeat || touche === '+' || touche === '=' || touche === '-') action();
});
document.addEventListener('keyup', (ev) => { if (ev.key === ' ' && espaceTraite) { espaceTraite = false; ev.preventDefault(); } });

// ---------------------------------------------------------------- écrans et fenêtres

function ouvrir(html, surFermeture) {
  const f = $('fenetre');
  f.innerHTML = html;
  f.returnValue = '';
  f.onclose = () => surFermeture?.(f.returnValue);
  if (!f.open) f.showModal();
  (f.querySelector('.fiche') || f).scrollTop = 0; // le bouton du bas, sélectionné d'office, l'a fait descendre
}

function montrerFin() {
  ouvrir(D.fin(partie.etat, HUMAIN), (choix) => { if (choix !== 'nouvelle') return; if (partie?.multi) R.envoyer({ t: 'rejouer' }); else montrerAccueil(); });
}

// Une touche sur le bois, autour d'une fenêtre du menu, la referme.
$('fenetre').addEventListener('click', (ev) => { if (ev.target === $('fenetre') && ev.target.querySelector('.legere')) ev.target.close(''); });
$('fenetre').addEventListener('input', ({ target: { name, value } }) => {
  if (name === 'sMode') regler({ marins: value === 'marins' });
  if (name === 'sJoueurs') regler({ joueurs: Number(value) });
  if (!D.CHAMPS.includes(name)) return;
  if (name === 'nom') reglages.nom = value.trim() || 'Toi';
  else if (name === 'vue') reglages.vue3d = value === '3d';
  else if (name === 'joueurs') reglages.joueurs = Number(value);
  else reglages[name] = value; // couleur, theme, vitesse
  pieces.theme = reglages.theme;
  if (name === 'joueurs') { actualiserNouvelle(); return; }
  sauverReglages(reglages);
  if (name === 'nom' || name === 'couleur') memeJoueur();
  if (name === 'couleur') { $('mon-profil').outerHTML = D.boutonProfil(reglages); $('mes-pieces').innerHTML = D.pieces(reglages); }
  if (name === 'couleur' || name === 'theme') dessinerScene();
});

const enCours = () => Boolean(partie) && partie.etat.phase !== 'fin';
const nbBots = () => reglages.joueurs - 1;
const cleObjectif = () => (reglages.marins ? 'objectifMarins' : 'objectif');

// Mon nom et ma couleur valent aussi pour la partie en cours. Les bots changent de teinte pour rester distincts.
function memeJoueur() {
  if (!enCours()) return;
  const autres = couleursBots(reglages.couleur, partie.etat.joueurs.length - 1);
  const joueurs = partie.etat.joueurs.map((p, i) => (i === HUMAIN ? { ...p, nom: reglages.nom, couleur: reglages.couleur } : { ...p, couleur: autres[i - 1] }));
  partie.etat = { ...partie.etat, joueurs };
  etatVu = partie.etat;
  sauverPartie(partie);
}

// Tout ce qui dépend d'un choix de la fenêtre « nouvelle partie » : bots, points, avertissement.
function actualiserNouvelle() {
  const f = $('fenetre').querySelector('.partie');
  const objectif = reglages[cleObjectif()];
  f.elements.objectifVu.value = objectif;
  f.querySelector('[data-note]').hidden = reglages.marins || !([4, 6].includes(reglages.joueurs) && objectif >= 14);
  maj($('bots'), D.bots(reglages.niveaux, couleursBots(reglages.couleur, nbBots())));
  sauverReglages(reglages);
}

function dessinerScene() {
  $('scene').innerHTML = dessinScene({ theme: reglages.theme, couleur: COULEURS_JOUEURS[reglages.couleur], autre: COULEURS_JOUEURS[couleursBots(reglages.couleur, 1)[0]] });
}

function montrerJeu() {
  intro?.taire();
  $('accueil').hidden = true;
  $('jeu').hidden = false;
  $('vitesse').value = reglages.vitesse;
}

function montrerAccueil() {
  clearTimeout(minuterie);
  $('jeu').classList.remove('tiroir');
  if (partie) installer(partie); // abandonne proprement une animation en cours
  plateau?.fermer();
  plateau = null;
  $('jeu').hidden = true;
  $('accueil').hidden = false;
  $('accueil').className = 'arrive';
  $('accueil').innerHTML = D.accueil(reglages, enCours(), R.possible);
  dessinerScene();
}

// Lever de rideau : la mer couvre tout, puis se retire et découvre l'île ; le menu se pose autour.
// Au lancement, il attend que le téléphone soit couché. Le navigateur n'autorise le son qu'après un geste :
// tant qu'il le refuse, un gros bouton attend au milieu de l'eau. Ensuite, une touche mène droit au menu.
let intro = null;
async function montrerIntro(lancement = false) {
  const a = $('accueil');
  if (mouvementReduit() || a.classList.contains('intro')) return;
  intro?.taire();
  a.className = 'avant';
  retenirMusique(true);
  if (lancement) {
    if (DEBOUT.matches) await new Promise((suite) => { DEBOUT.addEventListener('change', suite, { once: true }); });
    if (reglages.effets && !(await sonPossible())) {
      a.classList.add('attend');
      await premierGeste();
      await sonPossible();
    }
  }
  a.className = 'intro';
  intro = animerScene(a);
  premierGeste().then(intro.sauter);
  await intro.fini;
  oublierGeste();
  a.className = 'arrive';
  retenirMusique(false);
}
// Une touche n'importe où, ou n'importe quelle touche du clavier. Elle ne sert qu'à ça.
let oublierGeste = () => {};
const premierGeste = () => new Promise((suite) => {
  const geste = (ev) => {
    if (ev.type === 'keydown' && ['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(ev.key)) return;
    ev.preventDefault();
    ev.stopPropagation();
    oublierGeste();
    suite();
  };
  oublierGeste();
  oublierGeste = () => { for (const type of ['click', 'keydown']) document.removeEventListener(type, geste, true); oublierGeste = () => {}; };
  for (const type of ['click', 'keydown']) document.addEventListener(type, geste, true);
});

async function commencer(p = fabriquer()) {
  installer(p);
  if (!p.multi) sauverPartie(partie);
  montrerJeu();
  dessinerPlateau();
  annoncer('');
  if (facteur() > 0 && !mouvementReduit()) {
    occupe = true;
    rendre();
    maj($('consigne'), L.marins(partie.etat) ? 'L’archipel prend forme…' : 'L’île prend forme…');
    $('passer').hidden = false;
    const moi = sequence;
    jouer('tuiles');
    await plateau.entree(() => moi === sequence);
    $('passer').hidden = true;
    if (!enJeu()) return;
    occupe = false;
  }
  annoncer(phrase(voir(etatVu), etatVu.journal[0], HUMAIN));
  entamer();
}
function entamer() {
  rendre();
  if (estMonTour(etatVu)) annoncerMonTour(etatVu);
  planifier();
}

// ---------------------------------------------------------------- à plusieurs

const CLE_SALON = 'terres-estran:salon';
let salon = null; // dernière annonce du serveur
let adresse = location.href.split('?')[0];
let arrivees = []; // états reçus, montrés l'un après l'autre avec leurs scènes
let enScene = false;
const salonConnu = () => { try { return localStorage.getItem(CLE_SALON) || ''; } catch { return ''; } };
const oublierSalon = () => { try { localStorage.removeItem(CLE_SALON); } catch { /* rien à oublier */ } };

let finSignal = null;
function signaler(texte, ms = 0) {
  clearTimeout(finSignal);
  $('reseau').hidden = !texte;
  $('reseau').textContent = texte;
  if (ms) finSignal = setTimeout(direPresence, ms);
}
// Qui manque, et dans combien de temps un bot joue à sa place.
let lienOk = true;
let compteRebours = null;
let annonceA = 0;
function direPresence() {
  clearTimeout(compteRebours);
  if (!salon) { signaler(''); return; }
  if (!lienOk) { signaler('Connexion perdue, on te ramène à ta place…'); return; }
  signaler('');
  if (!partie?.multi) return;
  // Parti depuis peu : le temps avant la relève tourne autour de sa plaque. Ensuite, un bot est à sa place.
  const { meta } = partie;
  const reste = (j) => salon.places[j].releve - (performance.now() - annonceA);
  $('arreter').hidden = !salon.hote; // seul l'hôte peut arrêter la partie
  meta.absents = absents();
  meta.relais = meta.absents.filter((j) => reste(j) <= 0);
  const attentes = meta.absents.map(reste).filter((x) => x > 0);
  if (attentes.length) compteRebours = setTimeout(direPresence, Math.min(...attentes) + 30);
  if (enJeu() && plateau && !enScene) rendre(); else poserChronos();
}

// Un trait qui fait le tour de la plaque et se vide dans le sens des aiguilles d'une montre. Il est posé après coup : redessiner une plaque ne le fait pas repartir.
let chronos = []; // { j, fin, total } : ceux dont le temps court
// Mes dix dernières secondes s'entendent : tic, tac.
let horloge = null;
function ticTac() {
  clearTimeout(horloge);
  const c = partie?.multi && chronos.find((x) => x.j === HUMAIN);
  const reste = c ? c.fin - performance.now() : 0;
  if (reste <= 0) return;
  if (reste > 10000) { horloge = setTimeout(ticTac, reste - 10000); return; }
  const n = Math.ceil(reste / 1000);
  if (n * 1000 - reste < 200) jouer('tic', { vitesse: n % 2 ? 0.8 : 1, volume: n > 5 ? 0.75 : 1 });
  horloge = setTimeout(ticTac, reste - (n - 1) * 1000 + 5);
}
function poserChronos() {
  const voulus = new Map();
  if (partie?.multi && salon) {
    for (const c of chronos) voulus.set(c.j, { ...c, genre: 'temps' });
    for (const j of partie.meta.absents ?? []) if (!partie.meta.relais?.includes(j)) voulus.set(j, { fin: annonceA + salon.places[j].releve, total: salon.delai, genre: 'absence' });
  }
  // Mon temps tourne autour de mon gros bouton, celui des autres autour de leur nom.
  const places = [[HUMAIN, document.querySelector('#actions .principal')], ...[...document.querySelectorAll('.siege')]
    .map((s) => [Number(s.dataset.j), s.querySelector('.entete')]).filter(([j]) => j !== HUMAIN)];
  for (const [j, place] of places) {
    if (!place) continue;
    const c = voulus.get(j);
    const cle = c ? `${c.genre}${Math.round(c.fin / 200)}` : '';
    const ancien = place.querySelector('.chrono');
    if ((ancien?.dataset.cle ?? '') === cle) continue;
    ancien?.remove();
    if (!c) continue;
    place.insertAdjacentHTML('beforeend', `<svg class="chrono ${c.genre}" data-cle="${cle}" aria-hidden="true">${['piste', 'reste'].map((x) => `<rect class="${x}" width="100%" height="100%" rx="${j === HUMAIN ? '50%' : 15}" pathLength="1"/>`).join('')}</svg>`);
    const trait = place.querySelector('.reste');
    const anims = [trait.animate([{ strokeDashoffset: 2 }, { strokeDashoffset: 1 }], { duration: c.total, fill: 'forwards' })];
    if (c.genre === 'temps') { // orange à 20 secondes de la fin, rouge à 10
      const quand = (s) => Math.max(0, 1 - s * 1000 / c.total);
      const teintes = [['#2f7d49', 0, quand(20)], ['#f0911c', quand(20), quand(10)], ['#e0342a', quand(10), 1]].filter(([, a, b]) => b > a);
      anims.push(trait.animate(teintes.flatMap(([stroke, a, b]) => [{ stroke, offset: a }, { stroke, offset: b }]), { duration: c.total, fill: 'forwards' }));
    }
    for (const a of anims) a.currentTime = Math.max(0, c.total - (c.fin - performance.now()));
  }
}

function ouvrirAmis(code = salonConnu(), erreur = '') { ouvrir(D.amis(reglages, code, erreur)); }

function rejoindre(ou) {
  const nom = $('fenetre').querySelector('[name="nom"]').value.trim();
  reglages.nom = nom || 'Toi';
  sauverReglages(reglages);
  salon = null;
  lienOk = true;
  R.connecter({ nom: nom || 'Joueur', couleur: reglages.couleur, ...ou }, surMessage, (ok) => { lienOk = ok; if (salon) direPresence(); else if (!ok) signaler('Le serveur ne répond pas…'); });
}

function quitterMulti() {
  $('arreter').hidden = true;
  R.fermer();
  salon = null;
  arrivees = [];
  chronos = [];
  ticTac();
  direPresence();
  sequence += 1;
  HUMAIN = 0;
  partie = chargerPartie(); // la partie en solo n'a pas bougé
}

function surMessage(m) {
  if (m.t === 'adresse') { adresse = m.adresse; if (salon && !salon.enJeu) montrerSalon(); } else if (m.t === 'erreur') {
    if (partie?.multi) { quitterMulti(); montrerAccueil(); } else { salon = null; signaler(''); }
    ouvrirAmis(undefined, m.erreur);
  } else if (m.t === 'salon') {
    salon = m;
    annonceA = performance.now();
    try { localStorage.setItem(CLE_SALON, m.code); } catch { /* il faudra retaper le code */ }
    direPresence();
    if (!m.enJeu) montrerSalon();
  } else if (m.t === 'chrono') {
    chronos = m.liste.map((c) => ({ ...c, fin: performance.now() + c.reste }));
    poserChronos();
    ticTac();
  } else if (m.t === 'temps') signaler('Temps écoulé', 2500);
  else if (m.t === 'refus') {
    if (!partie?.multi) return;
    if (!R.enSuspens() && !enScene) { occupe = false; rendre(); }
    annoncer(echapper(m.erreur), 'erreur');
  } else if (m.t === 'etat') {
    m.etat.numero = m.n;
    if (!partie?.multi) entrerMulti(m); else { arrivees.push(m.etat); suivre(); }
  }
}
const absents = () => salon.places.flatMap((p, i) => (p.present ? [] : [i]));

function montrerSalon() {
  $('arreter').hidden = true;
  if (partie?.multi) { sequence += 1; partie = chargerPartie(); HUMAIN = 0; arrivees = []; }
  if (enJeu()) montrerAccueil();
  ouvrir(D.salon(salon, adresse), () => { if (salon && !salon.enJeu) quitterMulti(); });
}

async function entrerMulti({ etat, niveaux }) {
  HUMAIN = salon.moi;
  $('arreter').hidden = !salon.hote;
  const f = $('fenetre');
  f.onclose = null;
  f.close();
  const p = { multi: true, etat, meta: { humain: HUMAIN, niveaux, absents: absents(), nomsNiveaux: niveaux.map((n) => (n ? `bot ${NIVEAUX[n].nom.toLowerCase()}` : 'joueur')) } };
  enScene = true;
  if (etat.journal.length === 1) await commencer(p);
  else { installer(p); montrerJeu(); dessinerPlateau(); annoncer(''); entamer(); }
  enScene = false;
  if (partie === p) { R.envoyer({ t: 'vu', n: etat.numero }); suivre(); }
}

// Montre ce qui est arrivé, dans l'ordre. Trop de retard (retour d'une coupure, onglet caché) : on saute à maintenant.
async function suivre() {
  if (enScene) return;
  enScene = true;
  while (arrivees.length && partie?.multi && enJeu()) {
    const p = partie;
    if (!L.joueursAttendus(arrivees.at(-1)).includes(HUMAIN)) ui = { ...uiVide(), joueur: ui.joueur }; // mon temps est passé
    const nouveau = arrivees.at(-1).journal.length - p.etat.journal.length;
    if (arrivees.length > 5 || nouveau > 14 || document.hidden || DEBOUT.matches) {
      const etat = arrivees.at(-1);
      arrivees = [];
      const garde = ui;
      p.etat = etat;
      installer(p);
      if (etat.phase === 'defausse') ui = garde; // une défausse en cours de choix n'est pas perdue
      entamer();
    } else await changer(arrivees.shift());
    if (partie !== p) break;
    R.envoyer({ t: 'vu', n: p.etat.numero });
  }
  enScene = false;
  if (R.enSuspens() && partie?.multi && enJeu()) { occupe = true; rendre(); }
}

function fabriquer() {
  const bots = D.NOMS_BOTS.slice(0, nbBots()).map((nom, i) => ({ nom, niveau: reglages.niveaux[i] }));
  const autres = couleursBots(reglages.couleur, bots.length);
  const niveaux = [null, ...bots.map((b) => b.niveau)];
  const etat = creerPartie({
    joueurs: [{ nom: reglages.nom, couleur: reglages.couleur }, ...bots.map(({ nom }, i) => ({ nom, couleur: autres[i] }))],
    objectif: reglages.marins ? reglages.objectifMarins : reglages.objectif, marins: reglages.marins,
  }, alea);
  return { etat, meta: { humain: HUMAIN, niveaux, nomsNiveaux: niveaux.map((n) => (n ? `bot ${NIVEAUX[n].nom.toLowerCase()}` : '')) } };
}

// ---------------------------------------------------------------- démarrage

function demarrer() {
  peindreTable();
  brancherSons(reglages);
  brancherInstallation(() => { const z = $('installation'); if (z) z.innerHTML = conseilInstallation(); });
  $('ouvrir-tiroir').innerHTML = icone('menu');
  PETIT.addEventListener('change', () => { if (enJeu()) { dessinerPlateau(); rendre(); } }); // fenêtre redimensionnée
  DEBOUT.addEventListener('change', planifier); // la partie s'arrête debout, et repart couchée
  window.estran = { sons: etatSons, couper: R.couper, etat: () => partie?.etat }; // pour les vérifications automatiques
  $('vitesse').innerHTML = D.optionsVitesse(reglages.vitesse);
  $('vitesse').addEventListener('change', (ev) => {
    reglages.vitesse = ev.target.value;
    sauverReglages(reglages);
    planifier();
  });
  const reprise = chargerPartie();
  if (reprise && reprise.etat.phase !== 'fin') installer(reprise);
  montrerAccueil();
  const invite = R.possible && new URLSearchParams(location.search).get('salon');
  montrerIntro(true).then(() => { if (invite) ouvrirAmis(invite.toUpperCase().slice(0, 4)); });
}
demarrer();
