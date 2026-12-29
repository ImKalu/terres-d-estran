// Affichage du plateau en SVG, en deux vues : à plat (2D) ou penchée avec reliefs (3D légère).
// Un fond fixe, puis des pièces ajoutées ou retirées une par une.
import { topologieDe } from '../plateau/generation.js';
import { COULEURS_RESSOURCES, COULEURS_JOUEURS, pieceVoleur, piecePirate, traceIcone } from './icones.js';
import { theme as familleDe } from './themes.js';
import { pointsHex, dessinTuile, dessinMer, dessinJeton, objetsTuile, couleurSol, SABLE } from './tuiles.js';
import { PENTE, voleur3d, pirate3d, disque, gradins, coinsCadre } from './relief.js';
import { accessoiresFixes, accessoiresMobiles, dessinPioche, dessinDes, lieux, pose } from './accessoires.js';
import { photographier } from './image.js';
import { creerCamera } from './camera.js';
import { dimensionTable } from './table.js';
import { pause } from './temps.js';

const S = 100;
const NS = 'http://www.w3.org/2000/svg';
const VERBES = { route: 'Route', bateau: 'Bateau', mobile: 'Déplacer ce bateau', colonie: 'Colonie', ville: 'Ville', voleur: 'Voleur', pirate: 'Pirate' };
// Zone du décor à figer, objets de la table compris : dans les angles du plateau, ou au-dessus et au-dessous.
const BORDS = { large: [-680, -600, 1360, 1210], haut: [-680, -860, 1360, 1720] };
const INCLINAISON = 15; // degrés de perspective ajoutés à la vue 3D, table comprise

// Le dessin est réglé pour l'île de base, qui s'étend à 4 côtés de tuile du centre. Une île plus grande
// pousse le cadre, la vue et les objets de la table d'autant ; `plus` et `f` disent de combien.
export function agrandir(topo) {
  const versPan = Math.max(...topo.sommets.map((s) => s.x * Math.cos(Math.PI / 6) + s.y / 2));
  const versHaut = Math.max(...topo.sommets.map((s) => s.y));
  const plus = { pan: Math.max(0, Math.round((versPan - 4) * S)), haut: Math.max(0, Math.round((versHaut - 4) * S)) };
  return { plus, large: plus.pan / Math.cos(Math.PI / 6), haut: plus.haut };
}
// L'archipel des Marins est plus large que haut. Sur un écran en hauteur, on le regarde par le côté : mêmes tuiles,
// mêmes sommets, axes échangés. Les hexagones reposent alors sur un bord plat au lieu d'une pointe.
const coucher = (topo) => Object.fromEntries(Object.entries(topo).map(([nom, l]) => [nom, l.map((p) => ({ ...p, x: p.y, y: p.x }))]));
const TOURNE = Math.PI / 6;

const etendre = ([x, y, l, h], dl, dh) => [x - dl, y - dh, l + 2 * dl, h + 2 * dh];

// Un port : deux passerelles et un jeton. Le symbole suffit, les taux sont dans la fenêtre d'échange.
function dessinPort(topo, port, vue3d, taille) {
  const k = vue3d ? PENTE : 1;
  const a = topo.aretes[port.arete];
  const hex = topo.hexes[a.hexes.find((h) => topo.hexes[h].ile >= 0)]; // vers le large, dos à la terre
  const [nx, ny] = [a.x - hex.x, a.y - hex.y];
  const n = Math.hypot(nx, ny);
  const px = (a.x + (nx / n) * 0.5) * S;
  const py = (a.y + (ny / n) * 0.5) * S;
  const quai = [a.a, a.b].map((s) => {
    const [x, y] = [topo.sommets[s].x * S, topo.sommets[s].y * S];
    const vers = (r) => `${(x + (px - x) * r).toFixed(1)} ${(y + (py - y) * r).toFixed(1)}`;
    return `M${vers(0.16)}L${vers(0.68)}`;
  }).join('');
  const special = port.type !== 'generique';
  const fond = special ? COULEURS_RESSOURCES[port.type].fond : '#fbf3de';
  const nom = special ? `Port ${COULEURS_RESSOURCES[port.type].nom} 2:1` : 'Port générique 3:1';
  const dessin = special
    ? `<g transform="translate(-16.800 -16.800) scale(.7)" fill="#fff9e8" style="--trait:${fond}">${traceIcone(port.type)}</g>`
    : '<path d="M-16 5H16L10 14H-10ZM-1.500-17H1.500V3H-1.500ZM4-14 15 2H4ZM-4-12V2H-14Z" fill="#1f6474"/>';
  const face = `<circle r="25" fill="${fond}" stroke="#fbf3de" stroke-width="3"/>${dessin}`;
  return `<g class="port"><title>${nom}</title><g class="quai" ${vue3d ? `transform="scale(1 ${PENTE})"` : ''}><path d="${quai}" stroke="#94683a" stroke-width="7" stroke-linecap="round"/></g>
    <g transform="translate(${px.toFixed(1)} ${(py * k).toFixed(1)}) scale(${taille})"><g class="insigne">${vue3d
    ? disque(26, 3.5, '#b7a274', face) : `<circle cx="1.500" cy="3" r="27" fill="#0003"/>${face}`}</g></g></g>`;
}

