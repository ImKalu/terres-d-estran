// Objets posés sur la table autour du plateau, dans les deux vues. La pioche baisse au fil des
// achats et les dés montrent le dernier lancer ; le reste est décoratif.
import { traceIcone } from './icones.js';
import { de3d, carteTable, boussole, PENTE } from './relief.js';

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const degres = (rad) => (rad * 180) / Math.PI;

// ---------------------------------------------------------------- vus de dessus (vue à plat)

const carteDessus = (couleur, lacet, motif, dx = 0, dy = 0) => `<g transform="translate(${dx} ${dy}) rotate(${degres(lacet).toFixed(1)})">
  <rect x="-29" y="-40" width="62" height="86" rx="6" fill="#000" opacity=".3"/><rect x="-31" y="-43" width="62" height="86" rx="6" fill="${couleur}" stroke="#3a2a18" stroke-width="1.300"/>
  <rect x="-26" y="-38" width="52" height="76" rx="4" fill="none" stroke="#fff6de" stroke-width="2.500" opacity=".85"/><g transform="translate(-19 -19) scale(.8)" fill="#fff6de">${motif}</g></g>`;
const deDessus = (n, lacet) => `<g transform="rotate(${degres(lacet).toFixed(1)})"><rect x="-19" y="-17" width="46" height="46" rx="9" fill="#000" opacity=".32"/>
  <rect x="-23" y="-23" width="46" height="46" rx="9" fill="#fbf4e0" stroke="#a8935f" stroke-width="1.800"/>${PIPS[n].map((k) => `<circle cx="${((k % 3) - 1) * 12}" cy="${(Math.floor(k / 3) - 1) * 12}" r="4.200" fill="#2a211b"/>`).join('')}</g>`;

// ---------------------------------------------------------------- objets communs, aplatis en 3D

const etoileMer = (() => {
  const pts = Array.from({ length: 10 }, (_, i) => { const a = (Math.PI * i) / 5 - 0.4; const r = i % 2 ? 11 : 27; return `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`; });
  return `<path d="M${pts.join('L')}Z" transform="translate(4 5)" fill="#000" opacity=".3" stroke="#000" stroke-width="7" stroke-linejoin="round"/>
    <path d="M${pts.join('L')}Z" fill="#dd7a4b" stroke="#dd7a4b" stroke-width="7" stroke-linejoin="round"/>${Array.from({ length: 5 }, (_, i) => { const a = (Math.PI * 2 * i) / 5 - 0.4; return [8, 15, 21].map((r) => `<circle cx="${(r * Math.cos(a)).toFixed(1)}" cy="${(r * Math.sin(a)).toFixed(1)}" r="1.700" fill="#ffd2b0"/>`).join(''); }).join('')}`;
})();
const carteRoulee = `<rect x="-48" y="-7" width="100" height="24" rx="10" fill="#000" opacity=".32"/><rect x="-52" y="-13" width="104" height="25" rx="5" fill="#ead8ab" stroke="#7d6232" stroke-width="1.500"/>
  <path d="M-51-6H51M-51 6H51" stroke="#cdb57c" stroke-width="2"/><ellipse cx="52" cy="-.500" rx="5" ry="12.500" fill="#d8c088" stroke="#7d6232" stroke-width="1.500"/><path d="M52-7a3 6 0 1 1-2 9" fill="none" stroke="#7d6232" stroke-width="1.300"/>
  <rect x="-10" y="-14" width="11" height="27" fill="#a8262c"/><circle cx="-4" cy="0" r="7" fill="#c7383d" stroke="#6d1115" stroke-width="1.300"/>`;
const piece = (x, y, h, plat) => `<g transform="translate(${x} ${y})">${h ? `<path d="M-17 0v${h}a17 ${17 * plat} 0 0 0 34 0V0z" fill="#a8741a" stroke="#5a3a06" stroke-width="1.200"/>${Array.from({ length: Math.floor(h / 5) }, (_, i) => `<path d="M-17 ${(i + 1) * 5}a17 ${17 * plat} 0 0 0 34 0" fill="none" stroke="#5a3a06" stroke-width=".900"/>`).join('')}` : ''}
  <ellipse rx="17" ry="${17 * plat}" fill="#e5b13a" stroke="#5a3a06" stroke-width="1.300"/><ellipse rx="11.500" ry="${11.5 * plat}" fill="none" stroke="#a8741a" stroke-width="1.600"/><path d="M0 ${-6 * plat}L5 ${3 * plat}H-5Z" fill="#a8741a"/></g>`;
