// Panneaux autour du plateau : joueurs et réserves, dés, banque, journal, main, actions.
// Chaque fonction reçoit la vue filtrée du joueur humain et renvoie du HTML.
import { RESSOURCES, COUTS, taille, contient } from '../moteur/constantes.js';
import * as L from '../moteur/lecture.js';
import { SCENARIOS } from '../plateau/base.js';
import { icone, jetonRessource, COULEURS_JOUEURS, COULEURS_RESSOURCES, pieceColonie, pieceVille } from './icones.js';
import { echapper, CARTES, OBJETS, lot, phrase, nomJoueur, nomRessource } from './textes.js';
import { statistiques } from '../moteur/statistiques.js';
import { grapheDes, grapheBlocages } from './graphes.js';
import { LECTURE_OFFRE } from './temps.js';

const GRISE = { base: '#0000', clair: '#0000', fonce: '#0000' };

// Pièces restantes, posées sur la table devant chaque joueur. Une pièce utilisée laisse son empreinte.
function reserve(p, sc) {
  const c = COULEURS_JOUEURS[p.couleur];
  let s = '';
  for (let i = 0; i < sc.pieces.route; i++) {
    const la = i < p.pieces.route;
    const incl = ((i * 37) % 9) - 4;
    s += `<g transform="translate(${8 + i * 15} 16) rotate(${la ? incl : 0})">${la
      ? `<rect x="-2.600" y="-10" width="7" height="24" rx="2.500" fill="#0004"/><rect x="-3.500" y="-12" width="7" height="24" rx="2.500" fill="${c.base}" stroke="#1d1712" stroke-width="1.300"/><rect x="-1.900" y="-10" width="1.800" height="20" rx=".9" fill="${c.clair}"/>`
      : '<rect x="-3" y="-11.500" width="6" height="23" rx="2.500" class="empreinte"/>'}</g>`;
  }
  const rang = (n, total, x0, pas, k, dessin, y) => {
    for (let i = 0; i < total; i++) {
      s += `<g transform="translate(${x0 + i * pas} ${y}) scale(${k})" ${i < n ? '' : 'class="absent"'}>${dessin(i < n ? c : GRISE)}</g>`;
    }
  };
  rang(p.pieces.colonie, sc.pieces.colonie, 12, 21, 0.56, pieceColonie, 48);
  rang(p.pieces.ville, sc.pieces.ville, 126, 26, 0.48, pieceVille, 50);
  return `<svg class="reserve" viewBox="0 0 262 64" role="img" aria-label="En réserve : ${p.pieces.route} routes, ${p.pieces.colonie} colonies, ${p.pieces.ville} villes">${s}
    <text x="260" y="21" text-anchor="end">${p.pieces.route}</text><text x="260" y="54" text-anchor="end">${p.pieces.colonie} · ${p.pieces.ville}</text></svg>`;
}

const derniereProduction = (v) => {
  const ev = v.journal.findLast((x) => x.t === 'production');
  return ev?.tour === v.tour && v.phase !== 'fin' ? ev : null;
};

