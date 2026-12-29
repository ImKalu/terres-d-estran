// Petit moteur de relief pour la vue 3D légère : des solides simples, vus de face et d'en haut,
// projetés puis dessinés en SVG. Axe x vers la droite, y vers le joueur, z vers le haut.
import { pieceVoleur, piecePirate } from './icones.js';

export const PENTE = 0.9; // le sol paraît aplati d'autant
const HAUTEUR = 0.436; // un objet dressé paraît réduit d'autant (sinus du même angle)
export const sol = (x, y, z = 0) => [x, y * PENTE - z * HAUTEUR];

const LUMIERE = [-0.46, 0.3, 0.836];
const f1 = (x) => x.toFixed(1);
const liste = (pts) => pts.map(([a, b]) => `${f1(a)},${f1(b)}`).join(' ');

// f < 1 assombrit, f > 1 éclaircit.
export function nuance(hex, f) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const cible = f < 1 ? [22, 14, 8] : [255, 252, 240];
  const p = f < 1 ? 1 - f : f - 1;
  return `#${c.map((v, i) => Math.round(v + (cible[i] - v) * Math.min(1, p)).toString(16).padStart(2, '0')).join('')}`;
}

// Solide convexe : { faces: [{ pts: [[x,y,z]…], couleur }] }. Seules les faces tournées vers nous sont tracées.
export function solide(faces, { lacet = 0, x = 0, y = 0, z = 0, trait = 1.5, contour = '#1d1712', detail } = {}) {
  const [c, s] = [Math.cos(lacet), Math.sin(lacet)];
  const tourner = ([a, b, h]) => [a * c - b * s + x, a * s + b * c + y, h + z];
  const pts3 = faces.map((f) => f.pts.map(tourner));
  const tous = pts3.flat();
  const centre = [0, 1, 2].map((i) => tous.reduce((t, p) => t + p[i], 0) / tous.length);
  return faces.map((f, i) => {
    const [a, b, d] = pts3[i];
    const [u, v] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    n = n.map((q) => q / l);
    if (n[0] * (a[0] - centre[0]) + n[1] * (a[1] - centre[1]) + n[2] * (a[2] - centre[2]) < 0) n = n.map((q) => -q);
    if (n[1] * HAUTEUR + n[2] * PENTE <= 0.01) return '';
    const jour = 0.62 + 0.5 * Math.max(0, n[0] * LUMIERE[0] + n[1] * LUMIERE[1] + n[2] * LUMIERE[2]);
    const forme = `<polygon points="${liste(pts3[i].map((p) => sol(...p)))}" fill="${nuance(f.couleur, jour)}" stroke="${contour}" stroke-width="${trait}" stroke-linejoin="round"/>`;
    return forme + (detail ? detail(f, (q) => sol(...tourner(q)), jour) : '');
  }).join('');
}

export function boite(w, d, h, couleur, z = 0, dessus = couleur) {
  const [a, b] = [w / 2, d / 2];
  const t = z + h;
  return [
    { nom: 'dessus', couleur: dessus, pts: [[-a, -b, t], [a, -b, t], [a, b, t], [-a, b, t]] },
    { nom: 'avant', couleur, pts: [[-a, b, z], [a, b, z], [a, b, t], [-a, b, t]] },
    { nom: 'arriere', couleur, pts: [[-a, -b, z], [a, -b, z], [a, -b, t], [-a, -b, t]] },
    { nom: 'gauche', couleur, pts: [[-a, -b, z], [-a, b, z], [-a, b, t], [-a, -b, t]] },
    { nom: 'droite', couleur, pts: [[a, -b, z], [a, b, z], [a, b, t], [a, -b, t]] },
  ];
}
// Toit à deux pans, faîtage selon x, avec un petit débord.
export function toit(w, d, h, couleur, z) {
  const [a, b, t] = [w / 2 + 2, d / 2 + 2.5, z + h];
  return [
    { couleur, pts: [[-a, b, z], [a, b, z], [a, 0, t], [-a, 0, t]] },
    { couleur, pts: [[-a, -b, z], [a, -b, z], [a, 0, t], [-a, 0, t]] },
    { couleur, pts: [[a, -b, z], [a, b, z], [a, 0, t]] },
    { couleur, pts: [[-a, -b, z], [-a, b, z], [-a, 0, t]] },
  ];
}
export function pointe(w, h, couleur, z) {
  const a = w / 2 + 2;
  const s = [0, 0, z + h];
  const c = [[-a, -a, z], [a, -a, z], [a, a, z], [-a, a, z]];
  return c.map((p, i) => ({ couleur, pts: [p, c[(i + 1) % 4], s] }));
}

