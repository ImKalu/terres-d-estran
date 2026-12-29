// Panneaux autour du plateau : joueurs et réserves, dés, banque, journal, main, actions.
// Chaque fonction reçoit la vue filtrée du joueur humain et renvoie du HTML.
import { RESSOURCES, COUTS, taille, contient } from '../moteur/constantes.js';
import * as L from '../moteur/lecture.js';
import { SCENARIOS } from '../plateau/base.js';
import { icone, jetonRessource, COULEURS_JOUEURS, COULEURS_RESSOURCES } from './icones.js';
import { theme, choix as pieces } from './themes.js';
import { echapper, CARTES, OBJETS, lot, phrase, nomJoueur, nomRessource } from './textes.js';
import { statistiques } from '../moteur/statistiques.js';
import { grapheDes, grapheBlocages } from './graphes.js';
import { LECTURE_OFFRE } from './temps.js';

const GRISE = { base: '#0000', clair: '#0000', fonce: '#0000' };

// Pièces restantes, posées sur la table devant chaque joueur. Une pièce utilisée laisse son empreinte.
function reserve(p, sc) {
  const c = COULEURS_JOUEURS[p.couleur];
  const { colonie, ville } = theme(pieces.theme).plat;
  let s = '';
  for (let i = 0; i < sc.pieces.route; i++) {
    const la = i < p.pieces.route;
    const incl = ((i * 37) % 9) - 4;
    s += `<g transform="translate(${8 + i * 15} 16) rotate(${la ? incl : 0})">${la
      ? `<rect x="-2.600" y="-10" width="7" height="24" rx="2.500" fill="#0004"/><rect x="-3.500" y="-12" width="7" height="24" rx="2.500" fill="${c.base}" stroke="#1d1712" stroke-width="1.300"/><rect x="-1.900" y="-10" width="1.800" height="20" rx=".9" fill="${c.clair}"/>`
      : '<rect x="-3" y="-11.500" width="6" height="23" rx="2.500" class="empreinte"/>'}</g>`;
  }
  const bateaux = sc.pieces.bateau || 0;
  for (let i = 0; i < bateaux; i++) {
    const la = i < p.pieces.bateau;
    s += `<g transform="translate(${8 + i * 15} 41)"><path d="M-6.500 3H6.500L4.500 7.500H-4.500ZM-.500 2V-8Q6-3 5.500 2Z" ${la ? `fill="${c.base}" stroke="#1d1712" stroke-width="1.300" stroke-linejoin="round"` : 'class="empreinte"'}/></g>`;
  }
  const bas = bateaux ? 74 : 48;
  const rang = (n, total, x0, pas, k, dessin, y) => {
    for (let i = 0; i < total; i++) {
      s += `<g transform="translate(${x0 + i * pas} ${y}) scale(${k})" ${i < n ? '' : 'class="absent"'}>${dessin(i < n ? c : GRISE)}</g>`;
    }
  };
  rang(p.pieces.colonie, sc.pieces.colonie, 12, 21, 0.56, colonie, bas);
  rang(p.pieces.ville, sc.pieces.ville, 126, 26, 0.48, ville, bas + 2);
  return `<svg class="reserve" viewBox="0 0 262 ${bas + 16}" role="img" aria-label="En réserve : ${p.pieces.route} routes, ${bateaux ? `${p.pieces.bateau} bateaux, ` : ''}${p.pieces.colonie} colonies, ${p.pieces.ville} villes">${s}
    <text x="260" y="21" text-anchor="end">${p.pieces.route}</text>${bateaux ? `<text x="260" y="46" text-anchor="end">${p.pieces.bateau}</text>` : ''}<text x="260" y="${bas + 6}" text-anchor="end">${p.pieces.colonie} · ${p.pieces.ville}</text></svg>`;
}

const derniereProduction = (v) => {
  const ev = v.journal.findLast((x) => x.t === 'production');
  return ev?.tour === v.tour && v.phase !== 'fin' ? ev : null;
};