// desVus : dés posés à côté du joueur qui les a lancés, pendant tout son tour.
export function joueurs(v, meta, { desVus, plis, compact }) {
  const sc = SCENARIOS[v.scenario];
  const prod = derniereProduction(v);
  const attendus = L.joueursAttendus(v);
  return v.joueurs.map((p) => {
    const c = COULEURS_JOUEURS[p.couleur];
    const moi = p.id === meta.humain;
    const cache = moi ? L.cartesPoint(v, p.id) : 0;
    const gains = prod?.gains[p.id];
    const plie = Boolean(plis.reserves[p.id]);
    const info = (ico, n, titre, marque = '') => `<span class="info ${marque}" title="${titre}">${icone(ico)}<b>${n}</b><span class="sr">${titre}</span></span>`;
    return `<div class="siege" data-j="${p.id}"><section class="natte ${v.actif === p.id ? 'actif' : ''} ${attendus.includes(p.id) ? 'attendu' : ''}" style="--c:${c.base};--cf:${c.fonce};--ct:${c.texte}">
      <header ${compact ? `data-act="voirJoueur" data-val="${p.id}"` : ''}><h2>${echapper(p.nom)}</h2><small>${moi ? (p.nom === 'Toi' ? '' : 'toi') : meta.nomsNiveaux[p.id]}</small>
        <span class="score" title="Points visibles${cache ? `, plus ${cache} carte(s) Point secrète(s)` : ''}"><b>${L.pointsPublics(v, p.id)}</b>${cache ? `<i>+${cache}</i>` : ''}</span>
        <button class="chevron" data-act="plierReserve" data-val="${p.id}" data-k="pli${p.id}" aria-expanded="${!plie}" title="${plie ? 'Afficher' : 'Réduire'} les pièces en réserve" aria-label="Pièces en réserve de ${echapper(p.nom)}"></button></header>
      <div class="infos">
        ${info('main', p.nbCartes, `${p.nbCartes} cartes ressource en main`, `en-main ${p.nbCartes > 7 ? 'alerte' : ''}`)}
        ${info('carte', p.nbDev, `${p.nbDev} cartes développement en main`)}
        ${info('chevalier', p.chevaliers, `${p.chevaliers} chevaliers joués${v.armee === p.id ? ' : Armée la plus puissante, 2 points' : ''}`, v.armee === p.id ? 'titre' : '')}
        ${info('routes', p.longueur, `Route continue de ${p.longueur}${v.routeLongue === p.id ? ' : Route la plus longue, 2 points' : ''}`, v.routeLongue === p.id ? 'titre' : '')}
        <span class="gains">${gains ? `+ ${lot(gains)}` : ''}</span>
      </div>${plie ? '' : reserve(p, sc)}</section>
      <div class="place-des">${desVus?.j === p.id ? `${face(desVus.des[0])}${face(desVus.des[1])}<b class="${desVus.des[0] + desVus.des[1] === 7 ? 'sept' : ''}">${desVus.des[0] + desVus.des[1]}</b>` : ''}</div></div>`;
  }).join('');
}

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
export const face = (n) => `<svg class="de" viewBox="0 0 60 60" aria-hidden="true"><rect x="2" y="2" width="56" height="56" rx="12"/>${
  (PIPS[n] || []).map((k) => `<circle cx="${15 + (k % 3) * 15}" cy="${15 + Math.floor(k / 3) * 15}" r="5.200"/>`).join('')}</svg>`;

export const tour = (v) => `<span>${v.tour ? `Tour <b>${v.tour}</b>` : 'Mise en place'}</span><span>Objectif <b>${v.objectif} points</b></span>`;

// La banque ne se montre que lorsqu'elle manque de quelque chose.
export function penurie(v) {
  const vides = RESSOURCES.filter((r) => v.banque[r] === 0);
  const pioche = v.nbPioche === 0 ? 'Il ne reste aucune carte développement.' : '';
  if (!vides.length) return pioche;
  return `La banque n’a plus de ${vides.map((r) => jetonRessource(r)).join('')} ${pioche}`;
}

export function stats(v, moi) {
  const s = statistiques(v.journal, v.joueurs.length);
  return `<h4>Totaux des dés</h4>${grapheDes(s, 62)}<h4>Productions bloquées par le voleur</h4>${grapheBlocages(v, s, moi)}`;
}

export function journal(v, moi) {
  const lignes = [];
  let bloc = [];
  let entete = '';
  const fermer = () => { if (bloc.length || entete) lignes.push(`<li>${entete}${bloc.map((x) => `<p>${x}</p>`).join('')}</li>`); };
  for (const ev of v.journal.slice(-160)) {
    if (ev.t === 'tour') { fermer(); bloc = []; entete = `<h4>Tour ${ev.tour} · ${nomJoueur(v, ev.j, moi)}</h4>`; continue; }
    const p = phrase(v, ev, moi);
    if (p) bloc.push(p);
  }
  fermer();
  return lignes.reverse().join('');
}