export const ombre = (rx, ry, x = 5, y = 3) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#000" opacity=".3"/>`;
export const porte = (l, h, z = 0) => (f, p) => (f.nom !== 'avant' ? '' : `<polygon points="${liste([[-l, f.pts[0][1], z], [l, f.pts[0][1], z], [l, f.pts[0][1], h], [-l, f.pts[0][1], h]].map(p))}" fill="#1d1712" opacity=".72"/>`);
export const fenetres = (hauteurs, h = 13) => (f, p) => (f.nom !== 'avant' ? '' : hauteurs.map((z) =>
  `<polygon points="${liste([[-3.5, f.pts[0][1], z], [3.5, f.pts[0][1], z], [3.5, f.pts[0][1], z + h], [-3.5, f.pts[0][1], z + h]].map(p))}" fill="#ffe7a0" stroke="#1d1712" stroke-width="1"/>`).join(''));

const LACET = -0.5; // bâtiments plus hauts que nature : vus d'en haut, ils paraîtraient plats
export const colonie3d = (c) => ombre(27, 14)
  + solide(boite(30, 25, 22, c.base), { lacet: LACET, detail: porte(4.5, 15) })
  + solide(toit(30, 25, 20, c.clair, 22), { lacet: LACET });
export const ville3d = (c) => ombre(38, 19)
  + solide(boite(22, 22, 58, c.base), { lacet: LACET, x: 14, y: -8, detail: fenetres([16, 38]) })
  + solide(pointe(22, 30, c.clair, 58), { lacet: LACET, x: 14, y: -8 })
  + solide(boite(28, 23, 23, c.base), { lacet: LACET, x: -12, y: 7, detail: porte(4.5, 15) })
  + solide(toit(28, 23, 19, c.clair, 23), { lacet: LACET, x: -12, y: 7 });
export const voleur3d = `${ombre(25, 11, 4, 2)}<g transform="translate(0 -25)">${pieceVoleur}</g>`;

export const pirate3d = `<ellipse cx="3" cy="4" rx="29" ry="11" fill="#fff" opacity=".35"/><g transform="translate(0 -22)">${piecePirate}</g>`;

export function route3d(x1, y1, x2, y2, c, z = 0) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  return solide(boite(60, 10, 9, c.base, z, c.base), { lacet: angle, x: (x1 + x2) / 2, y: (y1 + y2) / 2 });
}

// Jeton ou panneau épais, à peine incliné pour que le chiffre reste bien lisible.
export const REDRESSE = 0.94;
export function disque(r, epaisseur, tranche, contenu) {
  const ry = r * REDRESSE;
  return `<ellipse cx="2.500" cy="${epaisseur + 3}" rx="${r}" ry="${ry}" fill="#000" opacity=".28"/>
    <path d="M${-r} 0A${r} ${ry} 0 0 0 ${r} 0V${epaisseur}A${r} ${ry} 0 0 1 ${-r} ${epaisseur}Z" fill="${tranche}" stroke="#1d1712" stroke-width="1.300"/>
    <g transform="scale(1 ${REDRESSE})">${contenu}</g>`;
}

// ---------------------------------------------------------------- accessoires posés sur la table

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
export function de3d(valeur, lacet) {
  const a = 40;
  const h = a / 2;
  const autres = [1, 2, 3, 4, 5, 6].filter((v) => v !== valeur && v !== 7 - valeur);
  const valeurs = { dessus: valeur, avant: autres[0], arriere: 7 - autres[0], gauche: autres[1], droite: 7 - autres[1] };
  // Chaque face reçoit ses points dans son propre repère (u, v).
  const repere = {
    dessus: (u, v) => [u, v, a], avant: (u, v) => [u, h, h - v], arriere: (u, v) => [u, -h, h - v],
    gauche: (u, v) => [-h, u, h - v], droite: (u, v) => [h, u, h - v],
  };
  const point = (nom, k, p) => {
    const [cu, cv] = [((k % 3) - 1) * 11, (Math.floor(k / 3) - 1) * 11];
    return `<polygon points="${liste(Array.from({ length: 10 }, (_, i) => p(repere[nom](cu + 4 * Math.cos(i * 0.628), cv + 4 * Math.sin(i * 0.628)))))}" fill="#2a211b"/>`;
  };
  return `<ellipse cx="7" cy="6" rx="34" ry="19" fill="#000" opacity=".35"/>${solide(boite(a, a, a, '#fbf4e0'), {
    lacet, contour: '#a8935f', trait: 1.6, detail: (f, p) => (PIPS[valeurs[f.nom]] || []).map((k) => point(f.nom, k, p)).join(''),
  })}`;
}
export function carteTable(couleur, lacet, motif = '', epaisseur = 2) {
  const [w, d] = [62, 86];
  const [c, s] = [Math.cos(lacet), Math.sin(lacet)];
  const [ox, oy] = sol(0, 0, epaisseur);
  return solide(boite(w, d, epaisseur, '#efe3c4', 0, couleur), { lacet, contour: '#3a2a18', trait: 1.2 })
    + `<g transform="translate(${f1(ox)} ${f1(oy)}) scale(1 ${PENTE}) matrix(${c.toFixed(3)} ${s.toFixed(3)} ${(-s).toFixed(3)} ${c.toFixed(3)} 0 0)">
      <rect x="-25" y="-37" width="50" height="74" rx="4" fill="none" stroke="#fff6de" stroke-width="2.500" opacity=".85"/><g transform="translate(-19 -19) scale(.8)" fill="#fff6de">${motif}</g></g>`;
}
export const boussole = `<ellipse cx="6" cy="11" rx="50" ry="37" fill="#000" opacity=".35"/><path d="M-46 0a46 33 0 0 0 92 0v9a46 33 0 0 1-92 0z" fill="#8a5f1d" stroke="#3a2407" stroke-width="1.500"/>
  <ellipse rx="46" ry="33" fill="#d9a53c" stroke="#3a2407" stroke-width="1.500"/><ellipse rx="37" ry="26.500" fill="#f8efd8" stroke="#8a5f1d" stroke-width="2"/>
  <path d="M0-24v5M0 24v-5M-34 0h6M34 0h-6" stroke="#3a2407" stroke-width="2"/><path d="M-20 13-3-4 4 3z" fill="#2f6474"/><path d="M20-14 4 3-3-4z" fill="#c0242f"/><circle r="3" fill="#3a2407"/>`;

