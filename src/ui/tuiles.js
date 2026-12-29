// Illustrations des tuiles. Chaque tuile est un hexagone de sable ; la ressource y forme un îlot aux
// bords fondus, entouré de chemins où passent les routes. Le numéro occupe seul le centre.
import { aleaGraine } from '../moteur/alea.js';

export const pointsHex = (r) => Array.from({ length: 6 }, (_, i) => {
  const a = (Math.PI / 180) * (60 * i - 90);
  return `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
}).join(' ');

export const SABLE = { clair: '#f0dcae', trait: '#b58f55', tranche: '#b08a52' };
const f1 = (x) => x.toFixed(1);

// Contour d'un îlot : un hexagone adouci, à peine irrégulier, tracé en courbes.
function ilot(al) {
  const [p, q, s] = [al.reel() * 6, al.reel() * 6, al.reel() * 6];
  const n = 36;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (Math.PI * 2 * i) / n;
    const pan = ((a + Math.PI / 6) % (Math.PI / 3)) - Math.PI / 6;
    const r = Math.min(86.6 / Math.cos(pan), 94) * 0.75 + 1.7 * Math.sin(3 * a + p) + 1.5 * Math.sin(5 * a + q) + 1.1 * Math.sin(9 * a + s);
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  const milieu = (i) => { const [a, b] = [pts[i % n], pts[(i + 1) % n]]; return `${f1((a[0] + b[0]) / 2)} ${f1((a[1] + b[1]) / 2)}`; };
  return `M${milieu(0)}${pts.map((_, i) => { const c = pts[(i + 1) % n]; return `Q${f1(c[0])} ${f1(c[1])} ${milieu(i + 1)}`; }).join('')}Z`;
}

const vague = (y, creux) => `M-100 ${y}q25 ${-creux} 50 0t50 0 50 0 50 0`;

// ---------------------------------------------------------------- objets, dessinés debout, pied en (0, 0)

const ombre = (rx, ry = rx * 0.32) => `<ellipse cx="3" cy="0" rx="${f1(rx)}" ry="${f1(ry)}" fill="#000" opacity=".2"/>`;
const sapin = (h) => {
  const l = h * 0.36;
  return `${ombre(l)}<path d="M-2 0V-7H2V0Z" fill="#5d4024"/>
    <path d="M0 ${f1(-h)}L${f1(l)} -5Q0 -1 ${f1(-l)} -5Z" fill="#2c6a42" stroke="#2c6a42" stroke-width="2.500" stroke-linejoin="round"/>
    <path d="M0 ${f1(-h)}L${f1(-l)} -5Q${f1(-l / 2)} -3 0 -3Z" fill="#418a58"/>`;
};
const pic = (h) => {
  const l = h * 0.62;
  return `${ombre(l * 1.05)}<path d="M${f1(-l)} 0L${f1(-l * 0.3)} ${f1(-h * 0.78)}L0 ${f1(-h)}L${f1(l * 0.45)} ${f1(-h * 0.6)}L${f1(l)} 0Z" fill="#66748a" stroke="#66748a" stroke-width="2.500" stroke-linejoin="round"/>
    <path d="M${f1(-l)} 0L${f1(-l * 0.3)} ${f1(-h * 0.78)}L0 ${f1(-h)}L${f1(-l * 0.1)} 0Z" fill="#b9c3d0"/>`;
};
const mouton = (sens) => `<g transform="scale(${sens} 1)">${ombre(12)}<path d="M-5 0V-6M5 0V-6" stroke="#4a3d35" stroke-width="2.600"/>
  <path d="M-10-5a6 6 0 0 1-1-10 7 7 0 0 1 10-5 7 7 0 0 1 10 4 6 6 0 0 1 1 11Z" fill="#fffaf0"/><ellipse cx="-12" cy="-11" rx="4.500" ry="5.500" fill="#4a3d35"/></g>`;
const epi = (x, y, a) => `<path d="M0 0L${x} ${y}" stroke="#b77c14" stroke-width="1.800"/><path d="M0 8Q-5 2 0-8 5 2 0 8Z" transform="translate(${x} ${y - 5}) rotate(${a})" fill="#fbe08a" stroke="#b77c14" stroke-width="1.500" stroke-linejoin="round"/>`;
const ble = `${ombre(8)}${epi(-9, -11, -28)}${epi(9, -11, 28)}${epi(0, -15, 0)}`;
const brique = (x, y) => `<rect x="${x}" y="${y}" width="14" height="8" rx="1.800" fill="#f0a37c" stroke="#8d3d1f" stroke-width="1.500"/>`;
const briques = `${ombre(16)}${brique(-15, -8)}${brique(1, -8)}${brique(-7, -16)}`;

const pepites = `${ombre(13)}<path d="M-13-1L-15-7L-9-12L-2-9L-1-1Z" fill="#ffc62e" stroke="#7a5410" stroke-width="1.600" stroke-linejoin="round"/><path d="M0-1L-1-8L5-13L13-9L14-2Z" fill="#ffd75e" stroke="#7a5410" stroke-width="1.600" stroke-linejoin="round"/><path d="M-6-10L-1-17L6-15L5-9Z" fill="#ffe58c" stroke="#7a5410" stroke-width="1.600" stroke-linejoin="round"/>`;
const rocher = `${ombre(12)}<path d="M-12 0L-10-9L-2-14L8-11L13 0Z" fill="#7b6a52" stroke="#4e412f" stroke-width="1.600" stroke-linejoin="round"/><path d="M-12 0L-10-9L-2-14L-1-6L-5 0Z" fill="#a08e72"/>`;

// sol : dessin à plat, découpé par l'îlot. places : pied des objets, autour du numéro.
const DECORS = {
  bois: {
    fond: '#6fa765', halo: '#a5c087', sol: () => '',
    places: [[-27, -30], [1, -36], [28, -29], [-50, 0], [51, 2], [-43, 30], [43, 33], [-17, 60], [17, 61]], objet: (al) => sapin(27 + al.reel() * 6),
  },
  cereales: {
    fond: '#e6ae37', halo: '#efcb7c',
    sol: (al) => `<path d="${Array.from({ length: 13 }, (_, i) => vague(-90 + i * 15, 9)).join('')}" transform="rotate(${al.entier(50) - 25})" fill="none" stroke="#c4861a" stroke-width="3" opacity=".5"/>`,
    places: [[-42, -14], [33, -30], [48, 22], [-36, 42], [8, 62]], objet: () => ble,
  },
  betail: {
    fond: '#a3cd62', halo: '#c9dc98', sol: () => '',
    places: [[-36, -26], [42, 4], [-18, 58]], objet: (al) => mouton(al.entier(2) ? 1 : -1),
  },
  terre: {
    fond: '#c86f44', halo: '#dfa981',
    sol: (al) => `<path d="${[-52, -20, 12, 44].map((y) => vague(y + al.entier(6), 16)).join('')}" fill="none" stroke="#a9512b" stroke-width="7" opacity=".45"/>`,
    places: [[-35, -28], [43, 0], [-14, 60]], objet: () => briques,
  },
  minerais: {
    fond: '#97a4b4', halo: '#c5c8c2', sol: () => '',
    places: [[-34, -20], [12, -34], [46, 4], [-42, 38], [24, 58]], objet: (al) => pic(26 + al.reel() * 8),
  },
  // Marins : une rivière chargée d'or entre les rochers.
  or: {
    fond: '#94835f', halo: '#c2ae82',
    sol: (al) => { const d = `M${-70 + al.entier(12)}-78Q-26-46-46-14T-12 38T${20 + al.entier(14)} 90`; return `<path d="${d}" fill="none" stroke="#6d5d40" stroke-width="28" opacity=".45"/><path d="${d}" fill="none" stroke="#f6b91f" stroke-width="20"/><path d="${d}" fill="none" stroke="#ffdf73" stroke-width="7"/><path d="${d}" fill="none" stroke="#fff6cf" stroke-width="7" stroke-dasharray="0 31" stroke-linecap="round"/>`; },
    places: [[34, -34], [50, 8], [-52, 26], [30, 54], [0, -44]], objet: (al) => (al.entier(3) ? pepites : rocher),
  },
  desert: {
    fond: '#e2c388', halo: '#e9d09b',
    sol: (al) => `<path d="${[-46, -16, 14, 44].map((y) => vague(y + al.entier(8), 12)).join('')}" fill="none" stroke="#c9a463" stroke-width="3" opacity=".7"/>`,
    places: [], objet: () => '',
  },
};

// Une case de mer : un contour à peine visible, deux ou trois vaguelettes.
export function dessinMer(id) {
  const al = aleaGraine(id * 104729 + 5);
  const vaguelettes = Array.from({ length: 3 }, (_, i) => { const [x, y] = [al.reel() * 70 - 50, -42 + i * 34 + al.reel() * 14]; return `M${f1(x)} ${f1(y)}q7 -8 14 0t14 0`; }).join('');
  return { contour: `<polygon points="${pointsHex(98.5)}" fill="#ffffff" fill-opacity="${id % 3 === 0 ? '.055' : '.02'}" stroke="#d5f0ef" stroke-width="1.800" stroke-opacity=".34"/>`,
    vagues: `<path d="${vaguelettes}" fill="none" stroke="#c9eceb" stroke-width="3" stroke-linecap="round" opacity=".34"/>` };
}

export const couleurSol = (terrain) => DECORS[terrain].fond;
const graine = (id) => aleaGraine(id * 7919 + 17);

// Objets d'une tuile, en coordonnées du sol : { x, y, svg }. Le plateau les redresse selon la vue.
export function objetsTuile(terrain, id) {
  const al = graine(id + 500);
  const d = DECORS[terrain];
  const sens = al.entier(2) ? 1 : -1;
  return d.places.map(([x, y]) => ({ x: x * sens + al.reel() * 6 - 3, y: y + al.reel() * 4 - 2, svg: d.objet(al) }));
}

export function dessinTuile(terrain, id, complet = false) {
  const al = graine(id);
  const d = DECORS[terrain];
  const forme = ilot(al);
  const sol = d.sol(al);
  return `${sol ? `<defs><clipPath id="i${id}"><path d="${forme}"/></clipPath></defs>` : ''}
    <polygon points="${pointsHex(100)}" fill="${SABLE.clair}"/><polygon points="${pointsHex(100)}" fill="none" stroke="${SABLE.trait}" stroke-width="1.600" opacity=".5"/>
    <path d="${forme}" transform="scale(1.075)" fill="${d.halo}" opacity=".45"/><path d="${forme}" transform="scale(1.035)" fill="${d.halo}"/><path d="${forme}" fill="${d.fond}"/>
    ${sol ? `<g clip-path="url(#i${id})">${sol}</g>` : ''}${complet ? objetsTuile(terrain, id).map((o) => `<g transform="translate(${f1(o.x)} ${f1(o.y)})">${o.svg}</g>`).join('') : ''}`;
}

export function dessinJeton(n) { // sans ombre : le plateau l'ajoute selon la vue
  const couleur = n === 6 || n === 8 ? '#c3161c' : '#2a211b';
  const points = 6 - Math.abs(7 - n);
  const pips = Array.from({ length: points }, (_, i) =>
    `<circle cx="${(i - (points - 1) / 2) * 6.4}" cy="18" r="2.200" fill="${couleur}"/>`).join('');
  return `<circle class="face-jeton" r="29" fill="#fbf3de" stroke="#b89a66" stroke-width="1.600"/>
    <text y="9.500" text-anchor="middle" class="numero gras" font-size="35" fill="${couleur}" stroke="${couleur}">${n}</text>${pips}`;
}
