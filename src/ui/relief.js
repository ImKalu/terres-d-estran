// Petit moteur de relief pour la vue 3D légère : des solides simples, vus de face et d'en haut,
// projetés puis dessinés en SVG. Axe x vers la droite, y vers le joueur, z vers le haut.
import { pieceVoleur } from './icones.js';

export const PENTE = 0.72; // le sol paraît aplati d'autant
const HAUTEUR = 0.694; // un objet dressé paraît réduit d'autant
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
function toit(w, d, h, couleur, z) {
  const [a, b, t] = [w / 2 + 2, d / 2 + 2.5, z + h];
  return [
    { couleur, pts: [[-a, b, z], [a, b, z], [a, 0, t], [-a, 0, t]] },
    { couleur, pts: [[-a, -b, z], [a, -b, z], [a, 0, t], [-a, 0, t]] },
    { couleur, pts: [[a, -b, z], [a, b, z], [a, 0, t]] },
    { couleur, pts: [[-a, -b, z], [-a, b, z], [-a, 0, t]] },
  ];
}
function pointe(w, h, couleur, z) {
  const a = w / 2 + 2;
  const s = [0, 0, z + h];
  const c = [[-a, -a, z], [a, -a, z], [a, a, z], [-a, a, z]];
  return c.map((p, i) => ({ couleur, pts: [p, c[(i + 1) % 4], s] }));
}

const ombre = (rx, ry, x = 5, y = 3) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#000" opacity=".3"/>`;
const porte = (l, h) => (f, p) => (f.nom !== 'avant' ? '' : `<polygon points="${liste([[-l, f.pts[0][1], 0], [l, f.pts[0][1], 0], [l, f.pts[0][1], h], [-l, f.pts[0][1], h]].map(p))}" fill="#1d1712" opacity=".72"/>`);
const fenetres = (hauteurs) => (f, p) => (f.nom !== 'avant' ? '' : hauteurs.map((z) =>
  `<polygon points="${liste([[-3.5, f.pts[0][1], z], [3.5, f.pts[0][1], z], [3.5, f.pts[0][1], z + 8], [-3.5, f.pts[0][1], z + 8]].map(p))}" fill="#ffe7a0" stroke="#1d1712" stroke-width="1"/>`).join(''));

const LACET = -0.5;
export const colonie3d = (c) => ombre(27, 14)
  + solide(boite(29, 23, 17, c.base), { lacet: LACET, detail: porte(4, 11) })
  + solide(toit(29, 23, 15, c.clair, 17), { lacet: LACET });
export const ville3d = (c) => ombre(38, 19)
  + solide(boite(20, 20, 38, c.base), { lacet: LACET, x: 13, y: -7, detail: fenetres([10, 24]) })
  + solide(pointe(20, 19, c.clair, 38), { lacet: LACET, x: 13, y: -7 })
  + solide(boite(28, 21, 17, c.base), { lacet: LACET, x: -11, y: 6, detail: porte(4, 11) })
  + solide(toit(28, 21, 14, c.clair, 17), { lacet: LACET, x: -11, y: 6 });
export const voleur3d = `${ombre(25, 11, 4, 2)}<g transform="translate(0 -25)">${pieceVoleur}</g>`;

export function route3d(x1, y1, x2, y2, c, z = 0) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  return solide(boite(64, 12, 10, c.base, z, c.base), { lacet: angle, x: (x1 + x2) / 2, y: (y1 + y2) / 2 });
}

// Jeton ou panneau épais, à peine incliné pour que le chiffre reste bien lisible.
export const REDRESSE = 0.88;
export function disque(r, epaisseur, tranche, contenu) {
  const ry = r * REDRESSE;
  return `<ellipse cx="2.500" cy="${epaisseur + 3}" rx="${r}" ry="${ry}" fill="#000" opacity=".28"/>
    <path d="M${-r} 0A${r} ${ry} 0 0 0 ${r} 0V${epaisseur}A${r} ${ry} 0 0 1 ${-r} ${epaisseur}Z" fill="${tranche}" stroke="#1d1712" stroke-width="1.300"/>
    <g transform="scale(1 ${REDRESSE})">${contenu}</g>`;
}

// ---------------------------------------------------------------- petits objets des tuiles