export function main(v, moi) {
  const p = v.joueurs[moi];
  const taux = L.tauxBanque(v, moi);
  const gains = derniereProduction(v)?.gains[moi] || {};
  return RESSOURCES.map((r) => `<div data-r="${r}" class="carte-r ${p.ressources[r] ? '' : 'zero'}" style="--f:${COULEURS_RESSOURCES[r].fond};--l:${COULEURS_RESSOURCES[r].clair}"
    title="${nomRessource(r)} : ${p.ressources[r]} (échange banque ${taux[r]}:1)">${icone(r)}<span class="sr">${nomRessource(r)}</span><b>${p.ressources[r]}</b>${gains[r] ? `<em>+${gains[r]}</em>` : ''}</div>`).join('');
}

export function cartesDev(v, moi, ouverte) {
  const p = v.joueurs[moi];
  const types = Object.keys(CARTES).filter((t) => p.dev.some((c) => c.type === t));
  return types.map((t) => {
    const n = p.dev.filter((c) => c.type === t).length;
    const jouable = L.refusDev(v, moi, t) === null;
    return `<button class="carte-d ${jouable ? 'jouable' : ''} ${ouverte === t ? 'choisie' : ''}" data-act="ouvrirDev" data-val="${t}" data-k="dev-${t}">
      ${icone(t)}<span>${CARTES[t].court || CARTES[t].nom}</span>${n > 1 ? `<b>×${n}</b>` : ''}</button>`;
  }).join('');
}

// Raison qui empêche de construire, ou null.
export function empechement(v, moi, objet) {
  const p = v.joueurs[moi];
  if (v.phase === 'fin') return 'La partie est terminée.';
  if (v.actif !== moi) return 'Attends ton tour.';
  if (v.phase === 'lancer') return 'Lance d’abord les dés.';
  if (v.phase !== 'principal') return 'Termine d’abord l’action en cours.';
  if (objet !== 'developpement' && p.pieces[objet] === 0) return `Plus de ${OBJETS[objet].nom.toLowerCase()} en réserve.`;
  if (objet === 'developpement' && v.nbPioche === 0) return 'La pioche est vide.';
  const manque = RESSOURCES.filter((r) => p.ressources[r] < (COUTS[objet][r] || 0));
  if (manque.length) return `Il te manque : ${manque.map((r) => `${COUTS[objet][r] - p.ressources[r]} ${nomRessource(r)}`).join(', ')}.`;
  if (objet === 'route' && L.aretesRoute(v, moi).length === 0) return 'Aucun emplacement libre pour une route.';
  if (objet === 'colonie' && L.sommetsColonie(v, moi).length === 0) return 'Aucun emplacement : prolonge d’abord tes routes.';
  if (objet === 'ville' && L.sommetsVille(v, moi).length === 0) return 'Il faut une colonie à transformer.';
  return null;
}

// Seules les constructions possibles tout de suite sont proposées ; le menu « Construire » les montre
// toutes, avec leur coût et ce qui manque.
export function actions(v, moi, mode, occupe, menuOuvert) {
  const p = v.joueurs[moi];
  const touche = (t) => `<kbd>${t}</kbd>`;
  const objets = Object.entries(OBJETS).map(([o, { nom }]) => ({ o, nom, refus: empechement(v, moi, o) }));
  const dessin = (o) => icone(o === 'developpement' ? 'carte' : o);
  const cout = (o) => RESSOURCES.flatMap((r) => Array.from({ length: COUTS[o][r] || 0 }, (_, i) =>
    jetonRessource(r, null, p.ressources[r] > i ? '' : 'manque'))).join('');
  const menu = objets.map(({ o, nom, refus }) => `<button class="ligne-batir" data-act="batir" data-val="${o}" data-k="m-${o}" aria-disabled="${refus !== null}" title="${echapper(refus || `Construire : ${nom}`)}">
    ${dessin(o)}<span>${nom}</span><span class="cout">${cout(o)}</span>${touche({ route: 'R', colonie: 'C', ville: 'V', developpement: 'D' }[o])}</button>`).join('');
  const possibles = objets.filter((x) => x.refus === null).map(({ o, nom }) =>
    `<button class="batir ${mode === o ? 'choisi' : ''}" data-act="batir" data-val="${o}" data-k="b-${o}" aria-disabled="false" title="Construire : ${nom}">${dessin(o)}<span>${nom}</span></button>`).join('');
  const monTour = v.actif === moi && v.phase !== 'fin';
  const peutEchanger = monTour && v.phase === 'principal' && taille(p.ressources) > 0;
  const principal = monTour && v.phase === 'lancer'
    ? `<button class="principal" data-act="lancer" data-k="main" ${occupe ? 'disabled' : ''}>Lancer les dés${touche('Espace')}</button>`
    : `<button class="principal" data-act="finTour" data-k="main" ${monTour && v.phase === 'principal' ? '' : 'disabled'}>Terminer le tour${touche('T')}</button>`;
  return `${menuOuvert ? `<div class="menu-batir" role="group" aria-label="Toutes les constructions">${menu}</div>` : ''}${possibles}
    <button class="batir deplier" data-act="plier" data-val="batir" data-k="pli-batir" aria-expanded="${Boolean(menuOuvert)}" title="Toutes les constructions et leur coût">${icone('ville')}<span>Construire</span></button>
    <button class="batir echanger" data-act="echanger" data-k="ech" aria-disabled="${!peutEchanger}" title="Échanger avec la banque ou les joueurs (touche E)">${icone('echange')}<span>Échanger</span></button>${principal}`;
}