const monnaie = (plat, relief) => `<ellipse cx="8" cy="${relief ? 20 : 8}" rx="38" ry="${30 * plat}" fill="#000" opacity=".28"/>${piece(-15, relief ? -6 : -6, relief ? 15 : 0, plat)}${piece(17, relief ? 2 : 5, relief ? 10 : 0, plat)}${piece(0, relief ? 22 : 24, relief ? 4 : 0, plat)}`;
const chope2d = `<circle cx="6" cy="8" r="37" fill="#000" opacity=".32"/><path d="M26-9h16a9 9 0 0 1 0 18H26" fill="none" stroke="#1d5262" stroke-width="8"/><circle r="33" fill="#2b7185" stroke="#123a47" stroke-width="2"/><circle r="26" fill="#4a2a14"/><path d="M-17-8a20 20 0 0 1 22-10" stroke="#9a6a41" stroke-width="3.500" fill="none" stroke-linecap="round"/><circle cx="7" cy="7" r="3" fill="#7d5230"/>`;
const chope3d = `<ellipse cx="9" cy="24" rx="40" ry="20" fill="#000" opacity=".32"/><path d="M29-18h11a9 11 0 0 1 0 24H29" fill="none" stroke="#1d5262" stroke-width="7"/><path d="M-31-24V14a31 20 0 0 0 62 0V-24z" fill="#2b7185" stroke="#123a47" stroke-width="2"/><path d="M-31-4a31 20 0 0 0 62 0" fill="none" stroke="#4f9db3" stroke-width="4"/>
  <ellipse cy="-24" rx="31" ry="20" fill="#3b8ba1" stroke="#123a47" stroke-width="2"/><ellipse cy="-23" rx="25" ry="15" fill="#4a2a14"/><path d="M-15-28a18 10 0 0 1 20-5" stroke="#9a6a41" stroke-width="3" fill="none" stroke-linecap="round"/>`;

// ---------------------------------------------------------------- disposition

const LIEUX = {
  plat: { cartes: [-474, -404], boussole: [476, -408], etoile: [-552, -262], monnaie: [540, -262], rouleau: [-540, 258], chope: [532, 262], pioche: [-478, 404], des: [474, 404] },
  relief: { cartes: [-478, -368], boussole: [482, -372], etoile: [-556, -238], monnaie: [548, -240], rouleau: [-552, 232], chope: [548, 226], pioche: [-486, 380], des: [478, 376] },
};
const en = ([x, y], contenu, suite = '') => `<g transform="translate(${x} ${y}) ${suite}">${contenu}</g>`;

export function accessoiresFixes(vue3d) {
  const l = LIEUX[vue3d ? 'relief' : 'plat'];
  const aplati = vue3d ? `scale(1 ${PENTE})` : '';
  const eventail = [['bois', '#2f6d46', -0.5, -30, 10], ['cereales', '#d39a1e', -0.12, -4, -2], ['terre', '#b5512c', 0.3, 26, 8]].map(([r, c, a, x, y]) => (vue3d
    ? `<g transform="translate(${x} ${y})">${carteTable(c, a, traceIcone(r))}</g>` : carteDessus(c, a, traceIcone(r), x, y))).join('');
  const rose = vue3d ? boussole : `<circle cx="6" cy="9" r="49" fill="#000" opacity=".33"/><g transform="scale(1 1.390)">${boussole.slice(boussole.indexOf('<ellipse rx="46"'))}</g>`;
  return `${en(l.cartes, eventail)}${en(l.boussole, rose)}${en(l.etoile, etoileMer, aplati)}${en(l.monnaie, monnaie(vue3d ? PENTE : 1, vue3d))}
    ${en(l.rouleau, `<g transform="rotate(${vue3d ? 50 : 60})">${carteRoulee}</g>`, aplati)}${en(l.chope, vue3d ? chope3d : chope2d)}`;
}
// Ceux qui changent pendant la partie, à part du décor figé.
export function accessoiresMobiles(vue3d) {
  const l = LIEUX[vue3d ? 'relief' : 'plat'];
  return `<g data-c="pioche" transform="translate(${l.pioche})"></g><g data-c="desTable" transform="translate(${l.des})"></g>`;
}

export function dessinPioche(n, vue3d) {
  if (!n) return '';
  if (vue3d) return `<ellipse cx="8" cy="8" rx="48" ry="34" fill="#000" opacity=".32"/>${carteTable('#5a4780', -0.22, traceIcone('carte'), 3 + n * 1.1)}`;
  const couches = Math.min(5, Math.ceil(n / 5));
  return Array.from({ length: couches }, (_, i) => carteDessus(i === couches - 1 ? '#5a4780' : '#d9c9a0', -0.2, i === couches - 1 ? traceIcone('carte') : '', -i * 2.5, -i * 2.5)).join('');
}

export const dessinDes = ([a, b], vue3d) => (vue3d
  ? `<g transform="translate(-34 -10)">${de3d(a, -0.45)}</g><g transform="translate(34 16)">${de3d(b, 0.62)}</g>`
  : `<g transform="translate(-32 -12)">${deDessus(a, -0.35)}</g><g transform="translate(30 18)">${deDessus(b, 0.5)}</g>`);