// compact : petit écran, où jetons, ports et pièces sont dessinés plus gros. theme : famille de pièces.
// surSens : appelé quand l'écran a pivoté et que l'archipel serait mieux dans l'autre sens.
export function creerPlateau(conteneur, etat, surChoix, { vue3d = false, compact = false, theme, surSens = null } = {}) {
  const { terrains, jetons, ports } = etat.plateau;
  const marins = terrains.includes('mer');
  const enHauteur = () => conteneur.clientWidth < conteneur.clientHeight;
  const debout = marins && enHauteur();
  const brute = topologieDe(etat.scenario);
  const topo = debout ? coucher(brute) : brute;
  const terres = topo.hexes.filter((h) => terrains[h.id] !== 'mer');
  const K = vue3d ? PENTE : 1;
  const { plus: ecarts, large, haut } = agrandir(brute);
  const plus = { ...ecarts, debout };
  const grande = plus.haut > 0;
  const hexa = (r) => (debout ? Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 3) * i; return `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`; }).join(' ') : pointsHex(r));
  const hexaPlat = (r) => coinsCadre(r, plus).map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  // Sur la grande île, tout est vu de plus loin : pièces, jetons et ports grossissent un peu sur petit écran.
  const loupe = grande && compact ? 1.09 : 1;
  const formes = { ...familleDe(theme)[vue3d ? 'relief' : 'plat'], voleur: vue3d ? voleur3d : pieceVoleur, pirate: vue3d ? pirate3d : piecePirate,
    echelle: (vue3d ? (compact ? 1.14 : 0.98) : (compact ? 1.24 : 1.1)) * loupe };
  const xy = (p, dy = 0) => `translate(${(p.x * S).toFixed(1)} ${(p.y * S * K + dy).toFixed(1)})`;
  const aPlat = vue3d ? `scale(1 ${PENTE})` : '';
  const plan = (contenu, dy = 0) => (vue3d ? `<g transform="translate(0 ${dy}) ${aPlat}">${contenu}</g>` : contenu);
  const brut = (p) => `translate(${(p.x * S).toFixed(2)} ${(p.y * S).toFixed(2)})`;
  const silhouette = (r, attr) => terres.map((h) => `<g transform="${brut(h)}"><polygon points="${hexa(r)}" ${attr}/></g>`).join('');
  const rivage = `<g opacity=".4">${silhouette(100, 'fill="#8fd0cb" stroke="#8fd0cb" stroke-width="66" stroke-linejoin="round"')}</g>`;
  const plage = (c) => silhouette(100, `fill="${c}" stroke="${c}" stroke-width="24" stroke-linejoin="round"`);
  // Les cases de mer se devinent : c'est là que naviguent les bateaux et le pirate.
  const cases = topo.hexes.filter((h) => terrains[h.id] === 'mer').map((h) => { const d = dessinMer(h.id); return `<g transform="${brut(h)}">${debout ? `<g transform="rotate(30)">${d.contour}</g>` : d.contour}${d.vagues}</g>`; }).join('');
  const mer = `<polygon points="${hexaPlat(554)}" fill="url(#mer)"/>${cases}`;

  const socle = `<g data-c="accessoires"></g>${vue3d ? `${gradins(plus)}
    ${plan(`<polygon points="${hexaPlat(564)}" fill="#e2cc9c" stroke="#7b5a2e" stroke-width="3" stroke-linejoin="round"/>${mer}`)}`
    : `<polygon points="${hexaPlat(566)}" fill="#e2cc9c" stroke="#7b5a2e" stroke-width="5" stroke-linejoin="round" filter="url(#ombre)"/>${mer}`}`;
  const cotes = vue3d ? `${plan(rivage, 1)}${plan(plage('#8f6c3c'), 0)}${plan(plage(SABLE.tranche), -3)}${plan(plage(SABLE.clair), -7)}` : `${rivage}${plage(SABLE.clair)}`;
  // En 3D, tout ce qui repose sur l'île est surélevé de l'épaisseur des tuiles.
  const NIVEAU = vue3d ? -7 : 0;
  const GRAND = compact ? 1.16 * loupe : 1; // jetons agrandis sur petit écran

  const pion = (h) => (vue3d ? disque(29, 2.5, '#b39a63', dessinJeton(jetons[h.id])) : `<circle cx="1" cy="2.500" r="30" fill="#0003"/>${dessinJeton(jetons[h.id])}`);
  const auJeton = (h, contenu) => `<g transform="translate(${(h.x * S).toFixed(1)} ${(h.y * S * K - (vue3d ? 3 : 0)).toFixed(1)}) scale(${GRAND})">${contenu}</g>`;

  const [cosT, sinT] = debout ? [Math.cos(TOURNE), Math.sin(TOURNE)] : [1, 0];
  const pivoter = (x, y) => [x * cosT - y * sinT, x * sinT + y * cosT];

  // Des calques superposés : le décor, figé en image dès qu'il ne bouge plus, puis ce qui change.
  const VUE = debout
    ? [-512 - haut, -(574 + large) * K - (vue3d ? 14 : 0), 2 * (512 + haut), 2 * (574 + large) * K + (vue3d ? 60 : 0)]
    : etendre(vue3d ? (compact ? [-600, -470, 1200, 980] : [-590, -480, 1180, 1000]) : (compact ? [-572, -500, 1144, 1000] : [-578, -508, 1156, 1016]), large, haut * K);
  const calque = (nom, contenu) => `<svg class="calque ${nom}" viewBox="${VUE.join(' ')}">${contenu}</svg>`;
  const surIle = (contenu) => `<g transform="translate(0 ${NIVEAU})">${contenu}</g>`;
  conteneur.classList.toggle('vue3d', vue3d);
  conteneur.innerHTML = `<div class="plateau" role="group" aria-label="Plateau de jeu"><div class="table" style="${dimensionTable()}"></div>${calque('decor', `<defs>
      <radialGradient id="mer" r=".62"><stop offset=".5" stop-color="#4c9fa9"/><stop offset="1" stop-color="#2f7c8d"/></radialGradient>
      <filter id="ombre" x="-10%" y="-10%" width="120%" height="125%"><feDropShadow dx="0" dy="12" stdDeviation="11" flood-color="#120702" flood-opacity=".65"/></filter>
      <filter id="flou" x="-10%" y="-10%" width="120%" height="125%"><feGaussianBlur stdDeviation="13"/></filter>
    </defs><g data-c="socle">${socle}</g>
    <g data-c="ile"><g data-c="rivage">${cotes}</g>${surIle(`<g data-c="tuiles">${plan(terres.map((h) => `<g transform="${brut(h)}"><g class="tuile" data-hex="${h.id}">${debout ? `<g transform="rotate(30)">${dessinTuile(terrains[h.id], h.id)}</g>` : dessinTuile(terrains[h.id], h.id)}</g></g>`).join(''))}</g>
      <g data-c="ports" transform="translate(0 ${-NIVEAU / 2})">${ports.map((p) => dessinPort(topo, p, vue3d, (compact ? 1.2 : 1) * loupe)).join('')}</g>
      <g data-c="reliefs">${terres.flatMap((h) => objetsTuile(terrains[h.id], h.id).map((o) => { const [x, y] = pivoter(o.x, o.y); return { x: h.x * S + x, y: (h.y * S + y) * K, svg: o.svg }; }))
    .sort((a, b) => a.y - b.y).map((o) => `<g transform="translate(${o.x.toFixed(1)} ${o.y.toFixed(1)})">${o.svg}</g>`).join('')}</g>
      <g data-c="jetons">${topo.hexes.filter((h) => jetons[h.id]).map((h) => auJeton(h, `<g class="jeton">${pion(h)}</g>`)).join('')}</g>`)}</g>`)}
    ${calque('construit', accessoiresMobiles(vue3d, marins) + surIle('<g data-c="marques"></g><g data-c="zones"></g><g data-c="routes" class="pieces"></g><g data-c="batiments" class="pieces"></g>'))}
    ${calque('reperes', surIle('<g data-c="cibles"></g>'))}
    ${calque('dessus', surIle(`<g data-c="voleur" class="pion-voleur"><title>Voleur</title><g class="corps">${formes.voleur}</g></g>${marins ? `<g data-c="pirate" class="pion-voleur"><title>Pirate</title><g class="corps">${formes.pirate}</g></g>` : ''}<g data-c="fantome"></g>`))}
  </div>`;
  const cadre = conteneur.firstElementChild;
  const couche = Object.fromEntries([...cadre.querySelectorAll('[data-c]')].map((g) => [g.dataset.c, g]));
  const reperes = cadre.querySelector('.reperes');
  const decor = cadre.querySelector('.decor');
  const camera = creerCamera(conteneur, cadre, decor.viewBox.baseVal, vue3d ? INCLINAISON : 0);
  const poses = new Map();
  let premierRendu = true;
  const derniers = { cibles: '', zones: '', fantome: '', marques: '', pioche: '', des: '' };
  // L'humain cherche où poser le voleur (à terre) ou le pirate (en mer) : la pièce flotte et suit la souris.
  let voleurLibre = false;
  const casesPions = { voleur: null, pirate: null };

  // ---------------------------------------------------------------- décor figé

  let enEntree = false; // les tuiles arrivent encore : seul le socle peut être figé
  let copie = 0;
  const bordsDe = (nom) => (debout ? [-(640 + haut), -(700 + large), 2 * (640 + haut), 2 * (700 + large)] : etendre(BORDS[nom], large, haut));
  let bords = bordsDe('large');
  // Les objets de la table vont là où l'écran laisse de la place.
  function rangerTable() {
    const demi = (conteneur.clientHeight / 2) / Math.min(conteneur.clientWidth / VUE[2], conteneur.clientHeight / VUE[3]);
    const { places: l, haut: dessus } = lieux(vue3d, demi, compact && conteneur.clientWidth > conteneur.clientHeight * 1.3, { plus, large, haut: haut * K, marins });
    bords = bordsDe(dessus ? 'haut' : 'large');
    couche.accessoires.innerHTML = accessoiresFixes(vue3d, l);
    couche.pioche.setAttribute('transform', pose(l.pioche));
    couche.desTable.setAttribute('transform', pose(l.des));
    couche.couts.setAttribute('transform', pose(l.couts));
  }
  let image = null;
  const retirer = (i) => { if (i) { i.remove(); URL.revokeObjectURL(i.src); } };
  let taille = '';
  let attente = null;
  async function figer() {
    const moi = ++copie;
    const [l, h] = [conteneur.clientWidth, conteneur.clientHeight];
    const echelle = Math.min(l / VUE[2], h / VUE[3]);
    // En pourcentages du plan : l'image suit alors le zoom sans calcul.
    const place = (bord, cote, total) => `${50 + ((bord - cote) * echelle * 100) / total}%`;
    const cadrage = { left: place(bords[0], VUE[0] + VUE[2] / 2, l), top: place(bords[1], VUE[1] + VUE[3] / 2, h),
      width: `${(bords[2] * echelle * 100) / l}%`, height: `${(bords[3] * echelle * 100) / h}%` };
    if (image) Object.assign(image.style, cadrage);
    const partiel = enEntree;
    const modele = decor.cloneNode(true);
    modele.querySelector('[data-c="socle"]').style.visibility = ''; // masqué à l'écran s'il a déjà été figé seul
    if (partiel) modele.querySelector('[data-c="ile"]').remove();
    const nouvelle = await photographier(modele, bords, echelle);
    if (!nouvelle) return;
    if (moi !== copie) { retirer(nouvelle); return; } // plateau redimensionné ou fermé entre-temps
    const ancienne = image;
    image = nouvelle;
    image.className = 'image';
    image.alt = '';
    Object.assign(image.style, cadrage);
    decor.before(image);
    setTimeout(() => retirer(ancienne), 100); // le temps que la nouvelle soit à l'écran
    couche.socle.style.visibility = 'hidden';
    decor.classList.toggle('fige', !partiel);
  }
  // Première apparition, rotation du téléphone, fenêtre redimensionnée.
  const observateur = new ResizeObserver(() => {
    const t = `${conteneur.clientWidth}x${conteneur.clientHeight}`;
    if (!conteneur.clientWidth || t === taille) return;
    if (surSens && marins && enHauteur() !== debout) { surSens(); return; } // l'appelant redessine tout
    const premiere = taille === '';
    taille = t;
    cadre.querySelector('.table').style.cssText = dimensionTable();
    camera.redimensionner();
    rangerTable();
    clearTimeout(attente);
    if (premiere) figer(); else attente = setTimeout(figer, 200);
  });
  observateur.observe(conteneur);

  // ---------------------------------------------------------------- interactions

  // Au doigt, on vise rarement juste : un appui à côté choisit l'emplacement libre le plus proche.
  // La pièce déjà en main passe d'abord : toucher tout près d'elle la pose.
  function aimanter(ev) {
    if (!compact && ev.pointerType !== 'touch') return null;
    const ecart = (el) => { const r = el.getBoundingClientRect(); return Math.hypot(ev.clientX - r.left - r.width / 2, ev.clientY - r.top - r.height / 2); };
    const enMain = couche.fantome.querySelector('.fantome');
    if (enMain && ecart(enMain) < 40) return enMain;
    let choix = null;
    let mieux = 34;
    for (const c of couche.cibles.querySelectorAll('.cible')) {
      const d = ecart(c);
      if (d < mieux) { mieux = d; choix = c; }
    }
    return choix;
  }
  const choisir = (ev) => {
    const clic = ev.type === 'click';
    if (ev.target.closest('[data-act]')) { // un objet de la table, pas un emplacement
      if (!clic && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); ev.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
      return;
    }
    const cible = ev.target.closest('.bascule-voie') || (clic && aimanter(ev)) || ev.target.closest('[data-cible]');
    if (!cible) { if (clic) surChoix('annuler'); return; } // toucher ailleurs repose la pièce en main
    if (ev.type === 'keydown') {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      ev.preventDefault();
    }
    const [type, id, objet] = cible.dataset.cible.split(':');
    surChoix(type, Number(id), objet);
  };
  cadre.addEventListener('click', choisir);
  cadre.addEventListener('keydown', choisir);

  const placeVoleur = (id) => {
    const h = topo.hexes[id];
    return jetons[id] ? { x: h.x + 0.52, y: h.y + 0.16 } : { x: h.x, y: h.y };
  };
  function deplacerPion(nom, id) {
    if (!couche[nom] || id == null) return;
    const v = placeVoleur(id);
    couche[nom].style.transform = `translate(${(v.x * S).toFixed(1)}px, ${(v.y * S * K).toFixed(1)}px)`;
  }
  const suivre = (ev) => {
    if (!voleurLibre) return;
    const cible = ev.target.closest?.('.cible.hex');
    if (!cible) return;
    const [, id, pion] = cible.dataset.cible.split(':');
    for (const nom of ['voleur', 'pirate']) deplacerPion(nom, nom === pion ? Number(id) : casesPions[nom]);
  };
  cadre.addEventListener('pointerover', suivre);
  cadre.addEventListener('focusin', suivre);
  cadre.addEventListener('pointerleave', () => { if (voleurLibre) for (const nom of ['voleur', 'pirate']) deplacerPion(nom, casesPions[nom]); });

  // ---------------------------------------------------------------- dessin

  function synchroniser(voulues, groupe) {
    for (const [cle, el] of poses) {
      if (cle.startsWith(groupe) && !voulues.has(cle)) { el.remove(); poses.delete(cle); }
    }
    for (const [cle, { html, y }] of voulues) {
      if (poses.has(cle)) continue;
      const g = document.createElementNS(NS, 'g');
      g.innerHTML = html;
      g.dataset.y = y;
      if (!premierRendu) g.firstElementChild.classList.add('pose');
      // Du fond vers l'avant : ce qui est plus près de nous passe devant.
      couche[groupe].insertBefore(g, [...couche[groupe].children].find((x) => Number(x.dataset.y) > y) || null);
      poses.set(cle, g);
    }
  }

  const decrire = (ids) => ids.map((h) => (jetons[h] ? `${COULEURS_RESSOURCES[terrains[h]].nom} ${jetons[h]}` : terrains[h] === 'mer' ? 'mer' : 'Désert')).join(', ');
  const bouts = (id) => [topo.sommets[topo.aretes[id].a], topo.sommets[topo.aretes[id].b]];
  const segment = (id, k) => {
    const [p, q] = bouts(id);
    const l = (u, v, f = 1) => ((u * (1 - k) + v * k) * S * f).toFixed(1);
    return `x1="${l(p.x, q.x)}" y1="${l(p.y, q.y, K)}" x2="${l(q.x, p.x)}" y2="${l(q.y, p.y, K)}"`;
  };

  function dessinerCible({ type, objet, discret }, id) {
    const voisins = { sommet: () => topo.sommets[id].hexes, arete: () => topo.aretes[id].hexes, hex: () => [id] }[type]();
    // Préfixe « vers- » : ces classes ne doivent jamais être confondues avec celles des pièces.
    const attr = `class="cible ${type} vers-${objet} ${discret ? 'discret' : ''}" data-cible="${type}:${id}:${objet}" role="button" tabindex="0" aria-label="${VERBES[objet]} : ${decrire(voisins)}"`;
    if (objet === 'mobile') { // un de mes bateaux, libre de partir : un anneau et deux flèches
      const c = topo.aretes[id];
      return `<g ${attr} transform="${xy(c)}"><circle r="34" fill="transparent"/><ellipse class="anneau" rx="31" ry="${31 * K}"/><g class="plus" transform="translate(25 -25)"><circle r="13"/><path d="M-7 0H7M-3.500-4-7.500 0-3.500 4M3.500-4 7.500 0 3.500 4"/></g></g>`;
    }
    if (type === 'arete') {
      return `<g ${attr}><line ${segment(id, 0.22)} stroke="transparent" stroke-width="42"/><line class="contour" ${segment(id, 0.25)}/><line class="point" ${segment(id, 0.25)}/></g>`;
    }
    if (type === 'hex') return `<g ${attr} transform="${xy(topo.hexes[id])} ${aPlat}"><polygon points="${hexa(96)}"/></g>`;
    const v = topo.sommets[id];
    if (objet === 'ville') {
      return `<g ${attr} transform="${xy(v)}"><circle r="34" fill="transparent"/><ellipse class="anneau" rx="33" ry="${33 * K}"/>
        <g class="plus" transform="translate(25 -27)"><circle r="13"/><path d="M0 6V-5M-5 0 0-6 5 0"/></g></g>`;
    }
    return `<g ${attr} transform="${xy(v)}"><circle r="${discret ? 26 : 34}" fill="transparent"/><g class="rond"><ellipse rx="${compact ? 21 : 16}" ry="${(compact ? 21 : 16) * K}"/></g></g>`;
  }

  let centreFantome = null; // la vue s'approche de ce point

  // Pièce en suspension au-dessus de l'emplacement choisi : un second clic la pose.
  // autre : la même arête accepte aussi l'autre sorte de voie. Une pastille à côté permet d'en changer.
  function dessinerFantome({ type, id, objet, autre, loin }, couleur) {
    const attr = `class="fantome" data-cible="valider:0" role="button" tabindex="0" aria-label="Poser : ${VERBES[objet]}"`;
    if (type === 'hex') { // la pièce du voleur flotte déjà ici : il ne manque que la zone à cliquer
      centreFantome = placeVoleur(id);
      return `<g ${attr} transform="${xy(topo.hexes[id])} ${aPlat}"><polygon fill="transparent" points="${hexa(96)}"/></g>`;
    }
    let centre;
    let piece;
    if (type === 'arete') {
      const [p, q] = bouts(id);
      centre = topo.aretes[id];
      const rel = (s, k = 1) => [(s.x - centre.x) * S * k, (s.y - centre.y) * S * k];
      const o = [...rel(p, 0.66), ...rel(q, 0.66)];
      piece = `<line x1="${o[0]}" y1="${o[1] * K}" x2="${o[2]}" y2="${o[3] * K}" class="ombre-route"/><g class="flotte">${formes[objet](...rel(p), ...rel(q), couleur)}</g>`;
    } else {
      centre = topo.sommets[id];
      piece = `<ellipse cx="0" cy="${vue3d ? 3 : 18}" rx="24" ry="${vue3d ? 13 : 9}" class="ombre-piece"/><g class="flotte"><g transform="scale(${formes.echelle * 1.1})">${formes[objet](couleur)}</g></g>`;
    }
    centreFantome = centre;
    // La pastille se range du côté du centre du plateau, pour ne jamais sortir de l'écran.
    const cote = centre.x > 0 ? -1 : 1;
    const change = autre ? `<g class="bascule-voie" data-cible="basculer:${id}:${autre}" role="button" tabindex="0" aria-label="Plutôt : ${VERBES[autre]}" transform="${xy(centre)} translate(${cote * (loin ? 95 : 74)} ${(loin ? -70 : -46) * K}) scale(${loin ? 1.7 : 1})"><circle r="44" fill="transparent"/>
      <ellipse cy="5" rx="29" ry="29" fill="#1a4d2b"/><circle r="29" fill="#2f7d49" stroke="#fff3dc" stroke-width="3.500"/><g transform="translate(-17 -17) scale(.71)" fill="#fff3dc">${traceIcone(autre)}</g></g>` : '';
    return `<g ${attr} transform="${xy(centre)}"><circle r="38" fill="transparent"/>${piece}</g>${change}`;
  }

  // Points d'île : un jeton doré au pied du bâtiment qui les a gagnés.
  const prime = (n, t) => `<g transform="translate(${t === 'ville' ? 25 : 17} ${t === 'ville' ? 17 : 13})"><circle cy="2.500" r="11.500" fill="#7a5410"/><circle r="11.500" fill="#ffd257" stroke="#1d1712" stroke-width="1.800"/><text y="4.800" text-anchor="middle" class="numero gras" font-size="13.500" fill="#3a2400">+${n}</text></g>`;

  const milieu = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const POINTS = { route: (ev) => topo.aretes[ev.arete], bateau: (ev) => topo.aretes[ev.arete], deplaceBateau: (ev) => topo.aretes[ev.arete], pirate: (ev) => topo.hexes[ev.hex], colonie: (ev) => topo.sommets[ev.sommet], ville: (ev) => topo.sommets[ev.sommet], voleur: (ev) => topo.hexes[ev.hex] };

  return {
    camera,
    fermer() { camera.fermer(); observateur.disconnect(); clearTimeout(attente); copie += 1; retirer(image); },
    centreHex: (id) => milieu(couche.tuiles.querySelector(`[data-hex="${id}"]`)),
    // Approche la vue d'une construction ou du voleur, d'après l'événement du journal.
    viser(ev, ms) {
      const p = POINTS[ev.t](ev);
      camera.viser(p.x * S, p.y * S * K, ms);
    },
    // Rapproche la pièce que l'humain vient de choisir, sans qu'elle bouge sous son curseur.
    approcher(ms) {
      if (!centreFantome) return;
      camera.approcher(centreFantome.x * S, centreFantome.y * S * K, ms, (compact ? 2 : 1.6) * (grande ? 1.15 : 1), 44);
    },

    maj(e, cibles, fantome) {
      const couleur = (j) => COULEURS_JOUEURS[e.joueurs[j].couleur];
      synchroniser(new Map(Object.entries(e.routes).map(([a, j]) => {
        const [p, q] = bouts(a);
        const voie = e.bateaux?.[a] !== undefined ? 'bateau' : 'route';
        return [`routes:${a}:${j}:${voie}`, { y: topo.aretes[a].y, html: `<g>${formes[voie](p.x * S, p.y * S, q.x * S, q.y * S, couleur(j))}</g>` }];
      })), 'routes');
      synchroniser(new Map(Object.entries(e.batiments).map(([s, b]) => [`batiments:${s}:${b.j}:${b.t}`, {
        y: topo.sommets[s].y, html: `<g><g transform="${xy(topo.sommets[s])} scale(${formes.echelle})">${formes[b.t](couleur(b.j))}${e.primes?.[s] ? prime(e.primes[s], b.t) : ''}</g></g>`,
      }])), 'batiments');

      Object.assign(casesPions, { voleur: e.voleur, pirate: e.pirate });
      const pions = marins ? ['voleur', 'pirate'] : ['voleur'];
      const pose = pions.find((nom) => fantome?.objet === nom);
      const libre = cibles.some((g) => pions.includes(g.objet));
      for (const nom of pions) {
        if (pose === nom) deplacerPion(nom, fantome.id);
        else if (pose || !libre || !voleurLibre) deplacerPion(nom, casesPions[nom]);
        couche[nom].classList.toggle('leve', (libre && !pose) || pose === nom);
      }
      voleurLibre = libre && !pose;
      this.surligner(e.des ? e.des[0] + e.des[1] : null, e.voleur);

      const actif = cadre.contains(document.activeElement) ? document.activeElement.dataset.cible : null;
      const poser = (cle, html) => { if (html !== derniers[cle]) { couche[cle].innerHTML = html; derniers[cle] = html; } };
      const libres = (hex) => cibles.filter((g) => (g.type === 'hex') === hex).map((g) => g.ids
        .filter((id) => !(fantome && fantome.type === g.type && fantome.id === id)).map((id) => dessinerCible(g, id)).join('')).join('');
      poser('zones', libres(true) + (pose ? `<g transform="${xy(topo.hexes[fantome.id])} ${aPlat}"><polygon class="tuile-choisie" points="${hexa(96)}"/></g>` : '')); // sous les pièces
      poser('cibles', libres(false));
      reperes.classList.toggle('vifs', cibles.some((g) => g.type !== 'hex' && !g.discret));
      poser('fantome', fantome ? dessinerFantome(fantome, couleur(0)) : '');
      if (actif) (couche.fantome.querySelector('.fantome') || cadre.querySelector(`.cible[data-cible="${actif}"]`))?.focus({ preventScroll: true });

      // Les accessoires de la table suivent la partie : pioche qui baisse, dés du dernier lancer.
      const pioche = dessinPioche(e.nbPioche, vue3d);
      if (pioche !== derniers.pioche) { couche.pioche.innerHTML = pioche; derniers.pioche = pioche; }
      if (e.des || !derniers.des) {
        const des = dessinDes(e.des || [5, 2], vue3d);
        if (des !== derniers.des) { couche.desTable.innerHTML = des; derniers.des = des; }
      }
      premierRendu = false;
    },

    // Cercle les jetons du total obtenu et voile celui que le voleur bloque, par-dessus le décor.
    surligner(total, voleur) {
      const html = topo.hexes.filter((h) => jetons[h.id] && (h.id === voleur || jetons[h.id] === total)).map((h) => auJeton(h, h.id === voleur
        ? `<ellipse class="voile-jeton" rx="31" ry="${vue3d ? 30 : 31}" cy="${vue3d ? 1 : 0}" fill="${couleurSol(terrains[h.id])}"/>` : `<g class="jeton sorti">${pion(h)}</g>`)).join('');
      if (html !== derniers.marques) { couche.marques.innerHTML = html; derniers.marques = html; }
    },
    secouerVoleur() {
      couche.voleur.querySelector('.corps').animate(
        [0, -9, 9, -7, 7, 0].map((x) => ({ transform: `translate(${x}px, ${x ? -8 : 0}px)` })), { duration: 620 });
    },

    // Début de partie : les tuiles arrivent en tas, se mélangent deux fois, puis prennent leur place.
    // `vivant` permet d'interrompre la scène ; tout est alors immédiatement à sa place.
    async entree(vivant) {
      enEntree = true;
      const anims = [];
      const jouer = (el, images, options) => { const a = el.animate(images, { fill: 'backwards', ...options }); anims.push(a); return a; };
      const melange = (l) => l.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      const [p1, p2] = [melange(terres), melange(terres)];
      const tour = () => Math.round(Math.random() * 60 - 30);
      const DUREE = 3000;
      const duree = 2300;
      jouer(couche.rivage, [{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], { duration: DUREE });
      const ordre = melange(terres);
      const pas = 684 / terres.length; // même durée, quel que soit le nombre de tuiles
      terres.forEach((h, i) => {
        const vers = (c, a, k = 1) => `translate(${((c.x - h.x) * S).toFixed(1)}px, ${((c.y - h.y) * S).toFixed(1)}px) rotate(${a}deg) scale(${k})`;
        const tas = { x: (Math.random() - 0.5) * 0.7, y: (Math.random() - 0.5) * 0.7 };
        jouer(couche.tuiles.querySelector(`[data-hex="${h.id}"]`), [
          { transform: vers({ x: 0, y: 7.5 }, tour() * 3, 0.8), offset: 0, easing: 'cubic-bezier(.2,.8,.3,1)' },
          { transform: vers(tas, tour()), offset: 0.2, easing: 'ease-in-out' },
          { transform: vers(p1[i], tour() / 3, 0.93), offset: 0.44, easing: 'ease-in-out' },
          { transform: vers(p2[i], tour() / 3, 0.93), offset: 0.7, easing: 'cubic-bezier(.5,0,.2,1)' },
          { transform: 'translate(0px, 0px) rotate(0deg) scale(1)', offset: 1 },
        ], { duration: duree, delay: ordre.indexOf(h) * pas });
      });
      const surgir = [{ transform: 'translateY(-60px) scale(0)', opacity: 0 }, { transform: 'translateY(6px) scale(1.15)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }];
      jouer(couche.reliefs, [{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: DUREE });
      melange([...couche.jetons.querySelectorAll('.jeton')]).forEach((g, i) => jouer(g, surgir, { duration: 380, delay: DUREE + (i * 990) / terres.length }));
      const suite = DUREE + 1140;
      [...couche.ports.children].forEach((g, i) => {
        jouer(g.querySelector('.quai'), [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: suite + i * 60 });
        jouer(g.querySelector('.insigne'), surgir, { duration: 340, delay: suite + i * 60 });
      });
      for (const nom of ['voleur', 'pirate']) if (couche[nom]) jouer(couche[nom].querySelector('.corps'), surgir, { duration: 460, delay: suite + 560 });
      let termine = false;
      Promise.allSettled(anims.map((a) => a.finished)).then(() => { termine = true; });
      while (!termine && vivant()) await pause(60);
      if (!termine) anims.forEach((a) => a.cancel());
      enEntree = false;
      figer();
    },
  };
}