export const offrePossible = (v, moi) => contient(v.joueurs[moi].ressources, v.offre.recoit);

// Petits boutons d'affichage et de son, en haut à droite.
export function outils(r) {
  const b = (act, ico, titre, actif) => `<button data-act="${act}" data-k="o-${act}" title="${titre}" aria-label="${titre}" ${actif === undefined ? '' : `aria-pressed="${actif}"`}>${icone(ico)}</button>`;
  return `${b('vue3d', 'cube', `Vue 3D légère : ${r.vue3d ? 'activée' : 'désactivée'} (touche 3)`, r.vue3d)}${b('zoomMoins', 'moins', 'Éloigner (touche -)')}${b('zoomPlus', 'plus', 'Rapprocher (touche +)')}
    ${b('focus', 'viseur', `Suivre les constructions : ${r.focus ? 'oui' : 'non'} (touche F)`, r.focus)}${b('musique', 'note', `Musique : ${r.musique ? 'activée' : 'coupée'}`, r.musique)}${b('effets', 'son', `Effets sonores : ${r.effets ? 'activés' : 'coupés'}`, r.effets)}`;
}

export function consigne(v, meta, ui) {
  const moi = meta.humain;
  const nom = echapper(v.joueurs[v.actif].nom);
  if (v.phase === 'fin') return 'Partie terminée';
  if (ui.occupe && v.phase === 'lancer') return v.actif === moi ? 'Tes dés roulent…' : `<b>${nom}</b> lance les dés`;
  if (ui.fantome) return ui.compact ? 'Touche encore pour <b>poser</b>' : 'Clique encore au même endroit pour <b>poser</b>';
  if (v.phase === 'defausse' && v.defausses[moi]) return `Un 7 ! Défausse <b>${v.defausses[moi]} cartes</b>`;
  if (v.phase === 'defausse') return 'Un 7 ! Les joueurs trop chargés défaussent…';
  if (v.phase === 'echange' && v.offre.de !== moi && v.offre.cibles.includes(moi) && v.offre.reponses[moi] === undefined) return `<b>${nom}</b> propose un échange${ui.compact ? '' : ' à toute la table'}`;
  if (v.actif !== moi) return `Au tour de <b>${nom}</b>`;
  switch (v.phase) {
    case 'placementColonie': return `Place ta <b>${v.placement.index < v.joueurs.length ? 'première' : 'deuxième'} colonie</b>`;
    case 'placementRoute': return 'Pose une <b>route</b> contre cette colonie';
    case 'lancer': return 'À toi : <b>lance les dés</b>';
    case 'voleur': return 'Pose le <b>voleur</b> sur une autre tuile';
    case 'vol': return 'À qui voles-tu <b>une carte</b> ?';
    case 'routesGratuites': return `Pose une <b>route gratuite</b> (encore ${v.routesGratuites})`;
    case 'echange': return 'Les autres joueurs étudient ton offre';
    default:
      if (ui.mode) return `Choisis l’emplacement : <b>${OBJETS[ui.mode].nom.toLowerCase()}</b> <button data-act="annulerMode" class="lien">Annuler</button>`;
      return ui.compact ? 'Construis, échange ou <b>termine</b>' : 'Construis sur le plateau, échange, ou <b>termine ton tour</b>';
  }
}