// ---------------------------------------------------------------- bord du plateau

const COS30 = Math.cos(Math.PI / 6);
// Le cadre est un hexagone couché. Sur la grande île, ses pans inclinés reculent de plus.pan et ses bords
// du haut et du bas de plus.haut ; pour l'île de base, tout est à zéro et l'hexagone est régulier.
export const PLUS_ZERO = { pan: 0, haut: 0 };
// Sur un écran en hauteur, l'archipel des Marins est couché sur le côté : plus.debout échange les deux axes.
export function coinsCadre(rayon, plus = PLUS_ZERO) {
  const coins = coinsCouches(rayon, plus);
  return plus.debout ? coins.map(([x, y]) => [y, x]) : coins;
}
function coinsCouches(rayon, plus) {
  const [pan, haut] = [rayon * COS30 + plus.pan, rayon * COS30 + plus.haut];
  const [cote, coin] = [pan / COS30, (pan - haut / 2) / COS30];
  return [[cote, 0], [coin, haut], [-coin, haut], [-cote, 0], [-coin, -haut], [coin, -haut]];
}

// Contour du cadre aux coins adoucis, avec de légères ondulations de courbe de niveau.
function contour(rayon, ondulation, phase, plus) {
  const n = 180;
  const coins = coinsCouches(rayon, plus).map(([x, y]) => [Math.atan2(y, x), Math.hypot(x, y)]);
  const pans = [30, 90, 150, 210, 270, 330].map((d) => [(d * Math.PI) / 180, rayon * COS30 + (d % 180 === 90 ? plus.haut : plus.pan)]);
  return Array.from({ length: n }, (_, i) => {
    const a = (Math.PI * 2 * i) / n;
    const droit = Math.min(...pans.map(([p, d]) => (Math.cos(a - p) > 0.1 ? d / Math.cos(a - p) : Infinity)));
    const coinProche = coins.reduce((m, c) => (Math.cos(a - c[0]) > Math.cos(a - m[0]) ? c : m));
    const r = Math.min(droit, coinProche[1] * 0.975)
      + ondulation * (0.5 * Math.sin(5 * a + phase) + 0.32 * Math.sin(11 * a + phase * 2.3) + 0.18 * Math.sin(23 * a + phase * 4));
    const [x, y] = [r * Math.cos(a), r * Math.sin(a)];
    return plus.debout ? [y, x * PENTE] : [x, y * PENTE];
  });
}
// Fines couches de bois superposées, comme une carte topographique : chaque couche déborde
// un peu plus que celle du dessus, et l'ensemble reste à moins d'un centimètre du plateau.
const COUCHES = [[574, 1.5, '#d8b27a'], [584, 3.5, '#c0935a'], [595, 5, '#a97a45'], [607, 6, '#8f6236']];
const MARCHE = 5;
export function gradins(plus = PLUS_ZERO) {
  const trace = (pts, dy) => `M${pts.map(([x, y]) => `${f1(x)} ${f1(y + dy)}`).join('L')}Z`;
  const bas = COUCHES.length * MARCHE;
  const ombrePortee = `<path d="${trace(contour(612, 6, 3.1, plus), bas + 12)}" fill="#000" opacity=".5" filter="url(#flou)"/>`;
  return ombrePortee + [...COUCHES].reverse().map(([r, o, c], i) => {
    const rang = COUCHES.length - 1 - i;
    const pts = contour(r, o, 0.9 + rang * 1.7, plus);
    const dy = rang * MARCHE;
    return `<path d="${trace(pts, dy + MARCHE)}" fill="${nuance(c, 0.55)}"/><path d="${trace(pts, dy + MARCHE * 0.5)}" fill="${nuance(c, 0.7)}"/>
      <path d="${trace(pts, dy)}" fill="${c}" stroke="${nuance(c, 1.28)}" stroke-width="1.400"/>`;
  }).join('');
}