// Une plaque peinte par joueur : son nom, et ses points sur une rondelle. Un appui montre le reste : tous les
// compteurs sur téléphone, les pièces en réserve sur ordinateur. desVus : dés posés près de celui qui les a lancés.
export function joueurs(v, meta, { desVus, plis, compact }) {
  const sc = SCENARIOS[v.scenario];
  const prod = derniereProduction(v);
  const attendus = L.joueursAttendus(v);
  // À 5 ou 6 joueurs, un repère montre qui jouera sans dés juste après ce tour.
  const jumeau = sc.jumeau && v.tour > 0 && v.phase !== 'construction' && !v.speciale && v.phase !== 'fin' ? (v.actif + sc.jumeau) % v.joueurs.length : null;
  return v.joueurs.map((p) => {
    const c = COULEURS_JOUEURS[p.couleur];
    const moi = p.id === meta.humain;
    const cache = moi ? L.cartesPoint(v, p.id) : 0;
    const gains = prod?.gains[p.id];
    const ouvert = compact ? Boolean(plis.infos) : Boolean(plis.pieces[p.id]);
    const info = (ico, n, titre, marque = '') => `<span class="info ${marque}" title="${titre}">${icone(ico)}<b>${n}</b><span class="sr">${titre}</span></span>`;
    const infos = `<div class="infos" ${compact ? `data-act="voirJoueur" data-val="${p.id}"` : ''}>
        ${info('main', p.nbCartes, `${p.nbCartes} cartes ressource en main`, `en-main ${p.nbCartes > 7 ? 'alerte' : ''}`)}
        ${info('carte', p.nbDev, `${p.nbDev} cartes développement en main`)}
        ${info('chevalier', p.chevaliers, `${p.chevaliers} chevaliers joués${v.armee === p.id ? ' : Armée la plus puissante, 2 points' : ''}`, v.armee === p.id ? 'titre' : '')}
        ${info('routes', p.longueur, `${sc.marins ? 'Routes et bateaux d’affilée' : 'Route continue'} : ${p.longueur}${v.routeLongue === p.id ? ' : Route la plus longue, 2 points' : ''}`, v.routeLongue === p.id ? 'titre' : '')}
        <span class="gains">${gains ? lot(gains) : ''}</span></div>`;
    return `<div class="siege" data-j="${p.id}"><section class="natte ${v.actif === p.id ? 'actif' : ''} ${attendus.includes(p.id) ? 'attendu' : ''} ${ouvert ? 'ouverte' : ''}" style="--face:${c.base};--tranche:${c.tranche};--ct:${c.texte}">
      <button class="entete" data-act="${compact ? 'infosJoueurs' : 'pieces'}" data-val="${p.id}" data-k="j${p.id}" aria-expanded="${ouvert}" title="${echapper(p.nom)}${moi ? '' : `, ${meta.nomsNiveaux[p.id]}`} : ${ouvert ? 'réduire' : 'voir'} ${compact ? 'les compteurs' : 'les pièces en réserve'}">
        <span class="nom">${echapper(p.nom)}</span>
        <span class="score" title="Points visibles${cache ? `, plus ${cache} carte(s) Point secrète(s)` : ''}"><b>${L.pointsPublics(v, p.id)}</b>${cache ? `<i>+${cache}</i>` : ''}</span></button>
      ${jumeau === p.id ? `<span class="jumeau" title="${echapper(p.nom)} jouera juste après, sans lancer les dés">${icone('colonie')}</span>` : ''}${compact && !ouvert ? '' : infos}${!compact && ouvert ? reserve(p, sc) : ''}</section>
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
  let tour = null;
  const fermer = () => { if (bloc.length || entete) lignes.push(`<li>${entete}${bloc.map((x) => `<p>${x}</p>`).join('')}</li>`); };
  for (const ev of v.journal.slice(-160)) {
    if (ev.t === 'tour') { fermer(); bloc = []; tour = ev; entete = `<h4>Tour ${ev.tour} ${nomJoueur(v, ev.j, moi)}</h4>`; continue; }
    if (ev.t === 'des' && tour?.tour === ev.tour) { // les dés du tour, à droite de son titre
      entete = `<h4>Tour ${ev.tour} ${nomJoueur(v, ev.j, moi)}<span class="total">${face(ev.des[0])}${face(ev.des[1])}${ev.total}</span></h4>`;
      continue;
    }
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
  return RESSOURCES.map((r) => `<div data-r="${r}" class="carte-r ${p.ressources[r] ? '' : 'zero'}" style="--face:${COULEURS_RESSOURCES[r].fond};--tranche:${COULEURS_RESSOURCES[r].tranche}"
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
  if (v.phase !== 'principal' && v.phase !== 'construction') return 'Termine d’abord l’action en cours.';
  if (objet !== 'developpement' && p.pieces[objet] === 0) return `Plus de ${OBJETS[objet].nom.toLowerCase()} en réserve.`;
  if (objet === 'developpement' && v.nbPioche === 0) return 'La pioche est vide.';
  const manque = RESSOURCES.filter((r) => p.ressources[r] < (COUTS[objet][r] || 0));
  if (manque.length) return `Il te manque : ${manque.map((r) => `${COUTS[objet][r] - p.ressources[r]} ${nomRessource(r)}`).join(', ')}.`;
  if (objet === 'route' && L.aretesRoute(v, moi).length === 0) return 'Aucun emplacement libre pour une route.';
  if (objet === 'bateau' && L.aretesBateau(v, moi).length === 0) return 'Un bateau part d’une de tes colonies sur la côte, ou d’un autre bateau.';
  if (objet === 'colonie' && L.sommetsColonie(v, moi).length === 0) return `Aucun emplacement : prolonge d’abord tes routes${L.marins(v) ? ' ou tes bateaux' : ''}.`;
  if (objet === 'ville' && L.sommetsVille(v, moi).length === 0) return 'Il faut une colonie à transformer.';
  return null;
}

// Le gros bouton, toujours au centre : lancer les dés, puis finir le tour. De chaque côté, l'échange et les
// constructions. Chaque commande garde sa place ; celles qui ne servent pas maintenant sont éteintes, et disent
// pourquoi quand on les touche. Les coûts sont sur la carte posée près du plateau.
export function actions(v, moi, mode, occupe) {
  const p = v.joueurs[moi];
  const bouton = (classe, act, val, ico, nom, touche, titre, etat = '') => `<button class="${classe}" data-act="${act}" ${val ? `data-val="${val}"` : ''} data-k="${val ? `b-${val}` : act === 'echanger' ? 'ech' : 'main'}" ${etat}
    title="${titre}${touche ? ` (touche ${touche})` : ''}" aria-label="${titre}">${icone(ico)}<span>${nom}</span></button>`;
  const monTour = v.actif === moi && v.phase !== 'fin';
  const peutEchanger = monTour && ['principal', 'construction'].includes(v.phase) && taille(p.ressources) > 0;
  const principal = monTour && v.phase === 'construction'
    ? bouton('batir principal', 'passer', '', 'fin', 'Terminer', 'T', 'Terminer ce tour sans dés', occupe ? 'disabled' : '')
    : monTour && v.phase === 'lancer'
    ? bouton('batir principal des', 'lancer', '', 'des', 'Lancer', 'Espace', 'Lancer les dés', occupe ? 'disabled' : '')
    : bouton('batir principal', 'finTour', '', 'fin', 'Terminer', 'T', 'Terminer le tour', monTour && v.phase === 'principal' ? '' : 'disabled');
  const touches = { route: 'R', bateau: 'B', colonie: 'C', ville: 'V', developpement: 'D' };
  const construire = (o) => {
    const refus = empechement(v, moi, o);
    const { nom } = OBJETS[o];
    return bouton(`batir ${mode === o ? 'choisi' : ''}`, 'batir', o, o === 'developpement' ? 'carte' : o, o === 'developpement' ? 'Carte' : nom, touches[o],
      refus ? `${nom} : ${refus}` : `Construire : ${nom}`, `aria-disabled="${refus !== null}"`);
  };
  // Route et bateau partagent une place, colonie et ville une autre : on y voit ce qui est possible, les deux si les deux le sont.
  const voies = L.marins(v) ? ['route', 'bateau'].filter((o) => empechement(v, moi, o) === null) : ['route'];
  if (!voies.length) voies.push('route', 'bateau');
  const batiments = ['colonie', 'ville'].filter((o) => empechement(v, moi, o) === null);
  if (!batiments.length) batiments.push(L.sommetsColonie(v, moi).length || !L.sommetsVille(v, moi).length ? 'colonie' : 'ville');
  return `<div class="cote">${bouton('batir echanger', 'echanger', '', 'echange', 'Échanger', 'E', 'Échanger avec la banque ou les joueurs', `aria-disabled="${!peutEchanger}"`)}${voies.map(construire).join('')}</div>
    ${principal}<div class="cote">${batiments.map(construire).join('')}${construire('developpement')}</div>`;
}

export const offrePossible = (v, moi) => contient(v.joueurs[moi].ressources, v.offre.recoit);

// Boutons d'affichage et de son. Sur ordinateur, le dernier déplie le reste : vitesse, zoom, aide, statistiques.
export function outils(r) {
  const b = (act, ico, titre, actif, classe = '') => `<button class="${classe}" data-act="${act}" data-k="o-${act}" title="${titre}" aria-label="${titre}" ${actif === undefined ? '' : `aria-pressed="${actif}"`}>${icone(ico)}</button>`;
  return `${b('vue3d', 'cube', `Vue 3D légère : ${r.vue3d ? 'activée' : 'désactivée'} (touche 3)`, r.vue3d)}${b('focus', 'viseur', `Suivre les constructions : ${r.focus ? 'oui' : 'non'} (touche F)`, r.focus)}
    ${b('musique', 'note', `Musique : ${r.musique ? 'activée' : 'coupée'}`, r.musique)}${b('effets', 'son', `Effets sonores : ${r.effets ? 'activés' : 'coupés'}`, r.effets)}${b('tiroir', 'menu', 'Plus de réglages', undefined, 'plus-outils')}
    ${b('zoomMoins', 'moins', 'Éloigner (touche -)', undefined, 'reglage')}${b('zoomPlus', 'plus', 'Rapprocher (touche +)', undefined, 'reglage')}`;
}

export function consigne(v, meta, ui) {
  const moi = meta.humain;
  const nom = echapper(v.joueurs[v.actif].nom);
  if (v.phase === 'fin') return 'Partie terminée';
  if (ui.occupe && v.phase === 'lancer') return v.actif === moi ? 'Tes dés roulent…' : `<b>${nom}</b> lance les dés`;
  if (ui.fantome) return ui.compact ? 'Touche encore pour <b>poser</b>' : 'Clique encore au même endroit pour <b>poser</b>';
  if (v.phase === 'defausse' && v.defausses[moi]) return `Un 7 ! Défausse <b>${v.defausses[moi]} cartes</b>`;
  if (v.phase === 'defausse') return 'Un 7 ! Les autres défaussent…';
  if (v.phase === 'echange' && v.offre.de !== moi && v.offre.cibles.includes(moi) && v.offre.reponses[moi] === undefined) return `<b>${nom}</b> propose un échange`;
  if (v.phase === 'or' && v.or[0].j !== moi) return `<b>${echapper(v.joueurs[v.or[0].j].nom)}</b> choisit son or`;
  if (v.phase === 'or') return `De l’or ! Choisis <b>${v.or[0].n} carte${v.or[0].n > 1 ? 's' : ''}</b>`;
  if (v.phase === 'construction' && v.actif !== moi) return `<b>${nom}</b> joue sans dés`;
  if (v.actif !== moi) return `Au tour de <b>${nom}</b>`;
  const marins = L.marins(v);
  switch (v.phase) {
    case 'placementColonie': return `Place ta <b>${v.placement.index < v.joueurs.length ? 'première' : 'deuxième'} colonie</b>`;
    case 'placementRoute': return marins && L.aretesBateau(v, moi).length ? 'Pose une <b>route</b> ou un <b>bateau</b>' : 'Pose une <b>route</b> à côté';
    case 'lancer': return 'À toi : <b>lance les dés</b>';
    case 'voleur': return marins ? 'Bouge le <b>voleur</b> ou le <b>pirate</b>' : 'Pose le <b>voleur</b> ailleurs';
    case 'vol': return 'À qui voles-tu <b>une carte</b> ?';
    case 'routesGratuites': return marins ? `Pose <b>${v.routesGratuites} route${v.routesGratuites > 1 ? 's' : ''} ou bateau${v.routesGratuites > 1 ? 'x' : ''}</b>` : `Pose <b>${v.routesGratuites > 1 ? '2 routes gratuites' : '1 route gratuite'}</b>`;
    case 'echange': return 'Les autres réfléchissent…';
    default:
      if (ui.mode) return `${ui.mode === 'deplacer' ? 'Où va ce <b>bateau</b>' : ui.mode === 'bateau' ? 'Où poser le <b>bateau</b>' : `Où poser la <b>${OBJETS[ui.mode].nom.toLowerCase()}</b>`} ? <button data-act="annulerMode" class="lien" title="Annuler" aria-label="Annuler">${icone('croix')}</button>`;
      return v.phase === 'construction' ? 'Tour sans dés : <b>construis</b>' : 'Construis, échange ou <b>termine</b>';
  }
}

// ---------------------------------------------------------------- fenêtre d'échange, de défausse et de cartes

// Une ligne par ressource, la même partout : flèche rouge vers le haut, ce qui part de ma main ;
// flèche verte vers le bas, ce qui y arrive. n < 0 : je donne. n > 0 : je reçois.
// haut et bas : { act, val, inactif, neutre } pour un bouton, true pour une simple flèche, rien sinon.
const fleche = (sens, r, x) => {
  if (!x) return '<span></span>';
  const classe = `fleche ${x.neutre ? 'neutre' : sens === 'haut' ? 'donne' : 'recoit'}`;
  if (x === true) return `<span class="${classe}">${icone(sens)}</span>`;
  const dire = x.neutre ? `Reprendre : ${nomRessource(r)}` : `${sens === 'haut' ? 'Donner' : 'Recevoir'} : ${nomRessource(r)}`;
  return `<button class="${classe}" data-act="${x.act}" data-val="${x.val || r}" data-k="${x.act}${r}${sens}" ${x.inactif ? 'disabled' : ''} title="${dire}" aria-label="${dire}">${icone(sens)}</button>`;
};
const rang = (r, n, { haut, bas, note = '', manque = false } = {}) => `<div class="rang ${n < 0 ? 'donne' : n > 0 ? 'recoit' : ''} ${manque ? 'manque' : ''}" style="--f:${COULEURS_RESSOURCES[r].fond};--ft:${COULEURS_RESSOURCES[r].tranche}">
  ${fleche('haut', r, haut)}<span class="res" title="${nomRessource(r)}">${icone(r)}<span class="sr">${n < 0 ? 'Tu donnes' : n > 0 ? 'Tu reçois' : ''} ${nomRessource(r)}${manque ? ', il t’en manque' : ''}</span></span><b>${n ? Math.abs(n) : ''}</b>${note ? `<small>${note}</small>` : ''}${fleche('bas', r, bas)}</div>`;

const fermer = `<button class="fermer" data-act="fermer" data-k="x" aria-label="Fermer">${icone('croix')}</button>`;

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

// Une offre, la mienne ou celle d'un autre, présentée comme la fenêtre où je compose les miennes.
function feuilleOffre(v, moi, { attenteOffre, facteur, rester }) {
  const o = suiviOffre(v);
  const mienne = o.j === moi;
  const [jeDonne, jeRecois] = mienne ? [o.donne, o.recoit] : [o.recoit, o.donne];
  const nom = (k, toi) => nomJoueur(v, k, moi, toi);
  const enCours = !o.fin && o.reponses[moi] === undefined && o.cibles.includes(moi);
  const lignes = [...RESSOURCES.filter((r) => jeDonne[r] > 0).map((r) => rang(r, -jeDonne[r], { haut: true, manque: enCours && v.joueurs[moi].ressources[r] < jeDonne[r] })),
    ...RESSOURCES.filter((r) => jeRecois[r] > 0).map((r) => rang(r, jeRecois[r], { bas: true }))].join('');
  // Ce que répondent les autres : un symbole suffit. Un joueur qui accepte mon offre devient un bouton.
  const avis = o.cibles.filter((k) => k !== moi).map((k) => {
    const rep = o.reponses[k];
    const [classe, signe, dire] = rep === undefined ? ['attend', '…', 'réfléchit'] : rep ? ['oui', icone('fin'), 'accepte'] : ['non', icone('croix'), 'refuse'];
    return mienne && rep && !o.fin ? `<li><button class="accepter" data-act="conclure" data-val="${k}" data-k="c${k}" aria-label="Échanger avec ${echapper(v.joueurs[k].nom)}">${nom(k)}${signe}</button></li>`
      : `<li class="${classe}">${nom(k)}<span aria-label="${dire}">${signe}</span></li>`;
  }).join('');
  let bas = '';
  if (o.fin) {
    const conclu = o.fin.t === 'echange';
    if (rester) bas = `<button class="plein" data-act="reinitialiser" data-k="re">${icone('retour')}Réinitialiser</button>`;
    else if (conclu) bas = `<p class="issue oui">${o.fin.j === moi || o.fin.avec === moi ? 'Échange conclu !' : `${nom(o.fin.j)} échange avec ${nom(o.fin.avec)}`}</p>`;
    else bas = `<p class="issue non">${o.fin.t === 'offreRefusee' ? 'Personne n’accepte' : 'Offre retirée'}</p>`;
  } else if (mienne) {
    bas = `<button class="refuser" data-act="annulerOffre" data-k="ann">${icone('croix')}Retirer</button>`;
  } else if (enCours && !offrePossible(v, moi)) {
    bas = `<button class="refuser" data-act="repondre" data-val="0" data-k="non">Passer</button>
      <span class="jauge"><i style="animation-duration:${LECTURE_OFFRE * facteur}ms;animation-delay:-${Math.round(attenteOffre)}ms"></i></span>`;
  } else if (enCours) {
    bas = `<div class="duo"><button class="refuser" data-act="repondre" data-val="0" data-k="non" title="Refuser (touche N)" aria-label="Refuser">${icone('croix')}</button>
      <button class="accepter" data-act="repondre" data-val="1" data-k="oui" title="Accepter (touche O)" aria-label="Accepter">${icone('fin')}</button></div>`;
  }
  return `<h3>${mienne ? 'Ton offre' : `<span>${nom(o.j)} propose</span>`}${rester ? fermer : ''}</h3>
    <div class="rangs">${lignes}</div><div class="suite">${avis ? `<ul class="avis">${avis}</ul>` : ''}${bas}</div>`;
}

// Détail d'un joueur, sur petit écran : ses pièces en réserve et ses compteurs en toutes lettres.
function ficheJoueur(v, j, moi) {
  const p = v.joueurs[j];
  const ligne = (ico, texte) => `<li>${icone(ico)}${texte}</li>`;
  return `<h3><span>${nomJoueur(v, j, moi)} · ${L.pointsPublics(v, j)} point${L.pointsPublics(v, j) > 1 ? 's' : ''}</span>${fermer}</h3>${reserve(p, SCENARIOS[v.scenario])}
    <ul class="detail">${L.pointsIles(v, j) ? ligne('ile', `${L.pointsIles(v, j)} points gagnés sur les petites îles`) : ''}${ligne('main', `${p.nbCartes} cartes ressource en main`)}${ligne('carte', `${p.nbDev} cartes développement`)}
    ${ligne('chevalier', `${p.chevaliers} chevaliers joués${v.armee === j ? ', <b>Armée la plus puissante</b>' : ''}`)}${ligne('routes', `${L.marins(v) ? 'routes et bateaux d’affilée :' : 'route continue de'} ${p.longueur}${v.routeLongue === j ? ', <b>Route la plus longue</b>' : ''}`)}</ul>`;
}

// Contenu de la fenêtre, ou '' s'il n'y a rien à afficher.
export function feuille(v, meta, ui, scene) {
  const moi = meta.humain;
  const p = v.joueurs[moi];
  const attendu = L.joueursAttendus(v).includes(moi);

  if (v.phase === 'echange' || scene.resultat) return feuilleOffre(v, moi, scene);
  if (ui.panneau === 'refusee') return feuilleOffre(v, moi, { ...scene, rester: true });
  if (v.phase === 'defausse' && attendu) {
    const n = v.defausses[moi];
    const choisi = taille(ui.lot);
    return `<h3>Défausse ${n} cartes</h3>
      <div class="rangs">${RESSOURCES.map((r) => rang(r, -(ui.lot[r] || 0), {
    haut: { act: 'ajuster', val: `${r}:1`, inactif: choisi >= n || (ui.lot[r] || 0) >= p.ressources[r] }, bas: { act: 'ajuster', val: `${r}:-1`, neutre: true, inactif: !ui.lot[r] } })).join('')}</div>
      <div class="suite"><button class="plein" data-act="defausser" data-k="ok" ${choisi === n ? '' : 'disabled'}>Défausser ${choisi} / ${n}</button></div>`;
  }
  if (v.phase === 'or' && attendu) {
    const n = Math.min(v.or[0].n, taille(v.banque));
    const choisi = taille(ui.lot);
    return `<h3><span class="titre-or">${icone('or')}De l’or !</span></h3><p>Choisis ${n > 1 ? `${n} cartes` : 'une carte'} dans la banque.</p>
      <div class="rangs">${RESSOURCES.map((r) => rang(r, ui.lot[r] || 0, {
    haut: { act: 'ajuster', val: `${r}:-1`, neutre: true, inactif: !ui.lot[r] }, bas: { act: 'ajuster', val: `${r}:1`, inactif: choisi >= n || (ui.lot[r] || 0) >= v.banque[r] } })).join('')}</div>
      <div class="suite"><button class="plein" data-act="choisirOr" data-k="ok" ${choisi === n ? '' : 'disabled'}>Prendre ${choisi} / ${n}</button></div>`;
  }
  if (v.phase === 'vol' && attendu) {
    return `<h3>Voler une carte à…</h3><div class="choix">${v.victimes.map((k) =>
      `<button data-act="voler" data-val="${k}" data-k="v${k}">${nomJoueur(v, k, moi)}<small>${v.joueurs[k].nbCartes} carte${v.joueurs[k].nbCartes > 1 ? 's' : ''} · ${L.pointsPublics(v, k)} pts</small></button>`).join('')}</div>`;
  }
  if (ui.joueur !== null) return ficheJoueur(v, ui.joueur, moi);
  if (v.actif !== moi && !ui.dev) return '';

  if (ui.panneau === 'echange' && ['principal', 'construction'].includes(v.phase)) {
    const jumele = v.phase === 'construction'; // sans dés, on n'échange qu'avec la banque
    const taux = L.tauxBanque(v, moi);
    const { donne, recoit } = ui;
    const pret = taille(donne) > 0 && taille(recoit) > 0;
    const banqueOk = lotsPourBanque(v, moi, donne, recoit) !== null;
    return `<h3>Échanger ${fermer}</h3>
      <div class="rangs">${RESSOURCES.map((r) => rang(r, (recoit[r] || 0) - (donne[r] || 0), {
    haut: { act: 'donner', inactif: !recoit[r] && (donne[r] || 0) >= p.ressources[r] }, bas: { act: 'recevoir', inactif: !donne[r] && (recoit[r] || 0) >= 19 },
    note: donne[r] ? `banque ${taux[r]}:1` : '' })).join('')}</div>
      <div class="suite duo"><button class="plein second" data-act="versBanque" data-k="bq" ${banqueOk ? '' : 'disabled'} title="Échanger avec la banque">${icone('banque')}Banque</button>
      ${jumele ? '' : `<button class="plein" data-act="versJoueurs" data-k="jr" ${pret ? '' : 'disabled'} title="Proposer à toute la table">${icone('joueurs')}Joueurs</button>`}</div>`;
  }
  if (ui.dev && p.dev.some((c) => c.type === ui.dev)) {
    const t = ui.dev;
    const refus = L.refusDev(v, moi, t);
    let choix = '';
    if (refus === null && t === 'monopole') {
      choix = `<div class="ressources">${RESSOURCES.map((r) => `<button data-act="monopole" data-val="${r}" data-k="m${r}" style="--face:${COULEURS_RESSOURCES[r].fond};--tranche:${COULEURS_RESSOURCES[r].tranche}" title="${nomRessource(r)}" aria-label="${nomRessource(r)}">${icone(r)}</button>`).join('')}</div>`;
    } else if (refus === null && t === 'innovation') {
      const requis = Math.min(2, taille(v.banque));
      const n = taille(ui.lot);
      choix = `<div class="rangs">${RESSOURCES.map((r) => rang(r, ui.lot[r] || 0, {
        haut: { act: 'ajuster', val: `${r}:-1`, neutre: true, inactif: !ui.lot[r] }, bas: { act: 'ajuster', val: `${r}:1`, inactif: n >= requis || (ui.lot[r] || 0) >= v.banque[r] } })).join('')}</div>
        <div class="suite"><button class="plein" data-act="innovation" data-k="ok" ${n === requis ? '' : 'disabled'}>Prendre ${n} / ${requis}</button></div>`;
    } else if (refus === null) {
      choix = `<div class="suite"><button class="plein" data-act="${t === 'routes' ? 'jouerRoutes' : 'jouerChevalier'}" data-k="ok">Jouer cette carte</button></div>`;
    }
    return `<h3>${CARTES[t].nom} ${fermer}</h3><p>${(L.marins(v) && CARTES[t].marins) || CARTES[t].texte}</p>${choix || `<p class="refus">${refus}</p>`}`;
  }
  return '';
}