// ---------------------------------------------------------------- feuille du bas de l'écran

const pas = (act, r, n, max, qui) => `<span class="pas"><button data-act="${act}" data-val="${r}:-1" data-k="${act}${r}-" ${n <= 0 ? 'disabled' : ''} aria-label="Moins de ${nomRessource(r)} ${qui}">−</button>
  <b>${n}</b><button data-act="${act}" data-val="${r}:1" data-k="${act}${r}+" ${n >= max ? 'disabled' : ''} aria-label="Plus de ${nomRessource(r)} ${qui}">+</button></span>`;

const cellule = (act, r, n, max, qui, note = '') => `<div class="cellule ${n ? 'prise' : ''}" style="--f:${COULEURS_RESSOURCES[r].fond}">
  <span class="img" title="${nomRessource(r)}">${icone(r)}<span>${nomRessource(r)}</span></span>${pas(act, r, n, max, qui)}${note ? `<small>${note}</small>` : ''}</div>`;

const grosLot = (l) => RESSOURCES.filter((r) => l[r] > 0).map((r) =>
  `<span class="gros" style="--f:${COULEURS_RESSOURCES[r].fond};--l:${COULEURS_RESSOURCES[r].clair}">${icone(r)}<b>${l[r]}</b><span>${nomRessource(r)}</span></span>`).join('');

const fermer = '<button class="fermer" data-act="fermer" data-k="x" aria-label="Fermer">×</button>';

// Un échange avec la banque est-il possible avec ces deux lots ?
export function lotsPourBanque(v, moi, donne, recoit) {
  const taux = L.tauxBanque(v, moi);
  const unites = [];
  for (const r of RESSOURCES) {
    if ((donne[r] || 0) % taux[r]) return null;
    unites.push(...Array((donne[r] || 0) / taux[r]).fill(r));
  }
  const voulus = RESSOURCES.flatMap((r) => Array(recoit[r] || 0).fill(r));
  if (unites.length === 0 || unites.length !== voulus.length) return null;
  if (RESSOURCES.some((r) => (recoit[r] || 0) > v.banque[r])) return null;
  return unites.map((d, i) => ({ donne: d, recoit: voulus[i] }));
}

// Dernière offre et tout ce qui lui est arrivé, d'après le journal.
export function suiviOffre(v) {
  const i = v.journal.findLastIndex((ev) => ev.t === 'offre');
  if (i < 0) return null;
  const suivi = { ...v.journal[i], reponses: {}, fin: null };
  for (const ev of v.journal.slice(i + 1)) {
    if (ev.t === 'reponse') suivi.reponses[ev.j] = ev.accepte;
    if (['echange', 'offreRefusee', 'offreAnnulee'].includes(ev.t)) { suivi.fin = ev; break; }
  }
  return suivi;
}