function sapin(h, vert) {
  const etage = (bas, haut, l) => `<path d="M0 ${f1(-haut)}L${f1(-l)} ${f1(-bas)}Q0 ${f1(-bas + 3)} 0 ${f1(-bas + 3)}Z" fill="${nuance(vert, 1.18)}"/><path d="M0 ${f1(-haut)}L${f1(l)} ${f1(-bas)}Q0 ${f1(-bas + 3)} 0 ${f1(-bas + 3)}Z" fill="${nuance(vert, 0.72)}"/>`;
  return `<ellipse cx="4" cy="1" rx="${f1(h * 0.36)}" ry="${f1(h * 0.14)}" fill="#0a2012" opacity=".45"/><path d="M-1.800 1h3.600V-6h-3.600z" fill="#5a3a20"/>
    ${etage(h * 0.14, h * 0.6, h * 0.33)}${etage(h * 0.38, h * 0.8, h * 0.26)}${etage(h * 0.6, h, h * 0.18)}`;
}
function rocher(al, r, h) {
  const n = 5;
  const base = Array.from({ length: n }, (_, i) => {
    const a = (Math.PI * 2 * (i + al.reel() * 0.5)) / n;
    return [r * Math.cos(a), r * Math.sin(a), 0];
  });
  const cime = [(al.reel() - 0.5) * r * 0.5, (al.reel() - 0.5) * r * 0.4, h];
  const faces = base.map((p, i) => ({ couleur: '#94a2b4', pts: [p, base[(i + 1) % n], cime] }));
  const [x, y] = sol(...cime);
  return `<ellipse cx="4" cy="2" rx="${f1(r * 1.1)}" ry="${f1(r * 0.6)}" fill="#1f2834" opacity=".4"/>${solide(faces, { trait: 0.9, contour: '#3d4857' })}
    ${h > 27 ? `<path d="M${f1(x)} ${f1(y)}l-5 7 3-1 2 2 2-2 3 1z" fill="#f4f8fb"/>` : ''}`;
}
const mouton = (dir) => `<ellipse cx="2" cy="1" rx="13" ry="4" fill="#3f5f1c" opacity=".4"/><g transform="scale(${dir} 1)"><path d="M-6-5v6M-2-5v6M4-5v6M8-5v6" stroke="#3a2f28" stroke-width="2"/>
  ${[[-6, -9], [0, -12], [6, -10], [8, -6], [0, -6], [-5, -5]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="5.500" fill="#fffaf0"/>`).join('')}<ellipse cx="-12" cy="-9" rx="4" ry="5" fill="#3a2f28"/><path d="M-3-6q4 3 9 0" stroke="#d6cab2" stroke-width="1.300" fill="none"/></g>`;
const meule = `<ellipse cx="4" cy="2" rx="13" ry="6" fill="#7a520c" opacity=".4"/><path d="M-10-10v7a10 6 0 0 0 20 0v-7z" fill="#d9a431" stroke="#8c5d0e" stroke-width="1.200"/><ellipse cx="0" cy="-10" rx="10" ry="6" fill="#f8dd8c" stroke="#8c5d0e" stroke-width="1.200"/><path d="M-5-10a5 3 0 1 1 5 3" fill="none" stroke="#b27a14" stroke-width="1.200"/>`;
function briques(al) {
  const lacet = al.reel() * 1.2 - 0.6;
  const b = (x, y, z) => solide(boite(12, 7, 6, '#dc8257', z), { lacet, x, y, trait: 0.9, contour: '#6b2a12' });
  return `<ellipse cx="4" cy="3" rx="20" ry="8" fill="#4d1a09" opacity=".4"/>${b(-7, -3, 0)}${b(6, -3, 0)}${b(-7, 5, 0)}${b(6, 5, 0)}${b(0, 0, 6)}`;
}

// semer : fonction qui répartit des points sur la tuile en épargnant son centre.
export function objetsTuile(terrain, al, semer) {
  const placer = (n, ecart, marge, dessin) => semer(al, n, ecart, marge).map(([x, y]) => ({ x, y, svg: dessin() }));
  switch (terrain) {
    // Peu d'objets, bien espacés : ils évoquent le terrain sans masquer routes et numéros.
    case 'bois': return placer(7, 40, 14, () => sapin(30 + al.reel() * 10, al.choisir(['#2c6b43', '#357a4d', '#24603a'])));
    case 'minerais': return placer(4, 52, 18, () => rocher(al, 14 + al.reel() * 5, 20 + al.reel() * 14));
    case 'cereales': return placer(3, 58, 20, () => meule);
    case 'betail': return placer(3, 58, 22, () => mouton(al.entier(2) ? 1 : -1));
    case 'terre': return placer(3, 58, 24, () => briques(al));
    default: return [];
  }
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

// Contour d'un hexagone aux coins adoucis, avec de légères ondulations de courbe de niveau.
function contour(rayon, ondulation, phase) {
  const n = 180;
  return Array.from({ length: n }, (_, i) => {
    const a = (Math.PI * 2 * i) / n;
    const dansPan = ((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6;
    const r = Math.min((rayon * Math.cos(Math.PI / 6)) / Math.cos(dansPan), rayon * 0.975)
      + ondulation * (0.5 * Math.sin(5 * a + phase) + 0.32 * Math.sin(11 * a + phase * 2.3) + 0.18 * Math.sin(23 * a + phase * 4));
    return [r * Math.cos(a), r * Math.sin(a) * PENTE];
  });
}
// Fines couches de bois superposées, comme une carte topographique : chaque couche déborde
// un peu plus que celle du dessus, et l'ensemble reste à moins d'un centimètre du plateau.
const COUCHES = [[574, 1.5, '#d8b27a'], [584, 3.5, '#c0935a'], [595, 5, '#a97a45'], [607, 6, '#8f6236']];
const MARCHE = 5;
export function gradins() {
  const trace = (pts, dy) => `M${pts.map(([x, y]) => `${f1(x)} ${f1(y + dy)}`).join('L')}Z`;
  const bas = COUCHES.length * MARCHE;
  const ombrePortee = `<path d="${trace(contour(612, 6, 3.1), bas + 12)}" fill="#000" opacity=".5" filter="url(#flou)"/>`;
  return ombrePortee + [...COUCHES].reverse().map(([r, o, c], i) => {
    const rang = COUCHES.length - 1 - i;
    const pts = contour(r, o, 0.9 + rang * 1.7);
    const dy = rang * MARCHE;
    return `<path d="${trace(pts, dy + MARCHE)}" fill="${nuance(c, 0.55)}"/><path d="${trace(pts, dy + MARCHE * 0.5)}" fill="${nuance(c, 0.7)}"/>
      <path d="${trace(pts, dy)}" fill="${c}" stroke="${nuance(c, 1.28)}" stroke-width="1.400"/>`;
  }).join('');
}
