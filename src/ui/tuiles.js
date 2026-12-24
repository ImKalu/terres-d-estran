// Illustrations des tuiles, vues de dessus. Chaque tuile est générée avec de petites variations
// (toujours les mêmes pour une tuile donnée) et garde son centre calme pour le symbole et le jeton.
import { aleaGraine } from '../moteur/alea.js';
import { traceIcone } from './icones.js';
import { objetsTuile } from './relief.js';

export const pointsHex = (r) => Array.from({ length: 6 }, (_, i) => {
  const a = (Math.PI / 180) * (60 * i - 90);
  return `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
}).join(' ');

const FONDS = {
  bois: ['#3b7d50', '#27593a'],
  cereales: ['#edc04e', '#d79f2c'],
  betail: ['#b3d873', '#8fbd4c'],
  terre: ['#cf6f43', '#a94a28'],
  minerais: ['#98a5b5', '#6d7b8e'],
  desert: ['#f3e2b4', '#dfc68a'],
};

const f1 = (x) => x.toFixed(1);

// Points répartis dans l'hexagone, en évitant le centre et en gardant leurs distances.
function semer(alea, n, ecart, marge) {
  const pts = [];
  for (let i = 0; i < n * 40 && pts.length < n; i++) {
    const x = (alea.reel() * 2 - 1) * 86;
    const y = (alea.reel() * 2 - 1) * 98;
    if (Math.abs(x) > 86 - marge || Math.abs(y) + Math.abs(x) / Math.sqrt(3) > 98 - marge) continue;
    if ((x / 45) ** 2 + ((y + 6) / 66) ** 2 < 1) continue;
    if (pts.some((p) => Math.hypot(p[0] - x, p[1] - y) < ecart)) continue;
    pts.push([x, y]);
  }
  return pts.sort((a, b) => a[1] - b[1]);
}

const etoile = (x, y, r, dents, rot) => Array.from({ length: dents * 2 }, (_, i) => {
  const a = rot + (Math.PI * i) / dents;
  const d = i % 2 ? r * 0.72 : r;
  return `${f1(x + d * Math.cos(a))},${f1(y + d * Math.sin(a))}`;
}).join(' ');

// Chaque décor renvoie [sol, objets]. En vue 3D, les objets à plat sont remplacés par des reliefs.
const DECORS = {
  // Cimes de sapins vues d'en haut.
  bois: (al) => ['', semer(al, 30, 17, 6).map(([x, y]) => {
    const r = 11 + al.reel() * 6;
    const rot = al.reel() * 3;
    const vert = al.choisir(['#1f5535', '#2a6a42', '#235c3a', '#347a4b']);
    return `<polygon points="${etoile(x + 3, y + 4, r, 9, rot)}" fill="#12331f" opacity=".45"/>
      <polygon points="${etoile(x, y, r, 9, rot)}" fill="${vert}"/>
      <polygon points="${etoile(x - 1, y - 1.5, r * 0.62, 8, rot + 0.3)}" fill="#5ea572" opacity=".6"/>
      <circle cx="${f1(x - 1.5)}" cy="${f1(y - 2)}" r="${f1(r * 0.16)}" fill="#bfe3b8" opacity=".8"/>`;
  }).join('')],

  // Parcelles labourées dans des sens différents, avec quelques meules.
  cereales: (al, id) => {
    const parcelle = (zone, angle, teinte, k) => {
      let l = '';
      for (let o = -150; o <= 150; o += 9) l += `M-150 ${o}H150`;
      return `<clipPath id="p${id}-${k}"><polygon points="${zone}"/></clipPath><g clip-path="url(#p${id}-${k})">
        <polygon points="${zone}" fill="${teinte}"/><path d="${l}" transform="rotate(${angle})" stroke="#b77d17" stroke-width="2.4" opacity=".5"/></g>`;
    };
    const a = al.entier(40) - 20;
    const meules = semer(al, 6, 30, 16).map(([x, y]) => `<ellipse cx="${f1(x + 2)}" cy="${f1(y + 4)}" rx="9" ry="8" fill="#7a520c" opacity=".4"/>
      <circle cx="${f1(x)}" cy="${f1(y)}" r="8" fill="#f8dd8c" stroke="#b27a14" stroke-width="1.5"/>
      <path d="M${f1(x - 4)} ${f1(y)}a4 4 0 1 1 4 4 2 2 0 0 1 0-4" fill="none" stroke="#b27a14" stroke-width="1.4"/>`).join('');
    return [parcelle('-120,-120 20,-120 -8,0 -120,-18', 62 + a, '#efc458', 1)
      + parcelle('20,-120 120,-120 120,20 -8,0', -28 + a, '#e2ad38', 2)
      + parcelle('-120,-18 -8,0 -30,120 -120,120', -20 - a, '#e6b440', 3)
      + parcelle('-8,0 120,20 120,120 -30,120', 48 - a, '#f1ca64', 4)
      + `<path d="M20-120-8 0-30 120M-120-18-8 0 120 20" stroke="#f9e8b6" stroke-width="5" fill="none"/>`, meules];
  },

  // Prairie vallonnée, touffes d'herbe et moutons.
  betail: (al) => {
    const taches = semer(al, 7, 34, 0).map(([x, y], i) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${24 + al.entier(12)}" ry="${15 + al.entier(8)}" transform="rotate(${al.entier(80) - 40} ${f1(x)} ${f1(y)})" fill="${i % 2 ? '#c5e58c' : '#9ac75a'}" opacity=".65"/>`).join('');
    const herbe = semer(al, 16, 17, 8).map(([x, y]) => `<path d="M${f1(x - 3)} ${f1(y - 4)}l3 5 3-6" stroke="#6b9a34" stroke-width="1.8" fill="none" stroke-linecap="round"/>`).join('');
    const moutons = semer(al, 5, 38, 20).map(([x, y]) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${al.entier(360)})">
      <ellipse cx="2" cy="4" rx="13" ry="9" fill="#3f5f1c" opacity=".4"/><ellipse cx="-13" cy="0" rx="5" ry="4" fill="#4a3d35"/>
      ${[[-6, -4], [0, -6], [7, -4], [9, 2], [4, 6], [-3, 6], [-8, 2], [1, 0]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="5" fill="#fffaf0"/>`).join('')}
      <path d="M-4-2q3 3 6 0M2 3q3 3 6 0" stroke="#d9cdb6" stroke-width="1.3" fill="none"/></g>`).join('');
    return [taches + herbe, moutons];
  },

  // Strates d'argile et briques qui sèchent.
  terre: (al) => {
    let bandes = '';
    ['#c56038', '#b9532d', '#d67c50', '#ad4a27', '#c86740', '#9f4222', '#bf5a33'].forEach((c, i) => {
      const y = -96 + i * 29 + al.entier(6);
      bandes += `<path d="M-100 ${y}q25 ${-10 - al.entier(9)} 50 0t50 0 50 0 50 0V120H-100Z" fill="${c}"/>`;
    });
    const briques = semer(al, 7, 32, 18).map(([x, y]) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${al.entier(70) - 35})">
      <rect x="-10" y="-5" width="25" height="15" rx="2" fill="#4d1a09" opacity=".4"/>
      <rect x="-13" y="-8" width="12" height="7" rx="1.300" fill="#f0a57d"/><rect x="0" y="-8" width="12" height="7" rx="1.300" fill="#e38e63"/>
      <rect x="-13" y="0" width="12" height="7" rx="1.300" fill="#e08a5e"/><rect x="0" y="0" width="12" height="7" rx="1.300" fill="#f3ad87"/></g>`).join('');
    return [bandes, briques];
  },

  // Éboulis anguleux avec filons brillants.
  minerais: (al) => ['', semer(al, 22, 21, 5).map(([x, y]) => {
    const r = 11 + al.reel() * 7;
    const n = 6;
    const p = Array.from({ length: n }, (_, i) => {
      const a = (Math.PI * 2 * (i + al.reel() * 0.5)) / n;
      const d = r * (0.8 + al.reel() * 0.35);
      return [x + d * Math.cos(a), y + d * Math.sin(a) * 0.9];
    });
    const pts = (l) => l.map(([a, b]) => `${f1(a)},${f1(b)}`).join(' ');
    const c = [x - 2, y - 2];
    const eclat = al.entier(3) === 0
      ? `<path d="M${f1(x - 4)} ${f1(y + 1)}l4-5 3 4-4 4z" fill="${al.choisir(['#8fe3dd', '#ffd98a'])}"/>` : '';
    return `<polygon points="${pts(p.map(([a, b]) => [a + 3, b + 4]))}" fill="#2c3644" opacity=".45"/>
      <polygon points="${pts(p)}" fill="#7d8b9e"/><polygon points="${pts([p[3], p[4], p[5], c])}" fill="#c3cdd9"/>
      <polygon points="${pts([p[0], p[1], p[2], c])}" fill="#56657a"/>${eclat}`;
  }).join('')],

  // Rides de sable laissées par la marée, étoiles de mer et galets.
  desert: (al) => {
    let rides = '';
    for (let y = -90; y < 100; y += 15) {
      const d = al.entier(12);
      rides += `<path d="M-100 ${y + d / 3}q17-9 34 0t34 0 34 0 34 0 34 0 34 0" stroke="#cdaf6b" stroke-width="2.500" fill="none" opacity=".6"/>
        <path d="M-100 ${y + 3 + d / 3}q17-9 34 0t34 0 34 0 34 0 34 0 34 0" stroke="#fff6da" stroke-width="1.800" fill="none" opacity=".8"/>`;
    }
    const objets = semer(al, 9, 28, 14).map(([x, y], i) => (i % 3 === 0
      ? `<polygon points="${etoile(x, y, 10, 5, al.reel())}" fill="#d9774a" stroke="#a9502a" stroke-width="1.200"/>`
      : `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="5" ry="3.800" fill="${i % 2 ? '#a99a80' : '#c9bca2'}" stroke="#8b7a5c" stroke-width="1"/>`)).join('');
    return [rides + objets, ''];
  },
};

// Sous-bois et graviers discrets, pour que le sol ne soit pas uni sous les arbres et les rochers en relief.
const SOUS_BOIS = { bois: ['#1f5535', 13], minerais: ['#5b697c', 9] };
const texture = (terrain, al) => (SOUS_BOIS[terrain] ? semer(al, 26, 15, 0).map(([x, y]) =>
  `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(SOUS_BOIS[terrain][1] * (0.6 + al.reel() * 0.6))}" fill="${SOUS_BOIS[terrain][0]}" opacity=".35"/>`).join('') : '');

export const reliefsTuile = (terrain, id) => objetsTuile(terrain, aleaGraine(id * 7919 + 17), semer);
export const couleurTranche = (terrain) => FONDS[terrain][1];

export function dessinTuile(terrain, id, relief = false) {
  const al = aleaGraine(id * 7919 + 17);
  const [solPlat, objets] = DECORS[terrain](al, id);
  const [c1, c2] = FONDS[terrain];
  const symbole = terrain === 'desert' ? '' : `<g transform="translate(0 -42)">
      <circle r="28" fill="${c2}" opacity=".62"/>
      <g transform="translate(-20 -20) scale(.8333)" fill="#3a2410" opacity=".35"><g transform="translate(2 3)">${traceIcone(terrain)}</g></g>
      <g transform="translate(-20 -20) scale(.8333)" fill="#fff7e2" style="--trait:${c2}">${traceIcone(terrain)}</g></g>`;
  return `<defs><radialGradient id="g${id}" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient>
      <clipPath id="c${id}"><polygon points="${pointsHex(97)}"/></clipPath></defs>
    <polygon points="${pointsHex(97)}" fill="url(#g${id})"/>
    <g clip-path="url(#c${id})">${solPlat}${relief ? texture(terrain, al) : objets}
      <polygon points="${pointsHex(95)}" fill="none" stroke="#fff" stroke-width="5" opacity=".22"/>
      <polygon points="${pointsHex(97)}" fill="none" stroke="#2a1a0c" stroke-width="4" opacity=".55"/></g>${symbole}`;
}

export function dessinJeton(n) { // sans ombre : le plateau l'ajoute selon la vue
  const rouge = n === 6 || n === 8;
  const couleur = rouge ? '#c3161c' : '#2a211b';
  const points = 6 - Math.abs(7 - n);
  const pips = Array.from({ length: points }, (_, i) =>
    `<circle cx="${(i - (points - 1) / 2) * 7}" cy="17" r="2.500" fill="${couleur}"/>`).join('');
  return `<circle class="face-jeton" r="30" fill="#fbf3de" stroke="${rouge ? '#c3161c' : '#a58a54'}" stroke-width="${rouge ? 3 : 2.200}"/>
    <text y="8" text-anchor="middle" class="numero gras" font-size="${rouge ? 35 : 32}" fill="${couleur}" stroke="${couleur}">${n}</text>${pips}`;
}