function feuilleOffre(v, moi, { attenteOffre, facteur, rester }) {
  const o = suiviOffre(v);
  const mienne = o.j === moi;
  const [jeDonne, jeRecois] = mienne ? [o.donne, o.recoit] : [o.recoit, o.donne];
  const nom = (k, toi) => nomJoueur(v, k, moi, toi);
  const avis = o.cibles.map((k) => {
    const rep = o.reponses[k];
    const [classe, texte] = rep === undefined ? ['attend', k === moi ? 'à toi de répondre' : 'réfléchit…'] : rep ? ['oui', k === moi ? 'tu acceptes' : 'accepte'] : ['non', k === moi ? 'tu refuses' : 'refuse'];
    const bouton = mienne && rep && !o.fin ? `<button class="accepter petit" data-act="conclure" data-val="${k}" data-k="c${k}">Échanger</button>` : '';
    return `<li class="${classe}">${nom(k)}<span>${texte}</span>${bouton}</li>`;
  }).join('');
  let bas;
  if (o.fin) {
    const conclu = o.fin.t === 'echange';
    const texte = conclu
      ? (o.fin.j === moi || o.fin.avec === moi ? `Échange conclu avec ${nom(o.fin.j === moi ? o.fin.avec : o.fin.j)} !` : `${nom(o.fin.j)} échange avec ${nom(o.fin.avec)}.`)
      : o.fin.t === 'offreRefusee' ? 'Personne n’accepte cette offre.' : mienne ? 'Tu retires ton offre.' : `${nom(o.j)} retire son offre.`;
    bas = rester // mon offre refusée par tous : je peux en composer une autre sans rouvrir la fenêtre
      ? `<div class="duo"><p class="issue non">${texte}</p><button class="plein" data-act="reinitialiser" data-k="re">Réinitialiser</button></div>`
      : `<p class="issue ${conclu ? 'oui' : 'non'}">${texte}</p>`;
  } else if (mienne) {
    bas = '<div class="duo"><button class="refuser" data-act="annulerOffre" data-k="ann">Retirer mon offre</button></div>';
  } else if (!o.cibles.includes(moi)) {
    bas = '<p class="issue">Cette offre ne te concerne pas.</p>';
  } else if (o.reponses[moi] !== undefined) {
    bas = `<p class="issue">${o.reponses[moi] ? `${nom(o.j)} choisit avec qui échanger…` : 'Les autres joueurs répondent…'}</p>`;
  } else if (!offrePossible(v, moi)) {
    const manque = Object.fromEntries(RESSOURCES.map((r) => [r, Math.max(0, (o.recoit[r] || 0) - v.joueurs[moi].ressources[r])]));
    bas = `<div class="impossible"><p>Tu ne peux pas accepter : il te manque ${lot(manque)}</p><button class="refuser" data-act="repondre" data-val="0" data-k="non">Passer</button>
      <span class="jauge"><i style="animation-duration:${LECTURE_OFFRE * facteur}ms;animation-delay:-${Math.round(attenteOffre)}ms"></i></span></div>`;
  } else {
    bas = `<div class="duo"><button class="refuser" data-act="repondre" data-val="0" data-k="non">Refuser</button>
      <button class="accepter" data-act="repondre" data-val="1" data-k="oui">Accepter</button></div>`;
  }
  return `<h3>${mienne ? 'Ton offre à toute la table' : `<span>${nom(o.j)} propose un échange à tous</span>`}${rester ? fermer : ''}</h3>
    <div class="troc"><div><small>Tu donnes</small>${grosLot(jeDonne)}</div>${icone('echange')}<div><small>Tu reçois</small>${grosLot(jeRecois)}</div></div>
    <ul class="avis">${avis}</ul>${bas}`;
}

// Détail d'un joueur, sur petit écran : ses pièces en réserve et ses compteurs en toutes lettres.
function ficheJoueur(v, j, moi) {
  const p = v.joueurs[j];
  const ligne = (ico, texte) => `<li>${icone(ico)}${texte}</li>`;
  return `<h3><span>${nomJoueur(v, j, moi)} · ${L.pointsPublics(v, j)} point${L.pointsPublics(v, j) > 1 ? 's' : ''}</span>${fermer}</h3>${reserve(p, SCENARIOS[v.scenario])}
    <ul class="detail">${ligne('main', `${p.nbCartes} cartes ressource en main`)}${ligne('carte', `${p.nbDev} cartes développement`)}
    ${ligne('chevalier', `${p.chevaliers} chevaliers joués${v.armee === j ? ', <b>Armée la plus puissante</b>' : ''}`)}${ligne('routes', `route continue de ${p.longueur}${v.routeLongue === j ? ', <b>Route la plus longue</b>' : ''}`)}</ul>`;
}

