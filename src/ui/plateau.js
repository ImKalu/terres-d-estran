// Affichage du plateau en SVG, en deux vues : à plat (2D) ou penchée avec reliefs (3D légère).
// Un fond fixe, puis des pièces ajoutées ou retirées une par une.
import { topologieDe } from '../plateau/generation.js';
import { COULEURS_RESSOURCES, COULEURS_JOUEURS, pieceColonie, pieceVille, pieceVoleur, traitRoute, traceIcone } from './icones.js';
import { pointsHex, dessinTuile, dessinJeton, reliefsTuile, couleurTranche } from './tuiles.js';
import { PENTE, colonie3d, ville3d, voleur3d, route3d, disque, gradins } from './relief.js';
import { accessoiresFixes, dessinPioche, dessinDes } from './accessoires.js';
import { creerCamera } from './camera.js';
import { pause } from './temps.js';

const S = 100;
const NS = 'http://www.w3.org/2000/svg';
const VERBES = { route: 'Route', colonie: 'Colonie', ville: 'Ville', voleur: 'Voleur' };
const INCLINAISON = 11; // degrés de fuite ajoutés à la vue 3D

const hexaPlat = (r, dy = 0) => Array.from({ length: 6 }, (_, i) =>
  `${(r * Math.cos((Math.PI / 3) * i)).toFixed(1)},${(r * Math.sin((Math.PI / 3) * i) + dy).toFixed(1)}`).join(' ');

function dessinPort(topo, port, vue3d, taille) {
  const k = vue3d ? PENTE : 1;
  const a = topo.aretes[port.arete];
  const hex = topo.hexes[a.hexes[0]];
  const [nx, ny] = [a.x - hex.x, a.y - hex.y];
  const n = Math.hypot(nx, ny);
  const px = (a.x + (nx / n) * 0.54) * S;
  const py = (a.y + (ny / n) * 0.54) * S;
  const quai = [a.a, a.b].map((s) => {
    const v = topo.sommets[s];
    const [x1, y1] = [v.x * S, v.y * S];
    const [x2, y2] = [x1 + (px - x1) * 0.72, y1 + (py - y1) * 0.72];
    const seg = `x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"`;
    return `${vue3d ? `<line ${seg} stroke="#2a1708" stroke-width="11" transform="translate(0 5)"/>` : ''}<line ${seg} stroke="#4b2c14" stroke-width="11"/>
      <line ${seg} stroke="#c08a52" stroke-width="6.500" stroke-dasharray="5 2"/>`;
  }).join('');
  const special = port.type !== 'generique';
  const fond = special ? COULEURS_RESSOURCES[port.type].fond : '#fbf3de';
  const encre = special ? '#fff9e8' : '#2a211b';
  const nom = special ? `Port ${COULEURS_RESSOURCES[port.type].nom} 2:1` : 'Port générique 3:1';
  const dessin = special
    ? `<g transform="translate(-13 -25) scale(.54)" fill="${encre}" style="--trait:${fond}">${traceIcone(port.type)}</g>`
    : '<path d="M-13-6H13L8 2H-8ZM-1-24H1.500V-8H-1ZM3-22 12-9H3ZM-3-20V-9H-11Z" fill="#1f6474"/>';
  const face = `<circle r="31" fill="${fond}" stroke="#fbf3de" stroke-width="3.500"/><circle r="31" fill="none" stroke="#3a2410" stroke-width="1.200"/>
    ${dessin}<text y="20" text-anchor="middle" class="numero gras" font-size="19" fill="${encre}" stroke="${encre}">${special ? '2:1' : '3:1'}</text>`;
  return `<g class="port"><title>${nom}</title><g class="quai" ${vue3d ? `transform="scale(1 ${PENTE})"` : ''}>${quai}</g>
    <g transform="translate(${px.toFixed(1)} ${(py * k).toFixed(1)}) scale(${taille})"><g class="insigne">${vue3d
    ? disque(31, 3.5, '#b7a274', face) : `<circle cx="2" cy="3" r="32" fill="#0004"/>${face}`}</g></g></g>`;
}