// Contenu de la feuille qui monte du bas de l'écran, ou '' s'il n'y a rien à afficher.
export function feuille(v, meta, ui, scene) {
  const moi = meta.humain;
  const p = v.joueurs[moi];
  const attendu = L.joueursAttendus(v).includes(moi);

  if (v.phase === 'echange' || scene.resultat) return feuilleOffre(v, moi, scene);
  if (ui.panneau === 'refusee') return feuilleOffre(v, moi, { ...scene, rester: true });
  if (v.phase === 'defausse' && attendu) {
    const n = v.defausses[moi];
    const choisi = taille(ui.lot);
    return `<h3>Défausse ${n} cartes</h3><p>Tu as plus de 7 cartes : la moitié retourne à la banque.</p>
      <div class="rangee">${RESSOURCES.map((r) => cellule('ajuster', r, ui.lot[r] || 0, choisi >= n ? ui.lot[r] || 0 : p.ressources[r], 'à défausser')).join('')}</div>
      <div class="duo"><button class="plein" data-act="defausser" data-k="ok" ${choisi === n ? '' : 'disabled'}>Défausser ${choisi} / ${n}</button></div>`;
  }
  if (v.phase === 'vol' && attendu) {
    return `<h3>À qui voles-tu une carte ?</h3><div class="choix">${v.victimes.map((k) =>
      `<button data-act="voler" data-val="${k}" data-k="v${k}">${nomJoueur(v, k, moi)}<small>${v.joueurs[k].nbCartes} carte${v.joueurs[k].nbCartes > 1 ? 's' : ''} · ${L.pointsPublics(v, k)} pts</small></button>`).join('')}</div>`;
  }
  if (ui.joueur !== null) return ficheJoueur(v, ui.joueur, moi);
  if (v.actif !== moi && !ui.dev) return '';

  if (ui.panneau === 'echange' && v.phase === 'principal') {
    const taux = L.tauxBanque(v, moi);
    const { donne, recoit } = ui;
    const pret = taille(donne) > 0 && taille(recoit) > 0;
    const banqueOk = lotsPourBanque(v, moi, donne, recoit) !== null;
    return `<h3>Échanger ${fermer}</h3>
      <div class="etage"><b>Tu donnes</b><div class="rangee">${RESSOURCES.map((r) => cellule('donner', r, donne[r] || 0, recoit[r] ? 0 : p.ressources[r], 'à donner', `banque <em class="${taux[r] < 4 ? 'port' : ''}">${taux[r]}:1</em>`)).join('')}</div></div>
      <div class="etage"><b>Tu reçois</b><div class="rangee">${RESSOURCES.map((r) => cellule('recevoir', r, recoit[r] || 0, donne[r] ? 0 : 19, 'à recevoir')).join('')}</div></div>
      <div class="duo"><button class="plein second" data-act="versBanque" data-k="bq" ${banqueOk ? '' : 'disabled'}>Échanger avec la banque</button>
      <button class="plein" data-act="versJoueurs" data-k="jr" ${pret ? '' : 'disabled'}>Proposer à toute la table</button></div>`;
  }
  if (ui.dev && p.dev.some((c) => c.type === ui.dev)) {
    const t = ui.dev;
    const refus = L.refusDev(v, moi, t);
    let choix = '';
    if (refus === null && t === 'monopole') {
      choix = `<div class="ressources">${RESSOURCES.map((r) => `<button data-act="monopole" data-val="${r}" data-k="m${r}">${jetonRessource(r)}${nomRessource(r)}</button>`).join('')}</div>`;
    } else if (refus === null && t === 'innovation') {
      const requis = Math.min(2, taille(v.banque));
      const n = taille(ui.lot);
      choix = `<div class="rangee">${RESSOURCES.map((r) => cellule('ajuster', r, ui.lot[r] || 0, n >= requis ? ui.lot[r] || 0 : v.banque[r], 'à prendre', v.banque[r] === 0 ? 'épuisé' : '')).join('')}</div>
        <div class="duo"><button class="plein" data-act="innovation" data-k="ok" ${n === requis ? '' : 'disabled'}>Prendre ${n} / ${requis}</button></div>`;
    } else if (refus === null) {
      choix = `<div class="duo"><button class="plein" data-act="${t === 'routes' ? 'jouerRoutes' : 'jouerChevalier'}" data-k="ok">Jouer cette carte</button></div>`;
    }
    return `<h3>${CARTES[t].nom} ${fermer}</h3><p>${CARTES[t].texte}</p>${choix || `<p class="refus">${refus}</p>`}`;
  }
  return '';
}