// compact : petit écran, où jetons, ports et pièces sont dessinés plus gros.
export function creerPlateau(conteneur, etat, surChoix, { vue3d = false, compact = false } = {}) {
  const topo = topologieDe(etat.scenario);
  const { terrains, jetons, ports } = etat.plateau;
  const K = vue3d ? PENTE : 1;
  const formes = vue3d
    ? { colonie: colonie3d, ville: ville3d, voleur: voleur3d, route: route3d, echelle: compact ? 1.35 : 1.12 }
    : { colonie: pieceColonie, ville: pieceVille, voleur: pieceVoleur, route: traitRoute, echelle: compact ? 1.5 : 1.28 };
  const xy = (p, dy = 0) => `translate(${(p.x * S).toFixed(1)} ${(p.y * S * K + dy).toFixed(1)})`;
  const aPlat = vue3d ? `scale(1 ${PENTE})` : '';
  const plan = (contenu, dy = 0) => (vue3d ? `<g transform="translate(0 ${dy}) ${aPlat}">${contenu}</g>` : contenu);
  const brut = (p) => `translate(${(p.x * S).toFixed(2)} ${(p.y * S).toFixed(2)})`;
  const silhouette = (r, attr) => topo.hexes.map((h) => `<g transform="${brut(h)}"><polygon points="${pointsHex(r)}" ${typeof attr === 'function' ? attr(h) : attr}/></g>`).join('');
  let vagues = '';
  for (let y = -460; y <= 470; y += 46) {
    for (let x = -560 + ((y + 460) % 92 ? 45 : 0); x < 560; x += 92) vagues += `M${x} ${y}q9-7 18 0t18 0`;
  }

  const rivage = `<g opacity=".5">${silhouette(100, 'fill="#8fd0cb" stroke="#8fd0cb" stroke-width="64" stroke-linejoin="round"')}</g>
    ${silhouette(100, 'fill="#f6fbf3" stroke="#f6fbf3" stroke-width="35" stroke-linejoin="round"')}`;
  const plage = (c) => silhouette(100, `fill="${c}" stroke="${c}" stroke-width="27" stroke-linejoin="round"`);
  const mer = `<polygon points="${hexaPlat(554)}" fill="url(#mer)"/><g clip-path="url(#cadre)"><path d="${vagues}" stroke="#d6f1ee" stroke-width="2.400" fill="none" opacity=".34" stroke-linecap="round"/></g>`;

  const fond = `<g data-c="accessoires">${accessoiresFixes(vue3d)}</g>${vue3d ? `${gradins()}
    ${plan(`<polygon points="${hexaPlat(564)}" fill="#e2cc9c" stroke="#7b5a2e" stroke-width="3" stroke-linejoin="round"/>${mer}`)}
    <g data-c="rivage">${plan(rivage, 1)}${plan(plage('#b7995c'), 0)}${plan(plage('#ecd9a6'), -3)}
      ${[-4, -5.5].map((dy) => plan(silhouette(97, (h) => `fill="${couleurTranche(terrains[h.id])}"`), dy)).join('')}<g opacity=".36">${plan(silhouette(97, 'fill="#1d0f05"'), -4)}</g></g>`
    : `<polygon points="${hexaPlat(566)}" fill="#e2cc9c" stroke="#7b5a2e" stroke-width="5" stroke-linejoin="round" filter="url(#ombre)"/>${mer}
    <g data-c="rivage">${rivage}${plage('#ecd9a6')}</g>`}`;
  // En 3D, tout ce qui repose sur l'île est surélevé de l'épaisseur des tuiles.
  const NIVEAU = vue3d ? -7 : 0;
  const GRAND = compact ? 1.28 : 1; // jetons agrandis sur petit écran
  const JETON = { x: 0, y: compact ? 24 : 26 };

  conteneur.classList.toggle('vue3d', vue3d);
  conteneur.innerHTML = `<svg class="plateau" viewBox="${vue3d ? compact ? '-600 -392 1200 822' : '-578 -402 1156 842' : compact ? '-572 -500 1144 1000' : '-578 -508 1156 1016'}" role="group" aria-label="Plateau de jeu">
    <defs>
      <radialGradient id="mer" r=".62"><stop offset=".35" stop-color="#4fa7ad"/><stop offset="1" stop-color="#1c6072"/></radialGradient>
      <clipPath id="cadre"><polygon points="${hexaPlat(554)}"/></clipPath>
      <filter id="ombre" x="-10%" y="-10%" width="120%" height="125%"><feDropShadow dx="0" dy="12" stdDeviation="11" flood-color="#120702" flood-opacity=".65"/></filter>
      <filter id="flou" x="-10%" y="-10%" width="120%" height="125%"><feGaussianBlur stdDeviation="13"/></filter>
    </defs>${fond}
    <g transform="translate(0 ${NIVEAU})">
      <g data-c="tuiles">${plan(topo.hexes.map((h) => `<g transform="${brut(h)}"><g class="tuile" data-hex="${h.id}">${dessinTuile(terrains[h.id], h.id, vue3d)}</g></g>`).join(''))}</g>
      <g data-c="sol3d"></g>
      <g data-c="ports" transform="translate(0 ${-NIVEAU / 2})">${ports.map((p) => dessinPort(topo, p, vue3d, compact ? 1.05 : 0.84)).join('')}</g>
      <g data-c="reliefs">${vue3d ? topo.hexes.flatMap((h) => reliefsTuile(terrains[h.id], h.id).map((o) => ({ x: h.x * S + o.x, y: (h.y * S + o.y) * PENTE, svg: o.svg })))
    .sort((a, b) => a.y - b.y).map((o) => `<g transform="translate(${o.x.toFixed(1)} ${o.y.toFixed(1)})">${o.svg}</g>`).join('') : ''}</g>
      <g data-c="jetons">${topo.hexes.filter((h) => jetons[h.id]).map((h) => {
    const rouge = jetons[h.id] === 6 || jetons[h.id] === 8;
    return `<g transform="translate(${(h.x * S + JETON.x).toFixed(1)} ${((h.y * S + JETON.y) * K - (vue3d ? 3 : 0)).toFixed(1)}) scale(${GRAND})"><g class="jeton" data-jeton="${h.id}">${vue3d
      ? disque(30, 2.5, rouge ? '#8f1a1e' : '#b39a63', dessinJeton(jetons[h.id])) : `<circle cx="1.500" cy="3" r="31" fill="#0005"/>${dessinJeton(jetons[h.id])}`}</g></g>`;
  }).join('')}</g>
      <g data-c="zones"></g><g data-c="routes" class="pieces"></g><g data-c="batiments" class="pieces"></g>
      <g data-c="cibles"></g>
      <g data-c="voleur" class="pion-voleur"><title>Voleur</title><g class="corps">${formes.voleur}</g></g>
      <g data-c="fantome"></g>
    </g>
  </svg>`;
  const svg = conteneur.firstElementChild;
  const couche = Object.fromEntries([...svg.querySelectorAll('[data-c]')].map((g) => [g.dataset.c, g]));
  const camera = creerCamera(conteneur, svg, vue3d ? INCLINAISON : 0);
  const poses = new Map();
  let premierRendu = true;
  const derniers = { cibles: '', zones: '', fantome: '', pioche: '', des: '' };
  let voleurLibre = false; // l'humain cherche où poser le voleur : il flotte et suit la souris
  let caseVoleur = null;

  // ---------------------------------------------------------------- interactions

  // Au doigt, on vise rarement juste : un appui à côté choisit l'emplacement libre le plus proche.
  function aimanter(ev) {
    if (!compact && ev.pointerType !== 'touch') return null;
    let choix = null;
    let mieux = 34;
    for (const c of couche.cibles.querySelectorAll('.cible')) {
      const r = c.getBoundingClientRect();
      const d = Math.hypot(ev.clientX - r.left - r.width / 2, ev.clientY - r.top - r.height / 2);
      if (d < mieux) { mieux = d; choix = c; }
    }
    return choix;
  }
  const choisir = (ev) => {
    const cible = ev.target.closest('[data-cible]') || (ev.type === 'click' ? aimanter(ev) : null);
    if (!cible) return;
    if (ev.type === 'keydown') {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      ev.preventDefault();
    }
    const [type, id, objet] = cible.dataset.cible.split(':');
    surChoix(type, Number(id), objet);
  };
  svg.addEventListener('click', choisir);
  svg.addEventListener('keydown', choisir);

  const placeVoleur = (id) => {
    const h = topo.hexes[id];
    return jetons[id] ? { x: h.x + 0.52, y: h.y + 0.16 } : { x: h.x, y: h.y };
  };
  function deplacerVoleur(id) {
    const v = placeVoleur(id);
    couche.voleur.style.transform = `translate(${(v.x * S).toFixed(1)}px, ${(v.y * S * K).toFixed(1)}px)`;
  }
  const suivre = (ev) => {
    if (!voleurLibre) return;
    const cible = ev.target.closest?.('.cible.hex');
    if (cible) deplacerVoleur(Number(cible.dataset.cible.split(':')[1]));
  };
  svg.addEventListener('pointerover', suivre);
  svg.addEventListener('focusin', suivre);
  svg.addEventListener('pointerleave', () => { if (voleurLibre) deplacerVoleur(caseVoleur); });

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

  const decrire = (ids) => ids.map((h) => (jetons[h] ? `${COULEURS_RESSOURCES[terrains[h]].nom} ${jetons[h]}` : 'Désert')).join(', ');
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
    if (type === 'arete') {
      return `<g ${attr}><line ${segment(id, 0.22)} stroke="transparent" stroke-width="42"/><line class="contour" ${segment(id, 0.25)}/><line class="point" ${segment(id, 0.25)}/></g>`;
    }
    if (type === 'hex') return `<g ${attr} transform="${xy(topo.hexes[id])} ${aPlat}"><polygon points="${pointsHex(96)}"/></g>`;
    const v = topo.sommets[id];
    if (objet === 'ville') {
      return `<g ${attr} transform="${xy(v)}"><circle r="34" fill="transparent"/><ellipse class="anneau" rx="33" ry="${33 * K}"/>
        <g class="plus" transform="translate(25 -27)"><circle r="13"/><path d="M0 6V-5M-5 0 0-6 5 0"/></g></g>`;
    }
    return `<g ${attr} transform="${xy(v)}"><circle r="${discret ? 26 : 34}" fill="transparent"/><g class="rond"><ellipse rx="${compact ? 24 : 18}" ry="${(compact ? 24 : 18) * K}"/></g></g>`;
  }

  const bulle = (haut) => `<g transform="translate(0 ${haut})"><g class="bulle">
      <g class="non" data-cible="annuler:0" role="button" tabindex="0" aria-label="Annuler" transform="translate(-31 0)"><circle r="26"/><path d="M-9-9 9 9M9-9-9 9"/></g>
      <g class="oui" data-cible="valider:0" role="button" tabindex="0" aria-label="Valider" transform="translate(31 0)"><circle r="26"/><path d="M-11 1-3 9 11-8"/></g></g></g>`;

  // Pièce en suspension au-dessus de l'emplacement choisi, avec ses boutons Valider et Annuler.
  function dessinerFantome({ type, id, objet }, couleur) {
    const attr = `class="fantome" data-cible="valider:0" role="button" tabindex="0" aria-label="Valider : ${VERBES[objet]}"`;
    if (type === 'hex') { // la pièce du voleur flotte déjà ici : il ne manque que la zone à cliquer
      const v = placeVoleur(id);
      return `<g ${attr} transform="${xy(topo.hexes[id])} ${aPlat}"><polygon fill="transparent" points="${pointsHex(96)}"/></g>
        <g transform="${xy(v)}">${bulle(v.y * S * K < -230 ? 78 : -98)}</g>`;
    }
    let centre;
    let piece;
    if (type === 'arete') {
      const [p, q] = bouts(id);
      centre = topo.aretes[id];
      const rel = (s, k = 1) => [(s.x - centre.x) * S * k, (s.y - centre.y) * S * k];
      const o = [...rel(p, 0.66), ...rel(q, 0.66)];
      piece = `<line x1="${o[0]}" y1="${o[1] * K}" x2="${o[2]}" y2="${o[3] * K}" class="ombre-route"/><g class="flotte">${formes.route(...rel(p), ...rel(q), couleur)}</g>`;
    } else {
      centre = topo.sommets[id];
      piece = `<ellipse cx="0" cy="${vue3d ? 3 : 18}" rx="24" ry="${vue3d ? 13 : 9}" class="ombre-piece"/><g class="flotte"><g transform="scale(${formes.echelle * 1.1})">${formes[objet](couleur)}</g></g>`;
    }
    const y = centre.y * S * K;
    return `<g transform="${xy(centre)}"><g ${attr}><circle r="38" fill="transparent"/>${piece}</g>${bulle(y < (vue3d ? -225 : -330) ? 78 : objet === 'ville' ? -98 : -84)}</g>`;
  }

  const milieu = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const POINTS = { route: (ev) => topo.aretes[ev.arete], colonie: (ev) => topo.sommets[ev.sommet], ville: (ev) => topo.sommets[ev.sommet], voleur: (ev) => topo.hexes[ev.hex] };

  return {
    camera,
    fermer: () => camera.fermer(),
    centreHex: (id) => milieu(couche.tuiles.querySelector(`[data-hex="${id}"]`)),
    // Approche la vue d'une construction ou du voleur, d'après l'événement du journal.
    viser(ev, ms) {
      const p = POINTS[ev.t](ev);
      camera.viser(p.x * S, p.y * S * K, ms);
    },
    // Rapproche la pièce que l'humain vient de choisir, sans qu'elle bouge sous son curseur.
    approcher({ type, id }, ms) {
      const p = { arete: topo.aretes, sommet: topo.sommets, hex: topo.hexes }[type][id];
      camera.approcher(p.x * S, p.y * S * K, ms, compact ? 2.1 : 1.7);
    },

    maj(e, cibles, fantome) {
      const couleur = (j) => COULEURS_JOUEURS[e.joueurs[j].couleur];
      synchroniser(new Map(Object.entries(e.routes).map(([a, j]) => {
        const [p, q] = bouts(a);
        return [`routes:${a}:${j}`, { y: topo.aretes[a].y, html: `<g>${formes.route(p.x * S, p.y * S, q.x * S, q.y * S, couleur(j))}</g>` }];
      })), 'routes');
      synchroniser(new Map(Object.entries(e.batiments).map(([s, b]) => [`batiments:${s}:${b.j}:${b.t}`, {
        y: topo.sommets[s].y, html: `<g><g transform="${xy(topo.sommets[s])} scale(${formes.echelle})">${formes[b.t](couleur(b.j))}</g></g>`,
      }])), 'batiments');

      caseVoleur = e.voleur;
      const pose = fantome?.objet === 'voleur';
      const libre = cibles.some((g) => g.objet === 'voleur');
      if (pose) deplacerVoleur(fantome.id);
      else if (!libre || !voleurLibre) deplacerVoleur(e.voleur);
      voleurLibre = libre && !pose;
      couche.voleur.classList.toggle('leve', libre || pose);
      this.surligner(e.des ? e.des[0] + e.des[1] : null, e.voleur);

      const actif = svg.contains(document.activeElement) ? document.activeElement.dataset.cible : null;
      const poser = (cle, html) => { if (html !== derniers[cle]) { couche[cle].innerHTML = html; derniers[cle] = html; } };
      const libres = (hex) => cibles.filter((g) => (g.type === 'hex') === hex).map((g) => g.ids
        .filter((id) => !(fantome && fantome.type === g.type && fantome.id === id)).map((id) => dessinerCible(g, id)).join('')).join('');
      poser('zones', libres(true) + (pose ? `<g transform="${xy(topo.hexes[fantome.id])} ${aPlat}"><polygon class="tuile-choisie" points="${pointsHex(96)}"/></g>` : '')); // sous les pièces
      poser('cibles', libres(false));
      poser('fantome', fantome ? dessinerFantome(fantome, couleur(0)) : '');
      if (actif) (couche.fantome.querySelector('.fantome') || svg.querySelector(`.cible[data-cible="${actif}"]`))?.focus({ preventScroll: true });

      // Les accessoires de la table suivent la partie : pioche qui baisse, dés du dernier lancer.
      const pioche = dessinPioche(e.nbPioche, vue3d);
      if (pioche !== derniers.pioche) { couche.pioche.innerHTML = pioche; derniers.pioche = pioche; }
      if (e.des || !derniers.des) {
        const des = dessinDes(e.des || [5, 2], vue3d);
        if (des !== derniers.des) { couche.desTable.innerHTML = des; derniers.des = des; }
      }
      premierRendu = false;
    },

    // Cercle les jetons du total obtenu et estompe celui que le voleur bloque.
    surligner(total, voleur) {
      for (const g of couche.jetons.querySelectorAll('[data-jeton]')) {
        const id = Number(g.dataset.jeton);
        g.classList.toggle('sorti', jetons[id] === total && id !== voleur);
        g.classList.toggle('bloque', id === voleur);
      }
    },
    secouerVoleur() {
      couche.voleur.querySelector('.corps').animate(
        [0, -9, 9, -7, 7, 0].map((x) => ({ transform: `translate(${x}px, ${x ? -8 : 0}px)` })), { duration: 620 });
    },

    // Début de partie : les tuiles arrivent en tas, se mélangent deux fois, puis prennent leur place.
    // `vivant` permet d'interrompre la scène ; tout est alors immédiatement à sa place.
    async entree(vivant) {
      const anims = [];
      const jouer = (el, images, options) => { const a = el.animate(images, { fill: 'backwards', ...options }); anims.push(a); return a; };
      const melange = (l) => l.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      const [p1, p2] = [melange(topo.hexes), melange(topo.hexes)];
      const tour = () => Math.round(Math.random() * 60 - 30);
      const DUREE = 3000;
      const duree = 2300;
      jouer(couche.rivage, [{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], { duration: DUREE });
      const ordre = melange(topo.hexes);
      topo.hexes.forEach((h, i) => {
        const vers = (c, a, k = 1) => `translate(${((c.x - h.x) * S).toFixed(1)}px, ${((c.y - h.y) * S).toFixed(1)}px) rotate(${a}deg) scale(${k})`;
        const tas = { x: (Math.random() - 0.5) * 0.7, y: (Math.random() - 0.5) * 0.7 };
        jouer(couche.tuiles.querySelector(`[data-hex="${h.id}"]`), [
          { transform: vers({ x: 0, y: 7.5 }, tour() * 3, 0.8), offset: 0, easing: 'cubic-bezier(.2,.8,.3,1)' },
          { transform: vers(tas, tour()), offset: 0.2, easing: 'ease-in-out' },
          { transform: vers(p1[i], tour() / 3, 0.93), offset: 0.44, easing: 'ease-in-out' },
          { transform: vers(p2[i], tour() / 3, 0.93), offset: 0.7, easing: 'cubic-bezier(.5,0,.2,1)' },
          { transform: 'translate(0px, 0px) rotate(0deg) scale(1)', offset: 1 },
        ], { duration: duree, delay: ordre.indexOf(h) * 36 });
      });
      const surgir = [{ transform: 'translateY(-60px) scale(0)', opacity: 0 }, { transform: 'translateY(6px) scale(1.15)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }];
      jouer(couche.reliefs, [{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: DUREE });
      melange([...couche.jetons.querySelectorAll('.jeton')]).forEach((g, i) => jouer(g, surgir, { duration: 380, delay: DUREE + i * 55 }));
      const suite = DUREE + 18 * 55 + 150;
      [...couche.ports.children].forEach((g, i) => {
        jouer(g.querySelector('.quai'), [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: suite + i * 60 });
        jouer(g.querySelector('.insigne'), surgir, { duration: 340, delay: suite + i * 60 });
      });
      jouer(couche.voleur.querySelector('.corps'), surgir, { duration: 460, delay: suite + 560 });
      let termine = false;
      Promise.allSettled(anims.map((a) => a.finished)).then(() => { termine = true; });
      while (!termine && vivant()) await pause(60);
      if (!termine) anims.forEach((a) => a.cancel());
    },
  };
}


